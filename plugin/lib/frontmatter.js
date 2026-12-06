const FRONTMATTER = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

export function splitFrontmatter(text) {
  const match = FRONTMATTER.exec(text);
  return match === null
    ? { frontmatter: null, body: text }
    : { frontmatter: match[1], body: text.slice(match[0].length) };
}

// The release verifier checks each shipped header against full YAML.
// Keep the runtime subset small so the bundle has no install dependencies.
export function parseScalars(frontmatter) {
  const scalars = new Map();
  for (const line of frontmatter.split(/\r?\n/)) {
    if (/^\s*(?:#.*)?$/.test(line)) continue;
    const field = /^([A-Za-z][\w-]*):[ \t]*(.*)$/.exec(line);
    if (!field) throw new Error('frontmatter requires top-level single-line scalars');
    const [, key, raw] = field;
    if (scalars.has(key)) throw new Error('duplicate frontmatter key: ' + key);
    scalars.set(key, parseScalar(raw.trimEnd()));
  }
  return scalars;
}

function parseScalar(raw) {
  if (raw.startsWith('"')) {
    const match = /^("(?:[^"\\]|\\.)*")(?:[ \t]+#.*)?$/.exec(raw);
    if (!match) throw new Error('invalid double-quoted frontmatter value');
    return JSON.parse(match[1]);
  }
  if (raw.startsWith("'")) {
    const match = /^'((?:[^']|'')*)'(?:[ \t]+#.*)?$/.exec(raw);
    if (!match) throw new Error('invalid single-quoted frontmatter value');
    return match[1].replaceAll("''", "'");
  }
  if (raw.startsWith('#')) return '';
  return raw.replace(/[ \t]+#.*$/, '').trimEnd();
}
