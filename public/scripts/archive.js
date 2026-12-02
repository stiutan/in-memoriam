import { setUpPhotos } from "./archive-photos.js";

export function setUpArchive() {
  setUpPhotos();

  const resetParallax = setUpGalleryParallax();
  const clearPhotoFocus = setUpPhotoFocus(resetParallax);

  setUpArchiveScrolling(() => {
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

function getAnimationProgress(current, target, ease, threshold) {
  const x = current.x + (target.x - current.x) * ease;
  const y = current.y + (target.y - current.y) * ease;
  const done = Math.hypot(target.x - x, target.y - y) < threshold;

  return done ? { x: target.x, y: target.y, done } : { x, y, done };
}

function setUpGalleryParallax() {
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

  outer.addEventListener("pointerleave", (event) => {
    if (!isMousePointer(event) || !isGalleryViewActive()) return;
    setParallaxTarget(0, 0);
  });

  return resetParallax;
}

function setUpArchiveScrolling(clearFocusAndParallax) {
  const content = document.querySelector(".archive-content");
  const archive = content.closest(".archive-container");
  const landscape = window.matchMedia("(orientation: landscape)");

  let currScroll;
  let targetScroll;
  let frame = null;
  let drag = null;

  function stopScrollAnimation() {
    if (frame !== null) {
      cancelAnimationFrame(frame);
    }

    frame = null;
  }

  function animateScroll() {
    if (!isArchiveActive()) {
      frame = null;
      return;
    }

    currScroll = getAnimationProgress(currScroll, targetScroll, 0.15, 0.5);
    content.scrollLeft = currScroll.x;
    content.scrollTop = currScroll.y;
    frame = currScroll.done ? null : requestAnimationFrame(animateScroll);
  }

  function setScrollTarget(left, top) {
    const maxScrollLeft = content.scrollWidth - content.clientWidth;
    const maxScrollTop = content.scrollHeight - content.clientHeight;
    targetScroll = {
      x: Math.max(0, Math.min(left, maxScrollLeft)),
      y: Math.max(0, Math.min(top, maxScrollTop)),
    };

    if (frame === null) {
      currScroll = { x: content.scrollLeft, y: content.scrollTop };
      if (currScroll.x !== targetScroll.x || currScroll.y !== targetScroll.y) {
        frame = requestAnimationFrame(animateScroll);
      }
    }
  }

  content.addEventListener("pointerdown", (event) => {
    if (
      !isArchiveActive() ||
      !isMousePointer(event) || // touch/pen scrolling handled already
      event.button !== 0 // dragging should only apply to primary mouse button
    ) {
      return;
    }

    stopScrollAnimation();

    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: content.scrollLeft,
      top: content.scrollTop,
      axis: isGalleryViewSelected() ? "both" : landscape.matches ? "x" : "y",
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

    setScrollTarget(drag.left - dx, drag.top - dy);
  });

  content.addEventListener(
    "wheel",
    (event) => {
      if (!isArchiveActive() || event.ctrlKey) return;
      if (!event.cancelable) {
        stopScrollAnimation();
        return;
      }

      const { deltaMode } = event;
      let { deltaX, deltaY } = event;

      if (isGalleryViewSelected()) {
        if (event.shiftKey && deltaX === 0) {
          deltaX = deltaY;
          deltaY = 0;
        }
      } else if (landscape.matches) {
        deltaX = deltaX || deltaY; // convert horizontal scroll to vertical
        deltaY = 0;
      } else {
        deltaX = 0;
      }

      if (deltaX === 0 && deltaY === 0) return;

      if (deltaMode === WheelEvent.DOM_DELTA_LINE) {
        // scroll per line -- est 16px per line
        deltaX *= 16;
        deltaY *= 16;
      } else if (deltaMode === WheelEvent.DOM_DELTA_PAGE) {
        // scroll per page -- client is current view
        deltaX *= content.clientWidth;
        deltaY *= content.clientHeight;
      }

      event.preventDefault();
      const base =
        frame === null
          ? { x: content.scrollLeft, y: content.scrollTop }
          : targetScroll;
      setScrollTarget(base.x + deltaX, base.y + deltaY);
    },
    { passive: false },
  );

  const endDrag = (event) => {
    if (event.pointerId === drag?.id) {
      content.classList.remove("is-dragging");
      drag = null;
    }
  };

  content.addEventListener("pointerup", endDrag);
  content.addEventListener("pointercancel", endDrag);
  content.addEventListener("lostpointercapture", endDrag);
  content.addEventListener("touchstart", stopScrollAnimation, {
    passive: true,
  });
  archive.addEventListener("viewready", stopScrollAnimation);
  content.addEventListener("pointerleave", (event) => {
    if (!content.hasPointerCapture(event.pointerId)) {
      endDrag(event);
    }
  });
}

export function setUpArchiveNewView() {
  centerArchiveView();
  if (isArchiveActive()) {
    const archive = document.querySelector(".archive-container");
    archive.dispatchEvent(new Event("viewready"));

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

function isGalleryViewActive() {
  return isArchiveActive() && isGalleryViewSelected();
}

function isGalleryViewSelected() {
  return document.querySelector('[data-view="gallery"].is-selected') !== null;
}
