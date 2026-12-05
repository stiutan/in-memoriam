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
    "SELECT id, file_path FROM photos WHERE id = $1",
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
