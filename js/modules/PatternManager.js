/**
 * PatternManager - 陶瓷花纹模板系统（图层式，可自由编辑）
 *
 * 每个花纹是一个独立"图层"对象，可反复添加、单独删除、重绘：
 *   layer = { pattern, method, u, v, width, height, rotation, mirror, color, layout }
 *   layout = { type: 'single'|'ring'|'grid', count, span, cols, rows, spacingU, spacingV }
 *
 * 三种工艺：
 *   1. 贴花转印 decal  —— 纹样整幅清晰转印
 *   2. 喷花     spray  —— 镂空模板 + 渐变喷涂，边缘柔和
 *   3. 辊筒印花 roller —— 纹样沿圆周连续重复
 *
 * 排列方式（layout.type）：
 *   single —— 单个，位于 (u,v)
 *   ring   —— 环绕阵列：count 个沿圆周均匀分布，中心高度 v，占圆周 span
 *   grid   —— 网格阵列：cols×rows，按 spacingU/spacingV 排布，中心 (u,v)
 * 每个单元支持 rotation（旋转角）与 mirror（水平镜像）。
 *
 * 实现基于 CanvasTexture：离屏 Canvas 挂到 clayMaterial.map，与顶点色釉色相乘共存。
 * 几何体自带 UV，无需改 SculptEngine 核心。
 *
 * 全局挂载：THREE.PatternManager
 */
(function (global) {
    'use strict';

    var THREE = global.THREE;
    if (!THREE) throw new Error('PatternManager 依赖全局 THREE');

    var CANVAS_SIZE = 1024;

    // ---- 标准花纹模板库 ----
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
            draw: function (ctx, s, color, phase, cycles) {
                ctx.save();
                ctx.strokeStyle = color;
                ctx.lineWidth = s * 0.04;
                // 环绕排列：一圈铺满 cycles 个周期，每个单元只画 cycles/count 个、
                // 起始相位 = i·cycles/count，于是相邻单元端点严丝合缝 → 一条连续水波带。
                // 单个(single)/网格：cycles 默认 2、phase 0，画 2 个完整周期。
                var c = cycles == null ? 2 : cycles;
                var start = phase || 0; // 起始周期偏移(单位:周期)
                for (var row = 0; row < 3; row++) {
                    var y = s * (0.3 + row * 0.2);
                    ctx.beginPath();
                    for (var x = 0; x <= s; x += 4) {
                        var ph = start + (x / s) * c; // 当前位置的周期相位
                        var yy = y + Math.sin(ph * Math.PI * 2) * s * 0.04;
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
        },

        // ===== 扩充纹样：传统陶瓷经典纹样（多层绘制，细节更丰富）=====
        'cloud': {
            name: '如意云纹',
            draw: function (ctx, s, color) {
                var cx = s / 2, cy = s / 2, R = s * 0.34;
                ctx.save();
                ctx.strokeStyle = color; ctx.lineWidth = s * 0.035; ctx.lineCap = 'round';
                // 三朵卷云：每朵一个大螺旋 + 小卷尾
                for (var i = 0; i < 3; i++) {
                    var a = i / 3 * Math.PI * 2 - Math.PI / 2;
                    var px = cx + Math.cos(a) * R * 0.55, py = cy + Math.sin(a) * R * 0.55;
                    ctx.beginPath();
                    ctx.arc(px, py, R * 0.26, 0, Math.PI * 1.7);
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.arc(px + R * 0.2, py + R * 0.12, R * 0.1, 0, Math.PI * 1.9);
                    ctx.stroke();
                }
                // 中心如意头
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.moveTo(cx, cy - R * 0.16);
                ctx.quadraticCurveTo(cx + R * 0.3, cy - R * 0.1, cx, cy + R * 0.18);
                ctx.quadraticCurveTo(cx - R * 0.3, cy - R * 0.1, cx, cy - R * 0.16);
                ctx.fill();
                ctx.restore();
            }
        },
        'peony': {
            name: '牡丹纹',
            draw: function (ctx, s, color) {
                var cx = s / 2, cy = s / 2, R = s * 0.38;
                ctx.save();
                // 外层花瓣（8瓣，淡色描边）
                ctx.strokeStyle = color; ctx.lineWidth = s * 0.022;
                for (var i = 0; i < 8; i++) {
                    ctx.save(); ctx.translate(cx, cy); ctx.rotate(i / 8 * Math.PI * 2);
                    ctx.beginPath();
                    ctx.moveTo(0, -R * 0.18);
                    ctx.bezierCurveTo(-R * 0.42, -R * 0.5, -R * 0.3, -R, 0, -R * 0.82);
                    ctx.bezierCurveTo(R * 0.3, -R, R * 0.42, -R * 0.5, 0, -R * 0.18);
                    ctx.stroke();
                    ctx.restore();
                }
                // 内层花瓣（6瓣，实心）
                ctx.fillStyle = color; ctx.globalAlpha = 0.85;
                for (var j = 0; j < 6; j++) {
                    ctx.save(); ctx.translate(cx, cy); ctx.rotate(j / 6 * Math.PI * 2 + 0.3);
                    ctx.beginPath();
                    ctx.moveTo(0, -R * 0.1);
                    ctx.quadraticCurveTo(-R * 0.26, -R * 0.42, 0, -R * 0.55);
                    ctx.quadraticCurveTo(R * 0.26, -R * 0.42, 0, -R * 0.1);
                    ctx.fill();
                    ctx.restore();
                }
                // 花蕊
                ctx.globalAlpha = 1; ctx.fillStyle = '#ffd54f';
                ctx.beginPath(); ctx.arc(cx, cy, R * 0.13, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = color;
                for (var k = 0; k < 5; k++) {
                    var a = k / 5 * Math.PI * 2;
                    ctx.beginPath();
                    ctx.arc(cx + Math.cos(a) * R * 0.08, cy + Math.sin(a) * R * 0.08, R * 0.025, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }
        },
        'bat': {
            name: '蝙蝠纹（福）',
            draw: function (ctx, s, color) {
                var cx = s / 2, cy = s / 2, R = s * 0.4;
                ctx.save();
                ctx.fillStyle = color;
                // 对称双翼
                for (var side = -1; side <= 1; side += 2) {
                    ctx.beginPath();
                    ctx.moveTo(cx, cy);
                    ctx.quadraticCurveTo(cx + side * R * 0.3, cy - R * 0.45, cx + side * R * 0.72, cy - R * 0.3);
                    ctx.quadraticCurveTo(cx + side * R * 0.95, cy - R * 0.1, cx + side * R * 0.78, cy + R * 0.1);
                    ctx.quadraticCurveTo(cx + side * R * 0.6, cy - R * 0.05, cx + side * R * 0.5, cy + R * 0.18);
                    ctx.quadraticCurveTo(cx + side * R * 0.35, cy - R * 0.02, cx, cy + R * 0.12);
                    ctx.fill();
                }
                // 身体
                ctx.beginPath(); ctx.ellipse(cx, cy + R * 0.02, R * 0.1, R * 0.22, 0, 0, Math.PI * 2); ctx.fill();
                // 耳
                ctx.beginPath(); ctx.arc(cx - R * 0.07, cy - R * 0.18, R * 0.05, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.arc(cx + R * 0.07, cy - R * 0.18, R * 0.05, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }
        },
        'petal': {
            name: '莲瓣纹',
            draw: function (ctx, s, color) {
                var cx = s / 2, cy = s / 2, R = s * 0.4;
                ctx.save();
                ctx.strokeStyle = color; ctx.lineWidth = s * 0.025;
                // 8 个莲瓣，瓣尖朝外，带内线
                for (var i = 0; i < 8; i++) {
                    ctx.save(); ctx.translate(cx, cy); ctx.rotate(i / 8 * Math.PI * 2);
                    ctx.beginPath();
                    ctx.moveTo(0, -R * 0.15);
                    ctx.quadraticCurveTo(-R * 0.3, -R * 0.55, 0, -R * 0.85);
                    ctx.quadraticCurveTo(R * 0.3, -R * 0.55, 0, -R * 0.15);
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.moveTo(0, -R * 0.3); ctx.lineTo(0, -R * 0.72);
                    ctx.stroke();
                    ctx.restore();
                }
                ctx.fillStyle = color;
                ctx.beginPath(); ctx.arc(cx, cy, R * 0.12, 0, Math.PI * 2); ctx.fill();
                ctx.restore();
            }
        },
        'banana': {
            name: '蕉叶纹',
            draw: function (ctx, s, color) {
                ctx.save();
                ctx.strokeStyle = color; ctx.lineWidth = s * 0.025;
                ctx.fillStyle = color; ctx.globalAlpha = 0.75;
                // 三片蕉叶，叶脉清晰
                for (var i = 0; i < 3; i++) {
                    var x = s * (0.22 + i * 0.28);
                    ctx.beginPath();
                    ctx.moveTo(x, s * 0.85);
                    ctx.quadraticCurveTo(x - s * 0.13, s * 0.45, x, s * 0.12);
                    ctx.quadraticCurveTo(x + s * 0.13, s * 0.45, x, s * 0.85);
                    ctx.fill();
                    ctx.globalAlpha = 1; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = s * 0.012;
                    ctx.beginPath(); ctx.moveTo(x, s * 0.8); ctx.lineTo(x, s * 0.18); ctx.stroke();
                    ctx.strokeStyle = color; ctx.lineWidth = s * 0.025; ctx.globalAlpha = 0.75;
                }
                ctx.restore();
            }
        },
        'vine': {
            name: '缠枝纹',
            draw: function (ctx, s, color, phase, cycles) {
                ctx.save();
                ctx.strokeStyle = color; ctx.lineWidth = s * 0.03; ctx.lineCap = 'round';
                // 连续波浪藤蔓（环绕时相位连续）
                var c = cycles == null ? 2 : cycles, start = phase || 0;
                ctx.beginPath();
                for (var x = 0; x <= s; x += 4) {
                    var y = s * 0.5 + Math.sin((start + x / s * c) * Math.PI * 2) * s * 0.16;
                    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.stroke();
                // 藤上卷叶
                ctx.fillStyle = color;
                for (var i = 0; i < 4; i++) {
                    var lx = s * (0.12 + i * 0.25);
                    var ly = s * 0.5 + Math.sin((start + (lx / s) * c) * Math.PI * 2) * s * 0.16;
                    ctx.beginPath();
                    ctx.ellipse(lx, ly, s * 0.07, s * 0.035, (i % 2 ? -0.6 : 0.6), 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }
        },
        'diamond': {
            name: '锦地菱纹',
            draw: function (ctx, s, color) {
                ctx.save();
                ctx.strokeStyle = color; ctx.lineWidth = s * 0.02;
                var n = 3, step = s / n;
                // 斜向交叉网格
                for (var i = -n; i <= n * 2; i++) {
                    ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step - s, s); ctx.stroke();
                    ctx.beginPath(); ctx.moveTo(i * step, s); ctx.lineTo(i * step - s, 0); ctx.stroke();
                }
                // 交点小菱
                ctx.fillStyle = color;
                for (var r = 0; r <= n; r++) for (var c = 0; c <= n; c++) {
                    var x = (r + c) * step * 0.5, y = (r - c + n) * step * 0.5;
                    if (x >= 0 && x <= s && y >= 0 && y <= s) {
                        ctx.beginPath();
                        ctx.moveTo(x, y - step * 0.1); ctx.lineTo(x + step * 0.1, y);
                        ctx.lineTo(x, y + step * 0.1); ctx.lineTo(x - step * 0.1, y);
                        ctx.fill();
                    }
                }
                ctx.restore();
            }
        },
        'fish': {
            name: '鱼纹',
            draw: function (ctx, s, color) {
                var cx = s / 2, cy = s / 2, R = s * 0.38;
                ctx.save();
                ctx.fillStyle = color;
                // 鱼身
                ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.62, R * 0.34, 0, 0, Math.PI * 2); ctx.fill();
                // 鱼尾
                ctx.beginPath();
                ctx.moveTo(cx - R * 0.55, cy);
                ctx.lineTo(cx - R * 0.95, cy - R * 0.36);
                ctx.lineTo(cx - R * 0.95, cy + R * 0.36);
                ctx.fill();
                // 背鳍
                ctx.beginPath();
                ctx.moveTo(cx - R * 0.1, cy - R * 0.28);
                ctx.lineTo(cx + R * 0.15, cy - R * 0.55);
                ctx.lineTo(cx + R * 0.3, cy - R * 0.25);
                ctx.fill();
                // 眼睛
                ctx.fillStyle = '#ffffff';
                ctx.beginPath(); ctx.arc(cx + R * 0.38, cy - R * 0.08, R * 0.09, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = color;
                ctx.beginPath(); ctx.arc(cx + R * 0.4, cy - R * 0.08, R * 0.04, 0, Math.PI * 2); ctx.fill();
                // 水线
                ctx.strokeStyle = color; ctx.lineWidth = s * 0.02;
                ctx.beginPath(); ctx.moveTo(cx - R * 0.7, cy + R * 0.6);
                ctx.quadraticCurveTo(cx, cy + R * 0.45, cx + R * 0.7, cy + R * 0.6); ctx.stroke();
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
        this.layers = [];
        this._ensureCanvas();
    }

    PatternManager.prototype._ensureCanvas = function () {
        if (this.canvas) return;
        this.canvas = document.createElement('canvas');
        this.canvas.width = CANVAS_SIZE;
        this.canvas.height = CANVAS_SIZE;
        this.ctx = this.canvas.getContext('2d');
        this.texture = new THREE.CanvasTexture(this.canvas);
        if (this.texture.encoding !== undefined && THREE.sRGBEncoding !== undefined) {
            this.texture.encoding = THREE.sRGBEncoding;
        }
        // 环绕一圈会跨越 u=0/1 接缝，纹理必须水平重复包裹，否则接缝处花纹被裁断
        if (THREE.RepeatWrapping !== undefined) {
            this.texture.wrapS = THREE.RepeatWrapping;
        }
        this._clearCanvas();
    };

    PatternManager.prototype._clearCanvas = function () {
        this.ctx.save();
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.globalAlpha = 1;
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        this.ctx.restore();
    };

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

    function clamp(v, lo, hi, def) {
        v = Number(v);
        if (!isFinite(v)) return def;
        return Math.max(lo, Math.min(hi, v));
    }

    // 生成某图层的所有单元中心 (u,v) 列表
    function layoutCenters(layer) {
        var L = layer.layout || {};
        var type = L.type || 'single';
        var u = layer.u, v = layer.v;
        var centers = [];
        if (type === 'ring') {
            var count = clamp(L.count, 1, 36, 8);
            var span = clamp(L.span, 0.05, 1, 1);
            // 环绕起点必须归一化到 [0,1)，否则从 u=0.5 起画一整圈时，
            // 后半单元中心 u>1 会画到 canvas 外被裁掉 → 缺一部分。取模让它绕回。
            var startU = ((u % 1) + 1) % 1;
            for (var i = 0; i < count; i++) {
                var rawU = startU + span * (count === 1 ? 0 : i / count);
                centers.push({
                    u: ((rawU % 1) + 1) % 1,  // 归一化到 [0,1)，跨接缝的单元由 _drawUnit 补画
                    v: v,
                    // 环绕相位：一圈总共 2 个周期，均分给 count 个单元；
                    // 每个单元画 2/count 个周期，起始相位 = i·2/count，首尾正好衔接。
                    phase: i * 2 / count,
                    cyclesPerUnit: 2 / count,
                    slotU: span / count      // 每个单元占的 UV 宽度（限制单元宽，避免重叠）
                });
            }
        } else if (type === 'grid') {
            var cols = clamp(L.cols, 1, 16, 3);
            var rows = clamp(L.rows, 1, 16, 3);
            var su = clamp(L.spacingU, 0.01, 1, 0.12);
            var sv = clamp(L.spacingV, 0.01, 1, 0.12);
            for (var r = 0; r < rows; r++) {
                for (var c = 0; c < cols; c++) {
                    var gv = v + (r - (rows - 1) / 2) * sv;
                    centers.push({
                        u: ((u + (c - (cols - 1) / 2) * su) % 1 + 1) % 1, // 取模防越界
                        v: Math.max(0.02, Math.min(0.98, gv)),          // v 限位在球面内
                        slotU: su,   // 横向槽宽=间距，单元宽不得超过它，否则重叠
                        slotV: sv    // 纵向槽高=间距
                    });
                }
            }
        } else {
            centers.push({ u: u, v: v });
        }
        return centers;
    }

    // 公开：给预览用，返回某 layout 的所有单元中心（和真实绘制完全同一套算法）
    PatternManager.prototype.getLayoutCenters = function (layout, u, v) {
        return layoutCenters({ u: u, v: v, layout: layout });
    };

    // 测量某 UV 高度 v 处，成型后的陶器相对球面 UV 的横向/纵向拉伸比。
    // 原理：球面 UV 的 u 绕一圈、v 按 acos(y/R) 分布；拉坯只改顶点位置不改 UV。
    // 于是在 UV 上等宽的花纹，贴到碗口(半径大)被拉宽、贴到碗身(母线短)被压扁。
    // 这里从几何体真实顶点测出实际弧长比，画花纹时反向缩放即可抵消。
    PatternManager.prototype._measureDistortion = function (v) {
        var fallback = { lateral: 1, longi: 1 };
        var mesh = this.engine && this.engine.clayMesh;
        if (!mesh || !mesh.geometry) return fallback;
        var geo = mesh.geometry;
        var pos = geo.attributes && geo.attributes.position;
        var uvA = geo.attributes && geo.attributes.uv;
        if (!pos || !uvA || !uvA.count) return fallback;

        // 只测一次并缓存（几何体顶点数 + 一个版本标记作为 key）
        var cacheKey = pos.count + '_' + (geo.uuid || '');
        if (this._distCache && this._distCache.key === cacheKey) {
            return this._distCache.data;
        }

        // 收集每个顶点按 v 分桶（横向半径 + 高度）
        var BANDS = 32;
        var bandR = new Float32Array(BANDS);   // 各桶平均实际半径 sqrt(x²+z²)
        var bandY = new Float32Array(BANDS);   // 各桶平均高度
        var bandN = new Uint32Array(BANDS);
        var i, b, vx, vy, vz, vu, vv, r;
        for (i = 0; i < uvA.count; i++) {
            vv = uvA.getY(i);
            b = Math.floor(vv * BANDS);
            if (b < 0) b = 0; if (b >= BANDS) b = BANDS - 1;
            vx = pos.getX(i); vy = pos.getY(i); vz = pos.getZ(i);
            r = Math.sqrt(vx * vx + vz * vz);
            bandR[b] += r; bandY[b] += vy; bandN[b]++;
        }
        for (b = 0; b < BANDS; b++) {
            if (bandN[b]) { bandR[b] /= bandN[b]; bandY[b] /= bandN[b]; }
        }

        // 每个桶：横向拉伸 = 实际半径 / 球面半径(sin(π(1-v)))
        // 纵向拉伸 = 相邻桶实际弧长 / 球面弧长(π·Δv)
        var data = [];
        var dv = 1 / BANDS;
        for (b = 0; b < BANDS; b++) {
            var vvCenter = (b + 0.5) * dv;
            var rSphere = Math.sin(Math.PI * (1 - vvCenter));
            var lateral = rSphere > 0.02 ? bandR[b] / rSphere : 1;
            // 纵向：用相邻桶的高度差 + 半径差算母线弧长
            var longi = 1;
            var arcPerV = Math.PI; // 默认球面：v 0~1 对应弧长 π·R(R≈1)
            var bn = Math.min(BANDS - 1, b + 1);
            if (bn > b && bandN[b] && bandN[bn]) {
                var dR = bandR[bn] - bandR[b];
                var dY = bandY[bn] - bandY[b];
                var arcActual = Math.sqrt(dR * dR + dY * dY);
                var arcSphere = Math.PI * dv; // 球面单位半径子午线弧长
                longi = arcSphere > 0 ? arcActual / arcSphere : 1;
                arcPerV = arcActual / dv; // 实际子午线总弧长(世界单位)
            }
            // 限位，避免极端值把花纹拉爆
            lateral = Math.max(0.5, Math.min(2.0, lateral));
            longi = Math.max(0.5, Math.min(2.0, longi));
            data.push({ lateral: lateral, longi: longi, radius: bandR[b], arcPerV: arcPerV });
        }
        this._distCache = { key: cacheKey, data: data };
        return data;
    };

    // 取某 v 的畸变比（近似到最近桶）
    PatternManager.prototype._distortionAt = function (v) {
        var data = this._measureDistortion(v);
        if (!data || !data.length) return { lateral: 1, longi: 1 };
        var BANDS = data.length;
        var b = Math.floor(v * BANDS);
        if (b < 0) b = 0; if (b >= BANDS) b = BANDS - 1;
        return data[b];
    };

    // 花纹贴到碗面后的实际世界尺寸（供预览贴片用，确保所见即所得）。
    // 花纹在 UV 上画成 size/lateral × size/longi（已逆畸变补偿），
    // 贴到碗上：u 方向占 2π·radius，v 方向占 arcPerV。
    // 所以最终世界宽 = (size/lateral)·2π·radius，高 = (size/longi)·arcPerV。
    PatternManager.prototype.getWorldSizeForUV = function (size, v) {
        var d = this._distortionAt(v);
        var radius = d.radius || 0.6;
        var arcPerV = d.arcPerV || Math.PI;
        var w = (size / (d.lateral || 1)) * 2 * Math.PI * radius;
        var h = (size / (d.longi || 1)) * arcPerV;
        return { width: w, height: h };
    };

    // 画单个纹样单元（含旋转/镜像/工艺）
    // phase/slotU/slotV：环绕/网格的相位与单元占位宽高，用于连续纹样衔接、避免重叠
    PatternManager.prototype._drawUnit = function (layer, u, v, phase, slotU, cyclesPerUnit, slotV) {
        var p = PATTERNS[layer.pattern];
        if (!p) return;

        var w = clamp(layer.width, 0.01, 0.8, 0.15) * CANVAS_SIZE;
        var h = clamp(layer.height, 0.01, 0.8, 0.15) * CANVAS_SIZE;
        // 逆畸变补偿：成型后 UV 沿用球面展开，碗口横向被拉宽、碗身纵向被压扁。
        // 画的时候按落点 v 处的实际拉伸比反向缩放，贴上去正好抵消 → 花纹不变形。
        var dist = this._distortionAt(v);
        w = w / dist.lateral;
        h = h / dist.longi;
        // 排列排列：单元尺寸不能超过分配的槽位，否则相邻单元重叠。
        // 环绕有 slotU(无 slotV)，网格两者都有。槽位是 UV 比例，w/h 已做过逆畸变补偿，直接比。
        if (slotU != null) {
            var slotW = slotU * CANVAS_SIZE;
            if (w > slotW) w = slotW;
        }
        if (slotV != null) {
            var slotH = slotV * CANVAS_SIZE;
            if (h > slotH) h = slotH;
        }
        var cx = u * CANVAS_SIZE;
        var cy = (1 - v) * CANVAS_SIZE; // UV v 向上，canvas y 向下
        var rot = clamp(layer.rotation, -360, 360, 0);
        var mirror = !!layer.mirror;
        var color = layer.color || '#2b5f8a';
        var method = layer.method || 'decal';
        // 环绕连续纹样：phase=起始周期偏移，cyclesPerUnit=本单元周期数；非环绕时 undefined → 用默认值
        var drawPhase = phase || 0;
        var drawCycles = cyclesPerUnit == null ? 2 : cyclesPerUnit;

        // 在给定中心 x 画一个单元（绘制主体）
        var self = this;
        function drawAt(centerX) {
            self.ctx.save();
            self.ctx.translate(centerX, cy);
            self.ctx.rotate(rot * Math.PI / 180);
            if (mirror) self.ctx.scale(-1, 1);
            // 模板函数按基准尺寸 CANVAS_SIZE 绘制，再缩放到目标宽高 —— 宽高独立生效
            self.ctx.translate(-w / 2, -h / 2);
            self.ctx.scale(w / CANVAS_SIZE, h / CANVAS_SIZE);
            if (method === 'spray') {
                // 喷花：半透明 + 轻微错位叠印，模拟喷雾的柔和边缘
                self.ctx.globalAlpha = 0.55;
                p.draw(self.ctx, CANVAS_SIZE, color, drawPhase, drawCycles);
                self.ctx.globalAlpha = 0.35;
                self.ctx.save();
                self.ctx.translate(CANVAS_SIZE * 0.012, CANVAS_SIZE * 0.012);
                p.draw(self.ctx, CANVAS_SIZE, color, drawPhase, drawCycles);
                self.ctx.restore();
            } else {
                // 贴花转印 / 辊筒印花：清晰边界
                self.ctx.globalAlpha = 1;
                p.draw(self.ctx, CANVAS_SIZE, color, drawPhase, drawCycles);
            }
            self.ctx.restore();
        }

        // 跨接缝补画：单元只要碰到画布左右边界，就在另一侧再画一份，
        // 配合 texture.wrapS=RepeatWrapping，环绕一圈的花纹在 u=0/1 接缝处无缝衔接。
        var halfW = w / 2;
        drawAt(cx);
        if (slotU != null) {
            if (cx - halfW < 0) drawAt(cx + CANVAS_SIZE);
            if (cx + halfW > CANVAS_SIZE) drawAt(cx - CANVAS_SIZE);
        }
    };

    // 重绘所有图层
    PatternManager.prototype.render = function () {
        // 几何体可能已变（拉坯成型/塑形），清掉畸变测量缓存重新测
        this._distCache = null;
        this._clearCanvas();
        for (var i = 0; i < this.layers.length; i++) {
            var layer = this.layers[i];
            if (layer.visible === false) continue;
            var centers = layoutCenters(layer);
            for (var j = 0; j < centers.length; j++) {
                this._drawUnit(layer, centers[j].u, centers[j].v,
                    centers[j].phase, centers[j].slotU, centers[j].cyclesPerUnit, centers[j].slotV);
            }
        }
        this._refresh();
    };

    /**
     * 添加一个花纹图层（核心 API）
     * @param {object} opt {pattern, method, u, v, width, height, rotation, mirror, color, layout}
     * @returns {number} 图层索引
     */
    PatternManager.prototype.addLayer = function (opt) {
        if (!this._attach()) return -1;
        var layer = {
            pattern: PATTERNS[opt.pattern] ? opt.pattern : 'plum',
            method: opt.method || 'decal',
            u: clamp(opt.u, 0, 1, 0.5),
            v: clamp(opt.v, 0, 1, 0.5),
            width: clamp(opt.width, 0.01, 0.8, 0.15),
            height: clamp(opt.height, 0.01, 0.8, 0.15),
            rotation: clamp(opt.rotation, -360, 360, 0),
            mirror: !!opt.mirror,
            color: opt.color || '#2b5f8a',
            layout: opt.layout || { type: 'single' },
            visible: true
        };
        this.layers.push(layer);
        this.render();
        return this.layers.length - 1;
    };

    PatternManager.prototype.removeLayer = function (index) {
        if (index < 0 || index >= this.layers.length) return false;
        this.layers.splice(index, 1);
        this.render();
        return true;
    };

    PatternManager.prototype.updateLayer = function (index, patch) {
        var layer = this.layers[index];
        if (!layer) return false;
        for (var k in patch) {
            if (patch.hasOwnProperty(k)) layer[k] = patch[k];
        }
        this.render();
        return true;
    };

    PatternManager.prototype.getLayers = function () {
        return this.layers.slice();
    };

    PatternManager.prototype.setLayerVisible = function (index, visible) {
        var layer = this.layers[index];
        if (!layer) return false;
        layer.visible = !!visible;
        this.render();
        return true;
    };

    // ---- 向后兼容的便捷方法（旧代码/旧测试调用）----
    PatternManager.prototype.applyDecal = function (patternKey, u, v, scale, color) {
        return this.addLayer({
            pattern: patternKey, method: 'decal', u: u, v: v,
            width: scale, height: scale, color: color, layout: { type: 'single' }
        }) >= 0;
    };
    PatternManager.prototype.applySpray = function (patternKey, u, v, scale, color) {
        return this.addLayer({
            pattern: patternKey, method: 'spray', u: u, v: v,
            width: scale, height: scale, color: color, layout: { type: 'single' }
        }) >= 0;
    };
    PatternManager.prototype.applyRoller = function (patternKey, v, repeats, color) {
        return this.addLayer({
            pattern: patternKey, method: 'roller', u: 0, v: v,
            width: 1 / Math.max(1, repeats) * 0.9, height: 0.12, color: color,
            layout: { type: 'ring', count: repeats, span: 1 }
        }) >= 0;
    };

    // 清除所有花纹（画布恢复白底，不影响顶点色釉色）
    PatternManager.prototype.clear = function () {
        this.layers = [];
        this._clearCanvas();
        this._refresh();
    };

    PatternManager.prototype.disable = function () {
        var mesh = this.engine.clayMesh;
        if (mesh && mesh.material && mesh.material.map === this.texture) {
            mesh.material.map = null;
            mesh.material.needsUpdate = true;
        }
        this.enabled = false;
    };

    PatternManager.prototype.getPatternKeys = function () { return Object.keys(PATTERNS); };
    PatternManager.prototype.getPatternName = function (key) {
        return PATTERNS[key] ? PATTERNS[key].name : key;
    };

    // 把指定纹样画到任意 Canvas 上下文（供 UI 缩略图/预览复用同一套绘制逻辑）
    // ctx: 2D context；key: 纹样 key；color: 颜色；x,y,size: 绘制区域
    PatternManager.prototype.drawPatternToCanvas = function (ctx, key, color, x, y, size) {
        var p = PATTERNS[key];
        if (!p || !ctx) return false;
        ctx.save();
        ctx.translate(x, y);
        p.draw(ctx, size, color || '#2b5f8a');
        ctx.restore();
        return true;
    };

    // 生成单个纹样的透明背景 Canvas（供 3D 预览贴片用）
    // 返回 canvas，纹样居中、背景透明
    PatternManager.prototype.createPatternCanvas = function (key, color, size) {
        size = size || 256;
        var cv = document.createElement('canvas');
        cv.width = size; cv.height = size;
        var ctx = cv.getContext('2d');
        // 透明背景（不 fillRect）
        this.drawPatternToCanvas(ctx, key, color, 0, 0, size);
        return cv;
    };

    global.THREE.PatternManager = PatternManager;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = PatternManager;
        module.exports.PATTERNS = PATTERNS;
    }
})(typeof window !== 'undefined' ? window : globalThis);
