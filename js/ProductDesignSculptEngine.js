class ProductDesignSculptEngine extends SculptEngine {
    constructor(canvasId) {
        const canvas = document.getElementById(canvasId);
        super(canvas);
        
        this.sceneManager = new SceneManager(this);
        this.cameraManager = new CameraManager(this);
        this.rendererManager = new RendererManager(this);
        this.clayManager = new ClayManager(this);
        this.toolManager = new ToolManager(this);
        this.wheelManager = new WheelManager(this);
        this.selectionManager = new SelectionManager(this);
        this.uiManager = new UIManager(this);
        this.sculptingManager = new SculptingManager(this);
        this.firingManager = new FiringManager(this);
        this.glazeManager = new GlazeManager(this);
        
        this.newClayMeshes = [];
        this.handles = [];
        
        this._init();
    }
    
    _init() {
        this.initScene();
        this.initCamera();
        this.initRenderer();
        this.initLighting();
        this.createWheel();
        this.createClay();
        this.setupControls();
        this.uiManager.init();
        
        this.emit('scene:ready');
    }
    
    initScene() {
        this.scene = this.sceneManager.initScene();
    }
    
    initCamera() {
        this.cameraManager.initCamera(this.canvas);
        this.camera = this.cameraManager.getCamera();
    }
    
    initRenderer() {
        this.rendererManager.initRenderer(this.canvas);
        this.renderer = this.rendererManager.getRenderer();
    }
    
    initLighting() {
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.sceneManager.addToScene(ambientLight);
        
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(5, 10, 7);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        this.sceneManager.addToScene(directionalLight);
        
        const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
        fillLight.position.set(-5, 5, -5);
        this.sceneManager.addToScene(fillLight);
    }
    
    createWheel() {
        this.wheelManager.createWheel(this.sceneManager.getScene());
        this.wheelGroup = this.wheelManager.getWheelGroup();
    }
    
    createClay() {
        const clayMesh = this.clayManager.createClay();
        this.clayMesh = clayMesh;
        this.clayGeometry = this.clayManager.getClayGeometry();
        this.clayMaterial = this.clayManager.getClayMaterial();
        this.vertices = this.clayManager.getVertices();
        this.originalPositions = this.clayManager.getOriginalPositions();
        
        this.sceneManager.addToWheelGroup(clayMesh);
    }
    
    setupControls() {
        this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.onMouseUp(e));
        this.canvas.addEventListener('wheel', (e) => this.onWheel(e));
        window.addEventListener('resize', () => this.onWindowResize());
    }
    
    onMouseDown(event) {
        this.isMouseDown = true;
        this.lastMousePosition = { x: event.clientX, y: event.clientY };
        
        if (event.button === 0) {
            if (this.operationMode === 'sculpt') {
                this.sculptingManager.startSculpting(event);
            } else if (this.operationMode === 'drag') {
                this.selectObjectAtMouse(event);
            } else if (this.operationMode === 'rotate') {
                this.selectObjectAtMouse(event);
            }
        } else if (event.button === 2) {
            this.isRightMouseDown = true;
        }
    }
    
    onMouseMove(event) {
        const deltaX = event.clientX - this.lastMousePosition.x;
        const deltaY = event.clientY - this.lastMousePosition.y;
        
        if (this.isRightMouseDown) {
            this.cameraManager.rotateCamera(deltaX, deltaY);
        } else if (this.isMouseDown) {
            if (this.operationMode === 'sculpt') {
                this.sculptingManager.applySculpting(event);
            } else if (this.operationMode === 'drag' && this.isDraggingClay) {
                this.dragClay(event);
            } else if (this.operationMode === 'rotate' && this.isRotating) {
                this.handleRotation(event);
            }
        }
        
        this.lastMousePosition = { x: event.clientX, y: event.clientY };
    }
    
    onMouseUp(event) {
        if (event.button === 0) {
            this.sculptingManager.endSculpting();
            this.isDraggingClay = false;
            this.draggedClayMesh = null;
            this.endRotation();
        } else if (event.button === 2) {
            this.isRightMouseDown = false;
        }
        
        this.isMouseDown = false;
    }
    
    onWheel(event) {
        event.preventDefault();
        const delta = event.deltaY;
        
        if (delta > 0) {
            this.cameraManager.setCameraDistance(this.cameraManager.cameraDistance * 1.1);
        } else {
            this.cameraManager.setCameraDistance(this.cameraManager.cameraDistance * 0.9);
        }
    }
    
    onWindowResize() {
        const width = this.canvas.clientWidth;
        const height = this.canvas.clientHeight;
        
        this.cameraManager.handleResize(width, height);
        this.rendererManager.handleResize(width, height);
    }
    
    selectObjectAtMouse(event) {
        const rect = this.canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.camera);
        
        const allObjects = [];
        
        if (this.clayMesh) {
            allObjects.push(this.clayMesh);
        }
        
        if (this.newClayMeshes && this.newClayMeshes.length > 0) {
            this.newClayMeshes.forEach(mesh => allObjects.push(mesh));
        }
        
        if (this.handles && this.handles.length > 0) {
            this.handles.forEach(handle => allObjects.push(handle));
        }
        
        const intersects = raycaster.intersectObjects(allObjects, true);
        
        if (intersects.length > 0) {
            let clickedObject = intersects[0].object;
            
            while (clickedObject.parent && clickedObject.parent !== this.wheelGroup) {
                clickedObject = clickedObject.parent;
            }
            
            this.selectionManager.selectObject(clickedObject);
            this.selectedObject = clickedObject;
        } else {
            this.selectionManager.clearSelection();
            this.selectedObject = null;
        }
    }
    
    dragClay(event) {
        if (!this.draggedClayMesh) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.camera);
        
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.draggedClayMesh.position.y);
        const intersection = new THREE.Vector3();
        raycaster.ray.intersectPlane(plane, intersection);
        
        if (intersection) {
            this.draggedClayMesh.position.copy(intersection.sub(this.dragOffset));
        }
    }
    
    setTool(tool) {
        this.toolManager.setTool(tool);
    }
    
    setToolSize(size) {
        this.toolManager.setToolSize(size);
    }
    
    setToolStrength(strength) {
        this.toolManager.setToolStrength(strength);
    }
    
    toggleWheel() {
        return this.wheelManager.toggleWheel();
    }
    
    setWheelSpeed(speed) {
        this.wheelManager.setWheelSpeed(speed);
    }
    
    updateOriginalClayShape(shape) {
        this.clayManager.updateClayShape(shape);
    }
    
    updateOriginalClaySize(size) {
        this.clayManager.updateClaySize(size);
    }
    
    updateOriginalClayRotation(rotation, axis = 'y') {
        this.clayManager.updateClayRotation(rotation, axis);
    }
    
    setClayWetness(wetness) {
        this.clayManager.updateClayWetness(wetness);
    }
    
    clearObjectSelection() {
        this.selectionManager.clearSelection();
    }
    
    updateSelectedObjectSize(size) {
        if (!this.selectedObject) return;
        this.selectedObject.scale.set(size, size, size);
    }
    
    updateSelectedObjectRotation(rotation, axis = 'y') {
        if (!this.selectedObject) return;
        
        const radians = rotation * (Math.PI / 180);
        if (axis === 'x') {
            this.selectedObject.rotation.x = radians;
        } else if (axis === 'y') {
            this.selectedObject.rotation.y = radians;
        } else if (axis === 'z') {
            this.selectedObject.rotation.z = radians;
        }
    }
    
    setGlazeColor(hexColor) {
        this.glazeManager.setGlazeColor(hexColor);
    }
    
    setBrushSize(size) {
        this.glazeManager.setBrushSize(size);
    }
    
    setBrushHardness(hardness) {
        this.glazeManager.setBrushHardness(hardness);
    }
    
    toggleGlazingMode() {
        return this.glazeManager.toggleGlazingMode();
    }
    
    startFiringProgram(stages) {
        this.firingManager.startFiring(stages);
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        const deltaTime = 1 / 60;
        
        this.wheelManager.update(deltaTime);
        this.firingManager.update(deltaTime);
        
        this.rendererManager.render(this.sceneManager.getScene(), this.camera);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = ProductDesignSculptEngine;
}
