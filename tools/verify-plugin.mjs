import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { parseScalars, splitFrontmatter } from '../plugin/lib/frontmatter.js';

export const bundleRoot = fileURLToPath(new URL('../plugin/', import.meta.url));
const officialSkills = [
  'wishcoding', 'wishcoding-align', 'wishcoding-arch', 'wishcoding-build',
  'wishcoding-devkit', 'wishcoding-handoff', 'wishcoding-prove', 'wishcoding-review',
];
const allowedKeys = new Set(['name', 'description', 'user-invocable', 'disable-model-invocation', 'whenToUse']);
const kebabCase = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const semver = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const emptyPhrases = ['赋能', '底层逻辑', '沉淀', '抓手', '范式', '全链路', '多维度', '价值闭环',
  '生态位', '顶层设计', '拉齐', '打通', '对标', '勾兑', '倒逼', '引爆点', '颗粒度', '护城河',
  '飞轮', '壁垒', '红利', '势能', '打法', '本质是', '核心是', '关键是',
  '一句话总结', '简单来说', '换句话说'];

export function expectedSkills(entryOnly) {
  return entryOnly ? ['wishcoding'] : officialSkills;
}

export async function verifyBundle(root, expected = officialSkills) {
  const checks = [];
  const check = (condition, label) => checks.push({ status: condition ? 'PASS' : 'FAIL', label });
  const read = async (file) => readFile(path.join(root, file), 'utf8');
  const attempt = async (label, run) => {
    try {
      await run();
    } catch (error) {
      check(false, label + ' — ' + error.message);
    }
  };
  let manifest;
  await attempt('manifest', async () => {
    manifest = JSON.parse(await read('package.json'));
    check(manifest.name === 'dsh-wishcoding' && manifest.type === 'module', 'package name and module type');
    check(semver.test(manifest.version), 'manifest version');
    check(manifest.main === 'lib/index.js', 'manifest entry');
    check(manifest.dsh?.bundle?.patch === './cordis.patch.yml', 'manifest patch');
    check(['dependencies', 'optionalDependencies', 'peerDependencies'].every((key) =>
      Object.keys(manifest[key] ?? {}).length === 0), 'zero runtime dependencies');
    const targets = {
      '.': './lib/index.js', './dsh': './lib/index.js', './icon': './icon.svg',
      './cordis.patch.yml': './cordis.patch.yml', './locale/*.json': './locale/*.json',
    };
    for (const [name, target] of Object.entries(targets)) {
      check(manifest.exports?.[name] === target, 'package export ' + name);
    }
  });
  await attempt('README and license', async () => {
    for (const file of ['README.md', 'LICENSE']) check(!!(await read(file)).trim(), file);
  });
  await attempt('changelog', async () => {
    const changelog = await read('CHANGELOG.md');
    const versions = [...changelog.matchAll(/^## (.+)$/gm)].map((match) => match[1].trim());
    check(changelog.startsWith('# Changelog') && versions[0] === manifest?.version &&
      versions.every((version) => semver.test(version)), 'version agrees with CHANGELOG');
  });
  await attempt('Cordis patch', async () => {
    const patch = parse(await read('cordis.patch.yml'));
    const insert = patch?.[0]?.insert;
    check(Array.isArray(patch) && patch.length === 1 && insert?.length === 1 &&
      insert[0]?.id === 'wishcoding' && insert[0]?.name === manifest?.name + '/dsh', 'Cordis patch YAML and provider row');
  });
  await attempt('icon', async () => {
    const icon = await read('icon.svg');
    check(Buffer.byteLength(icon) <= 256 * 1024 && /<svg\b/.test(icon.slice(0, 400)) &&
      !/<text[\s>]/.test(icon), 'SVG icon');
  });
  const sameNames = (names) => JSON.stringify([...names].sort()) === JSON.stringify([...expected].sort());
  for (const locale of ['zh', 'en']) {
    await attempt('locale/' + locale, async () => {
      const { meta, skills } = JSON.parse(await read('locale/' + locale + '.json'));
      const nonempty = (value) => typeof value === 'string' && value.trim().length > 0;
      check(nonempty(meta?.title) && nonempty(meta?.description), locale + ' plugin metadata');
      check(sameNames(Object.keys(skills ?? {})) && Object.values(skills ?? {}).every(nonempty), locale + ' skill copy');
    });
  }
  await attempt('skill inventory', async () => {
    const entries = await readdir(path.join(root, 'skills'), { withFileTypes: true });
    const visible = entries.filter((entry) => !entry.name.startsWith('.'));
    check(visible.every((entry) => entry.isDirectory()) && sameNames(visible.map((entry) => entry.name)),
      'expected skill directories: ' + expected.join(', '));
  });
  const metadata = new Map();
  for (const name of expected) {
    await attempt(name, async () => {
      const skillDir = path.join(root, 'skills', name);
      const { frontmatter, body } = splitFrontmatter(await readFile(path.join(skillDir, 'SKILL.md'), 'utf8'));
      if (frontmatter === null) throw new Error('missing frontmatter');
      const scalar = parseScalars(frontmatter);
      const yaml = parse(frontmatter);
      check(kebabCase.test(name) && yaml.name === name, name + ' name');
      check(Object.keys(yaml).every((key) => allowedKeys.has(key)), name + ' metadata keys');
      check(typeof yaml.description === 'string' && /^Use when\b/.test(yaml.description) &&
        yaml.description.length <= 400 && !/[\r\n]/.test(yaml.description), name + ' short description');
      check([...scalar].every(([key, value]) => value === String(yaml[key])), name + ' YAML/runtime metadata agreement');
      check(['user-invocable', 'disable-model-invocation'].every((key) =>
        !(key in yaml) || typeof yaml[key] === 'boolean'), name + ' invocation booleans');
      metadata.set(name, { yaml, body });
      check(/^#\s+\S/.test(body.trimStart()) && body.trim().split(/\r?\n/).length <= 260,
        name + ' readable skill body');
      check(!emptyPhrases.some((phrase) => body.includes(phrase)), name + ' editorial checks');
      await checkReferences(skillDir, body, check);
    });
  }
  await attempt('provider runtime', async () => {
    const url = pathToFileURL(path.join(root, manifest.main));
    const plugin = await import(url.href);
    check(plugin.name === 'wishcoding' && plugin.inject?.includes('skills'), 'provider registration metadata');
    let provider;
    const warnings = [];
    plugin.apply({ skills: { registerProvider: (create) => { provider = create(); } },
      logger: { warn: (message) => warnings.push(message) } });
    check(warnings.length === 0, 'provider discovery warnings: ' + (warnings.join(' | ') || 'none'));
    const candidates = await provider.list();
    check(provider.name === 'wishcoding' && sameNames(candidates.map((candidate) => candidate.name)), 'provider lists selected skills');
    for (const candidate of candidates) {
      const { name } = candidate;
      const reference = metadata.get(name);
      check(candidate.rank === 600 && candidate.provider === 'wishcoding' && candidate.source === 'bundled', name + ' provider precedence');
      check(candidate.resourceBase?.kind === 'directory' && (await stat(candidate.resourceBase.path)).isDirectory() &&
        (await stat(candidate.locator)).isFile(), name + ' resource base and locator');
      const loaded = await provider.get(candidate);
      check(reference && candidate.description === reference.yaml.description &&
        candidate.invocation?.userInvocable === (reference.yaml['user-invocable'] ?? true) &&
        candidate.invocation?.modelInvocable === !reference.yaml['disable-model-invocation'] &&
        loaded.content === reference.body.trimStart() && loaded.resourceBase === candidate.resourceBase,
      name + ' loads expected body and invocation metadata');
    }
    await provider.get({ name: 'does-not-exist' }).then(
      () => check(false, 'unknown skill is rejected'), () => check(true, 'unknown skill is rejected'),
    );
  });
  return checks;
}

async function checkReferences(skillDir, body, check) {
  const visited = new Set();
  const inspect = async (markdown, from) => {
    // Template syntax inside code fences is illustrative text.
    const prose = markdown.replace(/^\s*\x60{3,}[^\n]*\n[\s\S]*?^\s*\x60{3,}[^\S\n]*$/gm, '');
    const mentions = [...prose.matchAll(/\x60(references\/[^\x60\s]+)\x60/g)].map((match) => [skillDir, match[1]]);
    for (const match of prose.matchAll(/\]\(([^()\s]+)\)/g)) {
      const target = match[1].split('#')[0];
      if (target && !/^(?:[\w+.-]+:|\/\/|⟨)/.test(target)) mentions.push([path.dirname(from), target]);
    }
    for (const [base, target] of mentions) {
      const location = path.resolve(base, target);
      const relative = path.relative(skillDir, location);
      if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
        check(false, from + ' refers outside its skill: ' + target);
        continue;
      }
      if (visited.has(location)) continue;
      visited.add(location);
      try {
        const info = await stat(location);
        check(info.isFile() || info.isDirectory(), path.basename(skillDir) + ' reference ' + relative);
        if (info.isFile() && path.extname(location) === '.md') await inspect(await readFile(location, 'utf8'), location);
      } catch (error) {
        check(false, path.basename(skillDir) + ' reference ' + relative + ' — ' + error.code);
      }
    }
  };
  await inspect(body, path.join(skillDir, 'SKILL.md'));
}

export function report(checks) {
  const counts = { PASS: 0, FAIL: 0, SKIP: 0 };
  for (const { status, label } of checks) {
    console.log(status + ' ' + label);
    counts[status]++;
  }
  console.log('通过 ' + counts.PASS + '，失败 ' + counts.FAIL + '，跳过 ' + counts.SKIP);
  if (counts.FAIL > 0) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const entryOnly = args.includes('--entry-only');
  const directories = args.filter((arg) => arg !== '--entry-only');
  if (directories.length > 1 || directories.some((arg) => arg.startsWith('--'))) {
    console.error('用法：node tools/verify-plugin.mjs [插件目录] [--entry-only]');
    process.exitCode = 2;
  } else {
    report(await verifyBundle(path.resolve(directories[0] ?? bundleRoot), expectedSkills(entryOnly)));
  }
}
