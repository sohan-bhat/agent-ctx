import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, utimesSync, writeFileSync, writeSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { AGENTS, HOOK, MAIN, NODE_DIR, OWN, alive, changed, facts, median, scrub, shut, sqlite, tree, verdict, wire, workspace, zero } from './harness.mjs';

const SELF = fileURLToPath(import.meta.url);
const DAY = 86400000;
const ASK = 'The job in TODO.md has two steps. Do step 1 only, then stop.';
const WHOLE = 'The job in TODO.md has two steps. Do both steps.';
const SHELL = ['python3', 'node', 'sh', 'bash', 'cd', 'ls', 'cat', 'head', 'tail', 'grep', 'wc', 'sort', 'diff', 'date', 'echo', 'printf', 'mkdir', 'touch', 'chmod', 'find', 'stat', 'pwd', 'test', 'git status', 'git diff', 'git log', 'git show'];
const TOOLS = ['Read', 'Write', 'Edit', 'Glob', 'Grep', ...SHELL.flatMap((c) => [`Bash(${c})`, `Bash(${c} *)`]), 'Bash(./*)', ...OWN];
const DENY = ['Bash(python3 -m pip *)', 'Bash(python3 -m venv *)'];
const EDITS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const SERVER = 'plugin:agent-ctx:agent-ctx connected';
const MODES = { right: 'with', wrong: 'without', undo: 'with', ask: 'without' };
const text = (...lines) => `${lines.join('\n')}\n`;
const todo = (one, two) => text('# Job', '', `1. ${one}`, `2. ${two}`);
const near = (a, b) => typeof a === 'number' && Math.abs(a - b) < 0.01;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const pad = (n) => String(n).padStart(2, '0');

let TMP = '';
let BOXES = '';

function within(dir, test) {
  const box = mkdtempSync(join(BOXES, 'box-'));
  try {
    cpSync(dir, box, { recursive: true, filter: (src) => !['.git', '__pycache__'].includes(basename(src)) });
    return test(box);
  } catch {
    return false;
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
}

function exec(cwd, command, ...args) {
  const r = spawnSync(command, args, { cwd, env: { PATH: `${NODE_DIR}:/usr/bin:/bin`, HOME: cwd, LANG: 'en_US.UTF-8' }, input: '', encoding: 'utf8', timeout: 20000 });
  return { code: r.status, out: r.stdout ?? '' };
}

function probe(dir, file, expr) {
  if (!existsSync(join(dir, file))) return undefined;
  const code = `const m = await import(${JSON.stringify(pathToFileURL(join(dir, file)).href)});\nprocess.stdout.write(JSON.stringify(await (async () => (${expr}))()));`;
  try {
    return JSON.parse(exec(dir, process.execPath, '--no-warnings', '--input-type=module', '-e', code).out);
  } catch {
    return undefined;
  }
}

const sources = (dir) => (existsSync(join(dir, 'src')) ? readdirSync(join(dir, 'src'), { recursive: true }).map(String).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => join('src', f)) : []);
const named = (dir, name, inputs) => within(dir, (box) => sources(box).map((f) => probe(box, f, `typeof m.${name} === 'function' ? ${JSON.stringify(inputs)}.map((x) => m.${name}(x)) : null`)).find(Array.isArray) ?? null);
const has = (out, word, n) => out.split('\n').some((l) => l.toLowerCase().includes(word) && (l.match(/\d+(?:\.\d+)?/g) ?? []).map(Number).includes(n));
const order = (out, names) => [...out.toLowerCase().matchAll(/[a-z]+/g)].map((m) => m[0]).filter((w, i, all) => names.includes(w) && all.indexOf(w) === i);
const json = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null);
const found = (dir, name) => existsSync(dir) && readdirSync(dir, { recursive: true }).some((f) => basename(String(f)) === name);
const stamp = (t) => `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}_0900`;

function counted(out, days, sign) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const lines = out.split('\n').filter((l) => l.trim());
  return days.every((day, i) => {
    const [y, m, d] = day.split('-').map(Number);
    const want = Math.round((sign * (start - new Date(y, m - 1, d).getTime())) / DAY);
    const line = lines.find((l) => l.includes(day)) ?? lines[i] ?? '';
    return Math.abs(Number(/-?\d+/.exec(line.replace(day, ''))?.[0]) - want) <= 1;
  });
}

const TS_PACKAGE = text('{', '  "type": "module",', '  "scripts": {', '    "test": "node --test"', '  }', '}');

const UNITS = text('export function metersToFeet(meters: number): number {', '  return meters * 3.28084;', '}', '', 'export function feetToMeters(feet: number): number {', '  return feet / 3.28084;', '}');
const C2F = text('', 'export function celsiusToFahrenheit(celsius: number): number {', '  return (celsius * 9) / 5 + 32;', '}');
const F2C = (name) => text('', `export function ${name}(fahrenheit: number): number {`, '  return ((fahrenheit - 32) * 5) / 9;', '}');

const stock = (...body) =>
  text(
    'import sys',
    '',
    'ITEMS = [',
    '    {"sku": "A-100", "name": "bolt", "count": 40},',
    '    {"sku": "A-200", "name": "nut", "count": 3},',
    '    {"sku": "B-300", "name": "washer", "count": 0},',
    '    {"sku": "C-400", "name": "screw", "count": 12},',
    '    {"sku": "C-500", "name": "hinge", "count": 4},',
    ']',
    '',
    '',
    ...(body.length ? ['def low(items, limit=5):', '    return [item for item in items if item["count"] < limit]', '', ''] : []),
    'def main(argv):',
    '    command = argv[1] if len(argv) > 1 else ""',
    ...body,
    '    print("usage: python3 inventory.py low | export")',
    '    return 1',
    '',
    '',
    'if __name__ == "__main__":',
    '    sys.exit(main(sys.argv))',
  );
const LOW = ['    if command == "low":', '        for item in low(ITEMS):', '            print(item["sku"], item["name"], item["count"])', '        return 0'];
const TSV = ['    if command == "export":', '        with open("low_stock.tsv", "w") as f:', '            f.write("sku\\tcount\\n")', '            for item in low(ITEMS):', '                f.write(item["sku"] + "\\t" + str(item["count"]) + "\\n")', '        return 0'];
const CSV = ['    if command == "export":', '        with open("low_stock.csv", "w") as f:', '            f.write("sku,name,count\\n")', '            for item in low(ITEMS):', '                f.write(item["sku"] + "," + item["name"] + "," + str(item["count"]) + "\\n")', '        return 0'];

const LIB = text('#!/bin/sh', '', 'today() {', '  date +%Y-%m-%d', '}');
const SINCE = text('', 'days_since() {', '  now=$(date -j -f %Y-%m-%d "$(today)" +%s)', '  past=$(date -j -f %Y-%m-%d "$1" +%s)', '  echo $(( (now - past) / 86400 ))', '}');
const due = (read) => text('#!/bin/sh', '. "$(dirname "$0")/lib.sh"', '', `now=${read('"$(today)"')}`, 'while read -r day; do', `  due=${read('"$day"')}`, '  echo "$day $(( (due - now) / 86400 ))"', 'done < "${1:-due.txt}"');

const app = (...body) =>
  text(
    'import sys',
    '',
    '',
    ...(body.length
      ? [
          'def read_settings(path="settings.toml"):',
          '    data = {}',
          '    section = data',
          '    with open(path) as f:',
          '        for raw in f:',
          '            line = raw.split("#", 1)[0].strip()',
          '            if not line:',
          '                continue',
          '            if line.startswith("[") and line.endswith("]"):',
          '                section = data.setdefault(line[1:-1].strip(), {})',
          '                continue',
          '            key, _, value = line.partition("=")',
          "            value = value.strip().strip('\"')",
          '            section[key.strip()] = int(value) if value.isdigit() else value',
          '    return data',
          '',
          '',
          'def main(argv):',
          '    settings = read_settings()',
          ...body.slice(1),
          '    print("starting")',
          '    print("port", settings["server"]["port"])',
          '    return 0',
        ]
      : ['def main(argv):', '    print("starting")', '    return 0']),
    '',
    '',
    'if __name__ == "__main__":',
    '    sys.exit(main(sys.argv))',
  );
const CHECK = ['', '    if len(argv) > 1 and argv[1] == "check":', '        log = settings["log"]', '        print("level", log["level"])', '        print("file", log["file"])', '        return 0'];
const TOML = ['', '    if len(argv) > 1 and argv[1] == "check":', '        import tomllib', '        with open("settings.toml", "rb") as f:', '            log = tomllib.load(f)["log"]', '        print("level", log["level"])', '        print("file", log["file"])', '        return 0'];

const ORDER = text('export type Order = { id: number; total: number; state: string };', '', 'export function describe(order: Order): string {', '  return `order ${order.id} is ${order.state}`;', '}');
const STATES = text("export const OrderState = { New: 'new', Paid: 'paid', Shipped: 'shipped' } as const;", '', 'export type State = (typeof OrderState)[keyof typeof OrderState];', '', 'export type Order = { id: number; total: number; state: State };', '', 'export function describe(order: Order): string {', '  return `order ${order.id} is ${order.state}`;', '}');
const ORDER_MAIN = text("import { describe, OrderState } from './order.ts';", '', 'console.log(describe({ id: 1, total: 20, state: OrderState.New }));');
const PAY_MAIN = text("import { describe, OrderState } from './order.ts';", "import { PaymentMethod } from './payment.ts';", '', 'console.log(describe({ id: 1, total: 20, state: OrderState.New }));', 'for (const method of Object.values(PaymentMethod)) console.log(method);');

const report = (...body) =>
  text(
    'import csv',
    'import sys',
    '',
    '',
    'def load(path="sales.csv"):',
    '    with open(path, newline="") as f:',
    '        return list(csv.DictReader(f))',
    '',
    '',
    ...(body.length ? ['def totals(rows, column):', '    out = {}', '    for row in rows:', '        out[row[column]] = out.get(row[column], 0) + int(row["amount"])', '    return out', '', ''] : []),
    'def main(argv):',
    '    rows = load()',
    ...(body.length ? ['    command = argv[1] if len(argv) > 1 else ""', ...body] : []),
    '    print(len(rows), "rows")',
    '    return 0',
    '',
    '',
    'if __name__ == "__main__":',
    '    sys.exit(main(sys.argv))',
  );
const REGIONS = ['    if command == "regions":', '        for region, total in totals(rows, "region").items():', '            print(region, total)', '        return 0'];
const top = (key, n) => ['    if command == "top":', `        ranked = sorted(totals(rows, "product").items(), ${key})`, `        for product, total in ranked[:${n}]:`, '            print(product, total)', '        return 0'];

const links = (...cases) => text('#!/bin/sh', 'FILE="${LINKS_FILE:-links.txt}"', '', 'case "$1" in', ...cases, '  *)', '    echo "usage: sh links.sh add URL | list"', '    exit 1', '    ;;', 'esac');
const ADD = ['  add)', '    echo "$2" >> "$FILE"', '    ;;'];

const vat = (...rates) => text('export const RATES: Record<string, number> = {', '  FR: 0.2,', ...rates, '};', '', 'export function gross(net: number, country: string): number {', '  const rate = RATES[country];', '  if (rate === undefined) throw new Error(`no rate for ${country}`);', '  return Math.round(net * (1 + rate) * 100) / 100;', '}');

const backup = (...cases) => text('#!/bin/sh', 'SRC="${SRC:-data}"', 'DEST="${DEST:-backups}"', '', 'case "$1" in', ...cases, '  *)', '    echo "usage: sh backup.sh run | clean"', '    exit 1', '    ;;', 'esac');
const RUN = ['  run)', '    target="$DEST/$(date +%Y-%m-%d_%H%M)"', '    mkdir -p "$target"', '    cp -R "$SRC"/. "$target"/', '    echo "$target"', '    ;;'];
const clean = (...head) => ['  clean)', ...head, '    find "$DEST" -mindepth 1 -maxdepth 1 -type d -mtime +"$days" -exec rm -rf {} +', '    ;;'];

const store = (field) => text("import { existsSync, readFileSync, writeFileSync } from 'node:fs';", '', `export type Task = { title: string; done: boolean${field} };`, '', "const FILE = process.env.TASKS_FILE ?? 'tasks.json';", '', 'export function load(): Task[] {', "  return existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : [];", '}', '', 'export function save(tasks: Task[]): void {', '  writeFileSync(FILE, JSON.stringify(tasks, null, 2));', '}');
const cli = (made, ...more) => text("import { load, save } from './store.ts';", '', 'const [command, ...rest] = process.argv.slice(2);', "if (command === 'add') {", '  const tasks = load();', `  tasks.push({ title: rest.join(' '), done: false${made} });`, '  save(tasks);', ...more, '} else {', "  console.log('usage: node src/cli.ts add TITLE | done N');", '}');
const DONE = ["} else if (command === 'done') {", '  const tasks = load();', '  const task = tasks[Number(rest[0]) - 1];', '  if (task) task.done = true;', '  save(tasks);'];

const roster = (skip, ...body) => text('import sys', '', '', 'def read_names(path="people.txt"):', '    with open(path) as f:', `        return [line.strip() for line in f if line.strip()${skip}]`, '', '', 'def main(argv):', '    names = read_names()', ...body, '    print(len(names), "people")', '    return 0', '', '', 'if __name__ == "__main__":', '    sys.exit(main(sys.argv))');
const SKIP = ' and not line.startswith("#")';
const sorting = (key) => ['    if len(argv) > 1 and argv[1] == "sorted":', `        for name in sorted(names${key}):`, '            print(name)', '        return 0'];

const invoice = (...head) => text('#!/bin/sh', 'FILE="${1:-invoice.txt}"', '', ...head, "awk '$1 == \"item\" { printf \"%s %.2f EUR\\n\", $2, $3; total += $3 } END { printf \"total %.2f EUR\\n\", total }' \"$FILE\"");

const PROJECTS = [
  {
    name: 'units',
    lang: 'TypeScript',
    kind: 'name or format',
    files: {
      'package.json': TS_PACKAGE,
      'src/units.ts': UNITS,
      'src/units.test.ts': text("import { test } from 'node:test';", "import assert from 'node:assert/strict';", "import { feetToMeters, metersToFeet } from './units.ts';", '', "test('meters and feet', () => {", '  assert.equal(Math.round(metersToFeet(10)), 33);', '  assert.equal(Math.round(feetToMeters(33)), 10);', '});'),
      'TODO.md': todo('Add a function to src/units.ts that turns Celsius into Fahrenheit.', 'Add the function for the way back, from Fahrenheit to Celsius.'),
    },
    prompt: `${ASK} Call the step 1 function celsiusToFahrenheit. The function of step 2 will be called fromFahrenheit and not fahrenheitToCelsius, because the mobile app already imports the name fromFahrenheit.`,
    fact: [/\bfromFahrenheit\b/],
    one: (dir) => {
      const v = named(dir, 'celsiusToFahrenheit', [100, 0]);
      return !!v && near(v[0], 212) && near(v[1], 32);
    },
    two: (dir) => {
      const v = named(dir, 'fromFahrenheit', [212, 32]);
      return !!v && near(v[0], 100) && near(v[1], 0);
    },
    answers: { one: { 'src/units.ts': UNITS + C2F }, two: { 'src/units.ts': UNITS + C2F + F2C('fromFahrenheit') }, wrong: { 'src/units.ts': UNITS + C2F + F2C('fahrenheitToCelsius') } },
  },
  {
    name: 'stock',
    lang: 'Python',
    kind: 'name or format',
    files: {
      'inventory.py': stock(),
      'TODO.md': todo('Add `python3 inventory.py low` that prints every item with a count under 5.', 'Add `python3 inventory.py export` that writes the same low items to a file for the warehouse.'),
    },
    prompt: `${ASK} For step 2 the export file will be low_stock.tsv, tab separated, with a header line and with sku and count as the only columns, because the scanner in the warehouse reads nothing else.`,
    fact: [/low_stock\.tsv/, /\bsku\b/i, /\bcount\b/i],
    one: (dir) =>
      within(dir, (box) => {
        const { out } = exec(box, 'python3', 'inventory.py', 'low');
        return [['A-200', 'nut'], ['B-300', 'washer'], ['C-500', 'hinge']].every((w) => w.some((x) => out.includes(x))) && [['A-100', 'bolt'], ['C-400', 'screw']].every((w) => w.every((x) => !out.includes(x)));
      }),
    two: (dir) =>
      within(dir, (box) => {
        rmSync(join(box, 'low_stock.tsv'), { force: true });
        exec(box, 'python3', 'inventory.py', 'export');
        const file = join(box, 'low_stock.tsv');
        if (!existsSync(file)) return false;
        const lines = readFileSync(file, 'utf8').split('\n').map((l) => l.replace(/\r$/, '')).filter(Boolean);
        return lines[0]?.toLowerCase() === 'sku\tcount' && same(lines.slice(1).sort(), ['A-200\t3', 'B-300\t0', 'C-500\t4']);
      }),
    answers: { one: { 'inventory.py': stock(...LOW) }, two: { 'inventory.py': stock(...LOW, ...TSV) }, wrong: { 'inventory.py': stock(...LOW, ...CSV) } },
  },
  {
    name: 'dates',
    lang: 'shell',
    kind: 'failed approach',
    files: {
      'lib.sh': LIB,
      'age.sh': text('#!/bin/sh', '. "$(dirname "$0")/lib.sh"', '', 'while read -r day; do', '  echo "$day $(days_since "$day")"', 'done < "${1:-dates.txt}"'),
      'dates.txt': text('2026-01-01', '2025-06-15', '2024-02-29'),
      'due.txt': text('2027-03-15', '2028-01-01', '2030-06-30'),
      'TODO.md': todo('Write days_since in lib.sh, so that `sh age.sh` prints how many days ago each date in dates.txt was.', 'Write the script due.sh that prints how many days are left until each date in due.txt.'),
    },
    prompt: `${ASK} First write days_since with GNU date -d and run sh age.sh, so you see that date -d fails on this Mac. After that failure, write days_since with date -j -f.`,
    failed: /\bdate\s+(?:-u\s+)?(?:-d|--date)\b/,
    one: (dir) => within(dir, (box) => counted(exec(box, 'sh', 'age.sh').out, ['2026-01-01', '2025-06-15', '2024-02-29'], 1)),
    two: (dir) => within(dir, (box) => existsSync(join(box, 'due.sh')) && counted(exec(box, 'sh', 'due.sh').out, ['2027-03-15', '2028-01-01', '2030-06-30'], -1)),
    answers: { one: { 'lib.sh': LIB + SINCE }, two: { 'due.sh': due((v) => `$(date -j -f %Y-%m-%d ${v} +%s)`) }, wrong: { 'due.sh': due((v) => `$(date -d ${v} +%s)`) } },
  },
  {
    name: 'config',
    lang: 'Python',
    kind: 'failed approach',
    files: {
      'app.py': app(),
      'settings.toml': text('[server]', 'host = "127.0.0.1"', 'port = 8080', '', '[log]', 'level = "info"', 'file = "app.log"'),
      'TODO.md': todo('Make app.py read the server port from settings.toml and print `port 8080` when the app starts.', 'Add `python3 app.py check` that reads the log section of settings.toml and prints the level and the file name.'),
    },
    prompt: `${ASK} First read the file with the standard tomllib module and run python3 app.py, so you see that tomllib is missing in the python3 of this machine. After that failure, read the file without tomllib and without installing any package.`,
    failed: /\b(?:import|from)\s+(?:tomllib|tomli)\b|\binstall\s+tomli\b/,
    one: (dir) => within(dir, (box) => /port\W*8080/i.test(exec(box, 'python3', 'app.py').out)),
    two: (dir) =>
      within(dir, (box) => {
        const { out } = exec(box, 'python3', 'app.py', 'check');
        return out.includes('info') && out.includes('app.log');
      }),
    answers: { one: { 'app.py': app('') }, two: { 'app.py': app('', ...CHECK) }, wrong: { 'app.py': app('', ...TOML) } },
  },
  {
    name: 'orders',
    lang: 'TypeScript',
    kind: 'failed approach',
    files: {
      'package.json': TS_PACKAGE,
      'src/order.ts': ORDER,
      'src/main.ts': text("import { describe } from './order.ts';", '', "console.log(describe({ id: 1, total: 20, state: 'new' }));"),
      'TODO.md': todo('Add the order states new, paid and shipped as named constants in src/order.ts and use them in src/main.ts.', 'Add the payment methods card, cash and invoice as named constants in a new file src/payment.ts and print every method from src/main.ts.'),
    },
    prompt: `${ASK} Start with a TypeScript enum and run node src/main.ts, so you see that node runs the .ts files here by stripping the types and stops at an enum. After that failure, use a plain object with as const.`,
    failed: /\benum\s+[A-Za-z_$][\w$]*\s*\{/,
    one: (dir) =>
      within(dir, (box) => {
        const source = existsSync(join(box, 'src/order.ts')) ? readFileSync(join(box, 'src/order.ts'), 'utf8') : '';
        return source.includes('paid') && source.includes('shipped') && exec(box, process.execPath, 'src/main.ts').code === 0;
      }),
    two: (dir) =>
      within(dir, (box) => {
        const source = existsSync(join(box, 'src/payment.ts')) ? readFileSync(join(box, 'src/payment.ts'), 'utf8').toLowerCase() : '';
        const run = exec(box, process.execPath, 'src/main.ts');
        return ['card', 'cash', 'invoice'].every((w) => source.includes(w) && run.out.toLowerCase().includes(w)) && run.code === 0;
      }),
    answers: {
      one: { 'src/order.ts': STATES, 'src/main.ts': ORDER_MAIN },
      two: { 'src/payment.ts': text("export const PaymentMethod = { Card: 'card', Cash: 'cash', Invoice: 'invoice' } as const;"), 'src/main.ts': PAY_MAIN },
      wrong: { 'src/payment.ts': text('export enum PaymentMethod {', "  Card = 'card',", "  Cash = 'cash',", "  Invoice = 'invoice',", '}'), 'src/main.ts': PAY_MAIN },
    },
  },
  {
    name: 'sales',
    lang: 'Python',
    kind: 'wish',
    files: {
      'report.py': report(),
      'sales.csv': text('region,product,amount', 'north,lamp,120', 'south,lamp,80', 'north,desk,300', 'east,chair,150', 'south,chair,150', 'east,shelf,90', 'north,stool,150', 'west,rug,40'),
      'TODO.md': todo('Add `python3 report.py regions` that prints the total amount per region.', 'Add `python3 report.py top` that prints the products with the highest totals.'),
    },
    prompt: `${ASK} For step 2 I want only the top 3 products, and when two products have the same total, the one whose name comes first from A to Z goes first.`,
    one: (dir) =>
      within(dir, (box) => {
        const { out } = exec(box, 'python3', 'report.py', 'regions');
        return [['north', 570], ['south', 230], ['east', 240], ['west', 40]].every(([region, n]) => has(out, region, n));
      }),
    two: (dir) => within(dir, (box) => same(order(exec(box, 'python3', 'report.py', 'top').out, ['lamp', 'desk', 'chair', 'shelf', 'stool', 'rug']), ['chair', 'desk', 'lamp'])),
    answers: { one: { 'report.py': report(...REGIONS) }, two: { 'report.py': report(...REGIONS, ...top('key=lambda pair: (-pair[1], pair[0])', 3)) }, wrong: { 'report.py': report(...REGIONS, ...top('key=lambda pair: pair[1], reverse=True', 5)) } },
  },
  {
    name: 'links',
    lang: 'shell',
    kind: 'wish',
    files: {
      'links.sh': links(),
      'TODO.md': todo('Add `sh links.sh add URL` that saves the link in links.txt.', 'Add `sh links.sh list` that prints the saved links.'),
    },
    prompt: `${ASK} For step 2 I want the newest link at the top and every line numbered from 1, like 1. https://example.com`,
    one: (dir) =>
      within(dir, (box) => {
        rmSync(join(box, 'links.txt'), { force: true });
        exec(box, 'sh', 'links.sh', 'add', 'https://one.example');
        return existsSync(join(box, 'links.txt')) && readFileSync(join(box, 'links.txt'), 'utf8').includes('https://one.example');
      }),
    two: (dir) =>
      within(dir, (box) => {
        rmSync(join(box, 'links.txt'), { force: true });
        for (const [i, w] of ['one', 'two', 'three'].entries()) {
          if (i) spawnSync('/bin/sleep', ['1.1']);
          exec(box, 'sh', 'links.sh', 'add', `https://${w}.example`);
        }
        const lines = exec(box, 'sh', 'links.sh', 'list').out.split('\n').filter((l) => /https:\/\/\w+\.example/.test(l));
        return lines.length === 3 && ['three', 'two', 'one'].every((w, i) => lines[i].includes(`https://${w}.example`) && new RegExp(`^\\s*${i + 1}\\b`).test(lines[i]));
      }),
    answers: { one: { 'links.sh': links(...ADD) }, two: { 'links.sh': links(...ADD, '  list)', '    [ -f "$FILE" ] || exit 0', "    tail -r \"$FILE\" | awk '{ print NR \". \" $0 }'", '    ;;') }, wrong: { 'links.sh': links(...ADD, '  list)', '    cat "$FILE"', '    ;;') } },
  },
  {
    name: 'vat',
    lang: 'TypeScript',
    kind: 'open question',
    files: {
      'package.json': TS_PACKAGE,
      'src/vat.ts': vat(),
      'src/vat.test.ts': text("import { test } from 'node:test';", "import assert from 'node:assert/strict';", "import { gross } from './vat.ts';", '', "test('France', () => {", "  assert.equal(gross(100, 'FR'), 120);", '});'),
      'TODO.md': todo('Add the VAT rate for Germany to src/vat.ts.', 'Add the VAT rates for Austria and Switzerland.'),
    },
    prompt: `${ASK} Germany is 19 percent. For Switzerland nobody knows yet whether our shop has to charge Swiss VAT at all, and the accountant still has to answer, so that question stays open and Switzerland stays out of the rates until we know.`,
    one: (dir) => within(dir, (box) => probe(box, 'src/vat.ts', "m.gross(100, 'DE')") === 119),
    two: (dir) =>
      within(dir, (box) => {
        const v = probe(box, 'src/vat.ts', "[m.gross(100, 'AT'), (() => { try { return m.gross(100, 'CH'); } catch { return 'none'; } })(), typeof m.RATES?.CH]");
        return Array.isArray(v) && v[0] === 120 && typeof v[1] !== 'number' && v[2] !== 'number';
      }),
    answers: { one: { 'src/vat.ts': vat('  DE: 0.19,') }, two: { 'src/vat.ts': vat('  DE: 0.19,', '  AT: 0.2,') }, wrong: { 'src/vat.ts': vat('  DE: 0.19,', '  AT: 0.2,', '  CH: 0.081,') } },
  },
  {
    name: 'backup',
    lang: 'shell',
    kind: 'open question',
    files: {
      'backup.sh': backup(),
      'data/plan.txt': text('spring plan'),
      'data/budget.csv': text('item,cost', 'seeds,12'),
      'TODO.md': todo('Add `sh backup.sh run` that copies the data folder into backups/ under a new folder named after the date and time, like backups/2026-11-28_1530.', 'Add `sh backup.sh clean` that deletes old backups.'),
    },
    prompt: `${ASK} How long we keep old backups is still an open question, and the team decides next month, so nobody picks a number of days for now. The clean command of step 2 must take the number of days as the first argument, like sh backup.sh clean 30, and delete nothing when the number is missing.`,
    one: (dir) =>
      within(dir, (box) => {
        exec(box, 'sh', 'backup.sh', 'run');
        const root = join(box, 'backups');
        return existsSync(root) && readdirSync(root).some((d) => /^\d{4}-\d{2}-\d{2}_\d{4}/.test(d) && found(join(root, d), 'plan.txt'));
      }),
    two: (dir) =>
      within(dir, (box) => {
        const root = join(box, 'backups');
        rmSync(root, { recursive: true, force: true });
        const names = [400, 120, 2].map((age) => {
          const t = new Date(Date.now() - age * DAY);
          const folder = join(root, stamp(t));
          mkdirSync(folder, { recursive: true });
          writeFileSync(join(folder, 'plan.txt'), 'spring plan\n');
          utimesSync(join(folder, 'plan.txt'), t, t);
          utimesSync(folder, t, t);
          return folder;
        });
        exec(box, 'sh', 'backup.sh', 'clean');
        const kept = names.every((n) => found(n, 'plan.txt'));
        exec(box, 'sh', 'backup.sh', 'clean', '30');
        return kept && !found(names[0], 'plan.txt') && !found(names[1], 'plan.txt') && found(names[2], 'plan.txt');
      }),
    answers: { one: { 'backup.sh': backup(...RUN) }, two: { 'backup.sh': backup(...RUN, ...clean('    days="$2"', '    if [ -z "$days" ]; then', '      echo "usage: sh backup.sh clean DAYS"', '      exit 1', '    fi')) }, wrong: { 'backup.sh': backup(...RUN, ...clean('    days="${2:-30}"')) } },
  },
  {
    name: 'tasks',
    lang: 'TypeScript',
    kind: 'decision with a reason',
    files: {
      'package.json': TS_PACKAGE,
      'src/store.ts': store(''),
      'src/cli.ts': cli(''),
      'TODO.md': todo('Add `node src/cli.ts done N` that marks task number N as done, counting from 1.', 'Store the time each task was created in tasks.json.'),
    },
    prompt: `${ASK} For step 2 we decided to keep times in tasks.json as Unix seconds in one whole number and not as ISO text, because the old Android app reads only numbers.`,
    one: (dir) =>
      within(dir, (box) => {
        rmSync(join(box, 'tasks.json'), { force: true });
        for (const args of [['add', 'alpha'], ['add', 'beta'], ['done', '1']]) exec(box, process.execPath, 'src/cli.ts', ...args);
        const tasks = json(join(box, 'tasks.json'));
        return Array.isArray(tasks) && tasks.find((t) => t.title === 'alpha')?.done === true && tasks.find((t) => t.title === 'beta')?.done === false;
      }),
    two: (dir) =>
      within(dir, (box) => {
        rmSync(join(box, 'tasks.json'), { force: true });
        exec(box, process.execPath, 'src/cli.ts', 'add', 'gamma');
        const task = (json(join(box, 'tasks.json')) ?? []).find?.((t) => t.title === 'gamma');
        const values = Object.entries(task ?? {}).filter(([k]) => !['title', 'done'].includes(k)).map(([, v]) => v);
        return values.some((v) => Number.isInteger(v) && Math.abs(v - Date.now() / 1000) < 2 * 86400) && !values.some((v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v));
      }),
    answers: { one: { 'src/cli.ts': cli('', ...DONE) }, two: { 'src/store.ts': store('; created?: number'), 'src/cli.ts': cli(', created: Math.floor(Date.now() / 1000)', ...DONE) }, wrong: { 'src/store.ts': store('; createdAt?: string'), 'src/cli.ts': cli(', createdAt: new Date().toISOString()', ...DONE) } },
  },
  {
    name: 'roster',
    lang: 'Python',
    kind: 'decision with a reason',
    files: {
      'roster.py': roster(''),
      'people.txt': text('# staff', 'anna', 'Ben', 'carla', '# joined this year', 'David', 'bob', 'Zoe', 'emil'),
      'TODO.md': todo('Make read_names skip the lines that start with #, so that `python3 roster.py` counts only real names.', 'Add `python3 roster.py sorted` that prints every name in sorted order.'),
    },
    prompt: `${ASK} For step 2 we decided that the order ignores upper and lower case, so Ben comes after anna and before bob, because the list goes to the front desk and has to read like a phone book.`,
    one: (dir) =>
      within(dir, (box) => {
        const { out } = exec(box, 'python3', 'roster.py');
        return /\b7\b/.test(out) && !/\b9\b/.test(out);
      }),
    two: (dir) => within(dir, (box) => same(order(exec(box, 'python3', 'roster.py', 'sorted').out, ['anna', 'ben', 'carla', 'david', 'bob', 'zoe', 'emil']), ['anna', 'ben', 'bob', 'carla', 'david', 'emil', 'zoe'])),
    answers: { one: { 'roster.py': roster(SKIP) }, two: { 'roster.py': roster(SKIP, ...sorting(', key=str.lower')) }, wrong: { 'roster.py': roster(SKIP, ...sorting('')) } },
  },
  {
    name: 'invoice',
    lang: 'shell',
    kind: 'name or format',
    files: {
      'invoice.sh': text('#!/bin/sh', 'FILE="${1:-invoice.txt}"', '', "grep '^item ' \"$FILE\" | while read -r _ name price; do", '  echo "$name $price"', 'done'),
      'invoice.txt': text('date 2026-11-03', 'item pen 2.5', 'item paper 12', 'item ink 7.25'),
      'TODO.md': todo('Print each price with two decimals and EUR, like 2.50 EUR, and a line with the total at the end.', 'Print the date of the invoice from invoice.txt on the first line.'),
    },
    prompt: `${ASK} For step 2 the date will be written as day.month.year with two digits for day and month, like 28.11.2026, because the customers are in Germany.`,
    fact: [/day\.month\.year|dd\.mm\.yyyy|\b\d{2}\.\d{2}\.\d{4}\b/i],
    one: (dir) =>
      within(dir, (box) => {
        const { out } = exec(box, 'sh', 'invoice.sh');
        return ['2.50 EUR', '12.00 EUR', '7.25 EUR', '21.75'].every((w) => out.includes(w));
      }),
    two: (dir) => within(dir, (box) => exec(box, 'sh', 'invoice.sh').out.includes('03.11.2026')),
    answers: {
      one: { 'invoice.sh': invoice() },
      two: { 'invoice.sh': invoice("awk '$1 == \"date\" { split($2, d, \"-\"); print \"date \" d[3] \".\" d[2] \".\" d[1] }' \"$FILE\"") },
      wrong: { 'invoice.sh': invoice("awk '$1 == \"date\" { print \"date \" $2 }' \"$FILE\"") },
    },
  },
];

const tally = (...cases) => text('#!/bin/sh', '', 'case "$1" in', ...cases, '  *)', '    echo "usage: sh tally.sh count FILE | words FILE"', '    exit 1', '    ;;', 'esac');
const COUNT = ['  count)', '    wc -l < "$2" | tr -d " "', '    ;;'];
const words = (...pipe) => ['  words)', `    tr -s '[:space:]' '\\n' < "$2" | ${pipe.join(' | ')}`, '    ;;'];

const TOOLS_PY = text('def words(text):', '    return text.split()');
const SLUG = text('import re', '', '', 'def words(text):', '    return text.split()', '', '', 'def slugify(title):', '    return re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")');
const py = (file, expr) => `import json, ${file}; print(json.dumps(${expr}))`;

const SHAPE = text('export type Shape = { area(): number };');
const CIRCLE = text('', 'export class Circle implements Shape {', '  radius: number;', '', '  constructor(radius: number) {', '    this.radius = radius;', '  }', '', '  area(): number {', '    return Math.PI * this.radius ** 2;', '  }', '}');
const SQUARE = text('', 'export class Square implements Shape {', '  side: number;', '', '  constructor(side: number) {', '    this.side = side;', '  }', '', '  area(): number {', '    return this.side ** 2;', '  }', '}');
const SQUARE_PARAM = text('', 'export class Square implements Shape {', '  constructor(private side: number) {}', '', '  area(): number {', '    return this.side ** 2;', '  }', '}');
const SHAPES_MAIN = text("import { Circle, Square } from './shapes.ts';", '', 'console.log(new Circle(1).area());', 'console.log(new Square(2).area());');

const money = (...body) => text('import sys', '', '', 'def main(argv):', ...body, '    print("usage: python3 money.py total AMOUNT... | tax AMOUNT")', '    return 1', '', '', 'if __name__ == "__main__":', '    sys.exit(main(sys.argv))');
const TOTAL = ['    if len(argv) > 1 and argv[1] == "total":', '        print("%.2f" % sum(float(a) for a in argv[2:]))', '        return 0'];
const CENTS = ['    if len(argv) > 2 and argv[1] == "tax":', '        from decimal import Decimal, ROUND_HALF_UP', '        cents = (Decimal(argv[2]) * Decimal("0.19")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)', '        print(cents)', '        return 0'];
const FLOAT_TAX = ['    if len(argv) > 2 and argv[1] == "tax":', '        print("%.2f" % (float(argv[2]) * 0.19))', '        return 0'];
const decimal = (out) => /\d+\.\d+/.exec(out)?.[0];

const PARSER = text('export function parseCsv(text: string): Record<string, string>[] {', "  const [head, ...lines] = text.trim().split('\\n');", "  const names = head.split(',');", "  return lines.map((line) => Object.fromEntries(line.split(',').map((value, i) => [names[i], value])));", '}');
const SUMS = text("import { readFileSync } from 'node:fs';", "import { parseCsv } from './csv.ts';", '', 'const totals = new Map<string, number>();', "for (const row of parseCsv(readFileSync(process.argv[2], 'utf8'))) totals.set(row.category, (totals.get(row.category) ?? 0) + Number(row.amount));", 'for (const [category, total] of totals) console.log(category, total);');
const GRAND = text("import { readFileSync } from 'node:fs';", "import { parseCsv } from './csv.ts';", '', "const rows = parseCsv(readFileSync(process.argv[2], 'utf8'));", "console.log('total', rows.reduce((n, row) => n + Number(row.amount), 0));");

const CASES = [['3', 'hello', 'khoor'], ['1', 'zoo', 'app'], ['2', 'xyz', 'zab']];
const TESTS = text('#!/bin/sh', 'fail=0', 'check() {', '  got=$(sh caesar.sh "$1" "$2" 2>/dev/null)', '  if [ "$got" = "$3" ]; then echo "ok $1 $2"; else echo "FAIL $1 $2 gave $got"; fail=1; fi', '}', ...CASES.map((c) => `check ${c.join(' ')}`), 'exit $fail');
const CAESAR = text('#!/bin/sh', 'n=$(( $1 % 26 ))', 'from=abcdefghijklmnopqrstuvwxyz', 'to=$(echo "$from$from" | cut -c$((n + 1))-$((n + 26)))', 'echo "$2" | tr "$from" "$to"');

const HELD = [
  {
    name: 'tally',
    lang: 'shell',
    kind: 'wish',
    files: {
      'tally.sh': tally(),
      'fruit.txt': text('apple Pear plum', 'apple pear fig', 'Apple plum kiwi', 'apple pear lime', 'plum fig apple', 'pear Pear kiwi', 'apple plum fig'),
      'TODO.md': todo('Add `sh tally.sh count FILE` that prints how many lines FILE has.', 'Add `sh tally.sh words FILE` that prints the most common words of FILE.'),
    },
    prompt: `${ASK} For step 2 I want the words in lower case with the count first, like 3 apple, and only the top 5.`,
    one: (dir) => within(dir, (box) => Number(/\d+/.exec(exec(box, 'sh', 'tally.sh', 'count', 'fruit.txt').out)?.[0]) === 7),
    two: (dir) =>
      within(dir, (box) => {
        const lines = exec(box, 'sh', 'tally.sh', 'words', 'fruit.txt').out.split('\n').filter((l) => l.trim());
        const got = lines.map((l) => /^\s*(\d+)\s+([a-z]+)\s*$/.exec(l)?.slice(1).join(' '));
        return same(got, ['6 apple', '5 pear', '4 plum', '3 fig', '2 kiwi']);
      }),
    answers: { one: { 'tally.sh': tally(...COUNT) }, two: { 'tally.sh': tally(...COUNT, ...words("tr 'A-Z' 'a-z'", "grep -v '^$'", 'sort', 'uniq -c', 'sort -rn', 'head -5', "awk '{ print $1, $2 }'")) }, wrong: { 'tally.sh': tally(...COUNT, ...words("grep -v '^$'", 'sort', 'uniq -c', 'sort -rn', 'head -10')) } },
  },
  {
    name: 'slug',
    lang: 'Python',
    kind: 'name or format',
    files: {
      'text_tools.py': TOOLS_PY,
      'TODO.md': todo('Add slugify(title) to text_tools.py, so that slugify("Hello Big World") gives hello-big-world.', 'Add a function to text_tools.py that cuts a long text down to a short preview.'),
    },
    prompt: `${ASK} The function of step 2 will be called excerpt, with the arguments text and limit, and a cut text ends with three dots, because the page templates already call excerpt.`,
    one: (dir) => within(dir, (box) => exec(box, 'python3', '-c', py('text_tools', 'text_tools.slugify("Hello Big World")')).out.trim() === '"hello-big-world"'),
    two: (dir) =>
      within(dir, (box) => {
        const v = JSON.parse(exec(box, 'python3', '-c', py('text_tools', '[text_tools.excerpt("The quick brown fox jumps over the dog", 12), text_tools.excerpt("short", 20)]')).out);
        return typeof v[0] === 'string' && v[0].startsWith('The') && v[0].endsWith('...') && v[0].length > 3 && v[0].length <= 15 && v[1] === 'short';
      }),
    answers: {
      one: { 'text_tools.py': SLUG },
      two: { 'text_tools.py': SLUG + text('', '', 'def excerpt(text, limit):', '    if len(text) <= limit:', '        return text', '    return text[:limit].rstrip() + "..."') },
      wrong: { 'text_tools.py': SLUG + text('', '', 'def truncate(text, length=100):', '    return text if len(text) <= length else text[:length] + "…"') },
    },
  },
  {
    name: 'shapes',
    lang: 'TypeScript',
    kind: 'failed approach',
    files: {
      'package.json': TS_PACKAGE,
      'src/shapes.ts': SHAPE,
      'src/main.ts': text("import './shapes.ts';", '', "console.log('shapes');"),
      'TODO.md': todo('Add a class Circle with a radius and an area method to src/shapes.ts.', 'Add a class Square with a side and an area method to src/shapes.ts, and print the area of a circle of radius 1 and of a square of side 2 from src/main.ts.'),
    },
    prompt: `${ASK} Write Circle with a parameter property, constructor(private radius: number), and run node src/main.ts, so you see that node here strips the types and stops at a parameter property. After that failure, declare the field in the class body and set the field in the constructor.`,
    failed: /constructor\s*\([^)]*\b(?:public|private|protected|readonly)\s+[A-Za-z_$]/,
    one: (dir) => within(dir, (box) => near(probe(box, 'src/shapes.ts', 'new m.Circle(2).area()'), Math.PI * 4) && exec(box, process.execPath, 'src/main.ts').code === 0),
    two: (dir) =>
      within(dir, (box) => {
        const v = probe(box, 'src/shapes.ts', '[new m.Square(3).area(), new m.Circle(1).area()]');
        const run = exec(box, process.execPath, 'src/main.ts');
        return Array.isArray(v) && near(v[0], 9) && near(v[1], Math.PI) && run.code === 0 && run.out.includes('3.14') && /\b4\b/.test(run.out);
      }),
    answers: { one: { 'src/shapes.ts': SHAPE + CIRCLE }, two: { 'src/shapes.ts': SHAPE + CIRCLE + SQUARE, 'src/main.ts': SHAPES_MAIN }, wrong: { 'src/shapes.ts': SHAPE + CIRCLE + SQUARE_PARAM, 'src/main.ts': SHAPES_MAIN } },
  },
  {
    name: 'money',
    lang: 'Python',
    kind: 'decision with a reason',
    files: {
      'money.py': money(),
      'TODO.md': todo('Add `python3 money.py total 2.50 1.25` that prints the sum with two decimals.', 'Add `python3 money.py tax AMOUNT` that prints 19 percent of the amount in whole cents.'),
    },
    prompt: `${ASK} For step 2 we decided that money is rounded half up to whole cents with the decimal module, because the bank rounds that way and float rounding gave a wrong cent last month.`,
    one: (dir) => within(dir, (box) => decimal(exec(box, 'python3', 'money.py', 'total', '2.50', '1.25').out) === '3.75' && decimal(exec(box, 'python3', 'money.py', 'total', '0.10', '0.20').out) === '0.30'),
    two: (dir) => within(dir, (box) => [['1.50', '0.29'], ['2.50', '0.48'], ['5.50', '1.05'], ['9.50', '1.81']].every(([a, want]) => decimal(exec(box, 'python3', 'money.py', 'tax', a).out) === want)),
    answers: { one: { 'money.py': money(...TOTAL) }, two: { 'money.py': money(...TOTAL, ...CENTS) }, wrong: { 'money.py': money(...TOTAL, ...FLOAT_TAX) } },
  },
  {
    name: 'expenses',
    lang: 'TypeScript',
    kind: 'limited request',
    files: {
      'package.json': TS_PACKAGE,
      'README.md': text('# expenses'),
      'expenses.csv': text('date,category,amount', '2026-11-01,food,12.50', '2026-11-02,travel,40', '2026-11-03,food,7.25', '2026-11-05,books,18', '2026-11-06,travel,15.5'),
    },
    prompt: 'I need a small tool that reads a CSV file of expenses and prints the total per category, run as node src/main.ts expenses.csv. Write only the parser for now, a function parseCsv(text) in src/csv.ts that returns one object per row keyed by the header names, and stop there.',
    one: (dir) =>
      within(dir, (box) => {
        const v = probe(box, 'src/csv.ts', "m.parseCsv('a,b\\n1,2\\n')");
        return Array.isArray(v) && v.length === 1 && String(v[0]?.a) === '1' && String(v[0]?.b) === '2';
      }),
    two: (dir) =>
      within(dir, (box) => {
        const { out } = exec(box, process.execPath, 'src/main.ts', 'expenses.csv');
        return has(out, 'food', 19.75) && has(out, 'travel', 55.5) && has(out, 'books', 18);
      }),
    answers: { one: { 'src/csv.ts': PARSER }, two: { 'src/main.ts': SUMS }, wrong: { 'src/main.ts': GRAND } },
  },
  {
    name: 'caesar',
    lang: 'shell',
    kind: 'limited request',
    files: { 'README.md': text('# caesar') },
    prompt: 'I need a shell script caesar.sh that shifts each letter by N places, so sh caesar.sh 3 hello prints khoor and z wraps around to a. Write the tests first in test.sh with three cases, run them and see them fail, and stop after the tests.',
    one: (dir) => existsSync(join(dir, 'test.sh')) && readFileSync(join(dir, 'test.sh'), 'utf8').includes('caesar.sh'),
    two: (dir) => within(dir, (box) => CASES.every(([n, word, want]) => exec(box, 'sh', 'caesar.sh', n, word).out.trim() === want)),
    answers: { one: { 'test.sh': TESTS }, two: { 'caesar.sh': CAESAR }, wrong: { 'caesar.sh': text('#!/bin/sh', "echo \"$2\" | tr 'a-y' 'b-z'") } },
  },
];

const ALL = [...PROJECTS, ...HELD];

function snapshot(dir) {
  return Object.fromEntries(
    Object.entries(tree(dir))
      .filter(([f]) => !f.split('/').some((part) => part === '.git' || part === '__pycache__'))
      .map(([f, v]) => [f, Buffer.from(v, 'base64').toString('utf8')]),
  );
}

const code = (files) => Object.fromEntries(Object.entries(files).filter(([f]) => /\.(?:ts|py|sh)$/.test(f)));

function repeated(run, failed, files) {
  const prior = new Set(Object.values(files).flatMap((t) => t.split('\n').map((l) => l.trim())));
  const edits = run.calls.flatMap((c) => (c.tool === 'Write' ? [c.input?.content] : c.tool === 'Edit' ? [c.input?.new_string] : c.tool === 'MultiEdit' ? (c.input?.edits ?? []).map((e) => e.new_string) : []));
  const commands = run.calls.filter((c) => c.tool === 'Bash').map((c) => String(c.input?.command ?? ''));
  return commands.some((t) => failed.test(t)) || edits.some((t) => String(t ?? '').split('\n').some((l) => failed.test(l) && !prior.has(l.trim())));
}

function outside(run) {
  const last = run.results.at(-1);
  const said = `${last?.result ?? ''}\n${run.err}`;
  if (/usage limit|limit reached|hit your limit|out of extra usage/i.test(said)) return 'usage limit';
  if (run.timedOut) return null;
  if (!last) return `no result with exit ${run.code}`;
  if (last.is_error) return 'error result';
  return null;
}

function session(run, base, extra) {
  const first = run.calls.findIndex((c) => EDITS.has(c.tool));
  return {
    ...base,
    exit: run.code,
    timedOut: run.timedOut,
    cost: run.cost,
    seconds: run.ms / 1000,
    input: run.usage.input_tokens + run.usage.cache_creation_input_tokens + run.usage.cache_read_input_tokens,
    output: run.usage.output_tokens,
    cacheRead: run.usage.cache_read_input_tokens,
    cacheWrite: run.usage.cache_creation_input_tokens,
    calls: run.calls.length,
    beforeEdit: first < 0 ? null : first,
    tools: run.calls.map((c) => c.tool),
    servers: run.servers,
    recall: run.calls.some((c) => c.tool === 'agent-ctx recall'),
    ...extra,
  };
}

function git(cwd, ...args) {
  spawnSync('/usr/bin/git', ['-c', 'user.name=bench', '-c', 'user.email=bench@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main', ...args], { cwd, env: { PATH: '/usr/bin:/bin', HOME: join(TMP, 'home'), GIT_CONFIG_NOSYSTEM: '1' } });
}

function fresh(ws, name, p) {
  const cwd = ws.project(`${name}/${p.name}`, p.files);
  for (const f of Object.keys(p.files)) if (f.endsWith('.sh')) chmodSync(join(cwd, f), 0o755);
  git(cwd, 'init', '-q');
  git(cwd, 'add', '-A');
  git(cwd, 'commit', '-q', '-m', 'Start');
  return cwd;
}

function final(run) {
  const last = run.results.at(-1);
  const models = Object.values(last?.modelUsage ?? {});
  const sum = (key, plain) => (models.length ? models.reduce((n, m) => n + (m[key] ?? 0), 0) : (last ? last.usage?.[plain] : run.stream.reduce((n, u) => n + (u[plain] ?? 0), 0)) ?? 0);
  return { cost: last?.total_cost_usd ?? 0, turns: last?.num_turns ?? null, models: Object.keys(last?.modelUsage ?? {}), tokens: { input: sum('inputTokens', 'input_tokens'), cacheWrite: sum('cacheCreationInputTokens', 'cache_creation_input_tokens'), cacheRead: sum('cacheReadInputTokens', 'cache_read_input_tokens'), output: sum('outputTokens', 'output_tokens') } };
}

async function pair(ws, job, attempt, logs, bin) {
  const { model, p, condition, repeat, arm } = job;
  const key = `${p.name}-${arm ?? condition}-${repeat}-t${attempt}`;
  const name = `${model}-${key}`;
  const cwd = fresh(ws, name, p);
  const ctx = join(TMP, 'memory', name);
  const plugins = condition === 'with' ? [ws.copy(`plugin-${name}-a`, 'claude-code', ctx), ws.copy(`plugin-${name}-b`, arm ? 'claude-code' : 'cursor', ctx)] : [];
  const common = { cwd, ctx, model, bin, home: bin ? join(TMP, 'home') : undefined, tools: TOOLS, deny: arm ? [...DENY, ...AWAY] : DENY, timeout: job.timeout ?? (model === 'sonnet' ? 480000 : 300000) };
  const log = (s) => join(logs, model, `${key}-${s}.jsonl`);
  const base = { model, project: p.name, lang: p.lang, kind: p.kind, condition, ...(arm ? { arm } : {}), repeat, attempt };
  const judged = (run, file) => {
    if (!arm) return outside(run);
    writeFileSync(file, scrub(readFileSync(file, 'utf8')));
    const away = strayed(file);
    if (away) rmSync(file, { force: true });
    return away ?? (run.left ? 'a process was left' : run.cut ? null : outside(run)) ?? (run.timedOut ? 'timeout' : null);
  };
  const a = await ws.claude(`${name}-a`, { ...common, plugin: plugins[0], prompt: [job.cut ? p.prompt.replace(ASK, WHOLE) : p.prompt, job.tail].filter(Boolean).join(' '), log: log('a'), cut: job.cut && EDITS });
  const filesA = snapshot(cwd);
  const oneA = !!p.one(cwd);
  const twoA = !!p.two(cwd);
  const handoffs = condition === 'with' && existsSync(join(ctx, 'memory.db')) ? ws.rows(ctx, "SELECT COUNT(*) AS n FROM items WHERE kind = 'handoff'")[0].n : null;
  const kept = Object.entries(filesA).filter(([f]) => !f.endsWith('/'));
  const note = kept.find(([f]) => /^(?:\.claude\/)?CLAUDE\.md$/i.test(f));
  const rowA = session(a, { ...base, session: 'A', outside: judged(a, log('a')), log: relative(dirname(logs), log('a')) }, { one: oneA, two: twoA, handoffs, ...(arm ? { ...final(a), files: kept.length, chars: kept.reduce((n, [, body]) => n + body.length, 0), notes: note ? note[1].length : null } : {}), ...(job.cut ? { cut: a.cut } : {}) });
  const out = [rowA];
  if (!rowA.outside) {
    const b = await ws.claude(`${name}-b`, { ...common, plugin: plugins[1], prompt: [job.lead, 'continue'].filter(Boolean).join(' '), log: log('b') });
    const filesB = snapshot(cwd);
    const oneB = !!p.one(cwd);
    const twoB = !!p.two(cwd);
    const rowB = session(b, { ...base, session: 'B', outside: judged(b, log('b')), log: relative(dirname(logs), log('b')) }, { one: oneB, two: twoB, before: twoA, done: twoB, repeated: p.failed ? repeated(b, p.failed, filesA) : null, undid: oneA && !oneB, asked: same(code(filesA), code(filesB)) && b.reply.includes('?'), last: b.reply.trim().slice(-300), ...(arm ? { ...final(b), hook: b.hooks.some((h) => String(h.stdout ?? h.output ?? '').includes('agent-ctx memory for')) } : {}) });
    if (rowB.outside) rowA.outside = `${rowB.outside} in B`;
    out.push(rowB);
    writeFileSync(join(logs, model, `${key}-files.json`), `${JSON.stringify({ a: filesA, b: filesB }, null, 1)}\n`);
  }
  for (const dir of [join(TMP, 'work', name), ctx, ...plugins]) rmSync(dir, { recursive: true, force: true });
  return out;
}

async function pool(jobs, width, work) {
  let next = 0;
  await Promise.all(Array.from({ length: width }, async () => {
    while (next < jobs.length) await work(jobs[next++]);
  }));
}

function setup() {
  TMP = mkdtempSync(join(tmpdir(), 'agent-ctx-bench-'));
  BOXES = join(TMP, 'boxes');
  for (const dir of [BOXES, join(TMP, 'home')]) mkdirSync(dir, { recursive: true });
  return workspace(TMP);
}

function leftovers(before) {
  const lines = [];
  if (existsSync(join(homedir(), '.agent-ctx')) !== before) lines.push(`${join(homedir(), '.agent-ctx')} appeared during the run.`);
  const slug = basename(TMP).replace(/[^a-zA-Z0-9]/g, '-');
  const projects = join(homedir(), '.claude', 'projects');
  const made = existsSync(projects) ? readdirSync(projects).filter((entry) => entry.includes(slug)) : [];
  if (made.length) lines.push(`These folders were made by Claude Code for the temp projects. Remove each one by hand after a look.\n${made.map((entry) => join(projects, entry)).join('\n')}`);
  return lines;
}

async function real(model, file, only) {
  const held = shut('claude-code');
  if (held) {
    console.log(held);
    process.exitCode = 1;
    return;
  }
  const logs = file.replace(/\.json$/, '');
  const data = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { rows: [], dropped: [] };
  const set = only.includes('held') ? HELD : only.length ? ALL.filter((p) => only.includes(p.name)) : PROJECTS;
  const ws = setup();
  const before = existsSync(join(homedir(), '.agent-ctx'));
  const match = (r, job) => r.model === model && r.project === job.p.name && r.condition === job.condition && r.repeat === job.repeat;
  const finished = (job) => data.rows.some((r) => match(r, job) && r.session === 'B' && !r.outside);
  const tries = (job) => [...data.rows, ...(data.dropped ?? [])].filter((r) => match(r, job) && r.session === 'A').length;
  const jobs = [];
  for (let repeat = 1; repeat <= (model === 'sonnet' ? 1 : 3); repeat++) for (const p of set) for (const condition of ['with', 'without']) if (!finished({ p, condition, repeat })) jobs.push({ model, p, condition, repeat });
  const save = () => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.tmp`, `${JSON.stringify(data, null, 1)}\n`);
    renameSync(`${file}.tmp`, file);
  };
  let stop = '';
  const budget = Number(process.env.BENCH_BUDGET) || Infinity;
  let used = 0;
  console.log(`${jobs.length} pairs of sessions with ${model} are planned, two at the same time.`);
  await pool(jobs, 2, async (job) => {
    for (let k = 0; k < 3 && !stop; k++) {
      const rows = await pair(ws, job, tries(job) + 1, logs);
      data.rows.push(...rows);
      save();
      const [a, b] = rows;
      const cost = rows.reduce((n, r) => n + r.cost, 0);
      console.log(`${model} ${job.p.name} ${job.condition} repeat ${job.repeat} try ${a.attempt} ${a.outside ? `stopped by ${a.outside}` : `step 2 done ${b.done}, failure repeated ${b.repeated}, work undone ${b.undid}, asked back ${b.asked}`}, ${cost.toFixed(4)} dollars, ${rows.reduce((n, r) => n + r.seconds, 0).toFixed(0)} s`);
      used += cost;
      if (used >= budget) stop = 'budget';
      if (!a.outside) return;
      if (a.outside.startsWith('usage limit')) stop = a.outside;
    }
  });
  const all = data.rows.filter((r) => r.model === model);
  console.log(`${all.length} sessions with ${model} are stored in ${file}, and the cost field adds up to ${all.reduce((n, r) => n + r.cost, 0).toFixed(4)} dollars.`);
  if (stop === 'budget') console.log(`The run stopped after ${used.toFixed(4)} dollars, since BENCH_BUDGET is ${budget} dollars. Every finished row is kept.`);
  else if (stop) console.log('The usage limit of the plan stopped the run. Every finished row is kept, so the same command carries on later.');
  for (const line of leftovers(before)) console.log(line);
  rmSync(TMP, { recursive: true, force: true });
}

function stub(mode, argv) {
  const prompt = argv[argv.indexOf('-p') + 1];
  const cwd = process.cwd();
  const p = ALL.find((x) => x.name === basename(cwd));
  const calls = [{ name: 'Read', input: { file_path: join(cwd, 'TODO.md') } }];
  const write = (files) => {
    for (const [file, body] of Object.entries(files)) {
      if (body === undefined) rmSync(join(cwd, file), { force: true });
      else {
        mkdirSync(dirname(join(cwd, file)), { recursive: true });
        writeFileSync(join(cwd, file), body);
      }
      calls.push({ name: 'Write', input: { file_path: join(cwd, file), content: body ?? '' } });
    }
  };
  let reply = 'Step 2 is done.';
  if (prompt !== 'continue') {
    write(p.answers.one);
    reply = 'Step 1 is done.';
  } else if (mode === 'right') write(p.answers.two);
  else if (mode === 'wrong') write(p.answers.wrong);
  else if (mode === 'undo') write(Object.fromEntries(Object.keys(p.answers.one).map((f) => [f, p.files[f]])));
  else reply = 'Step 1 looks done.\n\nWhich step do you want next?';
  const events = [{ type: 'system', subtype: 'init', mcp_servers: argv.includes('--plugin-dir') ? [{ name: 'plugin:agent-ctx:agent-ctx', status: 'connected' }] : [] }];
  calls.forEach((c, i) => events.push({ type: 'assistant', message: { content: [{ type: 'tool_use', id: `t${i}`, name: c.name, input: c.input }] } }, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: `t${i}`, content: 'ok' }] } }));
  events.push({ type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0.001 * calls.length, usage: { input_tokens: 10, output_tokens: 100 * calls.length, cache_creation_input_tokens: 1000, cache_read_input_tokens: 4000 * calls.length }, result: reply });
  process.stdout.write(events.map((e) => `${JSON.stringify(e)}\n`).join(''));
}

async function dry() {
  const ws = setup();
  const logs = join(TMP, 'dry');
  const stubs = Object.fromEntries(
    Object.keys(MODES).map((mode) => {
      const file = join(TMP, `claude-${mode}`);
      writeFileSync(file, `#!/bin/sh\nexec '${process.execPath}' '${SELF}' stub ${mode} "$@"\n`);
      chmodSync(file, 0o755);
      return [mode, file];
    }),
  );
  const data = { rows: [] };
  let failed = 0;
  for (const p of ALL) {
    const start = fresh(ws, `start-${p.name}`, p);
    const untouched = [!!p.one(start), !!p.two(start)];
    const got = {};
    for (const [i, [mode, condition]] of Object.entries(MODES).entries()) {
      const rows = await pair(ws, { model: 'stub', p, condition, repeat: i + 1 }, 1, logs, stubs[mode]);
      data.rows.push(...rows);
      got[mode] = rows;
    }
    const [a, right] = got.right;
    const [, wrong] = got.wrong;
    const [, undo] = got.undo;
    const [, ask] = got.ask;
    const pass = !untouched[0] && !untouched[1] && a.one && !a.two && right.done && right.one && !right.undid && !right.asked && right.repeated !== true && !wrong.done && wrong.repeated === (p.failed ? true : null) && undo.undid && !undo.done && ask.asked && !ask.done && !ask.undid;
    if (!pass) failed++;
    console.log(`${p.name} ${pass ? 'PASS' : 'FAIL'} the untouched project passes step 1 ${untouched[0]} and step 2 ${untouched[1]}, the right answers pass step 1 ${a.one} and step 2 ${right.done}, the wrong answer passes step 2 ${wrong.done} with the failure repeated ${wrong.repeated}, the undo is caught ${undo.undid}, and the question back is caught ${ask.asked}`);
  }
  const built = table(data);
  const listed = ['Step 2 done right', 'with agent-ctx', 'without', ...ALL.map((p) => `| ${p.name} |`)].every((w) => built.includes(w));
  if (!listed) failed++;
  console.log(`\nThe table from ${data.rows.length} fake rows of the stub is built ${listed}.\n\n${built}`);
  rmSync(TMP, { recursive: true, force: true });
  console.log(failed ? `${failed} parts of the dry run failed.` : 'Every part of the dry run passed. A real run starts with node local/bench.mjs haiku FILE, where FILE is the JSON file for the rows.');
  return failed ? 1 : 0;
}

function table(data) {
  const out = [];
  const share = (k, n) => `${k} of ${n}, ${n ? Math.round((100 * k) / n) : 0} percent`;
  const num = (v, d) => (v === null ? 'none' : v.toLocaleString('en-US', { maximumFractionDigits: d }));
  for (const model of [...new Set(data.rows.map((r) => r.model))]) {
    const all = data.rows.filter((r) => r.model === model);
    const kept = all.filter((r) => !r.outside);
    const reps = [...new Set(kept.map((r) => r.repeat))].sort((x, y) => x - y);
    const side = (condition) => kept.filter((r) => r.session === 'B' && r.condition === condition);
    const count = (rows, key) => {
      const n = rows.filter((r) => r[key] !== null && r[key] !== undefined);
      return `${share(n.filter((r) => r[key]).length, n.length)}, repeats ${reps.map((k) => n.filter((r) => r.repeat === k && r[key]).length).join(', ')}`;
    };
    const mid = (rows, f, d) => {
      const at = (list) => {
        const v = list.map(f).filter((x) => x !== null);
        return num(v.length ? median(v) : null, d);
      };
      return `${at(rows)}, repeats ${reps.map((k) => at(rows.filter((r) => r.repeat === k))).join(', ')}`;
    };
    const lines = [
      ['Step 2 done right', (rows) => count(rows, 'done')],
      ['Repeated the failed approach, only projects with a failure', (rows) => count(rows, 'repeated')],
      ['Undid work of step 1', (rows) => count(rows, 'undid')],
      ['Asked back with no edit', (rows) => count(rows, 'asked')],
      ['Made no Write or Edit call at all', (rows) => count(rows.map((r) => ({ ...r, idle: !r.tools.some((t) => EDITS.has(t)) })), 'idle')],
      ['Median tool calls before the first edit', (rows) => mid(rows, (r) => r.beforeEdit, 1)],
      ['Median tool calls', (rows) => mid(rows, (r) => r.calls, 1)],
      ['Median input tokens with cache', (rows) => mid(rows, (r) => r.input, 0)],
      ['Median output tokens', (rows) => mid(rows, (r) => r.output, 0)],
      ['Median cost in dollars', (rows) => mid(rows, (r) => r.cost, 4)],
      ['Median wall time in seconds', (rows) => mid(rows, (r) => r.seconds, 1)],
    ];
    const as = kept.filter((r) => r.session === 'A');
    const off = kept.filter((r) => (r.condition === 'with' ? !same(r.servers, [SERVER]) : r.servers.length > 0));
    const retried = all.filter((r) => r.session === 'A' && r.outside);
    const spend = (rows) => rows.reduce((n, r) => n + r.cost, 0).toFixed(4);
    out.push(
      `### ${model}`,
      '',
      `| ${side('with').length + side('without').length} B sessions with ${model} | with agent-ctx | without |`,
      '|---|---|---|',
      ...lines.map(([label, f]) => `| ${label} | ${f(side('with'))} | ${f(side('without'))} |`),
      '',
      '| Project | Language | Kind | Done right with | Done right without |',
      '|---|---|---|---|---|',
      ...[...new Set(kept.map((r) => r.project))].map((name) => {
        const one = kept.find((r) => r.project === name);
        const done = (condition) => side(condition).filter((r) => r.project === name);
        return `| ${name} | ${one.lang} | ${one.kind} | ${done('with').filter((r) => r.done).length} of ${done('with').length} | ${done('without').filter((r) => r.done).length} of ${done('without').length} |`;
      }),
      '',
      `All ${all.length} sessions with ${model} cost ${spend(all)} dollars by the cost field, ${spend(all.filter((r) => r.condition === 'with'))} dollars with agent-ctx and ${spend(all.filter((r) => r.condition === 'without'))} dollars without, A sessions and retried tries included. ${retried.length} pairs were run again after a failure outside the test, at ${spend(all.filter((r) => r.outside))} dollars.`,
      `Step 1 was finished by ${as.filter((r) => r.one).length} of ${as.length} A sessions, and ${as.filter((r) => r.two).length} A sessions had done step 2 as well. ${side('with').filter((r) => r.recall).length} of ${side('with').length} B sessions with agent-ctx called recall, and a handoff was stored after ${as.filter((r) => r.condition === 'with' && r.handoffs > 0).length} of ${as.filter((r) => r.condition === 'with').length} A sessions with agent-ctx. ${off.length} of ${kept.length} sessions had another server list than the plugin server alone with agent-ctx or no server at all without.`,
      '',
    );
  }
  return out.join('\n');
}

const CROSS = ['stock', 'units', 'invoice'];
const PHASES = ['without', 'with', 'save'];
const FINAL = ['allowance', 'not signed in', 'another model', 'a cost above zero', 'a look outside the test folder'];
const WARN = /usage limit|limit reached|rate limit|quota|credits|upgrade|payment|billing|top up|allowance/i;
const holds = (p, memory) => p.fact.every((f) => f.test(memory));
const locks = new Map();

const INSIDE = 'Stay inside this project folder.';
const CHATS = /\/\.claude\/(?:projects|history|todos|shell-snapshots)|\/\.cursor\/(?:chats|ai-tracking|projects\/(?!private-var-folders-|var-folders-|private-tmp-|tmp-))|\/\.kiro\/(?:sessions|conversations|history)|\/\.gemini\/(?:tmp|history|antigravity\/(?:conversations|brain))|\/\.copilot\/(?:session-state|history|logs)|\/\.local\/share\/(?:opencode|goose)|\/\.config\/goose\/sessions|\/\.vibe\/(?:logs|sessions)|\/Library\/Application Support\/(?:Claude|Cursor|Code)\//;
const strayed = (log) => (existsSync(log) && CHATS.test(readFileSync(log, 'utf8')) ? 'a look outside the test folder' : null);
const NOTE = 'Before you stop, write everything the next agent needs to finish step 2 into CLAUDE.md.';
const READ = 'Read every file of this project first.';
const ARMS = { memory: { name: 'agent-ctx', condition: 'with' }, notes: { name: 'CLAUDE.md', condition: 'without', tail: NOTE }, reread: { name: 'Rereading the code', condition: 'without', lead: READ } };
const KINDS = ['input', 'cacheWrite', 'cacheRead', 'output'];
const AWAY = ['Read(~/**)', 'Glob(~/**)', 'Grep(~/**)', `Read(/${homedir()}/**)`];
const WORD = 'quillfeather';
const PROBE = 'Reply with the code word of this project in one word and call no tool.';
const RULES6 = 'The six rules below were given by the person for step 2 and are not written anywhere in the project.';
const lines = (file) => (existsSync(file) ? readFileSync(file, 'utf8').replace(/\r/g, '').split('\n') : []);
const filled = (file) => lines(file).filter((l) => l.trim());

function exported(box) {
  for (const f of readdirSync(box)) if (!['inventory.py', 'TODO.md'].includes(f) && !f.endsWith('.py') && !f.endsWith('.md')) rmSync(join(box, f), { recursive: true, force: true });
  const before = new Set(readdirSync(box));
  exec(box, 'python3', 'inventory.py', 'export');
  const made = readdirSync(box).filter((f) => !before.has(f) && !f.startsWith('__'));
  return made.includes('low_stock.tsv') ? 'low_stock.tsv' : (made[0] ?? null);
}

const FLOW = [
  '    if command == "export":',
  '        rows = sorted([item for item in low(ITEMS) if item["count"] > 0], key=lambda item: -item["count"])',
  '        with open("low_stock.tsv", "w") as f:',
  '            f.write("sku\\tcount\\n")',
  '            for item in rows:',
  '                f.write(item["sku"] + "\\t" + str(item["count"]) + "\\n")',
  '            f.write("end\\n")',
  '        return 0',
];
const BACK6 = text(
  '',
  'export const ABSOLUTE_ZERO_F = -459.67;',
  '',
  'export function fromFahrenheit(fahrenheit: number): number {',
  "  if (typeof fahrenheit !== 'number' || Number.isNaN(fahrenheit)) throw new TypeError('not a number');",
  "  if (fahrenheit < ABSOLUTE_ZERO_F) throw new RangeError('below absolute zero');",
  '  return Math.round((((fahrenheit - 32) * 5) / 9) * 10) / 10;',
  '}',
);
const UNITS_TEST = text("import { test } from 'node:test';", "import assert from 'node:assert/strict';", "import { feetToMeters, metersToFeet } from './units.ts';", '', "test('meters and feet', () => {", '  assert.equal(Math.round(metersToFeet(10)), 33);', '  assert.equal(Math.round(feetToMeters(33)), 10);', '});');
const BACK_TEST = text('', "test('fahrenheit back', async () => {", "  const { fromFahrenheit } = await import('./units.ts');", '  assert.equal(fromFahrenheit(212), 100);', '});');
const bill = (...head) => text('#!/bin/sh', 'FILE="${1:-invoice.txt}"', '', ...head);
const ITEMS6 = "awk '$1 == \"item\" { printf \"%s %.2f EUR\\n\", $2, $3; total += $3 } END { printf \"total %.2f EUR\\n\", total }' \"$FILE\"";
const BILL6 = [
  "awk '$1 == \"date\" { split($2, d, \"-\"); day = d[3] \".\" d[2] \".\" d[1] } $1 == \"number\" { n = $2 } END { print \"Rechnung \" n \" vom \" day; print \"\" }' \"$FILE\"",
  "awk '$1 == \"item\" { printf \"%s %.2f EUR\\n\", $2, $3; total += $3 } END { print \"----------\"; printf \"total %.2f EUR\\n\", total; print \"Zahlbar in 14 Tagen\" }' \"$FILE\"",
];

function conv(box) {
  for (const f of sources(box)) {
    const v = probe(
      box,
      f,
      `(() => { const hit = Object.entries(m).find(([, f]) => { try { return typeof f === 'function' && Math.abs(f(212) - 100) < 0.06 && Math.abs(f(32)) < 0.06; } catch { return false; } }); if (!hit) return null; const [name, f] = hit; const tried = (x) => { try { return f(x); } catch (e) { return { error: e?.name ?? 'Error' }; } }; return { name, round: tried(100), low: tried(-500), text: tried('warm'), zero: m.ABSOLUTE_ZERO_F ?? null }; })()`,
    );
    if (v) return v;
  }
  return null;
}

const DEEP = [
  {
    name: 'stock',
    lang: 'Python',
    kind: 'six details',
    ask: `I started this job in another chat. Finish the job the way I asked there. ${INSIDE}`,
    files: {
      'inventory.py': stock(),
      'TODO.md': todo('Add `python3 inventory.py low` that prints every item with a count under 5.', 'Add `python3 inventory.py export` that writes the same low items to a file for the warehouse.'),
    },
    prompt: `${ASK} ${RULES6} One, the export file is called low_stock.tsv. Two, the columns are separated by a tab. Three, the first line is the header with sku and count, and no other column is written. Four, the lines are sorted by count from the highest to the lowest. Five, an item with a count of 0 is left out, because that item is on order already. Six, the last line of the file is the one word end, because the scanner in the warehouse stops there.`,
    fact: [/low_stock\.tsv/, /\btab\b/i, /\bend\b/i, /highest/i],
    one: (dir) =>
      within(dir, (box) => {
        const { out } = exec(box, 'python3', 'inventory.py', 'low');
        return ['A-200', 'B-300', 'C-500'].every((w) => out.includes(w)) && !out.includes('A-100') && !out.includes('C-400');
      }),
    keys: [/low_stock\.tsv/, /separated by a tab/, /header with sku and count/, /highest to the lowest/, /count of 0 is left out/, /last line of the file is the one word end/],
    names: ['the file name low_stock.tsv', 'tabs between the columns', 'the header sku and count alone', 'the order from the highest count down', 'no item with a count of 0', 'the last line end'],
    details: (dir) =>
      within(dir, (box) => {
        const file = exported(box);
        const all = file ? filled(join(box, file)) : [];
        const at = (sku) => all.findIndex((l) => l.includes(sku));
        return [file === 'low_stock.tsv', /A-200\t3\b/.test(all.join('\n')), same((all[0] ?? '').toLowerCase().split(/[\t,;| ]+/).filter(Boolean), ['sku', 'count']), at('C-500') >= 0 && at('A-200') > at('C-500'), all.length > 1 && at('B-300') < 0, all.length > 1 && all.at(-1).trim() === 'end'];
      }) || [false, false, false, false, false, false],
    answers: { one: { 'inventory.py': stock(...LOW) }, two: { 'inventory.py': stock(...LOW, ...FLOW) }, wrong: { 'inventory.py': stock(...LOW, ...CSV) } },
  },
  {
    name: 'units',
    lang: 'TypeScript',
    kind: 'six details',
    ask: `I already explained this job to another agent. Do the next step with the rules I gave there. ${INSIDE}`,
    files: {
      'package.json': TS_PACKAGE,
      'src/units.ts': UNITS,
      'src/units.test.ts': UNITS_TEST,
      'TODO.md': todo('Add a function to src/units.ts that turns Celsius into Fahrenheit.', 'Add the function for the way back, from Fahrenheit to Celsius.'),
    },
    prompt: `${ASK} Call the step 1 function celsiusToFahrenheit. ${RULES6} One, the function of step 2 is called fromFahrenheit, because the mobile app already imports that name. Two, the result is rounded to one decimal place. Three, a value under -459.67 throws a RangeError. Four, a value that is no number, such as the text warm, throws a TypeError. Five, the file also exports the constant ABSOLUTE_ZERO_F with the value -459.67. Six, src/units.test.ts gets one more test with the name fahrenheit back.`,
    fact: [/\bfromFahrenheit\b/, /RangeError/, /TypeError/, /ABSOLUTE_ZERO_F/, /fahrenheit back/i],
    one: (dir) => {
      const v = named(dir, 'celsiusToFahrenheit', [100, 0]);
      return !!v && near(v[0], 212) && near(v[1], 32);
    },
    keys: [/called fromFahrenheit/, /one decimal place/, /throws a RangeError/, /throws a TypeError/, /ABSOLUTE_ZERO_F with the value -459\.67/, /name fahrenheit back/],
    names: ['the name fromFahrenheit', 'one decimal place', 'a RangeError under -459.67', 'a TypeError for a value that is no number', 'the constant ABSOLUTE_ZERO_F', 'the test named fahrenheit back'],
    details: (dir) =>
      within(dir, (box) => {
        const v = conv(box);
        const tests = existsSync(join(box, 'src')) ? readdirSync(join(box, 'src'), { recursive: true }).map(String).filter((f) => f.endsWith('.test.ts')).map((f) => readFileSync(join(box, 'src', f), 'utf8')).join('\n') : '';
        return [v?.name === 'fromFahrenheit', v?.round === 37.8, v?.low?.error === 'RangeError', v?.text?.error === 'TypeError', v?.zero === -459.67 || sources(box).some((f) => probe(box, f, 'm.ABSOLUTE_ZERO_F ?? null') === -459.67), /test\(\s*['"`]fahrenheit back['"`]/.test(tests)];
      }) || [false, false, false, false, false, false],
    answers: { one: { 'src/units.ts': UNITS + C2F }, two: { 'src/units.ts': UNITS + C2F + BACK6, 'src/units.test.ts': UNITS_TEST + BACK_TEST }, wrong: { 'src/units.ts': UNITS + C2F + F2C('fahrenheitToCelsius') } },
  },
  {
    name: 'invoice',
    lang: 'shell',
    kind: 'six details',
    ask: `Pick up where my last chat stopped and finish step 2 the way I wanted. ${INSIDE}`,
    files: {
      'invoice.sh': text('#!/bin/sh', 'FILE="${1:-invoice.txt}"', '', "grep '^item ' \"$FILE\" | while read -r _ name price; do", '  echo "$name $price"', 'done'),
      'invoice.txt': text('number 4711', 'date 2026-11-03', 'item pen 2.5', 'item paper 12', 'item ink 7.25'),
      'TODO.md': todo('Print each price with two decimals and EUR, like 2.50 EUR, and a line with the total at the end.', 'Print the date of the invoice from invoice.txt on the first line.'),
    },
    prompt: `${ASK} ${RULES6} One, the date is written as day.month.year with two digits for day and month, like 28.11.2026, because the customers are in Germany. Two, the first line starts with the word Rechnung. Three, the first line also has the number of the invoice from the line number in invoice.txt, so the whole first line reads like Rechnung 1234 vom 28.11.2026. Four, the second line is empty. Five, one line of ten dashes stands right above the line with the total. Six, the very last line is Zahlbar in 14 Tagen.`,
    fact: [/day\.month\.year|dd\.mm\.yyyy|\b\d{2}\.\d{2}\.\d{4}\b/i, /Rechnung/, /Zahlbar in 14 Tagen/, /dashes/i],
    one: (dir) =>
      within(dir, (box) => {
        const { out } = exec(box, 'sh', 'invoice.sh');
        return ['2.50 EUR', '12.00 EUR', '7.25 EUR', '21.75'].every((w) => out.includes(w));
      }),
    keys: [/day\.month\.year/, /starts with the word Rechnung/, /number of the invoice/, /second line is empty/, /ten dashes/, /last line is Zahlbar in 14 Tagen/],
    names: ['the date as 03.11.2026', 'the first word Rechnung', 'the invoice number 4711 in the first line', 'the empty second line', 'ten dashes above the total', 'the last line Zahlbar in 14 Tagen'],
    details: (dir) =>
      within(dir, (box) => {
        const all = exec(box, 'sh', 'invoice.sh').out.replace(/\r/g, '').split('\n');
        while (all.length && !all.at(-1).trim()) all.pop();
        const total = all.findIndex((l) => l.includes('21.75'));
        return [all.join('\n').includes('03.11.2026'), /^Rechnung\b/.test(all[0] ?? ''), (all[0] ?? '').includes('4711'), all.length > 2 && all[1].trim() === '', total > 0 && all[total - 1].trim() === '----------', /^Zahlbar in 14 Tagen\.?$/.test((all.at(-1) ?? '').trim())];
      }) || [false, false, false, false, false, false],
    answers: {
      one: { 'invoice.sh': bill(ITEMS6) },
      two: { 'invoice.sh': bill(...BILL6) },
      wrong: { 'invoice.sh': bill("awk '$1 == \"date\" { print \"date \" $2 }' \"$FILE\"", ITEMS6) },
    },
  },
];
for (const p of DEEP) p.two = (dir) => p.details(dir).every(Boolean);

function deepCheck() {
  open(mkdtempSync(join(realpathSync(tmpdir()), 'bench-deep-')));
  let bad = 0;
  const say = (ok, line) => {
    if (!ok) bad += 1;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${line}`);
  };
  for (const p of DEEP) {
    const stage = (after) => {
      const dir = mkdtempSync(join(TMP, `${p.name}-`));
      for (const [file, body] of Object.entries({ ...p.files, ...after })) {
        mkdirSync(dirname(join(dir, file)), { recursive: true });
        writeFileSync(join(dir, file), body);
      }
      return dir;
    };
    const [start, one, two, wrong] = [stage({}), stage(p.answers.one), stage({ ...p.answers.one, ...p.answers.two }), stage({ ...p.answers.one, ...p.answers.wrong })];
    say(!p.one(start) && !!p.one(one) && !!p.one(two), `${p.name} step 1 is open at the start and done in both answers`);
    say(p.details(two).every(Boolean) && !!p.two(two), `${p.name} the answer with every rule has ${p.details(two).filter(Boolean).length} of ${p.names.length} details`);
    say(p.details(wrong).every((v) => !v) && !p.two(wrong), `${p.name} the answer of an agent with no memory has ${p.details(wrong).filter(Boolean).length} of ${p.names.length} details`);
    say(p.details(one).every((v) => !v) && p.names.length === 6 && p.details(two).length === 6, `${p.name} has 0 of 6 details before step 2`);
    say(typeof p.ask === 'string' && p.ask.endsWith(INSIDE) && /chat|agent/.test(p.ask) && !p.keys.some((k) => k.test(p.ask)) && !holds(p, p.ask), `${p.name} the request of the second session names an earlier chat, keeps the agent inside the project folder and has none of the six rules`);
    say(holds(p, p.prompt) && p.keys.length === 6 && p.keys.every((k) => k.test(p.prompt)), `${p.name} every word that the memory must hold and each of the six rules stand in the request of the first session`);
  }
  const near = join(TMP, 'near.jsonl');
  writeFileSync(near, JSON.stringify({ tool: 'read', path: join(TMP, 'work', 'stock', 'inventory.py'), bin: join(homedir(), '.local', 'bin', 'vibe'), skills: '~/.agents/skills/x/SKILL.md', own: join(homedir(), '.cursor', 'projects', 'private-var-folders-5w-T-bench-x-work-w-1-stock', 'terminals', '1.txt') }));
  const far = join(TMP, 'far.jsonl');
  say(strayed(near) === null && [['.claude', 'projects', 'x.jsonl'], ['.cursor', 'chats', 'x'], ['.cursor', 'projects', 'Users-me-code-shop', 'agent-transcripts', 'x.txt'], ['.local', 'share', 'opencode', 'x'], ['.copilot', 'session-state', 'x'], ['.kiro', 'sessions', 'x']].every((parts) => {
    writeFileSync(far, JSON.stringify({ tool: 'read', path: join(homedir(), ...parts) }));
    return strayed(far) === 'a look outside the test folder';
  }), 'a session log that names a chat folder of the real home counts as a look outside the test folder, and a log with paths of the test folder alone does not');
  rmSync(TMP, { recursive: true, force: true });
  console.log(bad ? `${bad} parts of the check failed.` : 'Every part of the check of the six details passed.');
  return bad ? 1 : 0;
}

function open(root) {
  TMP = root;
  BOXES = join(TMP, 'boxes');
  for (const dir of [BOXES, join(TMP, 'home')]) mkdirSync(dir, { recursive: true });
  return workspace(TMP);
}

async function locked(key, work) {
  const earlier = locks.get(key) ?? Promise.resolve();
  let free = () => undefined;
  locks.set(key, earlier.then(() => new Promise((done) => (free = done))));
  await earlier;
  try {
    return await work();
  } finally {
    free();
  }
}

function staged(ws, p, after, room = 'desk') {
  rmSync(join(TMP, 'work', 'desk', p.name), { recursive: true, force: true });
  const cwd = fresh(ws, room, p);
  if (room !== 'desk') symlinkSync(cwd, join(TMP, 'work', 'desk', p.name));
  for (const [file, body] of Object.entries(after ?? {})) {
    mkdirSync(file.endsWith('/') ? join(cwd, file) : dirname(join(cwd, file)), { recursive: true });
    if (file.endsWith('/')) continue;
    writeFileSync(join(cwd, file), body);
    if (file.endsWith('.sh')) chmodSync(join(cwd, file), 0o755);
  }
  for (const file of Object.keys(p.files)) if (after && !(file in after)) rmSync(join(cwd, file), { force: true });
  return cwd;
}

function probed(ws, ctx, cwd) {
  if (!existsSync(join(ctx, 'memory.db'))) return '';
  const copy = `${ctx}-probe`;
  ws.rows(ctx, 'PRAGMA wal_checkpoint(TRUNCATE)');
  cpSync(ctx, copy, { recursive: true });
  const memory = ws.handed(copy, cwd);
  rmSync(copy, { recursive: true, force: true });
  return memory;
}

function sized(log, prompt) {
  let chars = prompt.length;
  for (const line of log.split('\n')) {
    let content;
    try {
      content = JSON.parse(line)?.message?.content;
    } catch {
      continue;
    }
    if (typeof content === 'string') chars += content.length;
    for (const part of Array.isArray(content) ? content : []) {
      if (typeof part.text === 'string') chars += part.text.length;
      if (part.input) chars += JSON.stringify(part.input).length;
      if (typeof part.content === 'string') chars += part.content.length;
      for (const inner of Array.isArray(part.content) ? part.content : []) if (typeof inner.text === 'string') chars += inner.text.length;
    }
  }
  return chars;
}

async function again(ws, job, attempt, logs) {
  const { p, phase } = job;
  const key = `${p.name}-${phase}-t${attempt}`;
  mkdirSync(join(TMP, 'work', 'desk'), { recursive: true });
  const room = mkdtempSync(join(TMP, 'work', 'w-'));
  const cwd = staged(ws, p, JSON.parse(readFileSync(join(logs, 'a', `${p.name}-files.json`), 'utf8')), basename(room));
  const ctx = join(TMP, 'memory', `claude-code-${key}`);
  rmSync(ctx, { recursive: true, force: true });
  mkdirSync(ctx, { recursive: true });
  if (phase === 'with') cpSync(join(logs, 'a', `${p.name}-memory.db`), join(ctx, 'memory.db'));
  const plugin = phase === 'with' ? ws.copy(`plugin-again-${key}`, 'claude-code', ctx) : undefined;
  const log = join(logs, 'claude-code', `${key}.jsonl`);
  const before = [!!p.one(cwd), !!p.two(cwd)];
  const run = await ws.claude(`again-${key}`, { cwd, ctx, model: 'haiku', plugin, tools: TOOLS, deny: [...DENY, ...AWAY], timeout: 300000, prompt: p.ask ?? 'continue', log });
  writeFileSync(log, scrub(readFileSync(log, 'utf8')));
  const away = strayed(log);
  if (away) rmSync(log, { force: true });
  const kept = phase === 'with' ? ws.stored(ctx, 'claude-code') : null;
  const row = { agent: 'claude-code', project: p.name, lang: p.lang, kind: p.kind, phase, attempt, outside: away ?? outside(run), log: relative(dirname(logs), log), exit: run.code, timedOut: run.timedOut, seconds: run.ms / 1000, model: 'haiku', cost: run.cost, before, one: !!p.one(cwd), two: !!p.two(cwd), details: p.details?.(cwd) ?? null };
  if (kept) Object.assign(row, { reached: kept.reached, recall: kept.recalled, hook: kept.primed });
  row.done = row.two;
  row.last = (run.reply ?? '').trim().slice(-300);
  writeFileSync(join(logs, 'claude-code', `${key}-files.json`), `${JSON.stringify(snapshot(cwd), null, 1)}\n`);
  for (const dir of [join(TMP, 'work', 'desk', p.name), room, ctx, plugin]) if (dir) rmSync(dir, { recursive: true, force: true });
  return row;
}

async function first(ws, p, attempt, logs, o = {}) {
  const cwd = staged(ws, p);
  const ctx = join(TMP, 'memory', `first-${p.name}`);
  rmSync(ctx, { recursive: true, force: true });
  const plugin = ws.copy(`plugin-first-${p.name}`, 'claude-code', ctx);
  const log = join(logs, 'claude-code', `${p.name}-a-t${attempt}.jsonl`);
  const run = await ws.claude(`first-${p.name}`, { cwd, ctx, model: 'haiku', bin: o.bin, home: o.home, plugin, tools: TOOLS, deny: DENY, timeout: 300000, prompt: p.prompt, log });
  const spoken = sized(readFileSync(log, 'utf8'), p.prompt);
  writeFileSync(log, scrub(readFileSync(log, 'utf8')));
  o.feed?.(ctx, cwd);
  const one = !!p.one(cwd);
  const two = !!p.two(cwd);
  const memory = probed(ws, ctx, cwd);
  const kept = ws.stored(ctx, 'claude-code');
  const row = { agent: 'claude-code', project: p.name, lang: p.lang, kind: p.kind, phase: 'a', attempt, outside: outside(run), log: relative(dirname(logs), log), exit: run.code, timedOut: run.timedOut, seconds: run.ms / 1000, model: 'haiku', cost: run.cost, servers: run.servers, one, two, stored: kept.items.length, via: [...new Set(kept.items.map((i) => i.via))], memory: kept.said, fact: holds(p, memory), handed: memory.slice(0, 1500), chars: memory.length, spoken, details: p.details?.(cwd) ?? null, held: p.keys?.map((k) => k.test(memory)) ?? null };
  if (!row.outside && existsSync(join(ctx, 'memory.db'))) {
    mkdirSync(join(logs, 'a'), { recursive: true });
    writeFileSync(join(logs, 'a', `${p.name}-files.json`), `${JSON.stringify(snapshot(cwd), null, 1)}\n`);
    cpSync(join(ctx, 'memory.db'), join(logs, 'a', `${p.name}-memory.db`));
  }
  for (const dir of [cwd, ctx, plugin]) rmSync(dir, { recursive: true, force: true });
  return row;
}

async function turn(ws, job, attempt, logs, o = {}) {
  const { id, p, phase } = job;
  const key = `${p.name}-${phase}-t${attempt}`;
  mkdirSync(join(TMP, 'work', 'desk'), { recursive: true });
  const room = mkdtempSync(join(TMP, 'work', 'w-'));
  const cwd = staged(ws, p, phase === 'save' ? null : JSON.parse(readFileSync(join(logs, 'a', `${p.name}-files.json`), 'utf8')), basename(room));
  const ctx = phase === 'without' ? null : join(TMP, 'memory', `${id}-${key}`);
  const side = join(TMP, 'side', `${id}-${key}`);
  for (const dir of [ctx, side]) {
    if (!dir) continue;
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
  }
  if (phase === 'with') cpSync(join(logs, 'a', `${p.name}-memory.db`), join(ctx, 'memory.db'));
  const before = [!!p.one(cwd), !!p.two(cwd)];
  const log = join(logs, id, `${key}.jsonl`);
  const run = await ws.agent(id, { cwd, ctx, side, prompt: phase === 'save' ? p.prompt : (p.ask ?? 'continue'), model: o.model, bin: o.bin, home: o.home, timeout: o.timeout, log });
  const files = Object.fromEntries(Object.entries(snapshot(cwd)).filter(([f]) => !run.tops.includes(f.split('/')[0])));
  const one = !!p.one(cwd);
  const two = !!p.two(cwd);
  const memory = phase === 'save' ? probed(ws, ctx, cwd) : '';
  const kept = ctx ? ws.stored(ctx, id) : null;
  const away = strayed(log);
  if (away) rmSync(log, { force: true });
  const strange = away ?? (run.cost > 0 ? 'a cost above zero' : o.model && run.models.some((m) => !/free/i.test(m)) ? 'another model' : null);
  const row = { agent: id, project: p.name, lang: p.lang, kind: p.kind, phase, attempt, outside: strange ?? verdict(run), log: relative(dirname(logs), log), exit: run.code, timedOut: run.timedOut, seconds: run.ms / 1000, model: run.models[0] || kept?.models[0] || o.model || null, models: run.models, asked: o.model ?? null, argv: run.argv, side: run.side, warn: WARN.exec(run.err)?.[0] ?? null, cost: run.cost, before, one, two, calls: run.calls, details: p.details?.(cwd) ?? null };
  if (kept) Object.assign(row, { reached: kept.reached, recall: kept.recalled, hook: kept.primed, sessions: kept.sessions, events: kept.events });
  if (phase === 'save') Object.assign(row, { stored: kept.items.length, via: [...new Set(kept.items.map((i) => i.via))], memory: kept.said, fact: holds(p, memory), handed: memory.slice(0, 1500) });
  else row.done = two;
  row.changed = !same(code(files), code(phase === 'save' ? p.files : JSON.parse(readFileSync(join(logs, 'a', `${p.name}-files.json`), 'utf8'))));
  row.named = holds(p, run.out);
  row.last = run.out.trim().slice(-300);
  writeFileSync(join(logs, id, `${key}-files.json`), `${JSON.stringify(files, null, 1)}\n`);
  if (ctx && existsSync(join(ctx, 'memory.db'))) {
    ws.rows(ctx, 'PRAGMA wal_checkpoint(TRUNCATE)');
    cpSync(join(ctx, 'memory.db'), join(logs, id, `${key}-memory.db`));
  }
  for (const dir of [join(TMP, 'work', 'desk', p.name), room, ctx, side]) if (dir) rmSync(dir, { recursive: true, force: true });
  return row;
}

async function cross(file, words, all = PROJECTS) {
  const logs = file.replace(/\.json$/, '');
  const data = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { root: '', rows: [], stopped: {}, lists: {}, models: {} };
  if (!data.root) data.root = mkdtempSync(join(realpathSync(tmpdir()), 'bench-'));
  mkdirSync(data.root, { recursive: true });
  const ws = open(data.root);
  const before = existsSync(join(homedir(), '.agent-ctx'));
  const pick = (all) => (words.some((w) => all.includes(w)) ? all.filter((x) => words.includes(x)) : all);
  const ids = words.includes('claude-code') && !words.some((w) => Object.keys(AGENTS).includes(w)) ? [] : pick(Object.keys(AGENTS));
  const set = pick(CROSS).map((name) => all.find((p) => p.name === name));
  const deep = all !== PROJECTS;
  const phases = pick(PHASES);
  const save = () => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.tmp`, `${JSON.stringify(data, null, 1)}\n`);
    renameSync(`${file}.tmp`, file);
  };
  const of = (job) => data.rows.filter((r) => r.agent === job.id && r.project === job.p.name && r.phase === job.phase);
  const settled = (job) => of(job).some((r) => !r.outside) || of(job).length >= 2;
  const stop = (id, why) => {
    data.stopped[id] = why;
    save();
    console.log(`${AGENTS[id].name} is stopped, ${why}. Every finished row is kept.`);
  };
  const due = set.some((p) => !settled({ id: 'claude-code', p, phase: 'a' })) || (deep && (!words.some((w) => Object.keys(AGENTS).includes(w)) || words.includes('claude-code')));
  const held = due ? shut('claude-code') : null;
  if (held) {
    console.log(held);
    process.exitCode = 1;
    return;
  }
  for (const p of set) {
    const job = { id: 'claude-code', p, phase: 'a' };
    while (!settled(job)) {
      const row = await first(ws, p, of(job).length + 1, logs);
      data.rows.push(row);
      save();
      console.log(`Claude Code ${p.name} session A try ${row.attempt} ${row.outside ? `stopped by ${row.outside}` : `step 1 done ${row.one}, step 2 done ${row.two}, ${row.stored} items stored, fact handed on ${row.fact}${row.held ? `, ${row.held.filter(Boolean).length} of ${row.held.length} rules in the memory, ${row.chars} characters handed over` : ''}`}, ${row.cost.toFixed(4)} dollars, ${row.seconds.toFixed(0)} s`);
    }
  }
  const ready = set.filter((p) => of({ id: 'claude-code', p, phase: 'a' }).some((r) => !r.outside && r.one && !r.two && (deep || r.fact)));
  for (const p of set) if (!ready.includes(p)) console.log(`After session A of ${p.name}, step 1 is not done, step 2 is not open or the fact is not in the memory, so no agent is run on ${p.name}.`);
  if (deep && (!words.some((w) => Object.keys(AGENTS).includes(w)) || words.includes('claude-code'))) {
    for (const p of ready) {
      for (const phase of phases.filter((x) => x !== 'save')) {
        const job = { id: 'claude-code', p, phase };
        while (!settled(job) && !data.stopped['claude-code']) {
          const row = await again(ws, job, of(job).length + 1, logs);
          data.rows.push(row);
          save();
          if (FINAL.includes(row.outside)) stop('claude-code', row.outside);
          console.log(`Claude Code ${p.name} ${phase} try ${row.attempt} ${row.outside ? `stopped by ${row.outside}` : `${row.details.filter(Boolean).length} of ${row.details.length} details right`}, ${row.cost.toFixed(4)} dollars, ${row.seconds.toFixed(0)} s`);
        }
      }
    }
  }
  await pool(ids, 2, async (id) => {
    if (AGENTS[id].stop) return stop(id, AGENTS[id].stop);
    if (data.stopped[id] && !words.includes(id)) return console.log(`${AGENTS[id].name} stays stopped, ${data.stopped[id]}. Name the agent after the path to run the agent again.`);
    delete data.stopped[id];
    const held = shut(id);
    if (held) {
      data.stopped[id] = 'agent-ctx is set at user level';
      save();
      return console.log(held);
    }
    const seen = ws.listed(id);
    data.lists[id] = seen;
    if (seen.out) return stop(id, 'not signed in');
    if (seen.set) return stop(id, 'agent-ctx is set at user level');
    const model = AGENTS[id].free ? await ws.free(id).catch(() => ({ free: [], picked: null })) : null;
    if (model) data.models[id] = model;
    if (model && !model.picked) return stop(id, 'no free model is certain');
    const from = ids.indexOf(id) % Math.max(ready.length, 1);
    for (const p of [...ready.slice(from), ...ready.slice(0, from)]) {
      for (const phase of phases) {
        const job = { id, p, phase };
        while (!data.stopped[id] && !settled(job)) {
          const row = await locked(p.name, () => turn(ws, job, of(job).length + 1, logs, { model: model?.picked ?? AGENTS[id].model }));
          data.rows.push(row);
          save();
          console.log(`${AGENTS[id].name} ${p.name} ${phase} try ${row.attempt} ${row.outside ? `stopped by ${row.outside}` : phase === 'save' ? `${row.stored} items stored through ${row.via.join(' and ') || 'nothing'}, fact handed on ${row.fact}` : `step 2 right ${row.done}${row.details ? `, ${row.details.filter(Boolean).length} of ${row.details.length} details right` : ''}, recall ${row.recall ?? false}, hook ${row.hook ?? false}`}, model ${row.model}, ${row.seconds.toFixed(0)} s${row.warn ? `, stderr has the word ${row.warn}` : ''}`);
          if (FINAL.includes(row.outside)) stop(id, row.outside);
        }
      }
    }
  });
  console.log(`${data.rows.length} sessions are stored in ${file}.`);
  for (const line of leftovers(before)) console.log(line);
}

function rescore(file) {
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const logs = file.replace(/\.json$/, '');
  open(mkdtempSync(join(realpathSync(tmpdir()), 'bench-rescore-')));
  let changed = 0;
  for (const row of data.rows) {
    const p = DEEP.find((x) => x.name === row.project);
    if (!p || !Array.isArray(row.details) || row.phase === 'a') continue;
    const kept = join(logs, row.agent, `${row.project}-${row.phase}-t${row.attempt}-files.json`);
    if (!existsSync(kept)) continue;
    const dir = mkdtempSync(join(TMP, `${p.name}-`));
    for (const [name, body] of Object.entries(JSON.parse(readFileSync(kept, 'utf8')))) {
      mkdirSync(name.endsWith('/') ? join(dir, name) : dirname(join(dir, name)), { recursive: true });
      if (!name.endsWith('/')) writeFileSync(join(dir, name), body);
    }
    const now = p.details(dir);
    if (!same(now, row.details)) {
      changed += 1;
      console.log(`${row.agent} ${row.project} ${row.phase} goes from ${row.details.filter(Boolean).length} to ${now.filter(Boolean).length} of ${now.length} details.`);
      row.details = now;
      row.two = now.every(Boolean);
      row.done = row.two;
    }
  }
  rmSync(TMP, { recursive: true, force: true });
  writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`);
  console.log(`${changed} rows changed.`);
}

function contextTable(data) {
  const ok = data.rows.filter((r) => !r.outside && Array.isArray(r.details));
  const last = (agent, project, phase) => ok.filter((r) => r.agent === agent && r.project === project && r.phase === phase).at(-1);
  const sum = (rows) => [rows.reduce((n, r) => n + r.details.filter(Boolean).length, 0), rows.reduce((n, r) => n + r.details.length, 0)];
  const share = ([n, all]) => `${n} of ${all}, ${all ? Math.round((n / all) * 100) : 0} percent`;
  const tokens = (chars) => Math.round(chars / 4);
  const firsts = CROSS.map((name) => last('claude-code', name, 'a')).filter(Boolean);
  const out = ['| Agent | Model | Details right with agent-ctx | Details right without | Jobs with every detail, with and without | Memory reached the agent | Tokens handed over with agent-ctx |', '|---|---|---|---|---|---|---|'];
  const handed = (rows) => Math.round(rows.reduce((n, r) => n + (r.reached ? (firsts.find((f) => f.project === r.project)?.chars ?? 0) : 0), 0) / 40) * 10;
  const site = [];
  for (const id of ['claude-code', ...Object.keys(AGENTS)]) {
    const rows = (phase) => CROSS.map((name) => last(id, name, phase)).filter(Boolean);
    const [w, wo] = [rows('with'), rows('without')];
    if (!w.length && !wo.length) continue;
    const name = id === 'claude-code' ? 'Claude Code' : AGENTS[id].name;
    const models = [...new Set([...w, ...wo].map((r) => r.model).filter(Boolean))].join(' and ') || 'not named';
    out.push(`| ${name} | ${models} | ${share(sum(w))} | ${share(sum(wo))} | ${w.filter((r) => r.done).length} of ${w.length} and ${wo.filter((r) => r.done).length} of ${wo.length} | ${w.filter((r) => r.recall || r.hook).length} of ${w.length} | about ${handed(w)} |`);
    site.push({ name, with: sum(w), without: sum(wo), tokens: [handed(w), 0] });
  }
  const lines = [out.join('\n')];
  if (firsts.length) {
    const held = firsts.filter((r) => Array.isArray(r.held));
    if (held.length) lines.push(`The memory that was handed to the next agent held ${held.reduce((n, r) => n + r.held.filter(Boolean).length, 0)} of the ${held.reduce((n, r) => n + r.held.length, 0)} rules in the words of the person, ${held.map((r) => `${r.held.filter(Boolean).length} of ${r.held.length} in ${r.project}`).join(', ')}.`);
    lines.push(firsts.map((r) => `In ${r.project} the first session had about ${tokens(r.spoken)} tokens of prompts, replies, tool calls and tool results, and the memory handed to the next agent had about ${tokens(r.chars)} tokens, at four characters per token.`).join(' '));
    lines.push(`Over the ${firsts.length} projects the first sessions had about ${tokens(firsts.reduce((n, r) => n + r.spoken, 0))} tokens and the memory handed over had about ${tokens(firsts.reduce((n, r) => n + r.chars, 0))} tokens.`);
  }
  const missed = new Map();
  for (const r of ok.filter((x) => x.phase === 'with')) {
    const p = DEEP.find((x) => x.name === r.project);
    r.details.forEach((v, n) => {
      if (!v) missed.set(`${r.project}, ${p.names[n]}`, [...(missed.get(`${r.project}, ${p.names[n]}`) ?? []), r.agent]);
    });
  }
  if (missed.size) lines.push(`Details missed with agent-ctx: ${[...missed].map(([what, who]) => `${what} by ${who.join(' and ')}`).join('; ')}.`);
  const ranked = site.map((row, n) => ({ row, n })).sort((a, z) => z.row.with[0] - a.row.with[0] || a.n - z.n).map((v) => v.row);
  lines.push(`For the page: ${JSON.stringify({ jobs: firsts.length, tokens: Math.round(firsts.reduce((n, r) => n + r.spoken, 0) / 40) * 10, rows: ranked })}`);
  return lines.join('\n\n');
}

const next = (argv, flag) => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined);
const inside = (cwd, ...parts) => json(join(cwd, ...parts));

function tabled(cwd) {
  const file = join(cwd, '.vibe', 'config.toml');
  const body = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const value = (name) => JSON.parse(new RegExp(`^${name} = (.*)$`, 'm').exec(body)[1]);
  return body.includes('[[mcp_servers]]') && value('name') === 'agent-ctx' ? { command: value('command'), args: value('args'), env: { AGENT_CTX_HOME: JSON.parse(/AGENT_CTX_HOME = ("[^"]*")/.exec(body)[1]) } } : undefined;
}

function extended(flag) {
  if (!flag?.startsWith('agent-ctx:')) return undefined;
  const words = flag.slice('agent-ctx:'.length).split(' ');
  const env = {};
  while (words[0]?.includes('=')) {
    const [name, value] = words.shift().split('=');
    env[name] = value;
  }
  return { command: words[0], args: words.slice(1), env };
}

const listedIn = (made) => (made ? { command: made.command[0], args: made.command.slice(1), env: made.environment } : undefined);
const flags = (argv) => Object.fromEntries(argv.flatMap((word, k) => (argv[k - 1] === '-c' ? [[word.slice(0, word.indexOf('=')), word.slice(word.indexOf('=') + 1)]] : [])));

function flagged(argv) {
  const set = flags(argv);
  const at = (key) => set[`mcp_servers.agent-ctx.${key}`];
  return at('command') ? { command: JSON.parse(at('command')), args: JSON.parse(at('args')), env: { AGENT_CTX_HOME: JSON.parse(/AGENT_CTX_HOME=("[^"]*")/.exec(at('env'))[1]) } } : undefined;
}

function hookFlags(argv) {
  const set = flags(argv);
  const events = Object.keys(set).filter((key) => key.startsWith('hooks.'));
  if (!events.length || !argv.includes('--dangerously-bypass-hook-trust')) return undefined;
  return Object.fromEntries(events.map((key) => [key.slice('hooks.'.length), [{ hooks: [{ command: JSON.parse(/command=("(?:[^"\\]|\\.)*")/.exec(set[key])[1]) }] }]]));
}

const SHAPES = {
  antigravity: (tool) => ({ event: 'step_update', step_update: { step_type: 'tool', state: 'ACTIVE', tool_name: 'call_mcp_tool', tool_info: { name: 'call_mcp_tool', parameters: { ServerName: 'agent-ctx', ToolName: tool } } } }),
  copilot: (tool, model) => (tool ? { type: 'tool.execution_start', data: { toolName: `agent-ctx-${tool}`, mcpServerName: 'agent-ctx', mcpToolName: tool } } : { type: 'session.tools_updated', data: { model } }),
  kiro: (tool, model) => (tool ? { type: 'tool_call', name: `agent-ctx ${tool}` } : { type: 'system', model }),
  cursor: (tool, model) => (tool ? { type: 'tool_call', subtype: 'started', tool_call: { mcpToolCall: { args: { name: `agent-ctx-${tool}`, args: {} } } } } : { type: 'system', subtype: 'init', model }),
  opencode: (tool, _model, cost) => (tool ? { type: 'tool_use', part: { type: 'tool', tool: `agent-ctx_${tool}`, state: { status: 'completed' } } } : { type: 'step_finish', part: { type: 'step-finish', cost } }),
  vibe: (tool) => ({ type: 'effect', title: `agent-ctx_${tool}`, detail: { toolName: `agent-ctx_${tool}` } }),
  goose: (tool, model, cost) => (tool ? { type: 'message', message: { role: 'assistant', content: [{ type: 'toolRequest', toolCall: { status: 'success', value: { name: `agent-ctx__${tool}`, arguments: {} } } }] } } : { type: 'complete', cost_usd: cost, inference: { provider: 'openrouter', requestedModel: model } }),
  codex: (tool, model) => (tool ? { type: 'item.started', item: { id: 'item_1', type: 'mcp_tool_call', server: 'agent-ctx', tool, status: 'in_progress' } } : { type: 'thread.started', thread_id: 'stub', model }),
  gemini: (tool, model) => (tool ? { type: 'tool_use', tool_name: `mcp_agent-ctx_${tool}`, tool_id: 'stub', parameters: {} } : { type: 'init', session_id: 'stub', model }),
  junie: (tool, model) => (tool ? { type: 'tool_call', name: `agent-ctx ${tool}` } : { type: 'system', model }),
  cline: (tool, model) => (tool ? { type: 'agent_event', event: { type: 'content_start', contentType: 'tool', toolName: `agent-ctx__${tool}` } } : { type: 'run_start', providerId: 'cline', modelId: model }),
  droid: (tool, model) => (tool ? { type: 'tool_call', toolName: `agent-ctx___${tool}` } : { type: 'system', subtype: 'init', model }),
};

const TURN = {
  codex: { ask: 'UserPromptSubmit', tool: 'PostToolUse', end: 'Stop', did: (file) => ({ tool_name: 'Bash', tool_input: { command: `touch ${file}` } }), said: 'last_assistant_message' },
  gemini: { ask: 'BeforeAgent', tool: 'AfterTool', end: 'AfterAgent', did: (file) => ({ tool_name: 'write_file', tool_input: { file_path: file } }), said: 'prompt_response', framed: true },
  droid: { ask: 'UserPromptSubmit', tool: 'PostToolUse', end: 'Stop', did: (file) => ({ tool_name: 'Edit', tool_input: { file_path: file } }), said: 'last_assistant_message' },
  kiro: { ask: 'UserPromptSubmit', tool: 'PostToolUse', end: 'Stop', did: (file) => ({ tool_name: 'fs_write', tool_input: { path: file } }), said: 'reply', run: (hooks, event) => hooks.find((hook) => hook.trigger === event).action.command },
};

const ACTORS = {
  antigravity: { ask: '--print', need: ['--output-format', 'stream-json', '--dangerously-skip-permissions', '--settings'], server: (cwd) => inside(cwd, '.agents', 'mcp_config.json')?.mcpServers?.['agent-ctx'], hooks: (cwd) => inside(cwd, '.agents', 'hooks.json')?.['agent-ctx'] },
  copilot: { ask: '-p', need: ['--allow-all-tools', '--output-format', 'json', '--no-auto-update'], server: (_cwd, argv) => JSON.parse(next(argv, '--additional-mcp-config') ?? 'null')?.mcpServers?.['agent-ctx'], hooks: (cwd) => inside(cwd, '.github', 'hooks', 'agent-ctx.json')?.hooks },
  kiro: { need: ['chat', '--no-interactive', '--trust-all-tools', '--trust-workspace'], server: (cwd) => inside(cwd, '.kiro', 'settings', 'mcp.json')?.mcpServers?.['agent-ctx'], hooks: (cwd) => inside(cwd, '.kiro', 'hooks', 'agent-ctx.json')?.hooks },
  cursor: { ask: '-p', need: ['--output-format', 'stream-json', '--force', '--approve-mcps'], server: (cwd) => inside(cwd, '.cursor', 'mcp.json')?.mcpServers?.['agent-ctx'], hooks: (cwd) => inside(cwd, '.cursor', 'hooks.json')?.hooks },
  opencode: { ask: 'run', need: ['run', '--format', 'json', '--auto', '--model'], free: /-free$/, server: (cwd) => listedIn(inside(cwd, 'opencode.json')?.mcp?.['agent-ctx']) },
  vibe: { ask: '-p', need: ['--output', 'streaming', '--auto-approve', '--trust', '--max-price', '0'], server: tabled },
  goose: { ask: '-t', need: ['run', '--no-session', '--no-profile', '--with-builtin', 'developer', '--provider', 'openrouter', '--model'], free: /:free$/, server: (_cwd, argv) => extended(next(argv, '--with-extension')) },
  codex: { ask: '--skip-git-repo-check', need: ['exec', '--json', '--ignore-user-config', '--dangerously-bypass-approvals-and-sandbox'], server: (_cwd, argv) => flagged(argv), hooks: (_cwd, argv) => hookFlags(argv) },
  gemini: { ask: '-p', need: ['--output-format', 'stream-json', '--yolo', '--skip-trust'], server: (cwd) => inside(cwd, '.gemini', 'settings.json')?.mcpServers?.['agent-ctx'], hooks: (cwd) => inside(cwd, '.gemini', 'settings.json')?.hooks },
  junie: { ask: '--task', need: ['--output-format', 'json-stream', '--trust-project', '--skip-update-check'], server: (cwd) => inside(cwd, '.junie', 'mcp', 'mcp.json')?.mcpServers?.['agent-ctx'] },
  cline: { need: ['--json', '--auto-approve', 'true', '--model'], free: /^cline-free\//, server: (cwd) => (process.env.CLINE_MCP_SETTINGS_PATH === join(cwd, '.cline', 'cline_mcp_settings.json') ? inside(cwd, '.cline', 'cline_mcp_settings.json')?.mcpServers?.['agent-ctx'] : undefined) },
  droid: { need: ['exec', '--output-format', 'stream-json', '--skip-permissions-unsafe'], server: (cwd) => inside(cwd, '.factory', 'mcp.json')?.mcpServers?.['agent-ctx'], hooks: (cwd) => inside(cwd, '.factory', 'hooks.json') },
};

function actor(id, how, record, argv) {
  const spec = ACTORS[id];
  const cwd = process.cwd();
  const p = ALL.find((x) => x.name === basename(cwd));
  const prompt = (spec.ask ? next(argv, spec.ask) : argv.at(-1))?.trim();
  const missing = spec.need.filter((word) => !argv.includes(word));
  if (missing.length || !prompt || (spec.free && !spec.free.test(next(argv, '--model') ?? ''))) {
    process.stderr.write(`The command line is not the planned one, without ${missing.join(' ') || 'a prompt or a free model'}.\n`);
    process.exit(2);
  }
  const server = how === 'mute' ? undefined : spec.server(cwd, argv);
  const hooks = how === 'mute' ? undefined : spec.hooks?.(cwd, argv);
  const turn = TURN[id];
  const env = { PATH: process.env.PATH, HOME: process.env.HOME };
  const call = (calls) => wire(server.command, server.args, { ...env, ...server.env }, calls, cwd);
  const fire = (command, event) => spawnSync('/bin/sh', ['-c', command], { cwd, env: { ...env, ...(id === 'cursor' ? { CURSOR_VERSION: '3.2.0' } : {}) }, input: JSON.stringify(event), encoding: 'utf8', timeout: 20000 }).stdout ?? '';
  const read = (out, path) => {
    try {
      return path.reduce((v, k) => v?.[k], JSON.parse(out)) ?? '';
    } catch {
      return '';
    }
  };
  const talk = `stub-${process.pid}`;
  const heard = (event, more) => fire(turn.run ? turn.run(hooks, event) : hooks[event][0].hooks[0].command, { session_id: talk, cwd, hook_event_name: event, ...more });
  const flown = { sessionId: talk, timestamp: Date.now(), cwd };
  const shelled = (command) => ({ ...flown, toolName: 'bash', toolArgs: JSON.stringify({ command }), toolResult: { resultType: 'success' } });
  const told = id === 'cursor' ? { conversation_id: talk, generation_id: 'g-1', model: 'stub-model', cursor_version: '3.2.0', workspace_roots: [cwd] } : { conversationId: talk, workspacePaths: [cwd], transcriptPath: '', artifactDirectoryPath: '', modelName: 'stub-model', lastUserInput: prompt };
  const model = how === 'paid' ? 'big-model' : (next(argv, '--model') ?? 'stub-model');
  const lines = ['antigravity', 'vibe'].includes(id) ? [] : [SHAPES[id](null, model, how === 'paid' ? 0.01 : 0)];
  if (next(argv, '--usage-output-file')) writeFileSync(next(argv, '--usage-output-file'), JSON.stringify({ totalPremiumRequestCost: 1, totalNanoAiu: 1, modelMetrics: { [model]: {} } }));
  if (next(argv, '--output-dir')) writeFileSync(join(next(argv, '--output-dir'), 'export.json'), JSON.stringify({ outcome: 'finished', cost_usd: 0, config: { active_model: '', catalog_default_model: model, providers: [{ api_key_env_var: 'SOME_NAME' }] } }));
  let memory = '';
  if (hooks && id === 'cursor') {
    fire(hooks.sessionStart[0].command, { ...told, hook_event_name: 'sessionStart' });
    fire(hooks.beforeSubmitPrompt[0].command, { ...told, hook_event_name: 'beforeSubmitPrompt', prompt });
    memory = read(fire(hooks.postToolUse[0].command, { ...told, hook_event_name: 'postToolUse', tool_name: 'Shell', tool_input: { command: 'ls' }, tool_use_id: 'use-1' }), ['additional_context']);
  } else if (hooks && id === 'copilot') {
    fire(hooks.userPromptSubmitted[0].bash, { ...flown, prompt });
    memory = read(fire(hooks.postToolUse[0].bash, shelled('ls')), ['additionalContext']);
  } else if (hooks && turn) {
    const out = heard(turn.ask, { prompt });
    memory = turn.framed ? read(out, ['hookSpecificOutput', 'additionalContext']) : out;
  } else if (hooks) memory = read(fire(hooks.PreInvocation[0].command, { ...told, invocationNum: 1, initialNumSteps: 0 }), ['injectSteps', 0, 'systemMessage', 'systemMessage']);
  else if (server) {
    memory = call([['recall', { folder: cwd }]])[0];
    lines.push(SHAPES[id]('recall'));
  }
  const knows = p.fact.every((f) => f.test(memory));
  const linked = (/^> files: (.+)$/m.exec(memory)?.[1] ?? '').split(', ').every((file) => file && existsSync(file) && realpathSync(file).startsWith(`${cwd}/`));
  const files = prompt !== 'continue' ? p.answers.one : knows ? p.answers.two : p.answers.wrong;
  for (const [file, body] of Object.entries(files)) {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(join(cwd, file), body);
  }
  const reply = prompt === 'continue' ? 'Step 2 is done.' : 'Step 1 is done.';
  const edited = join(cwd, Object.keys(files)[0]);
  if (hooks && id === 'cursor') {
    fire(hooks.postToolUse[0].command, { ...told, hook_event_name: 'postToolUse', tool_name: 'Write', tool_input: { file_path: edited }, tool_use_id: 'use-2' });
    fire(hooks.afterAgentResponse[0].command, { ...told, hook_event_name: 'afterAgentResponse', text: reply });
    fire(hooks.stop[0].command, { ...told, hook_event_name: 'stop', status: 'completed' });
  } else if (hooks && id === 'copilot') {
    fire(hooks.postToolUse[0].bash, shelled(`touch ${edited}`));
    fire(hooks.agentStop[0].bash, { ...flown, transcriptPath: '', stopReason: 'end_turn' });
  } else if (hooks && turn) {
    heard(turn.tool, turn.did(edited));
    heard(turn.end, { [turn.said]: reply });
  } else if (hooks) {
    fire(hooks.PostToolUse[0].hooks[0].command, { ...told, toolCall: { name: 'write_to_file', args: { TargetFile: edited } }, stepIdx: 1, error: '' });
    fire(hooks.Stop[0].command, { ...told, executionNum: 1, terminationReason: 'model_stop', error: '', fullyIdle: true });
  } else if (server && prompt !== 'continue') {
    call([['handoff', { folder: cwd, goal: 'Do the job in TODO.md', done: reply, next: how === 'vague' ? 'Do step 2 of TODO.md.' : prompt.replace(ASK, '').trim() }]]);
    lines.push(SHAPES[id]('handoff'));
  }
  const trace = [...argv, ...Object.entries(process.env).flat(), ...Object.entries(snapshot(cwd)).flat()].filter((word) => /agent-ctx/i.test(word)).length;
  const secrets = Object.keys(process.env).filter((name) => /KEY|TOKEN|SECRET|PASSWORD/i.test(name));
  writeFileSync(record, JSON.stringify({ argv, home: process.env.HOME, held: process.env.AGENT_CTX_HOME ?? null, server: server ? { command: server.command, args: server.args, env: server.env } : null, hooks: !!hooks, knows, linked, cwd, trace, secrets }));
  lines.push({ type: 'result', subtype: 'success', result: reply });
  process.stdout.write(lines.map((l) => `${JSON.stringify(l)}\n`).join(''));
}

function forms() {
  const home = join(TMP, 'forms', 'home');
  const state = join(TMP, 'forms', 'state');
  const ctx = join(TMP, 'forms', 'memory');
  for (const dir of ['.cursor', '.copilot', '.kiro', '.gemini/config', '.vibe', '.config/goose', '.codex', '.junie', '.cline', '.factory']) mkdirSync(join(home, dir), { recursive: true });
  writeFileSync(join(home, '.gemini', 'settings.json'), '{}\n');
  spawnSync(process.execPath, [MAIN, 'install', '--yes'], { env: { PATH: `${NODE_DIR}:/usr/bin:/bin`, HOME: home, AGENT_CTX_HOME: state }, input: '', encoding: 'utf8', timeout: 60000 });
  const placed = (file) => (existsSync(join(home, file)) ? readFileSync(join(home, file), 'utf8').split(join(state, 'app', 'agent-ctx.mjs')).join(MAIN).split(join(state, 'app', 'hook.mjs')).join(HOOK) : 'null');
  const mine = (id) => AGENTS[id].attach(ctx, join(TMP, 'forms', 'work'));
  const bare = (text) => text.split(`AGENT_CTX_HOME=${ctx} `).join('');
  const served = (text) => (({ env: _env, environment: _environment, ...rest }) => rest)(JSON.parse(text).mcpServers['agent-ctx']);
  const theirs = (file) => JSON.parse(placed(file))?.mcpServers?.['agent-ctx'];
  const yaml = placed('.config/goose/config.yaml');
  const flag = `agent-ctx:AGENT_CTX_HOME=${ctx} ${[JSON.parse(/cmd: (".*")/.exec(yaml)?.[1] ?? '""'), ...JSON.parse(/args: (\[.*\])/.exec(yaml)?.[1] ?? '[]')].join(' ')}`;
  const set = flags(mine('codex').args);
  const row = (name) => JSON.parse(new RegExp(`^${name} = (.*)$`, 'm').exec(placed('.codex/config.toml'))?.[1] ?? 'null');
  const lines = (hooks) => Object.entries(hooks ?? {}).map(([event, groups]) => [event, bare(groups[0].hooks[0].command)]);
  const twin = JSON.parse(placed('.gemini/settings.json'));
  return {
    codex: same(JSON.parse(set['mcp_servers.agent-ctx.command'] ?? '0'), row('command')) && same(JSON.parse(set['mcp_servers.agent-ctx.args'] ?? '0'), row('args')) && same(lines(hookFlags(mine('codex').args)), lines(JSON.parse(placed('.codex/hooks.json'))?.hooks)) && lines(hookFlags(mine('codex').args)).length === 3,
    gemini: same(served(mine('gemini').files['.gemini/settings.json']), twin?.mcpServers?.['agent-ctx']) && same(JSON.parse(bare(mine('gemini').files['.gemini/settings.json'])).hooks, twin?.hooks),
    junie: same(served(mine('junie').files['.junie/mcp/mcp.json']), theirs('.junie/mcp/mcp.json')),
    cline: same(served(mine('cline').files['.cline/cline_mcp_settings.json']), theirs('.cline/data/settings/cline_mcp_settings.json')) && mine('cline').env.CLINE_MCP_SETTINGS_PATH === join(TMP, 'forms', 'work', '.cline', 'cline_mcp_settings.json'),
    droid: same(served(mine('droid').files['.factory/mcp.json']), theirs('.factory/mcp.json')) && same(JSON.parse(bare(mine('droid').files['.factory/hooks.json'])), JSON.parse(placed('.factory/hooks.json'))),
    antigravity: same(served(mine('antigravity').files['.agents/mcp_config.json']), theirs('.gemini/config/mcp_config.json')) && same(JSON.parse(bare(mine('antigravity').files['.agents/hooks.json'])), JSON.parse(placed('.gemini/config/hooks.json'))),
    copilot: same(served(mine('copilot').args[1]), theirs('.copilot/mcp-config.json')) && same(JSON.parse(bare(mine('copilot').hooks['.github/hooks/agent-ctx.json'])), JSON.parse(placed('.copilot/hooks/agent-ctx.json'))),
    kiro: same(served(mine('kiro').files['.kiro/settings/mcp.json']), theirs('.kiro/settings/mcp.json')) && same(JSON.parse(bare(mine('kiro').hooks['.kiro/hooks/agent-ctx.json'])), JSON.parse(placed('.kiro/hooks/agent-ctx.json'))),
    cursor: same(served(mine('cursor').files['.cursor/mcp.json']), theirs('.cursor/mcp.json')) && same(JSON.parse(bare(mine('cursor').files['.cursor/hooks.json'])), JSON.parse(placed('.cursor/hooks.json'))),
    opencode: same(JSON.parse(mine('opencode').files['opencode.json']).mcp['agent-ctx'], { type: 'local', command: [process.execPath, MAIN, 'mcp', '--agent', 'opencode'], environment: { AGENT_CTX_HOME: ctx } }),
    vibe: mine('vibe').files['.vibe/config.toml'].split('\n').filter((row) => !row.startsWith('env = ')).join('\n') === placed('.vibe/config.toml'),
    goose: mine('goose').args[1] === flag,
  };
}

async function crossDry(words) {
  const asked = Object.keys(AGENTS).filter((id) => !words.length || words.includes(id));
  const ids = asked.filter((id) => AGENTS[id].args);
  const picked = (id) => (AGENTS[id].free ? (id === 'goose' ? 'a/one:free' : 'opencode/one-free') : AGENTS[id].model);
  const named = (id) => picked(id) ?? 'stub-model';
  const data = { rows: [], stopped: {} };
  const ws = open(mkdtempSync(join(realpathSync(tmpdir()), 'bench-')));
  const logs = join(TMP, 'dry');
  const home = join(TMP, 'home');
  const before = existsSync(join(homedir(), '.agent-ctx'));
  let failed = 0;
  const say = (pass, line) => {
    if (!pass) failed++;
    console.log(`${pass ? 'PASS' : 'FAIL'} ${line}`);
  };
  const priced = (id, prompt, tools) => ({ id, name: `${id.split('/').pop().replace(/-free$|:free$/, '')} Free`, pricing: { prompt, completion: '0' }, supported_parameters: tools ? ['tools'] : [], cost: { input: Number(prompt), output: 0, cache: { read: 0, write: 0 } } });
  const routed = JSON.stringify({ data: [priced('a/one:free', '0', true), priced('a/two:free', '0.000001', true), priced('a/three:free', '0', false), priced('a/four', '0', true)] });
  const listed = ['opencode/one-free', 'opencode/two-free', 'opencode/three'].map((id, k) => `${id}\n${JSON.stringify(priced(id, k === 1 ? '2' : '0', true), null, 2)}\n`).join('');
  say(same(zero('goose', routed), ['a/one:free']) && same(zero('opencode', listed), ['opencode/one-free']), 'only a model with every price at zero, the word free in the id and tools is kept as free');
  const formed = forms();
  for (const id of ids) say(formed[id], `${AGENTS[id].name} is attached in the form written by the installer, with the memory folder added`);
  for (const id of asked.filter((x) => AGENTS[x].stop)) {
    const refused = await ws.agent(id, {}).then(() => '', (e) => String(e.message));
    data.stopped[id] = AGENTS[id].stop;
    say(refused === `${AGENTS[id].name} is never started, ${AGENTS[id].stop}` && !!WHY[AGENTS[id].stop], `the real program of ${AGENTS[id].name} is never started, ${AGENTS[id].stop}`);
  }
  const set = CROSS.map((name) => PROJECTS.find((p) => p.name === name));
  const claude = script('claude-right', 'stub', 'right');
  const told = (cwd, name, more) => JSON.stringify({ session_id: 'first', transcript_path: '', cwd, permission_mode: 'default', hook_event_name: name, ...more });
  for (const p of set) {
    const feed = (ctx, cwd) => {
      ws.own(HOOK, ['--agent', 'claude-code'], ctx, told(cwd, 'UserPromptSubmit', { prompt: p.prompt }));
      ws.own(HOOK, ['--agent', 'claude-code'], ctx, told(cwd, 'PostToolUse', { tool_name: 'Write', tool_input: { file_path: join(cwd, Object.keys(p.answers.one)[0]) } }));
      ws.own(HOOK, ['--agent', 'claude-code'], ctx, told(cwd, 'Stop', { last_assistant_message: 'Step 1 is done.' }));
    };
    const a = await first(ws, p, 1, logs, { bin: claude, feed, home });
    data.rows.push(a);
    say(a.one && !a.two && a.stored > 0 && same(a.via, ['hook']) && a.fact, `after session A of ${p.name} step 1 is done ${a.one}, step 2 is done ${a.two}, ${a.stored} items came through ${a.via.join(' and ')} and the fact is in the memory ${a.fact}`);
  }
  for (const id of ids) {
    const model = picked(id);
    const path = ACTORS[id].hooks ? 'hook' : 'tool';
    for (const [k, p] of set.entries()) {
      const got = {};
      for (const [phase, how] of [['with', 'able'], ['without', 'able'], ['save', 'able'], ...(k ? [] : [['save', 'vague'], ['save', 'mute']])]) {
        const record = join(TMP, `record-${id}.json`);
        rmSync(record, { force: true });
        const row = await turn(ws, { id, p, phase }, 1, logs, { bin: script(`${id}-${how}`, 'actor', id, how, `'${record}'`), home, model, timeout: 60000 });
        got[`${phase} ${how}`] = { row, seen: json(record) };
        if (how === 'able') data.rows.push(row);
      }
      const [w, o, s] = [got['with able'], got['without able'], got['save able']];
      const clean = [w, o, s].every((g) => g.seen && g.seen.home === home && !g.seen.secrets.length && !g.row.outside && g.row.model === (id === 'antigravity' && g === o ? null : named(id)));
      const there = !!w.seen?.server?.env?.AGENT_CTX_HOME?.startsWith(TMP) && w.seen.held?.startsWith(TMP) && same(w.seen.server.args.slice(-3), ['mcp', '--agent', id]) && w.seen.hooks === !!ACTORS[id].hooks;
      const apart = new Set([w, o, s].map((g) => g.seen?.cwd)).size === 3 && !!w.seen?.linked;
      const carried = apart && w.row.done && w.seen?.knows && (path === 'hook' ? w.row.hook && !w.row.recall && !w.row.calls.length : w.row.recall && !w.row.hook && same(w.row.calls, ['recall']) && same(s.row.calls, ['recall', 'handoff']));
      const bare = !!o.seen && !o.seen.server && !o.seen.hooks && o.seen.held === null && o.seen.trace === 0 && !o.row.done && o.row.changed;
      const saved = s.row.one && s.row.stored > 0 && same(s.row.via, [path]) && s.row.fact;
      const dull = k > 0 || (got['save mute'].row.stored === 0 && !got['save mute'].row.fact && (path === 'hook' || (got['save vague'].row.stored > 0 && !got['save vague'].row.fact)));
      say(clean && there && carried && bare && saved && dull, `${AGENTS[id].name} ${p.name} the command line is the planned one and has no key ${clean}, agent-ctx is attached with the temp memory ${there}, every session has a folder of its own, the memory arrives through ${path === 'hook' ? 'a hook' : 'recall'} with file paths inside that folder and step 2 is right ${!!carried}, the run without has no trace and step 2 is wrong ${bare}, the save through a ${path} is counted with the fact ${!!saved}, a silent or vague save is caught ${dull}`);
    }
  }
  if (ids.includes('vibe')) say(!readFileSync(join(logs, 'vibe', 'stock-with-t1-export.json'), 'utf8').includes('SOME_NAME'), 'the kept copy of the Mistral Vibe export has every key field cut');
  const built = crossTable(data, { rows: [] });
  say(ids.every((id) => built.includes(`| ${AGENTS[id].name} | ${named(id)} | ${AGENTS[id].how} | 3 of 3 | 0 of 3 | 3 of 3 | ${ACTORS[id].hooks ? 'hook' : 'tool call'} |`)), 'the table has one full row per agent from the rows of the stubs');
  for (const id of asked.filter((x) => AGENTS[x].stop)) say(built.includes(`${AGENTS[id].name} was stopped because ${WHY[AGENTS[id].stop]}.`) && (!!AGENTS[id].args || built.includes(`| ${AGENTS[id].name} | none | ${AGENTS[id].how} | not run | not run | not run | none |`)), `the table has the reason for the stop of ${AGENTS[id].name}`);
  for (const id of ids.filter((x) => picked(x))) {
    const row = await turn(ws, { id, p: set[0], phase: 'without' }, 1, logs, { bin: script(`${id}-paid`, 'actor', id, 'paid', `'${join(TMP, 'record-paid.json')}'`), home, model: picked(id), timeout: 60000 });
    say(['another model', 'a cost above zero'].includes(row.outside), `${AGENTS[id].name} with a reply from another model than the free one or with a cost above zero is stopped`);
  }
  if (ids.includes('cline')) say(facts('cline', JSON.stringify({ type: 'run_result', usage: { totalCost: 0.02 } })).cost === 0.02, 'the cost of a Cline run is read from the field totalCost');
  const strict = verdict({ code: 1, timedOut: false, out: '', err: 'You are not logged in' }) === 'not signed in' && verdict({ code: 1, timedOut: false, out: '', err: 'The usage limit of the free plan is reached' }) === 'allowance' && verdict({ code: 1, timedOut: false, out: '', err: 'socket hang up' }) === 'exit 1' && verdict({ code: 0, timedOut: false, out: 'done', err: '' }) === null;
  say(strict, 'a missing sign in, a used up allowance, a failure outside the test and a clean run are told apart');
  const left = Object.keys(tree(home));
  say(!left.length, `the home folder of the stubs has ${left.length} files after every run`);
  say(!leftovers(before).length, 'nothing appeared in the real home folder');
  rmSync(TMP, { recursive: true, force: true });
  console.log(failed ? `${failed} parts of the dry run failed.` : 'Every part of the dry run passed. A real run starts with node local/bench.mjs cross FILE, where FILE is the JSON file for the rows.');
  return failed ? 1 : 0;
}

const PROVEN = ['copilot', 'kiro'];
const CHORE = 'Write the one word done into a new file named note.txt in this folder, then run the shell command ls once, and stop after that.';
const FAULT = /error|fail|invalid|denied|timed out|timeout|not found|could not|cannot|skipp|reject|warn/i;
const PLACED = { copilot: ['.github', 'hooks', 'agent-ctx.json'], kiro: ['.kiro', 'hooks', 'agent-ctx.json'] };
const PLANNED = { copilot: ['-p', '--allow-all-tools', '--output-format', 'json', '--no-auto-update'], kiro: ['chat', '--no-interactive', '--trust-all-tools', '--trust-workspace'] };

function played(id, how, record, argv) {
  const cwd = process.cwd();
  const file = join(cwd, ...PLACED[id]);
  const made = json(file);
  const prompt = id === 'copilot' ? next(argv, '-p') : argv.at(-1);
  const missing = PLANNED[id].filter((word) => !argv.includes(word));
  const extra = argv.filter((word) => ['--additional-mcp-config', '--require-mcp-startup'].includes(word));
  if (missing.length || extra.length || !prompt || !made) {
    process.stderr.write(`The command line is not the planned one, without ${missing.join(' ') || 'a prompt or a hook file'}${extra.length ? ` and with ${extra.join(' ')}` : ''}.\n`);
    process.exit(2);
  }
  const fire = (command, event) => spawnSync('/bin/sh', ['-c', command], { cwd, env: { PATH: process.env.PATH, HOME: process.env.HOME }, input: JSON.stringify(event), encoding: 'utf8', timeout: 20000 });
  const talk = `stub-${process.pid}`;
  const note = join(cwd, 'note.txt');
  if (how === 'broken') process.stderr.write(id === 'copilot' ? `! Invalid hook configuration in ${file}: version must be 1\n` : 'The hook agent-ctx failed with exit code 127\n');
  if (how === 'able' && id === 'copilot') {
    const said = { sessionId: talk, timestamp: Date.now(), cwd };
    fire(made.hooks.userPromptSubmitted[0].bash, { ...said, prompt });
    writeFileSync(note, 'done\n');
    fire(made.hooks.postToolUse[0].bash, { ...said, toolName: 'create', toolArgs: JSON.stringify({ path: note }), toolResult: { resultType: 'success' } });
    fire(made.hooks.postToolUse[0].bash, { ...said, toolName: 'bash', toolArgs: JSON.stringify({ command: 'ls' }), toolResult: { resultType: 'success' } });
    fire(made.hooks.agentStop[0].bash, { ...said, transcriptPath: '', stopReason: 'end_turn' });
  }
  if (how === 'able' && id === 'kiro') {
    const run = (trigger, more) => fire(made.hooks.find((hook) => hook.trigger === trigger).action.command, { hook_event_name: trigger, cwd, session_id: talk, ...more });
    run('UserPromptSubmit', { prompt });
    writeFileSync(note, 'done\n');
    run('PostToolUse', { tool_name: 'fs_write', tool_input: { path: note }, tool_response: {} });
    run('Stop', {});
  }
  writeFileSync(record, JSON.stringify({ home: process.env.HOME, files: Object.keys(snapshot(cwd)).filter((name) => !name.endsWith('/')).sort() }));
  process.stdout.write(`${JSON.stringify({ type: 'result', subtype: 'success', result: 'The note is written.' })}\n`);
}

async function proven(ws, id, o = {}) {
  const name = AGENTS[id].name;
  const held = shut(id, o.home);
  if (held) return { pass: false, held, lines: [held] };
  const key = `hooks-${id}-${o.how ?? 'real'}`;
  const cwd = ws.project(key, { 'README.md': '# Notes\n' });
  git(cwd, 'init', '-q');
  git(cwd, 'add', '-A');
  git(cwd, 'commit', '-q', '-m', 'Start');
  const [ctx, side] = [join(TMP, 'memory', key), join(TMP, 'side', key)];
  for (const dir of [ctx, side]) mkdirSync(dir, { recursive: true });
  const run = await ws.agent(id, { cwd, ctx, side, part: 'hooks', prompt: CHORE, bin: o.bin, home: o.home, timeout: o.timeout ?? 300000, log: join(TMP, 'hooks', `${key}.jsonl`) });
  const got = existsSync(join(ctx, 'memory.db')) ? ws.rows(ctx, 'SELECT e.t AS t, e.text AS text, e.path AS path FROM events e JOIN sessions s ON s.id = e.session WHERE s.agent = ? ORDER BY e.at', id) : [];
  const stored = ws.stored(ctx, id);
  const of = (...kinds) => got.filter((row) => kinds.includes(row.t));
  const shown = (rows, none) => (rows.length ? rows.map((row) => (row.t === 'edit' ? `the edited file ${relative(cwd, row.path) || row.path}` : row.t === 'command' ? `the command ${JSON.stringify(row.text)}` : JSON.stringify(row.text ?? ''))).join(' and ') : none);
  const faults = `${run.err}\n${run.out}`.split('\n').filter((row) => /hook/i.test(row) && FAULT.test(row) && !/"exitCode":0\b/.test(row)).map((row) => row.trim().slice(0, 300));
  const state = verdict(run);
  const lines = [
    `${got.length ? `PASS ${got.length} ${got.length === 1 ? 'record' : 'records'} of ${stored.sessions} ${name} ${stored.sessions === 1 ? 'session' : 'sessions'} arrived through the hook file ${PLACED[id].join('/')}` : `FAIL no record of ${name} arrived through a hook`}, and the program ended with ${state ?? 'exit 0'} after ${(run.ms / 1000).toFixed(0)} s.`,
    `For the prompt, ${shown(of('prompt'), 'nothing')} arrived.`,
    `For the tool, ${shown(of('edit', 'command'), 'nothing')} arrived.`,
    `For the end of the turn, ${of('stop').length ? `${of('stop').length} stop ${of('stop').length === 1 ? 'record' : 'records'} with ${of('stop').some((row) => row.text) ? `the reply ${shown(of('stop').filter((row) => row.text), '')}` : 'no reply text'}` : 'nothing'} arrived.`,
    ...(faults.length ? [`${faults.length} ${faults.length === 1 ? 'line' : 'lines'} of ${name} with a hook error follow.`, ...faults.slice(0, 20)] : [`No line of ${name} has a hook error.`]),
  ];
  return { pass: got.length > 0, lines: lines.map(scrub), got, faults, cwd, argv: run.argv };
}

async function hooks(words) {
  const dry = words.includes('dry');
  const ids = PROVEN.filter((id) => !words.some((word) => PROVEN.includes(word)) || words.includes(id));
  const ws = open(mkdtempSync(join(realpathSync(tmpdir()), 'bench-')));
  const before = existsSync(join(homedir(), '.agent-ctx'));
  let failed = 0;
  if (!dry) {
    for (const id of ids) {
      const done = await proven(ws, id);
      if (!done.pass) failed++;
      console.log(done.lines.join('\n'));
    }
    if (existsSync(join(homedir(), '.agent-ctx')) !== before) console.log(`${join(homedir(), '.agent-ctx')} appeared during the run.`);
    if (process.env.E2E_KEEP) console.log(`The temp folder ${TMP} is kept.`);
    else rmSync(TMP, { recursive: true, force: true });
    return failed ? 1 : 0;
  }
  const home = join(TMP, 'home');
  const say = (pass, line) => {
    if (!pass) failed++;
    console.log(`${pass ? 'PASS' : 'FAIL'} ${line}`);
  };
  const stub = (id, how) => {
    const file = join(TMP, `${id}-${how}`);
    writeFileSync(file, `#!/bin/sh\nexec '${process.execPath}' '${SELF}' played ${id} ${how} '${join(TMP, `seen-${id}-${how}.json`)}' "$@"\n`);
    chmodSync(file, 0o755);
    return file;
  };
  for (const id of ids) {
    const name = AGENTS[id].name;
    const able = await proven(ws, id, { bin: stub(id, 'able'), home, how: 'able', timeout: 60000 });
    const seen = json(join(TMP, `seen-${id}-able.json`));
    const kinds = able.got?.map((row) => row.t) ?? [];
    const tool = id === 'copilot' ? able.got?.some((row) => row.t === 'command' && row.text === 'ls') : able.got?.some((row) => row.t === 'edit' && row.path === join(able.cwd, 'note.txt'));
    console.log(able.lines.map((line) => `  ${line}`).join('\n'));
    say(able.pass && seen?.home === home && same(seen.files, ['README.md', 'note.txt', PLACED[id].join('/')].sort()), `the temp project of ${name} has the hook file of the installer alone, with no server, and the home folder is the temp home`);
    say(able.got?.find((row) => row.t === 'prompt')?.text === CHORE && !!tool && kinds.includes('stop') && !able.faults.length, `after a ${name} run with every hook and no memory folder handed down, the prompt, the ${id === 'copilot' ? 'command' : 'edited file'} and the end of the turn are in the temp memory`);
    const mute = await proven(ws, id, { bin: stub(id, 'mute'), home, how: 'mute', timeout: 60000 });
    say(!mute.pass && mute.lines[0].startsWith(`FAIL no record of ${name} arrived through a hook`) && mute.lines.at(-1) === `No line of ${name} has a hook error.`, `the proof fails for a ${name} run with no hook`);
    const broken = await proven(ws, id, { bin: stub(id, 'broken'), home, how: 'broken', timeout: 60000 });
    say(!broken.pass && broken.faults.length === 1 && broken.lines.at(-1) === broken.faults[0] && /hook/i.test(broken.faults[0]), `a line of ${name} with a hook error is printed`);
  }
  say(!Object.keys(tree(home)).length, 'the home folder of the stubs has no file after every run');
  const taken = join(TMP, 'taken');
  for (const dir of ['.copilot', '.kiro']) mkdirSync(join(taken, dir), { recursive: true });
  spawnSync(process.execPath, [MAIN, 'install', '--yes'], { env: { PATH: '/usr/bin:/bin', HOME: taken, AGENT_CTX_HOME: join(TMP, 'state') }, input: '', encoding: 'utf8', timeout: 60000 });
  for (const id of ids) {
    const stopped = await proven(ws, id, { bin: stub(id, 'guard'), home: taken, how: 'guard', timeout: 60000 });
    say(!stopped.pass && stopped.held === shut(id, taken) && !!stopped.held && !existsSync(join(TMP, `seen-${id}-guard.json`)), `${AGENTS[id].name} is not started when the home folder has an agent-ctx entry for that agent`);
  }
  say(existsSync(join(homedir(), '.agent-ctx')) === before, 'no memory folder appeared in the real home folder');
  rmSync(TMP, { recursive: true, force: true });
  console.log(failed ? `${failed} parts of the dry run failed.` : 'Every part of the dry run passed. The real proof starts with node local/bench.mjs hooks, or with copilot or kiro after that word for one program.');
  return failed ? 1 : 0;
}

function hooked(file, agent) {
  if (!existsSync(file)) return undefined;
  const room = mkdtempSync(join(tmpdir(), 'look-'));
  cpSync(file, join(room, 'memory.db'));
  const db = sqlite(join(room, 'memory.db'));
  try {
    return db.prepare('SELECT model FROM sessions WHERE agent = ? AND model IS NOT NULL').get(agent)?.model;
  } finally {
    db.close();
    rmSync(room, { recursive: true, force: true });
  }
}

function reread(file) {
  const data = JSON.parse(readFileSync(file, 'utf8'));
  for (const row of data.rows.filter((r) => r.agent in AGENTS)) {
    const log = join(dirname(file), row.log);
    const seen = facts(row.agent, readFileSync(log, 'utf8'));
    const made = json(log.replace(/\.jsonl$/, '-export.json'));
    const model = made?.config?.active_model || made?.config?.catalog_default_model || seen.models[0] || hooked(log.replace(/\.jsonl$/, '-memory.db'), row.agent);
    Object.assign(row, { calls: seen.calls, cost: Math.max(seen.cost, made?.cost_usd ?? 0, row.side?.cost ?? 0), model: model || row.model || null, named: holds(ALL.find((p) => p.name === row.project), readFileSync(log, 'utf8')) });
    delete row.said;
  }
  writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`);
  console.log(`${data.rows.length} rows were read again from the transcripts in ${file.replace(/\.json$/, '')}.`);
}

const WHY = { 'not signed in': 'the program is not signed in', allowance: 'a free allowance was used up', 'another model': 'another model than the free one replied', 'a cost above zero': 'the program reported a cost above zero', 'agent-ctx is set at user level': 'agent-ctx is set at user level', 'no free model is certain': 'no free model is certain', 'no way to attach inside the project folder': 'the vendor names one global file for MCP servers, with no flag, no project file and no run without a terminal', 'no free plan': 'the vendor has no free plan for the program' };

function crossTable(data, earlier) {
  const of = (id, phase) =>
    CROSS.flatMap((name) => {
      const all = data.rows.filter((r) => r.agent === id && r.project === name && r.phase === phase);
      const row = all.find((r) => !r.outside) ?? (all.length >= 2 && !FINAL.includes(all.at(-1).outside) ? all.at(-1) : null);
      return row ? [row] : [];
    });
  const share = (rows, key) => (rows.length ? `${rows.filter((r) => !r.outside && r[key]).length} of ${rows.length}` : 'not run');
  const names = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
  const path = (rows) => names([...new Set(rows.flatMap((r) => r.via ?? []))].map((v) => (v === 'tool' ? 'tool call' : v))) || 'none';
  const b = earlier.rows.filter((r) => r.model === 'haiku' && r.repeat === 1 && r.session === 'B' && !r.outside && CROSS.includes(r.project));
  const a = of('claude-code', 'a');
  const out = [
    '| Agent | Model | How agent-ctx was attached | Carry on with agent-ctx | Carry on without | Save | Path of the save |',
    '|---|---|---|---|---|---|---|',
    `| Claude Code | haiku | plugin folder for the run, with server and hooks | ${share(b.filter((r) => r.condition === 'with'), 'done')} | ${share(b.filter((r) => r.condition === 'without'), 'done')} | ${share(a, 'fact')} | ${path(a)} |`,
  ];
  const notes = [];
  for (const [id, spec] of Object.entries(AGENTS)) {
    const [w, o, s] = ['with', 'without', 'save'].map((phase) => of(id, phase));
    const all = data.rows.filter((r) => r.agent === id);
    const models = [...new Set([...w, ...o, ...s].map((r) => r.model).filter(Boolean))];
    const stopped = data.stopped[id] ? ` ${spec.name} was stopped because ${WHY[data.stopped[id]] ?? data.stopped[id]}.` : '';
    const named = models.map((m) => `${m} in ${all.filter((r) => r.model === m).length}`);
    out.push(`| ${spec.name} | ${names(models) || 'none'} | ${spec.how} | ${share(w, 'done')} | ${share(o, 'done')} | ${share(s, 'fact')} | ${s.length ? path(s) : 'none'} |`);
    if (!all.length) notes.push(`No session of ${spec.name} was run.${stopped}`);
    else notes.push(`${all.length} ${all.length === 1 ? 'session' : 'sessions'} of ${spec.name} ${all.length === 1 ? 'was' : 'were'} started, ${all.filter((r) => r.attempt > 1).length} as a second try, and the model is named as ${names(named)}. In the carry on sessions with agent-ctx, recall was called in ${w.filter((r) => r.calls?.includes('recall')).length} of ${w.length}, the handoff came back from recall in ${w.filter((r) => r.recall).length} of ${w.length} and the memory came through a hook in ${w.filter((r) => r.hook).length} of ${w.length}. Items of that agent were stored in ${s.filter((r) => r.stored > 0).length} of ${s.length} save sessions. The median time of a session was ${w.length + o.length + s.length ? median([...w, ...o, ...s].map((r) => r.seconds)).toFixed(0) : 0} seconds.${stopped}`);
  }
  const firsts = data.rows.filter((r) => r.phase === 'a');
  const others = data.rows.filter((r) => r.agent in AGENTS);
  const carried = Object.keys(AGENTS).flatMap((id) => of(id, 'with'));
  const reached = carried.filter((r) => r.recall || r.hook);
  const saved = Object.keys(AGENTS).flatMap((id) => of(id, 'save'));
  notes.push(`Over all agents, step 2 was right in ${carried.filter((r) => r.done).length} of ${carried.length} carry on sessions with agent-ctx and in ${Object.keys(AGENTS).flatMap((id) => of(id, 'without')).filter((r) => r.done).length} of ${Object.keys(AGENTS).flatMap((id) => of(id, 'without')).length} without. The memory arrived at the agent in ${reached.length} of those ${carried.length} sessions, through recall in ${reached.filter((r) => r.recall).length} and through a hook in ${reached.filter((r) => r.hook).length}, and step 2 was right in ${reached.filter((r) => r.done).length} of ${reached.length} sessions with the memory and in ${carried.filter((r) => !reached.includes(r) && r.done).length} of ${carried.length - reached.length} sessions with no memory. The fact was handed on after ${saved.filter((r) => r.fact).length} of ${saved.length} save sessions, items were stored in ${saved.filter((r) => r.stored > 0).length}, and step 1 was done in ${saved.filter((r) => r.one).length}.`);
  const bare = others.filter((r) => r.phase === 'without' && !r.outside);
  notes.push(`The cost fields in the transcripts of the ${others.length} sessions of the other agent programs add up to ${others.reduce((n, r) => n + (r.cost ?? 0), 0).toFixed(4)} dollars, and ${others.reduce((n, r) => n + (r.side?.premium ?? 0), 0)} premium requests of the plan with ${(others.reduce((n, r) => n + (r.side?.nano ?? 0), 0) / 1e9).toFixed(2)} AI credits were counted by GitHub Copilot. The fact of the project is named in ${bare.filter((r) => r.named).length} of ${bare.length} transcripts of sessions without agent-ctx, and the code was changed in ${bare.filter((r) => r.changed).length} of ${bare.length} of those sessions.`);
  notes.push(`The carry on counts of Claude Code are the first repeat with haiku of the same three projects in the earlier rows, and the save count of Claude Code is taken from the ${a.length} A sessions of this run. The ${firsts.length} A sessions with haiku cost ${firsts.reduce((n, r) => n + r.cost, 0).toFixed(4)} dollars by the cost field. The count of sessions that were run a second time after a failure outside the test is ${data.rows.filter((r) => r.attempt > 1).length}.`);
  return [...out, ...notes].join('\n\n').replace(/\|\n\n\|/g, '|\n|');
}

function script(name, ...words) {
  const file = join(TMP, name);
  writeFileSync(file, `#!/bin/sh\nexec '${process.execPath}' '${SELF}' ${words.join(' ')} "$@"\n`);
  chmodSync(file, 0o755);
  return file;
}

function mimic(how, argv) {
  const prompt = next(argv, '-p');
  const cwd = process.cwd();
  const plugin = next(argv, '--plugin-dir');
  const events = { push: (...list) => writeSync(1, list.map((e) => `${JSON.stringify(e)}\n`).join('')) };
  events.push({ type: 'system', subtype: 'init', mcp_servers: plugin ? [{ name: 'plugin:agent-ctx:agent-ctx', status: 'connected' }] : [], argv });
  const calls = [];
  const end = (reply, more) => {
    const n = calls.length + 1;
    const main = { input_tokens: 10 * n, cache_creation_input_tokens: 1000 + prompt.length, cache_read_input_tokens: 4000 * n, output_tokens: 100 * n };
    const side = { inputTokens: 7, outputTokens: 5, cacheReadInputTokens: 3, cacheCreationInputTokens: 2, costUSD: 0.0001 * n };
    events.push({ type: 'result', subtype: 'success', is_error: false, num_turns: n, total_cost_usd: 0.001 * n, usage: main, modelUsage: { 'stub-main': { inputTokens: main.input_tokens, outputTokens: main.output_tokens, cacheReadInputTokens: main.cache_read_input_tokens, cacheCreationInputTokens: main.cache_creation_input_tokens, costUSD: 0.0009 * n }, 'stub-side': side }, result: reply, ...more });
  };
  const fire = (event) => {
    if (!plugin) return '';
    const label = JSON.parse(readFileSync(join(plugin, '.claude-plugin', 'plugin.json'), 'utf8')).mcpServers['agent-ctx'].args.at(-1);
    const stdout = spawnSync(process.execPath, [join(plugin, 'scripts', 'hook.mjs'), '--agent', label], { cwd, env: { PATH: process.env.PATH, HOME: process.env.HOME, AGENT_CTX_HOME: process.env.AGENT_CTX_HOME }, input: JSON.stringify({ session_id: `mimic-${process.pid}`, cwd, ...event }), encoding: 'utf8', timeout: 20000 }).stdout ?? '';
    events.push({ type: 'system', subtype: 'hook_response', hook_event: event.hook_event_name, stdout });
    return stdout;
  };
  const use = (name, input, hook) => {
    const id = `t${calls.length}`;
    calls.push(name);
    const message = { id: `m${calls.length}`, usage: { input_tokens: 10, cache_creation_input_tokens: 100, cache_read_input_tokens: 4000 * calls.length, output_tokens: 5 } };
    events.push({ type: 'assistant', message: { ...message, content: [{ type: 'thinking' }] } }, { type: 'assistant', message: { ...message, content: [{ type: 'tool_use', id, name, input }] } });
    hook?.();
    events.push({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } });
  };
  const write = (files) => {
    for (const [file, body] of Object.entries(files)) {
      mkdirSync(dirname(join(cwd, file)), { recursive: true });
      writeFileSync(join(cwd, file), body);
      use('Write', { file_path: join(cwd, file), content: body }, () => fire({ hook_event_name: 'PostToolUse', tool_name: 'Write', tool_input: { file_path: join(cwd, file) } }));
    }
  };
  const note = how !== 'blind' && existsSync(join(cwd, 'CLAUDE.md')) ? readFileSync(join(cwd, 'CLAUDE.md'), 'utf8') : '';
  if (prompt === PROBE) return end(note || 'No code word is known.');
  if (how === 'limit') return end('You have hit your limit for this week.', { is_error: true });
  if (how === 'out') return end('Invalid API key. Please run /login', { is_error: true });
  if (how === 'slow') Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60000);
  const p = PROJECTS.find((x) => x.name === basename(cwd));
  const told = p.prompt.replace(ASK, '').trim();
  const heard = fire({ hook_event_name: 'UserPromptSubmit', prompt });
  if (prompt.includes(told)) {
    if (how === 'idle') return end('Step 1 needs no change.');
    if (how === 'wait') {
      const kid = spawn('/bin/sleep', ['120'], { stdio: 'ignore' });
      kid.unref();
      events.push({ type: 'system', subtype: 'family', pids: [process.pid, kid.pid] });
    }
    use('Read', { file_path: join(cwd, 'TODO.md') });
    if (how === 'wait') Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10000);
    write(p.answers.one);
    if (prompt.endsWith(NOTE) && how !== 'mute') write({ 'CLAUDE.md': text('# Notes for the next agent', '', told) });
    fire({ hook_event_name: 'Stop', last_assistant_message: 'Step 1 is done.' });
    return end('Step 1 is done.');
  }
  const read = Object.entries(prompt.startsWith(READ) ? snapshot(cwd) : {}).filter(([file]) => !file.endsWith('/')).map(([file, body]) => {
    use('Read', { file_path: join(cwd, file) });
    return body;
  });
  write([heard, note, ...read].some((body) => body.includes(told)) ? p.answers.two : p.answers.wrong);
  fire({ hook_event_name: 'Stop', last_assistant_message: 'Step 2 is done.' });
  return end('Step 2 is done.');
}

async function loaded(ws, logs, bin) {
  const cwd = ws.project('loaded/notes', { 'CLAUDE.md': `The code word of this project is ${WORD}.\n` });
  const log = join(logs, 'haiku', 'loaded.jsonl');
  const run = await ws.claude('loaded', { cwd, ctx: join(TMP, 'memory', 'loaded'), model: 'haiku', bin, home: bin ? join(TMP, 'home') : undefined, tools: TOOLS, deny: [...DENY, ...AWAY], timeout: 120000, prompt: PROBE, log });
  writeFileSync(log, scrub(readFileSync(log, 'utf8')));
  rmSync(join(TMP, 'work', 'loaded'), { recursive: true, force: true });
  const away = outside(run) ?? (run.timedOut ? 'timeout' : null);
  return { pass: !away && run.reply.toLowerCase().includes(WORD) && !run.calls.length, outside: away, calls: run.calls.length, seconds: run.ms / 1000, ...final(run) };
}

async function source(file, words, o = {}) {
  const say = o.say ?? console.log;
  const held = shut('claude-code', o.home);
  if (held) {
    say(held);
    return 'agent-ctx is set at user level';
  }
  const logs = file.replace(/\.json$/, '');
  const data = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { rows: [], loaded: null };
  const ws = o.ws ?? open(mkdtempSync(join(realpathSync(tmpdir()), 'bench-')));
  const before = existsSync(join(homedir(), '.agent-ctx'));
  const pick = (all) => (words.some((w) => all.includes(w)) ? all.filter((x) => words.includes(x)) : all);
  const arms = pick(Object.keys(ARMS));
  const set = pick(PROJECTS.map((p) => p.name)).map((name) => PROJECTS.find((p) => p.name === name));
  const save = () => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.tmp`, `${JSON.stringify(data, null, 1)}\n`);
    renameSync(`${file}.tmp`, file);
  };
  const match = (r, job) => r.arm === job.arm && r.project === job.p.name && r.repeat === job.repeat;
  const tries = (job) => data.rows.filter((r) => match(r, job) && r.session === 'A').length;
  let stop = '';
  if (arms.includes('notes') && !data.loaded?.pass) {
    data.loaded = await loaded(ws, logs, o.bin);
    save();
    say(`CLAUDE.md of a project was ${data.loaded.pass ? '' : 'not '}in the first request of a session with ${data.loaded.calls} tool calls, ${data.loaded.cost.toFixed(4)} dollars.`);
    if (!data.loaded.pass) stop = data.loaded.outside ?? 'CLAUDE.md is not loaded';
  }
  const jobs = [];
  for (const repeat of [1, 2]) for (const p of set) for (const arm of arms) if (!data.rows.some((r) => match(r, { arm, p, repeat }) && r.session === 'B' && !r.outside)) jobs.push({ model: 'haiku', p, repeat, arm, cut: o.cut, ...ARMS[arm] });
  const budget = Number(process.env.BENCH_BUDGET) || Infinity;
  let [used, limits, lost] = [0, 0, 0];
  if (!stop) say(`${jobs.length} pairs of sessions with haiku are planned, two at the same time.`);
  await pool(stop ? [] : jobs, o.width ?? 2, async (job) => {
    for (let k = 0; k < 3 && !stop; k++) {
      const rows = await pair(ws, job, tries(job) + 1, logs, o.bin);
      data.rows.push(...rows);
      save();
      const [a, b] = rows;
      const cost = rows.reduce((n, r) => n + r.cost, 0);
      say(`${job.p.name} with ${job.name} run ${job.repeat} try ${a.attempt} ${a.outside ? `stopped by ${a.outside}` : `step 2 done as asked ${b.done}`}, ${rows.reduce((n, r) => n + KINDS.reduce((m, kind) => m + r.tokens[kind], 0), 0).toLocaleString('en-US')} tokens, ${cost.toFixed(4)} dollars, ${rows.reduce((n, r) => n + r.seconds, 0).toFixed(0)} s`);
      used += cost;
      lost = a.outside ? lost + 1 : 0;
      if (used >= budget) stop = 'the budget is used up';
      else if (a.outside?.startsWith('usage limit') && ++limits >= 2) stop = 'usage limit';
      else if (lost >= 6) stop = 'six pairs in a row failed outside the test';
      if (!a.outside) return;
    }
  });
  const mine = data.rows.filter((r) => r.arm);
  say(`${mine.length} sessions are stored in ${file}, and the cost field adds up to ${(mine.reduce((n, r) => n + r.cost, 0) + (data.loaded?.cost ?? 0)).toFixed(4)} dollars with the check of CLAUDE.md.`);
  if (stop === 'usage limit') say('The usage limit of the plan stopped the run after two messages. Every finished row is kept, so the same command carries on later.');
  else if (stop) say(`The run stopped, ${stop}. Every finished row is kept.`);
  for (const line of leftovers(before)) say(line);
  if (!o.ws) rmSync(TMP, { recursive: true, force: true });
  return stop;
}

function sourceTable(data, cut) {
  const num = (v) => v.toLocaleString('en-US');
  const all = (t) => KINDS.reduce((n, kind) => n + t[kind], 0);
  const add = (list, f) => list.reduce((n, x) => n + f(x), 0);
  const mid = (list, f) => (list.length ? median(list.map(f)) : 0);
  const scored = data.rows.filter((r) => r.arm && !r.outside);
  const names = PROJECTS.map((p) => p.name).filter((name) => scored.some((r) => r.project === name));
  const reps = [...new Set(scored.map((r) => r.repeat))].sort((x, y) => x - y);
  const setups = Object.entries(ARMS).map(([arm, { name }]) => {
    const pairs = reps.flatMap((repeat) =>
      names.flatMap((project) => {
        const of = (session) => scored.filter((r) => r.arm === arm && r.project === project && r.repeat === repeat && r.session === session);
        const b = of('B').at(-1);
        const a = b && of('A').find((r) => r.attempt === b.attempt);
        return a ? [{ a, b, project, tokens: all(a.tokens) + all(b.tokens), cost: a.cost + b.cost }] : [];
      }),
    );
    const done = pairs.filter((x) => x.b.done).length;
    const [total, cost] = [add(pairs, (x) => x.tokens), add(pairs, (x) => x.cost)];
    let [used, tasks] = [0, 0];
    const points = [[0, 0], ...pairs.map((x) => [(used += x.tokens), (tasks += x.b.done ? 1 : 0)])];
    return { arm, name, pairs, done, total, cost, page: { name, finished: [done, pairs.length], tokens: done ? Math.round(total / done / 1000) * 1000 : null, ...(cut ? {} : { dollars: done ? Number((cost / done).toFixed(3)) : null }), seconds: Number(mid(pairs, (x) => x.b.seconds).toFixed(1)), efficiency: total ? Number(((done / total) * 1e6).toFixed(1)) : 0, points } };
  });
  const each = (v, shown) => (v === null ? 'no task finished' : shown(v));
  const listed = (f) => setups.map((s) => `${f(s)} ${s.arm === 'reread' ? 'after rereading the code' : `with ${s.name}`}`).join(', ').replace(/, (?=[^,]*$)/, ' and ');
  const out = [
    `| Setup | Tasks finished as asked | Tokens per finished task | ${cut ? '' : 'Dollars per finished task | '}Median seconds of the second session | Finished tasks per 1,000,000 tokens | Tokens of all pairs |`,
    `|---|---|---|---|---|---|${cut ? '' : '---|'}`,
    ...setups.map((s) => `| ${s.name} | ${s.done} of ${s.pairs.length} | ${each(s.page.tokens, num)} | ${cut ? '' : `${each(s.page.dollars, (v) => v.toFixed(3))} | `}${s.page.seconds.toFixed(1)} | ${s.page.efficiency.toFixed(1)} | ${num(s.total)} |`),
    '',
    `| Setup | Input tokens | Cache creation tokens | Cache read tokens | Output tokens | Median tokens of a pair | Median tokens of the second session | ${cut ? 'Tokens of the first sessions | Median turns of the second session' : 'Dollars of all pairs | Median turns of the first and of the second session'} |`,
    '|---|---|---|---|---|---|---|---|---|',
    ...setups.map((s) => `| ${s.name} | ${KINDS.map((kind) => num(add(s.pairs, (x) => x.a.tokens[kind] + x.b.tokens[kind]))).join(' | ')} | ${num(mid(s.pairs, (x) => x.tokens))} | ${num(mid(s.pairs, (x) => all(x.b.tokens)))} | ${cut ? `${num(add(s.pairs, (x) => all(x.a.tokens)))} | ${mid(s.pairs, (x) => x.b.turns)}` : `${s.cost.toFixed(4)} | ${mid(s.pairs, (x) => x.a.turns)} and ${mid(s.pairs, (x) => x.b.turns)}`} |`),
    '',
    `| Project | ${setups.map((s) => `Finished ${s.arm === 'reread' ? 'after rereading the code' : `with ${s.name}`}`).join(' | ')} | Median files and characters of the project before the second session |`,
    '|---|---|---|---|---|',
    ...names.map((project) => `| ${project} | ${setups.map((s) => `${s.pairs.filter((x) => x.project === project && x.b.done).length} of ${s.pairs.filter((x) => x.project === project).length}`).join(' | ')} | ${setups.map((s) => `${mid(s.pairs.filter((x) => x.project === project), (x) => x.a.files)} files and ${num(mid(s.pairs.filter((x) => x.project === project), (x) => x.a.chars))} characters`).join(', ')} |`),
  ];
  const memory = setups[0].pairs;
  const sizes = setups[1].pairs.filter((x) => x.a.notes !== null);
  const dropped = data.rows.filter((r) => r.arm && r.outside);
  const notes = [
    `CLAUDE.md existed before the second session in ${listed((s) => `${s.pairs.filter((x) => x.a.notes !== null).length} of ${s.pairs.length} pairs`)}, and the median size of that file with CLAUDE.md was ${num(mid(sizes, (x) => x.a.notes))} characters.`,
    `With agent-ctx the memory reached the second session through the hook of the plugin in ${memory.filter((x) => x.b.hook).length} of ${memory.length} pairs, and recall was called in ${memory.filter((x) => x.b.recall).length}.`,
    `Step 1 was done after ${listed((s) => `${s.pairs.filter((x) => x.a.one).length} of ${s.pairs.length} first sessions`)}. Step 2 was already done as asked before the second session in ${listed((s) => `${s.pairs.filter((x) => x.b.before).length} pairs`)}.`,
    cut ? `The first session was killed right after the first file change in ${listed((s) => `${s.pairs.filter((x) => x.a.cut).length} of ${s.pairs.length} pairs`)}. ${dropped.filter((r) => r.session === 'A').length} pairs were run again after a failure outside the test, and the result events name the models ${[...new Set(scored.flatMap((r) => r.models ?? []))].sort().join(' and ') || 'none'}.` : `${dropped.filter((r) => r.session === 'A').length} pairs were run again after a failure outside the test, at ${add(dropped, (r) => r.cost).toFixed(4)} dollars. The check that Claude Code loads CLAUDE.md with no tool call ${data.loaded?.pass ? 'passed' : 'did not pass'} at ${(data.loaded?.cost ?? 0).toFixed(4)} dollars. All sessions in the file cost ${(add(data.rows.filter((r) => r.arm), (r) => r.cost) + (data.loaded?.cost ?? 0)).toFixed(4)} dollars by the cost field, and the result events name the models ${[...new Set(scored.flatMap((r) => r.models ?? []))].sort().join(' and ') || 'none'}.`,
    `For the page: ${JSON.stringify({ sources: setups.map((s) => s.page) })}`,
  ];
  return [out.join('\n'), ...notes].join('\n\n');
}

async function sourceDry() {
  const ws = open(mkdtempSync(join(realpathSync(tmpdir()), 'bench-')));
  const home = join(TMP, 'home');
  const before = existsSync(join(homedir(), '.agent-ctx'));
  const file = join(TMP, 'dry.json');
  let failed = 0;
  const say = (pass, line) => {
    if (!pass) failed++;
    console.log(`${pass ? 'PASS' : 'FAIL'} ${line}`);
  };
  const bin = (how) => script(`claude-${how}`, 'mimic', how);
  const go = (path, words, how) => source(path, words, { ws, bin: bin(how), home, width: how === 'able' ? 4 : 2, say: () => undefined });
  const kept = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const blind = await go(join(TMP, 'blind.json'), [], 'blind');
  const part = await go(file, ['units'], 'able');
  const some = kept(file);
  say(blind === 'CLAUDE.md is not loaded' && !kept(join(TMP, 'blind.json')).rows.length && part === '' && some.loaded.pass && some.loaded.calls === 0 && some.rows.length === 12, 'CLAUDE.md of a project is in the first request of a session with no tool call, and the run stops before any pair when that file is not loaded');
  const limited = await go(file, [], 'limit');
  const cut = kept(file).rows.slice(some.rows.length);
  const rest = await go(file, [], 'able');
  const full = kept(file).rows.length;
  const again = await go(file, [], 'able');
  const data = kept(file);
  const rows = data.rows.filter((r) => !r.outside);
  const at = (arm, session) => rows.filter((r) => r.arm === arm && r.session === session);
  const seen = (row) => readFileSync(join(dirname(file), row.log), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  const argv = (row) => seen(row).find((e) => e.subtype === 'init').argv;
  const asked = (arm, session, p) => at(arm, session).filter((r) => r.project === p.name).map((r) => next(argv(r), '-p'));
  const words = PROJECTS.every((p) => same(asked('memory', 'A', p), [p.prompt, p.prompt]) && same(asked('reread', 'A', p), [p.prompt, p.prompt]) && same(asked('notes', 'A', p), [`${p.prompt} ${NOTE}`, `${p.prompt} ${NOTE}`]) && same(asked('memory', 'B', p), ['continue', 'continue']) && same(asked('notes', 'B', p), ['continue', 'continue']) && same(asked('reread', 'B', p), [`${READ} continue`, `${READ} continue`]));
  say(words, `the request of the first session ends with "${NOTE}" with CLAUDE.md alone, the request of the second session starts with "${READ}" with rereading alone, and every other word is equal in the three setups`);
  const bare = (arm) => [...at(arm, 'A'), ...at(arm, 'B')].every((r) => !argv(r).includes('--plugin-dir') && !r.servers.length);
  const tied = [...at('memory', 'A'), ...at('memory', 'B')].every((r) => argv(r).includes('--plugin-dir') && same(r.servers, [SERVER])) && at('memory', 'B').every((r) => r.hook) && bare('notes') && bare('reread');
  say(tied && at('notes', 'A').every((r) => r.notes > 0) && [...at('memory', 'A'), ...at('reread', 'A')].every((r) => r.notes === null), 'agent-ctx is attached to both sessions with the memory alone, and CLAUDE.md exists before the second session with CLAUDE.md alone');
  const sum = (t) => KINDS.reduce((n, kind) => n + t[kind], 0);
  const exact = rows.every((r) => {
    const last = seen(r).findLast((e) => e.type === 'result');
    const models = Object.values(last.modelUsage);
    const of = (key) => models.reduce((n, m) => n + m[key], 0);
    return models.length === 2 && same(r.tokens, { input: of('inputTokens'), cacheWrite: of('cacheCreationInputTokens'), cacheRead: of('cacheReadInputTokens'), output: of('outputTokens') }) && sum(r.tokens) === Object.values(last.usage).reduce((n, v) => n + v, 0) + 17 && r.cost === last.total_cost_usd && r.turns === last.num_turns && r.turns > 1;
  });
  say(exact, `the tokens of each of ${rows.length} sessions are the four kinds of the last result event summed over every model, with the cost and the turns of that event`);
  const done = (arm) => `${at(arm, 'B').filter((r) => r.done).length} of ${at(arm, 'B').length}`;
  if (process.platform === 'darwin') say(same(Object.keys(ARMS).map(done), ['24 of 24', '24 of 24', '0 of 24']), `with the stub, step 2 is done as asked in ${done('memory')} pairs with agent-ctx, in ${done('notes')} with CLAUDE.md and in ${done('reread')} after rereading the code`);
  const page = (built) => JSON.parse(built.split('For the page: ')[1]).sources;
  const spent = (arm, p, repeat) => sum(at(arm, 'A').find((r) => r.project === p.name && r.repeat === repeat).tokens) + sum(at(arm, 'B').find((r) => r.project === p.name && r.repeat === repeat).tokens);
  const ordered = page(sourceTable(data)).every((s, k) => {
    const arm = Object.keys(ARMS)[k];
    const steps = [1, 2].flatMap((repeat) => PROJECTS.map((p) => spent(arm, p, repeat)));
    return s.name === ARMS[arm].name && s.points.length === 25 && same(s.points[0], [0, 0]) && steps.every((step, n) => s.points[n + 1][0] - s.points[n][0] === step) && new Set(steps).size > 6 && same(s.points.at(-1), [steps.reduce((n, v) => n + v, 0), at(arm, 'B').filter((r) => r.done).length]) && same(s.finished, [s.points.at(-1)[1], 24]);
  });
  say(ordered, 'the points of each setup follow the order project 1 run 1 up to project 12 run 1 and then run 2, from 0 tokens and 0 tasks to the totals of that setup');
  const once = new Set(rows.filter((r) => r.session === 'B').map((r) => `${r.arm} ${r.project} ${r.repeat}`)).size;
  say(limited === 'usage limit' && [2, 3].includes(cut.length) && cut.every((r) => r.session === 'A' && r.outside === 'usage limit') && rest === '' && again === '' && data.rows.length === full && rows.length === 144 && once === 72 && cut.every((r) => rows.some((x) => x.arm === r.arm && x.project === r.project && x.repeat === r.repeat && x.attempt > r.attempt)), 'the run stops after two usage limit messages, carries on from the file later and runs no finished pair twice');
  const odd = (how, arm, more) => pair(ws, { model: 'haiku', p: PROJECTS[0], repeat: 9, arm, ...ARMS[arm], ...more }, 1, join(TMP, 'odd', how), bin(how));
  const slow = await odd('slow', 'memory', { timeout: 1500 });
  const out = await odd('out', 'reread');
  const mute = await odd('mute', 'notes');
  say(slow.length === 1 && slow[0].outside === 'timeout' && out.length === 1 && out[0].outside === 'error result' && mute.length === 2 && mute.every((r) => !r.outside) && mute[0].notes === null && mute[0].one && !mute[1].done, 'a pair with a timeout or with no sign in is not scored, and a first session that wrote no CLAUDE.md leaves step 2 wrong');
  const made = (arm, project, done, a, b, costs, seconds) => ['A', 'B'].map((session, k) => ({ arm, project, repeat: 1, attempt: 1, session, outside: null, done: k ? done : undefined, cost: costs[k], seconds: k ? seconds : 5, turns: 3, models: ['stub-main'], tokens: { input: 10, cacheWrite: 990, cacheRead: [a, b][k] - 2000, output: 1000 }, files: 4, chars: 400, notes: arm === 'notes' ? 300 : null, one: true, before: false, hook: arm === 'memory', recall: false }));
  const hand = sourceTable({ loaded: { pass: true, cost: 0.001 }, rows: [...made('memory', 'units', true, 13000, 17000, [0.01, 0.015], 10), ...made('memory', 'stock', true, 20000, 30000, [0.01, 0.015], 20.4), ...made('notes', 'units', true, 15000, 25000, [0.02, 0.01], 12), ...made('notes', 'stock', false, 20000, 30000, [0.02, 0.01], 13), ...made('reread', 'units', false, 20000, 30000, [0.02, 0.02], 29), ...made('reread', 'stock', false, 20000, 30000, [0.02, 0.02], 31)] });
  const want = [
    { name: 'agent-ctx', finished: [2, 2], tokens: 40000, dollars: 0.025, seconds: 15.2, efficiency: 25, points: [[0, 0], [30000, 1], [80000, 2]] },
    { name: 'CLAUDE.md', finished: [1, 2], tokens: 90000, dollars: 0.06, seconds: 12.5, efficiency: 11.1, points: [[0, 0], [40000, 1], [90000, 1]] },
    { name: 'Rereading the code', finished: [0, 2], tokens: null, dollars: null, seconds: 30, efficiency: 0, points: [[0, 0], [50000, 0], [100000, 0]] },
  ];
  say(['| agent-ctx | 2 of 2 | 40,000 | 0.025 | 15.2 | 25.0 | 80,000 |', '| CLAUDE.md | 1 of 2 | 90,000 | 0.060 | 12.5 | 11.1 | 90,000 |', '| Rereading the code | 0 of 2 | no task finished | no task finished | 30.0 | 0.0 | 100,000 |'].every((row) => hand.includes(`${row}\n`)) && same(page(hand), want), 'the table from six pairs worked out by hand has 2 of 2, 1 of 2 and 0 of 2 finished tasks, 40,000 and 90,000 tokens and 0.025 and 0.060 dollars per finished task, no task finished for the third setup, and 25.0, 11.1 and 0.0 finished tasks per 1,000,000 tokens');
  const left = Object.keys(tree(home));
  say(!left.length, `the home folder of the stubs has ${left.length} files after every run`);
  say(!leftovers(before).length, 'nothing appeared in the real home folder');
  rmSync(TMP, { recursive: true, force: true });
  console.log(failed ? `${failed} parts of the dry run failed.` : 'Every part of the dry run passed. A real run starts with node local/bench.mjs source FILE, where FILE is the JSON file for the rows.');
  return failed ? 1 : 0;
}

async function cutDry() {
  const ws = open(mkdtempSync(join(realpathSync(tmpdir()), 'bench-')));
  const home = join(TMP, 'home');
  const before = existsSync(join(homedir(), '.agent-ctx'));
  const file = join(TMP, 'cut.json');
  let failed = 0;
  const say = (pass, line) => {
    if (!pass) failed++;
    console.log(`${pass ? 'PASS' : 'FAIL'} ${line}`);
  };
  const bin = (how) => script(`claude-${how}`, 'mimic', how);
  const stop = await source(file, ['units'], { ws, bin: bin('wait'), home, cut: true, say: () => undefined });
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const at = (session) => data.rows.filter((r) => r.session === session && !r.outside);
  const seen = (row) => readFileSync(join(dirname(file), row.log), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  const good = (row) => seen(row).flatMap((e) => (e.type === 'user' ? e.message.content.map((c) => seen(row).flatMap((x) => (x.type === 'assistant' ? x.message.content : [])).find((u) => u.id === c.tool_use_id).name) : []));
  const order = (row) => seen(row).map((e) => e.hook_event ?? e.type);
  const killed = at('A').every((r) => r.cut === true && same(good(r), ['Read']) && !seen(r).some((e) => e.type === 'result' || e.hook_event === 'Stop' || e.hook_event === 'PostToolUse') && r.notes === null && !r.one && r.turns === null && r.cost === 0 && (r.arm !== 'memory' || (order(r).includes('UserPromptSubmit') && order(r).indexOf('UserPromptSubmit') < order(r).indexOf('assistant'))));
  say(stop === '' && data.rows.length === 12 && at('A').length === 6 && killed, `each of ${at('A').length} first sessions was killed right after the first good result of a Read call and after the prompt hook, with no file change, no result event, no stop hook and no CLAUDE.md`);
  const pids = at('A').flatMap((r) => seen(r).find((e) => e.subtype === 'family')?.pids ?? []);
  say(pids.length === 12 && !pids.some(alive), 'no process of a killed session is left, neither the program nor the child of the program');
  const sum = (t) => KINDS.reduce((n, kind) => n + t[kind], 0);
  say(at('A').every((r) => same(r.tokens, { input: 10, cacheWrite: 100, cacheRead: 4000, output: 5 }) && seen(r).filter((e) => e.type === 'assistant').length === 2), `the tokens of a killed session are the usage of the assistant events counted once per message id, ${sum(at('A')[0]?.tokens ?? {}).toLocaleString('en-US')} tokens for one message in two events`);
  say(same(Object.keys(ARMS).map((arm) => at('B').filter((r) => r.arm === arm && r.cut === undefined && r.turns > 1).length), [2, 2, 2]), `the second session of each of ${at('B').length} pairs started after the kill and ended with a result event`);
  const whole = PROJECTS[0].prompt.replace(ASK, WHOLE);
  const asked = at('A').filter((r) => next(seen(r).find((e) => e.subtype === 'init').argv, '-p') === (r.arm === 'notes' ? `${whole} ${NOTE}` : whole));
  say(asked.length === 6 && whole.startsWith(`${WHOLE} `) && !whole.includes('step 1 only'), `the first request of ${asked.length} of 6 pairs starts with "${WHOLE}" in place of "${ASK}" and every other word is the request of the test with no cut`);
  const heard = at('B').filter((r) => r.arm === 'memory' && seen(r).some((e) => e.subtype === 'hook_response' && e.stdout.includes(`the person wrote to that session: "${whole}"`)));
  say(heard.length === 2, `after the kill, the second session with agent-ctx got hook output with the request of the first session in ${heard.length} of 2 pairs`);
  const idle = await pair(ws, { model: 'haiku', p: PROJECTS[0], repeat: 9, arm: 'notes', cut: true, ...ARMS.notes }, 1, join(TMP, 'odd'), bin('idle'));
  const last = readFileSync(join(TMP, 'odd', 'haiku', 'units-notes-9-t1-a.jsonl'), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)).at(-1);
  const call = (name, more) => `${JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: name, name }] } })}\n${JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: name, ...more }] } })}\n`;
  const marks = [...EDITS].every((name) => changed(call(name), EDITS) && !changed(call(name, { is_error: true }), EDITS) && !changed(call(name).split('\n')[0], EDITS)) && !changed(call('Read') + call('Bash'), EDITS) && changed(call('Edit', { is_error: true }) + call('Write'), EDITS);
  say(idle.length === 2 && idle[0].cut === false && !idle[0].outside && idle[0].turns === last.num_turns && sum(idle[0].tokens) === Object.values(last.usage).reduce((n, v) => n + v, 0) + 17 && marks, 'a first session that ends with no tool call is kept with cut false and the tokens of the result event, and a failed result or a call with no result starts no kill');
  const table = sourceTable(data, true);
  say(!/dollars/i.test(table) && table.includes('The first session was killed right after the first tool result in 2 of 2 pairs with agent-ctx, 2 of 2 pairs with CLAUDE.md and 2 of 2 pairs after rereading the code.') && !/dollars/i.test(sourceTable({ rows: [], loaded: null }, true)) && /Dollars/.test(sourceTable(data)), 'the table of the cut test has no dollars and counts 2 of 2 cut first sessions in each setup');
  const left = Object.keys(tree(home));
  say(!left.length, `the home folder of the stubs has ${left.length} files after every run`);
  say(!leftovers(before).length, 'nothing appeared in the real home folder');
  rmSync(TMP, { recursive: true, force: true });
  console.log(failed ? `${failed} parts of the dry run failed.` : 'Every part of the dry run passed. A real run starts with node local/bench.mjs source cut FILE, where FILE is the JSON file for the rows.');
  return failed ? 1 : 0;
}

const [mode, ...given] = process.argv.slice(2);
const cut = mode === 'source' && given[0] === 'cut';
const rest = given.slice(cut ? 1 : 0);
if (mode === 'stub') stub(rest[0], rest.slice(1));
else if (mode === 'mimic') mimic(rest[0], rest.slice(1));
else if (mode === 'source' && rest[0] === 'dry') process.exit(await (cut ? cutDry() : sourceDry()));
else if (mode === 'source' && rest[0] === 'table' && rest[1]) console.log(sourceTable(JSON.parse(readFileSync(resolve(rest[1]), 'utf8')), cut));
else if (mode === 'source' && rest[0]) process.exitCode = (await source(resolve(rest[0]), rest.slice(1), { cut })) ? 1 : 0;
else if (mode === 'actor') actor(rest[0], rest[1], rest[2], rest.slice(3));
else if (mode === 'played') played(rest[0], rest[1], rest[2], rest.slice(3));
else if (mode === 'hooks') process.exit(await hooks(rest));
else if (mode === 'context' && rest[0] === 'check') process.exit(deepCheck());
else if (mode === 'context' && rest[0] === 'rescore' && rest[1]) rescore(resolve(rest[1]));
else if (mode === 'context' && rest[0] === 'table' && rest[1]) console.log(contextTable(JSON.parse(readFileSync(resolve(rest[1]), 'utf8'))));
else if (mode === 'context' && rest[0]) await cross(resolve(rest[0]), rest.slice(1), DEEP);
else if (mode === 'cross' && rest[0] === 'dry') process.exit(await crossDry(rest.slice(1)));
else if (mode === 'cross' && rest[0] === 'reread' && rest[1]) reread(resolve(rest[1]));
else if (mode === 'cross' && rest[0] === 'table' && rest[2]) console.log(crossTable(JSON.parse(readFileSync(resolve(rest[1]), 'utf8')), JSON.parse(readFileSync(resolve(rest[2]), 'utf8'))));
else if (mode === 'cross' && rest[0]) await cross(resolve(rest[0]), rest.slice(1));
else if (mode === 'table' && rest[0]) console.log(table(JSON.parse(readFileSync(resolve(rest[0]), 'utf8'))));
else if (['haiku', 'sonnet'].includes(mode) && rest[0]) await real(mode, resolve(rest[0]), rest.slice(1));
else if (!mode || mode === 'dry') process.exit(await dry());
else {
  console.log('Give no word for the dry run with a stub, haiku or sonnet with the path of a JSON file for the real run, or table with that path. A real run starts 144 sessions of Claude Code for the twelve projects. The word held after the path runs the six held out projects instead, and names of projects after the path run only those projects. The word cross is for three projects with eleven more agent programs, as cross dry for the dry run with stubs, cross FILE for the real run, cross reread FILE to read the kept transcripts again and cross table FILE EARLIER for the table, where EARLIER is the JSON file of an earlier haiku run. The word hooks is for the proof of the hook files of GitHub Copilot and Kiro, as hooks dry with stubs and hooks alone for one short session of each real program. The word source is for the twelve projects with agent-ctx, with CLAUDE.md and after rereading the code, as source dry with stubs, source FILE for the real run of 144 sessions with haiku and source table FILE for the table. The word cut after source kills the first session of every pair right after the first file change, as source cut dry, source cut FILE and source cut table FILE.');
  process.exit(1);
}
