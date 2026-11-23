import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ImageResponseOptions } from '@ethercorps/sveltekit-og';

/**
 * Load the static Allo faces for Satori/OG rendering.
 *
 * Satori rejects the variable WOFF2, so the OG routes use the matching static
 * OTFs (served from /static/fonts). The routes are prerendered at build time,
 * so reading from the project's static directory is enough.
 */
export async function loadAlloFonts(): Promise<
	NonNullable<ImageResponseOptions['fonts']> | undefined
> {
	try {
		const faces = [
			{ file: 'Allo-Regular.otf', weight: 400 as const },
			{ file: 'Allo-Medium.otf', weight: 500 as const },
			{ file: 'Allo-Bold.otf', weight: 700 as const }
		];

		const fonts = await Promise.all(
			faces.map(async ({ file, weight }) => {
				const buffer = await readFile(join(process.cwd(), 'static', 'fonts', file));
				const data = buffer.buffer.slice(
					buffer.byteOffset,
					buffer.byteOffset + buffer.byteLength
				) as ArrayBuffer;

				return { name: 'Allo', data, weight, style: 'normal' as const };
			})
		);

		return fonts;
	} catch (error) {
		console.warn('[og] Could not load the Allo font, using the OG default', error);
		return undefined;
	}
}
