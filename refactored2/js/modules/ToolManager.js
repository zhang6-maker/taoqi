class ToolManager {
    constructor(engine) {
        this.engine = engine;
        this.currentTool = 'finger';
        this.toolSize = 30;
        this.toolStrength = 15;
        this.isSubtract = false;
    }
    
    setTool(tool) {
        this.currentTool = tool;
        this.engine.emit('tool:changed', { tool: tool });
    }
    
    getTool() {
        return this.currentTool;
    }
    
    setToolSize(size) {
        this.toolSize = size;
        this.engine.emit('tool:size_changed', { size: size });
    }
    
    getToolSize() {
        return this.toolSize;
    }
    
    setToolStrength(strength) {
        this.toolStrength = strength;
        this.engine.emit('tool:strength_changed', { strength: strength });
    }
    
    getToolStrength() {
        return this.toolStrength;
    }
    
    setSubtractMode(isSubtract) {
        this.isSubtract = isSubtract;
    }
    
    isSubtractMode() {
        return this.isSubtract;
    }
}
