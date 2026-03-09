class CameraManager {
    constructor(engine) {
        this.engine = engine;
        
        this.cameraDistance = 4.0;
        this.cameraAngleX = 0.2;
        this.cameraAngleY = 0;
        this.cameraTarget = new THREE.Vector3(0, -0.2, 0);
        this.camera = null;
    }
    
    createCamera(canvas) {
        const camera = new THREE.PerspectiveCamera(
            50,
            canvas.clientWidth / canvas.clientHeight,
            0.1,
            1000
        );
        
        this.camera = camera;
        this.updatePosition();
        
        return camera;
    }
    
    initCamera(canvas) {
        if (!this.camera) {
            this.camera = this.createCamera(canvas);
            this.engine.camera = this.camera;
        }
        return this.camera;
    }
    
    getCamera() {
        return this.camera;
    }
    
    rotateCamera(deltaX, deltaY) {
        this.rotate(deltaX, deltaY);
    }
    
    setCameraDistance(distance) {
        this.cameraDistance = distance;
        this.updatePosition();
    }
    
    handleResize(width, height) {
        this.onResize(width, height);
    }
    
    updatePosition() {
        const camera = this.engine.camera;
        if (!camera) return;
        
        camera.position.x = this.cameraTarget.x + Math.sin(this.cameraAngleY) * Math.cos(this.cameraAngleX) * this.cameraDistance;
        camera.position.y = this.cameraTarget.y + Math.sin(this.cameraAngleX) * this.cameraDistance;
        camera.position.z = this.cameraTarget.z + Math.cos(this.cameraAngleY) * Math.cos(this.cameraAngleX) * this.cameraDistance;
        camera.lookAt(this.cameraTarget);
    }
    
    rotate(deltaX, deltaY) {
        this.cameraAngleY += deltaX * 0.005;
        this.cameraAngleX += deltaY * 0.005;
        this.cameraAngleX = Math.max(-Math.PI/3, Math.min(Math.PI/3, this.cameraAngleX));
        this.updatePosition();
    }
    
    zoom(delta) {
        this.cameraDistance += delta * 0.005;
        this.cameraDistance = Math.max(2, Math.min(8, this.cameraDistance));
        this.updatePosition();
    }
    
    setFrontView() {
        this.cameraAngleX = 0;
        this.cameraAngleY = 0;
        this.cameraDistance = 8.0;
        this.updatePosition();
    }
    
    onResize(width, height) {
        const camera = this.engine.camera;
        if (!camera) return;
        
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
    }
}
