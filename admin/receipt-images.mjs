import jpeg from "jpeg-js";
import { decode, convertIndexedToRgb } from "fast-png";

function decodeImage(bytes, png) {
  if (!png) return { ...jpeg.decode(bytes, { useTArray: true, maxResolutionInMP: 16, maxMemoryUsageInMB: 84 }), channels: 4, depth: 8 };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(16) * view.getUint32(20) > 16_000_000) throw new Error("Image exceeds pixel budget");
  const image = decode(bytes);
  if (image.palette) return { ...image, data: convertIndexedToRgb(image), channels: image.palette[0].length, depth: 8 };
  return image;
}

function resize(image, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const rgba = new Uint8Array(width * height * 4);
  const { data, depth, channels } = image;
  const divisor = (2 ** depth - 1) / 255;
  const grayscale = channels < 3;
  const alphaChannel = channels === 2 || channels === 4;
  for (let y = 0; y < height; y++) {
    const sourceRow = Math.min(image.height - 1, Math.floor((y + .5) / scale)) * image.width;
    for (let x = 0; x < width; x++) {
      const sourceX = Math.min(image.width - 1, Math.floor((x + .5) / scale));
      const source = (sourceRow + sourceX) * channels;
      const dest = (y * width + x) * 4;
      const alpha = alphaChannel ? data[source + channels - 1] / divisor / 255 : 1;
      for (let channel = 0; channel < 3; channel++) {
        const packedIndex = sourceX * depth;
        const packed = (data[Math.floor(sourceRow / image.width) * Math.ceil(image.width * depth / 8) + (packedIndex >> 3)] >> (8 - depth - (packedIndex & 7))) & (2 ** depth - 1);
        const color = (depth < 8 ? packed : data[source + (grayscale ? 0 : channel)]) / divisor;
        rgba[dest + channel] = Math.round(color * alpha + 255 * (1 - alpha));
      }
      rgba[dest + 3] = 255;
    }
  }
  return { data: rgba, width, height };
}

export async function receiptImage(pdf, bucket, key, maxSide, maxBytes) {
  if (!key) return null;
  const file = await bucket.get(key);
  if (!file || file.size > 5 * 1024 * 1024) return null;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const png = key.endsWith(".png");
  try {
    if (!png && bytes.length <= maxBytes) return await pdf.embedJpg(bytes);
    const pixels = decodeImage(bytes, png);
    let image = jpeg.encode(resize(pixels, maxSide), 78).data;
    if (image.length > maxBytes) image = jpeg.encode(resize(pixels, maxSide * .65), 68).data;
    if (image.length > maxBytes) throw new Error("Image exceeds PDF size budget");
    return await pdf.embedJpg(image);
  } catch {
    return null;
  }
}
