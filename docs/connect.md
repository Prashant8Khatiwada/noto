# ChatGPT and Claude

People connect the assistant they already use, then say “Save this plan to Sketchroad as a
roadmap” in the chat. There is one server for all of them, at `/mcp` (the Model Context Protocol).

## Before anyone can use it

Claude and ChatGPT reach Sketchroad from their own servers, so it has to be online at a public
**https** address, with `APP_URL` set to that address. On your own computer only programs there can
connect, such as Claude Code:

```sh
claude mcp add --transport http sketchroad http://localhost:5173/mcp
```

Then type `/mcp` in Claude Code to sign in.

## How people add it

`/connect` explains it to everybody, Settings → ChatGPT & Claude to those who are signed in.

- **Claude:** Settings → Connectors → Add custom connector → `https://your-address/mcp`
- **ChatGPT:** chatgpt.com/plugins → plus → Add custom MCP server → the same address, OAuth

## The plugins

A plugin is the connection plus a skill that says how to use it well
(`plugins/sketchroad/skills`). Once Sketchroad is online:

```sh
pnpm plugin https://your-address
```

makes `plugins/out/sketchroad-claude.zip` and `plugins/out/sketchroad-chatgpt.zip`.

- Try the Claude one: claude.ai/customize/plugins/yours → Add → Upload plugin.
- To be listed for everybody, submit them at claude.ai/directory/manage and
  platform.openai.com/plugins. Both look at it first, and want things only you can decide: a
  privacy policy page, a support address, and for Claude a licence. ChatGPT also wants terms and
  example tests. Add the addresses in `scripts/plugin.mjs`.

## What it can do

| Tool            | Does                                                         | Needs |
| --------------- | ------------------------------------------------------------ | ----- |
| `list_projects` | Projects, most recent first                                  | read  |
| `get_project`   | One project: its road, what’s done, what’s open              | read  |
| `whats_next`    | Today, what’s left from before, the next stop of each road   | read  |
| `save_roadmap`  | A plan as a new project with a road                          | write |
| `save_items`    | To-dos, questions and notes, into a project, a new one, none | write |
| `finish_item`   | Ticks off or opens again                                     | write |

Nothing deletes, publishes or shares. Saving goes through the same code as Import a chat, so it
has the same limits: 60 saves an hour, 120 requests a minute.

A new tool is one entry in `src/lib/server/mcp/tools.ts`.

## Signing in

OAuth 2.1 for public clients: the app registers itself, the person says yes at
`/oauth/authorize`, and a code with PKCE is swapped for tokens (`src/lib/server/auth/oauth.ts`).

- Sign-ins only go back to Claude, ChatGPT, or a program on the person’s own computer
  (`src/lib/connections.ts`). Another assistant needs its address added there.
- An access token lasts an hour, a refresh token 60 days and works once. An old one that turns up
  later ends the connection, because it may have been stolen. So does a code used twice.
- Tokens are only kept as hashes, only work at `/mcp`, and end with the connection, the account,
  or a password reset by email.
- SvelteKit’s own check of form posts refuses servers that send no `Origin`, as these do. It is
  off, and `src/lib/server/csrf.ts` does it instead.
