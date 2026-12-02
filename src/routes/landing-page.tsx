import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Logo } from '@/components/logo';
import { DemoPreview } from '@/components/landing/demo-preview';
import { DemoStage } from '@/components/demo-stage';
import { ComposerPlayground } from '@/components/landing/composer-playground';
import { ScaledFrame } from '@/components/scaled-frame';
import { PROMPT_POINTS, PromptSample } from '@/components/prompt-sample';
import { templates } from '@/templates/registry';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/icon';
import { demos, getDemo, libraries } from '@/engine/registry';
import type { Demo } from '@/engine/types';
import { paths } from '@/lib/paths';
import { PALETTES, useTheme } from '@/providers/theme-provider';
import { HOME, applyHead } from '@/seo/routes';
import { COMPOSER_VARIANTS } from '@/templates/kit/composer-variant';
import { cn } from '@/lib/utils';

const pick = (slugs: string[]) => slugs.map(getDemo).filter((d): d is Demo => Boolean(d));

const SHOWCASE = pick(['agent-web-search', 'agent-task-list', 'agent-agent-progress', 'stream-streaming-response', 'transitions-banner-stacking']);
/** Two live fragments that frame the hero title on wide screens (decorative, faded at the edges). */
const [HERO_LEFT, HERO_RIGHT] = pick(['agent-task-list', 'agent-agent-progress']);
const COMPOSER = getDemo('agent-composer-loader');
const STACK = ['React 19', 'Vite 7', 'Tailwind CSS v4', 'shadcn/ui', 'React Router 7'];
const INSTALL = 'bunx shadcn@latest add https://streaming-ui.pulseview.app/r/composer.json';
/** Cards shown per collection in the library tabs. */
const PER_TAB = 6;

/** Pill buttons: the hero and section calls to action. */
const PILL = 'h-10 rounded-full px-5 text-body-medium';
const PILL_SOFT = 'border-transparent bg-background-secondary-default shadow-none hover:border-transparent hover:bg-background-tertiary-default';
/** Card shell: a thin bordered card around an inset preview. */
const CARD = 'rounded-[14px] border border-border-component-detail-container bg-background-primary-default p-1.5';
const CARD_PREVIEW = 'rounded-lg bg-background-secondary-default inset-ring-1 inset-ring-border-component-detail-container';
/** Tinted frame that holds two white panels side by side. */
const FRAME = 'rounded-[22px] bg-background-secondary-default p-1.5';
const PANEL = 'rounded-[17px] bg-background-primary-default ring-1 ring-border-component-detail-container';

function SectionTitle({ title, children }: { title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-[640px] flex-col items-center gap-3 text-center">
      <h2 className="text-[23px] leading-[29px] font-medium tracking-[-0.025em] text-balance text-text-primary sm:text-[28px] sm:leading-[34px]">{title}</h2>
      {children && <p className="text-body-regular text-balance text-text-secondary">{children}</p>}
    </div>
  );
}

/** Hero window: a live response with registry-style chrome (breadcrumb, registry handle, tabs). */
function Showcase() {
  const [active, setActive] = useState(SHOWCASE[0]);
  return (
    <div className={FRAME}>
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        <div className="flex min-w-0 items-center gap-1.5 text-caption-1-medium text-text-tertiary">
          <span className="hidden sm:inline">Responses</span>
          <span className="hidden sm:inline">/</span>
          <span>{active.library.name}</span>
          <span>/</span>
          <span className="truncate text-text-primary">{active.title}</span>
        </div>
        <code className="hidden rounded-md bg-background-tertiary-default px-1.5 py-0.5 font-mono text-caption-2-regular text-text-secondary md:inline">@{active.library.slug}/{active.slug.replace(`${active.library.slug}-`, '')}</code>
        <div className="ms-auto flex items-center gap-1.5">
          <Button asChild size="sm">
            <Link to={paths.demoPrompt(active.slug)}>
              <Icon name="markdown-line" className="size-4" />
              <span className="px-0.5">Prompt</span>
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link to={paths.demo(active.slug)}>
              <span className="px-0.5">Open</span>
              <Icon name="arrow-right-up-line" className="size-4" />
            </Link>
          </Button>
        </div>
      </div>
      <div className="scrollbar-none flex gap-1.5 overflow-x-auto px-3 pb-2" role="tablist" aria-label="Featured responses">
        {SHOWCASE.map((d) => {
          const on = d.slug === active.slug;
          return (
            <button
              key={d.slug}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setActive(d)}
              className={cn(
                'inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-body-2-medium whitespace-nowrap transition-colors outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-border-focus-ring',
                on ? 'border-transparent bg-text-primary text-background-primary-default' : 'border-border-button-default bg-background-primary-default text-text-secondary hover:bg-background-primary-hover',
              )}
            >
              {d.title}
              <span className="text-caption-2-regular opacity-60">{d.library.name}</span>
            </button>
          );
        })}
      </div>
      <div className={cn('overflow-hidden sui-flat', PANEL)} role="tabpanel">
        {/* key: switching tab mounts a fresh stage */}
        <DemoStage key={active.slug} demo={active} frame={false} className="min-h-[540px] sm:min-h-[580px]" />
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="relative isolate overflow-hidden">
      <div className="landing-dots absolute inset-0 -z-10" />
      {/* Live fragments either side of the title: wide screens only, faded towards the centre and the bottom. */}
      {HERO_LEFT && (
        <DemoPreview demo={HERO_LEFT} scale={0.7} className="landing-fade-left absolute top-24 left-[max(0px,calc(50%-760px))] -z-10 hidden h-[300px] w-[380px] opacity-80 motion-reduce:hidden min-[1400px]:block" />
      )}
      {HERO_RIGHT && (
        <DemoPreview demo={HERO_RIGHT} scale={0.7} className="landing-fade-right absolute top-24 right-[max(0px,calc(50%-760px))] -z-10 hidden h-[300px] w-[380px] opacity-80 motion-reduce:hidden min-[1400px]:block" />
      )}
      <div className="mx-auto flex max-w-[1200px] flex-col items-center px-4 pt-[72px] pb-16 text-center sm:px-6 lg:pt-32 lg:pb-20">
        <Link
          to={paths.gallery('transitions')}
          className="inline-flex h-[30px] items-center gap-2 rounded-full bg-background-secondary-default ps-1 pe-3 text-body-2-regular text-text-secondary transition-colors outline-none hover:bg-background-tertiary-default hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        >
          <Badge variant="new">New</Badge>
          10 transition scenes, staged as real replies
          <Icon name="arrow-right-s-line" className="size-4" />
        </Link>
        <h1 className="mt-6 max-w-[900px] text-[40px] leading-[44px] font-medium tracking-[-0.035em] text-balance text-text-primary sm:text-[56px] sm:leading-[60px]">
          Every way an AI response can <span className="landing-shimmer">arrive</span>
        </h1>
        <p className="mt-4 max-w-[600px] text-headline-regular text-balance text-text-secondary">
          {demos.length} streaming, thinking and agent states in {libraries.length} collections. Watch them play, then copy a prompt that rebuilds
          any of them 1:1.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
          <Button asChild variant="primary" className={PILL}>
            <Link to={paths.gallery()}>Browse {demos.length} responses</Link>
          </Button>
          <Button asChild className={cn(PILL, PILL_SOFT)}>
            <Link to={paths.galleryPrompt('agent-web-search')}>See a rebuild prompt</Link>
          </Button>
        </div>
        <div className="mt-16 flex flex-col items-center gap-4">
          <p className="text-body-2-regular text-text-tertiary">Built with</p>
          <ul className="flex flex-wrap items-center justify-center gap-x-10 gap-y-3 text-title-3-medium tracking-[-0.01em] text-text-tertiary" aria-label="Built with">
            {STACK.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mx-auto max-w-[1200px] px-4 pb-16 sm:px-6 lg:pb-24">
        <Showcase />
      </div>
    </section>
  );
}

/** Library: one tab per collection, each a grid of live cards, then a link to the whole collection. */
function Library() {
  const [active, setActive] = useState(libraries[0]);
  const shown = demos.filter((d) => d.library.slug === active.slug).slice(0, PER_TAB);
  return (
    <section id="libraries" className="scroll-mt-20 py-16 lg:py-24">
      <div className="mx-auto flex max-w-[1128px] flex-col items-center gap-8 px-4 sm:px-6">
        <SectionTitle
          title={
            <>
              Every response,
              <br />
              playing live
            </>
          }
        >
          {demos.length} patterns in {libraries.length} collections, each in its own theme so the differences stay visible.
        </SectionTitle>
        {/* Centred while the tabs fit, scrolls sideways once they do not. Rings are inset so the scroller cannot clip them. */}
        <div className="scrollbar-none mx-auto w-fit max-w-full overflow-x-auto">
          <div role="tablist" aria-label="Collections" className="flex gap-6 shadow-[inset_0_-1px_0_var(--color-separator-border)]">
            {libraries.map((l) => {
              const on = l.slug === active.slug;
              return (
                <button
                  key={l.slug}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setActive(l)}
                  className={cn(
                    'relative flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-sm text-body-2-medium whitespace-nowrap transition-colors duration-200 outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-border-focus-ring',
                    "after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-text-primary after:opacity-0 after:transition-opacity after:content-['']",
                    on ? 'text-text-primary after:opacity-100' : 'text-text-tertiary hover:text-text-primary',
                  )}
                >
                  {l.name}
                  <span className="text-caption-1-regular tabular-nums text-text-tertiary">{l.count}</span>
                </button>
              );
            })}
          </div>
        </div>
        <ul role="tabpanel" aria-label={active.name} className="grid w-full grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((d) => (
            // Demos simulate clicks inside their stage, so the preview must not sit inside the <Link>:
            // a stretched link (after:inset-0) makes the whole card clickable instead.
            <li key={d.slug} className={cn('group relative flex flex-col transition-shadow hover:shadow-card', CARD)}>
              <DemoPreview demo={d} scale={0.62} className={cn('h-[228px]', CARD_PREVIEW)} />
              <div className="flex min-w-0 flex-col gap-0.5 px-2.5 pt-3 pb-2.5">
                <Link
                  to={paths.demo(d.slug)}
                  className="truncate text-body-medium text-text-primary outline-none after:absolute after:inset-0 after:rounded-[14px] focus-visible:after:ring-2 focus-visible:after:ring-border-focus-ring"
                >
                  {d.title}
                </Link>
                <span className="truncate text-body-2-regular text-text-secondary">{d.desc}</span>
              </div>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-center gap-2">
          <Button asChild className={cn(PILL, PILL_SOFT)}>
            <Link to={paths.gallery(active.slug)}>
              Explore all {active.count} in {active.name}
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

/** "Whole apps" band: live template thumbnails. */
function Templates() {
  return (
    <section id="templates" className="scroll-mt-20 py-16 lg:py-24">
      <div className="mx-auto flex max-w-[1128px] flex-col items-center gap-8 px-4 sm:px-6">
        <SectionTitle
          title={
            <>
              Whole chats,
              <br />
              not just components
            </>
          }
        >
          {templates.length} complete AI chat apps built from the same pieces. Each preview is live: it plays a real conversation and answers what you type.
        </SectionTitle>
        <ul className="grid w-full grid-cols-1 gap-3.5 md:grid-cols-3">
          {templates.slice(0, 3).map((t) => (
            <li key={t.slug} className={cn('group relative flex flex-col transition-shadow hover:shadow-card', CARD)}>
              <ScaledFrame src={paths.templatePreview(t.slug)} title={`${t.name} template preview`} className={cn('bg-background-full', CARD_PREVIEW)} />
              <Link
                to={paths.template(t.slug)}
                className="flex min-w-0 flex-col gap-0.5 px-2.5 pt-3 pb-2.5 outline-none after:absolute after:inset-0 after:rounded-[14px] focus-visible:after:ring-2 focus-visible:after:ring-border-focus-ring"
              >
                <span className="text-body-medium text-text-primary">{t.name}</span>
                <span className="truncate text-body-2-regular text-text-secondary">{t.tagline}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Button asChild className={cn(PILL, PILL_SOFT)}>
          <Link to={paths.templates()}>Browse all {templates.length} templates</Link>
        </Button>
      </div>
    </section>
  );
}

function Prompts() {
  return (
    <section id="prompts" className="scroll-mt-20 py-16 lg:py-24">
      <div className="mx-auto flex max-w-[1128px] flex-col items-center gap-8 px-4 sm:px-6">
        <SectionTitle
          title={
            <>
              One prompt per response,
              <br />
              rebuilt 1:1
            </>
          }
        >
          Every card has a Prompt button. It assembles a Markdown brief an agent can follow without guessing, so the copy comes out identical instead of
          inspired.
        </SectionTitle>
        <div className={cn('grid w-full max-w-[920px] gap-1.5 lg:grid-cols-[1fr_1.15fr]', FRAME)}>
          <div className={cn('flex flex-col items-start gap-5 p-[22px]', PANEL)}>
            <p className="text-body-medium text-text-primary">What the brief carries</p>
            <ul className="flex flex-col gap-2.5">
              {PROMPT_POINTS.map((p) => (
                <li key={p} className="flex items-center gap-2.5 text-body-regular text-text-secondary">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-badge-new-background text-badge-new-text">
                    <Icon name="check-line" className="size-3.5" />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
            <Button asChild className={cn('mt-auto', PILL, PILL_SOFT)}>
              <Link to={paths.galleryPrompt('stream-streaming-response')}>Open a prompt</Link>
            </Button>
          </div>
          <PromptSample className="rounded-[17px] border-0 shadow-none ring-1 ring-border-component-detail-container" />
        </div>
      </div>
    </section>
  );
}

function ComposerShowcase() {
  if (!COMPOSER) return null;
  return (
    <section className="py-16 lg:py-24">
      <div className="mx-auto flex max-w-[1128px] flex-col items-center gap-8 px-4 sm:px-6">
        <SectionTitle
          title={
            <>
              A composer that
              <br />
              stays out of the way
            </>
          }
        >
          While the agent works, Agent Thinking sits above the composer and Send turns into Stop. Type, send, stop: it is a real composer.
        </SectionTitle>
        <div className="w-full max-w-[760px]">
          <ComposerPlayground />
        </div>
        <Button asChild className={cn(PILL, PILL_SOFT)}>
          <Link to={paths.demo(COMPOSER.slug)}>Open Composer Loader</Link>
        </Button>
      </div>
    </section>
  );
}

/** Three cards on what you get once a piece is installed: the command, the palettes, light and dark. */
function Install() {
  const { theme, toggleTheme, palette, setPalette } = useTheme();
  return (
    <section className="py-16 lg:py-24">
      <div className="mx-auto flex max-w-[1128px] flex-col items-center gap-8 px-4 sm:px-6">
        <SectionTitle
          title={
            <>
              One command,
              <br />
              code you own
            </>
          }
        />
        <ul className="grid w-full grid-cols-1 gap-3.5 md:grid-cols-3">
          <li className={cn('flex flex-col', CARD)}>
            <div className={cn('flex h-[200px] flex-col gap-2 p-4', CARD_PREVIEW)}>
              <div className="flex items-center gap-1.5 text-caption-1-medium text-text-secondary">
                <Icon name="terminal-box-line" className="size-4" />
                Terminal
              </div>
              <p className="rounded-lg bg-background-primary-default p-3 font-mono text-caption-1-regular break-all text-text-primary ring-1 ring-border-component-detail-container">
                <span className="text-text-tertiary">$ </span>
                {INSTALL}
              </p>
              <p className="font-mono text-caption-1-regular text-text-secondary">
                <span className="text-badge-new-text">✓</span> {COMPOSER_VARIANTS.length} composers, the kit and the tokens
              </p>
            </div>
            <div className="flex flex-col gap-1 px-2.5 pt-3 pb-2.5">
              <span className="text-body-medium text-text-primary">Install with the shadcn CLI</span>
              <span className="text-body-2-regular text-text-secondary">The files land in your project. From then on they are yours to edit.</span>
            </div>
          </li>
          <li className={cn('flex flex-col', CARD)}>
            <div className={cn('flex h-[200px] flex-col justify-center gap-1.5 p-4', CARD_PREVIEW)} role="group" aria-label="Colour palette">
              {PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={p.id === palette}
                  onClick={() => setPalette(p.id)}
                  className={cn(
                    'flex h-8 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-body-2-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                    p.id === palette ? 'bg-background-primary-default text-text-primary shadow-xs ring-1 ring-border-component-detail-container' : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  <span className="flex -space-x-1" aria-hidden>
                    {p.swatches.map((c) => (
                      <span key={c} className="size-3 rounded-full ring-2 ring-background-primary-default" style={{ backgroundColor: c }} />
                    ))}
                  </span>
                  {p.name}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-1 px-2.5 pt-3 pb-2.5">
              <span className="text-body-medium text-text-primary">Four palettes</span>
              <span className="text-body-2-regular text-text-secondary">Each one swaps the neutral and accent scales. Pick one: this page and every preview follow.</span>
            </div>
          </li>
          <li className={cn('flex flex-col', CARD)}>
            <div className={cn('grid h-[200px] place-items-center p-4', CARD_PREVIEW)}>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="flex h-10 cursor-pointer items-center gap-2 rounded-full bg-background-primary-default ps-1.5 pe-4 text-body-2-medium text-text-primary shadow-xs ring-1 ring-border-component-detail-container transition-colors outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
              >
                <span className="grid size-7 place-items-center rounded-full bg-text-primary text-background-primary-default">
                  <Icon name={theme === 'dark' ? 'moon-line' : 'sun-line'} className="size-4" />
                </span>
                {theme === 'dark' ? 'Dark' : 'Light'}
              </button>
            </div>
            <div className="flex flex-col gap-1 px-2.5 pt-3 pb-2.5">
              <span className="text-body-medium text-text-primary">Light and dark, built in</span>
              <span className="text-body-2-regular text-text-secondary">Every response and template follows the theme, live previews included.</span>
            </div>
          </li>
        </ul>
      </div>
    </section>
  );
}

const FAQ = [
  {
    q: 'What is Streaming UI?',
    a: `A gallery of ${demos.length} thinking, streaming and agent states, ${templates.length} AI chat templates and ${COMPOSER_VARIANTS.length} composers, all built as live React components.`,
  },
  { q: 'Is it free?', a: 'Yes. Everything is free and open source under the MIT license.' },
  {
    q: 'What do I need to install a composer?',
    a: 'A project set up with shadcn, so React and Tailwind CSS v4. One bunx shadcn add command brings the composer, the shared kit and the design tokens.',
  },
  {
    q: 'What is a rebuild prompt?',
    a: 'A Markdown brief with the exact choreography, timings and source files of a response, a template or a composer. Paste it into an AI coding assistant and it rebuilds the piece 1:1.',
  },
  {
    q: 'Can I change the colours?',
    a: 'Yes. Graphite, Dusk, Slate and Sand swap the neutral and accent scales of the whole UI, in light and dark, and the choice carries into every live preview.',
  },
];

function Faq() {
  return (
    <section className="py-16 lg:pt-24 lg:pb-32">
      <div className="mx-auto flex max-w-[640px] flex-col gap-8 px-4 sm:px-6">
        <SectionTitle title="Questions, answered" />
        <div className="flex flex-col">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group border-b border-separator-border">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-[18px] py-4 text-[15px] leading-[22px] text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring [&::-webkit-details-marker]:hidden">
                {q}
                <Icon name="add-line" className="size-4 shrink-0 text-foreground-icon-tertiary transition-transform duration-200 group-open:rotate-45" />
              </summary>
              <p className="px-[18px] pb-4 text-body-regular text-text-secondary">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-separator-border">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-12 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-2">
          <Logo className="size-6" />
          <span className="text-body-semibold text-text-primary">Streaming UI</span>
        </div>
        <p className="text-body-2-regular text-text-tertiary">
          Thinking, streaming and agent states, rebuilt as live React components. Free and open source,{' '}
          <a href="https://github.com/MakFly/streaming-ui/blob/main/LICENSE" className="underline underline-offset-2 hover:text-text-primary">MIT license</a>.
        </p>
        <nav aria-label="Footer" className="flex gap-4 sm:ms-auto">
          <Link to={paths.gallery()} className="text-body-2-medium text-text-secondary hover:text-text-primary">Responses</Link>
          <Link to={paths.prompts()} className="text-body-2-medium text-text-secondary hover:text-text-primary">Prompts</Link>
        </nav>
      </div>
    </footer>
  );
}

/** `/`: the landing, hero + live showcase, library tabs, templates, prompts, composer, install, FAQ, footer. */
export function LandingPage() {
  const { hash } = useLocation();

  useEffect(() => {
    applyHead(HOME);
  }, []);

  // In-page anchors (/#libraries, /#prompts): the router does not scroll to hashes on its own.
  useEffect(() => {
    if (!hash) return;
    const id = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    return () => clearTimeout(id);
  }, [hash]);

  return (
    <div className="min-h-full">
      <main>
        <Hero />
        <Library />
        <Templates />
        <Prompts />
        <ComposerShowcase />
        <Install />
        <Faq />
      </main>
      <Footer />
    </div>
  );
}
