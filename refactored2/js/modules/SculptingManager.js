class SculptingManager {
    constructor(engine) {
        this.engine = engine;
        
        this.currentTool = 'finger';
        this.toolSize = 30;
        this.toolStrength = 15;
        this.isSubtract = false;
        this.isSculpting = false;
        this.lastSculptPosition = null;
    }
    
    setTool(tool) {
        this.currentTool = tool;
    }
    
    setToolSize(size) {
        this.toolSize = Math.max(10, Math.min(80, size));
    }
    
    setToolStrength(strength) {
        this.toolStrength = Math.max(5, Math.min(50, strength));
    }
    
    startSculpting(event) {
        this.isSculpting = true;
        this.lastSculptPosition = null;
        // 立即应用一次塑形
        this.applySculpting(event);
    }
    
    endSculpting() {
        this.isSculpting = false;
        this.lastSculptPosition = null;
    }
    
    applySculpting(event) {
        const clayManager = this.engine.clayManager;
        if (!clayManager || !clayManager.clayMesh) return;
        
        // 将鼠标事件转换为3D位置
        const rect = this.engine.canvas.getBoundingClientRect();
        const mouse = new THREE.Vector2(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );
        
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, this.engine.camera);
        
        // 射线检测与泥料网格的交点
        const intersects = raycaster.intersectObject(clayManager.clayMesh);
        if (intersects.length === 0) return;
        
        const intersect = intersects[0];
        let position = intersect.point.clone();
        
        // 计算法线（如果face存在则使用face.normal，否则计算顶点法线）
        let normal;
        if (intersect.face && intersect.face.normal) {
            normal = intersect.face.normal.clone();
            // 转换法线到世界坐标
            if (clayManager.clayMesh.parent && clayManager.clayMesh.parent !== this.engine.scene) {
                const worldNormal = new THREE.Vector3();
                clayManager.clayMesh.localToWorld(worldNormal.copy(normal));
                worldNormal.sub(clayManager.clayMesh.position).normalize();
                normal = worldNormal;
            }
        } else {
            // 如果没有face，使用位置到原点的方向作为法线
            normal = position.clone().normalize();
        }
        
        // 如果泥料在wheelGroup中，需要转换到世界坐标
        if (clayManager.clayMesh.parent && clayManager.clayMesh.parent !== this.engine.scene) {
            const worldPosition = new THREE.Vector3();
            clayManager.clayMesh.localToWorld(worldPosition.copy(position));
            position.copy(worldPosition);
        }
        
        // 调用原始的applySculpting逻辑
        this.applySculptingToPosition(position, normal, this.isSubtract);
    }
    
    applySculptingToPosition(position, normal, isSubtract) {
        const clayManager = this.engine.clayManager;
        if (!clayManager || !clayManager.clayMesh) return;
        
        let toolRadius, baseIntensity;
        
        switch (this.currentTool) {
            case 'finger':
                toolRadius = (this.toolSize / 100) * 0.8;
                baseIntensity = (this.toolStrength / 100) * 0.06;
                break;
            case 'thumb':
                toolRadius = (this.toolSize / 100) * 1.0;
                baseIntensity = (this.toolStrength / 100) * 0.12;
                break;
            case 'palm':
                toolRadius = (this.toolSize / 100) * 2.5;
                baseIntensity = (this.toolStrength / 100) * 0.15;
                break;
            default:
                toolRadius = (this.toolSize / 100) * 1.2;
                baseIntensity = (this.toolStrength / 100) * 0.08;
        }
        
        const wetnessBoost = Math.max(1.0, clayManager.clayWetness / 80);
        let finalIntensity = baseIntensity * wetnessBoost;
        const hardnessScale = Math.max(0.3, 1.0 - (clayManager.clayHardness / 30) * 0.7);
        finalIntensity *= hardnessScale;
        
        const touchHeight = position.y;
        const touchRadius = Math.sqrt(position.x * position.x + position.z * position.z);
        const touchAngle = Math.atan2(position.z, position.x);
        
        let affectedVertices = 0;
        const vertices = clayManager.vertices;
        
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
            
            if (inToolRange || (inRingRange && this.engine.wheelManager.wheelRotating) || (inAngleRange && heightDifference < 0.15)) {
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
                    } else if (this.currentTool === 'finger') {
                        const surfaceNormal = vertex.clone().normalize();
                        displacement = surfaceNormal.multiplyScalar(
                            finalIntensity * influence * direction * 1.2
                        );
                        if (this.engine.wheelManager.wheelRotating) {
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
            clayManager.updateGeometry();
        }
    }
    
    calculateSmoothDisplacement(vertex, influence, intensity) {
        const clayManager = this.engine.clayManager;
        if (!clayManager) return new THREE.Vector3();
        
        let averagePosition = new THREE.Vector3();
        let neighborCount = 0;
        const smoothRadius = 0.2;
        
        for (let i = 0; i < clayManager.vertices.length; i++) {
            const neighbor = clayManager.vertices[i];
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
}
