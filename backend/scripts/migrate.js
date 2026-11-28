const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// 1. Load environment variables from backend/.env or .env
function loadEnv() {
  const envPaths = [
    path.join(__dirname, '../.env'),
    path.join(__dirname, '../../.env'),
    path.join(process.cwd(), '.env'),
    path.join(process.cwd(), 'backend/.env'),
  ];

  for (const envPath of envPaths) {
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      content.split(/\r?\n/).forEach((line) => {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
          const idx = trimmed.indexOf('=');
          const key = trimmed.substring(0, idx).trim();
          const val = trimmed.substring(idx + 1).trim().replace(/^["']|["']$/g, '');
          if (!process.env[key]) {
            process.env[key] = val;
          }
        }
      });
      break;
    }
  }
}

loadEnv();

// 2. Parse PostgreSQL Connection URI (handling raw special characters in passwords)
function parsePostgresUrl(connStr) {
  const regex = /^(?:postgres|postgresql):\/\/([^:]+):(.*)@([^:/]+)(?::(\d+))?\/([^?]+)(?:\?.*)?$/;
  const match = connStr.match(regex);
  if (match) {
    const [, user, password, host, port, database] = match;
    return {
      user,
      password,
      host,
      port: port ? parseInt(port, 10) : 5432,
      database,
    };
  }
  const parsed = new URL(connStr);
  return {
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    host: parsed.hostname,
    port: parsed.port ? parseInt(parsed.port, 10) : 5432,
    database: parsed.pathname.replace(/^\//, ''),
  };
}

async function migrate() {
  const connStr = process.env.DATABASE_DIRECT_URL || process.env.DATABASE_URL;

  if (!connStr || connStr.includes('sample-project')) {
    console.error('❌ Error: DATABASE_URL or DATABASE_DIRECT_URL not found in .env');
    process.exit(1);
  }

  const schemaPath = path.join(__dirname, '../supabase/schema.sql');
  const migrationsDir = path.join(__dirname, '../supabase/migrations');

  const poolConfig = parsePostgresUrl(connStr);
  console.log(`🔌 Connecting to Supabase PostgreSQL (${poolConfig.host}:${poolConfig.port}/${poolConfig.database})...`);

  const pool = new Pool({
    ...poolConfig,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 10000,
  });

  try {
    const timeTest = await pool.query('SELECT NOW() as now, current_database() as db');
    console.log(`✅ Connected to "${timeTest.rows[0].db}" at ${timeTest.rows[0].now}`);

    // Create applied migrations tracking table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS _applied_migrations (
        name VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // 1. Run base schema
    if (fs.existsSync(schemaPath)) {
      const sql = fs.readFileSync(schemaPath, 'utf8');
      console.log(`📜 Ensuring base schema from: ${path.basename(schemaPath)}...`);
      await pool.query(sql);
    }

    // 2. Discover and run versioned migrations in migrations directory
    if (fs.existsSync(migrationsDir)) {
      const files = fs
        .readdirSync(migrationsDir)
        .filter((f) => f.endsWith('.sql'))
        .sort();

      for (const file of files) {
        const check = await pool.query('SELECT 1 FROM _applied_migrations WHERE name = $1', [file]);
        if (check.rows.length === 0) {
          console.log(`⚡ Running pending migration: ${file}...`);
          const migrationSql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');

          await pool.query('BEGIN');
          try {
            await pool.query(migrationSql);
            await pool.query('INSERT INTO _applied_migrations (name) VALUES ($1)', [file]);
            await pool.query('COMMIT');
            console.log(`   ✅ Migration ${file} applied successfully.`);
          } catch (migErr) {
            await pool.query('ROLLBACK');
            throw new Error(`Failed to execute ${file}: ${migErr.message}`);
          }
        } else {
          console.log(`   ⏭️ Migration ${file} already applied.`);
        }
      }
    }

    // 3. Verify created tables and record counts
    const tableRes = await pool.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name NOT LIKE '\\_%' ORDER BY table_name ASC"
    );
    console.log('\n📊 Active Public Tables in Database:');
    for (const row of tableRes.rows) {
      const countRes = await pool.query(`SELECT count(*) FROM "${row.table_name}"`);
      console.log(`   - ${row.table_name}: ${countRes.rows[0].count} records`);
    }

    console.log('\n✨ Database migrations are up to date and verified!');
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

migrate();
