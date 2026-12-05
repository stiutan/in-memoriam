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
export async function saveOriginal(filePath, bytes, contentType) {
  await storage.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: filePath,
      Body: bytes,
      ContentType: contentType,
    }),
  );
}

// bring bytes back as node buffer for renderer to open
export async function readOriginal(filePath) {
  const { Body } = await storage.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: filePath,
    }),
  );

  return Buffer.from(await Body.transformToByteArray());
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
