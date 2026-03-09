class UIManager {
    constructor(engine) {
        this.engine = engine;
        this.elements = {};
        this.initialized = false;
    }
    
    init() {
        this.cacheElements();
        this.setupEventListeners();
        this.initialized = true;
    }
    
    cacheElements() {
        const elementIds = [
            'selectedObjectSize',
            'selectedObjectSizeValue',
            'selectedObjectRotationX',
            'selectedObjectRotationXValue',
            'selectedObjectRotationY',
            'selectedObjectRotationYValue',
            'selectedObjectRotationZ',
            'selectedObjectRotationZValue',
            'selectionIndicator',
            'selectionIcon',
            'selectionStatus',
            'selectionDetail',
            'wheelSpeed',
            'wheelSpeedValue',
            'originalClayShape',
            'originalClaySize',
            'originalClaySizeValue',
            'originalClayRotationX',
            'originalClayRotationXValue',
            'originalClayRotationY',
            'originalClayRotationYValue',
            'originalClayRotationZ',
            'originalClayRotationZValue',
            'clayWetness',
            'clayWetnessValue',
            'targetTemp',
            'targetTempValue',
            'firingProgress',
            'firingStatus',
            'temperatureDisplay',
            'autoPullProgress',
            'glazeColor',
            'brushSize',
            'brushSizeValue',
            'brushHardness',
            'brushHardnessValue',
            'glazeGloss',
            'glazeGlossValue'
        ];
        
        elementIds.forEach(id => {
            this.elements[id] = document.getElementById(id);
        });
    }
    
    setupEventListeners() {
        this.engine.on('object:selected', () => this.updateSelectionUI());
        this.engine.on('object:deselected', () => this.updateSelectionUI());
        this.engine.on('selection:changed', () => this.updateSelectionUI());
        this.engine.on('clay:size_changed', (data) => this.updateClaySizeUI(data.size));
        this.engine.on('clay:rotation_changed', (data) => this.updateClayRotationUI(data.rotation, data.axis));
        this.engine.on('clay:wetness_changed', (data) => this.updateWetnessUI(data.wetness));
        this.engine.on('wheel:speed_changed', (data) => this.updateWheelSpeedUI(data.speed || data.rpm));
        this.engine.on('firing:progress', (data) => this.updateFiringProgressUI(data));
        this.engine.on('temperature:changed', (data) => this.updateTemperatureUI(data));
        this.engine.on('auto_pull:progress', (data) => this.updateAutoPullProgressUI(data));
        this.engine.on('glaze:color_changed', (data) => this.updateGlazeColorUI(data.color));
        this.engine.on('brush:size_changed', (data) => this.updateBrushSizeUI(data.size));
        this.engine.on('brush:hardness_changed', (data) => this.updateBrushHardnessUI(data.hardness));
        this.engine.on('glaze:gloss_changed', (data) => this.updateGlazeGlossUI(data.gloss));
    }
    
    updateSelectionUI() {
        const selectedObject = this.engine.selectionManager.getSelectedObject();
        const clayManager = this.engine.clayManager;
        const newClayMeshes = this.engine.newClayMeshes || [];
        const handles = this.engine.handles || [];
        
        if (!selectedObject) {
            this.updateSelectionIndicator(false);
            this.updateSelectedObjectControls(1.0, 0, 0, 0);
            return;
        }
        
        this.updateSelectionIndicator(true);
        
        let size = 1.0;
        let rotationX = 0;
        let rotationY = 0;
        let rotationZ = 0;
        
        if (selectedObject === clayManager.getClayMesh()) {
            size = clayManager.originalClaySize;
            rotationX = selectedObject.rotation.x * (180 / Math.PI);
            rotationY = selectedObject.rotation.y * (180 / Math.PI);
            rotationZ = selectedObject.rotation.z * (180 / Math.PI);
        } else if (newClayMeshes.includes(selectedObject)) {
            size = selectedObject.scale.x;
            rotationX = selectedObject.rotation.x * (180 / Math.PI);
            rotationY = selectedObject.rotation.y * (180 / Math.PI);
            rotationZ = selectedObject.rotation.z * (180 / Math.PI);
        } else if (handles.includes(selectedObject)) {
            size = selectedObject.scale.x;
            rotationX = selectedObject.rotation.x * (180 / Math.PI);
            rotationY = selectedObject.rotation.y * (180 / Math.PI);
            rotationZ = selectedObject.rotation.z * (180 / Math.PI);
        }
        
        this.updateSelectedObjectControls(size, rotationX, rotationY, rotationZ);
    }
    
    updateSelectionIndicator(isSelected) {
        const indicator = this.elements['selectionIndicator'];
        const icon = this.elements['selectionIcon'];
        const status = this.elements['selectionStatus'];
        const detail = this.elements['selectionDetail'];
        
        if (!indicator || !icon || !status || !detail) return;
        
        if (!isSelected) {
            indicator.style.borderColor = '#ddd';
            indicator.style.backgroundColor = '#f5f5f5';
            icon.textContent = '⭕';
            status.textContent = '未选中任何对象';
            status.style.color = '#999';
            detail.textContent = '点击场景中的泥料或把手进行选择';
            detail.style.color = '#999';
        } else {
            indicator.style.borderColor = '#4CAF50';
            indicator.style.backgroundColor = '#e8f5e9';
            icon.textContent = '✅';
            status.style.color = '#2e7d32';
            
            const selectedObject = this.engine.selectionManager.getSelectedObject();
            const clayManager = this.engine.clayManager;
            const newClayMeshes = this.engine.newClayMeshes || [];
            const handles = this.engine.handles || [];
            
            if (selectedObject === clayManager.getClayMesh()) {
                status.textContent = '已选中：原始泥料';
                detail.textContent = `形状：${this.getShapeName(clayManager.originalClayShape)} | 大小：${clayManager.originalClaySize.toFixed(1)}`;
            } else if (newClayMeshes.includes(selectedObject)) {
                const index = newClayMeshes.indexOf(selectedObject);
                const shapeName = selectedObject.userData && selectedObject.userData.shape ? this.getShapeName(selectedObject.userData.shape) : '未知';
                status.textContent = `已选中：泥料 ${index + 1}`;
                detail.textContent = `形状：${shapeName} | 大小：${selectedObject.scale.x.toFixed(1)}`;
            } else if (handles.includes(selectedObject)) {
                const index = handles.indexOf(selectedObject);
                const handleType = selectedObject.userData && selectedObject.userData.handleType ? selectedObject.userData.handleType : '未知';
                status.textContent = `已选中：把手 ${index + 1}`;
                detail.textContent = `类型：${this.getHandleTypeName(handleType)} | 大小：${selectedObject.scale.x.toFixed(1)}`;
            }
            
            detail.style.color = '#2e7d32';
        }
    }
    
    updateSelectedObjectControls(size, rotationX, rotationY, rotationZ) {
        const sizeSlider = this.elements['selectedObjectSize'];
        const sizeValue = this.elements['selectedObjectSizeValue'];
        const rotationXSlider = this.elements['selectedObjectRotationX'];
        const rotationXValue = this.elements['selectedObjectRotationXValue'];
        const rotationYSlider = this.elements['selectedObjectRotationY'];
        const rotationYValue = this.elements['selectedObjectRotationYValue'];
        const rotationZSlider = this.elements['selectedObjectRotationZ'];
        const rotationZValue = this.elements['selectedObjectRotationZValue'];
        
        if (sizeSlider && sizeValue) {
            sizeSlider.value = size;
            sizeValue.textContent = size.toFixed(1);
        }
        
        if (rotationXSlider && rotationXValue) {
            rotationXSlider.value = rotationX;
            rotationXValue.textContent = Math.round(rotationX) + '°';
        }
        
        if (rotationYSlider && rotationYValue) {
            rotationYSlider.value = rotationY;
            rotationYValue.textContent = Math.round(rotationY) + '°';
        }
        
        if (rotationZSlider && rotationZValue) {
            rotationZSlider.value = rotationZ;
            rotationZValue.textContent = Math.round(rotationZ) + '°';
        }
    }
    
    updateClaySizeUI(size) {
        const sizeSlider = this.elements['originalClaySize'];
        const sizeValue = this.elements['originalClaySizeValue'];
        
        if (sizeSlider) sizeSlider.value = size;
        if (sizeValue) sizeValue.textContent = size;
    }
    
    updateClayRotationUI(rotation, axis) {
        const slider = this.elements[`originalClayRotation${axis.toUpperCase()}`];
        const value = this.elements[`originalClayRotation${axis.toUpperCase()}Value`];
        
        if (slider) slider.value = rotation;
        if (value) value.textContent = rotation + '°';
    }
    
    updateWetnessUI(wetness) {
        const slider = this.elements['clayWetness'];
        const value = this.elements['clayWetnessValue'];
        
        if (slider) slider.value = wetness;
        if (value) value.textContent = wetness;
    }
    
    updateWheelSpeedUI(speed) {
        const slider = this.elements['wheelSpeed'];
        const value = this.elements['wheelSpeedValue'];
        
        if (slider) slider.value = speed;
        if (value) value.textContent = speed;
    }
    
    updateFiringProgressUI(data) {
        const progressBar = this.elements['firingProgress'];
        const statusText = this.elements['firingStatus'];
        
        if (progressBar && data.progress !== undefined) {
            progressBar.style.width = `${data.progress * 100}%`;
        }
        
        if (statusText && data.label) {
            statusText.textContent = data.label;
        }
    }
    
    updateTemperatureUI(data) {
        const tempDisplay = this.elements['temperatureDisplay'];
        const tempSlider = this.elements['targetTemp'];
        const tempValue = this.elements['targetTempValue'];
        
        if (tempDisplay && data.temperature !== undefined) {
            tempDisplay.textContent = `${Math.round(data.temperature)}°C`;
        }
        
        if (tempSlider && data.targetTemp !== undefined) {
            tempSlider.value = data.targetTemp;
        }
        
        if (tempValue && data.targetTemp !== undefined) {
            tempValue.textContent = data.targetTemp;
        }
    }
    
    updateAutoPullProgressUI(data) {
        const progressBar = this.elements['autoPullProgress'];
        
        if (progressBar && data.progress !== undefined) {
            progressBar.style.width = `${data.progress * 100}%`;
        }
    }
    
    updateGlazeColorUI(color) {
        const colorInput = this.elements['glazeColor'];
        
        if (colorInput && color) {
            colorInput.value = color;
        }
    }
    
    updateBrushSizeUI(size) {
        const slider = this.elements['brushSize'];
        const value = this.elements['brushSizeValue'];
        
        if (slider) slider.value = size;
        if (value) value.textContent = size;
    }
    
    updateBrushHardnessUI(hardness) {
        const slider = this.elements['brushHardness'];
        const value = this.elements['brushHardnessValue'];
        
        if (slider) slider.value = hardness;
        if (value) value.textContent = hardness;
    }
    
    updateGlazeGlossUI(gloss) {
        const slider = this.elements['glazeGloss'];
        const value = this.elements['glazeGlossValue'];
        
        if (slider) slider.value = gloss;
        if (value) value.textContent = Math.round(gloss * 100);
    }
    
    getShapeName(shape) {
        const shapeNames = {
            'sphere': '球体',
            'cube': '立方体',
            'cylinder': '圆柱体',
            'cone': '圆锥体',
            'torus': '圆环体',
            'dodecahedron': '十二面体',
            'icosahedron': '二十面体',
            'octahedron': '八面体'
        };
        return shapeNames[shape] || shape;
    }
    
    getHandleTypeName(type) {
        const typeNames = {
            'simple': '简单把手',
            'ear': '耳型把手',
            'flower': '花型把手',
            'spiral': '螺旋把手',
            'double_loop': '双环把手',
            'twisted': '扭曲把手'
        };
        return typeNames[type] || type;
    }
}
