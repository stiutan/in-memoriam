import { getAnimationProgress } from "./archive-scrolling.js";
import { isMousePointer } from "./helpers.js";

// as mouse moves around, images have a slight parallax effect for extra movement
export function setUpGalleryParallax({ isGalleryViewActive, selectedPhotoOrNull }) {
  const outer = document.querySelector(".outer-container");
  const content = document.querySelector(".archive-content");
  const photos = content.querySelector(".archive-photos");
  const parallaxStrength = 0.3;
  const parallaxDistancePerFrame = 0.1; // move 10% of the distance per frame, progressively getting smaller

  let target = { x: 0, y: 0 };
  let current = { x: 0, y: 0 };
  let frame = null;

  const animateParallax = () => {
    current = getAnimationProgress(
      current,
      target,
      parallaxDistancePerFrame,
      0.001,
    );
    photos.style.setProperty(
      "--gallery-parallax-x",
      current.x * parallaxStrength,
    );
    photos.style.setProperty(
      "--gallery-parallax-y",
      current.y * parallaxStrength,
    );
    frame = current.done ? null : requestAnimationFrame(animateParallax);
  };

  const setParallaxTarget = (x, y) => {
    target = { x, y };

    if (frame === null) {
      frame = requestAnimationFrame(animateParallax);
    }
  };

  const resetParallax = () => {
    if (frame !== null) {
      cancelAnimationFrame(frame);
    }

    frame = null;
    target = { x: 0, y: 0 };
    current = { x: 0, y: 0 };
    photos.style.removeProperty("--gallery-parallax-x");
    photos.style.removeProperty("--gallery-parallax-y");
  };

  outer.addEventListener("pointermove", (event) => {
    if (
      !isGalleryViewActive() ||
      !isMousePointer(event) || // touch/pen dont need parallax
      event.buttons !== 0 || // avoids when mouse button is held down -- will conflict with dragging
      selectedPhotoOrNull() // no parallax when focused on a photo
    ) {
      return;
    }

    const rect = content.getBoundingClientRect();

    // x & y run 0...1 from left/top to right/bottom
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;

    // map x & y to -1...1 (0 == center) -> used by motion (translate CSS)
    const mappedX = 2 * x - 1;
    const mappedY = 2 * y - 1;

    setParallaxTarget(mappedX, mappedY);
  });

  // when holding down to start dragging, ease out of parallax to avoid a jumpy look
  content.addEventListener("pointerdown", (event) => {
    if (isGalleryViewActive() && isMousePointer(event) && event.button === 0) {
      setParallaxTarget(0, 0);
    }
  });

  // if pointer exits browser, ease out of parallax
  outer.addEventListener("pointerleave", (event) => {
    if (!isMousePointer(event) || !isGalleryViewActive()) return;
    setParallaxTarget(0, 0);
  });

  return resetParallax;
}
