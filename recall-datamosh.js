import { createPhotoRandom } from "./public/scripts/decays/decay.js";

// paste small patches from the evolving image to make a subtle recall smear
export function applyRecallDatamosh(canvas, photoId, recallVersion) {
  const { width, height } = canvas;
  const context = canvas.getContext("2d");
  const size = Math.max(1, Math.round(Math.min(width, height) * 0.16));
  const maxShift = Math.max(1, Math.round(size * 0.16));
  const random = createPhotoRandom(`${photoId}:recall:${recallVersion}`);
  const pasteCount = 28;

  for (let i = 0; i < pasteCount; i++) {
    const x = Math.floor(random() * (width - size + 1));
    const y = Math.floor(random() * (height - size + 1));
    const targetX = shiftPosition(x, width - size, maxShift, random);
    const targetY = shiftPosition(y, height - size, maxShift, random);
    const patch = context.getImageData(x, y, size, size);

    for (let pixel = 0; pixel < patch.data.length; pixel += 4) {
      for (let channel = 0; channel < 3; channel++) {
        const index = pixel + channel;
        patch.data[index] = Math.floor(patch.data[index] / 16) * 17;
      }
    }

    context.putImageData(patch, targetX, targetY);
  }
}

// move a patch while keeping it inside the canvas
function shiftPosition(position, maxPosition, maxShift, random) {
  const shift = Math.floor(random() * (2 * maxShift + 1)) - maxShift;
  return Math.max(0, Math.min(maxPosition, position + shift));
}
