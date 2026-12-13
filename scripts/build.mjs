import { mkdir, rm, cp, readFile, writeFile } from 'node:fs/promises';

// Copy only public files; .env and backend source never enter the asset directory.
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('static', 'dist/static', { recursive: true });
for (const page of ['index', 'login', 'signup', 'chat']) {
  const html = await readFile(`templates/${page}.html`, 'utf8');
  await writeFile(`dist/${page}.html`, html);
}
console.log('Built frontend assets in dist/');
