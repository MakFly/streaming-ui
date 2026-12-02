---
paths:
  - "src/templates/*.tsx"
  - "src/templates/kit/{parts.tsx,engine.ts}"
  - "src/components/landing/composer-playground.tsx"
  - "src/components/thread-navigator/**"
  - "src/components/live-artifact/**"
---

# Chat thread motion in this repo

The principle and its check are in the `chat-thread-motion` skill. Here is where it lives in the code.

- Following the bottom: `useThreadScroll` in `src/templates/kit/parts.tsx`, used by `ChatSurface` and the
  composer playground. A template uses it; it never adds its own `el.scrollTop = el.scrollHeight` follower.
- Thinking fold: `AssistantMessage` passes `settled={p.done && message.done}` to `Reasoning`, so it folds with
  the action row. `research.tsx` and `deep-research.tsx` render `Reasoning` themselves and fold when the next
  part lands (a search trail or the agent lanes, taller than the steps they replace).
- Pending row: between `chat.send` and the first chunk the engine has no assistant message yet
  (`chat.busy && last?.role === 'user'`). The template renders its pending row then, in the assistant
  message's layout, as `data-analyst.tsx` and `mascot-chat.tsx` do.
- Check on `/preview/<slug>` (the dev server is already running) with the measure in the skill, then
  `make typecheck` and `make registry-check` when the kit changed.
