import { blur } from "./blur.js";
import { expose } from "./overexposure.js";
import { compress } from "./compression.js";
export { getNumSteps } from "./decay-clock.js";
import { MAX_DECAY_STEPS, MAX_PHOTO_EDGE } from "./constants.js";
import { fitWithinMaxEdge } from "../helpers.js";

function addCurve(progress, first, last) {
  return first + (last - first) * progress ** 2;
}

const effects = {
  // c = canvas; p = progress
  blur: (c, p) => blur(c, 3 * addCurve(p, 0.35, 6)),
  expose: (c, p) => expose(c, 0.3 * addCurve(p, 0.35, 2)),
  compress: (c, p, compressCanvas) =>
    compressCanvas(c, addCurve(p, 0.8, 0.96)),
};

export async function addEffects(
  canvas,
  photoId,
  numSteps,
  compressCanvas = compress,
) {
  const steps = decayStepsForPhotoId(photoId, numSteps);
  for (const [i, effectName] of steps.entries()) {
    const progress = i / (MAX_DECAY_STEPS - 1);
    await effects[effectName](canvas, progress, compressCanvas);
  }
}

export async function decay(image, numSteps, maxEdge = MAX_PHOTO_EDGE, mobile = false) {
  const base = new Image();
  base.src = image.src;

  await base.decode(); // wait until base image's pixels are ready to draw

  const { width, height } = fitWithinMaxEdge(base.naturalWidth, base.naturalHeight, maxEdge);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  ctx.drawImage(base, 0, 0, canvas.width, canvas.height);

  await addEffects(canvas, image.id, numSteps, (workingCanvas, amount) =>
    compress(workingCanvas, amount, mobile),
  );
  return canvas;
}

function seedFromPhotoId(id) {
  let seed = 2166136261;
  let num;

  for (const char of id) {
    num = char.charCodeAt(0); // give character a number
    seed = Math.imul(seed ^ num, 16777619); // imul multiplies and keeps result within 32 bits
  }

  return seed >>> 0; // read as nonnegative
}

// src: https://stackoverflow.com/questions/521295/seeding-the-random-number-generator-in-javascript
function createSeededRandom(seed) {
  let state = seed;

  return function random() {
    state = (state + 0x9e3779b9) >>> 0;

    let mixed = Math.imul(state ^ (state >>> 16), 0x21f0aaad);
    mixed = Math.imul(mixed ^ (mixed >>> 15), 0x735a2d97);

    return ((mixed ^ (mixed >>> 15)) >>> 0) / 2 ** 32;
  };
}

// start a repeatable random sequence from an id
export function createPhotoRandom(id) {
  return createSeededRandom(seedFromPhotoId(id));
}

export function hasCompression(id, numSteps) {
  return decayStepsForPhotoId(id, numSteps).includes("compress");
}

function decayStepsForPhotoId(id, numSteps) {
  const effectNames = Object.keys(effects);
  const steps = [];
  const random = createPhotoRandom(id);

  for (let i = 0; i < numSteps; i++) {
    const index = Math.floor(random() * effectNames.length);
    steps.push(effectNames[index]);
  }

  return steps;
}
