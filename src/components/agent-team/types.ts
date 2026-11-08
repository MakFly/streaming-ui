import type { BloubVariant } from '@/templates/kit/bloub';

/** Where an agent stands: on a task, free to take one, or away. */
export type TeamAgentStatus = 'working' | 'idle' | 'offline';

/** One member of the team. Its avatar is a Bloub in `color` and `variant`. */
export type TeamAgent = {
  id: string;
  name: string;
  /** What it is good at, shown under its name ("Research", "Code"). */
  role: string;
  /** A Bloub colour id (`bleu`, `vert`…) or a hex. */
  color: string;
  variant?: BloubVariant;
  status: TeamAgentStatus;
  /** The line under the name: the task while working, a note otherwise ("Back at 18:00"). */
  activity?: string;
  /** 0 to 1 while working: a ring around the avatar and a bar in the roster. */
  progress?: number;
  /** Its plan for a task, in order. With `progress`, AgentTiles ticks off the steps done and marks the current one. */
  steps?: readonly string[];
};

/** Where a request stands: the lead is choosing (or handing it over), an agent is on it, or it is done. */
export type TeamTaskStatus = 'routing' | 'working' | 'done';

/** One request, for the views that follow work rather than agents (AgentBoard, AgentLanes). */
export type TeamTask = {
  id: string;
  text: string;
  status: TeamTaskStatus;
  /** Id of the agent it went to: set once the lead has chosen. */
  agent?: string;
  /** 0 to 1 while working. */
  progress?: number;
  /** What the agent reported, once done. */
  result?: string;
  /** Epoch ms: when the agent started, and when it finished. AgentLanes draws the bar between them. */
  startedAt?: number;
  endedAt?: number;
};

export type AgentTeamLabels = Record<TeamAgentStatus, string>;
