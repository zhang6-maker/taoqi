/**
 * ReliefManager - 陶瓷浮雕 / 阴刻工具
 *
 * 直接改陶器本体顶点，沿表面法线位移形成凸起(浮雕)或凹陷(阴刻)：
 *   - 浮雕 emboss：顶点沿外法线向外推
 *   - 阴刻 engrave：顶点沿内法线向里压
 *
 * 两种纹样来源：
 *   1. 模板转印 applyPattern()：用花纹模板的 alpha 通道当强度图，
 *      花纹覆盖处位移大、空白处不动 —— 把选中的花纹"压"成浮雕/阴刻。
 *   2. 手动笔刷 applyBrush()：触点附近顶点按距离衰减位移，像塑形笔一样刷出凸/凹。
 *
 * 依赖：engine.vertices (顶点数组)、engine.clayGeometry (含 uv)、engine.updateGeometry()。
 * 与捏土 sculptGently 共用"顶点沿法线位移"思路，但独立实现，不碰现有工具模式。
 *
 * 全局挂载：THREE.ReliefManager
 */
(function (global) {
    'use strict';
    var THREE = global.THREE;
    if (!THREE) throw new Error('ReliefManager 依赖全局 THREE');

    var SAMPLE_SIZE = 256; // alpha 采样画布尺寸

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
        this.strength = 0.4;    // 位移强度系数
        this.radius = 0.25;     // 笔刷半径(世界单位)
        this._undoStack = [];   // 撤销快照栈（每次操作压一份，可连续撤销）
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

    ReliefManager.prototype._saveSnapshot = function () {
        if (!this.engine.vertices) return;
        this._undoStack.push(this.engine.vertices.map(function (v) { return v.clone(); }));
        if (this._undoStack.length > 20) this._undoStack.shift(); // 最多保留 20 步
    };

    // 撤销：恢复到上一次操作前的顶点（快照栈）
    ReliefManager.prototype.undo = function () {
        if (!this._undoStack.length || !this.engine.vertices) return false;
        var snap = this._undoStack.pop();
        for (var i = 0; i < this.engine.vertices.length; i++) {
            this.engine.vertices[i].copy(snap[i]);
        }
        if (this.engine.updateGeometry) this.engine.updateGeometry();
        return true;
    };

    // 取顶点 i 处的真实表面法线（从几何体 normal 属性读；拉坯后顶点不在球面，不能用位置归一化）
    ReliefManager.prototype._vertexNormal = function (i) {
        var geo = this.engine.clayGeometry;
        var nAttr = geo && geo.attributes && geo.attributes.normal;
        if (nAttr) {
            var n = new THREE.Vector3().fromBufferAttribute(nAttr, i);
            if (n.lengthSq() > 1e-8) return n.normalize();
        }
        // 回退：位置归一化（球体近似）
        var v = this.engine.vertices[i].clone();
        var len = v.length();
        if (len > 1e-6) v.divideScalar(len);
        return v;
    };

    // ---- 模板转印：把花纹模板压成浮雕/阴刻 ----
    // 关键：不能用 UV 窗口采样——球面 UV 严重不均匀，UV 窗口会覆盖半個球、把顶点撑成台阶。
    // 改成在落点的切平面上按空间距离采样：花纹等距铺在陶器表面，形状清晰、范围可控。
    // key: 纹样 key；u,v: 落点 UV；size: 花纹覆盖的世界尺寸(半径)
    ReliefManager.prototype.applyPattern = function (key, u, v, size) {
        if (!this.mode) return false;
        var mesh = this.engine.clayMesh;
        var geo = this.engine.clayGeometry;
        if (!mesh || !geo || !this.engine.vertices) return false;
        var uvAttr = geo.attributes && geo.attributes.uv;
        var pm = this.patternManager;
        if (!uvAttr || !pm || !pm.createPatternCanvas) return false;

        // 透明底纹样 alpha 图（花纹覆盖处 alpha 高）
        var patCv = pm.createPatternCanvas(key, '#000000', SAMPLE_SIZE);
        var img = patCv.getContext('2d').getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;

        var verts = this.engine.vertices;
        // 找落点 UV 最近顶点 → 基准点 P0
        var base = -1, bestD = Infinity;
        for (var i = 0; i < uvAttr.count && i < verts.length; i++) {
            var du = uvAttr.getX(i) - u, dv = uvAttr.getY(i) - v;
            var d = du * du + dv * dv;
            if (d < bestD) { bestD = d; base = i; }
        }
        if (base < 0) return false;
        var P0 = verts[base].clone();
        var N0 = this._vertexNormal(base).normalize();

        // 在 P0 建切平面坐标系：T1/T2 垂直 N0
        var up = Math.abs(N0.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
        var T1 = new THREE.Vector3().crossVectors(up, N0).normalize();
        var T2 = new THREE.Vector3().crossVectors(N0, T1).normalize();

        this._saveSnapshot();
        var sign = this.mode === 'emboss' ? 1 : -1;
        var strength = this.strength * (this.mode === 'emboss' ? 0.5 : 0.4);
        // 花纹覆盖的世界半径：size 若为 UV 比例(0~1)则乘 2π 换算，否则当世界尺寸
        var worldR = size <= 1 ? size * 1.4 : size;
        var affected = 0;
        var rel = new THREE.Vector3();
        var p0Len = P0.length() || 1;
        for (var i = 0; i < verts.length; i++) {
            var V = verts[i];
            // 球面角距离：cos = P0·V/(|P0||V|)，距离 ≈ acos(cos)*半径；避免用切平面 h 导致只命中 1 点
            var vLen = V.length() || 1;
            var cosA = P0.dot(V) / (p0Len * vLen);
            cosA = Math.max(-1, Math.min(1, cosA));
            var arcDist = Math.acos(cosA) * p0Len;
            if (arcDist > worldR * 1.3) continue; // 超出花纹覆盖范围
            rel.subVectors(V, P0);
            var a = rel.dot(T1), b = rel.dot(T2);
            // 切平面坐标 → 花纹画布像素（花纹中心在画布中心）
            var px = Math.floor(SAMPLE_SIZE / 2 + (a / worldR) * (SAMPLE_SIZE / 2));
            var py = Math.floor(SAMPLE_SIZE / 2 - (b / worldR) * (SAMPLE_SIZE / 2));
            if (px < 0 || px >= SAMPLE_SIZE || py < 0 || py >= SAMPLE_SIZE) continue;
            var alpha = img[(py * SAMPLE_SIZE + px) * 4 + 3] / 255;
            if (alpha < 0.2) continue;
            var shaped = Math.pow(alpha, 0.8);
            // 沿各顶点自身法线位移（细微浮雕），边界用 alpha 平滑过渡
            var n = this._vertexNormal(i);
            verts[i].addScaledVector(n, shaped * strength * 0.35 * sign);
            affected++;
        }
        if (affected > 0 && this.engine.updateGeometry) this.engine.updateGeometry();
        return affected;
    };

    // ---- 手动笔刷：触点附近沿法线位移 ----
    // position: 世界坐标触点；engine 会负责 worldToLocal，这里收局部坐标
    ReliefManager.prototype.applyBrush = function (localPosition) {
        if (!this.mode || !this.engine.vertices) return false;
        var sign = this.mode === 'emboss' ? 1 : -1;
        var radius = this.radius;
        // 位移系数提高到 0.25：默认 strength=0.4 时中心单笔位移约 0.1，肉眼可见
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

    // 笔画开始：压一份快照，整笔结束后可一次撤销（UIManager 在 mousedown 时调用）
    ReliefManager.prototype.beginStroke = function () {
        this._saveSnapshot();
    };

    // 全局挂载
    if (global.THREE) global.THREE.ReliefManager = ReliefManager;
    if (typeof module !== 'undefined' && module.exports) module.exports = ReliefManager;
})(typeof window !== 'undefined' ? window : globalThis);
