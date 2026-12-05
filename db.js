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

// record a restore and advance its version
export async function savePhotoRecall(photoId) {
  const { rows } = await pool.query(
    `INSERT INTO photo_recalls (photo_id, restored_at, recall_version)
     VALUES ($1, now(), 1)
     ON CONFLICT (photo_id) DO UPDATE
     SET restored_at = now(),
         recall_version = photo_recalls.recall_version + 1
     RETURNING photo_id AS "photoId",
               restored_at AS "restoredAt",
               recall_version AS "recallVersion"`,
    [photoId],
  );

  return rows[0];
}

// load the saved checkpoints for years mode
export async function getYearsVisits() {
  const { rows } = await pool.query(`
    SELECT photo_id AS "photoId", visited_at AS "visitedAt", years_step AS step
    FROM photo_visits
  `);
  return rows;
}

// restart the shared years clock and roll once to undo a step
export async function saveYearsVisit(photoId, timestamp) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      [photoId],
    );

    // look for the previous decay checkpoint to see when this was last visited (if any)
    const { rows } = await client.query(
      `SELECT visited_at AS "visitedAt", years_step AS step
       FROM photo_visits WHERE photo_id = $1`,
      [photoId],
    );

    // determine what step it is now and then have a chance undo a decay step
    const now = Date.now();
    const { step } = getPhotoDecaySchedule(timestamp, "y", now, rows[0]);
    const undo = Math.random() < VISIT_UNDO_CHANCE;
    const savedStep = undo ? Math.max(0, step - 1) : step;

    // update the table with new visit info
    const result = await client.query(
      `INSERT INTO photo_visits (photo_id, visited_at, years_step)
       VALUES ($1, $2, $3)
       ON CONFLICT (photo_id) DO UPDATE
       SET visited_at = EXCLUDED.visited_at,
           years_step = EXCLUDED.years_step
       RETURNING visited_at AS "visitedAt", years_step AS step`,
      [photoId, new Date(now), savedStep],
    );

    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
