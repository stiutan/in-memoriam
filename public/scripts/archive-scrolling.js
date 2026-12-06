import { isMousePointer } from "./helpers.js";
import { setUpArchiveZoom } from "./archive-zoom.js";

export function setUpArchiveScrolling({
  clearPhotoFocus,
  isArchiveActive,
  isGalleryViewSelected,
}) {
  const content = document.querySelector(".archive-content");
  const archive = content.closest(".archive-container");
  const photos = content.querySelector(".archive-photos");
  const landscape = window.matchMedia("(orientation: landscape)");

  let galleryTile;
  let canWrapX = false;
  let canWrapY = false;

  let currScroll;
  let targetScroll;
  let frame = null;
  let drag = null;

  function measureGalleryTile() {
    if (!isGalleryViewSelected()) {
      return null;
    }

    const [original, rightClone, lowerClone] = photos.children;
    const origin = getComputedStyle(original);

    return {
      width:
        parseFloat(getComputedStyle(rightClone).left) - parseFloat(origin.left),
      height:
        parseFloat(getComputedStyle(lowerClone).top) - parseFloat(origin.top),
    };
  }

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

    content.scrollLeft = canWrapX
      ? wrapScrollPosition(currScroll.x, galleryTile.width)
      : currScroll.x;
    content.scrollTop = canWrapY
      ? wrapScrollPosition(currScroll.y, galleryTile.height)
      : currScroll.y;

    frame = currScroll.done ? null : requestAnimationFrame(animateScroll);
  }

  function setScrollTarget(left, top) {
    if (frame === null) {
      galleryTile = measureGalleryTile() ?? { width: 0, height: 0 };

      if (!drag) {
        // grab the current browser position if there is no active drag
        currScroll = { x: content.scrollLeft, y: content.scrollTop };
      }
    }

    const maxScrollLeft = content.scrollWidth - content.clientWidth;
    const maxScrollTop = content.scrollHeight - content.clientHeight;

    // if tile is smaller than viewport, can infinite scroll around
    canWrapX = galleryTile.width > 0 && maxScrollLeft >= galleryTile.width;
    canWrapY = galleryTile.height > 0 && maxScrollTop >= galleryTile.height;

    targetScroll = {
      x: canWrapX ? left : Math.max(0, Math.min(left, maxScrollLeft)),
      y: canWrapY ? top : Math.max(0, Math.min(top, maxScrollTop)),
    };

    if (
      frame === null && // if we'ree just starting the animation
      (currScroll.x !== targetScroll.x || currScroll.y !== targetScroll.y) // if we havent reached target
    ) {
      frame = requestAnimationFrame(animateScroll);
    }
  }

  content.addEventListener("pointerdown", (event) => {
    const isGallery = isGalleryViewSelected();
    const isTouchPan = !isMousePointer(event) && isGallery;
    if (
      !isArchiveActive() ||
      drag ||
      !event.isPrimary ||
      (!isMousePointer(event) && !isTouchPan) ||
      event.button !== 0 // dragging should only apply to primary mouse button
    ) {
      return;
    }

    stopScrollAnimation();

    currScroll = { x: content.scrollLeft, y: content.scrollTop };

    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: currScroll.x,
      top: currScroll.y,
      axis: isGallery ? "both" : landscape.matches ? "x" : "y",
      swipe: isTouchPan
        ? {
            x: event.clientX,
            y: event.clientY,
            time: event.timeStamp,
            velocityX: 0,
            velocityY: 0,
          }
        : null,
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

      clearPhotoFocus();
      content.setPointerCapture(event.pointerId);
      content.classList.add("is-dragging");
    }

    const swipe = drag.swipe;
    if (swipe && event.timeStamp > swipe.time) {
      const elapsed = event.timeStamp - swipe.time;
      swipe.velocityX = (swipe.x - event.clientX) / elapsed;
      swipe.velocityY = (swipe.y - event.clientY) / elapsed;
      swipe.x = event.clientX;
      swipe.y = event.clientY;
      swipe.time = event.timeStamp;
    }

    setScrollTarget(drag.left - dx, drag.top - dy);
  });

  content.addEventListener(
    "wheel",
    (event) => {
      if (!isArchiveActive() || event.metaKey || event.ctrlKey) return;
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
      const swipe = drag.swipe;
      if (
        event.type === "pointerup" &&
        content.hasPointerCapture(event.pointerId) &&
        swipe &&
        event.timeStamp - swipe.time < 80
      ) {
        const distance = (velocity) => Math.max(-240, Math.min(240, velocity * 120));
        setScrollTarget(
          targetScroll.x + distance(swipe.velocityX),
          targetScroll.y + distance(swipe.velocityY),
        );
      }
      content.classList.remove("is-dragging");
      drag = null;
    }
  };

  content.addEventListener("pointerup", endDrag);
  content.addEventListener("pointercancel", endDrag);
  content.addEventListener("lostpointercapture", (event) => {
    // A touch can start captured by a photo before the viewport takes over.
    if (event.target === content) endDrag(event);
  });
  content.addEventListener("touchstart", stopScrollAnimation, {
    passive: true,
  });
  archive.addEventListener("viewready", stopScrollAnimation);
  content.addEventListener("pointerleave", (event) => {
    if (!content.hasPointerCapture(event.pointerId)) {
      endDrag(event);
    }
  });

  setUpArchiveZoom(content, isGalleryViewSelected, landscape, () => {
    stopScrollAnimation();
    const pointerId = drag?.id;
    drag = null;
    content.classList.remove("is-dragging");
    if (pointerId !== undefined && content.hasPointerCapture(pointerId)) {
      content.releasePointerCapture(pointerId);
    }
  });
}

export function getAnimationProgress(current, target, ease, threshold) {
  const x = current.x + (target.x - current.x) * ease;
  const y = current.y + (target.y - current.y) * ease;
  const done = Math.hypot(target.x - x, target.y - y) < threshold;

  return done ? { x: target.x, y: target.y, done } : { x, y, done };
}

// check where you are onscreen (where across quadrants)! wrap for infinite scrolling
function wrapScrollPosition(position, tileSize) {
  const remainder = position % tileSize;
  return remainder < 0 ? remainder + tileSize : remainder;
}

