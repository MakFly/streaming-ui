import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LiveArtifact } from './live-artifact';

/* The docs demo: one request in a thread, the agent answers with a document instead of a long message. The brief
 * streams six characters at a time; Replay starts over. */

const FILENAME = 'q3-retention-brief.md';

export const BRIEF = `# Q3 retention brief

## Summary

Retention held at **91%** of paying teams, up two points on Q2. The gain came almost entirely from teams that set up a second workspace in their first month.

## What moved

- Onboarding checklists cut time to first invite from 3.1 days to 1.4.
- Annual plans renewed at 96%; monthly plans at 84%.
- Seat contraction, not churn, was the main revenue loss: 38 teams dropped seats without leaving.

## Cohorts

| Cohort | Teams | 90-day retention |
| --- | --- | --- |
| April | 412 | 89% |
| May | 455 | 91% |
| June | 498 | 93% |

## Risks

> Seat contraction is concentrated in agencies, where projects end and seats follow.

Two of our ten largest accounts are on monthly plans and have cut seats twice this quarter.

## Next steps

1. Offer agencies a project-based seat pool before renewal.
2. Move the two large monthly accounts to an annual conversation in October.
3. Track second-workspace setup as a leading indicator on the weekly dashboard.
`;

function useStream(text: string, run: number) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(text.length);
      return;
    }
    setShown(0);
    let id: ReturnType<typeof setInterval> | undefined;
    // A beat before writing, as the tool call opens.
    const start = setTimeout(() => {
      id = setInterval(() => setShown((n) => Math.min(text.length, n + 6)), 28);
    }, 700);
    return () => {
      clearTimeout(start);
      clearInterval(id);
    };
  }, [text, run]);
  return { text: text.slice(0, shown), done: shown >= text.length, progress: shown / text.length };
}

export function LiveArtifactDemo() {
  const [run, setRun] = useState(0);
  const { text, done, progress } = useStream(BRIEF, run);
  return (
    <div className="relative flex w-full flex-col gap-4 rounded-3xl border border-border-component-detail-container p-4 pt-14 sm:p-6 sm:pt-14">
      <Button size="sm" className="absolute end-4 top-4" onClick={() => setRun((n) => n + 1)}>
        <Icon name="refresh-line" className="size-4" />
        Replay
      </Button>
      <p className="max-w-[80%] self-end rounded-[18px_18px_4px_18px] bg-background-tertiary-default px-3.5 py-2 text-body-regular text-text-primary">Turn the Q3 retention numbers into a one-page brief I can share with the team.</p>
      <div className="flex flex-col gap-2">
        <p className="text-body-regular text-text-primary">I'll write it as a document, so you can download it and pass it on.</p>
        <div className="flex items-center gap-2 text-caption-1-regular text-text-tertiary">
          <FileText className={cn('size-3.5', !done && 'animate-pulse')} strokeWidth={2} />
          <span>
            {done ? 'Wrote' : 'Writing'} <span className="font-mono text-text-secondary">{FILENAME}</span>
          </span>
        </div>
      </div>
      <LiveArtifact key={run} title="Q3 retention brief" filename={FILENAME} text={text} streaming={!done} progress={progress} />
    </div>
  );
}
