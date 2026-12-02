import { useState } from 'react';
import { Check, Columns3, Crown, Gauge, Plus, Reply, Timer, Trophy, X, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { copyOf, defineCopy, useCopy } from './kit/i18n';
import { useChatEngine, type ChatScriptApi, type ReplyRef } from './kit/engine';
import { CopyButton, Markdown } from './kit/markdown';
import { ThinkingIndicator } from './kit/thinking-style';
import { Badge, Canvas, ChatSurface, Composer, Frame, FrameFooter, FrameHeader, FramePanel, HeaderButton, IconButton, Suggestions, HeaderTools, UserMessage, Welcome, excerptOf, textOf } from './kit/parts';

/* Model Compare — one prompt, several models streaming side by side (after Zola's multi-model chat and
 * arena-style comparisons). Each column shows its own time to first token, speed and cost as it streams;
 * pick the better answer and the winner is marked. */

type Model = { id: string; vendor: string; color: string; ttft: number; tps: number; cost: number };
const MODELS: Model[] = [
  { id: 'Fable 5', vendor: 'Anthropic', color: '#d97757', ttft: 380, tps: 92, cost: 0.0041 },
  { id: 'Sonnet 5.5', vendor: 'Anthropic', color: '#c15f3c', ttft: 260, tps: 128, cost: 0.0019 },
  { id: 'Haiku 5.5', vendor: 'Anthropic', color: '#e8a17f', ttft: 140, tps: 210, cost: 0.0004 },
  { id: 'Open 70B', vendor: 'Self-hosted', color: '#2563eb', ttft: 520, tps: 64, cost: 0.0007 },
];

type Answer = { model: string; text: string; shown: number; started: boolean; done: boolean; ttft: number; tps: number; cost: number };

const COPY = defineCopy({
  en: {
    answers: {
      'Fable 5': `**Use SSE by default.** It's one long HTTP response the server writes tokens into, so it works through proxies and CDNs, and the browser reconnects on its own with \`Last-Event-ID\`.

Switch to WebSockets only when the client must talk back mid-stream: voice, live cursors, or interrupting a long answer without a new request.`,
      'Sonnet 5.5': `Pick **Server-Sent Events**:
- one-way token streams are exactly what SSE is for
- plain HTTP, so auth, caching and proxies just work
- automatic reconnects

WebSockets add a stateful connection you then have to scale and load-balance.`,
      'Haiku 5.5': `SSE. It's simpler, reconnects automatically, and chat tokens only flow one way. Use WebSockets if you need two-way realtime.`,
      'Open 70B': `Both work. SSE is easier for streaming text from server to client. WebSockets are bidirectional and better for interactive apps. Many chat apps use SSE with a separate POST for user messages.`,
    } as Record<string, string>,
    fallback: (prompt: string) => `On **${prompt}**: keep it simple, measure, then iterate.`,
    introPrompt: 'SSE or WebSockets for streaming chat responses?',
    introTopic: 'SSE or WebSockets',
    selfHosted: 'Self-hosted',
    preferred: 'Preferred',
    waiting: 'Waiting for first token',
    reply: 'Reply',
    prefer: 'Prefer',
    sendTo: (n: number) => `Send to ${n} models`,
    sideBySide: (n: number) => `${n} models side by side`,
    votes: (n: number) => `${n} votes`,
    compare: 'Compare',
    newLabel: 'New',
    welcomeTitle: 'Which model answers best?',
    welcomeSubtitle: 'Send one prompt to several models and compare speed, cost and quality.',
    suggestions: ['Explain CRDTs in two sentences', 'Write a regex for ISO dates', 'Name a CLI for streaming logs'],
    votesSaved: 'Votes are saved to your leaderboard',
  },
  fr: {
    answers: {
      'Fable 5': `**Prenez SSE par défaut.** C'est une seule longue réponse HTTP dans laquelle le serveur écrit les tokens : elle passe les proxys et les CDN, et le navigateur se reconnecte tout seul avec \`Last-Event-ID\`.

Ne passez aux WebSockets que si le client doit répondre en cours de flux : voix, curseurs en direct, ou interruption d'une longue réponse sans nouvelle requête.`,
      'Sonnet 5.5': `Choisissez les **Server-Sent Events** :
- un flux de tokens à sens unique, c'est exactement le cas d'usage de SSE
- du HTTP standard : authentification, cache et proxys fonctionnent sans effort
- reconnexion automatique

Les WebSockets ajoutent une connexion avec état qu'il faut ensuite dimensionner et répartir.`,
      'Haiku 5.5': `SSE. C'est plus simple, ça se reconnecte tout seul, et les tokens d'un chat ne circulent que dans un sens. Les WebSockets si vous avez besoin de temps réel dans les deux sens.`,
      'Open 70B': `Les deux marchent. SSE est plus simple pour streamer du texte du serveur vers le client. Les WebSockets sont bidirectionnels et conviennent mieux aux applications interactives. Beaucoup d'applications de chat utilisent SSE avec un POST séparé pour les messages de l'utilisateur.`,
    } as Record<string, string>,
    fallback: (prompt: string) => `À propos de **${prompt}** : restez simple, mesurez, puis itérez.`,
    introPrompt: 'SSE ou WebSockets pour streamer les réponses d\'un chat ?',
    introTopic: 'SSE ou WebSockets',
    selfHosted: 'Auto-hébergé',
    preferred: 'Préférée',
    waiting: 'En attente du premier token',
    reply: 'Répondre',
    prefer: 'Préférer',
    sendTo: (n: number) => `Envoyer à ${n} modèles`,
    sideBySide: (n: number) => `${n} modèles côte à côte`,
    votes: (n: number) => `${n} vote${n > 1 ? 's' : ''}`,
    compare: 'Comparer',
    newLabel: 'Nouveau',
    welcomeTitle: 'Quel modèle répond le mieux ?',
    welcomeSubtitle: 'Envoyez un même prompt à plusieurs modèles et comparez vitesse, coût et qualité.',
    suggestions: ['Explique les CRDT en deux phrases', 'Écris une regex pour les dates ISO', 'Trouve un nom de CLI pour streamer des logs'],
    votesSaved: 'Les votes sont enregistrés dans votre classement',
  },
});

let picked: string[] = MODELS.slice(0, 3).map((m) => m.id);

async function compare(api: ChatScriptApi, prompt: string) {
  const t = copyOf(COPY);
  const a = api.assistant();
  const models = MODELS.filter((m) => picked.includes(m.id));
  const answers: Answer[] = models.map((m) => ({ model: m.id, text: t.answers[m.id] ?? t.fallback(prompt), shown: 0, started: false, done: false, ttft: m.ttft, tps: m.tps, cost: m.cost }));
  const set = a.custom('compare', { answers: answers.map((x) => ({ ...x })), vote: null });
  // One clock for every column: each starts at its own TTFT, then advances at its own tokens/s.
  for (let t = 0; answers.some((x) => !x.done); t += 60) {
    answers.forEach((x) => {
      if (t < x.ttft || x.done) return;
      x.started = true;
      x.shown = Math.min(x.text.length, x.shown + Math.round(x.tps / 6));
      x.done = x.shown >= x.text.length;
    });
    set({ answers: answers.map((x) => ({ ...x })) });
    await api.sleep(60);
  }
  a.done();
}

async function intro(api: ChatScriptApi) {
  picked = MODELS.slice(0, 3).map((m) => m.id);
  const t = copyOf(COPY);
  await api.sleep(500);
  await api.user(t.introPrompt, { type: true });
  await compare(api, t.introTopic);
}

async function reply(api: ChatScriptApi, text: string) {
  await compare(api, text);
}

const modelOf = (id: string) => MODELS.find((m) => m.id === id)!;

/** One model's answer as a reply target: its own id, so the quote scrolls back to that column. */
const answerId = (messageId: string, model: string) => `${messageId}:${model}`;

function Column({ a, id, vote, best, onVote, onReply }: { a: Answer; id: string; vote: string | null; best: Record<string, string>; onVote: () => void; onReply: (ref: ReplyRef) => void }) {
  const t = useCopy(COPY);
  const m = modelOf(a.model);
  const won = vote === a.model;
  const lost = vote !== null && !won;
  return (
    <Frame messageId={id} className={cn('min-w-[260px] flex-1 transition-opacity duration-300', won && 'border-emerald-500/40 bg-emerald-500/10', lost && 'opacity-60')}>
      <FrameHeader icon={<span className="size-2.5 rounded-full" style={{ backgroundColor: m.color }} />} title={m.id}>
        {won ? <Badge tone="success"><Trophy /> {t.preferred}</Badge> : <span className="text-caption-1-regular text-text-tertiary">{m.vendor === 'Self-hosted' ? t.selfHosted : m.vendor}</span>}
      </FrameHeader>
      <FramePanel className="flex min-h-48 flex-1 flex-col px-3.5 py-3">
        {a.started ? <Markdown text={a.text.slice(0, a.shown)} streaming={!a.done} className="text-body-2-regular leading-6" /> : <ThinkingIndicator label={t.waiting} small showTimer />}
      </FramePanel>
      <FrameFooter className="flex-wrap gap-x-3 gap-y-1 text-caption-1-regular text-text-tertiary tabular-nums [&_svg]:size-3.5">
        <span className={cn('flex items-center gap-1', best.ttft === a.model && 'text-emerald-600 dark:text-emerald-400')}>
          <Timer /> {a.started ? `${a.ttft} ms` : '—'}
        </span>
        <span className={cn('flex items-center gap-1', best.tps === a.model && 'text-emerald-600 dark:text-emerald-400')}>
          <Gauge /> {a.started ? `${a.tps} tok/s` : '—'}
        </span>
        <span className={cn('flex items-center gap-1', best.cost === a.model && 'text-emerald-600 dark:text-emerald-400')}>
          <Zap /> ${a.cost.toFixed(4)}
        </span>
        <span className="ms-auto flex items-center gap-0.5">
          {a.done && <CopyButton text={a.text} />}
          {a.done && (
            <IconButton label={t.reply} onClick={() => onReply({ id, text: excerptOf(a.text), label: a.model })}>
              <Reply />
            </IconButton>
          )}
          {a.done && vote === null && (
            <button type="button" onClick={onVote} className="flex h-7 items-center gap-1 rounded-lg border border-border-button-default bg-background-primary-default px-2 text-caption-1-medium text-text-primary shadow-xs transition-[scale] active:scale-95">
              <Crown className="size-3.5" /> {t.prefer}
            </button>
          )}
        </span>
      </FrameFooter>
    </Frame>
  );
}

export default function ModelCompareTemplate() {
  const t = useCopy(COPY);
  const chat = useChatEngine({ intro, reply });
  const [models, setModels] = useState<string[]>(picked);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const empty = chat.messages.length === 0;

  const toggle = (id: string) =>
    setModels((cur) => {
      const next = cur.includes(id) ? (cur.length > 1 ? cur.filter((x) => x !== id) : cur) : [...cur, id];
      picked = next;
      return next;
    });

  const composer = (
    <Composer reply={chat.replyTo} onClearReply={chat.clearReply}
      value={chat.draft}
      onChange={chat.setDraft}
      onSend={chat.send}
      onStop={chat.stop}
      busy={chat.busy}
      placeholder={t.sendTo(models.length)}
      status={
        <>
          <span className="flex items-center gap-1">
            <Columns3 /> {t.sideBySide(models.length)}
          </span>
          <span className="tabular-nums">{t.votes(Object.keys(votes).length)}</span>
        </>
      }
    />
  );

  return (
    <Canvas>
      <ChatSurface
        dep={chat.messages}
        empty={empty}
        width="max-w-[72rem]"
        header={
          <>
            <span className="grid size-7 place-items-center rounded-lg bg-text-primary text-background-primary-default">
              <Columns3 className="size-4" />
            </span>
            <span className="hidden text-headline-medium sm:inline">{t.compare}</span>
            <div className="scrollbar-none ms-1 flex min-w-0 items-center gap-1 overflow-x-auto">
              {MODELS.map((m) => {
                const on = models.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(m.id)}
                    className={cn('flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-caption-1-medium transition-colors', on ? 'border-border-button-default bg-background-primary-default text-text-primary shadow-xs' : 'border-dashed border-border-button-default text-text-tertiary hover:text-text-secondary')}
                  >
                    <span className="size-2 rounded-full" style={{ backgroundColor: m.color, opacity: on ? 1 : 0.4 }} />
                    {m.id}
                    {on ? <X className="size-3 text-foreground-icon-tertiary" /> : <Plus className="size-3" />}
                  </button>
                );
              })}
            </div>
            <span className="ms-auto flex items-center gap-1">
              <HeaderTools />
              <HeaderButton outline onClick={chat.reset} className="hidden sm:flex">
                {t.newLabel}
              </HeaderButton>
            </span>
          </>
        }
        footer={!empty && <div className="mx-auto w-full max-w-3xl">{composer}</div>}
      >
        {empty ? (
          <Welcome title={t.welcomeTitle} subtitle={t.welcomeSubtitle}>
            <div className="mt-2 w-full max-w-2xl text-start">{composer}</div>
            <Suggestions className="justify-center" items={t.suggestions} onPick={chat.send} />
          </Welcome>
        ) : (
          chat.messages.map((m) => {
            if (m.role === 'user')
              return (
                <UserMessage key={m.id} replyTo={m.replyTo} onEdit={() => chat.setDraft(textOf(m))}>
                  {textOf(m)}
                </UserMessage>
              );
            const part = m.parts.find((p) => p.kind === 'custom' && p.type === 'compare');
            if (!part || part.kind !== 'custom') return <ThinkingIndicator key={m.id} small />;
            const answers = part.data.answers as Answer[];
            const started = answers.filter((a) => a.started);
            const by = (k: 'ttft' | 'tps' | 'cost', min: boolean) => started.reduce<Answer | null>((b, a) => (!b || (min ? a[k] < b[k] : a[k] > b[k]) ? a : b), null)?.model ?? '';
            const best = { ttft: by('ttft', true), tps: by('tps', false), cost: by('cost', true) };
            return (
              <div key={m.id} className="scrollbar-thin -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
                {answers.map((a) => (
                  <Column key={a.model} a={a} id={answerId(m.id, a.model)} onReply={chat.startReply} vote={votes[m.id] ?? null} best={best} onVote={() => setVotes((v) => ({ ...v, [m.id]: a.model }))} />
                ))}
              </div>
            );
          })
        )}
        {Object.keys(votes).length > 0 && !chat.busy && (
          <p className="flex items-center justify-center gap-1.5 text-caption-1-regular text-text-tertiary">
            <Check className="size-3.5" /> {t.votesSaved}
          </p>
        )}
      </ChatSurface>
    </Canvas>
  );
}
