import * as THREE from "three";
import { GLTFLoader, MeshSurfaceSampler } from "three-stdlib";
import * as BufferGeometryUtils from "three/addons/utils/BufferGeometryUtils.js";

export function startThree() {
  const canvas = document.getElementById("three-canvas");

  // Renderer
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);

  // Scene
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x222222);

  // Camera
  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  camera.position.set(1, 1, 3);

  // Lights
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(5, 5, 5);
  scene.add(dirLight);

  // -----------------------------
  // PARALLAX VARIABLES
  // -----------------------------
  let mouseX = 0;
  let mouseY = 0;
  let targetX = 0;
  let targetY = 0;

  const parallaxStrength = 1;

  window.addEventListener("mousemove", (event) => {
    mouseX = (event.clientX / window.innerWidth) * 2 - 1;
    mouseY = (event.clientY / window.innerHeight) * 2 - 1;
  });

  // Load GLB
  const loader = new GLTFLoader();
  loader.load(
    "/model.glb",
    (gltf) => {
      const model = gltf.scene;
      model.position.set(0, 0, 0);
      model.scale.set(0.25, 0.25, 0.25);
      scene.add(model);
      console.log("Model loaded!");

      // ----------------------------
      // PARTICLE CONVERSION
      // ----------------------------
      {
        const particleCount = 50000;
        const positions = new Float32Array(particleCount * 3);

        // Collect all mesh geometries
        const meshes = [];
        model.traverse((child) => {
          if (child.isMesh) {
            child.updateWorldMatrix(true, true);

            const cloned = child.geometry.clone();
            cloned.applyMatrix4(child.matrixWorld);

            meshes.push(cloned);
          }
        });

        // Merge mesh geometries
        const mergedGeometry = BufferGeometryUtils.mergeGeometries(
          meshes,
          true
        );

        // MeshSurfaceSampler requires an actual mesh
        const tempMesh = new THREE.Mesh(mergedGeometry);

        const sampler = new MeshSurfaceSampler(tempMesh).build();

        // Sample points
        const tempPosition = new THREE.Vector3();
        for (let i = 0; i < particleCount; i++) {
          sampler.sample(tempPosition);
          positions.set(
            [tempPosition.x, tempPosition.y, tempPosition.z],
            i * 3
          );
        }

        // Build particle geometry
        const particleGeometry = new THREE.BufferGeometry();
        particleGeometry.setAttribute(
          "position",
          new THREE.BufferAttribute(positions, 3)
        );

        // Points material
        const particleMaterial = new THREE.PointsMaterial({
          size: 0.02,
          color: 0xffffff,
          sizeAttenuation: true,
        });

        // Points object
        const particles = new THREE.Points(
          particleGeometry,
          particleMaterial
        );
        scene.add(particles);

        // Hide original full mesh
        model.visible = false;
      }
    },
    undefined,
    (err) => console.error("Error loading model:", err)
  );

  // -----------------------------
  // ANIMATE
  // -----------------------------
  function animate() {
    requestAnimationFrame(animate);

    // Smooth parallax movement
    targetX += (mouseX - targetX) * 0.05;
    targetY += (mouseY - targetY) * 0.05;

    camera.position.x = targetX * parallaxStrength;
    camera.position.y = 1 + targetY * parallaxStrength * 0.5;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
  }

  animate();

  // Resize
  window.addEventListener("resize", () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });
}
