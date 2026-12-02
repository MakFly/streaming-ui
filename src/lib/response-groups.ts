/** The response collections, sorted by what they are for. The sidebar, the gallery and the SEO pages read this list,
 * so it stays plain data: no registry import (the sidebar's chunk must not pull in the 249 demos). `libraries` are
 * collection slugs (engine/prompt.js slug(group)); Text Motion is not here, it lives under Motions. */
export interface ResponseGroup {
  slug: string;
  name: string;
  icon: string;
  libraries: string[];
  /** The response its tiles and hover card play: the one that says the most about the group at a glance. */
  preview: string;
  /** What people search for, carried into the page title. */
  topic: string;
  description: string;
}

export const RESPONSE_GROUPS: ResponseGroup[] = [
  {
    slug: 'agents',
    name: 'Agents & tools',
    icon: 'terminal-box-line',
    libraries: ['agent', 'tool-cards', 'assist'],
    preview: 'agent-web-search',
    topic: 'AI agent activity and tool call UI',
    description: 'Agent runs, plans, tool calls, approvals, diffs and reasoning, as they stream into a reply.',
  },
  {
    slug: 'research',
    name: 'Research',
    icon: 'global-line',
    libraries: ['research'],
    preview: 'research-web-research-with-citations',
    topic: 'research traces and cited answers',
    description: 'Search trails, source lists, traces and cited research answers.',
  },
  {
    slug: 'chat',
    name: 'Chat & stream',
    icon: 'double-quotes-l',
    libraries: ['chat', 'stream', 'kit'],
    preview: 'stream-streaming-response',
    topic: 'streaming chat replies and thinking states',
    description: 'Streaming replies, thinking states, chat bubbles, code blocks and status badges.',
  },
  {
    slug: 'text-effects',
    name: 'Text effects',
    icon: 'flashlight-line',
    libraries: ['text', 'glow', 'animated', 'transitions'],
    preview: 'glow-typewriter',
    topic: 'text reveal, shimmer and glow effects',
    description: 'Blur reveals, shimmers, typewriters, glow, rolling numbers and status transitions.',
  },
  {
    slug: 'loading',
    name: 'Loading',
    icon: 'loader-4-line',
    libraries: ['blocks', 'dots'],
    preview: 'dots-dots-loaders',
    topic: 'loaders and typing indicators',
    description: 'Dot grids, spinners and typing indicators for the wait before a reply.',
  },
];

export const getGroup = (slug: string | undefined) => RESPONSE_GROUPS.find((g) => g.slug === slug);
export const groupOfLibrary = (library: string | undefined) => RESPONSE_GROUPS.find((g) => library !== undefined && g.libraries.includes(library));
