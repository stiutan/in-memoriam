const amountPerStep = 3;

export function blur(canvas, amount = amountPerStep) {
  const { width, height } = canvas;

  // determine how far to look for each pixel to blur
  const radius = Math.round(
    ((amount * Math.max(width, height)) / 480) * Math.sqrt(3),
  );

  if (radius === 0) return;

  const ctx = canvas.getContext("2d");
  const pixels = ctx.getImageData(0, 0, width, height); // copy full canvas as pixel data
  const boxBlur = createBoxBlur(pixels.data, width, height);

  boxBlur(radius, pixels.data);
  ctx.putImageData(pixels, 0, 0);
}

/**
 * box blur
 * - build table of running color totals from current pixels
 * - for each output pixel, use four corners of table to get total color of surrounding square & get ave
 * - write result back to same pixel array
 */
function createBoxBlur(source, width, height) {
  // pad table with zero-filled row/col on top/left, multiplied by 4 for rgba slots
  const stride = (width + 1) * 4;
  const sums = new Float64Array(stride * (height + 1));

  // build running sums table from top elft source pixels
  for (let y = 0; y < height; y++) {
    let r = 0;
    let g = 0;
    let b = 0;
    let a = 0;

    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4; // convert x/y coords to rgba index
      const opacity = source[i + 3];

      // give opaque px more weight
      r += source[i] * opacity;
      g += source[i + 1] * opacity;
      b += source[i + 2] * opacity;
      a += opacity;

      const above = y * stride + (x + 1) * 4; // x+1 skips the extra left col
      const cell = above + stride;

      // add this row's totals to the rows above it
      sums[cell] = sums[above] + r;
      sums[cell + 1] = sums[above + 1] + g;
      sums[cell + 2] = sums[above + 2] + b;
      sums[cell + 3] = sums[above + 3] + a;
    }
  }

  // return a func that uses saved sums table
  return function blur(radius, target) {
    for (let y = 0; y < height; y++) {
      // clip ave square to img
      const top = Math.max(0, y - radius);
      const bottom = Math.min(height, y + radius + 1); // +1 bc "bottom" is exclusive

      for (let x = 0; x < width; x++) {
        const left = Math.max(0, x - radius);
        const right = Math.min(width, x + radius + 1);
        const topLeft = top * stride + left * 4;
        const topRight = top * stride + right * 4;
        const bottomLeft = bottom * stride + left * 4;
        const bottomRight = bottom * stride + right * 4;

        // get bottom right minus top left -- sums table is running total from top left
        // topleft = A; topright = A + B; bottomleft = A + C; bottom right = A + B + C + D --> we're tryna get D
        const alpha =
          sums[bottomRight + 3] -
          sums[bottomLeft + 3] -
          sums[topRight + 3] +
          sums[topLeft + 3];

        const i = (y * width + x) * 4; // 4 for rgba slots

        for (let channel = 0; channel < 3; channel++) {
          const color =
            sums[bottomRight + channel] -
            sums[bottomLeft + channel] -
            sums[topRight + channel] +
            sums[topLeft + channel];

          // if square is transparent, return 0
          target[i + channel] = alpha ? color / alpha : 0;
        }

        // alpha = ave opacity across all px in square
        target[i + 3] = alpha / ((right - left) * (bottom - top));
      }
    }
  };
}

/**
 * deprecated gaussian blur code
 * - keeping in case i want to re-use later
 */

// export function blur(canvas) {
//   const ctx = canvas.getContext("2d");
//   const { width, height } = canvas;

//   // scale the blur to the image's long edge
//   const sigma = Math.max(width, height) * blurPerStep;

//   // add padding to image to avoid lightened blur edges at the border
//   const padding = Math.ceil(sigma * 3);
//   const padded = pad(canvas, width, height, padding);

//   // clear image otherwise if blurred overlay has transparent portions then the lower sharper layers will peek throguh
//   ctx.clearRect(0, 0, width, height);

//   ctx.save(); // filter is none;
//   ctx.filter = `blur(${sigma}px)`; // next redraw will include blur filter
//   ctx.drawImage(padded, -padding, -padding); // pushes padded image back to 0,0
//   ctx.restore(); // back to no filter
// }

// function pad(canvas, w, h, p) {
//   const padded = document.createElement("canvas");
//   padded.width = w + 2 * p;
//   padded.height = h + 2 * p;

//   const paddedCtx = padded.getContext("2d");

//   // add image to ctx
//   paddedCtx.drawImage(canvas, p, p);

//   // extend first/last row to top/bottom
//   paddedCtx.drawImage(canvas, 0, 0, w, 1, p, 0, w, p);
//   paddedCtx.drawImage(canvas, 0, h, w, -1, p, p + h, w, p);

//   // extend first/last col to left/right
//   paddedCtx.drawImage(canvas, 0, 0, 1, h, 0, p, p, h);
//   paddedCtx.drawImage(canvas, w, 0, -1, h, p + w, p, p, h);

//   // extend ends to corners
//   paddedCtx.drawImage(canvas, 0, 0, 1, 1, 0, 0, p, p); // top left
//   paddedCtx.drawImage(canvas, w, 0, -1, 1, p + w, 0, p, p); // top right
//   paddedCtx.drawImage(canvas, 0, h, 1, -1, 0, p + h, p, p); // bottom left
//   paddedCtx.drawImage(canvas, w, h, -1, -1, p + w, p + h, p, p); // bottom right

//   return padded;
// }

// function pad(canvas, w, h, p) {
//   const padded = document.createElement("canvas");
//   padded.width = w + 2 * p;
//   padded.height = h + 2 * p;

//   const paddedCtx = padded.getContext("2d");

//   // add image to ctx
//   paddedCtx.drawImage(canvas, p, p);

//   // extend first/last row to top/bottom
//   paddedCtx.drawImage(canvas, 0, 0, w, 1, p, 0, w, p);
//   paddedCtx.drawImage(canvas, 0, h, w, -1, p, p + h, w, p);

//   // extend first/last col to left/right
//   paddedCtx.drawImage(canvas, 0, 0, 1, h, 0, p, p, h);
//   paddedCtx.drawImage(canvas, w, 0, -1, h, p + w, p, p, h);

//   // extend ends to corners
//   paddedCtx.drawImage(canvas, 0, 0, 1, 1, 0, 0, p, p); // top left
//   paddedCtx.drawImage(canvas, w, 0, -1, 1, p + w, 0, p, p); // top right
//   paddedCtx.drawImage(canvas, 0, h, 1, -1, 0, p + h, p, p); // bottom left
//   paddedCtx.drawImage(canvas, w, h, -1, -1, p + w, p + h, p, p); // bottom right

//   return padded;
// }
