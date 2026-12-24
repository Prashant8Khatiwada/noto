import { initWasm, Resvg } from '@resvg/resvg-wasm';
import wasm from '@resvg/resvg-wasm/index_bg.wasm?url&inline';

let ready: Promise<void> | undefined;

/** An SVG as a PNG. Letters have to be outlines already (letters.ts): there are no fonts. */
export async function toPng(svg: string, zoom = 1): Promise<Uint8Array<ArrayBuffer>> {
	// The library is in the server's own code, so it works wherever the app is hosted. It
	// starts once per process; while developing, this file can load again without it.
	await (ready ??= initWasm(Buffer.from(wasm.split(',')[1], 'base64')).catch((e: Error) => {
		if (!e.message.startsWith('Already initialized')) throw e;
	}));
	const drawing = new Resvg(svg, { fitTo: { mode: 'zoom', value: zoom } });
	const image = drawing.render();
	const png = new Uint8Array(image.asPng());
	image.free();
	drawing.free();
	return png;
}
