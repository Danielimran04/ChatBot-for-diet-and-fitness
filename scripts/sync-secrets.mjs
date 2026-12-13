import { spawn } from 'node:child_process';

try { process.loadEnvFile('.env'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const secrets = {};
if (process.env.API_KEY) secrets.API_KEY = process.env.API_KEY;
if (process.env.MONGODB_URI && !/localhost|127\.0\.0\.1|\[::1\]/i.test(process.env.MONGODB_URI)) secrets.MONGODB_URI = process.env.MONGODB_URI;
if (!Object.keys(secrets).length) throw new Error('No production secrets found in .env.');
const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'secret', 'bulk'], { stdio: ['pipe', 'inherit', 'inherit'] });
child.stdin.end(JSON.stringify(secrets));
child.on('exit', code => { process.exitCode = code || 0; });
child.on('error', () => { console.error('Unable to start Wrangler.'); process.exitCode = 1; });
