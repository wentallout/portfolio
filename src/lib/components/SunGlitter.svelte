<script lang="ts">
	import { onMount } from 'svelte';

	let canvas: HTMLCanvasElement;

	/*
	 * Sun glitter for the page floor, printed the same way as the hero: the bay is
	 * shaded into a small colour buffer, then stamped as one dot per cell, the
	 * dot's size set by that cell's weight against the paper and ordered-dithered
	 * so the water still shades smoothly.
	 *
	 * The water is built in layers: a three-band sunset body, row by row swell,
	 * loose crest strokes, the sun's column of bloom, then a few hundred single
	 * cell glints in gold, coral and white. Fine cells keep the detail readable.
	 */
	onMount(() => {
		const surface = canvas.getContext('2d');
		const buffer = document.createElement('canvas');
		const bctx = buffer.getContext('2d', { willReadFrequently: true });
		// Sparkles get their own pass so they can be printed at full strength
		// while the water body stays quiet.
		const glintBuf = document.createElement('canvas');
		const glintRaw = glintBuf.getContext('2d', { willReadFrequently: true });
		if (!surface || !bctx || !glintRaw) return;
		const ctx = surface;
		const offCtx = bctx;
		const gctx = glintRaw;

		type RGB = [number, number, number];

		const probe = document.createElement('canvas');
		probe.width = probe.height = 1;
		const probeCtx = probe.getContext('2d', { willReadFrequently: true });

		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
		const TAU = Math.PI * 2;
		const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
		const mix = (a: RGB, b: RGB, k: number): RGB => [
			a[0] + (b[0] - a[0]) * k,
			a[1] + (b[1] - a[1]) * k,
			a[2] + (b[2] - a[2]) * k
		];
		const css = (c: RGB, a = 1) =>
			`rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;

		const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
			(v) => v / 16 - 0.47
		);
		const LEVELS = 8;

		function hash(x: number, y: number) {
			let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
			h = Math.imul(h ^ (h >>> 13), 1274126177);
			return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
		}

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

		interface Theme {
			dark: boolean;
			bg: RGB;
			skyTop: RGB;
			skyLow: RGB;
			shallows: RGB;
			mid: RGB;
			deep: RGB;
			glow: RGB;
			gold: RGB;
			rose: RGB;
			foam: RGB;
			glints: RGB[];
			palette: RGB[];
		}

		let T: Theme;

		function buildTheme(): Theme {
			const dark = document.documentElement.classList.contains('dark');
			const bg = readToken('--background', dark ? [20, 27, 44] : [252, 248, 238]);
			const fg = readToken('--foreground', dark ? [244, 240, 230] : [28, 34, 50]);
			const teal = readToken('--chart-1', [52, 122, 133]);
			const coral = readToken('--chart-2', [200, 96, 66]);
			const amber = readToken('--chart-3', [224, 168, 62]);
			const seafoam = readToken('--chart-4', [138, 190, 178]);
			const navy = readToken('--chart-5', [38, 46, 70]);
			const white: RGB = [255, 255, 255];

			// Sky, then three bands of water: gold where the sun lies on it, jade
			// through the middle, violet in the troughs near us.
			const skyTop = dark ? mix(bg, [0, 0, 0] as RGB, 0.25) : mix(bg, seafoam, 0.22);
			const skyLow = dark ? mix(mix(bg, coral, 0.22), amber, 0.08) : mix(bg, mix(amber, coral, 0.4), 0.4);
			const shallows = dark
				? mix(mix(mix(amber, coral, 0.5), teal, 0.4), bg, 0.35)
				: mix(mix(amber, seafoam, 0.45), bg, 0.35);
			const mid = dark
				? mix(mix(mix(bg, teal, 0.65), coral, 0.18), bg, 0.3)
				: mix(mix(teal, seafoam, 0.35), bg, 0.35);
			const deep = dark
				? mix(mix(navy, [0, 0, 0] as RGB, 0.3), bg, 0.25)
				: mix(mix(mix(coral, navy, 0.6), teal, 0.2), bg, 0.3);
			const glow = dark ? mix(amber, white, 0.4) : mix(amber, bg, 0.1);
			const gold = dark ? mix(amber, white, 0.35) : mix(amber, coral, 0.25);
			const rose = mix(coral, white, dark ? 0.15 : 0.35);
			const foam = dark ? mix(seafoam, white, 0.5) : mix(seafoam, white, 0.65);

			const palette: RGB[] = dark
				? [
						mix(bg, navy, 0.4),
						mix(bg, teal, 0.55),
						teal,
						seafoam,
						mix(coral, navy, 0.25),
						coral,
						rose,
						gold,
						amber,
						white
					]
				: [
						mix(teal, bg, 0.7),
						mix(seafoam, teal, 0.45),
						teal,
						mix(navy, bg, 0.35),
						mix(coral, navy, 0.4),
						mix(coral, bg, 0.3),
						coral,
						gold,
						amber,
						mix(amber, white, 0.5)
					];

			void fg;
			return {
				dark,
				bg,
				skyTop,
				skyLow,
				shallows,
				mid,
				deep,
				glow,
				gold,
				rose,
				foam,
				// Full-strength inks for the sparkle pass: warm metal by day, hot
				// light on the night sea.
				glints: dark
					? [white, mix(amber, white, 0.45), mix(seafoam, white, 0.6)]
					: [mix(amber, white, 0.4), gold, rose],
				palette
			};
		}

		// Nearest ink lookup, quantised to 5 bits a channel. The scene is redrawn
		// every few frames, so this keeps a fine grid affordable.
		let lut = new Int16Array(32768).fill(-1);
		let lutTheme: RGB[] | null = null;

		function nearest(rgb: RGB): number {
			const palette = T.palette;
			if (lutTheme !== palette) {
				lut = new Int16Array(32768).fill(-1);
				lutTheme = palette;
			}
			const k =
				(Math.min(31, (rgb[0] / 8) | 0) << 10) |
				(Math.min(31, (rgb[1] / 8) | 0) << 5) |
				Math.min(31, (rgb[2] / 8) | 0);
			const hit = lut[k];
			if (hit >= 0) return hit;
			let best = 0;
			let bd = Infinity;
			for (let p = 0; p < palette.length; p++) {
				const c = palette[p];
				const dr = c[0] - rgb[0];
				const dg = c[1] - rgb[1];
				const db = c[2] - rgb[2];
				const d = 0.3 * dr * dr + 0.5 * dg * dg + 0.2 * db * db;
				if (d < bd) {
					bd = d;
					best = p;
				}
			}
			lut[k] = best;
			return best;
		}

		let W = 0;
		let H = 0;
		let dpr = 1;
		let cell = 5;
		let gw = 1;
		let gh = 1;
		let horizon = 0;
		let sunX = 0;

		interface Spark {
			x: number;
			depth: number;
			seed: number;
			rate: number;
			hue: number;
		}

		interface Crest {
			x: number;
			depth: number;
			len: number;
			seed: number;
		}

		let sparks: Spark[] = [];
		let crests: Crest[] = [];

		function seedScene() {
			const sparkCount = W < 700 ? 90 : 240;
			sparks = [];
			for (let i = 0; i < sparkCount; i++) {
				sparks.push({
					x: hash(i, 11),
					depth: Math.pow(hash(i, 12), 1.4),
					seed: hash(i, 13),
					rate: 0.6 + hash(i, 14) * 2.2,
					hue: hash(i, 15)
				});
			}
			const crestCount = W < 700 ? 90 : 220;
			crests = [];
			for (let i = 0; i < crestCount; i++) {
				crests.push({
					x: hash(i, 21),
					depth: Math.pow(hash(i, 22), 1.2),
					len: 1 + hash(i, 23) * 5,
					seed: hash(i, 24)
				});
			}
		}

		function resize() {
			const w = Math.max(320, window.innerWidth);
			const h = Math.max(320, window.innerHeight);
			if (w === W && h === H && sparks.length) return;
			W = w;
			H = h;
			dpr = Math.min(window.devicePixelRatio || 1, 1.5);
			canvas.width = Math.round(W * dpr);
			canvas.height = Math.round(H * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

			// Fine cells: this is the page's whole floor, so it can carry detail.
			cell = Math.max(3, Math.min(6, Math.round(W / 340)));
			gw = Math.ceil(W / cell);
			gh = Math.ceil(H / cell);
			buffer.width = gw;
			buffer.height = gh;
			glintBuf.width = gw;
			glintBuf.height = gh;
			horizon = Math.round(gh * 0.52);
			sunX = gw * 0.5;
			seedScene();
		}

		function shade(t: number) {
			const drift = Math.sin(t * 0.12) * gw * 0.012;

			// --- sky ---------------------------------------------------------
			const sky = offCtx.createLinearGradient(0, 0, 0, horizon + 1);
			sky.addColorStop(0, css(T.skyTop));
			sky.addColorStop(0.86, css(mix(T.skyTop, T.skyLow, 0.35)));
			sky.addColorStop(1, css(T.skyLow));
			offCtx.fillStyle = sky;
			offCtx.fillRect(0, 0, gw, horizon + 1);

			// --- water body ---------------------------------------------------
			const sea = offCtx.createLinearGradient(0, horizon, 0, gh);
			sea.addColorStop(0, css(mix(T.skyLow, T.shallows, 0.5)));
			sea.addColorStop(0.03, css(T.shallows));
			sea.addColorStop(0.12, css(mix(T.shallows, T.mid, 0.75)));
			sea.addColorStop(0.4, css(T.mid));
			sea.addColorStop(1, css(T.deep));
			offCtx.fillStyle = sea;
			offCtx.fillRect(0, horizon, gw, gh - horizon);

			const span = gh - horizon;

			// Swell: every row gets a little tone of its own, so the water reads
			// as a moving surface rather than a flat wash.
			for (let y = 0; y < span; y++) {
				const k = y / span;
				const wob = (hash(y + Math.floor(t * 2), 31) - 0.5) * (0.15 + k * 0.6);
				offCtx.fillStyle = css(
					wob > 0 ? mix(T.mid, T.foam, Math.min(1, wob * 0.6)) : mix(T.mid, T.deep, -wob * 0.9),
					Math.abs(wob) * 0.55
				);
				offCtx.fillRect(0, horizon + y, gw, 1);
			}

			// The sun's column, laid on the water in layers.
			for (let i = 0; i < 30; i++) {
				const k = i / 30;
				const y = horizon + Math.pow(k, 1.5) * span;
				const reach = gw * (0.02 + k * 0.3);
				const g = offCtx.createRadialGradient(sunX, y, 0, sunX, y, reach * 2.4);
				g.addColorStop(0, css(T.glow, (T.dark ? 0.5 : 0.34) * (1 - k * 0.5)));
				g.addColorStop(0.4, css(T.rose, (T.dark ? 0.22 : 0.16) * (1 - k * 0.5)));
				g.addColorStop(1, css(T.glow, 0));
				offCtx.fillStyle = g;
				offCtx.fillRect(sunX - reach * 2.4, y - 2, reach * 4.8, 4);
			}

			// --- crests: short strokes of lighter water ------------------------
			for (const c of crests) {
				const y = horizon + Math.pow(c.depth, 1.25) * span;
				if (y >= gh - 1) continue;
				const spread = gw * (0.06 + c.depth * 0.62);
				const x =
					((c.x * gw + Math.sin(t * 0.4 + c.seed * TAU) * spread * 0.3 + drift) % gw + gw) % gw;
				const fade = 0.16 + hash(c.seed * 97, Math.floor(t * 3)) * 0.3;
				const col = c.seed > 0.66 ? T.foam : c.seed > 0.33 ? T.rose : T.gold;
				offCtx.fillStyle = css(col, fade * (1 - c.depth * 0.25));
				offCtx.fillRect(x, y, c.len, 1);
			}

			// --- glitter: drawn into its own mask, so it prints at full strength --
			gctx.clearRect(0, 0, gw, gh);
			for (const s of sparks) {
				const y = Math.floor(horizon + Math.pow(s.depth, 1.3) * span * 0.97);
				if (y >= gh) continue;
				const spread = gw * (0.03 + s.depth * 0.52);
				const sway = Math.sin(t * 0.35 + s.seed * TAU) * spread * 0.22;
				const x = Math.floor(sunX + (s.x - 0.5) * 2 * spread + sway + drift);
				if (x < 0 || x >= gw) continue;
				const twinkle = Math.pow(Math.abs(Math.sin(t * s.rate + s.seed * TAU)), 2.1);
				if (twinkle < 0.18) continue;
				const width = s.depth > 0.5 ? 5 : s.depth > 0.22 ? 3 : 2;
				gctx.fillStyle = `rgba(255,255,255,${0.5 + twinkle * 0.5})`;
				gctx.fillRect(x, y, width, 1);
				gctx.fillStyle = `rgba(255,255,255,${0.25 + twinkle * 0.3})`;
				gctx.fillRect(x - 1, y, 1, 1);
				gctx.fillRect(x + width, y, 1, 1);
				// The nearest glints throw a vertical shard, like a real sunstar.
				if (s.depth < 0.2 && twinkle > 0.62) {
					gctx.fillStyle = `rgba(255,255,255,${0.45 + twinkle * 0.4})`;
					gctx.fillRect(x + (width >> 1), y - 3, 1, 7);
					gctx.fillRect(x + (width >> 1) - 1, y, 1, 1);
				}
			}

			// --- the sun and its seam ------------------------------------------
			const sunR = Math.max(2, gw * 0.016);
			offCtx.fillStyle = css(T.dark ? T.glow : T.bg, 0.95);
			offCtx.beginPath();
			offCtx.arc(sunX + drift, horizon - 2, sunR, 0, TAU);
			offCtx.fill();
			offCtx.fillStyle = css(T.glow, T.dark ? 0.32 : 0.18);
			offCtx.fillRect(Math.floor(sunX - gw * 0.2), horizon - 1, Math.floor(gw * 0.4), 1);

			// Haze over the seam, so the horizon glows instead of ruling the page.
			const haze = offCtx.createLinearGradient(0, horizon - 12, 0, horizon + 16);
			haze.addColorStop(0, css(T.skyLow, 0));
			haze.addColorStop(0.45, css(T.skyLow, T.dark ? 0.4 : 0.45));
			haze.addColorStop(1, css(T.skyLow, 0));
			offCtx.fillStyle = haze;
			offCtx.fillRect(0, horizon - 12, gw, 28);
		}

		function print() {
			const px = offCtx.getImageData(0, 0, gw, gh).data;
			const gp = gctx.getImageData(0, 0, gw, gh).data;
			ctx.clearRect(0, 0, W, H);
			ctx.fillStyle = css(T.bg);
			ctx.fillRect(0, 0, W, H);

			const palette = T.palette;
			const glints = T.glints;
			const maxR = cell * 0.62;
			const buckets: Record<number, Path2D> = {};
			const sparkBuckets: Record<string, Path2D> = {};

			const put = (map: Record<string, Path2D>, key: string, cx: number, cy: number, rad: number) => {
				let path = map[key];
				if (!path) {
					path = new Path2D();
					map[key] = path;
				}
				path.moveTo(cx + rad, cy);
				path.arc(cx, cy, rad, 0, TAU);
			};

			const rampStart = horizon - 8;

			for (let gy = 0; gy < gh; gy++) {
				for (let gx = 0; gx < gw; gx++) {
					const i = (gy * gw + gx) * 4;
					const rgb: RGB = [px[i], px[i + 1], px[i + 2]];
					const lum = (0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2]) / 255;
					const cx = gx * cell + cell * 0.5;
					const cy = gy * cell + cell * 0.5;

					// Sparkles are printed past the water: full ink, no muting, a
					// shade larger than the cell so they flash.
					const ga = gp[i + 3] / 255;
					if (ga > 0.06) {
						const pick = Math.min(
							glints.length - 1,
							Math.floor(hash(gx * 7 + gy * 13, 91) * glints.length)
						);
						const level = Math.max(5, Math.round(LEVELS * Math.min(1, 0.55 + ga * 0.55)));
						const rad = maxR * Math.sqrt(level / LEVELS) * 1.12;
						put(sparkBuckets, `${pick}|${level}`, cx, cy, rad);
						continue;
					}

					// Ink weight: darkness by day, light at night. The whole upper half
					// stays solid page colour so the content keeps the attention, and
					// the water eases in a few rows either side of the horizon.
					if (gy < rampStart) continue;
					let cover = Math.pow(clamp(T.dark ? lum * 1.25 : 1 - lum), T.dark ? 0.55 : 0.72);
					if (gy < horizon) cover *= (gy - rampStart) / 8;
					cover *= T.dark ? 0.46 : 0.52;
					if (cover <= 0.05) continue;

					const best = nearest(rgb);
					const v = cover * LEVELS + BAYER[((gy & 3) << 2) | (gx & 3)] * 0.85;
					const level = Math.round(v);
					if (level <= 0) continue;

					put(buckets, String((best << 4) | level), cx, cy, maxR * Math.sqrt(level / LEVELS));
				}
			}

			const keys = Object.keys(buckets)
				.map(Number)
				.sort((a, b) => a - b);
			// The water body is pulled back toward the page, so it stays a quiet
			// floor under the content; the sparkles above are left at full strength.
			const pull = T.dark ? 0.55 : 0.62;
			for (const key of keys) {
				ctx.fillStyle = css(mix(T.bg, palette[key >> 4], pull));
				ctx.fill(buckets[key]);
			}

			for (const key of Object.keys(sparkBuckets)) {
				const [pick, level] = key.split('|').map(Number);
				ctx.fillStyle = css(glints[pick], 0.55 + (level / LEVELS) * 0.45);
				ctx.fill(sparkBuckets[key]);
			}
		}

		function frame(now: number) {
			shade(now / 1000);
			print();
		}

		let raf = 0;
		let running = false;
		let last = 0;

		function tick(now: number) {
			// 20fps is plenty for a slow sea, and leaves the main thread room.
			if (now - last >= 50) {
				last = now;
				frame(now);
			}
			raf = requestAnimationFrame(tick);
		}

		function start() {
			if (running || reduced.matches || document.hidden) return;
			running = true;
			last = 0;
			raf = requestAnimationFrame(tick);
		}

		function stop() {
			running = false;
			cancelAnimationFrame(raf);
		}

		function onResize() {
			resize();
			frame(performance.now());
		}

		T = buildTheme();
		resize();
		frame(performance.now());

		window.addEventListener('resize', onResize);

		const themeObserver = new MutationObserver(() => {
			T = buildTheme();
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

		if (reduced.matches) frame(performance.now());
		else start();

		return () => {
			stop();
			window.removeEventListener('resize', onResize);
			themeObserver.disconnect();
			document.removeEventListener('visibilitychange', onVisibility);
		};
	});
</script>

<canvas bind:this={canvas} class="sun-glitter" aria-hidden="true"></canvas>

<style>
	.sun-glitter {
		position: fixed;
		inset: 0;
		z-index: 0;
		display: block;
		width: 100vw;
		height: 100vh;
		pointer-events: none;
	}
</style>
