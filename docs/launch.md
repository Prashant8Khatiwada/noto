# Launching Sketchroad

## Who first

**People who asked an AI for a plan and then lost it in the chat.** Learners, people
changing careers, people making something on the side. They have the plan already, they
feel the problem, and Sketchroad solves it in one paste. Everyone else can come later.

One sentence: _You asked ChatGPT for a roadmap. Sketchroad is where you walk it._

What makes it different, in this order:

1. The road is drawn by hand and inked as you go. People remember it, and it films well.
2. It works in ten seconds, on the front page, without an account.
3. After three weeks away it still knows what's next, and why you chose it.

Don't lead with: notes, tasks, "second brain", AI. Others own those words.

## Before anyone is sent there

- [ ] Online at its own address, with `APP_URL` set to it, and HTTPS
- [ ] The host chosen: `adapter-auto` only knows some of them, others need their own adapter
- [ ] `ENCRYPTION_KEY`, `CRON_SECRET`, `RESEND_API_KEY` and `EMAIL_FROM` set; one digest received
- [ ] sketchroad.com bought (and .app), the name searched in the trademark registers, and the
      app running on it over https, with `APP_URL` set to it
- [ ] Google Search Console and Bing Webmaster Tools: add the site, send them `/sitemap.xml`
- [ ] The front page and one road tried in Google's Rich Results Test, and as a link in a chat
- [ ] "Forgot your password?" tried once with a real email
- [ ] A privacy page and terms, with your name and address in them
- [ ] An address for questions, in the footer
- [ ] `pnpm db:backup` every day, and one backup restored to see that it works
- [ ] "I'm stuck here" and Import tried with a real AI key
- [ ] Sketchroad's own ten roads in Explore: `pnpm official hello@your-domain` with the live
      settings (see operations.md). Read them once first, they carry Sketchroad's name. Two or three
      of your own beside them say more than all ten
- [ ] Five people watched while they use it. Say nothing. Fix what stops them

## The order

1. **Five people**, watched. **Then twenty**, invited one by one, asked after a week: "What
   would you miss if it were gone?"
2. **Small places** where the plan problem is talked about: communities for learning to
   code, for language learners, for side projects. Read the rules first; many forbid
   promotion. Answer someone's question with a road, not with an advert.
3. **Show HN**, on a weekday, when you can answer for the whole day.
4. **Product Hunt**, a week or more later, with what you learnt.

Then every week: one useful road published in Explore, and one short clip. Every public
road is a page of its own that search engines find and that shows its picture when shared.

## The clip (20 seconds, no voice)

1. A long AI answer with a plan in it. Select, copy.
2. Sketchroad's front page. Paste. The road draws itself.
3. Click two stops: pencil turns to ink.
4. The finished keepsake. Words: "Every plan is a road. Draw yours."

## Words to start from

Change them to how you talk. Only say what's true on the day.

**Show HN**

> Show HN: Sketchroad – paste a plan, get a hand-drawn road you can walk
>
> I kept asking ChatGPT for plans and then losing them in the chat. So I made Sketchroad: you
> paste the plan (or write it line by line) and it becomes a road, drawn as if by hand.
> What's ahead is in pencil, what you've done is inked.
>
> You can try it on the front page without an account. Behind it is a full project: every
> stop is a to-do with notes, open questions, and decisions with their reasons.
>
> AI is optional and uses your own key. It's SvelteKit and Postgres; the roads are SVG.
> I'd love to hear where it confused you.

**Product Hunt**

> Tagline: Every plan is a road. Draw yours.
>
> Paste the plan an AI gave you and walk it, stop by stop. Sketchroad remembers how far you got,
> what comes next and why, lets a friend walk along, and turns the finished road into a
> picture to keep.

**A short post**

> You asked ChatGPT for a 6-month plan. Where is it now?
>
> I made a place to walk it. Paste it, and it becomes a road. [clip]

**To one person**

> You told me you're learning ___. I made something that turns a plan into a road you tick
> off. Would you try it for five minutes while I watch? I'm looking for what's confusing.

## What to count

| Question                               | Good sign after the first 100 people   |
| -------------------------------------- | -------------------------------------- |
| Do visitors draw a road?               | They write a second stop               |
| Do they keep it?                       | "Keep this road" leads to a saved one  |
| Do they come back? **This one counts** | They tick something in the second week |
| Do they bring someone?                 | An invitation or a published road      |

Returning in the second week matters more than sign-ups. If people draw but don't return,
fix reminders and Today before looking for more visitors.

## Not before launch

A drawing board. Sketchroad can't use what's in a drawing (no to-dos, no questions, no reasons),
and it would blur the one thing people remember. Look again only if several people ask.
