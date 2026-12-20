/**
 * FBXBinaryExporter - 轻量 FBX 7.4 二进制导出器
 *
 * 为什么是二进制：Blender 2.8+ 移除了 ASCII FBX 导入，只认二进制 7.x；
 * Unity / Unreal / Maya / Max 同样支持二进制 7.4。这是唯一通用的子集。
 *
 * 只导出单个 THREE.Mesh（或一组 Mesh）的静态几何体：
 *   - Vertices / PolygonVertexIndex（三角面，末角取 ~index）
 *   - LayerElementNormal（ByPolygonVertex / Direct）
 *   - LayerElementColor（ByPolygonVertex / Direct）
 *   - Model 变换 + 一个占位材质
 * 不导骨骼、动画、贴图、蒙皮。
 *
 * 二进制规范参照 Blender io_scene_fbx/encode_bin.py：
 *   - magic: "Kaydara FBX Binary  \x00\x1a\x00"
 *   - version: 7400
 *   - 节点头 <3I: endOffset, propCount, propLength（7.4 用 uint32）
 *   - 紧接 uint8 nameLen + name bytes
 *   - 每个属性: uint8 typeCode + 载荷
 *     类型码: Y=int16 C=bool I=int32 L=int64 F=float32 D=float64
 *             S=string R=bytes（均带 uint32 长度前缀）
 *             i=int32[] f=float32[]（带 <3I: count, encoding=0, byteLength）
 *   - 有子节点的节点：子节点后写 13 字节 \0 sentinel
 *   - 文件尾: FOOT_ID + 4字节0 + 对齐padding + version(uint32) + 120字节0 + 16字节magic
 *
 * 全局挂载：THREE.FBXBinaryExporter
 * 用法：new THREE.FBXBinaryExporter().parse(meshOrGroup) -> ArrayBuffer
 */
(function (global) {
    'use strict';

    var THREE = global.THREE;
    if (!THREE) {
        throw new Error('FBXBinaryExporter 依赖全局 THREE，请先加载 three.min.js');
    }

    var MAGIC = 'Kaydara FBX Binary  \x00\x1a\x00';
    var VERSION = 7400;
    var FOOT_ID = [0xfa, 0xbc, 0xab, 0x09, 0xd0, 0xc8, 0xd4, 0x66,
                   0xb1, 0x76, 0xfb, 0x83, 0x1c, 0xf7, 0x26, 0x7e];
    var FOOT_TAIL = [0xf8, 0x5a, 0x8c, 0x6a, 0xde, 0xf5, 0xd9, 0x7e,
                     0xec, 0xe9, 0x0c, 0xe3, 0x75, 0x8f, 0x29, 0x0b];

    // 类型码（ASCII 字符的字节值）
    var T = {
        BOOL: 0x42,      // B
        CHAR: 0x43,      // C
        INT16: 0x59,     // Y
        INT32: 0x49,     // I
        INT64: 0x4c,     // L
        FLOAT32: 0x46,   // F
        FLOAT64: 0x44,   // D
        STRING: 0x53,    // S
        BYTES: 0x52,     // R
        INT32_ARRAY: 0x69,   // i
        INT64_ARRAY: 0x6c,   // l
        FLOAT32_ARRAY: 0x66, // f
        FLOAT64_ARRAY: 0x64  // d
    };

    // ---- 字节缓冲写入器（小端） ----
    function Writer() {
        this.chunks = [];
        this.length = 0;
    }
    Writer.prototype._push = function (u8) {
        this.chunks.push(u8);
        this.length += u8.length;
    };
    Writer.prototype.bytes = function (arr) {
        this._push(new Uint8Array(arr));
        return this;
    };
    Writer.prototype.u8 = function (v) {
        this._push(new Uint8Array([v & 0xff]));
        return this;
    };
    Writer.prototype.u32 = function (v) {
        var b = new Uint8Array(4);
        var dv = new DataView(b.buffer);
        dv.setUint32(0, v >>> 0, true);
        this._push(b);
        return this;
    };
    Writer.prototype.i32 = function (v) {
        var b = new Uint8Array(4);
        new DataView(b.buffer).setInt32(0, v, true);
        this._push(b);
        return this;
    };
    Writer.prototype.i64 = function (v) {
        // 手写 64 位小端，避免依赖 DataView.setInt64（部分浏览器不支持）
        var b = new Uint8Array(8);
        var dv = new DataView(b.buffer);
        var lo = v >>> 0;
        var hi = Math.floor(v / 4294967296) >>> 0;
        dv.setUint32(0, lo, true);
        dv.setUint32(4, hi, true);
        this._push(b);
        return this;
    };
    Writer.prototype.f32 = function (v) {
        var b = new Uint8Array(4);
        new DataView(b.buffer).setFloat32(0, v, true);
        this._push(b);
        return this;
    };
    Writer.prototype.f64 = function (v) {
        var b = new Uint8Array(8);
        new DataView(b.buffer).setFloat64(0, v, true);
        this._push(b);
        return this;
    };
    Writer.prototype.str = function (s) {
        var s8 = new TextEncoder().encode(s);
        this.u32(s8.length);
        this._push(s8);
        return this;
    };
    Writer.prototype.int32Array = function (arr) {
        var n = arr.length;
        this.u32(n).u32(0).u32(n * 4); // count, encoding=0(不压缩), byteLength
        var b = new Uint8Array(n * 4);
        var dv = new DataView(b.buffer);
        for (var i = 0; i < n; i++) dv.setInt32(i * 4, arr[i], true);
        this._push(b);
        return this;
    };
    Writer.prototype.float32Array = function (arr) {
        var n = arr.length;
        this.u32(n).u32(0).u32(n * 4);
        var b = new Uint8Array(n * 4);
        var dv = new DataView(b.buffer);
        for (var i = 0; i < n; i++) dv.setFloat32(i * 4, arr[i], true);
        this._push(b);
        return this;
    };
    Writer.prototype.float64Array = function (arr) {
        var n = arr.length;
        this.u32(n).u32(0).u32(n * 8);
        var b = new Uint8Array(n * 8);
        var dv = new DataView(b.buffer);
        for (var i = 0; i < n; i++) dv.setFloat64(i * 8, arr[i], true);
        this._push(b);
        return this;
    };
    Writer.prototype.toBuffer = function () {
        var total = this.length;
        var out = new Uint8Array(total);
        var ofs = 0;
        for (var i = 0; i < this.chunks.length; i++) {
            out.set(this.chunks[i], ofs);
            ofs += this.chunks[i].length;
        }
        return out.buffer;
    };

    // ---- FBX 节点树 ----
    function Node(name) {
        this.name = name || '';
        this.props = [];      // {type, value}
        this.children = [];
        this._endOffset = 0;
        this._propLength = 0;
    }
    Node.prototype.add = function (type, value) {
        this.props.push({ type: type, value: value });
        return this;
    };
    Node.prototype.i16 = function (v) { return this.add(T.INT16, v); };
    Node.prototype.bool = function (v) { return this.add(T.BOOL, v ? 1 : 0); };
    Node.prototype.i32 = function (v) { return this.add(T.INT32, v); };
    Node.prototype.i64 = function (v) { return this.add(T.INT64, v); };
    Node.prototype.f32 = function (v) { return this.add(T.FLOAT32, v); };
    Node.prototype.f64 = function (v) { return this.add(T.FLOAT64, v); };
    Node.prototype.str = function (v) { return this.add(T.STRING, v); };
    Node.prototype.bytes = function (v) { return this.add(T.BYTES, v); };
    Node.prototype.i32arr = function (v) { return this.add(T.INT32_ARRAY, v); };
    Node.prototype.f32arr = function (v) { return this.add(T.FLOAT32_ARRAY, v); };
    Node.prototype.f64arr = function (v) { return this.add(T.FLOAT64_ARRAY, v); };
    Node.prototype.child = function (n) { this.children.push(n); return n; };

    // 预计算某节点所有属性的字节长度
    function propBytes(p) {
        switch (p.type) {
            case T.BOOL: return 1;
            case T.CHAR: return 1;
            case T.INT16: return 2;
            case T.INT32: return 4;
            case T.INT64: return 8;
            case T.FLOAT32: return 4;
            case T.FLOAT64: return 8;
            case T.STRING:
            case T.BYTES:
                return 4 + (typeof p.value === 'string' ? new TextEncoder().encode(p.value).length : p.value.length);
            case T.INT32_ARRAY: return 12 + p.value.length * 4;
            case T.INT64_ARRAY: return 12 + p.value.length * 8;
            case T.FLOAT32_ARRAY: return 12 + p.value.length * 4;
            case T.FLOAT64_ARRAY: return 12 + p.value.length * 8;
            default: return 0;
        }
    }

    function calcPropLength(node) {
        var len = 0;
        for (var i = 0; i < node.props.length; i++) len += 1 + propBytes(node.props[i]); // 1字节类型码 + 载荷
        node._propLength = len;
    }

    function writeProp(w, p) {
        w.u8(p.type);
        switch (p.type) {
            case T.BOOL: w.u8(p.value); break;
            case T.CHAR: w.u8(p.value); break;
            case T.INT16:
                (function () { var b = new Uint8Array(2); new DataView(b.buffer).setInt16(0, p.value, true); w.bytes(b); })();
                break;
            case T.INT32: w.i32(p.value); break;
            case T.INT64: w.i64(p.value); break;
            case T.FLOAT32: w.f32(p.value); break;
            case T.FLOAT64: w.f64(p.value); break;
            case T.STRING: w.str(p.value); break;
            case T.BYTES:
                w.u32(p.value.length);
                w.bytes(p.value);
                break;
            case T.INT32_ARRAY: w.int32Array(p.value); break;
            case T.FLOAT32_ARRAY: w.float32Array(p.value); break;
            case T.FLOAT64_ARRAY: w.float64Array(p.value); break;
            default: break;
        }
    }

    // 递归计算 endOffset，严格按 Blender encode_bin.py 的规则：
    //   - 有子节点：最后一个子节点后写 13字节 sentinel
    //   - 无子节点：若不是父节点的最后一个子节点，也写 sentinel
    //   - 根节点：作为唯一顶层节点，isLast=true
    function needsSentinel(node, isLast) {
        if (node.children.length > 0) return true;
        // 照抄 Blender：无子节点时，仅当"无属性且非最后"才写 sentinel
        return (node.props.length === 0 && !isLast);
    }
    function calcOffsets(node, start, isLast) {
        calcPropLength(node);
        var nameBytes = new TextEncoder().encode(node.name).length;
        var pos = start + 12 + 1 + nameBytes + node._propLength;
        for (var i = 0; i < node.children.length; i++) {
            var childLast = (i === node.children.length - 1);
            pos = calcOffsets(node.children[i], pos, childLast);
        }
        if (needsSentinel(node, isLast)) pos += 13;
        node._endOffset = pos;
        return pos;
    }

    function writeNode(w, node, isLast) {
        w.u32(node._endOffset);
        w.u32(node.props.length);
        w.u32(node._propLength);
        var nameBytes = new TextEncoder().encode(node.name);
        w.u8(nameBytes.length);
        w.bytes(nameBytes);
        for (var i = 0; i < node.props.length; i++) writeProp(w, node.props[i]);
        for (var j = 0; j < node.children.length; j++) {
            writeNode(w, node.children[j], j === node.children.length - 1);
        }
        if (needsSentinel(node, isLast)) w.bytes(new Uint8Array(13));
    }

    // 构造 Properties70 的 P 属性。
    // FBX 约定 5 个属性: name, type, label, flags, value
    // Blender 导入器会校验 props[2] == label（如 UnitScaleFactor 的 label 必须是 "Number"）
    function prop(writerNode, name, typeLabel, label, value) {
        var p = new Node('P');
        p.str(name).str(typeLabel).str(label).str('');
        if (typeof value === 'number') {
            // "Number"/"double" 标签的值必须是 FLOAT64（Blender 断言）
            if (label === 'Number' || typeLabel === 'double') p.f64(value);
            else if (value % 1 === 0 && Math.abs(value) < 2147483647) p.i32(value);
            else p.f64(value);
        } else {
            p.i32(value);
        }
        writerNode.child(p);
    }

    function FBXBinaryExporter() {
        this.name = 'Pottery';
    }

    FBXBinaryExporter.prototype.parse = function (input, options) {
        options = options || {};
        var name = options.name || this.name;

        var meshes = [];
        if (input && input.isMesh) {
            meshes.push(input);
        } else if (input && input.traverse) {
            input.traverse(function (o) { if (o.isMesh) meshes.push(o); });
        }
        if (meshes.length === 0) {
            throw new Error('FBXBinaryExporter: 输入不是 Mesh 且不含任何 Mesh');
        }

        // FBX 二进制没有 root 容器：文件头之后是一组平级顶层节点
        var topNodes = [];
        var header = new Node('FBXHeaderExtension');
        topNodes.push(header);
        header.i32(1003); // FBXHeaderVersion
        header.i32(7400); // FBXVersion
        var creator = header.child(new Node('Creator'));
        creator.str('Taoqi FBXBinaryExporter');

        var settings = new Node('GlobalSettings');
        topNodes.push(settings);
        settings.i32(1000);
        var props70g = settings.child(new Node('Properties70'));
        prop(props70g, 'UpAxis', 'int', 'Integer', 1);
        prop(props70g, 'UpAxisSign', 'int', 'Integer', 1);
        prop(props70g, 'FrontAxis', 'int', 'Integer', 2);
        prop(props70g, 'FrontAxisSign', 'int', 'Integer', 1);
        prop(props70g, 'CoordAxis', 'int', 'Integer', 0);
        prop(props70g, 'CoordAxisSign', 'int', 'Integer', 1);
        prop(props70g, 'UnitScaleFactor', 'double', 'Number', 1.0);

        var defs = new Node('Definitions');
        topNodes.push(defs);
        defs.i32(100).i32(meshes.length * 2 + 1);
        var otGeo = defs.child(new Node('ObjectType')); otGeo.str('Geometry').i32(meshes.length);
        var otMod = defs.child(new Node('ObjectType')); otMod.str('Model').i32(meshes.length);
        var otMat = defs.child(new Node('ObjectType')); otMat.str('Material').i32(1);

        var objects = new Node('Objects');
        topNodes.push(objects);
        var connections = new Node('Connections');
        topNodes.push(connections);

        var geoIds = [];
        var modelIds = [];
        var id = 1000;
        var materialId = id++;

        for (var m = 0; m < meshes.length; m++) {
            var mesh = meshes[m];
            var g = mesh.geometry;
            if (!g || !g.getAttribute('position')) continue;

            var geoId = id++;
            var modelId = id++;
            geoIds.push(geoId);
            modelIds.push(modelId);

            var posAttr = g.getAttribute('position');
            var norAttr = g.getAttribute('normal');
            var colAttr = g.getAttribute('color');
            var idxAttr = g.getIndex();

            if (!norAttr && g.computeVertexNormals) {
                g.computeVertexNormals();
                norAttr = g.getAttribute('normal');
            }

            var vertices = [];
            var normals = [];
            var colors = [];
            var polyIdx = [];
            var v, vi, t, c;

            var triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(posAttr.count / 3);
            function src(k) { return idxAttr ? idxAttr.getX(k) : k; }

            for (v = 0; v < posAttr.count; v++) {
                vertices.push(posAttr.getX(v), posAttr.getY(v), posAttr.getZ(v));
            }
            for (t = 0; t < triCount; t++) {
                for (c = 0; c < 3; c++) {
                    vi = src(t * 3 + c);
                    polyIdx.push(c === 2 ? ~vi : vi);
                    if (norAttr) normals.push(norAttr.getX(vi), norAttr.getY(vi), norAttr.getZ(vi));
                    else normals.push(0, 1, 0);
                    if (colAttr) {
                        var a = colAttr.itemSize === 4 ? colAttr.getW(vi) : 1;
                        colors.push(colAttr.getX(vi), colAttr.getY(vi), colAttr.getZ(vi), a);
                    } else {
                        colors.push(1, 1, 1, 1);
                    }
                }
            }

            var geo = objects.child(new Node('Geometry'));
            // Geometry 节点只有 3 个属性：id, name\0\1Geometry, 'Mesh'
            // （Blender 靠 props[-1]=='Mesh' 识别；顶点等数据都是子节点）
            geo.i64(geoId).str('Geometry::' + name + '_' + m + '\x00\x01Geometry').str('Mesh');

            var gv = geo.child(new Node('GeometryVersion'));
            gv.i32(124);
            var vrt = geo.child(new Node('Vertices'));
            vrt.f64arr(vertices);

            var pvi = geo.child(new Node('PolygonVertexIndex'));
            pvi.i32arr(polyIdx);

            // LayerElement* 的数据全是子节点（Version/Name/Mapping/Ref/数组）
            var len = geo.child(new Node('LayerElementNormal'));
            len.i32(0);
            len.child(new Node('Version')).i32(101);
            len.child(new Node('Name')).str('');
            len.child(new Node('MappingInformationType')).str('ByPolygonVertex');
            len.child(new Node('ReferenceInformationType')).str('Direct');
            len.child(new Node('Normals')).f64arr(normals);

            var lec = geo.child(new Node('LayerElementColor'));
            lec.i32(0);
            lec.child(new Node('Version')).i32(101);
            lec.child(new Node('Name')).str('Col');
            lec.child(new Node('MappingInformationType')).str('ByPolygonVertex');
            lec.child(new Node('ReferenceInformationType')).str('Direct');
            lec.child(new Node('Colors')).f64arr(colors);

            // Layer 声明两种层元素
            var layer = geo.child(new Node('Layer'));
            layer.i32(0).i32(100);
            var leN = layer.child(new Node('LayerElement')); leN.str('LayerElementNormal').i32(0);
            var leC = layer.child(new Node('LayerElement')); leC.str('LayerElementColor').i32(0);

            // Model 节点 + 世界变换
            var model = objects.child(new Node('Model'));
            // Model 的 props[-2] 必须是 "name\x00\x01class"（Blender elem_split_name_class）
            model.i64(modelId).str('Model::' + name + '_' + m)
                 .str('Model::' + name + '_' + m + '\x00\x01Model');
            model.i32(232); // ModelVersion
            var mp = model.child(new Node('Properties70'));
            var pp = mesh.position || { x: 0, y: 0, z: 0 };
            var pr = mesh.rotation || { x: 0, y: 0, z: 0 };
            var ps = mesh.scale || { x: 1, y: 1, z: 1 };
            function addVec3(node, label, x, y, z) {
                var p = node.child(new Node('P'));
                p.str(label).str(label).str('').str('A').f64(x).f64(y).f64(z);
            }
            addVec3(mp, 'Lcl Translation', pp.x, pp.y, pp.z);
            addVec3(mp, 'Lcl Rotation',
                    (pr.x || 0) * 180 / Math.PI,
                    (pr.y || 0) * 180 / Math.PI,
                    (pr.z || 0) * 180 / Math.PI);
            addVec3(mp, 'Lcl Scaling', ps.x, ps.y, ps.z);
        }

        // 占位材质。FBX 约定 name/class 合在一个 string 里：
        // props[-2] = "Pottery\x00\x01Material"，props[-1] = version
        // （Blender 的 elem_split_name_class 会断言 props[-2] 是 STRING）
        var mat = objects.child(new Node('Material'));
        // Objects 下所有节点前三个属性必须是 LSS；且 props[-2] 必须是 "name\0\1class"
        mat.i64(materialId).str('').str(name + '\x00\x01Material').i32(102);

        // Connections
        for (var i = 0; i < geoIds.length; i++) {
            var c1 = connections.child(new Node('C'));
            c1.str('OO').i64(geoIds[i]).i64(modelIds[i]);
            var c2 = connections.child(new Node('C'));
            c2.str('OO').i64(modelIds[i]).i64(0);
            var c3 = connections.child(new Node('C'));
            c3.str('OO').i64(materialId).i64(modelIds[i]);
        }

        // ---- 写文件 ----
        var w = new Writer();
        // magic 里的 \x00\x1a\x00 用字节数组精确写入
        var magicStr = 'Kaydara FBX Binary  ';
        for (var mi = 0; mi < magicStr.length; mi++) w.u8(magicStr.charCodeAt(mi));
        w.bytes([0x00, 0x1a, 0x00]);
        w.u32(VERSION);

        // 逐个顶层节点：必须在写入前一刻用真实的 w.length 计算偏移，
        // 否则所有节点的 endOffset 都从同一个起点算，必然错位。
        for (var ti = 0; ti < topNodes.length; ti++) {
            var isLast = (ti === topNodes.length - 1);
            calcOffsets(topNodes[ti], w.length, isLast);
            writeNode(w, topNodes[ti], isLast);
        }

        // 空节点终止标记：endOffset=0 的 13 字节全零头，告诉解析器顶层节点结束。
        // Blender 主循环靠读到 end_offset==0 停止；参考 FBX 文件在 FOOT_ID 前
        // 同样有这段全零区。
        w.bytes(new Uint8Array(13));

        // 尾巴：FOOT_ID + 4字节0 + 对齐 + version + 120字节0 + 16字节magic
        w.bytes(FOOT_ID);
        w.bytes([0, 0, 0, 0]);
        var ofs = w.length;
        var pad = ((ofs + 15) & ~15) - ofs;
        if (pad === 0) pad = 16;
        w.bytes(new Uint8Array(pad));
        w.u32(VERSION);
        w.bytes(new Uint8Array(120));
        w.bytes(FOOT_TAIL);

        return w.toBuffer();
    };

    global.THREE.FBXBinaryExporter = FBXBinaryExporter;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = FBXBinaryExporter;
    }
})(typeof window !== 'undefined' ? window : globalThis);
