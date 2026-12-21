# Noto: build brief for the remaining features

You are working in an existing SvelteKit 3 project called **Noto** (repo: `svelet_practice`). Noto is a multi-user "personal context engine": it remembers what each user is working on, why they decided things, what is unfinished, and where they left off.

Your job is to build the remaining features below, **one milestone at a time**. After each milestone: run the checks, summarize what you changed, and **stop and wait for my review** before starting the next one.

---

## 1. Read this first: what already exists

Before writing code, read these files to learn the existing patterns, and follow them exactly:

- `prisma/schema.prisma`: full data model (already migrated)
- `prisma.config.ts`, `.env` (`DATABASE_URL` for local Postgres db `noto_dev`)
- `src/lib/server/db/client.ts`: Prisma client (Prisma 7, `@prisma/adapter-pg`)
- `src/lib/server/auth/password.ts`, `src/lib/server/auth/session.ts`: argon2 + hashed session tokens
- `src/hooks.server.ts`: sets `locals.user` and `locals.sessionToken`
- `src/app.d.ts`: `App.Locals` types
- `src/lib/server/repositories/threads.ts`, `capture.ts`, `today.ts`, `open-loops.ts`
- `src/lib/schemas/auth.ts`, `src/lib/schemas/thread.ts`
- `src/lib/utils/slug.ts`, `src/lib/utils/time.ts` (`timeAgo`, `isOverdue`)
- Routes: `(auth)/login`, `(auth)/register`, `logout`, `(app)/+layout.server.ts` (auth guard), `(app)/+layout.svelte` (sidebar shell), `(app)/today`, `(app)/threads`, `(app)/threads/[slug]`, `(app)/open-loops`

**Working features:** register/login/logout, protected app shell, threads list/create, thread detail (next step, entries, open loops), Today dashboard, Open loops page with filters.

**Tables already in the DB:** `users`, `sessions`, `threads`, `entries`, `decisions`, `open_loops`, `resources` (snake_case in Postgres, camelCase in Prisma via `@map` / `@@map`). Every content table has a required `userId` and an optional `threadId` (`onDelete: SetNull`). Decisions have `supersededById` (self-relation). Open loops have `sourceEntryId`.

**Do not modify auth** (`password.ts`, `session.ts`, `hooks.server.ts`, login/register) unless a milestone explicitly says so.

---

## 2. Non-negotiable conventions

**Tooling**

- Package manager is **pnpm**. Never use npm or npx. Use `pnpm add`, `pnpm prisma …`, `pnpm dev`, `pnpm check`, `pnpm lint`.
- Node 24, TypeScript, SvelteKit 3, Svelte 5 (runes only: `$props`, `$state`, `$derived`, `$effect`; no `export let`, no legacy stores for new code).
- SvelteKit 3 uses the **`#lib` alias with explicit `.js` extensions**: `import { db } from '#lib/server/db/client.js'`. Never use `$lib`.
- Tailwind CSS for styling. Lucide icons (`@lucide/svelte`) are allowed if needed.
- Zod for all input validation.

**Architecture**

- Server-rendered by default. Read data in `+page.server.ts` / `+layout.server.ts` `load` functions; write data with **form actions** + `use:enhance`. No client-side `fetch` to internal APIs, and no `+server.ts` endpoints unless a milestone requires one.
- **Only repositories talk to Prisma.** Routes call functions in `src/lib/server/repositories/*.ts`. Every repository function takes `userId` as its **first argument** and filters by it.
- **Ownership checks:** any ID coming from a form or URL (threadId, entryId, decisionId, etc.) must be verified as belonging to `locals.user.id` before use. Use `updateMany` / `deleteMany` with `{ id, userId }` for writes so other users' rows can never be touched.
- Whenever content is added or changed inside a thread, update that thread's `lastActivityAt` in the same transaction.
- Validation errors: return `fail(400, { ... })` with field errors and re-populate form values. 404 for missing or unowned records: `error(404, ...)`.
- Use the generated `./$types` (`PageServerLoad`, `Actions`) for load and action typing.
- URL search params for filters (bookmarkable), parsed with Zod using `.catch()` defaults.

**Database changes**

- Schema changes go through `prisma/schema.prisma` + `pnpm prisma migrate dev --name <descriptive_name>`, then `pnpm prisma generate`.
- Raw SQL (e.g. full-text search) goes in a migration created with `pnpm prisma migrate dev --create-only --name <name>`, edited, then applied.
- **Never run `prisma migrate reset`, never drop data, and never accept a reset prompt.** If a migration wants to reset the database, stop and ask me.

**After every milestone**

1. `pnpm check` passes with no errors.
2. `pnpm lint` passes.
3. `pnpm dev` starts and every affected page loads.
4. Give me a short manual test list for the milestone, then stop.

---

## 3. Milestones

### Milestone 1: Decisions

Route: `(app)/decisions` (list + create) and `(app)/decisions/[id]` (detail + edit).

- Create form: title, decision (what was chosen), reasoning (why), context (optional), alternatives (optional), thread (optional select), revisit date (optional).
- List: newest first; filter by status (`ACTIVE`, `SUPERSEDED`, `REVERSED`, `ALL`) and by thread via URL params. Show title, the decision line, thread link, decided date, revisit date (red if past).
- Detail page: all fields; edit form; add/update **consequences** (what actually happened, filled later); actions to mark **reversed**, or **supersede** (create a new decision that replaces this one: the old one gets `status = SUPERSEDED` and `supersededById = new.id`, done in a transaction). Show the supersession chain (what it replaced / what replaced it) with links.
- Thread detail page (`threads/[slug]`): add a "Decisions" section listing that thread's active decisions, plus a compact "record decision" form.
- Today page: add a "Decisions to revisit" section (active decisions with `revisitAt <= now`).
- Repository: `src/lib/server/repositories/decisions.ts`. Schemas: `src/lib/schemas/decision.ts`.

### Milestone 2: Thread management and entry editing

- Thread detail: edit title, description and kind; change status (Active / Paused / Archived). Archived threads are hidden from the default list and Today but reachable via `/threads?status=ARCHIVED`. Keep the slug stable when the title changes.
- Threads list: status filter via URL param.
- Entries: edit and delete an entry (inline edit on the thread page). Delete asks for confirmation (a simple confirm step in the UI, not `window.confirm`).
- From an entry, "create open loop from this entry" (sets `sourceEntryId` and the same thread). The loop shows a link back to its source entry.
- Render entry bodies as **Markdown**, sanitized. Use `marked` + `isomorphic-dompurify` (or an equivalent server-safe sanitizer), rendered on the server in a small utility `src/lib/server/markdown.ts`. Never use `{@html}` on unsanitized input.

### Milestone 3: Knowledge and Resources

- `(app)/knowledge`: all entries across threads **and** entries with no thread. Filter by kind and thread; quick-capture form for an entry with an optional thread. Paginate (cursor-based, 30 per page, "Load more" via a `?cursor=` param).
- `(app)/knowledge/[id]`: single entry view with rendered markdown, its thread, open loops spawned from it, and edit/delete.
- Resources: capture form (title, url, type, notes, optional thread) on the thread page and on a `(app)/knowledge/resources` sub-page. Validate URLs with Zod. Show resources on the thread detail page.
- Add "Knowledge" sub-navigation (Entries / Resources) on the knowledge pages.

### Milestone 4: Search

Postgres full-text search across entries, decisions, open loops, threads and resources, always scoped to the current user.

- Create a raw SQL migration that adds a **generated `tsvector` column** to each searchable table (`search_vector tsvector GENERATED ALWAYS AS (...) STORED`, weighted: titles `A`, main text `B`, secondary text `C`) plus a **GIN index** on it. Declare the column in `schema.prisma` as `Unsupported("tsvector")?` so Prisma doesn't try to drop it.
- Repository `src/lib/server/repositories/search.ts` runs a single `$queryRaw` (tagged template, parameterized; never string-concatenate user input) that `UNION ALL`s the tables, uses `websearch_to_tsquery('english', $q)`, filters `user_id = $userId`, ranks with `ts_rank`, and returns `{ type, id, title, snippet, threadSlug, createdAt }`. Use `ts_headline` for snippets.
- `(app)/search?q=...&type=...`: search box (GET form), results grouped or filterable by type, each linking to the right page. Empty query shows nothing; no results shows a helpful message.
- Add a global **command palette** (Cmd/Ctrl+K) in the app layout: a modal with a search input that navigates to `/search?q=…` on Enter, plus quick links (Today, Threads, New thread, Open loops, Decisions). Keyboard accessible, Esc closes.

### Milestone 5: Resume Context and Timeline (no AI)

This is the core feature. Build it **deterministically** from existing data; no LLM.

- On `threads/[slug]`, add a **"Resume" panel** at the top that answers "where did I leave off?". Compose it in `src/lib/server/services/resume.ts` from:
  - the next step
  - time since last activity
  - the latest 3 entries (with special emphasis on the latest `SESSION_LOG` and `LEARNING` entries)
  - all open loops for the thread, overdue first
  - active decisions (most recent 3) and any due for revisit
  - loops resolved since the previous session, with their resolutions
  - a "what you've learned" list: titles/first lines of `LEARNING` and `DISCOVERY` entries
- Prompt for a session log: a "End session" button that opens a small form (what I did / where I stopped / next step). It saves a `SESSION_LOG` entry and updates `nextStep` in one transaction.
- `(app)/threads/[slug]/timeline`: a chronological, merged timeline of entries, decisions (decided / superseded / reversed), open loops (created / resolved / dropped) and resources for the thread, grouped by day, newest first. Build it in a service that merges sorted results from the repositories.

### Milestone 6: Connections

- New table `links` (Prisma model `Link`): `id`, `userId`, `fromType`, `fromId`, `toType`, `toId`, `createdAt`, where `type` is an enum of `ENTRY | DECISION | OPEN_LOOP | RESOURCE | THREAD`. Unique on `(userId, fromType, fromId, toType, toId)`. Index both directions.
- On entry, decision and resource detail pages: "Link to…" control that searches (reusing the search repository) and creates a link; show "Linked items" and "Referenced by" lists. Allow unlinking.
- When a linked item is deleted, delete its links (do it in the repository delete functions, in the same transaction).
- Verify ownership of **both** ends before creating a link.

### Milestone 7: Today, upgraded (daily briefing)

- Today page adds: loops due today and overdue; decisions due for revisit; threads with no next step set; "yesterday" recap (entries, decisions and resolved loops from the last 24h); and a quick-capture box that saves an entry to a chosen thread or to no thread.
- Keep it to one round trip with `Promise.all` in `today.ts`.

### Milestone 8: Settings and account

`(app)/settings`:

- Profile: change name and email (email unique, re-validated).
- Change password (requires current password; on success invalidate all **other** sessions).
- Active sessions list (created and expires times), with "sign out other sessions".
- Delete account (requires typing the email + password; cascades via the existing `onDelete: Cascade`; clears the cookie; redirects to `/register`).
- Export: download all of the user's data as JSON (`+server.ts` GET endpoint is acceptable here), scoped to `locals.user.id`.

This milestone may add `updatedAt`/`name` to `User` if missing (via a migration).

### Milestone 9: Visual identity and polish

- Minimal design, light and dark themes (class-based dark mode, toggle in settings, preference in a cookie so SSR renders the right theme with no flash).
- Responsive layout: the sidebar collapses to a top bar with a menu on small screens.
- Consistent empty states, loading/pending states on forms (disable submit while `use:enhance` is pending), focus styles, and a toast/flash message pattern for successful actions.
- Extract repeated UI (buttons, inputs, cards, badges for kind/status) into `src/lib/components/ui/`.
- Proper `+error.svelte` pages for 404 and 500 inside the app layout.

### Milestone 10: Hardening and tests

- Rate-limit login and register (simple in-memory limiter keyed by IP + email in `src/lib/server/rate-limit.ts`; good enough for a single instance), with a clear error message.
- Clean up expired sessions (delete expired rows opportunistically in `validateSession`, or with a small script `pnpm prisma db execute`). Don't add a job runner.
- Security headers in `hooks.server.ts` (CSP suitable for SvelteKit, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`). Confirm SvelteKit's built-in CSRF origin check is enabled.
- Tests:
  - **Vitest** unit tests for Zod schemas, `slugify`, `timeAgo`, and the resume service (using fixture data).
  - **Repository integration tests** against a separate test database (`DATABASE_URL` from `.env.test`, database `noto_test`), including a test that **user B can never read or modify user A's** threads, entries, decisions, loops, resources and links.
  - **Playwright** end-to-end: register → create thread → add entry → add loop → resolve loop → search finds the entry → logout.
- Add `pnpm test` and `pnpm test:e2e` scripts. All tests pass.

### Milestone 11 (later, only when I ask): AI

Do **not** start this unless I explicitly ask. Planned scope: an optional AI-written resume summary on top of the deterministic Resume panel, suggested links between related items, and a generated daily briefing. Keep everything behind a server-only service with the API key in env, and keep the deterministic versions as the fallback.

---

## 4. How to work

- Start by reading the files in section 1 and confirm in 3–5 bullet points what patterns you'll follow. Then begin **Milestone 1** only.
- Prefer small, focused files that match the existing structure: `src/lib/server/repositories/`, `src/lib/server/services/`, `src/lib/schemas/`, `src/lib/components/`, `src/lib/utils/`.
- If something in this brief conflicts with what you find in the code, or a library API has changed, tell me and propose the fix instead of guessing.
- Don't add dependencies beyond the ones named here without asking.
- Don't commit or push; I'll review and commit myself.
