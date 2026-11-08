import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Bloub, COLORS, POSES } from '@/templates/kit/bloub';
import { ProgressRing, stateOf } from './agent-team';
import type { TeamAgent, TeamTask, TeamTaskStatus } from './types';

/* Four more ways to draw the same team, beside AgentOrbit and AgentRoster. All presentational, like them:
 *   AgentBoard   the requests as cards, moving from Incoming to In progress to Done
 *   AgentLanes   one lane per agent, its tasks as bars on a sliding timeline
 *   AgentTiles   one tile per agent, its plan ticked off step by step
 *   AgentDock    one line above a composer: the lead's status and every agent's ring
 * Cards, tiles and the dock sit on background-primary, so their Bloubs use the `panel` paper. */

const hexOf = (color: string) => COLORS.find((c) => c.id === color)?.hex ?? color;
const tint = (color: string, pct: number) => `color-mix(in oklab, ${hexOf(color)} ${pct}%, transparent)`;
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const pct = (p?: number) => `${Math.round(Math.min(1, Math.max(0, p ?? 0)) * 100)}%`;
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

function Bar({ progress, className }: { progress?: number; className?: string }) {
  return (
    <span className={cn('block h-0.5 overflow-hidden rounded-full bg-separator-border', className)} aria-hidden="true">
      <span className="block h-full rounded-full bg-text-primary transition-[width] duration-300 ease-out" style={{ width: pct(progress) }} />
    </span>
  );
}

/* ---------------------------------------------------------------- Board */

export type AgentBoardLabels = Record<TeamTaskStatus, string> & { choosing: string };
const BOARD_LABELS: AgentBoardLabels = { routing: 'Incoming', working: 'In progress', done: 'Done', choosing: 'Choosing an agent…' };

/** The requests as cards in three columns. Done keeps the latest `doneLimit`, newest first. */
export function AgentBoard({
  lead,
  agents,
  tasks,
  doneLimit = 4,
  labels,
  className,
}: {
  /** Drawn on an incoming card while it has no agent yet. */
  lead: TeamAgent;
  agents: readonly TeamAgent[];
  tasks: readonly TeamTask[];
  doneLimit?: number;
  labels?: Partial<AgentBoardLabels>;
  className?: string;
}) {
  const l = { ...BOARD_LABELS, ...labels };
  const byId = new Map(agents.map((a) => [a.id, a]));
  const columns: [TeamTaskStatus, TeamTask[]][] = [
    ['routing', tasks.filter((t) => t.status === 'routing')],
    ['working', tasks.filter((t) => t.status === 'working')],
    ['done', tasks.filter((t) => t.status === 'done').slice(-doneLimit).reverse()],
  ];
  return (
    <div className={cn('grid w-full gap-3 md:grid-cols-3', className)}>
      {columns.map(([status, list]) => (
        <section key={status} aria-label={l[status]} className="flex min-h-[132px] flex-col gap-2 rounded-2xl bg-background-tertiary-default/60 p-2">
          <h3 className="flex items-center gap-2 px-1.5 pt-1 text-caption-2-medium tracking-wide text-text-tertiary uppercase">
            <span className={cn('size-1.5 rounded-full', status === 'working' ? 'animate-pulse bg-[#3ecf8e]' : status === 'done' ? 'bg-text-tertiary' : 'bg-[#f0b429]')} />
            {l[status]}
            <span className="ms-auto tabular-nums">{status === 'done' ? tasks.filter((t) => t.status === 'done').length : list.length}</span>
          </h3>
          <ul className="flex flex-col gap-2">
            {list.map((t) => {
              const a = t.agent ? byId.get(t.agent) : undefined;
              return (
                // Keyed by status too: a card that moves column mounts there, with the entrance.
                <li key={`${t.id}-${t.status}`} className="tpl-stream-in flex flex-col gap-2 rounded-xl border border-border-component-detail-container bg-background-primary-default p-3 shadow-xs">
                  <p className="line-clamp-2 text-body-2-medium text-text-primary">{t.text}</p>
                  {status === 'done' && t.result && <p className="line-clamp-2 text-caption-1-regular text-text-secondary">{t.result}</p>}
                  <div className="flex items-center gap-2 text-caption-1-regular text-text-tertiary">
                    {a ? (
                      <Bloub size={22} color={a.color} variant={a.variant} state={status === 'routing' ? 'notify' : stateOf(a, false)} frozenAt={status === 'done' ? POSES.idle : undefined} paper="panel" label={a.name} className="-m-0.5 shrink-0" />
                    ) : (
                      <Bloub size={22} color={lead.color} variant={lead.variant} state="swirl" paper="panel" label={lead.name} className="-m-0.5 shrink-0" />
                    )}
                    <span className="truncate">{a ? (status === 'working' && a.steps ? `${a.name} · ${a.steps[Math.min(a.steps.length - 1, Math.floor((t.progress ?? 0) * a.steps.length))]}` : a.name) : l.choosing}</span>
                    <span className="ms-auto shrink-0 font-mono tabular-nums">
                      {status === 'working' ? pct(t.progress) : status === 'done' && t.startedAt && t.endedAt ? seconds(t.endedAt - t.startedAt) : status === 'done' ? <Check className="size-3.5" strokeWidth={2.4} /> : null}
                    </span>
                  </div>
                  {status === 'working' && <Bar progress={t.progress} />}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- Lanes */

/** Re-renders every `ms` while mounted: the lanes slide with the clock, not only when a task changes. */
function useNow(ms: number) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** One lane per agent: each task is a bar from its start to its end (or to now), over the last `span` ms. */
export function AgentLanes({ agents, tasks, target, span = 40_000, className }: { agents: readonly TeamAgent[]; tasks: readonly TeamTask[]; target?: string; span?: number; className?: string }) {
  // Reduced motion: the lanes still move (they are a clock), in steps of a second instead of a glide.
  const [step] = useState(() => (reducedMotion() ? 1000 : 120));
  const now = useNow(step);
  const from = now - span;
  const ticks = [4, 3, 2, 1].map((k) => Math.round((span * k) / 4 / 1000));
  return (
    <div className={cn('flex w-full flex-col gap-1.5', className)}>
      {agents.map((a) => {
        const bars = tasks.filter((t) => t.agent === a.id && t.startedAt !== undefined && (t.endedAt ?? now) > from);
        return (
          <div key={a.id} className={cn('grid grid-cols-[112px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[136px_minmax(0,1fr)]', a.status === 'offline' && 'opacity-50')}>
            <div className="flex min-w-0 items-center gap-2">
              <Bloub size={28} color={a.color} variant={a.variant} state={stateOf(a, a.id === target)} frozenAt={a.status === 'working' || a.id === target ? undefined : POSES[stateOf(a, false)]} label={a.name} className="shrink-0" />
              <span className="min-w-0">
                <span className="block truncate text-caption-1-medium text-text-primary">{a.name}</span>
                <span className="block truncate text-caption-2-regular text-text-tertiary">{a.role}</span>
              </span>
            </div>
            <div className={cn('relative h-9 overflow-hidden rounded-lg bg-background-tertiary-default/60', a.status === 'offline' && 'bg-[repeating-linear-gradient(135deg,transparent_0_6px,color-mix(in_oklab,var(--color-text-primary)_6%,transparent)_6px_12px)]')}>
              {a.status === 'offline' && <span className="absolute inset-0 flex items-center px-3 text-caption-1-regular text-text-tertiary">{a.activity ?? 'Away'}</span>}
              {bars.map((t) => {
                const left = Math.max(0, (t.startedAt! - from) / span);
                const right = Math.min(1, ((t.endedAt ?? now) - from) / span);
                const live = t.status === 'working';
                return (
                  <div
                    key={t.id}
                    title={t.text}
                    className={cn('absolute inset-y-1.5 flex min-w-1 items-center overflow-hidden rounded-md border-s-2', live && 'shadow-xs')}
                    style={{ left: `${left * 100}%`, width: `${(right - left) * 100}%`, borderColor: hexOf(a.color), background: tint(a.color, live ? 30 : 16) }}
                  >
                    <span className={cn('truncate px-2 text-caption-2-medium', live ? 'text-text-primary' : 'text-text-secondary')}>{t.text}</span>
                    {/* The leading edge of a running task: it pulses, as the bar grows into now. */}
                    {live && <span className="absolute inset-y-0 end-0 w-1 animate-pulse" style={{ background: hexOf(a.color) }} />}
                  </div>
                );
              })}
              {/* A task on its way in: a dot waiting at the "now" edge. */}
              {a.id === target && <span className="absolute end-1.5 top-1/2 size-2 -translate-y-1/2 animate-ping rounded-full" style={{ background: hexOf(a.color) }} />}
            </div>
          </div>
        );
      })}
      <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-3 sm:grid-cols-[136px_minmax(0,1fr)]" aria-hidden="true">
        <span />
        <div className="flex justify-between font-mono text-caption-2-regular text-text-tertiary tabular-nums">
          {ticks.map((s) => (
            <span key={s}>−{s}s</span>
          ))}
          <span className="text-text-primary">now</span>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Tiles */

/** One tile per agent: its avatar in a progress ring, its plan ticked off as it works. */
export function AgentTiles({ agents, target, className }: { agents: readonly TeamAgent[]; target?: string; className?: string }) {
  return (
    <ul className={cn('grid w-full grid-cols-[repeat(auto-fill,minmax(min(100%,190px),1fr))] gap-3', className)}>
      {agents.map((a) => {
        const working = a.status === 'working';
        const p = working ? (a.progress ?? 0) : 0;
        const at = a.steps ? Math.min(a.steps.length - 1, Math.floor(p * a.steps.length)) : -1;
        const targeted = a.id === target;
        return (
          <li
            key={a.id}
            className={cn(
              'flex flex-col gap-3 rounded-2xl border bg-background-primary-default p-3.5 shadow-xs transition-[border-color,box-shadow,opacity] duration-300',
              targeted ? 'border-text-tertiary shadow-dropdown' : 'border-border-component-detail-container',
              a.status === 'offline' && 'opacity-55',
            )}
          >
            <div className="flex items-center gap-2.5">
              <span className="relative grid size-12 shrink-0 place-items-center">
                <ProgressRing progress={p} className={cn('absolute inset-0 transition-opacity duration-300', working ? 'opacity-100' : 'opacity-0')} />
                <Bloub size={34} color={a.color} variant={a.variant} state={stateOf(a, targeted)} frozenAt={working || targeted ? undefined : POSES[stateOf(a, false)]} paper="panel" label={a.name} className="block" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-body-2-medium text-text-primary">
                  <span className="truncate">{a.name}</span>
                  {working && <span className="ms-auto font-mono text-caption-1-medium tabular-nums">{pct(p)}</span>}
                </span>
                <span className="block truncate text-caption-1-regular text-text-tertiary">{a.role}</span>
              </span>
            </div>
            <p className="line-clamp-2 min-h-[2lh] text-caption-1-regular text-text-secondary">{working ? a.activity?.split(' · ').slice(1).join(' · ') || a.activity : a.activity}</p>
            {a.steps && (
              <ol className="flex flex-col gap-1">
                {a.steps.map((s, i) => {
                  const done = working && i < at;
                  const now = working && i === at;
                  return (
                    <li key={s} className={cn('flex items-center gap-2 text-caption-1-regular transition-colors', now ? 'text-text-primary' : done ? 'text-text-secondary' : 'text-text-tertiary/70')}>
                      <span className="grid size-3 shrink-0 place-items-center">
                        {done ? <Check className="size-3" strokeWidth={2.6} /> : now ? <span className="size-1.5 animate-pulse rounded-full bg-text-primary" /> : <span className="size-1.5 rounded-full border border-current" />}
                      </span>
                      <span className="truncate">{s}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* ---------------------------------------------------------------- Dock */

/** The team in one line, for the top of a composer: the lead's status, then every agent in its ring. */
export function AgentDock({ lead, agents, routing = false, target, className }: { lead: TeamAgent; agents: readonly TeamAgent[]; routing?: boolean; target?: string; className?: string }) {
  const busy = agents.filter((a) => a.status === 'working').length;
  const present = agents.filter((a) => a.status !== 'offline').length;
  return (
    <div className={cn('flex w-full items-center gap-2.5 px-3 py-2', className)}>
      <Bloub size={28} color={lead.color} variant={lead.variant} state={routing ? 'swirl' : 'idle'} paper="panel" label={lead.name} className="-m-0.5 shrink-0" />
      <p className="min-w-0 flex-1 truncate text-caption-1-regular text-text-tertiary" aria-live="polite">
        <span className="text-caption-1-medium text-text-primary">{lead.name}</span> {lead.activity}
      </p>
      <ul className="flex shrink-0 items-center gap-0.5" aria-label={`${busy} of ${present} agents working`}>
        {agents.map((a) => {
          const working = a.status === 'working';
          const targeted = a.id === target;
          return (
            <li key={a.id} title={`${a.name} · ${a.activity ?? a.role}`} className={cn('relative grid size-8 place-items-center transition-[translate,opacity] duration-300', targeted && '-translate-y-1', a.status === 'offline' && 'opacity-40')}>
              <ProgressRing progress={working ? (a.progress ?? 0) : 0} className={cn('absolute inset-0 transition-opacity duration-300', working || targeted ? 'opacity-100' : 'opacity-0')} />
              <Bloub size={22} color={a.color} variant={a.variant} state={stateOf(a, targeted)} frozenAt={working || targeted ? undefined : POSES[stateOf(a, false)]} paper="panel" label={a.name} className="block" />
            </li>
          );
        })}
      </ul>
      <span className="hidden shrink-0 font-mono text-caption-1-medium text-text-secondary tabular-nums sm:block">
        {busy}/{present}
      </span>
    </div>
  );
}
