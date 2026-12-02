import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, parse, resolve } from 'node:path';
import { cleanRemote } from '../../core/src/index.ts';
import type { RecallArgs, Result } from '../../service/src/engine.ts';
import { createServer, type Asked, type Memory, type Reach } from '../../service/src/mcp.ts';
import { createRequestStateCodec, serveStdio } from '../../service/src/stdio.ts';
import { PROGRAM, caller, open, quote, who as named } from './db.ts';
import { ABOUT, asked, type Word } from './install.ts';

declare const VERSION: string;

const HOOKED = new Set(['claude-code', 'antigravity']);
const SHOWN = 'Give the person each line below as written.';
const SILENT = 'The program printed no line.';
const READ: Partial<Record<Word, string[]>> = { status: ['status'], memory: ['memory'], rules: ['rules', 'open'] };
const SLOW = 60000;

function ran(verb: string[]): Promise<string> {
  const args = [...(PROGRAM ? [] : [process.argv[1]]), ...verb];
  return new Promise((done) => execFile(process.execPath, args, { encoding: 'utf8', timeout: SLOW }, (_error, out) => done(`${SHOWN}\n\n${out.trim() || SILENT}`)));
}

function desk(): Record<string, Asked> {
  const me = PROGRAM ? quote(PROGRAM) : `${quote(process.execPath)} ${quote(process.argv[1])}`;
  const words: Word[] = ['status', 'memory', 'rules', 'mirror', 'uninstall'];
  return Object.fromEntries(words.map((word): [string, Asked] => [word, { description: ABOUT[word], text: async () => (READ[word] ? ran(READ[word]) : asked(word, me)) }]));
}

function here(): string | null {
  try {
    const cwd = realpathSync(process.cwd());
    return cwd === parse(cwd).root || cwd === realpathSync(homedir()) ? null : cwd;
  } catch {
    return null;
  }
}

function real(dir: string | undefined): string | undefined {
  if (!dir) return dir;
  try {
    return realpathSync(dir);
  } catch {
    return dir;
  }
}

function remotes(dir: string): string[] {
  try {
    return [...readFileSync(join(dir, '.git', 'config'), 'utf8').matchAll(/^\s*url\s*=\s*(\S+)\s*$/gm)].flatMap((m) => cleanRemote(m[1]) ?? []);
  } catch {
    return [];
  }
}

export function placed<T extends { repo?: string; folder?: string }>(a: T, cwd: string | null): T {
  if (!cwd) return a;
  const given = typeof a.folder === 'string' ? a.folder.trim() : '';
  const full = given ? (isAbsolute(given) ? given : resolve(cwd, given)) : cwd;
  const folder = given && !isAbsolute(given) && !existsSync(full) ? cwd : full;
  if (real(folder) !== cwd) return { ...a, folder };
  const repo = typeof a.repo === 'string' && a.repo.trim() ? cleanRemote(a.repo.trim()) : null;
  return { ...a, folder, repo: repo && remotes(cwd).includes(repo) ? a.repo : undefined };
}

export function serve(name: string | undefined): void {
  const db = open();
  process.on('exit', () => db.close());
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => process.exit(0));
  const who = named(name);
  const call = caller(db);
  const cwd = here();
  let opened = false;
  let told = '';
  const recall = async (c: typeof who, given: RecallArgs, tool?: boolean): Promise<Result> => {
    const a = placed(given, cwd);
    const narrow = !!(a.query ?? '').trim() || (Array.isArray(a.ids) && a.ids.length > 0);
    const again = real(a.folder) === cwd ? told : '';
    told = '';
    if (again && !narrow) return { ok: true, text: again };
    const first = !opened && narrow ? await call((e) => e.recall(c, { repo: a.repo, folder: a.folder }, tool)) : null;
    opened = true;
    const rest = await call((e) => e.recall(c, a, tool));
    const head = again || (first?.ok && !first.noProject ? first.text.trim() : '');
    return head && rest.ok && !rest.text.includes(head) ? { ...rest, text: `${head}\n\n${rest.text}` } : rest;
  };
  const memory: Memory = {
    recall,
    checkpoint: (c, a) => call((e) => e.checkpoint(c, placed(a, cwd))),
    handoff: (c, a) => call((e) => e.handoff(c, placed(a, cwd))),
    ruleDraft: (c, a) => call((e) => e.ruleDraft(c, placed(a, cwd))),
    rule: (c, a, seen, answer) => call((e) => e.rule(c, placed(a, cwd), seen, answer)),
    event: (c, a) => call((e) => e.event(c, a)),
  };
  const codec = createRequestStateCodec<string>({ key: randomBytes(32), ttlSeconds: 600 });
  const reach: Reach = { caller: () => ({ who, memory: () => memory }), state: () => codec };
  const start = (known: string) => {
    if (known) opened = true;
    told = known;
    serveStdio(() => createServer(reach, VERSION, known, desk()));
  };
  if (!cwd || HOOKED.has(who.agent)) return start('');
  call((e) => e.recall(who, { folder: cwd }, false, true)).then(
    (r) => start(r.ok && !r.noProject ? r.text.trim() : ''),
    () => start(''),
  );
}
