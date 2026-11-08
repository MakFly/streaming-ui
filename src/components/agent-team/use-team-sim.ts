import { useEffect, useRef, useState } from 'react';
import type { AgentFeedItem } from '@/components/agent-feed';
import type { TeamAgent, TeamTask } from './types';

/* The demos' team, simulated: requests arrive (on autopilot, or typed), Nova picks the agent whose skill matches,
 * the agent works through its steps and reports back. Every view of the docs and of the live preview draws this
 * same state, so switching view keeps the team where it was. */

export const LEAD: TeamAgent = { id: 'nova', name: 'Nova', role: 'Lead · routes requests', color: 'ambre', status: 'idle', activity: 'Waiting for a request' };

/** What each skill does, step by step: the line under a working agent, the checklist on its tile. */
const STEPS: Record<string, string[]> = {
  pip: ['Searching sources', 'Reading 6 pages', 'Comparing findings', 'Writing it up'],
  rex: ['Reading the code', 'Reproducing it', 'Patching', 'Running the tests'],
  juno: ['Gathering references', 'Sketching layouts', 'Refining', 'Exporting frames'],
  moss: ['Querying events', 'Joining tables', 'Comparing weeks', 'Charting it'],
  miso: ['Outlining', 'Drafting', 'Tightening', 'Checking the tone'],
};

export const TEAM: TeamAgent[] = [
  { id: 'pip', name: 'Pip', role: 'Research', color: 'bleu', status: 'idle', activity: 'Ready for research', steps: STEPS.pip },
  { id: 'rex', name: 'Rex', role: 'Code', color: 'orange', variant: 'chien', status: 'idle', activity: 'Ready to code', steps: STEPS.rex },
  { id: 'juno', name: 'Juno', role: 'Design', color: 'rose', variant: 'fleur', status: 'idle', activity: 'Ready for design', steps: STEPS.juno },
  { id: 'moss', name: 'Moss', role: 'Data', color: 'vert', status: 'idle', activity: 'Ready to analyse', steps: STEPS.moss },
  { id: 'miso', name: 'Miso', role: 'Writing', color: 'violet', variant: 'chat', status: 'idle', activity: 'Ready to write', steps: STEPS.miso },
  { id: 'ash', name: 'Ash', role: 'Ops', color: 'gris', status: 'offline', activity: 'Back at 18:00' },
];

/* Routing by keyword: enough for a demo, and the same shape a real router has (request in, agent id out). The skill
 * with the most hits wins, so "Write the onboarding email" goes to writing, not to design for "onboarding". */
const SKILLS: [string, RegExp][] = [
  ['rex', /\b(fix|bug|test|refactor|code|build|deploy|type ?error|crash|webhook|sdk)/gi],
  ['moss', /\b(why|metric|drop|churn|query|sql|data|chart|signups?|revenue)/gi],
  ['juno', /\b(design|empty state|icon|layout|onboarding|ui|mockup|illustration)/gi],
  ['miso', /\b(write|draft|release note|summar|email|copy|blog|announce)/gi],
  ['pip', /\b(research|compare|find|look up|benchmark|competitor|vs\.?)/gi],
];

/** Requests, with what the agent reports when done. The first five are the suggestions. */
const TASKS: { text: string; result: string }[] = [
  { text: 'Compare SSE and WebSocket for streaming', result: 'SSE for token streams. A WebSocket only if the client talks back mid-stream.' },
  { text: 'Fix the flaky checkout test', result: 'It waited on a timer; now it waits for the response. 40 runs, 0 failures.' },
  { text: 'Find why signups dropped on Tuesday', result: 'Google sign-in was down 14:02 to 15:40: signups −38% in that window.' },
  { text: 'Design the empty state for search', result: 'Three states ready: first search, no results, offline.' },
  { text: 'Draft the release note for 2.14', result: 'Drafted: four highlights, two fixes, 120 words.' },
  { text: 'Benchmark three vector databases', result: 'pgvector wins under 5M rows; past that, a dedicated store.' },
  { text: 'Refactor the billing webhook', result: 'One handler per event, idempotent on the event id.' },
  { text: 'Chart weekly churn by plan', result: 'Monthly Pro churns twice as much as annual. Chart attached.' },
  { text: 'Design the onboarding checklist icons', result: 'Six icons on a 20px grid, light and dark.' },
  { text: 'Write the onboarding email', result: 'Three-line welcome with one link to the first task.' },
  { text: 'Fix the type errors in the SDK', result: '14 errors fixed; the build is green.' },
  { text: 'Query revenue by region', result: 'EMEA leads at 41%, APAC grew fastest at +18%.' },
];
export const SUGGESTIONS = TASKS.slice(0, 5);

const ROUTE_MS = 1100;
const HANDOFF_MS = 950;
const TICK_MS = 200;
/** How long a task takes, before each agent's own pace. */
const WORK_MS = 6500;
/** Gap between two autopilot requests. */
const AUTOPILOT_MS = 2600;
/** Finished tasks kept for the board and the lanes; older ones drop off. */
const KEEP_DONE = 16;

const scoreFor = (id: string, text: string) => text.match(SKILLS.find(([s]) => s === id)?.[1] ?? /$^/)?.length ?? 0;

/** The agent for a request: the free one whose skill matches best, else any free one. */
function route(text: string, team: readonly TeamAgent[]): TeamAgent | undefined {
  const free = team.filter((a) => a.status === 'idle');
  const best = free.map((a) => ({ a, n: scoreFor(a.id, text) })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n)[0];
  return best?.a ?? free[0];
}

/** The step an agent is on, from its progress. */
export const stepOf = (a: TeamAgent, p: number) => {
  const steps = a.steps ?? ['Working'];
  return steps[Math.min(steps.length - 1, Math.floor(p * steps.length))];
};

type Job = { taskId: string; task: string; result: string; p: number; pace: number };

const trim = (tasks: TeamTask[]) => {
  const done = tasks.filter((t) => t.status === 'done');
  if (done.length <= KEEP_DONE) return tasks;
  const drop = new Set(done.slice(0, done.length - KEEP_DONE).map((t) => t.id));
  return tasks.filter((t) => !drop.has(t.id));
};

export function useTeamSim() {
  const [team, setTeam] = useState(TEAM);
  const [lead, setLead] = useState(LEAD);
  const [draft, setDraft] = useState('');
  const [routing, setRouting] = useState(false);
  const [target, setTarget] = useState<string>();
  const [feed, setFeed] = useState<AgentFeedItem[]>([]);
  const [tasks, setTasks] = useState<TeamTask[]>([]);
  const [stats, setStats] = useState({ routed: 0, done: 0, tokens: 0 });
  const [autopilot, setAutopilot] = useState(true);
  const [run, setRun] = useState(0);

  // The clock and the timers read these, not a stale render's copies.
  const teamRef = useRef(team);
  teamRef.current = team;
  const busy = routing || target !== undefined;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const autopilotRef = useRef(autopilot);
  autopilotRef.current = autopilot;
  const jobs = useRef(new Map<string, Job>());
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const nextTask = useRef(0);
  const lastDispatch = useRef(0);
  const seq = useRef(0);

  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
  const post = (agent: string, text: string) => setFeed((f) => [...f.slice(-40), { id: `f${seq.current++}`, kind: 'message', agent, text }]);
  const patchTask = (id: string, patch: Partial<TeamTask>) => setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  // Only refs and setters inside: safe to call from the clock, whichever render created it.
  const dispatch = (text: string, result?: string) => {
    const task = text.trim();
    if (!task || busyRef.current) return;
    busyRef.current = true;
    lastDispatch.current = Date.now();
    const taskId = `t${seq.current++}`;
    setTasks((ts) => trim([...ts, { id: taskId, text: task, status: 'routing' }]));
    setDraft(task);
    setRouting(true);
    setLead((l) => ({ ...l, status: 'working', activity: 'Choosing an agent…' }));
    later(ROUTE_MS, () => {
      setRouting(false);
      const agent = route(task, teamRef.current);
      if (!agent) {
        setDraft('');
        setTasks((ts) => ts.filter((t) => t.id !== taskId));
        setLead((l) => ({ ...l, status: 'idle', activity: 'Everyone is busy, try again in a moment' }));
        return;
      }
      setTarget(agent.id);
      patchTask(taskId, { agent: agent.id });
      setLead((l) => ({ ...l, activity: `Handing it to ${agent.name}` }));
      post('nova', `${agent.name}, this one's yours: ${task}.`);
      later(HANDOFF_MS, () => {
        setTarget(undefined);
        setDraft('');
        jobs.current.set(agent.id, { taskId, task, result: result ?? `Done: ${task}.`, p: 0, pace: 0.8 + Math.random() * 0.45 });
        patchTask(taskId, { status: 'working', progress: 0, startedAt: Date.now() });
        setTeam((t) => t.map((a) => (a.id === agent.id ? { ...a, status: 'working', activity: `${stepOf(a, 0)} · ${task}`, progress: 0 } : a)));
        setLead((l) => ({ ...l, status: 'idle', activity: `Routed to ${agent.name} · ${agent.role}` }));
        setStats((s) => ({ ...s, routed: s.routed + 1 }));
      });
    });
  };
  const dispatchRef = useRef(dispatch);
  dispatchRef.current = dispatch;

  // One clock for the whole team: work advances, tokens count up, finished agents report, the autopilot sends more.
  useEffect(() => {
    setTeam(TEAM);
    setLead(LEAD);
    setDraft('');
    setRouting(false);
    setTarget(undefined);
    setFeed([]);
    setTasks([]);
    setStats({ routed: 0, done: 0, tokens: 0 });
    jobs.current.clear();
    nextTask.current = 0;
    // The first request goes out 0.7s after the page settles.
    lastDispatch.current = Date.now() - AUTOPILOT_MS + 700;

    const tick = setInterval(() => {
      const finished: [string, Job][] = [];
      for (const [id, job] of jobs.current) {
        job.p = Math.min(1, job.p + (TICK_MS / WORK_MS) * job.pace);
        if (job.p >= 1) finished.push([id, job]);
      }
      const working = jobs.current.size;
      for (const [id] of finished) jobs.current.delete(id);
      if (working) {
        const now = Date.now();
        setTeam((t) =>
          t.map((a) => {
            const done = finished.find(([id]) => id === a.id)?.[1];
            if (done) return { ...a, status: 'idle', activity: `Done · ${done.task}`, progress: undefined };
            const job = jobs.current.get(a.id);
            return job ? { ...a, activity: `${stepOf(a, job.p)} · ${job.task}`, progress: job.p } : a;
          }),
        );
        const byTask = new Map([...jobs.current.values(), ...finished.map(([, j]) => j)].map((j) => [j.taskId, j]));
        setTasks((ts) =>
          ts.map((t) => {
            const job = byTask.get(t.id);
            if (!job) return t;
            return job.p >= 1 ? { ...t, status: 'done', progress: 1, result: job.result, endedAt: now } : { ...t, progress: job.p };
          }),
        );
        setStats((s) => ({ ...s, done: s.done + finished.length, tokens: s.tokens + working * Math.round(25 + Math.random() * 45) }));
        for (const [id, job] of finished) post(id, job.result);
      }
      // Autopilot: the next request whose skill has a free agent, so the lead always has someone to hand it to.
      if (autopilotRef.current && !busyRef.current && Date.now() - lastDispatch.current > AUTOPILOT_MS) {
        const free = teamRef.current.filter((a) => a.status === 'idle' && !jobs.current.has(a.id));
        for (let k = 0; k < TASKS.length && free.length; k++) {
          const i = (nextTask.current + k) % TASKS.length;
          const t = TASKS[i]!;
          if (free.some((a) => scoreFor(a.id, t.text) > 0)) {
            nextTask.current = (i + 1) % TASKS.length;
            dispatchRef.current(t.text, t.result);
            break;
          }
        }
      }
    }, TICK_MS);

    const pending = timers.current;
    return () => {
      clearInterval(tick);
      pending.forEach(clearTimeout);
      timers.current = [];
    };
  }, [run]);

  /** Sends the draft; a known request keeps its written result. */
  const submit = () => {
    const known = TASKS.find((t) => t.text.toLowerCase() === draft.trim().toLowerCase());
    dispatch(draft, known?.result);
  };

  return { lead, team, routing, target, busy, feed, tasks, stats, autopilot, setAutopilot, draft, setDraft, dispatch, submit, replay: () => setRun((n) => n + 1) };
}

export type TeamSim = ReturnType<typeof useTeamSim>;
