class RendererManager {
    constructor(engine) {
        this.engine = engine;
        this.renderer = null;
        this.canvas = null;
    }
    
    initRenderer(canvas) {
        this.canvas = canvas;
        this.renderer = new THREE.WebGLRenderer({ 
            canvas: canvas,
            antialias: true,
            alpha: true
        });
        
        this.renderer.setSize(canvas.clientWidth, canvas.clientHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
    }
    
    getRenderer() {
        return this.renderer;
    }
    
    render(scene, camera) {
        if (this.renderer && scene && camera) {
            this.renderer.render(scene, camera);
        }
    }
    
    setSize(width, height) {
        if (this.renderer) {
            this.renderer.setSize(width, height);
        }
    }
    
    handleResize(width, height) {
        this.setSize(width, height);
    }
}
