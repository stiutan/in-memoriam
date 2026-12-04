const METADATA_READ_LIMIT = 512 * 1024;
const textDecoder = new TextDecoder();
const xmpHeader = "http://ns.adobe.com/xap/1.0/\0";

function text(view, offset, length) {
  if (offset + length > view.byteLength) throw new RangeError("Metadata extends past its block.");
  return textDecoder.decode(new Uint8Array(view.buffer, view.byteOffset + offset, length));
}

async function* metadataBlocks(file, view) {
  if (view.byteLength < 12) return;

  if (view.getUint16(0) === 0xffd8) {
    for (let offset = 2; offset + 4 <= view.byteLength;) {
      if (view.getUint8(offset++) !== 0xff) return;
      while (offset < view.byteLength && view.getUint8(offset) === 0xff) offset++;
      if (offset + 3 > view.byteLength) return;
      const marker = view.getUint8(offset++);
      if (marker === 0xda || marker === 0xd9) return;
      const length = view.getUint16(offset);
      if (length < 2 || offset + length > view.byteLength) return;
      if (marker === 0xe1) {
        const block = new DataView(view.buffer, offset + 2, length - 2);
        if (block.byteLength >= 6 && text(block, 0, 6) === "Exif\0\0") {
          yield { kind: "exif", block };
        } else if (block.byteLength >= xmpHeader.length && text(block, 0, xmpHeader.length) === xmpHeader) {
          yield { kind: "xmp", block, offset: xmpHeader.length };
        }
      }
      offset += length;
    }
    return;
  }

  const isPng = view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a;
  const isWebp = text(view, 0, 4) === "RIFF" && text(view, 8, 4) === "WEBP";
  if (!isPng && !isWebp) return;

  // PNG chunks include a CRC. WebP chunks are padded to an even length.
  async function readRange(offset, length) {
    if (offset + length <= view.byteLength) {
      return new DataView(view.buffer, offset, length);
    }
    return new DataView(await file.slice(offset, offset + length).arrayBuffer());
  }

  // Read only the chunk headers while skipping image data.
  let offset = isPng ? 8 : 12;
  for (let count = 0; count < 2048 && offset + 8 <= file.size; count++) {
    const header = await readRange(offset, 8);
    const length = header.getUint32(isPng ? 0 : 4, isWebp);
    const kind = text(header, isPng ? 4 : 0, 4);
    const next = offset + 8 + length + (isPng ? 4 : length % 2);
    if (kind === "IEND" || next > file.size) return;
    if (length <= METADATA_READ_LIMIT && (kind === "eXIf" || kind === "EXIF" || kind === "XMP ")) {
      yield {
        kind: kind === "XMP " ? "xmp" : "exif",
        block: await readRange(offset + 8, length),
      };
    }
    offset = next;
  }
}

function captureDate(value) {
  const date = value.trim().slice(0, 10).replaceAll(":", "-");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  const timestamp = Date.parse(date);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().startsWith(date) ? date : "";
}

function readExifDate(block) {
  const header = block.byteLength >= 6 && text(block, 0, 6) === "Exif\0\0" ? 6 : 0;
  const view = new DataView(block.buffer, block.byteOffset + header, block.byteLength - header);
  const byteOrder = view.getUint16(0);
  const littleEndian = byteOrder === 0x4949;
  const uint16 = (offset) => view.getUint16(offset, littleEndian);
  const uint32 = (offset) => view.getUint32(offset, littleEndian);
  if ((!littleEndian && byteOrder !== 0x4d4d) || uint16(2) !== 42) return "";

  function findTag(directory, tag) {
    if (!directory) return;
    const count = uint16(directory);
    for (let index = 0; index < count; index++) {
      const entry = directory + 2 + index * 12;
      if (uint16(entry) === tag) return entry;
    }
  }

  const exifPointer = findTag(uint32(4), 0x8769);
  if (exifPointer === undefined) return "";
  const originalDate = findTag(uint32(exifPointer + 8), 0x9003);
  if (originalDate === undefined || uint16(originalDate + 2) !== 2 ||
      uint32(originalDate + 4) < 10) return "";

  return captureDate(text(view, uint32(originalDate + 8), 10));
}

function readXmp(block, offset = 0) {
  const xml = new DOMParser().parseFromString(text(block, offset, block.byteLength - offset), "application/xml");
  const descriptions = xml.getElementsByTagNameNS("http://www.w3.org/1999/02/22-rdf-syntax-ns#", "Description");
  function value(namespace, name) {
    for (const description of descriptions) {
      const field = description.getAttributeNS(namespace, name) ??
        description.getElementsByTagNameNS(namespace, name)[0]?.textContent;
      if (field?.trim()) return field.trim();
    }
    return "";
  }

  const photoshop = "http://ns.adobe.com/photoshop/1.0/";
  const iptc = "http://iptc.org/std/Iptc4xmpCore/1.0/xmlns/";
  const placeName = value(iptc, "Location") || value(photoshop, "City") ||
    value(photoshop, "State") || value(photoshop, "Country");
  return {
    date: captureDate(value("http://ns.adobe.com/exif/1.0/", "DateTimeOriginal")) ||
      captureDate(value(photoshop, "DateCreated")),
    location: placeName ? [placeName, value(iptc, "CountryCode")].filter(Boolean).join(", ") : "",
  };
}

export async function readPhotoMetadata(file) {
  const header = new DataView(await file.slice(0, METADATA_READ_LIMIT).arrayBuffer());
  let exifDate = "";
  let xmp = {};

  for await (const { kind, block, offset } of metadataBlocks(file, header)) {
    try {
      if (kind === "exif") exifDate ||= readExifDate(block);
      else xmp = readXmp(block, offset);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }

  return { date: exifDate || xmp.date || "", location: xmp.location || "" };
}
