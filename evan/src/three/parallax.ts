export type ParallaxMode = "parallax" | "follow";
export function createParallax({
  mode = "follow",
  strength = 0.5, // Increased for rotation impact
  smoothness = 0.05,
}: {
  mode?: ParallaxMode;
  strength?: number;
  smoothness?: number;
} = {}) {
  let mouseX = 0;
  let mouseY = 0;
  let smoothedX = 0;
  let smoothedY = 0;

  window.addEventListener("mousemove", (e) => {
    // Normalize to -1 to +1
    mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
  });

  function update() {
    smoothedX += (mouseX - smoothedX) * smoothness;
    smoothedY += (mouseY - smoothedY) * smoothness;

    const direction = mode === "parallax" ? -1 : 1;

    return {
      // Return these as rotation values
      // Tilt around Y axis when moving mouse X
      rotY: smoothedX * strength * direction, 
      // Tilt around X axis when moving mouse Y
      rotX: -smoothedY * strength * direction, 
    };
  }

  return { update };
}