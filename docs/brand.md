# The Sketchroad brand

**Name:** Sketchroad, one word, one capital. **Line:** Draw the road to anything.

## The mark

An S that is a road, drawn with a pen: two uneven edges, the line down its middle, wide
where you stand and narrower the further it goes, with the flag at its end. The yellow
behind it is coloured in by hand and doesn't quite meet its pen line. Keep all of that.

- On its yellow tile (`static/logo.svg`): app icon, sign-in pages, profile pictures.
- With the name (`static/logo-wordmark.svg`, `-dark.svg` for dark backgrounds): everywhere
  there is room. The name is written in Kalam Bold, the hand the roads are written in.
- Under 48 px (`static/favicon.svg`, the header): the same road in a few thick strokes,
  because the two edges would run together.
- Leave a flag's width of space around it. No shadow, no gradient, no tilt.

In code: `Logo.svelte`; the paths and colours are in `#lib/brand.ts`.

### Asking ChatGPT for another one

Attach `static/icon-512.png` and paste:

> Draw a logo for "Sketchroad", an app where you draw any plan as a road with stops and a
> flag at the end. The attached picture is today's logo: keep the idea, draw it better.
> The mark is one winding road in the shape of a capital S, seen slightly from above, wide
> at the bottom left and narrow at the top right, where a small waving flag stands. It must
> look sketched by a person with a black felt pen: uneven line width, lines that overshoot
> a little, a dashed line down the middle of the road, the flag coloured in loosely. Not
> a clean vector icon, not 3D, no gradient, no shadow, no texture, no extra objects.
> It must not look like a dollar sign or a snake. Use only ink #101a2e, yellow #ffc72c and
> white. Put the mark on a yellow square with rounded, hand-drawn corners. Flat, centred,
> on a plain white background, 1024 by 1024, no text. It has to be readable at 32 pixels.

Then, in the same chat: "The same mark without the square, with the word Sketchroad beside
it in bold handwriting, on a transparent background."

## Colours

| Name   | Value     | For                                                      |
| ------ | --------- | -------------------------------------------------------- |
| Ink    | `#101a2e` | the road that's been walked, text                        |
| Road   | `#ffc72c` | the tile and the flag at the end of a road, nothing else |
| Pencil | `#1f66e5` | what can be clicked, and where you are now               |
| Paper  | `#f8fafc` | the page                                                 |

Yellow is for getting there. It's never a button or text: on white it can't be read.

In the dark it's a slate with chalk, never black: the sidebar lowest, then the page, then
cards, then menus, each a step lighter. The road is drawn stronger than by day. The flag
stays the same yellow.

## How it sounds

Plain words, short sentences, to one person. We say road, stop, step and flag. We don't
promise what the app can't do, and invent no numbers or users.
