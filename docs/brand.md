# The Sketchroad brand

**Name:** Sketchroad, one word, one capital. **Line:** Draw the road to anything.

## The mark

A road that is an S, with the flag at its end, drawn with a thick pen: rounded ends, sides
that aren't quite straight. White on a blue tile, its middle line dashed in the same blue.
Traced from the drawing chosen in December 2026; don't redraw it, use the files.

- On its tile (`static/logo.svg`): app icon, menu, sign-in pages, profile pictures.
- With the name (`static/logo-wordmark.svg`, `-dark.svg` for dark backgrounds): wherever
  there is room. The name is lettering of its own, not a font: never type it beside the mark.
- At 48 px and less as an icon (`static/favicon.svg`): the same, with fewer dashes.
- Leave a flag's width of space around it. No shadow, no gradient, no tilt, no other colour.

In code: `<Logo />`, or `<Logo name />` with the name. The shapes and colours are in
`#lib/brand.ts`; `pnpm logo` makes the files in `static/` from them.

## Colours

| Name   | Value     | For                                                     |
| ------ | --------- | ------------------------------------------------------- |
| Ink    | `#101a2e` | the road that's been walked, text                       |
| Road   | `#ffc72c` | the flag at the end of a road, nothing else             |
| Pencil | `#1f66e5` | the brand: the logo, what can be clicked, where you are |
| Paper  | `#f8fafc` | the page                                                |

Yellow is for getting there. It's never a button or text: on white it can't be read.

In the dark it's a slate with chalk, never black: the sidebar lowest, then the page, then
cards, then menus, each a step lighter. The road is drawn stronger than by day. The flag
stays the same yellow.

## How it sounds

Plain words, short sentences, to one person. We say road, stop, step and flag. We don't
promise what the app can't do, and invent no numbers or users.
