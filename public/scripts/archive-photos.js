import { images } from "./images.js";
import { decay, getNumSteps } from "./decays/decay.js";

export function setUpPhotos() {
  if (images.length === 0) return;

  const archive = document.querySelector(".archive-container");
  const photos = document.querySelector(".archive-photos");

  const positionsByImage = new Map();

  // set up posittions of images
  const start = Math.floor(Math.random() * images.length);
  for (let i = 0; i < images.length; i++) {
    const image = images[(start + i) % images.length];
    const position = getGalleryImgPosition(
      image,
      images.length,
      positionsByImage,
    );

    positionsByImage.set(image, position);
  }

  // then calculate gallery position/size based on placed photos
  const {
    left: galleryLeft,
    top: galleryTop,
    width: galleryWidth,
    height: galleryHeight,
  } = getGalleryPosition(positionsByImage);

  const setPhotosToData = setUpPhotoDecay(archive);

  // then place images randomly around the center
  images.forEach((image) => {
    const {
      x: photoX,
      y: photoY,
      width: photoWidth,
      height: photoHeight,
    } = positionsByImage.get(image);
    const photo = getImageElement(image);

    const galleryPhotoX = photoX - galleryLeft;
    const galleryPhotoY = photoY - galleryTop;
    photo.style.setProperty("--gallery-photo-x", `${galleryPhotoX}px`);
    photo.style.setProperty("--gallery-photo-y", `${galleryPhotoY}px`);
    photo.style.setProperty("--archive-photo-width", `${photoWidth}px`);
    photo.style.setProperty("--archive-photo-height", `${photoHeight}px`);

    photos.append(photo);
    setPhotosToData(photo, image);
  });

  photos.prepend(getTimelineImgDate(images[0]));
  photos.append(getTimelineImgDate(images[images.length - 1]));

  photos.style.setProperty("--gallery-width", `${galleryWidth}px`);
  photos.style.setProperty("--gallery-height", `${galleryHeight}px`);
}

function getImageElement(image) {
  const element = document.createElement("img");
  element.alt = image.alt ?? "";
  element.width = image.width;
  element.height = image.height;
  element.dataset.photoId = image.id;
  element.loading = "lazy"; // loads only when viewable on screen
  element.draggable = false; // prevents dragging a copy of image

  return element;
}

function getGalleryImgPosition(image, numImages, positionsByImage) {
  const position = positionsByImage.get(image);
  if (position) {
    return position;
  }

  const spread = Math.sqrt(numImages) * 290; // starting area
  const gap = 60; // px between photos

  const getSize = ({ isCenterImage } = {}) => {
    const centerSize = 235;
    const minSize = 110;
    const maxSize = 260;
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

  if (positionsByImage.size === 0) {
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

    const isTooClose = [...positionsByImage.values()].some((position) => {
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

function getTimelineImgDate(image) {
  const time = document.createElement("time");
  time.className = "archive-timeline-date";
  time.dateTime = new Date(image.date).toISOString().slice(0, 7);
  time.textContent = new Intl.DateTimeFormat("en", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(image.date);

  return time;
}

function setUpPhotoDecay(archive) {
  const selectedRate = archive.querySelector("[data-rate].is-selected");
  let rate = selectedRate?.dataset.rate ?? "y";

  const photosToData = new Map();
  const visiblePhotos = new Set();

  // check if steps have increased based on time, update images as needed
  const updatePhoto = (photo) => {
    const data = photosToData.get(photo);
    const numSteps = getNumSteps(data.image.date, rate);

    if (data.displayedSteps !== numSteps) {
      data.displayedSteps = numSteps;
      decayPhoto(photo, data, numSteps).catch(console.error);
    }
  };

  // check which photos are on screen
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const photo = entry.target;

      if (entry.isIntersecting) {
        visiblePhotos.add(photo);
        updatePhoto(photo);
      } else {
        visiblePhotos.delete(photo);
      }
    }
  });

  const setPhotosToData = (photo, image) => {
    photo.style.visibility = "hidden";
    photosToData.set(photo, { image, displayedSteps: null });
    observer.observe(photo);
  };

  // when view changes -> update photos to observe
  archive.addEventListener("viewready", () => {
    observer.disconnect();
    visiblePhotos.clear();

    for (const photo of photosToData.keys()) {
      observer.observe(photo);
    }
  });

  // listen for rate changes, update photos when changed
  archive.addEventListener("ratechange", (event) => {
    rate = event.target.dataset.rate;
    visiblePhotos.forEach(updatePhoto);
  });

  return setPhotosToData;
}

function getGalleryPosition(positionsByImage) {
  let left = Infinity;
  let top = Infinity;
  let right = 0;
  let bottom = 0;

  for (const { x, y, width, height } of positionsByImage.values()) {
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

async function decayPhoto(photo, data, numSteps) {
  const decayedCanvas = await decay(data.image, numSteps);
  const decayedImage = new Image();
  decayedImage.src = decayedCanvas.toDataURL();
  await decayedImage.decode(); // wait til decayed image to display is ready

  if (data.displayedSteps !== numSteps) {
    return;
  }

  const isFirstReveal = !photo.hasAttribute("src");

  let fadeOut;
  if (!isFirstReveal) {
    fadeOut = fadeOutPhoto(photo);
    await fadeOut.finished;
  }

  // in case rate changed during animation
  if (data.displayedSteps !== numSteps) {
    fadeOut?.cancel();
    return;
  }

  photo.src = decayedImage.src;
  photo.style.removeProperty("visibility");
  fadeOut?.cancel();

  const delay = isFirstReveal ? Math.random() * 600 : 0;
  fadeInPhoto(photo, delay);
}

function fadeOutPhoto(photo) {
  return photo.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 120,
    easing: "ease-in",
    fill: "forwards",
  });
}

function fadeInPhoto(photo, delay = 0) {
  return photo.animate([{ opacity: 0 }, { opacity: 1 }], {
    delay,
    duration: 240,
    easing: "ease-out",
    fill: "backwards",
  });
}
