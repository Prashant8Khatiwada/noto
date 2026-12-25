# Working on Sketchroad

## Branches

- `main` always works. Nobody commits to it directly.
- Every piece of work gets its own branch, made from an up-to-date `main`:
  `feat/…` something new, `fix/…` something broken, `refactor/…` same behaviour,
  `docs/…`, `chore/…` tools and dependencies. Lower case, a few words:
  `feat/roadmap`, `fix/note-scrollbar`.
- One branch, one purpose. Something unrelated found on the way gets its own branch.
- Merge into `main` after review, when all checks pass. Then delete the branch.
- Never rewrite or force-push `main`. On your own branch, before review, it's fine.

## Commits

- One change that makes sense by itself, and that works by itself.
- Subject: `feat: …`, `fix: …`, `refactor: …`, `docs: …`, `test: …`, `chore: …`,
  in the present tense, saying what changes for the person using it.
- Never commit `.env`, database dumps or screenshots.

## Before asking for a merge

```sh
pnpm lint
pnpm check
pnpm test:unit --run
pnpm test:smoke                          # needs the dev server
pnpm exec node tests/smoke/browser.mjs   # the same, in a real browser
```

Database changes come as a migration that only adds; take a backup first
(`pnpm db:backup`). Screens follow [docs/ui-foundation.md](docs/ui-foundation.md).
