const jpegQualityPerStep = 0.35;

export async function compress(canvas) {
  // encode image to memory at 35% quality
  const jpeg = await new Promise((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", jpegQualityPerStep);
  });

  if (!jpeg) {
    throw new Error("ERROR: Could not encode canvas as JPEG");
  }

  const bitmap = await createImageBitmap(jpeg); // decode jpeg into drawable image
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0); // copy px to canvas
  bitmap.close();
}
