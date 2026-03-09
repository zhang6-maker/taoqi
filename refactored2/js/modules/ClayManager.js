class ClayManager {
    constructor(engine) {
        this.engine = engine;
        this.clayMesh = null;
        this.clayGeometry = null;
        this.clayMaterial = null;
        this.vertices = [];
        this.originalPositions = [];
        this.vertexColors = null;
        this.glazeThickness = null;
        
        this.originalClayShape = 'sphere';
        this.originalClaySize = 0.9;
        
        this.baseClayColor = new THREE.Color(0x8B4513);
        
        this.clayWetness = 98;
        this.clayPlasticity = 95;
        this.clayHardness = 5;
        
        this.undoStates = [];
        this.maxUndoStates = 10;
    }
    
    createClay(shape, size) {
        this.originalClayShape = shape;
        this.originalClaySize = size;
        
        let geometry;
        switch (shape) {
            case 'cube':
                geometry = new THREE.BoxGeometry(size * 2, size * 2, size * 2, 64, 64, 64);
                break;
            case 'cylinder':
                geometry = new THREE.CylinderGeometry(size, size, size * 2, 128, 64);
                break;
            case 'cone':
                geometry = new THREE.ConeGeometry(size, size * 2, 128, 64);
                break;
            case 'torus':
                geometry = new THREE.TorusGeometry(size * 0.7, size * 0.3, 64, 128);
                break;
            case 'sphere':
            default:
                geometry = new THREE.SphereGeometry(size, 128, 64);
                break;
        }
        
        this.clayGeometry = geometry;
        
        const positionAttribute = geometry.attributes.position;
        const vertexCount = positionAttribute.count;
        
        this.vertexColors = new Float32Array(vertexCount * 3);
        for (let i = 0; i < vertexCount; i++) {
            this.vertexColors[i * 3] = 1.0;
            this.vertexColors[i * 3 + 1] = 1.0;
            this.vertexColors[i * 3 + 2] = 1.0;
        }
        geometry.setAttribute('color', new THREE.BufferAttribute(this.vertexColors, 3));
        
        this.glazeThickness = new Float32Array(vertexCount);
        for (let i = 0; i < vertexCount; i++) {
            this.glazeThickness[i] = 0.0;
        }
        
        this.vertices = [];
        this.originalPositions = [];
        
        let bottomY = Infinity;
        for (let i = 0; i < vertexCount; i++) {
            const vertex = new THREE.Vector3(
                positionAttribute.getX(i),
                positionAttribute.getY(i),
                positionAttribute.getZ(i)
            );
            
            const noise = (Math.random() - 0.5) * 0.03;
            const distance = vertex.length();
            vertex.normalize().multiplyScalar(distance + noise);
            
            bottomY = Math.min(bottomY, vertex.y);
            
            this.vertices.push(vertex.clone());
            this.originalPositions.push(vertex.clone());
        }
        
        for (let i = 0; i < vertexCount; i++) {
            const vertex = this.vertices[i];
            positionAttribute.setXYZ(i, vertex.x, vertex.y, vertex.z);
        }
        positionAttribute.needsUpdate = true;
        geometry.computeVertexNormals();
        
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
        
        this.clayMesh = new THREE.Mesh(geometry, this.clayMaterial);
        this.clayMesh.position.y = 0.24 - bottomY;
        this.clayMesh.castShadow = true;
        this.clayMesh.receiveShadow = true;
        
        this.saveState();
        
        return this.clayMesh;
    }
    
    updateShape(shape) {
        if (this.originalClayShape === shape) return;
        
        this.originalClayShape = shape;
        
        if (this.clayMesh) {
            this.engine.wheelGroup.remove(this.clayMesh);
            this.clayMesh.geometry.dispose();
        }
        
        return this.createClay(shape, this.originalClaySize);
    }
    
    updateSize(size) {
        if (this.originalClaySize === size) return;
        
        this.originalClaySize = size;
        
        if (this.clayMesh) {
            this.engine.wheelGroup.remove(this.clayMesh);
            this.clayMesh.geometry.dispose();
        }
        
        return this.createClay(this.originalClayShape, size);
    }
    
    updateRotation(rotation, axis) {
        if (!this.clayMesh) return;
        
        if (axis === 'x') {
            this.clayMesh.rotation.x = rotation * (Math.PI / 180);
        } else if (axis === 'y') {
            this.clayMesh.rotation.y = rotation * (Math.PI / 180);
        } else if (axis === 'z') {
            this.clayMesh.rotation.z = rotation * (Math.PI / 180);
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
        }
    }
    
    resetClay() {
        this.vertices = this.originalPositions.map(v => v.clone());
        this.updateGeometry();
        this.saveState();
    }
    
    setWetness(wetness) {
        this.clayWetness = Math.max(50, Math.min(150, wetness));
        this.updateMaterialWetness();
    }
    
    setPlasticity(plasticity) {
        this.clayPlasticity = Math.max(30, Math.min(100, plasticity));
    }
    
    setHardness(hardness) {
        this.clayHardness = Math.max(1, Math.min(30, hardness));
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
    
    // 兼容性方法
    getClayGeometry() {
        return this.clayGeometry;
    }
    
    getClayMaterial() {
        return this.clayMaterial;
    }
    
    getVertices() {
        return this.vertices;
    }
    
    getOriginalPositions() {
        return this.originalPositions;
    }
    
    getClayMesh() {
        return this.clayMesh;
    }
    
    updateClayShape(shape) {
        const mesh = this.updateShape(shape);
        if (mesh && this.engine && this.engine.wheelGroup) {
            this.engine.wheelGroup.add(mesh);
        }
        return mesh;
    }
    
    updateClaySize(size) {
        const mesh = this.updateSize(size);
        if (mesh && this.engine && this.engine.wheelGroup) {
            this.engine.wheelGroup.add(mesh);
        }
        return mesh;
    }
    
    updateClayRotation(rotation, axis) {
        this.updateRotation(rotation, axis);
    }
    
    updateClayWetness(wetness) {
        this.setWetness(wetness);
    }
}
