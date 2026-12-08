import { fileURLToPath } from "node:url";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { addEffects } from "./public/scripts/decays/decay.js";
import { getCompressionSettings } from "./public/scripts/decays/compression.js";
import { MAX_PHOTO_EDGE } from "./public/scripts/decays/constants.js";
import { fitWithinMaxEdge } from "./public/scripts/helpers.js";
import { readOriginal, readRenderedPhoto, saveRenderedPhoto } from "./photo-storage.js";
import { applyRecallDatamosh } from "./recall-datamosh.js";

const photosReady = new Map();
const photosInProgress = new Map();
const MAX_CACHED_PHOTOS = 80;
const MAX_CACHE_BYTES = 24 * 1024 * 1024;
// Bump this when the recipe or an existing bundled original changes.
const RENDER_RECIPE_VERSION = 1;
let cacheBytes = 0;
const readCache = createPhotoQueue(6);
const renderMissingPhoto = createPhotoQueue(2);
const writeCache = createPhotoQueue(2);
let pendingCacheWrites = 0;

export function getDecayedPhoto(photo, step, maxEdge, recall, mobile = false, background = false) {
  const variant = mobile ? "mobile" : "standard";
  const recallVersion = recall?.recallVersion ?? 0;
  const recallStyle = recall?.useDatamosh ? "datamosh" : "plain";
  const key = `renders/v${RENDER_RECIPE_VERSION}/${photo.id}/${recallVersion}-${recallStyle}/${step}-${maxEdge}-${variant}.png`;

  const cached = photosReady.get(key);
  if (cached) return Promise.resolve(cached);

  const pending = photosInProgress.get(key);
  if (pending) {
    if (!background) pending.background = false;
    return pending.promise;
  }

  const job = { background };
  job.promise = load().finally(() => photosInProgress.delete(key));
  photosInProgress.set(key, job);
  return job.promise;

  async function load() {
    const isThumbnail = maxEdge === MAX_PHOTO_EDGE;
    const stored = isThumbnail
      ? await readCache(job, () => readRenderedPhoto(key))
      : null;
    if (stored) {
      rememberPhoto(key, stored);
      return stored;
    }

    const png = await renderMissingPhoto(job, () =>
      renderPhoto(photo, step, maxEdge, recall, mobile),
    );
    rememberPhoto(key, png);

    // Limit how many finished buffers can be retained for optional cache writes.
    if (isThumbnail && pendingCacheWrites < 8) {
      pendingCacheWrites++;
      writeCache(job, () => saveRenderedPhoto(key, png))
        .catch(() => {})
        .finally(() => pendingCacheWrites--);
    }
    return png;
  }
}

function rememberPhoto(key, png) {
  if (png.length > MAX_CACHE_BYTES) return;

  while (photosReady.size >= MAX_CACHED_PHOTOS || cacheBytes + png.length > MAX_CACHE_BYTES) {
    const oldestKey = photosReady.keys().next().value;
    cacheBytes -= photosReady.get(oldestKey).length;
    photosReady.delete(oldestKey);
  }
  photosReady.set(key, png);
  cacheBytes += png.length;
}

function createPhotoQueue(limit) {
  const waiting = [];
  let active = 0;

  function drain() {
    while (active < limit && waiting.length) {
      const nextVisible = waiting.findIndex(({ job }) => !job.background);
      const [task] = waiting.splice(Math.max(0, nextVisible), 1);
      active++;
      Promise.resolve().then(task.run).then(task.resolve, task.reject).finally(() => {
        active--;
        drain();
      });
    }
  }

  return (job, run) => new Promise((resolve, reject) => {
    waiting.push({ job, run, resolve, reject });
    drain();
  });
}

export async function renderPhoto(photo, step, maxEdge = MAX_PHOTO_EDGE, recall, mobile = false) {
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

  await addEffects(canvas, photo.id, step, (workingCanvas, amount) =>
    compressOnServer(workingCanvas, amount, mobile),
  );
  return canvas.encode("png");
}

async function compressOnServer(canvas, amount, mobile) {
  const { width, height, quality } = getCompressionSettings(canvas, amount, mobile);
  const reduced = createCanvas(width, height);
  reduced.getContext("2d").drawImage(canvas, 0, 0, width, height);
  const jpeg = await reduced.encode("jpeg", { quality: Math.round(100 * quality) });
  const image = await loadImage(jpeg);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
}
