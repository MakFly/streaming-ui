import type { FormEvent, ReactNode } from 'react';
import { ArrowUp } from 'lucide-react';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { AgentFeed, AgentFeedRow, type AgentFeedAgent } from '@/components/agent-feed';
import { cn } from '@/lib/utils';
import { Bloub, POSES } from '@/templates/kit/bloub';
import { AgentOrbit, AgentRoster } from './agent-team';
import { AgentBoard, AgentDock, AgentLanes, AgentTiles } from './agent-team-views';
import { LEAD, SUGGESTIONS, TEAM, useTeamSim, type TeamSim } from './use-team-sim';
import type { TeamAgent } from './types';

/* The docs demo and the live preview: one simulated team (use-team-sim), drawn by whichever view is picked. The
 * view is a prop, not part of the state, so switching it keeps the team mid-task. Requests come on autopilot; type
 * your own or pick a suggestion at any time; Replay resets the team. */

export const AGENT_TEAM_VARIANTS = [
  { id: 'orbit', name: 'Orbit', hint: 'The lead in the middle, the team circling it: the radar while it chooses, the packet down the line, a ring per agent.' },
  { id: 'board', name: 'Board', hint: 'The requests as cards, from Incoming to In progress to Done, with what each agent reported.' },
  { id: 'lanes', name: 'Lanes', hint: 'One lane per agent and its tasks as bars on a timeline that slides with the clock: who is loaded, who waits.' },
  { id: 'tiles', name: 'Tiles', hint: 'One tile per agent: its progress ring and its plan, ticked off step by step.' },
  { id: 'dock', name: 'Dock', hint: 'The whole team in one line above the composer, for a chat that delegates.' },
] as const;
export type AgentTeamVariant = (typeof AGENT_TEAM_VARIANTS)[number]['id'];
export const isAgentTeamVariant = (v: string | null | undefined): v is AgentTeamVariant => AGENT_TEAM_VARIANTS.some((x) => x.id === v);

const avatar = (a: TeamAgent) => <Bloub size={24} color={a.color} variant={a.variant} frozenAt={POSES.idle} paper="panel" label={a.name} className="-m-1 block max-w-none" />;
const FEED_AGENTS: AgentFeedAgent[] = [LEAD, ...TEAM].map((a) => ({ id: a.id, name: a.name, role: a.role.split(' · ')[0], avatar: avatar(a) }));

const card = 'rounded-2xl border border-border-button-default bg-background-primary-default shadow-xs';

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="text-caption-2-medium tracking-wide text-text-tertiary uppercase">{label}</span>
      <span className="font-mono text-caption-1-medium text-text-primary tabular-nums">{value}</span>
    </span>
  );
}

function TopBar({ sim }: { sim: TeamSim }) {
  const { team, stats, autopilot, setAutopilot, replay } = sim;
  const working = team.filter((a) => a.status === 'working').length;
  const present = team.filter((a) => a.status !== 'offline').length;
  return (
    <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2">
      <span className="flex items-center gap-1.5 text-caption-1-medium text-text-primary">
        <span className={cn('size-1.5 rounded-full', autopilot ? 'animate-pulse bg-[#3ecf8e]' : 'bg-foreground-icon-quaternary')} />
        Live
      </span>
      <Stat label="Routed" value={String(stats.routed)} />
      <Stat label="Done" value={String(stats.done)} />
      <Stat label="Busy" value={`${working}/${present}`} />
      <Stat label="Tokens" value={stats.tokens >= 1000 ? `${(stats.tokens / 1000).toFixed(1)}k` : String(stats.tokens)} />
      <div className="ms-auto flex items-center gap-1">
        <button
          type="button"
          role="switch"
          aria-checked={autopilot}
          onClick={() => setAutopilot((a) => !a)}
          className="flex h-8 items-center gap-2 rounded-lg px-2 text-caption-1-medium text-text-secondary outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        >
          <span className={cn('relative h-4 w-7 rounded-full transition-colors', autopilot ? 'bg-text-primary' : 'bg-background-tertiary-default')}>
            <span className={cn('absolute top-0.5 size-3 rounded-full bg-background-primary-default shadow-xs transition-[inset-inline-start] duration-200', autopilot ? 'start-3.5' : 'start-0.5')} />
          </span>
          Autopilot
        </button>
        <Button size="sm" onClick={replay}>
          <Icon name="refresh-line" className="size-4" />
          Replay
        </Button>
      </div>
    </div>
  );
}

/** The request box. `head` replaces Nova's status line (the dock sits there). */
function Composer({ sim, head }: { sim: TeamSim; head?: ReactNode }) {
  const { lead, routing, busy, draft, setDraft, submit } = sim;
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };
  const send = (
    <button
      type="submit"
      disabled={busy || !draft.trim()}
      aria-label="Send to the team"
      className="ms-auto grid size-7 shrink-0 place-items-center rounded-full bg-text-primary text-background-primary-default transition-opacity outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:opacity-30"
    >
      <ArrowUp className="size-4" strokeWidth={2.4} />
    </button>
  );
  const input = (
    <input
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      readOnly={busy}
      placeholder="Ask Nova anything, or describe a task…"
      aria-label="Task for the team"
      className="w-full min-w-0 bg-transparent text-body-regular text-text-primary outline-none placeholder:text-text-placeholder"
    />
  );
  if (head)
    return (
      <form onSubmit={onSubmit} className={cn('flex w-full max-w-[640px] flex-col overflow-hidden', card)}>
        <div className="border-b border-separator-border">{head}</div>
        <div className="flex items-center gap-2 p-3">
          {input}
          {send}
        </div>
      </form>
    );
  return (
    <form onSubmit={onSubmit} className={cn('flex w-full max-w-[560px] flex-col gap-2 p-3', card)}>
      {input}
      <div className="flex items-center gap-2">
        <Bloub size={22} color={lead.color} state={routing ? 'swirl' : 'idle'} paper="panel" label={lead.name} className="-m-0.5 shrink-0" />
        <span className="truncate text-caption-1-regular text-text-tertiary" aria-live="polite">
          {lead.activity === LEAD.activity ? 'Nova routes it to the right agent' : lead.activity}
        </span>
        {send}
      </div>
    </form>
  );
}

function Suggestions({ sim }: { sim: TeamSim }) {
  const { team, busy, dispatch } = sim;
  return (
    <div className="flex max-w-[640px] flex-wrap justify-center gap-1.5">
      {SUGGESTIONS.map((s) => {
        const taken = team.some((a) => a.status === 'working' && a.activity?.endsWith(` · ${s.text}`));
        return (
          <button
            key={s.text}
            type="button"
            disabled={busy || taken}
            onClick={() => dispatch(s.text, s.result)}
            className="rounded-full border border-border-button-default bg-background-primary-default px-3 py-1 text-caption-1-medium text-text-secondary transition-colors outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:pointer-events-none disabled:opacity-40"
          >
            {s.text}
          </button>
        );
      })}
    </div>
  );
}

function Channel({ sim, className }: { sim: TeamSim; className?: string }) {
  const { feed } = sim;
  return (
    <div className={cn('flex w-full max-w-[560px] flex-col px-3 pt-2.5 pb-2', card, className)}>
      <span className="flex items-center justify-between text-caption-2-medium tracking-wide text-text-tertiary uppercase">
        Team channel
        <span className="normal-case tabular-nums">{feed.length ? `${feed.length} messages` : 'Quiet so far'}</span>
      </span>
      <AgentFeed items={feed} renderItem={(it) => <AgentFeedRow item={it} agents={FEED_AGENTS} />} />
    </div>
  );
}

export function AgentTeamDemo({
  variant = 'orbit',
  fill = false,
  className,
}: {
  variant?: AgentTeamVariant;
  /** Fill the parent's height (the live preview) instead of sizing to the content. */
  fill?: boolean;
  className?: string;
}) {
  const sim = useTeamSim();
  const { lead, team, routing, target, tasks } = sim;

  // Each view. Orbit keeps the channel and the roster under and beside it; Dock moves the team into the composer.
  const view: Record<AgentTeamVariant, ReactNode> = {
    orbit: <AgentOrbit lead={lead} agents={team} routing={routing} target={target} className={cn(fill && 'h-auto min-h-[300px] flex-1')} />,
    board: <AgentBoard lead={lead} agents={team} tasks={tasks} className="max-w-[1100px]" />,
    lanes: <AgentLanes agents={team} tasks={tasks} target={target} className="max-w-[1100px]" />,
    tiles: <AgentTiles agents={team} target={target} className="max-w-[1100px]" />,
    dock: <Channel sim={sim} className="max-w-[640px]" />,
  };

  return (
    <div className={cn('relative w-full overflow-hidden bg-background-secondary-default', fill ? 'flex h-full flex-col' : 'rounded-3xl border border-border-component-detail-container', className)}>
      <div className={cn('grid', variant === 'orbit' && (fill ? 'lg:grid-cols-[minmax(0,1fr)_320px]' : 'lg:grid-cols-[minmax(0,1fr)_272px]'), fill && 'min-h-0 flex-1')}>
        <div className={cn('flex min-w-0 flex-col items-center gap-4 p-4 sm:p-6', fill && 'scrollbar-thin overflow-y-auto')}>
          <TopBar sim={sim} />
          {/* Fill: the view takes the height left, centred; the orbit stretches into it. */}
          <div className={cn('flex w-full flex-col items-center', fill && (variant === 'dock' ? 'flex-1 justify-end' : 'flex-1 justify-center'), variant !== 'orbit' && 'py-2')}>{view[variant]}</div>
          {variant === 'dock' ? <Composer sim={sim} head={<AgentDock lead={lead} agents={team} routing={routing} target={target} />} /> : <Composer sim={sim} />}
          <Suggestions sim={sim} />
          {/* Fill: the channel moves under the roster, so the orbit keeps the height. */}
          {variant === 'orbit' && !fill && <Channel sim={sim} />}
        </div>
        {variant === 'orbit' && (
          <aside aria-label="Team" className={cn('border-t border-separator-border p-4 lg:border-s lg:border-t-0', fill && 'scrollbar-thin overflow-y-auto')}>
            <AgentRoster agents={[lead, ...team]} />
            {fill && <Channel sim={sim} className="mt-5" />}
          </aside>
        )}
      </div>
    </div>
  );
}

/** The view picker, shared by the docs and the live preview. */
export function AgentTeamVariantPicker({ value, onChange, className }: { value: AgentTeamVariant; onChange: (v: AgentTeamVariant) => void; className?: string }) {
  return (
    <div role="group" aria-label="View" className={cn('scrollbar-none flex max-w-full gap-0.5 overflow-x-auto rounded-xl bg-background-tertiary-default p-0.5', className)}>
      {AGENT_TEAM_VARIANTS.map((v) => (
        <button
          key={v.id}
          type="button"
          aria-pressed={value === v.id}
          title={v.hint}
          onClick={() => onChange(v.id)}
          className={cn(
            'h-7 shrink-0 rounded-[10px] px-3 text-caption-1-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
            value === v.id ? 'bg-background-primary-default text-text-primary shadow-xs' : 'text-text-tertiary hover:text-text-primary',
          )}
        >
          {v.name}
        </button>
      ))}
    </div>
  );
}
