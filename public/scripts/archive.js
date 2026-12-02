import { setUpPhotos } from "./archive-photos.js";

export function setUpArchive() {
  setUpPhotos();

  setUpTimelineHorizontalScroll();
  const resetParallax = setUpGalleryParallax();
  const clearPhotoFocus = setUpPhotoFocus(resetParallax);

  setUpArchiveDrag(() => {
    clearPhotoFocus();
    resetParallax();
  });
  setUpArchiveNewView();
}

function setUpPhotoFocus(resetParallax) {
  const container = document.querySelector(".archive-container");
  const content = document.querySelector(".archive-content");
  const photos = document.querySelector(".archive-photos");

  const deselectPhoto = () => {
    selectedPhotoOrNull()?.classList.remove("is-selected");
  };

  const clearPhotoFocus = () => {
    deselectPhoto();
    photos.style.removeProperty("transform"); // go back to og position and size
  };

  content.addEventListener("click", (event) => {
    if (!isArchiveActive()) return;

    const photo = event.target.closest(".archive-photos img");
    if (!photo) {
      clearPhotoFocus();
      return;
    }

    deselectPhoto();
    photo.classList.add("is-selected");

    resetParallax();
    focusPhoto(content, photos, photo);
  });

  content.addEventListener("wheel", clearPhotoFocus, { passive: true });
  content.addEventListener("touchmove", clearPhotoFocus, { passive: true });
  document.querySelector(".title").addEventListener("click", clearPhotoFocus);

  // keep centered if content changes size
  new ResizeObserver(() => {
    const selected = selectedPhotoOrNull();
    if (selected) {
      focusPhoto(content, photos, selected);
    }
  }).observe(content);

  container.addEventListener("viewchange", () => {
    photos.style.transition = "none";
    resetParallax();
    clearPhotoFocus();
    setUpArchiveNewView();
    photos.style.removeProperty("transition");
  });

  return clearPhotoFocus;
}

function focusPhoto(content, photos, photo) {
  const contentRect = content.getBoundingClientRect();
  const photosRect = photos.getBoundingClientRect();
  const photoRect = photo.getBoundingClientRect();

  const transform = getComputedStyle(photos).transform;
  const camera = new DOMMatrixReadOnly(
    transform === "none" ? undefined : transform,
  );

  // a == horizontal scale; e == horizontal movement
  // d == vertical scale  ; f == vertical movement
  const viewWidth = camera.a;
  const viewHeight = camera.d;
  const viewLeft = camera.e;
  const viewTop = camera.f;

  // convert current center back to coordinates on unscaled surface
  const photoWidth = photoRect.width / viewWidth;
  const photoHeight = photoRect.height / viewHeight;
  const photoLeft = (photoRect.left - photosRect.left) / viewWidth;
  const photoTop = (photoRect.top - photosRect.top) / viewHeight;
  const photoX = photoLeft + photoWidth / 2;
  const photoY = photoTop + photoHeight / 2;

  const scale = Math.min(
    (content.clientWidth * 0.7) / photoWidth,
    (content.clientHeight * 0.55) / photoHeight,
  );

  const centerX = contentRect.left + content.clientWidth / 2;
  const centerY = contentRect.top + content.clientHeight / 2;
  const x = centerX - (photosRect.left - viewLeft) - photoX * scale;
  const y = centerY - (photosRect.top - viewTop) - photoY * scale;

  photos.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
}

function selectedPhotoOrNull() {
  const photos = document.querySelector(".archive-photos");
  return photos.querySelector("img.is-selected");
}

// when timeline view is in landscape, we convert vertical scrolling to horizontal scrolling
function setUpTimelineHorizontalScroll() {
  const content = document.querySelector(".archive-content");
  const landscape = window.matchMedia("(orientation: landscape)");

  content.addEventListener(
    "wheel",
    (event) => {
      if (
        !isTimelineViewActive() ||
        !landscape.matches || // we only want to convert to horizontal scroll for landscape views
        event.ctrlKey || // when ctrl is held, browsers can register this as pinch/zoom -- ignore
        event.deltaX !== 0 || // means there's already horizontal movement
        event.deltaY === 0 // means there's no vertical movement to convert
      ) {
        return;
      }

      event.preventDefault();

      const scrollUnit = event.deltaMode;
      let scrollPx = event.deltaY;
      if (scrollUnit === WheelEvent.DOM_DELTA_LINE) {
        scrollPx *= 16; // est. px per line
      } else if (scrollUnit === WheelEvent.DOM_DELTA_PAGE) {
        scrollPx *= content.clientWidth;
      }

      content.scrollLeft += scrollPx;
    },
    { passive: false },
  );
}

function setUpGalleryParallax() {
  const outer = document.querySelector(".outer-container");
  const content = document.querySelector(".archive-content");
  const photos = content.querySelector(".archive-photos");
  const parallaxStrength = 0.3;
  const parallaxDistancePerFrame = 0.1; // move 10% of the distance per frame, progressively getting smaller

  let targetX = 0;
  let targetY = 0;
  let currX = 0;
  let currY = 0;
  let frame = null;

  const animateParallax = () => {
    // move 10% of the distance per frame, progressively getting smaller
    currX += (targetX - currX) * parallaxDistancePerFrame;
    currY += (targetY - currY) * parallaxDistancePerFrame;

    const distance = Math.hypot(targetX - currX, targetY - currY);

    if (distance < 0.001) {
      currX = targetX;
      currY = targetY;
      frame = null;
    } else {
      frame = requestAnimationFrame(animateParallax);
    }

    photos.style.setProperty("--gallery-parallax-x", currX * parallaxStrength);
    photos.style.setProperty("--gallery-parallax-y", currY * parallaxStrength);
  };

  const setParallaxTarget = (x, y) => {
    targetX = x;
    targetY = y;

    if (frame === null) {
      frame = requestAnimationFrame(animateParallax);
    }
  };

  const resetParallax = () => {
    if (frame !== null) {
      cancelAnimationFrame(frame);
    }

    frame = null;
    targetX = 0;
    targetY = 0;
    currX = 0;
    currY = 0;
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

  outer.addEventListener("pointerleave", (event) => {
    if (!isMousePointer(event) || !isGalleryViewActive()) return;
    setParallaxTarget(0, 0);
  });

  return resetParallax;
}

function setUpArchiveDrag(clearFocusAndParallax) {
  const content = document.querySelector(".archive-content");
  let drag = null;

  content.addEventListener("pointerdown", (event) => {
    if (
      !isArchiveActive() ||
      !isMousePointer(event) || // touch/pen scrolling handled already
      event.button !== 0 // dragging should only apply to primary mouse button
    ) {
      return;
    }

    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: content.scrollLeft,
      top: content.scrollTop,
      axis: isGalleryViewSelected()
        ? "both"
        : window.matchMedia("(orientation: landscape)").matches
          ? "x"
          : "y",
    };
  });

  content.addEventListener("pointermove", (event) => {
    if (!drag || drag.id !== event.pointerId) {
      return;
    }

    const dx = drag.axis === "y" ? 0 : event.clientX - drag.x;
    const dy = drag.axis === "x" ? 0 : event.clientY - drag.y;

    if (!content.hasPointerCapture(event.pointerId)) {
      // if movement is small, register as a click
      if (Math.hypot(dx, dy) < 4) {
        return;
      }

      clearFocusAndParallax();
      content.setPointerCapture(event.pointerId);
      content.classList.add("is-dragging");
    }

    content.scrollLeft = drag.left - dx;
    content.scrollTop = drag.top - dy;
  });

  const endDrag = (event) => {
    if (event.pointerId === drag?.id) {
      content.classList.remove("is-dragging");
      drag = null;
    }
  };

  content.addEventListener("pointerup", endDrag);
  content.addEventListener("pointercancel", endDrag);
  content.addEventListener("lostpointercapture", endDrag);
  content.addEventListener("pointerleave", (event) => {
    if (!content.hasPointerCapture(event.pointerId)) {
      endDrag(event);
    }
  });
}

export function setUpArchiveNewView() {
  centerArchiveView();
  if (isArchiveActive()) {
    fadeInArchivePhotos();
  }
}

function centerArchiveView() {
  const content = document.querySelector(".archive-content");
  content.scrollLeft = (content.scrollWidth - content.clientWidth) / 2;
  content.scrollTop = (content.scrollHeight - content.clientHeight) / 2;
}

function fadeInArchivePhotos() {
  document.querySelectorAll(".archive-photos > img").forEach((photo) => {
    if (!photo.hasAttribute("src")) return;

    for (const animation of photo.getAnimations()) {
      if (animation.id === "archive-fade") animation.cancel();
    }

    const animation = photo.animate([{ opacity: 0 }, { opacity: 1 }], {
      delay: Math.random() * 450,
      duration: 350,
      easing: "ease-out",
      fill: "backwards",
    });

    animation.id = "archive-fade";
  });
}

// helper funcs

function isMousePointer(event) {
  return event.pointerType === "mouse"; // otherwise touch/pen -- dragging/parallax only for mouse pointers
}

function isArchiveActive() {
  const archive = document.querySelector(".archive-container");
  return archive.classList.contains("is-active");
}

function isTimelineViewActive() {
  return isArchiveActive() && isTimelineViewSelected();
}

function isGalleryViewActive() {
  return isArchiveActive() && isGalleryViewSelected();
}

function isTimelineViewSelected() {
  return document.querySelector('[data-view="timeline"].is-selected') !== null;
}

function isGalleryViewSelected() {
  return document.querySelector('[data-view="gallery"].is-selected') !== null;
}
