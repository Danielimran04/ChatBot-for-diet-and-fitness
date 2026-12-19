import { mkdir, rm, cp, readFile, writeFile } from 'node:fs/promises';

// Copies the public frontend files into frontend/dist/ (the folder Vercel serves).
// Run from the project root: `npm run build`.
// .env and everything in backend/ never enter frontend/dist/, so they can never be downloaded by visitors.
await rm('frontend/dist', { recursive: true, force: true });
await mkdir('frontend/dist', { recursive: true });
for (const folder of ['css', 'js', 'images']) await cp(`frontend/${folder}`, `frontend/dist/${folder}`, { recursive: true });
// Pages go to the top of frontend/dist/ so /login serves login.html (vercel.json: cleanUrls).
for (const page of ['index', 'login', 'signup', 'chat']) {
  await writeFile(`frontend/dist/${page}.html`, await readFile(`frontend/pages/${page}.html`, 'utf8'));
}
console.log('Built frontend assets in frontend/dist/');
