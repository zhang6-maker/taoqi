/**
 * ReliefManager - 陶瓷浮雕 / 阴刻工具
 *
 * 两种纹样来源，用两条不同的技术路径（混合方案）：
 *   1. 模板转印 applyPattern()：改用凹凸贴图 bumpMap。
 *      花纹画到一张灰度 canvas（白=凸、黑=凹、中灰=平），挂到 clayMaterial.bumpMap。
 *      走了和花纹 map 完全相同的 UV 像素采样路径 —— 花纹形状 100% 保留，
 *      不受球面顶点密度限制（旧的顶点位移方案只能采到稀疏顶点，画什么都是"一团"）。
 *   2. 手动笔刷 applyBrush()：保留顶点沿法线位移（真实几何凹凸），形状由手控制。
 *
 * 浮雕 emboss：花纹画成白色（亮→视觉凸起）；阴刻 engrave：花纹画成黑色（暗→视觉凹陷）。
 * 用颜色编码凸凹，所以同一张 bump 图上可混合浮雕与阴刻，bumpScale 恒为正。
 *
 * 撤销：快照同时保存顶点 + bump 画布 ImageData，undo 一起恢复。
 * 依赖：engine.vertices、engine.clayMesh/material、engine.updateGeometry()、PatternManager。
 *
 * 全局挂载：THREE.ReliefManager
 */
(function (global) {
    'use strict';
    var THREE = global.THREE;
    if (!THREE) throw new Error('ReliefManager 依赖全局 THREE');

    var SAMPLE_SIZE = 256; // 单个花纹采样画布
    var BUMP_SIZE = 1024;  // bump 贴图画布（与花纹 CANVAS_SIZE 一致，UV 对齐）

    function clamp(v, lo, hi, def) {
        v = Number(v);
        if (!isFinite(v)) return def;
        return Math.max(lo, Math.min(hi, v));
    }

    function ReliefManager(engine, patternManager) {
        this.engine = engine;
        // 持有真实的 PatternManager 实例，用它画纹样 alpha 图（不能用构造函数 call，this 会错）
        this.patternManager = patternManager || (global.THREE && global.THREE.PatternManager
            ? new global.THREE.PatternManager(engine) : null);
        this.mode = null;       // 'emboss' | 'engrave' | null
        this.strength = 0.4;    // 强度：控制 bumpScale（模板转印）与位移系数（笔刷）
        this.radius = 0.25;     // 笔刷半径(世界单位)
        this._undoStack = [];   // 撤销快照栈（顶点 + bump 画布）
        // bumpMap 相关
        this._bumpCanvas = null;
        this._bumpCtx = null;
        this._bumpTexture = null;
    }

    // 设置模式：'emboss' 浮雕 / 'engrave' 阴刻 / null 关闭
    ReliefManager.prototype.setMode = function (mode) {
        this.mode = (mode === 'emboss' || mode === 'engrave') ? mode : null;
        return this.mode;
    };

    ReliefManager.prototype.setStrength = function (v) {
        this.strength = clamp(v, 0.02, 1.0, 0.4);
    };

    ReliefManager.prototype.setRadius = function (v) {
        this.radius = clamp(v, 0.05, 1.0, 0.25);
    };

    // 确保 bump 画布存在且挂到当前材质（reset 重建材质后会自动重挂）
    ReliefManager.prototype._ensureBumpMap = function () {
        var mesh = this.engine.clayMesh;
        if (!mesh || !mesh.material) return false;
        if (!this._bumpCanvas) {
            this._bumpCanvas = document.createElement('canvas');
            this._bumpCanvas.width = BUMP_SIZE;
            this._bumpCanvas.height = BUMP_SIZE;
            this._bumpCtx = this._bumpCanvas.getContext('2d');
            // 中灰 = 无凹凸（bumpMap 里 128 是基准平面）
            this._bumpCtx.fillStyle = '#808080';
            this._bumpCtx.fillRect(0, 0, BUMP_SIZE, BUMP_SIZE);
            this._bumpTexture = new THREE.CanvasTexture(this._bumpCanvas);
            // 凹凸贴图是数据纹理，必须线性编码（不能当颜色做 sRGB 转换）
            if (THREE.LinearEncoding !== undefined) this._bumpTexture.encoding = THREE.LinearEncoding;
        }
        if (mesh.material.bumpMap !== this._bumpTexture) {
            mesh.material.bumpMap = this._bumpTexture;
            mesh.material.needsUpdate = true;
        }
        mesh.material.bumpScale = this._bumpScale();
        return true;
    };

    // strength → bumpScale（正值；凸凹由花纹颜色编码，不用负 scale）
    // 映射加大：默认 strength=0.6 → 0.42，拉满 1.0 → 0.7，让浮雕在陶器高光材质上也明显可见
    ReliefManager.prototype._bumpScale = function () {
        return 0.1 + this.strength * 0.6; // 0.1~0.7
    };

    // 撤销快照：顶点 + bump 画布一起存
    ReliefManager.prototype._saveSnapshot = function () {
        var snap = {
            verts: this.engine.vertices ? this.engine.vertices.map(function (v) { return v.clone(); }) : null,
            bump: this._bumpCtx ? this._bumpCtx.getImageData(0, 0, BUMP_SIZE, BUMP_SIZE) : null
        };
        this._undoStack.push(snap);
        if (this._undoStack.length > 10) this._undoStack.shift(); // 画布快照较大，最多 10 步
    };

    // 撤销：恢复顶点 + bump 画布
    ReliefManager.prototype.undo = function () {
        if (!this._undoStack.length) return false;
        var snap = this._undoStack.pop();
        if (snap.verts && this.engine.vertices) {
            for (var i = 0; i < this.engine.vertices.length; i++) {
                this.engine.vertices[i].copy(snap.verts[i]);
            }
            if (this.engine.updateGeometry) this.engine.updateGeometry();
        }
        if (snap.bump && this._bumpCtx) {
            this._bumpCtx.putImageData(snap.bump, 0, 0);
            if (this._bumpTexture) this._bumpTexture.needsUpdate = true;
        }
        return true;
    };

    // 取顶点 i 处的真实表面法线（笔刷用；拉坯后顶点不在球面，不能用位置归一化）
    ReliefManager.prototype._vertexNormal = function (i) {
        var geo = this.engine.clayGeometry;
        var nAttr = geo && geo.attributes && geo.attributes.normal;
        if (nAttr) {
            var n = new THREE.Vector3().fromBufferAttribute(nAttr, i);
            if (n.lengthSq() > 1e-8) return n.normalize();
        }
        var v = this.engine.vertices[i].clone();
        var len = v.length();
        if (len > 1e-6) v.divideScalar(len);
        return v;
    };

    // ---- 模板转印：把花纹模板画成凹凸贴图（像素级，形状清晰）----
    // key: 纹样 key；u,v: 落点 UV；size: 花纹占 UV 的比例（宽）
    ReliefManager.prototype.applyPattern = function (key, u, v, size) {
        if (!this.mode) return false;
        var mesh = this.engine.clayMesh;
        if (!mesh || !mesh.material) return false;
        var pm = this.patternManager;
        if (!pm || !pm.createPatternCanvas) return false;
        if (!this._ensureBumpMap()) return false;

        // 1. 生成纯色纹样（保持 alpha）：浮雕=白，阴刻=黑
        //    createPatternCanvas 画透明底花纹；source-in 填色得到纯色花纹、透明底不变
        var patCv = pm.createPatternCanvas(key, '#000000', SAMPLE_SIZE);
        var stencil = document.createElement('canvas');
        stencil.width = SAMPLE_SIZE;
        stencil.height = SAMPLE_SIZE;
        var sctx = stencil.getContext('2d');
        sctx.drawImage(patCv, 0, 0);
        sctx.globalCompositeOperation = 'source-in';
        sctx.fillStyle = (this.mode === 'emboss') ? '#ffffff' : '#000000';
        sctx.fillRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);

        // 2. 快照（顶点 + 当前 bump 画布）
        this._saveSnapshot();

        // 3. 画到 bump 画布落点（UV 坐标，和花纹 map 同一套映射）
        var pw = clamp(size, 0.08, 0.6, 0.28) * BUMP_SIZE;
        var cx = u * BUMP_SIZE;
        var cy = (1 - v) * BUMP_SIZE; // UV v 向上，canvas y 向下
        this._bumpCtx.drawImage(stencil, cx - pw / 2, cy - pw / 2, pw, pw);
        this._bumpTexture.needsUpdate = true;

        // 4. bumpScale 由 strength 控制
        mesh.material.bumpScale = this._bumpScale();
        return true; // 成功（像素级，不再返回"影响顶点数"）
    };

    // ---- 手动笔刷：触点附近顶点沿法线位移（真实几何凹凸，形状由手控制）----
    // position: 局部坐标触点
    ReliefManager.prototype.applyBrush = function (localPosition) {
        if (!this.mode || !this.engine.vertices) return false;
        var sign = this.mode === 'emboss' ? 1 : -1;
        var radius = this.radius;
        var strength = this.strength * 0.25;
        var verts = this.engine.vertices;
        var affected = 0;
        for (var i = 0; i < verts.length; i++) {
            var vertex = verts[i];
            var d = vertex.distanceTo(localPosition);
            if (d >= radius) continue;
            var influence = Math.pow(1 - d / radius, 2);
            var n = this._vertexNormal(i);
            vertex.add(n.multiplyScalar(influence * strength * sign));
            affected++;
        }
        if (affected > 0 && this.engine.updateGeometry) this.engine.updateGeometry();
        return affected;
    };

    // 笔画开始：压一份快照，整笔结束后可一次撤销
    ReliefManager.prototype.beginStroke = function () {
        this._saveSnapshot();
    };

    // 清空浮雕（把 bump 画布恢复中灰，不动顶点）
    ReliefManager.prototype.clear = function () {
        if (!this._bumpCtx) return;
        this._saveSnapshot();
        this._bumpCtx.fillStyle = '#808080';
        this._bumpCtx.fillRect(0, 0, BUMP_SIZE, BUMP_SIZE);
        if (this._bumpTexture) this._bumpTexture.needsUpdate = true;
    };

    // 全局挂载
    if (global.THREE) global.THREE.ReliefManager = ReliefManager;
    if (typeof module !== 'undefined' && module.exports) module.exports = ReliefManager;
})(typeof window !== 'undefined' ? window : globalThis);
