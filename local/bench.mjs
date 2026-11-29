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
