# Sketchroad UI foundation

One set of rules so every page looks and behaves the same. When in doubt, use
less: fewer boxes, fewer words, one clear action.

## Page

A sticky top bar on every page holds the **breadcrumbs** on the left
(Home icon › Projects › Flat hunt; parents are links, the last part is not
and is shortened when long) and Search and Notes on the right. Breadcrumbs
come from the route in `app/Breadcrumbs.svelte`: add new routes there. No
"← Back" links.

Every page then starts with `PageHeader`:

- **Title**: `text-[1.75rem] font-semibold tracking-tight`, with air under it.
- **Description**: at most one short sentence, only on top-level pages.
- **Meta** (optional): small facts joined by `·` (e.g. "Last active 2h ago · 3 open").
- **Actions** (optional) on the right: at most one primary button.

Lists, timelines and cards use the full width (padding `px-4 sm:px-6 lg:px-10`).
Anything narrower than the page (Settings, a form on its own) is **centred**
(`mx-auto`), never left hanging on the left side. Pages with a side column use
`lg:grid-cols-[minmax(0,1fr)_20rem]` with `gap-10`.

## Calm, not crowded

Crowding comes from boxes, small type and tight gaps, not from the amount said.
Before removing anything: drop the box around it, set its text at 15px with
`leading-7`, and put more space _between_ groups (`mt-6`/`mt-7`) than _inside_
them (`mt-1`). One thing per card is large (its name); one is coloured (the next
step's label); the rest is muted. Cards have `p-6`/`p-7` and `gap-6` between them.

## The front page

`/` is for people without an account (the others go to Today). It is the product, not a
picture of it: `TryRoad` draws a real road from what is typed or pasted, keeps it in the
tab (`tried-road.ts`), and "Keep this road" opens it in the editor after signing up. The
page runs down its own road (`Reached`), inked as it's read; all of its text is there from
the start. Say only what's true today: no invented users, numbers or quotes.

## Tabs and filters

They look different because they do different things:

- `Tabs`: views of one thing (a project's timeline, open loops…). Underlined words.
- `FilterWord`: narrows a list. The page says what it shows in one sentence under
  its title, and the words that can change are the controls: "Every _open_ _to-do
  and question_ from _every project_." It goes in `PageHeader`'s `sentence`. The
  first option is the usual one; any other choice shows in the accent colour.
  No row of filter buttons, no tabs or segmented control to filter.

A project has five views, as tabs (`?view=`) right under its header: Timeline,
Roadmap, Open loops, Decisions and Reference, each full width. The column next to
the timeline starts with the next step (a card to tick, `NextStep`; on phones it is
above the writing box). With a road it's the road's own next line (`nextOnRoad`), never a
copy of it: a tick there is a tick on the road. The rest of the column is a short look
at the last three (three rows each, "See all" goes to the tab), so none of them
pushes another out of sight; on phones only the tabs are there.

## Roadmap

A project and its roadmap are one thing (`Roadmap.threadId` is unique and required).
They share a name and a description. The road holds how it's drawn: order, names,
pictures, pages, links (`RoadNode`). The project holds what's to be done: every stop and
step is a to-do there, every question an open question (`Item.nodeId`). Whether something
is done, and on which day, is always the to-do's to say.

- **Drawing a road makes a project**; a project that has none is drawn from its Roadmap
  tab, with its to-dos laid out as a start. There is one editor (`RoadEditor`), whichever
  way you came: `/roadmap/edit?project=…` leads to it.
- **A change on either side shows on the other** (`settle`, `putOnRoad`, `stepOnRoad`,
  `takeOffRoad` in `repositories/roadmaps.ts`): renaming, adding a step, dropping, filing
  somewhere else. To-dos not on the road are listed under it in the editor.
- **Taking a line off the road** removes its to-do only if the road wrote it
  (`Item.fromRoad`) and nothing was done with it. Otherwise it stays, off the road.

It is drawn by hand (`RoadMap`, geometry in `#lib/roadmap.ts`): what's ahead in
pencil (dashed line, thin rings), what's done gone over in ink, a stop's steps as
short strokes across the line after it. The road begins at the first stop, where you
start, and from every stop it goes on past that stop's own steps. Handwriting for numbers, phases and the goal, the
usual type for what has to be read. One accent colour, for where you are; no glow,
no gradients. The unsteady hand (`shaky`) is always unsteady in the same way.

The `/roadmap` page lists them all, each with its buttons in sight (`RoadRow`: phones have no
hover); pointing at one only livens it up: the way so far is drawn again. Each is one small line (`RoadLine`); one per
project. Any `FilterWord` with eight or more options can be searched. Today has one list,
"Next up": of each road its next stop, of a project without one its next step.

### Drawing one

Not a list of to-dos: a road for anything, and each stop is a page.

- **Starting** (`/roadmap/new`, `RoadStarts`): what is it for? Every card opens the same
  editor with an example to write over (`ROAD_STARTS`); a pasted list and an AI chat are
  there too. A new kind of start is one entry in `road-starts.ts`.
- **Drawing** (`RoadEditor`): it looks like the finished road, and you write on it. Enter
  makes the next stop. The small marks between rings are steps; a + after a stop adds a
  step to it, or another stop. A mark opens its step.
- **The road is a string, not a diagram** (`freeze`, `morph`, `bend` in `#lib/roadmap.ts`):
  it draws itself once when a new one opens, a new stop grows out of the line, a pulled
  ring bends it and it springs back. With reduced motion it just changes.
- **A ring's picture** comes from the stop's name (`iconFor`: "Flight to…" is a plane) until
  one is chosen by hand; stops already saved are left alone.
- **The bar at the bottom** holds everything about the whole road: Cancel, undo and redo,
  "Walk it", Save. It stays in the same place, on phones by the thumb. Nothing is asked
  before removing a stop: undo brings it back.
- **Walking it** (`WalkStop`): the road as it will be read, one stop at a time, inked as you
  go. Ticks there are only for trying. One handwritten tip at a time, until it's been done.
- **A stop** (`StopSheet`): words above it ("Day 1"), a picture in its ring
  (`road-icons.ts`), a free page (the shared rich editor) and under it its
  steps, with links, questions and "pick one" (`RoadNode.kind`). Boxes typed on the
  page become real steps.
- Links are never ticked, nor waited for; of a "pick one", one is enough. `road-draft.ts`
  goes between the editor, a pasted list (`parseOutline`) and what is saved.

`readRoad` in `#lib/outline.ts` is the only place that works out what is done. An open
question is never ticked off from the road; what was dropped isn't on it.

**"I'm stuck here"** (`StuckHere`, with an AI key only): two or three small steps for the stop
you're looking at, from the road, its page and what you say is in the way. Only what you pick is
put on the road (`addSteps`), before what's still to do there.

**A finished road is a keepsake** (`/roadmap/<id>/keepsake`): one tall picture in ink, with the
day each stop was reached and a photo from it (a reply's, else its page's), to save or share.
It's drawn on the server (`picture/keepsake.ts`, photos made small in `picture/photo.ts`) and only
its owner can load it: what is shared is the file.

### The journal

A stop that's done can be written about (`/journal/new?stop=…`, `JournalWriter`): one question at
a time (`SLOTS` in `#lib/journal.ts`, others at every stop), and beside it the page the answers
become (`JournalSheet`), or an empty page (`FreePage`: the usual writing box with its formatting as
buttons). Which one is asked first, with both explained; after that both stay in reach at the top
right, also when a page is changed later. The text of an empty page is one answer more (`FREE`), so points, pictures and export treat both alike. Until
it's saved it's kept in the browser.

- **Changing a page happens where it's read**: same columns, the title in its place, whichever way
  it was written. "Answer questions" is there too: an untouched page made of answers has them under
  their questions again; below anything written freely, new answers are added and nothing is lost.
- **One page a stop.** Reopened, a stop keeps its page and points; reached again, the popup offers to
  add to the page instead of writing another.

- **It looks like the rest**: `/journal` is a `List`, by road, with a small photo at the right; a page is laid out
  like a decision, with its own title at the top. Handwriting is only on the picture.
- **Points are for what is told, never for a tick** (`proven`): 10 a stop, the same for everyone,
  with or without AI. A tick is free and nothing is ever locked. No ranking.
- **Reaching a stop is a moment** (`streak/Moment.svelte`): whichever tick finishes a stop, on any
  page, opens one popup with two ways on: write about it for points, or move on without. The
  server says it (`reached`, from `ticking`); `postRoad` and `postItem` open it.
- **A streak counts the days someone moved on** (`#lib/streak.ts`): a ticked step or a written
  page. Two days off never break it; after that a restore brings it back, one to begin with and
  one more for every 100 points. It stands with the points in the top bar (`StandingMenu`), where
  they count up, and on Today (`TodayStreak`). It never scolds and nothing is red.
- **Private**: only its writer sees a page, also on a road walked together. Pages outlive their
  road (`road`, `stop` are its names then).
- **What is shared is a picture** (`picture/card.ts`, `SharePicture`), in four shapes and three
  colours, from one answer; its words can be copied to go under it. Nothing gets a public address.

**Copying** (`#lib/copy.ts`): a project, a roadmap, a stop, a step, or a line of a project, as
Markdown or JSON, always both. In a "⋯" menu it's `CopySub`; beside a stop or step, `CopyButton`.
Both forms are written from one plain object, so a new field goes in there. A project's comes
from `/projects/<slug>/copy`; no ids, and pictures with their whole address.

### Deleting a project

`DeleteProject` is the one dialog for it, in the project's menu and the roadmap's. It lists what
there is to keep (roadmap, notes, decisions, to-dos and questions), all ticked, so being quick
loses nothing. What's unticked goes for good; what's kept is just no longer in a project.

A roadmap that's kept needs its row in `Thread` to hold it, so that stays with `roadOnly` set.
Such a row is not a project: every list, picker and search of projects filters it out, its old
address leads to the roadmap, and nothing can be filed in it. "Make it a project again" undoes it.

### Walking together

One road, its owner's; everyone ticks it off for themselves (`repositories/walking.ts`).

- **An invitation is a link** (`/walk/<token>`, on the road's page). Whoever opens it signs in
  and walks along at `/roadmap/walk/<id>`: the same `OwnRoad`, with ticks of their own
  (`WalkTick`). The owner's ticks are the project's to-dos, as ever.
- **What the others see**: the road, its pages and pictures; of each other a first name and
  how far they are. Never the project, its to-dos, days or questions, nor an email address.
  `roadOf` is where the project is taken out: add nothing past it.
- On the road everyone is a letter in a ring (`PersonMark`), above the line where they are.
  Under it `WalkTogether` says where, what they reached last, and lets you wave. It isn't a
  race: no ranking, always in the order in which they came.
- It looks again every 30 seconds while the page is open.

### Published roadmaps

`/roadmap/publish` → (`/r/preview/<project>`) → `/r/<slug>`. A published roadmap is an
article (`RoadArticle`): the story, the road, then the same road down the page
(`SpineStop`, `SpineEnd`) with everything on it.

- **Publishing is writing on that page**, not filling in a form: it looks the same, and
  the card beside it holds the few settings. A new choice belongs where it shows.
- Its page (`RoadPage`, made by `makePage` in `#lib/published.ts`) holds only what was
  chosen. Stops start on the page, notes and decisions off it; sticky notes are never
  offered. Add a field to the page only if the publish page shows it.
- Publishing makes public what its owner just looked at, never something newer: from the
  preview by its `stamp`, from the editor by comparing the page (`seen`). Later
  edits stay private until "Publish changes". The address stays the same for good.
- The name on it is a public name the author types, never the account's name.
- **A link to it shows the road** (`/r/<slug>/picture.png`, `#lib/server/picture`): drawn
  with the same `ring` and `shaky` as the page, only from what's public. The publish page
  shows it too. Its letters are outlines of Kalam (`letters.ts`), which writes
  Latin and Devanagari; a name in another script is left out.
- **Readers** tick things off. Without an account that stays in their browser
  (`ticks.svelte.ts`), by keys made of the words (`readerKeys`), so it survives a new
  version of the page.
- **Adding it to one's own** (`/roadmap/add?from=<slug>`, `copyRoad`): a project of
  its own (or for one without a road), with the ticks, its own copies of the pictures, and a link back to where it came
  from (`fromSlug`, `fromAuthor`). Unpublishing doesn't touch copies.
- **Explore** (`/explore` for everyone, `/discover` inside the app, its own place in the menu, one component):
  only roads whose author switched it on (`listed`); others stay findable by link. No
  likes or followers: a road shows how many took it along.
  Explore is a grid of cards, each with its road in small (`RoadSketch`), inked when pointed at.
  Its "…" menu (`RoadCardMenu`) adds it to one's own, copies or shares the link, and reports it;
  on one's own card it leads to what's published, or takes it out of Explore.
- **Reporting** needs an account, one each. Three reports take a road out of Explore
  (`hiddenAt`) until someone looked at it (`update "PublishedRoad" set "hiddenAt" = null` and
  delete its `RoadReport`s, or unpublish it). The page itself and its author stay as they are.
- Login and register take `?next=`; only `safeNext` decides where that may lead.

## Reading

Anything long opens in one place, the reader (`reader/Reader.svelte`, opened with `read()`).

- **Pasted documentation** keeps its headings, lists, tables, links and code
  (`editor/from-html.ts`), up to `MAX_DOC` characters. Pasted in the box on Today it goes in
  the box, and Enter saves it as one note: never ask first. A chat is one note too, with a
  quiet "Make a plan of it" under the box; where a stop is named, it goes on that stop instead of becoming fifty stops.
- **Among other things it never shows whole**: use `LongText` instead of `Markdown` wherever
  somebody's own text can be long. It shows the beginning and "Read all of it".
- **Contents are ours** (`reader/Contents.svelte`), in the letters, size and spacing chosen for
  the text, made from the headings, or from lines in
  bold where there are none. The list its author wrote is left out while reading
  (`withoutContents`), never from what's saved. Beside the text on a wide screen, behind a
  button on a small one. The list holds still while scrolling, only its mark slides (no bold for
  the one being read: it re-wraps); in long ones what's under a heading is opened by hand.
- **Themes are the reader's own** (`#lib/reading.ts`): colours for the popup only, never for the
  app, with headings, bold and italics in shades of their own. A new one has to pass the
  contrast test beside it. Aa in the reader has the themes and the size, for everyone; the rest
  is under Settings → Reading, which leads back to the same line (`reader.away`).
- **Highlights and bookmarks** (`reader/Marks.svelte`, `#lib/marks.ts`): choosing words brings four
  colours, a click on coloured words changes or removes them, the bookmark in the head marks the
  place in sight (B; H highlights). All of them are behind the highlighter in the head. They're
  private, also on a road that's shared, and never change the text: a mark keeps its words and what
  stood before them, and is found again after an edit. Give `read()` and `LongText` a `doc`
  (`note:<id>`, `node:<id>`) wherever there is one; without it a text is known by how it begins.
  A new way of deleting notes or steps calls `forgetGone`. A highlight can have a note, written in
  the same bar; closing it any way keeps it, and a sign beside the line opens it.
- **It opens where one stopped** (`ReadPlace`), says so and offers the top. Not when a heading was
  asked for, and a text read to its end begins at the top again.
- **Reading time** (`reader/ReadingTime.svelte`, `#lib/reading-clock.ts`) counts only after "Start reading" (P): opening a
  text is only a look at it. Then the time runs in the head against the length ("4:05 of 9 min"). The contents stay on the
  left (behind a button only on a small screen). On the line under the head a dot shows where the time is against how far
  they've read, with "40 sec ahead", "2 min behind" or
  "on pace" in words, both ways alike; the size of the window is left alone, full
  screen is a choice of its own. Who read for two minutes without it is offered once to count them.
  It runs only with the reader
  open, its window in front and somebody there. Without a scroll, click, key or move of the mouse for
  as long as what's on the screen takes at their pace, and half as much again (1 to 3 min), it pauses:
  the reader goes dark and says "Paused" until they do anything. The clock never stands still without
  saying so. Back within 30 seconds, all of it counts; later not, but after two minutes or more they
  can say how much they read (all, half, none), and are believed. The clock in the head is a button
  that stops it by hand (P): just as dark, but only "Continue reading" or P goes on. A site's own page can't be looked into: it
  pauses after five minutes. Every bit is added to what was read before, and it's said as one thing
  with the length of the text: "4 of 51 min" (`progress`). The race can be hidden, and the time
  turned off, under Settings → Reading.
- **To start** is one bar at the bottom of the reader (`data-begin`), where everything it says
  appears: "Start reading", "Continue reading" when it was begun. Once it was finished it says how that went
  ("Finished today in 15 min", against the time expected, and the pace),
  with a quiet "Read again". Never that button with only the length beside it.
- **Finished** (`reader/Finish.svelte`, `ReadFinish`): "Done" stands at the end of every text, never in
  the head. It first tells how it went, and only "Yes, finished" saves. The steps the text is for can
  be ticked with it, then what was learned goes to the journal when the stop is done, else into a
  sticky note. The next time begins at 0; `ReadTime` keeps all of it.
- **How long a text takes** is each reader's own (`#lib/pace.ts`, `minutesToRead` in
  `reader/pace.svelte.ts`): 220 words a minute at first, then what they really take, measured by the
  words that go by at the top of the page. Jumps, skimming and breaks are left out, the last three
  hours of reading count. It changes only when a text is finished, and only for the others: one that
  was begun keeps the length it had then (`ReadBegun`, `wpmFor`). Lists get a number of words from
  the server, never minutes. Words are always `readingWords` (`#lib/docs.ts`), never a plain count: a word of
  code counts as 2, in a table as 1.5, a picture as 12 seconds and each one after it a second less
  (at least 3). The line under the head goes by the same, so code doesn't put anyone behind. Settings → Reading shows it and can start it over.
- **Full screen** (the button beside the X, or F) fills the screen with what is read; Esc leaves it
  first and closes the reader second.
- **The text has the focus** as soon as the reader opens, so the arrows, Space and Page Down scroll
  it; a button in the reader that was clicked gives it back at the next arrow.
- **A stop can end with a quiz** (`lib/quiz.ts`, `components/quiz/`): written in the editor by hand or
  by an AI, taken in one dialog from the road or from the moment the stop is reached. It's called a
  quiz everywhere; a "question" on a road is something still to find out. Getting all of it is 30
  points, a page about the stop 10. "Must be answered" is the only thing in the app that locks: later
  stops can't be ticked, on any road or through the API, and it's said wherever a road can be started.
  Answers leave the server only for the editor, or once the person gave theirs (`asAsked`,
  `forReaders`).
- **A note can be for a step** (`StepNote`, `repositories/reading.ts`): attached to any lines of any
  road, or to none, and still one note. From the step (the paperclip) one picks or writes a note, from
  a note (its menu) the step: one dialog for both (`AttachDialog`). It shows under the step as one row
  that opens the reader. What a step _says_ is on its page and seen by all who see the road; what's
  attached is only its writer's, also when the road is walked together or published.
- **Notes → Reading** lists what's long or attached (`ReadingList`), with only how it begins: whole
  texts are loaded when opened, never with a list. A long sticky note shows its beginning.
- **Links inside `data-reading`** open in the reader; ⌘-click opens a new tab. A link with a
  line of its own also has `ReadOrVisit` under it: one quiet line, Read here and the site's name, never buttons in
  boxes: a road has many of them. If a site can't be
  framed (`/frame` asks for its headers; many, like MDN and GitHub, refuse), the reader shows
  the page's text instead: `/frame/page` gets it for somebody signed in, `articleFrom` finds the
  article, and it's drawn by our own `Markdown`, never as their HTML. It says where it's from,
  nothing of it is kept, and a page that isn't given to us is not tried another way.
- **A road does what a project does.** What is pasted on the name of a stop or step but is no
  name (a picture, a chat, a page to read) goes on its page (`roadmap/attach.ts`); a step's note
  is the same writing box; an address in a name is its link. Whatever is added to notes in a
  project has to work in the editor, on the road, when publishing and as published.
- **Pictures** are small, with an X in the corner while writing; saved, a click shows them
  large in the reader (`data-picture`).
- **A PDF** is a card with its first page, its name and how many pages it has (`PdfCard`, `#lib/pdf.ts`),
  on a line of its own like a picture. A click opens its pages in the reader (`PdfPages`), where words can
  be copied and links open over it. Nothing of it is counted as reading yet.
- **A video** is found by its link (`videoOf` in `#lib/video.ts`: YouTube, Vimeo, Loom, TED, Streamable, and
  files like .mp4). Alone on its line, or as a bare address at either end of one, it's a card with its picture,
  title and length (`VideoCard`); inside a sentence and in lists it stays a link with a small play sign. On a
  step it says "Watch here". A click plays it in the reader (`VideoPlayer`), and nothing of it is counted as
  reading. To add a site, add it to `SITES`; the server only asks those for titles (`/frame/video`).
- **A file or video and the words with it are one note**: a line with only files, or a video's address, goes
  with the line above it, or else with the one below (`parseCapture`). Only an empty line keeps them apart.
  A list of videos stays one note for each.

## Showing people around

Two different things:

- **The tours** (`/tour`, `GuidedTour`, listed in `TourList`, steps in `tour-steps.ts`) walk
  through the app itself: one for each place in the menu, with its name and icon there, one to four
  steps, a sentence or two each.
  The first starts by itself once, for a new account on Today; /tour in the address, the
  search or the box on Today lists them all, and `/today?tour=<id>` starts one. A new part of
  the app gets a tour of its own, not one more step in another.
- **How to use it** (`/guide`, `tour.ts`) tells what it's good for, each use as a road.

## Looking back

`/today/week?to=<day>`: the seven days up to that day (`lookBack`), and the same in an email
once a week if switched on (`weekEmail` in Settings → Reminders, job `week`). It says what
moved, never what didn't: no scores or red numbers. On its day of the week Today has
one line that leads there.

## Activity

`/activity` lists what someone did, newest first, by day. The words are in `#lib/activity.ts`;
a new kind of entry gets its words there. Within a day they're under their project (or kind, or by
time: the last word of the sentence), the latest day open; ticking on and off is one line. Whatever changes something calls `record()`
(`repositories/activity.ts`) where the change is made, in the same transaction, so pages, the API
and connected assistants are all covered. Entries keep the names as they were and no database
relation, so they outlive what they're about. One entry for a pasted list, and for a text that
saves itself while it's typed. Looking, pinning and settings aren't activity.

## Settings

`/settings` is one list (`SettingsList`): each line says how it's set now and leads to its
topic, or changes on the spot. No second menu. The one way there is **Settings** at the
bottom of the sidebar; under it, your name is only a name, beside light/dark and log out. A
topic is a `SettingsShell` (its name; the breadcrumbs lead back) with `SettingsSection`s: what it's about on the left, the settings on the right, a line
between them and no boxes. A line inside is a `SettingRow`; on/off is a `Switch`. Save shows
once something changed. What's seldom needed (a new password, a webhook, deleting the account)
is a button that opens its form in place.

## Sections

Use `Section` for every titled block: a `text-sm font-semibold` heading, an
optional muted count, and an optional action on the right (a ghost `sm`
button or a small link). **No helper sentences under headings**: if something
needs explaining, it goes in the empty state or a tooltip.

Space between sections: `gap-10`. Heading to content: `mb-3`.

## Lists

Rows live inside `List`: one rounded, bordered card with dividers between
rows. A row is `px-4 py-3`; it never has its own border or background.

A row reads as: leading control → text → one line of meta → actions.

- **Leading control**: circle = to-do, dashed square = question, dot = note.
  Done items are struck through and muted; the control turns into a check.
- **Meta**: `text-xs text-muted-foreground`, facts separated by `·`.
  No pill badges for type or status: the control and a word in the meta say it.
- **Actions**: the `⋯` menu, always there. Whatever the line is, it has Edit and Delete; a to-do is
  edited where it stands, together with its steps. A stop and a step on one's own road have it too
  (`LineMenu`), on the page where they're read, not only in the editor.

Small events (a next step set, a project started) are quieter rows:
`py-2`, muted text, a small icon.

## Questions and reference notes

- A question never closes in one click: its control opens an answer box. It
  closes with an answer or a decision, or is dropped as no longer needed. The
  server refuses "done" without an answer.
- **Reference** lists a project's notes with a title or a `+tag`, grouped by
  tag. There is one kind of note and three ways to make it: `# Title +tag` in the
  writing box (its hint row says "also in Reference"), the form (`NoteDialog`),
  or many at once from Import a chat. Say so wherever one of them is offered.
- What's on the project's roadmap is in Reference too, by stop: its links and those
  written on its pages (`roadResources`), never the pages themselves. It's read from the road, never copied, so
  there is one place to change it: the road.
- A note tagged `+template` is what the project's new notes start with, so every
  project can have its own page layout. If there are several, the oldest counts.
- `NoteDialog` reads like a page: title, tags, text; a list of nothing but links
  shows as rows with their site; arrows go to the next note in the group.

## Sticky notes

A board that slides in over the right edge, like a drawer: the page under it doesn't
move, blur or dim, and keeps working. On a phone it fills the screen.
It scrolls one way, down. Notes hang in columns at their full height, so nothing has
to be opened to be read; pulling the board's left edge makes room for more columns.

- **Writing**: the blank sheet is always on top, and `⌘J` puts the cursor in it.
  Click a note and the caret is where you clicked. Enter is a new line. It saves by
  itself (`writing.svelte.ts`: one save at a time, in order, without a page refresh
  until the pen is down). Esc, `⌘Enter` or clicking away finishes.
- **Reading looks exactly like writing**: `NoteBody` draws the editor's own document
  with the editor's own styles. Change one and you change both. Boxes tick in place.
- **Keeping one in sight**: drag it by the paper (or use the pin) and it stays on the
  screen, on every page and above popups, until its X. It resizes by its corner, rolls
  up to its first line, and comes to the front on a click. Dropped on the board it goes
  back; on a pinned project or Open loops in the sidebar it moves there. A finger
  scrolls the board, so touch uses the menu.
- No scrollbars on paper: a stuck note too long for its size fades out.

A note is one of the app's cards with a wash of colour: the same corners, thin border, ink
and blue. Writing is in the app's font; only a note's headings are by hand (`font-hand`), as
titles are elsewhere. No tilt and no heavy shadow; one off the board floats like a menu.
Colours: `#lib/sticky.ts` and `.paper` / `.sheet` in `layout.css`. Positions and width are kept per browser.

- Timelines read oldest first; `?order=desc` puts the newest first.

## Buttons

A section's action that leads to another page is `outline` `sm` with an icon, so it's seen to be a
button; one that changes something in the section is `ghost`. Deleting is in the "⋯" menu, on the
page and on its card, never a line of its own under the text.

| Use                                     | Variant       | Size             |
| --------------------------------------- | ------------- | ---------------- |
| The one main action of a page or dialog | `default`     | default          |
| Other actions next to it                | `outline`     | default          |
| Toolbars, section actions, inside rows  | `ghost`       | `sm` / `icon-sm` |
| Deleting (only inside a confirm step)   | `destructive` | `sm`             |

Sizes: `default` and every field are 36px tall, `sm` 32px, `xs` 28px,
`lg` 40px; `icon`, `icon-sm`, `icon-xs` match them. Never set a height by hand.

Buttons that stand beside each other look alike: all outlined but the main one, the "⋯" of a
page header and Cancel too. A bare `ghost` next to an outlined button reads as plain text.

Icons go before the label at `size-4` (the button styles handle it).
Every place in the menu has a sign of its own (`app/icons`, drawn with `Drawn`: a 1.75 line, one part
filled a little). Use the same one wherever that place, or what it holds, is meant; Lucide for the rest.
Labels are verbs: "Save", "Record a decision", not "OK" or "Submit".

## Text and colour

- Body `text-sm` (lines of writing `text-[15px]`), meta `text-xs`, both on
  `text-foreground` / `text-muted-foreground`. Nothing smaller than `text-xs`.
- Colour means something: `primary` = interactive or current, `success` =
  done or decided, `warning` = overdue or going quiet, `destructive` = delete
  or an error. Everything else is neutral.

## Empty states

`Message` (`kind`: empty, none, lost, broken; each has its drawing), a short title
and one sentence. Error pages use it through `ErrorMessage`. In side columns use
`size="sm"`: a single muted line, no box.

## Controls

Use the shared controls, never the browser's own:

| Need                                           | Component                              |
| ---------------------------------------------- | -------------------------------------- |
| Choose one of a few values                     | `Picker` (`app/Picker.svelte`)         |
| A date                                         | `DateField` (calendar popover)         |
| Free text with suggestions                     | `ComboField`                           |
| One of a few options worth seeing side by side | `Choice` (`app/Choice.svelte`)         |
| Extra detail behind one line                   | `Disclosure` (`app/Disclosure.svelte`) |
| What opens under a line                        | `Fold` (`app/Fold.svelte`)             |
| Tick something in a list                       | `Checkbox` (`ui/checkbox`)             |
| Turn a setting on or off                       | `Switch` (`ui/switch`)                 |
| Narrow a list                                  | `FilterWord`                           |
| Text                                           | `Input` / `Textarea`                   |

Each one takes `name` and posts as a normal form field. All of them are on
the development page `/dev/ui`, in light and dark.

## Dialogs

- Every popup is `Dialog.Content` with one of three shapes: `modal`
  (default, centred; `size` sm / default / lg / xl), `panel` (top right) or `drawer` (mobile menu). On phones, modals and panels open
  as a bottom sheet.
- Layout: `Dialog.Header` (title, one-line description), the body, then
  `Dialog.Footer`: Cancel (`outline`) and the main action (`default`) on the
  right; a delete action, if any, on the left.
- When the body can be long, wrap it in `Dialog.Body` inside a
  `flex min-h-0 flex-col` form: it scrolls, the title and buttons stay in place.
  Prefer a wider dialog with two columns to a tall one.
- Never use the browser's `confirm()`. Ask with
  `await confirm({ title, description, confirmLabel, destructive })` from
  `app/confirm.svelte.ts`, or `ConfirmAction` for a form action.
- Deleting a line or a note doesn't ask: it hides at once with an Undo
  toast (`deleteWithUndo`). Ask only for big things (a project, a key) or
  things that can't be undone.

## Forms

Wrap each field in `Field` (label above, "optional" hint, first error
under it). Labels above inputs, `grid gap-1.5`. Optional fields say "optional" next to
the label. Errors show under the field in `text-destructive`. Save buttons
appear at the end of the form, primary first.

## Writing

Every place you write uses the same tools (`CaptureBar` for new lines,
`TextEditor` for replies and longer fields; the logic is in
`#lib/capture/editor.ts`):

- `#` suggests projects, `@` suggests dates, `/` at the start of a line opens
  headings, lists, to-do, question, quote, code block and divider.
- `+word` is a tag: it stays in the text, shows as a chip linking to
  Knowledge filtered by it, and is stored in `Item.tags`.
- Paste, drop or the paperclip adds an image or file (`/files/:id`, owner
  only); images show inline, other files as links.
- Pictures in a pasted page are copied into the user's files (`copyPictures`,
  `POST /files/copy`), never loaded from the other site. One that can't be
  copied (SVG, over 5 MB, not public) stays a link. The size it was shown at stays with
  it, as `![alt](/files/id "848x640")`; the box and cards show it smaller, never stretched.
- Enter saves a plain line; it continues a list, and adds lines inside a code
  block or a note that starts with a heading. Shift+Enter is always a new
  line, ⌘/Ctrl+Enter always saves.
- Focus never changes a control's size (no rows appearing on focus): only
  colour and a ring drawn as a shadow. The capture box's hint row is always
  there, one line high.
- Pasted Markdown shows formatted at once, and a `.md` file dropped in is read as
  text. A document with parts or code stays one note. Several lines copied from
  VS Code or LeetCode become a code block in their language.
- Code blocks are `CodeBlock.svelte`. JavaScript, TypeScript and Python have Run:
  what they print shows in a terminal below, where more lines can be typed.
  The code runs in `#lib/code/sandbox.ts`: a worker in a hidden frame with an
  origin of its own, which can reach no address but the one its language is
  loaded from (pinned, jsDelivr), for 10 seconds at most. Other languages would
  need a server to run on. Shell blocks look like a terminal and don't run.
- Text is stored as Markdown and shown with `Markdown.svelte` (elements only,
  never raw HTML; links only http/https).

## Ask

`/knowledge/ask` is a chat with the user's own AI (`#lib/chat.ts`, `/ai/chat`). With
"Use my notes" on, `choosePassages` picks the user's lines that fit the question
(matching words, rare ones first, then the newest; at most 30,000 characters) and
they are sent along with a number each. The model marks what it used as `[n3]`;
the server turns the marks into `[1]` and a list of links, and drops made-up ones.
Answers stream in, a stopped one is kept. The chat never changes anything: "Save as
note" opens the note form filled in, and "Make a project or to-dos of this chat"
goes through Import a chat. Tests use a stand-in provider (`tests/smoke/fake-ai.mjs`).

## Import a chat

`/import` turns a pasted chat into lines. Every option in
`CONVERSATION_ACTIONS` (`#lib/conversations.ts`) gives the same draft, checked
on one screen before saving, so a new option is one entry there. With an API
key Sketchroad asks the model; without one the user copies the same instructions and
pastes the answer back, which opens by itself when it is right. Three stages, always
visible: Paste, Choose, Check. The default is a new project, because lines in no
project are hard to find again; three or more to-dos land on the Roadmap tab.
A whole chat pasted into any writing box is recognised (`looksLikeConversation`)
and carried here, so Today is the way in.

## Keyboard

`⌘K` search (what you've written as you type, then pages and actions; `/tour` lists the tours), `⌘J` sticky notes, `C` write, `/` search, `G` then a
letter to jump, `?` lists them (`app/Shortcuts.svelte`). Shortcuts pause
while typing or while a dialog is open.

## The tour

`/tour` for everyone, `/guide` inside the app: one road per use, from `src/lib/tour.ts`. The pictures
are of the real app. Retake them when a page changes: `BASE=… DB=… node tests/smoke/tour-pictures.mjs`.
