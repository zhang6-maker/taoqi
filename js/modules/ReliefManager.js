/**
 * ReliefManager - 陶瓷浮雕 / 阴刻 / 描金工具
 *
 * 两条技术路径：
 *   1. 模板转印 applyPattern()：花纹画到灰度 bumpMap（白凸黑凹，像素级、形状清晰），
 *      可选把同一花纹画进"描金层"——和陶器同形的独立 mesh，只显示花纹处(alphaMap)、
 *      用纯金属色 + 程序化环境贴图(envMap)，让金属光泽真实且不污染陶器本体。
 *      支持排列：single / ring / grid（复用 PatternManager.getLayoutCenters）。
 *   2. 手动笔刷 applyBrush()：顶点沿法线位移（真实几何凹凸），形状由手控制。
 *
 * 描金层按材质 key 分层（gold/silver/...）：同材质共一层，不同材质各一层，金银可共存不串色。
 * 为什么用独立叠加层：陶器 color=陶土棕，three.js「材质色×贴图」会把金色乘成暗橙棕，
 * 且陶土色比金色暗、数学上乘不出亮金；叠加层独立材质绕开相乘，本体完全不变。
 *
 * 撤销：快照保存顶点 + bump 画布 + 所有描金层画布，undo 一起恢复。
 * 依赖：engine.vertices/clayMesh/material/updateGeometry、PatternManager、renderer(用于 envMap)。
 * 全局挂载：THREE.ReliefManager
 */
(function (global) {
    'use strict';
    var THREE = global.THREE;
    if (!THREE) throw new Error('ReliefManager 依赖全局 THREE');

    var SAMPLE_SIZE = 256; // 单个花纹采样画布
    var BUMP_SIZE = 1024;  // bump / 描金贴图画布（与花纹 CANVAS_SIZE 一致，UV 对齐）

    function clamp(v, lo, hi, def) {
        v = Number(v);
        if (!isFinite(v)) return def;
        return Math.max(lo, Math.min(hi, v));
    }

    function ReliefManager(engine, patternManager) {
        this.engine = engine;
        this.patternManager = patternManager || (global.THREE && global.THREE.PatternManager
            ? new global.THREE.PatternManager(engine) : null);
        this.mode = null;       // 'emboss' | 'engrave' | null
        this.strength = 0.4;    // 强度：bumpScale（转印）与位移系数（笔刷）
        this.radius = 0.25;     // 笔刷半径(世界单位)
        this._undoStack = [];
        // 预览事务：预览时把花纹临时画到真实 bump/描金画布上，所见即所得
        this._previewBase = null;   // 进入预览前的干净状态快照
        this._previewActive = false;
        // bumpMap
        this._bumpCanvas = null;
        this._bumpCtx = null;
        this._bumpTexture = null;
        // 描金层：按材质 key 分层，每层 { canvas, ctx, texture, mesh }
        this._gildLayers = {};
        // 程序化环境贴图（金属反射用），生成一次共享
        this._envMap = null;
    }

    ReliefManager.prototype.setMode = function (mode) {
        this.mode = (mode === 'emboss' || mode === 'engrave') ? mode : null;
        return this.mode;
    };
    ReliefManager.prototype.setStrength = function (v) { this.strength = clamp(v, 0.02, 1.0, 0.4); };
    ReliefManager.prototype.setRadius = function (v) { this.radius = clamp(v, 0.05, 1.0, 0.25); };

    // ---- 程序化环境贴图：用一个简单"摄影棚"场景生成 PMREM，让金属有真实反射 ----
    // 无外部 HDR 依赖；生成一次缓存。失败时返回 null（金属仍有颜色，只是反射弱）。
    ReliefManager.prototype._getEnvMap = function () {
        if (this._envMap) return this._envMap;
        var renderer = this.engine.renderer;
        if (!renderer || !THREE.PMREMGenerator) return null;
        try {
            var pmrem = new THREE.PMREMGenerator(renderer);
            var envScene = new THREE.Scene();
            envScene.background = new THREE.Color(0x2a2a30);
            // 顶部大面积柔光（模拟主光箱）
            var lightGeo = new THREE.PlaneGeometry(6, 6);
            var top = new THREE.Mesh(lightGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
            top.position.set(0, 3, 0); top.rotation.x = Math.PI / 2; envScene.add(top);
            // 两侧亮条（模拟柔光板），给金属拉出高光带
            var s1 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 6), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, side: THREE.DoubleSide }));
            s1.position.set(-3, 0, 1); s1.rotation.y = Math.PI / 2; envScene.add(s1);
            var s2 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 6), new THREE.MeshBasicMaterial({ color: 0xffe9c0, side: THREE.DoubleSide }));
            s2.position.set(3, 0, -1); s2.rotation.y = -Math.PI / 2; envScene.add(s2);
            var target = pmrem.fromScene(envScene, 0.04);
            this._envMap = target.texture;
            pmrem.dispose();
            lightGeo.dispose();
            return this._envMap;
        } catch (e) {
            console.warn('环境贴图生成失败，金属反射走弱:', e.message);
            return null;
        }
    };

    // ---- bumpMap ----
    ReliefManager.prototype._ensureBumpMap = function () {
        var mesh = this.engine.clayMesh;
        if (!mesh || !mesh.material) return false;
        if (!this._bumpCanvas) {
            this._bumpCanvas = document.createElement('canvas');
            this._bumpCanvas.width = BUMP_SIZE;
            this._bumpCanvas.height = BUMP_SIZE;
            // 快照/撤销/预览频繁 getImageData，声明 willReadFrequently 走 CPU 后端避免性能警告
            this._bumpCtx = this._bumpCanvas.getContext('2d', { willReadFrequently: true });
            this._bumpCtx.fillStyle = '#808080'; // 中灰 = 无凹凸
            this._bumpCtx.fillRect(0, 0, BUMP_SIZE, BUMP_SIZE);
            this._bumpTexture = new THREE.CanvasTexture(this._bumpCanvas);
            if (THREE.LinearEncoding !== undefined) this._bumpTexture.encoding = THREE.LinearEncoding;
            // 环绕跨 u=0/1 接缝必须水平重复包裹，否则接缝处花纹被裁断
            if (THREE.RepeatWrapping !== undefined) this._bumpTexture.wrapS = THREE.RepeatWrapping;
        }
        if (mesh.material.bumpMap !== this._bumpTexture) {
            mesh.material.bumpMap = this._bumpTexture;
            mesh.material.needsUpdate = true;
        }
        mesh.material.bumpScale = this._bumpScale();
        return true;
    };
    ReliefManager.prototype._bumpScale = function () { return 0.1 + this.strength * 0.6; };

    // ---- 描金层（按材质 key 分层）----
    ReliefManager.prototype._ensureGildLayer = function (finishKey, preset) {
        var mesh = this.engine.clayMesh;
        if (!mesh) return null;
        var key = finishKey || 'custom';
        var layer = this._gildLayers[key];
        if (!layer) {
            var canvas = document.createElement('canvas');
            canvas.width = BUMP_SIZE; canvas.height = BUMP_SIZE;
            var ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.fillStyle = '#000000'; // 黑底 = 透明（不显示）
            ctx.fillRect(0, 0, BUMP_SIZE, BUMP_SIZE);
            var texture = new THREE.CanvasTexture(canvas);
            if (THREE.LinearEncoding !== undefined) texture.encoding = THREE.LinearEncoding;
            if (THREE.RepeatWrapping !== undefined) texture.wrapS = THREE.RepeatWrapping; // 接缝绕回
            var mat = new THREE.MeshPhysicalMaterial({
                color: 0xffffff,
                transparent: true,
                alphaMap: texture,      // 白花纹=不透明，黑底=透明
                metalness: 0.55,
                roughness: 0.25,
                clearcoat: 0.6,
                side: THREE.DoubleSide,
                depthWrite: false,
                polygonOffset: true,
                polygonOffsetFactor: -2,
                polygonOffsetUnits: -2
            });
            var env = this._getEnvMap();
            if (env) { mat.envMap = env; mat.envMapIntensity = 1.4; }
            var gildMesh = new THREE.Mesh(mesh.geometry, mat); // 共享几何体：顶点位移自动同步
            gildMesh.renderOrder = 2 + Object.keys(this._gildLayers).length;
            mesh.add(gildMesh); // 作为子对象跟随陶器
            layer = { canvas: canvas, ctx: ctx, texture: texture, mesh: gildMesh };
            this._gildLayers[key] = layer;
        }
        if (preset) {
            layer.mesh.material.color.set(preset.color);
            layer.mesh.material.metalness = preset.metalness;
            layer.mesh.material.roughness = preset.roughness;
            // 铜/铁等深色金属降低环境反射强度，避免固有色被高光冲淡成看不清
            if (layer.mesh.material.envMap) {
                layer.mesh.material.envMapIntensity = preset.envIntensity || 1.0;
            }
        }
        layer.mesh.material.alphaMap = layer.texture;
        layer.mesh.material.needsUpdate = true;
        layer.mesh.visible = true;
        return layer;
    };

    // 撤销后按画布是否还有白像素决定每层显隐
    ReliefManager.prototype._refreshGildVisibility = function () {
        var self = this;
        Object.keys(this._gildLayers).forEach(function (k) {
            var layer = self._gildLayers[k];
            var d = layer.ctx.getImageData(0, 0, BUMP_SIZE, BUMP_SIZE).data;
            var any = false;
            for (var i = 0; i < d.length; i += 4) { if (d[i] > 10) { any = true; break; } }
            layer.mesh.visible = any;
        });
    };

    // ---- 状态快照：顶点 + bump + 所有描金层画布（撤销 / 预览共用）----
    ReliefManager.prototype._captureState = function () {
        var gild = {};
        var self = this;
        Object.keys(this._gildLayers).forEach(function (k) {
            gild[k] = self._gildLayers[k].ctx.getImageData(0, 0, BUMP_SIZE, BUMP_SIZE);
        });
        return {
            verts: this.engine.vertices ? this.engine.vertices.map(function (v) { return v.clone(); }) : null,
            bump: this._bumpCtx ? this._bumpCtx.getImageData(0, 0, BUMP_SIZE, BUMP_SIZE) : null,
            gild: gild
        };
    };

    // 恢复一份快照：快照里有的层还原；快照里没有的层清成黑底（覆盖"快照后才新建"的层）
    ReliefManager.prototype._restoreState = function (snap) {
        if (!snap) return false;
        if (snap.verts && this.engine.vertices) {
            for (var i = 0; i < this.engine.vertices.length; i++) this.engine.vertices[i].copy(snap.verts[i]);
            if (this.engine.updateGeometry) this.engine.updateGeometry();
        }
        if (snap.bump && this._bumpCtx) {
            this._bumpCtx.putImageData(snap.bump, 0, 0);
            if (this._bumpTexture) this._bumpTexture.needsUpdate = true;
        }
        var self = this;
        Object.keys(snap.gild || {}).forEach(function (k) {
            var layer = self._gildLayers[k];
            if (layer) {
                layer.ctx.putImageData(snap.gild[k], 0, 0);
                layer.texture.needsUpdate = true;
            }
        });
        Object.keys(this._gildLayers).forEach(function (k) {
            if (!(snap.gild && snap.gild[k])) {
                var layer = self._gildLayers[k];
                layer.ctx.fillStyle = '#000000';
                layer.ctx.fillRect(0, 0, BUMP_SIZE, BUMP_SIZE);
                layer.texture.needsUpdate = true;
            }
        });
        this._refreshGildVisibility();
        return true;
    };

    ReliefManager.prototype._saveSnapshot = function () {
        this._undoStack.push(this._captureState());
        if (this._undoStack.length > 10) this._undoStack.shift();
    };

    ReliefManager.prototype.undo = function () {
        if (!this._undoStack.length) return false;
        return this._restoreState(this._undoStack.pop());
    };

    // ---- 预览事务：预览直接画到真实画布，所见即所得 ----
    // beginPreview：进入压印模式时保存一份干净状态；之后每次预览先从它恢复，
    // 再走和正式压印完全相同的 applyPattern 绘制逻辑 → 预览 == 最终结果。
    ReliefManager.prototype.beginPreview = function () {
        // 先确保 bump 画布存在（灰底），否则捕获的快照 bump=null，撤销时无法恢复凹凸
        if (this.mode) this._ensureBumpMap();
        this._previewBase = this._captureState();
        this._previewActive = true;
    };
    // cancelPreview：退出预览，恢复干净状态（没有点击固化就不留下花纹）
    ReliefManager.prototype.cancelPreview = function () {
        if (!this._previewActive) return false;
        this._restoreState(this._previewBase);
        this._previewBase = null;
        this._previewActive = false;
        return true;
    };
    // commitPreview：点击固化。预览内容已经画在真实画布上，只需把"预览前状态"
    // 压入撤销栈（供撤销回到压印前），并把当前状态设为新的预览基线（可连续压印）。
    ReliefManager.prototype.commitPreview = function () {
        if (!this._previewActive) return false;
        if (this._previewBase) {
            this._undoStack.push(this._previewBase);
            if (this._undoStack.length > 10) this._undoStack.shift();
        }
        this._previewBase = this._captureState(); // 已压印状态成为下一次预览的新基线
        return true;
    };
    // 预览绘制：先恢复到基线，再调用真实压印逻辑（但不入撤销栈）
    ReliefManager.prototype.previewPattern = function (key, u, v, size, finishKey, preset, layout, layoutOpts, rotation) {
        if (!this._previewActive || !this._previewBase) return false;
        this._restoreState(this._previewBase);
        return this.applyPattern(key, u, v, size, finishKey, preset, layout, layoutOpts, rotation, true);
    };

    // 顶点 i 处真实表面法线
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

    // ---- 模板转印：凹凸 + 可选描金，支持排列 ----
    // key 纹样；u,v 落点；size UV 比例；finishKey/preset 材质；layout/layoutOpts 排列
    ReliefManager.prototype.applyPattern = function (key, u, v, size, finishKey, preset, layout, layoutOpts, rotation, isPreview) {
        if (!this.mode) return false;
        var mesh = this.engine.clayMesh;
        if (!mesh || !mesh.material) return false;
        var pm = this.patternManager;
        if (!pm || !pm.createPatternCanvas) return false;
        if (!this._ensureBumpMap()) return false;
        var wantMetal = !!finishKey && finishKey !== 'none' && preset;

        // 花纹 stencil（透明底 → 纯色，保留 alpha）
        var patCv = pm.createPatternCanvas(key, '#000000', SAMPLE_SIZE);
        function makeStencil(fillColor) {
            var c = document.createElement('canvas');
            c.width = SAMPLE_SIZE; c.height = SAMPLE_SIZE;
            var cc = c.getContext('2d');
            cc.drawImage(patCv, 0, 0);
            cc.globalCompositeOperation = 'source-in';
            cc.fillStyle = fillColor;
            cc.fillRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
            return c;
        }
        var stencil = makeStencil((this.mode === 'emboss') ? '#ffffff' : '#000000'); // 凹凸：浮雕白/阴刻黑
        var metalStencil = wantMetal ? makeStencil('#ffffff') : null;               // 描金：花纹处白

        // 排列中心（single/ring/grid）—— span/spacing 来自 UI，用户可控
        var lo = layoutOpts || {};
        var centers = [{ u: u, v: v }];
        if (layout && layout !== 'single' && pm.getLayoutCenters) {
            centers = pm.getLayoutCenters({
                type: layout,
                count: clamp(lo.count, 1, 36, 8),
                span: clamp(lo.span, 0.05, 1, 1),
                cols: clamp(lo.cols, 1, 16, 3),
                rows: clamp(lo.rows, 1, 16, 3),
                spacingU: clamp(lo.spacingU, 0.02, 1, 0.18),
                spacingV: clamp(lo.spacingV, 0.02, 1, 0.18)
            }, u, v);
            if (!centers || !centers.length) centers = [{ u: u, v: v }];
        }

        // 必须先建层再快照：否则首次压印某材质时快照里没有该层，撤销清不掉它的花纹。
        // 预览时由 previewPattern 负责恢复基线（快照），这里不再入撤销栈。
        var gildLayer = wantMetal ? this._ensureGildLayer(finishKey, preset) : null;
        if (!isPreview) this._saveSnapshot();
        var baseW = clamp(size, 0.08, 0.6, 0.28) * BUMP_SIZE;
        var bumpCtx = this._bumpCtx;
        var total = 0;
        // 在每个中心画一个单元：做逆畸变补偿（球面 UV 横向拉伸）+ 跨接缝补画。
        // 和花纹系统 _drawUnit 完全同一套逻辑，这样环绕/网格的花纹不会拉扁、接缝不断。
        function drawUnit(cx, cy, drawW, drawH) {
            var rad = (rotation || 0) * Math.PI / 180;
            // 围绕单元中心旋转：translate 到中心 → rotate → 正常画 → restore
            bumpCtx.save();
            bumpCtx.translate(cx, cy);
            if (rad) bumpCtx.rotate(rad);
            bumpCtx.drawImage(stencil, -drawW / 2, -drawH / 2, drawW, drawH);
            bumpCtx.restore();
            if (gildLayer) {
                var gctx = gildLayer.ctx;
                gctx.save();
                gctx.translate(cx, cy);
                if (rad) gctx.rotate(rad);
                gctx.drawImage(metalStencil, -drawW / 2, -drawH / 2, drawW, drawH);
                gctx.restore();
            }
        }
        centers.forEach(function (c) {
            var dist = pm._distortionAt ? pm._distortionAt(c.v) : { lateral: 1, longi: 1 };
            // 逆畸变：画的时候按拉伸比反向放大，贴到碗上被压回正常 → 花纹不变形
            var drawW = baseW / (dist.lateral || 1);
            var drawH = baseW / (dist.longi || 1);
            var cx = c.u * BUMP_SIZE;
            var cy = (1 - c.v) * BUMP_SIZE;
            // 跨接缝补画：单元碰到左右边界就在另一侧再画一份，配合 wrapS 无缝衔接。
            // 旋转后外接半径取宽高最大值，避免斜着排时边角被裁。
            var halfW = Math.max(drawW, drawH) / 2;
            drawUnit(cx, cy, drawW, drawH);
            if (c.slotU != null) {
                if (cx - halfW < 0) drawUnit(cx + BUMP_SIZE, cy, drawW, drawH);
                if (cx + halfW > BUMP_SIZE) drawUnit(cx - BUMP_SIZE, cy, drawW, drawH);
            }
            total++;
        });

        this._bumpTexture.needsUpdate = true;
        if (gildLayer) gildLayer.texture.needsUpdate = true;
        mesh.material.bumpScale = this._bumpScale();
        return total;
    };

    // ---- 手动笔刷 ----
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

    // ---- 自由笔触：在 bump 画布上按 UV 画圆头笔画（浮雕白/阴刻黑），可写字画画 ----
    // 顶点位移画不出精细笔画（球面顶点稀疏），像素级 bumpMap 才能保留形状。
    // prevUV：上一落点，用于把相邻采样点连成连续笔画；无则不画连接线。
    ReliefManager.prototype.strokeBrushAtUV = function (u, v, prevUV, finishKey, preset) {
        if (!this.mode) return false;
        if (!this._ensureBumpMap()) return false;
        // 笔刷半径(世界单位)换算成 UV 比例：0.05~1.0 → 0.008~0.1
        var radiusUV = clamp(this.radius * 0.08, 0.008, 0.1);
        var halfW = radiusUV * BUMP_SIZE;
        var cx = u * BUMP_SIZE, cy = (1 - v) * BUMP_SIZE;
        var px = prevUV ? prevUV.u * BUMP_SIZE : cx;
        var py = prevUV ? (1 - prevUV.v) * BUMP_SIZE : cy;
        var isEmboss = this.mode === 'emboss';

        function strokeCtx(ctx, color) {
            ctx.save();
            ctx.strokeStyle = color; ctx.fillStyle = color;
            ctx.lineWidth = halfW * 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            if (prevUV) {
                ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(cx, cy); ctx.stroke();
            } else {
                ctx.beginPath(); ctx.arc(cx, cy, halfW, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
        }
        strokeCtx(this._bumpCtx, isEmboss ? '#ffffff' : '#000000');
        this._bumpTexture.needsUpdate = true;

        // 描金层同步：选了金属材质时，笔画处也显示金属色
        var gild = (finishKey && finishKey !== 'none' && preset)
            ? this._ensureGildLayer(finishKey, preset) : null;
        if (gild) {
            strokeCtx(gild.ctx, '#ffffff');
            gild.texture.needsUpdate = true;
            gild.mesh.visible = true;
        }
        return true;
    };

    ReliefManager.prototype.beginStroke = function () {
        // 先建 bump 画布，否则快照 bump=null，撤销恢复不了笔画
        if (this.mode) this._ensureBumpMap();
        this._saveSnapshot();
    };

    ReliefManager.prototype.clear = function () {
        if (!this._bumpCtx) return;
        this._saveSnapshot();
        this._bumpCtx.fillStyle = '#808080';
        this._bumpCtx.fillRect(0, 0, BUMP_SIZE, BUMP_SIZE);
        if (this._bumpTexture) this._bumpTexture.needsUpdate = true;
        var self = this;
        Object.keys(this._gildLayers).forEach(function (k) {
            var l = self._gildLayers[k];
            l.ctx.fillStyle = '#000000'; l.ctx.fillRect(0, 0, BUMP_SIZE, BUMP_SIZE); l.texture.needsUpdate = true;
        });
        this._refreshGildVisibility();
    };

    if (global.THREE) global.THREE.ReliefManager = ReliefManager;
    if (typeof module !== 'undefined' && module.exports) module.exports = ReliefManager;
})(typeof window !== 'undefined' ? window : globalThis);
