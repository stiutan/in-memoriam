import {
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

const storage = new S3Client({
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  region: process.env.AWS_REGION,
  forcePathStyle: true,
});

const bucket = process.env.PHOTO_BUCKET;

// send uploaded bytes to the bucket of original photos
export async function saveOriginal(filePath, bytes, contentType, abortSignal) {
  await storage.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: filePath,
      Body: bytes,
      ContentType: contentType,
    }),
    { abortSignal },
  );
}

// bring bytes back as node buffer for renderer to open
export async function readOriginal(filePath, abortSignal) {
  const { Body } = await storage.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: filePath,
    }),
    { abortSignal },
  );

  return Buffer.from(await Body.transformToByteArray());
}

// The render cache is optional. A miss or storage outage can fall back to rendering.
export async function readRenderedPhoto(key) {
  if (!bucket) return null;

  try {
    return await readOriginal(key, AbortSignal.timeout(2500));
  } catch (error) {
    if (error.name !== "NoSuchKey" && error.$metadata?.httpStatusCode !== 404) {
      console.warn("Could not read cached photo", error.name);
    }
    return null;
  }
}

export async function saveRenderedPhoto(key, png) {
  if (!bucket) return;

  try {
    await saveOriginal(key, png, "image/png", AbortSignal.timeout(4500));
  } catch (error) {
    console.warn("Could not cache rendered photo", error.name);
  }
}

// remove an original from the bucket
export async function deleteOriginal(filePath) {
  await storage.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: filePath,
    }),
  );
}
