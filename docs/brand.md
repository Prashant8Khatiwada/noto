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

### The next logo: blue

Decided: the brand is the app's own blue, not yellow. The tile above is replaced once the new
logo is drawn. Give this to whoever draws it, and don't attach the old one:

> Design a logo for "Sketchroad", an app where you draw any plan as a road, with stops along
> the way and a flag at the end.
>
> The idea: one winding road that forms a capital S, ending in a small flag. It should look
> like a person drew it quickly and confidently with a thick felt pen: slightly uneven lines,
> rounded ends, small imperfections. Friendly and simple, like a doodle in a good notebook.
>
> Colours, only these: blue #1f66e5 (the main colour), white #ffffff, dark ink #101a2e, and
> yellow #ffc72c for the flag only. The background tile is blue, the road is white, its middle
> line is dashed in blue. No other yellow anywhere.
>
> Shape: a square tile with softly rounded, slightly hand-drawn corners. The S fills most of
> it, with even space around it. Few, thick strokes: it must be clear at 32 pixels.
>
> Avoid: gradients, shadows, 3D, textures, glossy effects, thin details, extra objects such as
> pencils, pins, mountains or cars, and anything that looks like a dollar sign, a snake or a
> stock icon. No text inside the tile.
>
> First show me 4 clearly different versions of this idea side by side, on a white background.

When one is chosen, in the same chat:

> Use version [number]. Make these as separate images, with exactly the same drawing in each:
>
> 1. The tile alone, 1024 by 1024, transparent outside the tile.
> 2. The road and flag without the tile, in blue #1f66e5 with the yellow flag, transparent
>    background.
> 3. That mark with the word "Sketchroad" to its right in bold, neat handwriting, ink #101a2e,
>    transparent background.
> 4. The same as 3 for dark backgrounds, with the word in white.

An SVG is best if they can make one. A large PNG is enough.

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
