import { loadFocusedPhotoSource, setUpPhotos } from "./archive-photos.js";
import { setUpGalleryParallax } from "./archive-gallery.js";
import { setUpTimelineLine } from "./archive-timeline.js";
import { setUpArchiveScrolling } from "./archive-scrolling.js";
import { loadArchivePhotos, withPhotoTimestamp } from "./images.js";
import { getFocusedPhotoBounds } from "./helpers.js";

const archivePhotos = await loadArchivePhotos();

export function setUpArchive() {
  const addArchivePhoto = setUpPhotos(archivePhotos);
  document.addEventListener("photoadded", (event) => {
    addArchivePhoto(withPhotoTimestamp(event.detail));
  });

  setUpTimelineLine(archivePhotos);
  const resetParallax = setUpGalleryParallax({
    isGalleryViewActive,
    selectedPhotoOrNull,
  });

  const clearPhotoFocus = setUpPhotoFocus(archivePhotos, resetParallax);

  setUpArchiveScrolling({
    clearPhotoFocus,
    isArchiveActive,
    isGalleryViewSelected,
  });
  setUpArchiveNewView();
}

function setUpPhotoFocus(archivePhotos, resetParallax) {
  const photos = document.querySelector(".archive-photos");
  const details = document.querySelector(".focus-photo-details");
  let focusRequestId = 0;

  const deselectPhoto = () => {
    const photo = selectedPhotoOrNull();
    if (!photo) return;

    photo.removeAttribute("srcset"); // remove focts photo src
    photo.classList.remove("is-selected");
  };

  const clearPhotoFocus = () => {
    focusRequestId += 1;
    details.classList.remove("is-visible");
    details.hidden = true;
    deselectPhoto();
    photos.style.removeProperty("transform"); // go back to og position and size
  };

  function prepareFocusedPhotoDetails(photo) {
    const caption = details.querySelector(".focus-photo-caption");
    const metadata = details.querySelector(".focus-photo-metadata");
    const location = details.querySelector(".focus-photo-location");
    const date = details.querySelector(".focus-photo-date");

    const archivePhoto = archivePhotos.find(
      ({ id }) => id === photo.dataset.photoId,
    );

    caption.textContent = (archivePhoto?.caption ?? "")
      .trim()
      .split(/\r?\n/)
      .filter((line) => line.trim() !== "")
      .join("\n");
    location.textContent = archivePhoto?.location?.trim() ?? "";
    const [year, month, day] = (archivePhoto?.date ?? "").split("-");
    date.textContent = [month, day, year].filter(Boolean).join(".");
    date.dateTime = archivePhoto?.date ?? "";

    caption.hidden = !caption.textContent;
    location.hidden = !location.textContent;
    date.hidden = !date.textContent;
    metadata.hidden = location.hidden && date.hidden;
    details.hidden = caption.hidden && metadata.hidden;
    details.classList.remove("is-visible");
  }

  async function showFocusedPhoto(photo) {
    const requestId = ++focusRequestId;
    prepareFocusedPhotoDetails(photo);
    focusPhoto(photo);
    upgradeFocusedPhoto(photo);

    const transition = photos
      .getAnimations()
      .find((animation) => animation.transitionProperty === "transform");
    if (transition) await Promise.allSettled([transition.finished]);
    if (requestId === focusRequestId && selectedPhotoOrNull() === photo) {
      details.classList.add("is-visible");
    }
  }

  // upgrade from thumbnail src with smaller maxedge to largesrc
  async function upgradeFocusedPhoto(photo) {
    if (!photo.hasAttribute("src") || photo.hasAttribute("srcset")) return;

    const thumbnailSrc = photo.src;
    const focusSrc = await loadFocusedPhotoSource(thumbnailSrc);

    if (
      focusSrc &&
      selectedPhotoOrNull() === photo &&
      photo.src === thumbnailSrc
    ) {
      photo.srcset = focusSrc;
    }
  }

  photos.addEventListener("photosourcechange", (event) => {
    const photo = selectedPhotoOrNull();
    if (photo && event.target === photo) {
      upgradeFocusedPhoto(photo);
    }
  });

  const content = document.querySelector(".archive-content");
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
    showFocusedPhoto(photo);
  });

  content.addEventListener("wheel", clearPhotoFocus, { passive: true });
  content.addEventListener("touchmove", clearPhotoFocus, { passive: true });
  document.querySelector(".title").addEventListener("click", clearPhotoFocus);

  // keep centered if content changes size
  new ResizeObserver(() => {
    const selected = selectedPhotoOrNull();
    if (selected) {
      showFocusedPhoto(selected);
    }
  }).observe(content);

  const container = document.querySelector(".archive-container");
  container.addEventListener("viewchange", () => {
    photos.style.transition = "none";
    resetParallax();
    clearPhotoFocus();
    setUpArchiveNewView();
    photos.style.removeProperty("transition");
  });

  return clearPhotoFocus;
}

function focusPhoto(photo) {
  const container = document.querySelector(".archive-container");
  const content = document.querySelector(".archive-content");
  const photos = document.querySelector(".archive-photos");
  const details = container.querySelector(".focus-photo-details");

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

  const { maxWidth, maxHeight } = getFocusedPhotoBounds(content);
  const scale = Math.min(maxWidth / photoWidth, maxHeight / photoHeight);

  const centerX = contentRect.left + content.clientWidth / 2;
  let centerY = contentRect.top + content.clientHeight / 2;

  if (!details.hidden) {
    const archiveRect = container.getBoundingClientRect();
    const gap = 8;
    const focusedWidth = photoWidth * scale;
    const focusedHeight = photoHeight * scale;
    details.style.width = `${focusedWidth}px`;
    details.style.maxHeight = `${Math.max(0, content.clientHeight - focusedHeight - 2 * gap)}px`;

    const detailsHeight = details.offsetHeight;
    const availableBottom = contentRect.bottom - gap;
    centerY = Math.min(
      centerY,
      availableBottom - focusedHeight / 2 - gap - detailsHeight,
    );

    details.style.left = `${centerX - focusedWidth / 2 - archiveRect.left}px`;
    details.style.top = `${centerY + focusedHeight / 2 + gap - archiveRect.top}px`;
  }
  const x = centerX - (photosRect.left - viewLeft) - photoX * scale;
  const y = centerY - (photosRect.top - viewTop) - photoY * scale;

  photos.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
}

function selectedPhotoOrNull() {
  const photos = document.querySelector(".archive-photos");
  return photos.querySelector("img.is-selected");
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
  const gallery = isGalleryViewSelected()
    ? content.querySelector(".archive-photos")
    : null;

  const width = gallery?.clientWidth ?? content.scrollWidth;
  const height = gallery?.clientHeight ?? content.scrollHeight;

  content.scrollLeft = (width - content.clientWidth) / 2;
  content.scrollTop = (height - content.clientHeight) / 2;
}

function fadeInArchivePhotos() {
  const delaysByPhotoId = new Map();
  document.querySelectorAll(".archive-photos > img").forEach((photo) => {
    if (!photo.hasAttribute("src")) return;

    const photoId = photo.dataset.photoId;
    if (!delaysByPhotoId.has(photoId)) {
      delaysByPhotoId.set(photoId, Math.random() * 450);
    }

    for (const animation of photo.getAnimations()) {
      if (animation.id === "archive-fade") animation.cancel();
    }

    const animation = photo.animate([{ opacity: 0 }, { opacity: 1 }], {
      delay: delaysByPhotoId.get(photoId),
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

function isGalleryViewActive() {
  return isArchiveActive() && isGalleryViewSelected();
}

function isGalleryViewSelected() {
  return document.querySelector('[data-view="gallery"].is-selected') !== null;
}
