import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extract } from 'tar';
import { bundleRoot, expectedSkills, report, verifyBundle } from './verify-plugin.mjs';

// npm scripts supply the CLI path. The direct invocation uses PATH.
function npm(args, cwd) {
  const options = { cwd, encoding: 'utf8', windowsHide: true };
  if (process.env.npm_execpath) return execFileSync(process.execPath, [process.env.npm_execpath, ...args], options);
  if (process.platform === 'win32') {
    // Keep paths in cwd. The arguments used below are fixed npm options.
    return execFileSync('cmd.exe', ['/d', '/c', 'npm.cmd', ...args], options);
  }
  return execFileSync('npm', args, options);
}

async function makeEntryBundle(source, target) {
  await mkdir(path.join(target, 'skills'), { recursive: true });
  await mkdir(path.join(target, 'locale'), { recursive: true });
  for (const name of ['README.md', 'LICENSE', 'CHANGELOG.md', 'package.json', 'cordis.patch.yml', 'icon.svg', 'lib']) {
    await cp(path.join(source, name), path.join(target, name), { recursive: true });
  }
  await cp(path.join(source, 'skills/wishcoding'), path.join(target, 'skills/wishcoding'), { recursive: true });
  for (const language of ['zh', 'en']) {
    const relative = 'locale/' + language + '.json';
    const data = JSON.parse(await readFile(path.join(source, relative), 'utf8'));
    data.skills = { wishcoding: data.skills.wishcoding };
    await writeFile(path.join(target, relative), JSON.stringify(data, null, 2) + '\n');
  }
}

async function listFiles(root) {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).map((entry) =>
    path.relative(root, path.join(entry.parentPath, entry.name))).sort();
}

export async function checkRelease({ source = bundleRoot, entryOnly = false, destination }) {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'wishcoding-release-'));
  try {
    const expected = expectedSkills(entryOnly);
    const packageDir = entryOnly ? path.join(temp, 'entry') : source;
    if (entryOnly) await makeEntryBundle(source, packageDir);
    const checks = await verifyBundle(packageDir, expected);
    if (checks.some((item) => item.status === 'FAIL')) return { checks };
    const packedDir = path.join(temp, 'packed');
    const unpackedDir = path.join(temp, 'unpacked');
    await mkdir(packedDir);
    await mkdir(unpackedDir);
    const [metadata] = JSON.parse(npm(['pack', '--ignore-scripts', '--json', '--pack-destination', '../packed'],
      entryOnly ? packageDir : await copyForPacking(packageDir, temp)));
    const archive = path.join(packedDir, metadata.filename);
    await extract({ file: archive, cwd: unpackedDir, strict: true, filter: (_, entry) => entry.type === 'File' || entry.type === 'Directory' });
    const unpacked = path.join(unpackedDir, 'package');
    const shippedChecks = await verifyBundle(unpacked, expected);
    checks.push(...shippedChecks.map(({ status, label }) => ({ status, label: 'tarball: ' + label })));
    const required = ['README.md', 'LICENSE', 'CHANGELOG.md', 'package.json', 'icon.svg', 'cordis.patch.yml',
      ...await listFiles(path.join(packageDir, 'lib')).then((files) => files.map((file) => path.join('lib', file))),
      ...await listFiles(path.join(packageDir, 'skills')).then((files) => files.map((file) => path.join('skills', file))),
      ...await listFiles(path.join(packageDir, 'locale')).then((files) => files.map((file) => path.join('locale', file))),
    ];
    const packed = new Set(await listFiles(unpacked));
    for (const file of required) {
      const same = packed.delete(file) && (await readFile(path.join(packageDir, file))).equals(await readFile(path.join(unpacked, file)));
      checks.push({ status: same ? 'PASS' : 'FAIL', label: 'tarball bytes: ' + file });
    }
    for (const file of packed) checks.push({ status: 'FAIL', label: 'unexpected tarball file: ' + file });
    if (!destination || checks.some((item) => item.status === 'FAIL')) return { checks };
    await mkdir(destination, { recursive: true });
    const filename = entryOnly ? metadata.filename.replace(/\.tgz$/, '-entry.tgz') : metadata.filename;
    const output = path.join(destination, filename);
    await cp(archive, output);
    return { checks, output };
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

async function copyForPacking(source, temp) {
  const work = path.join(temp, 'bundle');
  await cp(source, work, { recursive: true });
  return work;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const entryOnly = args.includes('--entry-only');
  const paths = args.filter((arg) => arg !== '--entry-only');
  if (paths.length > 1 || paths.some((arg) => arg.startsWith('--'))) {
    console.error('用法：npm run check:package -- [输出目录] [--entry-only]');
    process.exitCode = 2;
  } else {
    try {
      const destination = path.resolve(paths[0] ?? fileURLToPath(new URL('../dist/', import.meta.url)));
      const { checks, output } = await checkRelease({ entryOnly, destination });
      report(checks);
      if (output) console.log(output);
    } catch (error) {
      report([{ status: 'FAIL', label: error.message }]);
    }
  }
}
