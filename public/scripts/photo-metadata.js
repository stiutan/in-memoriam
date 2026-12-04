export async function readPhotoMetadata(file) {
  const { load } = await import("./vendor/exifreader.js");
  let tags;

  try {
    tags = await load(file, {
      expanded: true,
      includeOffsets: true,
      length: "auto",
      includeTags: {
        exif: ["DateTimeOriginal"],
        xmp: [
          "DateTimeOriginal",
          "DateCreated",
          "Location",
          "City",
          "State",
          "Country",
          "CountryCode",
        ],
        iptc: [
          "Date Created",
          "Sub-location",
          "City",
          "Province/State",
          "Country/Primary Location Name",
          "Country/Primary Location Code",
        ],
      },
    });
  } catch {
    return { date: "", location: "" };
  }

  const { exif, xmp, iptc } = tags;
  const date =
    captureDate(tagText(exif?.DateTimeOriginal)) ||
    captureDate(tagText(xmp?.DateTimeOriginal)) ||
    captureDate(tagText(xmp?.DateCreated)) ||
    captureDate(tagText(iptc?.["Date Created"]));
  const placeName =
    tagText(xmp?.Location) ||
    tagText(iptc?.["Sub-location"]) ||
    tagText(xmp?.City) ||
    tagText(iptc?.City) ||
    tagText(xmp?.State) ||
    tagText(iptc?.["Province/State"]) ||
    tagText(xmp?.Country) ||
    tagText(iptc?.["Country/Primary Location Name"]);
  const countryCode =
    tagText(xmp?.CountryCode) ||
    tagText(iptc?.["Country/Primary Location Code"]);

  return {
    date,
    location: placeName ? [placeName, countryCode].filter(Boolean).join(", ") : "",
  };
}

function tagText(tag) {
  return typeof tag?.description === "string" ? tag.description.trim() : "";
}

function captureDate(value) {
  const date = value.slice(0, 10).replaceAll(":", "-");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";

  const timestamp = Date.parse(date);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date
    ? date
    : "";
}
