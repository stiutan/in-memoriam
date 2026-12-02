import { images } from "./images.js";
import { decay, getNumSteps } from "./decays/decay.js";

const galleryPadding = 48;

export function setUpPhotos() {
  if (images.length === 0) return;

  const photos = document.querySelector(".archive-photos");

  const positionsByImage = new Map();

  const centerImage = images[Math.floor(Math.random() * images.length)];
  const centerPosition = getGalleryImgPosition(
    centerImage,
    images.length,
    positionsByImage,
  );
  positionsByImage.set(centerImage, centerPosition);

  const selectedRate = document.querySelector("[data-rate].is-selected");
  const rate = selectedRate?.dataset.rate ?? "y";

  images.forEach((image) => {
    const photo = document.createElement("img");
    photo.alt = image.alt ?? "";
    photo.width = image.width;
    photo.height = image.height;
    photo.dataset.photoId = image.id;
    photo.loading = "lazy"; // loads only when viewable on screen
    photo.draggable = false; // prevents dragging a copy of image

    if (image === centerImage) {
      photo.style.visibility = "hidden";

      const numSteps = getNumSteps(image.date, rate);
      showDecayedPhoto(photo, image, numSteps).catch(console.error);
    } else {
      photo.src = image.src;
    }

    const position = getGalleryImgPosition(
      image,
      images.length,
      positionsByImage,
    );

    positionsByImage.set(image, position);

    photo.style.setProperty("--gallery-photo-x", `${position.x}px`);
    photo.style.setProperty("--gallery-photo-y", `${position.y}px`);
    photo.style.setProperty("--archive-photo-width", `${position.width}px`);
    photo.style.setProperty("--archive-photo-height", `${position.height}px`);

    photos.append(photo);
  });

  const size = getGallerySize(positionsByImage);
  photos.style.setProperty("--gallery-width", `${size.width}px`);
  photos.style.setProperty("--gallery-height", `${size.height}px`);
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
    const center = galleryPadding + spread / 2;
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

    const x = galleryPadding + Math.random() * (area - width);
    const y = galleryPadding + Math.random() * (area - height);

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

function getGallerySize(positionsByImage) {
  let right = 0;
  let bottom = 0;

  for (const { x, y, width, height } of positionsByImage.values()) {
    right = Math.max(right, x + width);
    bottom = Math.max(bottom, y + height);
  }

  return { width: right + galleryPadding, height: bottom + galleryPadding };
}

async function showDecayedPhoto(photo, image, numSteps) {
  const canvas = await decay(image, numSteps);
  photo.src = canvas.toDataURL();
  await photo.decode(); // wait til photo is ready
  photo.style.removeProperty("visibility");
}
