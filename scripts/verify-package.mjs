/**
 * Pack the library and prove the tarball works in a consumer that has nothing
 * else: every JavaScript export imports under Node without browser globals,
 * every CSS export resolves to a file, and the type fixtures in tests/types/
 * compile against the INSTALLED package (not the repository sources).
 * Nothing is published; the tarball and the consumer live in a temp directory.
 */
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(await readFile(path.join(repo, 'package.json'), 'utf8'));
const work = await mkdtemp(path.join(os.tmpdir(), 'liquid-consumer-'));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });
try {
  const packed = JSON.parse(run(npm, ['pack', '--json', '--pack-destination', work], repo))[0];
  const shipped = packed.files.map(file => file.path);
  for (const required of ['lib/surface.js', 'lib/surface.d.ts', 'lib/glass.js', 'lib/index.d.ts', 'lib/optics.d.ts',
    'docs/licenses/liqui-design-MIT.txt', 'README.md']) {
    if (!shipped.includes(required)) throw new Error(`Tarball is missing ${required}`);
  }
  const consumer = path.join(work, 'consumer');
  await cp(path.join(repo, 'tests', 'types'), path.join(consumer, 'types'), { recursive: true });
  await writeFile(path.join(consumer, 'package.json'), JSON.stringify({ name: 'liquid-consumer', private: true, type: 'module' }));
  run(npm, ['install', '--no-audit', '--no-fund', '--ignore-scripts', path.join(work, packed.filename)], consumer);

  const probe = path.join(consumer, 'probe.mjs');
  const entries = Object.entries(manifest.exports);
  await writeFile(probe, `
    import { existsSync } from 'node:fs';
    import { fileURLToPath } from 'node:url';
    const report = [];
    for (const [subpath, target] of ${JSON.stringify(entries)}) {
      const specifier = '${manifest.name}' + subpath.slice(1);
      const file = fileURLToPath(import.meta.resolve(specifier));
      if (!existsSync(file)) throw new Error(specifier + ' resolves to a missing file');
      if (typeof target === 'object') {
        const module = await import(specifier);
        if (!Object.keys(module).length) throw new Error(specifier + ' has no exports');
        report.push(specifier + ' → ' + Object.keys(module).sort().join(', '));
      } else report.push(specifier + ' → ' + file.split('node_modules/').pop());
    }
    console.log(report.join('\\n'));
  `);
  console.log(run(process.execPath, [probe], consumer).trim());

  const tsc = path.join(repo, 'node_modules', 'typescript', 'bin', 'tsc');
  run(process.execPath, [tsc, '-p', path.join(consumer, 'types')], consumer);
  const fixtures = (await readdir(path.join(consumer, 'types'))).filter(name => name.endsWith('.ts')).length;
  console.log(`\n✓ ${packed.filename} (${Math.round(packed.size / 1024)} kB, ${shipped.length} files) installs into a clean consumer;`
    + ` ${entries.length} exports resolve; ${fixtures} type fixtures compile against the installed package.`);
} finally {
  await rm(work, { recursive: true, force: true });
}
