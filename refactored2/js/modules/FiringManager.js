class FiringManager {
    constructor(engine) {
        this.engine = engine;
        
        this.glazeColor = new THREE.Color(0xffffff);
        this.glazeGloss = 0.7;
        this.currentKilnTemp = 25;
    }
    
    setGlazeColor(hexColor) {
        this.glazeColor.set(hexColor);
    }
    
    setGlazeGloss(value) {
        this.glazeGloss = Math.max(0, Math.min(100, value));
    }
    
    applyGlazePreset(name) {
        const presets = {
            tenmoku: { color: '#1a1a1a', gloss: 95 },
            yohen:   { color: '#223c7a', gloss: 92 },
            celadon: { color: '#7ec384', gloss: 80 },
            matteBlack: { color: '#222222', gloss: 20 },
            offWhite: { color: '#f5f3f0', gloss: 65 }
        };
        const p = presets[name];
        if (!p) return;
        this.setGlazeColor(p.color);
        this.setGlazeGloss(p.gloss);
    }
    
    startFiringProgram(stages) {
        const clayManager = this.engine.clayManager;
        if (!clayManager || !clayManager.clayMesh || !clayManager.clayMaterial) return;
        
        const tickMs = 100;
        const totalMs = stages.reduce((sum, s) => sum + Math.max(1, s.durationSec) * 1000, 0);
        const totalSteps = Math.floor(totalMs / tickMs);
        let currentStep = 0;
        
        const startColor = clayManager.baseClayColor.clone();
        const bisqueColor = new THREE.Color(0xE5D3B3);
        const startScale = clayManager.clayMesh.scale.x;
        const finalTargetTemp = stages.reduce((maxT, s) => s.targetTemp ? Math.max(maxT, s.targetTemp) : maxT, 800);
        const shrinkMax = THREE.MathUtils.mapLinear(Math.max(800, Math.min(1200, finalTargetTemp)), 800, 1200, 0.06, 0.12);
        
        const originalVertexColors = new Float32Array(clayManager.vertexColors);
        
        let elapsedMs = 0;
        let stageIndex = 0;
        let stageElapsedMs = 0;
        
        const interval = setInterval(() => {
            currentStep++;
            elapsedMs += tickMs;
            stageElapsedMs += tickMs;
            
            const pTotal = Math.min(1, elapsedMs / totalMs);
            const curStage = stages[stageIndex];
            const stageMs = Math.max(1, curStage.durationSec) * 1000;
            const pStage = Math.min(1, stageElapsedMs / stageMs);
            
            let label = '准备';
            let currentTemp = 25;
            
            if (curStage.type === 'ramp') {
                label = '升温';
                currentTemp = 25 + (curStage.targetTemp - 25) * pStage;
                const c1 = startColor.clone().lerp(bisqueColor, Math.min(1, pTotal * 0.6));
                const c2 = c1.clone().lerp(this.glazeColor, Math.min(1, pTotal * 0.2));
                clayManager.clayMaterial.color.copy(c2);
            } else if (curStage.type === 'hold') {
                label = '保温';
                currentTemp = curStage.targetTemp;
                this.applyGlazeFiringEffect(pStage, finalTargetTemp);
                
                if (clayManager.clayMaterial instanceof THREE.MeshPhysicalMaterial) {
                    const gloss = this.glazeGloss / 100;
                    clayManager.clayMaterial.clearcoat = 0.6 + gloss * 0.4;
                    clayManager.clayMaterial.clearcoatRoughness = 0.3 - gloss * 0.25;
                    clayManager.clayMaterial.roughness = 0.35 - gloss * 0.2;
                    clayManager.clayMaterial.reflectivity = 0.4 + gloss * 0.5;
                    clayManager.clayMaterial.needsUpdate = true;
                }
            } else if (curStage.type === 'cool') {
                label = '降温';
                currentTemp = curStage.targetTemp * (1 - pStage * 0.8);
                this.applyCrackleEffect(pStage, finalTargetTemp);
                
                const c = clayManager.clayMaterial.color.clone().lerp(this.glazeColor, 0.15 * (1 - pStage));
                clayManager.clayMaterial.color.copy(c);
            }
            
            const scale = startScale * (1.0 - shrinkMax * pTotal);
            clayManager.clayMesh.scale.set(scale, scale, scale);
            
            this.updateFiringProgress(pTotal);
            this.updateKilnStatusUI(currentTemp, label, totalMs, elapsedMs);
            
            if (stageElapsedMs >= stageMs) {
                stageIndex++;
                stageElapsedMs = 0;
            }
            
            if (currentStep >= totalSteps || stageIndex >= stages.length) {
                clearInterval(interval);
                clayManager.setWetness(55);
                clayManager.setHardness(25);
                
                this.applyFinalGlazeEffect(finalTargetTemp);
                
                this.startCooling();
            }
        }, tickMs);
    }
    
    applyGlazeFiringEffect(progress, temperature) {
        const clayManager = this.engine.clayManager;
        if (!clayManager || !clayManager.clayGeometry) return;
        
        const colorAttribute = clayManager.clayGeometry.attributes.color;
        const tempFactor = (temperature - 800) / 400;
        
        for (let i = 0; i < clayManager.vertices.length; i++) {
            const thickness = clayManager.glazeThickness[i];
            
            if (thickness > 0.01) {
                const originalR = clayManager.vertexColors[i * 3];
                const originalG = clayManager.vertexColors[i * 3 + 1];
                const originalB = clayManager.vertexColors[i * 3 + 2];
                
                const thicknessFactor = Math.min(1, thickness * 1.5);
                const saturationBoost = thicknessFactor * 0.3 * tempFactor;
                
                const avg = (originalR + originalG + originalB) / 3;
                let r = originalR + (originalR - avg) * saturationBoost;
                let g = originalG + (originalG - avg) * saturationBoost;
                let b = originalB + (originalB - avg) * saturationBoost;
                
                const brightnessBoost = thicknessFactor * 0.2 * progress;
                r = Math.min(1, r + brightnessBoost);
                g = Math.min(1, g + brightnessBoost);
                b = Math.min(1, b + brightnessBoost);
                
                colorAttribute.setXYZ(i, r, g, b);
            }
        }
        
        colorAttribute.needsUpdate = true;
    }
    
    applyCrackleEffect(progress, temperature) {
        if (progress < 0.5) return;
        
        const clayManager = this.engine.clayManager;
        if (!clayManager || !clayManager.clayGeometry) return;
        
        const crackleProgress = (progress - 0.5) * 2;
        const tempFactor = (temperature - 800) / 400;
        
        const colorAttribute = clayManager.clayGeometry.attributes.color;
        
        for (let i = 0; i < clayManager.vertices.length; i++) {
            const thickness = clayManager.glazeThickness[i];
            
            if (thickness > 0.3 && crackleProgress > 0) {
                const crackleIntensity = (thickness - 0.3) * 2 * crackleProgress * tempFactor;
                
                let r = colorAttribute.getX(i);
                let g = colorAttribute.getY(i);
                let b = colorAttribute.getZ(i);
                
                const crackleDarkening = crackleIntensity * 0.3;
                r = Math.max(0, r - crackleDarkening);
                g = Math.max(0, g - crackleDarkening);
                b = Math.max(0, b - crackleDarkening);
                
                colorAttribute.setXYZ(i, r, g, b);
            }
        }
        
        colorAttribute.needsUpdate = true;
    }
    
    applyFinalGlazeEffect(temperature) {
        const clayManager = this.engine.clayManager;
        if (!clayManager || !clayManager.clayGeometry) return;
        
        const colorAttribute = clayManager.clayGeometry.attributes.color;
        const tempFactor = (temperature - 800) / 400;
        
        for (let i = 0; i < clayManager.vertices.length; i++) {
            const thickness = clayManager.glazeThickness[i];
            
            if (thickness > 0.01) {
                const originalR = clayManager.vertexColors[i * 3];
                const originalG = clayManager.vertexColors[i * 3 + 1];
                const originalB = clayManager.vertexColors[i * 3 + 2];
                
                const thicknessFactor = Math.min(1, thickness * 1.5);
                
                const avg = (originalR + originalG + originalB) / 3;
                const saturationBoost = thicknessFactor * 0.4 * tempFactor;
                const brightnessBoost = thicknessFactor * 0.25 * tempFactor;
                
                let r = originalR + (originalR - avg) * saturationBoost + brightnessBoost;
                let g = originalG + (originalG - avg) * saturationBoost + brightnessBoost;
                let b = originalB + (originalB - avg) * saturationBoost + brightnessBoost;
                
                r = Math.max(0, Math.min(1, r));
                g = Math.max(0, Math.min(1, g));
                b = Math.max(0, Math.min(1, b));
                
                colorAttribute.setXYZ(i, r, g, b);
                
                clayManager.vertexColors[i * 3] = r;
                clayManager.vertexColors[i * 3 + 1] = g;
                clayManager.vertexColors[i * 3 + 2] = b;
            }
        }
        
        colorAttribute.needsUpdate = true;
        
        if (clayManager.clayMaterial instanceof THREE.MeshPhysicalMaterial) {
            const gloss = this.glazeGloss / 100;
            clayManager.clayMaterial.clearcoat = 0.8 + gloss * 0.2;
            clayManager.clayMaterial.clearcoatRoughness = 0.2 - gloss * 0.15;
            clayManager.clayMaterial.roughness = 0.25 - gloss * 0.15;
            clayManager.clayMaterial.reflectivity = 0.5 + gloss * 0.5;
            clayManager.clayMaterial.needsUpdate = true;
        }
    }
    
    updateFiringProgress(progress) {
        this.engine.triggerCallback('onFiringProgress', progress);
    }
    
    updateKilnStatusUI(currentTemp, label, totalMs, elapsedMs) {
        this.engine.triggerCallback('onTemperatureChanged', {
            currentTemp,
            label,
            totalMs,
            elapsedMs
        });
    }
    
    startCooling() {
        const coolingMinutes = 4 + Math.floor(Math.random() * 5);
        const coolingSeconds = coolingMinutes * 60;
        
        let elapsedSeconds = 0;
        const tickMs = 1000;
        
        const coolingInterval = setInterval(() => {
            elapsedSeconds += 1;
            const progress = Math.min(100, (elapsedSeconds / coolingSeconds) * 100);
            
            if (elapsedSeconds >= coolingSeconds) {
                clearInterval(coolingInterval);
            }
        }, tickMs);
    }
    
    // 更新方法，在动画循环中被调用
    update(deltaTime) {
        // FiringManager使用setInterval处理烧制过程，所以这里可以留空
        // 或者可以用来更新一些需要每帧更新的状态
        // 目前烧制逻辑在startFiringProgram中使用setInterval处理
    }
    
    // 启动烧制的便捷方法
    startFiring(targetTemp, heatingRate) {
        const stages = [
            {
                type: 'ramp',
                targetTemp: targetTemp,
                durationSec: Math.max(1, (targetTemp - 25) / heatingRate * 3600) // 转换为秒
            },
            {
                type: 'hold',
                targetTemp: targetTemp,
                durationSec: 300 // 保温5分钟
            },
            {
                type: 'cool',
                targetTemp: targetTemp,
                durationSec: 600 // 降温10分钟
            }
        ];
        this.startFiringProgram(stages);
    }
}
