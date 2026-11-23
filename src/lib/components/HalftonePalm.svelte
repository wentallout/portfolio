<script lang="ts">
	import { onMount } from 'svelte';
	import { PALM_ART, loadPalm } from '#lib/utils/palmArt.js';

	let { flip = false, seed = 1 }: { flip?: boolean; seed?: number } = $props();

	let host: HTMLDivElement;
	let canvas: HTMLCanvasElement;

	/*
	 * One palm from `static/palms`, printed the same way as the hero: shaded into
	 * a small alpha buffer, then stamped as one dot per cell, the dot's size the
	 * leaf's weight there. The ink is the theme's foreground eased toward the
	 * page, so the tree belongs to the page in either mode. It leans on a slow
	 * gust, pivoting at the foot of the trunk.
	 */
	onMount(() => {
		const surface = canvas.getContext('2d');
		const buffer = document.createElement('canvas');
		const bctx = buffer.getContext('2d', { willReadFrequently: true });
		if (!surface || !bctx) return;
		const ctx = surface;
		const offCtx = bctx;

		type RGB = [number, number, number];

		const probe = document.createElement('canvas');
		probe.width = probe.height = 1;
		const probeCtx = probe.getContext('2d', { willReadFrequently: true });

		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
		const TAU = Math.PI * 2;
		const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
			(v) => v / 16 - 0.47
		);

		function readToken(name: string, fallback: RGB): RGB {
			if (!probeCtx) return fallback;
			const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
			probeCtx.clearRect(0, 0, 1, 1);
			probeCtx.fillStyle = `rgb(${fallback[0]} ${fallback[1]} ${fallback[2]})`;
			if (raw) probeCtx.fillStyle = raw;
			probeCtx.fillRect(0, 0, 1, 1);
			const d = probeCtx.getImageData(0, 0, 1, 1).data;
			return [d[0], d[1], d[2]];
		}

		let ink = 'rgb(30,40,60)';

		function readInk() {
			const dark = document.documentElement.classList.contains('dark');
			const paper = readToken('--background', dark ? [20, 27, 44] : [252, 248, 238]);
			const fg = readToken('--foreground', dark ? [244, 240, 230] : [28, 34, 50]);
			const accent = readToken('--chart-1', [52, 122, 133]);
			const navy = readToken('--chart-5', [38, 46, 70]);
			// Day: dark ink on paper, warmed a touch toward the teal. Night: the
			// aqua accent itself, lifted off the page so the tree reads against the
			// navy instead of sinking into it.
			const mixed = [0, 1, 2].map((i) => {
				if (dark) return Math.round(accent[i] + (paper[i] - accent[i]) * -0.08);
				// Day: near-black navy, so the tree stands off the pale water.
				return Math.round(fg[i] + (navy[i] - fg[i]) * 0.4);
			});
			ink = `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
		}

		let image: HTMLImageElement | null = null;
		let width = 0;
		let height = 0;
		let gw = 0;
		let gh = 0;
		let cell = 4;
		let dpr = 1;

		function resize() {
			const rect = host.getBoundingClientRect();
			const w = Math.max(48, Math.round(rect.width));
			const h = Math.max(48, Math.round(rect.height));
			if (w === width && h === height && gw) return;
			width = w;
			height = h;
			dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvas.width = Math.round(w * dpr);
			canvas.height = Math.round(h * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

			cell = Math.max(3, Math.round(w / 78));
			gw = Math.ceil(w / cell);
			gh = Math.ceil(h / cell);
			buffer.width = gw;
			buffer.height = gh;
		}

		function drawShape(t: number) {
			offCtx.clearRect(0, 0, gw, gh);
			if (!image) return;

			const gust =
				Math.sin(t * 0.72 + seed * 1.7) * 0.55 + Math.sin(t * 1.61 + seed * 3.1) * 0.28;
			const angle = (gust * 0.032 + 0.012) * (seed % 2 === 0 ? 1 : -1);

			const h = gh * 0.99;
			const w = h * (image.naturalWidth / image.naturalHeight);
			offCtx.save();
			offCtx.translate(seed % 3 === 0 ? gw * 0.54 : gw * 0.46, gh);
			offCtx.rotate(angle);
			offCtx.drawImage(image, -w / 2, -h, w, h);
			offCtx.restore();
		}

		function print() {
			const px = offCtx.getImageData(0, 0, gw, gh).data;
			ctx.clearRect(0, 0, width, height);

			const maxR = cell * 0.62;
			const path = new Path2D();
			let any = false;
			for (let gy = 0; gy < gh; gy++) {
				for (let gx = 0; gx < gw; gx++) {
					const a = px[(gy * gw + gx) * 4 + 3] / 255;
					if (a < 0.06) continue;
					const dith = BAYER[((gy & 3) << 2) | (gx & 3)];
					const level = Math.min(1, Math.max(0, a + dith * 0.18));
					const rad = maxR * Math.sqrt(level);
					if (rad < 0.35) continue;
					const x = gx * cell + cell * 0.5;
					const y = gy * cell + cell * 0.5;
					path.moveTo(x + rad, y);
					path.arc(x, y, rad, 0, TAU);
					any = true;
				}
			}
			if (!any) return;
			ctx.fillStyle = ink;
			ctx.fill(path);
		}

		function frame(now: number) {
			drawShape(now / 1000);
			print();
		}

		let raf = 0;
		let running = false;
		let last = 0;

		function tick(now: number) {
			// A palm only needs mellow motion; 30fps keeps it cheap next to the page.
			if (now - last >= 32) {
				last = now;
				frame(now);
			}
			raf = requestAnimationFrame(tick);
		}

		function start() {
			if (running || reduced.matches || document.hidden || !image) return;
			running = true;
			last = 0;
			raf = requestAnimationFrame(tick);
		}

		function stop() {
			running = false;
			cancelAnimationFrame(raf);
		}

		readInk();
		resize();

		const resizeObserver = new ResizeObserver(() => {
			resize();
			frame(performance.now());
		});
		resizeObserver.observe(host);

		const themeObserver = new MutationObserver(() => {
			readInk();
			if (!running) frame(performance.now());
		});
		themeObserver.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['class', 'data-mode', 'style']
		});

		const onVisibility = () => {
			if (document.hidden) stop();
			else start();
		};
		document.addEventListener('visibilitychange', onVisibility);

		void loadPalm(PALM_ART[(seed + Math.floor(Math.random() * PALM_ART.length)) % PALM_ART.length])
			.then((img) => {
				image = img;
				frame(performance.now());
				start();
			})
			.catch(() => {
				// Without the art there is nothing to print; the slot stays empty.
			});

		return () => {
			stop();
			resizeObserver.disconnect();
			themeObserver.disconnect();
			document.removeEventListener('visibilitychange', onVisibility);
		};
	});
</script>

<div
	bind:this={host}
	class="halftone-palm pointer-events-none absolute inset-0"
	class:is-flipped={flip}
	aria-hidden="true">
	<canvas bind:this={canvas} class="palm-canvas block h-full w-full"></canvas>
</div>

<style>
	.halftone-palm {
		transform-origin: 50% 100%;
	}

	.is-flipped {
		transform: scaleX(-1);
	}

	.palm-canvas {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
