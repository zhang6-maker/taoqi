/**
 * UI Handlers - 全局UI处理函数
 * 注意：这些函数已被整合到UIManager类中，此文件保留用于兼容性
 * 建议使用 UIManager 类进行UI操作
 */

// 全局状态变量（已移至 UIManager 类中管理）
// 这些变量仅用于向后兼容，新代码应使用 UIManager 实例

/**
 * 设置当前工具
 * @param {string} tool - 工具名称
 */
function setTool(tool) {
    if (window.uiManager) {
        window.uiManager.setTool(tool);
    } else if (window.engine) {
        window.engine.setTool(tool);
    }
}

/**
 * 设置操作模式
 * @param {string} mode - 操作模式
 */
function setOperationMode(mode) {
    if (window.uiManager) {
        window.uiManager.setOperationMode(mode);
    } else if (window.engine) {
        window.engine.operationMode = mode;
    }
}

/**
 * 切换转盘旋转
 */
function toggleWheel() {
    if (window.uiManager) {
        window.uiManager.toggleWheel();
    } else if (window.engine) {
        const isRotating = window.engine.toggleWheel();
        const btn = document.getElementById('wheelToggleBtn');
        if (btn) {
            btn.textContent = isRotating ? '⏹️ 停止转盘' : '🎡 启动转盘';
        }
    }
}

/**
 * 设置转盘速度
 * @param {number} speed - 转速
 */
function setWheelSpeed(speed) {
    if (window.uiManager) {
        window.uiManager.setWheelSpeed(speed);
    } else if (window.engine) {
        window.engine.setWheelSpeed(parseInt(speed));
        const valueEl = document.getElementById('wheelSpeedValue');
        if (valueEl) valueEl.textContent = speed;
    }
}

/**
 * 更新原始泥料形状
 * @param {string} shape - 形状
 */
function updateOriginalClayShape(shape) {
    if (window.uiManager) {
        window.uiManager.updateOriginalClayShape(shape);
    } else if (window.engine) {
        window.engine.updateOriginalClayShape(shape);
    }
}

/**
 * 更新原始泥料大小
 * @param {number} size - 大小
 */
function updateOriginalClaySize(size) {
    if (window.uiManager) {
        window.uiManager.updateOriginalClaySize(size);
    } else if (window.engine) {
        window.engine.updateOriginalClaySize(parseFloat(size));
        const valueEl = document.getElementById('originalClaySizeValue');
        if (valueEl) valueEl.textContent = size;
    }
}

/**
 * 更新原始泥料旋转
 * @param {number} rotation - 旋转角度
 * @param {string} axis - 轴 (x, y, z)
 */
function updateOriginalClayRotation(rotation, axis) {
    if (window.uiManager) {
        window.uiManager.updateOriginalClayRotation(rotation, axis);
    } else if (window.engine) {
        window.engine.updateOriginalClayRotation(parseFloat(rotation), axis);
        const valueEl = document.getElementById(`originalClayRotation${axis.toUpperCase()}Value`);
        if (valueEl) valueEl.textContent = rotation + '°';
    }
}

/**
 * 设置泥料湿度
 * @param {number} wetness - 湿度值
 */
function setClayWetness(wetness) {
    if (window.uiManager) {
        window.uiManager.setClayWetness(wetness);
    } else if (window.engine) {
        window.engine.setClayWetness(parseInt(wetness));
        const valueEl = document.getElementById('clayWetnessValue');
        if (valueEl) valueEl.textContent = wetness;
    }
}

/**
 * 重置泥料
 */
function resetClay() {
    if (window.uiManager) {
        window.uiManager.resetClay();
    } else if (window.engine && window.engine.clayManager) {
        window.engine.clayManager.resetClay();
    }
}

/**
 * 清除选择
 */
function clearSelection() {
    if (window.uiManager) {
        window.uiManager.clearSelection();
    } else if (window.engine) {
        window.engine.clearObjectSelection();
    }
}

/**
 * 更新选中对象大小
 * @param {number} size - 大小
 */
function updateSelectedObjectSize(size) {
    if (window.uiManager) {
        window.uiManager.updateSelectedObjectSize(size);
    } else if (window.engine) {
        window.engine.updateSelectedObjectSize(parseFloat(size));
        const valueEl = document.getElementById('selectedObjectSizeValue');
        if (valueEl) valueEl.textContent = size;
    }
}

/**
 * 更新选中对象旋转
 * @param {number} rotation - 旋转角度
 * @param {string} axis - 轴
 */
function updateSelectedObjectRotation(rotation, axis) {
    if (window.uiManager) {
        window.uiManager.updateSelectedObjectRotation(rotation, axis);
    } else if (window.engine) {
        window.engine.updateSelectedObjectRotation(parseFloat(rotation), axis);
        const valueEl = document.getElementById(`selectedObjectRotation${axis.toUpperCase()}Value`);
        if (valueEl) valueEl.textContent = rotation + '°';
    }
}

/**
 * 显示添加泥料面板
 */
function showAddClayPanel() {
    const panel = document.getElementById('addClayPanel');
    if (panel) panel.style.display = 'flex';
}

/**
 * 取消添加泥料
 */
function cancelAddClay() {
    const panel = document.getElementById('addClayPanel');
    if (panel) panel.style.display = 'none';
}

/**
 * 确认添加泥料
 */
function confirmAddClay() {
    if (window.uiManager) {
        window.uiManager.confirmAddClay();
    }
    const panel = document.getElementById('addClayPanel');
    if (panel) panel.style.display = 'none';
}

/**
 * 撤销最后添加的泥料
 */
function undoLastAddedClay() {
    if (window.uiManager) {
        window.uiManager.undoLastAddedClay();
    } else if (window.engine && window.engine.newClayMeshes) {
        const lastClay = window.engine.newClayMeshes.pop();
        if (lastClay && window.engine.sceneManager) {
            window.engine.sceneManager.removeFromWheelGroup(lastClay);
        }
    }
}

/**
 * 删除选中的泥料
 */
function deleteSelectedClay() {
    if (window.uiManager) {
        window.uiManager.deleteSelectedClay();
    } else if (window.engine && window.engine.selectedObject) {
        const newClayMeshes = window.engine.newClayMeshes || [];
        const index = newClayMeshes.indexOf(window.engine.selectedObject);
        if (index !== -1) {
            newClayMeshes.splice(index, 1);
            window.engine.sceneManager.removeFromWheelGroup(window.engine.selectedObject);
            window.engine.clearObjectSelection();
        }
    }
}

/**
 * 显示添加把手面板
 */
function showAddHandlePanel() {
    const panel = document.getElementById('addHandlePanel');
    if (panel) panel.style.display = 'flex';
}

/**
 * 取消添加把手
 */
function cancelAddHandle() {
    const panel = document.getElementById('addHandlePanel');
    if (panel) panel.style.display = 'none';
}

/**
 * 确认添加把手
 */
function confirmAddHandle() {
    if (window.uiManager) {
        window.uiManager.confirmAddHandle();
    }
    const panel = document.getElementById('addHandlePanel');
    if (panel) panel.style.display = 'none';
}

/**
 * 撤销最后添加的把手
 */
function undoLastAddedHandle() {
    if (window.uiManager) {
        window.uiManager.undoLastAddedHandle();
    } else if (window.engine && window.engine.newHandleMeshes) {
        const lastHandle = window.engine.newHandleMeshes.pop();
        if (lastHandle && window.engine.sceneManager) {
            window.engine.sceneManager.removeFromWheelGroup(lastHandle);
        }
    }
}

/**
 * 删除选中的把手
 */
function deleteSelectedHandle() {
    if (window.uiManager) {
        window.uiManager.deleteSelectedHandle();
    } else if (window.engine && window.engine.selectedObject) {
        const newHandleMeshes = window.engine.newHandleMeshes || [];
        const index = newHandleMeshes.indexOf(window.engine.selectedObject);
        if (index !== -1) {
            newHandleMeshes.splice(index, 1);
            window.engine.sceneManager.removeFromWheelGroup(window.engine.selectedObject);
            window.engine.clearObjectSelection();
        }
    }
}

/**
 * 切换釉色涂抹模式
 */
function toggleGlazing() {
    if (window.uiManager) {
        window.uiManager.toggleGlazing();
    } else if (window.engine) {
        window.engine.toggleGlazing();
    }
}

/**
 * 设置釉色
 * @param {string} color - 颜色值
 */
function setGlazeColor(color) {
    if (window.uiManager) {
        window.uiManager.setGlazeColor(color);
    } else if (window.engine) {
        window.engine.setGlazeColor(color);
    }
}

/**
 * 设置笔刷大小
 * @param {number} size - 大小
 */
function setBrushSize(size) {
    if (window.uiManager) {
        window.uiManager.setBrushSize(size);
    } else if (window.engine) {
        window.engine.setBrushSize(parseFloat(size));
        const valueEl = document.getElementById('brushSizeValue');
        if (valueEl) valueEl.textContent = size;
    }
}

/**
 * 设置笔刷硬度
 * @param {number} hardness - 硬度
 */
function setBrushHardness(hardness) {
    if (window.uiManager) {
        window.uiManager.setBrushHardness(hardness);
    } else if (window.engine) {
        window.engine.setBrushHardness(parseFloat(hardness));
        const valueEl = document.getElementById('brushHardnessValue');
        if (valueEl) valueEl.textContent = hardness;
    }
}

/**
 * 撤销釉色
 */
function undoGlaze() {
    if (window.uiManager) {
        window.uiManager.undoGlaze();
    } else if (window.engine) {
        window.engine.undoGlaze();
    }
}

/**
 * 清除釉色
 */
function clearGlaze() {
    if (window.uiManager) {
        window.uiManager.clearGlaze();
    } else if (window.engine) {
        window.engine.clearGlaze();
    }
}

/**
 * 设置目标温度
 * @param {number} temp - 温度
 */
function setTargetTemperature(temp) {
    if (window.uiManager) {
        window.uiManager.setTargetTemperature(temp);
    } else if (window.engine) {
        window.engine.setTargetTemperature(parseInt(temp));
        const valueEl = document.getElementById('targetTempValue');
        if (valueEl) valueEl.textContent = temp;
    }
}

/**
 * 开始烧制
 */
function startFiring() {
    if (window.uiManager) {
        window.uiManager.startFiring();
    } else if (window.engine) {
        window.engine.startFiring();
    }
}

/**
 * 切换工作模式
 */
function switchMode() {
    if (window.uiManager) {
        window.uiManager.switchMode();
    } else if (window.engine) {
        window.engine.switchMode();
    }
}

/**
 * 保存项目
 */
function saveProject() {
    if (window.uiManager) {
        window.uiManager.saveProject();
    } else if (window.engine) {
        window.engine.saveProject();
    }
}

/**
 * 导出图片
 */
function exportImage() {
    if (window.uiManager) {
        window.uiManager.exportImage();
    } else if (window.engine) {
        window.engine.exportImage();
    }
}

/**
 * 导出模型
 */
function exportModel() {
    if (window.uiManager) {
        window.uiManager.exportModel();
    } else if (window.engine) {
        window.engine.exportModel();
    }
}

/**
 * 撤销操作
 */
function undo() {
    if (window.uiManager) {
        window.uiManager.undo();
    } else if (window.engine) {
        window.engine.undo();
    }
}

// 导出模块（如果支持）
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        setTool,
        setOperationMode,
        toggleWheel,
        setWheelSpeed,
        updateOriginalClayShape,
        updateOriginalClaySize,
        updateOriginalClayRotation,
        setClayWetness,
        resetClay,
        clearSelection,
        updateSelectedObjectSize,
        updateSelectedObjectRotation,
        showAddClayPanel,
        cancelAddClay,
        confirmAddClay,
        undoLastAddedClay,
        deleteSelectedClay,
        showAddHandlePanel,
        cancelAddHandle,
        confirmAddHandle,
        undoLastAddedHandle,
        deleteSelectedHandle,
        toggleGlazing,
        setGlazeColor,
        setBrushSize,
        setBrushHardness,
        undoGlaze,
        clearGlaze,
        setTargetTemperature,
        startFiring,
        switchMode,
        saveProject,
        exportImage,
        exportModel,
        undo
    };
}
