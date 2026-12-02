# streaming-ui

Rules for agents working in this repo. `CLAUDE.md` is a link to this file.

- Before changing a chat thread (messages, thinking, auto-scroll) in `src/templates/` or `src/components/`,
  read `.claude/rules/chat-thread-motion.md`.
- Checks: `make typecheck`, `make copy-check` (no `{t.key}` copy placeholder left), and
  `make registry-check` when `src/templates/kit/` or a registry item changed. `make deploy-prod` runs all three.
