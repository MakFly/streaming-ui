/** Every URL the app builds, in one place (see src/router.tsx for the route tree). */
export const paths = {
  home: () => '/',
  gallery: (library?: string) => (library ? `/responses/library/${library}` : '/responses'),
  galleryPrompt: (slug: string, library?: string) => `${library ? `/responses/library/${library}` : '/responses'}/prompt/${slug}`,
  demo: (slug: string) => `/demo/${slug}`,
  demoPrompt: (slug: string) => `/demo/${slug}/prompt`,
  templates: () => '/templates',
  template: (slug: string) => `/templates/${slug}`,
  templatePrompt: (slug: string) => `/templates/${slug}/prompt`,
  /** Component library index (BoardUI-style sidebar layout), and its single-component pages. */
  components: (section?: string) => (section ? `/components#${section}` : '/components'),
  /** Every response collection as a card, each opening its filtered gallery. */
  collections: () => '/collections',
  /** How the rebuild prompts work and where each one lives. */
  prompts: () => '/prompts',
  /** The context-window and plan-limits card, named as in BoardUI. */
  agentLimits: () => '/components/agent-limits-card',
  /** Rail of user turns for a long thread, with a hover preview. */
  threadNavigator: () => '/components/thread-navigator',
  /** Several agents at work, as a rolling three-row window. */
  agentFeed: () => '/components/agent-feed',
  /** A lead that routes each request to the agent whose skill matches, around a ring of Bloubs. */
  agentTeam: () => '/components/agent-team',
  /** A document the agent writes as you watch: outline, source and a real download. */
  liveArtifact: () => '/components/live-artifact',
  /** Our animated agent avatar in four characters: default, cat, dog and flower. */
  bloub: () => '/components/bloub',
  /** The streaming Markdown renderer, with tables. */
  markdown: () => '/components/markdown',
  /** The five interchangeable composers, each in a live thread; `#<variant>` jumps to one. */
  composers: (variant?: string) => (variant ? `/components/composers#${variant}` : '/components/composers'),
  /** Thinking-orb loaders: the nine states and a playground. */
  orbs: () => '/components/thinking-orbs',
  /** The composers' model picker on its own: demo, install and prompt. */
  modelPicker: () => '/components/model-picker',
  /** Every piece together: composer, model picker, thinking style, palette, responses, templates. */
  playground: () => '/playground',
  /** Bare template, no site chrome: what the preview iframes load. */
  templatePreview: (slug: string) => `/preview/${slug}`,
  /** Agent Team filling the window, one view at a time (orbit, board, lanes, tiles, dock). */
  agentTeamPreview: (variant = 'orbit') => `/preview/agent-team/${variant}`,
  /** Bare playground chat thread: what the playground's tablet and mobile frames load. */
  composerPreview: (variant: string) => `/preview/composer/${variant}`,
};

export type GalleryView = 'grid' | 'list';
