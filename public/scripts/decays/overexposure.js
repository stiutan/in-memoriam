// standard sRGB solution "curved rule":
// srgbValue = 1.055 * linearLight ** (1 /2.4) - 0.055
// reference: lin_sRGB / gam_sRGB in https://www.w3.org/TR/css-color-4/#color-conversion-code
const darkEncodingMultiplier = 12.92; // multiplier for sRGB to save very dark shades
const curveOffset = 0.055;
const curveScale = 1.055;
const decodeExponent = 2.4;

// convert color channel to linear light
function srgbToLinear(srgb) {
  // map 0...255 color values to 0...1
  const normalized = srgb / 255;

  // colors this level or darker will follow "straight rule";
  if (normalized <= 0.04045) {
    return normalized / darkEncodingMultiplier;
  }

  // we're doing the opposite of the ff standard sRGB solution "curved rule":
  // srgbValue = 1.055 * linearLight ** (1 /2.4) - 0.055
  return ((normalized + curveOffset) / curveScale) ** decodeExponent;
}

// convert linear light to color channel
function linearToSrgb(linear) {
  let normalized;

  if (linear <= 0.0031308) {
    normalized = linear * darkEncodingMultiplier;
  } else {
    normalized = curveScale * linear ** (1 / decodeExponent) - curveOffset;
  }

  return Math.round(normalized * 255);
}

function applyExposure(linear, stops) {
  const gain = 2 ** stops;
  return Math.min(1, linear * gain);
}

function buildExposureTable(stops) {
  const table = new Uint8ClampedArray(256); // clamp to 0...255

  for (let srgb = 0; srgb < table.length; srgb++) {
    const linear = srgbToLinear(srgb);
    const exposed = applyExposure(linear, stops);
    table[srgb] = linearToSrgb(exposed);
  }

  return table;
}

function overexposePixels(src, table) {
  const output = src.slice(); // make a copy of pixel array

  for (let i = 0; i < src.length; i += 4) {
    output[i] = table[src[i]]; // r
    output[i + 1] = table[src[i + 1]]; // g
    output[i + 2] = table[src[i + 2]]; // b
    // do not touch alpha
  }

  return output;
}

const exposureStopsPerStep = 0.3;
const exposureTables = new Map();

export function expose(canvas, stops = exposureStopsPerStep) {
  let table = exposureTables.get(stops);

  if (!table) {
    table = buildExposureTable(stops);
    exposureTables.set(stops, table);
  }

  const ctx = canvas.getContext("2d");
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);

  pixels.data.set(overexposePixels(pixels.data, table));
  ctx.putImageData(pixels, 0, 0);
}
