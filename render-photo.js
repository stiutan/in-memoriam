import { fileURLToPath } from "node:url";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { addEffects } from "./public/scripts/decays/decay.js";
import { getCompressionSettings } from "./public/scripts/decays/compression.js";
import { MAX_PHOTO_EDGE } from "./public/scripts/decays/constants.js";
import { fitWithinMaxEdge } from "./public/scripts/helpers.js";
import { readOriginal } from "./photo-storage.js";
import { applyRecallDatamosh } from "./recall-datamosh.js";

const photosReady = new Map();
const photosInProgress = new Map();
const MAX_CACHED_PHOTOS = 80;

export async function getDecayedPhoto(photo, step, maxEdge, recall) {
  const key = `${photo.id}:${recall?.recallVersion ?? 0}:${step}:${maxEdge}`;

  if (photosReady.has(key)) return photosReady.get(key);
  if (photosInProgress.has(key)) return photosInProgress.get(key);

  const render = renderPhoto(photo, step, maxEdge, recall);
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

export async function renderPhoto(photo, step, maxEdge = MAX_PHOTO_EDGE, recall) {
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

  if (recall?.useDatamosh) {
    applyRecallDatamosh(canvas, photo.id, recall.recallVersion);
  }

  await addEffects(canvas, photo.id, step, compressOnServer);
  return canvas.encode("png");
}

async function compressOnServer(canvas, amount) {
  const { width, height, quality } = getCompressionSettings(canvas, amount);
  const reduced = createCanvas(width, height);
  reduced.getContext("2d").drawImage(canvas, 0, 0, width, height);
  const jpeg = await reduced.encode("jpeg", { quality: Math.round(100 * quality) });
  const image = await loadImage(jpeg);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
}
