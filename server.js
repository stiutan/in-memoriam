import express from "express";
import http from "node:http";
import {
  images as photosFromBundle,
  withPhotoTimestamp,
} from "./public/scripts/images.js";
import { getPhotoDecaySchedule } from "./public/scripts/decays/decay-clock.js";
import { getDecayedPhoto } from "./render-photo.js";
import {
  checkPhotoExists,
  getPhotos,
  getPhotoById,
  getPhotoRecall,
  insertPhoto,
  savePhotoRecall,
  saveYearsVisit,
  getDecayCheckpoints,
} from "./db.js";
import { deleteOriginal, saveOriginal } from "./photo-storage.js";
import {
  hasIsoDateFormat,
  isValidCalendarDate,
} from "./public/scripts/helpers.js";
import {
  MAX_DECAY_STEPS,
  MAX_PHOTO_EDGE,
} from "./public/scripts/decays/constants.js";
import { Server } from "socket.io";
import { randomUUID } from "node:crypto";
import { loadImage } from "@napi-rs/canvas";
import multer from "multer";

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use("/", express.static("public"));

// grab num steps by image
app.get("/decay-steps", async (req, res) => {
  const rate = req.query.rate ?? "y";
  if (rate !== "s" && rate !== "y") {
    res.status(400).send("rate must be s or y");
    return;
  }

  let nextStepInMs = null;

  const [photosFromDb, checkpoints] = await Promise.all([
    getPhotos(),
    getDecayCheckpoints(),
  ]);
  const photos = [...photosFromBundle, ...photosFromDb.map(withPhotoTimestamp)];

  const checkpointsById = new Map(checkpoints.map((c) => [c.photoId, c]));
  const now = Date.now();

  const steps = photos.map(({ id, timestamp }) => {
    const checkpoint = checkpointsById.get(id);
    const visit =
      rate === "y" && checkpoint?.visitedAt ? checkpoint : undefined; // only years gets synced restorations

    const { step, nextStepInMs: delay } = getPhotoDecaySchedule(
      timestamp,
      rate,
      now,
      visit,
    );
    if (delay !== null) {
      nextStepInMs = Math.min(nextStepInMs ?? Infinity, delay);
    }

    return {
      id,
      step,
      recallVersion: checkpoint?.recallVersion ?? 0,
      restoredAt: checkpoint?.restoredAt ?? null,
      useDatamosh: checkpoint?.useDatamosh ?? false,
    };
  });

  res.json({ steps, nextStepInMs });
});

// grab photos from postgres
app.get("/photos", async (req, res) => {
  res.json(await getPhotos());
});

// trim optional upload text and store empty values as null
function textOrNull(value) {
  return typeof value === "string" ? value.trim() || null : null;
}

const uploadPhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

// upload photo to bucket and insert to table, or send errors
app.post("/photos", uploadPhoto.single("photo"), async (req, res) => {
  const { caption, location, date } = req.body ?? {};
  const file = req.file;

  if (!file) {
    return res.status(400).json({ error: "Choose a photo." });
  }

  if (!hasIsoDateFormat(date)) {
    return res.status(400).json({ error: "Enter a complete date." });
  }

  if (!isValidCalendarDate(date)) {
    return res.status(400).json({ error: "Enter a valid date." });
  }

  const image = await loadImage(file.buffer).catch(() => null);
  if (!image) {
    return res.status(400).json({ error: "This photo could not be opened." });
  }

  const id = randomUUID();
  const filePath = `originals/${id}`;

  try {
    await saveOriginal(filePath, file.buffer, file.mimetype);
  } catch (error) {
    console.error("Could not save photo to storage", error);
    return res.status(502).json({ error: "Photo storage is unavailable. Try again." });
  }

  let photo;

  try {
    photo = await insertPhoto({
      id,
      filePath,
      date,
      caption: textOrNull(caption),
      location: textOrNull(location),
      width: image.width,
      height: image.height,
    });
  } catch (insertError) {
    try {
      // ensure upload to bucket worked, otherwise delete from table
      if (!(await checkPhotoExists(id))) {
        await deleteOriginal(filePath);
      }
    } catch (cleanupError) {
      console.error(
        "Could not verify or clean up upload",
        filePath,
        cleanupError,
      );
    }

    console.error("Could not save photo details", insertError);
    return res.status(503).json({ error: "Could not save the photo details. Try again." });
  }

  res.status(201).json(photo);
}, (error, _req, res, next) => {
  if (!(error instanceof multer.MulterError)) return next(error);

  if (error.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ error: "Choose a photo smaller than 10 MB." });
  }

  return res.status(400).json({ error: "Could not read the photo upload." });
});

const renderEdges = new Map([
  ["thumbnail", MAX_PHOTO_EDGE],
  ["focus", 960],
]);

// find a photo in the bundled or uploaded catalog
async function findArchivePhoto(id) {
  const bundled = photosFromBundle.find((photo) => photo.id === id);
  return bundled ?? (await getPhotoById(id)); // check bundle, then check db
}

// serves a url for the image src -- different clients will fetch the image from here so we only have to call/render once
app.get("/photos/:id/decayedPhoto", async (req, res) => {
  const { id } = req.params;

  const photo = await findArchivePhoto(id);
  if (!photo) return res.sendStatus(404);

  const rawStep = req.query.step ?? "0";
  const step = Number(rawStep);
  if (
    typeof rawStep !== "string" ||
    !/^\d+$/.test(rawStep) ||
    step > MAX_DECAY_STEPS
  ) {
    return res.sendStatus(400);
  }

  const size = req.query.size ?? "thumbnail";
  const maxEdge = renderEdges.get(size);
  if (maxEdge === undefined) {
    return res.sendStatus(400);
  }

  const rawRecallVersion = req.query.recallVersion ?? "0";
  const recallVersion = Number(rawRecallVersion);
  if (
    typeof rawRecallVersion !== "string" ||
    !/^\d+$/.test(rawRecallVersion) ||
    !Number.isSafeInteger(recallVersion)
  ) {
    return res.sendStatus(400);
  }

  const recall = recallVersion > 0 ? await getPhotoRecall(id, recallVersion) : null;
  if (recallVersion > 0 && !recall) return res.sendStatus(404);

  const mobileCompression = req.query.compression === "mobile";
  const background = req.query.priority === "background";
  const png = await getDecayedPhoto(photo, step, maxEdge, recall, mobileCompression, background);
  res.type("png").send(png);
});

// call to log a visit for a photo id
app.post("/photos/:id/visit", async (req, res) => {
  const photo = await findArchivePhoto(req.params.id);
  if (!photo) return res.sendStatus(404);

  const { timestamp } = withPhotoTimestamp(photo);
  const visit = await saveYearsVisit(photo.id, timestamp);
  io.emit("yearsvisit", { photoId: photo.id }); // inform client that a visit was made with years rate
  res.json(visit);
});

// call to log a memory jogged for a photo id
app.post("/photos/:id/recall", async (req, res) => {
  const photo = await findArchivePhoto(req.params.id);
  if (!photo) return res.sendStatus(404);

  const recall = await savePhotoRecall(photo.id);
  io.emit("photorecall", recall);
  res.json(recall);
});

const port = Number(process.env.PORT || 8002);
server.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
