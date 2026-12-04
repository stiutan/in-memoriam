const compressionPerStep = 0.75;

export async function compress(canvas, compression = compressionPerStep) {
  const quality = Math.max(0, 1 - compression);

  // encode image to memory at 25% quality
  const jpeg = await new Promise((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", quality);
  });

  if (!jpeg) {
    throw new Error("ERROR: Could not encode canvas as JPEG");
  }

  const bitmap = await createImageBitmap(jpeg); // decode jpeg into drawable image
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0); // copy px to canvas
  bitmap.close();
}
