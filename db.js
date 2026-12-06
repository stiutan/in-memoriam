import { getPhotoDecaySchedule } from "./public/scripts/decays/decay-clock.js";
import { VISIT_UNDO_CHANCE } from "./public/scripts/decays/constants.js";

import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function getPhotos() {
  const { rows } = await pool.query(`
    SELECT id, file_path, caption, location, date::text AS date, width, height
    FROM photos
    ORDER BY date
    `);

  return rows;
}

export async function getPhotoById(id) {
  const uuidFormat =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const hasUuidFormat = uuidFormat.test(id);
  if (!hasUuidFormat) return null;

  const { rows } = await pool.query(
    "SELECT id, file_path, date::text AS date FROM photos WHERE id = $1",
    [id],
  );

  return rows[0] ?? null;
}

export async function insertPhoto({
  id,
  filePath,
  caption,
  location,
  date,
  width,
  height,
}) {
  const { rows } = await pool.query(
    `INSERT INTO photos (id, file_path, caption, location, date, width, height)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, file_path, caption, location, date::text AS date, width, height`,
    [id, filePath, caption, location, date, width, height],
  );

  return rows[0];
}

// check whether the photo was saved
export async function checkPhotoExists(id) {
  const { rowCount } = await pool.query("SELECT 1 FROM photos WHERE id = $1", [
    id,
  ]);

  return rowCount > 0;
}

// run related writes in one transaction while holding a lock per photo
// to avoid collisions (mult. ppl editing at the same time)
async function withPhotoTransactionLock(photoId, work) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    // turn photo id into a number postgres can use as a lock key
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      [photoId],
    );

    const result = await work(client);

    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// record a "jog my memory" action and advance its version
export function savePhotoRecall(photoId) {
  return withPhotoTransactionLock(photoId, async (client) => {
    const useDatamosh = Math.random() < 0.5;
    // add record of recall to table
    const { rows } = await client.query(
      `INSERT INTO photo_recalls (photo_id, restored_at, recall_version, use_datamosh)
       VALUES ($1, clock_timestamp(), 1, $2)
       ON CONFLICT (photo_id) DO UPDATE
       SET restored_at = EXCLUDED.restored_at,
           recall_version = photo_recalls.recall_version + 1,
           use_datamosh = EXCLUDED.use_datamosh
       RETURNING photo_id AS "photoId",
                 restored_at AS "restoredAt",
                 recall_version AS "recallVersion",
                 use_datamosh AS "useDatamosh"`,
      [photoId, useDatamosh],
    );
    const recall = rows[0];

    // then ensure that we also log this as a visit
    await client.query(
      `INSERT INTO photo_visits (photo_id, visited_at, step)
       VALUES ($1, $2, 0)
       ON CONFLICT (photo_id) DO UPDATE
       SET visited_at = EXCLUDED.visited_at, step = 0`,
      [photoId, recall.restoredAt],
    );

    return recall;
  });
}

// read the visit clock and recall version together
export async function getDecayCheckpoints() {
  const { rows } = await pool.query(`
    SELECT COALESCE(v.photo_id, r.photo_id) AS "photoId",
           v.visited_at AS "visitedAt",
           v.step,
           r.restored_at AS "restoredAt",
           COALESCE(r.recall_version, 0) AS "recallVersion",
           COALESCE(r.use_datamosh, false) AS "useDatamosh"
    FROM photo_visits v
    FULL OUTER JOIN photo_recalls r ON v.photo_id = r.photo_id
  `);
  return rows;
}

// read the saved render choice for the requested recall
export async function getPhotoRecall(photoId, recallVersion) {
  const { rows } = await pool.query(
    `SELECT recall_version AS "recallVersion", use_datamosh AS "useDatamosh"
     FROM photo_recalls WHERE photo_id = $1 AND recall_version = $2::bigint`,
    [photoId, recallVersion],
  );
  return rows[0] ?? null;
}

// restart the "last seen" visit checkpoint and roll once to undo a step
export function saveYearsVisit(photoId, timestamp) {
  return withPhotoTransactionLock(photoId, async (client) => {
    // look for the previous decay checkpoint to see when this was last visited (if any)
    const { rows } = await client.query(
      `SELECT visited_at AS "visitedAt", step
       FROM photo_visits WHERE photo_id = $1`,
      [photoId],
    );

    // determine what step it is now and then have a chance undo a decay step
    const now = Date.now();
    const { step } = getPhotoDecaySchedule(timestamp, "y", now, rows[0]);
    const undo = Math.random() < VISIT_UNDO_CHANCE;
    const savedStep = undo ? Math.max(0, step - 1) : step;

    // update the visits table
    const result = await client.query(
      `INSERT INTO photo_visits (photo_id, visited_at, step)
       VALUES ($1, $2, $3)
       ON CONFLICT (photo_id) DO UPDATE
       SET visited_at = EXCLUDED.visited_at,
           step = EXCLUDED.step
       RETURNING visited_at AS "visitedAt", step`,
      [photoId, new Date(now), savedStep],
    );

    return { ...result.rows[0], previousStep: step };
  });
}
