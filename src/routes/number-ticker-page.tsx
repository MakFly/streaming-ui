import { useEffect, useState } from 'react';
import { DocsPage, DocsPreview } from '@/components/docs/docs-page';
import { NumberTicker } from '@/components/motion/number-ticker';
import { CodeBlock } from '@/templates/kit/markdown';
import { NUMBER_TICKER, applyHead } from '@/seo/routes';
import { cn } from '@/lib/utils';

/* `/motions/number-ticker`: odometer-style numbers. A revenue card plays it: the total and the month-over-month
 * change both roll, and − / + move the total by a random step. */

const LAST_MONTH = 42_918;
const usd = (n: number) => `$${n.toLocaleString('en-US')}`;
const percent = (n: number) => `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(1)}%`;
/** A step between $1,500 and $5,000, so several columns move at once. */
const step = () => Math.round(1500 + Math.random() * 3500);

const USAGE = `import { NumberTicker } from '@/components/motion/number-ticker';

export function Revenue({ total }: { total: number }) {
  return (
    <NumberTicker
      value={total}
      format={(n) => \`$\${n.toLocaleString('en-US')}\`}
      className="text-[38px] font-semibold tracking-[-0.03em]"
    />
  );
}`;

function RevenueCard() {
  const [revenue, setRevenue] = useState(48_240);
  const change = Math.round((revenue / LAST_MONTH - 1) * 1000) / 10;
  const down = change < 0;
  const btn =
    'h-[30px] cursor-pointer rounded-[9px] bg-background-primary-default text-[15px] leading-none font-medium text-text-primary ring-1 ring-border-component-detail-container transition-colors duration-150 outline-none hover:bg-background-secondary-default focus-visible:ring-2 focus-visible:ring-border-focus-ring';
  return (
    <div className="w-[300px] max-w-full rounded-2xl border border-border-component-detail-container bg-background-primary-default px-5 pt-5 pb-4 shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <span className="text-body-2-medium text-text-primary">Revenue</span>
        <span className="text-body-2-regular text-text-tertiary">This month</span>
      </div>
      <div className="mt-2.5 text-[38px] leading-none font-semibold tracking-[-0.03em] text-text-primary">
        <NumberTicker value={revenue} format={usd} />
      </div>
      <div className="mt-3 flex items-center gap-2 text-[12.5px]">
        <span
          className={cn(
            'inline-flex h-[22px] items-center gap-1 rounded-full ps-[7px] pe-2 font-medium transition-colors duration-300',
            down ? 'bg-red-500/10 text-red-700 dark:text-red-400' : 'bg-green-500/10 text-green-700 dark:text-green-400',
          )}
        >
          <svg viewBox="0 0 10 10" className={cn('size-2.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]', down && 'rotate-180')} aria-hidden="true">
            <path d="M5 8.5V1.5M1.75 4.75 5 1.5l3.25 3.25" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <NumberTicker value={change} format={percent} />
        </span>
        <span className="text-text-tertiary">vs last month</span>
      </div>
      <div className="mt-[18px] grid grid-cols-2 gap-1.5 border-t border-separator-border pt-3.5">
        <button type="button" aria-label="Decrease revenue" className={btn} onClick={() => setRevenue((r) => Math.max(0, r - step()))}>
          −
        </button>
        <button type="button" aria-label="Increase revenue" className={btn} onClick={() => setRevenue((r) => r + step())}>
          +
        </button>
      </div>
    </div>
  );
}

export function NumberTickerPage() {
  useEffect(() => {
    applyHead(NUMBER_TICKER);
  }, []);

  return (
    <DocsPage
      title="Number Ticker"
      description="Odometer-style numbers: every digit rolls to its new value, and the number counts in from zero when it scrolls into view."
      sections={[
        {
          id: 'preview',
          title: 'Preview',
          lead: 'Press − or +: the total and the change both roll. A rise rolls the digits forward, a fall rolls them back.',
          children: (
            <DocsPreview className="min-h-[460px] bg-background-secondary-default">
              <RevenueCard />
            </DocsPreview>
          ),
        },
        {
          id: 'usage',
          title: 'Usage',
          lead: (
            <>
              <code className="rounded-sm bg-background-tertiary-default px-1 py-0.5 font-mono text-[13px] text-text-primary">format</code> turns the value into the
              text shown. Its digits roll, every other character stays still. With reduced motion the number changes without rolling.
            </>
          ),
          children: <CodeBlock lang="tsx" title="revenue.tsx" code={USAGE} />,
        },
      ]}
    />
  );
}
