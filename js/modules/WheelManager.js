class WheelManager {
    constructor(engine) {
        this.engine = engine;
        this.wheelGroup = null;
        this.wheelDisk = null;
        
        this.wheelRotating = false;
        this.wheelRotationSpeed = (60 / 60) * Math.PI * 2 * 0.1;
        this.wheelRPM = 60;
    }
    
    createWheel() {
        this.wheelGroup = new THREE.Group();
        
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
        
        this.addWheelAccessories();
        
        return this.wheelGroup;
    }
    
    addWheelAccessories() {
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
    }
    
    // 别名方法：toggleWheel -> toggleRotation
    toggleWheel() {
        return this.toggleRotation();
    }
    
    toggleRotation() {
        this.wheelRotating = !this.wheelRotating;
        return this.wheelRotating;
    }
    
    // 别名方法：setWheelSpeed -> setRPM
    setWheelSpeed(speed) {
        return this.setRPM(speed);
    }
    
    setRPM(rpm) {
        this.wheelRPM = Math.max(10, Math.min(120, rpm));
        this.wheelRotationSpeed = (rpm / 60) * Math.PI * 2 * 0.1;
    }
    
    update(deltaTime) {
        if (this.wheelRotating && this.wheelGroup) {
            this.wheelGroup.rotation.y += this.wheelRotationSpeed;
        }
    }
    
    addToGroup(object) {
        if (this.wheelGroup) {
            this.wheelGroup.add(object);
        }
    }
    
    removeFromGroup(object) {
        if (this.wheelGroup) {
            this.wheelGroup.remove(object);
        }
    }
    
    getWheelGroup() {
        return this.wheelGroup;
    }
    
    getWheelRPM() {
        return this.wheelRPM;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = WheelManager;
}
