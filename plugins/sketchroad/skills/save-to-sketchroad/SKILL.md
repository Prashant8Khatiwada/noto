---
name: save-to-sketchroad
description: Save what came out of a chat to Sketchroad, or see what's next there. Use when the user asks to save, keep or track a plan, roadmap, to-dos, open questions or notes in Sketchroad, asks what's next on their roads, or says they finished a step of a Sketchroad project.
---

# Save to Sketchroad

Sketchroad keeps plans as hand-drawn roads. A project has a roadmap: stops in order, each with
steps. It also has to-dos, open questions and notes.

## Which tool

- A plan with an order (a study plan, a trip, a launch): `save_roadmap`.
- Loose to-dos, undecided things, or something worth keeping: `save_items`.
- Adding to something the user already has: `list_projects` first, then `save_items` with its slug.
- "What's next?": `whats_next`. "How is it going?": `get_project`.
- "I finished that": find its id with `get_project` or `whats_next`, then `finish_item`.

## Making a good road

- `title` is the goal in a few words: "Run a half marathon", not "Training plan".
- Usually 4 to 15 stops. A stop is something reached. What has to be done for it goes in its steps.
- Keep the plan's own names for its stages: "Week 1: Easy runs". Don't invent such names.
- Give a day only where the user named one.

## Being true to the chat

- Save only what is in the chat, in its language. Never make up facts, links or dates.
- What you suggested is not what the user decided. If they didn't clearly agree, save it as a
  question.
- Leave out private things the plan doesn't need.
- If it isn't clear what should be saved, ask once, then save.

Afterwards, give the user the `url` that comes back, and say in a sentence what was saved.
