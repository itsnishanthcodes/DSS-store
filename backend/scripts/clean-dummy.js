const { Pool } = require('pg');
require('dotenv').config({ path: 'backend/.env' });

function parsePostgresUrl(url) {
  const match = url.match(/^postgresql:\/\/([^:]+):(.*)@([^:/]+):(\d+)\/(.+)$/);
  if (!match) throw new Error('Invalid DATABASE_URL format');
  return {
    user: decodeURIComponent(match[1]),
    password: decodeURIComponent(match[2]),
    host: match[3],
    port: parseInt(match[4], 10),
    database: match[5],
  };
}

const config = parsePostgresUrl(process.env.DATABASE_URL);
const pool = new Pool({
  host: config.host,
  port: config.port,
  database: config.database,
  user: config.user,
  password: config.password,
  ssl: { rejectUnauthorized: false },
});

async function clean() {
  console.log('Connecting to Supabase PG to clear dummy seeded products...');
  const res = await pool.query(`DELETE FROM products WHERE handle IN ('db-signature-heavyweight-oversized-tee', 'tactical-6-pocket-baggy-cargo-pants', 'dual-essential-tee-bundle-pack-of-2') RETURNING title, handle;`);
  console.log('Deleted seeded products:', res.rows);
  const remaining = await pool.query(`SELECT id, title, handle, tags FROM products;`);
  console.log('Remaining products in Postgres:', remaining.rows);
  await pool.end();
}

clean().catch(console.error);
