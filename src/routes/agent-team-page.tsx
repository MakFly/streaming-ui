import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Maximize2 } from 'lucide-react';
import { DocsPage } from '@/components/docs/docs-page';
import { Button } from '@/components/ui/button';
import { AGENT_TEAM_VARIANTS, AgentTeamDemo, AgentTeamVariantPicker, isAgentTeamVariant } from '@/components/agent-team/agent-team-demo';
import { CodeBlock } from '@/templates/kit/markdown';
import { paths } from '@/lib/paths';
import { AGENT_TEAM, applyHead } from '@/seo/routes';

/* `/components/agent-team`: a lead that routes each request to the agent whose skill matches, drawn as a ring of
 * Bloubs around it, with the team listed by status beside. */

const USAGE = `import { AgentOrbit, AgentRoster, type TeamAgent } from '@/components/agent-team';

const lead: TeamAgent = { id: 'nova', name: 'Nova', role: 'Lead', color: 'ambre', status: 'idle' };

export function Team({ agents, routing, handingTo }: {
  agents: TeamAgent[];
  /** The lead is choosing an agent. */
  routing: boolean;
  /** Id of the agent the task is being handed to. */
  handingTo?: string;
}) {
  return (
    // The Bloubs' eyes show background-secondary: keep them on that surface.
    <div className="grid bg-background-secondary-default lg:grid-cols-[1fr_272px]">
      <AgentOrbit lead={lead} agents={agents} routing={routing} target={handingTo} />
      <AgentRoster agents={[lead, ...agents]} />
    </div>
  );
}`;

const VIEWS = `import { AgentBoard, AgentDock, AgentLanes, AgentTiles, type TeamTask } from '@/components/agent-team';

// The same agents as the orbit. Board and Lanes follow the work, so they take the tasks too.
const tasks: TeamTask[] = [
  { id: 't1', text: 'Fix the flaky checkout test', status: 'working', agent: 'rex', progress: 0.4, startedAt: Date.now() - 3000 },
  { id: 't2', text: 'Chart weekly churn by plan', status: 'done', agent: 'moss', result: 'Chart attached.', startedAt: Date.now() - 14000, endedAt: Date.now() - 6000 },
];

<AgentBoard lead={lead} agents={agents} tasks={tasks} />                  // Incoming → In progress → Done
<AgentLanes agents={agents} tasks={tasks} target={handingTo} span={40_000} />  // the last 40 s, sliding
<AgentTiles agents={agents} target={handingTo} />                       // an agent's \`steps\` tick off with its progress
<AgentDock lead={lead} agents={agents} routing={routing} target={handingTo} />  // one line, above a composer`;

const ROUTER = `// Your router decides; the components only draw its state.
async function dispatch(task: string) {
  setRouting(true);
  const agentId = await pickAgent(task, agents); // a model call, a rules table, a classifier…
  setRouting(false);
  setHandingTo(agentId);                          // the line and the notify animation
  await handOff(agentId, task);
  setHandingTo(undefined);
  setAgents((all) => all.map((a) => (a.id === agentId ? { ...a, status: 'working', activity: task, progress: 0 } : a)));
}`;

export function AgentTeamPage() {
  useEffect(() => {
    applyHead(AGENT_TEAM);
  }, []);
  // The view is in the URL (?view=lanes), so a link opens the one it names.
  const [q, setQ] = useSearchParams();
  const asked = q.get('view');
  const view = isAgentTeamVariant(asked) ? asked : 'orbit';
  const hint = AGENT_TEAM_VARIANTS.find((v) => v.id === view)!.hint;

  return (
    <DocsPage
      title="Agent Team: a lead that routes work to its agents"
      description="A team of agents around a lead. Each request goes to the lead, who picks the agent whose skill matches and hands the task over: a dashed line joins them and the agent lights up. Beside the ring, the roster lists who is working, who is free and who is away. Every avatar is a Bloub."
      sections={[
        {
          id: 'preview',
          title: 'Preview',
          lead: 'Live, on autopilot: requests keep coming, Nova picks by skill (code, data, design, writing, research) and hands each one over; every agent works through its steps, then reports back. Five views draw the same team: switch between them and the work carries on. Type your own task at any time, switch the autopilot off to drive it alone, or open the live preview to fill the window.',
          children: (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <AgentTeamVariantPicker value={view} onChange={(v) => setQ(v === 'orbit' ? {} : { view: v }, { replace: true, preventScrollReset: true })} />
                <p className="min-w-0 flex-1 basis-60 text-caption-1-regular text-text-tertiary">{hint}</p>
                {/* New tab: this page stays put; the preview's Back (or Esc) has no history there and lands back here. */}
                <Button asChild size="sm" className="gap-1.5">
                  <Link to={paths.agentTeamPreview(view)} target="_blank" rel="noreferrer">
                    <Maximize2 className="size-4" /> Live preview
                  </Link>
                </Button>
              </div>
              <AgentTeamDemo variant={view} />
            </div>
          ),
        },
        {
          id: 'usage',
          title: 'Usage',
          lead: 'AgentOrbit and AgentRoster take the same agents. Status is working, idle or offline; activity is the line under the name; progress (0 to 1) draws the ring and the bar. An agent going from working to idle sends out the done pulse on its own.',
          children: <CodeBlock lang="tsx" title="team.tsx" code={USAGE} />,
        },
        {
          id: 'views',
          title: 'Views',
          lead: 'Four more views of the same team, each its own component. Board and Lanes follow the requests (TeamTask), Tiles and Dock the agents; all of them read the same routing and target as the orbit.',
          children: <CodeBlock lang="tsx" title="views.tsx" code={VIEWS} />,
        },
        {
          id: 'routing',
          title: 'Routing',
          lead: 'The components hold no routing logic. Set routing while the lead decides, then target while the task changes hands.',
          children: <CodeBlock lang="tsx" title="dispatch.ts" code={ROUTER} />,
        },
      ]}
    />
  );
}
