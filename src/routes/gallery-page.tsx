import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useParams, useSearchParams } from 'react-router';
import { SiteHeader } from '@/components/site-header';
import { PageShell } from '@/components/page-shell';
import { DemoActions, DemoMeta } from '@/components/demo-card';
import { DemoStage, type DemoStageHandle } from '@/components/demo-stage';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/icon';
import { demos, getDemo, getLibrary, groupDemos, groupPreview, libraries, searchText } from '@/engine/registry';
import type { Demo } from '@/engine/types';
import { RESPONSE_GROUPS, getGroup, groupOfLibrary } from '@/lib/response-groups';
import { paths } from '@/lib/paths';
import { usePlayback } from '@/providers/playback-provider';
import { GROUP_PAGES, RESPONSES, applyHead, isPromptPath } from '@/seo/routes';
import { cn } from '@/lib/utils';
import { NotFound } from '@/routes/not-found';

const SEARCH_INDEX = new Map(demos.map((d) => [d.slug, searchText(d)]));
/** Every response, one collection after another (a search across groups lists them under one heading each). */
const BY_COLLECTION = libraries.flatMap((l) => demos.filter((d) => d.library.slug === l.slug));
/** Typing settles for this long before ?q= is written to the URL (one history entry per pause, not per key). */
const URL_SYNC_DELAY = 300;

/** The picker's sections: the responses in collection order, one heading per collection. */
function byCollection(list: Demo[]) {
  const sections: { name: string; slug: string; items: Demo[] }[] = [];
  for (const d of list) {
    const last = sections.at(-1);
    if (last?.slug === d.library.slug) last.items.push(d);
    else sections.push({ name: d.library.name, slug: d.library.slug, items: [d] });
  }
  return sections;
}

/**
 * `/responses`, `/responses/:group[/:slug]` and `/responses/library/:library[/:slug]`: one live player, the way a
 * component page shows its component. Group tabs on top, the response playing large, and beside it the group's
 * responses to switch to. The path picks the group and the response, so each response has its own URL
 * (paths.response); a group or collection path plays its showcase or first response. ?q= filters the list. Bare
 * /responses opens the first group; a search there runs across every group. The Prompt dialog is a child route rendered through <Outlet />, so opening it keeps the
 * player mounted.
 */
export function GalleryPage() {
  const { library: librarySlug, group: groupSlug, slug } = useParams();
  const [params, setParams] = useSearchParams();
  const { pathname, search } = useLocation();
  const library = getLibrary(librarySlug);
  const picked = getDemo(slug);
  // The group: from the path, else the collection's, else the response's (/responses/prompt/:slug names only that).
  const routeGroup = groupSlug ? getGroup(groupSlug) : groupOfLibrary(library?.slug ?? picked?.library.slug);
  const query = params.get('q') ?? '';
  // The field is driven by local state so every keystroke lands immediately; the URL follows after a pause.
  const [input, setInput] = useState(query);
  const synced = useRef(query);
  useEffect(() => {
    // ?q= changed from outside (back/forward, Quick Search): mirror it in the field.
    if (query !== synced.current) {
      synced.current = query;
      setInput(query);
    }
  }, [query]);
  useEffect(() => {
    if (input === synced.current) return;
    const id = setTimeout(() => {
      synced.current = input;
      setParam('q', input || null);
    }, URL_SYNC_DELAY);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setParam is recreated each render; only the text matters
  }, [input]);
  const deferredQuery = useDeferredValue(input.trim().toLowerCase());

  // Text Motion is in no group: its path lists that collection alone. A search from bare /responses spans every group.
  const group = routeGroup ?? (!library && !query && !picked ? RESPONSE_GROUPS[0] : undefined);
  const pool = useMemo(() => (group ? groupDemos(group) : library ? demos.filter((d) => d.library.slug === library.slug) : BY_COLLECTION), [group, library]);
  const matches = useMemo(() => (deferredQuery ? pool.filter((d) => SEARCH_INDEX.get(d.slug)!.includes(deferredQuery)) : pool), [pool, deferredQuery]);
  const fallback = library ? pool.find((d) => d.library.slug === library.slug) : group ? groupPreview(group) : matches[0];
  // A response path outside its group (or a typo) is a 404. It keeps playing while a search hides it from the list.
  const wrongSlug = slug !== undefined && !(picked && pool.includes(picked));
  const current = slug ? picked : fallback;
  const at = current ? matches.indexOf(current) : -1;
  const step = (by: number) => (matches.length ? matches[(at + by + matches.length) % matches.length] : undefined);

  const missing = (librarySlug && !library) || (groupSlug && !routeGroup) || wrongSlug;
  useEffect(() => {
    if (missing) return;
    const robots = isPromptPath(pathname) ? 'noindex, follow' : 'index, follow';
    if (picked)
      applyHead({ title: `${picked.title} · ${picked.library.name} · Streaming UI`, description: picked.desc, path: paths.response(picked.slug, picked.library.slug), robots });
    else if (library)
      applyHead({
        title: `${library.name} · Streaming UI`,
        description: `${library.count} streaming responses in the ${library.name} collection, each playing live in its own theme.`,
        path: paths.gallery(library.slug),
        robots,
      });
    else if (groupSlug && routeGroup) applyHead({ ...GROUP_PAGES.find((g) => g.path === paths.responseGroup(routeGroup.slug))!, robots });
    else applyHead({ ...RESPONSES, robots });
  }, [missing, picked, library, routeGroup, groupSlug, pathname]);

  const { loop, setLoop } = usePlayback();
  const stage = useRef<DemoStageHandle>(null);
  const player = useRef<HTMLDivElement>(null);
  // The arrows step through the list: keep the current entry in its scroll box (wide screens, where the list scrolls
  // on its own). Moves the box only, never the page.
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = list.current;
    const row = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!box || !row || box.scrollHeight <= box.clientHeight) return;
    const top = row.offsetTop; // the box is the offset parent (relative)
    if (top < box.scrollTop || top + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top - box.clientHeight / 2;
  }, [current, matches]);
  const setParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  // A response's URL. The search stays when the response is in the list being searched (same group or collection);
  // a match from a search across every group opens in its own group, search cleared.
  const responseTo = (d: Demo) => ({ pathname: paths.response(d.slug, d.library.slug), search: group || library ? search : '' });
  // Picking from the list under the player (narrow screens): bring the player back into view.
  const reveal = () => {
    const top = player.current?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight * 0.6) player.current?.scrollIntoView({ block: 'start' });
  };

  if (missing) return <NotFound />;
  const prev = step(-1);
  const next = step(1);
  const iconLink =
    'flex size-8 items-center justify-center rounded-lg text-foreground-icon-secondary outline-none transition-colors duration-150 ease hover:bg-background-secondary-hover hover:text-foreground-icon-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring aria-disabled:pointer-events-none aria-disabled:opacity-40';
  const crumbs = picked
    ? [group ? { label: group.name, to: paths.responseGroup(group.slug) } : { label: picked.library.name, to: paths.gallery(picked.library.slug) }, { label: picked.title }]
    : library ? (group ? [{ label: group.name, to: paths.responseGroup(group.slug) }, { label: library.name }] : [{ label: library.name }]) : groupSlug && group ? [{ label: group.name }] : [];

  return (
    <PageShell width="wide">
      <SiteHeader crumbs={crumbs} controls={false}>
        <div className="flex flex-col gap-2">
          <h1 className="text-title-1-semibold text-text-primary">{library && !group ? library.name : 'Responses'}</h1>
          <p className="max-w-[68ch] text-body-regular text-pretty text-text-secondary">
            Every way an AI response can arrive, {demos.length} of them, each playing live in its collection's own theme. Pick a group, then switch
            between its responses beside the player. Prompt gives you the Markdown that rebuilds the one on screen.
          </p>
        </div>
      </SiteHeader>

      {group || !library ? (
        <nav aria-label="Response groups" className="-mx-1 mt-8 flex items-center gap-1 overflow-x-auto px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {RESPONSE_GROUPS.map((g) => {
            const on = group?.slug === g.slug;
            return (
              <Link
                key={g.slug}
                to={paths.responseGroup(g.slug)}
                preventScrollReset
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-body-2-medium whitespace-nowrap outline-none transition-colors duration-150 ease focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                  on ? 'bg-background-tertiary-default text-text-primary' : 'text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary',
                )}
              >
                <Icon name={g.icon} className="size-4 text-foreground-icon-secondary" />
                {g.name}
                <span className="text-caption-1-regular tabular-nums text-text-tertiary">{groupDemos(g).length}</span>
              </Link>
            );
          })}
        </nav>
      ) : (
        <div className="mt-8" />
      )}

      <div className="mt-4 grid w-full min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div ref={player} className="flex min-w-0 scroll-mt-20 flex-col gap-4 lg:sticky lg:top-4">
          {current ? (
            <>
              <div className="sui-flat overflow-hidden rounded-3xl border border-border-component-detail-container">
                <div className="flex items-center gap-1 border-b border-border-component-detail-container px-3 py-2">
                  <Link to={prev ? responseTo(prev) : '.'} preventScrollReset aria-label="Previous response" aria-disabled={!prev} className={iconLink}>
                    <Icon name="arrow-left-s-line" className="size-5 rtl:rotate-180" />
                  </Link>
                  <Link to={next ? responseTo(next) : '.'} preventScrollReset aria-label="Next response" aria-disabled={!next} className={iconLink}>
                    <Icon name="arrow-right-s-line" className="size-5 rtl:rotate-180" />
                  </Link>
                  <span className="ms-1 text-caption-1-medium tabular-nums text-text-tertiary" aria-live="polite">
                    {at >= 0 ? `${at + 1} / ${matches.length}` : `${matches.length} matches`}
                  </span>
                  <label className="ms-auto inline-flex cursor-pointer items-center gap-2 px-1 text-body-2-medium text-text-secondary select-none">
                    <Switch checked={loop} onCheckedChange={setLoop} aria-label="Loop the preview" />
                    Loop
                  </label>
                  <Link to={paths.responsePreview(current.slug)} target="_blank" aria-label="Open the live preview in a new tab" className={iconLink}>
                    <Icon name="arrow-right-up-line" className="size-[18px]" />
                  </Link>
                </div>
                {/* key: a new response mounts a fresh stage instead of reusing the previous one's DOM */}
                <DemoStage key={current.slug} ref={stage} demo={current} frame={false} className="min-h-[520px]" />
              </div>
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
                <DemoMeta demo={current} linkTitle />
                <DemoActions promptTo={paths.responsePrompt(current.slug, current.library.slug)} onRestart={() => stage.current?.restart()} />
              </div>
            </>
          ) : (
            <div className="flex min-h-[320px] items-center justify-center rounded-3xl border border-dashed border-border-component-detail-container text-body-regular text-text-secondary">
              No response to play.
            </div>
          )}
        </div>

        <aside aria-label="Switch response" className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-32px)]">
          <label className="relative flex h-9 shrink-0 items-center gap-2 rounded-full bg-background-tertiary-default px-3">
            <Icon name="search-line" className="size-[18px] text-foreground-icon-secondary" />
            <Input
              type="search"
              placeholder={group ? `Search ${group.name}` : 'Search responses'}
              autoComplete="off"
              aria-label="Search responses"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </label>
          {matches.length > 0 ? (
            <div ref={list} className="scrollbar-thin relative -me-1 flex min-h-0 flex-col gap-4 overflow-y-auto pe-1 pb-2">
              {byCollection(matches).map((s) => (
                <section key={s.slug} aria-labelledby={`pick-${s.slug}`} className="flex flex-col gap-0.5">
                  <h2 id={`pick-${s.slug}`} className="flex items-baseline justify-between px-2.5 pb-1 text-caption-1-semibold tracking-wide text-text-tertiary uppercase">
                    {s.name}
                    <span className="font-normal tabular-nums">{s.items.length}</span>
                  </h2>
                  {s.items.map((d) => {
                    const on = d === current;
                    return (
                      <Link
                        key={d.slug}
                        to={responseTo(d)}
                        preventScrollReset
                        onClick={reveal}
                        aria-current={on ? 'true' : undefined}
                        className={cn(
                          'truncate rounded-md px-2.5 py-1.5 text-body-2-medium outline-none transition-colors duration-150 ease focus-visible:inset-ring-2 focus-visible:inset-ring-border-focus-ring',
                          on ? 'bg-background-secondary-hover text-text-primary' : 'text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary',
                        )}
                      >
                        {d.title}
                      </Link>
                    );
                  })}
                </section>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-start gap-3 px-2.5 py-6">
              <p className="text-body-2-regular text-text-secondary">No response matches “{input.trim()}”.</p>
              <Button onClick={() => setInput('')} className="px-3">
                Clear search
              </Button>
            </div>
          )}
        </aside>
      </div>

      <Outlet />
    </PageShell>
  );
}
