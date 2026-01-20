import { createScene } from "./scene";
import { createParallax } from "./parallax";
import { mountHome } from "./home";
import { mountCarousel } from "./carousel";
import { projects } from "../assets/videoProjs";

let sceneData: any = null;
let activeModule: { update: (p?: any) => void; destroy: () => void } | null = null;
const parallax = createParallax({ mode: "follow", strength: 0.35 });

export function initGlobalScene(canvas: HTMLCanvasElement) {
  // 1. Initialize Scene Basics (Only once)
  if (!sceneData) {
    sceneData = createScene(canvas);
    (window as any).globalSceneData = sceneData;
  }
  
  const setupPage = () => {
    const path = window.location.pathname;

    // 2. Cleanup current module before switching
    if (activeModule) {
      activeModule.destroy();
      activeModule = null;
    }

    const existingCarousel = sceneData.scene.getObjectByName("video-carousel");
    if (existingCarousel) sceneData.scene.remove(existingCarousel);
    
    const existingHome = sceneData.scene.getObjectByName("home-module-group");
    if (existingHome) sceneData.scene.remove(existingHome);

    // 3. Routing Logic
    if (path === '/') {
      // Reset camera to default Home position from scene.ts
      sceneData.camera.position.copy(sceneData.baseCameraPosition);
      sceneData.camera.lookAt(0, 0, 0);
      
      activeModule = mountHome(sceneData.scene);
    } 
    else if (path === '/videography') {
      // Move camera back for the helix
      sceneData.camera.position.set(0, 0, 12);
      
      activeModule = mountCarousel(sceneData.scene, projects);
    }
  };

  // Astro handles the first load and subsequent navigations with this event
  document.addEventListener('astro:page-load', setupPage);

  animate();
}

function animate() {
  requestAnimationFrame(animate);
  if (!sceneData) return;

  // Always calculate parallax, but only the active module decides to use it
  const p = parallax.update();

  if (activeModule && activeModule.update) {
    activeModule.update(p);
  }

  sceneData.renderer.render(sceneData.scene, sceneData.camera);
}