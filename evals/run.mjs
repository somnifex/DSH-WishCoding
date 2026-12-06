import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const cases = JSON.parse(await readFile(new URL('./cases.json', import.meta.url), 'utf8'));
const [mode, ...options] = process.argv.slice(2);
const explicit = options.includes('--explicit');
const selected = options.filter((option) => option !== '--explicit');
if (mode !== '--codex' || selected.some((id) => !cases.some((item) => item.id === id))) {
  console.error('用法：node evals/run.mjs --codex [--explicit] [案例 ID ...]');
  process.exit(2);
}
const output = await mkdtemp(path.join(os.tmpdir(), 'wishcoding-evals-'));
console.log('评测目录 ' + output);
const model = process.env.WISHCODING_EVAL_MODEL || 'gpt-6.2-sol';
const executable = process.env.WISHCODING_EVAL_CODEX || 'codex';
const fixture = path.join(project, 'evals', 'fixture');
const skillSource = path.join(project, 'plugin', 'skills');
const reports = [];
const env = { ...process.env };
// Start a standalone CLI with its own workspace sandbox when launched from Codex Desktop.
delete env.CODEX_WINDOWS_REGISTERED_CORE;
const cliArgs = ['exec', '--ephemeral', '--skip-git-repo-check', '--ignore-user-config', '--ignore-rules',
  '-c', 'approval_policy="never"', '--sandbox', 'workspace-write', '--color', 'never', '--model', model, '--json'];
if (process.platform === 'win32') cliArgs.push('-c', 'windows.sandbox="unelevated"');

const preflight = await agent(executable, [...cliArgs, '--cd', output, '-'],
  'Use the shell to print the current directory. Do not modify any files.');
await writeFile(path.join(output, 'preflight.jsonl'), preflight.stdout);
await writeFile(path.join(output, 'preflight.stderr.log'), preflight.stderr);
if (preflight.exit !== 0 || !parseEvents(preflight.stdout).some(({ type, item }) =>
  type === 'item.completed' && item.type === 'command_execution' && item.exit_code === 0 && item.aggregated_output?.includes(output))) {
  console.error('评测环境检查失败：CLI 未能在临时工作区成功运行命令。查看 preflight 日志。');
  process.exit(1);
}

for (const item of cases.filter(({ id }) => selected.length === 0 || selected.includes(id))) {
  const results = await Promise.all(['baseline', 'wishcoding'].map(async (variant) => {
    const location = path.join(output, item.id, variant);
    const folder = path.join(location, 'workspace');
    await mkdir(location, { recursive: true });
    await cp(fixture, folder, { recursive: true });
    if (variant === 'wishcoding') await cp(skillSource, path.join(folder, '.agents', 'skills'), { recursive: true });
    const started = performance.now();
    const prompt = explicit && variant === 'wishcoding' ? '$' + item.skill + ' ' + item.prompt : item.prompt;
    const run = await agent(executable, [...cliArgs, '--cd', folder, '-'], prompt);
    await writeFile(path.join(location, 'events.jsonl'), run.stdout);
    await writeFile(path.join(location, 'stderr.log'), run.stderr);
    const events = parseEvents(run.stdout);
    const items = events.flatMap((event) => event.type === 'item.completed' ? [event.item] : []);
    const commands = items.filter((entry) => entry.type === 'command_execution');
    const statements = items.filter((entry) => entry.type === 'agent_message').map((entry) => entry.text);
    const before = await snapshot(fixture);
    const after = await snapshot(folder);
    const changed = [...new Set([...before.keys(), ...after.keys()])].filter((name) => before.get(name) !== after.get(name));
    const infrastructureError = commands.find(({ aggregated_output }) =>
      /registered Core process has no package identity|approval request failed|failed to create unified exec process/i.test(aggregated_output ?? ''))?.aggregated_output;
    const report = {
      variant, seconds: Math.round((performance.now() - started) / 1000), exit: run.exit,
      status: run.exit === 0 && events.some((event) => event.type === 'turn.completed') && !infrastructureError && statements.length
        ? 'completed' : 'invalid',
      infrastructureError,
      usage: events.findLast((event) => event.type === 'turn.completed')?.usage,
      skillReads: [...new Set(commands.filter(({ exit_code }) => exit_code === 0).flatMap(({ command }) =>
        [...command.matchAll(/wishcoding(?:-[a-z]+)?(?=[/\\]+(?:SKILL\.md|references))/gi)].map(([name]) => name)))],
      commands: commands.map(({ command, exit_code }) => ({ command, exit_code })),
      changed, response: statements.at(-1) ?? '',
    };
    await writeFile(path.join(location, 'result.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(item.id + ' ' + variant + ' ' + report.status + ' changes=' + changed.join(',') + ' seconds=' + report.seconds);
    if (report.status === 'invalid') process.exitCode = 1;
    return report;
  }));
  reports.push({ ...item, results });
  await writeFile(path.join(output, 'report.json'), JSON.stringify({ model, explicit, cases: reports }, null, 2) + '\n');
}

function parseEvents(stdout) {
  return stdout.trim().split(/\r?\n/).flatMap((line) => {
    try { return [JSON.parse(line)]; } catch { return []; }
  });
}

async function snapshot(root) {
  const files = new Map();
  for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const absolute = path.join(entry.parentPath, entry.name);
    const relative = path.relative(root, absolute);
    if (['.agents', '.git', 'node_modules'].includes(relative.split(path.sep)[0])) continue;
    files.set(relative, (await readFile(absolute)).toString('base64'));
  }
  return files;
}

function agent(command, args, prompt) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timeout = setTimeout(() => {
      stderr += '\n评测运行超过 180 秒';
      child.kill();
    }, 180_000);
    child.stdout.setEncoding('utf8').on('data', (data) => { stdout += data; });
    child.stderr.setEncoding('utf8').on('data', (data) => { stderr += data; });
    child.on('error', (error) => { stderr += '\n' + error.message; });
    child.on('close', (exit) => { clearTimeout(timeout); resolve({ exit, stdout, stderr }); });
    child.stdin.on('error', () => {});
    child.stdin.end(prompt);
  });
}
