/** Deterministic static export. Library sources remain independently reusable. */
import { mkdir, cp, rm } from 'node:fs/promises';
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const file of ['index.html', 'chat', 'studies', 'examples', 'lib', 'assets', 'docs', 'README.md'])
  await cp(file, `dist/${file}`, { recursive: true });
console.log('Static showcase built in dist/');
