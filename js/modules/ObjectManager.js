class ObjectManager {
    constructor(engine) {
        this.engine = engine;
        
        this.newClayMeshes = [];
        this.handles = [];
        
        this.selectedObject = null;
        this.previousEmissive = null;
        
        this.rotationGizmo = null;
        this.isRotating = false;
        this.rotationAxis = null;
        this.rotationStartAngle = 0;
        this.rotationStartRotation = { x: 0, y: 0, z: 0 };
        this.rotationPlane = null;
        this.rotationStartPoint = null;
    }
    
    addNewClay(size, shape = 'sphere', rotationX = 0, rotationY = 0, rotationZ = 0) {
        let newClayGeometry;
        const vertexColors = [];
        const glazeThickness = [];
        
        switch (shape) {
            case 'cube':
                newClayGeometry = new THREE.BoxGeometry(size * 2, size * 2, size * 2, 64, 64, 64);
                break;
            case 'cylinder':
                newClayGeometry = new THREE.CylinderGeometry(size, size, size * 2, 128, 64);
                break;
            case 'cone':
                newClayGeometry = new THREE.ConeGeometry(size, size * 2, 128, 64);
                break;
            case 'torus':
                newClayGeometry = new THREE.TorusGeometry(size * 0.7, size * 0.3, 64, 128);
                break;
            case 'sphere':
            default:
                newClayGeometry = new THREE.SphereGeometry(size, 128, 64);
                break;
        }
        
        const positionAttribute = newClayGeometry.attributes.position;
        const vertexCount = positionAttribute.count;
        const vertexColorsArray = new Float32Array(vertexCount * 3);
        for (let i = 0; i < vertexCount; i++) {
            vertexColorsArray[i * 3] = 1.0;
            vertexColorsArray[i * 3 + 1] = 1.0;
            vertexColorsArray[i * 3 + 2] = 1.0;
        }
        newClayGeometry.setAttribute('color', new THREE.BufferAttribute(vertexColorsArray, 3));
        
        const glazeThicknessArray = new Float32Array(vertexCount);
        for (let i = 0; i < vertexCount; i++) {
            glazeThicknessArray[i] = 0.0;
        }
        
        const vertices = [];
        for (let i = 0; i < vertexCount; i++) {
            const vertex = new THREE.Vector3(
                positionAttribute.getX(i),
                positionAttribute.getY(i),
                positionAttribute.getZ(i)
            );
            
            const noise = (Math.random() - 0.5) * size * 0.03;
            const distance = vertex.length();
            if (distance > 0.001) {
                vertex.normalize().multiplyScalar(distance + noise);
            }
            
            if (vertex.y < -size * 0.5) {
                const bottomFactor = Math.abs(vertex.y + size * 0.5) / (size * 0.3);
                const flatteningAmount = bottomFactor * size * 0.05;
                vertex.y += flatteningAmount;
            }
            
            vertices.push(vertex.clone());
            positionAttribute.setXYZ(i, vertex.x, vertex.y, vertex.z);
        }
        
        positionAttribute.needsUpdate = true;
        newClayGeometry.computeVertexNormals();
        
        const newClayMaterial = new THREE.MeshPhysicalMaterial({
            color: 0x8B4513,
            roughness: 0.35,
            metalness: 0.0,
            clearcoat: 0.9,
            clearcoatRoughness: 0.25,
            reflectivity: 0.6,
            side: THREE.DoubleSide,
            vertexColors: true
        });
        
        const newClayMesh = new THREE.Mesh(newClayGeometry, newClayMaterial);
        
        const angle = Math.random() * Math.PI * 2;
        const distance = 1.2 + Math.random() * 0.8;
        newClayMesh.position.x = Math.cos(angle) * distance;
        newClayMesh.position.z = Math.sin(angle) * distance;
        newClayMesh.position.y = 1.18;
        
        newClayMesh.rotation.x = rotationX * (Math.PI / 180);
        newClayMesh.rotation.y = rotationY * (Math.PI / 180);
        newClayMesh.rotation.z = rotationZ * (Math.PI / 180);
        
        newClayMesh.castShadow = true;
        newClayMesh.receiveShadow = true;
        
        newClayMesh.userData = {
            vertices: vertices,
            originalPositions: vertices.map(v => v.clone()),
            vertexColors: vertexColorsArray,
            glazeThickness: glazeThicknessArray,
            isNewClay: true,
            shape: shape
        };
        
        this.engine.wheelManager.addToGroup(newClayMesh);
        this.newClayMeshes.push(newClayMesh);
        
        return newClayMesh;
    }
    
    addHandle(size, thickness, type, rotationX = 0, rotationY = 0, rotationZ = 0) {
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
                    new THREE.Vector3(-size * 0.3, size * 0.25, 0),
                    new THREE.Vector3(0, size * 0.35, 0),
                    new THREE.Vector3(size * 0.3, size * 0.25, 0),
                    new THREE.Vector3(size * 0.6, -size * 0.15, 0)
                ]);
                handleGeometry = new THREE.TubeGeometry(curve, 64, thickness, 16, false);
                break;
            case 'simple':
            default:
                const simpleCurve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(-size * 0.5, 0, 0),
                    new THREE.Vector3(-size * 0.25, size * 0.2, size * 0.2),
                    new THREE.Vector3(0, size * 0.3, size * 0.3),
                    new THREE.Vector3(size * 0.25, size * 0.2, size * 0.2),
                    new THREE.Vector3(size * 0.5, 0, 0)
                ]);
                handleGeometry = new THREE.TubeGeometry(simpleCurve, 32, thickness, 16, false);
                break;
        }
        
        const handleMaterial = new THREE.MeshPhysicalMaterial({
            color: 0x8B4513,
            roughness: 0.35,
            metalness: 0.0,
            clearcoat: 0.9,
            clearcoatRoughness: 0.25,
            reflectivity: 0.6,
            side: THREE.DoubleSide
        });
        
        const handleMesh = new THREE.Mesh(handleGeometry, handleMaterial);
        
        const vertices = [];
        const positionAttribute = handleGeometry.attributes.position;
        for (let i = 0; i < positionAttribute.count; i++) {
            vertices.push(new THREE.Vector3(
                positionAttribute.getX(i),
                positionAttribute.getY(i),
                positionAttribute.getZ(i)
            ));
        }
        handleMesh.userData = { vertices: vertices, isHandle: true };
        
        const clayManager = this.engine.clayManager;
        if (clayManager && clayManager.clayMesh) {
            clayManager.clayGeometry.computeBoundingBox();
            const boundingBox = clayManager.clayGeometry.boundingBox;
            const potteryHeight = boundingBox.max.y - boundingBox.min.y;
            const potteryRadius = Math.max(
                Math.abs(boundingBox.max.x),
                Math.abs(boundingBox.max.z)
            );
            
            handleMesh.position.x = potteryRadius + size * 0.3;
            handleMesh.position.z = 0;
            handleMesh.position.y = clayManager.clayMesh.position.y + potteryHeight * 0.6;
        } else {
            handleMesh.position.x = 1.0;
            handleMesh.position.z = 0;
            handleMesh.position.y = 1.18;
        }
        
        handleMesh.rotation.x = rotationX * (Math.PI / 180);
        handleMesh.rotation.y = rotationY * (Math.PI / 180);
        handleMesh.rotation.z = rotationZ * (Math.PI / 180);
        
        handleMesh.castShadow = true;
        handleMesh.receiveShadow = true;
        
        this.engine.wheelManager.addToGroup(handleMesh);
        this.handles.push(handleMesh);
        
        return handleMesh;
    }
    
    selectObject(object) {
        this.clearSelection();
        
        this.selectedObject = object;
        
        if (object.material && object.material.emissive !== undefined) {
            this.previousEmissive = object.material.emissive.clone();
            object.material.emissive.setHex(0x444444);
            object.material.needsUpdate = true;
        }
    }
    
    clearSelection() {
        if (this.selectedObject && this.previousEmissive) {
            if (this.selectedObject.material && this.selectedObject.material.emissive !== undefined) {
                this.selectedObject.material.emissive.copy(this.previousEmissive);
                this.selectedObject.material.needsUpdate = true;
            }
            this.previousEmissive = null;
        }
        this.selectedObject = null;
        this.removeRotationGizmo();
    }
    
    updateSelectedObjectSize(size) {
        if (!this.selectedObject) return;
        this.selectedObject.scale.set(size, size, size);
    }
    
    updateSelectedObjectRotation(rotation, axis) {
        if (!this.selectedObject) return;
        
        if (axis === 'x') {
            this.selectedObject.rotation.x = rotation * (Math.PI / 180);
        } else if (axis === 'y') {
            this.selectedObject.rotation.y = rotation * (Math.PI / 180);
        } else if (axis === 'z') {
            this.selectedObject.rotation.z = rotation * (Math.PI / 180);
        }
    }
    
    copySelectedObject() {
        if (!this.selectedObject) return;
        
        const clonedObject = this.selectedObject.clone();
        
        if (this.selectedObject.material) {
            clonedObject.material = this.selectedObject.material.clone();
        }
        
        if (this.selectedObject.geometry) {
            clonedObject.geometry = this.selectedObject.geometry.clone();
        }
        
        const offset = 0.5;
        clonedObject.position.x += offset;
        clonedObject.position.z += offset;
        
        if (this.selectedObject.userData) {
            clonedObject.userData = { ...this.selectedObject.userData };
        }
        
        clonedObject.castShadow = true;
        clonedObject.receiveShadow = true;
        
        this.engine.wheelManager.addToGroup(clonedObject);
        
        if (this.selectedObject === this.engine.clayManager.clayMesh) {
            this.newClayMeshes.push(clonedObject);
        } else if (this.newClayMeshes.includes(this.selectedObject)) {
            this.newClayMeshes.push(clonedObject);
        } else if (this.handles.includes(this.selectedObject)) {
            this.handles.push(clonedObject);
        }
        
        this.selectObject(clonedObject);
        
        return clonedObject;
    }
    
    createRotationGizmo() {
        if (!this.selectedObject) return;
        
        this.removeRotationGizmo();
        
        const objectPosition = this.selectedObject.position;
        const objectScale = this.selectedObject.scale.x;
        const gizmoSize = objectScale * 0.8;
        
        this.rotationGizmo = new THREE.Group();
        this.rotationGizmo.position.copy(objectPosition);
        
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
        
        this.engine.sceneManager.addToScene(this.rotationGizmo);
    }
    
    removeRotationGizmo() {
        if (this.rotationGizmo) {
            this.engine.sceneManager.removeFromScene(this.rotationGizmo);
            this.rotationGizmo.children.forEach(child => {
                child.geometry.dispose();
                child.material.dispose();
            });
            this.rotationGizmo = null;
        }
    }
    
    updateGizmoPosition() {
        if (this.rotationGizmo && this.selectedObject) {
            this.rotationGizmo.position.copy(this.selectedObject.position);
        }
    }
    
    undoLastAddedClay() {
        if (this.newClayMeshes.length === 0) return false;
        
        const lastClay = this.newClayMeshes.pop();
        this.engine.wheelManager.removeFromGroup(lastClay);
        lastClay.geometry.dispose();
        lastClay.material.dispose();
        
        return true;
    }
    
    undoLastAddedHandle() {
        if (this.handles.length === 0) return false;
        
        const lastHandle = this.handles.pop();
        this.engine.wheelManager.removeFromGroup(lastHandle);
        
        if (lastHandle instanceof THREE.Group) {
            lastHandle.children.forEach(child => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) child.material.dispose();
            });
        } else {
            if (lastHandle.geometry) lastHandle.geometry.dispose();
            if (lastHandle.material) lastHandle.material.dispose();
        }
        
        return true;
    }
}
