import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/icon';
import { Logo } from '@/components/logo';
import { PalettePicker } from '@/components/palette-picker';
import { useTheme } from '@/providers/theme-provider';
import { paths } from '@/lib/paths';
import { cn } from '@/lib/utils';

// `active` marks the section the current page belongs to (gallery and single demos are both "Responses").
// The component pages have their own sidebar (the docs layout): the bar only points at the library.
const NAV: { label: string; to: string; active?: (p: string) => boolean }[] = [
  { label: 'Components', to: paths.components() },
  { label: 'Responses', to: paths.gallery(), active: (p) => p.startsWith('/responses') || p.startsWith('/demo/') },
  { label: 'Templates', to: paths.templates(), active: (p) => p.startsWith('/templates') },
  { label: 'Playground', to: paths.playground() },
];

// The palette pulls in the whole response registry: load it on first use (or hover), never with the page.
const loadPalette = () => import('@/components/command-palette');
const CommandPalette = lazy(loadPalette);

/** Site navbar on every page: logo, section links, search palette (⌘K), theme toggle and the main CTA. */
export function SiteNav() {
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const [search, setSearch] = useState(false);
  // Stays mounted after the first open so the close animation can play.
  const [paletteUsed, setPaletteUsed] = useState(false);
  const openSearch = () => {
    setPaletteUsed(true);
    setSearch(true);
  };

  // ⌘K / Ctrl+K toggles the palette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteUsed(true);
        setSearch((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    // No bottom border: the solid bar is enough to separate it from the page.
    <header className="sticky top-0 z-40 bg-background-full">
      <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center gap-8 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-8">
          <Link to="/" className="flex shrink-0 items-center gap-[7px] rounded-md p-1 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring" aria-label="Streaming UI home">
            <Logo className="size-[22px] rounded-md [&_svg]:size-3" />
            <span className="text-[15px] font-medium tracking-[-0.01em] text-text-primary">Streaming UI</span>
          </Link>
          {/* Below lg the links do not fit beside the tools: tablets and phones reach every page through the search palette. */}
          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {NAV.map((n) => {
              const on = n.active?.(pathname) ?? false;
              return (
                <Link
                  key={n.label}
                  to={n.to}
                  aria-current={on ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-8 items-center rounded-full px-[11px] text-body-2-medium whitespace-nowrap transition-colors duration-200 outline-none hover:bg-background-secondary-default hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                    on ? 'text-text-primary' : 'text-text-secondary',
                  )}
                >
                  {n.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="ms-auto flex items-center gap-2">
          <button
            type="button"
            onClick={openSearch}
            onPointerEnter={() => void loadPalette()}
            onFocus={() => void loadPalette()}
            aria-haspopup="dialog"
            className="hidden h-7 w-[160px] cursor-pointer items-center gap-2 rounded-full bg-background-secondary-default ps-2.5 pe-1 text-body-2-regular text-text-tertiary transition-colors outline-none hover:text-text-secondary focus-visible:ring-2 focus-visible:ring-border-focus-ring xl:flex"
          >
            <Icon name="search-line" className="size-3.5" />
            Search
            <kbd className="ms-auto rounded-full bg-background-primary-default px-1.5 font-sans text-caption-2-medium text-text-secondary">⌘K</kbd>
          </button>
          <button
            type="button"
            onClick={openSearch}
            aria-label="Search"
            aria-haspopup="dialog"
            className="grid size-7 cursor-pointer place-items-center rounded-full bg-background-secondary-default text-foreground-icon-secondary transition-colors outline-none hover:bg-background-tertiary-default focus-visible:ring-2 focus-visible:ring-border-focus-ring xl:hidden"
          >
            <Icon name="search-line" className="size-4" />
          </button>
          <PalettePicker className="size-7 rounded-full bg-background-secondary-default" />
          {/* Light / dark as a two-button switch: the active side is the raised white pill. */}
          <div className="flex h-7 items-center gap-0.5 rounded-full bg-background-secondary-default p-0.5" role="group" aria-label="Theme">
            {(['light', 'dark'] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={theme === t}
                aria-label={t === 'light' ? 'Light theme' : 'Dark theme'}
                onClick={() => theme !== t && toggleTheme()}
                className={cn(
                  'grid size-6 cursor-pointer place-items-center rounded-full transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                  theme === t ? 'bg-background-primary-default text-text-primary shadow-xs ring-1 ring-border-component-detail-container' : 'text-text-tertiary hover:text-text-primary',
                )}
              >
                <Icon name={t === 'light' ? 'sun-line' : 'moon-line'} className="size-3.5" />
              </button>
            ))}
          </div>
          <a
            href="https://github.com/MakFly/streaming-ui"
            className="hidden h-7 items-center gap-1.5 rounded-full bg-background-secondary-default ps-2 pe-2.5 text-body-2-medium text-text-primary transition-colors outline-none hover:bg-background-tertiary-default focus-visible:ring-2 focus-visible:ring-border-focus-ring sm:inline-flex"
          >
            <svg viewBox="0 0 16 16" className="size-3.5" fill="currentColor" aria-hidden="true">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
            GitHub
          </a>
          {/* Phones keep the search palette (every page is in it) instead of this CTA: both do not fit beside the logo. */}
          <Button asChild variant="primary" className="h-7 rounded-full px-[10.5px] text-body-2-medium shadow-xs max-sm:hidden">
            <Link to={paths.gallery()}>Browse responses</Link>
          </Button>
        </div>
      </div>
      {paletteUsed && (
        <Suspense fallback={null}>
          <CommandPalette open={search} onOpenChange={setSearch} />
        </Suspense>
      )}
    </header>
  );
}
