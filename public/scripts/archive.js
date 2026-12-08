import { fetchDecaySteps, loadFocusedPhotoSource, setUpPhotos } from "./archive-photos.js";
import { setUpGalleryParallax } from "./archive-gallery.js";
import { setUpTimelineLine } from "./archive-timeline.js";
import { setUpArchiveScrolling } from "./archive-scrolling.js";
import { loadArchivePhotos, withPhotoTimestamp } from "./images.js";
import { getFocusedPhotoBounds } from "./helpers.js";
import { setUpPhotoJog } from "./photo-jog.js";
import { createCaptionDecay, renderDecayedCaption } from "./decays/caption.js";

export async function setUpArchive() {
  const initialYearsSteps = fetchDecaySteps("y").catch(() => null);
  const archivePhotos = await loadArchivePhotos();
  const addArchivePhoto = setUpPhotos(archivePhotos, initialYearsSteps);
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
  let focusedCaption;
  let focusRequestId = 0;
  const jog = setUpPhotoJog(details.closest(".archive-container"), () => {
    const photo = selectedPhotoOrNull();
    if (photo) focusPhoto(photo);
  });

  // stop any word animations before replacing the caption
  function stopCaptionAnimations(current) {
    if (!current) return;

    for (const animation of current.animations) animation.kill();
    current.animations = [];
  }

  const deselectPhoto = () => {
    jog.clear();
    stopCaptionAnimations(focusedCaption);
    focusedCaption = null;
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

    const originalCaption = (archivePhoto?.caption ?? "")
      .trim()
      .split(/\r?\n/)
      .filter((line) => line.trim() !== "")
      .join("\n");
    if (
      focusedCaption?.photo !== photo ||
      focusedCaption.original !== originalCaption
    ) {
      stopCaptionAnimations(focusedCaption);
      caption.textContent = originalCaption;
      focusedCaption = {
        photo,
        original: originalCaption,
        plan: null,
        step: null,
        animations: [],
      };
    }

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
    jog.updateButton();
    prepareFocusedPhotoDetails(photo);
    const captionUpdate = updateFocusedCaption(photo);
    focusPhoto(photo);
    upgradeFocusedPhoto(photo);

    const transition = photos
      .getAnimations()
      .find((animation) => animation.transitionProperty === "transform");
    await Promise.allSettled([captionUpdate, transition?.finished]);
    if (requestId === focusRequestId && selectedPhotoOrNull() === photo) {
      details.classList.add("is-visible");
    }
  }

  // upgrade from thumbnail src with smaller maxedge to largesrc
  async function upgradeFocusedPhoto(photo) {
    if (!photo.hasAttribute("src") || photo.hasAttribute("srcset")) return;

    const thumbnailSrc = photo.src;
    const focusSrc = await loadFocusedPhotoSource(thumbnailSrc, photo.dataset.photoId);

    if (
      focusSrc &&
      selectedPhotoOrNull() === photo &&
      photo.src === thumbnailSrc
    ) {
      photo.srcset = focusSrc;
    }
  }

  // show the current caption or begin scrambling into an incoming step
  async function updateFocusedCaption(photo, crossfade) {
    const current = focusedCaption;
    if (current?.photo !== photo || !current.original) return;
    if (current.crossfade !== crossfade) return;

    const caption = details.querySelector(".focus-photo-caption");
    const photoId = photo.dataset.photoId;
    const step = crossfade?.step ?? Number(photo.dataset.decayStep ?? 0);
    if (step === current.step) return;

    current.plan ??= createCaptionDecay(current.original, photoId);
    if (step === 0) {
      // load the noun list ahead of the first live crossfade
      current.plan.catch(() => {});
      stopCaptionAnimations(current);
      caption.textContent = current.original;
      current.step = 0;
      return;
    }

    try {
      const getChangedNouns = await current.plan;

      if (focusedCaption !== current || selectedPhotoOrNull() !== photo) return;
      if (current.crossfade !== crossfade || crossfade?.signal.aborted) return;

      const latestStep =
        crossfade?.step ?? Number(photo.dataset.decayStep ?? 0);
      if (step !== latestStep || step === current.step) return;

      const changes = getChangedNouns(step);
      const previousStep = current.step;
      const previousChanges =
        previousStep === null ? [] : getChangedNouns(previousStep);
      current.step = step;

      // a step with the same nouns can keep the current text and animation
      if (changes.length === previousChanges.length) return;

      const animateStarts = new Set();
      if (crossfade && previousStep !== null && step > previousStep) {
        const previousStarts = new Set(
          previousChanges.map(({ start }) => start),
        );
        for (const { start } of changes) {
          if (!previousStarts.has(start)) animateStarts.add(start);
        }
      }

      stopCaptionAnimations(current);
      current.animations = renderDecayedCaption(
        caption,
        current.original,
        changes,
        photoId,
        animateStarts,
      );
    } catch {
      // silently ignore error - keep the original caption if the noun tagger cannot load
    }
  }

  photos.addEventListener("photocrossfadestart", (event) => {
    const current = focusedCaption;
    const photo = event.target;
    if (current?.photo !== photo) return;

    const crossfade = event.detail;
    current.crossfade = crossfade;
    crossfade.signal.addEventListener(
      "abort",
      () => {
        if (focusedCaption !== current || current.crossfade !== crossfade)
          return;

        current.crossfade = undefined;
        updateFocusedCaption(photo);
      },
      { once: true },
    );
    updateFocusedCaption(photo, crossfade);
  });

  photos.addEventListener("photosourcechange", (event) => {
    const photo = selectedPhotoOrNull();
    if (photo && event.target === photo) {
      if (focusedCaption?.photo === photo) {
        focusedCaption.crossfade = undefined;
        updateFocusedCaption(photo);
      }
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

    if (selectedPhotoOrNull() === photo) return;

    deselectPhoto();
    photo.classList.add("is-selected");
    const visitId = jog.beginVisit();

    photo.dispatchEvent(new CustomEvent("photovisit", {
      bubbles: true,
      detail: { visitId },
    }));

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
  const jog = container.querySelector(".focus-photo-jog");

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

  const { maxWidth: desktopMaxWidth, maxHeight } = getFocusedPhotoBounds(content);
  const maxWidth = matchMedia("(width <= 600px)").matches
    ? content.clientWidth - 32
    : desktopMaxWidth;
  const scale = Math.min(maxWidth / photoWidth, maxHeight / photoHeight);

  const centerX = contentRect.left + content.clientWidth / 2;
  let centerY = contentRect.top + content.clientHeight / 2;

  const archiveRect = container.getBoundingClientRect();
  const gap = 8;
  const jogGap = 32;
  const focusedWidth = photoWidth * scale;
  const focusedHeight = photoHeight * scale;
  jog.style.width = `${focusedWidth}px`;
  const jogSpace = jog.offsetHeight ? jog.offsetHeight + jogGap : 0;

  if (!details.hidden) {
    details.style.width = `${focusedWidth}px`;
    details.style.maxHeight = `${Math.max(0, content.clientHeight - focusedHeight - jogSpace - 2 * gap)}px`;

    const detailsHeight = details.offsetHeight;
    const availableBottom = contentRect.bottom - gap;
    centerY = Math.min(
      centerY,
      availableBottom - focusedHeight / 2 - gap - detailsHeight,
    );
  }
  if (jogSpace) {
    centerY = Math.max(centerY, contentRect.top + gap + jogSpace + focusedHeight / 2);
  }
  const left = centerX - focusedWidth / 2 - archiveRect.left;
  details.style.left = `${left}px`;
  details.style.top = `${centerY + focusedHeight / 2 + gap - archiveRect.top}px`;
  jog.style.left = `${left}px`;
  jog.style.top = `${centerY - focusedHeight / 2 - jogGap - archiveRect.top}px`;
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
  const stagger = matchMedia("(pointer: coarse), (max-width: 600px)").matches ? 120 : 450;
  document.querySelectorAll(".archive-photos > img").forEach((photo) => {
    if (!photo.hasAttribute("src")) return;

    const photoId = photo.dataset.photoId;
    if (!delaysByPhotoId.has(photoId)) {
      delaysByPhotoId.set(photoId, Math.random() * stagger);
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
