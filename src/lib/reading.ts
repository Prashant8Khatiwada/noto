// How long texts look in the reader: colours for tired eyes, and the size and shape of the
// text. Kept in the browser, like light and dark.
import { z } from 'zod';

type Colours = {
	dark: boolean;
	page: string;
	/** boxes on the page: code, the head of a table */
	box: string;
	line: string;
	ink: string;
	soft: string;
	/** links and buttons */
	link: string;
	// what's what in a text
	h1: string;
	h2: string;
	h3: string;
	bold: string;
	italic: string;
	// code
	word: string;
	string: string;
};
export type Theme = { id: string; name: string; colours: Colours | null };

export const THEMES = [
	// shown three in a row: the app's own and the darkest, the light, the softer dark
	{ id: 'app', name: 'Like the app', colours: null },
	{
		// near black and no tint, white headings: like documentation in the dark
		id: 'dark',
		name: 'Dark',
		colours: {
			dark: true,
			page: '#0c0d10',
			box: '#16181f',
			line: '#282b34',
			ink: '#c8cbd2',
			soft: '#9195a0',
			link: '#5eaef7',
			h1: '#ffffff',
			h2: '#f4f6fa',
			h3: '#e3e7ef',
			bold: '#eef0f4',
			italic: '#d6def0',
			word: '#6cb2f5',
			string: '#58c596'
		}
	},
	{
		id: 'midnight',
		name: 'Midnight',
		colours: {
			dark: true,
			page: '#1b2132',
			box: '#262e43',
			line: '#39425b',
			ink: '#d4daea',
			soft: '#a2acc4',
			link: '#9dbcf7',
			h1: '#a9c4f8',
			h2: '#c6b3f0',
			h3: '#92d0d6',
			bold: '#f0ddb0',
			italic: '#e5b8d0',
			word: '#bda9f2',
			string: '#9bd3b0'
		}
	},
	{
		id: 'paper',
		name: 'Paper',
		colours: {
			dark: false,
			page: '#faf4e6',
			box: '#f2e9d5',
			line: '#e2d6bd',
			ink: '#3a3127',
			soft: '#6b5e4d',
			link: '#8a4513',
			h1: '#7c3a10',
			h2: '#85491c',
			h3: '#665614',
			bold: '#5c2c0c',
			italic: '#4f5a24',
			word: '#8a3b22',
			string: '#4c6020'
		}
	},
	{
		id: 'sage',
		name: 'Sage',
		colours: {
			dark: false,
			page: '#d9e8d0',
			box: '#c9dcbe',
			line: '#aec7a1',
			ink: '#1d2c20',
			soft: '#40513f',
			link: '#17553a',
			h1: '#0f4a2d',
			h2: '#13524b',
			h3: '#474d0c',
			bold: '#0d3d22',
			italic: '#5c3f12',
			word: '#174c63',
			string: '#40510a'
		}
	},
	{
		id: 'lavender',
		name: 'Lavender',
		colours: {
			dark: false,
			page: '#f4f1f9',
			box: '#e9e4f2',
			line: '#d8d0e6',
			ink: '#302c3d',
			soft: '#625b75',
			link: '#5a3fa0',
			h1: '#563a96',
			h2: '#7d3a78',
			h3: '#37588f',
			bold: '#43296f',
			italic: '#83395a',
			word: '#6237a5',
			string: '#2c6352'
		}
	},
	{
		id: 'quiet',
		name: 'Quiet',
		colours: {
			dark: true,
			page: '#3a3a3c',
			box: '#454548',
			line: '#5b5b60',
			ink: '#efeff1',
			soft: '#c0c0c6',
			link: '#b4cbea',
			h1: '#f3e3c6',
			h2: '#c4d8e6',
			h3: '#cfd9b8',
			bold: '#fbf3df',
			italic: '#e2cbd6',
			word: '#cfc1ea',
			string: '#c0d8b0'
		}
	},
	{
		id: 'dusk',
		name: 'Dusk',
		colours: {
			dark: true,
			page: '#2a2521',
			box: '#36302a',
			line: '#4b423a',
			ink: '#e4d9c9',
			soft: '#b7a996',
			link: '#e5ae74',
			h1: '#f0bc82',
			h2: '#e3a793',
			h3: '#d2be7e',
			bold: '#f6dcb8',
			italic: '#d5bfd0',
			word: '#e9a884',
			string: '#bccb8c'
		}
	},
	{
		id: 'forest',
		name: 'Forest',
		colours: {
			dark: true,
			page: '#1f2925',
			box: '#2a3631',
			line: '#3c4b44',
			ink: '#d6e1d9',
			soft: '#a1b3a8',
			link: '#8fd0a5',
			h1: '#a4d8b0',
			h2: '#8ccdc3',
			h3: '#d2cd90',
			bold: '#e6eec8',
			italic: '#b6d2e2',
			word: '#8fcbdc',
			string: '#cbd48e'
		}
	}
] as const satisfies Theme[];

export const SIZES = [15, 16, 17, 18, 20, 22, 24];
export const FONTS = [
	{ value: 'sans', label: 'Plain', css: 'var(--font-sans)' },
	{
		value: 'serif',
		label: 'Like a book',
		css: "'Iowan Old Style', Charter, 'Palatino Linotype', Georgia, serif"
	}
] as const;
export const SPACES = [
	{ value: 'close', label: 'Close', css: '1.55' },
	{ value: 'usual', label: 'Usual', css: '1.75' },
	{ value: 'airy', label: 'Airy', css: '2' }
] as const;
export const WIDTHS = [
	{ value: 'narrow', label: 'Narrow', css: '36rem' },
	{ value: 'usual', label: 'Usual', css: '44rem' },
	{ value: 'wide', label: 'Wide', css: '58rem' },
	{ value: 'full', label: 'Full', css: 'none' }
] as const;

const one = <T extends readonly { value: string }[]>(list: T) =>
	z.enum(list.map((x) => x.value) as [T[number]['value'], ...T[number]['value'][]]);

/** What's kept. Anything missing or unknown is as usual, and the rest still counts. */
export const lookSchema = z.object({
	theme: z.enum(THEMES.map((t) => t.id)).catch('app'),
	/** headings, bold and italics in colours of their own */
	colours: z.boolean().catch(true),
	size: z
		.number()
		.refine((n) => SIZES.includes(n))
		.catch(17),
	font: one(FONTS).catch('sans'),
	space: one(SPACES).catch('usual'),
	width: one(WIDTHS).catch('usual'),
	/** how long one reads is counted */
	time: z.boolean().catch(true),
	/** and shown against how far they are: ahead or behind */
	race: z.boolean().catch(true)
});
export type Look = z.infer<typeof lookSchema>;
export const USUAL: Look = lookSchema.parse({});

export const themeOf = (id: string): Theme => THEMES.find((t) => t.id === id) ?? THEMES[0];
const css = <T extends { value: string; css: string }>(list: readonly T[], value: string) =>
	list.find((x) => x.value === value)?.css;

const inline = (vars: Record<string, string>) =>
	Object.entries(vars)
		.map(([k, v]) => `${k}:${v}`)
		.join(';');

/** A theme for whatever is inside: the app's own colour names, set to the theme's colours. */
export function themeStyle(id: string, colours = true): string {
	const c = themeOf(id).colours;
	if (!c) return '';
	const vars: Record<string, string> = {
		'color-scheme': c.dark ? 'dark' : 'light',
		'background-color': c.page,
		color: c.ink
	};
	const set = (value: string, ...names: string[]) => {
		for (const n of names) vars[`--color-${n}`] = value;
	};
	set(c.page, 'background', 'popover', 'card', 'primary-foreground');
	set(c.ink, 'foreground', 'popover-foreground', 'card-foreground');
	set(c.ink, 'accent-foreground', 'secondary-foreground');
	set(c.box, 'muted', 'accent', 'secondary');
	set(c.soft, 'muted-foreground', 'code-comment');
	set(c.line, 'border', 'input');
	set(c.link, 'primary', 'ring');
	set(c.word, 'code-word');
	set(c.string, 'code-string');
	if (colours)
		for (const k of ['h1', 'h2', 'h3', 'bold', 'italic'] as const) vars[`--read-${k}`] = c[k];
	return inline(vars);
}

/** The size and shape of the text. */
export const textStyle = (look: Look) =>
	inline({
		'--read-size': `${look.size / 16}rem`,
		'--read-line': css(SPACES, look.space) ?? '',
		'--read-font': css(FONTS, look.font) ?? '',
		'--read-width': css(WIDTHS, look.width) ?? ''
	});
