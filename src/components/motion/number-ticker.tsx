import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/* Odometer-style number: every digit is a column that rolls to its new value. A rise rolls the digits forward
 * (8, 9, 0, 1), a fall rolls them back; every column lands at the same time. On first sight it counts in from zero. */

/** A column holds 0 to 9 then a second 0, so a roll past 9 reaches a real 0 before wrapping to the top. */
const CELLS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const ROW = 100 / CELLS.length;
/** Measured on the reference: 50 % of the roll at 150 ms, settled by about 730 ms. */
const DURATION = 730;
const easeOutCubic = (k: number) => 1 - (1 - k) ** 3;
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mod10 = (n: number) => ((n % 10) + 10) % 10;

/** Where each column's stack sits: `pos` rows down, any real number (it wraps every ten rows). */
const place = (el: HTMLElement | null, pos: number) => {
  if (el) el.style.transform = `translateY(-${mod10(pos) * ROW}%)`;
};

type Props = {
  value: number;
  /** Turns the value into the text shown, e.g. `$48,240` or `+12.4%`. Non-digit characters stay still. */
  format?: (value: number) => string;
  className?: string;
};

export function NumberTicker({ value, format = (n) => n.toLocaleString('en-US'), className }: Props) {
  const text = format(value);
  // Characters keyed from the right, so a units digit stays the units column when the number grows a digit.
  const chars = [...text].map((c, i, all) => ({ c, key: all.length - 1 - i, digit: c >= '0' && c <= '9' }));

  const root = useRef<HTMLSpanElement>(null);
  const stacks = useRef(new Map<number, HTMLSpanElement>());
  /** Each column's current position in rows, kept between rolls so an interrupted roll resumes from where it is. */
  const pos = useRef(new Map<number, number>());
  const prev = useRef<number | null>(null);
  const frame = useRef(0);
  const [seen, setSeen] = useState(false);

  // First sight: the columns start at zero and roll in once the number scrolls into view.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (reducedMotion()) return setSeen(true);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setSeen(true);
      io.disconnect();
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!seen) return;
    const digits = chars.filter((ch) => ch.digit);
    // Up or down by size, so "+9.8%" to "-0.4%" still rolls the digits back.
    const dir = prev.current === null || Math.abs(value) >= Math.abs(prev.current) ? 1 : -1;
    prev.current = value;
    const rolls = digits.map(({ c, key }) => {
      const from = pos.current.get(key) ?? 0;
      const to = Number(c);
      const steps = dir > 0 ? mod10(to - mod10(from)) : -mod10(mod10(from) - to);
      return { key, from, steps };
    });
    cancelAnimationFrame(frame.current);
    if (reducedMotion()) {
      for (const r of rolls) {
        pos.current.set(r.key, r.from + r.steps);
        place(stacks.current.get(r.key) ?? null, r.from + r.steps);
      }
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / DURATION);
      const e = easeOutCubic(k);
      for (const r of rolls) {
        const p = r.from + r.steps * e;
        pos.current.set(r.key, p);
        place(stacks.current.get(r.key) ?? null, p);
      }
      if (k < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
    // `text` carries every visible change of `value`.
  }, [text, seen]);

  return (
    <span ref={root} className={cn('relative inline-flex leading-[1.15] tabular-nums', className)}>
      <span className="sr-only" aria-live="polite">
        {text}
      </span>
      <span aria-hidden="true" className="flex">
        {chars.map(({ c, key, digit }) =>
          digit ? (
            <span key={`d${key}`} className="block h-[1.15em] overflow-hidden [mask-image:linear-gradient(transparent,#000_14%,#000_86%,transparent)]">
              <span
                ref={(el) => {
                  if (el) {
                    stacks.current.set(key, el);
                    place(el, pos.current.get(key) ?? 0);
                  } else stacks.current.delete(key);
                }}
                className="flex flex-col will-change-transform"
              >
                {CELLS.map((d, i) => (
                  <span key={i} className="block h-[1.15em] text-center">
                    {d}
                  </span>
                ))}
              </span>
            </span>
          ) : (
            <span key={`s${key}`} className="block">
              {c}
            </span>
          ),
        )}
      </span>
    </span>
  );
}
