import { readFile } from 'node:fs/promises';
import { neon } from '@neondatabase/serverless';

try { process.loadEnvFile('.env'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL (Neon connection string) in .env first.');

const sql = neon(process.env.DATABASE_URL);
const schema = (await readFile('backend/database/schema.sql', 'utf8')).replace(/^--.*$/gm, '');
// Neon's HTTP driver runs one statement per query.
const statements = schema.split(';').map(s => s.trim()).filter(Boolean);
await sql.transaction(statements.map(statement => sql.query(statement)));
console.log(`Database ready (${statements.length} statements).`);
