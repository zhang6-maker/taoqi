class UIManager {
    constructor(engine) {
        this.engine = engine;
        
        this.currentMode = 'making';
        this.currentTool = 'finger';
        this.operationMode = 'sculpt';
        
        this.isGlazingMode = false;
        
        this.brushSize = 0.15;
        this.brushHardness = 0.5;
        this.glazeGloss = 0.8;
        this.glazeColor = '#ffffff';

        // 花纹装饰系统（贴花转印/喷花/辊筒印花）
        this.patternManager = (typeof THREE !== 'undefined' && THREE.PatternManager)
            ? new THREE.PatternManager(engine) : null;
        this.patternPickMode = false; // 取点模式：下一次点陶器表面定位花纹

        this.selectedObject = null;
        
        this._initializeEventListeners();
        this._setupUIControls();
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
        this._setupPatternPick();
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
                this._updateBrushSizeDisplay();
            });
        }
        
        const brushHardnessSlider = document.getElementById('brushHardness');
        if (brushHardnessSlider) {
            brushHardnessSlider.addEventListener('input', (e) => {
                this.brushHardness = parseFloat(e.target.value);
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

    _setupPatternControls() {
        const self = this;

        // 滑块 → 数值标签联动（通用）
        function bindSlider(id, valId, fmt) {
            const s = document.getElementById(id);
            const label = document.getElementById(valId);
            if (!s) return;
            const upd = () => { if (label) label.textContent = fmt ? fmt(s.value) : s.value; };
            s.addEventListener('input', upd);
            upd();
        }
        bindSlider('patternWidth', 'patternWidthVal');
        bindSlider('patternHeight', 'patternHeightVal');
        bindSlider('patternCount', 'patternCountVal');
        bindSlider('patternSpan', 'patternSpanVal', v => Number(v).toFixed(1));
        bindSlider('patternCols', 'patternColsVal');
        bindSlider('patternRows', 'patternRowsVal');
        bindSlider('patternSpacingU', 'patternSpacingUVal', v => Number(v).toFixed(2).replace(/^0/, ''));
        bindSlider('patternSpacingV', 'patternSpacingVVal', v => Number(v).toFixed(2).replace(/^0/, ''));
        bindSlider('patternRotation', 'patternRotationVal', v => v + '°');

        // U/V 滑块 ↔ 数值框双向同步
        function bindCoord(sliderId, numId) {
            const s = document.getElementById(sliderId);
            const n = document.getElementById(numId);
            if (!s || !n) return;
            s.addEventListener('input', () => { n.value = Number(s.value).toFixed(2); });
            n.addEventListener('change', () => {
                let v = Number(n.value);
                if (!isFinite(v)) v = 0;
                v = Math.max(0, Math.min(1, v));
                n.value = v.toFixed(2);
                s.value = v;
            });
        }
        bindCoord('patternU', 'patternUNum');
        bindCoord('patternV', 'patternVNum');

        // 排列方式切换：显示对应参数
        const layoutSel = document.getElementById('patternLayout');
        const ringParams = document.getElementById('patternRingParams');
        const gridParams = document.getElementById('patternGridParams');
        function updateLayoutParams() {
            const t = layoutSel ? layoutSel.value : 'single';
            if (ringParams) ringParams.style.display = (t === 'ring') ? 'block' : 'none';
            if (gridParams) gridParams.style.display = (t === 'grid') ? 'block' : 'none';
        }
        if (layoutSel) layoutSel.addEventListener('change', updateLayoutParams);
        updateLayoutParams();

        const applyBtn = document.getElementById('applyPatternBtn');
        if (applyBtn) applyBtn.addEventListener('click', () => this.applyPattern());

        const pickBtn = document.getElementById('patternPickPointBtn');
        if (pickBtn) {
            pickBtn.addEventListener('click', () => {
                this.patternPickMode = !this.patternPickMode;
                pickBtn.textContent = this.patternPickMode ? '🎯 取点中…（点击陶器表面）' : '🎯 点此后再点陶器表面取位置';
                pickBtn.classList.toggle('active', this.patternPickMode);
            });
        }

        const clearBtn = document.getElementById('clearPatternBtn');
        if (clearBtn) clearBtn.addEventListener('click', () => this.clearPattern());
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
            
            this.engine.transferPotteryToKiln();
        } else {
            document.body.classList.remove('firing-mode');
            if (switchModeBtn) switchModeBtn.innerHTML = '🔥 切换到烧制模式';
            if (modeIndicator) modeIndicator.textContent = '制作模式';
            if (makingTools) makingTools.classList.remove('hidden');
            if (wheelControls) wheelControls.classList.remove('hidden');
            if (clayProperties) clayProperties.classList.remove('hidden');
            if (decorationTools) decorationTools.classList.remove('hidden');
            if (glazeControls) glazeControls.classList.add('hidden');
            if (patternControls) patternControls.classList.add('hidden');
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
        } else {
            toggleGlazingBtn.innerHTML = '🎨 开启釉色涂抹';
            toggleGlazingBtn.classList.remove('active');
            brushControls.style.display = 'none';
            glazeTools.style.display = 'none';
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

    // ---- 花纹装饰（图层式）----
    _val(id, def) {
        const e = document.getElementById(id);
        return e ? e.value : def;
    }

    _getPatternOptions() {
        const layoutType = this._val('patternLayout', 'single');
        let layout = { type: layoutType };
        if (layoutType === 'ring') {
            layout.count = parseInt(this._val('patternCount', 8), 10);
            layout.span = parseFloat(this._val('patternSpan', 1));
        } else if (layoutType === 'grid') {
            layout.cols = parseInt(this._val('patternCols', 3), 10);
            layout.rows = parseInt(this._val('patternRows', 3), 10);
            layout.spacingU = parseFloat(this._val('patternSpacingU', 0.12));
            layout.spacingV = parseFloat(this._val('patternSpacingV', 0.12));
        }
        return {
            pattern: this._val('patternType', 'plum'),
            method: this._val('patternMethod', 'decal'),
            color: this._val('patternColor', '#2b5f8a'),
            u: parseFloat(this._val('patternU', 0.5)),
            v: parseFloat(this._val('patternV', 0.5)),
            width: parseFloat(this._val('patternWidth', 0.15)),
            height: parseFloat(this._val('patternHeight', 0.15)),
            rotation: parseInt(this._val('patternRotation', 0), 10),
            mirror: !!(document.getElementById('patternMirror') && document.getElementById('patternMirror').checked),
            layout: layout
        };
    }

    // 添加一个花纹图层
    applyPattern() {
        if (!this.patternManager) {
            alert('花纹系统未加载，请刷新页面重试');
            return;
        }
        if (!this.engine.clayMesh) {
            alert('请先创建陶土再添加花纹');
            return;
        }
        const opt = this._getPatternOptions();
        if (this.patternManager.addLayer(opt) >= 0) {
            this._renderPatternLayerList();
        }
    }

    // 渲染图层列表（每个可单独删除 / 显隐）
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

            const eye = document.createElement('button');
            eye.textContent = layer.visible === false ? '◌' : '◉';
            eye.title = layer.visible === false ? '显示' : '隐藏';
            eye.style.cssText = 'border:none;background:none;cursor:pointer;font-size:13px;';
            eye.onclick = () => { self.patternManager.setLayerVisible(i, layer.visible === false); self._renderPatternLayerList(); };

            const del = document.createElement('button');
            del.textContent = '✕';
            del.title = '删除此图层';
            del.style.cssText = 'border:none;background:none;cursor:pointer;color:#c00;font-size:13px;';
            del.onclick = () => { self.patternManager.removeLayer(i); self._renderPatternLayerList(); };

            row.appendChild(info);
            row.appendChild(eye);
            row.appendChild(del);
            list.appendChild(row);
        });
    }

    // 取点模式：点陶器表面，把 UV 写入位置输入框
    _setupPatternPick() {
        const canvas = document.getElementById('designCanvas');
        if (!canvas || !this.engine || !this.engine.camera) return;
        const self = this;
        canvas.addEventListener('click', function (e) {
            if (!self.patternPickMode) return;
            const mesh = self.engine.clayMesh;
            if (!mesh) return;
            const rect = canvas.getBoundingClientRect();
            const mouse = new THREE.Vector2(
                ((e.clientX - rect.left) / rect.width) * 2 - 1,
                -((e.clientY - rect.top) / rect.height) * 2 + 1
            );
            const raycaster = new THREE.Raycaster();
            raycaster.setFromCamera(mouse, self.engine.camera);
            const hits = raycaster.intersectObject(mesh, false);
            if (hits.length > 0 && hits[0].uv) {
                const u = hits[0].uv.x, v = hits[0].uv.y;
                // 写回 UI 数值框与滑块
                const uNum = document.getElementById('patternUNum');
                const vNum = document.getElementById('patternVNum');
                const uSld = document.getElementById('patternU');
                const vSld = document.getElementById('patternV');
                if (uNum) uNum.value = u.toFixed(2);
                if (vNum) vNum.value = v.toFixed(2);
                if (uSld) uSld.value = u;
                if (vSld) vSld.value = v;
                self.patternPickMode = false;
                const pickBtn = document.getElementById('patternPickPointBtn');
                if (pickBtn) {
                    pickBtn.textContent = '🎯 点此后再点陶器表面取位置';
                    pickBtn.classList.remove('active');
                }
                console.log('花纹取点 UV:', u.toFixed(2), v.toFixed(2));
            } else {
                console.log('未命中陶器表面，取点失败');
            }
        });
    }

    clearPattern() {
        if (!this.patternManager) return;
        if (confirm('确定要清除所有花纹吗？')) {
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
        const glazeColor = document.getElementById('glazeColor').value;
        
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
