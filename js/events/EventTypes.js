const EventTypes = {
    // 场景相关事件
    SCENE_READY: 'scene:ready',
    SCENE_UPDATED: 'scene:updated',
    
    // 相机相关事件
    CAMERA_MOVED: 'camera:moved',
    CAMERA_ROTATED: 'camera:rotated',
    
    // 泥料相关事件
    CLAY_CREATED: 'clay:created',
    CLAY_UPDATED: 'clay:updated',
    CLAY_RESET: 'clay:reset',
    CLAY_SHAPE_CHANGED: 'clay:shape_changed',
    CLAY_SIZE_CHANGED: 'clay:size_changed',
    CLAY_ROTATION_CHANGED: 'clay:rotation_changed',
    CLAY_WETNESS_CHANGED: 'clay:wetness_changed',
    
    // 捏造型相关事件
    SCULPTING_STARTED: 'sculpting:started',
    SCULPTING_ENDED: 'sculpting:ended',
    SCULPTING_APPLIED: 'sculpting:applied',
    
    // 工具相关事件
    TOOL_CHANGED: 'tool:changed',
    TOOL_SIZE_CHANGED: 'tool:size_changed',
    TOOL_STRENGTH_CHANGED: 'tool:strength_changed',
    
    // 转盘相关事件
    WHEEL_STARTED: 'wheel:started',
    WHEEL_STOPPED: 'wheel:stopped',
    WHEEL_SPEED_CHANGED: 'wheel:speed_changed',
    WHEEL_TOGGLED: 'wheel:toggled',
    
    // 新增泥料相关事件
    NEW_CLAY_ADDED: 'new_clay:added',
    NEW_CLAY_REMOVED: 'new_clay:removed',
    NEW_CLAY_PREVIEW_UPDATED: 'new_clay:preview_updated',
    
    // 把手相关事件
    HANDLE_ADDED: 'handle:added',
    HANDLE_REMOVED: 'handle:removed',
    HANDLE_PREVIEW_UPDATED: 'handle:preview_updated',
    
    // 选择相关事件
    OBJECT_SELECTED: 'object:selected',
    OBJECT_DESELECTED: 'object:deselected',
    SELECTION_CHANGED: 'selection:changed',
    
    // 对象操作相关事件
    OBJECT_ROTATED: 'object:rotated',
    OBJECT_SCALED: 'object:scaled',
    OBJECT_COPIED: 'object:copied',
    
    // 旋转相关事件
    ROTATION_STARTED: 'rotation:started',
    ROTATION_ENDED: 'rotation:ended',
    ROTATION_CHANGED: 'rotation:changed',
    
    // 自动拉坯相关事件
    AUTO_PULL_STARTED: 'auto_pull:started',
    AUTO_PULL_PROGRESS: 'auto_pull:progress',
    AUTO_PULL_COMPLETED: 'auto_pull:completed',
    
    // 烧制相关事件
    FIRING_STARTED: 'firing:started',
    FIRING_PROGRESS: 'firing:progress',
    FIRING_COMPLETED: 'firing:completed',
    FIRING_FAILED: 'firing:failed',
    TEMPERATURE_CHANGED: 'temperature:changed',
    
    // 釉色相关事件
    GLAZE_MODE_TOGGLED: 'glaze:mode_toggled',
    GLAZE_COLOR_CHANGED: 'glaze:color_changed',
    GLAZE_APPLIED: 'glaze:applied',
    GLAZE_CLEARED: 'glaze:cleared',
    GLAZE_GLOSS_CHANGED: 'glaze:gloss_changed',
    BRUSH_SIZE_CHANGED: 'brush:size_changed',
    BRUSH_HARDNESS_CHANGED: 'brush:hardness_changed',
    
    // 撤销相关事件
    STATE_SAVED: 'state:saved',
    STATE_RESTORED: 'state:restored',
    UNDO_PERFORMED: 'undo:performed',
    
    // 导出相关事件
    PROJECT_SAVED: 'project:saved',
    IMAGE_EXPORTED: 'image:exported',
    MODEL_EXPORTED: 'model:exported',
    
    // 模式切换相关事件
    MODE_CHANGED: 'mode:changed',
    OPERATION_MODE_CHANGED: 'operation_mode:changed',
    
    // UI更新事件（由引擎发出，UI监听）
    UI_UPDATE_REQUESTED: 'ui:update_requested',
    UI_REFRESH_REQUIRED: 'ui:refresh_required'
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = EventTypes;
}
