# Sketchroad

**Every plan is a road. Draw yours.**

Draw the way to anything, stop by stop, or paste the plan an AI gave you. Sketchroad
remembers how far you got, what comes next, and why you chose it.

![A road drawn by hand, with stops, to a flag](static/social.png)

- **Roadmaps.** Every stop is a page: words, pictures, links, questions, steps.
  What's ahead is in pencil; what's done is gone over in ink.
- **Projects.** A project and its roadmap are one thing. Each stop is a to-do, and
  Today shows the next one.
- **Decisions and open questions**, kept with the reasons.
- **Walking together.** Invite someone along the same road, each at their own pace.
- **Publishing.** Put a road in Explore, or keep a finished one as a picture.
- **Your own AI, if you like.** With a key from Anthropic, OpenAI or Google it sorts
  pasted chats, answers from your notes and suggests a small step when you're stuck.
  Everything else works without one.

## Run it

You need [pnpm](https://pnpm.io) and PostgreSQL. pnpm fetches the right Node by itself.

```sh
pnpm install
cp .env.example .env         # set DATABASE_URL; the rest is optional
pnpm prisma migrate deploy   # makes the tables
pnpm dev                     # http://localhost:5173
```

If the database runs in Docker as `noto-postgres`, `make dev` starts both.

## Read on

- [Running Sketchroad](docs/operations.md): email, the daily digest, backups, errors
- [Working on Sketchroad](CONTRIBUTING.md): branches, commits, checks
- [ChatGPT and Claude](docs/connect.md): how people connect them, and the plugins
- [The UI](docs/ui-foundation.md) and the [API](docs/api.md)
- [Launching](docs/launch.md): who it's for, what to say, and where

Made with SvelteKit, Svelte 5, Prisma, PostgreSQL and Tailwind.
