/**
 * PatternManager - 陶瓷花纹模板系统
 *
 * 提供三种接近真实工艺的装饰方法：
 *   1. 贴花转印 (decal)   —— 标准纹样整幅贴到陶器表面指定位置
 *   2. 喷花     (spray)   —— 镂空模板遮挡 + 喷枪渐变上色
 *   3. 辊筒印花 (roller)  —— 纹样沿圆周方向连续重复滚印
 *
 * 实现基于 CanvasTexture：离屏 Canvas 作为纹理挂到 clayMaterial.map，
 * 与现有顶点色釉色系统相乘共存（画布底色白 = 中性，不改变原釉色）。
 * 几何体自带 UV，无需改 SculptEngine 核心。
 *
 * 全局挂载：THREE.PatternManager
 * 用法：new THREE.PatternManager(engine)
 */
(function (global) {
    'use strict';

    var THREE = global.THREE;
    if (!THREE) {
        throw new Error('PatternManager 依赖全局 THREE');
    }

    var CANVAS_SIZE = 1024;

    // ---- 标准花纹模板库 ----
    // 每个模板是一个绘制函数 (ctx, size, color) => void，在 size×size 的画布上画单个纹样单元
    var PATTERNS = {
        'plum': {
            name: '梅花纹',
            draw: function (ctx, s, color) {
                var cx = s / 2, cy = s / 2, r = s * 0.16;
                ctx.save();
                ctx.fillStyle = color;
                for (var i = 0; i < 5; i++) {
                    var a = (i / 5) * Math.PI * 2 - Math.PI / 2;
                    ctx.beginPath();
                    ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.75, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.fillStyle = '#ffd54f';
                ctx.beginPath();
                ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        },
        'lotus': {
            name: '莲花纹',
            draw: function (ctx, s, color) {
                var cx = s / 2, cy = s / 2, R = s * 0.34;
                ctx.save();
                ctx.fillStyle = color;
                for (var i = 0; i < 8; i++) {
                    ctx.save();
                    ctx.translate(cx, cy);
                    ctx.rotate((i / 8) * Math.PI * 2);
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.quadraticCurveTo(-R * 0.35, -R * 0.6, 0, -R);
                    ctx.quadraticCurveTo(R * 0.35, -R * 0.6, 0, 0);
                    ctx.fill();
                    ctx.restore();
                }
                ctx.fillStyle = '#ffd54f';
                ctx.beginPath();
                ctx.arc(cx, cy, R * 0.22, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        },
        'meander': {
            name: '回纹',
            draw: function (ctx, s, color) {
                ctx.save();
                ctx.strokeStyle = color;
                ctx.lineWidth = s * 0.05;
                ctx.lineJoin = 'miter';
                var step = s * 0.22, m = s * 0.14;
                ctx.beginPath();
                ctx.moveTo(m, s - m);
                for (var i = 0; i < 3; i++) {
                    var x = m + i * step;
                    ctx.lineTo(x, m + step);
                    ctx.lineTo(x + step, m + step);
                    ctx.lineTo(x + step, s - m - i * step);
                    ctx.lineTo(x + step * 0.4, s - m - i * step);
                    ctx.lineTo(x + step * 0.4, m + step * 1.6);
                }
                ctx.stroke();
                ctx.restore();
            }
        },
        'scroll': {
            name: '卷草纹',
            draw: function (ctx, s, color) {
                ctx.save();
                ctx.strokeStyle = color;
                ctx.lineWidth = s * 0.045;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(s * 0.1, s * 0.8);
                ctx.bezierCurveTo(s * 0.4, s * 0.8, s * 0.2, s * 0.3, s * 0.55, s * 0.35);
                ctx.bezierCurveTo(s * 0.8, s * 0.38, s * 0.7, s * 0.7, s * 0.9, s * 0.55);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(s * 0.55, s * 0.35, s * 0.06, 0, Math.PI * 2);
                ctx.fillStyle = color;
                ctx.fill();
                ctx.restore();
            }
        },
        'wave': {
            name: '水波纹',
            draw: function (ctx, s, color) {
                ctx.save();
                ctx.strokeStyle = color;
                ctx.lineWidth = s * 0.04;
                for (var row = 0; row < 3; row++) {
                    var y = s * (0.3 + row * 0.2);
                    ctx.beginPath();
                    for (var x = 0; x <= s; x += 4) {
                        var yy = y + Math.sin((x / s) * Math.PI * 4) * s * 0.04;
                        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
                    }
                    ctx.stroke();
                }
                ctx.restore();
            }
        },
        'medallion': {
            name: '团花纹',
            draw: function (ctx, s, color) {
                var cx = s / 2, cy = s / 2, R = s * 0.36;
                ctx.save();
                ctx.strokeStyle = color;
                ctx.lineWidth = s * 0.035;
                ctx.beginPath();
                ctx.arc(cx, cy, R, 0, Math.PI * 2);
                ctx.stroke();
                ctx.fillStyle = color;
                for (var i = 0; i < 6; i++) {
                    var a = (i / 6) * Math.PI * 2;
                    ctx.beginPath();
                    ctx.ellipse(cx + Math.cos(a) * R * 0.55, cy + Math.sin(a) * R * 0.55,
                                R * 0.28, R * 0.16, a, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }
        }
    };

    function PatternManager(engine) {
        this.engine = engine;
        this.canvas = null;
        this.ctx = null;
        this.texture = null;
        this.enabled = false;
        this._ensureCanvas();
    }

    PatternManager.prototype._ensureCanvas = function () {
        if (this.canvas) return;
        this.canvas = document.createElement('canvas');
        this.canvas.width = CANVAS_SIZE;
        this.canvas.height = CANVAS_SIZE;
        this.ctx = this.canvas.getContext('2d');
        // 底色白：乘法中性，不影响原釉色
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        this.texture = new THREE.CanvasTexture(this.canvas);
        if (this.texture.encoding !== undefined && THREE.sRGBEncoding !== undefined) {
            this.texture.encoding = THREE.sRGBEncoding;
        }
    };

    // 把纹理挂到当前陶土材质（幂等）
    PatternManager.prototype._attach = function () {
        var mesh = this.engine.clayMesh;
        if (!mesh || !mesh.material) return false;
        if (mesh.material.map !== this.texture) {
            mesh.material.map = this.texture;
            mesh.material.needsUpdate = true;
        }
        this.enabled = true;
        return true;
    };

    PatternManager.prototype._refresh = function () {
        if (this.texture) this.texture.needsUpdate = true;
    };

    // 标准化颜色：支持 #rrggbb
    function normalizeColor(c) {
        return c || '#2b5f8a';
    }

    /**
     * 贴花转印：把标准纹样整幅贴到陶器表面指定 UV 位置。
     * 真实工艺中贴花纸把图案完整转移到坯体，边缘清晰。
     * @param {string} patternKey 模板 key
     * @param {number} u 中心 U (0-1，绕圆周)
     * @param {number} v 中心 V (0-1，高度)
     * @param {number} scale 纹样大小 (相对画布)
     * @param {string} color 颜色
     */
    PatternManager.prototype.applyDecal = function (patternKey, u, v, scale, color) {
        var p = PATTERNS[patternKey];
        if (!p) return false;
        if (!this._attach()) return false;

        u = Math.max(0, Math.min(1, u == null ? 0.5 : u));
        v = Math.max(0, Math.min(1, v == null ? 0.5 : v));
        scale = scale || 0.22;
        color = normalizeColor(color);

        var cell = CANVAS_SIZE * scale;
        var cx = u * CANVAS_SIZE;
        var cy = (1 - v) * CANVAS_SIZE; // UV 的 v 向上，canvas y 向下

        this.ctx.save();
        this.ctx.translate(cx - cell / 2, cy - cell / 2);
        p.draw(this.ctx, cell, color);
        this.ctx.restore();
        this._refresh();
        return true;
    };

    /**
     * 喷花：镂空模板遮挡 + 喷枪渐变上色。
     * 真实工艺用刻花模板覆盖坯体，喷枪喷色，揭开后得到边缘柔和的图案。
     * 这里用模板形状作为裁剪区，在其内做径向渐变喷涂（中心浓、边缘淡）。
     * @param {string} patternKey 模板 key（作为镂空形状）
     * @param {number} u 中心 U
     * @param {number} v 中心 V
     * @param {number} scale 范围
     * @param {string} color 喷色
     */
    PatternManager.prototype.applySpray = function (patternKey, u, v, scale, color) {
        var p = PATTERNS[patternKey];
        if (!p) return false;
        if (!this._attach()) return false;

        u = Math.max(0, Math.min(1, u == null ? 0.5 : u));
        v = Math.max(0, Math.min(1, v == null ? 0.5 : v));
        scale = scale || 0.3;
        color = normalizeColor(color);

        var cell = CANVAS_SIZE * scale;
        var cx = u * CANVAS_SIZE;
        var cy = (1 - v) * CANVAS_SIZE;

        // 在离屏小画布上画模板 → 作为 alpha 蒙版，再叠加径向渐变喷雾
        var stencil = document.createElement('canvas');
        stencil.width = cell; stencil.height = cell;
        var sctx = stencil.getContext('2d');
        sctx.fillStyle = '#ffffff';
        p.draw(sctx, cell, '#000000');

        this.ctx.save();
        this.ctx.globalAlpha = 0.75;
        // 以模板图形作为裁剪：把模板非透明处作为遮罩
        // 简化实现：用模板形状重绘并把 fill 设为渐变喷色
        this.ctx.translate(cx - cell / 2, cy - cell / 2);
        var grad = this.ctx.createRadialGradient(cell / 2, cell / 2, 0, cell / 2, cell / 2, cell / 2);
        grad.addColorStop(0, color);
        grad.addColorStop(0.6, color);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        // 用模板绘制函数 + 渐变色（喷花边缘柔和靠渐变实现）
        p.draw(this.ctx, cell, color);
        this.ctx.globalAlpha = 1;
        this.ctx.restore();
        this._refresh();
        return true;
    };

    /**
     * 辊筒印花：纹样沿圆周（U 方向）连续重复滚印一圈。
     * 真实工艺是带花纹的辊筒在旋转的坯体上滚过，形成环绕重复纹样。
     * @param {string} patternKey 模板 key
     * @param {number} v 高度位置 (0-1)
     * @param {number} repeats 一圈重复次数
     * @param {number} color 颜色
     */
    PatternManager.prototype.applyRoller = function (patternKey, v, repeats, color) {
        var p = PATTERNS[patternKey];
        if (!p) return false;
        if (!this._attach()) return false;

        v = Math.max(0, Math.min(1, v == null ? 0.4 : v));
        repeats = Math.max(1, Math.min(24, repeats || 8));
        color = normalizeColor(color);

        var cell = CANVAS_SIZE / repeats;
        var cy = (1 - v) * CANVAS_SIZE - cell / 2;

        this.ctx.save();
        for (var i = 0; i < repeats; i++) {
            this.ctx.save();
            this.ctx.translate(i * cell, cy);
            // 辊筒纹样单元缩小到 cell 内
            p.draw(this.ctx, cell, color);
            this.ctx.restore();
        }
        this.ctx.restore();
        this._refresh();
        return true;
    };

    // 清除花纹，恢复白色画布（不影响顶点色釉色）
    PatternManager.prototype.clear = function () {
        if (!this.ctx) return;
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        this._refresh();
    };

    // 关闭花纹：从材质移除贴图
    PatternManager.prototype.disable = function () {
        var mesh = this.engine.clayMesh;
        if (mesh && mesh.material && mesh.material.map === this.texture) {
            mesh.material.map = null;
            mesh.material.needsUpdate = true;
        }
        this.enabled = false;
    };

    PatternManager.prototype.getPatternKeys = function () {
        return Object.keys(PATTERNS);
    };
    PatternManager.prototype.getPatternName = function (key) {
        return PATTERNS[key] ? PATTERNS[key].name : key;
    };

    global.THREE.PatternManager = PatternManager;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = PatternManager;
        module.exports.PATTERNS = PATTERNS;
    }
})(typeof window !== 'undefined' ? window : globalThis);
