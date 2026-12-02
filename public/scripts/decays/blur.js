const blurRatioPerStep = 3 / 480;

export function blur(canvas) {
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;

  // Scale the blur to the image's long edge.
  const sigma = Math.max(width, height) * blurRatioPerStep;

  // add padding to image to avoid lightened blur edges at the border
  const padding = Math.ceil(sigma * 3);
  const padded = pad(canvas, width, height, padding);

  // clear image otherwise if blurred overlay has transparent portions then the lower sharper layers will peek throguh
  ctx.clearRect(0, 0, width, height);

  ctx.save(); // filter is none;
  ctx.filter = `blur(${sigma}px)`; // next redraw will include blur filter
  ctx.drawImage(padded, -padding, -padding); // pushes padded image back to 0,0
  ctx.restore(); // back to no filter
}

function pad(canvas, w, h, p) {
  const padded = document.createElement("canvas");
  padded.width = w + 2 * p;
  padded.height = h + 2 * p;

  const paddedCtx = padded.getContext("2d");

  // add image to ctx
  paddedCtx.drawImage(canvas, p, p);

  // extend first/last row to top/bottom
  paddedCtx.drawImage(canvas, 0, 0, w, 1, p, 0, w, p);
  paddedCtx.drawImage(canvas, 0, h, w, -1, p, p + h, w, p);

  // extend first/last col to left/right
  paddedCtx.drawImage(canvas, 0, 0, 1, h, 0, p, p, h);
  paddedCtx.drawImage(canvas, w, 0, -1, h, p + w, p, p, h);

  // extend ends to corners
  paddedCtx.drawImage(canvas, 0, 0, 1, 1, 0, 0, p, p); // top left
  paddedCtx.drawImage(canvas, w, 0, -1, 1, p + w, 0, p, p); // top right
  paddedCtx.drawImage(canvas, 0, h, 1, -1, 0, p + h, p, p); // bottom left
  paddedCtx.drawImage(canvas, w, h, -1, -1, p + w, p + h, p, p); // bottom right

  return padded;
}
