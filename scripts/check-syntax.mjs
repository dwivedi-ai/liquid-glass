/** Parse every shipped and tooling module. Syntax only; types are `npm run typecheck`. */
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
const roots = ['lib', 'chat', 'studies', 'scripts', 'tests', '.'];
const files = roots.flatMap(root => readdirSync(root, { recursive: root !== '.', withFileTypes: true })
  .filter(entry => entry.isFile() && /\.(m?js)$/.test(entry.name)
    && !`${entry.parentPath}/`.includes('node_modules') && !`${entry.parentPath}/`.startsWith('dist'))
  .map(entry => path.join(entry.parentPath, entry.name)))
  // app.js belongs to the retired landing page; it is kept, but no longer checked or built.
  .filter(file => file !== 'app.js');
for (const file of files) execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
console.log(`Syntax OK: ${files.length} modules`);
