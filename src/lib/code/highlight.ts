// Colours for code, kept to three: comments, texts and keywords. Not a parser: good enough
// to read by, for the languages people note down.

export type Piece = { k: '' | 'comment' | 'string' | 'word' | 'number'; v: string };

const WORDS =
	'abstract and as assert async await bool boolean break case catch char class const constexpr continue def default del delete do double elif else enum except export extends extern False final finally float fn for from func function global go if impl implements import in include instanceof int interface is lambda let long match mod mut namespace new nil None nonlocal not null nullptr operator or package pass private protected pub public raise range return self short signed static string struct super switch template this throw throws trait True true false try type typedef typeof union unsigned use using var virtual void when where while with yield select insert update delete from join on group order by limit create table values into set';
const KEYWORDS = new Set(WORDS.split(' '));
const HASH = /^(py|python3?|rb|ruby|sh|bash|shell|zsh|yaml|yml|toml|r|perl|dockerfile|makefile)$/i;
const DASHES = /^(sql|lua|haskell|hs)$/i;
const NONE = /^(|text|txt|plain|plaintext|md|markdown|console|terminal|diff|output)$/i;

const STRINGS = String.raw`"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|\x60(?:\\[\s\S]|[^\x60\\])*\x60?`;
const REST = String.raw`(?<number>\b\d[\w.]*)|(?<word>[A-Za-z_$][\w$]*)`;

const reader = (comment: string) =>
	new RegExp(`(?<comment>${comment})|(?<string>${STRINGS})|${REST}`, 'g');
const C_LIKE = reader(String.raw`\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)`);
const WITH_HASH = reader(String.raw`#[^\n]*`);
const WITH_DASHES = reader(String.raw`--[^\n]*`);

const MAX = 30_000; // longer than this is a file, not a note: leave it plain

export function highlight(code: string, lang: string): Piece[] {
	if (NONE.test(lang) || code.length > MAX) return [{ k: '', v: code }];
	const re = HASH.test(lang) ? WITH_HASH : DASHES.test(lang) ? WITH_DASHES : C_LIKE;
	const sql = /^sql$/i.test(lang);
	const out: Piece[] = [];
	const say = (k: Piece['k'], v: string) => {
		const last = out.at(-1);
		if (last?.k === k) last.v += v;
		else if (v) out.push({ k, v });
	};
	let at = 0;
	for (const m of code.matchAll(re)) {
		say('', code.slice(at, m.index));
		at = m.index + m[0].length;
		const g = m.groups!;
		if (g.comment) say('comment', m[0]);
		else if (g.string) say('string', m[0]);
		else if (g.number) say('number', m[0]);
		else say(KEYWORDS.has(sql ? m[0].toLowerCase() : m[0]) ? 'word' : '', m[0]);
	}
	say('', code.slice(at));
	return out;
}
