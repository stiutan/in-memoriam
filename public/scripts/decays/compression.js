const compressionPerStep = 0.8;

export function getCompressionSettings(canvas, compression, mobile = false) {
  const amount = Math.min(1, Math.max(0, compression));
  // Encode fewer pixels so JPEG blocks stay visible when the photo is displayed small.
  const shrink = 1 + (mobile ? 4 : 2.5) * amount;
  return {
    width: Math.max(1, Math.round(canvas.width / shrink)),
    height: Math.max(1, Math.round(canvas.height / shrink)),
    quality: Math.max(0.01, 1 - amount),
  };
}

export async function compress(canvas, compression = compressionPerStep, mobile = false) {
  const { width, height, quality } = getCompressionSettings(canvas, compression, mobile);
  const reduced = document.createElement("canvas");
  reduced.width = width;
  reduced.height = height;
  reduced.getContext("2d").drawImage(canvas, 0, 0, width, height);

  const jpeg = await new Promise((resolve) => {
    reduced.toBlob(resolve, "image/jpeg", quality);
  });

  if (!jpeg) {
    throw new Error("ERROR: Could not encode canvas as JPEG");
  }

  const bitmap = await createImageBitmap(jpeg); // decode jpeg into drawable image
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
}
