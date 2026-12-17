// Creates or updates a local Super Admin user in sabkaworld_db (role_id = 1).
// Usage: node scripts/create-dev-admin.js admin@sabka.local Admin@12345
require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function main() {
  const email = process.argv[2] || 'admin@sabka.local';
  const password = process.argv[3] || ' ';

  const host = process.env.DB_HOST || '127.0.0.1';
  const useSsl = process.env.DB_SSL === 'true';
  const isLocalHost = host === '127.0.0.1' || host === 'localhost';
  const allowPublicKeyRetrieval =
    process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL !== undefined
      ? process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true'
      : !useSsl && isLocalHost;

  const conn = await mysql.createConnection({
    host,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE || process.env.DB_NAME || 'sabkaworld_db',
    ...(useSsl
      ? { ssl: { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' } }
      : {}),
    allowPublicKeyRetrieval,
  });

  const hash = await bcrypt.hash(password, 10);
  const [rows] = await conn.query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
  if (rows.length > 0) {
    await conn.execute(
      "UPDATE users SET password = ?, status = 'active', role_id = 1, updated_at = NOW() WHERE id = ?",
      [hash, rows[0].id],
    );
    console.log(`Updated Super Admin: ${email} (id=${rows[0].id})`);
  } else {
    const [res] = await conn.execute(
      `INSERT INTO users (name, country_code, mobile, email, password, status, role_id, created_at, updated_at)
       VALUES ('SABKA Local Admin', '+91', '9999999999', ?, ?, 'active', 1, NOW(), NOW())`,
      [email, hash],
    );
    console.log(`Created Super Admin: ${email} (id=${res.insertId})`);
  }

  await conn.end();
}

main().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});
