import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { Bloub, POSES, type StateId } from '@/templates/kit/bloub';
import type { AgentTeamLabels, TeamAgent, TeamAgentStatus } from './types';

/* A team of agents with a lead that routes work. AgentOrbit draws the lead in the middle and the others circling
 * it on a ring. While the lead decides, a radar sweep turns around it; when a task changes hands, a dashed line
 * joins them and a packet runs along it; a working agent wears a progress ring, and one that finishes sends out
 * a pulse. AgentRoster lists the same agents grouped by status. Both are presentational: the caller owns who does
 * what. Every avatar is a Bloub, and the surface they sit on must be the theme's background-secondary (`paper`). */

const LABELS: AgentTeamLabels = { working: 'Working', idle: 'Idle', offline: 'Offline' };
const ORDER: TeamAgentStatus[] = ['working', 'idle', 'offline'];

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* What the avatar plays: notify while a task lands on it, a swirl while busy, asleep when away. Only states that
 * keep the silhouette: thinking and sleep turn the body into dots, unreadable at roster size and lost on a
 * character (a cat's ears). */
export function stateOf(agent: TeamAgent, targeted: boolean): StateId {
  return targeted ? 'notify' : agent.status === 'working' ? 'swirl' : agent.status === 'offline' ? 'sleepBody' : 'idle';
}

/** Ring geometry for a stage of `w` by `h`: an ellipse wider than tall, read as a ring seen from slightly above.
 *  It grows with the stage (the live preview fills the window) and is 250 by 108 at the docs' 300px. */
const ringOf = (w: number, h: number) => ({ cx: w / 2, cy: h / 2, rx: Math.min(w * 0.4, h * 0.84), ry: h * 0.36 });

const RING = 26;
const RING_C = 2 * Math.PI * RING;

/** The track and the arc around a 60-unit avatar slot; scale it with the box it fills. */
export function ProgressRing({ progress, className }: { progress: number; className?: string }) {
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true" className={cn('-rotate-90', className)}>
      <circle cx={30} cy={30} r={RING} fill="none" stroke="currentColor" strokeWidth={2} className="text-separator-border" />
      <circle
        cx={30}
        cy={30}
        r={RING}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeDasharray={RING_C}
        strokeDashoffset={RING_C * (1 - Math.min(1, Math.max(0, progress)))}
        className="text-text-primary transition-[stroke-dashoffset] duration-300 ease-out"
      />
    </svg>
  );
}
/** One run of the packet along the hand-off line. */
const PACKET_MS = 650;

export function AgentOrbit({
  lead,
  agents,
  routing = false,
  target,
  speed = 0.12,
  className,
}: {
  /** The agent in the middle, who routes each request. */
  lead: TeamAgent;
  /** The agents circling it, in orbit order. */
  agents: readonly TeamAgent[];
  /** The lead is choosing an agent: a radar sweep turns around it. */
  routing?: boolean;
  /** Id of the agent a task is being handed to: a line joins it to the lead and a packet runs along it. */
  target?: string;
  /** Radians per second. */
  speed?: number;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<string, HTMLDivElement>());
  const bursts = useRef(new Map<string, HTMLSpanElement>());
  const line = useRef<SVGLineElement>(null);
  const packet = useRef<SVGCircleElement>(null);
  const core = useRef<SVGCircleElement>(null);
  const glow = `agent-team-glow-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  // The orbit's clock: kept across effect restarts, so a resize or a new agent doesn't jump the ring to angle 0.
  const t0 = useRef(performance.now());
  const sweep = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const targetSince = useRef(0);
  const prevStatus = useRef(new Map<string, TeamAgentStatus>());
  // The loop reads the latest props without restarting (and so without jumping the orbit back to angle 0).
  const live = useRef({ agents, target, speed });
  live.current = { agents, target, speed };
  const g = ringOf(size.w, size.h);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    targetSince.current = performance.now();
  }, [target]);

  useEffect(() => {
    if (!size.w) return;
    const still = reducedMotion();
    const { cx, cy, rx, ry } = ringOf(size.w, size.h);
    let raf = 0;
    const place = (now: number) => {
      const { agents: list, target: to, speed: v } = live.current;
      const turn = still ? 0 : ((now - t0.current) / 1000) * v;
      list.forEach((a, i) => {
        const el = nodes.current.get(a.id);
        if (!el) return;
        const angle = turn + (i / list.length) * Math.PI * 2 - Math.PI / 2;
        const x = cx + rx * Math.cos(angle);
        const y = cy + ry * Math.sin(angle);
        // Depth: the far side of the ring sits smaller and behind the lead.
        const near = (Math.sin(angle) + 1) / 2;
        el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${0.8 + near * 0.2})`;
        el.style.zIndex = String(near > 0.5 ? 4 : 1);
        if (a.id === to) {
          line.current?.setAttribute('x2', String(x));
          line.current?.setAttribute('y2', String(y));
          // Eased, so the packet leaves the lead quickly and settles into the agent.
          const p = still ? 1 : ((now - targetSince.current) % PACKET_MS) / PACKET_MS;
          const e = 1 - (1 - p) ** 3;
          for (const dot of [packet.current, core.current]) {
            dot?.setAttribute('cx', String(cx + (x - cx) * e));
            dot?.setAttribute('cy', String(cy + (y - cy) * e));
          }
        }
      });
      if (!still) raf = requestAnimationFrame(place);
    };
    place(performance.now());
    return () => cancelAnimationFrame(raf);
    // `target` restarts it so that, without a loop (reduced motion), the line still lands on the new agent.
  }, [size, agents.length, target]);

  // The sweep turns while the lead decides.
  useEffect(() => {
    const el = sweep.current;
    if (!routing || !el || reducedMotion()) return;
    const anim = el.animate([{ transform: 'rotate(0turn)' }, { transform: 'rotate(1turn)' }], { duration: 1100, iterations: Infinity });
    return () => anim.cancel();
  }, [routing]);

  // The dashes march from the lead toward the target.
  useEffect(() => {
    const el = line.current;
    if (!target || !el || reducedMotion()) return;
    const anim = el.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -16 }], { duration: 500, iterations: Infinity });
    return () => anim.cancel();
  }, [target]);

  // An agent that just finished sends out a pulse.
  useEffect(() => {
    for (const a of agents) {
      const was = prevStatus.current.get(a.id);
      prevStatus.current.set(a.id, a.status);
      const el = bursts.current.get(a.id);
      if (was !== 'working' || a.status === 'working' || !el || reducedMotion()) continue;
      el.animate(
        [
          { transform: 'scale(0.9)', opacity: 0.7 },
          { transform: 'scale(2.4)', opacity: 0 },
        ],
        { duration: 900, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    }
  }, [agents]);

  return (
    <div ref={box} className={cn('relative h-[300px] w-full overflow-hidden', className)}>
      {/* A dot grid fading out from the middle: depth without a picture. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(color-mix(in_oklab,var(--color-text-primary)_14%,transparent)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)] bg-[size:18px_18px]" />
      <svg className="pointer-events-none absolute inset-0 z-[2] size-full text-text-primary" aria-hidden="true">
        <defs>
          <filter id={glow} x="-200%" y="-200%" width="500%" height="500%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
        </defs>
        <ellipse cx={g.cx} cy={g.cy} rx={g.rx} ry={g.ry} fill="none" stroke="currentColor" strokeOpacity={0.12} strokeDasharray="2 7" strokeLinecap="round" />
        <line ref={line} x1={g.cx} y1={g.cy} x2={g.cx} y2={g.cy} stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.5} strokeDasharray="4 4" strokeLinecap="round" className={cn('transition-opacity duration-200', target ? 'opacity-100' : 'opacity-0')} />
        <g className={cn('transition-opacity duration-150', target ? 'opacity-100' : 'opacity-0')}>
          <circle ref={packet} cx={g.cx} cy={g.cy} r={7} fill="currentColor" opacity={0.55} filter={`url(#${glow})`} />
          {/* The sharp core over its own glow. */}
          <circle ref={core} cx={g.cx} cy={g.cy} r={2.5} fill="currentColor" />
        </g>
      </svg>

      {/* Radar: a wedge turning around the lead, squashed to the ring's ellipse. */}
      <div
        aria-hidden="true"
        className={cn('pointer-events-none absolute z-[1] transition-opacity duration-300', routing ? 'opacity-100' : 'opacity-0')}
        style={{ left: g.cx - g.rx, top: g.cy - g.rx, width: g.rx * 2, height: g.rx * 2, transform: `scaleY(${g.rx ? g.ry / g.rx : 1})` }}
      >
        <div ref={sweep} className="size-full rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,transparent_290deg,color-mix(in_oklab,var(--color-text-primary)_16%,transparent)_355deg,transparent_360deg)]" />
      </div>

      <div aria-hidden="true" className={cn('pointer-events-none absolute top-1/2 left-1/2 size-52 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-text-primary)_12%,transparent),transparent)] transition-transform duration-500', routing && 'scale-125')} />
      <div className="absolute top-1/2 left-1/2 z-[3] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
        <Bloub size={88} color={lead.color} variant={lead.variant} state={routing ? 'swirl' : 'idle'} label={`${lead.name}, ${lead.role}`} />
        <span className="-mt-1 text-caption-1-medium text-text-primary">{lead.name}</span>
      </div>

      {agents.map((a) => {
        const working = a.status === 'working' && a.progress !== undefined;
        return (
          <div
            key={a.id}
            ref={(el) => {
              if (el) nodes.current.set(a.id, el);
              else nodes.current.delete(a.id);
            }}
            className={cn('absolute top-0 left-0 flex flex-col items-center transition-opacity duration-300', a.status === 'offline' && 'opacity-45')}
          >
            <span className="relative grid size-[60px] place-items-center">
              <span
                ref={(el) => {
                  if (el) bursts.current.set(a.id, el);
                  else bursts.current.delete(a.id);
                }}
                aria-hidden="true"
                className="pointer-events-none absolute inset-1 rounded-full border-2 border-[#3ecf8e] opacity-0"
              />
              <ProgressRing progress={working ? (a.progress ?? 0) : 0} className={cn('absolute inset-0 transition-opacity duration-300', working || a.id === target ? 'opacity-100' : 'opacity-0')} />
              <Bloub size={42} color={a.color} variant={a.variant} state={stateOf(a, a.id === target)} label={`${a.name}, ${a.role}`} className="block" />
            </span>
            <span className="-mt-1 flex items-center gap-1 text-caption-2-medium text-text-secondary tabular-nums">
              {a.name}
              {working && <span className="text-text-primary">{Math.round((a.progress ?? 0) * 100)}%</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function StatusDot({ status }: { status: TeamAgentStatus }) {
  if (status === 'working') return <span className="size-1.5 animate-pulse rounded-full bg-[#3ecf8e]" />;
  if (status === 'idle') return <span className="size-1.5 rounded-full bg-foreground-icon-quaternary" />;
  return <span className="size-1.5 rounded-full border border-foreground-icon-quaternary" />;
}

/** The team grouped by status, working first. A row that changes group blurs into its new place. */
export function AgentRoster({ agents, labels, className }: { agents: readonly TeamAgent[]; labels?: Partial<AgentTeamLabels>; className?: string }) {
  const l = { ...LABELS, ...labels };
  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {ORDER.map((status) => {
        const group = agents.filter((a) => a.status === status);
        if (!group.length) return null;
        return (
          <section key={status} aria-label={l[status]} className="flex flex-col gap-1">
            <h3 className="flex items-center justify-between px-1 text-caption-2-medium tracking-wide text-text-tertiary uppercase">
              {l[status]}
              <span className="tabular-nums">{group.length}</span>
            </h3>
            <ul className="flex flex-col">
              {group.map((a) => (
                // Keyed by status too: moving to another group mounts the row there, with the entrance.
                <li key={`${a.id}-${status}`} className="tpl-stream-in flex items-center gap-2.5 rounded-xl px-1 py-1.5">
                  {/* Only a working agent moves: a still frame per idle row keeps a long roster cheap. */}
                  <Bloub size={30} color={a.color} variant={a.variant} state={stateOf(a, false)} frozenAt={status === 'working' ? undefined : POSES[stateOf(a, false)]} label={a.name} className={cn('shrink-0', status === 'offline' && 'opacity-45')} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-body-2-medium text-text-primary">{a.name}</span>
                      <span className="ms-auto flex shrink-0 items-center gap-1.5 text-caption-1-regular text-text-tertiary">
                        <StatusDot status={a.status} />
                        {l[a.status]}
                      </span>
                    </div>
                    <p className="truncate text-caption-1-regular text-text-tertiary">{a.activity ?? a.role}</p>
                    {status === 'working' && a.progress !== undefined && (
                      <span className="mt-1 block h-0.5 overflow-hidden rounded-full bg-separator-border" aria-hidden="true">
                        <span className="block h-full rounded-full bg-text-primary transition-[width] duration-300 ease-out" style={{ width: `${Math.round(a.progress * 100)}%` }} />
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
