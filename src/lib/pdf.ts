// PDFs someone attached: their first page as a picture, and their pages in the reader. What draws
// them (pdf.js) is large, so it's only loaded where there is one.
import type { PDFDocumentLoadingTask, PDFPageProxy } from 'pdfjs-dist';

async function library() {
	const [pdf, { default: worker }] = await Promise.all([
		import('pdfjs-dist'),
		import('pdfjs-dist/build/pdf.worker.min.mjs?url')
	]);
	pdf.GlobalWorkerOptions.workerSrc = worker;
	return pdf;
}

/** Opens one; whoever opens it also calls `destroy` on what they get. */
export async function openPdf(url: string): Promise<PDFDocumentLoadingTask> {
	return (await library()).getDocument({ url });
}

/** Draws a page so many pixels wide on the screen. */
export function drawPage(page: PDFPageProxy, canvas: HTMLCanvasElement, width: number) {
	const dots = Math.min(2, devicePixelRatio || 1);
	const own = page.getViewport({ scale: 1 }).width;
	const viewport = page.getViewport({ scale: (width * dots) / own });
	canvas.width = Math.round(viewport.width);
	canvas.height = Math.round(viewport.height);
	const drawing = page.render({ canvas, viewport });
	return { done: drawing.promise, stop: () => drawing.cancel() };
}

/** The words of a page over its picture, to be chosen and copied. */
export async function layWords(page: PDFPageProxy, container: HTMLElement) {
	const { TextLayer } = await library();
	const layer = new TextLayer({
		textContentSource: page.streamTextContent(),
		container,
		viewport: page.getViewport({ scale: 1 })
	});
	await layer.render();
}

export type PageLink = { url: string; left: number; top: number; width: number; height: number };
/** The links of a page to other sites, where they are in percent of it. */
export async function linksOn(page: PDFPageProxy): Promise<PageLink[]> {
	const view = page.getViewport({ scale: 1 });
	const all = (await page.getAnnotations()) as { url?: string; rect: number[] }[];
	return all.flatMap(({ url, rect }) => {
		if (!url || !/^https?:\/\//i.test(url)) return [];
		const [ax, ay] = view.convertToViewportPoint(rect[0], rect[1]) as [number, number];
		const [bx, by] = view.convertToViewportPoint(rect[2], rect[3]) as [number, number];
		return [
			{
				url,
				left: (Math.min(ax, bx) / view.width) * 100,
				top: (Math.min(ay, by) / view.height) * 100,
				width: (Math.abs(bx - ax) / view.width) * 100,
				height: (Math.abs(by - ay) / view.height) * 100
			}
		];
	});
}

export type Cover = { src: string; pages: number };
const covers = new Map<string, Promise<Cover | null>>();
/** Its first page and how many there are; null when it can't be read. Kept while the app is open. */
export function coverOf(url: string, width: number): Promise<Cover | null> {
	const before = covers.get(url);
	if (before) return before;
	const made = (async () => {
		const task = await openPdf(url);
		try {
			const pdf = await task.promise;
			const canvas = document.createElement('canvas');
			const page = await pdf.getPage(1);
			await drawPage(page, canvas, width).done;
			return { src: canvas.toDataURL('image/jpeg', 0.85), pages: pdf.numPages };
		} finally {
			void task.destroy();
		}
	})().catch(() => {
		covers.delete(url);
		return null;
	});
	covers.set(url, made);
	return made;
}
