import { Navigate, createBrowserRouter, useLocation } from 'react-router';
import { RootLayout } from '@/routes/root-layout';
import { NotFound, RouteError } from '@/routes/not-found';
import { paths } from '@/lib/paths';

/** A page that moved: replace the URL, keeping the query and the #variant. */
function Moved({ to }: { to: string }) {
  const { search, hash } = useLocation();
  return <Navigate replace to={`${to}${search}${hash}`} />;
}

/** Dev only: throws on render so the error screen can be seen. /__error is a crash, ?kind=chunk a stale module,
 *  /preview/__error the bare version the template iframes show. */
function Crash(): null {
  const { search } = useLocation();
  if (new URLSearchParams(search).get('kind') === 'chunk') throw new TypeError('Failed to fetch dynamically imported module: http://localhost:5173/src/templates/mascot-chat.tsx');
  throw new TypeError("Cannot read properties of undefined (reading 'voice')");
}
const devRoutes = import.meta.env.DEV
  ? [
      { path: '/__error', Component: Crash, errorElement: <RouteError /> },
      { path: '/preview/__error', Component: Crash, errorElement: <RouteError /> },
    ]
  : [];

/* Every page is its own chunk. The template iframes (/preview/:slug) then load only the template, not the
 * response engine and its 249 demos that the gallery and landing need; the main window prefetches the pages
 * while idle (prefetchRoutes) so switching from the navbar never waits on a download. */
const page = {
  landing: () => import('@/routes/landing-page'),
  gallery: () => import('@/routes/gallery-page'),
  demo: () => import('@/routes/demo-page'),
  prompt: () => import('@/routes/prompt-route'),
  templates: () => import('@/routes/templates-page'),
  template: () => import('@/routes/template-page'),
  preview: () => import('@/routes/template-preview'),
  composerPreview: () => import('@/routes/composer-preview'),
  agentTeamPreview: () => import('@/routes/agent-team-preview'),
  responsePreview: () => import('@/routes/response-preview'),
  composers: () => import('@/routes/composers-page'),
  orbs: () => import('@/routes/orbs-page'),
  modelPicker: () => import('@/routes/model-picker-page'),
  docs: () => import('@/routes/docs-layout'),
  components: () => import('@/routes/components-page'),
  agentLimits: () => import('@/routes/agent-limits-page'),
  threadNavigator: () => import('@/routes/thread-navigator-page'),
  markdown: () => import('@/routes/markdown-page'),
  agentFeed: () => import('@/routes/agent-feed-page'),
  agentTeam: () => import('@/routes/agent-team-page'),
  liveArtifact: () => import('@/routes/live-artifact-page'),
  bloub: () => import('@/routes/bloub-page'),
  numberTicker: () => import('@/routes/number-ticker-page'),
  prompts: () => import('@/routes/prompts-page'),
  playground: () => import('@/routes/playground-page'),
};
const promptIn = (from: 'gallery' | 'response' | 'demo' | 'template') => async () => {
  const { PromptRoute } = await page.prompt();
  return { element: <PromptRoute from={from} /> };
};

/** Warm every site page once the browser is idle — the main window only, never inside a preview iframe. */
export function prefetchRoutes() {
  if (window.self !== window.top || window.location.pathname.includes('/preview/')) return;
  const run = () => {
    for (const load of [page.landing, page.gallery, page.templates, page.docs, page.components, page.composers, page.orbs, page.modelPicker, page.agentLimits, page.threadNavigator, page.markdown, page.agentFeed, page.agentTeam, page.liveArtifact, page.bloub, page.numberTicker, page.prompts, page.playground, page.demo, page.template, page.prompt]) void load();
  };
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 1500);
}

/**
 * /                                         landing page
 * /responses                                the response player, first group; ?q= searches every response (docs layout)
 * /responses/:group                         the player on one group of collections, its showcase response   (?q=search)
 * /responses/:group/:slug                   the player on one response of that group (its live preview URL)
 * /responses/:group/:slug/prompt            that response + Prompt dialog
 * /responses/library/:library               the player on that collection's first response (Text Motion: alone)
 * /responses/library/:library/:slug         a Text Motion response (in no group), + /prompt for its dialog
 * /responses/prompt/:slug                   player + Prompt dialog
 * /responses/library/:library/prompt/:slug  collection + Prompt dialog (older links)
 * /demo/:slug                     one response on its own page
 * /demo/:slug/prompt              demo page + Prompt dialog
 * /templates                      chat templates, live thumbnails
 * /templates/:slug                one template full size (device switcher)
 * /templates/:slug/prompt         template page + Prompt dialog
 * /prompts                       how the rebuild prompts work and where each one lives
 * /components                    component library index
 * /components/agent-limits-card  the context-window and plan-limits card
 * /components/thread-navigator   rail of user turns, with a preview, for a long thread
 * /components/markdown           the streaming Markdown renderer, tables included
 * /components/agent-feed         several agents at work, a rolling three-row window
 * /components/agent-team         a lead routing requests to its agents, a ring of Bloubs and a roster
 * /components/live-artifact      a document streamed onto a sheet, with outline, source and download
 * /components/bloub              our animated agent avatar: default, cat, dog and flower
 * /motions/number-ticker         odometer-style numbers: every digit rolls to its new value
 * /components/composers         the eleven composers, each in a live thread (#pill … #command, #compare)
 * /components/thinking-orbs     thinking-orb loaders: nine-state showcase and a playground
 * /components/model-picker      the composers' model picker on its own: demo, install and prompt
 * /composers, /orbs, /model-picker   moved under /components (301 in deploy/Caddyfile, client redirect here)
 * /collections                  merged into /responses (same 301 and client redirect)
 * /playground                    every piece together, the combination in the URL (?composer= &thinking= &response=…)
 * /preview/:slug                  bare template, no site chrome (what the iframes load)
 * /preview/composer/:variant      bare playground chat thread (the playground's tablet and mobile frames)
 * /preview/agent-team/:variant    Agent Team live preview, filling the window (orbit, board, lanes, tiles, dock)
 * /preview/response/:slug         one response playing live, filling the window
 * *                               404
 *
 * Every page from /responses to /components/* sits in the docs layout (BoardUI-style sidebar, no navbar); the landing
 * and the 404 keep the site navbar.
 *
 * The gallery is one layout route with every variant as a child, so switching library or opening a prompt keeps it mounted:
 * previews keep playing instead of restarting.
 */
export const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <RootLayout />,
      errorElement: <RouteError />,
      children: [
        { index: true, lazy: async () => ({ Component: (await page.landing()).LandingPage }) },
        { path: '*', element: <NotFound /> },
      ],
    },
    // Every library page: BoardUI-style sidebar layout, no site navbar (the landing keeps it).
    {
      lazy: async () => ({ Component: (await page.docs()).DocsLayout }),
      errorElement: <RouteError />,
      children: [
        {
          path: '/responses',
          lazy: async () => ({ Component: (await page.gallery()).GalleryPage }),
          children: [
            { index: true, element: null },
            { path: 'prompt/:slug', lazy: promptIn('gallery') },
            { path: 'library/:library', element: null },
            { path: 'library/:library/prompt/:slug', lazy: promptIn('gallery') },
            { path: 'library/:library/:slug', element: null },
            { path: 'library/:library/:slug/prompt', lazy: promptIn('response') },
            { path: ':group', element: null },
            { path: ':group/:slug', element: null },
            { path: ':group/:slug/prompt', lazy: promptIn('response') },
          ],
        },
        {
          path: '/demo/:slug',
          lazy: async () => ({ Component: (await page.demo()).DemoPage }),
          children: [{ path: 'prompt', lazy: promptIn('demo') }],
        },
        { path: '/templates', lazy: async () => ({ Component: (await page.templates()).TemplatesPage }) },
        {
          path: '/templates/:slug',
          lazy: async () => ({ Component: (await page.template()).TemplatePage }),
          children: [{ path: 'prompt', lazy: promptIn('template') }],
        },
        { path: '/prompts', lazy: async () => ({ Component: (await page.prompts()).PromptsPage }) },
        { path: '/components', lazy: async () => ({ Component: (await page.components()).ComponentsPage }) },
        { path: '/components/agent-limits-card', lazy: async () => ({ Component: (await page.agentLimits()).AgentLimitsPage }) },
        { path: '/components/thread-navigator', lazy: async () => ({ Component: (await page.threadNavigator()).ThreadNavigatorPage }) },
        { path: '/components/markdown', lazy: async () => ({ Component: (await page.markdown()).MarkdownPage }) },
        { path: '/components/agent-feed', lazy: async () => ({ Component: (await page.agentFeed()).AgentFeedPage }) },
        { path: '/components/agent-team', lazy: async () => ({ Component: (await page.agentTeam()).AgentTeamPage }) },
        { path: '/components/live-artifact', lazy: async () => ({ Component: (await page.liveArtifact()).LiveArtifactPage }) },
        { path: '/components/bloub', lazy: async () => ({ Component: (await page.bloub()).BloubPage }) },
        { path: '/motions/number-ticker', lazy: async () => ({ Component: (await page.numberTicker()).NumberTickerPage }) },
        { path: '/components/composers', lazy: async () => ({ Component: (await page.composers()).ComposersPage }) },
        { path: '/components/thinking-orbs', lazy: async () => ({ Component: (await page.orbs()).OrbsPage }) },
        { path: '/components/model-picker', lazy: async () => ({ Component: (await page.modelPicker()).ModelPickerPage }) },
        // Pre-/components URLs. Caddy answers them with a 301 in production; this covers dev and old in-app links.
        { path: '/composers', element: <Moved to={paths.composers()} /> },
        { path: '/orbs', element: <Moved to={paths.orbs()} /> },
        { path: '/model-picker', element: <Moved to={paths.modelPicker()} /> },
        { path: '/collections', element: <Moved to={paths.gallery()} /> },
      ],
    },
    // Outside the root layout: a full-screen builder with its own header.
    { path: '/playground', lazy: async () => ({ Component: (await page.playground()).PlaygroundPage }), errorElement: <RouteError /> },
    // Outside the root layout: no navbar inside the preview iframes.
    { path: '/preview/:slug', lazy: async () => ({ Component: (await page.preview()).TemplatePreview }), errorElement: <RouteError /> },
    { path: '/preview/composer/:variant', lazy: async () => ({ Component: (await page.composerPreview()).ComposerPreview }), errorElement: <RouteError /> },
    { path: '/preview/agent-team/:variant', lazy: async () => ({ Component: (await page.agentTeamPreview()).AgentTeamPreview }), errorElement: <RouteError /> },
    { path: '/preview/response/:slug', lazy: async () => ({ Component: (await page.responsePreview()).ResponsePreview }), errorElement: <RouteError /> },
    ...devRoutes,
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
);
