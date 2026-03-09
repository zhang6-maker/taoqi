class GlazeManager {
    constructor(engine) {
        this.engine = engine;
        
        this.glazingMode = false;
        this.currentGlazeColor = new THREE.Color(0xffffff);
        this.brushSize = 0.15;
        this.brushHardness = 0.5;
        this.showThicknessMap = false;
        
        this.glazeHistory = [];
        this.glazePaintingStarted = false;
    }
    
    // 别名方法：toggleGlazingMode -> toggleMode
    toggleGlazingMode() {
        return this.toggleMode();
    }
    
    toggleMode() {
        this.glazingMode = !this.glazingMode;
        this.glazePaintingStarted = false;
        return this.glazingMode;
    }
    
    // 别名方法：setGlazeColor -> setColor
    setGlazeColor(hexColor) {
        return this.setColor(hexColor);
    }
    
    setColor(hexColor) {
        this.currentGlazeColor.set(hexColor);
    }
    
    // 别名方法：setBrushSize (already exists)
    setBrushSize(size) {
        this.brushSize = Math.max(0.05, Math.min(0.5, size));
    }
    
    // 别名方法：setBrushHardness (already exists)
    setBrushHardness(hardness) {
        this.brushHardness = Math.max(0, Math.min(1, hardness));
    }
    
    // 别名方法：undoGlaze -> undo
    undoGlaze() {
        return this.undo();
    }
    
    // 别名方法：clearGlaze -> clear
    clearGlaze() {
        return this.clear();
    }
    
    applyPainting(position) {
        const clayManager = this.engine.clayManager;
        if (!clayManager || !clayManager.clayMesh) return;
        
        const vertices = clayManager.vertices;
        const brushRadius = this.brushSize;
        const brushHardness = this.brushHardness;
        const glazeColor = this.currentGlazeColor;
        const thicknessIncrement = 0.05;
        
        let affectedVertices = 0;
        
        for (let i = 0; i < vertices.length; i++) {
            const vertex = vertices[i];
            const distance = vertex.distanceTo(position);
            
            if (distance < brushRadius) {
                const normalizedDistance = distance / brushRadius;
                
                let influence;
                if (brushHardness < 0.3) {
                    influence = Math.pow(1 - normalizedDistance, 2);
                } else if (brushHardness < 0.7) {
                    influence = Math.pow(1 - normalizedDistance, 3);
                } else {
                    influence = Math.pow(1 - normalizedDistance, 5);
                }
                
                if (influence > 0.01) {
                    const currentR = clayManager.vertexColors[i * 3];
                    const currentG = clayManager.vertexColors[i * 3 + 1];
                    const currentB = clayManager.vertexColors[i * 3 + 2];
                    
                    const mixFactor = influence * 0.3;
                    clayManager.vertexColors[i * 3] = currentR + (glazeColor.r - currentR) * mixFactor;
                    clayManager.vertexColors[i * 3 + 1] = currentG + (glazeColor.g - currentG) * mixFactor;
                    clayManager.vertexColors[i * 3 + 2] = currentB + (glazeColor.b - currentB) * mixFactor;
                    
                    clayManager.glazeThickness[i] = Math.min(1.0, clayManager.glazeThickness[i] + thicknessIncrement * influence);
                    
                    affectedVertices++;
                }
            }
        }
        
        if (affectedVertices > 0) {
            this.updateVertexColors();
        }
    }
    
    updateVertexColors() {
        const clayManager = this.engine.clayManager;
        if (!clayManager || !clayManager.clayGeometry) return;
        
        const colorAttribute = clayManager.clayGeometry.attributes.color;
        for (let i = 0; i < clayManager.vertices.length; i++) {
            colorAttribute.setXYZ(i, clayManager.vertexColors[i * 3], clayManager.vertexColors[i * 3 + 1], clayManager.vertexColors[i * 3 + 2]);
        }
        colorAttribute.needsUpdate = true;
    }
    
    saveState() {
        const clayManager = this.engine.clayManager;
        if (!clayManager) return;
        
        const state = {
            vertexColors: new Float32Array(clayManager.vertexColors),
            glazeThickness: new Float32Array(clayManager.glazeThickness)
        };
        
        this.glazeHistory.push(state);
        
        if (this.glazeHistory.length > 20) {
            this.glazeHistory.shift();
        }
    }
    
    undo() {
        if (this.glazeHistory.length === 0) return;
        
        const clayManager = this.engine.clayManager;
        if (!clayManager) return;
        
        const previousState = this.glazeHistory.pop();
        
        for (let i = 0; i < clayManager.vertexColors.length; i++) {
            clayManager.vertexColors[i] = previousState.vertexColors[i];
        }
        
        for (let i = 0; i < clayManager.glazeThickness.length; i++) {
            clayManager.glazeThickness[i] = previousState.glazeThickness[i];
        }
        
        this.updateVertexColors();
    }
    
    clear() {
        const clayManager = this.engine.clayManager;
        if (!clayManager) return;
        
        this.saveState();
        
        for (let i = 0; i < clayManager.vertexColors.length; i++) {
            clayManager.vertexColors[i] = 1.0;
        }
        
        for (let i = 0; i < clayManager.glazeThickness.length; i++) {
            clayManager.glazeThickness[i] = 0.0;
        }
        
        this.updateVertexColors();
    }
    
    toggleThicknessMap() {
        this.showThicknessMap = !this.showThicknessMap;
        
        const clayManager = this.engine.clayManager;
        if (!clayManager || !clayManager.clayGeometry) return;
        
        const colorAttribute = clayManager.clayGeometry.attributes.color;
        
        if (this.showThicknessMap) {
            for (let i = 0; i < clayManager.vertices.length; i++) {
                const thickness = clayManager.glazeThickness[i];
                
                let r, g, b;
                if (thickness < 0.33) {
                    const t = thickness / 0.33;
                    r = 0;
                    g = t;
                    b = 1 - t;
                } else if (thickness < 0.66) {
                    const t = (thickness - 0.33) / 0.33;
                    r = t;
                    g = 1;
                    b = 0;
                } else {
                    const t = (thickness - 0.66) / 0.34;
                    r = 1;
                    g = 1 - t;
                    b = 0;
                }
                
                colorAttribute.setXYZ(i, r, g, b);
            }
        } else {
            for (let i = 0; i < clayManager.vertices.length; i++) {
                colorAttribute.setXYZ(i, clayManager.vertexColors[i * 3], clayManager.vertexColors[i * 3 + 1], clayManager.vertexColors[i * 3 + 2]);
            }
        }
        
        colorAttribute.needsUpdate = true;
        
        return this.showThicknessMap;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = GlazeManager;
}
