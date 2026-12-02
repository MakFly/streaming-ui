import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, ChevronLeft, ChevronRight, FileText, Menu, PanelLeft, RotateCcw, Search, X } from 'lucide-react';
import { DemoStage, isLiveDemo, type DemoStageHandle } from '@/components/demo-stage';
import { Icon } from '@/components/icon';
import { Logo } from '@/components/logo';
import { demos, getDemo, groupDemos, groupPreview } from '@/engine/registry';
import type { Demo } from '@/engine/types';
import { RESPONSE_GROUPS, groupOfLibrary } from '@/lib/response-groups';
import { paths } from '@/lib/paths';
import { applyHead } from '@/seo/routes';
import { cn } from '@/lib/utils';
import { Badge, Canvas, ChatSurface, Composer, Drawer, IconButton, ModelPicker, SideRail, Surface, ThemeToggle } from '@/templates/kit/parts';
import { ErrorScreen } from '@/routes/not-found';

/** The rail's sections: the responses in collection order, one heading per collection. */
function byCollection(list: Demo[]) {
  const sections: { name: string; slug: string; items: Demo[] }[] = [];
  for (const d of list) {
    const last = sections.at(-1);
    if (last?.slug === d.library.slug) last.items.push(d);
    else sections.push({ name: d.library.name, slug: d.library.slug, items: [d] });
  }
  return sections;
}

/** The rail, laid out like a chat app's history: the group switcher on top, then the group's responses as the
 *  conversations, the current one highlighted. Picking one swaps the response playing beside it. */
function ResponseRail({ current, list, onClose }: { current: Demo; list: Demo[]; onClose?: () => void }) {
  const group = groupOfLibrary(current.library.slug);
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return needle ? list.filter((d) => `${d.title} ${d.library.name}`.toLowerCase().includes(needle)) : list;
  }, [list, q]);
  const box = useRef<HTMLElement>(null);
  // The current entry stays in view as the response changes (arrows, a link): the rail scrolls, never the page.
  useEffect(() => {
    const row = box.current?.querySelector<HTMLElement>('[aria-current="true"]');
    row?.scrollIntoView({ block: 'nearest' });
  }, [current]);
  return (
    <Surface className="h-full w-[280px] shrink-0 gap-3 p-3">
      <div className="flex items-center gap-2 px-1">
        <Link to={paths.home()} aria-label="Streaming UI home" className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring">
          <Logo className="size-7 rounded-lg [&>svg]:size-4" />
          <span className="text-headline-semibold text-text-primary">Responses</span>
        </Link>
        {onClose && (
          <IconButton label="Close the list" onClick={onClose} className="ms-auto">
            <X />
          </IconButton>
        )}
      </div>
      <nav aria-label="Response groups" className="grid grid-cols-5 gap-1 rounded-2lg bg-background-tertiary-default p-1">
        {RESPONSE_GROUPS.map((g) => {
          const on = group?.slug === g.slug;
          return (
            <Link
              key={g.slug}
              to={paths.responsePreview(groupPreview(g).slug)}
              aria-label={g.name}
              title={g.name}
              aria-current={on ? 'page' : undefined}
              className={cn(
                'grid h-8 place-items-center rounded-lg outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                on ? 'bg-background-primary-default text-foreground-icon-primary shadow-xs' : 'text-foreground-icon-tertiary hover:text-foreground-icon-primary',
              )}
            >
              <Icon name={g.icon} className="size-4" />
            </Link>
          );
        })}
      </nav>
      <div className="flex items-baseline justify-between px-1">
        <span className="text-body-2-medium text-text-primary">{group?.name ?? current.library.name}</span>
        <span className="text-caption-1-regular tabular-nums text-text-tertiary">{list.length} responses</span>
      </div>
      <label className="flex h-9 shrink-0 items-center gap-2 rounded-2lg px-2 text-body-2-regular transition-colors focus-within:bg-background-secondary-hover hover:bg-background-secondary-hover">
        <Search className="size-[18px] text-foreground-icon-secondary" />
        <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Search responses" aria-label="Search responses" className="min-w-0 flex-1 bg-transparent text-body-medium text-text-primary outline-none placeholder:text-text-secondary" />
      </label>
      <nav ref={box} aria-label="Responses" className="scrollbar-thin -mx-1 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-1">
        {shown.length === 0 && <p className="px-2 text-body-2-regular text-text-secondary">No response matches “{q.trim()}”.</p>}
        {byCollection(shown).map((s) => (
          <div key={s.slug} className="flex flex-col gap-0.5">
            <p className="flex items-baseline justify-between px-2 pb-1 text-body-2-medium text-text-tertiary">
              {s.name}
              <span className="text-caption-1-regular tabular-nums">{s.items.length}</span>
            </p>
            {s.items.map((d) => {
              const on = d === current;
              return (
                <Link
                  key={d.slug}
                  to={paths.responsePreview(d.slug)}
                  replace
                  onClick={onClose}
                  aria-current={on ? 'true' : undefined}
                  className={cn(
                    'flex h-8 items-center gap-2 rounded-2lg px-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                    on ? 'bg-background-secondary-hover' : 'hover:bg-background-secondary-hover',
                  )}
                >
                  {on && <span className="size-1.5 shrink-0 rounded-full bg-accent-500" />}
                  <span className={cn('min-w-0 flex-1 truncate text-body-2-regular', on ? 'text-text-primary' : 'text-text-secondary')}>{d.title}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </Surface>
  );
}

/** `/preview/response/:slug`: one response playing in a chat app of its own, like the template previews. The rail
 *  lists its group's responses as the conversations to switch between; the header carries the arrows, Run again,
 *  Prompt, the theme and the way back (Back or Esc, to the response in the player). Same slug as the player
 *  (paths.response) and /demo/:slug. */
export function ResponsePreview() {
  const { slug } = useParams();
  const demo = getDemo(slug);
  const navigate = useNavigate();
  const stage = useRef<DemoStageHandle>(null);
  const [rail, setRail] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [draft, setDraft] = useState('');
  const [model, setModel] = useState('Fable 5');
  const closeDrawer = useCallback(() => setDrawer(false), []);
  // Whether the response draws a field of its own (a composer, a prompt bar): then the app's composer is not rendered
  // at all, so the thread keeps no room for it and the response's own composer sits at the bottom. Watched, not read
  // once: a response can bring its field in mid-run.
  const thread = useRef<HTMLDivElement>(null);
  const [ownField, setOwnField] = useState(false);
  useEffect(() => {
    const el = thread.current;
    if (!el) return;
    const check = () => setOwnField(!!el.querySelector('textarea, input, [contenteditable], [role=textbox]'));
    check();
    const watch = new MutationObserver(check);
    watch.observe(el, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [slug]);

  const group = demo ? groupOfLibrary(demo.library.slug) : undefined;
  const list = useMemo(() => (!demo ? [] : group ? groupDemos(group) : demos.filter((d) => d.library.slug === demo.library.slug)), [demo, group]);
  const at = demo ? list.indexOf(demo) : -1;
  const prev = list[(at - 1 + list.length) % list.length];
  const next = list[(at + 1) % list.length];
  const go = useCallback((d: Demo | undefined) => d && navigate(paths.responsePreview(d.slug), { replace: true }), [navigate]);

  useEffect(() => {
    applyHead({
      title: `${demo?.title ?? 'Response'} · Live preview`,
      description: demo?.desc ?? 'Response live preview',
      path: paths.responsePreview(slug ?? ''),
      robots: 'noindex, nofollow',
    });
  }, [demo, slug]);

  // Like the template previews: no page scrollbar, it reads as the app.
  useEffect(() => {
    document.documentElement.classList.add('no-scrollbars');
    return () => document.documentElement.classList.remove('no-scrollbars');
  }, []);

  const back = demo ? paths.response(demo.slug, demo.library.slug) : paths.gallery();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // The drawer takes Escape first (capture) and marks it used; a field keeps its own keys.
      if (e.defaultPrevented || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') navigate(back);
      if (e.key === 'ArrowLeft') go(prev);
      if (e.key === 'ArrowRight') go(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, back, go, prev, next]);

  if (!demo) return <ErrorScreen status={404} bare />;
  // A chat response, a live one and one that draws a field bring their own composer. Every other one gets the app's:
  // sending plays the response again, the agent answering.
  const chat = (demo.kind ?? 'chat') === 'chat';
  const ownComposer = chat || isLiveDemo(demo.slug) || ownField;
  const composer = (
    <Composer
      value={draft}
      onChange={setDraft}
      onSend={() => {
        setDraft('');
        stage.current?.restart();
      }}
      model={<ModelPicker value={model} onChange={setModel} />}
      placeholder="Send to play this response again"
    />
  );
  return (
    <div className="h-dvh bg-background-full">
      <Canvas>
        <SideRail open={rail} width={280} className="hidden md:block">
          <ResponseRail current={demo} list={list} />
        </SideRail>
        <Drawer open={drawer} onClose={closeDrawer} className="md:hidden">
          <ResponseRail current={demo} list={list} onClose={closeDrawer} />
        </Drawer>
        <ChatSurface
          dep={demo.slug}
          width="max-w-4xl"
          footer={!ownComposer && composer}
          // The response's own composer ends 4px above the surface's edge, plus its own padding: as low as a template's.
          columnClassName="h-full pb-1"
          header={
            <>
              <IconButton label="Open the list" onClick={() => setDrawer(true)} className="md:hidden">
                <Menu />
              </IconButton>
              <IconButton label={rail ? 'Hide the list' : 'Show the list'} onClick={() => setRail((r) => !r)} className="hidden md:grid">
                <PanelLeft />
              </IconButton>
              <Link
                to={back}
                aria-label="Back to the response in the gallery"
                className="hidden h-7 items-center gap-1 rounded-md px-1.5 text-body-2-medium text-text-secondary outline-none transition-colors hover:bg-background-tertiary-default hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring sm:flex dark:hover:bg-background-primary-hover"
              >
                <ArrowLeft className="size-4" /> Back
              </Link>
              <span className="min-w-0 truncate px-1 text-headline-medium text-text-primary">{demo.title}</span>
              <Badge className="max-sm:hidden">{demo.library.name}</Badge>
              <span className="ms-auto flex items-center gap-1">
                <span className="me-1 text-caption-1-regular tabular-nums text-text-tertiary max-sm:hidden">
                  {at + 1} / {list.length}
                </span>
                <IconButton label="Previous response" onClick={() => go(prev)}>
                  <ChevronLeft />
                </IconButton>
                <IconButton label="Next response" onClick={() => go(next)}>
                  <ChevronRight />
                </IconButton>
                <IconButton label="Run again" onClick={() => stage.current?.restart()}>
                  <RotateCcw />
                </IconButton>
                <IconButton label="Rebuild prompt" onClick={() => navigate(paths.responsePrompt(demo.slug, demo.library.slug))}>
                  <FileText />
                </IconButton>
                <ThemeToggle />
              </span>
            </>
          }
        >
          {/* key: a new response mounts a fresh stage instead of reusing the previous one's DOM. A chat response (a
              520px thread over its composer in the gallery) is stretched to the thread's height, so its composer
              sits at the bottom and its thread scrolls above it. A scene (a card) or a collection panel keeps its
              own height, from the top of the thread, like the latest turn of a conversation. */}
          {/* sui-flat (display: contents, no box of its own): a collection's panel drops its hairline, as in the gallery,
              so the response reads as the thread itself rather than a card inside it. */}
          <div ref={thread} className="sui-flat preview-thread contents">
            <DemoStage key={demo.slug} ref={stage} demo={demo} frame={false} className={cn('min-h-0 flex-1', (demo.kind ?? 'chat') === 'chat' ? 'items-stretch [&>*]:h-auto!' : 'items-start')} />
          </div>
        </ChatSurface>
      </Canvas>
    </div>
  );
}
