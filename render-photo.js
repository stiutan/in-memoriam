import { fileURLToPath } from "node:url";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { addEffects } from "./public/scripts/decays/decay.js";
import { MAX_PHOTO_EDGE } from "./public/scripts/decays/constants.js";
import { fitWithinMaxEdge } from "./public/scripts/helpers.js";
import { readOriginal } from "./photo-storage.js";

const photosReady = new Map();
const photosInProgress = new Map();
const MAX_CACHED_PHOTOS = 80;

export async function getDecayedPhoto(photo, step, maxEdge) {
  const key = `${photo.id}:${step}:${maxEdge}`;

  if (photosReady.has(key)) return photosReady.get(key);
  if (photosInProgress.has(key)) return photosInProgress.get(key);

  const render = renderPhoto(photo, step, maxEdge);
  photosInProgress.set(key, render);

  try {
    const png = await render;

    if (photosReady.size >= MAX_CACHED_PHOTOS) {
      const oldestKey = photosReady.keys().next().value;
      photosReady.delete(oldestKey);
    }

    photosReady.set(key, png);
    return png;
  } finally {
    photosInProgress.delete(key);
  }
}

export async function renderPhoto(photo, step, maxEdge = MAX_PHOTO_EDGE) {
  const path = photo.file_path
    ? await readOriginal(photo.file_path)
    : fileURLToPath(new URL(`./public/${photo.src}`, import.meta.url));
  const image = await loadImage(path);

  const { width, height } = fitWithinMaxEdge(
    image.width,
    image.height,
    maxEdge,
  );
  const canvas = createCanvas(width, height);
  canvas.getContext("2d").drawImage(image, 0, 0, width, height);

  await addEffects(canvas, photo.id, step, compressOnServer);
  return canvas.encode("png");
}

async function compressOnServer(canvas, amount) {
  const quality = Math.round(100 * Math.max(0, 1 - amount));
  const jpeg = await canvas.encode("jpeg", { quality });
  const image = await loadImage(jpeg);
  canvas.getContext("2d").drawImage(image, 0, 0);
}
