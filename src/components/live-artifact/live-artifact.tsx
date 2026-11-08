import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CodeBlock, Markdown, parseMarkdown } from '@/templates/kit/markdown';

/* A document the agent writes for the reader to keep: it streams onto a sheet, its outline fills in as each heading
 * arrives (the current section pulses), the Source tab shows the raw Markdown, and once the stream ends the file
 * downloads for real. While it streams the sheet follows the end, unless the reader has scrolled up to read. */

export type LiveArtifactLabels = {
  writing: string;
  ready: string;
  preview: string;
  source: string;
  outline: string;
  copy: string;
  copied: string;
  copyFailed: string;
  download: string;
  words: (n: number) => string;
  minutes: (n: number) => string;
  sections: (n: number) => string;
};

const LABELS: LiveArtifactLabels = {
  writing: 'Writing',
  ready: 'Ready',
  preview: 'Preview',
  source: 'Source',
  outline: 'Outline',
  copy: 'Copy',
  copied: 'Copied',
  copyFailed: 'Copy failed',
  download: 'Download',
  words: (n) => `${n.toLocaleString('en-US')} word${n === 1 ? '' : 's'}`,
  minutes: (n) => `${n} min read`,
  sections: (n) => `${n} section${n === 1 ? '' : 's'}`,
};

/** Within this distance of the end, the sheet keeps following the stream. */
const PIN_PX = 48;

const countWords = (text: string) => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

function save(text: string, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  // Revoked on the next task: the click has started the download by then.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function LiveArtifact({
  title,
  filename,
  text,
  streaming = false,
  progress,
  mime = 'text/markdown',
  labels,
  className,
}: {
  title: string;
  filename: string;
  /** The Markdown received so far. */
  text: string;
  streaming?: boolean;
  /** 0 to 1 when the length is known; otherwise the bar pulses while streaming. */
  progress?: number;
  /** Type of the downloaded file. */
  mime?: string;
  labels?: Partial<LiveArtifactLabels>;
  className?: string;
}) {
  const l = { ...LABELS, ...labels };
  const [tab, setTab] = useState<'preview' | 'source'>('preview');
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle');
  const sheet = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const headings = useMemo(() => parseMarkdown(text).flatMap((b) => (b.t === 'h' && b.level > 1 ? [b.text] : [])), [text]);
  const words = countWords(text);

  // Follow the end of the stream while the reader is there.
  useLayoutEffect(() => {
    const el = sheet.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [text, tab]);

  // A new stream starts pinned again.
  useEffect(() => {
    if (streaming) pinned.current = true;
  }, [streaming]);

  useEffect(() => {
    if (copy === 'idle') return;
    const id = setTimeout(() => setCopy('idle'), 1600);
    return () => clearTimeout(id);
  }, [copy]);

  const onCopy = () => {
    navigator.clipboard.writeText(text).then(
      () => setCopy('copied'),
      () => setCopy('failed'),
    );
  };

  const button = 'flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-caption-1-medium text-text-secondary transition-colors outline-none hover:bg-background-secondary-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:pointer-events-none disabled:opacity-40';

  return (
    <section aria-label={title} aria-busy={streaming} className={cn('flex w-full flex-col overflow-hidden rounded-2xl border border-border-component-detail-container bg-background-primary-default', className)}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3.5 pb-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-background-tertiary-default">
          <FileText className="size-[18px] text-foreground-icon-secondary" strokeWidth={1.8} />
        </span>
        {/* min-w: on a narrow card the actions wrap below instead of squeezing the title to nothing. */}
        <div className="min-w-[180px] flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-body-medium text-text-primary">{title}</h3>
            <span className={cn('flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-caption-2-medium', streaming ? 'bg-background-tertiary-default text-text-secondary' : 'bg-[color-mix(in_oklab,#3ecf8e_16%,transparent)] text-[#1f9d63] dark:text-[#3ecf8e]')}>
              {streaming ? <span className="size-1.5 animate-pulse rounded-full bg-current" /> : <Check className="size-3" strokeWidth={2.6} />}
              {streaming ? l.writing : l.ready}
            </span>
          </div>
          <p className="truncate font-mono text-caption-1-regular text-text-tertiary">
            {filename} · {l.words(words)}
          </p>
        </div>
        <div className="flex items-center gap-1 max-sm:w-full">
          <div role="tablist" aria-label={title} className="me-1 flex rounded-lg bg-background-tertiary-default p-0.5">
            {(['preview', 'source'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={cn('h-7 rounded-md px-2.5 text-caption-1-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring', tab === t ? 'bg-background-primary-default text-text-primary shadow-xs' : 'text-text-tertiary hover:text-text-primary')}
              >
                {l[t]}
              </button>
            ))}
          </div>
          <button type="button" onClick={onCopy} disabled={!text} className={button} aria-live="polite">
            {copy === 'copied' ? <Check className="size-3.5" strokeWidth={2.4} /> : <Copy className="size-3.5" strokeWidth={2} />}
            <span className="max-sm:sr-only">{copy === 'copied' ? l.copied : copy === 'failed' ? l.copyFailed : l.copy}</span>
          </button>
          {/* Only a finished file downloads: half a report saved to disk looks like a whole one. */}
          <button type="button" onClick={() => save(text, filename, mime)} disabled={streaming || !text} className={button}>
            <Download className="size-3.5" strokeWidth={2} />
            <span className="max-sm:sr-only">{l.download}</span>
          </button>
        </div>
      </header>

      <div className="relative h-0.5 bg-separator-border" aria-hidden="true">
        {streaming && (progress === undefined ? <span className="absolute inset-0 animate-pulse bg-text-tertiary" /> : <span className="absolute inset-y-0 start-0 bg-text-primary transition-[width] duration-200" style={{ width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` }} />)}
      </div>

      <div className="grid bg-background-secondary-default md:grid-cols-[180px_minmax(0,1fr)]">
        <nav aria-label={l.outline} className="border-b border-separator-border px-4 py-3 md:border-e md:border-b-0">
          <p className="mb-2 text-caption-2-medium tracking-wide text-text-tertiary uppercase">{l.outline}</p>
          <ol className="flex flex-col gap-1.5 max-md:flex-row max-md:flex-wrap max-md:gap-x-3">
            {headings.map((h, i) => {
              const current = streaming && i === headings.length - 1;
              return (
                <li key={i} className={cn('tpl-stream-in flex items-start gap-2 text-caption-1-regular', current ? 'text-text-primary' : 'text-text-secondary')}>
                  <span className="mt-[3px] grid size-2.5 shrink-0 place-items-center">
                    {current ? <span className="size-1.5 animate-pulse rounded-full bg-text-primary" /> : <Check className="size-2.5 text-text-tertiary" strokeWidth={3} />}
                  </span>
                  <span className="line-clamp-2">{h}</span>
                </li>
              );
            })}
          </ol>
        </nav>
        <div
          ref={sheet}
          onScroll={(e) => {
            const el = e.currentTarget;
            pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < PIN_PX;
          }}
          className="scrollbar-thin h-[420px] overflow-y-auto p-3 sm:p-5"
        >
          {tab === 'preview' ? (
            <article className="mx-auto min-h-full max-w-[620px] rounded-xl bg-background-primary-default px-6 py-7 shadow-xs sm:px-10 sm:py-9">
              <Markdown text={text} streaming={streaming} />
            </article>
          ) : (
            <CodeBlock lang="markdown" code={text} caret={streaming} title={filename} />
          )}
        </div>
      </div>

      <footer className="flex items-center justify-between gap-3 border-t border-separator-border px-4 py-2 text-caption-1-regular text-text-tertiary">
        <span>{l.minutes(Math.max(1, Math.round(words / 220)))}</span>
        <span className="tabular-nums">{l.sections(headings.length)}</span>
      </footer>
    </section>
  );
}
