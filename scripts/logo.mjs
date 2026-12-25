// Makes the logo's files in static/ from the shapes in src/lib/brand.ts: pnpm logo
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { logoSvg } from '../src/lib/brand.ts';

const here = new URL('../static/', import.meta.url);
const put = (/** @type {string} */ name, /** @type {string | Uint8Array} */ data) =>
	writeFileSync(new URL(name, here), data);
await initWasm(
	readFileSync(createRequire(import.meta.url).resolve('@resvg/resvg-wasm/index_bg.wasm'))
);
const png = (/** @type {string} */ svg, /** @type {number} */ width) =>
	new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();

put('logo.svg', logoSvg('tile'));
put('logo-wordmark.svg', logoSvg('light'));
put('logo-wordmark-dark.svg', logoSvg('dark'));
put('favicon.svg', logoSvg('small'));
put('favicon-32x32.png', png(logoSvg('small'), 32));
put('favicon-48x48.png', png(logoSvg('small'), 48));
put('icon-192.png', png(logoSvg('tile'), 192));
put('icon-512.png', png(logoSvg('tile'), 512));
put('icon-maskable-512.png', png(logoSvg('cut'), 512));
put('apple-touch-icon.png', png(logoSvg('full'), 180));
