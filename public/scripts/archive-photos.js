import { decay, getNumSteps, hasCompression } from "./decays/decay.js";
import { getPhotoDecaySchedule } from "./decays/decay-clock.js";
import { VISIT_UNDO_CHANCE } from "./decays/constants.js";

function usesMobilePhotoRendering() {
  return window.matchMedia("(pointer: coarse), (max-width: 600px)").matches;
}

export async function loadFocusedPhotoSource(thumbnailSrc, photoId) {
  // Keep the same decoded image in browse and focus on phones.
  if (usesMobilePhotoRendering()) return;

  const url = new URL(thumbnailSrc);
  if (
    !url.pathname.endsWith("/decayedPhoto") ||
    !url.searchParams.has("step")
  ) {
    return;
  }
  if (hasCompression(photoId, Number(url.searchParams.get("step")))) return;

  url.searchParams.set("size", "focus");
  url.searchParams.delete("priority");
  const image = new Image();
  image.src = url.href;

  try {
    await image.decode();
    return image.src;
  } catch {
    return;
  }
}

export async function fetchDecaySteps(rate) {
  const res = await fetch(`./decay-steps?rate=${rate}`);
  if (!res.ok) {
    throw new Error(`Could not load decay steps (${res.status})`);
  }

  const { steps, nextStepInMs } = await res.json();
  return {
    stepsById: new Map(steps.map(({ id, step }) => [id, step])),
    recalls: steps.filter(({ recallVersion }) => recallVersion > 0),
    nextStepInMs,
  };
}

export function setUpPhotos(archivePhotos, initialYearsSteps) {
  if (archivePhotos.length === 0) return;

  const archive = document.querySelector(".archive-container");
  const photos = document.querySelector(".archive-photos");

  const positionsByPhoto = new Map();
  const elementsByPhoto = new Map();

  // set up posittions of archivePhotos
  const start = Math.floor(Math.random() * archivePhotos.length);
  for (let i = 0; i < archivePhotos.length; i++) {
    const archivePhoto = archivePhotos[(start + i) % archivePhotos.length];
    const position = getGalleryImgPosition(
      archivePhoto,
      archivePhotos.length,
      positionsByPhoto,
    );

    positionsByPhoto.set(archivePhoto, position);
  }

  const setPhotosToData = setUpPhotoDecay(archive, positionsByPhoto, initialYearsSteps);

  // update gallery dimensions and align each photo with the new origin
  function updateGalleryBounds() {
    const { left, top, width, height } = getGalleryPosition(positionsByPhoto);
    photos.style.setProperty("--gallery-width", `${width}px`);
    photos.style.setProperty("--gallery-height", `${height}px`);

    for (const [archivePhoto, elements] of elementsByPhoto) {
      const { x, y } = positionsByPhoto.get(archivePhoto);
      for (const element of elements) {
        element.style.setProperty("--gallery-photo-x", `${x - left}px`);
        element.style.setProperty("--gallery-photo-y", `${y - top}px`);
      }
    }
  }

  // create and register a photo and its gallery clones
  function addPhotoElements(archivePhoto, before = null) {
    // place images randomly around the center
    const { width: photoWidth, height: photoHeight } =
      positionsByPhoto.get(archivePhoto);
    const photo = getImageElement(archivePhoto);
    const data = {
      archivePhoto,
      elements: [], // includes cloned img elements
    };

    photo.style.setProperty("--archive-photo-width", `${photoWidth}px`);
    photo.style.setProperty("--archive-photo-height", `${photoHeight}px`);
    photo.style.setProperty("--archive-photo-aspect", photoWidth / photoHeight);

    photos.insertBefore(photo, before);
    setPhotosToData(photo, data);

    // add clones for infinite scrolling (og is in top left)
    for (const [repeatX, repeatY] of [
      [1, 0], // top right quadrant
      [0, 1], // bottom elft quadrant
      [1, 1], // bottom right quadrant
    ]) {
      const clone = photo.cloneNode(false); // copy img attributes
      clone.classList.add("gallery-clone");
      clone.style.setProperty("--gallery-repeat-x", `${repeatX}`);
      clone.style.setProperty("--gallery-repeat-y", `${repeatY}`);

      photos.insertBefore(clone, before);
      setPhotosToData(clone, data);
    }
    elementsByPhoto.set(archivePhoto, data.elements);
  }

  archivePhotos.forEach((archivePhoto) => addPhotoElements(archivePhoto));
  updateGalleryBounds();

  return function addArchivePhoto(archivePhoto) {
    if (archivePhotos.some(({ id }) => id === archivePhoto.id)) return;

    const nextIndex = archivePhotos.findIndex(
      ({ timestamp }) => timestamp > archivePhoto.timestamp,
    );
    const nextPhoto = archivePhotos[nextIndex];
    const before = nextPhoto
      ? photos.querySelector(
          `img[data-photo-id="${nextPhoto.id}"]:not(.gallery-clone)`,
        )
      : null;

    positionsByPhoto.set(
      archivePhoto,
      getGalleryImgPosition(
        archivePhoto,
        archivePhotos.length + 1,
        positionsByPhoto,
      ),
    );

    archivePhotos.splice(
      nextIndex === -1 ? archivePhotos.length : nextIndex,
      0,
      archivePhoto,
    );
    addPhotoElements(archivePhoto, before);
    updateGalleryBounds();
    archive.dispatchEvent(new Event("photocatalogchange"));
  };
}

function getImageElement(image) {
  const element = document.createElement("img");
  element.alt = image.alt ?? "";
  element.width = image.width;
  element.height = image.height;
  element.dataset.photoId = image.id;
  element.draggable = false; // prevents dragging a copy of image

  return element;
}

function getGalleryImgPosition(image, numImages, positionsByPhoto) {
  const position = positionsByPhoto.get(image);
  if (position) {
    return position;
  }

  const spread = Math.sqrt(numImages) * 290; // starting area
  const gap = 60; // px between photos

  const getSize = ({ isCenterImage } = {}) => {
    const centerSize = 250;
    const minSize = 120;
    const maxSize = 280;
    const sizeBias = 1.45; // favor smaller photos;

    const longEdge = isCenterImage
      ? centerSize
      : minSize + (maxSize - minSize) * Math.random() ** sizeBias;
    const scale = longEdge / Math.max(image.width, image.height);

    return {
      width: image.width * scale,
      height: image.height * scale,
    };
  };

  const { width, height } = getSize();

  if (positionsByPhoto.size === 0) {
    const center = spread / 2;
    const { width, height } = getSize({ isCenterImage: true });
    return {
      x: center - width / 2,
      y: center - height / 2,
      width,
      height,
    };
  }

  // place image and retry if too close
  for (let attempt = 0; ; attempt++) {
    const area = spread + Math.floor(attempt / 40) * gap;

    const x = Math.random() * (area - width);
    const y = Math.random() * (area - height);

    const isTooClose = [...positionsByPhoto.values()].some((position) => {
      return (
        // too close horizontally
        x < position.x + position.width + gap &&
        x + width + gap > position.x &&
        // too close vertically
        y < position.y + position.height + gap &&
        y + height + gap > position.y
      );
    });

    if (!isTooClose) return { x, y, width, height };
  }
}

function setUpPhotoDecay(archive, positionsByPhoto, initialYearsSteps) {
  const selectedRate = archive.querySelector("[data-rate].is-selected");
  const content = archive.querySelector(".archive-content");
  const recallVersionsById = new Map();

  let rate = selectedRate?.dataset.rate ?? "y";
  let stepsById = null;
  let latestStepRequest = 0;
  let decayTimer;

  const photosToData = new Map();
  const visiblePhotos = new Set();
  const secondsVisits = new Map();
  const introQueue = [];
  const introLoadLimit = 2;
  let introLoads = 0;
  let introQueueSorted = false;

  function applyRecall({ id, recallVersion, restoredAt }) {
    const version = Number(recallVersion);
    if (version <= (recallVersionsById.get(id) ?? 0)) return false;

    recallVersionsById.set(id, version);
    secondsVisits.set(id, { visitedAt: restoredAt, step: 0 });
    return true;
  }

  // check if steps have increased based on time, update images as needed
  const updatePhoto = (photo, isLive = false, inBackground = false) => {
    const data = photosToData.get(photo);

    if (stepsById === null) {
      // keep the current image on screen while the clock loads
      return;
    }
    const { id, timestamp } = data.archivePhoto;
    const numSteps = stepsById.get(id) ?? getNumSteps(timestamp, rate);
    const recallVersion = recallVersionsById.get(id) ?? 0;
    const renderKey = `${numSteps}:${recallVersion}`;
    if (data.renderKey === renderKey) return;

    data.renderController?.abort();
    const controller = new AbortController();
    data.renderController = controller;
    data.renderKey = renderKey;
    for (const element of data.elements) {
      delete element.dataset.renderFailed;
    }

    return decayPhoto(
      data, numSteps, recallVersion, controller.signal, isLive, inBackground,
    )
      .catch((error) => {
        if (controller.signal.aborted) return;

        delete data.renderKey;
        for (const element of data.elements) {
          element.dataset.renderFailed = "true";
        }
        console.error(error);
      })
      .finally(() => archive.dispatchEvent(new Event("photorendered")));
  };

  function preloadIntroPhotos() {
    if (stepsById === null || archive.classList.contains("is-active")) return;

    if (!introQueueSorted) {
      const { left, top, width, height } = getGalleryPosition(positionsByPhoto);
      const centerX = left + width / 2;
      const centerY = top + height / 2;
      const distanceFromCenter = (photo) => {
        const position = positionsByPhoto.get(photosToData.get(photo).archivePhoto);
        return Math.hypot(
          position.x + position.width / 2 - centerX,
          position.y + position.height / 2 - centerY,
        );
      };
      introQueue.sort((a, b) => distanceFromCenter(a) - distanceFromCenter(b));
      introQueueSorted = true;
    }

    while (introLoads < introLoadLimit && introQueue.length) {
      const loading = updatePhoto(introQueue.shift(), false, true);
      if (!loading) continue;

      introLoads++;
      loading.finally(() => {
        introLoads--;
        preloadIntroPhotos();
      });
    }
  }

  // check which photos are on screen
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const photo = entry.target;

      if (entry.isIntersecting) {
        visiblePhotos.add(photo);
        if (archive.classList.contains("is-active")) {
          updatePhoto(photo);
        }
      } else {
        visiblePhotos.delete(photo);
      }
    }
  });

  const setPhotosToData = (photo, data) => {
    // while photo isn't ready yet, we hide it first
    photo.style.visibility = "hidden";

    // add current photo to set of photo elements (photo maps to og and clones)
    data.elements.push(photo);

    photosToData.set(photo, data);
    if (data.elements.length === 1) {
      introQueue.push(photo);
    }
    observer.observe(photo);
  };

  // when view changes -> update photos to observe
  archive.addEventListener("viewready", () => {
    observer.disconnect();
    visiblePhotos.clear();

    for (const photo of photosToData.keys()) {
      observer.observe(photo);
    }

    // Start loading the opening viewport even if the observer is late after a layout change.
    const viewport = content.getBoundingClientRect();
    for (const photo of photosToData.keys()) {
      const rect = photo.getBoundingClientRect();
      if (rect.width && rect.height &&
          rect.left < viewport.right && rect.right > viewport.left &&
          rect.top < viewport.bottom && rect.bottom > viewport.top) {
        visiblePhotos.add(photo);
        updatePhoto(photo);
      }
    }
  });

  // calculate seconds steps and the next deadline in this tab
  function getSecondsSnapshot() {
    const now = Date.now();
    const stepsById = new Map();
    let nextStepInMs = null;

    for (const {
      archivePhoto: { id, timestamp },
    } of photosToData.values()) {
      if (stepsById.has(id)) continue; // gallery clones share a step

      const { step, nextStepInMs: delay } = getPhotoDecaySchedule(
        timestamp,
        "s",
        now,
        secondsVisits.get(id),
      );
      stepsById.set(id, step);
      if (delay !== null)
        nextStepInMs = Math.min(nextStepInMs ?? Infinity, delay);
    }

    return { stepsById, nextStepInMs };
  }

  // update photo steps and schedule the next change
  async function refreshDecaySteps(isLive = false, initialSnapshot) {
    // cancel old sched when rate changes
    clearTimeout(decayTimer);

    const requestId = ++latestStepRequest;
    stepsById = null;

    const snapshot =
      rate === "y"
        ? (await (initialSnapshot ?? fetchDecaySteps(rate)).catch(() => null)) ??
          { stepsById: new Map(), nextStepInMs: null }
        : getSecondsSnapshot();

    if (requestId !== latestStepRequest) return; // in case rate was toggled quickly

    snapshot.recalls?.forEach(applyRecall);
    stepsById = snapshot.stepsById;

    // Focus can move the photo before the visibility observer catches up.
    const focusedPhoto = archive.querySelector(".archive-photos > img.is-selected");
    if (focusedPhoto) {
      updatePhoto(focusedPhoto, isLive);
    }
    if (archive.classList.contains("is-active")) {
      visiblePhotos.forEach((photo) => updatePhoto(photo, isLive));
    } else {
      preloadIntroPhotos();
    }

    if (snapshot.nextStepInMs !== null) {
      // browser timers can only wait about 24.9 days at once
      const maxTimeoutMs = 2 ** 31 - 1;
      const delay = Math.min(snapshot.nextStepInMs, maxTimeoutMs);
      decayTimer = setTimeout(() => refreshDecaySteps(true), delay);
    }
  }

  archive.addEventListener("ratechange", (event) => {
    rate = event.target.dataset.rate;
    refreshDecaySteps();
  });
  archive.addEventListener("photocatalogchange", () => refreshDecaySteps());

  archive.addEventListener("photovisit", async (event) => {
    const photo = event.target;
    const { visitId } = event.detail;
    const data = photosToData.get(photo);
    if (!data) return;

    const reportVisit = (step) => {
      // Local visits can finish before focus has prepared its layout.
      queueMicrotask(() => {
        photo.dispatchEvent(new CustomEvent("photovisitcomplete", {
          bubbles: true,
          detail: { visitId, step },
        }));
      });
    };

    const { id, timestamp } = data.archivePhoto;
    if (rate === "s") {
      const now = Date.now();
      const { step } = getPhotoDecaySchedule(
        timestamp,
        "s",
        now,
        secondsVisits.get(id),
      );
      const undo = Math.random() < VISIT_UNDO_CHANCE;
      const nextStep = undo ? Math.max(0, step - 1) : step;
      secondsVisits.set(id, {
        visitedAt: now,
        step: nextStep,
      });
      queueMicrotask(() => refreshDecaySteps());
      reportVisit(nextStep);
      return;
    }

    try {
      const res = await fetch(`./photos/${encodeURIComponent(id)}/visit`, {
        method: "POST",
      });
      if (!res.ok) throw new Error(`Could not save visit (${res.status})`);
      const { step } = await res.json();
      if (rate === "y") {
        refreshDecaySteps();
        reportVisit(step);
      } else {
        reportVisit();
      }
    } catch (error) {
      console.error(error);
      reportVisit();
    }
  });

  // wait until the photo setup has registered the initial catalog
  queueMicrotask(() => refreshDecaySteps(false, initialYearsSteps));

  const socket = window.io?.();

  function refreshYearsDecay() {
    if (rate === "y") refreshDecaySteps();
  }

  // listen for server to inform when a visit was made
  socket?.on("yearsvisit", refreshYearsDecay);

  // listen for photos that have been jogged
  function receiveRecall({ photoId, ...recall }) {
    if (!applyRecall({ id: photoId, ...recall })) return;

    refreshDecaySteps();
  }

  socket?.on("photorecall", receiveRecall);
  archive.addEventListener("photorecall", (event) => receiveRecall(event.detail));

  // reconnecting in seconds mode should leave the local clock running
  socket?.on("connect", async () => {
    if (rate === "y") return refreshDecaySteps();

    const snapshot = await fetchDecaySteps("s").catch(() => null);
    if (!snapshot) return;

    let hasNewRecall = false;
    for (const recall of snapshot.recalls) {
      if (applyRecall(recall)) {
        hasNewRecall = true;
      }
    }
    if (hasNewRecall) refreshDecaySteps();
  });

  return setPhotosToData;
}

function getGalleryPosition(positionsByPhoto) {
  let left = Infinity;
  let top = Infinity;
  let right = 0;
  let bottom = 0;

  for (const { x, y, width, height } of positionsByPhoto.values()) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + width);
    bottom = Math.max(bottom, y + height);
  }

  return {
    left,
    top,
    width: right - left,
    height: bottom - top,
  };
}

async function decayPhoto(data, numSteps, recallVersion, signal, isLive, inBackground) {
  const decayedImage = new Image();
  if (inBackground) {
    decayedImage.fetchPriority = "low";
  }
  const photoId = encodeURIComponent(data.archivePhoto.id);
  const mobileCompression =
    usesMobilePhotoRendering() && hasCompression(data.archivePhoto.id, numSteps);
  const query = new URLSearchParams({ step: numSteps, recallVersion });
  if (mobileCompression) query.set("compression", "mobile");
  if (inBackground) query.set("priority", "background");
  decayedImage.src = `./photos/${photoId}/decayedPhoto?${query}`;
  const focusedPhoto = data.elements.find((photo) =>
    photo.classList.contains("is-selected") && photo.hasAttribute("src"),
  );
  const focusedRecall =
    focusedPhoto && recallVersion > 0 && numSteps === 0
      ? loadFocusedPhotoSource(decayedImage.src, data.archivePhoto.id)
      : undefined;

  try {
    await decayedImage.decode();
  } catch (error) {
    if (signal.aborted) return;
    if (recallVersion > 0 || !data.archivePhoto.src) throw error;

    // standalone gitHub pages can still render in browser
    const canvas = await decay(data.archivePhoto, numSteps, undefined, mobileCompression);
    decayedImage.src = canvas.toDataURL();
    await decayedImage.decode(); // wait til decayed image to display is ready
  }

  if (signal.aborted) return;

  const isFirstReveal = !data.elements[0].hasAttribute("src");
  if (!isFirstReveal) {
    // For a jog, fade the focused image directly to the decoded full-size recall.
    await Promise.all(
      data.elements.map(async (photo) => {
        const focusSrc =
          photo === focusedPhoto && focusedRecall ? await focusedRecall : undefined;
        if (signal.aborted) return;

        await crossfadePhoto(
          photo, decayedImage.src, numSteps, signal, isLive, focusSrc,
        );
      }),
    );
    return;
  }

  const delay = Math.random() * (usesMobilePhotoRendering() ? 120 : 600);

  // if a photo fades in, fade in all clones
  for (const element of data.elements) {
    setDisplayedPhotoSource(element, decayedImage.src, numSteps);
    element.style.removeProperty("visibility");
    fadeInPhoto(element, delay);
  }
}

async function crossfadePhoto(
  photo,
  thumbnailSrc,
  numSteps,
  signal,
  isLive,
  focusSrc,
) {
  const layer = document.createElement("span");
  layer.className = "photo-crossfade";
  layer.classList.toggle(
    "gallery-clone",
    photo.classList.contains("gallery-clone"),
  );
  layer.style.cssText = photo.style.cssText;
  layer.style.removeProperty("visibility");
  layer.style.setProperty("--crossfade-left", `${photo.offsetLeft}px`);
  layer.style.setProperty("--crossfade-top", `${photo.offsetTop}px`);
  layer.style.backgroundImage = `url("${focusSrc ?? thumbnailSrc}")`;
  photo.after(layer);

  const animation = fadeInPhoto(layer, 0, "both");
  const cancel = () => animation.cancel();
  signal.addEventListener("abort", cancel, { once: true });

  if (isLive && photo.classList.contains("is-selected")) {
    photo.dispatchEvent(
      new CustomEvent("photocrossfadestart", {
        bubbles: true,
        detail: { step: numSteps, signal },
      }),
    );
  }

  try {
    await animation.finished;
    if (!signal.aborted) {
      setDisplayedPhotoSource(photo, thumbnailSrc, numSteps, focusSrc);
    }
  } catch (error) {
    if (!signal.aborted) throw error;
  } finally {
    signal.removeEventListener("abort", cancel);
    layer.remove();
  }
}

// record the step when the rendered image is shown
function setDisplayedPhotoSource(photo, thumbnailSrc, numSteps, focusSrc) {
  const isFocused = photo.classList.contains("is-selected");
  photo.src = thumbnailSrc;
  if (isFocused && focusSrc) {
    photo.srcset = focusSrc;
  } else {
    photo.removeAttribute("srcset");
  }
  photo.dataset.decayStep = String(numSteps);
  if (isFocused) {
    photo.dispatchEvent(new Event("photosourcechange", { bubbles: true }));
  }
}

function fadeInPhoto(photo, delay = 0, fill = "backwards") {
  const animation = photo.animate([{ opacity: 0 }, { opacity: 1 }], {
    delay,
    duration: 240,
    easing: "ease-out",
    fill,
  });

  animation.id = "photo-decay-fade";
  return animation;
}
