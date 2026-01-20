import * as THREE from "three";
import { GLTFLoader } from "three-stdlib";

let model: THREE.Object3D | null = null;

function createButton(text: string, position: THREE.Vector3) {
  const group = new THREE.Group();

  // 1. DEFINE DIMENSIONS
  const width = 0.5;
  const height = 0.25;
  const radius = 0.02; // Corner roundness
  
  // 2. CREATE ROUNDED SHAPE
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.absarc(x + width - radius, y + radius, radius, Math.PI * 1.5, 0, false);
  shape.lineTo(x + width, y + height - radius);
  shape.absarc(x + width - radius, y + height - radius, radius, 0, Math.PI * 0.5, false);
  shape.lineTo(x + radius, y + height);
  shape.absarc(x + radius, y + height - radius, radius, Math.PI * 0.5, Math.PI, false);
  shape.lineTo(x, y + radius);
  shape.absarc(x + radius, y + radius, radius, Math.PI, Math.PI * 1.5, false);

  // 3. EXTRUSION SETTINGS
  const extrudeSettings = {
    steps: 1,
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 5,
    curveSegments: 12
  };

  const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geometry.center(); // Keeps the group origin at the middle of the slab

  const material = new THREE.MeshPhysicalMaterial({
    color: 0x88ccff,
    transmission: 0.7,
    thickness: 0.5,
    roughness: 0.1,
    ior: 1.5,
    transparent: true,
    opacity: 1
  });
  
  const slab = new THREE.Mesh(geometry, material);

  // 4. TEXT CANVAS (High Res)
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  canvas.width = 1024;
  canvas.height = 256;
  context.font = 'bold 80px Inter, Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = 'white';
  context.fillText(text.toUpperCase(), canvas.width / 2, canvas.height / 2);

  const textTexture = new THREE.CanvasTexture(canvas);
  textTexture.anisotropy = 16; // Keeps text sharp at angles

  const textGeometry = new THREE.PlaneGeometry(0.7, 0.18);
  const textMaterial = new THREE.MeshBasicMaterial({ 
    map: textTexture, 
    transparent: true,
    depthWrite: false, // Prevents weird transparency artifacts
  });

  const textMesh = new THREE.Mesh(textGeometry, textMaterial);
  
  // Position text slightly in front of the beveled face
  // Bevel thickness is 0.02 + depth/2 (0.025) = 0.045. Setting to 0.06 ensures it clears.
  textMesh.position.set(0, 0, 0.06); 
  
  group.add(slab);
  group.add(textMesh);
  group.position.copy(position);
  group.name = `btn-${text.toLowerCase()}`;

  return group;
}

// This function only handles adding/loading the specific 3D assets for the Home page
export function mountHome(scene: THREE.Scene) {
  const group = new THREE.Group();
  const buttonGroup = new THREE.Group();
  group.name = "homeModelGroup";
  scene.add(group);

  const loader = new GLTFLoader();

  if (model) {
    group.add(model);
  } else {
    loader.load("/model.glb", (gltf) => {
      model = gltf.scene;
      model.scale.set(0.25, 0.25, 0.25);
      // model.position.y = -0.5;
      group.add(model);
    });
  }

  const buttons = [
    { label: "Development", pos: new THREE.Vector3(-0.7, -0.1, 1.5) },
    { label: "Videography", pos: new THREE.Vector3(0.7, -0.1, 1.5) },
    { label: "Photography", pos: new THREE.Vector3(-0.65, -0.7, 1.5) },
    { label: "About", pos: new THREE.Vector3(0.65, -0.7, 1.5) },
  ];

  buttons.forEach(btn => {
    const slab = createButton(btn.label, btn.pos);
    buttonGroup.add(slab);
  });
  scene.add(buttonGroup);

  return {
    update: (p?: { rotX: number, rotY: number }) => {
      if (model && p) {
        const pitchOffset = 0;
        // Apply the parallax rotation
        model.rotation.y = p.rotY;
        model.rotation.x = p.rotX + pitchOffset;
      }
      const camera = (window as any).globalSceneData?.camera;
      if (camera && buttonGroup) {
        buttonGroup.children.forEach((btn) => {
          // Option A: Make them look directly at the camera
          btn.lookAt(camera.position);
          
          // Option B: If you want them perfectly flat/parallel to the screen:
          //btn.quaternion.copy(camera.quaternion);
        });
      }
    },
    destroy: () => {
      // Remove the group from the scene
      scene.remove(group);
      scene.remove(buttonGroup);

      // We remove the cachedModel from the group so it's ready to be 
      // picked up by the next 'mountHome' call, but we don't dispose 
      // of it so it stays in the browser's GPU memory for instant re-entry.
      if (model) {
        group.remove(model);
      }
      
      // Optional: Clear any home-specific temporary objects here
    }
  };
}