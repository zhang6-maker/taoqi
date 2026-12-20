class SceneManager {
    constructor(engine) {
        this.engine = engine;
        this.scene = null;
        this.renderer = null;
        this.wheelGroup = null;
    }
    
    // 别名方法：initScene -> createScene
    initScene() {
        return this.createScene();
    }
    
    createScene() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0xf0f0f0);
        return this.scene;
    }
    
    getScene() {
        return this.scene;
    }
    
    createRenderer(canvas) {
        const renderer = new THREE.WebGLRenderer({ 
            canvas: canvas,
            antialias: true
        });
        renderer.setSize(canvas.clientWidth, canvas.clientHeight);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.0;
        this.renderer = renderer;
        return renderer;
    }
    
    getRenderer() {
        return this.renderer;
    }
    
    setupLighting() {
        const mainLight = new THREE.DirectionalLight(0xffffff, 1.5);
        mainLight.position.set(5, 10, 5);
        mainLight.castShadow = true;
        mainLight.shadow.mapSize.width = 1024;
        mainLight.shadow.mapSize.height = 1024;
        this.scene.add(mainLight);
        
        const ambientLight = new THREE.AmbientLight(0xffffff, 1.0);
        this.scene.add(ambientLight);
        
        const fillLight = new THREE.DirectionalLight(0xffffff, 0.8);
        fillLight.position.set(-3, 5, -3);
        this.scene.add(fillLight);
        
        const bottomLight = new THREE.DirectionalLight(0xffffff, 0.6);
        bottomLight.position.set(0, -5, 0);
        this.scene.add(bottomLight);
        
        const sideLight = new THREE.DirectionalLight(0xffffff, 0.7);
        sideLight.position.set(5, 2, -5);
        this.scene.add(sideLight);
        
        const backLight = new THREE.DirectionalLight(0xffffff, 0.6);
        backLight.position.set(-5, 3, 5);
        this.scene.add(backLight);
        
        const topLight = new THREE.DirectionalLight(0xffffff, 0.5);
        topLight.position.set(0, 8, 0);
        this.scene.add(topLight);
    }
    
    addToScene(object) {
        if (this.scene) {
            this.scene.add(object);
        }
    }
    
    removeFromScene(object) {
        if (this.scene) {
            this.scene.remove(object);
        }
    }
    
    setWheelGroup(wheelGroup) {
        this.wheelGroup = wheelGroup;
    }
    
    addToWheelGroup(object) {
        if (this.wheelGroup) {
            this.wheelGroup.add(object);
        } else if (this.scene) {
            this.scene.add(object);
        }
    }
    
    removeFromWheelGroup(object) {
        if (this.wheelGroup) {
            this.wheelGroup.remove(object);
        } else if (this.scene) {
            this.scene.remove(object);
        }
    }
    
    render(camera) {
        if (this.renderer && this.scene && camera) {
            this.renderer.render(this.scene, camera);
        }
    }
    
    onResize(width, height) {
        if (this.renderer) {
            this.renderer.setSize(width, height);
        }
    }
    
    handleResize(width, height) {
        this.onResize(width, height);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = SceneManager;
}
