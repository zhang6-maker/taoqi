class SelectionManager {
    constructor(engine) {
        this.engine = engine;
        this.selectedObject = null;
        this.previousEmissive = null;
    }
    
    selectObject(object) {
        if (this.selectedObject === object) return;
        
        this.clearSelection();
        
        if (object && object.material && object.material.emissive !== undefined) {
            this.previousEmissive = object.material.emissive.clone();
            object.material.emissive.setHex(0x444444);
            object.material.needsUpdate = true;
        }
        
        this.selectedObject = object;
        
        this.engine.emit('object:selected', { object: object });
        this.engine.emit('selection:changed', { object: object });
    }
    
    clearSelection() {
        if (this.selectedObject && this.previousEmissive) {
            if (this.selectedObject.material && this.selectedObject.material.emissive !== undefined) {
                this.selectedObject.material.emissive.copy(this.previousEmissive);
                this.selectedObject.material.needsUpdate = true;
            }
            this.previousEmissive = null;
        }
        
        const previousObject = this.selectedObject;
        this.selectedObject = null;
        
        this.engine.emit('object:deselected', { object: previousObject });
        this.engine.emit('selection:changed', { object: null });
    }
    
    getSelectedObject() {
        return this.selectedObject;
    }
    
    isSelected(object) {
        return this.selectedObject === object;
    }
}
