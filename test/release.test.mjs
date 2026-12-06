import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { parseScalars, splitFrontmatter } from '../plugin/lib/frontmatter.js';
import { bundleRoot, verifyBundle } from '../tools/verify-plugin.mjs';
import { checkRelease } from '../tools/verify-release.mjs';

async function temporary(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'wishcoding-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('runtime preserves quoted descriptions, inline comments and explicit false', () => {
  const input = '\uFEFF---\r\nname: wishcoding # file name\r\ndescription: "Use when you see: #tag" # notes\r\nuser-invocable: false # explicit\r\n---\r\n# Body';
  const { frontmatter, body } = splitFrontmatter(input);
  const metadata = parseScalars(frontmatter);
  assert.equal(body, '# Body');
  assert.deepEqual(Object.fromEntries(metadata), { name: 'wishcoding', description: 'Use when you see: #tag', 'user-invocable': 'false' });
  assert.equal(parse(frontmatter)['user-invocable'], false);
  assert.throws(() => parseScalars('description: >\n  multiline'));
});

test('packaging verifies full and entry-only artifacts', async () => {
  for (const entryOnly of [false, true]) {
    const { checks } = await checkRelease({ entryOnly });
    assert.deepEqual(checks.filter(({ status }) => status === 'FAIL'), []);
    assert.ok(checks.some(({ label }) => label.startsWith('tarball bytes:')));
  }
});

test('checks catch missing files and transitively referenced assets', async (t) => {
  const work = path.join(await temporary(t), 'plugin');
  await cp(bundleRoot, work, { recursive: true });
  const manifestFile = path.join(work, 'package.json');
  const manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
  manifest.files = manifest.files.filter((name) => !['cordis.patch.yml', 'locale/*.json'].includes(name));
  await writeFile(manifestFile, JSON.stringify(manifest));
  const { checks } = await checkRelease({ source: work });
  const labels = checks.filter(({ status }) => status === 'FAIL').map(({ label }) => label.replaceAll('\\', '/'));
  for (const name of ['cordis.patch.yml', 'locale/en.json', 'locale/zh.json']) assert.ok(labels.includes('tarball bytes: ' + name));
  await rm(path.join(work, 'skills/wishcoding-devkit/references/comment-library/go.md'));
  const tree = await verifyBundle(work);
  assert.ok(tree.some(({ status, label }) => status === 'FAIL' && label.includes('go.md')));
});

test('ASAR extraction uses aligned payload offset and rejects truncation', async (t) => {
  const root = await temporary(t);
  const payload = Buffer.from([23, 129, 96, 0, 63, 150]);
  const header = Buffer.from(JSON.stringify({ files: { 'file.bin': { size: 4, offset: '2' } } }));
  const padding = (4 - header.length % 4) % 4;
  assert.ok(padding > 0);
  const prefix = Buffer.alloc(16);
  prefix.writeUInt32LE(4, 0);
  prefix.writeUInt32LE(8 + header.length + padding, 4);
  prefix.writeUInt32LE(4 + header.length + padding, 8);
  prefix.writeUInt32LE(header.length, 12);
  const archive = path.join(root, 'test.asar');
  const output = path.join(root, 'out.bin');
  const extractor = fileURLToPath(new URL('../tools/asar_extract.mjs', import.meta.url));
  await writeFile(archive, Buffer.concat([prefix, header, Buffer.alloc(padding), payload]));
  assert.equal(spawnSync(process.execPath, [extractor, archive, 'file.bin', output]).status, 0);
  assert.deepEqual(await readFile(output), payload.subarray(2));
  await writeFile(archive, Buffer.concat([prefix, header, Buffer.alloc(padding), payload.subarray(0, -1)]));
  assert.equal(spawnSync(process.execPath, [extractor, archive, 'file.bin', output]).status, 1);
});
