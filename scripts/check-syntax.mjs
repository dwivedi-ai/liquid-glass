/** Parse every shipped and tooling module. Syntax only; types are `npm run typecheck`. */
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
const roots = ['lib', 'site', 'examples', 'scripts', 'tests'];
const files = roots.flatMap(root => readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && /\.(m?js)$/.test(entry.name)
    && !`${entry.parentPath}/`.includes('node_modules') && !`${entry.parentPath}/`.startsWith('dist'))
  .map(entry => path.join(entry.parentPath, entry.name)))
  // The retired landing page script is kept as a legacy fixture, not checked or built.
  .filter(file => file !== path.join('tests', 'legacy', 'fixtures', 'app.js'));
for (const file of files) execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
console.log(`Syntax OK: ${files.length} modules`);
