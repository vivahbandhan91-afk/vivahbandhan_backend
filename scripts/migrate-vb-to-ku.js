const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

function loadEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnv(path.resolve(__dirname, '..', '.env'));

  const useSsl = process.env.DB_SSL === 'true';
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USERNAME || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE || 'vivah_bandhan_db',
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  });

  try {
    const [existingUsers] = await conn.query(
      'SELECT userId FROM users',
    );
    const allIds = new Set(existingUsers.map((r) => r.userId));
    const vbUsers = existingUsers
      .map((r) => r.userId)
      .filter((id) => typeof id === 'string' && id.startsWith('VB'));

    if (vbUsers.length === 0) {
      console.log('No users with VB prefix found. Nothing to migrate.');
      return;
    }

    const mapping = new Map();
    for (const oldId of vbUsers) {
      let candidate = `KU${oldId.slice(2)}`;
      while (allIds.has(candidate)) {
        const digits = Math.floor(100000 + Math.random() * 900000);
        candidate = `KU${digits}`;
      }
      allIds.add(candidate);
      mapping.set(oldId, candidate);
    }

    console.log(`Migrating ${mapping.size} user(s) from VB* to KU*...`);

    await conn.beginTransaction();

    // Check which tables exist in the current database
    const [tableRows] = await conn.query(
      'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()',
    );
    const existingTables = new Set(tableRows.map((r) => r.TABLE_NAME));

    const updateColumn = async (table, column) => {
      if (!existingTables.has(table)) return 0;
      let totalAffected = 0;
      for (const [oldId, newId] of mapping.entries()) {
        const [res] = await conn.query(
          `UPDATE \`${table}\` SET \`${column}\` = ? WHERE \`${column}\` = ?`,
          [newId, oldId],
        );
        totalAffected += res.affectedRows || 0;
      }
      return totalAffected;
    };

    // 1. Update primary table (vendor_ratings.userId cascades automatically via FK)
    const usersUpdated = await updateColumn('users', 'userId');
    console.log(`users.userId updated: ${usersUpdated}`);

    // 2. Update referencing tables
    const targets = [
      ['chat_messages', 'senderUserId'],
      ['chat_messages', 'receiverUserId'],
      ['user_interests', 'senderUserId'],
      ['user_interests', 'receiverUserId'],
      ['user_notifications', 'userId'],
      ['user_notifications', 'actorUserId'],
      ['user_subscriptions', 'userId'],
      ['user_contact_views', 'viewerUserId'],
      ['user_contact_views', 'viewedUserId'],
      ['vendor_enquiries', 'userId'],
    ];

    for (const [table, col] of targets) {
      const count = await updateColumn(table, col);
      console.log(`${table}.${col} updated: ${count}`);
    }

    // 3. Update profile_status_VB... referenceId in user_notifications if present
    if (existingTables.has('user_notifications')) {
      let refUpdated = 0;
      for (const [oldId, newId] of mapping.entries()) {
        const [res] = await conn.query(
          `UPDATE \`user_notifications\` SET \`referenceId\` = REPLACE(\`referenceId\`, ?, ?) WHERE \`referenceId\` LIKE ?`,
          [oldId, newId, `%${oldId}%`],
        );
        refUpdated += res.affectedRows || 0;
      }
      console.log(`user_notifications.referenceId updated: ${refUpdated}`);
    }

    await conn.commit();
    console.log('Migration committed successfully!');
  } catch (err) {
    await conn.rollback();
    console.error('Migration failed, rolled back:', err.message);
    process.exitCode = 1;
  } finally {
    await conn.end();
  }
}

main();
