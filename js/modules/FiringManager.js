class FiringManager {
    constructor(engine) {
        this.engine = engine;
        
        this.glazeColor = new THREE.Color(0xffffff);
        this.glazeGloss = 0.7;
        this.currentKilnTemp = 25;
        this.targetTemperature = 950;
        this.firingInProgress = false;
        this.coolingInProgress = false;
    }
    
    setGlazeColor(hexColor) {
        this.glazeColor.set(hexColor);
    }
    
    setGlazeGloss(value) {
        this.glazeGloss = Math.max(0, Math.min(100, value));
    }
    
    // 别名方法：setTargetTemperature
    setTargetTemperature(temp) {
        this.targetTemperature = Math.max(500, Math.min(1300, temp));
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
    
    // 别名方法：startFiring -> startFiringProgram
    startFiring(stages) {
        return this.startFiringProgram(stages);
    }
    
    startFiringProgram(stages) {
        const clayManager = this.engine.clayManager;
        if (!clayManager || !clayManager.clayMesh || !clayManager.clayMaterial) return;
        
        this.firingInProgress = true;
        this.engine.emit('firing:started');
        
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
        
        // 辅助函数：对 mesh 或者 group 及其子对象执行回调
        const traverseMesh = (mesh, fn) => {
            if (!mesh) return;
            if (mesh instanceof THREE.Group) {
                mesh.children.forEach(child => traverseMesh(child, fn));
            } else {
                fn(mesh);
            }
        };
        
        // 收集所有需要烧制的对象
        const firingObjects = [];
        
        // 添加原始泥料
        firingObjects.push({
            mesh: clayManager.clayMesh,
            material: clayManager.clayMaterial,
            startScale: startScale,
            isOriginal: true
        });
        
        // 添加新添加的泥料
        if (this.engine.newClayMeshes) {
            this.engine.newClayMeshes.forEach(mesh => {
                firingObjects.push({
                    mesh: mesh,
                    material: mesh.material,
                    startScale: mesh.scale.x,
                    isOriginal: false
                });
            });
        }
        
        // 添加把手
        if (this.engine.handles) {
            this.engine.handles.forEach(mesh => {
                firingObjects.push({
                    mesh: mesh,
                    material: mesh.material,
                    startScale: mesh.scale.x,
                    isOriginal: false
                });
            });
        }
        
        // 添加装饰
        if (this.engine.decorationMeshes) {
            this.engine.decorationMeshes.forEach(mesh => {
                firingObjects.push({
                    mesh: mesh,
                    material: mesh.material,
                    startScale: mesh.scale.x,
                    isOriginal: false
                });
            });
        }
        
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
                
                // 原始泥料颜色
                clayManager.clayMaterial.color.copy(c2);
                
                // 添加对象颜色（包括组内子对象）
                firingObjects.forEach(obj => {
                    if (!obj.isOriginal) {
                        traverseMesh(obj.mesh, m => {
                            if (m.material && m.material.color) m.material.color.copy(c2);
                        });
                    }
                });
            } else if (curStage.type === 'hold') {
                label = '保温';
                currentTemp = curStage.targetTemp;
                this.applyGlazeFiringEffect(pStage, finalTargetTemp);
                
                // 对所有对象应用釉色效果
                firingObjects.forEach(obj => {
                    traverseMesh(obj.mesh, m => {
                        if (m.material instanceof THREE.MeshPhysicalMaterial) {
                            const gloss = this.glazeGloss / 100;
                            m.material.clearcoat = 0.6 + gloss * 0.4;
                            m.material.clearcoatRoughness = 0.3 - gloss * 0.25;
                            m.material.roughness = 0.35 - gloss * 0.2;
                            m.material.reflectivity = 0.4 + gloss * 0.5;
                            m.material.needsUpdate = true;
                        }
                    });
                });
            } else if (curStage.type === 'cool') {
                label = '降温';
                currentTemp = curStage.targetTemp * (1 - pStage * 0.8);
                this.applyCrackleEffect(pStage, finalTargetTemp);
                
                // 原泥冷却颜色
                const c = clayManager.clayMaterial.color.clone().lerp(this.glazeColor, 0.15 * (1 - pStage));
                clayManager.clayMaterial.color.copy(c);
                
                // 添加对象冷却
                firingObjects.forEach(obj => {
                    if (!obj.isOriginal) {
                        traverseMesh(obj.mesh, m => {
                            if (m.material && m.material.color) {
                                const c2 = m.material.color.clone().lerp(this.glazeColor, 0.15 * (1 - pStage));
                                m.material.color.copy(c2);
                            }
                        });
                    }
                });
            }
            
            // 对所有对象应用缩放（收缩）
            firingObjects.forEach(obj => {
                const scale = obj.startScale * (1.0 - shrinkMax * pTotal);
                obj.mesh.scale.set(scale, scale, scale);
            });
            
            this.updateFiringProgress(pTotal);
            this.updateKilnStatusUI(currentTemp, label, totalMs, elapsedMs);
            
            // 触发进度事件
            this.engine.emit('firing:progress', { 
                progress: pTotal, 
                temperature: currentTemp,
                stage: label 
            });
            this.engine.emit('temperature:changed', { temperature: currentTemp });
            
            if (stageElapsedMs >= stageMs) {
                stageIndex++;
                stageElapsedMs = 0;
            }
            
            if (currentStep >= totalSteps || stageIndex >= stages.length) {
                clearInterval(interval);
                this.firingInProgress = false;
                clayManager.setWetness(55);
                clayManager.setHardness(25);
                
                this.applyFinalGlazeEffect(finalTargetTemp);
                
                this.startCooling();
                
                this.engine.emit('firing:completed');
            }
        }, tickMs);
    }
    
    // 基础方法实现（避免报错）
    updateFiringProgress(progress) {
        // 更新烧制进度UI
        const progressBar = document.getElementById('firingProgressBar');
        const progressText = document.getElementById('firingProgressText');
        
        if (progressBar) {
            progressBar.style.width = (progress * 100) + '%';
        }
        if (progressText) {
            progressText.textContent = Math.round(progress * 100) + '%';
        }
    }
    
    updateKilnStatusUI(currentTemp, label, totalMs, elapsedMs) {
        // 更新窑炉状态UI
        const statusText = document.getElementById('statusText');
        const currentTempEl = document.getElementById('currentTemp');
        
        if (statusText) {
            statusText.textContent = label;
        }
        if (currentTempEl) {
            currentTempEl.textContent = Math.round(currentTemp) + '°C';
        }
    }
    
    startCooling() {
        this.coolingInProgress = true;
        console.log('开始冷却阶段');
        
        // 冷却完成后重置状态
        setTimeout(() => {
            this.coolingInProgress = false;
            console.log('冷却完成');
        }, 5000);
    }
    
    applyFinalGlazeEffect(temperature) {
        const clayManager = this.engine.clayManager;
        if (!clayManager || !clayManager.clayGeometry) return;
        
        // 处理原始泥料的顶点颜色
        const colorAttribute = clayManager.clayGeometry.attributes.color;
        const tempFactor = (temperature - 800) / 400;
        
        for (let i = 0; i < clayManager.vertices.length; i++) {
            const thickness = clayManager.glazeThickness[i];
            
            if (thickness > 0.01) {
                const originalR = clayManager.vertexColors[i * 3];
                const originalG = clayManager.vertexColors[i * 3 + 1];
                const originalB = clayManager.vertexColors[i * 3 + 2];
                
                const thicknessFactor = Math.min(1, thickness * 1.5);
                
                // 简单的最终效果处理
                const brightnessBoost = thicknessFactor * 0.2;
                const r = Math.min(1, originalR + brightnessBoost);
                const g = Math.min(1, originalG + brightnessBoost);
                const b = Math.min(1, originalB + brightnessBoost);
                
                colorAttribute.setXYZ(i, r, g, b);
            }
        }
        
        colorAttribute.needsUpdate = true;
        
        // 对添加的对象应用最终颜色调整
        const allAddedObjects = [
            ...(this.engine.newClayMeshes || []),
            ...(this.engine.handles || []),
            ...(this.engine.decorationMeshes || [])
        ];
        
        const applyBoost = (mesh) => {
            if (mesh && mesh.material && mesh.material.color) {
                const currentColor = mesh.material.color;
                const brightnessBoost = 0.1;
                const r = Math.min(1, currentColor.r + brightnessBoost);
                const g = Math.min(1, currentColor.g + brightnessBoost);
                const b = Math.min(1, currentColor.b + brightnessBoost);
                mesh.material.color.setRGB(r, g, b);
                mesh.material.needsUpdate = true;
            }
        };
        const traverseObjs = (mesh) => {
            if (mesh instanceof THREE.Group) {
                mesh.children.forEach(child => traverseObjs(child));
            } else {
                applyBoost(mesh);
            }
        };
        allAddedObjects.forEach(obj => traverseObjs(obj));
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
    
    update(deltaTime) {
        // 更新烧制状态（如果需要每帧更新）
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = FiringManager;
}
