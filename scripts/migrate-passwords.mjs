import { MongoClient } from 'mongodb';
import { hashPassword } from '../worker/auth.js';

if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in your environment or .env first.');
const client = new MongoClient(process.env.MONGODB_URI);
try {
  await client.connect();
  const db = client.db(process.env.MONGODB_DB || 'fitness_db');
  const users = db.collection('users');
  let count = 0;
  for await (const user of users.find({ password: { $type: 'string' }, password_hash: { $exists: false } })) {
    await users.updateOne({ _id: user._id, password: user.password }, { $set: { password_hash: await hashPassword(user.password) }, $unset: { password: '' } });
    count++;
  }
  await users.createIndex({ username: 1 }, { unique: true });
  await db.collection('chat_history').createIndex({ username: 1, session_id: 1 }, { unique: true });
  await db.collection('sessions').createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 });
  await db.collection('rate_limits').createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 });
  console.log(`Migrated ${count} password(s) and created indexes.`);
} finally { await client.close(); }
