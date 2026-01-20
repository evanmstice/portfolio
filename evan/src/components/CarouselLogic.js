import * as THREE from 'three';

export function initCarousel(container, projects) {
  if (!container) return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    70,
    container.clientWidth / container.clientHeight,
    0.1,
    100
  );
  camera.position.z = 5;

  const renderer = new THREE.WebGLRenderer({ alpha: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);

  // Create iframes for each project
  const videos = [];
  const spacing = 3;
  projects.forEach((project, i) => {
    const iframe = document.createElement('iframe');
    iframe.src = project.videoUrl;
    iframe.width = 560;
    iframe.height = 315;
    iframe.style.position = 'absolute';
    iframe.style.transform = `translateX(${i * spacing}vw)`;
    container.appendChild(iframe);
    videos.push({ element: iframe });
  });

  let scrollX = 0;
  let targetScroll = 0;
  const smooth = 0.05;
  let currentIndex = 0;

  function updateCurrentIndex() {
    const index = Math.round(scrollX / spacing);
    if (index !== currentIndex) {
      currentIndex = index;
      const projectId = projects[currentIndex].id;
      window.history.replaceState(null, '', '/videography/' + projectId);
      window.dispatchEvent(
        new CustomEvent('carousel:update', { detail: { index: currentIndex } })
      );
    }
  }

  function animate() {
    requestAnimationFrame(animate);

    scrollX += (targetScroll - scrollX) * smooth;

    videos.forEach((v, i) => {
      const x = i * spacing - scrollX;
      v.element.style.transform = `translateX(${x}vw)`;
    });

    updateCurrentIndex();
    renderer.render(scene, camera);
  }

  animate();

  window.addEventListener('wheel', (e) => {
    targetScroll += e.deltaY * 0.01;
    targetScroll = Math.max(0, Math.min(targetScroll, spacing * (videos.length - 1)));
  });

  // Optional: handle resize
  window.addEventListener('resize', () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });
}
