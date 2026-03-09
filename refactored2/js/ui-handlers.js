let operationMode = 'sculpt';
let previewClayMesh = null;
let previewHandleMesh = null;
let previewHandleGroup = null;

function setTool(tool) {
    if (!window.engine) return;
    
    window.engine.setTool(tool);
    
    document.querySelectorAll('.tool-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    const activeBtn = document.querySelector(`.tool-btn[data-tool="${tool}"]`);
    if (activeBtn) {
        activeBtn.classList.add('active');
    }
}

function setOperationMode(mode) {
    operationMode = mode;
    
    document.querySelectorAll('#sculptModeBtn, #dragModeBtn, #rotateModeBtn').forEach(btn => {
        btn.style.backgroundColor = '';
        btn.style.color = '';
    });
    
    const activeBtn = document.getElementById(`${mode}ModeBtn`);
    if (activeBtn) {
        activeBtn.style.backgroundColor = '#4CAF50';
        activeBtn.style.color = 'white';
    }
    
    if (window.engine) {
        window.engine.operationMode = mode;
    }
}

function toggleWheel() {
    if (!window.engine) return;
    
    const isRotating = window.engine.toggleWheel();
    const btn = document.getElementById('wheelToggleBtn');
    
    if (isRotating) {
        btn.textContent = '⏹️ 停止转盘';
    } else {
        btn.textContent = '🎡 启动转盘';
    }
}

function setWheelSpeed(speed) {
    if (!window.engine) return;
    
    window.engine.setWheelSpeed(parseInt(speed));
    document.getElementById('wheelSpeedValue').textContent = speed;
}

function updateOriginalClayShape(shape) {
    if (!window.engine) return;
    
    window.engine.updateOriginalClayShape(shape);
}

function updateOriginalClaySize(size) {
    if (!window.engine) return;
    
    window.engine.updateOriginalClaySize(parseFloat(size));
    document.getElementById('originalClaySizeValue').textContent = size;
}

function updateOriginalClayRotation(rotation, axis) {
    if (!window.engine) return;
    
    window.engine.updateOriginalClayRotation(parseFloat(rotation), axis);
    document.getElementById(`originalClayRotation${axis.toUpperCase()}Value`).textContent = rotation + '°';
}

function setClayWetness(wetness) {
    if (!window.engine) return;
    
    window.engine.setClayWetness(parseInt(wetness));
    document.getElementById('clayWetnessValue').textContent = wetness;
}

function resetClay() {
    if (!window.engine) return;
    
    window.engine.clayManager.resetClay();
}

function clearSelection() {
    if (!window.engine) return;
    
    window.engine.clearObjectSelection();
}

function updateSelectedObjectSize(size) {
    if (!window.engine) return;
    
    window.engine.updateSelectedObjectSize(parseFloat(size));
    document.getElementById('selectedObjectSizeValue').textContent = size;
}

function updateSelectedObjectRotation(rotation, axis) {
    if (!window.engine) return;
    
    window.engine.updateSelectedObjectRotation(parseFloat(rotation), axis);
    document.getElementById(`selectedObjectRotation${axis.toUpperCase()}Value`).textContent = rotation + '°';
}

function showAddClayPanel() {
    document.getElementById('addClayPanel').style.display = 'flex';
    updatePreviewClay();
}

function cancelAddClay() {
    document.getElementById('addClayPanel').style.display = 'none';
    
    if (previewClayMesh && window.engine) {
        window.engine.sceneManager.removeFromScene(previewClayMesh);
        previewClayMesh = null;
    }
}

function updatePreviewClay() {
    if (!window.engine) return;
    
    const shape = document.getElementById('newClayShape').value;
    const size = parseFloat(document.getElementById('newClaySize').value);
    const rotationX = parseFloat(document.getElementById('newClayRotationX').value);
    const rotationY = parseFloat(document.getElementById('newClayRotationY').value);
    const rotationZ = parseFloat(document.getElementById('newClayRotationZ').value);
    
    document.getElementById('newClaySizeValue').textContent = size;
    document.getElementById('newClayRotationXValue').textContent = rotationX + '°';
    document.getElementById('newClayRotationYValue').textContent = rotationY + '°';
    document.getElementById('newClayRotationZValue').textContent = rotationZ + '°';
    
    if (previewClayMesh) {
        window.engine.sceneManager.removeFromScene(previewClayMesh);
    }
    
    let geometry;
    switch (shape) {
        case 'cube':
            geometry = new THREE.BoxGeometry(size * 2, size * 2, size * 2, 32, 32, 32);
            break;
        case 'cylinder':
            geometry = new THREE.CylinderGeometry(size, size, size * 2, 64, 32);
            break;
        case 'cone':
            geometry = new THREE.ConeGeometry(size, size * 2, 64, 32);
            break;
        case 'torus':
            geometry = new THREE.TorusGeometry(size * 0.7, size * 0.3, 32, 64);
            break;
        case 'sphere':
        default:
            geometry = new THREE.SphereGeometry(size, 64, 32);
            break;
    }
    
    const material = new THREE.MeshPhysicalMaterial({
        color: 0x8B4513,
        roughness: 0.35,
        metalness: 0.0,
        clearcoat: 0.9,
        clearcoatRoughness: 0.25,
        reflectivity: 0.6,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7
    });
    
    previewClayMesh = new THREE.Mesh(geometry, material);
    previewClayMesh.position.set(0, 1.18, 0);
    previewClayMesh.rotation.x = rotationX * (Math.PI / 180);
    previewClayMesh.rotation.y = rotationY * (Math.PI / 180);
    previewClayMesh.rotation.z = rotationZ * (Math.PI / 180);
    previewClayMesh.castShadow = true;
    previewClayMesh.receiveShadow = true;
    
    window.engine.sceneManager.addToScene(previewClayMesh);
}

function confirmAddClay() {
    if (!window.engine) return;
    
    const shape = document.getElementById('newClayShape').value;
    const size = parseFloat(document.getElementById('newClaySize').value);
    const rotationX = parseFloat(document.getElementById('newClayRotationX').value);
    const rotationY = parseFloat(document.getElementById('newClayRotationY').value);
    const rotationZ = parseFloat(document.getElementById('newClayRotationZ').value);
    
    if (previewClayMesh) {
        window.engine.sceneManager.removeFromScene(previewClayMesh);
        previewClayMesh = null;
    }
    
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
    
    const material = new THREE.MeshPhysicalMaterial({
        color: 0x8B4513,
        roughness: 0.35,
        metalness: 0.0,
        clearcoat: 0.9,
        clearcoatRoughness: 0.25,
        reflectivity: 0.6,
        side: THREE.DoubleSide
    });
    
    const clayMesh = new THREE.Mesh(geometry, material);
    clayMesh.position.set(0, 1.18, 0);
    clayMesh.rotation.x = rotationX * (Math.PI / 180);
    clayMesh.rotation.y = rotationY * (Math.PI / 180);
    clayMesh.rotation.z = rotationZ * (Math.PI / 180);
    clayMesh.castShadow = true;
    clayMesh.receiveShadow = true;
    clayMesh.userData = {
        shape: shape,
        originalSize: size
    };
    
    if (!window.engine.newClayMeshes) {
        window.engine.newClayMeshes = [];
    }
    window.engine.newClayMeshes.push(clayMesh);
    window.engine.sceneManager.addToWheelGroup(clayMesh);
    
    document.getElementById('addClayPanel').style.display = 'none';
}

function undoLastAddedClay() {
    if (!window.engine || !window.engine.newClayMeshes || window.engine.newClayMeshes.length === 0) {
        return;
    }
    
    const lastClay = window.engine.newClayMeshes.pop();
    window.engine.sceneManager.removeFromWheelGroup(lastClay);
}

function deleteSelectedClay() {
    if (!window.engine || !window.engine.selectedObject) {
        return;
    }
    
    const newClayMeshes = window.engine.newClayMeshes || [];
    const index = newClayMeshes.indexOf(window.engine.selectedObject);
    
    if (index !== -1) {
        newClayMeshes.splice(index, 1);
        window.engine.sceneManager.removeFromWheelGroup(window.engine.selectedObject);
        window.engine.clearObjectSelection();
    }
}

function showAddHandlePanel() {
    document.getElementById('addHandlePanel').style.display = 'flex';
    updatePreviewHandle();
}

function cancelAddHandle() {
    document.getElementById('addHandlePanel').style.display = 'none';
    
    if (previewHandleGroup && window.engine) {
        window.engine.sceneManager.removeFromScene(previewHandleGroup);
        previewHandleGroup = null;
        previewHandleMesh = null;
    }
}

function updatePreviewHandle() {
    if (!window.engine) return;
    
    const type = document.getElementById('handleType').value;
    const size = parseFloat(document.getElementById('handleSize').value);
    const thickness = parseFloat(document.getElementById('handleThickness').value);
    const rotationX = parseFloat(document.getElementById('handleRotationX').value);
    const rotationY = parseFloat(document.getElementById('handleRotationY').value);
    const rotationZ = parseFloat(document.getElementById('handleRotationZ').value);
    
    document.getElementById('handleSizeValue').textContent = size;
    document.getElementById('handleThicknessValue').textContent = thickness;
    document.getElementById('handleRotationXValue').textContent = rotationX + '°';
    document.getElementById('handleRotationYValue').textContent = rotationY + '°';
    document.getElementById('handleRotationZValue').textContent = rotationZ + '°';
    
    if (previewHandleGroup) {
        window.engine.sceneManager.removeFromScene(previewHandleGroup);
    }
    
    previewHandleGroup = createHandleMesh(type, size, thickness, true);
    previewHandleGroup.rotation.x = rotationX * (Math.PI / 180);
    previewHandleGroup.rotation.y = rotationY * (Math.PI / 180);
    previewHandleGroup.rotation.z = rotationZ * (Math.PI / 180);
    
    window.engine.sceneManager.addToScene(previewHandleGroup);
}

function createHandleMesh(type, size, thickness, isPreview = false) {
    const group = new THREE.Group();
    const material = new THREE.MeshPhysicalMaterial({
        color: 0x8B4513,
        roughness: 0.35,
        metalness: 0.0,
        clearcoat: 0.9,
        clearcoatRoughness: 0.25,
        reflectivity: 0.6,
        side: THREE.DoubleSide,
        transparent: isPreview,
        opacity: isPreview ? 0.7 : 1.0
    });
    
    switch (type) {
        case 'ear':
            const earCurve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(-size * 0.5, 0, 0),
                new THREE.Vector3(-size * 0.3, size * 0.3, size * 0.2),
                new THREE.Vector3(0, size * 0.5, size * 0.4),
                new THREE.Vector3(size * 0.3, size * 0.3, size * 0.2),
                new THREE.Vector3(size * 0.5, 0, 0),
                new THREE.Vector3(size * 0.3, -size * 0.2, size * 0.1),
                new THREE.Vector3(0, -size * 0.3, size * 0.2),
                new THREE.Vector3(-size * 0.3, -size * 0.2, size * 0.1),
                new THREE.Vector3(-size * 0.5, 0, 0)
            ]);
            const earGeometry = new THREE.TubeGeometry(earCurve, 64, thickness, 16, false);
            const earMesh = new THREE.Mesh(earGeometry, material);
            group.add(earMesh);
            break;
            
        case 'loop':
            const loopGeometry = new THREE.TorusGeometry(size * 0.6, thickness, 32, 64);
            const loopMesh = new THREE.Mesh(loopGeometry, material);
            group.add(loopMesh);
            break;
            
        case 'curved':
            const curvedCurve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(-size * 0.8, 0, 0),
                new THREE.Vector3(-size * 0.4, size * 0.3, size * 0.3),
                new THREE.Vector3(0, size * 0.4, size * 0.5),
                new THREE.Vector3(size * 0.4, size * 0.3, size * 0.3),
                new THREE.Vector3(size * 0.8, 0, 0)
            ]);
            const curvedGeometry = new THREE.TubeGeometry(curvedCurve, 64, thickness, 16, false);
            const curvedMesh = new THREE.Mesh(curvedGeometry, material);
            group.add(curvedMesh);
            break;
            
        case 'flower':
            const petalCount = 6;
            for (let i = 0; i < petalCount; i++) {
                const angle = (i / petalCount) * Math.PI * 2;
                const petalCurve = new THREE.CatmullRomCurve3([
                    new THREE.Vector3(0, 0, 0),
                    new THREE.Vector3(Math.cos(angle) * size * 0.3, Math.sin(angle) * size * 0.3, size * 0.2),
                    new THREE.Vector3(Math.cos(angle) * size * 0.6, Math.sin(angle) * size * 0.6, size * 0.3),
                    new THREE.Vector3(Math.cos(angle) * size * 0.3, Math.sin(angle) * size * 0.3, size * 0.4),
                    new THREE.Vector3(0, 0, 0)
                ]);
                const petalGeometry = new THREE.TubeGeometry(petalCurve, 32, thickness * 0.6, 8, false);
                const petalMesh = new THREE.Mesh(petalGeometry, material);
                group.add(petalMesh);
            }
            break;
            
        case 'spiral':
            const spiralPoints = [];
            const spiralTurns = 3;
            for (let i = 0; i <= 64; i++) {
                const t = i / 64;
                const angle = t * Math.PI * 2 * spiralTurns;
                const radius = size * (1 - t * 0.5);
                spiralPoints.push(new THREE.Vector3(
                    Math.cos(angle) * radius,
                    Math.sin(angle) * radius,
                    t * size * 0.8
                ));
            }
            const spiralCurve = new THREE.CatmullRomCurve3(spiralPoints);
            const spiralGeometry = new THREE.TubeGeometry(spiralCurve, 128, thickness, 16, false);
            const spiralMesh = new THREE.Mesh(spiralGeometry, material);
            group.add(spiralMesh);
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
            const simpleGeometry = new THREE.TubeGeometry(simpleCurve, 32, thickness, 16, false);
            const simpleMesh = new THREE.Mesh(simpleGeometry, material);
            group.add(simpleMesh);
            break;
    }
    
    group.userData = {
        handleType: type,
        size: size,
        thickness: thickness
    };
    
    return group;
}

function confirmAddHandle() {
    if (!window.engine) return;
    
    const type = document.getElementById('handleType').value;
    const size = parseFloat(document.getElementById('handleSize').value);
    const thickness = parseFloat(document.getElementById('handleThickness').value);
    const rotationX = parseFloat(document.getElementById('handleRotationX').value);
    const rotationY = parseFloat(document.getElementById('handleRotationY').value);
    const rotationZ = parseFloat(document.getElementById('handleRotationZ').value);
    
    if (previewHandleGroup) {
        window.engine.sceneManager.removeFromScene(previewHandleGroup);
        previewHandleGroup = null;
        previewHandleMesh = null;
    }
    
    const handleGroup = createHandleMesh(type, size, thickness, false);
    handleGroup.rotation.x = rotationX * (Math.PI / 180);
    handleGroup.rotation.y = rotationY * (Math.PI / 180);
    handleGroup.rotation.z = rotationZ * (Math.PI / 180);
    handleGroup.position.set(0, 1.18, 0);
    
    handleGroup.traverse(child => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });
    
    if (!window.engine.handles) {
        window.engine.handles = [];
    }
    window.engine.handles.push(handleGroup);
    window.engine.sceneManager.addToWheelGroup(handleGroup);
    
    document.getElementById('addHandlePanel').style.display = 'none';
}

function undoLastAddedHandle() {
    if (!window.engine || !window.engine.handles || window.engine.handles.length === 0) {
        return;
    }
    
    const lastHandle = window.engine.handles.pop();
    window.engine.sceneManager.removeFromWheelGroup(lastHandle);
}

function deleteSelectedHandle() {
    if (!window.engine || !window.engine.selectedObject) {
        return;
    }
    
    const handles = window.engine.handles || [];
    const index = handles.indexOf(window.engine.selectedObject);
    
    if (index !== -1) {
        handles.splice(index, 1);
        window.engine.sceneManager.removeFromWheelGroup(window.engine.selectedObject);
        window.engine.clearObjectSelection();
    }
}

function toggleGlazingMode() {
    if (!window.engine) return;
    
    const isEnabled = window.engine.toggleGlazingMode();
    const btn = document.getElementById('toggleGlazingBtn');
    
    if (isEnabled) {
        btn.textContent = '🎨 关闭釉色涂抹';
        btn.style.backgroundColor = '#4CAF50';
        btn.style.color = 'white';
    } else {
        btn.textContent = '🎨 开启釉色涂抹';
        btn.style.backgroundColor = '';
        btn.style.color = '';
    }
}

function setGlazeColor(hexColor) {
    if (!window.engine) return;
    
    window.engine.setGlazeColor(hexColor);
}

function setBrushSize(size) {
    if (!window.engine) return;
    
    window.engine.setBrushSize(parseFloat(size));
    document.getElementById('brushSizeValue').textContent = size;
}

function setBrushHardness(hardness) {
    if (!window.engine) return;
    
    window.engine.setBrushHardness(parseFloat(hardness));
    document.getElementById('brushHardnessValue').textContent = hardness;
}

function undoGlaze() {
    if (!window.engine) return;
    
    window.engine.glazeManager.undoGlaze();
}

function clearGlaze() {
    if (!window.engine) return;
    
    window.engine.glazeManager.clearGlaze();
}

function updateTargetTemp(temp) {
    if (!window.engine) return;
    
    window.engine.firingManager.setTargetTemperature(parseInt(temp));
    document.getElementById('targetTempValue').textContent = temp;
}

function startFiring() {
    if (!window.engine) return;
    
    const targetTemp = parseInt(document.getElementById('targetTemp').value);
    
    const stages = [
        { type: 'ramp', targetTemp: 150, durationSec: 30 },
        { type: 'hold', targetTemp: 150, durationSec: 60 },
        { type: 'ramp', targetTemp: targetTemp, durationSec: 120 },
        { type: 'hold', targetTemp: targetTemp, durationSec: 180 },
        { type: 'cool', targetTemp: 25, durationSec: 240 }
    ];
    
    window.engine.startFiringProgram(stages);
}

function exportImage() {
    if (!window.engine) return;
    
    const canvas = document.getElementById('designCanvas');
    const link = document.createElement('a');
    link.download = 'pottery-design.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
}

function saveProject() {
    if (!window.engine) return;
    
    const projectData = {
        clayShape: window.engine.clayManager.originalClayShape,
        claySize: window.engine.clayManager.originalClaySize,
        clayRotation: {
            x: window.engine.clayMesh.rotation.x,
            y: window.engine.clayMesh.rotation.y,
            z: window.engine.clayMesh.rotation.z
        },
        wheelSpeed: window.engine.wheelManager.getWheelRPM(),
        newClayMeshes: window.engine.newClayMeshes ? window.engine.newClayMeshes.length : 0,
        handles: window.engine.handles ? window.engine.handles.length : 0
    };
    
    const dataStr = JSON.stringify(projectData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.download = 'pottery-project.json';
    link.href = url;
    link.click();
    
    URL.revokeObjectURL(url);
}
