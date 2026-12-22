class UIManager {
    constructor(engine) {
        this.engine = engine;
        
        this.currentMode = 'making';
        this.currentTool = 'finger';
        this.operationMode = 'sculpt';
        
        this.isGlazingMode = false;
        
        this.brushSize = 0.1;
        this.brushHardness = 0.5;
        this.glazeGloss = 0.8;
        this.glazeColor = '#ffffff';

        // 花纹装饰系统（贴花转印/喷花/辊筒印花）
        this.patternManager = (typeof THREE !== 'undefined' && THREE.PatternManager)
            ? new THREE.PatternManager(engine) : null;
        this.reliefManager = (typeof THREE !== 'undefined' && THREE.ReliefManager)
            ? new THREE.ReliefManager(engine, this.patternManager) : null;
        this.reliefBrushMode = false; // 浮雕/阴刻笔刷模式
        this.reliefPickPoint = null;  // 浮雕取点 UV
        this.reliefBrushCursor = null; // 浮雕笔刷可见光标（环形，跟随鼠标显示位置/范围）
        this.reliefStampActive = false; // 浮雕盖章模式：鼠标移动实时预览花纹，点击压印
        this.reliefPreview = null;      // 浮雕盖章半透明花纹预览贴片
        this._reliefGhosts = [];        // 浮雕排列预览的其余半透明贴片（环绕/网格）
        this.reliefPendingUV = null;    // 当前预览落点 UV
        this._reliefPreviewTimer = 0;   // 真实管线预览节流时间戳
        this._reliefBrushPrevUV = null; // 自由笔触上一落点（连笔画用）
        this.stampMode = false;      // 盖章模式：点陶器表面直接印花纹
        this.stampPreview = null;    // 盖章预览贴片
        this.stampPending = null;    // 待确认的预览位置（UV+世界点+法线）
        this.stampPinned = false;    // 是否已点击定位等待确认
        // 弹窗实时预览（装饰工具同款）：打开弹窗即在陶器上显示半透明纹样，调参实时更新
        this.patternDialogActive = false; // 花纹弹窗预览是否激活
        this.dialogPreview = null;        // 弹窗预览贴片（半透明真实纹样）
        this._layoutGhosts = [];          // 环绕/网格排列的半透明副本（确认/取消时必须一起清理）
        this.dialogPreviewSpot = null;    // 预览当前落点 {u,v,point,normal}
        this.editingLayerIndex = -1; // 正在拖动编辑的图层索引（-1=无）
        this.layerHandle = null;     // 图层拖动手柄（3D 贴片）
        this._draggingLayer = false;
        this.patternPreview = false; // 花纹模型预览（临时隐藏窑炉）

        this.selectedObject = null;

        // 花纹弹窗原本嵌在 .control-panel 内，该容器有 backdrop-filter 会创建包含块，
        // 导致内部 position:fixed 相对左栏(320px)而非视口定位 → 弹窗溢出被切。
        // 把它移到 body 下，fixed 就相对视口，right:24px 正常生效。
        this._detachPatternPanelToBody();

        this._initializeEventListeners();
        this._setupUIControls();
    }

    _detachPatternPanelToBody() {
        // 花纹弹窗和浮雕弹窗都嵌在 .control-panel 内（backdrop-filter 包含块），移到 body 才能相对视口定位
        ['addPatternPanel', 'reliefPanel'].forEach(function (id) {
            const panel = document.getElementById(id);
            if (panel && panel.parentElement !== document.body) {
                document.body.appendChild(panel);
            }
        });
    }
    
    _initializeEventListeners() {
        this.engine.on('scene:ready', () => this._onSceneReady());
        this.engine.on('camera:moved', () => this._onCameraMoved());
        this.engine.on('camera:rotated', () => this._onCameraRotated());
        this.engine.on('clay:created', () => this._onClayCreated());
        this.engine.on('clay:updated', () => this._onClayUpdated());
        this.engine.on('clay:reset', () => this._onClayReset());
        this.engine.on('clay:shape_changed', (data) => this._onClayShapeChanged(data));
        this.engine.on('clay:size_changed', (data) => this._onClaySizeChanged(data));
        this.engine.on('clay:rotation_changed', (data) => this._onClayRotationChanged(data));
        this.engine.on('clay:wetness_changed', (data) => this._onClayWetnessChanged(data));
        this.engine.on('wheel:speed_changed', (data) => this._onWheelSpeedChanged(data));
        this.engine.on('wheel:toggled', (data) => this._onWheelToggled(data));
        this.engine.on('tool:changed', (data) => this._onToolChanged(data));
        this.engine.on('selection:changed', (data) => this._onSelectionChanged(data));
        this.engine.on('object:rotated', (data) => this._onObjectRotated(data));
        this.engine.on('object:scaled', (data) => this._onObjectScaled(data));
        this.engine.on('firing:started', () => this._onFiringStarted());
        this.engine.on('firing:progress', (data) => this._onFiringProgress(data));
        this.engine.on('firing:completed', () => this._onFiringCompleted());
        this.engine.on('temperature:changed', (data) => this._onTemperatureChanged(data));
        this.engine.on('auto_pull:progress', (data) => this._onAutoPullProgress(data));
    }
    
    _setupUIControls() {
        this._setupModeSwitch();
        this._setupToolButtons();
        this._setupWheelControls();
        this._setupClayControls();
        this._setupGlazeControls();
        this._setupPatternControls();
        this._setupReliefControls();
        this._setupStampInteraction();
        this._setupLayerDrag();
        this._setupFiringControls();
        this._setupOperationModeControls();
        this._setupExportControls();
        this._setupViewControls();
        this.initToolOptions();
    }
    
    _setupModeSwitch() {
        const switchModeBtn = document.getElementById('switchModeBtn');
        if (switchModeBtn) {
            switchModeBtn.addEventListener('click', () => this.switchMode());
        }
    }
    
    _setupToolButtons() {
        // 工具按钮的事件监听在 initToolOptions 中设置
    }
    
    _setupWheelControls() {
        const wheelToggleBtn = document.getElementById('wheelToggleBtn');
        if (wheelToggleBtn) {
            wheelToggleBtn.addEventListener('click', () => this.toggleWheel());
        }
        
        const wheelSpeedSlider = document.getElementById('wheelSpeed');
        if (wheelSpeedSlider) {
            wheelSpeedSlider.addEventListener('input', (e) => {
                const speed = parseInt(e.target.value);
                this.setWheelSpeed(speed);
            });
        }
        
        const autoPullBtn = document.getElementById('autoPullBtn');
        if (autoPullBtn) {
            autoPullBtn.addEventListener('click', () => this.startAutoPull());
        }
        
        const potteryTypeSelect = document.getElementById('potteryType');
        if (potteryTypeSelect) {
            potteryTypeSelect.addEventListener('change', (e) => {
                this.setPotteryType(e.target.value);
            });
        }
        
        const selectionIndicator = document.getElementById('selectionIndicator');
        if (selectionIndicator) {
            selectionIndicator.addEventListener('click', () => this.clearSelection());
        }
    }
    
    _setupViewControls() {
        // 多视角切换按钮
        const frontViewBtn = document.getElementById('frontViewBtn');
        if (frontViewBtn) {
            frontViewBtn.addEventListener('click', () => this.setFrontView());
        }
        
        const backViewBtn = document.getElementById('backViewBtn');
        if (backViewBtn) {
            backViewBtn.addEventListener('click', () => this.setBackView());
        }
        
        const leftViewBtn = document.getElementById('leftViewBtn');
        if (leftViewBtn) {
            leftViewBtn.addEventListener('click', () => this.setLeftView());
        }
        
        const rightViewBtn = document.getElementById('rightViewBtn');
        if (rightViewBtn) {
            rightViewBtn.addEventListener('click', () => this.setRightView());
        }
        
        const topViewBtn = document.getElementById('topViewBtn');
        if (topViewBtn) {
            topViewBtn.addEventListener('click', () => this.setTopView());
        }
        
        const bottomViewBtn = document.getElementById('bottomViewBtn');
        if (bottomViewBtn) {
            bottomViewBtn.addEventListener('click', () => this.setBottomView());
        }
        
        const centerViewBtn = document.getElementById('centerViewBtn');
        if (centerViewBtn) {
            centerViewBtn.addEventListener('click', () => this.setCenterView());
        }
        
        const fitViewBtn = document.getElementById('fitViewBtn');
        if (fitViewBtn) {
            fitViewBtn.addEventListener('click', () => this.setFitView());
        }
        
        const viewSensitivitySlider = document.getElementById('viewSensitivity');
        if (viewSensitivitySlider) {
            viewSensitivitySlider.addEventListener('input', (e) => {
                const sensitivity = parseInt(e.target.value);
                this.setViewSensitivity(sensitivity);
            });
        }
        
        // 为透视模式按钮添加点击事件
        const perspectiveViewBtn = document.getElementById('perspectiveViewBtn');
        if (perspectiveViewBtn) {
            perspectiveViewBtn.addEventListener('click', () => {
                if (this.engine) {
                    const isPerspective = this.engine.togglePerspective();
                    if (isPerspective) {
                        perspectiveViewBtn.innerHTML = '🔍 透视模式（开启）';
                        perspectiveViewBtn.classList.add('active');
                    } else {
                        perspectiveViewBtn.innerHTML = '🔍 透视模式';
                        perspectiveViewBtn.classList.remove('active');
                    }
                }
            });
        }
        
        // 为器壁高度调整滑块添加事件监听
        const wallHeightAdjustSlider = document.getElementById('wallHeightAdjustSlider');
        if (wallHeightAdjustSlider) {
            wallHeightAdjustSlider.addEventListener('input', (e) => {
                const value = parseFloat(e.target.value);
                const valueDisplay = document.getElementById('wallHeightAdjustValue');
                if (valueDisplay) {
                    valueDisplay.textContent = value.toFixed(2);
                }
                if (this.engine) {
                    this.engine.adjustWallHeight(value);
                }
            });
        }
        
        // 为鼓腹位置滑块添加事件监听
        const bulgePositionSlider = document.getElementById('bulgePositionSlider');
        if (bulgePositionSlider) {
            bulgePositionSlider.addEventListener('input', (e) => {
                const value = parseFloat(e.target.value);
                const valueDisplay = document.getElementById('bulgePositionValue');
                if (valueDisplay) {
                    valueDisplay.textContent = value.toFixed(2);
                }
                if (this.engine) {
                    this.engine.applyBulge(value);
                }
            });
        }
    }
    
    _setupClayControls() {
        const originalClayShapeSelect = document.getElementById('originalClayShape');
        if (originalClayShapeSelect) {
            originalClayShapeSelect.addEventListener('change', (e) => {
                this.setOriginalClayShape(e.target.value);
            });
        }
        
        const originalClaySizeSlider = document.getElementById('originalClaySize');
        if (originalClaySizeSlider) {
            originalClaySizeSlider.addEventListener('input', (e) => {
                const size = parseFloat(e.target.value);
                this.setOriginalClaySize(size);
            });
        }
        
        const originalClayRotationXSlider = document.getElementById('originalClayRotationX');
        if (originalClayRotationXSlider) {
            originalClayRotationXSlider.addEventListener('input', (e) => {
                const rotation = parseInt(e.target.value);
                this.setOriginalClayRotationX(rotation);
            });
        }
        
        const originalClayRotationYSlider = document.getElementById('originalClayRotationY');
        if (originalClayRotationYSlider) {
            originalClayRotationYSlider.addEventListener('input', (e) => {
                const rotation = parseInt(e.target.value);
                this.setOriginalClayRotationY(rotation);
            });
        }
        
        const originalClayRotationZSlider = document.getElementById('originalClayRotationZ');
        if (originalClayRotationZSlider) {
            originalClayRotationZSlider.addEventListener('input', (e) => {
                const rotation = parseInt(e.target.value);
                this.setOriginalClayRotationZ(rotation);
            });
        }
        
        const clayWetnessSlider = document.getElementById('clayWetness');
        if (clayWetnessSlider) {
            clayWetnessSlider.addEventListener('input', (e) => {
                const wetness = parseInt(e.target.value);
                this.setClayWetness(wetness);
            });
        }
        
        const resetClayBtn = document.getElementById('resetClayBtn');
        if (resetClayBtn) {
            resetClayBtn.addEventListener('click', () => this.resetClay());
        }
        
        const undoBtn = document.getElementById('undoBtn');
        if (undoBtn) {
            undoBtn.addEventListener('click', () => this.undo());
        }
        
        this._setupClayAdditionControls();
        this._setupHandleAdditionControls();
        this._setupDecorationAdditionControls();
        this._setupTransformControls();
    }
    
    _setupClayAdditionControls() {
        const showAddClayPanelBtn = document.getElementById('showAddClayPanelBtn');
        if (showAddClayPanelBtn) {
            showAddClayPanelBtn.addEventListener('click', () => this.showAddClayPanel());
        }
        
        const confirmAddClayBtn = document.getElementById('confirmAddClayBtn');
        if (confirmAddClayBtn) {
            confirmAddClayBtn.addEventListener('click', () => this.confirmAddClay());
        }
        
        const cancelAddClayBtn = document.getElementById('cancelAddClayBtn');
        if (cancelAddClayBtn) {
            cancelAddClayBtn.addEventListener('click', () => this.cancelAddClay());
        }
        
        const newClayShapeSelect = document.getElementById('newClayShape');
        if (newClayShapeSelect) {
            newClayShapeSelect.addEventListener('change', () => this.updateClayPreview());
        }
        
        const newClaySizeSlider = document.getElementById('newClaySize');
        if (newClaySizeSlider) {
            newClaySizeSlider.addEventListener('input', (e) => {
                document.getElementById('newClaySizeValue').textContent = e.target.value;
                this.updateClayPreview();
            });
        }
        
        const newClayRotationXSlider = document.getElementById('newClayRotationX');
        if (newClayRotationXSlider) {
            newClayRotationXSlider.addEventListener('input', (e) => {
                document.getElementById('newClayRotationXValue').textContent = e.target.value + '°';
                this.updateClayPreview();
            });
        }
        
        const newClayRotationYSlider = document.getElementById('newClayRotationY');
        if (newClayRotationYSlider) {
            newClayRotationYSlider.addEventListener('input', (e) => {
                document.getElementById('newClayRotationYValue').textContent = e.target.value + '°';
                this.updateClayPreview();
            });
        }
        
        const newClayRotationZSlider = document.getElementById('newClayRotationZ');
        if (newClayRotationZSlider) {
            newClayRotationZSlider.addEventListener('input', (e) => {
                document.getElementById('newClayRotationZValue').textContent = e.target.value + '°';
                this.updateClayPreview();
            });
        }
        
        const undoLastAddedClayBtn = document.getElementById('undoLastAddedClayBtn');
        if (undoLastAddedClayBtn) {
            undoLastAddedClayBtn.addEventListener('click', () => this.undoLastAddedClay());
        }
        
        const deleteSelectedClayBtn = document.getElementById('deleteSelectedClayBtn');
        if (deleteSelectedClayBtn) {
            deleteSelectedClayBtn.addEventListener('click', () => this.deleteSelectedClay());
        }
    }
    
    _setupTransformControls() {
        const translateBtn = document.getElementById('translateModeBtn');
        const rotateBtn = document.getElementById('rotateTransformBtn');
        const scaleBtn = document.getElementById('scaleModeBtn');

        const axisXBtn = document.getElementById('axisXBtn');
        const axisYBtn = document.getElementById('axisYBtn');
        const axisZBtn = document.getElementById('axisZBtn');

        const posX = document.getElementById('posX');
        const posY = document.getElementById('posY');
        const posZ = document.getElementById('posZ');
        const rotX = document.getElementById('rotX');
        const rotY = document.getElementById('rotY');
        const rotZ = document.getElementById('rotZ');
        const scaleX = document.getElementById('scaleX');
        const scaleY = document.getElementById('scaleY');
        const scaleZ = document.getElementById('scaleZ');

        const applyBtn = document.getElementById('applyTransformBtn');
        const resetBtn = document.getElementById('resetTransformBtn');

        const axisState = { x: false, y: false, z: false };

        function toggleButtonActive(btn) {
            if (!btn) return;
            btn.classList.toggle('active');
        }

        if (translateBtn) translateBtn.addEventListener('click', () => {
            this.setOperationMode('translate');
        });
        if (rotateBtn) rotateBtn.addEventListener('click', () => {
            this.setOperationMode('rotate');
        });
        if (scaleBtn) scaleBtn.addEventListener('click', () => {
            this.setOperationMode('scale');
        });

        if (axisXBtn) axisXBtn.addEventListener('click', (e) => { axisState.x = !axisState.x; toggleButtonActive(axisXBtn); });
        if (axisYBtn) axisYBtn.addEventListener('click', (e) => { axisState.y = !axisState.y; toggleButtonActive(axisYBtn); });
        if (axisZBtn) axisZBtn.addEventListener('click', (e) => { axisState.z = !axisState.z; toggleButtonActive(axisZBtn); });

        if (applyBtn) applyBtn.addEventListener('click', () => {
            if (!this.engine || !this.engine.selectedObject) return;
            const obj = this.engine.selectedObject;

            // 应用位置
            const px = parseFloat(posX && posX.value) || obj.position.x;
            const py = parseFloat(posY && posY.value) || obj.position.y;
            const pz = parseFloat(posZ && posZ.value) || obj.position.z;
            if (posX || posY || posZ) obj.position.set(px, py, pz);

            // 应用旋转（输入为度 -> 转为弧度）
            const rX = (rotX && rotX.value) ? parseFloat(rotX.value) * (Math.PI/180) : obj.rotation.x;
            const rY = (rotY && rotY.value) ? parseFloat(rotY.value) * (Math.PI/180) : obj.rotation.y;
            const rZ = (rotZ && rotZ.value) ? parseFloat(rotZ.value) * (Math.PI/180) : obj.rotation.z;
            if (rotX || rotY || rotZ) obj.rotation.set(rX, rY, rZ);

            // 应用缩放
            const sX = (scaleX && scaleX.value) ? parseFloat(scaleX.value) : obj.scale.x;
            const sY = (scaleY && scaleY.value) ? parseFloat(scaleY.value) : obj.scale.y;
            const sZ = (scaleZ && scaleZ.value) ? parseFloat(scaleZ.value) : obj.scale.z;
            if (scaleX || scaleY || scaleZ) obj.scale.set(sX, sY, sZ);

            // 更新 UI 与引擎状态
            if (this.engine.updateSelectedObjectUI) this.engine.updateSelectedObjectUI();
        });

        if (resetBtn) resetBtn.addEventListener('click', () => {
            if (!this.engine || !this.engine.selectedObject) return;
            const obj = this.engine.selectedObject;
            // 重置为默认
            obj.position.set(0, 0, 0);
            obj.rotation.set(0, 0, 0);
            obj.scale.set(1, 1, 1);
            // 清空输入框
            if (posX) posX.value = '';
            if (posY) posY.value = '';
            if (posZ) posZ.value = '';
            if (rotX) rotX.value = '';
            if (rotY) rotY.value = '';
            if (rotZ) rotZ.value = '';
            if (scaleX) scaleX.value = '1';
            if (scaleY) scaleY.value = '1';
            if (scaleZ) scaleZ.value = '1';
            if (this.engine.updateSelectedObjectUI) this.engine.updateSelectedObjectUI();
        });

        const deleteBtn = document.getElementById('deleteSelectedObjectBtn');
        if (deleteBtn) deleteBtn.addEventListener('click', () => {
            if (!this.engine || !this.engine.selectedObject) return;
            this.engine.deleteSelectedObject();
        });
    }

    _setupHandleAdditionControls() {
        const showAddHandlePanelBtn = document.getElementById('showAddHandlePanelBtn');
        if (showAddHandlePanelBtn) {
            showAddHandlePanelBtn.addEventListener('click', () => this.showAddHandlePanel());
        }
        
        const confirmAddHandleBtn = document.getElementById('confirmAddHandleBtn');
        if (confirmAddHandleBtn) {
            confirmAddHandleBtn.addEventListener('click', () => this.confirmAddHandle());
        }
        
        const cancelAddHandleBtn = document.getElementById('cancelAddHandleBtn');
        if (cancelAddHandleBtn) {
            cancelAddHandleBtn.addEventListener('click', () => this.cancelAddHandle());
        }
        
        const handleTypeSelect = document.getElementById('handleType');
        if (handleTypeSelect) {
            handleTypeSelect.addEventListener('change', () => this.updateHandlePreview());
        }
        
        const handleSizeSlider = document.getElementById('handleSize');
        if (handleSizeSlider) {
            handleSizeSlider.addEventListener('input', (e) => {
                document.getElementById('handleSizeValue').textContent = e.target.value;
                this.updateHandlePreview();
            });
        }
        
        const handleThicknessSlider = document.getElementById('handleThickness');
        if (handleThicknessSlider) {
            handleThicknessSlider.addEventListener('input', (e) => {
                document.getElementById('handleThicknessValue').textContent = e.target.value;
                this.updateHandlePreview();
            });
        }
        
        const handleRotationXSlider = document.getElementById('handleRotationX');
        if (handleRotationXSlider) {
            handleRotationXSlider.addEventListener('input', (e) => {
                document.getElementById('handleRotationXValue').textContent = e.target.value + '°';
                this.updateHandlePreview();
            });
        }
        
        const handleRotationYSlider = document.getElementById('handleRotationY');
        if (handleRotationYSlider) {
            handleRotationYSlider.addEventListener('input', (e) => {
                document.getElementById('handleRotationYValue').textContent = e.target.value + '°';
                this.updateHandlePreview();
            });
        }
        
        const handleRotationZSlider = document.getElementById('handleRotationZ');
        if (handleRotationZSlider) {
            handleRotationZSlider.addEventListener('input', (e) => {
                document.getElementById('handleRotationZValue').textContent = e.target.value + '°';
                this.updateHandlePreview();
            });
        }
        
        const undoLastAddedHandleBtn = document.getElementById('undoLastAddedHandleBtn');
        if (undoLastAddedHandleBtn) {
            undoLastAddedHandleBtn.addEventListener('click', () => this.undoLastAddedHandle());
        }
        
        const deleteSelectedHandleBtn = document.getElementById('deleteSelectedHandleBtn');
        if (deleteSelectedHandleBtn) {
            deleteSelectedHandleBtn.addEventListener('click', () => this.deleteSelectedHandle());
        }
    }
    
    _setupDecorationAdditionControls() {
        const showAddDecorationPanelBtn = document.getElementById('showAddDecorationPanelBtn');
        if (showAddDecorationPanelBtn) {
            showAddDecorationPanelBtn.addEventListener('click', () => this.showAddDecorationPanel());
        }
        
        const confirmAddDecorationBtn = document.getElementById('confirmAddDecorationBtn');
        if (confirmAddDecorationBtn) {
            confirmAddDecorationBtn.addEventListener('click', () => this.confirmAddDecoration());
        }
        
        const cancelAddDecorationBtn = document.getElementById('cancelAddDecorationBtn');
        if (cancelAddDecorationBtn) {
            cancelAddDecorationBtn.addEventListener('click', () => this.cancelAddDecoration());
        }
        
        const decorationTypeSelect = document.getElementById('decorationType');
        if (decorationTypeSelect) {
            decorationTypeSelect.addEventListener('change', () => this.updateDecorationPreview());
        }
        
        const decorationSizeSlider = document.getElementById('decorationSize');
        if (decorationSizeSlider) {
            decorationSizeSlider.addEventListener('input', (e) => {
                document.getElementById('decorationSizeValue').textContent = e.target.value;
                this.updateDecorationPreview();
            });
        }
        
        const decorationThicknessSlider = document.getElementById('decorationThickness');
        if (decorationThicknessSlider) {
            decorationThicknessSlider.addEventListener('input', (e) => {
                document.getElementById('decorationThicknessValue').textContent = e.target.value;
                this.updateDecorationPreview();
            });
        }
        
        const decorationRotationXSlider = document.getElementById('decorationRotationX');
        if (decorationRotationXSlider) {
            decorationRotationXSlider.addEventListener('input', (e) => {
                document.getElementById('decorationRotationXValue').textContent = e.target.value + '°';
                this.updateDecorationPreview();
            });
        }
        
        const decorationRotationYSlider = document.getElementById('decorationRotationY');
        if (decorationRotationYSlider) {
            decorationRotationYSlider.addEventListener('input', (e) => {
                document.getElementById('decorationRotationYValue').textContent = e.target.value + '°';
                this.updateDecorationPreview();
            });
        }
        
        const decorationRotationZSlider = document.getElementById('decorationRotationZ');
        if (decorationRotationZSlider) {
            decorationRotationZSlider.addEventListener('input', (e) => {
                document.getElementById('decorationRotationZValue').textContent = e.target.value + '°';
                this.updateDecorationPreview();
            });
        }
        
        const undoLastAddedDecorationBtn = document.getElementById('undoLastAddedDecorationBtn');
        if (undoLastAddedDecorationBtn) {
            undoLastAddedDecorationBtn.addEventListener('click', () => this.undoLastAddedDecoration());
        }
        
        const deleteSelectedDecorationBtn = document.getElementById('deleteSelectedDecorationBtn');
        if (deleteSelectedDecorationBtn) {
            deleteSelectedDecorationBtn.addEventListener('click', () => this.deleteSelectedDecoration());
        }
    }
    
    _setupGlazeControls() {
        const toggleGlazingBtn = document.getElementById('toggleGlazingBtn');
        if (toggleGlazingBtn) {
            toggleGlazingBtn.addEventListener('click', () => this.toggleGlazingMode());
        }
        
        const glazeColorSelect = document.getElementById('glazeColor');
        if (glazeColorSelect) {
            glazeColorSelect.addEventListener('change', (e) => {
                this.setGlazeColor(e.target.value);
            });
        }
        
        const brushSizeSlider = document.getElementById('brushSize');
        if (brushSizeSlider) {
            brushSizeSlider.addEventListener('input', (e) => {
                this.brushSize = parseFloat(e.target.value);
                // 必须同步到引擎——paintGlaze 用的是 engine.brushSize，之前只改 UI 导致画笔大小不起作用
                if (this.engine && this.engine.setBrushSize) this.engine.setBrushSize(this.brushSize);
                this._updateBrushSizeDisplay();
            });
        }
        
        const brushHardnessSlider = document.getElementById('brushHardness');
        if (brushHardnessSlider) {
            brushHardnessSlider.addEventListener('input', (e) => {
                this.brushHardness = parseFloat(e.target.value);
                if (this.engine && this.engine.setBrushHardness) this.engine.setBrushHardness(this.brushHardness);
                this._updateBrushHardnessDisplay();
            });
        }
        
        const glazeGlossSlider = document.getElementById('glazeGloss');
        if (glazeGlossSlider) {
            glazeGlossSlider.addEventListener('input', (e) => {
                this.glazeGloss = parseFloat(e.target.value);
                this._updateGlazeGlossDisplay();
            });
        }
        
        const toggleThicknessMapBtn = document.getElementById('toggleThicknessMapBtn');
        if (toggleThicknessMapBtn) {
            toggleThicknessMapBtn.addEventListener('click', () => this.toggleThicknessMap());
        }
        
        const undoGlazeBtn = document.getElementById('undoGlazeBtn');
        if (undoGlazeBtn) {
            undoGlazeBtn.addEventListener('click', () => this.undoGlaze());
        }
        
        const clearGlazeBtn = document.getElementById('clearGlazeBtn');
        if (clearGlazeBtn) {
            clearGlazeBtn.addEventListener('click', () => this.clearGlaze());
        }
    }

    // 材质色泽下拉：选金属预设时自动把预设色写入颜色选择器，并回调刷新预览
    _bindFinishSelect(finishId, colorId, afterFn) {
        const fin = document.getElementById(finishId);
        const col = document.getElementById(colorId);
        if (!fin) return;
        fin.addEventListener('change', () => {
            const key = fin.value;
            if (key !== 'custom' && col && THREE.MaterialPresets) {
                col.value = THREE.MaterialPresets.getColor(key);
            }
            if (afterFn) afterFn();
        });
        // 用户手动改颜色时，自动把下拉切回"自定义"
        if (col) col.addEventListener('input', () => {
            if (fin.value !== 'custom') fin.value = 'custom';
        });
    }

    _setupPatternControls() {
        const self = this;

        // 花纹弹窗 / 盖章：材质色泽预设
        this._bindFinishSelect('dlgPatternFinish', 'dlgPatternColor', () => {
            this._renderPatternGallery();
            this.updatePatternDialogPreview();
        });
        this._bindFinishSelect('stampFinish', 'patternColor', () => {
            this._renderStampGallery();
            this._refreshStampPreviewTexture();
        });

        // 打开花纹弹窗
        const openBtn = document.getElementById('showAddPatternPanelBtn');
        if (openBtn) openBtn.addEventListener('click', () => this.showAddPatternPanel());

        // 弹窗控件联动：每个参数变化都实时重绘陶器上的半透明预览（装饰工具同款）
        const colorDlg = document.getElementById('dlgPatternColor');
        if (colorDlg) colorDlg.addEventListener('input', () => {
            this._renderPatternGallery();
            this.updatePatternDialogPreview();
        });

        const sizeSlider = document.getElementById('dlgPatternSize');
        if (sizeSlider) {
            sizeSlider.addEventListener('input', () => {
                const l = document.getElementById('dlgPatternSizeValue');
                if (l) l.textContent = sizeSlider.value;
                this.updatePatternDialogPreview();
            });
        }
        const countSlider = document.getElementById('dlgPatternCount');
        if (countSlider) {
            countSlider.addEventListener('input', () => {
                const l = document.getElementById('dlgPatternCountValue');
                if (l) l.textContent = countSlider.value;
                this.updatePatternDialogPreview();
            });
        }
        ['Cols','Rows'].forEach(k => {
            const sl = document.getElementById('dlgPattern' + k);
            if (sl) sl.addEventListener('input', () => {
                const l = document.getElementById('dlgPattern' + k + 'Value');
                if (l) l.textContent = sl.value;
                this.updatePatternDialogPreview();
            });
        });
        const rotSlider = document.getElementById('dlgPatternRotation');
        if (rotSlider) {
            rotSlider.addEventListener('input', () => {
                const l = document.getElementById('dlgPatternRotationValue');
                if (l) l.textContent = rotSlider.value;
                this.updatePatternDialogPreview();
            });
        }
        const methodSel = document.getElementById('dlgPatternMethod');
        if (methodSel) methodSel.addEventListener('change', () => this.updatePatternDialogPreview());
        const layoutSel = document.getElementById('dlgPatternLayout');
        if (layoutSel) {
            layoutSel.addEventListener('change', () => {
                this._updateDialogLayout();
                this.updatePatternDialogPreview();
            });
            this._updateDialogLayout();
        }

        const confirmBtn = document.getElementById('confirmAddPatternBtn');
        if (confirmBtn) confirmBtn.addEventListener('click', () => this.confirmAddPattern());
        // 取消 = 关弹窗 + 移除预览（半透明预设立刻消失）
        const cancelBtn = document.getElementById('cancelAddPatternBtn');
        if (cancelBtn) cancelBtn.addEventListener('click', () => this.hideAddPatternPanel());
        const undoBtn = document.getElementById('undoLastPatternBtn');
        if (undoBtn) undoBtn.addEventListener('click', () => this.undoLastPattern());
        const delBtn = document.getElementById('deleteLastPatternBtn');
        if (delBtn) delBtn.addEventListener('click', () => this.deleteLastPattern());

        // 盖章模式开关
        const stampBtn = document.getElementById('stampModeBtn');
        if (stampBtn) stampBtn.addEventListener('click', () => this.toggleStampMode());
        const stampSize = document.getElementById('stampSize');
        if (stampSize) {
            stampSize.addEventListener('input', () => {
                const l = document.getElementById('stampSizeValue');
                if (l) l.textContent = stampSize.value;
            });
        }

        const stampConfirm = document.getElementById('stampConfirmBtn');
        if (stampConfirm) stampConfirm.addEventListener('click', () => this.confirmStamp());
        const stampCancel = document.getElementById('stampCancelBtn');
        if (stampCancel) stampCancel.addEventListener('click', () => this.cancelStamp());

        const clearBtn = document.getElementById('clearPatternBtn');
        if (clearBtn) clearBtn.addEventListener('click', () => this.clearPattern());

        const previewBtn = document.getElementById('previewPatternBtn');
        if (previewBtn) previewBtn.addEventListener('click', () => this.togglePatternPreview());
    }

    // 预览花纹贴在模型上的效果：烧制模式下窑炉外壳挡住陶器，
    // 临时隐藏 kilnGroup 让陶器露出来；再点恢复。
    togglePatternPreview() {
        this.patternPreview = !this.patternPreview;
        const kiln = this.engine.kilnGroup;
        if (kiln) kiln.visible = !this.patternPreview;
        const btn = document.getElementById('previewPatternBtn');
        if (btn) {
            btn.textContent = this.patternPreview ? '👁 退出预览（恢复窑炉）' : '👁 预览花纹贴在模型上的效果';
            btn.classList.toggle('active', this.patternPreview);
        }
        // 预览时确保陶器可见
        if (this.engine.clayMesh && this.patternPreview) this.engine.clayMesh.visible = true;
    }

    _updateDialogLayout() {
        const sel = document.getElementById('dlgPatternLayout');
        const t = sel ? sel.value : 'single';
        const countRow = document.getElementById('dlgPatternCountRow');
        const gridRow = document.getElementById('dlgPatternGridRow');
        if (countRow) countRow.style.display = (t === 'ring') ? 'block' : 'none';
        if (gridRow) gridRow.style.display = (t === 'grid') ? 'block' : 'none';
    }

    // ---- 浮雕 / 阴刻 ----
    // 浮雕笔刷可见光标：环形圈贴在陶器表面，实时显示笔刷落点与覆盖范围
    _ensureReliefBrushCursor() {
        if (this.reliefBrushCursor) return this.reliefBrushCursor;
        var geo = new THREE.TorusGeometry(1, 0.045, 8, 48); // 半径1，缩放时按 radius 调
        var mat = new THREE.MeshBasicMaterial({
            color: 0xffb347, transparent: true, opacity: 0.9,
            depthWrite: false, depthTest: false, side: THREE.DoubleSide
        });
        var mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = 998;
        mesh.visible = false;
        this.engine.scene.add(mesh);
        this.reliefBrushCursor = mesh;
        return mesh;
    }

    // 更新笔刷光标位置/半径/颜色。hit 为 raycast 命中（含 point/face）；无 hit 则隐藏
    _updateReliefBrushCursor(hit) {
        if (!this.reliefBrushMode) return;
        var cursor = this._ensureReliefBrushCursor();
        if (!hit) { cursor.visible = false; return; }
        var r = (this.reliefManager && this.reliefManager.radius) || 0.25;
        cursor.position.copy(hit.point);
        // 朝向表面法线：Torus 默认法线是 +Z，把 +Z 对齐到命中点世界法线
        var n = (hit.face && hit.face.normal) ? hit.face.normal.clone() : new THREE.Vector3(0, 0, 1);
        n.transformDirection(this.engine.clayMesh.matrixWorld);
        cursor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n.normalize());
        cursor.scale.set(r, r, r);
        // 浮雕暖色、阴刻冷色
        var mode = this.reliefManager ? this.reliefManager.mode : 'emboss';
        cursor.material.color.setHex(mode === 'engrave' ? 0x4fc3f7 : 0xffb347);
        cursor.visible = true;
    }

    _hideReliefBrushCursor() {
        if (this.reliefBrushCursor) this.reliefBrushCursor.visible = false;
    }

    _setupReliefControls() {
        const self = this;
        const openBtn = document.getElementById('showReliefPanelBtn');
        if (openBtn) openBtn.addEventListener('click', () => this.showReliefPanel());

        // 材质色泽切换：真实管线重绘预览（金/银/铁一眼可见）
        const finishSel = document.getElementById('reliefFinish');
        if (finishSel) finishSel.addEventListener('change', () => {
            if (this.reliefStampActive) this._refreshReliefStampPreview();
        });

        // 排列方式切换：显示对应参数 + 实时刷新排列预览
        const layoutSel = document.getElementById('reliefLayout');
        if (layoutSel) layoutSel.addEventListener('change', () => {
            this._updateReliefLayoutUI();
            this._refreshReliefLayoutPreview();
        });
        this._updateReliefLayoutUI();
        const cnt = document.getElementById('reliefCount');
        if (cnt) cnt.addEventListener('input', () => this._refreshReliefLayoutPreview());
        const spacing = document.getElementById('reliefSpacing');
        if (spacing) spacing.addEventListener('input', () => this._refreshReliefLayoutPreview());
        ['reliefCols', 'reliefRows'].forEach(function (id) {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => this._refreshReliefLayoutPreview());
        }, this);
        const rot = document.getElementById('reliefRotation');
        if (rot) rot.addEventListener('input', () => this._refreshReliefLayoutPreview());

        // 纹样来源切换：模板转印显示纹样画廊，笔刷显示范围滑块
        const sourceSel = document.getElementById('reliefSource');
        if (sourceSel) sourceSel.addEventListener('change', () => {
            this._updateReliefSourceUI();
            // 切到笔刷时退出压印模式，避免两个模式叠加
            if (sourceSel.value === 'brush' && this.reliefStampActive) this.toggleReliefStamp();
        });
        this._updateReliefSourceUI();

        // 浮雕/阴刻切换：真实管线重绘预览（凹凸方向实时可见）
        const modeSel = document.getElementById('reliefMode');
        if (modeSel) modeSel.addEventListener('change', () => {
            if (this.reliefStampActive) this._refreshReliefStampPreview();
        });

        // 花纹大小滑块：改值时真实管线重绘预览（所见即所得）
        const sizeSlider = document.getElementById('reliefSize');
        if (sizeSlider) sizeSlider.addEventListener('input', () => {
            const l = document.getElementById('reliefSizeValue');
            if (l) l.textContent = sizeSlider.value;
            // 压印模式下拖滑块用缓存落点重绘，看到的就是压印后的真实大小/凹凸
            if (this.reliefStampActive) this._refreshReliefStampPreview();
        });

        // 强度 / 范围联动到 manager
        const strength = document.getElementById('reliefStrength');
        if (strength) strength.addEventListener('input', () => {
            const l = document.getElementById('reliefStrengthValue');
            if (l) l.textContent = strength.value;
            if (this.reliefManager) this.reliefManager.setStrength(parseFloat(strength.value));
            // 凹凸强度进入 bumpScale，真实管线重绘即时可见
            if (this.reliefStampActive) this._refreshReliefStampPreview();
        });
        const radius = document.getElementById('reliefRadius');
        if (radius) radius.addEventListener('input', () => {
            const l = document.getElementById('reliefRadiusValue');
            if (l) l.textContent = radius.value;
            if (this.reliefManager) {
                this.reliefManager.setRadius(parseFloat(radius.value));
                // 光标实时反映新半径（鼠标没动也能看到大小变化）
                if (this.reliefBrushCursor && this.reliefBrushCursor.visible) {
                    const r = this.reliefManager.radius;
                    this.reliefBrushCursor.scale.set(r, r, r);
                }
            }
        });

        // 压印（盖章式）/ 笔刷 / 撤销 / 关闭
        const stampBtn = document.getElementById('reliefStampBtn');
        if (stampBtn) stampBtn.addEventListener('click', () => this.toggleReliefStamp());
        const brushBtn = document.getElementById('reliefBrushModeBtn');
        if (brushBtn) brushBtn.addEventListener('click', () => this.toggleReliefBrush());
        const undoBtn = document.getElementById('reliefUndoBtn');
        if (undoBtn) undoBtn.addEventListener('click', () => this.undoRelief());
        const cancelBtn = document.getElementById('reliefCancelBtn');
        if (cancelBtn) cancelBtn.addEventListener('click', () => this.hideReliefPanel());
    }

    showReliefPanel() {
        const panel = document.getElementById('reliefPanel');
        if (panel) panel.style.display = 'block';
        this._renderReliefGallery();
        this._updateReliefSourceUI();
    }

    hideReliefPanel() {
        const panel = document.getElementById('reliefPanel');
        if (panel) panel.style.display = 'none';
        if (this.reliefBrushMode) this.toggleReliefBrush(); // 关面板时退出笔刷
        if (this.reliefStampActive) this.toggleReliefStamp(); // 关面板时退出压印
        this._hideAllReliefPreviews();
        this.reliefPendingUV = null;
    }

    _updateReliefSourceUI() {
        const srcEl = document.getElementById('reliefSource');
        const src = srcEl ? srcEl.value : 'pattern';
        const patternBlock = document.getElementById('reliefPatternBlock');
        const brushBlock = document.getElementById('reliefBrushBlock');
        const stampBtn = document.getElementById('reliefStampBtn');
        const brushBtn = document.getElementById('reliefBrushModeBtn');
        const sizeBlock = document.getElementById('reliefSizeBlock');
        if (patternBlock) patternBlock.style.display = (src === 'pattern') ? 'block' : 'none';
        if (brushBlock) brushBlock.style.display = (src === 'brush') ? 'block' : 'none';
        if (sizeBlock) sizeBlock.style.display = (src === 'pattern') ? 'block' : 'none';
        if (stampBtn) stampBtn.style.display = (src === 'pattern') ? '' : 'none';
        if (brushBtn) brushBtn.style.display = (src === 'brush') ? '' : 'none';
    }

    // 排列方式 UI：显示对应的参数块（环绕数量/网格行列）
    _updateReliefLayoutUI() {
        const sel = document.getElementById('reliefLayout');
        const layout = sel ? sel.value : 'single';
        const params = document.getElementById('reliefLayoutParams');
        const ring = document.getElementById('reliefRingParams');
        const grid = document.getElementById('reliefGridParams');
        if (params) params.style.display = (layout === 'single') ? 'none' : 'block';
        if (ring) ring.style.display = (layout === 'ring') ? 'block' : 'none';
        if (grid) grid.style.display = (layout === 'grid') ? 'block' : 'none';
        this._updateReliefSpacingLabel();
    }

    // 间距滑块文案：环绕显示占圆周百分比，网格显示间距数值
    _updateReliefSpacingLabel() {
        const sp = document.getElementById('reliefSpacing');
        const label = document.getElementById('reliefSpacingValue');
        if (!sp || !label) return;
        const layout = this._val('reliefLayout', 'single');
        const v = parseFloat(sp.value);
        if (layout === 'ring') label.textContent = '环绕 ' + Math.round(v * 100) + '% 圆周';
        else label.textContent = '间距 ' + v.toFixed(2);
    }

    // 排列参数变化：更新文字 + 压印模式下实时重排预览（所见即所得）
    _refreshReliefLayoutPreview() {
        const cnt = document.getElementById('reliefCountValue');
        const cntEl = document.getElementById('reliefCount');
        if (cnt && cntEl) cnt.textContent = cntEl.value;
        const rotEl = document.getElementById('reliefRotation');
        const rotLabel = document.getElementById('reliefRotationValue');
        if (rotEl && rotLabel) rotLabel.textContent = rotEl.value + '°';
        this._updateReliefSpacingLabel();
        if (this.reliefStampActive) this._refreshReliefStampPreview();
    }

    // 浮雕纹样缩略图（复用花纹画廊的绘制接口，动态生成所有纹样）
    _renderReliefGallery() {
        const gallery = document.getElementById('reliefPatternGallery');
        const hidden = document.getElementById('reliefPatternType');
        if (!gallery || !hidden || !this.patternManager) return;
        const keys = this.patternManager.getPatternKeys();
        const current = hidden.value || 'plum';
        const self = this;
        gallery.innerHTML = '';
        keys.forEach(function (key) {
            const card = document.createElement('div');
            const selected = (key === current);
            card.style.cssText = 'border:2px solid ' + (selected ? '#2b5f8a' : '#ddd') + ';border-radius:5px;padding:3px;cursor:pointer;text-align:center;background:' + (selected ? '#f0f6ff' : '#fff') + ';';
            const cv = document.createElement('canvas');
            cv.width = 48; cv.height = 48;
            const ctx = cv.getContext('2d');
            self.patternManager.drawPatternToCanvas(ctx, key, '#333333', 3, 3, 42);
            const label = document.createElement('div');
            label.style.cssText = 'font-size:10px;margin-top:2px;';
            label.textContent = self.patternManager.getPatternName(key);
            card.appendChild(cv);
            card.appendChild(label);
            card.onclick = function () {
                hidden.value = key;
                self._renderReliefGallery();
                // 压印模式下选纹样 → 立即刷新陶器上的半透明预览（所见即所得）
                if (self.reliefStampActive) self._refreshReliefPreviewTexture();
            };
            gallery.appendChild(card);
        });
    }

    // ===== 浮雕盖章模式：像花纹装饰一样用——鼠标移动实时预览，点击压印 =====
    toggleReliefStamp() {
        if (!this.reliefManager) { alert('浮雕系统未加载'); return; }
        if (!this.engine.clayMesh) { alert('请先创建陶土'); return; }
        this.reliefStampActive = !this.reliefStampActive;
        const btn = document.getElementById('reliefStampBtn');
        if (btn) {
            btn.textContent = this.reliefStampActive ? '✅ 压印中（点击陶器压上，再点此关闭）' : '🎯 开启压印（鼠标预览，点击压上）';
            btn.classList.toggle('active', this.reliefStampActive);
        }
        if (this.reliefStampActive) {
            // 与其他放置模式互斥
            if (this.reliefBrushMode) this.toggleReliefBrush();
            if (this.stampMode) this.toggleStampMode();
            if (this.patternDialogActive) this.hideAddPatternPanel();
            const mode = this._val('reliefMode', 'emboss');
            this.reliefManager.setMode(mode);
            // 开始一次预览事务：保存干净状态，之后所有实时预览都从它恢复再重绘
            this.reliefManager.beginPreview();
            this.reliefPendingUV = { u: 0.336, v: 0.609 }; // 默认正面中心，移入陶器后更新
            this._refreshReliefStampPreview();
        } else {
            this.reliefManager.cancelPreview(); // 未固化的预览不留痕
            this._hideAllReliefPreviews();
            this.reliefPendingUV = null;
        }
    }

    // 浮雕盖章预览贴片：半透明真实花纹，跟随鼠标（所见即所得）
    _ensureReliefPreview() {
        if (this.reliefPreview) return this.reliefPreview;
        const geo = new THREE.PlaneGeometry(1, 1);
        const mat = new THREE.MeshBasicMaterial({
            transparent: true, opacity: 0.65,
            side: THREE.DoubleSide, depthWrite: false, depthTest: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = 999;
        this.engine.scene.add(mesh);
        this.reliefPreview = mesh;
        this._refreshReliefPreviewTexture();
        return mesh;
    }

    _refreshReliefPreviewTexture() {
        if (!this.reliefPreview || !this.patternManager) return;
        const key = this._val('reliefPatternType', 'plum');
        const mode = this._val('reliefMode', 'emboss');
        // 优先用选中的金属材质色；无材质时用浮雕暖色/阴刻冷色区分
        const finish = this._val('reliefFinish', 'none');
        let color = mode === 'engrave' ? '#2b7fa8' : '#b5651d';
        if (finish !== 'none' && THREE.MaterialPresets) color = THREE.MaterialPresets.getColor(finish);
        const cv = this.patternManager.createPatternCanvas(key, color, 256);
        const tex = new THREE.CanvasTexture(cv);
        if (this.reliefPreview.material.map) this.reliefPreview.material.map.dispose();
        this.reliefPreview.material.map = tex;
        this.reliefPreview.material.needsUpdate = true;
    }

    _hideReliefPreview() {
        if (this.reliefPreview) this.reliefPreview.visible = false;
    }

    // 收集当前所有压印参数——预览和正式压印共用同一份，杜绝两套算法不一致
    _reliefApplyArgs() {
        const key = this._val('reliefPatternType', 'plum');
        const mode = this._val('reliefMode', 'emboss');
        const finish = this._val('reliefFinish', 'none');
        const preset = (finish !== 'none' && THREE.MaterialPresets) ? THREE.MaterialPresets.get(finish) : null;
        const layout = this._val('reliefLayout', 'single');
        const spacing = parseFloat(this._val('reliefSpacing', 1)) || 1;
        const pt = (this.reliefPendingUV && this.reliefPendingUV.u != null)
            ? this.reliefPendingUV : { u: 0.336, v: 0.609 };
        return {
            key: key,
            u: pt.u, v: pt.v,
            size: this._reliefSize(),
            finishKey: finish, preset: preset,
            layout: layout,
            layoutOpts: {
                count: parseInt(this._val('reliefCount', 8), 10),
                cols: parseInt(this._val('reliefCols', 3), 10),
                rows: parseInt(this._val('reliefRows', 3), 10),
                span: (layout === 'ring') ? spacing : 1,
                spacingU: spacing, spacingV: spacing
            },
            rotation: parseFloat(this._val('reliefRotation', 0)) || 0,
            mode: mode
        };
    }

    // 真实管线预览：直接把花纹画到 bumpMap/描金画布上，看到的就是压印后的样子。
    // 鼠标移动高频，用 rAF 节流；参数变化（滑块/下拉）也走这里。
    _refreshReliefStampPreview() {
        if (!this.reliefStampActive || !this.reliefManager || !this.engine.clayMesh) return;
        const self = this;
        if (this._reliefPreviewTimer) return;
        this._reliefPreviewTimer = requestAnimationFrame(function () {
            self._reliefPreviewTimer = 0;
            if (!self.reliefStampActive || !self.reliefManager) return;
            const a = self._reliefApplyArgs();
            self.reliefManager.setMode(a.mode);
            const strengthEl = document.getElementById('reliefStrength');
            if (strengthEl) self.reliefManager.setStrength(parseFloat(strengthEl.value) || 0.6);
            self.reliefManager.previewPattern(
                a.key, a.u, a.v, a.size, a.finishKey, a.preset,
                a.layout, a.layoutOpts, a.rotation
            );
        });
    }

    // 兼容旧调用：更新落点后走真实管线预览
    _showReliefPreviewAtPending(sz) {
        if (!this.engine.clayMesh) return;
        this._refreshReliefStampPreview();
    }

    // 绕贴片法线(局部 Z)旋转花纹，匹配压印时的 rotation
    _rotateReliefPreview(mesh) {
        const deg = parseFloat(this._val('reliefRotation', 0)) || 0;
        if (!deg) return;
        mesh.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 0, 1), deg * Math.PI / 180));
    }

    // 隐藏所有浮雕预览（主 + ghost）
    _hideAllReliefPreviews() {
        this._hideReliefPreview();
        this._reliefGhosts.forEach(function (g) { g.visible = false; });
    }

    // 把 UV 比例 size 换算成世界尺寸设给预览贴片（与压印后实际大小一致，所见即所得）
    _scaleReliefPreview(preview, sz, v) {
        const s = isFinite(sz) ? sz : this._reliefSize();
        let w = s * 2, h = s * 2; // 粗略世界尺寸回退值
        if (this.patternManager && this.patternManager.getWorldSizeForUV) {
            const ws = this.patternManager.getWorldSizeForUV(s, v);
            w = ws.width; h = ws.height;
        }
        preview.scale.set(w, h, 1);
    }

    // 当前花纹大小（UV 比例，预览与压印共用，保证所见即所得）
    _reliefSize() {
        const el = document.getElementById('reliefSize');
        const v = el ? parseFloat(el.value) : 0.3;
        return isFinite(v) ? v : 0.3;
    }

    // 点击陶器：预览模式下内容已画在真实画布上，这里只做固化（压入撤销栈）；
    // 非预览模式（外部直接调用）仍走一次性压印。两种方式共用 _reliefApplyArgs 参数。
    applyReliefPattern() {
        if (!this.reliefManager || !this.engine.clayMesh) return;
        const a = this._reliefApplyArgs();
        this.reliefManager.setMode(a.mode);
        const strengthEl = document.getElementById('reliefStrength');
        if (strengthEl) this.reliefManager.setStrength(parseFloat(strengthEl.value) || 0.6);

        if (this.reliefStampActive && this.reliefManager._previewActive) {
            // 预览已实时画好，固化并更新预览基线（可连续压印）
            this.reliefManager.commitPreview();
            console.log('浮雕/阴刻压印(固化):', a.mode, a.key, 'UV', a.u.toFixed(3), a.v.toFixed(3), '材质:', a.finishKey, '排列:', a.layout);
            return;
        }
        const n = this.reliefManager.applyPattern(
            a.key, a.u, a.v, a.size, a.finishKey, a.preset, a.layout, a.layoutOpts, a.rotation
        );
        console.log('浮雕/阴刻压印:', a.mode, a.key, 'UV', a.u.toFixed(3), a.v.toFixed(3), '材质:', a.finishKey, '排列:', a.layout, '单元:', n);
    }

    // 开关笔刷模式：开启后鼠标在陶器上拖动即刷出凸/凹
    toggleReliefBrush() {
        this.reliefBrushMode = !this.reliefBrushMode;
        const btn = document.getElementById('reliefBrushModeBtn');
        if (btn) {
            btn.textContent = this.reliefBrushMode ? '🖌️ 关闭笔刷' : '🖌️ 开启笔刷（按住左键在陶器上拖动）';
            btn.classList.toggle('active', this.reliefBrushMode);
        }
        if (this.reliefBrushMode) {
            // 自动切到"手动笔刷"来源，让"范围"滑块显示出来
            const sourceSel = document.getElementById('reliefSource');
            if (sourceSel && sourceSel.value !== 'brush') {
                sourceSel.value = 'brush';
                this._updateReliefSourceUI();
            }
            if (this.reliefStampActive) this.toggleReliefStamp();
            if (this.stampMode) this.toggleStampMode();
            if (this.patternDialogActive) this.hideAddPatternPanel();
            const mode = this._val('reliefMode', 'emboss');
            if (this.reliefManager) this.reliefManager.setMode(mode);
            console.log('浮雕笔刷已开启：陶器上出现环形光标，按住左键拖动刷出凹凸。');
        } else {
            this._hideReliefBrushCursor();
        }
    }

    undoRelief() {
        if (!this.reliefManager) return;
        if (this.reliefManager.undo()) console.log('浮雕/阴刻已撤销');
    }

    _setupFiringControls() {
        const presetButtons = document.querySelectorAll('.preset-btn[data-preset]');
        presetButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const preset = btn.getAttribute('data-preset');
                this.setFiringPreset(preset);
            });
        });
        
        const targetTempSlider = document.getElementById('targetTemp');
        if (targetTempSlider) {
            targetTempSlider.addEventListener('input', (e) => {
                const temp = parseInt(e.target.value);
                this.setTargetTemperature(temp);
            });
        }
        
        const heatingRateSlider = document.getElementById('heatingRate');
        if (heatingRateSlider) {
            heatingRateSlider.addEventListener('input', (e) => {
                const rate = parseInt(e.target.value);
                this.setHeatingRate(rate);
            });
        }
        
        const startFiringBtn = document.getElementById('startFiringBtn');
        if (startFiringBtn) {
            startFiringBtn.addEventListener('click', () => this.startFiring());
        }
    }
    
    _setupOperationModeControls() {
        const sculptModeBtn = document.getElementById('sculptModeBtn');
        if (sculptModeBtn) {
            sculptModeBtn.addEventListener('click', () => this.setOperationMode('sculpt'));
        }
        
        const dragModeBtn = document.getElementById('dragModeBtn');
        if (dragModeBtn) {
            dragModeBtn.addEventListener('click', () => this.setOperationMode('drag'));
        }
        
        const rotateModeBtn = document.getElementById('rotateModeBtn');
        if (rotateModeBtn) {
            rotateModeBtn.addEventListener('click', () => this.setOperationMode('rotate'));
        }
        
        const selectedObjectSizeSlider = document.getElementById('selectedObjectSize');
        if (selectedObjectSizeSlider) {
            selectedObjectSizeSlider.addEventListener('input', (e) => {
                const size = parseFloat(e.target.value);
                this.setSelectedObjectSize(size);
            });
        }
        
        const selectedObjectRotationXSlider = document.getElementById('selectedObjectRotationX');
        if (selectedObjectRotationXSlider) {
            selectedObjectRotationXSlider.addEventListener('input', (e) => {
                const rotation = parseInt(e.target.value);
                this.setSelectedObjectRotationX(rotation);
            });
        }
        
        const selectedObjectRotationYSlider = document.getElementById('selectedObjectRotationY');
        if (selectedObjectRotationYSlider) {
            selectedObjectRotationYSlider.addEventListener('input', (e) => {
                const rotation = parseInt(e.target.value);
                this.setSelectedObjectRotationY(rotation);
            });
        }
        
        const selectedObjectRotationZSlider = document.getElementById('selectedObjectRotationZ');
        if (selectedObjectRotationZSlider) {
            selectedObjectRotationZSlider.addEventListener('input', (e) => {
                const rotation = parseInt(e.target.value);
                this.setSelectedObjectRotationZ(rotation);
            });
        }
    }
    
    _setupExportControls() {
        const saveProjectBtn = document.getElementById('saveProjectBtn');
        if (saveProjectBtn) {
            saveProjectBtn.addEventListener('click', () => this.saveProject());
        }

        const importProjectBtn = document.getElementById('importProjectBtn');
        const importProjectFile = document.getElementById('importProjectFile');
        if (importProjectBtn && importProjectFile) {
            importProjectBtn.addEventListener('click', () => importProjectFile.click());
            importProjectFile.addEventListener('change', (e) => {
                const file = e.target.files && e.target.files[0];
                if (file) this.loadProject(file);
                importProjectFile.value = ''; // 允许重复导入同一文件
            });
        }
        
        const exportImageBtn = document.getElementById('exportImageBtn');
        if (exportImageBtn) {
            exportImageBtn.addEventListener('click', () => this.exportImage());
        }
        
        const exportModelBtn = document.getElementById('exportModelBtn');
        if (exportModelBtn) {
            exportModelBtn.addEventListener('click', () => this.exportModel());
        }
    }
    
    switchMode() {
        this.currentMode = this.currentMode === 'making' ? 'firing' : 'making';
        // 退出未固化的压印预览，避免切换后残留临时花纹（已压印内容在 previewBase 中保留）
        if (this.reliefStampActive) this.toggleReliefStamp();
        
        const switchModeBtn = document.getElementById('switchModeBtn');
        const modeIndicator = document.getElementById('modeIndicator');
        const makingTools = document.getElementById('makingTools');
        const wheelControls = document.getElementById('wheelControls');
        const clayProperties = document.getElementById('clayProperties');
        const decorationTools = document.getElementById('decorationTools');
        const glazeControls = document.getElementById('glazeControls');
        const patternControls = document.getElementById('patternControls');
        const firingPresets = document.getElementById('firingPresets');
        const firingControls = document.getElementById('firingControls');
        const firingStatus = document.getElementById('firingStatus');
        const kilnInfo = document.getElementById('kilnInfo');
        const saveExportSection = document.getElementById('saveExportSection');
        
        if (this.currentMode === 'firing') {
            // 烧制模式禁用捏土，避免误改陶土形状（花纹/上釉/盖章不受影响）
            if (this.engine) this.engine.sculptingEnabled = false;
            document.body.classList.add('firing-mode');
            if (switchModeBtn) switchModeBtn.innerHTML = '🏺 切换到制作模式';
            if (modeIndicator) modeIndicator.textContent = '烧制模式';
            if (makingTools) makingTools.classList.add('hidden');
            if (wheelControls) wheelControls.classList.add('hidden');
            if (clayProperties) clayProperties.classList.add('hidden');
            if (decorationTools) decorationTools.classList.add('hidden');
            if (glazeControls) glazeControls.classList.remove('hidden');
            if (patternControls) patternControls.classList.remove('hidden');
            if (this._renderPatternLayerList) this._renderPatternLayerList();
            if (firingPresets) firingPresets.classList.remove('hidden');
            if (firingControls) firingControls.classList.remove('hidden');
            if (firingStatus) firingStatus.classList.remove('hidden');
            if (kilnInfo) kilnInfo.classList.remove('hidden');
            if (saveExportSection) saveExportSection.classList.add('hidden');
            
            if (this.engine.wheelRotating) {
                this.engine.toggleWheel();
                const wheelToggleBtn = document.getElementById('wheelToggleBtn');
                if (wheelToggleBtn) {
                    wheelToggleBtn.innerHTML = '🎡 启动转盘';
                }
            }
            
            if (this.engine.wheelGroup) {
                this.engine.wheelGroup.visible = false;
            }
            if (!this.engine.kilnGroup) {
                this.engine.createKiln();
            }
            this.engine.kilnGroup.visible = true;
            // 进入烧制模式时重置花纹预览状态
            this.patternPreview = false;
            const previewBtn = document.getElementById('previewPatternBtn');
            if (previewBtn) {
                previewBtn.textContent = '👁 预览花纹贴在模型上的效果';
                previewBtn.classList.remove('active');
            }
            
            this.engine.transferPotteryToKiln();
        } else {
            // 切回制作模式，恢复捏土
            if (this.engine) this.engine.sculptingEnabled = true;
            document.body.classList.remove('firing-mode');
            if (switchModeBtn) switchModeBtn.innerHTML = '🔥 切换到烧制模式';
            if (modeIndicator) modeIndicator.textContent = '制作模式';
            if (makingTools) makingTools.classList.remove('hidden');
            if (wheelControls) wheelControls.classList.remove('hidden');
            if (clayProperties) clayProperties.classList.remove('hidden');
            if (decorationTools) decorationTools.classList.remove('hidden');
            if (glazeControls) glazeControls.classList.add('hidden');
            if (patternControls) {
                patternControls.classList.add('hidden');
                // 离开烧制模式时关掉盖章和弹窗预览，避免塑形时误印花纹/预览残留
                if (this.stampMode) this.toggleStampMode();
                if (this.patternDialogActive) this.hideAddPatternPanel();
                // 浮雕面板独立挂 body，离开烧制模式时主动关掉
                const rp = document.getElementById('reliefPanel');
                if (rp && rp.style.display !== 'none') this.hideReliefPanel();
            }
            if (firingPresets) firingPresets.classList.add('hidden');
            if (firingControls) firingControls.classList.add('hidden');
            if (firingStatus) firingStatus.classList.add('hidden');
            if (kilnInfo) kilnInfo.classList.add('hidden');
            if (saveExportSection) saveExportSection.classList.remove('hidden');
            
            if (this.engine.kilnGroup) {
                this.engine.kilnGroup.visible = false;
            }
            if (this.engine.wheelGroup) {
                this.engine.wheelGroup.visible = true;
            }
            
            this.engine.transferPotteryToWheel();
        }
        
        this.engine.emit('mode:changed', { mode: this.currentMode });
    }
    
    setTool(tool, mode = 'sculpt') {
        // 更新工具按钮状态
        const toolButtons = document.querySelectorAll('.tool-btn[data-tool]');
        toolButtons.forEach(btn => {
            if (btn.getAttribute('data-tool') === tool) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        
        // 更新选项按钮状态
        const allOptions = document.querySelectorAll('.tool-option');
        allOptions.forEach(option => {
            option.classList.remove('active');
        });
        
        const toolOptions = document.querySelectorAll(`.tool-options[data-tool="${tool}"] .tool-option`);
        toolOptions.forEach(option => {
            if (option.getAttribute('data-mode') === mode) {
                option.classList.add('active');
            }
        });
        
        // 直接在SculptEngine中设置工具
        this.currentTool = tool;
        
        // "手掌+手指"工具不影响塑形工具
        if (tool !== 'lift') {
            this.engine.currentTool = tool;
            this.engine.currentToolMode = mode;
        }
        
        // 切换工具时重置器壁调整的基准位置
        if (tool !== 'lift') {
            // 切换到其他工具，重置所有基准
            this.engine.liftBasePositions = null;
            this.engine.cylinderBasePositions = null;
            this.engine.bulgeBasePositions = null;
            this.engine.currentWallHeightFactor = 1.0;
            this.engine.bulgePosition = 0.5;
            // 重置滑块到中间位置
            const slider = document.getElementById('wallHeightAdjustSlider');
            const valueDisplay = document.getElementById('wallHeightAdjustValue');
            if (slider) slider.value = 1.0;
            if (valueDisplay) valueDisplay.textContent = '1.0';
            const bulgeSlider = document.getElementById('bulgePositionSlider');
            const bulgeValueDisplay = document.getElementById('bulgePositionValue');
            if (bulgeSlider) bulgeSlider.value = 0.5;
            if (bulgeValueDisplay) bulgeValueDisplay.textContent = '0.5';
        } else if (tool === 'lift') {
            // 在lift工具内切换模式时，重置提拉基准位置
            // 这样切换到提拉时会基于当前形状（鼓腹后的形状）进行调整
            if (mode === 'lift') {
                this.engine.liftBasePositions = null;
            }
        }
        
        this.engine.emit('tool:changed', { tool, mode });
    }
    
    initToolOptions() {
        // 为工具选项按钮添加点击事件
        const toolOptions = document.querySelectorAll('.tool-option');
        toolOptions.forEach(option => {
            option.addEventListener('click', (e) => {
                e.stopPropagation();
                const mode = option.getAttribute('data-mode');
                const toolGroup = option.closest('.tool-group');
                const tool = toolGroup.querySelector('.tool-btn').getAttribute('data-tool');
                
                this.setTool(tool, mode);
                
                // 显示/隐藏控制滑块
                this.updateToolControls(mode);
            });
        });
        
        // 为工具按钮添加点击事件
        const toolButtons = document.querySelectorAll('.tool-btn');
        toolButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const tool = btn.getAttribute('data-tool');
                const toolGroup = btn.closest('.tool-group');
                const activeOption = toolGroup.querySelector('.tool-option.active');
                const mode = activeOption ? activeOption.getAttribute('data-mode') : 'sculpt';
                
                // 对于"手掌+手指"工具，使用lift模式
                const actualMode = (tool === 'lift') ? 'lift' : mode;
                
                this.setTool(tool, actualMode);
                
                // 显示/隐藏控制滑块
                this.updateToolControls(actualMode);
            });
        });
        
        // 为孔深滑块添加事件 - 使用 change 事件避免干扰鼠标操作
        const wallHeightSlider = document.getElementById('wallHeightSlider');
        if (wallHeightSlider) {
            // 拖动时实时更新显示值，但不更新引擎值
            wallHeightSlider.addEventListener('input', (e) => {
                const value = parseFloat(e.target.value);
                const valueDisplay = document.getElementById('wallHeightValue');
                if (valueDisplay) {
                    valueDisplay.textContent = value.toFixed(1);
                }
            });
            
            // 释放滑块时才更新引擎值
            wallHeightSlider.addEventListener('change', (e) => {
                const value = parseFloat(e.target.value);
                if (this.engine) {
                    this.engine.wallHeight = value;
                    console.log('孔深已更新:', value);
                }
            });
        }
        
        // 为孔大小滑块添加事件
        const holeRadiusSlider = document.getElementById('holeRadiusSlider');
        if (holeRadiusSlider) {
            // 拖动时实时更新显示值
            holeRadiusSlider.addEventListener('input', (e) => {
                const value = parseFloat(e.target.value);
                const valueDisplay = document.getElementById('holeRadiusValue');
                if (valueDisplay) {
                    valueDisplay.textContent = value.toFixed(2);
                }
            });
            
            // 释放滑块时才更新引擎值
            holeRadiusSlider.addEventListener('change', (e) => {
                const value = parseFloat(e.target.value);
                if (this.engine) {
                    this.engine.holeRadius = value;
                    console.log('孔大小已更新:', value);
                }
            });
        }
        
        // 为内部宽度滑块添加事件 - 实时扩底
        const innerWidthSlider = document.getElementById('innerWidthSlider');
        if (innerWidthSlider) {
            // 拖动时实时更新显示值和扩底
            innerWidthSlider.addEventListener('input', (e) => {
                const value = parseFloat(e.target.value);
                const valueDisplay = document.getElementById('innerWidthValue');
                if (valueDisplay) {
                    valueDisplay.textContent = value.toFixed(1);
                }
                if (this.engine) {
                    this.engine.innerWidth = value;
                    this.engine.widenBottom();
                    console.log('内部宽度已更新并扩底:', value);
                }
            });
            
            // 释放滑块时再次确认
            innerWidthSlider.addEventListener('change', (e) => {
                const value = parseFloat(e.target.value);
                if (this.engine) {
                    this.engine.innerWidth = value;
                    this.engine.widenBottom();
                    console.log('内部宽度最终确认并扩底:', value);
                }
            });
        }
        
        // 陶土类型选择
        const clayTypeSelect = document.getElementById('clayType');
        const customColorSection = document.getElementById('customColorSection');
        const customClayColor = document.getElementById('customClayColor');
        
        // 预设陶土颜色
        const clayColors = {
            red: 0xB84C4C,
            yellow: 0xD4A84B,
            black: 0x2D2D2D,
            white: 0xF5F5DC,
            brown: 0x8B4513,
            gray: 0x6B6B6B
        };
        
        if (clayTypeSelect) {
            clayTypeSelect.addEventListener('change', (e) => {
                const type = e.target.value;
                
                // 显示/隐藏自定义颜色选择器
                if (customColorSection) {
                    customColorSection.style.display = (type === 'custom') ? 'block' : 'none';
                }
                
                // 更新泥料颜色
                if (this.engine) {
                    if (type === 'custom') {
                        // 使用自定义颜色
                        const colorValue = customClayColor ? customClayColor.value : '#8B4513';
                        this.engine.setClayColor(colorValue, 'custom');
                    } else {
                        // 使用预设颜色，同时传递类型
                        this.engine.setClayColor(clayColors[type], type);
                    }
                    console.log('陶土类型已更新:', type);
                }
            });

            // 初始化选择状态，显示自定义或预设颜色
            const initialType = this.engine ? this.engine.clayType : 'brown';
            if (!['red','yellow','black','white','brown','gray'].includes(initialType)) {
                clayTypeSelect.value = 'custom';
                if (customColorSection) customColorSection.style.display = 'block';
                if (customClayColor && this.engine && this.engine.baseClayColor) {
                    customClayColor.value = '#' + this.engine.baseClayColor.getHexString();
                }
            } else {
                clayTypeSelect.value = initialType;
                if (customColorSection) customColorSection.style.display = 'none';
            }
        }
        
        // 自定义颜色选择
        if (customClayColor) {
            customClayColor.addEventListener('input', (e) => {
                if (this.engine) {
                    this.engine.setClayColor(e.target.value, 'custom');
                    console.log('自定义陶土颜色已更新:', e.target.value);
                }
            });
        }
        
        // 釉透明度滑块
        const glazeOpacitySlider = document.getElementById('glazeOpacity');
        if (glazeOpacitySlider) {
            glazeOpacitySlider.addEventListener('input', (e) => {
                const value = parseFloat(e.target.value);
                const valueDisplay = document.getElementById('glazeOpacityValue');
                if (valueDisplay) {
                    valueDisplay.textContent = Math.round(value * 100);
                }
            });
            
            glazeOpacitySlider.addEventListener('change', (e) => {
                const value = parseFloat(e.target.value);
                if (this.engine) {
                    this.engine.glazeOpacity = value;
                    console.log('釉透明度已更新:', value);
                }
            });
        }
        
        // 塑形作用范围滑块
        const sculptRadiusSliders = document.querySelectorAll('.sculpt-radius-slider');
        sculptRadiusSliders.forEach(slider => {
            slider.addEventListener('input', (e) => {
                const value = parseFloat(e.target.value);
                // 更新所有的显示值
                const valueDisplays = document.querySelectorAll('.sculpt-radius-value');
                valueDisplays.forEach(display => {
                    display.textContent = value.toFixed(2);
                });
                // 同步更新所有滑块的值
                sculptRadiusSliders.forEach(s => {
                    if (s !== e.target) {
                        s.value = value;
                    }
                });
            });
            
            slider.addEventListener('change', (e) => {
                const value = parseFloat(e.target.value);
                if (this.engine) {
                    this.engine.setSculptRadius(value);
                }
            });
        });
    }
    
    updateToolControls(mode) {
        // 隐藏所有工具控制
        const allControls = document.querySelectorAll('.tool-controls');
        allControls.forEach(control => {
            control.style.display = 'none';
        });
        
        // 显示对应模式的控制
        if (mode === 'sculpt') {
            const sculptControls = document.querySelectorAll('.sculpt-controls');
            sculptControls.forEach(control => {
                control.style.display = 'block';
            });
        } else if (mode === 'drill') {
            const drillControls = document.getElementById('drillControls');
            if (drillControls) {
                drillControls.style.display = 'block';
            }
        } else if (mode === 'widen') {
            const widenControls = document.getElementById('widenControls');
            if (widenControls) {
                widenControls.style.display = 'block';
            }
        } else if (mode === 'lift') {
            const liftControls = document.getElementById('liftControls');
            if (liftControls) {
                liftControls.style.display = 'block';
            }
        } else if (mode === 'cylinder') {
            // 直筒模式：直接应用直筒形状
            if (this.engine) {
                this.engine.applyCylinderShape();
            }
        } else if (mode === 'bulge') {
            const bulgeControls = document.getElementById('bulgeControls');
            if (bulgeControls) {
                bulgeControls.style.display = 'block';
            }
            // 应用当前鼓腹位置
            if (this.engine) {
                this.engine.applyBulge(this.engine.bulgePosition);
            }
        }
    }
    
    toggleWheel() {
        const wheelToggleBtn = document.getElementById('wheelToggleBtn');
        
        this.engine.wheelRotating = !this.engine.wheelRotating;
        const isRunning = this.engine.wheelRotating;
        
        if (isRunning) {
            wheelToggleBtn.innerHTML = '🛑 停止转盘';
            wheelToggleBtn.classList.add('active');
            
            // 只有"从未做过任何制作操作"时，启动转盘才自动整理泥料：
            // 保留当前形状、只把表面磨圆顺（保形平滑），方便后续塑形。
            // 一旦用户捏过形状 / 自动拉坯 / 加泥料 / 加把手装饰 / 上釉，
            // 启动转盘就完全保留当前作品，不重置、不平滑。
            if (!this.engine.hasUserModifiedPottery && this.engine.smoothClayShapePreserving) {
                this.engine.smoothClayShapePreserving();
                this.engine.hasBeenResetToSphere = true;
            }
        } else {
            wheelToggleBtn.innerHTML = '🎡 启动转盘';
            wheelToggleBtn.classList.remove('active');
        }
        
        this.engine.emit('wheel:toggled', { isRunning });
    }
    
    setWheelSpeed(speed) {
        // 直接在SculptEngine中设置转盘速度
        this.engine.wheelRPM = speed;
        this.engine.wheelRotationSpeed = (speed / 60) * Math.PI * 2 * 0.1;
        
        const wheelSpeedValue = document.getElementById('wheelSpeedValue');
        if (wheelSpeedValue) {
            wheelSpeedValue.textContent = speed;
        }
        
        this.engine.emit('wheel:speed_changed', { speed });
    }
    
    setOriginalClayShape(shape) {
        // 直接在SculptEngine中设置泥料形状
        this.engine.originalClayShape = shape;
        
        // 重新创建泥料
        if (this.engine.clayMesh) {
            this.engine.wheelGroup.remove(this.engine.clayMesh);
            this.engine.clayMesh.geometry.dispose();
            this.engine.createSphere();
        }
        
        this.engine.emit('clay:shape_changed', { shape });
    }
    
    setOriginalClaySize(size) {
        // 将新尺寸传给引擎，让它重新生成几何并保持底部贴合
        if (this.engine && typeof this.engine.updateOriginalClaySize === 'function') {
            this.engine.updateOriginalClaySize(size);
        } else if (this.engine) {
            this.engine.originalClaySize = size;
        }
        
        const originalClaySizeValue = document.getElementById('originalClaySizeValue');
        if (originalClaySizeValue) {
            originalClaySizeValue.textContent = size.toFixed(1);
        }
        
        this.engine.emit('clay:size_changed', { size });
    }
    
    setOriginalClayRotationX(rotation) {
        // 直接在SculptEngine中设置泥料X轴旋转
        if (this.engine.clayMesh) {
            this.engine.clayMesh.rotation.x = rotation * (Math.PI / 180);
        }
        
        const originalClayRotationXValue = document.getElementById('originalClayRotationXValue');
        if (originalClayRotationXValue) {
            originalClayRotationXValue.textContent = rotation + '°';
        }
        
        this.engine.emit('clay:rotation_changed', { axis: 'x', rotation });
    }
    
    setOriginalClayRotationY(rotation) {
        // 直接在SculptEngine中设置泥料Y轴旋转
        if (this.engine.clayMesh) {
            this.engine.clayMesh.rotation.y = rotation * (Math.PI / 180);
        }
        
        const originalClayRotationYValue = document.getElementById('originalClayRotationYValue');
        if (originalClayRotationYValue) {
            originalClayRotationYValue.textContent = rotation + '°';
        }
        
        this.engine.emit('clay:rotation_changed', { axis: 'y', rotation });
    }
    
    setOriginalClayRotationZ(rotation) {
        // 直接在SculptEngine中设置泥料Z轴旋转
        if (this.engine.clayMesh) {
            this.engine.clayMesh.rotation.z = rotation * (Math.PI / 180);
        }
        
        const originalClayRotationZValue = document.getElementById('originalClayRotationZValue');
        if (originalClayRotationZValue) {
            originalClayRotationZValue.textContent = rotation + '°';
        }
        
        this.engine.emit('clay:rotation_changed', { axis: 'z', rotation });
    }
    
    setClayWetness(wetness) {
        // 直接在SculptEngine中设置泥料湿度
        this.engine.clayWetness = wetness;
        
        const clayWetnessValue = document.getElementById('clayWetnessValue');
        if (clayWetnessValue) {
            clayWetnessValue.textContent = wetness;
        }
        
        this.engine.emit('clay:wetness_changed', { wetness });
    }
    
    resetClay() {
        if (this.engine.clayMesh) {
            this.engine.wheelGroup.remove(this.engine.clayMesh);
            this.engine.clayMesh.geometry.dispose();
            this.engine.createSphere();
        }
        this.engine.emit('clay:reset');
    }
    
    undo() {
        if (this.engine.glazingMode) {
            this.engine.undoGlaze();
        } else {
            this.engine.undo();
        }
    }
    
    toggleGlazingMode() {
        this.isGlazingMode = !this.isGlazingMode;
        
        const toggleGlazingBtn = document.getElementById('toggleGlazingBtn');
        const brushControls = document.getElementById('brushControls');
        const glazeTools = document.getElementById('glazeTools');
        
        if (this.isGlazingMode) {
            toggleGlazingBtn.innerHTML = '🎨 关闭釉色涂抹';
            toggleGlazingBtn.classList.add('active');
            brushControls.style.display = 'block';
            glazeTools.style.display = 'block';
            // 上釉笔刷视图：材质归白(不乘暗所选色)、金属度归零(避免白材质+高金属度产生银白高光白边)
            if (this.engine.clayMaterial && this.engine.baseClayColor) {
                if (this.engine._glazingMetalBackup == null) {
                    this.engine._glazingMetalBackup = this.engine.clayMaterial.metalness;
                }
                this.engine.clayMaterial.color.set(0xffffff);
                this.engine.clayMaterial.metalness = 0;
                this.engine.clayMaterial.roughness = 0.85; // 生釉粉质哑光
                this.engine.clayMaterial.clearcoat = 0.05;
            }
            // 未涂区顶点色压成陶土色，让白釉涂区比陶土底亮、肉眼可见（靠底色而非掺白）
            this.engine.glazingMode = true;
            this.engine._setGlazeBaseColor(true);
        } else {
            toggleGlazingBtn.innerHTML = '🎨 开启釉色涂抹';
            toggleGlazingBtn.classList.remove('active');
            brushControls.style.display = 'none';
            glazeTools.style.display = 'none';
            // 退出上釉：恢复陶土本色 + 金属度 + 未涂区顶点色回白（未烧制时）
            if (this.engine.clayMaterial && this.engine.baseClayColor && !this.engine._hasBurned) {
                this.engine.clayMaterial.color.copy(this.engine.baseClayColor);
                if (this.engine._glazingMetalBackup != null) {
                    this.engine.clayMaterial.metalness = this.engine._glazingMetalBackup;
                    this.engine._glazingMetalBackup = null;
                }
                this.engine.glazingMode = false;
                this.engine._setGlazeBaseColor(false);
            }
        }
        
        this.engine.glazingMode = this.isGlazingMode;
    }
    
    toggleThicknessMap() {
        this.engine.toggleThicknessMap();
    }
    
    undoGlaze() {
        this.engine.undoGlaze();
    }
    
    clearGlaze() {
        if (confirm('确定要清除所有釉色吗？此操作不可撤销。')) {
            this.engine.clearGlaze();
        }
    }

    // ---- 花纹装饰（和添加装饰同款：弹窗确认 + 陶器盖章）----
    _val(id, def) {
        const e = document.getElementById(id);
        return e ? e.value : def;
    }

    // 打开/关闭花纹弹窗（装饰工具同款：打开即在陶器上显示半透明预览）
    showAddPatternPanel() {
        const panel = document.getElementById('addPatternPanel');
        if (panel) panel.style.display = 'block';
        this._updateDialogLayout();
        this._renderPatternGallery();
        // 与盖章模式互斥：打开弹窗预览时关掉盖章
        if (this.stampMode) this.toggleStampMode();
        // 打开弹窗立即显示预览（默认落在陶器正面中心）
        this.patternDialogActive = true;
        if (!this.dialogPreviewSpot) {
            this.dialogPreviewSpot = { u: 0.5, v: 0.5 };
        }
        this.updatePatternDialogPreview();
    }
    hideAddPatternPanel() {
        const panel = document.getElementById('addPatternPanel');
        if (panel) panel.style.display = 'none';
        this.patternDialogActive = false;
        this._removeDialogPreview();
    }

    // ---- 花纹弹窗实时预览（照搬装饰工具 updateXxxPreview）----
    // 创建一个贴真实纹样的半透明平面，放在陶器表面当前落点
    _ensureDialogPreview() {
        if (this.dialogPreview) return this.dialogPreview;
        const geo = new THREE.PlaneGeometry(1, 1);
        const mat = new THREE.MeshBasicMaterial({
            transparent: true, opacity: 0.72,
            side: THREE.DoubleSide, depthWrite: false, depthTest: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = 1000;
        this.engine.scene.add(mesh);
        this.dialogPreview = mesh;
        return mesh;
    }

    _removeDialogPreview() {
        // 环绕/网格的半透明副本必须一起移除——否则确认后 ghost 残留在场景里，
        // 和真实花纹叠在一起（用户看到"没刻意重叠却重叠"的主因）。
        if (this._layoutGhosts) {
            for (const g of this._layoutGhosts) {
                this.engine.scene.remove(g);
                // ghost 的 geometry 和 map 与主预览共享，只 dispose 自己的 material
                if (g.material) g.material.dispose();
            }
            this._layoutGhosts.length = 0;
        }
        if (!this.dialogPreview) return;
        this.engine.scene.remove(this.dialogPreview);
        if (this.dialogPreview.geometry) this.dialogPreview.geometry.dispose();
        if (this.dialogPreview.material) {
            if (this.dialogPreview.material.map) this.dialogPreview.material.map.dispose();
            this.dialogPreview.material.dispose();
        }
        this.dialogPreview = null;
    }

    // 读取弹窗当前所有参数（纹样/颜色/大小/旋转/排列）
    _getDialogPatternOptions() {
        const layoutType = this._val('dlgPatternLayout', 'single');
        let layout = { type: layoutType };
        if (layoutType === 'ring') {
            layout.count = parseInt(this._val('dlgPatternCount', 8), 10);
            layout.span = 1;
        } else if (layoutType === 'grid') {
            layout.cols = parseInt(this._val('dlgPatternCols', 3), 10);
            layout.rows = parseInt(this._val('dlgPatternRows', 3), 10);
            layout.spacingU = 0.12;
            layout.spacingV = 0.12;
        }
        const size = parseFloat(this._val('dlgPatternSize', 0.15));
        return {
            pattern: this._val('dlgPatternType', 'plum'),
            method: this._val('dlgPatternMethod', 'decal'),
            color: this._val('dlgPatternColor', '#2b5f8a'),
            size: size,
            rotation: parseInt(this._val('dlgPatternRotation', 0), 10),
            layout: layout
        };
    }

    // 实时重建预览：纹样/颜色/大小/旋转/排列任一变化都调用（所见即所得）
    updatePatternDialogPreview() {
        if (!this.patternDialogActive || !this.patternManager || !this.engine.clayMesh) return;
        const opts = this._getDialogPatternOptions();
        const preview = this._ensureDialogPreview();

        // 1. 纹理：按当前纹样+颜色重画
        const cv = this.patternManager.createPatternCanvas(opts.pattern, opts.color, 256);
        const tex = new THREE.CanvasTexture(cv);
        if (preview.material.map) preview.material.map.dispose();
        preview.material.map = tex;
        preview.material.needsUpdate = true;

        // 2. 旋转：绕表面法线
        const rotRad = opts.rotation * Math.PI / 180;

        // 3. 用真实排列算法拿所有单元中心（和确认后绘制完全同一套），保证"贴准"。
        const spot = this.dialogPreviewSpot || { u: 0.5, v: 0.5 };
        const centers = this.patternManager.getLayoutCenters
            ? this.patternManager.getLayoutCenters(opts.layout, spot.u, spot.v)
            : [{ u: spot.u, v: spot.v }];
        // 4. 每个贴片尺寸 = 花纹贴到碗面后的真实世界尺寸，且受槽宽限制（和 _drawUnit 一致），
        //    保证"所见即所得"，确认后不再变大/重叠。
        this._placeOnePreview(preview, opts, centers[0], rotRad);
        preview.visible = true;

        // 5. 其余单元用 ghost 贴片，摆位/尺寸同算法
        this._updateLayoutPreviewGhosts(opts, centers, rotRad);
    }

    // 一次完成：定位到真实中心 + 设尺寸(受槽位限制) + 叠旋转
    _placeOnePreview(mesh, opts, center, rotRad) {
        const placed = this._placePreviewAtUV(mesh, center.u, center.v);
        // 尺寸：单元宽高受槽位限制（对齐 _drawUnit 的 slotU/slotV clamp）
        let sizeU = center.slotU != null ? Math.min(opts.size, center.slotU) : opts.size;
        let sizeV = center.slotV != null ? Math.min(opts.size, center.slotV) : opts.size;
        let w = sizeU * 2, h = sizeV * 2;
        if (this.patternManager.getWorldSizeForUV) {
            w = this.patternManager.getWorldSizeForUV(sizeU, center.v).width;
            h = this.patternManager.getWorldSizeForUV(sizeV, center.v).height;
        }
        mesh.scale.set(w, h, 1);
        // 旋转：绕表面法线
        if (placed && placed.normal) {
            mesh.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rotRad));
        }
    }

    // 把预览贴片放到 UV 对应的陶器表面点，返回 {normal} 供旋转用
    _placePreviewAtUV(preview, u, v) {
        const mesh = this.engine.clayMesh;
        if (!mesh || !mesh.geometry) return null;
        mesh.updateMatrixWorld();
        const geo = mesh.geometry;
        const uvAttr = geo.attributes.uv;
        const posAttr = geo.attributes.position;
        const norAttr = geo.attributes.normal;
        if (!uvAttr || !posAttr) return null;
        // 找 UV 最接近的顶点
        let best = -1, bestD = Infinity;
        for (let i = 0; i < uvAttr.count; i++) {
            const du = uvAttr.getX(i) - u, dv = uvAttr.getY(i) - v;
            const d = du * du + dv * dv;
            if (d < bestD) { bestD = d; best = i; }
        }
        if (best < 0) return null;
        const p = new THREE.Vector3().fromBufferAttribute(posAttr, best).applyMatrix4(mesh.matrixWorld);
        // 贴片稍微离开表面，避免 z-fighting
        let n = new THREE.Vector3(0, 0, 1);
        if (norAttr) {
            n.fromBufferAttribute(norAttr, best).transformDirection(mesh.matrixWorld).normalize();
        }
        preview.position.copy(p).add(n.clone().multiplyScalar(0.01));
        preview.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
        return { point: p, normal: n };
    }

    // 环绕/网格排列的半透明副本：数量与主预览纹理同步，摆位用真实排列中心（和确认后一致）
    _updateLayoutPreviewGhosts(opts, centers, rotRad) {
        if (!this._layoutGhosts) this._layoutGhosts = [];
        // 主预览贴 centers[0]，其余用 ghost；需要的 ghost 数 = 中心总数 - 1
        const needed = Math.max(0, centers.length - 1);
        // 数量不足则补
        while (this._layoutGhosts.length < needed) {
            const m = new THREE.Mesh(
                this.dialogPreview.geometry,
                this.dialogPreview.material.clone()
            );
            m.material.map = this.dialogPreview.material.map;
            m.material.needsUpdate = true;
            m.renderOrder = 1000;
            this.engine.scene.add(m);
            this._layoutGhosts.push(m);
        }
        // 数量过多则移除
        while (this._layoutGhosts.length > needed) {
            const m = this._layoutGhosts.pop();
            this.engine.scene.remove(m);
            m.material.dispose();
        }
        // 用真实中心摆位和尺寸（与主贴片同一套 _placeOnePreview）
        for (let k = 0; k < this._layoutGhosts.length; k++) {
            const g = this._layoutGhosts[k];
            const center = centers[k + 1]; // 主贴片是 centers[0]
            this._placeOnePreview(g, opts, center, rotRad);
            g.visible = this.dialogPreview.visible;
        }
    }

    // 渲染纹样缩略图画廊（用真实图案，点选即设当前纹样）
    // galleryId/hiddenId/colorId 三个 ID 让弹窗与盖章面板共用
    _renderGalleryInto(galleryId, hiddenId, colorId) {
        const gallery = document.getElementById(galleryId);
        const hidden = document.getElementById(hiddenId);
        if (!gallery || !hidden || !this.patternManager) return;
        const keys = this.patternManager.getPatternKeys();
        const current = hidden.value || 'plum';
        const colorEl = document.getElementById(colorId);
        const color = colorEl ? colorEl.value : '#2b5f8a';
        const self = this;
        gallery.innerHTML = '';
        keys.forEach(key => {
            const card = document.createElement('div');
            const selected = (key === current);
            card.style.cssText = 'border:2px solid ' + (selected ? '#2b5f8a' : '#ddd') +
                ';border-radius:6px;padding:4px;cursor:pointer;text-align:center;background:' +
                (selected ? '#f0f6ff' : '#fff') + ';';
            const cv = document.createElement('canvas');
            cv.width = 64; cv.height = 64;
            const ctx = cv.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, 64, 64);
            self.patternManager.drawPatternToCanvas(ctx, key, color, 4, 4, 56);
            const label = document.createElement('div');
            label.style.cssText = 'font-size:11px;margin-top:2px;';
            label.textContent = self.patternManager.getPatternName(key);
            card.appendChild(cv);
            card.appendChild(label);
            card.onclick = () => {
                hidden.value = key;
                self._renderGalleryInto(galleryId, hiddenId, colorId);
                // 盖章画廊选纹样 → 立即刷新陶器上的半透明预览
                if (galleryId === 'stampPatternGallery' && self.stampMode) {
                    self._refreshStampPreviewTexture();
                }
                // 弹窗画廊选纹样 → 立即刷新陶器上的半透明预览（装饰工具同款）
                if (galleryId === 'dlgPatternGallery' && self.patternDialogActive) {
                    self.updatePatternDialogPreview();
                }
            };
            gallery.appendChild(card);
        });
    }

    _renderPatternGallery() {
        this._renderGalleryInto('dlgPatternGallery', 'dlgPatternType', 'dlgPatternColor');
    }
    _renderStampGallery() {
        this._renderGalleryInto('stampPatternGallery', 'stampPatternType', 'patternColor');
    }

    // 确认添加：把当前预览的落点和参数固定成正式花纹图层（和装饰确认一样）
    confirmAddPattern() {
        if (!this.patternManager) { alert('花纹系统未加载'); return; }
        if (!this.engine.clayMesh) { alert('请先创建陶土'); return; }
        const opts = this._getDialogPatternOptions();
        // 用预览当前落点（如果用户拖动过就是拖动后的位置）
        const spot = this.dialogPreviewSpot || { u: 0.5, v: 0.5 };
        this.patternManager.addLayer({
            pattern: opts.pattern,
            method: opts.method,
            color: opts.color,
            u: spot.u, v: spot.v,
            width: opts.size, height: opts.size,
            rotation: opts.rotation,
            mirror: false,
            layout: opts.layout
        });
        this.hideAddPatternPanel();
        this._renderPatternLayerList();
    }

    undoLastPattern() {
        if (!this.patternManager || this.patternManager.getLayers().length === 0) return;
        this.patternManager.removeLayer(this.patternManager.getLayers().length - 1);
        this._renderPatternLayerList();
    }

    deleteLastPattern() {
        this.undoLastPattern();
    }

    // 盖章模式：开关 + 鼠标移动实时预览 + 点击印上
    toggleStampMode() {
        this.stampMode = !this.stampMode;
        const btn = document.getElementById('stampModeBtn');
        const params = document.getElementById('stampQuickParams');
        if (btn) {
            btn.textContent = this.stampMode ? '🎯 关闭盖章模式' : '🎯 开启盖章模式（点陶器直接印）';
            btn.classList.toggle('active', this.stampMode);
        }
        if (params) params.style.display = this.stampMode ? 'block' : 'none';
        if (this.stampMode) {
            // 和其他放置模式互斥：开盖章先关弹窗预览和浮雕压印，避免两个半透明贴片同时显示
            if (this.patternDialogActive) this.hideAddPatternPanel();
            if (this.reliefStampActive) this.toggleReliefStamp();
            this._renderStampGallery();
        }
        if (!this.stampMode) {
            this._hideStampPreview();
            this.stampPending = null;
            this.stampPinned = false;
        }
    }

    // 在陶器表面建立盖章预览贴片（贴真实纹样的半透明平面，跟随鼠标）
    // 预览纹样随选择变化，用 _refreshStampPreviewTexture 更新
    _ensureStampPreview() {
        if (this.stampPreview) return this.stampPreview;
        const geo = new THREE.PlaneGeometry(1, 1);
        const mat = new THREE.MeshBasicMaterial({
            transparent: true, opacity: 0.7,
            side: THREE.DoubleSide, depthWrite: false, depthTest: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = 999;
        this.engine.scene.add(mesh);
        this.stampPreview = mesh;
        this._refreshStampPreviewTexture();
        return mesh;
    }

    // 按当前选中的纹样/颜色重建预览贴片纹理
    _refreshStampPreviewTexture() {
        if (!this.stampPreview || !this.patternManager) return;
        const key = this._val('stampPatternType', 'plum');
        const color = this._val('patternColor', '#2b5f8a');
        const cv = this.patternManager.createPatternCanvas(key, color, 256);
        const tex = new THREE.CanvasTexture(cv);
        if (this.stampPreview.material.map) this.stampPreview.material.map.dispose();
        this.stampPreview.material.map = tex;
        this.stampPreview.material.needsUpdate = true;
    }

    _hideStampPreview() {
        if (this.stampPreview) this.stampPreview.visible = false;
    }

    _raycastClay(event) {
        const canvas = document.getElementById('designCanvas');
        if (!canvas || !this.engine.camera || !this.engine.clayMesh) return null;
        const rect = canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.engine.camera);
        const hits = raycaster.intersectObject(this.engine.clayMesh, false);
        return hits.length > 0 ? hits[0] : null;
    }

    // 盖章交互：鼠标移动预览，点击印上
    // 确认印花：把当前 pending 的半透明预览固定成正式花纹图层
    confirmStamp() {
        if (!this.stampMode || !this.stampPending || !this.patternManager) {
            alert('请先把鼠标移到陶器上并点击定位');
            return;
        }
        const sz = parseFloat(this._val('stampSize', 0.12));
        this.patternManager.addLayer({
            pattern: this._val('stampPatternType', 'plum'),
            method: 'decal',
            color: this._val('patternColor', '#2b5f8a'),
            u: this.stampPending.u, v: this.stampPending.v,
            width: sz, height: sz,
            rotation: 0, mirror: false,
            layout: { type: 'single' }
        });
        this._renderPatternLayerList();
        // 连续盖章：固定后清空 pending，预览继续跟随鼠标，可再点确认盖下一个
        this.stampPending = null;
        this.stampPinned = false;
    }

    // 取消印花：退出盖章模式，半透明预览彻底消失。
    // 只隐藏预览不够——盖章模式还开着时鼠标一动 mousemove 会立刻把预览重新显示，
    // 所以必须连同 stampMode 一起关掉（等价于装饰工具点“取消”关闭放置状态）。
    cancelStamp() {
        this.stampPending = null;
        this.stampPinned = false;
        this._hideStampPreview();
        if (this.stampMode) this.toggleStampMode();
    }

    _setupStampInteraction() {
        const canvas = document.getElementById('designCanvas');
        if (!canvas) return;
        const self = this;
        // 鼠标移动：半透明真实纹样预览跟随陶器表面（确认前可一直移动）
        canvas.addEventListener('mousemove', function (e) {
            // 浮雕/阴刻自由笔触：光标跟随；按住左键在 bump 画布上画连续笔画（可写字画画）
            if (self.reliefBrushMode && self.reliefManager) {
                const hit = self._raycastClay(e);
                self._updateReliefBrushCursor(hit); // 光标跟随（不按也显示，让位置/大小可见）
                if (self.isMouseDownForRelief && hit && hit.uv) {
                    const uv = { u: hit.uv.x, v: hit.uv.y };
                    const finish = self._val('reliefFinish', 'none');
                    const preset = (finish !== 'none' && THREE.MaterialPresets) ? THREE.MaterialPresets.get(finish) : null;
                    self.reliefManager.strokeBrushAtUV(uv.u, uv.v, self._reliefBrushPrevUV, finish, preset);
                    self._reliefBrushPrevUV = uv;
                }
                return;
            }
            // 浮雕压印模式：真实管线预览跟随鼠标（看到的就是压印后的凹凸/材质），点击固化
            if (self.reliefStampActive) {
                const hit = self._raycastClay(e);
                if (!hit) {
                    // 移出陶器：恢复干净预览态（擦掉临时花纹），保留落点供滑块用
                    if (self.reliefManager && self.reliefManager._previewActive) {
                        self.reliefManager.cancelPreview();
                        self.reliefManager.beginPreview();
                    }
                    self._hideAllReliefPreviews();
                    return;
                }
                self.reliefPendingUV = { u: hit.uv ? hit.uv.x : 0.5, v: hit.uv ? hit.uv.y : 0.5 };
                self._refreshReliefStampPreview();
                return;
            }
            // 弹窗实时预览：打开弹窗后，鼠标在陶器上移动即可随时移动预览位置
            if (self.patternDialogActive) {
                if (!self.dialogPreview) return;
                const hit = self._raycastClay(e);
                if (!hit || !hit.uv) return;
                self.dialogPreviewSpot = { u: hit.uv.x, v: hit.uv.y };
                self.updatePatternDialogPreview();
                return;
            }
            if (!self.stampMode) return;
            const hit = self._raycastClay(e);
            if (!hit) {
                // 已钉住(pending)时移出陶器仍保留预览，否则隐藏
                if (!self.stampPending) self._hideStampPreview();
                return;
            }
            const preview = self._ensureStampPreview();
            preview.visible = true;
            preview.position.copy(hit.point);
            const n = hit.face && hit.face.normal ? hit.face.normal.clone() : new THREE.Vector3(0, 1, 0);
            n.transformDirection(self.engine.clayMesh.matrixWorld);
            preview.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
            const sz = parseFloat(self._val('stampSize', 0.12));
            preview.scale.set(sz, sz, 1);
            // 记录当前 pending 位置（UV + 世界点 + 法线），供确认按钮用
            self.stampPending = {
                u: hit.uv ? hit.uv.x : 0.5,
                v: hit.uv ? hit.uv.y : 0.5,
                point: hit.point.clone(),
                normal: n.clone()
            };
        });
        // 点击陶器：浮雕压印直接生效 / 花纹盖章钉住待确认
        canvas.addEventListener('click', function (e) {
            // 浮雕压印：点击位置即压印位置——同步重绘一次再固化，所见即所得
            if (self.reliefStampActive) {
                const hit = self._raycastClay(e);
                if (!hit || !hit.uv) return;
                self.reliefPendingUV = { u: hit.uv.x, v: hit.uv.y };
                // 取消未执行的 rAF，用点击落点同步画一遍，确保固化内容和点击位置一致
                if (self._reliefPreviewTimer) { cancelAnimationFrame(self._reliefPreviewTimer); self._reliefPreviewTimer = 0; }
                if (self.reliefManager && self.reliefManager._previewActive) {
                    const a = self._reliefApplyArgs();
                    self.reliefManager.setMode(a.mode);
                    const strengthEl = document.getElementById('reliefStrength');
                    if (strengthEl) self.reliefManager.setStrength(parseFloat(strengthEl.value) || 0.6);
                    self.reliefManager.previewPattern(
                        a.key, a.u, a.v, a.size, a.finishKey, a.preset,
                        a.layout, a.layoutOpts, a.rotation
                    );
                }
                self.applyReliefPattern(); // 固化（commitPreview）
                return;
            }
            if (!self.stampMode) return;
            const hit = self._raycastClay(e);
            if (!hit) return;
            self.stampPinned = true; // 已点击定位，等待确认
        });
        // 浮雕笔刷：按下开始一笔（压快照供撤销），抬起结束
        canvas.addEventListener('mousedown', function (e) {
            if (self.reliefBrushMode && e.button === 0) {
                self.isMouseDownForRelief = true;
                self._reliefBrushPrevUV = null; // 新的一笔，不连上一笔的落点
                if (self.reliefManager) self.reliefManager.beginStroke(); // 整笔压一份快照，可一次撤销
            }
        });
        window.addEventListener('mouseup', function () {
            self.isMouseDownForRelief = false;
            self._reliefBrushPrevUV = null;
        });
    }

    // 渲染图层列表（每个可单独删除 / 显隐）
    // ---- 花纹图层拖动编辑 ----
    // 进入/退出某图层的拖动模式
    toggleLayerEdit(index) {
        if (this.editingLayerIndex === index) {
            this.editingLayerIndex = -1;
            this._hideLayerHandle();
        } else {
            this.editingLayerIndex = index;
            // 进入编辑时若盖章模式开着，先关掉避免冲突
            if (this.stampMode) this.toggleStampMode();
            this._ensureLayerHandle();
            this._updateLayerHandle();
        }
        this._renderPatternLayerList();
    }

    _ensureLayerHandle() {
        if (this.layerHandle) return this.layerHandle;
        const geo = new THREE.RingGeometry(0.06, 0.09, 24);
        const mat = new THREE.MeshBasicMaterial({
            color: 0xff9800, transparent: true, opacity: 0.9,
            side: THREE.DoubleSide, depthTest: false, depthWrite: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = 1000;
        this.engine.scene.add(mesh);
        this.layerHandle = mesh;
        return mesh;
    }

    _hideLayerHandle() {
        if (this.layerHandle) this.layerHandle.visible = false;
    }

    // 找几何体上 UV 最接近目标的顶点 → 世界坐标
    _uvToWorldPoint(u, v) {
        const mesh = this.engine.clayMesh;
        if (!mesh || !mesh.geometry) return null;
        const uv = mesh.geometry.attributes.uv;
        const pos = mesh.geometry.attributes.position;
        if (!uv || !pos) return null;
        let best = -1, bestD = Infinity;
        for (let i = 0; i < uv.count; i++) {
            const du = uv.getX(i) - u;
            const dv = uv.getY(i) - v;
            const d = du * du + dv * dv;
            if (d < bestD) { bestD = d; best = i; }
        }
        if (best < 0) return null;
        const p = new THREE.Vector3().fromBufferAttribute(pos, best);
        p.applyMatrix4(mesh.matrixWorld);
        return { point: p, index: best };
    }

    _updateLayerHandle() {
        if (this.editingLayerIndex < 0 || !this.patternManager) { this._hideLayerHandle(); return; }
        const layer = this.patternManager.getLayers()[this.editingLayerIndex];
        if (!layer) { this._hideLayerHandle(); return; }
        const found = this._uvToWorldPoint(layer.u, layer.v);
        if (!found) { this._hideLayerHandle(); return; }
        const handle = this._ensureLayerHandle();
        handle.visible = true;
        handle.position.copy(found.point);
        // 朝向：用该顶点的法线（世界空间）
        const nor = this.engine.clayMesh.geometry.attributes.normal;
        if (nor && found.index < nor.count) {
            const n = new THREE.Vector3().fromBufferAttribute(nor, found.index);
            n.transformDirection(this.engine.clayMesh.matrixWorld);
            handle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
        }
    }

    // 拖动中：raycast 命中陶器 → 更新图层 UV → 重绘贴图 + 手柄
    _dragLayerTo(event) {
        if (this.editingLayerIndex < 0) return;
        const hit = this._raycastClay(event);
        if (!hit || !hit.uv) return;
        const layer = this.patternManager.getLayers()[this.editingLayerIndex];
        if (!layer) return;
        this.patternManager.updateLayer(this.editingLayerIndex, {
            u: hit.uv.x, v: hit.uv.y
        });
        this._updateLayerHandle();
    }

    // 绑定图层拖动的鼠标事件（在 _setupStampInteraction 里一并绑定）
    _setupLayerDrag() {
        const canvas = document.getElementById('designCanvas');
        if (!canvas) return;
        const self = this;
        canvas.addEventListener('mousedown', function (e) {
            if (self.editingLayerIndex >= 0) { self._draggingLayer = true; }
        });
        window.addEventListener('mouseup', function () { self._draggingLayer = false; });
        canvas.addEventListener('mousemove', function (e) {
            if (self._draggingLayer) self._dragLayerTo(e);
        });
    }

    _renderPatternLayerList() {
        const list = document.getElementById('patternLayerList');
        const countEl = document.getElementById('patternLayerCount');
        if (!list || !this.patternManager) return;
        const layers = this.patternManager.getLayers();
        if (countEl) countEl.textContent = '(' + layers.length + ')';
        if (layers.length === 0) {
            list.innerHTML = '<div style="font-size:11px;color:#999;padding:8px;text-align:center;">还没有花纹，添加一个</div>';
            return;
        }
        const self = this;
        list.innerHTML = '';
        layers.forEach((layer, i) => {
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;align-items:center;gap:6px;padding:5px 4px;border-bottom:1px solid #eee;font-size:11px;';
            const pname = this.patternManager.getPatternName(layer.pattern);
            const lt = (layer.layout && layer.layout.type) || 'single';
            const ltLabel = lt === 'ring' ? '环绕×' + layer.layout.count
                          : lt === 'grid' ? '网格' + layer.layout.cols + '×' + layer.layout.rows
                          : '单个';
            const info = document.createElement('span');
            info.style.cssText = 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
            info.textContent = (i + 1) + '. ' + pname + ' · ' + ltLabel + ' · ' + layer.method;
            if (layer.visible === false) info.style.opacity = '0.4';

            const edit = document.createElement('button');
            edit.textContent = self.editingLayerIndex === i ? '✥' : '✧';
            edit.title = self.editingLayerIndex === i ? '结束拖动' : '拖动此花纹位置';
            edit.style.cssText = 'border:none;background:none;cursor:pointer;font-size:13px;' +
                (self.editingLayerIndex === i ? 'color:#2b5f8a;font-weight:bold;' : '');
            edit.onclick = () => { self.toggleLayerEdit(i); };

            const eye = document.createElement('button');
            eye.textContent = layer.visible === false ? '◌' : '◉';
            eye.title = layer.visible === false ? '显示' : '隐藏';
            eye.style.cssText = 'border:none;background:none;cursor:pointer;font-size:13px;';
            eye.onclick = () => { self.patternManager.setLayerVisible(i, layer.visible === false); self._renderPatternLayerList(); };

            const del = document.createElement('button');
            del.textContent = '✕';
            del.title = '删除此图层';
            del.style.cssText = 'border:none;background:none;cursor:pointer;color:#c00;font-size:13px;';
            del.onclick = () => {
                if (self.editingLayerIndex === i) { self.editingLayerIndex = -1; self._hideLayerHandle(); }
                self.patternManager.removeLayer(i);
                self._renderPatternLayerList();
            };

            row.appendChild(info);
            row.appendChild(edit);
            row.appendChild(eye);
            row.appendChild(del);
            list.appendChild(row);
        });
    }

    clearPattern() {
        if (!this.patternManager) return;
        if (confirm('确定要清除所有花纹吗？')) {
            this.editingLayerIndex = -1;
            this._hideLayerHandle();
            this.patternManager.clear();
            this._renderPatternLayerList();
        }
    }

    setGlazeColor(color) {
        // 处理透明釉
        if (color === 'transparent') {
            // 透明釉：设置高透明度，釉色为浅色
            this.glazeColor = '#f5f5f5'; // 浅色基底
            this.engine.currentGlazeColor = new THREE.Color('#f5f5f5');
            this.engine.glazeColor = new THREE.Color('#f5f5f5');
            this.engine.isTransparentGlaze = true; // 标记为透明釉
            
            // 自动设置高透明度
            const glazeOpacitySlider = document.getElementById('glazeOpacity');
            if (glazeOpacitySlider) {
                glazeOpacitySlider.value = '0.1'; // 10% 不透明度 = 90% 透明
                this.engine.glazeOpacity = 0.1;
                const valueDisplay = document.getElementById('glazeOpacityValue');
                if (valueDisplay) {
                    valueDisplay.textContent = '10';
                }
            }
            console.log('已选择透明釉，胎土颜色将完全渗透出来');
        } else {
            this.glazeColor = color;
            this.engine.currentGlazeColor = new THREE.Color(color);
            this.engine.glazeColor = new THREE.Color(color);
            this.engine.isTransparentGlaze = false;
        }
    }
    
    setGlazeGloss(value) {
        this.glazeGloss = value;
        this.engine.setGlazeGloss(value * 100);
        this._updateGlazeGlossDisplay();
    }
    
    _updateBrushSizeDisplay() {
        const brushSizeValue = document.getElementById('brushSizeValue');
        if (brushSizeValue) {
            brushSizeValue.textContent = this.brushSize.toFixed(2);
        }
    }
    
    _updateBrushHardnessDisplay() {
        const brushHardnessValue = document.getElementById('brushHardnessValue');
        if (brushHardnessValue) {
            brushHardnessValue.textContent = this.brushHardness.toFixed(1);
        }
    }
    
    _updateGlazeGlossDisplay() {
        const glazeGlossValue = document.getElementById('glazeGlossValue');
        if (glazeGlossValue) {
            glazeGlossValue.textContent = Math.round(this.glazeGloss * 100);
        }
    }
    
    setFiringPreset(preset) {
        const presetButtons = document.querySelectorAll('.preset-btn[data-preset]');
        presetButtons.forEach(btn => {
            if (btn.getAttribute('data-preset') === preset) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        
        let targetTemp, heatingRate;
        switch (preset) {
            case 'bisque':
                targetTemp = 950;
                heatingRate = 100;
                break;
            case 'glaze':
                targetTemp = 1250;
                heatingRate = 100;
                break;
            case 'low':
                targetTemp = 800;
                heatingRate = 80;
                break;
            case 'high':
                targetTemp = 1350;
                heatingRate = 120;
                break;
        }
        
        this.setTargetTemperature(targetTemp);
        this.setHeatingRate(heatingRate);
    }
    
    setTargetTemperature(temp) {
        const targetTempSlider = document.getElementById('targetTemp');
        const targetTempValue = document.getElementById('targetTempValue');
        const displayTargetTemp = document.getElementById('displayTargetTemp');
        
        if (targetTempSlider) {
            targetTempSlider.value = temp;
        }
        if (targetTempValue) {
            targetTempValue.textContent = temp;
        }
        if (displayTargetTemp) {
            displayTargetTemp.textContent = temp + '°C';
        }
        
        // 直接在SculptEngine中设置目标温度
        this.engine.targetTemperature = temp;
    }
    
    setHeatingRate(rate) {
        const heatingRateSlider = document.getElementById('heatingRate');
        const heatingRateValue = document.getElementById('heatingRateValue');
        
        if (heatingRateSlider) {
            heatingRateSlider.value = rate;
        }
        if (heatingRateValue) {
            heatingRateValue.textContent = rate;
        }
        
        this.engine.heatingRate = rate;
    }
    
    startFiring() {
        if (!this.engine.clayMesh) {
            alert('请先制作陶器！');
            return;
        }
        
        const targetTemp = parseInt(document.getElementById('targetTemp').value);
        // 整体釉色用烧制面板里的专门选择器（找不到时回退旧画笔色，兼容旧页面）
        const overallEl = document.getElementById('overallGlazeColor');
        let glazeColor = overallEl ? overallEl.value : document.getElementById('glazeColor').value;
        
        // 金属釉：解析 metal:key，颜色走 setGlazeColor，metalness/roughness 应用到陶器材质
        let glazeColorForEngine = glazeColor;
        if (glazeColor && glazeColor.indexOf('metal:') === 0 && THREE.MaterialPresets && this.engine.clayMaterial) {
            const key = glazeColor.slice(6);
            THREE.MaterialPresets.applyToMaterial(this.engine.clayMaterial, key);
            // 挂程序化摄影棚环境贴图，让金属釉有真实反射渐变（不再平涂塑料感）
            const env = this.engine._ensureClayEnvMap && this.engine._ensureClayEnvMap();
            if (env) {
                this.engine.clayMaterial.envMap = env;
                this.engine.clayMaterial.envMapIntensity = THREE.MaterialPresets.get(key).envIntensity || 1.0;
                this.engine.clayMaterial.needsUpdate = true;
            }
            glazeColorForEngine = THREE.MaterialPresets.getColor(key);
        } else if (this.engine.clayMaterial) {
            // 普通釉色：若有浮雕描金的 metalnessMap，保持 metalness=1 让贴图继续只作用于花纹处；
            // 否则恢复非金属质感
            this.engine.clayMaterial.metalness = this.engine.clayMaterial.metalnessMap ? 0.45 : 0;
            this.engine.clayMaterial.roughness = 0.35;
        }
        glazeColor = glazeColorForEngine;

        console.log('开始烧制！目标温度:', targetTemp, '°C');
        
        let stages;
        if (targetTemp <= 950) {
            stages = [
                { type: 'ramp', durationSec: 20, targetTemp: targetTemp },
                { type: 'hold', durationSec: 20, targetTemp: targetTemp },
                { type: 'cool', durationSec: 20, targetTemp: targetTemp }
            ];
        } else if (targetTemp <= 1250) {
            stages = [
                { type: 'ramp', durationSec: 30, targetTemp: targetTemp },
                { type: 'hold', durationSec: 30, targetTemp: targetTemp },
                { type: 'cool', durationSec: 20, targetTemp: targetTemp }
            ];
        } else {
            stages = [
                { type: 'ramp', durationSec: 40, targetTemp: targetTemp },
                { type: 'hold', durationSec: 40, targetTemp: targetTemp },
                { type: 'cool', durationSec: 20, targetTemp: targetTemp }
            ];
        }
        
        this.engine.setGlazeColor(glazeColor);
        this.engine.startFiringProgram(stages);
        
        const startButton = document.getElementById('startFiringBtn');
        if (startButton) {
            startButton.disabled = true;
            startButton.textContent = '🔥 烧制中...';
            startButton.style.opacity = '0.6';
        }
    }
    
    setOperationMode(mode) {
        this.operationMode = mode;
        
        const sculptModeBtn = document.getElementById('sculptModeBtn');
        const dragModeBtn = document.getElementById('dragModeBtn');
        const rotateModeBtn = document.getElementById('rotateModeBtn');
        const translateBtn = document.getElementById('translateModeBtn');
        
        // 安全移除所有状态，若元素不存在则跳过
        if (sculptModeBtn) {
            sculptModeBtn.classList.remove('active');
            sculptModeBtn.style.backgroundColor = '';
            sculptModeBtn.style.color = '';
        }
        if (dragModeBtn) {
            dragModeBtn.classList.remove('active');
            dragModeBtn.style.backgroundColor = '';
            dragModeBtn.style.color = '';
        }
        if (rotateModeBtn) {
            rotateModeBtn.classList.remove('active');
            rotateModeBtn.style.backgroundColor = '';
            rotateModeBtn.style.color = '';
        }
        if (translateBtn) {
            translateBtn.classList.remove('active');
            translateBtn.style.backgroundColor = '';
            translateBtn.style.color = '';
        }
        
        switch (mode) {
            case 'sculpt':
                if (sculptModeBtn) {
                    sculptModeBtn.classList.add('active');
                    sculptModeBtn.style.backgroundColor = '#4CAF50';
                    sculptModeBtn.style.color = 'white';
                }
                if (this.engine && typeof this.engine.removeRotationGizmo === 'function') this.engine.removeRotationGizmo();
                if (this.engine && typeof this.engine.removeTranslationGizmo === 'function') this.engine.removeTranslationGizmo();
                if (this.engine && typeof this.engine.removeScaleGizmo === 'function') this.engine.removeScaleGizmo();
                console.log('切换到捏造型模式');
                break;
            case 'drag':
                if (dragModeBtn) {
                    dragModeBtn.classList.add('active');
                    dragModeBtn.style.backgroundColor = '#4CAF50';
                    dragModeBtn.style.color = 'white';
                }
                if (this.engine && typeof this.engine.removeRotationGizmo === 'function') this.engine.removeRotationGizmo();
                if (this.engine && typeof this.engine.removeTranslationGizmo === 'function') this.engine.removeTranslationGizmo();
                if (this.engine && typeof this.engine.removeScaleGizmo === 'function') this.engine.removeScaleGizmo();
                console.log('切换到拖动模式');
                break;
            case 'rotate':
                if (rotateModeBtn) {
                    rotateModeBtn.classList.add('active');
                    rotateModeBtn.style.backgroundColor = '#FF9800';
                    rotateModeBtn.style.color = 'white';
                }
                setTimeout(() => {
                    if (this.engine && this.engine.selectedObject && this.engine.selectedObject !== this.engine.clayMesh && typeof this.engine.createRotationGizmo === 'function') {
                        this.engine.createRotationGizmo();
                    }
                    if (this.engine && typeof this.engine.removeTranslationGizmo === 'function') {
                        this.engine.removeTranslationGizmo();
                    }
                    if (this.engine && typeof this.engine.removeScaleGizmo === 'function') {
                        this.engine.removeScaleGizmo();
                    }
                }, 100);
                console.log('切换到旋转模式');
                break;
            case 'translate':
                if (translateBtn) {
                    translateBtn.classList.add('active');
                    translateBtn.style.backgroundColor = '#2196F3';
                    translateBtn.style.color = 'white';
                }
                setTimeout(() => {
                    if (this.engine && this.engine.selectedObject && this.engine.selectedObject !== this.engine.clayMesh && typeof this.engine.createTranslationGizmo === 'function') {
                        this.engine.createTranslationGizmo();
                    }
                    if (this.engine && typeof this.engine.removeRotationGizmo === 'function') {
                        this.engine.removeRotationGizmo();
                    }
                    if (this.engine && typeof this.engine.removeScaleGizmo === 'function') {
                        this.engine.removeScaleGizmo();
                    }
                }, 100);
                console.log('切换到平移模式');
                break;
            case 'scale':
                if (scaleModeBtn) {
                    scaleModeBtn.classList.add('active');
                    scaleModeBtn.style.backgroundColor = '#9C27B0';
                    scaleModeBtn.style.color = 'white';
                }
                setTimeout(() => {
                    if (this.engine && this.engine.selectedObject && this.engine.selectedObject !== this.engine.clayMesh && typeof this.engine.createScaleGizmo === 'function') {
                        this.engine.createScaleGizmo();
                    }
                    if (this.engine && typeof this.engine.removeRotationGizmo === 'function') {
                        this.engine.removeRotationGizmo();
                    }
                    if (this.engine && typeof this.engine.removeTranslationGizmo === 'function') {
                        this.engine.removeTranslationGizmo();
                    }
                }, 100);
                console.log('切换到缩放模式');
                break;
        }
        
        if (this.engine) this.engine.operationMode = mode;
    }
    
    clearSelection() {
        this.engine.clearObjectSelection();
        this.engine.selectedObject = null;
        this.engine.removeRotationGizmo();
        if (typeof this.engine.removeTranslationGizmo === 'function') this.engine.removeTranslationGizmo();
        this.engine.updateSelectedObjectUI();
        
        const selectionIndicator = document.getElementById('selectionIndicator');
        const selectionIcon = document.getElementById('selectionIcon');
        const selectionStatus = document.getElementById('selectionStatus');
        const selectionDetail = document.getElementById('selectionDetail');
        
        if (selectionIndicator) {
            selectionIndicator.style.borderColor = '#ddd';
            selectionIndicator.style.backgroundColor = '#f5f5f5';
        }
        if (selectionIcon) {
            selectionIcon.textContent = '⭕';
        }
        if (selectionStatus) {
            selectionStatus.textContent = '未选中任何对象';
            selectionStatus.style.color = '#999';
        }
        if (selectionDetail) {
            selectionDetail.textContent = '点击场景中的泥料或把手进行选择';
            selectionDetail.style.color = '#999';
        }
        
        console.log('清除选择');
    }
    
    setSelectedObjectSize(size) {
        if (this.engine.selectedObject && this.engine.selectedObject !== this.engine.clayMesh) {
            this.engine.selectedObject.scale.set(size, size, size);
            
            const selectedObjectSizeValue = document.getElementById('selectedObjectSizeValue');
            if (selectedObjectSizeValue) {
                selectedObjectSizeValue.textContent = size.toFixed(1);
            }
        }
    }
    
    setSelectedObjectRotationX(rotation) {
        if (this.engine.selectedObject) {
            this.engine.selectedObject.rotation.x = rotation * (Math.PI / 180);
            
            const selectedObjectRotationXValue = document.getElementById('selectedObjectRotationXValue');
            if (selectedObjectRotationXValue) {
                selectedObjectRotationXValue.textContent = rotation + '°';
            }
        }
    }
    
    setSelectedObjectRotationY(rotation) {
        if (this.engine.selectedObject) {
            this.engine.selectedObject.rotation.y = rotation * (Math.PI / 180);
            
            const selectedObjectRotationYValue = document.getElementById('selectedObjectRotationYValue');
            if (selectedObjectRotationYValue) {
                selectedObjectRotationYValue.textContent = rotation + '°';
            }
        }
    }
    
    setSelectedObjectRotationZ(rotation) {
        if (this.engine.selectedObject) {
            this.engine.selectedObject.rotation.z = rotation * (Math.PI / 180);
            
            const selectedObjectRotationZValue = document.getElementById('selectedObjectRotationZValue');
            if (selectedObjectRotationZValue) {
                selectedObjectRotationZValue.textContent = rotation + '°';
            }
        }
    }
    
    saveProject() {
        try {
            const state = this.engine.getProjectState();
            const json = JSON.stringify(state);
            const blob = new Blob([json], { type: 'application/json' });
            const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
            this.saveBlob(blob, `陶艺作品_${timestamp}.json`);
        } catch (e) {
            console.error('保存失败:', e);
            alert('保存失败，请重试');
        }
    }

    // 导入作品：读取 saveProject() 导出的 JSON，还原陶器后可继续编辑/烧制
    loadProject(file) {
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const state = JSON.parse(reader.result);
                const ok = this.engine.loadProject(state);
                if (!ok) throw new Error('存档数据无法还原');
                // 导入重建了 clayMesh（在 wheelGroup），按当前模式放回正确父级，并同步模式互斥状态
                if (this.currentMode === 'firing') {
                    if (this.engine.transferPotteryToKiln) this.engine.transferPotteryToKiln();
                } else if (this.engine.sculptingEnabled === false) {
                    this.engine.sculptingEnabled = true;
                }
                // 若上釉模式开着，重设素坯底（导入的顶点色可能来自制作模式）
                if (this.isGlazingMode && this.engine._setGlazeBaseColor) {
                    this.engine._setGlazeBaseColor(true);
                }
                console.log('作品导入成功:', file.name);
                alert('作品已导入，可以继续编辑');
            } catch (e) {
                console.error('导入失败:', e);
                alert('导入失败：请选择由「保存作品」导出的 JSON 文件');
            }
        };
        reader.onerror = () => {
            console.error('读取文件失败');
            alert('导入失败：文件读取错误');
        };
        reader.readAsText(file);
    }
    
    saveBlob(blob, filename) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        // 延迟释放：部分浏览器（Firefox/Safari）在 click() 后立即 revoke
        // 会导致下载到 0 字节文件
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    }
    
    exportImage() {
        this.engine.exportImage();
    }
    
    exportModel() {
        const format = document.getElementById('exportFormat').value;
        const mesh = this.engine.clayMesh;
        
        if (!mesh) {
            alert('没有可导出的陶器网格');
            return;
        }
        
        const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
        const basename = `陶器_${timestamp}`;
        
        if (format === 'gltf' || format === 'glb') {
            const exporter = new THREE.GLTFExporter();
            const options = { 
                binary: format === 'glb',
                includeCustomExtensions: true
            };
            exporter.parse(mesh, (result) => {
                if (options.binary) {
                    const blob = new Blob([result], { type: 'model/gltf-binary' });
                    this.saveBlob(blob, `${basename}.glb`);
                } else {
                    const json = JSON.stringify(result, null, 2);
                    const blob = new Blob([json], { type: 'application/json' });
                    this.saveBlob(blob, `${basename}.gltf`);
                }
            }, options);
            return;
        }
        
        if (format === 'obj') {
            const exporter = new THREE.OBJExporter();
            let text = exporter.parse(mesh);
            
            let avgR = 0, avgG = 0, avgB = 0;
            const colorAttribute = mesh.geometry.attributes.color;
            if (colorAttribute) {
                for (let i = 0; i < colorAttribute.count; i++) {
                    avgR += colorAttribute.getX(i);
                    avgG += colorAttribute.getY(i);
                    avgB += colorAttribute.getZ(i);
                }
                avgR /= colorAttribute.count;
                avgG /= colorAttribute.count;
                avgB /= colorAttribute.count;
            }
            
            const mtlContent = `newmtl Material\nKd ${avgR.toFixed(3)} ${avgG.toFixed(3)} ${avgB.toFixed(3)}\n`;
            const mtlBlob = new Blob([mtlContent], { type: 'text/plain' });
            this.saveBlob(mtlBlob, `${basename}.mtl`);

            // OBJExporter 不会写 mtllib/usemtl，手动注入让 .mtl 真正生效
            const headerLines = [`mtllib ${basename}.mtl`, 'usemtl Material', ''];
            const objText = headerLines.join('\n') + '\n' + text;
            const objBlob = new Blob([objText], { type: 'text/plain' });
            this.saveBlob(objBlob, `${basename}.obj`);
            return;
        }
        
        if (format === 'stl') {
            const exporter = new THREE.STLExporter();
            const result = exporter.parse(mesh);
            const blob = new Blob([result], { type: 'text/plain' });
            this.saveBlob(blob, `${basename}.stl`);
            return;
        }

        if (format === 'dae') {
            if (typeof THREE.ColladaExporter === 'undefined') {
                alert('DAE 导出器未加载，请检查网络后刷新页面');
                return;
            }
            const exporter = new THREE.ColladaExporter();
            exporter.parse(mesh, (result) => {
                const blob = new Blob([result.data], { type: 'text/xml' });
                this.saveBlob(blob, `${basename}.dae`);
            }, { author: 'Taoqi' });
            return;
        }

        if (format === 'fbx') {
            if (typeof THREE.FBXBinaryExporter === 'undefined') {
                alert('FBX 导出器未加载，请刷新页面重试');
                return;
            }
            try {
                const buffer = new THREE.FBXBinaryExporter().parse(mesh, { name: 'Pottery' });
                const blob = new Blob([buffer], { type: 'application/octet-stream' });
                this.saveBlob(blob, `${basename}.fbx`);
            } catch (e) {
                console.error('FBX 导出失败:', e);
                alert('FBX 导出失败：' + e.message);
            }
            return;
        }

        alert('不支持的导出格式: ' + format);
    }
    
    startAutoPull() {
        const potteryType = document.getElementById('potteryType').value;
        // 调用SculptEngine中的startAutoPull方法
        this.engine.startAutoPull(potteryType, 'all', 5.0);
    }
    
    setPotteryType(type) {
        const selectedInfo = document.getElementById('selectedInfo');
        if (selectedInfo) {
            const typeNames = {
                'bowl': '碗',
                'vase': '花瓶',
                'cup': '杯子',
                'mug': '马克杯',
                'plate': '盘子',
                'jar': '罐子',
                'teapot': '茶壶',
                'pitcher': '水壶',
                'tallVase': '高花瓶',
                'deepBowl': '深碗',
                'widePlate': '宽盘',
                'tallCup': '高杯'
            };
            selectedInfo.textContent = '选择：' + typeNames[type] + ' (全部位置)';
        }
    }
    
    // 前视图 - 从正前方看
    setFrontView() {
        this.engine.cameraAngleX = 0;
        this.engine.cameraAngleY = 0;
        this.engine.cameraDistance = 5.5;
        this.engine.cameraTarget.set(0, 0.3, 0);
        this.engine.updateCameraPosition();
    }
    
    // 后视图 - 从正后方看
    setBackView() {
        this.engine.cameraAngleX = 0;
        this.engine.cameraAngleY = Math.PI;
        this.engine.cameraDistance = 5.5;
        this.engine.cameraTarget.set(0, 0.3, 0);
        this.engine.updateCameraPosition();
    }
    
    // 左视图 - 从左侧看
    setLeftView() {
        this.engine.cameraAngleX = 0;
        this.engine.cameraAngleY = -Math.PI / 2;
        this.engine.cameraDistance = 5.5;
        this.engine.cameraTarget.set(0, 0.3, 0);
        this.engine.updateCameraPosition();
    }
    
    // 右视图 - 从右侧看
    setRightView() {
        this.engine.cameraAngleX = 0;
        this.engine.cameraAngleY = Math.PI / 2;
        this.engine.cameraDistance = 5.5;
        this.engine.cameraTarget.set(0, 0.3, 0);
        this.engine.updateCameraPosition();
    }
    
    // 顶视图 - 从上方看
    setTopView() {
        this.engine.cameraAngleX = Math.PI / 2 - 0.01;
        this.engine.cameraAngleY = 0;
        this.engine.cameraDistance = 6.0;
        this.engine.cameraTarget.set(0, 0.3, 0);
        this.engine.updateCameraPosition();
    }
    
    // 底视图 - 从下方看
    setBottomView() {
        this.engine.cameraAngleX = -Math.PI / 2 + 0.01;
        this.engine.cameraAngleY = 0;
        this.engine.cameraDistance = 6.0;
        this.engine.cameraTarget.set(0, 0.3, 0);
        this.engine.updateCameraPosition();
    }
    
    setCenterView() {
        this.engine.cameraAngleX = 0.2;
        this.engine.cameraAngleY = 0;
        this.engine.cameraDistance = 4.0;
        this.engine.cameraTarget.set(0, -0.2, 0);
        this.engine.updateCameraPosition();
    }
    
    setFitView() {
        this.engine.cameraAngleX = 0.3;
        this.engine.cameraAngleY = 0;
        this.engine.cameraDistance = 5.0;
        this.engine.cameraTarget.set(0, -0.2, 0);
        this.engine.updateCameraPosition();
    }
    
    setViewSensitivity(sensitivity) {
        this.engine.viewSensitivity = sensitivity / 50;
        
        const sensitivityValue = document.getElementById('sensitivityValue');
        if (sensitivityValue) {
            sensitivityValue.textContent = sensitivity;
        }
    }
    
    _onSceneReady() {
        console.log('Scene is ready');
    }
    
    _onCameraMoved() {
    }
    
    _onCameraRotated() {
    }
    
    _onClayCreated() {
    }
    
    _onClayUpdated() {
    }
    
    _onClayReset() {
    }
    
    _onClayShapeChanged(data) {
    }
    
    _onClaySizeChanged(data) {
    }
    
    _onClayRotationChanged(data) {
    }
    
    _onClayWetnessChanged(data) {
    }
    
    _onWheelSpeedChanged(data) {
    }
    
    _onWheelToggled(data) {
    }
    
    _onToolChanged(data) {
    }
    
    _onSelectionChanged(data) {
        this.selectedObject = data.object;
        
        const selectionIndicator = document.getElementById('selectionIndicator');
        const selectionIcon = document.getElementById('selectionIcon');
        const selectionStatus = document.getElementById('selectionStatus');
        const selectionDetail = document.getElementById('selectionDetail');
        
        if (data.object) {
            if (selectionIndicator) {
                selectionIndicator.style.borderColor = '#4CAF50';
                selectionIndicator.style.backgroundColor = '#f0f9f0';
            }
            if (selectionIcon) selectionIcon.textContent = '✅';
            if (selectionStatus) {
                selectionStatus.textContent = '已选中：' + data.type;
                selectionStatus.style.color = '#4CAF50';
            }
            if (selectionDetail) {
                selectionDetail.textContent = data.details;
                selectionDetail.style.color = '#333';
            }
            
            if (this.operationMode === 'rotate') {
                setTimeout(() => {
                    if (typeof this.engine.createRotationGizmo === 'function') this.engine.createRotationGizmo();
                    if (typeof this.engine.removeTranslationGizmo === 'function') this.engine.removeTranslationGizmo();
                }, 100);
            }
            if (this.operationMode === 'translate') {
                setTimeout(() => {
                    if (typeof this.engine.createTranslationGizmo === 'function') this.engine.createTranslationGizmo();
                    if (typeof this.engine.removeRotationGizmo === 'function') this.engine.removeRotationGizmo();
                }, 100);
            }
            if (this.operationMode === 'scale') {
                setTimeout(() => {
                    if (typeof this.engine.createScaleGizmo === 'function') this.engine.createScaleGizmo();
                    if (typeof this.engine.removeRotationGizmo === 'function') this.engine.removeRotationGizmo();
                    if (typeof this.engine.removeTranslationGizmo === 'function') this.engine.removeTranslationGizmo();
                }, 100);
            }
            
            if (data.rotation) {
                const selectedObjectRotationXSlider = document.getElementById('selectedObjectRotationX');
                const selectedObjectRotationYSlider = document.getElementById('selectedObjectRotationY');
                const selectedObjectRotationZSlider = document.getElementById('selectedObjectRotationZ');
                const selectedObjectRotationXValue = document.getElementById('selectedObjectRotationXValue');
                const selectedObjectRotationYValue = document.getElementById('selectedObjectRotationYValue');
                const selectedObjectRotationZValue = document.getElementById('selectedObjectRotationZValue');
                
                if (selectedObjectRotationXSlider) selectedObjectRotationXSlider.value = data.rotation.x;
                if (selectedObjectRotationYSlider) selectedObjectRotationYSlider.value = data.rotation.y;
                if (selectedObjectRotationZSlider) selectedObjectRotationZSlider.value = data.rotation.z;
                if (selectedObjectRotationXValue) selectedObjectRotationXValue.textContent = data.rotation.x + '°';
                if (selectedObjectRotationYValue) selectedObjectRotationYValue.textContent = data.rotation.y + '°';
                if (selectedObjectRotationZValue) selectedObjectRotationZValue.textContent = data.rotation.z + '°';
            }
            
            if (data.size) {
                const selectedObjectSizeSlider = document.getElementById('selectedObjectSize');
                const selectedObjectSizeValue = document.getElementById('selectedObjectSizeValue');
                
                if (selectedObjectSizeSlider) selectedObjectSizeSlider.value = data.size;
                if (selectedObjectSizeValue) selectedObjectSizeValue.textContent = data.size.toFixed(1);
            }
        } else {
            if (selectionIndicator) {
                selectionIndicator.style.borderColor = '#ddd';
                selectionIndicator.style.backgroundColor = '#f5f5f5';
            }
            if (selectionIcon) selectionIcon.textContent = '⭕';
            if (selectionStatus) {
                selectionStatus.textContent = '未选中任何对象';
                selectionStatus.style.color = '#999';
            }
            if (selectionDetail) {
                selectionDetail.textContent = '点击场景中的泥料或把手进行选择';
                selectionDetail.style.color = '#999';
            }
        }
    }
    
    _onObjectRotated(data) {
    }
    
    _onObjectScaled(data) {
    }
    
    _onFiringStarted() {
        const statusLight = document.getElementById('statusLight');
        const statusText = document.getElementById('statusText');
        
        if (statusLight) {
            statusLight.classList.add('heating');
        }
        if (statusText) {
            statusText.textContent = '烧制中';
        }
    }
    
    _onFiringProgress(data) {
        const progressFill = document.getElementById('progressFill');
        const currentTemp = document.getElementById('currentTemp');
        const firingTime = document.getElementById('firingTime');
        
        if (progressFill) {
            progressFill.style.width = data.progress + '%';
        }
        if (currentTemp) {
            currentTemp.textContent = data.temperature + '°C';
        }
        if (firingTime) {
            const minutes = Math.floor(data.time / 60);
            const seconds = data.time % 60;
            firingTime.textContent = String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
        }
    }
    
    _onFiringCompleted() {
        // 标记已烧制：退出上釉模式时不再恢复陶土本色，保留烧制后的釉面
        this.engine._hasBurned = true;
        const statusLight = document.getElementById('statusLight');
        const statusText = document.getElementById('statusText');
        
        if (statusLight) {
            statusLight.classList.remove('heating');
        }
        if (statusText) {
            statusText.textContent = '烧制完成';
        }
    }
    
    _onTemperatureChanged(data) {
        const kilnTemp = document.getElementById('kilnTemp');
        if (kilnTemp) {
            kilnTemp.textContent = data.temperature + '°C';
        }
    }
    
    _onAutoPullProgress(data) {
        const pullProgress = document.getElementById('pullProgress');
        const pullProgressText = document.getElementById('pullProgressText');
        
        if (pullProgress) {
            pullProgress.style.width = data.progress + '%';
        }
        if (pullProgressText) {
            pullProgressText.textContent = data.progress + '%';
        }
    }
    
    showAddClayPanel() {
        const panel = document.getElementById('addClayPanel');
        if (panel) {
            panel.style.display = 'block';
            this.updateClayPreview();
        }
    }
    
    confirmAddClay() {
        const size = parseFloat(document.getElementById('newClaySize').value);
        const shape = document.getElementById('newClayShape').value;
        const rotationX = parseFloat(document.getElementById('newClayRotationX').value);
        const rotationY = parseFloat(document.getElementById('newClayRotationY').value);
        const rotationZ = parseFloat(document.getElementById('newClayRotationZ').value);
        
        this.engine.addNewClay(size, shape, rotationX, rotationY, rotationZ);
        
        const panel = document.getElementById('addClayPanel');
        if (panel) {
            panel.style.display = 'none';
        }
        
        this.engine.removePreviewClay();
    }
    
    cancelAddClay() {
        const panel = document.getElementById('addClayPanel');
        if (panel) {
            panel.style.display = 'none';
        }
        this.engine.removePreviewClay();
    }
    
    updateClayPreview() {
        const size = parseFloat(document.getElementById('newClaySize').value);
        const shape = document.getElementById('newClayShape').value;
        const rotationX = parseFloat(document.getElementById('newClayRotationX').value);
        const rotationY = parseFloat(document.getElementById('newClayRotationY').value);
        const rotationZ = parseFloat(document.getElementById('newClayRotationZ').value);
        
        this.engine.updatePreviewClay(size, shape, rotationX, rotationY, rotationZ);
    }
    
    undoLastAddedClay() {
        this.engine.undoLastAddedClay();
    }
    
    deleteSelectedClay() {
        this.engine.deleteSelectedClay();
    }
    
    showAddHandlePanel() {
        const panel = document.getElementById('addHandlePanel');
        if (panel) {
            panel.style.display = 'block';
            this.updateHandlePreview();
        }
    }
    
    confirmAddHandle() {
        const size = parseFloat(document.getElementById('handleSize').value);
        const thickness = parseFloat(document.getElementById('handleThickness').value);
        const type = document.getElementById('handleType').value;
        const rotationX = parseFloat(document.getElementById('handleRotationX').value);
        const rotationY = parseFloat(document.getElementById('handleRotationY').value);
        const rotationZ = parseFloat(document.getElementById('handleRotationZ').value);
        
        this.engine.addNewHandle(size, thickness, type, rotationX, rotationY, rotationZ);
        
        const panel = document.getElementById('addHandlePanel');
        if (panel) {
            panel.style.display = 'none';
        }
        
        this.engine.removePreviewHandle();
    }
    
    cancelAddHandle() {
        const panel = document.getElementById('addHandlePanel');
        if (panel) {
            panel.style.display = 'none';
        }
        this.engine.removePreviewHandle();
    }
    
    updateHandlePreview() {
        const size = parseFloat(document.getElementById('handleSize').value);
        const thickness = parseFloat(document.getElementById('handleThickness').value);
        const type = document.getElementById('handleType').value;
        const rotationX = parseFloat(document.getElementById('handleRotationX').value);
        const rotationY = parseFloat(document.getElementById('handleRotationY').value);
        const rotationZ = parseFloat(document.getElementById('handleRotationZ').value);
        
        this.engine.updatePreviewHandle(size, thickness, type, rotationX, rotationY, rotationZ);
    }
    
    undoLastAddedHandle() {
        this.engine.undoLastAddedHandle();
    }
    
    deleteSelectedHandle() {
        this.engine.deleteSelectedHandle();
    }
    
    showAddDecorationPanel() {
        const panel = document.getElementById('addDecorationPanel');
        if (panel) {
            panel.style.display = 'block';
            this.updateDecorationPreview();
        }
    }
    
    confirmAddDecoration() {
        const size = parseFloat(document.getElementById('decorationSize').value);
        const thickness = parseFloat(document.getElementById('decorationThickness').value);
        const type = document.getElementById('decorationType').value;
        const rotationX = parseFloat(document.getElementById('decorationRotationX').value);
        const rotationY = parseFloat(document.getElementById('decorationRotationY').value);
        const rotationZ = parseFloat(document.getElementById('decorationRotationZ').value);
        
        // 使用新的装饰方法
        if (this.engine && typeof this.engine.addNewDecoration === 'function') {
            this.engine.addNewDecoration(size, thickness, type, rotationX, rotationY, rotationZ);
            // 给刚创建的装饰应用金属材质色泽
            const finish = this._val('decorationFinish', 'none');
            if (finish !== 'none' && THREE.MaterialPresets) {
                const meshes = this.engine.decorationMeshes;
                const last = meshes && meshes.length ? meshes[meshes.length - 1] : this.engine.selectedObject;
                THREE.MaterialPresets.applyToMesh(last, finish);
            }
        }
        
        const panel = document.getElementById('addDecorationPanel');
        if (panel) {
            panel.style.display = 'none';
        }
        
        if (this.engine && typeof this.engine.removePreviewDecoration === 'function') {
            this.engine.removePreviewDecoration();
        }
    }
    
    cancelAddDecoration() {
        const panel = document.getElementById('addDecorationPanel');
        if (panel) {
            panel.style.display = 'none';
        }
        if (this.engine && typeof this.engine.removePreviewDecoration === 'function') {
            this.engine.removePreviewDecoration();
        }
    }
    
    updateDecorationPreview() {
        const size = parseFloat(document.getElementById('decorationSize').value);
        const thickness = parseFloat(document.getElementById('decorationThickness').value);
        const type = document.getElementById('decorationType').value;
        const rotationX = parseFloat(document.getElementById('decorationRotationX').value);
        const rotationY = parseFloat(document.getElementById('decorationRotationY').value);
        const rotationZ = parseFloat(document.getElementById('decorationRotationZ').value);
        
        if (this.engine && typeof this.engine.updatePreviewDecoration === 'function') {
            this.engine.updatePreviewDecoration(size, thickness, type, rotationX, rotationY, rotationZ);
        }
    }
    
    undoLastAddedDecoration() {
        if (this.engine && typeof this.engine.undoLastAddedDecoration === 'function') {
            this.engine.undoLastAddedDecoration();
        }
    }
    
    deleteSelectedDecoration() {
        if (this.engine && typeof this.engine.deleteSelectedDecoration === 'function') {
            this.engine.deleteSelectedDecoration();
        }
    }
}
