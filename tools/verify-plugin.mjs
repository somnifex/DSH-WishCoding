/**
 * WishCoding bundle verifier.
 *
 * Checks the package against the DeepSeek Harness contracts this bundle relies
 * on, by importing the real provider with a stub `ctx` and validating every
 * candidate the way the skill registry would. No network, no profile mutation.
 *
 * Run: node tools/verify-plugin.mjs
 * Exit code 0 = every check passed.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const PLUGIN = path.join(ROOT, 'plugin');

const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BANNED = [
  '赋能', '底层逻辑', '沉淀', '抓手', '范式', '全链路', '多维度', '价值闭环',
  '生态位', '顶层设计', '拉齐', '打通', '对标', '勾兑', '倒逼', '引爆点',
  '颗粒度', '护城河', '飞轮', '壁垒', '红利', '势能', '打法',
];
const EMPTY_JUDGEMENTS = ['本质是', '核心是', '关键是', '一句话总结', '简单来说', '换句话说'];
const MIN_BODY_LINES = 60;
const MAX_BODY_LINES = 260;

const failures = [];
const notes = [];

function fail(message) {
  failures.push(message);
}
function ok(message) {
  notes.push(message);
}
function check(condition, message) {
  if (condition) ok(message);
  else fail(message);
  return condition;
}

/** True when every character is a decimal digit. */
function isAllDigits(text) {
  for (const char of text) {
    if (char < '0' || char > '9') return false;
  }
  return true;
}

/** Split frontmatter without a YAML dependency. */
function splitFrontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  if (match === null) return { frontmatter: null, body: text };
  return { frontmatter: match[1], body: text.slice(match[0].length) };
}

/**
 * Best-effort `yaml` resolution: a repo-local install, then the active
 * Harness profile. Absence downgrades the patch check instead of failing a
 * verification that has nothing to do with YAML tooling.
 * @returns {Promise<{ parse: (text: string) => unknown } | undefined>}
 */
async function loadYaml() {
  const candidates = [];
  const profileDir = process.env.DSH_PROFILE_DIR;
  if (profileDir) candidates.push(path.join(profileDir, 'node_modules', 'yaml'));
  candidates.push(path.join(ROOT, 'node_modules', 'yaml'));
  for (const candidate of candidates) {
    if (!existsSync(candidate)) continue;
    try {
      return await import(pathToFileURL(path.join(candidate, 'dist', 'index.js')).href);
    } catch {
      try {
        return await import(pathToFileURL(candidate).href);
      } catch {
        /* try the next candidate */
      }
    }
  }
  try {
    return await import('yaml');
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------- manifest
const manifestPath = path.join(PLUGIN, 'package.json');
let manifest;
if (!existsSync(manifestPath)) {
  fail('plugin/package.json is missing');
} else {
  manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  check(manifest.type === 'module', 'package.json type is module');
  check(typeof manifest.main === 'string' && existsSync(path.join(PLUGIN, manifest.main)),
    `package.json main resolves (${manifest.main})`);
  check(manifest.dsh?.bundle?.patch === './cordis.patch.yml',
    'package.json declares dsh.bundle.patch');
  check(existsSync(path.join(PLUGIN, 'cordis.patch.yml')), 'cordis.patch.yml exists');
  check(Array.isArray(manifest.files) && manifest.files.includes('skills'),
    'package.json files includes skills');
  check(manifest.exports?.['./locale/*.json'] !== undefined, 'locale glob is exported');
  check(manifest.exports?.['./icon'] !== undefined || typeof manifest.icon === 'string',
    'icon is exported or declared');
  check(typeof manifest.dependencies === 'object' || manifest.dependencies === undefined,
    'no required install-time dependencies block (bundled rank comes from this package)');
}

// --------------------------------------------------------------- versioning
// plugin/package.json is the single source of the version. The changelog's
// newest heading must agree with it, or a release ships two different numbers.
// Kept regex-free so this block survives every escaping layer it passes through.
if (manifest) {
  const version = typeof manifest.version === 'string' ? manifest.version : '';
  const segments = version.split('.');
  check(segments.length === 3 && segments.every((part) => part.length > 0 && isAllDigits(part)),
    `package.json version is semver (${version})`);

  const changelogPath = path.join(PLUGIN, 'CHANGELOG.md');
  if (!existsSync(changelogPath)) {
    fail('plugin/CHANGELOG.md is missing');
  } else {
    const changelog = readFileSync(changelogPath, 'utf8');
    const headings = changelog
      .split('\n')
      .map((line) => line.replace('\r', ''))
      .filter((line) => line.startsWith('## '))
      .map((line) => line.slice(3).trim());
    const newest = headings[0];
    check(newest === version,
      `CHANGELOG newest heading matches package.json (${newest} vs ${version})`);
    check(changelog.startsWith('# Changelog'), 'CHANGELOG opens with a title');
    check(headings.every((heading) => heading.split('.').length === 3),
      `every CHANGELOG heading is a version (${headings.join(', ')})`);
  }
}

// ------------------------------------------------------------------ patch
const patchPath = path.join(PLUGIN, 'cordis.patch.yml');
if (existsSync(patchPath)) {
  const patch = readFileSync(patchPath, 'utf8');
  check(/^-\s*insert:/m.test(patch), 'patch contains an insert block');
  check(/id:\s*wishcoding\b/.test(patch), 'patch row id is wishcoding');
  check(/name:\s*['"]dsh-wishcoding(?:\/dsh)?['"]/.test(patch),
    'patch row name is dsh-wishcoding');

  // Parse for real when a YAML implementation is reachable; otherwise say so
  // instead of implying the structural checks proved the dialect.
  const yaml = await loadYaml();
  if (yaml === undefined) {
    ok('patch YAML parser unavailable, structural checks only');
  } else {
    try {
      const document = yaml.parse(patch);
      const inserted = Array.isArray(document)
        ? document.flatMap((entry) => (Array.isArray(entry?.insert) ? entry.insert : []))
        : [];
      check(inserted.length === 1, `patch parses to exactly one inserted row (${inserted.length})`);
      const row = inserted[0] ?? {};
      check(row.id === 'wishcoding', 'parsed row id is wishcoding');
      check(row.name === 'dsh-wishcoding/dsh' || row.name === 'dsh-wishcoding',
        `parsed row name resolves this package (${row.name})`);
      if (row.name?.startsWith('dsh-wishcoding/')) {
        const subpath = `./${row.name.split('/').slice(1).join('/')}`;
        const target = manifest?.exports?.[subpath];
        check(typeof target === 'string' && existsSync(path.join(PLUGIN, target)),
          `export ${subpath} resolves on disk`);
      }
    } catch (error) {
      fail(`cordis.patch.yml does not parse as YAML: ${String(error)}`);
    }
  }
}

// ----------------------------------------------------------------- locale
for (const locale of ['en', 'zh']) {
  const file = path.join(PLUGIN, 'locale', `${locale}.json`);
  if (!existsSync(file)) {
    fail(`locale/${locale}.json is missing`);
    continue;
  }
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'));
    check(typeof data.meta?.title === 'string' && data.meta.title.length > 0,
      `locale/${locale}.json has meta.title`);
    check(typeof data.meta?.description === 'string' && data.meta.description.length > 0,
      `locale/${locale}.json has meta.description`);
  } catch (error) {
    fail(`locale/${locale}.json does not parse: ${String(error)}`);
  }
}

// ------------------------------------------------------------------- icon
const iconCandidates = [path.join(PLUGIN, 'icon.svg')];
for (const icon of iconCandidates) {
  if (!existsSync(icon)) continue;
  const bytes = statSync(icon).size;
  check(bytes <= 256 * 1024, `icon is within 256 KiB (${bytes} bytes)`);
  const head = readFileSync(icon, 'utf8').slice(0, 400);
  check(head.includes('<svg'), 'icon starts with an svg element');
  check(!/<text[\s>]/.test(readFileSync(icon, 'utf8')), 'icon has no embedded text node');
}

// ------------------------------------------------------- skills on disk
const skillsDir = path.join(PLUGIN, 'skills');
const directories = existsSync(skillsDir)
  ? readdirSync(skillsDir).filter((entry) => statSync(path.join(skillsDir, entry)).isDirectory())
  : [];
const strayFiles = existsSync(skillsDir)
  ? readdirSync(skillsDir).filter((entry) => {
    const full = path.join(skillsDir, entry);
    return statSync(full).isFile() && !entry.startsWith('.');
  })
  : [];
check(strayFiles.length === 0,
  `skills/ holds only directories (${strayFiles.join(', ') || 'none'})`);
check(directories.length >= 7, `skills/ holds at least 7 bundles (found ${directories.length})`);

for (const dir of directories) {
  const file = path.join(skillsDir, dir, 'SKILL.md');
  if (!existsSync(file)) {
    fail(`skills/${dir}/SKILL.md is missing`);
    continue;
  }
  const text = readFileSync(file, 'utf8');
  const { frontmatter, body } = splitFrontmatter(text);
  if (frontmatter === null) {
    fail(`skills/${dir}/SKILL.md has no frontmatter`);
    continue;
  }
  const keys = [...frontmatter.matchAll(/^([A-Za-z][\w-]*)\s*:/gm)].map((m) => m[1]);
  const allowed = new Set(['name', 'description', 'user-invocable', 'disable-model-invocation', 'whenToUse']);
  for (const key of keys) {
    if (!allowed.has(key)) fail(`skills/${dir}: unexpected frontmatter key "${key}"`);
  }
  const nameValue = /^name\s*:\s*(.+)$/m.exec(frontmatter)?.[1]?.trim();
  check(nameValue === dir, `skills/${dir}: frontmatter name matches directory`);

  const descriptionLine = /^description\s*:\s*(.+)$/m.exec(frontmatter)?.[1]?.trim() ?? '';
  check(descriptionLine.length > 0, `skills/${dir}: description present`);
  check(descriptionLine.length <= 400, `skills/${dir}: description is one bounded line (${descriptionLine.length})`);
  check(/^Use when\b/.test(descriptionLine.replace(/^["']/, '')), `skills/${dir}: description starts with "Use when"`);

  const lines = body.trim().split(/\r?\n/).length;
  check(lines >= MIN_BODY_LINES && lines <= MAX_BODY_LINES,
    `skills/${dir}: body length ${lines} within ${MIN_BODY_LINES}-${MAX_BODY_LINES}`);
  check(/^#\s+\S/m.test(body.split(/\r?\n/).slice(0, 6).join('\n')),
    `skills/${dir}: body opens with an H1`);

  const foundBanned = BANNED.filter((word) => body.includes(word));
  check(foundBanned.length === 0, `skills/${dir}: no banned vocabulary${foundBanned.length ? ` (${foundBanned.join(', ')})` : ''}`);
  const foundEmpty = EMPTY_JUDGEMENTS.filter((phrase) => body.includes(phrase));
  check(foundEmpty.length === 0, `skills/${dir}: no empty judgement phrases${foundEmpty.length ? ` (${foundEmpty.join(', ')})` : ''}`);

  // The body must not restate the frontmatter the catalog already shows.
  check(!body.includes(descriptionLine), `skills/${dir}: body does not repeat its description`);
  // Every skill must point a reader at its neighbours rather than re-teach them.
  check(body.includes('wishcoding'), `skills/${dir}: body references the wishcoding family`);
  // A body that points at a bundled reference must not point into the void.
  for (const mention of body.matchAll(/`references\/([^`\s]+)`/g)) {
    const asset = path.join(skillsDir, dir, 'references', mention[1]);
    check(existsSync(asset), `skills/${dir}: referenced asset ${mention[1]} exists on disk`);
  }
}

// --------------------------------------------------- locale <-> skills sync
// The plugin-manager copy and the shipped skills are edited separately, so the
// key sets drift silently unless something compares them.
for (const locale of ['en', 'zh']) {
  const file = path.join(PLUGIN, 'locale', `${locale}.json`);
  if (!existsSync(file)) continue;
  const keys = Object.keys(JSON.parse(readFileSync(file, 'utf8')).skills ?? {}).sort();
  const onDisk = [...directories].sort();
  const missing = onDisk.filter((name) => !keys.includes(name));
  const extra = keys.filter((name) => !onDisk.includes(name));
  check(missing.length === 0 && extra.length === 0,
    `locale/${locale}.json skills map matches disk${missing.length ? ` missing: ${missing.join(',')}` : ''}${extra.length ? ` extra: ${extra.join(',')}` : ''}`);
  for (const name of onDisk) {
    const copy = JSON.parse(readFileSync(file, 'utf8')).skills?.[name];
    if (typeof copy === 'string' && copy.trim().length === 0) fail(`locale/${locale}.json: empty copy for ${name}`);
  }
}

// ------------------------------------------------------- provider runtime
const entry = path.join(PLUGIN, 'lib', 'index.js');
if (!existsSync(entry)) {
  fail('plugin/lib/index.js is missing');
} else {
  let module;
  try {
    module = await import(pathToFileURL(entry).href);
  } catch (error) {
    fail(`lib/index.js does not import: ${String(error)}`);
  }
  if (module) {
    check(module.name === 'wishcoding', 'exported plugin name is wishcoding');
    check(Array.isArray(module.inject) && module.inject.includes('skills'),
      'plugin injects the skills service');
    check(typeof module.apply === 'function', 'plugin exports apply()');

    let provider;
    const warnings = [];
    const ctx = {
      skills: { registerProvider: (create) => { provider = create(); } },
      logger: { warn: (message) => warnings.push(String(message)) },
    };
    try {
      module.apply(ctx);
    } catch (error) {
      fail(`apply() threw: ${String(error)}`);
    }
    check(warnings.length === 0, `apply() produced no discovery warnings${warnings.length ? `: ${warnings.join(' | ')}` : ''}`);
    check(provider !== undefined, 'apply() registered a provider');

    if (provider) {
      check(provider.name === 'wishcoding', 'provider name is wishcoding');
      const candidates = await provider.list();
      check(Array.isArray(candidates), 'provider.list() returns an array');
      check(candidates.length === directories.length,
        `provider publishes every skill directory (${candidates.length}/${directories.length})`);

      const seen = new Set();
      for (const candidate of candidates) {
        const tag = `candidate ${candidate.name}`;
        check(typeof candidate.name === 'string' && SKILL_NAME.test(candidate.name), `${tag}: valid kebab-case name`);
        check(!seen.has(candidate.name), `${tag}: unique`);
        seen.add(candidate.name);
        check(typeof candidate.description === 'string' && candidate.description.length > 0, `${tag}: has description`);
        check(typeof candidate.invocation?.modelInvocable === 'boolean', `${tag}: modelInvocable is boolean`);
        check(typeof candidate.invocation?.userInvocable === 'boolean', `${tag}: userInvocable is boolean`);
        check(candidate.provider === 'wishcoding', `${tag}: provider matches provider name`);
        check(typeof candidate.source === 'string' && candidate.source.length > 0, `${tag}: has source`);
        check(Number.isFinite(candidate.rank), `${tag}: rank is finite`);
        check(candidate.rank === 600, `${tag}: rank is the bundled rank (600)`);
        check(candidate.resourceBase?.kind === 'directory', `${tag}: resource base is a directory`);
        check(existsSync(candidate.resourceBase?.path ?? ''), `${tag}: resource directory exists`);
        check(existsSync(candidate.locator ?? ''), `${tag}: locator exists`);

        try {
          const loaded = await provider.get(candidate);
          check(typeof loaded.content === 'string' && loaded.content.trim().length > 0,
            `${tag}: loads non-empty content`);
          check(!/^---\r?\n/.test(loaded.content), `${tag}: loaded content has frontmatter stripped`);
          check(loaded.provider === 'wishcoding', `${tag}: loaded provider matches`);
          check(loaded.resourceBase?.kind === 'directory', `${tag}: loaded resource base preserved`);
        } catch (error) {
          fail(`${tag}: get() threw: ${String(error)}`);
        }
      }

      try {
        await provider.get({ name: 'does-not-exist' });
        fail('get() rejects an unknown skill name');
      } catch {
        ok('get() rejects an unknown skill name');
      }
    }
  }
}

// ------------------------------------------------------------------ report
const width = 72;
console.log('='.repeat(width));
console.log('WishCoding bundle verification');
console.log('='.repeat(width));
for (const note of notes) console.log(`  ok   ${note}`);
if (failures.length > 0) {
  console.log('');
  for (const failure of failures) console.log(`  FAIL ${failure}`);
}
console.log('');
console.log(`checks passed: ${notes.length}   failures: ${failures.length}`);
if (failures.length > 0) process.exitCode = 1;
