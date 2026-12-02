import { useCallback, useEffect, useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { CalendarDays, ChartColumn, CircleAlert, Database, Download, Hash, NotebookPen, Plus, Table2, Type, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { copyOf, defineCopy, getLocale, intlLocale, useCopy } from './kit/i18n';
import { useChatEngine, type ChatScriptApi, type Part } from './kit/engine';
import { CodeBlock } from './kit/markdown';
import { AssistantMessage, Badge, Canvas, ChatSurface, Composer, Drawer, Frame, FrameFooter, FrameHeader, FramePanel, HeaderButton, IconButton, Suggestions, Surface, HeaderTools, UserMessage, Welcome, textOf, PendingReply } from './kit/parts';

/* Data Analyst: ask a question about a dataset. Each answer is a "framed receipt": the SQL streams
 * into a code panel, the query runs, and each row lands as a bar under a stat header (the dense data grid is
 * one click away); the takeaways stream underneath as a normal assistant turn. Each starter question has
 * its own query and result, and the customer-segment one fails first, then fixes itself with a join. */

const COLUMNS: [string, 'num' | 'text' | 'date'][] = [
  ['order_id', 'num'],
  ['customer_id', 'num'],
  ['created_at', 'date'],
  ['region', 'text'],
  ['plan', 'text'],
  ['revenue', 'num'],
  ['seats', 'num'],
];

/* The data is January to November 2026 (the full months so far): every query bounds the same period. */
const salesSql = (dim: string) => `SELECT ${dim},
       SUM(revenue)           AS revenue,
       COUNT(*)               AS orders,
       ROUND(AVG(revenue), 2) AS avg_order
FROM orders
WHERE created_at >= DATE '2026-01-01'
  AND created_at <  DATE '2026-12-01'
GROUP BY ${dim}
ORDER BY revenue DESC;`;

const MONTH_SQL = `SELECT date_trunc('month', created_at) AS month,
       SUM(revenue)           AS revenue,
       COUNT(*)               AS orders,
       ROUND(AVG(revenue), 2) AS avg_order
FROM orders
WHERE created_at >= DATE '2026-01-01'
  AND created_at <  DATE '2026-12-01'
GROUP BY month
ORDER BY month;`;

const GROWTH_SQL = `WITH ytd AS (
  SELECT region,
         SUM(revenue) FILTER (WHERE created_at >= DATE '2026-01-01') AS this_year,
         SUM(revenue) FILTER (WHERE created_at <  DATE '2025-12-01') AS last_year
  FROM orders
  WHERE (created_at >= DATE '2025-01-01' AND created_at < DATE '2025-12-01')
     OR (created_at >= DATE '2026-01-01' AND created_at < DATE '2026-12-01')
  GROUP BY region
)
SELECT region, this_year, last_year,
       ROUND((this_year - last_year)::numeric / last_year, 3) AS growth
FROM ytd
ORDER BY growth DESC;`;

const SEGMENT_SQL_WRONG = `SELECT segment,
       SUM(revenue) AS revenue,
       COUNT(*)     AS orders
FROM orders
WHERE created_at >= DATE '2026-01-01'
  AND created_at <  DATE '2026-12-01'
GROUP BY segment
ORDER BY revenue DESC;`;

const SEGMENT_ERROR = `ERROR:  column "segment" does not exist
LINE 1: SELECT segment,
               ^`;

const SEGMENT_SQL = `SELECT c.segment,
       SUM(o.revenue)           AS revenue,
       COUNT(*)                 AS orders,
       ROUND(AVG(o.revenue), 2) AS avg_order
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
WHERE o.created_at >= DATE '2026-01-01'
  AND o.created_at <  DATE '2026-12-01'
GROUP BY c.segment
ORDER BY revenue DESC;`;

/* One year-to-date dataset seen five ways: every breakdown sums to the same revenue and order count. */
const REGION_SALES: [number, number][] = [
  [482_300, 9_412],
  [391_850, 8_133],
  [266_400, 6_027],
  [118_900, 3_311],
  [64_200, 1_874],
];
const REGION_CODES = ['NA', 'EU', 'APAC', 'LATAM', 'MEA'];
/** Same period last year, per region. */
const REGION_LAST = [448_700, 326_500, 188_700, 91_800, 62_300];
const PLAN_SALES: [string, number, number][] = [
  ['Business', 612_400, 7_820],
  ['Pro', 488_150, 14_207],
  ['Team', 223_100, 6_730],
];
/** January to November: the full months so far. */
const MONTH_SALES: [number, number][] = [
  [94_900, 2_180],
  [97_600, 2_230],
  [107_300, 2_410],
  [110_800, 2_460],
  [116_400, 2_560],
  [119_700, 2_610],
  [122_100, 2_640],
  [126_600, 2_700],
  [134_000, 2_830],
  [144_300, 3_010],
  [149_950, 3_127],
];
const SEGMENT_SALES: [number, number][] = [
  [571_300, 4_120],
  [418_900, 8_960],
  [333_450, 15_677],
];
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const TOTAL = sum(REGION_SALES.map((r) => r[0]));
const LAST_TOTAL = sum(REGION_LAST);

const COPY = defineCopy({
  en: {
    regions: ['North America', 'Europe', 'Asia Pacific', 'Latin America', 'Middle East & Africa'],
    segments: ['Enterprise', 'Mid-market', 'SMB'],
    introPrompt: 'Which regions drove revenue this year?',
    thinking: 'Thinking',
    steps: {
      regions: ['orders has revenue, region and created_at', 'Group by region since January, sort by revenue'],
      plans: ['orders has plan and revenue', 'Group by plan since January, sort by revenue'],
      monthly: ['created_at gives the month', 'Sum each full month since January, oldest first'],
      growth: ['Compare this year to date with the same period last year', 'Growth per region, fastest first'],
      segments: ['Revenue and orders per customer segment', 'Since January, sort by revenue'],
    },
    fixSteps: ['segment is a column of customers, not orders', 'Join customers on customer_id and run it again'],
    insights: {
      regions: `**North America leads with $482K (36%)**, but Europe is close behind at $392K with almost the same order count.

- Average order value falls steadily from NA ($51) to MEA ($34).
- Asia Pacific has the third-largest volume (6K orders) at a lower ticket, a good upsell target.
- The top two regions make up **66%** of revenue.`,
      plans: `**Business** brings in the most revenue from far fewer orders: its average order is more than twice Pro's. Pro wins on volume with 14K orders.`,
      monthly: `**Revenue grew every month this year**, from $95K in January to $150K in November (+58%).

- The average order rose too, from $43.53 to $47.95.
- March brought the biggest jump (+9.9%), then October (+7.7%).
- November is the best month so far, 3.9% above October.`,
      growth: `**Asia Pacific is growing fastest: +41.2%** on the same period last year, from $189K to $266K.

- Latin America follows at +29.5%, then Europe at +20.0%.
- North America, the largest region, grows only +7.5%.
- Middle East & Africa is nearly flat at +3.0%. Overall revenue is up **18.4%**.`,
      segments: `**Enterprise brings 43% of revenue from 14% of orders**, at $138.67 per order.

- SMB places more than half the orders (15.7K) at $21.27 each.
- Mid-market sits in between: 32% of revenue at $46.75 per order.`,
    },
    writingSql: 'Writing SQL…',
    running: 'Running…',
    failed: 'Query failed',
    rowsCount: (n: number) => `${n} rows`,
    table: 'Table',
    chart: 'Chart',
    resultView: 'Result view',
    rowsOf: (n: number, total: number) => `${n} of ${total} rows`,
    openNotebook: 'Open in notebook',
    exportCsv: 'Export CSV',
    totalYtd: 'Total revenue · year to date',
    vsLastYear: 'vs same period last year',
    monthRevenue: (m: string) => `Revenue · ${m}`,
    vsPrevMonth: 'vs previous month',
    fastest: (region: string) => `Fastest growth · ${region}`,
    datasets: 'Datasets',
    addDataset: 'Add dataset',
    showSchema: 'Show datasets and columns',
    closeSchema: 'Close datasets',
    datasetRows: ['48.2K rows', '9.4K rows', '1.1K rows'],
    columnsOf: 'orders · columns',
    typeNames: { num: 'numeric', date: 'date', text: 'text' },
    readOnly: 'analytics-prod · read-only',
    period: 'Year to date',
    starters: ['Break it down by plan', 'Show the monthly trend', 'Which region is growing fastest?', 'Revenue by customer segment'],
    connected: 'Connected',
    newNotebook: 'New notebook',
    welcomeTitle: 'Ask your data anything',
    welcomeSubtitle: 'Questions become SQL, tables and charts on the orders dataset.',
    placeholder: 'Ask a question about your data',
  },
  fr: {
    regions: ['Amérique du Nord', 'Europe', 'Asie-Pacifique', 'Amérique latine', 'Moyen-Orient et Afrique'],
    segments: ['Grands comptes', 'ETI', 'PME'],
    introPrompt: "Quelles régions ont tiré le chiffre d'affaires cette année ?",
    thinking: 'Réflexion',
    steps: {
      regions: ['orders contient revenue, region et created_at', 'Regrouper par region depuis janvier, trier par revenue'],
      plans: ['orders contient plan et revenue', 'Regrouper par plan depuis janvier, trier par revenue'],
      monthly: ['created_at donne le mois', 'Additionner chaque mois complet depuis janvier, du plus ancien au plus récent'],
      growth: ["Comparer l'année en cours avec la même période l'an dernier", 'Croissance par région, la plus forte en premier'],
      segments: ["Chiffre d'affaires et commandes par segment client", 'Depuis janvier, trier par revenue'],
    },
    fixSteps: ['segment est une colonne de customers, pas de orders', 'Joindre customers sur customer_id et relancer'],
    insights: {
      regions: `**L'Amérique du Nord est en tête avec 482 k$ (36 %)**, mais l'Europe la suit de près avec 392 k$ pour presque le même nombre de commandes.

- Le panier moyen baisse régulièrement, de l'Amérique du Nord (51 $) au Moyen-Orient et Afrique (34 $).
- L'Asie-Pacifique a le troisième plus gros volume (6 k commandes) avec un panier plus bas : une bonne cible pour la montée en gamme.
- Les deux premières régions représentent **66 %** du chiffre d'affaires.`,
      plans: `**Business** rapporte le plus de chiffre d'affaires avec bien moins de commandes : son panier moyen fait plus du double de celui de Pro. Pro gagne en volume avec 14 k commandes.`,
      monthly: `**Le chiffre d'affaires a progressé chaque mois cette année**, de 95 k$ en janvier à 150 k$ en novembre (+58 %).

- Le panier moyen a suivi, de 43,53 $ à 47,95 $.
- Mars a connu le plus fort bond (+9,9 %), puis octobre (+7,7 %).
- Novembre est le meilleur mois à ce jour, 3,9 % au-dessus d'octobre.`,
      growth: `**L'Asie-Pacifique croît le plus vite : +41,2 %** sur la même période l'an dernier, de 189 k$ à 266 k$.

- L'Amérique latine suit avec +29,5 %, puis l'Europe avec +20,0 %.
- L'Amérique du Nord, la plus grosse région, ne progresse que de 7,5 %.
- Le Moyen-Orient et Afrique est presque stable à +3,0 %. Au total, le chiffre d'affaires progresse de **18,4 %**.`,
      segments: `**Les grands comptes apportent 43 % du chiffre d'affaires avec 14 % des commandes**, à 138,67 $ par commande.

- Les PME passent plus de la moitié des commandes (15,7 k) à 21,27 $ chacune.
- Les ETI se situent entre les deux : 32 % du chiffre d'affaires à 46,75 $ par commande.`,
    },
    writingSql: 'Rédaction du SQL…',
    running: 'Exécution…',
    failed: 'Échec de la requête',
    rowsCount: (n: number) => `${n} lignes`,
    table: 'Tableau',
    chart: 'Graphique',
    resultView: 'Affichage du résultat',
    rowsOf: (n: number, total: number) => `${n} lignes sur ${total}`,
    openNotebook: 'Ouvrir dans un notebook',
    exportCsv: 'Exporter en CSV',
    totalYtd: "Chiffre d'affaires · depuis janvier",
    vsLastYear: 'vs même période N-1',
    monthRevenue: (m: string) => `Chiffre d'affaires · ${m}`,
    vsPrevMonth: 'vs mois précédent',
    fastest: (region: string) => `Plus forte croissance · ${region}`,
    datasets: 'Jeux de données',
    addDataset: 'Ajouter un jeu de données',
    showSchema: 'Afficher les jeux de données et les colonnes',
    closeSchema: 'Fermer les jeux de données',
    datasetRows: ['48,2 k lignes', '9,4 k lignes', '1,1 k lignes'],
    columnsOf: 'orders · colonnes',
    typeNames: { num: 'numérique', date: 'date', text: 'texte' },
    readOnly: 'analytics-prod · lecture seule',
    period: 'Depuis janvier',
    starters: ['Détailler par formule', 'Montrer la tendance mensuelle', 'Quelle région croît le plus vite ?', "Chiffre d'affaires par segment client"],
    connected: 'Connecté',
    newNotebook: 'Nouveau notebook',
    welcomeTitle: 'Posez toutes vos questions à vos données',
    welcomeSubtitle: 'Vos questions deviennent du SQL, des tableaux et des graphiques sur le jeu de données orders.',
    placeholder: 'Posez une question sur vos données',
  },
});

/* Money stays in dollars; the separators and the symbol position follow the locale. */
const fmt = (n: number, digits = 0) => n.toLocaleString(intlLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
const usd = (s: string) => (getLocale() === 'fr' ? `${s} $` : `$${s}`);
const money = (n: number) => usd(fmt(n));
const compact = (n: number) => (n >= 1e6 ? (getLocale() === 'fr' ? `${fmt(n / 1e6, 2)} M$` : `$${fmt(n / 1e6, 2)}M`) : getLocale() === 'fr' ? `${Math.round(n / 1000)} k$` : `$${Math.round(n / 1000)}K`);
const pct = (x: number) => new Intl.NumberFormat(intlLocale(), { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(x);
const monthName = (i: number, month: 'long' | 'short') => {
  const s = new Date(2026, i, 1).toLocaleString(intlLocale(), { month });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** How a numeric column reads: whole dollars, a count, dollars and cents, or a signed percentage. */
type Fmt = 'money' | 'int' | 'avg' | 'pct';
const cell = (n: number, f: Fmt) => (f === 'money' ? money(n) : f === 'avg' ? usd(fmt(n, 2)) : f === 'pct' ? pct(n) : fmt(n));
/** The value printed over a bar: short money, a count or a percentage. */
const barLabel = (n: number, f: Fmt) => (f === 'pct' ? pct(n) : f === 'int' ? fmt(n) : compact(n));

type Row = { label: string; short?: string; values: number[] };
type Stat = { label: string; value: string; delta?: string; vs?: string };
type Query = { name: string; dim: string; sql: string; cols: [string, Fmt][]; chart: number; share: boolean; ms: number; stat: Stat; rows: Row[] };
type Receipt = Omit<Query, 'rows'> & { count: number; total: number; shown: number; status: 'writing' | 'running' | 'done' | 'error'; error?: string; rows: Row[] };
type ScenarioId = 'regions' | 'plans' | 'monthly' | 'growth' | 'segments';

const SALES_COLS: [string, Fmt][] = [
  ['revenue', 'money'],
  ['orders', 'int'],
  ['avg_order', 'avg'],
];
const sales = (label: string, revenue: number, orders: number, short?: string): Row => ({ label, short, values: [revenue, orders, Math.round((revenue / orders) * 100) / 100] });
const ytdStat = (): Stat => {
  const t = copyOf(COPY);
  return { label: t.totalYtd, value: compact(TOTAL), delta: pct(TOTAL / LAST_TOTAL - 1), vs: t.vsLastYear };
};

/** The query each scenario runs, built in the locale of the moment like the rest of the script. */
function queryFor(id: ScenarioId): Query {
  const t = copyOf(COPY);
  const salesQuery = (dim: string, name: string, rows: Row[], ms: number): Query => ({ name, dim, sql: salesSql(dim), cols: SALES_COLS, chart: 0, share: true, ms, stat: ytdStat(), rows });
  switch (id) {
    case 'regions':
      return salesQuery('region', 'revenue_by_region.sql', t.regions.map((r, i) => sales(r, ...REGION_SALES[i], REGION_CODES[i])), 184);
    case 'plans':
      return salesQuery('plan', 'revenue_by_plan.sql', PLAN_SALES.map(([p, rev, n]) => sales(p, rev, n)), 142);
    case 'segments':
      return { ...salesQuery('segment', 'revenue_by_segment.sql', t.segments.map((s, i) => sales(s, ...SEGMENT_SALES[i])), 236), sql: SEGMENT_SQL };
    case 'monthly': {
      const [prev, last] = MONTH_SALES.slice(-2);
      return {
        name: 'monthly_revenue.sql',
        dim: 'month',
        sql: MONTH_SQL,
        cols: SALES_COLS,
        chart: 0,
        share: false,
        ms: 211,
        stat: { label: t.monthRevenue(monthName(MONTH_SALES.length - 1, 'long')), value: compact(last[0]), delta: pct(last[0] / prev[0] - 1), vs: t.vsPrevMonth },
        rows: MONTH_SALES.map(([rev, n], i) => sales(monthName(i, 'long'), rev, n, monthName(i, 'short'))),
      };
    }
    case 'growth': {
      const rows = t.regions
        .map((r, i): Row => ({ label: r, short: REGION_CODES[i], values: [REGION_SALES[i][0], REGION_LAST[i], REGION_SALES[i][0] / REGION_LAST[i] - 1] }))
        .sort((a, b) => b.values[2] - a.values[2]);
      return {
        name: 'region_growth.sql',
        dim: 'region',
        sql: GROWTH_SQL,
        cols: [
          ['this_year', 'money'],
          ['last_year', 'money'],
          ['growth', 'pct'],
        ],
        chart: 2,
        share: false,
        ms: 268,
        stat: { label: t.fastest(rows[0].label), value: pct(rows[0].values[2]) },
        rows,
      };
    }
  }
}

/** A free question goes to the closest scripted one; anything else gets the region overview. */
function scenarioOf(text: string): ScenarioId {
  const s = text.toLowerCase();
  if (/segment|customer|client/.test(s)) return 'segments';
  if (/grow|croî|croit|croissance|fastest|vite/.test(s)) return 'growth';
  if (/month|mensuel|trend|tendance/.test(s)) return 'monthly';
  if (/plan|formule|tier/.test(s)) return 'plans';
  return 'regions';
}

type Writer = ReturnType<ChatScriptApi['assistant']>;

/** Streams one query into its receipt and runs it: each row lands as a bar that grows. Returns false on a failed run. */
async function runQuery(api: ChatScriptApi, a: Writer, q: Query, error?: string) {
  const { rows, ...rest } = q;
  const set = a.custom('receipt', { ...rest, count: rows.length, total: sum(rows.map((row) => row.values[q.chart])), shown: 0, status: 'writing', rows: [] } satisfies Receipt);
  for (let i = 0; i <= q.sql.length; i += 4) {
    set({ shown: i });
    await api.sleep(18);
  }
  set({ shown: q.sql.length, status: 'running' });
  await api.sleep(error ? 700 : 1100);
  if (error) {
    set({ status: 'error', error });
    return false;
  }
  set({ status: 'done' });
  for (let i = 1; i <= rows.length; i++) {
    set({ rows: rows.slice(0, i) });
    await api.sleep(rows.length > 6 ? 90 : 150);
  }
  // Let the last bar finish growing before the takeaways start.
  await api.sleep(700);
  return true;
}

async function analyse(api: ChatScriptApi, id: ScenarioId) {
  const t = copyOf(COPY);
  const a = api.assistant();
  await a.think(t.thinking, t.steps[id], 550);
  if (id === 'segments') {
    // The first try guesses the column on the wrong table; the error sends it to the join.
    await runQuery(api, a, { ...queryFor(id), name: 'revenue_by_segment.sql', sql: SEGMENT_SQL_WRONG, cols: SALES_COLS.slice(0, 2) }, SEGMENT_ERROR);
    await a.think(t.thinking, t.fixSteps, 550);
  }
  await runQuery(api, a, queryFor(id));
  await a.stream(t.insights[id], 26);
  a.done();
}

async function intro(api: ChatScriptApi) {
  const t = copyOf(COPY);
  await api.sleep(500);
  await api.user(t.introPrompt);
  await analyse(api, 'regions');
}

async function reply(api: ChatScriptApi, text: string) {
  await analyse(api, scenarioOf(text));
}

/** Data grid, dense: muted header, hairline rows, numeric columns right-aligned, an inline share bar.
 * The label column stays pinned while the numbers scroll on narrow screens. */
function DataGrid({ r }: { r: Receipt }) {
  const max = Math.max(...r.rows.map((row) => row.values[r.chart]), 1);
  const heads = [r.dim, ...r.cols.flatMap(([c], i) => (r.share && i === r.chart ? [c, 'share'] : [c]))];
  const line = (i: number) => i < r.rows.length - 1 && 'border-b border-separator-border';
  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[480px] border-separate border-spacing-0 text-body-2-regular whitespace-nowrap">
        <thead>
          <tr className="text-caption-1-medium text-text-secondary">
            {heads.map((h, i) => (
              <th key={h} className={cn('h-8 border-b border-separator-border bg-background-secondary-default px-3 font-mono font-medium', i === 0 ? 'sticky start-0 z-10 text-start' : 'text-end', h === 'share' && 'w-[120px]')}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {r.rows.map((row, i) => (
            <tr key={row.label} className="sui-row group/row">
              <td className={cn('sticky start-0 z-10 bg-background-primary-default px-3 py-1.5 text-text-primary transition-colors group-hover/row:bg-background-secondary-default', line(i))}>{row.label}</td>
              {r.cols.map(([c, f], j) => {
                const v = row.values[j];
                const share = r.share && j === r.chart && (
                  <td key={`${c}-share`} className={cn('px-3 py-1.5 transition-colors group-hover/row:bg-background-secondary-default', line(i))}>
                    <span className="flex items-center justify-end gap-2">
                      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-background-tertiary-default">
                        <span className="block h-full rounded-full bg-accent-500" style={{ width: `${(v / max) * 100}%` }} />
                      </span>
                      <span className="w-9 text-end text-caption-1-regular text-text-secondary tabular-nums">{Math.round((v / r.total) * 100)}%</span>
                    </span>
                  </td>
                );
                return [
                  <td key={c} className={cn('px-3 py-1.5 text-end tabular-nums transition-colors group-hover/row:bg-background-secondary-default', j === r.chart ? 'font-medium text-text-primary' : 'text-text-secondary', line(i))}>
                    {cell(v, f)}
                  </td>,
                  share,
                ];
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One bar: it mounts at zero height, then grows on the design system's ease, so each row that lands (or every
 * bar, when the chart opens) grows into place. A new tallest bar rescales the others on the same ease. */
function Bar({ value, max, f, top, dense }: { value: number; max: number; f: Fmt; top: boolean; dense: boolean }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setOn(true), 30);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <div
      className={cn('relative w-full max-w-12 rounded-t-md transition-[height,background-color] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none', top ? 'bg-accent-500' : 'bg-accent-500/45 group-hover:bg-accent-500/70')}
      style={{ height: on ? `${(value / max) * 88}%` : '0%' }}
    >
      <span className={cn('absolute -top-5 left-1/2 -translate-x-1/2 text-caption-1-medium whitespace-nowrap text-text-secondary tabular-nums transition-opacity duration-500', !on ? 'opacity-0' : dense && !top ? 'opacity-0 group-hover:opacity-100' : 'opacity-100')}>{barLabel(value, f)}</span>
    </div>
  );
}

/** Stat header over the bars, with light gridlines. The panel keeps one height while rows land, so the thread
 * never jumps. The tallest bar is solid; on long series only its value shows, the others on hover. */
function Chart({ r }: { r: Receipt }) {
  const [col, f] = r.cols[r.chart];
  const values = r.rows.map((row) => row.values[r.chart]);
  const max = Math.max(...values);
  const dense = r.count > 6;
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-caption-1-medium text-text-secondary">{r.stat.label}</span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-title-2-semibold tracking-[-0.02em] tabular-nums">{r.stat.value}</span>
            {r.stat.delta && <Badge tone="success">{r.stat.delta}</Badge>}
            {r.stat.vs && <span className="text-caption-1-regular text-text-secondary">{r.stat.vs}</span>}
          </span>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 font-mono text-caption-1-regular text-text-secondary">
          <span className="size-2 rounded-sm bg-accent-500" /> {col}
        </span>
      </div>
      <div role="img" aria-label={`${col}: ${r.rows.map((row) => `${row.label} ${cell(row.values[r.chart], f)}`).join(', ')}`} className="relative h-40">
        <div aria-hidden className="absolute inset-0 flex flex-col justify-between pb-5">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="border-t border-dashed border-separator-border" />
          ))}
        </div>
        <div aria-hidden className={cn('relative flex h-full items-end', dense ? 'gap-1.5' : 'gap-3')}>
          {r.rows.map((row, i) => (
            <div key={row.label} title={row.label} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              <div className="flex min-h-0 w-full flex-1 items-end justify-center">
                <Bar value={values[i]} max={max} f={f} top={values[i] === max} dense={dense} />
              </div>
              <span className="w-full truncate text-center text-caption-2-regular text-text-secondary">{row.short ?? row.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

type View = 'table' | 'chart';

function ReceiptView({ r }: { r: Receipt }) {
  const t = useCopy(COPY);
  const id = useId();
  // The chart from the first row, so the panel never swaps views (and heights) on its own; the table is a click away.
  const [view, setView] = useState<View>('chart');
  const tabs: [View, ReactNode, string][] = [
    ['table', <Table2 key="i" />, t.table],
    ['chart', <ChartColumn key="i" />, t.chart],
  ];
  const onTabKey = (e: KeyboardEvent) => {
    const other: View = view === 'table' ? 'chart' : 'table';
    const next: View | null = e.key === 'Home' ? 'table' : e.key === 'End' ? 'chart' : e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? other : null;
    if (!next) return;
    e.preventDefault();
    setView(next);
    document.getElementById(`${id}-${next}`)?.focus();
  };
  const status = {
    writing: <Badge tone="info">{t.writingSql}</Badge>,
    running: <Badge tone="warning">{t.running}</Badge>,
    error: <Badge tone="danger" dot>{t.failed}</Badge>,
    done: <Badge tone="success" dot>{t.rowsCount(r.count)}</Badge>,
  }[r.status];
  const seg = (on: boolean) => cn('flex h-6 items-center gap-1 rounded-md px-2 text-caption-1-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring [&_svg]:size-3.5', on ? 'bg-background-primary-default text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary');
  return (
    <Frame>
      <FrameHeader icon={<Database />} title={<span className="font-mono text-body-2-medium">{r.name}</span>}>
        <span role="status" className="flex items-center gap-1.5">
          {status}
          {r.status === 'done' && <Badge tone="outline">{r.ms} ms</Badge>}
        </span>
      </FrameHeader>
      <CodeBlock className="rounded-[13px]" lang="sql" title="Postgres · analytics-prod" code={r.sql.slice(0, r.shown)} caret={r.status === 'writing'} />
      {r.status === 'running' && (
        <FramePanel className="flex h-24 flex-col justify-center gap-2 px-3">
          {[90, 70, 80].map((w, i) => (
            <span key={i} className="sui-skeleton h-3 rounded bg-background-tertiary-default" style={{ width: `${w}%` }} />
          ))}
        </FramePanel>
      )}
      {r.status === 'error' && (
        <FramePanel className="animate-in fade-in-0 flex gap-2.5 px-3 py-2.5 duration-300">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-400" />
          <pre className="scrollbar-thin min-w-0 overflow-x-auto font-mono text-caption-1-regular leading-5 text-red-700 dark:text-red-400">{r.error}</pre>
        </FramePanel>
      )}
      {r.rows.length > 0 && (
        <FramePanel className="animate-in fade-in-0 duration-300">
          <div className="flex items-center gap-2 border-b border-separator-border px-3 py-1.5">
            <div role="tablist" aria-label={t.resultView} onKeyDown={onTabKey} className="flex rounded-lg bg-background-tertiary-default p-0.5">
              {tabs.map(([v, icon, label]) => (
                <button key={v} id={`${id}-${v}`} type="button" role="tab" aria-selected={view === v} aria-controls={`${id}-panel`} tabIndex={view === v ? 0 : -1} onClick={() => setView(v)} className={seg(view === v)}>
                  {icon} {label}
                </button>
              ))}
            </div>
            <span className="ms-auto text-caption-1-regular text-text-secondary tabular-nums">{t.rowsOf(r.rows.length, r.count)}</span>
          </div>
          <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${view}`}>
            {view === 'table' ? <DataGrid r={r} /> : <Chart r={r} />}
          </div>
        </FramePanel>
      )}
      {r.status === 'done' && (
        <FrameFooter>
          <HeaderButton className="h-7 text-caption-1-medium">
            <NotebookPen /> {t.openNotebook}
          </HeaderButton>
          <HeaderButton className="h-7 text-caption-1-medium">
            <Download /> {t.exportCsv}
          </HeaderButton>
        </FrameFooter>
      )}
    </Frame>
  );
}

const TYPE_ICON = { num: <Hash className="size-3 text-blue-500" />, text: <Type className="size-3 text-emerald-500" />, date: <CalendarDays className="size-3 text-amber-500" /> };

function DatasetPanel({ onClose }: { onClose?: () => void }) {
  const t = useCopy(COPY);
  return (
    <Surface className="h-full w-[260px] shrink-0 gap-5 p-3">
      <div className="flex items-center justify-between px-1 pt-1">
        <span className="text-headline-semibold">{t.datasets}</span>
        <span className="flex items-center gap-0.5">
          <button type="button" aria-label={t.addDataset} className="grid size-7 place-items-center rounded-md text-foreground-icon-secondary hover:bg-background-secondary-hover">
            <Plus className="size-4" />
          </button>
          {onClose && (
            <IconButton label={t.closeSchema} onClick={onClose}>
              <X />
            </IconButton>
          )}
        </span>
      </div>
      <div className="flex flex-col gap-0.5">
        {[['orders', t.datasetRows[0], true], ['customers', t.datasetRows[1], false], ['refunds', t.datasetRows[2], false]].map(([n, c, on]) => (
          <div key={String(n)} className={cn('flex items-center gap-2 rounded-2lg px-2 py-2 text-body-2-medium', on ? 'bg-background-primary-default text-text-primary shadow-xs' : 'text-text-secondary hover:bg-background-secondary-hover')}>
            <Database className="size-4 shrink-0 text-foreground-icon-secondary" />
            {n}
            <span className="ms-auto text-caption-1-regular text-text-secondary">{c}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        <p className="px-1 pb-1 text-body-2-medium text-text-secondary">{t.columnsOf}</p>
        {COLUMNS.map(([c, ty]) => (
          <div key={c} className="flex items-center gap-2 rounded-lg px-2 py-1 font-mono text-caption-1-regular text-text-secondary hover:bg-background-secondary-hover">
            {TYPE_ICON[ty]}
            {c}
            <span className="ms-auto font-sans text-caption-2-regular text-text-secondary">{t.typeNames[ty]}</span>
          </div>
        ))}
      </div>
      <div className="mt-auto flex items-center gap-2 rounded-2lg bg-background-primary-default px-3 py-2.5 shadow-xs">
        <span className="size-2 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgb(16_185_129/0.18)]" />
        <span className="flex flex-col leading-tight">
          <span className="text-body-2-medium">Postgres</span>
          <span className="text-caption-1-regular text-text-secondary">{t.readOnly}</span>
        </span>
      </div>
    </Surface>
  );
}

export default function DataAnalystTemplate() {
  const t = useCopy(COPY);
  const chat = useChatEngine({ intro, reply });
  const [schema, setSchema] = useState(false);
  const closeSchema = useCallback(() => setSchema(false), []);
  const empty = chat.messages.length === 0;
  const last = chat.messages[chat.messages.length - 1];
  const lastUser = [...chat.messages].reverse().find((m) => m.role === 'user');
  const asked = new Set(chat.messages.filter((m) => m.role === 'user').map(textOf));
  const followUps = t.starters.filter((s) => !asked.has(s));
  const waiting = chat.busy && last?.role === 'user';

  const renderCustom = (p: Extract<Part, { kind: 'custom' }>) => (p.type === 'receipt' ? <ReceiptView r={p.data as unknown as Receipt} /> : null);

  const chip = 'flex h-8 items-center gap-1.5 rounded-full border border-border-button-default px-2.5 text-caption-1-regular text-text-secondary [&_svg]:size-3.5';
  const composer = (
    <Composer reply={chat.replyTo} onClearReply={chat.clearReply}
      variant="box"
      value={chat.draft}
      onChange={chat.setDraft}
      onSend={chat.send}
      onStop={chat.stop}
      busy={chat.busy}
      placeholder={t.placeholder}
      tools={
        <>
          <span className={cn(chip, 'font-mono')}>
            <Database className="text-accent-500" /> orders
          </span>
          <span className={chip}>
            <CalendarDays className="text-foreground-icon-secondary" /> {t.period}
          </span>
        </>
      }
    />
  );

  return (
    <Canvas>
      <aside className="hidden lg:flex">
        <DatasetPanel />
      </aside>
      <Drawer open={schema} onClose={closeSchema} className="lg:hidden">
        <DatasetPanel onClose={closeSchema} />
      </Drawer>
      <ChatSurface
        dep={chat.messages}
        empty={empty}
        width="max-w-[48rem]"
        header={
          <>
            <HeaderButton outline label={t.showSchema} onClick={() => setSchema(true)} className="font-mono lg:hidden">
              <Database className="text-accent-500" /> orders
            </HeaderButton>
            <Badge tone="success" dot className="hidden sm:inline-flex">
              {t.connected}
            </Badge>
            <span className="ms-auto flex items-center gap-1">
              <HeaderTools />
              <HeaderButton onClick={chat.reset}>
                <NotebookPen /> <span className="hidden sm:inline">{t.newNotebook}</span>
              </HeaderButton>
            </span>
          </>
        }
        footer={!empty && composer}
      >
        {empty ? (
          <Welcome title={t.welcomeTitle} subtitle={t.welcomeSubtitle}>
            <div className="mt-2 w-full text-start">{composer}</div>
            <Suggestions variant="list" items={t.starters} onPick={chat.send} className="text-start" />
          </Welcome>
        ) : (
          chat.messages.map((m, i) =>
            m.role === 'user' ? (
              <UserMessage key={m.id} replyTo={m.replyTo} onEdit={() => chat.setDraft(textOf(m))}>
                {textOf(m)}
              </UserMessage>
            ) : (
              <AssistantMessage key={m.id} message={m} onReply={chat.startReply} isLast={i === chat.messages.length - 1} renderCustom={renderCustom} onRegenerate={() => lastUser && chat.send(textOf(lastUser))} />
            ),
          )
        )}
        {waiting && <PendingReply label={t.thinking} />}
        {last?.role === 'assistant' && last.done && !chat.busy && followUps.length > 0 && <Suggestions items={followUps} onPick={chat.send} />}
      </ChatSurface>
    </Canvas>
  );
}
