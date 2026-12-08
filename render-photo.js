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
const renderQueue = [];
const MAX_CACHED_PHOTOS = 80;
const MAX_CACHE_BYTES = 24 * 1024 * 1024;
const MAX_ACTIVE_RENDERS = 2;
// Bump this when the recipe or an existing bundled original changes.
const RENDER_RECIPE_VERSION = 1;
let activeRenders = 0;
let cacheBytes = 0;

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
  job.promise = new Promise((resolve, reject) => {
    job.run = async () => {
      try {
        const isThumbnail = maxEdge === MAX_PHOTO_EDGE;
        const stored = isThumbnail ? await readRenderedPhoto(key) : null;
        const png = stored ?? await renderPhoto(photo, step, maxEdge, recall, mobile);
        rememberPhoto(key, png);
        resolve(png);
        // Let the response go out while the bounded queue finishes writing the cache.
        if (isThumbnail && !stored) {
          await saveRenderedPhoto(key, png);
        }
      } catch (error) {
        reject(error);
      } finally {
        photosInProgress.delete(key);
      }
    };
  });
  photosInProgress.set(key, job);
  renderQueue.push(job);
  drainRenderQueue();
  return job.promise;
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

function drainRenderQueue() {
  while (activeRenders < MAX_ACTIVE_RENDERS && renderQueue.length) {
    const nextVisible = renderQueue.findIndex((job) => !job.background);
    const [job] = renderQueue.splice(Math.max(0, nextVisible), 1);
    activeRenders++;
    job.run().finally(() => {
      activeRenders--;
      drainRenderQueue();
    });
  }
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
