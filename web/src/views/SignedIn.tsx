import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ListIcon } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { api, type Agent, type Item, type Live, type Me, type RuleBody, type Space as SpaceData } from '@/lib/api';
import { GONE } from '@/lib/local';
import { count, isPending, megabytes, since, tokens } from '@/lib/utils';
import { navigate } from '@/router';
import { AddAgent, Agents } from './AddAgent';
import { AgentMenu, DeleteAccount, Merge } from './Dialogs';
import type { Actions } from './Panel';
import { Rules, type RuleActions } from './Rules';
import { Space } from './Space';

const HOUR = 3_600_000;
const LOCAL = import.meta.env.MODE === 'page';
const MemoryMap = import.meta.env.MODE === 'page' ? lazy(() => import('./MemoryMap')) : null;

function upsert<T extends { id: string }>(list: T[], next: T): T[] {
  const i = list.findIndex((x) => x.id === next.id);
  if (i < 0) return [...list, next];
  const out = list.slice();
  out[i] = next;
  return out;
}

export function SignedIn({ me: first, onSignedOut }: { me: Me; onSignedOut: () => void }) {
  const [me, setMe] = useState(first);
  const [data, setData] = useState<SpaceData | null>(null);
  const [failed, setFailed] = useState(false);
  const [online, setOnline] = useState(true);
  const [offset, setOffset] = useState(0);
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [scrub, setScrub] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [rules, setRules] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [merging, setMerging] = useState(false);
  const [view, setView] = useState('space');
  const menuButton = useRef<HTMLButtonElement>(null);
  const backToMenu = () => menuButton.current?.focus();
  const addButton = useRef<HTMLButtonElement>(null);
  const addingRef = useRef(false);
  addingRef.current = adding;
  const meTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const agentIds = useRef(new Set<string>());
  agentIds.current = new Set((data?.agents ?? []).map((a) => a.id));

  const load = useCallback(async () => {
    try {
      const s = await api.space();
      setData(s);
      setOffset(s.now - Date.now());
      setClockNow(Date.now());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  const refreshMe = useCallback(() => {
    if (meTimer.current) clearTimeout(meTimer.current);
    meTimer.current = setTimeout(() => {
      api
        .me()
        .then((m) => (m ? setMe(m) : onSignedOut()))
        .catch(() => {});
    }, 1500);
  }, [onSignedOut]);

  useEffect(() => {
    void load();
    const stop = api.live(
      (m: Live) => {
        if (m.type === 'reset') {
          void load();
          return;
        }
        if (m.type === 'agent' && addingRef.current && !agentIds.current.has(m.agent.id)) setAdding(false);
        setData((d) => {
          if (!d) return d;
          if (m.type === 'item') return { ...d, items: upsert(d.items, m.item) };
          if (m.type === 'remove') return { ...d, items: d.items.filter((i) => i.id !== m.id), queue: d.queue.filter((q) => q !== m.id) };
          if (m.type === 'agent-removed') return { ...d, agents: d.agents.filter((a) => a.id !== m.id) };
          return { ...d, agents: upsert(d.agents, m.agent) };
        });
        if (m.type !== 'agent' && m.type !== 'agent-removed') {
          setClockNow(Date.now());
          refreshMe();
        }
      },
      setOnline,
    );
    const tick = setInterval(() => setClockNow(Date.now()), 30_000);
    return () => {
      stop();
      clearInterval(tick);
      if (meTimer.current) clearTimeout(meTimer.current);
    };
  }, [load, refreshMe]);

  const items = data?.items ?? [];
  const agents = useMemo(() => [...(data?.agents ?? [])].sort((a, b) => a.first - b.first), [data?.agents]);
  const labels = useMemo(() => {
    const out = agents.map((a) => a.label);
    for (const i of items) if (i.origin.agent !== 'page' && !out.includes(i.origin.agent)) out.push(i.origin.agent);
    return out;
  }, [agents, items]);
  const now = clockNow + offset;
  const newest = items.reduce((m, i) => Math.max(m, i.created), 0);
  const end = Math.max(now, newest);
  const oldest = items.reduce((m, i) => Math.min(m, i.created), end);
  const start = Math.min(oldest, end - HOUR);
  const time = scrub ?? end;
  const queue = useMemo(() => new Set(data?.queue ?? []), [data?.queue]);
  const projects = data?.projects ?? [];
  const reads = useMemo(() => data?.reads ?? [], [data?.reads]);

  const patch = (id: string, f: (i: Item) => Item) => setData((d) => (d ? { ...d, items: d.items.map((i) => (i.id === id ? f(i) : i)) } : d));

  const actions: Actions = {
    pin: async (id, on) => {
      patch(id, (i) => ({ ...i, pinned: on }));
      try {
        await api.pin(id, on);
      } catch (e) {
        patch(id, (i) => ({ ...i, pinned: !on }));
        throw e;
      }
    },
    putBack: async (id) => {
      await api.putBack(id);
      setData((d) => (d ? { ...d, queue: [...new Set([...d.queue, id])] } : d));
    },
    keep: async (id) => {
      const item = items.find((i) => i.id === id);
      if (item && isPending(item)) {
        await api.setRule(id, 'active', item.line);
        patch(id, (i) => ({ ...i, body: { ...(i.body as RuleBody), status: 'active' } }));
      } else {
        await api.keep(id);
        patch(id, (i) => ({ ...i, held: false }));
      }
    },
    remove: async (id) => {
      await api.remove(id);
      setData((d) => (d ? { ...d, items: d.items.filter((i) => i.id !== id) } : d));
    },
  };

  const ruleActions: RuleActions = {
    add: async (rule) => {
      const added = await api.addRule(rule);
      setData((d) => (d ? { ...d, items: upsert(d.items, added) } : d));
    },
    set: async (id, status, line, scope) => {
      await api.setRule(id, status, line, scope);
      patch(id, (i) => ({ ...i, body: { ...(i.body as RuleBody), status, ...(status === 'active' && scope ? { scope } : {}) } }));
    },
    reload: load,
  };

  const disconnect = async (a: Agent) => {
    await api.removeAgent(a.id);
    setData((d) => (d ? { ...d, agents: d.agents.filter((x) => x.id !== a.id) } : d));
  };

  const storage = `${megabytes(me.limits.bytes)} of ${megabytes(me.limits.max)}\u00a0MB`;
  const cost = `about ${count(tokens(me.toolChars))} tokens added to each agent`;
  const notice = failed ? (
    <p>{import.meta.env.MODE === 'page' ? GONE : 'The service cannot be reached. Reload to try again.'}</p>
  ) : !online ? (
    <p>{import.meta.env.MODE === 'page' ? GONE : 'Live updates are off right now. Reload to try again.'}</p>
  ) : data && !items.length ? (
    <p>{agents.length ? `${agents.map((a) => a.label).join(', ')} connected, and nothing is saved yet.` : 'Press Add agent to begin.'}</p>
  ) : null;

  const space = (
    <Space
      projects={projects}
      agents={labels}
      items={items}
      reads={reads}
      queue={queue}
      start={start}
      end={end}
      time={time}
      actions={actions}
      notice={notice}
      label="Your shared space"
      prefer={items.length ? items.reduce((a, b) => (b.created > a.created ? b : a)).project : null}
      onTime={(t) => setScrub(t >= end - (end - start) / 600 ? null : t)}
    />
  );

  return (
    <div className="flex h-dvh flex-col pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:pl-8 sm:pr-8 md:pl-12 md:pr-12 md:pt-5">
      <a href="#space" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-sm focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">
        Skip to the space
      </a>
      <header>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <h1 translate="no" className="text-[1.125rem] font-bold leading-none tracking-[-0.01em]">
            agent-ctx
          </h1>
          <ul className="order-last flex basis-full flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] sm:order-none sm:basis-auto" aria-label="Connected agents" data-agents>
            {agents.map((a: Agent) => (
              <li key={a.id} className="max-w-full" data-agent={a.label}>
                {import.meta.env.MODE === 'page' ? (
                  <span className="inline-flex min-h-11 max-w-full items-center gap-1.5 sm:min-h-7">
                    <span translate="no" className="truncate">
                      {a.label}
                    </span>
                    <span className="num inline-block min-w-[3ch] shrink-0 text-xs">{since(a.last, now)}</span>
                  </span>
                ) : (
                  <AgentMenu agent={a} seen={since(a.last, now)} onDisconnect={disconnect} />
                )}
              </li>
            ))}
          </ul>
          <div className="ml-auto flex items-center gap-3">
            <span className="num hidden text-xs md:inline" data-storage>
              {storage}
            </span>
            <Button ref={addButton} className="h-11 rounded-full px-4 text-sm sm:h-9" onClick={() => setAdding(true)}>
              Add agent
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button ref={menuButton} variant="ghost" size="icon" className="-mr-2 size-11 sm:size-9" aria-label="Menu">
                  <ListIcon className="size-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 text-sm">
                <DropdownMenuLabel className="num grid gap-1 text-xs text-foreground md:hidden">
                  <span>{storage}</span>
                  <span>{cost}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="md:hidden" />
                <DropdownMenuItem className="min-h-11 text-sm sm:min-h-8" onSelect={() => setRules(true)}>
                  Rules
                </DropdownMenuItem>
                {projects.length > 1 && (
                  <DropdownMenuItem className="min-h-11 text-sm sm:min-h-8" onSelect={() => setMerging(true)}>
                    Merge projects
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem className="min-h-11 text-sm sm:min-h-8" onSelect={() => void api.exportAll()}>
                  Export
                </DropdownMenuItem>
                <DropdownMenuItem className="min-h-11 text-sm text-destructive focus:text-destructive sm:min-h-8" onSelect={() => setDeleting(true)}>
                  {import.meta.env.MODE === 'page' ? 'Delete memory' : 'Delete account'}
                </DropdownMenuItem>
                {import.meta.env.MODE === 'page' ? null : <DropdownMenuSeparator />}
                {import.meta.env.MODE === 'page' ? null : (
                  <DropdownMenuItem
                    className="min-h-11 text-sm sm:min-h-8"
                    onSelect={async () => {
                      try {
                        await api.signOut();
                      } finally {
                        navigate('/', true);
                        onSignedOut();
                      }
                    }}
                  >
                    Sign out
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <p className="num mt-1 hidden text-xs md:block" data-cost>
          {cost}
        </p>
      </header>
      <main className={LOCAL ? 'relative mt-3 flex min-h-0 flex-1 flex-col gap-2' : 'relative mt-3 min-h-0 flex-1'}>
        {LOCAL && (
          <ToggleGroup type="single" variant="outline" spacing={0} value={view} onValueChange={(v) => v && setView(v)} aria-label="Views">
            <ToggleGroupItem value="space" className="h-11 px-3 text-[0.8125rem] sm:h-8">
              Space
            </ToggleGroupItem>
            <ToggleGroupItem value="map" className="h-11 px-3 text-[0.8125rem] sm:h-8">
              Map
            </ToggleGroupItem>
          </ToggleGroup>
        )}
        {MemoryMap && view === 'map' ? (
          <div className="min-h-0 flex-1">
            <Suspense fallback={null}>
              <MemoryMap fresh={data} />
            </Suspense>
          </div>
        ) : (
          space
        )}
      </main>
      {import.meta.env.MODE === 'page' ? <Agents open={adding} onOpenChange={setAdding} back={() => addButton.current?.focus()} /> : <AddAgent open={adding} onOpenChange={setAdding} back={() => addButton.current?.focus()} />}
      <Rules open={rules} onOpenChange={setRules} items={items} projects={projects} actions={ruleActions} back={backToMenu} />
      <Merge
        back={backToMenu}
        open={merging}
        onOpenChange={setMerging}
        projects={projects}
        onMerge={async (from, into) => {
          await api.merge(from, into);
          await load();
        }}
      />
      <DeleteAccount
        back={backToMenu}
        open={deleting}
        onOpenChange={setDeleting}
        onDelete={async () => {
          await api.deleteAccount();
          setDeleting(false);
          navigate('/', true);
          onSignedOut();
        }}
      />
    </div>
  );
}
