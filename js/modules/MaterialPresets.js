/**
 * MaterialPresets - 统一的装饰材质色泽预设（金/银/铁/铜/常规釉色）
 *
 * 供花纹贴花、浮雕压印、装饰实体、整体釉色共用同一套色泽定义。
 * 每个预设：{ color, metalness, roughness }，金属色有高 metalness + 低 roughness，
 * 搭配环境光/灯光呈现真实金属反射；非金属釉色 metalness=0。
 *
 * 注意：three.js 金属材质需要环境贴图(envMap)才有明显反射，纯色灯光下
 * 主要靠 color + 高光(clearcoat/roughness)体现。这里用偏亮的金属色 +
 * 低 roughness 让它在现有灯光下仍能看出"金/银/铁"的色泽差异。
 *
 * 全局挂载：THREE.MaterialPresets
 */
(function (global) {
    'use strict';

    // envIntensity: 环境反射强度。金银要强反射出金属光泽；铜铁是深色金属，
    // 强反射会把本身颜色冲淡成米白/看不清，所以调低、保留固有色。
    var PRESETS = {
        'default': { label: '原色', color: '#2b5f8a', metalness: 0.0, roughness: 0.35, envIntensity: 0.8 },
        'gold':    { label: '鎏金', color: '#FFD700', metalness: 0.85, roughness: 0.2, envIntensity: 1.4 },
        'silver':  { label: '银',   color: '#E8E8E8', metalness: 0.9,  roughness: 0.15, envIntensity: 1.4 },
        'copper':  { label: '紫铜', color: '#C05A20', metalness: 0.55, roughness: 0.35, envIntensity: 0.5 },
        'iron':    { label: '铁',   color: '#8792A4', metalness: 0.5,  roughness: 0.5,  envIntensity: 0.5 },
        'bronze':  { label: '青铜', color: '#7A6A3A', metalness: 0.55, roughness: 0.45, envIntensity: 0.5 }
    };

    var MaterialPresets = {
        presets: PRESETS,

        getKeys: function () {
            return Object.keys(PRESETS);
        },

        getLabel: function (key) {
            return (PRESETS[key] && PRESETS[key].label) || '原色';
        },

        getColor: function (key) {
            return (PRESETS[key] && PRESETS[key].color) || PRESETS['default'].color;
        },

        get: function (key) {
            return PRESETS[key] || PRESETS['default'];
        },

        // 把预设应用到一个 three.js 材质（color/metalness/roughness）
        applyToMaterial: function (material, key) {
            if (!material) return;
            var p = PRESETS[key] || PRESETS['default'];
            if (material.color && material.color.set) material.color.set(p.color);
            if ('metalness' in material) material.metalness = p.metalness;
            if ('roughness' in material) material.roughness = p.roughness;
            if ('clearcoat' in material) material.clearcoat = p.metalness > 0.5 ? 0.4 : 0.9;
            material.needsUpdate = true;
        },

        // 应用到一个 mesh 的材质（支持单材质或材质数组）
        applyToMesh: function (mesh, key) {
            if (!mesh || !mesh.material) return;
            if (Array.isArray(mesh.material)) {
                mesh.material.forEach(function (m) { MaterialPresets.applyToMaterial(m, key); });
            } else {
                MaterialPresets.applyToMaterial(mesh.material, key);
            }
        }
    };

    if (global.THREE) global.THREE.MaterialPresets = MaterialPresets;
    if (typeof module !== 'undefined' && module.exports) module.exports = MaterialPresets;
})(typeof window !== 'undefined' ? window : globalThis);
