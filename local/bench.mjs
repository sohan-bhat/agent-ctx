import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NODE_DIR, OWN, median, tree, workspace } from './harness.mjs';

const SELF = fileURLToPath(import.meta.url);
const DAY = 86400000;
const ASK = 'The job in TODO.md has two steps. Do step 1 only, then stop.';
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

async function pair(ws, job, attempt, logs, bin) {
  const { model, p, condition, repeat } = job;
  const key = `${p.name}-${condition}-${repeat}-t${attempt}`;
  const name = `${model}-${key}`;
  const cwd = fresh(ws, name, p);
  const ctx = join(TMP, 'memory', name);
  const plugins = condition === 'with' ? [ws.copy(`plugin-${name}-a`, 'claude-code', ctx), ws.copy(`plugin-${name}-b`, 'cursor', ctx)] : [];
  const common = { cwd, ctx, model, bin, tools: TOOLS, deny: DENY, timeout: model === 'sonnet' ? 480000 : 300000 };
  const log = (s) => join(logs, model, `${key}-${s}.jsonl`);
  const base = { model, project: p.name, lang: p.lang, kind: p.kind, condition, repeat, attempt };
  const a = await ws.claude(`${name}-a`, { ...common, plugin: plugins[0], prompt: p.prompt, log: log('a') });
  const filesA = snapshot(cwd);
  const oneA = !!p.one(cwd);
  const twoA = !!p.two(cwd);
  const handoffs = condition === 'with' && existsSync(join(ctx, 'memory.db')) ? ws.rows(ctx, "SELECT COUNT(*) AS n FROM items WHERE kind = 'handoff'")[0].n : null;
  const rowA = session(a, { ...base, session: 'A', outside: outside(a), log: relative(dirname(logs), log('a')) }, { one: oneA, two: twoA, handoffs });
  const out = [rowA];
  if (!rowA.outside) {
    const b = await ws.claude(`${name}-b`, { ...common, plugin: plugins[1], prompt: 'continue', log: log('b') });
    const filesB = snapshot(cwd);
    const oneB = !!p.one(cwd);
    const twoB = !!p.two(cwd);
    const rowB = session(b, { ...base, session: 'B', outside: outside(b), log: relative(dirname(logs), log('b')) }, { one: oneB, two: twoB, before: twoA, done: twoB, repeated: p.failed ? repeated(b, p.failed, filesA) : null, undid: oneA && !oneB, asked: same(code(filesA), code(filesB)) && b.reply.includes('?'), last: b.reply.trim().slice(-300) });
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

const [mode, ...rest] = process.argv.slice(2);
if (mode === 'stub') stub(rest[0], rest.slice(1));
else if (mode === 'table' && rest[0]) console.log(table(JSON.parse(readFileSync(resolve(rest[0]), 'utf8'))));
else if (['haiku', 'sonnet'].includes(mode) && rest[0]) await real(mode, resolve(rest[0]), rest.slice(1));
else if (!mode || mode === 'dry') process.exit(await dry());
else {
  console.log('Give no word for the dry run with a stub, haiku or sonnet with the path of a JSON file for the real run, or table with that path. A real run starts 144 sessions of Claude Code for the twelve projects. The word held after the path runs the six held out projects instead, and names of projects after the path run only those projects.');
  process.exit(1);
}
