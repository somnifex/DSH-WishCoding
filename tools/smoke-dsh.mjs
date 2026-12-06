import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout } from 'node:timers/promises';
import { expectedSkills } from './verify-plugin.mjs';

const [runtime, bundle, work, mode] = process.argv.slice(2);
const entryOnly = mode === '--entry-only';
const expected = [...expectedSkills(entryOnly)].sort();
const moduleUrl = (name) => pathToFileURL(path.join(runtime, '@deepseek-ai', name, 'lib', 'index.js')).href;
const [{ Context }, { SkillRegistry }, filesystem] = await Promise.all([
  import(moduleUrl('cordis')), import(moduleUrl('dsh-skill')), import(moduleUrl('dsh-skill-filesystem')),
]);

async function checkCatalog(ctx, names) {
  for (let retry = 0; retry < 100; retry++) {
    if (ctx.skills) {
      const catalog = (await ctx.skills.list({})).map(({ name }) => name).sort();
      if (JSON.stringify(catalog) === JSON.stringify(names)) return;
    }
    await setTimeout(20);
  }
  assert.deepEqual((await ctx.skills?.list({}))?.map(({ name }) => name).sort(), names);
}

function diskConfig(customSkillDirs = []) {
  return { watch: false, includeDefaultRoots: customSkillDirs.length === 0, customSkillDirs,
    dshHome: path.join(work, 'empty-dsh'), agentsHome: path.join(work, 'empty-agents') };
}

const fromPackage = new Context();
fromPackage.plugin(SkillRegistry);
const { default: manifest } = await import(pathToFileURL(path.join(bundle, 'package.json')), { with: { type: 'json' } });
const plugin = await import(pathToFileURL(path.join(bundle, manifest.exports['./dsh'])));
fromPackage.plugin(plugin);
await checkCatalog(fromPackage, expected);
for (const name of expected) {
  const skill = await fromPackage.skills.get(name);
  assert.ok(skill.content.startsWith('# '));
  assert.ok(skill.invocation.userInvocable && skill.invocation.modelInvocable);
}
const root = path.join(work, 'example');
const override = path.join(root, '.dsh', 'skills', 'wishcoding');
await mkdir(override, { recursive: true });
await writeFile(path.join(override, 'SKILL.md'), '---\nname: wishcoding\ndescription: Override from project\n---\n# Override\n');
fromPackage.plugin(filesystem, diskConfig());
for (let retry = 0; retry < 100; retry++) {
  if ((await fromPackage.skills.get('wishcoding', { cwd: root })).source === 'project-dsh') break;
  await setTimeout(20);
}
assert.equal((await fromPackage.skills.get('wishcoding', { cwd: root })).source, 'project-dsh');
console.log('PASS DSH bundle registry, invocation policies and project override (' + expected.length + ')');

const fromDirectory = new Context();
fromDirectory.plugin(SkillRegistry);
fromDirectory.plugin(filesystem, diskConfig([path.join(bundle, 'skills')]));
await checkCatalog(fromDirectory, expected);
const skill = await fromDirectory.skills.get('wishcoding');
assert.ok((await readFile(path.join(skill.resourceBase.path, 'references/change-note.md'), 'utf8')).includes('A01'));
console.log('PASS DSH filesystem registry and referenced asset (' + expected.length + ')');
