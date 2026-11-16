/**
 * Deterministic static export of the showcase. The tree mirrors the repository
 * (site/, lib/, examples/, docs/), so every relative import keeps working, and
 * the root index forwards to the studies.
 */
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const entry of ['site', 'lib', 'examples', 'docs', 'README.md'])
  await cp(entry, `dist/${entry}`, { recursive: true });
await writeFile('dist/index.html', '<!doctype html><meta charset="utf-8"><title>Liquid glass</title>'
  + '<meta http-equiv="refresh" content="0; url=./site/"><link rel="canonical" href="./site/"><a href="./site/">Open the studies</a>\n');
console.log('Static showcase built in dist/');
