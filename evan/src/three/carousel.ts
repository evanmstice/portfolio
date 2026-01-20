import * as THREE from 'three';
import {MeshTransmissionMaterial} from '@react-three/drei';

interface Project {
  id: string;
  title: string;
  description: string;
  tags: string[];
  videoUrl: string;
  previewVideo: string;
}

declare global {
  interface Window {
    currentActiveIndex: number;
    updateCarousel: (() => void) | null;
    globalSceneData: any;
  }
}

function createVideoTexture(url: string) {
  const textureLoader = new THREE.TextureLoader();
  const iceNormalMap = textureLoader.load('/ice-normal.jpg');
  iceNormalMap.wrapS = iceNormalMap.wrapT = THREE.RepeatWrapping;
  iceNormalMap.repeat.set(1, 1); // Tiling it makes the bumps smaller/finer

  const video = document.createElement('video');
  video.src = url;
  video.loop = true;
  video.muted = true;
  video.playsInline = true;
  video.crossOrigin = "anonymous";
  video.play();

  const texture = new THREE.VideoTexture(video);
  texture.colorSpace = THREE.SRGBColorSpace; // Ensures colors look correct

  // Material 0: The "Slab" (Sides/Back)
  const slabMat = new THREE.MeshPhysicalMaterial({ 
    color: 0xffffff,          // Light blue tint
    roughness: 0.25,           // Keep it smooth for "clean" ice
    transmission: 1.0,        // Full transparency
    ior: 1.45,                 // Index of Refraction (1.5 is glass, 1.3 is ice)
    thickness: 1.5,           // Depth of the refraction
    transparent: true,
    opacity: 1,
  });

  // Material 1: The "Screen" (Front Face)
  const videoMat = new THREE.MeshStandardMaterial({ 
    map: texture,
    metalness: 0,
    roughness: 0.4,
    transparent: true,
    opacity: 0.75,
    emissive: 0x00ffff,
    emissiveMap: texture,
    emissiveIntensity: 0.2, // Gives it a slight "glow" like a screen
    depthWrite: true,
    normalMap: iceNormalMap,
    normalScale: new THREE.Vector2(0.2, 0.2),
  });

  return [videoMat, slabMat];
}

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let hoveredMesh: THREE.Mesh | null = null;

const onMouseMove = (event: MouseEvent) => {
  // Convert mouse position to "Normalized Device Coordinates" (-1 to +1)
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
};

window.addEventListener('mousemove', onMouseMove);

export function mountCarousel(scene: THREE.Scene, projects: Project[]) {
  const group = new THREE.Group();
  group.name = "video-carousel"; // Identifier for cleanup
  
  // HELIX CONSTANTS
  const helixRadius = 2.7;      
  const thetaStep = 1.2; 
  const yStep = 2; 
  
  // VIDEO PLANES
  const width = 3;
  const height = 1.68;
  const radius = 0.15;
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
  const extrudeSettings = {
  steps: 1,
  depth: 0.1,            // Thickness of the slab
  bevelEnabled: true,
  bevelThickness: 0.05,
  bevelSize: 0.04,
  bevelSegments: 3,
  curveSegments: 12      // Higher number = smoother rounded corners
};

  const planes = projects.map((project, i) => {
    const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    geometry.center();

    const posAttr = geometry.attributes.position;
    const uvAttr = geometry.attributes.uv;
    for (let j = 0; j < posAttr.count; j++) {
      const u = (posAttr.getX(j) + width / 2) / width;
      const v = (posAttr.getY(j) + height / 2) / height;
      uvAttr.setXY(j, u, v);
    }

    const materials = createVideoTexture(project.previewVideo);
    const mesh = new THREE.Mesh(geometry, materials);
    mesh.renderOrder = i;

    geometry.clearGroups();
    const isIndexed = geometry.index !== null;
    const count = isIndexed ? geometry.index!.count : posAttr.count;

    for (let g = 0; g < count; g += 3) {
      const vertexIndex = isIndexed ? geometry.index!.getX(g) : g;
      const zPos = posAttr.getZ(vertexIndex);

      // If the vertex is at the front of the slab (plus a tiny buffer for bevels)
      if (zPos > 0.06) {
        geometry.addGroup(g, 3, 0); // Use Video Material (Index 0)
      } else {
        geometry.addGroup(g, 3, 1); // Use Crystal Material (Index 1)
      }
    }

    const theta = i * thetaStep;
    // 1. Calculate the position
    const posX = -Math.cos(theta) * helixRadius;
    const posZ = Math.sin(theta) * helixRadius;
    mesh.position.set(posX, -0.5*i * yStep, posZ);

    // 2. Flip it: Point the mesh directly away from the center
    // We take the current position and double it to find a point further out
    const lookAtPoint = new THREE.Vector3(posX * 2, -i * 0.5 * yStep, posZ * 2);
    mesh.lookAt(lookAtPoint);  
      group.add(mesh);
      return mesh;
    });
  
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.5);
  group.add(hemiLight);

  scene.add(group);

  let scrollPos = 0;
  let targetScroll = 0;

  const onWheel = (e: WheelEvent) => {
    targetScroll += e.deltaY * 0.0015;
    targetScroll = Math.max(0, Math.min(targetScroll, projects.length - 1));
  };

  window.addEventListener('wheel', onWheel, { passive: false });

  // Return logic to the caller
  return {
    update: () => {
    // 1. Smooth out the scroll position
    scrollPos += (targetScroll - scrollPos) * 0.1;

    const heroes = document.getElementsByClassName('carousel-hero-container');
    if (heroes.length > 0) {
        const hero = heroes[0] as HTMLElement;
        
        // Clamp the value between 0 and 1 so it doesn't flip 
        // back to visible if you scroll past the end
        const scrollFactor = Math.min(Math.max(scrollPos, 0), 1);
        
        hero.style.setProperty('--scroll', scrollFactor.toString());

        // Hide it completely when scrolled past to free up performance
        hero.style.visibility = scrollFactor >= 0.95 ? 'hidden' : 'visible';
    }

    const camera = (window as any).globalSceneData.camera;
    if (!camera) return;
    
    camera.up.set(0, 1, 0);

    // 2. HELIX CONSTANTS
    const radius = 2.7; 
    const cameraDistance = radius + 4; 
    const thetaStep = 1.2; 
    const yStep = 2;

    // 3. CALCULATE ANGLES
    const currentTheta = scrollPos * thetaStep;

    // 4. POSITION CAMERA
    camera.position.x = -Math.cos(currentTheta) * cameraDistance;
    camera.position.y = -scrollPos * 0.5 * yStep;
    camera.position.z = Math.sin(currentTheta) * cameraDistance;

    // 5. THE STABILIZER
    camera.lookAt(0, -scrollPos * 0.5 * yStep, 0);
    // 6. UPDATE PLANES & URL DISPATCH
    const activeIndex = Math.round(scrollPos);

    // Only run this logic if the index has actually changed
    if ((window as any).currentActiveIndex !== activeIndex) {
        (window as any).currentActiveIndex = activeIndex;

        // Dispatch event for VideoCarousel.astro to pick up (for UI text updates)
        window.dispatchEvent(new CustomEvent('carousel:update', { 
            detail: { index: activeIndex } 
        }));

        // Update URL: Find the project ID and update the browser bar
        const project = projects[activeIndex];
        if (project) {
            const newUrl = `${window.location.pathname}?v=${project.id}`;
            window.history.replaceState(null, '', newUrl);
        }
    }

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(planes);
    const currentHovered = intersects.length > 0 ? intersects[0].object : null;

    planes.forEach((mesh, i) => {
    const isHovered = mesh === currentHovered;
    const targetScale = isHovered ? 1.2 : 1.0;
    mesh.scale.lerp(new THREE.Vector3(targetScale, targetScale, 1), 0.1);
    
    // Check if material is an array (which it is now for the ExtrudeGeometry)
    if (Array.isArray(mesh.material)) {
        // Target index 0 (the front face with the video)
        const mat = mesh.material[0] as THREE.MeshStandardMaterial;
        if (mat) {
            mat.emissiveIntensity = isHovered ? 0.5 : 0;
        }
    } else {
        // Fallback for single material meshes
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = isHovered ? 0.5 : 0;
    }
});
},
    destroy: () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('mousemove', onMouseMove);
      
      // 1. Remove the group from the scene
      scene.remove(group);

      // 2. Clean up GPU memory
      planes.forEach(p => {
      // Dispose Geometry
      p.geometry.dispose();

      // Dispose Materials (handles both single material and arrays)
      const materials = Array.isArray(p.material) ? p.material : [p.material];
    
    materials.forEach(m => {
      // Check if this material has a video texture
      if (m instanceof THREE.MeshStandardMaterial && m.map instanceof THREE.VideoTexture) {
        const video = m.map.image; // The <video> element
        if (video) {
          video.pause();
          video.src = "";
          video.load(); // Forces the browser to release the video resource
          video.remove(); 
        }
        m.map.dispose();
      }
      m.dispose();
    });
  });

  // 3. Reset Camera for the Home Page (Skull Scene)
  const camera = (window as any).globalSceneData?.camera;
  if (camera) {
    camera.position.set(0, -0.5, 3); // Adjust to your specific home camera position
    camera.lookAt(0, 0, 0);
    camera.up.set(0, 1, 0); // Reset the 'Up' vector to standard
  }
}
  };
}