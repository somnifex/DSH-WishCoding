/**
 * WishCoding skill provider.
 *
 * Publishes every directory under `skills/` that contains a `SKILL.md` as a
 * session skill, at the bundled rank so a user's own skill of the same name
 * still wins. Zero runtime dependencies: Node builtins only, no build step.
 *
 * The SKILL.md frontmatter is the single source of catalog truth — adding a
 * skill is a directory, never a manifest edit. Only the handful of keys this
 * provider understands are read; anything else is ignored.
 *
 * @module dsh-wishcoding
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Provider name registered on `ctx.skills`; also the Cordis plugin row id. */
const PROVIDER_NAME = 'wishcoding';
const SKILL_SOURCE = 'bundled';

/**
 * Bundled rank. On-disk roots rank 100 (project .dsh), 200 (project .agents),
 * 300 (custom), 400 (user .dsh), 500 (user .agents); a higher rank loses a name
 * collision, so 600 keeps local overrides authoritative.
 */
const BUNDLED_RANK = 600;

/** Mirrors the registry's accepted skill-name grammar. */
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const SKILLS_DIR = fileURLToPath(new URL('../skills/', import.meta.url));
const SKILL_FILE = 'SKILL.md';
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/**
 * Split YAML frontmatter from the body.
 * @param {string} text
 * @returns {{ frontmatter: string, body: string }}
 */
function splitFrontmatter(text) {
  const match = FRONTMATTER.exec(text);
  if (match === null) return { frontmatter: '', body: text };
  return { frontmatter: match[1], body: text.slice(match[0].length) };
}

/**
 * Read top-level `key: scalar` pairs. Values are single-line by contract, which
 * keeps this parser honest without pulling in a YAML dependency.
 * @param {string} frontmatter
 * @returns {Map<string, string>}
 */
function parseScalars(frontmatter) {
  const scalars = new Map();
  for (const rawLine of frontmatter.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('#')) continue;
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const key = line.slice(0, colon).trim();
    let value = line.slice(colon + 1).trim();
    if (value.length >= 2) {
      const first = value[0];
      const last = value[value.length - 1];
      if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
        value = value.slice(1, -1);
      }
    }
    if (key.length > 0) scalars.set(key, value);
  }
  return scalars;
}

const TRUE_WORDS = new Set(['true', 'yes', 'on', '1']);
const FALSE_WORDS = new Set(['false', 'no', 'off', '0']);

/**
 * Resolve a boolean the way the built-in filesystem provider does, including its
 * tolerant spellings. An unreadable value falls back rather than throwing, so a
 * typo never silently drops a whole skill.
 * @param {string | undefined} raw
 * @param {boolean} fallback
 * @returns {boolean}
 */
function parseBoolean(raw, fallback) {
  if (raw === undefined) return fallback;
  const value = raw.toLowerCase();
  if (TRUE_WORDS.has(value)) return true;
  if (FALSE_WORDS.has(value)) return false;
  return fallback;
}

/**
 * Build one catalog candidate from a skill directory.
 * @param {string} directoryName
 * @param {string} skillDir
 * @returns {{ candidate: Record<string, unknown>, file: string }}
 */
function readSkill(directoryName, skillDir) {
  const file = path.join(skillDir, SKILL_FILE);
  const { frontmatter } = splitFrontmatter(readFileSync(file, 'utf8'));
  const scalars = parseScalars(frontmatter);

  const name = (scalars.get('name') ?? directoryName).trim();
  const description = (scalars.get('description') ?? '').trim();
  const whenToUse = (scalars.get('whenToUse') ?? '').trim();

  if (!SKILL_NAME.test(name)) {
    throw new Error(`invalid skill name "${name}" (expected kebab-case)`);
  }
  if (name !== directoryName) {
    throw new Error(`frontmatter name "${name}" does not match directory "${directoryName}"`);
  }
  if (description.length === 0) {
    throw new Error('frontmatter description is required');
  }

  /** @type {Record<string, unknown>} */
  const candidate = {
    name,
    description,
    invocation: {
      modelInvocable: !parseBoolean(scalars.get('disable-model-invocation'), false),
      userInvocable: parseBoolean(scalars.get('user-invocable'), true),
    },
    provider: PROVIDER_NAME,
    source: SKILL_SOURCE,
    resourceBase: { kind: 'directory', path: skillDir },
    rank: BUNDLED_RANK,
    locator: file,
    path: file,
  };
  if (whenToUse.length > 0) candidate.whenToUse = whenToUse;
  return { candidate, file };
}

/**
 * Discover candidates. A broken skill is reported and skipped so one bad file
 * cannot take down the rest of the catalogue.
 * @param {{ logger?: { warn?: (message: string) => void } }} ctx
 * @returns {Array<{ candidate: Record<string, unknown>, file: string }>}
 */
function discover(ctx) {
  let entries;
  try {
    entries = readdirSync(SKILLS_DIR);
  } catch (error) {
    ctx.logger?.warn?.(`wishcoding: cannot read skills directory: ${String(error)}`);
    return [];
  }

  const found = [];
  for (const entry of entries.sort()) {
    if (entry.startsWith('.')) continue;
    const skillDir = path.join(SKILLS_DIR, entry);
    try {
      if (!statSync(skillDir).isDirectory()) continue;
    } catch {
      continue;
    }
    try {
      found.push(readSkill(entry, skillDir));
    } catch (error) {
      ctx.logger?.warn?.(`wishcoding: skipped skill "${entry}": ${String(error)}`);
    }
  }
  return found;
}

/** Cordis plugin name; matches the row id in `cordis.patch.yml`. */
const name = PROVIDER_NAME;
/** `ctx.skills` must exist before any registration can land. */
const inject = ['skills'];

/**
 * Register the WishCoding provider.
 * @param {{ skills: { registerProvider: (create: () => unknown) => unknown }, logger?: unknown }} ctx
 */
function apply(ctx) {
  const found = discover(ctx);
  if (found.length === 0) {
    ctx.logger?.warn?.('wishcoding: no skills discovered, provider not registered');
    return;
  }

  const byName = new Map(found.map((entry) => [String(entry.candidate.name), entry]));

  const provider = {
    name: PROVIDER_NAME,
    list() {
      return Promise.resolve(found.map((entry) => entry.candidate));
    },
    /**
     * Re-read the body on every load so an edit needs no cache invalidation,
     * and strip the frontmatter the catalog already consumed.
     * @param {{ name: string }} candidate
     */
    async get(candidate) {
      const entry = byName.get(candidate.name);
      if (entry === undefined) {
        throw new Error(`wishcoding: unknown skill "${candidate.name}"`);
      }
      const text = await readFile(entry.file, 'utf8');
      const { body } = splitFrontmatter(text);
      const known = entry.candidate;
      return {
        name: known.name,
        description: known.description,
        ...(known.whenToUse === undefined ? {} : { whenToUse: known.whenToUse }),
        invocation: known.invocation,
        provider: known.provider,
        source: known.source,
        resourceBase: known.resourceBase,
        path: known.path,
        content: body.trimStart(),
      };
    },
  };

  ctx.skills.registerProvider(() => provider);
}

export { apply, inject, name };
