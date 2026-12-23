class SculptEngine extends EventEmitter {
    constructor(canvas, options = {}) {
        super();
        
        this.canvas = canvas;
        this.options = options;
        
        // 场景基础
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        
        // 泥料相关
        this.clayMesh = null;
        this.clayGeometry = null;
        this.clayMaterial = null;
        this.vertices = [];
        this.originalPositions = [];
        
        // 工具系统
        this.currentTool = 'finger';
        this.currentToolMode = 'sculpt';
        this.toolSize = 30;
        this.toolStrength = 15;
        this.isSubtract = false;
        this.sculptRadius = 0.15; // 塑形作用范围（类似笔刷大小）
        
        // 交互状态
        this.isMouseDown = false;
        this.isRightMouseDown = false;
        this.isSculpting = false;
        this.sculptingEnabled = true; // 制作模式才允许捏土；烧制模式关闭，避免误改陶土形状
        this.lastMousePosition = { x: 0, y: 0 };
        
        // 操作模式
        this.operationMode = 'sculpt';
        
        // 泥料拖拽状态
        this.isDraggingClay = false;
        this.draggedClayMesh = null;
        this.dragOffset = new THREE.Vector3();
        this.dragInitialY = 0;
        
        // 预览系统
        this.previewClayMesh = null;
        this.previewHandleMesh = null;
        
        // 新增泥料和把手
        this.newClayMeshes = [];
        this.handles = [];
        // 装饰物
        this.decorationMeshes = [];
        this.previewDecorationMesh = null;
        
        // 选择系统
        this.selectedObject = null;
        this.previousEmissive = null;
        
        // 旋转系统
        this.rotationGizmo = null;
        this.isRotating = false;
        this.rotationAxis = null;
        this.rotationStartAngle = 0;
        this.rotationStartRotation = { x: 0, y: 0, z: 0 };
        
        // 平移系统 (xyz 箭头)
        this.translationGizmo = null;
        this.isTranslating = false;
        this.translationAxis = null; // 'x','y','z'
        this.translationStartPos = new THREE.Vector3();
        this.translationStartParam = 0; // parameter along axis for ray closest point
        // additional screen-space helpers
        this.translationAxisScreen = new THREE.Vector2();
        this.translationStartMouse = new THREE.Vector2();
        this.translationReferenceSize = 1;
        // plane used during translation for camera-aligned movement
        this.translationPlane = new THREE.Plane();
        // point where initial mouse ray hit the plane
        this.translationPlaneIntersectStart = new THREE.Vector3();
        // world-space position when translation began
        this.translationStartWorldPos = new THREE.Vector3();

        // scale/resize interaction state
        this.scaleGizmo = null;
        this.isScaling = false;
        this.scaleAxis = null;
        this.scaleStartScale = new THREE.Vector3();
        this.scaleStartMouse = new THREE.Vector2();
        this.scaleAxisScreen = new THREE.Vector2();
        this.scaleReferenceSize = 1;

        // 拖拽系统
        this.draggedClayScale = null;
        
        // 原始泥料属性
        this.originalClayShape = 'sphere';
        this.originalClaySize = 0.9;
        
        // 相机控制 - 初始设置为最佳观察角度
        this.cameraDistance = 5.5;
        this.cameraAngleX = 0.35;
        this.cameraAngleY = Math.PI / 6;
        this.cameraTarget = new THREE.Vector3(0, 0.3, 0);
        
        // 开孔系统
        this.wallHeight = 0.5; // 孔深（值越大孔洞越深），默认为0.5
        this.holeRadius = 0.2; // 孔大小（半径），默认为0.2
        this.innerWidth = 0; // 底部扩大宽度，默认为0（不扩大）
        this.wideningInProgress = false; // 扩底操作是否进行中
        this.perspectiveMode = false; // 透视模式，默认为关闭
        this.liftBasePositions = null; // 提拉功能的基准位置
        this.cylinderBasePositions = null; // 直筒功能的基准位置
        this.bulgeBasePositions = null; // 鼓腹功能的基准位置
        this.currentWallHeightFactor = 1.0; // 当前器壁高度系数
        this.bulgePosition = 0.5; // 鼓腹位置 (0=底部, 1=顶部)
        
        // 撤销系统
        this.undoStates = [];
        this.maxUndoStates = 10;
        
        // 用户修改跟踪
        this.hasUserModifiedPottery = false;
        
        // 转盘系统
        this.wheelRotating = false;
        this.wheelRotationSpeed = (60 / 60) * Math.PI * 2 * 0.1;
        this.wheelRPM = 60;
        this.wheelGroup = null;
        this.wheelDisk = null;
        
        // 釉色系统
        this.glazingMode = false;
        this.currentGlazeColor = new THREE.Color(0xffffff);
        this.brushSize = 0.1;
        this.brushHardness = 0.5;
        this.showThicknessMap = false;
        this.vertexColors = null;
        // 釉色饱和目标色（真实工艺：涂色时显示生釉粉质态，烧制玻化后渐变到此饱和色）
        this.glazeTargetColors = null;
        // 生釉态：旧值 mix=0.55/tint=0.68 把所有彩色釉往灰白拉，粉色被冲成浅粉白 + 金属高光 → 白边。
        // 现设 0：涂色即所选颜色（所见即所得、零白边）；白釉可见性由"上釉模式陶土底色"提供
        // （见 _setGlazeBaseColor），不靠掺白。烧制时 _updateGlazeMaturity 起点也用同一值，不跳变。
        this.rawGlazeMix = 0.0;
        this.rawGlazeTint = 0.68;
        // 程序化摄影棚环境贴图：给金/银/铜/铁金属釉提供真实反射渐变，避免平涂塑料感
        this._clayEnvMap = null;
        // 厚度热力图显示前的釉色快照（独立数组，避免与 color attribute 共享被覆盖）
        this.thicknessMapSnapshot = null;
        this.glazeThickness = null;
        this.glazeHistory = [];
        this.glazePaintingStarted = false;
        this.maxGlazeHistory = 20;
        this.glazeColor = new THREE.Color(0xffffff);
        this.glazeGloss = 0.7;
        this.glazeOpacity = 0.5; // 釉透明度，0=完全透明，1=完全不透明
        this.isTransparentGlaze = false; // 是否为透明釉
        
        // 泥料物理属性
        this.clayWetness = 98;
        this.clayPlasticity = 95;
        this.clayHardness = 5;
        this.baseClayColor = new THREE.Color(0x8B4513);
        // 默认使用自定义颜色（UI打开时显示“自定义颜色”）
        this.clayType = 'custom'; // 陶土类型：red, yellow, black, white, brown, gray, custom
        
        // 视图控制
        this.viewControlEnabled = false;
        this.viewSensitivity = 1.0;
        
        // 气泡系统
        this.bubbles = [];
        this.bubbleCount = 0;
        this.maxBubbles = 50;
        this.bubbleVisuals = [];
        
        // 烧制系统
        this.kilnPosition = null;
        this.firingInProgress = false;
        this.firingStartTime = null;
        this.firingEndTime = null;
        this.targetTemperature = 950;
        this.heatingRate = 100;
        this.kilnGroup = null;
        
        // 回调函数（用于UI更新，替代直接DOM操作）
        this.callbacks = {
            onClayUpdated: null,
            onSelectionChanged: null,
            onToolChanged: null,
            onWheelSpeedChanged: null,
            onFiringProgress: null,
            onTemperatureChanged: null,
            onAutoPullProgress: null
        };
        
        this._initialize();
    }
    
    _initialize() {
        console.log('开始初始化SculptEngine');
        console.log('Canvas:', this.canvas);
        console.log('Canvas width:', this.canvas.clientWidth);
        console.log('Canvas height:', this.canvas.clientHeight);
        
        try {
            this.initScene();
            console.log('场景初始化完成');
            
            this.initCamera();
            console.log('相机初始化完成');
            
            this.initRenderer();
            console.log('渲染器初始化完成');
            
            this.initLighting();
            console.log('灯光初始化完成');
            
            this.createPotteryWheel();
            console.log('转盘创建完成');
            
            this.createSphere();
            console.log('泥料创建完成');
            
            this.setupControls();
            console.log('控制设置完成');
            
            this.animate();
            console.log('动画循环开始');
            
            // 强制渲染第一帧以确保在页面加载后立刻显示陶器和转盘
            requestAnimationFrame(() => {
                if (this.renderer && this.scene && this.camera) {
                    this.renderer.render(this.scene, this.camera);
                    console.log('手动渲染第一帧');
                }
            });
            
            // 延迟触发一次窗口大小调整，确保使用正确的 canvas 尺寸
            setTimeout(() => {
                this.onWindowResize();
                console.log('窗口大小调整完成，当前尺寸:', this.canvas.clientWidth, 'x', this.canvas.clientHeight);
            }, 100);
            
            this.emit('scene:ready');
            console.log('场景准备就绪');
        } catch (error) {
            console.error('初始化错误:', error);
        }
    }
    
    initScene() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0xf0f0f0);
    }
    
    initCamera() {
        const width = this.canvas.clientWidth || 800;
        const height = this.canvas.clientHeight || 600;
        console.log('使用相机尺寸:', width, 'x', height);
        
        this.camera = new THREE.PerspectiveCamera(
            50,
            width / height,
            0.1,
            1000
        );
        this.updateCameraPosition();
        console.log('相机位置:', this.camera.position);
    }
    
    initRenderer() {
        if (!this.canvas) {
            console.error('Canvas元素不存在');
            return;
        }
        
        const width = this.canvas.clientWidth || 800;
        const height = this.canvas.clientHeight || 600;
        // 如果 canvas 尺寸为 0，说明还被隐藏或未布局，稍后重试
        if (width === 0 || height === 0) {
            console.warn('canvas 尺寸为 0，延迟初始化渲染器');
            setTimeout(() => this.initRenderer(), 100);
            return;
        }
        
        console.log('使用渲染器尺寸:', width, 'x', height);
        
        this.renderer = new THREE.WebGLRenderer({ 
            canvas: this.canvas, 
            antialias: true,
            preserveDrawingBuffer: true // 让 canvas.toDataURL() 拍照能拿到画面，否则 WebGL 每帧清空缓冲→黑屏
        });
        
        if (!this.renderer) {
            console.error('无法创建渲染器');
            return;
        }
        
        this.renderer.setSize(width, height);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.0;
        
        console.log('渲染器初始化完成:', this.renderer);
    }
    
    initLighting() {
        // 主光源
        const mainLight = new THREE.DirectionalLight(0xffffff, 1.5);
        mainLight.position.set(5, 10, 5);
        mainLight.castShadow = true;
        mainLight.shadow.mapSize.width = 1024;
        mainLight.shadow.mapSize.height = 1024;
        this.scene.add(mainLight);
        
        // 环境光
        const ambientLight = new THREE.AmbientLight(0xffffff, 1.0);
        this.scene.add(ambientLight);
        
        // 补光
        const fillLight = new THREE.DirectionalLight(0xffffff, 0.8);
        fillLight.position.set(-3, 5, -3);
        this.scene.add(fillLight);
        
        // 底部补光，照亮阴影区域
        const bottomLight = new THREE.DirectionalLight(0xffffff, 0.6);
        bottomLight.position.set(0, -5, 0);
        this.scene.add(bottomLight);
        
        // 侧面补光
        const sideLight = new THREE.DirectionalLight(0xffffff, 0.7);
        sideLight.position.set(5, 2, -5);
        this.scene.add(sideLight);
        
        // 背面补光
        const backLight = new THREE.DirectionalLight(0xffffff, 0.6);
        backLight.position.set(-5, 3, 5);
        this.scene.add(backLight);
        
        // 顶部补光
        const topLight = new THREE.DirectionalLight(0xffffff, 0.5);
        topLight.position.set(0, 8, 0);
        this.scene.add(topLight);
    }
    
    setupControls() {
        this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.onMouseUp(e));
        this.canvas.addEventListener('wheel', (e) => this.onWheel(e));
        window.addEventListener('resize', () => this.onWindowResize());
        this._setupTouchBridge();
    }

    // 手机端触控桥接：把单指 touch 事件合成 MouseEvent 派发到 canvas，
    // 让主引擎与 UIManager 现有的 mousedown/mousemove/mouseup 监听全部自动生效（旁路，不改业务逻辑）。
    // 双指（缩放/旋转）跳过合成，避免误触发涂色/塑形。
    _setupTouchBridge() {
        const canvas = this.canvas;
        const emit = (type, touch) => {
            const evt = new MouseEvent(type, {
                bubbles: true, cancelable: true,
                clientX: touch.clientX, clientY: touch.clientY,
                button: 0, buttons: type === 'mouseup' ? 0 : 1,
                shiftKey: false, ctrlKey: false, altKey: false, metaKey: false
            });
            const target = type === 'mouseup' ? window : canvas;
            target.dispatchEvent(evt);
        };
        const onTouch = (e, type) => {
            if (e.touches.length > 1) { // 多指手势：放行给浏览器缩放，不合成鼠标
                return;
            }
            const t = e.touches[0] || e.changedTouches[0];
            if (!t) return;
            e.preventDefault(); // 禁止滚动/下拉刷新/双击缩放抢走操作
            emit(type, t);
        };
        canvas.addEventListener('touchstart', (e) => onTouch(e, 'mousedown'), { passive: false });
        canvas.addEventListener('touchmove', (e) => onTouch(e, 'mousemove'), { passive: false });
        canvas.addEventListener('touchend', (e) => onTouch(e, 'mouseup'), { passive: false });
        canvas.addEventListener('touchcancel', (e) => onTouch(e, 'mouseup'), { passive: false });
    }
    
    updateCameraPosition() {
        this.camera.position.x = this.cameraTarget.x + Math.sin(this.cameraAngleY) * Math.cos(this.cameraAngleX) * this.cameraDistance;
        this.camera.position.y = this.cameraTarget.y + Math.sin(this.cameraAngleX) * this.cameraDistance;
        this.camera.position.z = this.cameraTarget.z + Math.cos(this.cameraAngleY) * Math.cos(this.cameraAngleX) * this.cameraDistance;
        this.camera.lookAt(this.cameraTarget);
    }
    
    createPotteryWheel() {
        // 创建真实的专业拉坯机
        this.wheelGroup = new THREE.Group();
        
        // 底座 - 重型铸铁底座
        const baseGeometry = new THREE.CylinderGeometry(1.8, 2.0, 0.8, 32);
        const baseMaterial = new THREE.MeshStandardMaterial({
            color: 0xC0C0C0,
            roughness: 0.3,
            metalness: 0.8
        });
        const base = new THREE.Mesh(baseGeometry, baseMaterial);
        base.position.y = -1.4;
        base.castShadow = true;
        base.receiveShadow = true;
        this.wheelGroup.add(base);
        
        // 电机外壳
        const motorGeometry = new THREE.CylinderGeometry(0.35, 0.35, 0.5, 16);
        const motorMaterial = new THREE.MeshStandardMaterial({
            color: 0xC0C0C0,
            roughness: 0.3,
            metalness: 0.8
        });
        const motor = new THREE.Mesh(motorGeometry, motorMaterial);
        motor.position.y = -0.8;
        motor.castShadow = true;
        this.wheelGroup.add(motor);
        
        // 主轴
        const shaftGeometry = new THREE.CylinderGeometry(0.06, 0.06, 0.8, 16);
        const shaftMaterial = new THREE.MeshStandardMaterial({
            color: 0xC0C0C0,
            roughness: 0.2,
            metalness: 0.9
        });
        const shaft = new THREE.Mesh(shaftGeometry, shaftMaterial);
        shaft.position.y = -0.2;
        shaft.castShadow = true;
        this.wheelGroup.add(shaft);
        
        // 转盘 - 明亮的银白色转盘
        const wheelGeometry = new THREE.CylinderGeometry(2.5, 2.5, 0.08, 64);
        const wheelMaterial = new THREE.MeshStandardMaterial({
            color: 0xC0C0C0,
            roughness: 0.4,
            metalness: 0.3
        });
        this.wheelDisk = new THREE.Mesh(wheelGeometry, wheelMaterial);
        this.wheelDisk.position.y = 0.24;
        this.wheelDisk.castShadow = true;
        this.wheelDisk.receiveShadow = true;
        this.wheelGroup.add(this.wheelDisk);
        
        // 水盆支架
        const basinStandGeometry = new THREE.CylinderGeometry(0.04, 0.04, 1.0, 8);
        const basinStandMaterial = new THREE.MeshStandardMaterial({
            color: 0xC0C0C0,
            roughness: 0.3,
            metalness: 0.8
        });
        const basinStand = new THREE.Mesh(basinStandGeometry, basinStandMaterial);
        basinStand.position.set(1.8, -0.7, 0);
        basinStand.castShadow = true;
        this.wheelGroup.add(basinStand);
        
        // 水盆
        const basinGeometry = new THREE.CylinderGeometry(0.2, 0.16, 0.12, 16);
        const basinMaterial = new THREE.MeshStandardMaterial({
            color: 0xC0C0C0,
            roughness: 0.2,
            metalness: 0.8,
            transparent: true,
            opacity: 0.8
        });
        const basin = new THREE.Mesh(basinGeometry, basinMaterial);
        basin.position.set(1.8, -0.15, 0);
        basin.castShadow = true;
        this.wheelGroup.add(basin);
        
        // 工具托盘
        const trayGeometry = new THREE.BoxGeometry(0.5, 0.03, 0.2);
        const trayMaterial = new THREE.MeshStandardMaterial({
            color: 0xC0C0C0,
            roughness: 0.3,
            metalness: 0.8
        });
        const tray = new THREE.Mesh(trayGeometry, trayMaterial);
        tray.position.set(-1.5, -0.22, 0);
        tray.castShadow = true;
        this.wheelGroup.add(tray);
        
        // 脚踏板
        const pedalGeometry = new THREE.BoxGeometry(0.4, 0.03, 0.25);
        const pedalMaterial = new THREE.MeshStandardMaterial({
            color: 0xC0C0C0,
            roughness: 0.4,
            metalness: 0.7
        });
        const pedal = new THREE.Mesh(pedalGeometry, pedalMaterial);
        pedal.position.set(0, -1.7, 1.0);
        pedal.castShadow = true;
        this.wheelGroup.add(pedal);
        
        // 添加到场景
        this.scene.add(this.wheelGroup);
        
        // 添加泥巴痕迹
        this.addClaySpots();
        
        console.log('创建了真实比例的专业拉坯机，转盘直径:', 4.0, '米');
    }
    
    addClaySpots() {
        const spiralCount = 5;
        
        for (let s = 0; s < spiralCount; s++) {
            const baseOpacity = 0.2 + Math.random() * 0.1;
            const spiralRadius = 0.3 + Math.random() * 1.8;
            const spiralTurns = 1 + Math.random() * 2;
            const spiralPoints = 20 + Math.floor(Math.random() * 15);
            
            for (let i = 0; i < spiralPoints; i++) {
                const t = i / spiralPoints;
                const angle = t * spiralTurns * Math.PI * 2;
                const radius = spiralRadius * t;
                
                const spotRadius = 0.02 + Math.random() * 0.04;
                const spotHeight = 0.002 + Math.random() * 0.005;
                
                const spotGeometry = new THREE.CylinderGeometry(spotRadius, spotRadius * 0.8, spotHeight, 8);
                
                const colorVariation = (Math.random() - 0.5) * 0.25;
                const baseColor = new THREE.Color(0x8B4513);
                baseColor.r += colorVariation;
                baseColor.g += colorVariation;
                baseColor.b += colorVariation;
                
                const spotOpacity = baseOpacity * (0.5 + Math.random() * 0.5);
                
                const spotMaterial = new THREE.MeshStandardMaterial({
                    color: baseColor,
                    roughness: 0.95,
                    metalness: 0.0,
                    transparent: true,
                    opacity: spotOpacity
                });
                
                const spot = new THREE.Mesh(spotGeometry, spotMaterial);
                
                const randomAngleOffset = (Math.random() - 0.5) * 0.5;
                const finalAngle = angle + randomAngleOffset;
                
                spot.position.x = Math.cos(finalAngle) * radius;
                spot.position.z = Math.sin(finalAngle) * radius;
                spot.position.y = 0.04 + Math.random() * 0.003;
                
                spot.rotation.x = (Math.random() - 0.5) * 0.3;
                spot.rotation.z = (Math.random() - 0.5) * 0.3;
                
                spot.castShadow = true;
                spot.receiveShadow = true;
                
                this.wheelDisk.add(spot);
            }
        }
        
        const smallSpotCount = 5;
        
        for (let i = 0; i < smallSpotCount; i++) {
            const radius = 0.015 + Math.random() * 0.04;
            const height = 0.002 + Math.random() * 0.006;
            
            const spotGeometry = new THREE.CylinderGeometry(radius, radius * 0.7, height, 8);
            
            const colorVariation = (Math.random() - 0.5) * 0.3;
            const baseColor = new THREE.Color(0x8B4513);
            baseColor.r += colorVariation;
            baseColor.g += colorVariation;
            baseColor.b += colorVariation;
            
            const spotOpacity = 0.2 + Math.random() * 0.1;
            
            const spotMaterial = new THREE.MeshStandardMaterial({
                color: baseColor,
                roughness: 0.95,
                metalness: 0.0,
                transparent: true,
                opacity: spotOpacity
            });
            
            const spot = new THREE.Mesh(spotGeometry, spotMaterial);
            
            const angle = Math.random() * Math.PI * 2;
            const distance = 0.4 + Math.random() * 1.7;
            
            spot.position.x = Math.cos(angle) * distance;
            spot.position.z = Math.sin(angle) * distance;
            spot.position.y = 0.04 + Math.random() * 0.003;
            
            spot.rotation.x = (Math.random() - 0.5) * 0.4;
            spot.rotation.z = (Math.random() - 0.5) * 0.4;
            
            spot.castShadow = true;
            spot.receiveShadow = true;
            
            this.wheelDisk.add(spot);
        }
    }
    
    createKiln() {
        this.kilnGroup = new THREE.Group();
        
        // 窑炉主体 - 位置设置为围绕陶器（陶器在y=1.18）
        const kilnGeometry = new THREE.CylinderGeometry(3, 3.5, 4, 16);
        const kilnMaterial = new THREE.MeshLambertMaterial({ 
            color: 0x8B4513,
            transparent: true,
            opacity: 0.3
        });
        const kiln = new THREE.Mesh(kilnGeometry, kilnMaterial);
        kiln.position.y = 1.18; // 与陶器同高度
        kiln.castShadow = true;
        kiln.receiveShadow = true;
        this.kilnGroup.add(kiln);
        
        // 窑炉内部
        const innerGeometry = new THREE.CylinderGeometry(2.5, 2.5, 3.5, 16);
        const innerMaterial = new THREE.MeshLambertMaterial({
            color: 0x654321,
            side: THREE.BackSide,
            // 内壁半透明，否则从窑炉外只能看到这层深色内壁、把陶器和花纹/描金全挡住，
            // 用户切换烧制模式会以为材质丢了。保留窑炉外形但能看见里面的陶器。
            transparent: true,
            opacity: 0.18,
            depthWrite: false
        });
        const innerKiln = new THREE.Mesh(innerGeometry, innerMaterial);
        innerKiln.position.y = 1.18; // 与陶器同高度
        this.kilnGroup.add(innerKiln);
        
        this.kilnGroup.visible = false;
        this.scene.add(this.kilnGroup);
    }
    
    transferPotteryToKiln() {
        if (!this.clayMesh) {
            console.log('烧制模式 - 陶器mesh不存在');
            return;
        }
        
        if (this.clayMesh.geometry && this.clayMesh.geometry.attributes.position) {
            this.clayMesh.geometry.attributes.position.needsUpdate = true;
            this.clayMesh.geometry.computeVertexNormals();
            console.log('烧制模式 - 强制更新几何数据');
        }
        
        if (this.hasUserModifiedPottery) {
            const isInWheelGroup = this.wheelGroup && this.wheelGroup.children.includes(this.clayMesh);
            const isInScene = this.scene.children.includes(this.clayMesh);
            
            console.log('烧制模式 - 陶器状态:', {
                inWheelGroup: isInWheelGroup,
                inScene: isInScene,
                hasModified: this.hasUserModifiedPottery,
                vertexCount: this.clayMesh.geometry.attributes.position.count
            });
            
            if (isInWheelGroup) {
                // 使用 attach 保持世界坐标不变
                this.scene.attach(this.clayMesh);
                this.clayMesh.visible = true;
                console.log('烧制模式 - 陶器已从wheelGroup移到scene (保持位置)');
            } else if (isInScene) {
                this.clayMesh.visible = true;
                console.log('烧制模式 - 陶器已在scene中');
            }
            
            // 处理添加的把手
            if (this.handles && this.handles.length > 0) {
                this.handles.forEach(handle => {
                    if (this.wheelGroup && this.wheelGroup.children.includes(handle)) {
                        this.scene.attach(handle);
                        handle.visible = true;
                        console.log('烧制模式 - 把手已从wheelGroup移到scene (保持位置)');
                    } else if (this.scene.children.includes(handle)) {
                        handle.visible = true;
                        console.log('烧制模式 - 把手已在scene中');
                    }
                });
            }
            
            // 处理添加的泥料
            if (this.wheelGroup) {
                const newClayMeshes = [];
                this.wheelGroup.children.forEach(child => {
                    if (child.userData && child.userData.isNewClay) {
                        newClayMeshes.push(child);
                    }
                });
                
                newClayMeshes.forEach(mesh => {
                    this.scene.attach(mesh);
                    mesh.visible = true;
                    console.log('烧制模式 - 添加的泥料已从wheelGroup移到scene (保持位置)');
                });
            }
            
            // 处理装饰品
            if (this.decorationMeshes && this.decorationMeshes.length > 0) {
                this.decorationMeshes.forEach(dec => {
                    if (this.wheelGroup && this.wheelGroup.children.includes(dec)) {
                        this.scene.attach(dec);
                        dec.visible = true;
                        console.log('烧制模式 - 装饰已从wheelGroup移到scene (保持位置)');
                    } else if (this.scene.children.includes(dec)) {
                        dec.visible = true;
                        console.log('烧制模式 - 装饰已在scene中');
                    }
                });
            }
        } else {
            console.log('烧制模式 - 用户尚未制作陶器，隐藏初始球体');
            this.clayMesh.visible = false;
            
            // 隐藏所有把手和添加的泥料
            if (this.handles && this.handles.length > 0) {
                this.handles.forEach(handle => {
                    handle.visible = false;
                });
            }
            
            if (this.wheelGroup) {
                this.wheelGroup.children.forEach(child => {
                    if (child.userData && child.userData.isNewClay) {
                        child.visible = false;
                    }
                });
            }
        }
    }
    
    transferPotteryToWheel() {
        if (!this.clayMesh) {
            console.log('制作模式 - 陶器mesh不存在');
            return;
        }
        
        const isInWheelGroup = this.wheelGroup && this.wheelGroup.children.includes(this.clayMesh);
        const isInScene = this.scene.children.includes(this.clayMesh);
        
        console.log('制作模式 - 陶器状态:', {
            inWheelGroup: isInWheelGroup,
            inScene: isInScene,
            hasModified: this.hasUserModifiedPottery
        });
        
        if (isInScene && !isInWheelGroup) {
            // attach 保持世界坐标
            this.wheelGroup.attach(this.clayMesh);
            this.clayMesh.visible = true;
            console.log('制作模式 - 陶器已从scene移回wheelGroup (保持位置)');
        } else if (isInWheelGroup) {
            this.clayMesh.visible = true;
            console.log('制作模式 - 陶器已在wheelGroup中');
        }
        
        // 处理添加的把手
        if (this.handles && this.handles.length > 0) {
            this.handles.forEach(handle => {
                if (this.scene.children.includes(handle)) {
                    this.wheelGroup.attach(handle);
                    handle.visible = true;
                    console.log('制作模式 - 把手已从scene移回wheelGroup (保持位置)');
                } else if (this.wheelGroup.children.includes(handle)) {
                    handle.visible = true;
                    console.log('制作模式 - 把手已在wheelGroup中');
                }
            });
        }
        
        // 处理添加的泥料
        const newClayMeshes = [];
        this.scene.children.forEach(child => {
            if (child.userData && child.userData.isNewClay) {
                newClayMeshes.push(child);
            }
        });
        
        newClayMeshes.forEach(mesh => {
            this.wheelGroup.attach(mesh);
            mesh.visible = true;
            console.log('制作模式 - 添加的泥料已从scene移回wheelGroup (保持位置)');
        });
        
        // 处理装饰品
        if (this.decorationMeshes && this.decorationMeshes.length > 0) {
            this.decorationMeshes.forEach(dec => {
                if (this.scene.children.includes(dec)) {
                    this.wheelGroup.attach(dec);
                    dec.visible = true;
                    console.log('制作模式 - 装饰已从scene移回wheelGroup (保持位置)');
                }
            });
        }
    }
    
    createSphere() {
        // 新建陶器：重置烧制标志
        this._hasBurned = false;
        // 创建适合拉坯的陶土几何体
        const radius = this.originalClaySize;
        const widthSegments = 128;
        const heightSegments = 64;
        
        // 根据形状创建不同的几何体
        switch (this.originalClayShape) {
            case 'cube':
                this.clayGeometry = new THREE.BoxGeometry(radius * 2, radius * 2, radius * 2, 64, 64, 64);
                break;
            case 'cylinder':
                this.clayGeometry = new THREE.CylinderGeometry(radius, radius, radius * 2, 128, 64);
                break;
            case 'cone':
                this.clayGeometry = new THREE.ConeGeometry(radius, radius * 2, 128, 64);
                break;
            case 'torus':
                this.clayGeometry = new THREE.TorusGeometry(radius * 0.7, radius * 0.3, 64, 128);
                break;
            case 'dodecahedron':
                this.clayGeometry = new THREE.DodecahedronGeometry(radius, 3);
                break;
            case 'icosahedron':
                this.clayGeometry = new THREE.IcosahedronGeometry(radius, 4);
                break;
            case 'octahedron':
                this.clayGeometry = new THREE.OctahedronGeometry(radius, 4);
                break;
            case 'sphere':
            default:
                this.clayGeometry = new THREE.SphereGeometry(radius, widthSegments, heightSegments);
                break;
        }
        
        // 初始化顶点数据
        const positionAttribute = this.clayGeometry.attributes.position;
        const vertexCount = positionAttribute.count;
        
        // 几何体重建，旧的热力图快照失效
        this.thicknessMapSnapshot = null;
        this.showThicknessMap = false;

        // 初始化顶点颜色属性（用于釉色涂抹）
        this.vertexColors = new Float32Array(vertexCount * 3);
        this.glazeTargetColors = new Float32Array(vertexCount * 3); // 饱和目标色（烧制后显色）
        for (let i = 0; i < vertexCount; i++) {
            this.vertexColors[i * 3] = 1.0;
            this.vertexColors[i * 3 + 1] = 1.0;
            this.vertexColors[i * 3 + 2] = 1.0;
            this.glazeTargetColors[i * 3] = 1.0;
            this.glazeTargetColors[i * 3 + 1] = 1.0;
            this.glazeTargetColors[i * 3 + 2] = 1.0;
        }
        this.clayGeometry.setAttribute('color', new THREE.BufferAttribute(this.vertexColors, 3));
        
        // 初始化釉面厚度属性
        this.glazeThickness = new Float32Array(vertexCount);
        for (let i = 0; i < vertexCount; i++) {
            this.glazeThickness[i] = 0.0;
        }
        
        this.vertices = [];
        this.originalPositions = [];
        
        // 使用原始几何的包围盒来计算底部高度，防止噪声导致穿透或浮空
        this.clayGeometry.computeBoundingBox();
        let bottomY = 0;
        if (this.clayGeometry.boundingBox) {
            bottomY = this.clayGeometry.boundingBox.min.y;
        }
        
        for (let i = 0; i < vertexCount; i++) {
            const vertex = new THREE.Vector3(
                positionAttribute.getX(i),
                positionAttribute.getY(i),
                positionAttribute.getZ(i)
            );
            
            // 仅对水平面添加微小扰动以模拟不规则，保持Y不变
            const horizNoiseX = (Math.random() - 0.5) * 0.01;
            const horizNoiseZ = (Math.random() - 0.5) * 0.01;
            vertex.x += horizNoiseX;
            vertex.z += horizNoiseZ;
            
            this.vertices.push(vertex.clone());
            this.originalPositions.push(vertex.clone());
        }
        
        // 更新几何体
        for (let i = 0; i < vertexCount; i++) {
            const vertex = this.vertices[i];
            positionAttribute.setXYZ(i, vertex.x, vertex.y, vertex.z);
        }
        positionAttribute.needsUpdate = true;
        this.clayGeometry.computeVertexNormals();
        
        // 创建陶土材质
        this.clayMaterial = new THREE.MeshPhysicalMaterial({
            color: this.baseClayColor,
            roughness: 0.35,
            metalness: 0.0,
            clearcoat: 0.9,
            clearcoatRoughness: 0.25,
            reflectivity: 0.6,
            side: THREE.DoubleSide,
            vertexColors: true
        });
        
        // 创建网格 - 让陶土底部刚好贴合转盘表面
        this.clayMesh = new THREE.Mesh(this.clayGeometry, this.clayMaterial);
        
        // 计算Y位置，使底部刚好在转盘上（转盘表面 y = 0.24）
        // bottomY 是几何体的最低点，所以需要向上移动 0.24 - bottomY
        this.clayMesh.position.y = 0.24 - bottomY;
        
        this.clayMesh.castShadow = true;
        this.clayMesh.receiveShadow = true;
        this.wheelGroup.add(this.clayMesh);
    }

    // 更新原始泥料形状并重新创建几何体
    updateOriginalClayShape(shape) {
        console.log('SculptEngine.updateOriginalClayShape', shape);
        if (this.originalClayShape === shape) return;
        this.originalClayShape = shape;
        if (this.clayMesh) {
            this.wheelGroup.remove(this.clayMesh);
            if (this.clayMesh.geometry) this.clayMesh.geometry.dispose();
        }
        this.createSphere();
        this.emit('clay:shape_changed', { shape });
    }

    // 更新原始泥料大小：按比例缩放当前所有顶点，保留已做好的形状/釉色/花纹。
    // 旧实现直接 createSphere() 重建几何体，会把用户做好的作品打回一团泥。
    updateOriginalClaySize(size) {
        if (this.originalClaySize === size) return;
        if (!this.clayMesh || !this.vertices || !this.vertices.length) {
            // 还没有陶器时，仅记录尺寸，等 createSphere 时用
            this.originalClaySize = size;
            return;
        }
        const scale = size / this.originalClaySize;
        this.originalClaySize = size;
        // 当前形状 + 重置基准一起缩放，保证以后"重置"回到同尺寸
        for (let i = 0; i < this.vertices.length; i++) {
            this.vertices[i].multiplyScalar(scale);
            if (this.originalPositions && this.originalPositions[i]) {
                this.originalPositions[i].multiplyScalar(scale);
            }
        }
        this.updateGeometry();
        // 缩放后重新让陶器底部贴合转盘表面（y=0.24），否则会浮起或陷入转盘
        this.clayGeometry.computeBoundingBox();
        if (this.clayGeometry.boundingBox) {
            this.clayMesh.position.y = 0.24 - this.clayGeometry.boundingBox.min.y;
        }
        // 描金叠加层共享 geometry，顶点位移自动同步
        this.emit('clay:size_changed', { size });
    }
    
    onMouseDown(event) {
        event.preventDefault();
        
        if (event.button === 0) {
            // 优先检测平移手柄点击
            if (this.operationMode === 'translate' && this.selectedObject && this.translationGizmo) {
                const rect = this.canvas.getBoundingClientRect();
                const mouse = new THREE.Vector2(
                    ((event.clientX - rect.left) / rect.width) * 2 - 1,
                    -((event.clientY - rect.top) / rect.height) * 2 + 1
                );
                const raycaster = new THREE.Raycaster();
                raycaster.setFromCamera(mouse, this.camera);

                const intersects = raycaster.intersectObjects(this.translationGizmo.children, true);
                if (intersects.length > 0) {
                    this.startTranslation(event);
                    this.lastMousePosition = { x: event.clientX, y: event.clientY };
                    return;
                }
            }

            if (this.operationMode === 'rotate' && this.selectedObject) {
                const rect = this.canvas.getBoundingClientRect();
                const mouse = new THREE.Vector2(
                    ((event.clientX - rect.left) / rect.width) * 2 - 1,
                    -((event.clientY - rect.top) / rect.height) * 2 + 1
                );
                
                const raycaster = new THREE.Raycaster();
                raycaster.setFromCamera(mouse, this.camera);
                
                if (this.rotationGizmo) {
                    const intersects = raycaster.intersectObjects(this.rotationGizmo.children, true);
                    if (intersects.length > 0) {
                        this.startRotation(event);
                        this.lastMousePosition = { x: event.clientX, y: event.clientY };
                        return;
                    }
                }
            }

            // scale gizmo click
            if (this.operationMode === 'scale' && this.selectedObject && this.scaleGizmo) {
                const rect = this.canvas.getBoundingClientRect();
                const mouse = new THREE.Vector2(
                    ((event.clientX - rect.left) / rect.width) * 2 - 1,
                    -((event.clientY - rect.top) / rect.height) * 2 + 1
                );
                const raycaster = new THREE.Raycaster();
                raycaster.setFromCamera(mouse, this.camera);
                const intersects = raycaster.intersectObjects(this.scaleGizmo.children, true);
                if (intersects.length > 0) {
                    this.startScale(event);
                    this.lastMousePosition = { x: event.clientX, y: event.clientY };
                    return;
                }
            }
            
            this.selectObjectAtMouse(event);

            // 如果处于平移模式且点击的是对象本体而不是轴，开启摄像机平面平移
            if (this.operationMode === 'translate' && this.selectedObject && !this.isTranslating) {
                // raycast on gizmo already failed above,说明没有点击轴
                const rect2 = this.canvas.getBoundingClientRect();
                const mouse2 = new THREE.Vector2(
                    ((event.clientX - rect2.left) / rect2.width) * 2 - 1,
                    -((event.clientY - rect2.top) / rect2.height) * 2 + 1
                );
                const raycaster2 = new THREE.Raycaster();
                raycaster2.setFromCamera(mouse2, this.camera);
                // start plain translation
                this.isTranslating = true;
                this.translationAxis = null;
                this.translationStartPos.copy(this.selectedObject.position);
                // also capture world position for later conversion
                this.selectedObject.getWorldPosition(this.translationStartWorldPos);
                const worldPos = this.translationStartWorldPos.clone();
                const camDir = new THREE.Vector3();
                this.camera.getWorldDirection(camDir);
                camDir.negate();
                this.translationPlane.setFromNormalAndCoplanarPoint(camDir, worldPos);
                raycaster2.ray.intersectPlane(this.translationPlane, this.translationPlaneIntersectStart);
                if (!this.translationPlaneIntersectStart) {
                    this.translationPlaneIntersectStart.copy(worldPos);
                }
            }
            
            if (this.operationMode === 'drag' && this.newClayMeshes && this.newClayMeshes.length > 0) {
                const rect = this.canvas.getBoundingClientRect();
                const mouse = new THREE.Vector2(
                    ((event.clientX - rect.left) / rect.width) * 2 - 1,
                    -((event.clientY - rect.top) / rect.height) * 2 + 1
                );
                
                const raycaster = new THREE.Raycaster();
                raycaster.setFromCamera(mouse, this.camera);
                
                for (const mesh of this.newClayMeshes) {
                    const intersects = raycaster.intersectObject(mesh);
                    if (intersects.length > 0) {
                        this.isDraggingClay = true;
                        this.draggedClayMesh = mesh;
                        
                        // 暂时禁用wheelGroup的旋转
                        this.wheelRotationEnabled = this.wheelRotating;
                        if (this.wheelRotating) {
                            this.wheelRotating = false;
                        }
                        
                        // 将泥料从wheelGroup中移除，添加到scene中，避免受wheelGroup旋转影响
                        if (this.wheelGroup && this.wheelGroup.children.includes(mesh)) {
                            this.wheelGroup.remove(mesh);
                            this.scene.add(mesh);
                            
                            // 转换位置到世界坐标系
                            const worldPosition = new THREE.Vector3();
                            mesh.getWorldPosition(worldPosition);
                            mesh.position.copy(worldPosition);
                            
                            // 转换旋转到世界坐标系
                            const worldQuaternion = new THREE.Quaternion();
                            mesh.getWorldQuaternion(worldQuaternion);
                            mesh.quaternion.copy(worldQuaternion);
                        }
                        
                        const intersectPoint = intersects[0].point;
                        
                        // 计算拖拽偏移
                        this.dragOffset.copy(intersectPoint).sub(mesh.position);
                        
                        this.dragInitialY = mesh.position.y;
                        
                        console.log('开始拖拽泥料，按住Shift可上下移动，按住Ctrl可精确移动');
                        return;
                    }
                }
            }
            
            if (this.operationMode === 'drag' && this.handles && this.handles.length > 0) {
                const rect = this.canvas.getBoundingClientRect();
                const mouse = new THREE.Vector2(
                    ((event.clientX - rect.left) / rect.width) * 2 - 1,
                    -((event.clientY - rect.top) / rect.height) * 2 + 1
                );
                
                const raycaster = new THREE.Raycaster();
                raycaster.setFromCamera(mouse, this.camera);
                
                for (const handle of this.handles) {
                    let intersects = [];
                    if (handle instanceof THREE.Group) {
                        handle.children.forEach(child => {
                            const childIntersects = raycaster.intersectObject(child);
                            if (childIntersects.length > 0) {
                                childIntersects.forEach(intersect => {
                                    intersect.object = handle;
                                    intersects.push(intersect);
                                });
                            }
                        });
                    } else {
                        intersects = raycaster.intersectObject(handle);
                    }
                    
                    if (intersects.length > 0) {
                        this.isDraggingClay = true;
                        this.draggedClayMesh = handle;
                        
                        // 暂时禁用wheelGroup的旋转
                        this.wheelRotationEnabled = this.wheelRotating;
                        if (this.wheelRotating) {
                            this.wheelRotating = false;
                        }
                        
                        const intersectPoint = intersects[0].point;
                        
                        // 保存装饰的缩放比例
                        this.draggedClayScale = handle.scale.clone();
                        
                        // 将装饰从wheelGroup中移除，添加到scene中，避免受wheelGroup旋转影响
                        if (this.wheelGroup && this.wheelGroup.children.includes(handle)) {
                            console.log('拖拽开始前装饰局部位置:', handle.position);
                            console.log('拖拽开始前装饰局部缩放:', handle.scale);
                            console.log('拖拽开始前wheelGroup旋转:', this.wheelGroup.rotation);
                            
                            // 先获取世界坐标（在移除之前）
                            const handleWorldPosition = new THREE.Vector3();
                            handle.getWorldPosition(handleWorldPosition);
                            const handleWorldQuaternion = new THREE.Quaternion();
                            handle.getWorldQuaternion(handleWorldQuaternion);
                            
                            // 计算拖拽偏移（使用世界坐标系）
                            this.dragOffset.copy(intersectPoint).sub(handleWorldPosition);
                            
                            console.log('拖拽开始前装饰世界位置:', handleWorldPosition);
                            console.log('拖拽偏移:', this.dragOffset);
                            
                            this.wheelGroup.remove(handle);
                            this.scene.add(handle);
                            
                            // 直接使用之前保存的世界坐标和旋转
                            handle.position.copy(handleWorldPosition);
                            handle.quaternion.copy(handleWorldQuaternion);
                            
                            // 恢复装饰的缩放比例
                            handle.scale.copy(this.draggedClayScale);
                            
                            console.log('拖拽开始后装饰世界位置:', handle.position);
                            console.log('拖拽开始后装饰世界缩放:', handle.scale);
                        } else if (this.scene.children.includes(handle)) {
                            // 装饰已经在scene中，直接使用世界坐标系
                            const handleWorldPosition = new THREE.Vector3();
                            handle.getWorldPosition(handleWorldPosition);
                            this.dragOffset.copy(intersectPoint).sub(handleWorldPosition);
                            
                            console.log('装饰已经在scene中，使用世界坐标系');
                            console.log('装饰世界位置:', handle.position);
                            console.log('装饰世界缩放:', handle.scale);
                        }
                        
                        this.dragInitialY = handle.position.y;
                        
                        console.log('开始拖拽把手，按住Shift可上下移动，按住Ctrl可精确移动');
                        return;
                    }
                }
            }
            
            if (this.glazingMode) {
                this.isMouseDown = true;
                this.applyGlazePainting(event);
            } else if (this.sculptingEnabled !== false) {
                // 仅制作模式允许捏土；烧制模式 sculptingEnabled=false，跳过塑形，
                // 但盖章/花纹预览/上釉由 UIManager 自己的画布监听处理，不受影响。
                this.isMouseDown = true;
                this.isSculpting = true;
                this.isSubtract = event.shiftKey;
                this.applySculpting(event);
                this.hasUserModifiedPottery = true;
            }
        } else if (event.button === 2) {
            this.isRightMouseDown = true;
            this.viewControlEnabled = true;
        }
        
        this.lastMousePosition = { x: event.clientX, y: event.clientY };
    }
    
    onMouseMove(event) {
        const deltaX = event.clientX - this.lastMousePosition.x;
        const deltaY = event.clientY - this.lastMousePosition.y;
        
        if (this.isTranslating) {
            this.handleTranslation(event);
            this.lastMousePosition = { x: event.clientX, y: event.clientY };
            return;
        }
        
        if (this.isScaling) {
            this.handleScale(event);
            this.lastMousePosition = { x: event.clientX, y: event.clientY };
            return;
        }
        
        if (this.isRotating) {
            this.handleRotation(event);
            this.lastMousePosition = { x: event.clientX, y: event.clientY };
            return;
        }
        
        if (this.isDraggingClay && this.draggedClayMesh) {
            const rect = this.canvas.getBoundingClientRect();
            const mouse = new THREE.Vector2(
                ((event.clientX - rect.left) / rect.width) * 2 - 1,
                -((event.clientY - rect.top) / rect.height) * 2 + 1
            );
            
            const raycaster = new THREE.Raycaster();
            raycaster.setFromCamera(mouse, this.camera);
            
            // 创建一个水平面（世界坐标Y轴向上），确保拖拽始终保持平移
            const planeNormal = new THREE.Vector3(0, 1, 0);
            const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(
                planeNormal,
                this.draggedClayMesh.position
            );
            
            const intersectPoint = new THREE.Vector3();
            raycaster.ray.intersectPlane(plane, intersectPoint);
            
            if (intersectPoint) {
                const moveSpeed = event.ctrlKey ? 0.3 : 1.0;
                
                // 计算目标世界位置，考虑拖拽偏移
                const targetWorldPosition = new THREE.Vector3(
                    intersectPoint.x - this.dragOffset.x,
                    intersectPoint.y - this.dragOffset.y,
                    intersectPoint.z - this.dragOffset.z
                );
                
                // 平滑移动到目标位置
                this.draggedClayMesh.position.x += (targetWorldPosition.x - this.draggedClayMesh.position.x) * moveSpeed;
                this.draggedClayMesh.position.y += (targetWorldPosition.y - this.draggedClayMesh.position.y) * moveSpeed;
                this.draggedClayMesh.position.z += (targetWorldPosition.z - this.draggedClayMesh.position.z) * moveSpeed;
                
                // 确保装饰的缩放比例保持不变（在每次移动后都强制设置）
                if (this.draggedClayScale) {
                    this.draggedClayMesh.scale.copy(this.draggedClayScale);
                }
                
                // 限制装饰在转盘之上的范围内移动
                // 转盘的y坐标是0.24，所以装饰的y坐标应该大于0.24
                const minWheelY = 0.24;
                if (this.draggedClayMesh.position.y < minWheelY) {
                    this.draggedClayMesh.position.y = minWheelY;
                }
                
                // 限制最大水平距离（转盘半径是2.5）
                const maxRadius = 4.0;
                const horizontalDistance = Math.sqrt(
                    this.draggedClayMesh.position.x * this.draggedClayMesh.position.x +
                    this.draggedClayMesh.position.z * this.draggedClayMesh.position.z
                );
                
                if (horizontalDistance > maxRadius) {
                    const angle = Math.atan2(this.draggedClayMesh.position.z, this.draggedClayMesh.position.x);
                    this.draggedClayMesh.position.x = Math.cos(angle) * maxRadius;
                    this.draggedClayMesh.position.z = Math.sin(angle) * maxRadius;
                }
            }
            
            this.lastMousePosition = { x: event.clientX, y: event.clientY };
            return;
        }
        
        if (this.isMouseDown) {
            if (this.glazingMode) {
                this.applyGlazePainting(event);
            } else if (this.isSculpting && this.sculptingEnabled !== false) {
                // 双保险：烧制模式即使残留 isSculpting 也不塑形
                this.isSubtract = event.shiftKey;
                this.applySculpting(event);
            }
        } else if (this.isRightMouseDown && this.viewControlEnabled) {
            this.cameraAngleY += deltaX * 0.01 * this.viewSensitivity;
            this.cameraAngleX += deltaY * 0.01 * this.viewSensitivity;
            this.cameraAngleX = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.cameraAngleX));
            this.updateCameraPosition();
        }
        
        this.lastMousePosition = { x: event.clientX, y: event.clientY };
    }
    
    onMouseUp(event) {
        this.isMouseDown = false;
        this.isSculpting = false;
        // 笔画结束：清掉上釉落点节流记录，下一笔从落点重新染
        this._lastGlazePoint = null;
        this.endRotation();
        if (this.isTranslating) {
            this.endTranslation();
        }
        if (this.isScaling) {
            this.endScale();
        }
        
        if (this.isDraggingClay) {
            this.isDraggingClay = false;
            
            // 将装饰从scene中移除，添加回wheelGroup中
            if (this.draggedClayMesh && this.wheelGroup) {
                if (this.scene.children.includes(this.draggedClayMesh)) {
                    // 保存装饰的世界坐标位置和旋转
                    const worldPosition = new THREE.Vector3();
                    const worldQuaternion = new THREE.Quaternion();
                    this.draggedClayMesh.getWorldPosition(worldPosition);
                    this.draggedClayMesh.getWorldQuaternion(worldQuaternion);
                    
                    console.log('拖拽结束前装饰世界位置:', worldPosition);
                    console.log('拖拽结束前装饰世界旋转:', worldQuaternion);
                    console.log('拖拽结束前wheelGroup旋转:', this.wheelGroup.rotation);
                    
                    this.scene.remove(this.draggedClayMesh);
                    this.wheelGroup.add(this.draggedClayMesh);
                    
                    // 将装饰的世界坐标位置转换回wheelGroup的局部坐标系
                    const localPosition = worldPosition.clone();
                    this.wheelGroup.worldToLocal(localPosition);
                    this.draggedClayMesh.position.copy(localPosition);
                    
                    // 将装饰的世界坐标旋转转换回wheelGroup的局部坐标系
                    const localQuaternion = new THREE.Quaternion();
                    const wheelGroupQuaternion = this.wheelGroup.quaternion.clone();
                    wheelGroupQuaternion.invert();
                    localQuaternion.multiplyQuaternions(wheelGroupQuaternion, worldQuaternion);
                    this.draggedClayMesh.quaternion.copy(localQuaternion);
                    
                    // 确保装饰的缩放比例保持不变
                    if (this.draggedClayScale) {
                        this.draggedClayMesh.scale.copy(this.draggedClayScale);
                    }
                    
                    console.log('拖拽结束后装饰局部位置:', this.draggedClayMesh.position);
                    console.log('拖拽结束后装饰局部缩放:', this.draggedClayMesh.scale);
                    console.log('装饰是否在wheelGroup中:', this.wheelGroup.children.includes(this.draggedClayMesh));
                    
                    // 检查装饰是否在可见范围内
                    const distance = Math.sqrt(
                        this.draggedClayMesh.position.x * this.draggedClayMesh.position.x +
                        this.draggedClayMesh.position.z * this.draggedClayMesh.position.z
                    );
                    console.log('装饰距离中心的距离:', distance);
                    
                    if (distance > 5.0) {
                        console.warn('装饰距离中心太远，可能不可见！');
                    }
                }
            }
            
            // 重新启用wheelGroup的旋转
            if (this.wheelRotationEnabled) {
                this.wheelRotating = true;
            }
            
            this.draggedClayMesh = null;
            this.draggedClayScale = null;
            console.log('结束拖拽');
        }
        
        this.glazePaintingStarted = false;
        
        if (event.button === 2) {
            this.isRightMouseDown = false;
            this.viewControlEnabled = false;
        }
    }
    
    onWheel(event) {
        const delta = event.deltaY;
        this.cameraDistance = Math.max(2, Math.min(10, this.cameraDistance + delta * 0.001 * this.viewSensitivity));
        this.updateCameraPosition();
    }
    
    onWindowResize() {
        if (this.camera && this.renderer) {
            this.camera.aspect = this.canvas.clientWidth / this.canvas.clientHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
        }
    }
    
    updateGeometry() {
        if (!this.clayGeometry) return;
        
        const positionAttribute = this.clayGeometry.attributes.position;
        for (let i = 0; i < this.vertices.length; i++) {
            const vertex = this.vertices[i];
            positionAttribute.setXYZ(i, vertex.x, vertex.y, vertex.z);
        }
        positionAttribute.needsUpdate = true;
        this.clayGeometry.computeVertexNormals();
    }
    
    togglePerspective() {
        this.perspectiveMode = !this.perspectiveMode;
        
        if (this.clayMesh) {
            if (this.perspectiveMode) {
                // 透视模式：更透明的显示，方便查看内部
                this.clayMesh.material.transparent = true;
                this.clayMesh.material.opacity = 0.25;
                console.log('透视模式已开启');
            } else {
                // 正常模式：不透明
                this.clayMesh.material.transparent = false;
                this.clayMesh.material.opacity = 1.0;
                console.log('透视模式已关闭');
            }
            this.clayMesh.material.needsUpdate = true;
        }
        
        return this.perspectiveMode;
    }
    
    adjustWallHeight(adjustFactor) {
        // 器壁高度调整：保持体积不变，改变高度和器壁厚度
        // adjustFactor < 1.0：高度降低，器壁变胖（向右拉）
        // adjustFactor > 1.0：高度增加，器壁变瘦（向左拉）
        // adjustFactor = 1.0：原始状态
        
        if (!this.clayMesh || !this.vertices || this.vertices.length === 0) return;
        
        // 如果没有基准位置，保存当前位置作为基准
        if (!this.liftBasePositions) {
            this.liftBasePositions = this.vertices.map(v => v.clone());
        }
        
        // 基于基准位置进行调整
        const baseVertices = this.liftBasePositions;
        
        // 计算基准陶器的底部和顶部高度
        let minY = Infinity, maxY = -Infinity;
        for (let i = 0; i < baseVertices.length; i++) {
            minY = Math.min(minY, baseVertices[i].y);
            maxY = Math.max(maxY, baseVertices[i].y);
        }
        const baseHeight = maxY - minY;
        
        // 计算目标高度
        const targetHeight = baseHeight * adjustFactor;
        const heightRatio = targetHeight / baseHeight;
        
        // 为了保持体积不变，半径需要按 1/sqrt(heightRatio) 调整
        const radiusRatio = 1 / Math.sqrt(heightRatio);
        
        // 转盘表面高度（泥料底部应该贴合转盘）
        const wheelSurfaceY = minY;
        
        let affectedVertices = 0;
        
        for (let i = 0; i < this.vertices.length; i++) {
            const vertex = this.vertices[i];
            const baseVertex = baseVertices[i];
            
            // 计算到中心轴的水平距离
            const horizontalDistance = Math.sqrt(baseVertex.x * baseVertex.x + baseVertex.z * baseVertex.z);
            
            // 只调整器壁部分（不是底部中心）
            if (horizontalDistance > 0.05) {
                // 计算相对于底部的高度比例 (0 = 底部, 1 = 顶部)
                const heightPercent = (baseVertex.y - minY) / baseHeight;
                
                // 调整高度：以底部为基准向上拉伸
                // 底部保持不动，顶部向上/向下调整
                vertex.y = wheelSurfaceY + (baseVertex.y - minY) * heightRatio;
                
                // 确保不会穿过转盘表面
                if (vertex.y < wheelSurfaceY) {
                    vertex.y = wheelSurfaceY;
                }
                
                // 调整半径：保持体积
                const targetRadius = horizontalDistance * radiusRatio;
                const angle = Math.atan2(baseVertex.z, baseVertex.x);
                
                vertex.x = Math.cos(angle) * targetRadius;
                vertex.z = Math.sin(angle) * targetRadius;
                
                affectedVertices++;
            } else {
                // 底部中心保持贴合转盘表面
                vertex.x = baseVertex.x;
                vertex.y = wheelSurfaceY;
                vertex.z = baseVertex.z;
            }
        }
        
        this.currentWallHeightFactor = adjustFactor;
        
        if (affectedVertices > 0) {
            this.updateGeometry();
        }
    }
    
    applyCylinderShape() {
        // 直筒形状：将陶器外部变成直筒形状，保留内部孔洞结构
        if (!this.clayMesh || !this.vertices || this.vertices.length === 0) return;
        
        // 如果没有基准位置，保存当前位置作为基准
        if (!this.cylinderBasePositions) {
            this.cylinderBasePositions = this.vertices.map(v => v.clone());
        }
        
        const baseVertices = this.cylinderBasePositions;
        
        // 计算基准陶器的底部和顶部高度
        let minY = Infinity, maxY = -Infinity;
        for (let i = 0; i < baseVertices.length; i++) {
            minY = Math.min(minY, baseVertices[i].y);
            maxY = Math.max(maxY, baseVertices[i].y);
        }
        const baseHeight = maxY - minY;
        
        // 计算孔洞底部高度（基于当前孔深设置）
        const clayHeight = maxY - minY;
        const holeDepth = this.wallHeight * clayHeight * 0.95;
        const holeBottomY = maxY - holeDepth;
        
        // 计算外部平均半径（用于直筒）- 只计算外部器壁
        let totalRadius = 0;
        let radiusCount = 0;
        for (let i = 0; i < baseVertices.length; i++) {
            const baseVertex = baseVertices[i];
            const horizontalDistance = Math.sqrt(baseVertex.x * baseVertex.x + baseVertex.z * baseVertex.z);
            // 只计算外部器壁（距离大于孔半径+容差的顶点）
            if (horizontalDistance > this.holeRadius + 0.1 && horizontalDistance > 0.05) {
                totalRadius += horizontalDistance;
                radiusCount++;
            }
        }
        const cylinderRadius = radiusCount > 0 ? totalRadius / radiusCount : 0.5;
        
        const wheelSurfaceY = minY;
        
        for (let i = 0; i < this.vertices.length; i++) {
            const vertex = this.vertices[i];
            const baseVertex = baseVertices[i];
            
            // 使用当前实际顶点位置判断
            const currentHorizontalDistance = Math.sqrt(vertex.x * vertex.x + vertex.z * vertex.z);
            const baseHorizontalDistance = Math.sqrt(baseVertex.x * baseVertex.x + baseVertex.z * baseVertex.z);
            
            // 判断是否是外部器壁（当前距离大于孔半径+容差）
            const isOuterWall = currentHorizontalDistance > this.holeRadius + 0.08;
            // 判断是否在孔洞范围内
            const isInHoleRange = vertex.y > holeBottomY && vertex.y <= maxY;
            // 判断是否是孔洞壁（当前距离接近孔半径且在孔洞范围内）
            const isHoleWall = isInHoleRange && Math.abs(currentHorizontalDistance - this.holeRadius) < 0.08;
            
            if (baseHorizontalDistance > 0.05) {
                if (isOuterWall && !isHoleWall) {
                    // 外部器壁：变成直筒
                    const angle = Math.atan2(baseVertex.z, baseVertex.x);
                    vertex.x = Math.cos(angle) * cylinderRadius;
                    vertex.z = Math.sin(angle) * cylinderRadius;
                }
                // 孔洞壁和内部顶点保持原样（保留开孔效果）
            } else {
                // 底部中心
                vertex.x = baseVertex.x;
                vertex.y = wheelSurfaceY;
                vertex.z = baseVertex.z;
            }
        }
        
        this.updateGeometry();
    }
    
    applyBulge(bulgePos) {
        // 鼓腹形状：在指定位置产生鼓腹效果，保留内部孔洞结构
        // bulgePos: 0=底部, 1=顶部
        if (!this.clayMesh || !this.vertices || this.vertices.length === 0) return;
        
        // 如果没有基准位置，保存当前位置作为基准
        if (!this.bulgeBasePositions) {
            this.bulgeBasePositions = this.vertices.map(v => v.clone());
        }
        
        const baseVertices = this.bulgeBasePositions;
        
        // 计算基准陶器的底部和顶部高度
        let minY = Infinity, maxY = -Infinity;
        for (let i = 0; i < baseVertices.length; i++) {
            minY = Math.min(minY, baseVertices[i].y);
            maxY = Math.max(maxY, baseVertices[i].y);
        }
        const baseHeight = maxY - minY;
        
        // 计算孔洞底部高度（基于当前孔深设置）
        const clayHeight = maxY - minY;
        const holeDepth = this.wallHeight * clayHeight * 0.95;
        const holeBottomY = maxY - holeDepth;
        
        // 计算外部平均半径 - 只计算外部器壁
        let totalRadius = 0;
        let radiusCount = 0;
        for (let i = 0; i < baseVertices.length; i++) {
            const baseVertex = baseVertices[i];
            const horizontalDistance = Math.sqrt(baseVertex.x * baseVertex.x + baseVertex.z * baseVertex.z);
            // 只计算外部器壁（距离大于孔半径+容差的顶点）
            if (horizontalDistance > this.holeRadius + 0.1 && horizontalDistance > 0.05) {
                totalRadius += horizontalDistance;
                radiusCount++;
            }
        }
        const baseRadius = radiusCount > 0 ? totalRadius / radiusCount : 0.5;
        
        // 鼓腹的最大膨胀量 - 增加膨胀量使效果更明显
        const bulgeAmount = baseRadius * 0.25;
        
        // 鼓腹影响范围（高度的百分比）- 调整影响范围使鼓腹更明显
        const bulgeRange = 0.35;
        
        const wheelSurfaceY = minY;
        
        for (let i = 0; i < this.vertices.length; i++) {
            const vertex = this.vertices[i];
            const baseVertex = baseVertices[i];
            
            // 使用当前实际顶点位置判断
            const currentHorizontalDistance = Math.sqrt(vertex.x * vertex.x + vertex.z * vertex.z);
            const baseHorizontalDistance = Math.sqrt(baseVertex.x * baseVertex.x + baseVertex.z * baseVertex.z);
            
            // 判断是否是外部器壁（当前距离大于孔半径+容差）
            const isOuterWall = currentHorizontalDistance > this.holeRadius + 0.08;
            // 判断是否在孔洞范围内
            const isInHoleRange = vertex.y > holeBottomY && vertex.y <= maxY;
            // 判断是否是孔洞壁（当前距离接近孔半径且在孔洞范围内）
            const isHoleWall = isInHoleRange && Math.abs(currentHorizontalDistance - this.holeRadius) < 0.08;
            
            if (baseHorizontalDistance > 0.05) {
                if (isOuterWall && !isHoleWall) {
                    // 外部器壁：应用鼓腹效果
                    // 计算高度比例
                    const heightPercent = (baseVertex.y - minY) / baseHeight;
                    
                    // 计算到鼓腹中心的距离
                    const distanceToBulge = Math.abs(heightPercent - bulgePos);
                    
                    // 计算膨胀因子（高斯分布）
                    let bulgeFactor = 0;
                    if (distanceToBulge < bulgeRange) {
                        bulgeFactor = Math.exp(-Math.pow(distanceToBulge / (bulgeRange * 0.5), 2));
                    }
                    
                    // 计算目标半径
                    const targetRadius = baseRadius + bulgeAmount * bulgeFactor;
                    const angle = Math.atan2(baseVertex.z, baseVertex.x);
                    
                    vertex.x = Math.cos(angle) * targetRadius;
                    vertex.z = Math.sin(angle) * targetRadius;
                }
                // 孔洞壁和内部顶点保持原样（保留开孔效果）
            } else {
                // 底部中心
                vertex.x = baseVertex.x;
                vertex.y = wheelSurfaceY;
                vertex.z = baseVertex.z;
            }
        }
        
        this.bulgePosition = bulgePos;
        this.updateGeometry();
    }
    
    sculptGently(position, normal, isSubtract) {
        // 使用 sculptRadius 作为基础作用范围
        let toolRadius, baseIntensity;
        
        switch (this.currentTool) {
            case 'finger':
                toolRadius = this.sculptRadius * 0.8;
                baseIntensity = (this.toolStrength / 100) * 0.06;
                break;
            case 'thumb':
                toolRadius = this.sculptRadius * 1.0;
                baseIntensity = (this.toolStrength / 100) * 0.12;
                break;
            case 'palm':
                toolRadius = this.sculptRadius * 2.5;
                baseIntensity = (this.toolStrength / 100) * 0.15;
                break;
            default:
                toolRadius = this.sculptRadius * 1.2;
                baseIntensity = (this.toolStrength / 100) * 0.08;
        }
        
        const wetnessBoost = Math.max(1.0, this.clayWetness / 80);
        let finalIntensity = baseIntensity * wetnessBoost;
        const hardnessScale = Math.max(0.3, 1.0 - (this.clayHardness / 30) * 0.7);
        finalIntensity *= hardnessScale;
        
        if (this.currentTool === 'smooth' || this.currentToolMode === 'smooth') {
            const affectedVertices = this.applySmoothingOnly(position, normal, 1.0, finalIntensity * 3.0);
            if (affectedVertices > 0) {
                this.updateGeometry();
            }
            return;
        } else if (this.currentToolMode === 'drill') {
            // 开孔功能：从泥团顶部中心垂直向下压，不挖穿底部
            this.applyDrilling(position, normal, finalIntensity);
            return;
        } else if (this.currentToolMode === 'widen') {
            // 扩底功能：保持原位，利用旋转力将孔洞向外水平拉开
            this.applyWidening(position, normal, finalIntensity);
            return;
        }
        
        let affectedVertices = 0;
        
        for (let i = 0; i < this.vertices.length; i++) {
            const vertex = this.vertices[i];
            const distance = vertex.distanceTo(position);
            
            if (distance < toolRadius) {
                const normalizedDistance = distance / toolRadius;
                const influence = Math.pow(1 - normalizedDistance, 2);
                
                if (influence > 0.01) {
                    const direction = isSubtract ? -1 : 1;
                    let displacement;
                    
                    if (this.currentTool === 'wire') {
                        const radialNormal = vertex.clone().normalize();
                        const down = new THREE.Vector3(0, -1, 0).multiplyScalar(
                            finalIntensity * influence * 3.0
                        );
                        const inward = radialNormal.multiplyScalar(
                            -finalIntensity * influence * 2.0
                        );
                        displacement = down.add(inward);
                    } else if (this.currentTool === 'thumb' && isSubtract) {
                        displacement = new THREE.Vector3(0, -1, 0).multiplyScalar(
                            finalIntensity * influence * direction * 2.0
                        );
                    } else if (this.currentTool === 'palm') {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 2.0
                        );
                        const tangent = new THREE.Vector3(-vertex.z, 0, vertex.x).normalize();
                        displacement.add(tangent.multiplyScalar(finalIntensity * influence * 0.6));
                    } else if (this.currentTool === 'finger') {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 1.2
                        );
                        if (this.wheelRotating) {
                            const tangent = new THREE.Vector3(-vertex.z, 0, vertex.x).normalize();
                            displacement.add(tangent.multiplyScalar(finalIntensity * influence * 0.4));
                        }
                    } else if (this.currentTool === 'sponge' || this.currentTool === 'rib') {
                        displacement = this.calculateSmoothDisplacement(vertex, influence, finalIntensity * 2.0);
                    } else {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 1.5
                        );
                    }
                    
                    const vertexHeight = vertex.y;
                    if (Math.abs(vertexHeight) > 0.6) {
                        displacement.multiplyScalar(0.6);
                    }
                    
                    const newPosition = vertex.clone().add(displacement);
                    
                    const distanceFromOrigin = newPosition.length();
                    if (distanceFromOrigin < 0.2) {
                        newPosition.normalize().multiplyScalar(0.2);
                    } else if (distanceFromOrigin > 2.0) {
                        newPosition.normalize().multiplyScalar(2.0);
                    }
                    
                    vertex.copy(newPosition);
                    affectedVertices++;
                }
            }
        }
        
        if (affectedVertices > 0) {
            // 同步球体边缘顶点
            this.syncSphereEdges();
            
            // 同步顶部和底部极点，防止出现洞
            this.syncSpherePoles();
            
            this.updateGeometry();
        }
    }
    
    calculateSmoothDisplacement(vertex, influence, intensity) {
        let averagePosition = new THREE.Vector3();
        let neighborCount = 0;
        const smoothRadius = 0.2;
        
        for (let i = 0; i < this.vertices.length; i++) {
            const neighbor = this.vertices[i];
            const distance = vertex.distanceTo(neighbor);
            
            if (distance > 0.001 && distance < smoothRadius) {
                averagePosition.add(neighbor);
                neighborCount++;
            }
        }
        
        if (neighborCount > 0) {
            averagePosition.divideScalar(neighborCount);
            const smoothDirection = averagePosition.sub(vertex);
            return smoothDirection.multiplyScalar(intensity * influence * 0.6);
        }
        
        return new THREE.Vector3();
    }
    
    applyDrilling(position, normal, intensity) {
        // 使用滑块控制的孔半径
        const toolRadius = this.holeRadius;
        let affectedVertices = 0;
        
        // 找出泥料的实际高度范围
        let maxY = -Infinity;
        let minY = Infinity;
        for (let vertex of this.vertices) {
            maxY = Math.max(maxY, vertex.y);
            minY = Math.min(minY, vertex.y);
        }
        
        // 使用滑块控制孔深
        // wallHeight 表示孔深比例（0-1），值越大孔洞越深
        const clayHeight = maxY - minY;
        const holeDepth = this.wallHeight * clayHeight * 0.95; // 孔深，保留5%底部厚度
        const holeBottomY = maxY - holeDepth; // 孔洞底部高度
        
        console.log('开始圆柱形开孔，泥料高度范围:', minY, '到', maxY, '孔洞底部高度:', holeBottomY, '孔半径:', toolRadius);
        
        for (let i = 0; i < this.vertices.length; i++) {
            const vertex = this.vertices[i];
            
            // 计算顶点到中心轴的水平距离
            const horizontalDistance = Math.sqrt(vertex.x * vertex.x + vertex.z * vertex.z);
            
            // 只处理在孔洞范围内的顶点：在孔半径内，且在孔洞深度范围内
            if (horizontalDistance < toolRadius && vertex.y > holeBottomY && vertex.y <= maxY) {
                // 计算高度比例 (0 = 底部, 1 = 顶部)
                const heightRatio = (vertex.y - holeBottomY) / (maxY - holeBottomY);
                
                // 顶部开口边缘添加圆角过渡
                let finalRadius = toolRadius;
                if (heightRatio > 0.6) {
                    // 顶部边缘过渡 - 扩大过渡范围
                    const edgeTransition = (heightRatio - 0.6) / 0.4;
                    finalRadius = toolRadius * (1 - edgeTransition * 0.15);
                } else if (heightRatio < 0.2) {
                    // 底部过渡 - 扩大过渡范围
                    const bottomTransition = (0.2 - heightRatio) / 0.2;
                    finalRadius = toolRadius * (1 + bottomTransition * 0.1);
                }
                
                // 将顶点向外推到调整后的半径位置
                if (horizontalDistance > 0.001) {
                    const angle = Math.atan2(vertex.z, vertex.x);
                    vertex.x = finalRadius * Math.cos(angle);
                    vertex.z = finalRadius * Math.sin(angle);
                }
                
                // 底部添加轻微弧度，不是完全平底
                let finalY = holeBottomY;
                if (heightRatio < 0.3) {
                    // 底部弧度 - 扩大过渡范围
                    const curveFactor = 1 - Math.cos(heightRatio * Math.PI * 3.3);
                    finalY = holeBottomY + curveFactor * 0.05;
                }
                
                vertex.y = finalY;
                
                affectedVertices++;
            }
        }
        
        if (affectedVertices > 0) {
            console.log('圆柱形开孔完成，影响了', affectedVertices, '个顶点');
            this.syncSphereEdges();
            this.syncSpherePoles();
            this.updateGeometry();
        } else {
            console.log('开孔操作未影响任何顶点');
        }
    }
    
    applyWidening(position, normal, intensity) {
        this.widenBottom();
    }
    
    widenBottom() {
        if (this.wideningInProgress) return;
        this.wideningInProgress = true;
        
        // 滑块为0时不扩大
        if (this.innerWidth <= 0) {
            console.log('扩底宽度为0，不执行扩底操作');
            this.wideningInProgress = false;
            return;
        }
        
        let affectedVertices = 0;
        
        // 扩大宽度（滑块值）
        const widenAmount = this.innerWidth;
        // 目标宽度 = 孔半径 + 扩大宽度
        const targetWidth = this.holeRadius + widenAmount;
        
        // 找出泥料的实际高度范围，确定孔洞底部
        let maxY = -Infinity;
        let minY = Infinity;
        for (let vertex of this.vertices) {
            maxY = Math.max(maxY, vertex.y);
            minY = Math.min(minY, vertex.y);
        }
        
        // 孔洞底部高度（基于孔深）
        const clayHeight = maxY - minY;
        const holeDepth = this.wallHeight * clayHeight * 0.95;
        const holeBottomY = maxY - holeDepth;
        
        // 只处理孔洞底部区域的顶点，扩大范围随滑块值增加而增加
        const minHeight = holeBottomY - 0.1 - widenAmount * 0.5;
        const maxHeight = holeBottomY + 0.2 + widenAmount * 0.5;
        
        console.log('开始扩底操作，扩大宽度:', widenAmount, '目标宽度:', targetWidth, '孔半径:', this.holeRadius, '孔洞底部:', holeBottomY);
        
        for (let i = 0; i < this.vertices.length; i++) {
            const vertex = this.vertices[i];
            
            // 计算顶点到中心轴的水平距离
            const horizontalDistance = Math.sqrt(vertex.x * vertex.x + vertex.z * vertex.z);
            
            // 只处理孔洞底部区域的顶点
            if (vertex.y >= minHeight && vertex.y <= maxHeight) {
                // 计算到孔洞边缘的距离
                const distanceToHoleEdge = Math.abs(horizontalDistance - this.holeRadius);
                
                // 扩大范围随滑块值增加而增加
                const widenRange = this.holeRadius * 0.3 + widenAmount * 0.5;
                
                // 只处理孔洞边缘附近的顶点
                if (distanceToHoleEdge < widenRange) {
                    // 计算影响因子：越靠近边缘影响越大
                    const influence = Math.pow(1 - distanceToHoleEdge / widenRange, 2);
                    
                    // 高度影响因子：底部影响最大，顶部影响最小
                    const heightFactor = (maxHeight - vertex.y) / (maxHeight - minHeight);
                    
                    // 添加垂直方向的平滑过渡
                    let verticalInfluence = 1.0;
                    if (vertex.y > holeBottomY + 0.05) {
                        // 向上逐渐减小影响 - 扩大过渡范围
                        verticalInfluence = 1 - (vertex.y - (holeBottomY + 0.05)) / 0.15;
                        verticalInfluence = Math.max(0, verticalInfluence);
                    }
                    
                    // 水平方向的平滑过渡
                    let horizontalInfluence = influence;
                    if (distanceToHoleEdge > widenRange * 0.5) {
                        // 边缘处添加更平滑的过渡 - 扩大过渡范围
                        horizontalInfluence = Math.pow(1 - (distanceToHoleEdge - widenRange * 0.5) / (widenRange * 0.5), 4);
                    }
                    
                    const totalInfluence = horizontalInfluence * heightFactor * verticalInfluence;
                    
                    if (totalInfluence > 0.01) {
                        // 扩底逻辑：将孔洞底部的顶点向外推到目标宽度
                        const outwardDirection = new THREE.Vector3(vertex.x, 0, vertex.z).normalize();
                        // 计算需要移动的距离，使其达到目标宽度
                        const moveDistance = (targetWidth - this.holeRadius) * totalInfluence * 0.5;
                        
                        if (Math.abs(moveDistance) > 0.001) {
                            const displacement = outwardDirection.multiplyScalar(moveDistance);
                            
                            // 只在水平方向移动
                            vertex.x += displacement.x;
                            vertex.z += displacement.z;
                            affectedVertices++;
                        }
                    }
                }
            }
        }
        
        if (affectedVertices > 0) {
            console.log('扩底操作影响了', affectedVertices, '个顶点，扩大宽度:', widenAmount);
            this.syncSphereEdges();
            this.syncSpherePoles();
            this.updateGeometry();
        } else {
            console.log('扩底操作未影响任何顶点，可能是扩大宽度设置过小');
        }
        
        this.wideningInProgress = false;
    }
    
    applySmoothingOnly(position, normal, influence, intensity) {
        const toolRadius = this.sculptRadius * 1.5;
        let affectedVertices = 0;
        
        const verticesInRange = [];
        for (let i = 0; i < this.vertices.length; i++) {
            const vertex = this.vertices[i];
            const distance = vertex.distanceTo(position);
            
            if (distance < toolRadius) {
                const normalizedDistance = distance / toolRadius;
                const vertexInfluence = Math.pow(1 - normalizedDistance, 2);
                verticesInRange.push({
                    index: i,
                    vertex: vertex,
                    influence: vertexInfluence,
                    distance: distance
                });
            }
        }
        
        if (verticesInRange.length < 3) return 0;
        
        let averagePosition = new THREE.Vector3();
        let totalInfluence = 0;
        
        verticesInRange.forEach(item => {
            const weightedPos = item.vertex.clone().multiplyScalar(item.influence);
            averagePosition.add(weightedPos);
            totalInfluence += item.influence;
        });
        
        if (totalInfluence > 0) {
            averagePosition.divideScalar(totalInfluence);
        }
        
        let averageNormal = new THREE.Vector3();
        verticesInRange.forEach(item => {
            const vertexNormal = item.vertex.clone().normalize();
            averageNormal.add(vertexNormal.multiplyScalar(item.influence));
        });
        averageNormal.normalize();
        
        verticesInRange.forEach(item => {
            if (item.influence > 0.01) {
                const vertex = item.vertex;
                
                const toAverage = averagePosition.clone().sub(vertex);
                const projectionLength = toAverage.dot(averageNormal);
                const projectedPoint = vertex.clone().add(
                    averageNormal.clone().multiplyScalar(projectionLength)
                );
                
                const smoothDirection = projectedPoint.sub(vertex);
                const smoothingStrength = intensity * item.influence * 1.0;
                
                vertex.add(smoothDirection.multiplyScalar(smoothingStrength));
                affectedVertices++;
            }
        });
        
        // 同步球体边缘顶点
        if (affectedVertices > 0) {
            this.syncSphereEdges();
            
            // 同步顶部和底部极点，防止出现洞
            this.syncSpherePoles();
        }
        
        return affectedVertices;
    }
    
    applySculpting(event) {
        if (!this.clayMesh) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.camera);
        
        const mainIntersects = raycaster.intersectObject(this.clayMesh);
        
        let newClayIntersects = [];
        if (this.newClayMeshes && this.newClayMeshes.length > 0) {
            this.newClayMeshes.forEach(mesh => {
                const intersects = raycaster.intersectObject(mesh);
                if (intersects.length > 0) {
                    intersects.forEach(intersect => {
                        intersect.object = mesh;
                        newClayIntersects.push(intersect);
                    });
                }
            });
        }
        
        let handleIntersects = [];
        if (this.handles && this.handles.length > 0) {
            this.handles.forEach(handle => {
                let intersects = [];
                if (handle instanceof THREE.Group) {
                    handle.children.forEach(child => {
                        const childIntersects = raycaster.intersectObject(child);
                        if (childIntersects.length > 0) {
                            childIntersects.forEach(intersect => {
                                intersect.object = handle;
                                intersects.push(intersect);
                            });
                        }
                    });
                } else {
                    intersects = raycaster.intersectObject(handle);
                }
                
                if (intersects.length > 0) {
                    intersects.forEach(intersect => {
                        intersect.object = handle;
                        handleIntersects.push(intersect);
                    });
                }
            });
        }
        
        let allIntersects = [];
        if (mainIntersects.length > 0) {
            allIntersects = allIntersects.concat(mainIntersects);
        }
        if (newClayIntersects.length > 0) {
            allIntersects = allIntersects.concat(newClayIntersects);
        }
        if (handleIntersects.length > 0) {
            allIntersects = allIntersects.concat(handleIntersects);
        }
        
        // 对于开孔和扩底模式，即使没有相交也执行操作
        if (this.currentToolMode === 'drill' || this.currentToolMode === 'widen') {
            if (this.clayMesh) {
                // 对于开孔和扩底，使用中心位置
                const centerPosition = new THREE.Vector3(0, 0, 0);
                const radialNormal = new THREE.Vector3(0, 1, 0);
                this.sculptGently(centerPosition, radialNormal, this.isSubtract);
            }
            return;
        }
        
        if (allIntersects.length === 0) return;
        
        allIntersects.sort((a, b) => a.distance - b.distance);
        const intersection = allIntersects[0];
        const targetMesh = intersection.object;
        
        const worldPosition = intersection.point;
        
        const isNewClay = targetMesh.userData && targetMesh.userData.isNewClay;
        const isHandle = this.handles && this.handles.includes(targetMesh);
        
        const faceNormal = intersection.face.normal.clone();
        faceNormal.transformDirection(targetMesh.matrixWorld);
        faceNormal.normalize();
        
        const localPosition = worldPosition.clone();
        targetMesh.worldToLocal(localPosition);
        
        const radialNormal = localPosition.clone().normalize();
        
        if (this.wheelRotating) {
            if (isHandle) {
                this.applyWheelSculptingToHandle(targetMesh, localPosition, radialNormal, this.isSubtract);
            } else if (isNewClay) {
                this.applyWheelSculptingToNewClay(targetMesh, localPosition, radialNormal, this.isSubtract);
            } else {
                this.applyWheelSculpting(localPosition, radialNormal, this.isSubtract);
            }
        } else {
            if (isHandle) {
                this.sculptGentlyToHandle(targetMesh, localPosition, radialNormal, this.isSubtract);
            } else if (isNewClay) {
                this.sculptGentlyToNewClay(targetMesh, localPosition, radialNormal, this.isSubtract);
            } else {
                this.sculptGently(localPosition, radialNormal, this.isSubtract);
            }
        }
    }
    
    sculptGentlyToNewClay(mesh, position, normal, isSubtract) {
        const vertices = mesh.userData.vertices;
        if (!vertices) return;
        
        // 使用 sculptRadius 作为基础作用范围
        let toolRadius, baseIntensity;
        
        switch (this.currentTool) {
            case 'finger':
                toolRadius = this.sculptRadius * 0.8;
                baseIntensity = (this.toolStrength / 100) * 0.06;
                break;
            case 'thumb':
                toolRadius = this.sculptRadius * 1.0;
                baseIntensity = (this.toolStrength / 100) * 0.12;
                break;
            case 'palm':
                toolRadius = this.sculptRadius * 2.5;
                baseIntensity = (this.toolStrength / 100) * 0.15;
                break;
            default:
                toolRadius = this.sculptRadius * 1.2;
                baseIntensity = (this.toolStrength / 100) * 0.08;
        }
        
        const wetnessBoost = Math.max(1.0, this.clayWetness / 80);
        let finalIntensity = baseIntensity * wetnessBoost;
        const hardnessScale = Math.max(0.3, 1.0 - (this.clayHardness / 30) * 0.7);
        finalIntensity *= hardnessScale;
        
        let affectedVertices = 0;
        
        for (let i = 0; i < vertices.length; i++) {
            const vertex = vertices[i];
            const distance = vertex.distanceTo(position);
            
            if (distance < toolRadius) {
                const normalizedDistance = distance / toolRadius;
                const influence = Math.pow(1 - normalizedDistance, 2);
                
                if (influence > 0.01) {
                    const direction = isSubtract ? -1 : 1;
                    let displacement;
                    
                    if (this.currentTool === 'finger') {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 1.2
                        );
                        if (this.wheelRotating) {
                            const tangent = new THREE.Vector3(-vertex.z, 0, vertex.x).normalize();
                            displacement.add(tangent.multiplyScalar(finalIntensity * influence * 0.4));
                        }
                    } else if (this.currentTool === 'thumb' && isSubtract) {
                        displacement = new THREE.Vector3(0, -1, 0).multiplyScalar(
                            finalIntensity * influence * direction * 2.0
                        );
                    } else if (this.currentTool === 'palm') {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 2.0
                        );
                        const tangent = new THREE.Vector3(-vertex.z, 0, vertex.x).normalize();
                        displacement.add(tangent.multiplyScalar(finalIntensity * influence * 0.6));
                    } else if (this.currentTool === 'sponge' || this.currentTool === 'rib') {
                        displacement = this.calculateSmoothDisplacementForNewClay(vertices, i, influence, finalIntensity * 2.0);
                    } else {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 1.5
                        );
                    }
                    
                    const vertexHeight = vertex.y;
                    if (Math.abs(vertexHeight) > 0.6) {
                        displacement.multiplyScalar(0.6);
                    }
                    
                    const newPosition = vertex.clone().add(displacement);
                    const distanceFromOrigin = newPosition.length();
                    if (distanceFromOrigin < 0.1) {
                        newPosition.normalize().multiplyScalar(0.1);
                    } else if (distanceFromOrigin > 1.5) {
                        newPosition.normalize().multiplyScalar(1.5);
                    }
                    
                    vertex.copy(newPosition);
                    affectedVertices++;
                }
            }
        }
        
        if (affectedVertices > 0) {
            this.updateNewClayGeometry(mesh);
        }
    }
    
    sculptGentlyToHandle(mesh, position, normal, isSubtract) {
        if (mesh.userData && mesh.userData.isHandleGroup) {
            if (mesh.children && mesh.children.length > 0) {
                let totalAffected = 0;
                mesh.children.forEach(child => {
                    if (child.userData && child.userData.vertices) {
                        const affected = this.sculptGentlyToHandleMesh(child, position, normal, isSubtract);
                        totalAffected += affected;
                    }
                });
                return totalAffected;
            }
            return 0;
        } else {
            return this.sculptGentlyToHandleMesh(mesh, position, normal, isSubtract);
        }
    }
    
    sculptGentlyToHandleMesh(mesh, position, normal, isSubtract) {
        const vertices = mesh.userData.vertices;
        if (!vertices) return 0;
        
        // 使用 sculptRadius 作为基础作用范围
        let toolRadius, baseIntensity;
        
        switch (this.currentTool) {
            case 'finger':
                toolRadius = this.sculptRadius * 0.8;
                baseIntensity = (this.toolStrength / 100) * 0.06;
                break;
            case 'thumb':
                toolRadius = this.sculptRadius * 1.0;
                baseIntensity = (this.toolStrength / 100) * 0.12;
                break;
            case 'palm':
                toolRadius = this.sculptRadius * 2.5;
                baseIntensity = (this.toolStrength / 100) * 0.15;
                break;
            default:
                toolRadius = this.sculptRadius * 1.2;
                baseIntensity = (this.toolStrength / 100) * 0.08;
        }
        
        const wetnessBoost = Math.max(1.0, this.clayWetness / 80);
        let finalIntensity = baseIntensity * wetnessBoost;
        const hardnessScale = Math.max(0.3, 1.0 - (this.clayHardness / 30) * 0.7);
        finalIntensity *= hardnessScale;
        
        let affectedVertices = 0;
        
        for (let i = 0; i < vertices.length; i++) {
            const vertex = vertices[i];
            const distance = vertex.distanceTo(position);
            
            if (distance < toolRadius) {
                const normalizedDistance = distance / toolRadius;
                const influence = Math.pow(1 - normalizedDistance, 2);
                
                if (influence > 0.01) {
                    const direction = isSubtract ? -1 : 1;
                    let displacement;
                    
                    if (this.currentTool === 'finger') {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 1.2
                        );
                    } else if (this.currentTool === 'thumb' && isSubtract) {
                        displacement = new THREE.Vector3(0, -1, 0).multiplyScalar(
                            finalIntensity * influence * direction * 2.0
                        );
                    } else if (this.currentTool === 'palm') {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 2.0
                        );
                        const tangent = new THREE.Vector3(-vertex.z, 0, vertex.x).normalize();
                        displacement.add(tangent.multiplyScalar(finalIntensity * influence * 0.6));
                    } else if (this.currentTool === 'sponge' || this.currentTool === 'rib') {
                        displacement = this.calculateSmoothDisplacementForHandle(vertices, i, influence, finalIntensity * 2.0);
                    } else {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 1.5
                        );
                    }
                    
                    vertex.add(displacement);
                    affectedVertices++;
                }
            }
        }
        
        if (affectedVertices > 0) {
            this.updateHandleGeometry(mesh);
        }
        
        return affectedVertices;
    }
    
    applyWheelSculptingToHandle(mesh, position, normal, isSubtract) {
        if (mesh.userData && mesh.userData.isHandleGroup) {
            if (mesh.children && mesh.children.length > 0) {
                let totalAffected = 0;
                mesh.children.forEach(child => {
                    if (child.userData && child.userData.vertices) {
                        const affected = this.applyWheelSculptingToHandleMesh(child, position, normal, isSubtract);
                        totalAffected += affected;
                    }
                });
                return totalAffected;
            }
            return 0;
        } else {
            return this.applyWheelSculptingToHandleMesh(mesh, position, normal, isSubtract);
        }
    }
    
    applyWheelSculptingToHandleMesh(mesh, position, normal, isSubtract) {
        const vertices = mesh.userData.vertices;
        if (!vertices) return 0;
        
        // 使用 sculptRadius 作为基础作用范围
        let toolRadius, baseIntensity;
        
        switch (this.currentTool) {
            case 'finger':
                toolRadius = this.sculptRadius * 0.8;
                baseIntensity = (this.toolStrength / 100) * 0.06;
                break;
            case 'thumb':
                toolRadius = this.sculptRadius * 1.0;
                baseIntensity = (this.toolStrength / 100) * 0.12;
                break;
            case 'palm':
                toolRadius = this.sculptRadius * 2.5;
                baseIntensity = (this.toolStrength / 100) * 0.15;
                break;
            default:
                toolRadius = this.sculptRadius * 1.2;
                baseIntensity = (this.toolStrength / 100) * 0.08;
        }
        
        const wetnessBoost = Math.max(1.0, this.clayWetness / 80);
        let finalIntensity = baseIntensity * wetnessBoost;
        const hardnessScale = Math.max(0.3, 1.0 - (this.clayHardness / 30) * 0.7);
        finalIntensity *= hardnessScale;
        
        const touchHeight = position.y;
        const touchRadius = Math.sqrt(position.x * position.x + position.z * position.z);
        const touchAngle = Math.atan2(position.z, position.x);
        
        let affectedVertices = 0;
        
        for (let i = 0; i < vertices.length; i++) {
            const vertex = vertices[i];
            const vertexHeight = vertex.y;
            const vertexRadius = Math.sqrt(vertex.x * vertex.x + vertex.z * vertex.z);
            const vertexAngle = Math.atan2(vertex.z, vertex.x);
            
            const distance = vertex.distanceTo(position);
            const heightDifference = Math.abs(vertexHeight - touchHeight);
            const radiusDifference = Math.abs(vertexRadius - touchRadius);
            const angleDifference = Math.abs((vertexAngle - touchAngle + Math.PI) % (Math.PI * 2) - Math.PI);
            
            const inToolRange = distance < toolRadius;
            const inRingRange = heightDifference < 0.1 && radiusDifference < toolRadius * 0.5;
            const inAngleRange = angleDifference < Math.PI / 8;
            
            if (inToolRange || (inRingRange && this.wheelRotating) || (inAngleRange && heightDifference < 0.15)) {
                let influence;
                
                if (inToolRange) {
                    const normalizedDistance = distance / toolRadius;
                    influence = Math.pow(1 - normalizedDistance, 2);
                } else if (inRingRange) {
                    const heightInfluence = Math.max(0, 1 - (heightDifference / 0.1));
                    const radiusInfluence = Math.max(0, 1 - (radiusDifference / (toolRadius * 0.5)));
                    let ringIntensity = 0.3;
                    if (this.currentTool === 'palm') {
                        ringIntensity = 0.6;
                    }
                    influence = heightInfluence * radiusInfluence * ringIntensity;
                } else if (inAngleRange) {
                    const heightInfluence = Math.max(0, 1 - (heightDifference / 0.15));
                    const angleInfluence = Math.max(0, 1 - (angleDifference / (Math.PI / 8)));
                    influence = heightInfluence * angleInfluence * 0.2;
                } else {
                    continue;
                }
                
                if (influence > 0.01) {
                    const direction = isSubtract ? -1 : 1;
                    let displacement;
                    
                    if (this.currentTool === 'finger') {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 1.2
                        );
                        const tangent = new THREE.Vector3(-vertex.z, 0, vertex.x).normalize();
                        displacement.add(tangent.multiplyScalar(finalIntensity * influence * 0.4));
                    } else if (this.currentTool === 'thumb' && isSubtract) {
                        displacement = new THREE.Vector3(0, -1, 0).multiplyScalar(
                            finalIntensity * influence * direction * 2.0
                        );
                    } else if (this.currentTool === 'palm') {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 2.0
                        );
                        const tangent = new THREE.Vector3(-vertex.z, 0, vertex.x).normalize();
                        displacement.add(tangent.multiplyScalar(finalIntensity * influence * 0.6));
                    } else if (this.currentTool === 'sponge' || this.currentTool === 'rib') {
                        displacement = this.calculateSmoothDisplacementForHandle(vertices, i, influence, finalIntensity * 2.0);
                    } else {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 1.5
                        );
                    }
                    
                    vertex.add(displacement);
                    affectedVertices++;
                }
            }
        }
        
        if (affectedVertices > 0) {
            this.updateHandleGeometry(mesh);
        }
        
        return affectedVertices;
    }
    
    applyWheelSculptingToNewClay(mesh, position, normal, isSubtract) {
        const vertices = mesh.userData.vertices;
        if (!vertices) return;
        
        // 使用 sculptRadius 作为基础作用范围
        let toolRadius, baseIntensity;
        
        switch (this.currentTool) {
            case 'finger':
                toolRadius = this.sculptRadius * 0.8;
                baseIntensity = (this.toolStrength / 100) * 0.06;
                break;
            case 'thumb':
                toolRadius = this.sculptRadius * 1.0;
                baseIntensity = (this.toolStrength / 100) * 0.12;
                break;
            case 'palm':
                toolRadius = this.sculptRadius * 2.5;
                baseIntensity = (this.toolStrength / 100) * 0.15;
                break;
            default:
                toolRadius = this.sculptRadius * 1.2;
                baseIntensity = (this.toolStrength / 100) * 0.08;
        }
        
        const wetnessBoost = Math.max(1.0, this.clayWetness / 80);
        let finalIntensity = baseIntensity * wetnessBoost;
        const hardnessScale = Math.max(0.3, 1.0 - (this.clayHardness / 30) * 0.7);
        finalIntensity *= hardnessScale;
        
        const touchHeight = position.y;
        const touchRadius = Math.sqrt(position.x * position.x + position.z * position.z);
        const touchAngle = Math.atan2(position.z, position.x);
        
        let affectedVertices = 0;
        
        for (let i = 0; i < vertices.length; i++) {
            const vertex = vertices[i];
            const vertexHeight = vertex.y;
            const vertexRadius = Math.sqrt(vertex.x * vertex.x + vertex.z * vertex.z);
            const vertexAngle = Math.atan2(vertex.z, vertex.x);
            
            const distance = vertex.distanceTo(position);
            const heightDifference = Math.abs(vertexHeight - touchHeight);
            const radiusDifference = Math.abs(vertexRadius - touchRadius);
            const angleDifference = Math.abs((vertexAngle - touchAngle + Math.PI) % (Math.PI * 2) - Math.PI);
            
            const inToolRange = distance < toolRadius;
            const inRingRange = heightDifference < 0.1 && radiusDifference < toolRadius * 0.5;
            const inAngleRange = angleDifference < Math.PI / 8;
            
            if (inToolRange || (inRingRange && this.wheelRotating) || (inAngleRange && heightDifference < 0.15)) {
                let influence;
                
                if (inToolRange) {
                    const normalizedDistance = distance / toolRadius;
                    influence = Math.pow(1 - normalizedDistance, 2);
                } else if (inRingRange) {
                    const heightInfluence = Math.max(0, 1 - (heightDifference / 0.1));
                    const radiusInfluence = Math.max(0, 1 - (radiusDifference / (toolRadius * 0.5)));
                    let ringIntensity = 0.3;
                    if (this.currentTool === 'palm') {
                        ringIntensity = 0.6;
                    }
                    influence = heightInfluence * radiusInfluence * ringIntensity;
                } else if (inAngleRange) {
                    const heightInfluence = Math.max(0, 1 - (heightDifference / 0.15));
                    const angleInfluence = Math.max(0, 1 - (angleDifference / (Math.PI / 8)));
                    influence = heightInfluence * angleInfluence * 0.2;
                } else {
                    continue;
                }
                
                if (influence > 0.01) {
                    const direction = isSubtract ? -1 : 1;
                    let displacement;
                    
                    if (this.currentTool === 'finger') {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 1.2
                        );
                        const tangent = new THREE.Vector3(-vertex.z, 0, vertex.x).normalize();
                        displacement.add(tangent.multiplyScalar(finalIntensity * influence * 0.4));
                    } else if (this.currentTool === 'thumb' && isSubtract) {
                        displacement = new THREE.Vector3(0, -1, 0).multiplyScalar(
                            finalIntensity * influence * direction * 2.0
                        );
                    } else if (this.currentTool === 'palm') {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 2.0
                        );
                        const tangent = new THREE.Vector3(-vertex.z, 0, vertex.x).normalize();
                        displacement.add(tangent.multiplyScalar(finalIntensity * influence * 0.6));
                    } else {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 1.5
                        );
                    }
                    
                    const vertexHeight = vertex.y;
                    if (Math.abs(vertexHeight) > 0.6) {
                        displacement.multiplyScalar(0.6);
                    }
                    
                    const newPosition = vertex.clone().add(displacement);
                    const distanceFromOrigin = newPosition.length();
                    if (distanceFromOrigin < 0.1) {
                        newPosition.normalize().multiplyScalar(0.1);
                    } else if (distanceFromOrigin > 1.5) {
                        newPosition.normalize().multiplyScalar(1.5);
                    }
                    
                    vertex.copy(newPosition);
                    affectedVertices++;
                }
            }
        }
        
        if (affectedVertices > 0) {
            // 对受影响的区域进行平滑处理
            this.smoothAffectedAreaForNewClay(mesh, position, toolRadius * 1.5);
            
            const geometry = mesh.geometry;
            const positionAttribute = geometry.attributes.position;
            for (let i = 0; i < vertices.length; i++) {
                positionAttribute.setXYZ(i, vertices[i].x, vertices[i].y, vertices[i].z);
            }
            positionAttribute.needsUpdate = true;
            geometry.computeVertexNormals();
        }
    }
    
    // 对新泥料受影响的区域进行平滑处理
    smoothAffectedAreaForNewClay(mesh, center, radius) {
        const vertices = mesh.userData.vertices;
        if (!vertices) return;
        
        // 找出受影响范围内的顶点索引
        const affectedIndices = [];
        for (let i = 0; i < vertices.length; i++) {
            const vertex = vertices[i];
            const distance = vertex.distanceTo(center);
            if (distance < radius) {
                affectedIndices.push(i);
            }
        }
        
        if (affectedIndices.length === 0) return;
        
        // 对受影响的顶点进行平滑
        const smoothedPositions = new Map();
        
        for (const idx of affectedIndices) {
            const vertex = vertices[idx];
            
            // 计算邻居平均位置
            const avgPos = new THREE.Vector3();
            let neighborCount = 0;
            
            // 简单的邻居查找
            const range = 5;
            for (let j = Math.max(0, idx - range); j <= Math.min(vertices.length - 1, idx + range); j++) {
                if (j !== idx) {
                    const neighbor = vertices[j];
                    const dist = vertex.distanceTo(neighbor);
                    if (dist < radius * 0.5) {
                        avgPos.add(neighbor);
                        neighborCount++;
                    }
                }
            }
            
            if (neighborCount > 0) {
                avgPos.divideScalar(neighborCount);
                
                // 计算到中心的距离，用于平滑强度衰减
                const distToCenter = vertex.distanceTo(center);
                const smoothFactor = Math.max(0, 1 - distToCenter / radius) * 0.3;
                
                // 插值到平均位置
                const smoothed = new THREE.Vector3();
                smoothed.lerpVectors(vertex, avgPos, smoothFactor);
                smoothedPositions.set(idx, smoothed);
            }
        }
        
        // 应用平滑结果
        for (const [idx, pos] of smoothedPositions) {
            vertices[idx].copy(pos);
        }
    }
    
    applyWheelSculpting(position, normal, isSubtract) {
        if (!this.vertices) return;
        
        // 使用 sculptRadius 作为基础作用范围
        let toolRadius, baseIntensity;
        
        switch (this.currentTool) {
            case 'finger':
                toolRadius = this.sculptRadius * 0.8;
                baseIntensity = (this.toolStrength / 100) * 0.06;
                break;
            case 'thumb':
                toolRadius = this.sculptRadius * 1.0;
                baseIntensity = (this.toolStrength / 100) * 0.12;
                break;
            case 'palm':
                toolRadius = this.sculptRadius * 2.5;
                baseIntensity = (this.toolStrength / 100) * 0.15;
                break;
            default:
                toolRadius = this.sculptRadius * 1.2;
                baseIntensity = (this.toolStrength / 100) * 0.08;
        }
        
        const wetnessBoost = Math.max(1.0, this.clayWetness / 80);
        let finalIntensity = baseIntensity * wetnessBoost;
        const hardnessScale = Math.max(0.3, 1.0 - (this.clayHardness / 30) * 0.7);
        finalIntensity *= hardnessScale;
        
        // 如果工具模式是平滑，执行平滑操作
        if (this.currentToolMode === 'smooth') {
            const affectedVertices = this.applySmoothingOnly(position, normal, 1.0, finalIntensity * 3.0);
            if (affectedVertices > 0) {
                // 同步球体边缘顶点
                this.syncSphereEdges();
                
                // 同步顶部和底部极点，防止出现洞
                this.syncSpherePoles();
                
                this.updateGeometry();
            }
            return;
        }
        
        const touchHeight = position.y;
        const touchRadius = Math.sqrt(position.x * position.x + position.z * position.z);
        const touchAngle = Math.atan2(position.z, position.x);
        
        let affectedVertices = 0;
        
        for (let i = 0; i < this.vertices.length; i++) {
            const vertex = this.vertices[i];
            const vertexHeight = vertex.y;
            const vertexRadius = Math.sqrt(vertex.x * vertex.x + vertex.z * vertex.z);
            const vertexAngle = Math.atan2(vertex.z, vertex.x);
            
            const distance = vertex.distanceTo(position);
            const heightDifference = Math.abs(vertexHeight - touchHeight);
            const radiusDifference = Math.abs(vertexRadius - touchRadius);
            const angleDifference = Math.abs((vertexAngle - touchAngle + Math.PI) % (Math.PI * 2) - Math.PI);
            
            const inToolRange = distance < toolRadius;
            const inRingRange = heightDifference < 0.1 && radiusDifference < toolRadius * 0.5;
            const inAngleRange = angleDifference < Math.PI / 8;
            
            if (inToolRange || (inRingRange && this.wheelRotating) || (inAngleRange && heightDifference < 0.15)) {
                let influence;
                
                if (inToolRange) {
                    const normalizedDistance = distance / toolRadius;
                    influence = Math.pow(1 - normalizedDistance, 2);
                } else if (inRingRange) {
                    const heightInfluence = Math.max(0, 1 - (heightDifference / 0.1));
                    const radiusInfluence = Math.max(0, 1 - (radiusDifference / (toolRadius * 0.5)));
                    let ringIntensity = 0.3;
                    if (this.currentTool === 'palm') {
                        ringIntensity = 0.6;
                    }
                    influence = heightInfluence * radiusInfluence * ringIntensity;
                } else if (inAngleRange) {
                    const heightInfluence = Math.max(0, 1 - (heightDifference / 0.15));
                    const angleInfluence = Math.max(0, 1 - (angleDifference / (Math.PI / 8)));
                    influence = heightInfluence * angleInfluence * 0.2;
                } else {
                    continue;
                }
                
                if (influence > 0.01) {
                    const direction = isSubtract ? -1 : 1;
                    let displacement;
                    
                    if (this.currentTool === 'finger') {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 1.2
                        );
                        const tangent = new THREE.Vector3(-vertex.z, 0, vertex.x).normalize();
                        displacement.add(tangent.multiplyScalar(finalIntensity * influence * 0.4));
                    } else if (this.currentTool === 'thumb' && isSubtract) {
                        displacement = new THREE.Vector3(0, -1, 0).multiplyScalar(
                            finalIntensity * influence * direction * 2.0
                        );
                    } else if (this.currentTool === 'palm') {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 2.0
                        );
                        const tangent = new THREE.Vector3(-vertex.z, 0, vertex.x).normalize();
                        displacement.add(tangent.multiplyScalar(finalIntensity * influence * 0.6));
                    } else {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 1.5
                        );
                    }
                    
                    const vertexHeight = vertex.y;
                    if (Math.abs(vertexHeight) > 0.6) {
                        displacement.multiplyScalar(0.6);
                    }
                    
                    const newPosition = vertex.clone().add(displacement);
                    const distanceFromOrigin = newPosition.length();
                    if (distanceFromOrigin < 0.1) {
                        newPosition.normalize().multiplyScalar(0.1);
                    } else if (distanceFromOrigin > 1.5) {
                        newPosition.normalize().multiplyScalar(1.5);
                    }
                    
                    vertex.copy(newPosition);
                    affectedVertices++;
                }
            }
        }
        
        if (affectedVertices > 0) {
            // 对受影响的区域进行温和平滑处理
            this.smoothAffectedArea(position, toolRadius * 1.2);
            
            // 同步球体边缘顶点，防止出现裂缝
            this.syncSphereEdges();
            
            // 同步顶部和底部极点，防止出现洞
            this.syncSpherePoles();
            
            const positionAttribute = this.clayGeometry.attributes.position;
            for (let i = 0; i < this.vertices.length; i++) {
                positionAttribute.setXYZ(i, this.vertices[i].x, this.vertices[i].y, this.vertices[i].z);
            }
            positionAttribute.needsUpdate = true;
            this.clayGeometry.computeVertexNormals();
            this.hasUserModifiedPottery = true;
        }
    }
    
    // 当前网格是否是标准拉坯球面（129×65 = 8385 顶点）
    // 只有球面网格才适用 idx/129 的行列拓扑算法；方块/圆柱/圆环等几何体
    // 顶点拓扑完全不同，套用球面算法会把不相邻的点当邻居撕坏形状。
    _isSphereGrid() {
        return !!(this.vertices && this.vertices.length === 8385);
    }

    // 同步球体左右边缘顶点（仅球面网格适用；非球面直接跳过）
    syncSphereEdges() {
        if (!this._isSphereGrid()) return;
        
        const widthSegments = 128;
        const heightSegments = 64;
        const verticesPerRow = widthSegments + 1;
        
        // 对每一行，同步第一列和最后一列的顶点
        for (let row = 0; row <= heightSegments; row++) {
            const firstColIndex = row * verticesPerRow;
            const lastColIndex = row * verticesPerRow + widthSegments;
            
            if (firstColIndex < this.vertices.length && lastColIndex < this.vertices.length) {
                // 取两个顶点的平均值
                const avgPos = new THREE.Vector3()
                    .addVectors(this.vertices[firstColIndex], this.vertices[lastColIndex])
                    .multiplyScalar(0.5);
                
                // 同步两个顶点
                this.vertices[firstColIndex].copy(avgPos);
                this.vertices[lastColIndex].copy(avgPos);
            }
        }
    }
    
    // 同步球体顶部和底部极点（仅球面网格适用；非球面直接跳过）
    syncSpherePoles() {
        if (!this._isSphereGrid()) return;
        
        const widthSegments = 128;
        const heightSegments = 64;
        const verticesPerRow = widthSegments + 1;
        
        // 顶部极点（第一行所有顶点应该相同）
        const topRowStart = 0;
        let topAvgPos = new THREE.Vector3();
        for (let col = 0; col <= widthSegments; col++) {
            topAvgPos.add(this.vertices[topRowStart + col]);
        }
        topAvgPos.divideScalar(widthSegments + 1);
        
        // 同步顶部极点
        for (let col = 0; col <= widthSegments; col++) {
            this.vertices[topRowStart + col].copy(topAvgPos);
        }
        
        // 底部极点（最后一行所有顶点应该相同）
        const bottomRowStart = heightSegments * verticesPerRow;
        let bottomAvgPos = new THREE.Vector3();
        for (let col = 0; col <= widthSegments; col++) {
            bottomAvgPos.add(this.vertices[bottomRowStart + col]);
        }
        bottomAvgPos.divideScalar(widthSegments + 1);
        
        // 同步底部极点
        for (let col = 0; col <= widthSegments; col++) {
            this.vertices[bottomRowStart + col].copy(bottomAvgPos);
        }
    }
    
    // 对受影响的区域进行平滑处理（基于真实顶点邻接关系，球体/非球体通用）
    smoothAffectedArea(center, radius) {
        if (!this.vertices || !this.clayGeometry) return;

        const vertexCount = this.vertices.length;
        const index = this.clayGeometry.getIndex();

        // 用几何体 index 构建邻接表（内置几何体均 indexed；非 indexed 则按每3顶点成面）
        const neighbors = new Array(vertexCount);
        for (let i = 0; i < vertexCount; i++) neighbors[i] = [];
        function addLink(a, b) {
            if (a === b) return;
            neighbors[a].push(b);
            neighbors[b].push(a);
        }
        if (index) {
            const idx = index.array;
            for (let i = 0; i < idx.length; i += 3) {
                addLink(idx[i], idx[i + 1]);
                addLink(idx[i + 1], idx[i + 2]);
                addLink(idx[i + 2], idx[i]);
            }
        } else {
            for (let i = 0; i + 2 < vertexCount; i += 3) {
                addLink(i, i + 1);
                addLink(i + 1, i + 2);
                addLink(i + 2, i);
            }
        }

        // 受影响顶点：到触点距离 < radius
        const affected = [];
        for (let i = 0; i < vertexCount; i++) {
            if (this.vertices[i].distanceTo(center) < radius) affected.push(i);
        }
        if (affected.length === 0) return;

        // 迭代平滑：向真实邻居的平均位置靠拢，强度随到中心距离衰减
        for (let iter = 0; iter < 2; iter++) {
            const updates = new Map();
            for (const idx of affected) {
                const ns = neighbors[idx];
                if (ns.length === 0) continue;
                const avg = new THREE.Vector3();
                for (const j of ns) avg.add(this.vertices[j]);
                avg.divideScalar(ns.length);
                const distToCenter = this.vertices[idx].distanceTo(center);
                const smoothFactor = Math.max(0, 1 - distToCenter / radius) * 0.25;
                updates.set(idx, new THREE.Vector3().lerpVectors(this.vertices[idx], avg, smoothFactor));
            }
            for (const [idx, pos] of updates) this.vertices[idx].copy(pos);
        }
    }
    
    calculateSmoothDisplacementForNewClay(vertices, vertexIndex, influence, intensity) {
        const vertex = vertices[vertexIndex];
        let averagePosition = new THREE.Vector3();
        let neighborCount = 0;
        const smoothRadius = 0.2;
        
        for (let i = 0; i < vertices.length; i++) {
            const neighbor = vertices[i];
            const distance = vertex.distanceTo(neighbor);
            
            if (distance > 0.001 && distance < smoothRadius) {
                averagePosition.add(neighbor);
                neighborCount++;
            }
        }
        
        if (neighborCount > 0) {
            averagePosition.divideScalar(neighborCount);
            const smoothDirection = averagePosition.sub(vertex);
            return smoothDirection.multiplyScalar(intensity * influence * 0.6);
        }
        
        return new THREE.Vector3();
    }
    
    calculateSmoothDisplacementForHandle(vertices, vertexIndex, influence, intensity) {
        const vertex = vertices[vertexIndex];
        let averagePosition = new THREE.Vector3();
        let neighborCount = 0;
        const smoothRadius = 0.2;
        
        for (let i = 0; i < vertices.length; i++) {
            const neighbor = vertices[i];
            const distance = vertex.distanceTo(neighbor);
            
            if (distance > 0.001 && distance < smoothRadius) {
                averagePosition.add(neighbor);
                neighborCount++;
            }
        }
        
        if (neighborCount > 0) {
            averagePosition.divideScalar(neighborCount);
            const smoothDirection = averagePosition.sub(vertex);
            return smoothDirection.multiplyScalar(intensity * influence * 0.6);
        }
        
        return new THREE.Vector3();
    }
    
    updateNewClayGeometry(mesh) {
        const vertices = mesh.userData.vertices;
        if (!vertices || !mesh.geometry) return;
        
        const positionAttribute = mesh.geometry.attributes.position;
        for (let i = 0; i < vertices.length; i++) {
            positionAttribute.setXYZ(i, vertices[i].x, vertices[i].y, vertices[i].z);
        }
        positionAttribute.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
    }
    
    updateHandleGeometry(mesh) {
        const vertices = mesh.userData.vertices;
        if (!vertices || !mesh.geometry) return;
        
        const positionAttribute = mesh.geometry.attributes.position;
        for (let i = 0; i < vertices.length; i++) {
            positionAttribute.setXYZ(i, vertices[i].x, vertices[i].y, vertices[i].z);
        }
        positionAttribute.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
    }
    
    saveState() {
        const state = this.vertices.map(v => v.clone());
        this.undoStates.push(state);
        if (this.undoStates.length > this.maxUndoStates) {
            this.undoStates.shift();
        }
    }
    
    undo() {
        if (this.undoStates.length > 0) {
            const previousState = this.undoStates.pop();
            this.vertices = previousState.map(v => v.clone());
            this.updateGeometry();
            console.log('撤销操作');
        }
    }
    
    resetShape() {
        // 重置为初始形状
        this.vertices = this.originalPositions.map(v => v.clone());
        this.updateGeometry();
        
        // 清除所有把手
        if (this.handles && this.handles.length > 0) {
            this.handles.forEach(handle => {
                this.wheelGroup.remove(handle);
                handle.geometry.dispose();
                handle.material.dispose();
            });
            this.handles = [];
        }
        
        console.log('作品已重置为初始陶土');
    }
    
    // 自动拉坯方法
    startAutoPull(potteryType, pullPosition, pullIntensity) {
        console.log('开始自动拉坯:', potteryType, '位置:', pullPosition, '强度:', pullIntensity);

        this.hasUserModifiedPottery = true;
        console.log('用户开始制作陶器');

        // 自动拉坯的成型算法用球坐标(theta/phi)把一团泥映射到碗/瓶，
        // 前提必须是球面顶点。若用户之前把泥料换成方块/圆柱/圆环等，
        // 非球面顶点会让球坐标算错，碗就拉不成碗。这里强制切回球体再成型。
        if (this.originalClayShape !== 'sphere') {
            console.log('自动拉坯前将泥料切回球体:', this.originalClayShape, '-> sphere');
            this.originalClayShape = 'sphere';
            if (this.clayMesh) {
                this.wheelGroup.remove(this.clayMesh);
                if (this.clayMesh.geometry) this.clayMesh.geometry.dispose();
            }
            this.createSphere();
            this.emit('clay:shape_changed', { shape: 'sphere' });
        }

        this.resetShape();

        if (!this.wheelRotating) {
            this.wheelRotating = true;
        }

        this.generatePotteryShapeWithProgress(potteryType, pullPosition, pullIntensity);
    }
    
    // 生成陶器形状（带进度显示）
    generatePotteryShapeWithProgress(potteryType, pullPosition, pullIntensity) {
        console.log('生成陶器形状:', potteryType, '位置:', pullPosition, '强度:', pullIntensity);
        
        const totalSteps = 100;
        let currentStep = 0;
        
        // 重置顶点
        this.vertices = this.originalPositions.map(v => v.clone());
        
        // 记录原始球体的信息
        const originalVertices = this.originalPositions.map(v => v.clone());
        
        // 获取原始泥料的最低点，用于计算基准位置
        let originalBottomY = Infinity;
        for (let i = 0; i < originalVertices.length; i++) {
            const y = originalVertices[i].y;
            originalBottomY = Math.min(originalBottomY, y);
        }
        
        // 计算当前泥料的位置偏移
        const currentOffset = this.clayMesh.position.y;
        console.log('原始泥料最低点Y=', originalBottomY, '当前位置偏移=', currentOffset);
        
        // 根据不同类型生成不同形状，分步显示进度
        const interval = setInterval(() => {
            currentStep++;
            const progress = currentStep / totalSteps;
            
            // 更新进度条
            this.updatePullProgress(progress);
            
            // 根据不同类型生成不同形状
            for (let i = 0; i < this.vertices.length; i++) {
                const vertex = this.vertices[i];
                const originalVertex = originalVertices[i];
                
                // 计算球坐标
                const radius = Math.sqrt(
                    originalVertex.x * originalVertex.x + 
                    originalVertex.y * originalVertex.y + 
                    originalVertex.z * originalVertex.z
                );
                
                const theta = Math.atan2(originalVertex.z, originalVertex.x); // 水平角度
                const phi = Math.acos(originalVertex.y / radius); // 垂直角度
                
                // 标准化高度 (0到1，0是底部，1是顶部)
                const normalizedHeight = (1 - phi / Math.PI);
                
                // 计算目标半径和高度
                let targetRadius, targetHeight;
                
                // 统一使用折叠球体算法：将球体上半部分内折，形成双层壁结构
                // h < 0.5 为外壁 (底部 -> 碗口)
                // h >= 0.5 为内壁 (碗口 -> 内部底部)
                // 彻底解决极点拉伸问题，提供完美的拓扑结构和厚度
                
                const thickness = 0.03; // 统一壁厚
                
                let t; // 0(底部) -> 1(边缘/开口)
                let isInner = false;
                
                if (normalizedHeight < 0.5) {
                    // 外壁: h 从 0 到 0.5 -> t 从 0 到 1
                    t = normalizedHeight / 0.5;
                    isInner = false;
                } else {
                    // 内壁: h 从 0.5 到 1 -> t 从 1 到 0
                    t = (1 - normalizedHeight) / 0.5;
                    isInner = true;
                }
                
                let baseRadius, baseHeight;
                const baseSeg = 0.15; // 底部圆盘的t占比
                
                // 底部生成逻辑 (通用)
                // 如果 t < baseSeg，生成底部圆盘
                // 如果 t >= baseSeg，生成器壁
                
                // 定义各类型的参数
                let p_bottomR = 0.3;  // 底部半径
                let p_height = 1.0;   // 总高度
                
                // 根据类型计算 baseRadius 和 baseHeight
                if (t < baseSeg) {
                    // --- 底部区域 ---
                    const t_bottom = t / baseSeg; // 0 -> 1
                    
                    // 根据不同类型设定底部大小
                    switch (potteryType) {
                        case 'bowl': p_bottomR = 0.28; break;
                        case 'vase': p_bottomR = 0.35; break;
                        case 'cup': p_bottomR = 0.3; break;
                        case 'mug': p_bottomR = 0.4; break;
                        case 'plate': p_bottomR = 0.3; break;
                        case 'jar': p_bottomR = 0.4; break;
                        case 'teapot': p_bottomR = 0.35; break;
                        case 'pitcher': p_bottomR = 0.35; break;
                        case 'tallVase': p_bottomR = 0.3; break;
                        case 'deepBowl': p_bottomR = 0.25; break;
                        case 'widePlate': p_bottomR = 0.4; break;
                        case 'tallCup': p_bottomR = 0.25; break;
                        default: p_bottomR = 0.3;
                    }
                    
                    // 底部平滑过渡
                    baseRadius = p_bottomR * Math.pow(t_bottom, 0.8);
                    
                    // 底部稍微隆起一点点，避免完全平坦导致的Z-fighting或不自然
                    baseHeight = t * 0.1; 
                } else {
                    // --- 器壁区域 ---
                    const t_wall = (t - baseSeg) / (1 - baseSeg); // 0(底边) -> 1(顶部边缘)
                    
                    // 根据类型计算壁形
                    switch (potteryType) {
                        case 'bowl':
                            // 碗：优化的自然曲线
                            p_height = 0.85;
                            p_bottomR = 0.28;
                            const bowlOpeningR = 0.88;
                            const curve = 0.4 * t_wall + 0.6 * Math.sin(t_wall * Math.PI * 0.5);
                            baseRadius = p_bottomR + (bowlOpeningR - p_bottomR) * curve;
                            
                            // 碗口微调
                            if (t_wall > 0.95) {
                                baseRadius *= (1.0 - (t_wall - 0.95) * 0.5);
                            }
                            baseHeight = 0.15 * 0.4 * p_height + t_wall * (p_height * 0.94); // 高度修正
                            break;
                            
                        case 'vase':
                            // 花瓶：S形曲线
                            p_height = 1.4;
                            p_bottomR = 0.35;
                            // 底部 -> 肚 -> 颈 -> 口
                            let rVase = p_bottomR;
                            // 肚子
                            rVase += 0.5 * Math.sin(t_wall * Math.PI * 0.8);
                            // 颈部收缩
                            if (t_wall > 0.5) {
                                const t_neck = (t_wall - 0.5) / 0.5;
                                // 先收后放
                                rVase = rVase * (1 - t_neck * 0.6) + 0.2 * Math.pow(t_neck, 2);
                            }
                            baseRadius = Math.max(0.15, rVase);
                            baseHeight = t_wall * p_height;
                            break;
                            
                        case 'cup':
                            // 杯子：直壁，微扩
                            p_height = 0.8;
                            p_bottomR = 0.3;
                            baseRadius = p_bottomR + 0.2 * Math.pow(t_wall, 0.5);
                            baseHeight = t_wall * p_height;
                            break;
                            
                        case 'mug':
                            // 马克杯：圆柱形，更宽
                            p_height = 0.8;
                            p_bottomR = 0.4;
                            baseRadius = p_bottomR + 0.05 * t_wall; // 几乎垂直
                            baseHeight = t_wall * p_height;
                            break;
                            
                        case 'plate':
                            // 盘子：矮，大开口
                            p_height = 0.2;
                            p_bottomR = 0.3;
                            // 快速向外
                            baseRadius = p_bottomR + 0.9 * Math.pow(t_wall, 0.6);
                            baseHeight = t_wall * p_height;
                            break;
                            
                        case 'jar':
                            // 罐子：圆肚，收口
                            p_height = 1.0;
                            p_bottomR = 0.4;
                            // 0->0.5扩，0.5->1收
                            baseRadius = p_bottomR + 0.45 * Math.sin(t_wall * Math.PI);
                            baseHeight = t_wall * p_height;
                            break;
                            
                        case 'teapot':
                            // 茶壶身：圆球状
                            p_height = 0.7;
                            p_bottomR = 0.35;
                            baseRadius = p_bottomR + 0.45 * Math.sin(t_wall * Math.PI * 0.95);
                            baseHeight = t_wall * p_height;
                            break;
                            
                        case 'pitcher':
                            // 水壶：高，下肚上颈
                            p_height = 1.3;
                            p_bottomR = 0.35;
                            baseRadius = p_bottomR + 0.35 * Math.sin(t_wall * Math.PI * 0.7);
                            // 顶部收口并形成壶嘴倾向(这里只能做旋转对称)
                            if (t_wall > 0.7) baseRadius *= (1.0 - (t_wall - 0.7) * 0.5);
                            baseHeight = t_wall * p_height;
                            break;
                            
                        case 'tallVase':
                            // 高花瓶
                            p_height = 1.8;
                            p_bottomR = 0.3;
                            baseRadius = p_bottomR + 0.3 * Math.sin(t_wall * Math.PI * 0.6);
                            baseHeight = t_wall * p_height;
                            break;
                            
                        case 'deepBowl':
                            // 深碗
                            p_height = 1.0;
                            p_bottomR = 0.25;
                            baseRadius = p_bottomR + 0.5 * Math.sin(t_wall * Math.PI * 0.6);
                            baseHeight = t_wall * p_height;
                            break;
                            
                        case 'widePlate':
                            // 宽盘
                            p_height = 0.15;
                            p_bottomR = 0.4;
                            baseRadius = p_bottomR + 1.1 * Math.pow(t_wall, 0.5);
                            baseHeight = t_wall * p_height;
                            break;
                            
                        case 'tallCup':
                            // 高杯
                            p_height = 1.2;
                            p_bottomR = 0.25;
                            baseRadius = p_bottomR + 0.25 * t_wall;
                            baseHeight = t_wall * p_height;
                            break;
                            
                        default:
                            // 默认
                            p_height = 1.0;
                            p_bottomR = 0.3;
                            baseRadius = p_bottomR + 0.3 * t_wall;
                            baseHeight = t_wall * p_height;
                    }
                }
                
                // 应用内外壁差异计算 Target
                if (isInner) {
                    targetRadius = Math.max(0, baseRadius - thickness);
                    // 内壁底部稍微抬高，形成底厚
                    targetHeight = baseHeight + 0.04; 
                } else {
                    targetRadius = baseRadius;
                    targetHeight = baseHeight;
                }
                
                // 应用拉坯强度
                const intensityFactor = pullIntensity / 5.0; // 强度系数
                const finalScale = intensityFactor; // 目标形状的最终缩放比例
                
                // 坐标转换 (统一逻辑)
                // 保持与原始泥料相同的位置基准
                
                // 计算目标位置 (Target Position)
                // 注意：这里计算的是进度为100%时的最终位置
                let targetHeightCalc = targetHeight * finalScale;
                let targetY = originalBottomY + targetHeightCalc;
                
                // 半径缩放
                const targetR = targetRadius * finalScale;
                
                // 目标坐标计算
                let targetX = Math.cos(theta) * targetR;
                let targetZ = Math.sin(theta) * targetR;
                
                // 线性插值 (Lerp): 从原始球体位置 -> 目标位置
                // vertex = original + (target - original) * progress
                vertex.x = originalVertex.x + (targetX - originalVertex.x) * progress;
                vertex.y = originalVertex.y + (targetY - originalVertex.y) * progress;
                vertex.z = originalVertex.z + (targetZ - originalVertex.z) * progress;
            }
            
            // 更新几何体
            this.updateGeometry();
            
            // 完成后清除定时器
            if (currentStep >= totalSteps) {
                clearInterval(interval);
                console.log('陶器形状生成完成:', potteryType);
                
                // 确保几何体更新
                this.updateGeometry();
                
                // 自动停止转盘
                if (this.wheelRotating) {
                    this.wheelRotating = false;
                    const btn = document.getElementById('wheelToggleBtn');
                    if (btn) btn.innerHTML = '🎡 启动转盘';
                }
            }
        }, 30);
    }
    
    // 更新进度条
    updatePullProgress(progress) {
        const progressBar = document.getElementById('pullProgress');
        const progressText = document.getElementById('pullProgressText');
        
        if (progressBar && progressText) {
            const percentage = Math.round(progress * 100);
            progressBar.style.width = percentage + '%';
            progressText.textContent = percentage + '%';
        }
    }
    
    setCallback(event, callback) {
        if (this.callbacks.hasOwnProperty(event)) {
            this.callbacks[event] = callback;
        }
    }
    
    triggerCallback(event, data) {
        if (this.callbacks[event] && typeof this.callbacks[event] === 'function') {
            this.callbacks[event](data);
        }
    }
    
    updatePreviewClay(size, shape, rotationX = 0, rotationY = 0, rotationZ = 0) {
        if (this.previewClayMesh) {
            this.wheelGroup.remove(this.previewClayMesh);
            this.previewClayMesh.geometry.dispose();
            this.previewClayMesh.material.dispose();
        }
        
        let previewGeometry;
        
        switch (shape) {
            case 'cube':
                previewGeometry = new THREE.BoxGeometry(size * 2, size * 2, size * 2, 32, 32, 32);
                break;
            case 'cylinder':
                previewGeometry = new THREE.CylinderGeometry(size, size, size * 2, 64, 32);
                break;
            case 'cone':
                previewGeometry = new THREE.ConeGeometry(size, size * 2, 64, 32);
                break;
            case 'torus':
                previewGeometry = new THREE.TorusGeometry(size * 0.7, size * 0.3, 32, 64);
                break;
            case 'dodecahedron':
                previewGeometry = new THREE.DodecahedronGeometry(size, 2);
                break;
            case 'icosahedron':
                previewGeometry = new THREE.IcosahedronGeometry(size, 3);
                break;
            case 'octahedron':
                previewGeometry = new THREE.OctahedronGeometry(size, 3);
                break;
            case 'sphere':
            default:
                previewGeometry = new THREE.SphereGeometry(size, 64, 32);
                break;
        }
        
        const previewMaterial = new THREE.MeshLambertMaterial({
            color: 0x8B7355,
            transparent: true,
            opacity: 0.5
        });
        
        this.previewClayMesh = new THREE.Mesh(previewGeometry, previewMaterial);
        this.previewClayMesh.rotation.x = THREE.MathUtils.degToRad(rotationX);
        this.previewClayMesh.rotation.y = THREE.MathUtils.degToRad(rotationY);
        this.previewClayMesh.rotation.z = THREE.MathUtils.degToRad(rotationZ);
        
        this.previewClayMesh.position.set(2.5, 1.18, 0);
        
        this.wheelGroup.add(this.previewClayMesh);
    }
    
    removePreviewClay() {
        if (this.previewClayMesh) {
            this.wheelGroup.remove(this.previewClayMesh);
            this.previewClayMesh.geometry.dispose();
            this.previewClayMesh.material.dispose();
            this.previewClayMesh = null;
        }
    }
    
    addNewClay(size, shape = 'sphere', rotationX = 0, rotationY = 0, rotationZ = 0) {
        this.hasUserModifiedPottery = true; // 用户已制作，启动转盘时不应重置
        let newClayGeometry;
        const vertexColors = [];
        const glazeThickness = [];
        
        switch (shape) {
            case 'cube':
                newClayGeometry = new THREE.BoxGeometry(size * 2, size * 2, size * 2, 32, 32, 32);
                break;
            case 'cylinder':
                newClayGeometry = new THREE.CylinderGeometry(size, size, size * 2, 64, 32);
                break;
            case 'cone':
                newClayGeometry = new THREE.ConeGeometry(size, size * 2, 64, 32);
                break;
            case 'torus':
                newClayGeometry = new THREE.TorusGeometry(size * 0.7, size * 0.3, 32, 64);
                break;
            case 'dodecahedron':
                newClayGeometry = new THREE.DodecahedronGeometry(size, 2);
                break;
            case 'icosahedron':
                newClayGeometry = new THREE.IcosahedronGeometry(size, 3);
                break;
            case 'octahedron':
                newClayGeometry = new THREE.OctahedronGeometry(size, 3);
                break;
            case 'sphere':
            default:
                newClayGeometry = new THREE.SphereGeometry(size, 64, 32);
                break;
        }
        
        // 为几何体创建顶点颜色属性（全白，与原始泥料一致）
        const vertexCount = newClayGeometry.attributes.position.count;
        const vertexColorsArray = new Float32Array(vertexCount * 3);
        for (let i = 0; i < vertexCount; i++) {
            vertexColorsArray[i * 3] = 1.0;     // R
            vertexColorsArray[i * 3 + 1] = 1.0; // G
            vertexColorsArray[i * 3 + 2] = 1.0; // B
        }
        newClayGeometry.setAttribute('color', new THREE.BufferAttribute(vertexColorsArray, 3));
        
        const newClayMaterial = new THREE.MeshPhysicalMaterial({
            color: this.baseClayColor,
            roughness: 0.35,
            metalness: 0.0,
            clearcoat: 0.9,
            clearcoatRoughness: 0.25,
            reflectivity: 0.6,
            side: THREE.DoubleSide,
            vertexColors: true
        });
        
        const newClayMesh = new THREE.Mesh(newClayGeometry, newClayMaterial);
        newClayMesh.rotation.x = THREE.MathUtils.degToRad(rotationX);
        newClayMesh.rotation.y = THREE.MathUtils.degToRad(rotationY);
        newClayMesh.rotation.z = THREE.MathUtils.degToRad(rotationZ);
        
        newClayMesh.position.set(2.5, 1.18, 0);
        newClayMesh.castShadow = true;
        newClayMesh.receiveShadow = true;
        
        newClayMesh.userData.isNewClay = true; // 标记以便烧制时转移
        this.wheelGroup.add(newClayMesh);
        this.newClayMeshes.push(newClayMesh);
        
        // 自动选中新对象并更新UI，方便用户立刻定位
        this.clearObjectSelection();
        this.setObjectSelection(newClayMesh);
        this.selectedObject = newClayMesh;
        this.updateSelectedObjectUI();
        if (this.operationMode === 'rotate') {
            this.createRotationGizmo();
        } else if (this.operationMode === 'translate') {
            this.createTranslationGizmo();
        }
        // camera target remains at origin so wheel stays centered
        console.log('添加了新的泥料:', shape, '大小:', size);
    }
    
    undoLastAddedClay() {
        if (!this.newClayMeshes || this.newClayMeshes.length === 0) {
            console.log('没有可撤销的泥料');
            return false;
        }
        
        const lastClay = this.newClayMeshes.pop();
        this.wheelGroup.remove(lastClay);
        lastClay.geometry.dispose();
        lastClay.material.dispose();
        
        console.log('撤销了最后添加的泥料');
        return true;
    }
    
    deleteSelectedClay(clayMesh) {
        if (!this.newClayMeshes || this.newClayMeshes.length === 0) {
            console.log('没有可删除的泥料');
            return false;
        }
        
        if (!clayMesh) {
            clayMesh = this.newClayMeshes[this.newClayMeshes.length - 1];
        }
        
        const index = this.newClayMeshes.indexOf(clayMesh);
        if (index > -1) {
            this.newClayMeshes.splice(index, 1);
        }
        
        this.wheelGroup.remove(clayMesh);
        clayMesh.geometry.dispose();
        clayMesh.material.dispose();
        
        console.log('删除了泥料');
        return true;
    }
    
    deleteSelectedObject() {
        if (!this.selectedObject) {
            console.log('没有选中的对象');
            return false;
        }
        
        const obj = this.selectedObject;
        
        // 检查是否是添加的泥料
        if (this.newClayMeshes && this.newClayMeshes.includes(obj)) {
            this.deleteSelectedClay(obj);
            this.clearObjectSelection();
            return true;
        }
        
        // 检查是否是把手
        if (this.handles && this.handles.includes(obj)) {
            const index = this.handles.indexOf(obj);
            if (index > -1) {
                this.handles.splice(index, 1);
            }
            this.wheelGroup.remove(obj);
            this.disposeObject(obj);
            console.log('删除了把手');
            this.clearObjectSelection();
            return true;
        }
        
        // 检查是否是装饰
        if (this.decorations && this.decorations.includes(obj)) {
            const index = this.decorations.indexOf(obj);
            if (index > -1) {
                this.decorations.splice(index, 1);
            }
            this.wheelGroup.remove(obj);
            this.disposeObject(obj);
            console.log('删除了装饰');
            this.clearObjectSelection();
            return true;
        }
        
        console.log('选中的对象不是可删除的添加对象');
        return false;
    }
    
    disposeObject(obj) {
        if (obj instanceof THREE.Group) {
            obj.children.forEach(child => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) child.material.dispose();
            });
        } else {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) obj.material.dispose();
        }
    }
    
    updatePreviewHandle(size, thickness, type, rotationX = 0, rotationY = 0, rotationZ = 0) {
        if (this.previewHandleMesh) {
            this.wheelGroup.remove(this.previewHandleMesh);
            if (this.previewHandleMesh instanceof THREE.Group) {
                this.previewHandleMesh.children.forEach(child => {
                    if (child.geometry) child.geometry.dispose();
                    if (child.material) child.material.dispose();
                });
            } else {
                if (this.previewHandleMesh.geometry) this.previewHandleMesh.geometry.dispose();
                if (this.previewHandleMesh.material) this.previewHandleMesh.material.dispose();
            }
        }
        
        let handleGeometry;
        
        switch (type) {
            case 'ear':
                const earCurve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(-size * 0.25, size * 0.35, 0),
                    new THREE.Vector3(-size * 0.35, size * 0.2, 0),
                    new THREE.Vector3(-size * 0.3, 0, 0),
                    new THREE.Vector3(-size * 0.2, -size * 0.15, 0),
                    new THREE.Vector3(0, -size * 0.25, 0),
                    new THREE.Vector3(size * 0.2, -size * 0.15, 0),
                    new THREE.Vector3(size * 0.3, 0, 0),
                    new THREE.Vector3(size * 0.35, size * 0.2, 0),
                    new THREE.Vector3(size * 0.25, size * 0.35, 0)
                ]);
                handleGeometry = new THREE.TubeGeometry(earCurve, 64, thickness, 16, false);
                break;
            case 'loop':
                handleGeometry = new THREE.TorusGeometry(size * 0.5, thickness * 0.8, 32, 64);
                break;
            case 'curved':
                const curve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(-size * 0.6, -size * 0.15, 0),
                    new THREE.Vector3(-size * 0.3, size * 0.1, 0),
                    new THREE.Vector3(0, size * 0.25, 0),
                    new THREE.Vector3(size * 0.3, size * 0.1, 0),
                    new THREE.Vector3(size * 0.6, -size * 0.15, 0)
                ]);
                handleGeometry = new THREE.TubeGeometry(curve, 64, thickness, 16, false);
                break;
            case 'straight':
                handleGeometry = new THREE.CylinderGeometry(thickness, thickness, size * 1.2, 32);
                break;
            case 'knob':
                handleGeometry = new THREE.SphereGeometry(Math.max(thickness * 2, size * 0.3), 32, 16);
                break;
            case 'decorative':
                const decorativeCurve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(-size * 0.4, 0, 0),
                    new THREE.Vector3(-size * 0.2, size * 0.15, 0),
                    new THREE.Vector3(0, size * 0.25, 0),
                    new THREE.Vector3(size * 0.2, size * 0.15, 0),
                    new THREE.Vector3(size * 0.4, 0, 0)
                ]);
                handleGeometry = new THREE.TubeGeometry(decorativeCurve, 64, thickness, 16, false);
                break;
            case 'flower':
                const flowerGroup = new THREE.Group();
                for (let i = 0; i < 5; i++) {
                    const petalGeometry = new THREE.SphereGeometry(Math.max(thickness * 2, size * 0.15), 16, 8);
                    const petalMaterial = new THREE.MeshLambertMaterial({
                        color: 0x8B7355,
                        transparent: true,
                        opacity: 0.5
                    });
                    const petal = new THREE.Mesh(petalGeometry, petalMaterial);
                    const angle = (i / 5) * Math.PI * 2;
                    petal.position.set(Math.cos(angle) * size * 0.3, Math.sin(angle) * size * 0.3, 0);
                    flowerGroup.add(petal);
                }
                flowerGroup.rotation.x = THREE.MathUtils.degToRad(rotationX);
                flowerGroup.rotation.y = THREE.MathUtils.degToRad(rotationY);
                flowerGroup.rotation.z = THREE.MathUtils.degToRad(rotationZ);
                flowerGroup.position.set(2.5, 1.18, 0);
                
                this.previewHandleMesh = flowerGroup;
                break;
            case 'spiral':
                const spiralPoints = [];
                for (let i = 0; i < 100; i++) {
                    const t = i / 100;
                    const angle = t * Math.PI * 4;
                    const radius = size * 0.3 * (1 - t * 0.5);
                    spiralPoints.push(new THREE.Vector3(
                        Math.cos(angle) * radius,
                        t * size * 0.6 - size * 0.3,
                        Math.sin(angle) * radius
                    ));
                }
                const spiralCurve = new THREE.CatmullRomCurve3(spiralPoints);
                handleGeometry = new THREE.TubeGeometry(spiralCurve, 100, thickness, 8, false);
                break;
            case 'doubleLoop':
                const doubleLoopGroup = new THREE.Group();
                const loop1Geometry = new THREE.TorusGeometry(size * 0.3, thickness * 0.8, 16, 32);
                const loop1Material = new THREE.MeshLambertMaterial({
                    color: 0x8B7355,
                    transparent: true,
                    opacity: 0.5
                });
                const loop1 = new THREE.Mesh(loop1Geometry, loop1Material);
                loop1.position.set(-size * 0.3, 0, 0);
                doubleLoopGroup.add(loop1);
                
                const loop2Geometry = new THREE.TorusGeometry(size * 0.3, thickness * 0.8, 16, 32);
                const loop2Material = new THREE.MeshLambertMaterial({
                    color: 0x8B7355,
                    transparent: true,
                    opacity: 0.5
                });
                const loop2 = new THREE.Mesh(loop2Geometry, loop2Material);
                loop2.position.set(size * 0.3, 0, 0);
                doubleLoopGroup.add(loop2);
                
                doubleLoopGroup.rotation.x = THREE.MathUtils.degToRad(rotationX);
                doubleLoopGroup.rotation.y = THREE.MathUtils.degToRad(rotationY);
                doubleLoopGroup.rotation.z = THREE.MathUtils.degToRad(rotationZ);
                doubleLoopGroup.position.set(2.5, 1.18, 0);
                
                this.previewHandleMesh = doubleLoopGroup;
                break;
            case 'twisted':
                const twistedPoints = [];
                for (let i = 0; i < 50; i++) {
                    const t = i / 50;
                    const angle = t * Math.PI * 2;
                    twistedPoints.push(new THREE.Vector3(
                        Math.cos(angle) * size * 0.2,
                        t * size * 0.6 - size * 0.3,
                        Math.sin(angle) * size * 0.2
                    ));
                }
                const twistedCurve = new THREE.CatmullRomCurve3(twistedPoints);
                handleGeometry = new THREE.TubeGeometry(twistedCurve, 50, thickness, 8, false);
                break;
            default:
                handleGeometry = new THREE.TorusGeometry(size * 0.5, thickness * 0.8, 32, 64);
                break;
        }
        
        if (handleGeometry) {
            const previewMaterial = new THREE.MeshLambertMaterial({
                color: 0x8B7355,
                transparent: true,
                opacity: 0.5
            });
            
            this.previewHandleMesh = new THREE.Mesh(handleGeometry, previewMaterial);
        }
        
        if (this.previewHandleMesh) {
            this.previewHandleMesh.rotation.x = THREE.MathUtils.degToRad(rotationX);
            this.previewHandleMesh.rotation.y = THREE.MathUtils.degToRad(rotationY);
            this.previewHandleMesh.rotation.z = THREE.MathUtils.degToRad(rotationZ);
            
            this.previewHandleMesh.position.set(2.5, 1.18, 0);
            
            this.wheelGroup.add(this.previewHandleMesh);
        }
    }

    // decoration preview is essentially same as handle preview but kept separately
    updatePreviewDecoration(size, thickness, type, rotationX = 0, rotationY = 0, rotationZ = 0) {
        // mirror updatePreviewHandle logic but use decoration arrays
        if (this.previewDecorationMesh) {
            this.wheelGroup.remove(this.previewDecorationMesh);
            if (this.previewDecorationMesh instanceof THREE.Group) {
                this.previewDecorationMesh.children.forEach(child => {
                    if (child.geometry) child.geometry.dispose();
                    if (child.material) child.material.dispose();
                });
            } else {
                if (this.previewDecorationMesh.geometry) this.previewDecorationMesh.geometry.dispose();
                if (this.previewDecorationMesh.material) this.previewDecorationMesh.material.dispose();
            }
        }
        // reuse handle building code (could be refactored) – simply call updatePreviewHandle
        this.updatePreviewHandle(size, thickness, type, rotationX, rotationY, rotationZ);
        // copy result into decoration preview reference so it isn't overwritten by handle changes
        this.previewDecorationMesh = this.previewHandleMesh;
        this.previewHandleMesh = null;
    }

    removePreviewDecoration() {
        if (this.previewDecorationMesh) {
            this.wheelGroup.remove(this.previewDecorationMesh);
            if (this.previewDecorationMesh instanceof THREE.Group) {
                this.previewDecorationMesh.children.forEach(child => {
                    if (child.geometry) child.geometry.dispose();
                    if (child.material) child.material.dispose();
                });
            } else {
                if (this.previewDecorationMesh.geometry) this.previewDecorationMesh.geometry.dispose();
                if (this.previewDecorationMesh.material) this.previewDecorationMesh.material.dispose();
            }
            this.previewDecorationMesh = null;
        }
    }

    addNewDecoration(size, thickness, type, rotationX = 0, rotationY = 0, rotationZ = 0) {
        this.hasUserModifiedPottery = true; // 用户已制作，启动转盘时不应重置
        // reuse addNewHandle functionality, but push into decorationMeshes array
        this.addNewHandle(size, thickness, type, rotationX, rotationY, rotationZ);
        const last = this.handles.pop();
        if (last) {
            last.userData.isDecoration = true;
            this.decorationMeshes.push(last);
            // last is already selected by addNewHandle call
            console.log('添加了装饰:', type, '大小:', size, '粗细:', thickness);
        }
    }

    undoLastAddedDecoration() {
        if (!this.decorationMeshes || this.decorationMeshes.length === 0) {
            console.log('没有可撤销的装饰');
            return false;
        }
        const last = this.decorationMeshes.pop();
        this.wheelGroup.remove(last);
        if (last instanceof THREE.Group) {
            last.children.forEach(c => {
                if (c.geometry) c.geometry.dispose();
                if (c.material) c.material.dispose();
            });
        } else {
            if (last.geometry) last.geometry.dispose();
            if (last.material) last.material.dispose();
        }
        console.log('撤销了最后添加的装饰');
        return true;
    }

    deleteSelectedDecoration(decorationMesh) {
        if (!this.decorationMeshes || this.decorationMeshes.length === 0) {
            console.log('没有可删除的装饰');
            return false;
        }
        if (!decorationMesh) {
            decorationMesh = this.decorationMeshes[this.decorationMeshes.length - 1];
        }
        const idx = this.decorationMeshes.indexOf(decorationMesh);
        if (idx === -1) return false;
        this.decorationMeshes.splice(idx, 1);
        this.wheelGroup.remove(decorationMesh);
        if (decorationMesh instanceof THREE.Group) {
            decorationMesh.children.forEach(c => {
                if (c.geometry) c.geometry.dispose();
                if (c.material) c.material.dispose();
            });
        } else {
            if (decorationMesh.geometry) decorationMesh.geometry.dispose();
            if (decorationMesh.material) decorationMesh.material.dispose();
        }
        console.log('删除了装饰');
        return true;
    }
    
    removePreviewHandle() {
        if (this.previewHandleMesh) {
            this.wheelGroup.remove(this.previewHandleMesh);
            if (this.previewHandleMesh instanceof THREE.Group) {
                this.previewHandleMesh.children.forEach(child => {
                    if (child.geometry) child.geometry.dispose();
                    if (child.material) child.material.dispose();
                });
            } else {
                if (this.previewHandleMesh.geometry) this.previewHandleMesh.geometry.dispose();
                if (this.previewHandleMesh.material) this.previewHandleMesh.material.dispose();
            }
            this.previewHandleMesh = null;
        }
    }
    
    addNewHandle(size, thickness, type, rotationX = 0, rotationY = 0, rotationZ = 0) {
        this.hasUserModifiedPottery = true; // 用户已制作，启动转盘时不应重置
        // 自动停止转盘，避免装饰跟着旋转
        if (this.wheelRotating) {
            this.wheelRotating = false;
            const btn = document.getElementById('wheelToggleBtn');
            if (btn) btn.innerHTML = '🎡 启动转盘';
        }
        
        let handleGeometry;
        
        switch (type) {
            case 'ear':
                const earCurve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(-size * 0.25, size * 0.35, 0),
                    new THREE.Vector3(-size * 0.35, size * 0.2, 0),
                    new THREE.Vector3(-size * 0.3, 0, 0),
                    new THREE.Vector3(-size * 0.2, -size * 0.15, 0),
                    new THREE.Vector3(0, -size * 0.25, 0),
                    new THREE.Vector3(size * 0.2, -size * 0.15, 0),
                    new THREE.Vector3(size * 0.3, 0, 0),
                    new THREE.Vector3(size * 0.35, size * 0.2, 0),
                    new THREE.Vector3(size * 0.25, size * 0.35, 0)
                ]);
                handleGeometry = new THREE.TubeGeometry(earCurve, 64, thickness, 16, false);
                break;
            case 'loop':
                handleGeometry = new THREE.TorusGeometry(size * 0.5, thickness * 0.8, 32, 64);
                break;
            case 'curved':
                const curve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(-size * 0.6, -size * 0.15, 0),
                    new THREE.Vector3(-size * 0.3, size * 0.1, 0),
                    new THREE.Vector3(0, size * 0.25, 0),
                    new THREE.Vector3(size * 0.3, size * 0.1, 0),
                    new THREE.Vector3(size * 0.6, -size * 0.15, 0)
                ]);
                handleGeometry = new THREE.TubeGeometry(curve, 64, thickness, 16, false);
                break;
            case 'straight':
                handleGeometry = new THREE.CylinderGeometry(thickness, thickness, size * 1.2, 32);
                break;
            case 'knob':
                handleGeometry = new THREE.SphereGeometry(size * 0.3, 32, 16);
                break;
            case 'decorative':
                const decorativeCurve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(-size * 0.4, 0, 0),
                    new THREE.Vector3(-size * 0.2, size * 0.15, 0),
                    new THREE.Vector3(0, size * 0.25, 0),
                    new THREE.Vector3(size * 0.2, size * 0.15, 0),
                    new THREE.Vector3(size * 0.4, 0, 0)
                ]);
                handleGeometry = new THREE.TubeGeometry(decorativeCurve, 64, thickness, 16, false);
                break;
            case 'flower':
                const flowerGroup = new THREE.Group();
                for (let i = 0; i < 5; i++) {
                    const petalGeometry = new THREE.SphereGeometry(Math.max(thickness * 2, size * 0.15), 16, 8);
                    // 为花瓣几何体创建顶点颜色属性
                    const petalVertexCount = petalGeometry.attributes.position.count;
                    const petalVertexColors = new Float32Array(petalVertexCount * 3);
                    for (let j = 0; j < petalVertexCount; j++) {
                        petalVertexColors[j * 3] = 1.0;
                        petalVertexColors[j * 3 + 1] = 1.0;
                        petalVertexColors[j * 3 + 2] = 1.0;
                    }
                    petalGeometry.setAttribute('color', new THREE.BufferAttribute(petalVertexColors, 3));
                    
                    const petalMaterial = new THREE.MeshPhysicalMaterial({
                        color: this.baseClayColor,
                        roughness: 0.35,
                        metalness: 0.0,
                        clearcoat: 0.9,
                        clearcoatRoughness: 0.25,
                        reflectivity: 0.6,
                        side: THREE.DoubleSide,
                        vertexColors: true
                    });
                    const petal = new THREE.Mesh(petalGeometry, petalMaterial);
                    const angle = (i / 5) * Math.PI * 2;
                    petal.position.set(Math.cos(angle) * size * 0.3, Math.sin(angle) * size * 0.3, 0);
                    flowerGroup.add(petal);
                }
                flowerGroup.rotation.x = THREE.MathUtils.degToRad(rotationX);
                flowerGroup.rotation.y = THREE.MathUtils.degToRad(rotationY);
                flowerGroup.rotation.z = THREE.MathUtils.degToRad(rotationZ);
                flowerGroup.position.set(2.5, 1.18, 0);
                flowerGroup.castShadow = true;
                flowerGroup.receiveShadow = true;
                this.wheelGroup.add(flowerGroup);
                this.handles.push(flowerGroup);
                // select and update UI
                this.clearObjectSelection();
                this.setObjectSelection(flowerGroup);
                this.selectedObject = flowerGroup;
                this.updateSelectedObjectUI();
                if (this.operationMode === 'rotate') this.createRotationGizmo();
                if (this.operationMode === 'translate') this.createTranslationGizmo();
                console.log('添加了花朵形把手，大小:', size, '粗细:', thickness);
                return;
            case 'spiral':
                const spiralPoints = [];
                for (let i = 0; i < 100; i++) {
                    const t = i / 100;
                    const angle = t * Math.PI * 4;
                    const radius = size * 0.3 * (1 - t * 0.5);
                    spiralPoints.push(new THREE.Vector3(
                        Math.cos(angle) * radius,
                        t * size * 0.6 - size * 0.3,
                        Math.sin(angle) * radius
                    ));
                }
                const spiralCurve = new THREE.CatmullRomCurve3(spiralPoints);
                handleGeometry = new THREE.TubeGeometry(spiralCurve, 100, thickness, 8, false);
                break;
            case 'doubleLoop':
                const doubleLoopGroup = new THREE.Group();
                const loop1Geometry = new THREE.TorusGeometry(size * 0.3, thickness * 0.8, 16, 32);
                // 为loop1几何体创建顶点颜色属性
                const loop1VertexCount = loop1Geometry.attributes.position.count;
                const loop1VertexColors = new Float32Array(loop1VertexCount * 3);
                for (let i = 0; i < loop1VertexCount; i++) {
                    loop1VertexColors[i * 3] = 1.0;
                    loop1VertexColors[i * 3 + 1] = 1.0;
                    loop1VertexColors[i * 3 + 2] = 1.0;
                }
                loop1Geometry.setAttribute('color', new THREE.BufferAttribute(loop1VertexColors, 3));
                
                const loop1Material = new THREE.MeshPhysicalMaterial({
                    color: this.baseClayColor,
                    roughness: 0.35,
                    metalness: 0.0,
                    clearcoat: 0.9,
                    clearcoatRoughness: 0.25,
                    reflectivity: 0.6,
                    side: THREE.DoubleSide,
                    vertexColors: true
                });
                const loop1 = new THREE.Mesh(loop1Geometry, loop1Material);
                loop1.position.set(-size * 0.3, 0, 0);
                doubleLoopGroup.add(loop1);
                
                const loop2Geometry = new THREE.TorusGeometry(size * 0.3, thickness * 0.8, 16, 32);
                // 为loop2几何体创建顶点颜色属性
                const loop2VertexCount = loop2Geometry.attributes.position.count;
                const loop2VertexColors = new Float32Array(loop2VertexCount * 3);
                for (let i = 0; i < loop2VertexCount; i++) {
                    loop2VertexColors[i * 3] = 1.0;
                    loop2VertexColors[i * 3 + 1] = 1.0;
                    loop2VertexColors[i * 3 + 2] = 1.0;
                }
                loop2Geometry.setAttribute('color', new THREE.BufferAttribute(loop2VertexColors, 3));
                
                const loop2Material = new THREE.MeshPhysicalMaterial({
                    color: this.baseClayColor,
                    roughness: 0.35,
                    metalness: 0.0,
                    clearcoat: 0.9,
                    clearcoatRoughness: 0.25,
                    reflectivity: 0.6,
                    side: THREE.DoubleSide,
                    vertexColors: true
                });
                const loop2 = new THREE.Mesh(loop2Geometry, loop2Material);
                loop2.position.set(size * 0.3, 0, 0);
                doubleLoopGroup.add(loop2);
                
                doubleLoopGroup.rotation.x = THREE.MathUtils.degToRad(rotationX);
                doubleLoopGroup.rotation.y = THREE.MathUtils.degToRad(rotationY);
                doubleLoopGroup.rotation.z = THREE.MathUtils.degToRad(rotationZ);
                doubleLoopGroup.position.set(2.5, 1.18, 0);
                doubleLoopGroup.castShadow = true;
                doubleLoopGroup.receiveShadow = true;
                this.wheelGroup.add(doubleLoopGroup);
                this.handles.push(doubleLoopGroup);
                console.log('添加了双环把手');
                return;
            case 'twisted':
                const twistedPoints = [];
                for (let i = 0; i < 50; i++) {
                    const t = i / 50;
                    const angle = t * Math.PI * 2;
                    twistedPoints.push(new THREE.Vector3(
                        Math.cos(angle) * size * 0.2,
                        t * size * 0.6 - size * 0.3,
                        Math.sin(angle) * size * 0.2
                    ));
                }
                const twistedCurve = new THREE.CatmullRomCurve3(twistedPoints);
                handleGeometry = new THREE.TubeGeometry(twistedCurve, 50, thickness, 8, false);
                break;
            default:
                handleGeometry = new THREE.TorusGeometry(size * 0.5, thickness * 0.8, 32, 64);
                break;
        }
        
        if (handleGeometry) {
            // 为几何体创建顶点颜色属性
            const vertexCount = handleGeometry.attributes.position.count;
            const vertexColorsArray = new Float32Array(vertexCount * 3);
            for (let i = 0; i < vertexCount; i++) {
                vertexColorsArray[i * 3] = 1.0;     // R
                vertexColorsArray[i * 3 + 1] = 1.0; // G
                vertexColorsArray[i * 3 + 2] = 1.0; // B
            }
            handleGeometry.setAttribute('color', new THREE.BufferAttribute(vertexColorsArray, 3));
            
            const handleMaterial = new THREE.MeshPhysicalMaterial({
                color: this.baseClayColor,
                roughness: 0.35,
                metalness: 0.0,
                clearcoat: 0.9,
                clearcoatRoughness: 0.25,
                reflectivity: 0.6,
                side: THREE.DoubleSide,
                vertexColors: true
            });
            
            const handleMesh = new THREE.Mesh(handleGeometry, handleMaterial);
            handleMesh.userData.isHandle = true;
            handleMesh.rotation.x = THREE.MathUtils.degToRad(rotationX);
            handleMesh.rotation.y = THREE.MathUtils.degToRad(rotationY);
            handleMesh.rotation.z = THREE.MathUtils.degToRad(rotationZ);
            
            handleMesh.position.set(2.5, 1.18, 0);
            handleMesh.castShadow = true;
            handleMesh.receiveShadow = true;
            
            this.wheelGroup.add(handleMesh);
            this.handles.push(handleMesh);
            
            // 自动选中新把手
            this.clearObjectSelection();
            this.setObjectSelection(handleMesh);
            this.selectedObject = handleMesh;
            this.updateSelectedObjectUI();
            if (this.operationMode === 'rotate') this.createRotationGizmo();
            if (this.operationMode === 'translate') this.createTranslationGizmo();
            // do not move camera target: wheel should remain at world center
            
            console.log('添加了把手:', type, '大小:', size, '粗细:', thickness);
        }
    }
    
    undoLastAddedHandle() {
        if (!this.handles || this.handles.length === 0) {
            console.log('没有可撤销的把手');
            return false;
        }
        
        const lastHandle = this.handles.pop();
        this.wheelGroup.remove(lastHandle);
        if (lastHandle instanceof THREE.Group) {
            lastHandle.children.forEach(child => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) child.material.dispose();
            });
        } else {
            if (lastHandle.geometry) lastHandle.geometry.dispose();
            if (lastHandle.material) lastHandle.material.dispose();
        }
        
        console.log('撤销了最后添加的把手');
        return true;
    }
    
    deleteSelectedHandle(handleMesh) {
        if (!this.handles || this.handles.length === 0) {
            console.log('没有可删除的把手');
            return false;
        }
        
        if (!handleMesh) {
            handleMesh = this.handles[this.handles.length - 1];
        }
        
        const index = this.handles.indexOf(handleMesh);
        if (index > -1) {
            this.handles.splice(index, 1);
        }
        
        this.wheelGroup.remove(handleMesh);
        if (handleMesh instanceof THREE.Group) {
            handleMesh.children.forEach(child => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) child.material.dispose();
            });
        } else {
            if (handleMesh.geometry) handleMesh.geometry.dispose();
            if (handleMesh.material) handleMesh.material.dispose();
        }
        
        console.log('删除了把手');
        return true;
    }
    
    // 将陶土重置为完美的标准球体
    resetClayToSphere() {
        if (!this.clayMesh || !this.vertices) return;
        
        console.log('将陶土重置为完美球体...');
        
        const radius = this.originalClaySize;
        const positionAttribute = this.clayGeometry.attributes.position;
        const vertexCount = positionAttribute.count;
        
        // Three.js SphereGeometry 顶点排列：widthSegments=128, heightSegments=64
        // 顶点数 = (widthSegments + 1) * (heightSegments + 1) = 129 * 65 = 8385
        const widthSegments = 128;
        const heightSegments = 64;
        const verticesPerRow = widthSegments + 1; // 129
        
        // 使用球面坐标系创建完美的球体顶点
        for (let i = 0; i < vertexCount; i++) {
            // 计算当前顶点所在的行和列
            const row = Math.floor(i / verticesPerRow);
            const col = i % verticesPerRow;
            
            // 计算球面坐标
            const theta = (col / widthSegments) * Math.PI * 2; // 水平角度 0 到 2π
            const phi = (row / heightSegments) * Math.PI; // 垂直角度 0 到 π
            
            // 球面坐标转换为笛卡尔坐标
            const x = radius * Math.sin(phi) * Math.cos(theta);
            const y = radius * Math.cos(phi);
            const z = radius * Math.sin(phi) * Math.sin(theta);
            
            // 直接设置顶点位置
            this.vertices[i].set(x, y, z);
            positionAttribute.setXYZ(i, x, y, z);
        }
        
        // 更新几何体
        positionAttribute.needsUpdate = true;
        this.clayGeometry.computeVertexNormals();
        
        // 重置原始位置
        for (let i = 0; i < this.vertices.length; i++) {
            this.originalPositions[i].copy(this.vertices[i]);
        }
        
        console.log('陶土已重置为完美球体');
    }
    
    // 平滑泥料 - 使用拉普拉斯平滑（球面专用；非球体委托给保形平滑）
    smoothClay() {
        if (!this.clayMesh || !this.vertices) return;

        if (!this._isSphereGrid()) {
            this.smoothClayShapePreserving();
            return;
        }

        console.log('开始平滑泥料...');
        
        const positionAttribute = this.clayGeometry.attributes.position;
        const vertexCount = this.vertices.length;
        
        // Three.js SphereGeometry 顶点排列
        const widthSegments = 128;
        const heightSegments = 64;
        const verticesPerRow = widthSegments + 1; // 129
        const totalRows = heightSegments + 1; // 65
        
        // 创建临时数组存储平滑后的位置
        const smoothedPositions = [];
        for (let i = 0; i < vertexCount; i++) {
            smoothedPositions.push(new THREE.Vector3());
        }
        
        // 多次迭代平滑
        const iterations = 2;
        const lambda = 0.2; // 平滑因子（较小的值保持形状更好）
        
        for (let iter = 0; iter < iterations; iter++) {
            // 对每个顶点应用拉普拉斯平滑
            for (let i = 0; i < vertexCount; i++) {
                const vertex = this.vertices[i];
                
                // 计算当前顶点的行列位置
                const row = Math.floor(i / verticesPerRow);
                const col = i % verticesPerRow;
                
                // 计算邻居平均位置
                const avgPos = new THREE.Vector3();
                let neighborCount = 0;
                
                // 遍历周围的邻居（上下左右及对角线）
                for (let dr = -1; dr <= 1; dr++) {
                    for (let dc = -1; dc <= 1; dc++) {
                        if (dr === 0 && dc === 0) continue; // 跳过自己
                        
                        const newRow = row + dr;
                        let newCol = col + dc;
                        
                        // 检查行边界
                        if (newRow < 0 || newRow >= totalRows) continue;
                        
                        // 处理列的环绕（球体左右边缘连接）
                        if (newCol < 0) newCol = widthSegments;
                        if (newCol > widthSegments) newCol = 0;
                        
                        const neighborIndex = newRow * verticesPerRow + newCol;
                        if (neighborIndex >= 0 && neighborIndex < vertexCount) {
                            avgPos.add(this.vertices[neighborIndex]);
                            neighborCount++;
                        }
                    }
                }
                
                if (neighborCount > 0) {
                    avgPos.divideScalar(neighborCount);
                    
                    // 插值到平均位置
                    smoothedPositions[i].lerpVectors(vertex, avgPos, lambda);
                } else {
                    smoothedPositions[i].copy(vertex);
                }
            }
            
            // 应用平滑结果
            for (let i = 0; i < vertexCount; i++) {
                this.vertices[i].copy(smoothedPositions[i]);
            }
        }
        
        // 同步球体边缘顶点
        this.syncSphereEdges();
        
        // 同步顶部和底部极点
        this.syncSpherePoles();
        
        // 更新几何体
        for (let i = 0; i < vertexCount; i++) {
            positionAttribute.setXYZ(i, this.vertices[i].x, this.vertices[i].y, this.vertices[i].z);
        }
        positionAttribute.needsUpdate = true;
        this.clayGeometry.computeVertexNormals();
        
        console.log('泥料平滑完成');
    }

    // 保形平滑：用几何体真实的顶点邻接关系做拉普拉斯平滑，
    // 不依赖 129×65 球面网格假设，因此球体/方块/圆柱/碗等任何形状都适用。
    // 只把表面磨圆顺，不改变整体轮廓（不同于 resetClayToSphere 会强行变球）。
    smoothClayShapePreserving() {
        if (!this.clayMesh || !this.vertices || !this.clayGeometry) return;

        const geometry = this.clayGeometry;
        const index = geometry.getIndex();
        const vertexCount = this.vertices.length;

        // 由 index 构建邻接表（内置几何体都是 indexed；非 indexed 则按面每3顶点相连）
        const neighbors = new Array(vertexCount);
        for (let i = 0; i < vertexCount; i++) neighbors[i] = new Set();

        function link(a, b) {
            if (a === b) return;
            neighbors[a].add(b);
            neighbors[b].add(a);
        }

        if (index) {
            const idx = index.array;
            for (let i = 0; i < idx.length; i += 3) {
                link(idx[i], idx[i + 1]);
                link(idx[i + 1], idx[i + 2]);
                link(idx[i + 2], idx[i]);
            }
        } else {
            // 非索引几何体：每三个连续顶点构成一个面
            for (let i = 0; i + 2 < vertexCount; i += 3) {
                link(i, i + 1);
                link(i + 1, i + 2);
                link(i + 2, i);
            }
        }

        // Taubin λ|μ 平滑：λ 步把顶点拉向邻居平均（磨掉高频毛刺），
        // μ 步用负系数反向推回（抵消体积收缩）。两步合用能磨平表面又保住整体轮廓，
        // 比普通拉普拉斯更保形——不会把立方体的棱角、碗的口沿收缩掉。
        const LAMBDA = 0.35;   // 收缩步
        const MU = -0.38;      // 膨胀步（|μ| 略大于 λ 以补偿收缩）
        const iterations = 5;
        const smoothed = [];
        for (let i = 0; i < vertexCount; i++) smoothed.push(new THREE.Vector3());

        function laplacianStep(factor) {
            for (let i = 0; i < vertexCount; i++) {
                const ns = neighbors[i];
                if (ns.size === 0) {
                    smoothed[i].copy(this.vertices[i]);
                    continue;
                }
                const avg = new THREE.Vector3();
                ns.forEach(function (j) { avg.add(this.vertices[j]); }, this);
                avg.divideScalar(ns.size);
                smoothed[i].copy(this.vertices[i]).lerp(avg, factor);
            }
            for (let i = 0; i < vertexCount; i++) this.vertices[i].copy(smoothed[i]);
        }

        for (let iter = 0; iter < iterations; iter++) {
            laplacianStep.call(this, LAMBDA);
            laplacianStep.call(this, MU);
        }

        // 写回几何体
        const positionAttribute = geometry.attributes.position;
        for (let i = 0; i < vertexCount; i++) {
            positionAttribute.setXYZ(i, this.vertices[i].x, this.vertices[i].y, this.vertices[i].z);
        }
        positionAttribute.needsUpdate = true;
        geometry.computeVertexNormals();
        console.log('保形平滑完成（顶点数', vertexCount, '）');
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        if (this.wheelRotating && this.wheelGroup) {
            this.wheelGroup.rotation.y += this.wheelRotationSpeed;
        }
        
        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
        }
    }
    
    selectObjectAtMouse(event) {
        // 检查是否有添加面板正在显示
        const addClayPanel = document.getElementById('addClayPanel');
        const addHandlePanel = document.getElementById('addHandlePanel');
        const addDecorationPanel = document.getElementById('addDecorationPanel');
        
        // 检查面板是否可见
        let isAddPanelVisible = false;
        
        if (addClayPanel) {
            const clayPanelStyle = window.getComputedStyle(addClayPanel);
            isAddPanelVisible = clayPanelStyle.display !== 'none';
            console.log('addClayPanel visible:', isAddPanelVisible);
        }
        
        if (!isAddPanelVisible && addHandlePanel) {
            const handlePanelStyle = window.getComputedStyle(addHandlePanel);
            isAddPanelVisible = handlePanelStyle.display !== 'none';
            console.log('addHandlePanel visible:', isAddPanelVisible);
        }
        
        if (!isAddPanelVisible && addDecorationPanel) {
            const decorationPanelStyle = window.getComputedStyle(addDecorationPanel);
            isAddPanelVisible = decorationPanelStyle.display !== 'none';
            console.log('addDecorationPanel visible:', isAddPanelVisible);
        }
        
        console.log('isAddPanelVisible:', isAddPanelVisible);
        
        const rect = this.canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.camera);
        
        const allObjects = [];
        
        // 当添加面板显示时，不添加原始泥料到选择列表
        if (this.clayMesh && !isAddPanelVisible) {
            allObjects.push(this.clayMesh);
            console.log('Added clayMesh to selection list');
        } else if (this.clayMesh && isAddPanelVisible) {
            console.log('Skipped clayMesh from selection list (add panel visible)');
        }
        
        if (this.newClayMeshes && this.newClayMeshes.length > 0) {
            this.newClayMeshes.forEach(mesh => {
                allObjects.push(mesh);
            });
            console.log('Added', this.newClayMeshes.length, 'newClayMeshes to selection list');
        }
        
        if (this.handles && this.handles.length > 0) {
            this.handles.forEach(handle => {
                allObjects.push(handle);
            });
            console.log('Added', this.handles.length, 'handles to selection list');
        }
        
        console.log('Total objects in selection list:', allObjects.length);
        
        const intersects = raycaster.intersectObjects(allObjects, true);
        
        if (intersects.length > 0) {
            let clickedObject = intersects[0].object;
            
            // 查找实际的装饰对象（如果点击的是子对象）
            while (clickedObject.parent) {
                // 检查是否是装饰对象
                if (this.handles && this.handles.includes(clickedObject)) {
                    break;
                }
                // 检查是否是泥料对象
                if (this.newClayMeshes && this.newClayMeshes.includes(clickedObject)) {
                    break;
                }
                // 检查是否是原始泥料
                if (clickedObject === this.clayMesh) {
                    break;
                }
                clickedObject = clickedObject.parent;
            }
            
            this.clearObjectSelection();
            
            if (clickedObject === this.clayMesh) {
                this.setObjectSelection(clickedObject);
                this.selectedObject = clickedObject;
                this.updateSelectedObjectUI();
                this.emit('selection:changed', { object: clickedObject, type: '原始泥料', details: '位置：转盘中心' });
                
                this.removeRotationGizmo();
                
                console.log('选中原始泥料');
                return;
            }
            
            if (this.newClayMeshes && this.newClayMeshes.includes(clickedObject)) {
                this.setObjectSelection(clickedObject);
                this.selectedObject = clickedObject;
                this.updateSelectedObjectUI();
                this.emit('selection:changed', { object: clickedObject, type: '泥料', details: '位置：转盘右侧' });
                
                if (this.operationMode === 'rotate') {
                    this.createRotationGizmo();
                } else {
                    this.removeRotationGizmo();
                }
                
                console.log('选中泥料');
                return;
            }
            
            if (this.handles && this.handles.includes(clickedObject)) {
                this.setObjectSelection(clickedObject);
                this.selectedObject = clickedObject;
                this.updateSelectedObjectUI();
                this.emit('selection:changed', { object: clickedObject, type: '把手', details: '位置：转盘右侧' });
                
                if (this.operationMode === 'rotate') {
                    this.createRotationGizmo();
                } else {
                    this.removeRotationGizmo();
                }
                
                console.log('选中把手');
                return;
            }
        }
        
        this.clearObjectSelection();
        this.selectedObject = null;
        this.removeRotationGizmo();
        this.updateSelectedObjectUI();
        this.emit('selection:changed', { object: null, type: '', details: '点击场景中的泥料或把手进行选择' });
    }
    
    setObjectSelection(object) {
        if (object.material && object.material.emissive !== undefined) {
            this.previousEmissive = object.material.emissive.clone();
            object.material.emissive.setHex(0x444444);
            object.material.needsUpdate = true;
        }
    }
    
    clearObjectSelection() {
        if (this.selectedObject && this.previousEmissive) {
            if (this.selectedObject.material && this.selectedObject.material.emissive !== undefined) {
                this.selectedObject.material.emissive.copy(this.previousEmissive);
                this.selectedObject.material.needsUpdate = true;
            }
            this.previousEmissive = null;
        }
    }
    
    updateSelectedObjectUI() {
        const sizeValue = document.getElementById('selectedObjectSizeValue');
        const sizeSlider = document.getElementById('selectedObjectSize');
        
        if (!this.selectedObject) {
            if (sizeValue) sizeValue.textContent = '1.0';
            if (sizeSlider) sizeSlider.value = 1.0;
            return;
        }
        
        const currentScale = this.selectedObject.scale.x;
        if (sizeSlider) sizeSlider.value = currentScale;
        if (sizeValue) sizeValue.textContent = currentScale.toFixed(1);

        // 同步位置/旋转/缩放到 UI 的数值输入（若存在）
        try {
            const posX = document.getElementById('posX');
            const posY = document.getElementById('posY');
            const posZ = document.getElementById('posZ');
            const rotX = document.getElementById('rotX');
            const rotY = document.getElementById('rotY');
            const rotZ = document.getElementById('rotZ');
            const scaleX = document.getElementById('scaleX');
            const scaleY = document.getElementById('scaleY');
            const scaleZ = document.getElementById('scaleZ');

            if (posX) posX.value = this.selectedObject.position.x.toFixed(3);
            if (posY) posY.value = this.selectedObject.position.y.toFixed(3);
            if (posZ) posZ.value = this.selectedObject.position.z.toFixed(3);

            // 将弧度转为度显示
            if (rotX) rotX.value = (this.selectedObject.rotation.x * 180 / Math.PI).toFixed(1);
            if (rotY) rotY.value = (this.selectedObject.rotation.y * 180 / Math.PI).toFixed(1);
            if (rotZ) rotZ.value = (this.selectedObject.rotation.z * 180 / Math.PI).toFixed(1);

            if (scaleX) scaleX.value = this.selectedObject.scale.x.toFixed(3);
            if (scaleY) scaleY.value = this.selectedObject.scale.y.toFixed(3);
            if (scaleZ) scaleZ.value = this.selectedObject.scale.z.toFixed(3);
        } catch (e) {
            // UI 可能不存在于某些页面变体，静默失败
            console.warn('updateSelectedObjectUI: transform inputs not available', e);
        }

        // make sure gizmos follow object
        if (this.rotationGizmo) {
            const p = new THREE.Vector3();
            this.selectedObject.getWorldPosition(p);
            this.rotationGizmo.position.copy(p);
        }
        if (this.translationGizmo) {
            const p = new THREE.Vector3();
            this.selectedObject.getWorldPosition(p);
            this.translationGizmo.position.copy(p);
        }
        if (this.scaleGizmo) {
            const p = new THREE.Vector3();
            this.selectedObject.getWorldPosition(p);
            this.scaleGizmo.position.copy(p);
        }
    }
    
    updateSelectedObjectSize(size) {
        if (!this.selectedObject) return;
        
        this.selectedObject.scale.set(size, size, size);
    }
    
    createRotationGizmo() {
        if (!this.selectedObject) return;
        
        this.removeRotationGizmo();
        
        // 获取装饰的世界位置
        const objectWorldPosition = new THREE.Vector3();
        this.selectedObject.getWorldPosition(objectWorldPosition);
        
        const objectScale = this.selectedObject.scale.x;
        const gizmoSize = objectScale * 0.8;
        
        this.rotationGizmo = new THREE.Group();
        this.rotationGizmo.position.copy(objectWorldPosition);
        
        const colors = { x: 0xff0000, y: 0x00ff00, z: 0x0000ff };
        const axes = ['x', 'y', 'z'];
        
        axes.forEach(axis => {
            const ringGeometry = new THREE.TorusGeometry(gizmoSize * 0.8, gizmoSize * 0.05, 32, 64);
            const ringMaterial = new THREE.MeshBasicMaterial({
                color: colors[axis],
                transparent: true,
                opacity: 0.6,
                side: THREE.DoubleSide,
                depthTest: false
            });
            const ring = new THREE.Mesh(ringGeometry, ringMaterial);
            ring.userData = { axis: axis, isGizmo: true };
            ring.renderOrder = 999;
            
            if (axis === 'x') {
                ring.rotation.y = Math.PI / 2;
            } else if (axis === 'y') {
                ring.rotation.x = Math.PI / 2;
            } else if (axis === 'z') {
                ring.rotation.z = 0;
            }
            
            this.rotationGizmo.add(ring);
        });
        
        this.scene.add(this.rotationGizmo);
        
        console.log('创建旋转手柄，位置:', objectWorldPosition);
    }
    
    removeRotationGizmo() {
        if (this.rotationGizmo) {
            this.scene.remove(this.rotationGizmo);
            this.rotationGizmo.children.forEach(child => {
                child.geometry.dispose();
                child.material.dispose();
            });
            this.rotationGizmo = null;
        }
    }
    
    startRotation(event) {
        const rect = this.canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.camera);
        
        if (this.rotationGizmo) {
            const intersects = raycaster.intersectObjects(this.rotationGizmo.children, true);
            if (intersects.length > 0) {
                this.isRotating = true;
                this.rotationAxis = intersects[0].object.userData.axis;
                
                this.rotationStartRotation = {
                    x: this.selectedObject.rotation.x,
                    y: this.selectedObject.rotation.y,
                    z: this.selectedObject.rotation.z
                };
                
                const planeNormal = new THREE.Vector3();
                if (this.rotationAxis === 'x') {
                    planeNormal.set(1, 0, 0);
                } else if (this.rotationAxis === 'y') {
                    planeNormal.set(0, 1, 0);
                } else if (this.rotationAxis === 'z') {
                    planeNormal.set(0, 0, 1);
                }
                
                // 获取装饰的世界位置
                const objectWorldPosition = new THREE.Vector3();
                this.selectedObject.getWorldPosition(objectWorldPosition);
                
                this.rotationPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(
                    planeNormal,
                    objectWorldPosition
                );
                
                const startPoint = new THREE.Vector3();
                raycaster.ray.intersectPlane(this.rotationPlane, startPoint);
                this.rotationStartPoint = startPoint;
                
                const centerToPoint = startPoint.clone().sub(objectWorldPosition);
                
                let angleX, angleY;
                if (this.rotationAxis === 'x') {
                    angleX = centerToPoint.z;
                    angleY = centerToPoint.y;
                } else if (this.rotationAxis === 'y') {
                    angleX = centerToPoint.z;
                    angleY = centerToPoint.x;
                } else if (this.rotationAxis === 'z') {
                    angleX = centerToPoint.x;
                    angleY = centerToPoint.y;
                }
                
                this.rotationStartAngle = Math.atan2(angleY, angleX);
                
                this.rotationGizmo.children.forEach(child => {
                    if (child.userData.axis === this.rotationAxis) {
                        child.material.opacity = 1.0;
                    } else {
                        child.material.opacity = 0.3;
                    }
                });
                
                console.log('开始旋转，轴:', this.rotationAxis, '起始角度:', this.rotationStartAngle);
            }
        }
    }
    
    handleRotation(event) {
        if (!this.isRotating || !this.selectedObject) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.camera);
        
        const currentPoint = new THREE.Vector3();
        raycaster.ray.intersectPlane(this.rotationPlane, currentPoint);
        
        if (!currentPoint) return;
        
        // 获取装饰的世界位置
        const objectWorldPosition = new THREE.Vector3();
        this.selectedObject.getWorldPosition(objectWorldPosition);
        
        const centerToPoint = currentPoint.clone().sub(objectWorldPosition);
        
        let angleX, angleY;
        if (this.rotationAxis === 'x') {
            angleX = centerToPoint.z;
            angleY = centerToPoint.y;
        } else if (this.rotationAxis === 'y') {
            angleX = centerToPoint.z;
            angleY = centerToPoint.x;
        } else if (this.rotationAxis === 'z') {
            angleX = centerToPoint.x;
            angleY = centerToPoint.y;
        }
        
        const currentAngle = Math.atan2(angleY, angleX);
        const angleDelta = currentAngle - this.rotationStartAngle;
        
        if (this.rotationAxis === 'x') {
            this.selectedObject.rotation.x = this.rotationStartRotation.x + angleDelta;
        } else if (this.rotationAxis === 'y') {
            this.selectedObject.rotation.y = this.rotationStartRotation.y + angleDelta;
        } else if (this.rotationAxis === 'z') {
            this.selectedObject.rotation.z = this.rotationStartRotation.z + angleDelta;
        }
        
        // 更新旋转手柄的位置，确保它始终跟随装饰
        if (this.rotationGizmo) {
            const updatedWorldPosition = new THREE.Vector3();
            this.selectedObject.getWorldPosition(updatedWorldPosition);
            this.rotationGizmo.position.copy(updatedWorldPosition);
        }
        
        this.updateSelectedObjectUI();
    }
    
    endRotation() {
        if (this.isRotating) {
            this.isRotating = false;
            this.rotationAxis = null;
            
            if (this.rotationGizmo) {
                this.rotationGizmo.children.forEach(child => {
                    child.material.opacity = 0.6;
                });
            }
            
            console.log('结束旋转');
        }
    }

    // ---------- 平移 (Translation) ----------
    createTranslationGizmo() {
        if (!this.selectedObject) return;
        this.removeTranslationGizmo();

        const objectWorldPosition = new THREE.Vector3();
        this.selectedObject.getWorldPosition(objectWorldPosition);

        const objectScale = this.selectedObject.scale.x;
        const gizmoSize = objectScale * 0.8;

        this.translationGizmo = new THREE.Group();
        this.translationGizmo.position.copy(objectWorldPosition);

        const axes = [
            { axis: 'x', dir: new THREE.Vector3(1, 0, 0), color: 0xff0000 },
            { axis: 'y', dir: new THREE.Vector3(0, 1, 0), color: 0x00ff00 },
            { axis: 'z', dir: new THREE.Vector3(0, 0, 1), color: 0x0000ff }
        ];

        axes.forEach(({ axis, dir, color }) => {
            // use ArrowHelper for convenience
            const arrow = new THREE.ArrowHelper(dir, new THREE.Vector3(0, 0, 0), gizmoSize, color, gizmoSize * 0.3, gizmoSize * 0.15);
            arrow.userData = { axis: axis, isGizmo: true };
            arrow.cone.material.depthTest = false;
            arrow.line.material.depthTest = false;
            arrow.renderOrder = 999;
            this.translationGizmo.add(arrow);
        });

        this.scene.add(this.translationGizmo);
        console.log('创建平移手柄，位置:', objectWorldPosition);
    }

    removeTranslationGizmo() {
        if (this.translationGizmo) {
            this.scene.remove(this.translationGizmo);
            this.translationGizmo.children.forEach(child => {
                // ArrowHelper is a group, dispose its line and cone
                if (child.line) child.line.geometry.dispose();
                if (child.cone) child.cone.geometry.dispose();
                if (child.line && child.line.material) child.line.material.dispose();
                if (child.cone && child.cone.material) child.cone.material.dispose();
            });
            this.translationGizmo = null;
        }
    }

    startTranslation(event) {
        if (!this.translationGizmo || !this.selectedObject) return;
        const rect = this.canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        const raycaster = new THREE.Raycaster();
        // increase tolerance for line intersections so the arrow shaft is easier to hit
        raycaster.params.Line = raycaster.params.Line || {};
        raycaster.params.Line.threshold = 0.1;
        raycaster.setFromCamera(mouse, this.camera);
        const intersects = raycaster.intersectObjects(this.translationGizmo.children, true);
        if (intersects.length > 0) {
            this.isTranslating = true;
            let obj = intersects[0].object;
            while (obj && obj.userData && obj.userData.axis === undefined) {
                obj = obj.parent;
            }
            this.translationAxis = obj && obj.userData ? obj.userData.axis : null;
            this.translationStartPos.copy(this.selectedObject.position);
            // capture world position for correct movement under parent transforms
            this.selectedObject.getWorldPosition(this.translationStartWorldPos);

            // prepare world axis vector
            const axisVector = new THREE.Vector3();
            if (this.translationAxis === 'x') axisVector.set(1,0,0);
            else if (this.translationAxis === 'y') axisVector.set(0,1,0);
            else if (this.translationAxis === 'z') axisVector.set(0,0,1);
            axisVector.normalize();
            this._tempAxis = axisVector; // store for handle

            // build a plane that faces the camera and passes through the object
            const worldPos = this.selectedObject.getWorldPosition(new THREE.Vector3());
            const camDir = new THREE.Vector3();
            this.camera.getWorldDirection(camDir);
            camDir.negate(); // plane normal points toward camera
            this.translationPlane.setFromNormalAndCoplanarPoint(camDir, worldPos);

            // get initial intersection point on that plane
            raycaster.ray.intersectPlane(this.translationPlane, this.translationPlaneIntersectStart);
            if (!this.translationPlaneIntersectStart) {
                // fallback to object position
                this.translationPlaneIntersectStart = worldPos.clone();
            }

            // record some screen-space helpers in case plane trick fails
            const bbox = new THREE.Box3().setFromObject(this.selectedObject);
            const sizeVec = new THREE.Vector3();
            bbox.getSize(sizeVec);
            const refSize = Math.max(sizeVec.x, sizeVec.y, sizeVec.z, 0.1);
            this.translationReferenceSize = refSize;

            const worldPos2 = worldPos.clone().add(axisVector.clone().multiplyScalar(refSize));
            const screen1 = worldPos.clone().project(this.camera);
            const screen2 = worldPos2.clone().project(this.camera);
            const axisScreen = new THREE.Vector2(screen2.x - screen1.x, screen2.y - screen1.y);
            if (axisScreen.lengthSq() < 1e-6) axisScreen.set(0,1);
            this.translationAxisScreen = axisScreen.normalize();
            this.translationStartMouse = mouse.clone();

            console.log('开始平移, 轴:', this.translationAxis, 'plane normal:', camDir, 'screen axis:', this.translationAxisScreen);
        }
    }

    handleTranslation(event) {
        if (!this.isTranslating || !this.selectedObject) return;
        const rect = this.canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );

        // ray-plane intersection to determine drag vector in camera plane
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.camera);
        const currentIntersect = new THREE.Vector3();
        const hit = raycaster.ray.intersectPlane(this.translationPlane, currentIntersect);

        // compute axis vector in world space
        const axisVector = new THREE.Vector3();
        if (this.translationAxis === 'x') axisVector.set(1, 0, 0);
        else if (this.translationAxis === 'y') axisVector.set(0, 1, 0);
        else if (this.translationAxis === 'z') axisVector.set(0, 0, 1);
        axisVector.normalize();

        // new target world position
        let newWorldPos = new THREE.Vector3();
        if (this.translationAxis === null) {
            // free translation on camera plane
            if (hit) {
                const deltaVec = currentIntersect.clone().sub(this.translationPlaneIntersectStart);
                newWorldPos.copy(this.translationStartWorldPos).add(deltaVec);
            } else {
                newWorldPos.copy(this.translationStartWorldPos);
            }
        } else {
            // compute both plane-based and screen-based deltas
            let move = 0;
            let planeMove = 0;
            if (hit) {
                const deltaVec = currentIntersect.clone().sub(this.translationPlaneIntersectStart);
                planeMove = deltaVec.dot(axisVector);
            }
            const currentDot = mouse.dot(this.translationAxisScreen || new THREE.Vector2(0,1));
            const startDot = this.translationStartMouse.dot(this.translationAxisScreen || new THREE.Vector2(0,1));
            const delta = currentDot - startDot;
            const refSize = this.translationReferenceSize || 1;
            const sensitivity = 3.0;
            const screenMove = delta * sensitivity * refSize;

            const camDir = new THREE.Vector3();
            this.camera.getWorldDirection(camDir);
            const parallelness = Math.abs(camDir.dot(axisVector));
            if (parallelness > 0.9) {
                move = screenMove;
            } else if (Math.abs(planeMove) < 1e-4 && Math.abs(screenMove) > 1e-6) {
                move = screenMove;
            } else {
                move = planeMove;
            }

            newWorldPos.copy(this.translationStartWorldPos).add(axisVector.clone().multiplyScalar(move));
        }

        // convert world position back to local space
        if (this.selectedObject.parent) {
            const local = this.selectedObject.parent.worldToLocal(newWorldPos.clone());
            this.selectedObject.position.copy(local);
        } else {
            this.selectedObject.position.copy(newWorldPos);
        }

        // update gizmo position in world
        if (this.translationGizmo) {
            this.translationGizmo.position.copy(newWorldPos);
        }

        this.updateSelectedObjectUI();
    }

    endTranslation() {
        if (this.isTranslating) {
            this.isTranslating = false;
            this.translationAxis = null;
            console.log('结束平移');
        }
    }

    // ---------- end translation ----------

    // ---------- 缩放 (Scale) ----------
    createScaleGizmo() {
        if (!this.selectedObject) return;
        this.removeScaleGizmo();

        const objectWorldPosition = new THREE.Vector3();
        this.selectedObject.getWorldPosition(objectWorldPosition);

        const bbox = new THREE.Box3().setFromObject(this.selectedObject);
        const size = new THREE.Vector3();
        bbox.getSize(size);
        const refSize = Math.max(size.x, size.y, size.z, 0.1);

        this.scaleGizmo = new THREE.Group();
        this.scaleGizmo.position.copy(objectWorldPosition);

        const axes = [
            { axis: 'x', dir: new THREE.Vector3(1,0,0), color: 0xff0000 },
            { axis: 'y', dir: new THREE.Vector3(0,1,0), color: 0x00ff00 },
            { axis: 'z', dir: new THREE.Vector3(0,0,1), color: 0x0000ff }
        ];

        axes.forEach(({axis, dir, color}) => {
            const geom = new THREE.BoxGeometry(refSize*1.2, refSize*0.15, refSize*0.15);
            if (axis === 'y') geom.rotateZ(Math.PI/2);
            if (axis === 'z') geom.rotateY(Math.PI/2);
            const mat = new THREE.MeshBasicMaterial({color: color, depthTest: false, transparent: true, opacity: 0.9});
            const mesh = new THREE.Mesh(geom, mat);
            mesh.userData = { axis: axis, isGizmo: true };
            mesh.renderOrder = 999;
            this.scaleGizmo.add(mesh);
        });

        const cubeGeom = new THREE.BoxGeometry(refSize*0.2, refSize*0.2, refSize*0.2);
        const cubeMat = new THREE.MeshBasicMaterial({color: 0xcccc66, depthTest: false, transparent: true, opacity: 0.95});
        const centerCube = new THREE.Mesh(cubeGeom, cubeMat);
        centerCube.userData = { axis: 'uniform', isGizmo: true };
        centerCube.renderOrder = 999;
        this.scaleGizmo.add(centerCube);

        this.scene.add(this.scaleGizmo);
        this.scaleReferenceSize = refSize;
        console.log('创建缩放手柄，位置:', objectWorldPosition, '参考尺寸:', refSize);
    }

    removeScaleGizmo() {
        if (this.scaleGizmo) {
            this.scene.remove(this.scaleGizmo);
            this.scaleGizmo.children.forEach(child => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) child.material.dispose();
            });
            this.scaleGizmo = null;
        }
    }

    startScale(event) {
        if (!this.scaleGizmo || !this.selectedObject) return;
        const rect = this.canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.camera);
        const intersects = raycaster.intersectObjects(this.scaleGizmo.children, true);
        if (intersects.length > 0) {
            this.isScaling = true;
            let obj = intersects[0].object;
            while (obj && (!obj.userData || obj.userData.axis === undefined)) obj = obj.parent;
            this.scaleAxis = obj && obj.userData ? obj.userData.axis : null;
            this.scaleStartScale.copy(this.selectedObject.scale);

            // record starting mouse and screen axis for later
            this.scaleStartMouse = mouse.clone();
            const axisVector = new THREE.Vector3();
            if (this.scaleAxis === 'x') axisVector.set(1,0,0);
            else if (this.scaleAxis === 'y') axisVector.set(0,1,0);
            else if (this.scaleAxis === 'z') axisVector.set(0,0,1);
            else axisVector.set(0,1,0);

            const worldPos = this.selectedObject.getWorldPosition(new THREE.Vector3());
            const worldPos2 = worldPos.clone().add(axisVector.clone().multiplyScalar(this.scaleReferenceSize));
            const screen1 = worldPos.clone().project(this.camera);
            const screen2 = worldPos2.clone().project(this.camera);
            const axisScreen = new THREE.Vector2(screen2.x - screen1.x, screen2.y - screen1.y);
            if (axisScreen.lengthSq() < 1e-6) axisScreen.set(0,1);
            this.scaleAxisScreen = axisScreen.normalize();

            console.log('开始缩放, 轴:', this.scaleAxis, 'screen axis:', this.scaleAxisScreen);
        }
    }

    handleScale(event) {
        if (!this.isScaling || !this.selectedObject || !this.scaleAxis) return;
        const rect = this.canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        const currentDot = mouse.dot(this.scaleAxisScreen || new THREE.Vector2(0,1));
        const startDot = this.scaleStartMouse.dot(this.scaleAxisScreen || new THREE.Vector2(0,1));
        const delta = currentDot - startDot;

        const sensitivity = 2.0;
        const scaleFactor = 1 + delta * sensitivity;

        if (this.scaleAxis === 'uniform') {
            this.selectedObject.scale.set(
                this.scaleStartScale.x * scaleFactor,
                this.scaleStartScale.y * scaleFactor,
                this.scaleStartScale.z * scaleFactor
            );
        } else if (this.scaleAxis === 'x') {
            this.selectedObject.scale.x = Math.max(0.01, this.scaleStartScale.x * scaleFactor);
        } else if (this.scaleAxis === 'y') {
            this.selectedObject.scale.y = Math.max(0.01, this.scaleStartScale.y * scaleFactor);
        } else if (this.scaleAxis === 'z') {
            this.selectedObject.scale.z = Math.max(0.01, this.scaleStartScale.z * scaleFactor);
        }

        if (this.scaleGizmo) {
            const p = new THREE.Vector3();
            this.selectedObject.getWorldPosition(p);
            this.scaleGizmo.position.copy(p);
        }

        this.updateSelectedObjectUI();
    }

    endScale() {
        if (this.isScaling) {
            this.isScaling = false;
            this.scaleAxis = null;
            console.log('结束缩放');
        }
    }

    // ---------- end scale ----------

    applyGlazePainting(event) {
        if (!this.clayMesh) return;

        this.hasUserModifiedPottery = true; // 用户已制作，启动转盘时不应重置

        const rect = this.canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.camera);
        
        const intersects = raycaster.intersectObject(this.clayMesh);
        if (intersects.length === 0) return;
        
        const intersection = intersects[0];
        const worldPosition = intersection.point;
        
        const localPosition = worldPosition.clone();
        this.clayMesh.worldToLocal(localPosition);
        
        if (!this.glazePaintingStarted) {
            this.saveGlazeState();
            this.glazePaintingStarted = true;
        }
        
        this.paintGlaze(localPosition);
    }
    
    paintGlaze(position) {
        const brushRadius = this.brushSize;
        const brushHardness = this.brushHardness;
        const glazeColor = this.currentGlazeColor;
        // 单次落笔要一笔染透：旧值 0.05 导致真实鼠标划过一笔厚度只有 ~0.047、
        // 顶点色只从陶土底 0.545 混到 0.689，肉眼几乎看不出，烧制后白釉面积也小到看不见。
        const thicknessIncrement = 0.35;

        // 落点节流防写字糊成一团，但阈值不能太大——0.3×半径会让一笔断点太多、染不透。
        if (this._lastGlazePoint) {
            const step = position.distanceTo(this._lastGlazePoint);
            if (step < brushRadius * 0.15) return; // 移动不足 15% 笔刷半径，跳过
        }
        this._lastGlazePoint = position.clone();

        // 硬度用连续指数（1→8），边缘随滑块平滑变化；
        // mixBase 0.9：一笔就把生釉态染到位（靠落点去重防糊，而非靠降低单次力度）。
        const exponent = 1 + brushHardness * 7;
        const mixBase = 0.9;

        let affectedVertices = 0;

        for (let i = 0; i < this.vertices.length; i++) {
            const vertex = this.vertices[i];
            const distance = vertex.distanceTo(position);

            if (distance < brushRadius) {
                const normalizedDistance = distance / brushRadius;
                // 硬度指数越大，边缘衰减越快、笔画越锐利
                const influence = Math.pow(1 - normalizedDistance, exponent);

                if (influence > 0.01) {
                    const currentR = this.vertexColors[i * 3];
                    const currentG = this.vertexColors[i * 3 + 1];
                    const currentB = this.vertexColors[i * 3 + 2];

                    const mixFactor = influence * mixBase;
                    // 饱和目标色：烧制玻化后显示的最终色
                    if (!this.glazeTargetColors) this.glazeTargetColors = new Float32Array(this.vertexColors.length).fill(1);
                    const tR = this.glazeTargetColors[i * 3] + (glazeColor.r - this.glazeTargetColors[i * 3]) * mixFactor;
                    const tG = this.glazeTargetColors[i * 3 + 1] + (glazeColor.g - this.glazeTargetColors[i * 3 + 1]) * mixFactor;
                    const tB = this.glazeTargetColors[i * 3 + 2] + (glazeColor.b - this.glazeTargetColors[i * 3 + 2]) * mixFactor;
                    this.glazeTargetColors[i * 3] = tR;
                    this.glazeTargetColors[i * 3 + 1] = tG;
                    this.glazeTargetColors[i * 3 + 2] = tB;
                    // 生釉态：向灰白粉质混合（不是纯白！否则白釉 target=1 时生釉态也是 1，
                    // 和未涂区顶点色 1 完全相同，肉眼看不见涂没涂，只有厚度热力图能分辨）。
                    // 灰白基色 0.68 + 混合 0.55 → 白釉生釉态约 0.82，明显比未涂的 1.0 灰暗。
                    const rawMix = this.rawGlazeMix;
                    const tint = this.rawGlazeTint;
                    const rawR = tR + (tint - tR) * rawMix;
                    const rawG = tG + (tint - tG) * rawMix;
                    const rawB = tB + (tint - tB) * rawMix;
                    this.vertexColors[i * 3] = currentR + (rawR - currentR) * mixFactor;
                    this.vertexColors[i * 3 + 1] = currentG + (rawG - currentG) * mixFactor;
                    this.vertexColors[i * 3 + 2] = currentB + (rawB - currentB) * mixFactor;

                    this.glazeThickness[i] = Math.min(1.0, this.glazeThickness[i] + thicknessIncrement * influence);

                    affectedVertices++;
                }
            }
        }

        if (affectedVertices > 0) {
            const colorAttribute = this.clayGeometry.attributes.color;
            for (let i = 0; i < this.vertices.length; i++) {
                colorAttribute.setXYZ(i, this.vertexColors[i * 3], this.vertexColors[i * 3 + 1], this.vertexColors[i * 3 + 2]);
            }
            colorAttribute.needsUpdate = true;
        }
    }
    
    saveGlazeState() {
        const state = {
            vertexColors: new Float32Array(this.vertexColors),
            glazeThickness: new Float32Array(this.glazeThickness),
            glazeTargetColors: this.glazeTargetColors ? new Float32Array(this.glazeTargetColors) : null
        };
        
        this.glazeHistory.push(state);
        
        if (this.glazeHistory.length > this.maxGlazeHistory) {
            this.glazeHistory.shift();
        }
        
        console.log('釉色状态已保存，历史记录数:', this.glazeHistory.length);
    }
    
    undoGlaze() {
        if (this.glazeHistory.length > 0) {
            const previousState = this.glazeHistory.pop();
            this.vertexColors = previousState.vertexColors;
            this.glazeThickness = previousState.glazeThickness;
            if (previousState.glazeTargetColors) this.glazeTargetColors = previousState.glazeTargetColors;
            
            const colorAttribute = this.clayGeometry.attributes.color;
            for (let i = 0; i < this.vertices.length; i++) {
                colorAttribute.setXYZ(i, this.vertexColors[i * 3], this.vertexColors[i * 3 + 1], this.vertexColors[i * 3 + 2]);
            }
            colorAttribute.needsUpdate = true;
            
            console.log('釉色已撤销，剩余历史记录数:', this.glazeHistory.length);
        } else {
            console.log('没有可撤销的釉色操作');
        }
    }
    
    toggleGlazingMode() {
        this.glazingMode = !this.glazingMode;
        this.glazePaintingStarted = false;
        console.log('釉色涂抹模式:', this.glazingMode ? '开启' : '关闭');
        return this.glazingMode;
    }
    
    // 程序化摄影棚 PMREM 环境贴图：让金属釉(金/银/铜/铁)有真实的反射明暗渐变，
    // 而不是纯色灯光下的平涂亮黄/锡纸感。生成一次缓存，失败则静默降级。
    _ensureClayEnvMap() {
        if (this._clayEnvMap) return this._clayEnvMap;
        var renderer = this.renderer;
        if (!renderer || !THREE.PMREMGenerator) return null;
        try {
            var pmrem = new THREE.PMREMGenerator(renderer);
            var envScene = new THREE.Scene();
            envScene.background = new THREE.Color(0x38343a);
            var geo = new THREE.PlaneGeometry(8, 8);
            // 顶部主光箱
            var top = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
            top.position.set(0, 4, 0); top.rotation.x = Math.PI / 2; envScene.add(top);
            // 左右柔光条，拉出金属高光带
            var s1 = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 8), new THREE.MeshBasicMaterial({ color: 0xfff2d8, side: THREE.DoubleSide }));
            s1.position.set(-4, 0, 1.5); s1.rotation.y = Math.PI / 2; envScene.add(s1);
            var s2 = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 8), new THREE.MeshBasicMaterial({ color: 0xdfe8ff, side: THREE.DoubleSide }));
            s2.position.set(4, 0, -1.5); s2.rotation.y = -Math.PI / 2; envScene.add(s2);
            var target = pmrem.fromScene(envScene, 0.04);
            this._clayEnvMap = target.texture;
            pmrem.dispose();
            geo.dispose();
            return this._clayEnvMap;
        } catch (e) {
            console.warn('陶器环境贴图生成失败，金属反射降级:', e.message);
            return null;
        }
    }

    setGlazeColor(hexColor) {
        this.glazeColor.set(hexColor);
        this.currentGlazeColor.set(hexColor);
        console.log('当前釉色:', hexColor);
    }
    
    setBrushSize(size) {
        this.brushSize = Math.max(0.02, Math.min(0.3, size));
        console.log('画笔大小:', this.brushSize);
    }
    
    setBrushHardness(hardness) {
        this.brushHardness = Math.max(0, Math.min(1, hardness));
        console.log('画笔硬度:', this.brushHardness);
    }
    
    toggleThicknessMap() {
        this.showThicknessMap = !this.showThicknessMap;
        
        if (this.showThicknessMap) {
            this.showGlazeThicknessMap();
        } else {
            this.hideGlazeThicknessMap();
        }
        
        console.log('厚度热力图:', this.showThicknessMap ? '显示' : '隐藏');
        return this.showThicknessMap;
    }
    
    showGlazeThicknessMap() {
        const colorAttribute = this.clayGeometry.attributes.color;

        // 关键：colorAttribute 直接引用 this.vertexColors（同一数组），
        // 若不在显示前把当前釉色快照到独立数组，写热力图颜色就会覆盖原始釉色，
        // 隐藏时无从恢复——这正是"隐藏不管用"的根因。
        this.thicknessMapSnapshot = new Float32Array(this.vertexColors);

        // 热力图是诊断视图：最终显示 = 材质色 × 顶点色。若材质是深色/金属(如整体金釉
        // #ffd700 + metalness 0.85)，热力图蓝[0,0,1]会被金材质乘成纯黑[0,0,0]，
        // 蓝→黄→红完全失真，看起来"和笔迹对不上/两次不一样"。显示时临时切中性材质，
        // 隐藏时原样恢复。
        if (this.clayMaterial && !this._heatmapMaterialBackup) {
            const m = this.clayMaterial;
            this._heatmapMaterialBackup = {
                color: m.color.clone(),
                metalness: m.metalness,
                roughness: m.roughness,
                clearcoat: m.clearcoat,
                clearcoatRoughness: m.clearcoatRoughness,
                reflectivity: m.reflectivity
            };
            m.color.set(0xffffff);
            if ('metalness' in m) m.metalness = 0;
            if ('roughness' in m) m.roughness = 0.9;
            if ('clearcoat' in m) m.clearcoat = 0;
            m.needsUpdate = true;
        }

        for (let i = 0; i < this.vertices.length; i++) {
            const thickness = this.glazeThickness[i];

            const r = Math.min(1, thickness * 2);
            const g = Math.min(1, Math.max(0, 1 - Math.abs(thickness - 0.5) * 2));
            const b = Math.min(1, Math.max(0, 1 - thickness * 2));

            colorAttribute.setXYZ(i, r, g, b);
        }
        colorAttribute.needsUpdate = true;
    }
    
    hideGlazeThicknessMap() {
        const colorAttribute = this.clayGeometry.attributes.color;

        // 从显示前的快照恢复釉色；无快照则回退到 this.vertexColors（兼容旧状态）
        const src = this.thicknessMapSnapshot || this.vertexColors;
        for (let i = 0; i < this.vertices.length; i++) {
            colorAttribute.setXYZ(i, src[i * 3], src[i * 3 + 1], src[i * 3 + 2]);
        }
        colorAttribute.needsUpdate = true;
        this.thicknessMapSnapshot = null;

        // 恢复热力图前的釉材质（金釉/金属度/光泽等）
        if (this.clayMaterial && this._heatmapMaterialBackup) {
            const m = this.clayMaterial, b = this._heatmapMaterialBackup;
            if (b.color) m.color.copy(b.color);
            if ('metalness' in m && b.metalness != null) m.metalness = b.metalness;
            if ('roughness' in m && b.roughness != null) m.roughness = b.roughness;
            if ('clearcoat' in m && b.clearcoat != null) m.clearcoat = b.clearcoat;
            if ('clearcoatRoughness' in m && b.clearcoatRoughness != null) m.clearcoatRoughness = b.clearcoatRoughness;
            if ('reflectivity' in m && b.reflectivity != null) m.reflectivity = b.reflectivity;
            m.needsUpdate = true;
            this._heatmapMaterialBackup = null;
        }
    }
    
    // 上釉模式的"素坯底"：未涂区顶点色在 1.0（白，制作模式）与陶土色（上釉模式）间切换。
    // 顶点色是相乘模型，白釉涂区亮度上限=1.0，若素坯也是1.0则白釉涂上去没有对比（热力图才看得见）。
    // 上釉时把未涂区压成陶土色（<1），白釉涂区（生釉~0.82）就明显比底亮，肉眼可见。
    _setGlazeBaseColor(useClay) {
        if (!this.vertexColors || !this.glazeThickness) return;
        const base = (useClay && this.baseClayColor) ? this.baseClayColor : null;
        for (let i = 0; i < this.vertexColors.length; i += 3) {
            // 只处理未涂区；已涂区保持生釉态/目标色不被覆盖
            if (this.glazeThickness[i / 3] <= 0.01) {
                this.vertexColors[i]     = base ? base.r : 1.0;
                this.vertexColors[i + 1] = base ? base.g : 1.0;
                this.vertexColors[i + 2] = base ? base.b : 1.0;
            }
        }
        if (this.clayGeometry && this.clayGeometry.attributes.color) {
            const attr = this.clayGeometry.attributes.color;
            for (let i = 0; i < this.vertices.length; i++) {
                attr.setXYZ(i, this.vertexColors[i * 3], this.vertexColors[i * 3 + 1], this.vertexColors[i * 3 + 2]);
            }
            attr.needsUpdate = true;
        }
    }

    clearGlaze() {
        this.saveGlazeState();
        
        const clayBase = this.glazingMode && this.baseClayColor ? this.baseClayColor : null;
        for (let i = 0; i < this.vertexColors.length; i += 3) {
            this.vertexColors[i]     = clayBase ? clayBase.r : 1.0;
            this.vertexColors[i + 1] = clayBase ? clayBase.g : 1.0;
            this.vertexColors[i + 2] = clayBase ? clayBase.b : 1.0;
            if (this.glazeTargetColors) {
                this.glazeTargetColors[i] = 1.0;
                this.glazeTargetColors[i + 1] = 1.0;
                this.glazeTargetColors[i + 2] = 1.0;
            }
        }
        
        for (let i = 0; i < this.glazeThickness.length; i++) {
            this.glazeThickness[i] = 0.0;
        }
        
        const colorAttribute = this.clayGeometry.attributes.color;
        for (let i = 0; i < this.vertices.length; i++) {
            colorAttribute.setXYZ(i, this.vertexColors[i * 3], this.vertexColors[i * 3 + 1], this.vertexColors[i * 3 + 2]);
        }
        colorAttribute.needsUpdate = true;
        
        console.log('所有釉色已清除');
    }
    
    setGlazeGloss(value) {
        this.glazeGloss = Math.max(0, Math.min(100, value));
    }
    
    startFiring(kilnTemp, durationSec) {
        if (!this.clayMesh || !this.clayMaterial) return;
        console.log('开始烧制，温度:', kilnTemp, '时长:', durationSec, '秒');
        
        const totalSteps = Math.max(10, Math.floor(durationSec * (1000 / 100)));
        let currentStep = 0;
        
        const startColor = this.baseClayColor.clone();
        const endColor = new THREE.Color(0xF5F5F5);
        
        const startScale = this.clayMesh.scale.x;
        const shrinkMax = THREE.MathUtils.mapLinear(kilnTemp, 800, 1200, 0.06, 0.12);
        
        const interval = setInterval(() => {
            currentStep++;
            const progress = currentStep / totalSteps;
            
            const color = startColor.clone().lerp(endColor, progress);
            this.clayMaterial.color.copy(color);
            
            if (this.clayMaterial instanceof THREE.MeshPhysicalMaterial) {
                this.clayMaterial.clearcoat = 0.7;
                this.clayMaterial.clearcoatRoughness = 0.2;
                this.clayMaterial.roughness = 0.25;
                this.clayMaterial.reflectivity = 0.5;
                this.clayMaterial.needsUpdate = true;
            }
            
            const scale = startScale * (1.0 - shrinkMax * progress);
            this.clayMesh.scale.set(scale, scale, scale);
            
            // 处理添加的把手
            if (this.handles && this.handles.length > 0) {
                this.handles.forEach(handle => {
                    if (handle.material) {
                        handle.material.color.copy(color);
                        if (handle.material instanceof THREE.MeshPhysicalMaterial) {
                            handle.material.clearcoat = 0.7;
                            handle.material.clearcoatRoughness = 0.2;
                            handle.material.roughness = 0.25;
                            handle.material.reflectivity = 0.5;
                            handle.material.needsUpdate = true;
                        }
                    }
                    handle.scale.set(scale, scale, scale);
                });
            }
            
            // 处理添加的泥料
            this.scene.children.forEach(child => {
                if (child.userData && child.userData.isNewClay && child.material) {
                    child.material.color.copy(color);
                    if (child.material instanceof THREE.MeshPhysicalMaterial) {
                        child.material.clearcoat = 0.7;
                        child.material.clearcoatRoughness = 0.2;
                        child.material.roughness = 0.25;
                        child.material.reflectivity = 0.5;
                        child.material.needsUpdate = true;
                    }
                    child.scale.set(scale, scale, scale);
                }
            });
            
            this.updateFiringProgress(progress);
            
            if (currentStep >= totalSteps) {
                clearInterval(interval);
                console.log('烧制完成');
                
                this.setClayWetness(55);
                this.setClayHardness(25);
                
                this.updateFiringProgress(1.0);
                this.emit('firing:completed');
            }
        }, 100);
    }
    
    startFiringProgram(stages) {
        if (!this.clayMesh || !this.clayMaterial || !Array.isArray(stages) || stages.length === 0) return;

        this._hasBurned = false; // 重新烧制：清除已烧制标志
        // 本次烧制是否有画笔涂色：有则烧制过程中保留顶点色，不被逐帧效果冲淡
        this._hasBrushPaintForFire = false;
        if (this.glazeThickness) {
            for (let p = 0; p < this.glazeThickness.length; p++) {
                if (this.glazeThickness[p] > 0.01) { this._hasBrushPaintForFire = true; break; }
            }
        }
        
        const tickMs = 100;
        const totalMs = stages.reduce((sum, s) => sum + Math.max(1, s.durationSec) * 1000, 0);
        const totalSteps = Math.floor(totalMs / tickMs);
        let currentStep = 0;
        
        const startColor = this.baseClayColor.clone();
        const bisqueColor = new THREE.Color(0xE5D3B3);
        const startScale = this.clayMesh.scale.x;
        const finalTargetTemp = stages.reduce((maxT, s) => s.targetTemp ? Math.max(maxT, s.targetTemp) : maxT, 800);
        const shrinkMax = THREE.MathUtils.mapLinear(Math.max(800, Math.min(1200, finalTargetTemp)), 800, 1200, 0.06, 0.12);
        
        const originalVertexColors = new Float32Array(this.vertexColors);
        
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
            
            // 真实工艺：烧制过程中釉料玻化，顶点色从生釉粉质态渐变为饱和色（越烧越显色）
            this._updateGlazeMaturity(pTotal);

            if (curStage.type === 'ramp') {
                label = '升温';
                currentTemp = 25 + (curStage.targetTemp - 25) * pStage;
                const c1 = startColor.clone().lerp(bisqueColor, Math.min(1, pTotal * 0.6));
                const c2 = c1.clone().lerp(this.glazeColor, Math.min(1, pTotal * 0.2));
                this.clayMaterial.color.copy(c2);
                
                // 处理添加的把手
                if (this.handles && this.handles.length > 0) {
                    this.handles.forEach(handle => {
                        if (handle.material) {
                            handle.material.color.copy(c2);
                            handle.material.needsUpdate = true;
                        }
                    });
                }
                
                // 处理添加的泥料
                this.scene.children.forEach(child => {
                    if (child.userData && child.userData.isNewClay && child.material) {
                        child.material.color.copy(c2);
                        child.material.needsUpdate = true;
                    }
                });
            } else if (curStage.type === 'hold') {
                label = '保温';
                currentTemp = curStage.targetTemp;
                this.applyGlazeFiringEffect(pStage, finalTargetTemp);
                
                if (this.clayMaterial instanceof THREE.MeshPhysicalMaterial) {
                    const gloss = this.glazeGloss / 100;
                    this.clayMaterial.clearcoat = 0.6 + gloss * 0.4;
                    this.clayMaterial.clearcoatRoughness = 0.3 - gloss * 0.25;
                    this.clayMaterial.roughness = 0.35 - gloss * 0.2;
                    this.clayMaterial.reflectivity = 0.4 + gloss * 0.5;
                    this.clayMaterial.needsUpdate = true;
                }
                
                // 处理添加的把手
                if (this.handles && this.handles.length > 0) {
                    this.handles.forEach(handle => {
                        if (handle.material && handle.material instanceof THREE.MeshPhysicalMaterial) {
                            const gloss = this.glazeGloss / 100;
                            handle.material.clearcoat = 0.6 + gloss * 0.4;
                            handle.material.clearcoatRoughness = 0.3 - gloss * 0.25;
                            handle.material.roughness = 0.35 - gloss * 0.2;
                            handle.material.reflectivity = 0.4 + gloss * 0.5;
                            handle.material.needsUpdate = true;
                        }
                    });
                }
                
                // 处理添加的泥料
                this.scene.children.forEach(child => {
                    if (child.userData && child.userData.isNewClay && child.material && child.material instanceof THREE.MeshPhysicalMaterial) {
                        const gloss = this.glazeGloss / 100;
                        child.material.clearcoat = 0.6 + gloss * 0.4;
                        child.material.clearcoatRoughness = 0.3 - gloss * 0.25;
                        child.material.roughness = 0.35 - gloss * 0.2;
                        child.material.reflectivity = 0.4 + gloss * 0.5;
                        child.material.needsUpdate = true;
                    }
                });
            } else if (curStage.type === 'cool') {
                label = '降温';
                currentTemp = curStage.targetTemp * (1 - pStage * 0.8);
                this.applyCrackleEffect(pStage, finalTargetTemp);
                
                const c = this.clayMaterial.color.clone().lerp(this.glazeColor, 0.15 * (1 - pStage));
                this.clayMaterial.color.copy(c);
                
                // 处理添加的把手
                if (this.handles && this.handles.length > 0) {
                    this.handles.forEach(handle => {
                        if (handle.material) {
                            handle.material.color.copy(c);
                            handle.material.needsUpdate = true;
                        }
                    });
                }
                
                // 处理添加的泥料
                this.scene.children.forEach(child => {
                    if (child.userData && child.userData.isNewClay && child.material) {
                        child.material.color.copy(c);
                        child.material.needsUpdate = true;
                    }
                });
            }
            
            const scale = startScale * (1.0 - shrinkMax * pTotal);
            this.clayMesh.scale.set(scale, scale, scale);
            
            // 处理添加的把手的缩放
            if (this.handles && this.handles.length > 0) {
                this.handles.forEach(handle => {
                    handle.scale.set(scale, scale, scale);
                });
            }
            
            // 处理添加的泥料的缩放
            this.scene.children.forEach(child => {
                if (child.userData && child.userData.isNewClay) {
                    child.scale.set(scale, scale, scale);
                }
            });
            
            this.updateKilnStatusUI(currentTemp, label, totalMs, elapsedMs);
            
            const progressBar = document.getElementById('progressFill');
            if (progressBar) {
                const percentage = Math.round(pTotal * 100);
                progressBar.style.width = percentage + '%';
            }
            
            if (stageElapsedMs >= stageMs) {
                stageIndex++;
                stageElapsedMs = 0;
            }
            
            if (currentStep >= totalSteps || stageIndex >= stages.length) {
                clearInterval(interval);
                this.setClayWetness(55);
                this.setClayHardness(25);
                
                console.log('烧制完成，开始应用最终釉面效果');
                
                this.applyFinalGlazeEffect(finalTargetTemp);
                
                // 处理添加的把手的最终釉面效果
                if (this.handles && this.handles.length > 0) {
                    this.handles.forEach(handle => {
                        if (handle.material) {
                            if (handle.material instanceof THREE.MeshPhysicalMaterial) {
                                const gloss = this.glazeGloss / 100;
                                handle.material.clearcoat = 0.8 + gloss * 0.2;
                                handle.material.clearcoatRoughness = 0.1 - gloss * 0.05;
                                handle.material.roughness = 0.2 - gloss * 0.15;
                                handle.material.reflectivity = 0.6 + gloss * 0.3;
                                handle.material.needsUpdate = true;
                            }
                        }
                    });
                }
                
                // 处理添加的泥料的最终釉面效果
                this.scene.children.forEach(child => {
                    if (child.userData && child.userData.isNewClay && child.material) {
                        if (child.material instanceof THREE.MeshPhysicalMaterial) {
                            const gloss = this.glazeGloss / 100;
                            child.material.clearcoat = 0.8 + gloss * 0.2;
                            child.material.clearcoatRoughness = 0.1 - gloss * 0.05;
                            child.material.roughness = 0.2 - gloss * 0.15;
                            child.material.reflectivity = 0.6 + gloss * 0.3;
                            child.material.needsUpdate = true;
                        }
                    }
                });
                
                console.log('开始冷却');
                
                this.updateCoolingTime();
            }
        }, tickMs);
    }
    
    updateKilnStatusUI(currentTemp, label, totalMs, elapsedMs) {
        const kilnTemp = document.getElementById('kilnTemp');
        const currentTempElement = document.getElementById('currentTemp');
        const statusText = document.getElementById('statusText');
        const statusLight = document.getElementById('statusLight');
        const firingTime = document.getElementById('firingTime');
        
        if (kilnTemp) {
            kilnTemp.textContent = Math.round(currentTemp) + '°C';
        }
        
        if (currentTempElement) {
            currentTempElement.textContent = Math.round(currentTemp) + '°C';
        }
        
        if (statusText) {
            statusText.textContent = label;
        }
        
        if (statusLight) {
            if (label === '升温' || label === '保温') {
                statusLight.classList.add('heating');
            } else {
                statusLight.classList.remove('heating');
            }
        }
        
        if (firingTime) {
            const remainingMs = totalMs - elapsedMs;
            const remainingSeconds = Math.max(0, Math.floor(remainingMs / 1000));
            const minutes = Math.floor(remainingSeconds / 60);
            const seconds = remainingSeconds % 60;
            firingTime.textContent = 
                String(minutes).padStart(2, '0') + ':' + 
                String(seconds).padStart(2, '0');
        }
    }
    
    updateCoolingTime() {
        console.log('updateCoolingTime 被调用');
        
        const coolingTime = document.getElementById('coolingTime');
        const coolingProgressContainer = document.getElementById('coolingProgressContainer');
        const coolingProgressBar = document.getElementById('coolingProgressBar');
        const coolingProgressText = document.getElementById('coolingProgressText');
        
        console.log('获取元素:', {
            coolingTime: !!coolingTime,
            coolingProgressContainer: !!coolingProgressContainer,
            coolingProgressBar: !!coolingProgressBar,
            coolingProgressText: !!coolingProgressText
        });
        
        if (coolingTime) {
            coolingTime.textContent = '烧制完成';
            console.log('设置冷却时间为: 烧制完成');
        }
        
        const statusText = document.getElementById('statusText');
        if (statusText) {
            statusText.textContent = '烧制完成';
            console.log('设置状态文本: 烧制完成');
        }
        
        const statusLight = document.getElementById('statusLight');
        if (statusLight) {
            statusLight.classList.remove('heating');
        }
        
        setTimeout(() => {
            console.log('开始冷却倒计时');
            
            if (coolingProgressContainer) {
                coolingProgressContainer.style.display = 'block';
                console.log('显示冷却进度条容器');
            }
            
            if (statusText) {
                statusText.textContent = '冷却中';
            }
            
            const coolingMinutes = 4 + Math.floor(Math.random() * 5);
            const coolingSeconds = coolingMinutes * 60;
            let elapsedSeconds = 0;
            
            const coolingInterval = setInterval(() => {
                elapsedSeconds++;
                const progress = Math.min(100, (elapsedSeconds / coolingSeconds) * 100);
                
                if (coolingProgressBar) {
                    coolingProgressBar.style.width = progress + '%';
                }
                
                if (coolingProgressText) {
                    coolingProgressText.textContent = Math.round(progress) + '%';
                }
                
                const remainingSeconds = coolingSeconds - elapsedSeconds;
                if (coolingTime && remainingSeconds > 0) {
                    const minutes = Math.floor(remainingSeconds / 60);
                    const seconds = remainingSeconds % 60;
                    coolingTime.textContent = 
                        String(minutes).padStart(2, '0') + ':' + 
                        String(seconds).padStart(2, '0');
                }
                
                if (elapsedSeconds >= coolingSeconds) {
                    clearInterval(coolingInterval);
                    console.log('冷却完成');
                    
                    if (coolingTime) {
                        coolingTime.textContent = '冷却完成';
                    }
                    
                    if (coolingProgressText) {
                        coolingProgressText.textContent = '100%';
                    }
                    
                    if (statusText) {
                        statusText.textContent = '冷却完成';
                    }
                    
                    const startButton = document.getElementById('startFiringBtn');
                    if (startButton) {
                        startButton.disabled = false;
                        startButton.textContent = '🔥 开始烧制';
                        startButton.style.opacity = '1';
                        console.log('恢复开始按钮');
                    }
                }
            }, 1000);
        }, 1000);
    }
    
    // 真实工艺：釉料玻化——涂色时的生釉粉质态随烧制进度渐变为饱和色。
    // 每帧从目标色重新计算（不是累积），避免逐帧叠加把颜色冲淡。
    _updateGlazeMaturity(progress) {
        if (!this._hasBrushPaintForFire || !this.glazeTargetColors || !this.clayGeometry) return;
        const t = Math.max(0, Math.min(1, progress));
        const eased = t * t * (3 - 2 * t); // smoothstep：前期慢、后期显色
        const rawMix = this.rawGlazeMix;
        const tint = this.rawGlazeTint;
        const attr = this.clayGeometry.attributes.color;
        for (let i = 0; i < this.vertices.length; i++) {
            if (this.glazeThickness[i] <= 0.01) continue; // 只处理涂色区
            const tr = this.glazeTargetColors[i * 3];
            const tg = this.glazeTargetColors[i * 3 + 1];
            const tb = this.glazeTargetColors[i * 3 + 2];
            // 生釉态（向灰白粉质混，与 paintGlaze 一致）→ 饱和目标色
            const rawR = tr + (tint - tr) * rawMix;
            const rawG = tg + (tint - tg) * rawMix;
            const rawB = tb + (tint - tb) * rawMix;
            const r = rawR + (tr - rawR) * eased;
            const g = rawG + (tg - rawG) * eased;
            const b = rawB + (tb - rawB) * eased;
            this.vertexColors[i * 3] = r;
            this.vertexColors[i * 3 + 1] = g;
            this.vertexColors[i * 3 + 2] = b;
            attr.setXYZ(i, r, g, b);
        }
        attr.needsUpdate = true;
    }

    applyGlazeFiringEffect(progress, temperature) {
        const colorAttribute = this.clayGeometry.attributes.color;
        const tempFactor = (temperature - 800) / 400;
        
        for (let i = 0; i < this.vertices.length; i++) {
            const thickness = this.glazeThickness[i];
            
            if (thickness > 0.01) {
                // 画笔涂的实心釉色：烧制过程中不动顶点色。此函数每帧调用，
                // 若累积 brightnessBoost 会把纯红 [1,0,0] 逐帧冲成粉色 [1,0.75,0.75]，
                // 冰裂函数也会继续压暗——画笔色交给 applyFinalGlazeEffect 一次性处理。
                if (this._hasBrushPaintForFire) continue;

                const originalR = this.vertexColors[i * 3];
                const originalG = this.vertexColors[i * 3 + 1];
                const originalB = this.vertexColors[i * 3 + 2];
                
                const thicknessFactor = Math.min(1, thickness * 1.5);
                const saturationBoost = thicknessFactor * 0.3 * tempFactor;
                
                const avg = (originalR + originalG + originalB) / 3;
                let r = originalR + (originalR - avg) * saturationBoost;
                let g = originalG + (originalG - avg) * saturationBoost;
                let b = originalB + (originalB - avg) * saturationBoost;
                
                const brightnessBoost = thicknessFactor * 0.2 * progress;
                r = r + brightnessBoost;
                g = g + brightnessBoost;
                b = b + brightnessBoost;
                // 上下都要 clamp：饱和放大后近 0 的通道会变负，烧制出杂色
                r = Math.max(0, Math.min(1, r));
                g = Math.max(0, Math.min(1, g));
                b = Math.max(0, Math.min(1, b));
                
                colorAttribute.setXYZ(i, r, g, b);
                // 同步回 vertexColors，否则下一步 applyFinalGlazeEffect 读到旧值、两条逻辑脱节
                this.vertexColors[i * 3] = r;
                this.vertexColors[i * 3 + 1] = g;
                this.vertexColors[i * 3 + 2] = b;
            }
        }
        
        colorAttribute.needsUpdate = true;
    }
    
    applyCrackleEffect(progress, temperature) {
        if (progress < 0.5) return;
        
        const crackleProgress = (progress - 0.5) * 2;
        const tempFactor = (temperature - 800) / 400;
        
        const colorAttribute = this.clayGeometry.attributes.color;
        
        for (let i = 0; i < this.vertices.length; i++) {
            const thickness = this.glazeThickness[i];
            
            if (thickness > 0.3 && crackleProgress > 0) {
                // 画笔涂色区不做冰裂压暗，保留用户选的实心釉色
                if (this._hasBrushPaintForFire) continue;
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
    
    applyFinalGlazeEffect(temperature) {
        // 烧制完成必调此方法：设已烧制标志（比事件更可靠，短 stages/异常也能覆盖）
        this._hasBurned = true;
        const colorAttribute = this.clayGeometry.attributes.color;
        const tempFactor = (temperature - 800) / 400;
        
        // 陶土类型对烧制效果的影响
        const clayTypeEffects = {
            red: {
                baseHue: 0.02,      // 红色基调
                saturation: 0.7,    // 高饱和度
                brightness: 0.4,    // 较暗
                description: '深沉的酱红色或褐红色'
            },
            yellow: {
                baseHue: 0.12,      // 黄色基调
                saturation: 0.6,    // 中等饱和度
                brightness: 0.6,    // 中等亮度
                description: '暖黄色、赭黄色'
            },
            black: {
                baseHue: 0,         // 无色调
                saturation: 0.1,    // 低饱和度
                brightness: 0.15,   // 很暗
                description: '油亮的深黑色'
            },
            white: {
                baseHue: 0,         // 无色调
                saturation: 0.05,   // 极低饱和度
                brightness: 0.9,    // 高亮度
                description: '白色或淡米色'
            },
            brown: {
                baseHue: 0.08,      // 棕色基调
                saturation: 0.5,    // 中等饱和度
                brightness: 0.45,   // 中等偏暗
                description: '咖啡色或深褐色'
            },
            gray: {
                baseHue: 0.6,       // 青灰基调
                saturation: 0.15,   // 低饱和度
                brightness: 0.5,    // 中等亮度
                description: '冷静、沉稳的色调'
            },
            custom: {
                baseHue: 0.08,
                saturation: 0.4,
                brightness: 0.5,
                description: '自定义颜色'
            }
        };
        
        const clayEffect = clayTypeEffects[this.clayType] || clayTypeEffects.brown;
        
        // 透明釉特殊处理：胎土颜色完全渗透
        const isTransparent = this.isTransparentGlaze || this.glazeOpacity < 0.2;

        // 是否有画笔涂色：画笔色是用户明确选的釉色，烧制时要保留，不能被胎土色冲淡
        let hasBrushPaint = false;
        for (let p = 0; p < this.glazeThickness.length; p++) {
            if (this.glazeThickness[p] > 0.01) { hasBrushPaint = true; break; }
        }
        
        for (let i = 0; i < this.vertices.length; i++) {
            const thickness = this.glazeThickness[i];
            
            if (thickness > 0.01) {
                const originalR = this.vertexColors[i * 3];
                const originalG = this.vertexColors[i * 3 + 1];
                const originalB = this.vertexColors[i * 3 + 2];
                
                // 计算釉厚度因子（0-1，厚度越大值越大）
                const thicknessFactor = Math.min(1, thickness * 1.5);
                
                // 釉透明度因子（0=完全透明，1=完全不透明）
                const opacityFactor = this.glazeOpacity;
                
                // 综合影响因子：釉越透明、越薄，胎土颜色影响越大
                // 胎土影响 = (1 - 透明度) * (1 - 厚度因子)
                let clayInfluence = (1 - opacityFactor) * (1 - thicknessFactor * 0.5);
                
                // 透明釉：胎土颜色影响最大化
                if (isTransparent) {
                    clayInfluence = Math.max(clayInfluence, 0.7);
                }
                
                // 釉色影响 = 透明度 + 厚度因子 * 0.5
                const glazeInfluence = opacityFactor + thicknessFactor * 0.5;
                
                // 基于陶土类型计算胎土颜色
                const clayColor = new THREE.Color();
                clayColor.setHSL(clayEffect.baseHue, clayEffect.saturation, clayEffect.brightness);
                
                // 获取釉色
                const glazeColor = new THREE.Color(originalR, originalG, originalB);
                
                // 混合胎土颜色和釉色
                let finalR, finalG, finalB;
                
                if (isTransparent) {
                    // 透明釉：根据陶土类型呈现不同效果
                    if (this.clayType === 'red') {
                        // 红陶土+透明釉：深沉的酱红色或褐红色
                        finalR = clayColor.r * 1.1;
                        finalG = clayColor.g * 0.8;
                        finalB = clayColor.b * 0.7;
                        // 增加釉面光泽
                        const glossBoost = thicknessFactor * 0.2;
                        finalR = Math.min(1, finalR + glossBoost);
                        finalG = Math.min(1, finalG + glossBoost);
                        finalB = Math.min(1, finalB + glossBoost);
                    } else if (this.clayType === 'yellow') {
                        // 黄陶土+透明釉：暖黄色、赭黄色，略带橙色
                        finalR = clayColor.r * 1.05;
                        finalG = clayColor.g * 0.95;
                        finalB = clayColor.b * 0.6;
                        const glossBoost = thicknessFactor * 0.15;
                        finalR = Math.min(1, finalR + glossBoost);
                        finalG = Math.min(1, finalG + glossBoost);
                        finalB = Math.min(1, finalB + glossBoost);
                    } else if (this.clayType === 'black') {
                        // 黑陶土+透明釉：油亮的深黑色
                        finalR = clayColor.r * 0.9;
                        finalG = clayColor.g * 0.9;
                        finalB = clayColor.b * 0.9;
                        // 增加光泽感，呈现油亮效果
                        const glossBoost = thicknessFactor * 0.25;
                        finalR = Math.min(1, finalR + glossBoost);
                        finalG = Math.min(1, finalG + glossBoost);
                        finalB = Math.min(1, finalB + glossBoost);
                    } else if (this.clayType === 'white') {
                        // 白陶土+透明釉：白色或淡米色，最纯净
                        finalR = clayColor.r;
                        finalG = clayColor.g;
                        finalB = clayColor.b;
                        const glossBoost = thicknessFactor * 0.1;
                        finalR = Math.min(1, finalR + glossBoost);
                        finalG = Math.min(1, finalG + glossBoost);
                        finalB = Math.min(1, finalB + glossBoost);
                    } else if (this.clayType === 'gray') {
                        // 灰陶土+透明釉：冷静、沉稳的青灰色调
                        finalR = clayColor.r * 0.85;
                        finalG = clayColor.g * 0.9;
                        finalB = clayColor.b * 1.1;
                        finalB = Math.min(1, finalB);
                        const glossBoost = thicknessFactor * 0.15;
                        finalR = Math.min(1, finalR + glossBoost);
                        finalG = Math.min(1, finalG + glossBoost);
                        finalB = Math.min(1, finalB + glossBoost);
                    } else {
                        // 棕陶土+透明釉：咖啡色或深褐色
                        finalR = clayColor.r;
                        finalG = clayColor.g * 0.9;
                        finalB = clayColor.b * 0.8;
                        const glossBoost = thicknessFactor * 0.15;
                        finalR = Math.min(1, finalR + glossBoost);
                        finalG = Math.min(1, finalG + glossBoost);
                        finalB = Math.min(1, finalB + glossBoost);
                    }
                } else if (this.clayType === 'white') {
                    // 白陶土：不干扰釉色，釉色最正
                    finalR = originalR + (1 - originalR) * thicknessFactor * 0.2;
                    finalG = originalG + (1 - originalG) * thicknessFactor * 0.2;
                    finalB = originalB + (1 - originalB) * thicknessFactor * 0.2;
                } else if (this.clayType === 'black') {
                    // 黑陶土：透明釉下变成油亮的深黑色
                    finalR = originalR * (1 - clayInfluence * 0.7) + clayColor.r * clayInfluence * 0.7;
                    finalG = originalG * (1 - clayInfluence * 0.7) + clayColor.g * clayInfluence * 0.7;
                    finalB = originalB * (1 - clayInfluence * 0.7) + clayColor.b * clayInfluence * 0.7;
                    // 增加光泽感
                    const glossBoost = thicknessFactor * 0.15;
                    finalR = Math.min(1, finalR + glossBoost);
                    finalG = Math.min(1, finalG + glossBoost);
                    finalB = Math.min(1, finalB + glossBoost);
                } else if (this.clayType === 'red') {
                    // 红陶土：变化极大，呈现深沉的酱红色或褐红色
                    const redBoost = clayInfluence * 0.4;
                    finalR = originalR * (1 - redBoost) + (clayColor.r * 1.2) * redBoost;
                    finalG = originalG * (1 - clayInfluence * 0.6) + clayColor.g * clayInfluence * 0.6;
                    finalB = originalB * (1 - clayInfluence * 0.8) + clayColor.b * clayInfluence * 0.8;
                } else if (this.clayType === 'yellow') {
                    // 黄陶土：变化较大，呈现暖黄色、赭黄色
                    finalR = originalR * (1 - clayInfluence * 0.5) + clayColor.r * clayInfluence * 0.5;
                    finalG = originalG * (1 - clayInfluence * 0.4) + clayColor.g * clayInfluence * 0.4;
                    finalB = originalB * (1 - clayInfluence * 0.6) + clayColor.b * clayInfluence * 0.6;
                } else if (this.clayType === 'gray') {
                    // 灰陶土：变化中等，让釉色带上冷静、沉稳的色调
                    const avg = (originalR + originalG + originalB) / 3;
                    finalR = originalR * (1 - clayInfluence * 0.3) + avg * clayInfluence * 0.3 * 0.8;
                    finalG = originalG * (1 - clayInfluence * 0.3) + avg * clayInfluence * 0.3 * 0.85;
                    finalB = originalB * (1 - clayInfluence * 0.3) + avg * clayInfluence * 0.3 * 1.1;
                } else {
                    // 棕陶土或其他
                    finalR = originalR * (1 - clayInfluence * 0.4) + clayColor.r * clayInfluence * 0.4;
                    finalG = originalG * (1 - clayInfluence * 0.5) + clayColor.g * clayInfluence * 0.5;
                    finalB = originalB * (1 - clayInfluence * 0.5) + clayColor.b * clayInfluence * 0.5;
                }

                // 画笔涂的釉色是用户明确选的实心色：烧制保留原色，不被胎土色冲淡成脏色。
                // 否则红色 [1,0,0] 会被混成 [0.79,0.52,0.49] 粉褐——用户看到的就是"烧不出来"。
                if (hasBrushPaint) {
                    finalR = originalR;
                    finalG = originalG;
                    finalB = originalB;
                }
                
                // 温度影响：高温下颜色更饱和
                const saturationBoost = thicknessFactor * 0.3 * tempFactor;
                const avg = (finalR + finalG + finalB) / 3;
                finalR = finalR + (finalR - avg) * saturationBoost;
                finalG = finalG + (finalG - avg) * saturationBoost;
                finalB = finalB + (finalB - avg) * saturationBoost;
                
                // 确保颜色值在有效范围内
                finalR = Math.max(0, Math.min(1, finalR));
                finalG = Math.max(0, Math.min(1, finalG));
                finalB = Math.max(0, Math.min(1, finalB));
                
                colorAttribute.setXYZ(i, finalR, finalG, finalB);
                
                this.vertexColors[i * 3] = finalR;
                this.vertexColors[i * 3 + 1] = finalG;
                this.vertexColors[i * 3 + 2] = finalB;
            }
        }
        
        // 画笔涂色后烧制：最终显示 = 材质色 × 顶点色。若材质色是陶土棕，会把画笔色乘暗
        // （和描金被乘暗同一类问题）。修法：有画笔涂色时，把整体釉色烘焙进未涂区域的顶点色，
        // 再把材质色设白，让显示完全由顶点色主导——涂过的地方显示画笔色，没涂的显示整体釉色。
        if (hasBrushPaint) {
            const overall = this.glazeColor || new THREE.Color(0xffffff);
            for (let i = 0; i < this.vertices.length; i++) {
                if (this.glazeThickness[i] <= 0.01) {
                    this.vertexColors[i * 3] = overall.r;
                    this.vertexColors[i * 3 + 1] = overall.g;
                    this.vertexColors[i * 3 + 2] = overall.b;
                    colorAttribute.setXYZ(i, overall.r, overall.g, overall.b);
                }
            }
            colorAttribute.needsUpdate = true;
            this.clayMaterial.color.set(0xffffff);
        } else {
            // 没用画笔涂色：上釉模式可能把未涂区顶点色压成了陶土色(<1)，
            // 烧制后由材质色承载整体釉色/胎色，顶点色必须恢复白 1.0，否则会相乘发暗。
            for (let i = 0; i < this.vertexColors.length; i++) this.vertexColors[i] = 1.0;
            for (let i = 0; i < this.vertices.length; i++) colorAttribute.setXYZ(i, 1.0, 1.0, 1.0);
            colorAttribute.needsUpdate = true;
            if (isTransparent) {
                // 透明釉：透出陶土胎色，而不是烧制过程中被设成的浅白（用户看到"变白"）
                if (this.baseClayColor) this.clayMaterial.color.copy(this.baseClayColor);
            } else if (this.glazeColor) {
                // 没用画笔画色、只选了整体釉色：烧制后应显示所选整体釉色，
                // 而不是 ramp 阶段被陶土棕冲淡的灰绿（用户看到"选了绿却发白/发灰"）。
                this.clayMaterial.color.copy(this.glazeColor);
            }
        }
        
        if (this.clayMaterial instanceof THREE.MeshPhysicalMaterial) {
            const gloss = this.glazeGloss / 100;
            this.clayMaterial.clearcoat = 0.8 + gloss * 0.2;
            this.clayMaterial.clearcoatRoughness = 0.2 - gloss * 0.15;
            this.clayMaterial.roughness = 0.25 - gloss * 0.15;
            this.clayMaterial.reflectivity = 0.5 + gloss * 0.5;
            this.clayMaterial.needsUpdate = true;
        }
        
        console.log('最终釉面效果已应用，陶土类型:', this.clayType, '釉透明度:', this.glazeOpacity, '画笔涂色:', hasBrushPaint);
    }
    
    setClayWetness(wetness) {
        this.clayWetness = Math.max(50, Math.min(150, wetness));
        console.log('陶土湿润度:', this.clayWetness);
        this.updateMaterialWetness();
    }
    
    setClayPlasticity(plasticity) {
        this.clayPlasticity = Math.max(30, Math.min(100, plasticity));
        console.log('陶土可塑性:', this.clayPlasticity);
    }
    
    setClayHardness(hardness) {
        this.clayHardness = Math.max(1, Math.min(30, hardness));
        console.log('陶土硬度:', this.clayHardness);
    }
    
    setSculptRadius(radius) {
        this.sculptRadius = Math.max(0.05, Math.min(0.5, radius));
        console.log('塑形作用范围:', this.sculptRadius);
    }
    
    updateMaterialWetness() {
        if (!this.clayMaterial) return;
        const wet = Math.min(1, Math.max(0, (this.clayWetness - 50) / 100));
        if (this.clayMaterial instanceof THREE.MeshPhysicalMaterial) {
            this.clayMaterial.roughness = 0.75 - wet * 0.5;
            this.clayMaterial.clearcoat = 0.4 + wet * 0.6;
            this.clayMaterial.clearcoatRoughness = 0.5 - wet * 0.3;
            this.clayMaterial.reflectivity = 0.3 + wet * 0.5;
            this.clayMaterial.needsUpdate = true;
        }
    }
    
    updateFiringProgress(progress) {
        const progressBar = document.getElementById('progressFill');
        if (progressBar) {
            const percentage = Math.round(progress * 100);
            progressBar.style.width = percentage + '%';
        }
        
        const progressText = document.getElementById('progressText');
        if (progressText) {
            progressText.textContent = Math.round(progress * 100) + '%';
        }
        
        this.emit('firing:progress', { progress });
    }
    
    getProjectState() {
        return {
            vertices: this.vertices.map(v => ({ x: v.x, y: v.y, z: v.z })),
            originalPositions: this.originalPositions.map(v => ({ x: v.x, y: v.y, z: v.z })),
            vertexColors: Array.from(this.vertexColors),
            glazeTargetColors: this.glazeTargetColors ? Array.from(this.glazeTargetColors) : null,
            glazeThickness: Array.from(this.glazeThickness),
            // 材质外观（烧制后的金属釉/光泽等），导入时一并还原
            material: this.clayMaterial ? {
                color: '#' + this.clayMaterial.color.getHexString(),
                metalness: this.clayMaterial.metalness,
                roughness: this.clayMaterial.roughness,
                clearcoat: this.clayMaterial.clearcoat,
                clearcoatRoughness: this.clayMaterial.clearcoatRoughness,
                reflectivity: this.clayMaterial.reflectivity,
                envMapIntensity: this.clayMaterial.envMapIntensity
            } : null,
            clayWetness: this.clayWetness,
            clayPlasticity: this.clayPlasticity,
            clayHardness: this.clayHardness,
            baseClayColor: {
                r: this.baseClayColor.r,
                g: this.baseClayColor.g,
                b: this.baseClayColor.b
            },
            clayType: this.clayType,
            glazeColor: {
                r: this.glazeColor.r,
                g: this.glazeColor.g,
                b: this.glazeColor.b
            },
            glazeGloss: this.glazeGloss,
            glazeOpacity: this.glazeOpacity,
            originalClayShape: this.originalClayShape,
            originalClaySize: this.originalClaySize,
            hasUserModifiedPottery: this.hasUserModifiedPottery
        };
    }

    // 导入作品：把 saveProject() 导出的 JSON 状态完整还原，可接着编辑/烧制。
    // 向后兼容：旧存档无 glazeTargetColors / material 时用 vertexColors 兜底。
    loadProject(state) {
        if (!state || !state.vertices || !state.vertexColors) {
            console.error('导入失败：存档格式不正确');
            return false;
        }
        const count = state.vertices.length;
        if (count < 3 || state.vertexColors.length < count * 3) {
            console.error('导入失败：顶点数据长度不匹配');
            return false;
        }

        // 先设形状/尺寸，再按标准几何重建（保证顶点数与存档一致，且 originalClayShape/Size 同步）
        if (state.originalClayShape) this.originalClayShape = state.originalClayShape;
        if (state.originalClaySize != null) this.originalClaySize = state.originalClaySize;
        if (this.clayMesh) {
            const parent = this.clayMesh.parent;
            if (parent) parent.remove(this.clayMesh);
            if (this.clayMesh.geometry) this.clayMesh.geometry.dispose();
        }
        this.createSphere();

        // 顶点数不一致（存档来自不同分段/版本）则拒绝，避免错位
        if (this.vertices.length !== count) {
            console.error('导入失败：几何顶点数不匹配', this.vertices.length, 'vs', count);
            return false;
        }

        // 还原顶点坐标 + 原始位置
        for (let i = 0; i < count; i++) {
            const v = state.vertices[i];
            const o = (state.originalPositions && state.originalPositions[i]) || v;
            this.vertices[i].set(v.x, v.y, v.z);
            this.originalPositions[i].set(o.x, o.y, o.z);
        }
        this.updateGeometry();

        // 还原顶点色 / 烧制目标色 / 釉厚度
        this.vertexColors.set(state.vertexColors);
        if (state.glazeTargetColors && state.glazeTargetColors.length === count * 3) {
            this.glazeTargetColors.set(state.glazeTargetColors);
        } else if (this.glazeTargetColors) {
            // 旧存档无目标色：用当前顶点色兜底
            this.glazeTargetColors.set(state.vertexColors);
        }
        if (state.glazeThickness && state.glazeThickness.length === count) {
            this.glazeThickness.set(state.glazeThickness);
        } else {
            this.glazeThickness.fill(0);
        }
        const colorAttr = this.clayGeometry.attributes.color;
        for (let i = 0; i < count; i++) {
            colorAttr.setXYZ(i, this.vertexColors[i * 3], this.vertexColors[i * 3 + 1], this.vertexColors[i * 3 + 2]);
        }
        colorAttr.needsUpdate = true;

        // 还原物理/釉参数
        if (state.baseClayColor) {
            this.baseClayColor = new THREE.Color(state.baseClayColor.r, state.baseClayColor.g, state.baseClayColor.b);
        }
        if (state.clayType) this.clayType = state.clayType;
        if (state.glazeColor) {
            this.glazeColor = new THREE.Color(state.glazeColor.r, state.glazeColor.g, state.glazeColor.b);
            if (this.currentGlazeColor) this.currentGlazeColor.copy(this.glazeColor);
        }
        if (state.glazeGloss != null) this.glazeGloss = state.glazeGloss;
        if (state.glazeOpacity != null) this.glazeOpacity = state.glazeOpacity;
        if (state.clayWetness != null) this.clayWetness = state.clayWetness;
        if (state.clayPlasticity != null) this.clayPlasticity = state.clayPlasticity;
        if (state.clayHardness != null) this.clayHardness = state.clayHardness;
        if (state.hasUserModifiedPottery != null) this.hasUserModifiedPottery = state.hasUserModifiedPottery;

        // 还原材质外观（金属釉/光泽等）+ 金属时挂 envMap
        if (state.material && this.clayMaterial) {
            const m = this.clayMaterial, sm = state.material;
            if (sm.color) m.color.set(sm.color);
            if (sm.metalness != null) m.metalness = sm.metalness;
            if (sm.roughness != null) m.roughness = sm.roughness;
            if (sm.clearcoat != null) m.clearcoat = sm.clearcoat;
            if (sm.clearcoatRoughness != null) m.clearcoatRoughness = sm.clearcoatRoughness;
            if (sm.reflectivity != null) m.reflectivity = sm.reflectivity;
            if (sm.envMapIntensity != null) m.envMapIntensity = sm.envMapIntensity;
            if (m.metalness > 0.1) {
                const env = this._ensureClayEnvMap && this._ensureClayEnvMap();
                if (env) m.envMap = env;
            }
            m.needsUpdate = true;
        }

        // 重算底部贴合转盘（导入顶点的最低点可能和初始球不同）
        this.clayGeometry.computeBoundingBox();
        if (this.clayGeometry.boundingBox && this.clayMesh) {
            this.clayMesh.position.y = 0.24 - this.clayGeometry.boundingBox.min.y;
        }

        // 清掉可能残留的热力图/釉撤销历史，避免导入后撤销跳到旧状态
        this.thicknessMapSnapshot = null;
        this.showThicknessMap = false;
        if (this.glazeHistory) this.glazeHistory.length = 0;

        console.log('作品导入成功，顶点:', count);
        return true;
    }
    
    setClayColor(color, clayType = null) {
        // 更新基础陶土颜色
        if (typeof color === 'string') {
            this.baseClayColor = new THREE.Color(color);
        } else if (typeof color === 'number') {
            this.baseClayColor = new THREE.Color(color);
        }
        
        // 更新陶土类型
        if (clayType) {
            this.clayType = clayType;
        }
        
        // 更新原始陶土材质颜色
        if (this.clayMaterial) {
            this.clayMaterial.color = this.baseClayColor.clone();
        }
        
        // 为所有添加对象同步颜色（包括组内子对象）
        const updateObjColor = (mesh) => {
            if (mesh && mesh.material && mesh.material.color) {
                mesh.material.color = this.baseClayColor.clone();
                mesh.material.needsUpdate = true;
            }
        };
        const traverseObj = (obj) => {
            if (obj instanceof THREE.Group) {
                obj.children.forEach(child => traverseObj(child));
            } else {
                updateObjColor(obj);
            }
        };
        if (this.newClayMeshes) this.newClayMeshes.forEach(m => traverseObj(m));
        if (this.handles) this.handles.forEach(m => traverseObj(m));
        if (this.decorationMeshes) this.decorationMeshes.forEach(m => traverseObj(m));
        
        console.log('陶土颜色已更新为:', this.baseClayColor.getHexString(), '类型:', this.clayType);
    }
    
    exportImage() {
        // 拍前强制渲染一帧，配合 preserveDrawingBuffer:true 保证拿到当前画面而非黑屏
        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
        }
        const canvas = this.canvas;
        const link = document.createElement('a');
        link.download = '陶艺作品_' + new Date().toISOString().slice(0, 19).replace(/:/g, '-') + '.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
    }
    
    start() {
        // 已经在_initialize中初始化了所有内容
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = SculptEngine;
}
