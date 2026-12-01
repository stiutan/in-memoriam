import { setUpPhotos } from "./archive-photos.js";

export function setUpArchive() {
  // photos
  setUpPhotos();
  setUpPhotoFocus();

  // views
  setUpTimelineHorizontalScroll();

  // general
  setUpArchiveDrag();
  setUpArchiveNewView();
}

function setUpPhotoFocus() {
  const container = document.querySelector(".archive-container");
  const content = document.querySelector(".archive-content");
  const photos = document.querySelector(".archive-photos");

  function deselectPhoto() {
    photos.querySelector("img.is-selected")?.classList.remove("is-selected");
  }

  function clearPhotoFocus() {
    deselectPhoto();
    photos.style.removeProperty("transform"); // go back to og position and size
  }

  content.addEventListener("click", (event) => {
    if (!isArchiveActive()) return;

    const photo = event.target.closest(".archive-photos img");
    if (!photo) {
      clearPhotoFocus();
      return;
    }

    deselectPhoto();
    photo.classList.add("is-selected");

    focusPhoto(content, photos, photo);
  });

  content.addEventListener("wheel", clearPhotoFocus, { passive: true });
  content.addEventListener("touchmove", clearPhotoFocus, { passive: true });
  document
    .querySelectorAll(".title, .view-timeline, .view-gallery")
    .forEach((button) => button.addEventListener("click", clearPhotoFocus));

  // keep centered if content changes size
  new ResizeObserver(() => {
    const selected = photos.querySelector("img.is-selected");
    if (selected) {
      focusPhoto(content, photos, selected);
    }
  }).observe(content);

  container.addEventListener("archiveviewchange", () => {
    photos.style.transition = "none";
    clearPhotoFocus();
    setUpArchiveNewView();
    photos.style.removeProperty("transition");
  });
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

// when timeline view is in landscape, we convert vertical scrolling to horizontal scrolling
function setUpTimelineHorizontalScroll() {
  const content = document.querySelector(".archive-content");
  const landscape = window.matchMedia("(orientation: landscape)");

  content.addEventListener(
    "wheel",
    (event) => {
      if (
        !isArchiveActive() ||
        !isTimelineViewSelected() ||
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

function setUpArchiveDrag() {
  const content = document.querySelector(".archive-content");
  let drag = null;

  content.addEventListener("pointerdown", (event) => {
    if (
      !isArchiveActive() ||
      event.pointerType !== "mouse" || // only apply to mouse events (touch/pen scrolling handled already)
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

function isArchiveActive() {
  const archive = document.querySelector(".archive-container");
  return archive.classList.contains("is-active");
}

function isTimelineViewSelected() {
  return document.querySelector(".view-timeline.is-selected") !== null;
}

function isGalleryViewSelected() {
  return document.querySelector(".view-gallery.is-selected") !== null;
}
