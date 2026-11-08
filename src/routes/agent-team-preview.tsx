import { useCallback, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { AGENT_TEAM_VARIANTS, AgentTeamDemo, AgentTeamVariantPicker, isAgentTeamVariant } from '@/components/agent-team/agent-team-demo';
import { ErrorScreen } from '@/routes/not-found';
import { ThemeToggle } from '@/templates/kit/parts';
import { paths } from '@/lib/paths';
import { applyHead } from '@/seo/routes';

/** `/preview/agent-team/:variant` — the Agent Team demo filling the window, under a slim bar: Back (or Esc), the
 *  view picker and the theme. Switching view only changes the URL: the route keeps its element, so the team carries
 *  on mid-task instead of starting over. */
export function AgentTeamPreview() {
  const { variant } = useParams();
  const navigate = useNavigate();
  const meta = AGENT_TEAM_VARIANTS.find((v) => v.id === variant);

  useEffect(() => {
    applyHead({ title: `Agent Team · ${meta?.name ?? 'Preview'} · Live preview`, description: meta?.hint ?? 'Agent Team live preview', path: paths.agentTeamPreview(variant), robots: 'noindex, nofollow' });
  }, [meta, variant]);

  // Like the template previews: no scrollbar, it reads as the app.
  useEffect(() => {
    document.documentElement.classList.add('no-scrollbars');
    return () => document.documentElement.classList.remove('no-scrollbars');
  }, []);

  const exit = useCallback(() => {
    // React Router keeps the in-app history index on history.state: go back only if there is somewhere to go.
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate(`${paths.agentTeam()}?view=${variant}`, { replace: true });
  }, [navigate, variant]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Not while typing a task: Escape there belongs to the field.
      if (e.key === 'Escape' && !e.defaultPrevented && !(e.target instanceof HTMLInputElement)) exit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exit]);

  if (!isAgentTeamVariant(variant)) return <ErrorScreen status={404} bare />;
  return (
    <div className="flex h-dvh flex-col bg-background-secondary-default">
      <header className="flex shrink-0 items-center gap-3 border-b border-separator-border px-3 py-2 sm:px-4">
        <button
          type="button"
          onClick={exit}
          aria-label="Exit the live preview and go back"
          className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-body-2-medium text-text-primary transition-colors outline-none hover:bg-background-tertiary-default focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        >
          <ArrowLeft className="size-4" />
          <span className="max-sm:sr-only">Back</span>
        </button>
        <span className="hidden min-w-0 truncate text-body-2-regular text-text-secondary md:block">
          <span className="text-body-2-medium text-text-primary">Agent Team</span> · Live preview
          <kbd className="ms-2 rounded-md border border-border-button-default px-1 font-sans text-caption-2-regular text-text-tertiary">Esc</kbd>
        </span>
        <AgentTeamVariantPicker value={variant} onChange={(v) => navigate(paths.agentTeamPreview(v), { replace: true })} className="mx-auto md:mx-0 md:ms-auto" />
        <ThemeToggle className="shrink-0" />
      </header>
      <main className="min-h-0 flex-1">
        <AgentTeamDemo variant={variant} fill />
      </main>
    </div>
  );
}
