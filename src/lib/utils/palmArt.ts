/*
 * The palm silhouettes the site draws with.
 *
 * They ship as plain SVG in `static/palms`, so the shapes stay editable. The
 * canvases that draw them need a flat ink, so each silhouette is loaded once
 * and re-tinted a colour at a time (see `tintPalm`) rather than relying on CSS
 * filters, which would smear the halftone printing them.
 */

export interface PalmSprite {
	canvas: HTMLCanvasElement;
	width: number;
	height: number;
}

export const PALM_ART = [
	'/palms/palm-3.svg',
	'/palms/palm-1.svg',
	'/palms/palm-4.svg',
	'/palms/palm-2.svg'
] as const;

const images = new Map<string, Promise<HTMLImageElement>>();

export function loadPalm(url: string): Promise<HTMLImageElement> {
	let pending = images.get(url);
	if (!pending) {
		pending = new Promise((resolve, reject) => {
			const img = new Image();
			img.decoding = 'async';
			img.onload = () => resolve(img);
			img.onerror = () => reject(new Error(`Could not load palm art: ${url}`));
			img.src = url;
		});
		images.set(url, pending);
	}
	return pending;
}

/** Paint a silhouette in one flat colour, at the given height in pixels. */
export function tintPalm(source: HTMLImageElement, ink: string, height: number): PalmSprite {
	const ratio = source.naturalWidth / source.naturalHeight || 0.68;
	const h = Math.max(8, Math.round(height));
	const w = Math.max(8, Math.round(h * ratio));
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext('2d');
	if (ctx) {
		ctx.drawImage(source, 0, 0, w, h);
		ctx.globalCompositeOperation = 'source-in';
		ctx.fillStyle = ink;
		ctx.fillRect(0, 0, w, h);
	}
	return { canvas, width: w, height: h };
}
