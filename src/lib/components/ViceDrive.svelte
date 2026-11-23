<script lang="ts">
	import { onMount } from 'svelte';
	import { PALM_ART, loadPalm, tintPalm, type PalmSprite } from '#lib/utils/palmArt.js';

	let { driving = false }: { driving?: boolean } = $props();

	let host: HTMLDivElement;
	let canvas: HTMLCanvasElement;

	/*
	 * A boulevard at the edge of the city, seen from a car that never stops.
	 * The scene is shaded into a small colour buffer cell by cell, then printed
	 * as a halftone: one dot per cell, its size the cell's weight against the
	 * paper, ordered-dithered so the gradients stay smooth, inked in the palette
	 * colour nearest its hue. Buildings and palms are placed by distance down
	 * the road, so they swell as they pass and shrink toward the vanishing point.
	 *
	 * Every colour comes from the theme tokens: light mode is a limestone sunset,
	 * dark mode the same drive under neon, and in both the city is a silhouette
	 * against the light at the end of the road.
	 */
	onMount(() => {
		const surface = canvas.getContext('2d');
		const off = document.createElement('canvas');
		const canvas2d = off.getContext('2d', { willReadFrequently: true });
		if (!surface || !canvas2d) return;
		const ctx = surface;
		const offCtx = canvas2d;

		// A 1×1 canvas turns any theme token (oklch and all) into numbers.
		const probe = document.createElement('canvas');
		probe.width = probe.height = 1;
		const probeCtx = probe.getContext('2d', { willReadFrequently: true });

		type RGB = [number, number, number];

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

		function buildTheme() {
			const dark = document.documentElement.classList.contains('dark');
			const bg = readToken('--background', dark ? [20, 27, 44] : [252, 248, 238]);
			const fg = readToken('--foreground', dark ? [244, 240, 230] : [28, 34, 50]);
			const teal = readToken('--chart-1', [52, 122, 133]);
			const coral = readToken('--chart-2', [200, 96, 66]);
			const amber = readToken('--chart-3', [224, 168, 62]);
			const seafoam = readToken('--chart-4', [138, 190, 178]);
			const navy = readToken('--chart-5', [38, 46, 70]);
			const white: RGB = [255, 255, 255];
			const black: RGB = [0, 0, 0];

			// Sky, light to dark: by day a pale mint burning to coral at the
			// horizon; by night a blue dome lit from below by the city.
			const skyTop = dark ? mix(bg, [0, 0, 0] as RGB, 0.38) : mix(bg, teal, 0.24);
			const skyMid = dark ? mix(bg, navy, 0.55) : mix(bg, amber, 0.55);
			const skyLow = dark ? mix(coral, amber, 0.4) : mix(bg, coral, 0.92);
			// By day the brightest thing in the picture is the paper itself, so
			// the sun is a hole; by night it is a lit disc.
			const sunCore = dark ? mix(amber, white, 0.5) : bg;
			const sun = dark ? mix(amber, white, 0.3) : mix(amber, bg, 0.2);
			const road = dark ? mix(bg, navy, 0.34) : mix(navy, black, 0.05);
			const lane = dark ? mix(amber, white, 0.3) : mix(bg, white, 0.85);
			const ink = dark ? mix(bg, black, 0.65) : mix(fg, navy, 0.25);
			const fog = dark ? mix(bg, navy, 0.5) : mix(bg, coral, 0.55);

			// The inks the halftone may print with: a ramp per hue rather than a
			// grey ramp, so the dots keep the picture's colour.
			const palette: RGB[] = dark
				? [
						mix(bg, navy, 0.25),
						mix(bg, navy, 0.6),
						teal,
						mix(teal, white, 0.35),
						seafoam,
						mix(coral, white, 0.15),
						mix(amber, bg, 0.25),
						amber,
						mix(amber, white, 0.55),
						white
					]
				: [
						mix(teal, bg, 0.72),
						mix(teal, bg, 0.5),
						mix(teal, navy, 0.35),
						teal,
						mix(fg, bg, 0.55),
						mix(fg, bg, 0.25),
						mix(fg, [0, 0, 0] as RGB, 0.35),
						mix(coral, bg, 0.55),
						coral,
						mix(amber, bg, 0.35),
						amber,
						mix(seafoam, teal, 0.5)
					];

			return {
				dark,
				bg,
				fg,
				teal,
				coral,
				amber,
				seafoam,
				navy,
				skyTop,
				skyMid,
				skyLow,
				sunCore,
				sun,
				road,
				lane,
				ink,
				fog,
				palette
			};
		}

		let T = buildTheme();

		// A fresh stretch of coast each visit.
		const SEED = Math.floor(Math.random() * 1_000_000);
		const sunShift = (hash(SEED, 301) - 0.5) * 0.1;
		const sunLift = hash(SEED, 302) * 0.06;

		// Palm art from `static/palms`, tinted to the theme's ink. Rebuilt when
		// the theme flips, since a silhouette has one flat colour.
		let palmImages: HTMLImageElement[] = [];
		let palmSprites: PalmSprite[] = [];

		function buildPalmSprites() {
			const ink: RGB = T.dark ? mix(T.teal, T.seafoam, 0.5) : T.ink;
			palmSprites = palmImages.map((img) => tintPalm(img, css(ink), 300));
		}

		// --- the camera ------------------------------------------------------
		let width = 0;
		let height = 0;
		let cell = 6;
		let gw = 1;
		let gh = 1;
		let horizon = 0;
		let cx = 0;
		let focal = 1;
		let dpr = 1;

		const CAM_H = 1.15; // metres above the tarmac
		const CAM_X = -3.2; // the camera rides the left lane, near the sea wall
		const ROAD_HALF = 6.6; // metres from the centre line to the curb

		// --- what sits along the road ----------------------------------------
		const SPAN = 250; // metres of scenery, recycled end to end
		const NEAR = 2;
		const BUILDING = 0;
		const PALM = 1;
		const LAMP = 2;

		interface Prop {
			kind: number;
			z: number;
			side: number;
			x: number;
			h: number;
			depth: number;
			seed: number;
		}

		let props: Prop[] = [];
		let travel = 0;
		let speed = 16;

		function seedScenery() {
			props = [];
			// Each visit lays out its own stretch of road: how dense the blocks are,
			// how tall the skyline runs, where the palms fall.
			const blocks = 16 + Math.floor(hash(SEED, 201) * 12);
			const palms = 24 + Math.floor(hash(SEED, 202) * 12);
			const lamps = 6 + Math.floor(hash(SEED, 203) * 5);
			const shift = SEED % 1000;

			// The city holds one side of the road; the other is sea wall and water.
			for (let i = 0; i < blocks; i++) {
				const back = hash(i + shift, 61);
				const tower = back > 0.86;
				props.push({
					kind: BUILDING,
					z: NEAR + hash(i + shift, 62) * SPAN,
					side: 1,
					x: ROAD_HALF + 6 + back * 12,
					h: 4 + hash(i + shift, 63) * 10 + (tower ? 8 : 0),
					depth: 7 + hash(i + shift, 64) * 16,
					seed: hash(i + shift, 65)
				});
			}
			// Palms along the curb at an uneven, walkable spacing, so the rhythm
			// of the drive stays readable as they whip past.
			for (let i = 0; i < palms; i++) {
				const side = hash(i + shift, 70) > 0.5 ? -1 : 1;
				props.push({
					kind: PALM,
					z: NEAR + ((i + hash(i + shift, 71)) * SPAN) / palms,
					side,
					x: side * (ROAD_HALF + 1.9 + hash(i + shift, 74) * 1.4),
					h: 5.4 + hash(i + shift, 72) * 4,
					depth: 0,
					seed: hash(i + shift, 73)
				});
			}
			for (let i = 0; i < lamps; i++) {
				const side = hash(i + shift, 80) > 0.5 ? -1 : 1;
				props.push({
					kind: LAMP,
					z: NEAR + ((i + 0.25) * SPAN) / lamps,
					side,
					x: side * (ROAD_HALF + 0.7),
					h: 7.4,
					depth: 0,
					seed: hash(i + shift, 81)
				});
			}
		}

		// --- projection -------------------------------------------------------
		function project(xw: number, yw: number, zw: number): [number, number] {
			const s = focal / Math.max(zw, 0.6);
			return [cx + (xw - CAM_X) * s, horizon + (CAM_H - yw) * s];
		}

		function groundQuad(
			xw: number,
			halfW: number,
			nearZ: number,
			farZ: number,
			fill: string
		) {
			const a = project(xw - halfW, 0, farZ);
			const b = project(xw + halfW, 0, farZ);
			const c = project(xw + halfW, 0, nearZ);
			const d = project(xw - halfW, 0, nearZ);
			offCtx.beginPath();
			offCtx.moveTo(a[0], a[1]);
			offCtx.lineTo(b[0], b[1]);
			offCtx.lineTo(c[0], c[1]);
			offCtx.lineTo(d[0], d[1]);
			offCtx.closePath();
			offCtx.fillStyle = fill;
			offCtx.fill();
		}

		function glow(x: number, y: number, r: number, color: RGB, alpha: number) {
			if (r < 0.7 || alpha <= 0.004) return;
			const g = offCtx.createRadialGradient(x, y, 0, x, y, r);
			g.addColorStop(0, css(color, alpha));
			g.addColorStop(0.34, css(color, alpha * 0.4));
			g.addColorStop(1, css(color, 0));
			offCtx.fillStyle = g;
			offCtx.fillRect(x - r, y - r, r * 2, r * 2);
		}

		// --- the picture -------------------------------------------------------
		function drawSky(t: number) {
			const sky = offCtx.createLinearGradient(0, 0, 0, horizon + 2);
			sky.addColorStop(0, css(T.skyTop));
			sky.addColorStop(0.82, css(T.skyMid));
			sky.addColorStop(1, css(T.skyLow));
			offCtx.fillStyle = sky;
			offCtx.fillRect(0, 0, gw, gh);

			// Stars, thin enough to read as grain high above the city.
			if (T.dark) {
				for (let i = 0; i < 90; i++) {
					const sx = hash(i, 301) * gw;
					const sy = hash(i, 302) * horizon * 0.85;
					const tw = 0.45 + 0.55 * Math.sin(t * 0.9 + i);
					offCtx.fillStyle = css(mix(T.seafoam, [255, 255, 255] as RGB, 0.4), tw * 0.55 * (1 - sy / horizon));
					offCtx.fillRect(sx, sy, 0.9, 0.9);
				}
			}

			// The light at the end of the road: the focus of the whole drive.
			// The sun low over the bay, its lower half cut into bands.
			const sunX = cx - gw * (0.22 + sunShift);
			const sunY = horizon - gh * (0.1 + sunLift);
			const sunR = Math.max(3, Math.min(gw, gh) * 0.07);
			glow(sunX, sunY, sunR * (T.dark ? 3.6 : 5.5), T.dark ? T.amber : T.sun, T.dark ? 0.24 : 0.5);
			glow(sunX, sunY, sunR * 2.2, T.sun, T.dark ? 0.34 : 0.55);
			glow(cx, horizon - 1, gw * 0.24, T.fog, T.dark ? 0.3 : 0.3);

			offCtx.fillStyle = css(T.sunCore);
			offCtx.beginPath();
			offCtx.arc(sunX, sunY, sunR, 0, TAU);
			offCtx.fill();

			// The old eighties cut: bands through the lower half of the disc, so
			// it prints as a sunset rather than a lamp.
			const bands = 6;
			for (let i = 0; i < bands; i++) {
				const fy = sunY + sunR * 0.12 + (i / bands) * sunR * 0.92;
				const hh = Math.max(0.5, sunR * 0.06 * (1 + i * 0.55));
				offCtx.fillStyle = css(T.skyLow);
				offCtx.fillRect(sunX - sunR - 1, fy, sunR * 2 + 2, hh);
			}

			// Thin stratus, stretched by the wind.
			for (let i = 0; i < 6; i++) {
				const y = horizon * (0.24 + hash(i, 87) * 0.6);
				const spanW = gw * (0.5 + hash(i, 88) * 0.8);
				const drift = travel * (0.3 + hash(i, 89) * 0.8) + i * gw * 0.8;
				const x = gw * 1.4 - (drift % (gw * 2.6));
				const c = mix(T.skyLow, T.sun, 0.3 + hash(i, 90) * 0.3);
				const g = offCtx.createLinearGradient(x, 0, x + spanW, 0);
				g.addColorStop(0, css(c, 0));
				g.addColorStop(0.45, css(c, T.dark ? 0.12 : 0.3));
				g.addColorStop(1, css(c, 0));
				offCtx.fillStyle = g;
				offCtx.fillRect(x, y - 1, spanW, Math.max(1, horizon * 0.035));
			}
		}

		function drawSkyline() {
			// A fixed band of blocks on the horizon. Distant city does not slide
			// sideways, or the whole backdrop reads as a scrolling wallpaper; only
			// the road's own props carry the motion.
			const blocks = 60;
			const period = gw * 1.6;

			const cityGlow = T.dark ? T.coral : T.amber;
			const cityAlpha = T.dark ? 0.2 : 0.18;
			glow(cx + gw * 0.1, horizon - 1, gw * 0.22, cityGlow, cityAlpha);
			for (let i = 0; i < blocks; i++) {
				const seed = hash(i, 41);
				const w = period / blocks - 0.6;
				const h = horizon * (0.08 + seed * 0.26);
				const x = (i * period) / blocks - gw * 0.2;
				const far = T.dark ? mix(T.ink, T.bg, 0.25) : mix(T.ink, T.skyLow, 0.45);
				// The city thins out over the water, far across the bay.
				const shore = 0.22 + 0.78 * clamp((x - gw * 0.28) / (gw * 0.5));
				offCtx.fillStyle = css(far, 0.95 * shore);
				offCtx.fillRect(x, horizon - h * shore, w, h * shore + 1);
				if (seed > 0.45) {
					offCtx.fillStyle = css(T.dark ? T.amber : T.coral, 0.8 * shore);
					for (let w2 = 0; w2 < 3; w2++) {
						if (hash(i * 7 + w2, 44) < 0.55) continue;
						offCtx.fillRect(
							x + w * (0.2 + w2 * 0.24),
							horizon - h * shore * (0.3 + hash(i, w2) * 0.5),
							0.9,
							0.9
						);
					}
				}
			}
		}

		function drawBuilding(p: Prop) {
			const nearZ = Math.max(p.z, 7);
			if (p.z < 12 || nearZ > 150) return;
			const farZ = nearZ + p.depth;
			const haze = clamp((nearZ - 25) / 140);
			const body = T.dark
				? mix(mix(T.bg, [0, 0, 0] as RGB, 0.5), T.teal, haze * 0.2)
				: mix(mix(T.fg, [0, 0, 0] as RGB, 0.45), T.coral, haze * 0.2);

			const a = project(p.x, 0, farZ);
			const b = project(p.x, p.h, farZ);
			const c = project(p.x, p.h, nearZ);
			const d = project(p.x, 0, nearZ);
			offCtx.beginPath();
			offCtx.moveTo(a[0], a[1]);
			offCtx.lineTo(b[0], b[1]);
			offCtx.lineTo(c[0], c[1]);
			offCtx.lineTo(d[0], d[1]);
			offCtx.closePath();
			offCtx.fillStyle = css(body);
			offCtx.fill();

			const s = focal / nearZ;
			if (nearZ > 100) return;

			// The parapet, catching the last of the light.
			offCtx.strokeStyle = css(
				T.dark ? mix(T.teal, T.seafoam, 0.4) : mix(body, T.skyLow, 0.45),
				T.dark ? 0.5 : 0.9
			);
			offCtx.lineWidth = Math.max(0.6, Math.min(2, s * 0.1));
			offCtx.beginPath();
			offCtx.moveTo(b[0], b[1]);
			offCtx.lineTo(c[0], c[1]);
			offCtx.stroke();

			// Windows: a grid of embers, denser at night.
			const cols = Math.max(2, Math.round(p.depth / 3.6));
			const floors = Math.max(2, Math.round(p.h / 3.2));
			const lit = T.dark ? 0.4 : 0.16;
			for (let f = 0; f < floors; f++) {
				for (let c2 = 0; c2 < cols; c2++) {
					if (hash(p.seed * 997 + f * 31 + c2, 3) > lit) continue;
					const zw = nearZ + ((c2 + 0.5) / cols) * p.depth;
					const ss = focal / zw;
					const q = project(p.x, ((f + 0.55) / floors) * p.h, zw);
					const ww = Math.min(4, Math.max(0.8, ss * (p.depth / cols) * 0.34));
					const hh = Math.min(4, Math.max(0.8, ss * (p.h / floors) * 0.4));
					const cool = hash(p.seed * 17 + c2, f) < (T.dark ? 0.3 : 0.5);
					offCtx.fillStyle = css(cool ? T.seafoam : T.amber, T.dark ? 0.95 : 0.55);
					offCtx.fillRect(q[0] - ww / 2, q[1], ww, hh);
				}
			}

			// A neon trim on some facades, and the shop glow at street level.
			if (p.seed > 0.5) {
				const accent = p.seed > 0.8 ? T.coral : p.seed > 0.65 ? T.amber : T.teal;
				const trim = p.h * (0.7 + p.seed * 0.2);
				const e1 = project(p.x, trim, farZ);
				const e2 = project(p.x, trim, nearZ);
				offCtx.strokeStyle = css(accent, T.dark ? 0.9 : 0.5);
				offCtx.lineWidth = Math.max(0.8, Math.min(3, s * 0.18));
				offCtx.beginPath();
				offCtx.moveTo(e1[0], e1[1]);
				offCtx.lineTo(e2[0], e2[1]);
				offCtx.stroke();
			}
			if (T.dark) {
				const g1 = project(p.x - p.side * 1.4, 1.8, nearZ);
				glow(g1[0], g1[1], Math.max(2, s * 3), T.amber, 0.16);
			}
		}

		function drawPalm(p: Prop, t: number) {
			if (p.z < 3 || p.z > 150) return;
			const z = p.z;
			const s = focal / z;
			const base = project(p.x, 0, z);
			const sprite = palmSprites[Math.floor(p.seed * palmSprites.length) % palmSprites.length];
			if (!sprite) return;

			// A gust runs down the row: each palm lags the one before it.
			const gust = clamp((speed - 16) / 22);
			const sway =
				(Math.sin(t * 1.1 + p.seed * 6.3 + travel * 0.02) * 0.55 +
					Math.sin(t * 2.6 + p.seed * 2.1) * 0.25) *
				(0.4 + gust);

			const hPx = p.h * s;
			const wPx = hPx * (sprite.width / sprite.height);
			const haze = clamp((z - 35) / 140);
			offCtx.save();
			offCtx.globalAlpha = (T.dark ? 1 : 1) * (1 - haze * 0.5);
			offCtx.translate(base[0], base[1]);
			offCtx.rotate(sway * 0.035 + p.side * 0.006);
			offCtx.drawImage(sprite.canvas, -wPx / 2, -hPx, wPx, hPx);
			offCtx.restore();
		}

		function drawLamp(p: Prop) {
			if (p.z < 6 || p.z > 140) return;
			const z = p.z;
			const s = focal / z;
			const base = project(p.x, 0, z);
			const head = project(p.x - p.side * 0.9, p.h, z);
			const pole = T.dark ? mix(T.bg, T.teal, 0.3) : T.ink;

			offCtx.strokeStyle = css(pole);
			offCtx.lineWidth = Math.max(0.8, s * 0.14);
			offCtx.beginPath();
			offCtx.moveTo(base[0], base[1]);
			offCtx.lineTo(head[0], head[1]);
			offCtx.stroke();

			glow(head[0], head[1], Math.max(1.8, s * 3.4), T.amber, T.dark ? 0.55 : 0.3);
			offCtx.fillStyle = css(mix(T.amber, [255, 255, 255], 0.4));
			offCtx.fillRect(head[0] - 0.6, head[1] - 0.6, 1.4, 1.2);

			if (T.dark) {
				const floor = project(p.x - p.side * 0.9, 0, z);
				glow(floor[0], floor[1], Math.max(2.5, s * 6), T.amber, 0.14);
				// The lamp's reflection, dragged down the wet tarmac.
				const low = project(p.x - p.side * 0.9, 0, Math.max(z * 0.5, 4));
				offCtx.strokeStyle = css(T.amber, 0.16);
				offCtx.lineWidth = Math.max(1, s * 0.7);
				offCtx.beginPath();
				offCtx.moveTo(floor[0], floor[1]);
				offCtx.lineTo(low[0], low[1]);
				offCtx.stroke();
			}
		}

		function drawGround(t: number) {
			// Land under the city, so the blocks on the right stand on something.
			const land = offCtx.createLinearGradient(0, horizon, 0, gh);
			land.addColorStop(
				0,
				css(T.dark ? mix(T.bg, T.navy, 0.28) : mix(T.navy, [0, 0, 0] as RGB, 0.3))
			);
			land.addColorStop(
				1,
				css(T.dark ? mix(T.bg, [0, 0, 0] as RGB, 0.4) : mix(T.navy, [0, 0, 0] as RGB, 0.5))
			);
			offCtx.fillStyle = land;
			offCtx.fillRect(0, horizon, gw, gh - horizon);

			// The bay beyond the sea wall, a wedge that widens toward us.
			const wallNear = project(-ROAD_HALF - 0.35, 0, NEAR);
			const wallFar = project(-ROAD_HALF - 0.35, 0, 220);
			offCtx.save();
			offCtx.beginPath();
			offCtx.moveTo(0, gh);
			offCtx.lineTo(wallNear[0], wallNear[1]);
			offCtx.lineTo(wallFar[0], wallFar[1]);
			offCtx.lineTo(0, horizon);
			offCtx.closePath();
			offCtx.clip();

			const sea = offCtx.createLinearGradient(0, horizon, 0, gh);
			sea.addColorStop(0, css(T.dark ? mix(T.navy, T.teal, 0.6) : mix(T.seafoam, T.skyLow, 0.5)));
			sea.addColorStop(0.25, css(T.dark ? mix(T.bg, T.navy, 0.5) : mix(T.teal, T.navy, 0.2)));
			sea.addColorStop(1, css(T.dark ? mix(T.bg, T.navy, 0.15) : mix(T.teal, T.navy, 0.4)));
			offCtx.fillStyle = sea;
			offCtx.fillRect(0, horizon, gw, gh - horizon);

			// The sun's road across the water, broken into glitter.
			const sunX = cx - gw * (0.22 + sunShift);
			for (let i = 0; i < 26; i++) {
				const k = i / 26;
				const y = horizon + Math.pow(k, 2.1) * (gh - horizon);
				const spread = gw * (0.04 + k * 0.24);
				const dashW = 0.8 + k * 3.2;
				for (let j = 0; j < 3; j++) {
					const seed = hash(i * 13 + j, 201);
					const wob = Math.sin(t * 0.9 + i * 0.7 + j * 2.1) * spread * 0.32;
					const x = sunX + (seed - 0.5) * spread + wob;
					if (hash(i * 5 + j, 202) < 0.35) continue;
					offCtx.fillStyle = css(
						T.dark ? T.amber : mix(T.sunCore, T.amber, 0.3),
						(1 - k) * 0.85
					);
					offCtx.fillRect(x, y, dashW, Math.max(0.6, 0.4 + k * 1.2));
				}
			}

			// Swell: fine horizontal strokes, denser toward us.
			for (let i = 0; i < 24; i++) {
				const k = i / 24;
				const y = horizon + Math.pow(k, 1.6) * (gh - horizon);
				for (let j = 0; j < 5; j++) {
					const seed = hash(i * 7 + j, 211);
					const x = ((seed * gw + travel * (0.5 + k * 2)) % gw) - 2;
					offCtx.fillStyle = css(
						T.dark ? mix(T.teal, T.bg, 0.25) : mix(T.teal, T.bg, 0.55),
						0.55
					);
					offCtx.fillRect(x, y, 1 + k * 4, Math.max(0.6, 0.5 + k));
				}
			}
			offCtx.restore();

			// The road: a wedge cut between the sea wall and the city.
			const farZ = 220;
			const a = project(-ROAD_HALF, 0, farZ);
			const b = project(ROAD_HALF, 0, farZ);
			const c = project(ROAD_HALF, 0, NEAR);
			const d = project(-ROAD_HALF, 0, NEAR);
			offCtx.beginPath();
			offCtx.moveTo(a[0], a[1]);
			offCtx.lineTo(b[0], b[1]);
			offCtx.lineTo(c[0], c[1]);
			offCtx.lineTo(d[0], d[1]);
			offCtx.closePath();
			offCtx.fillStyle = css(T.road);
			offCtx.fill();

			// The road lightens toward the horizon and keeps a fine grain, so the
			// halftone has something to vary over all that asphalt.
			offCtx.save();
			offCtx.clip();
			const sheen = offCtx.createLinearGradient(0, horizon, 0, gh);
			sheen.addColorStop(0, css(mix(T.road, T.fog, 0.5), 0.75));
			sheen.addColorStop(0.25, css(mix(T.road, T.fog, 0.2), 0.12));
			sheen.addColorStop(1, css(mix(T.road, [0, 0, 0] as RGB, 0.3), 0.3));
			offCtx.fillStyle = sheen;
			offCtx.fillRect(0, horizon, gw, gh - horizon);
			for (let i = 0; i < 260; i++) {
				const x = hash(i, 221) * gw;
				const y = horizon + hash(i, 222) * (gh - horizon);
				offCtx.fillStyle = css(
					mix(T.road, hash(i, 223) > 0.5 ? T.bg : ([0, 0, 0] as RGB), 0.35),
					0.22
				);
				offCtx.fillRect(x, y, 1.4, 1.1);
			}
			offCtx.restore();

			// Light pooling at the far end.
			glow(cx, horizon + gh * 0.03, gw * 0.22, T.fog, T.dark ? 0.3 : 0.42);

			// The sea wall along the water side, its cap catching the light.
			offCtx.strokeStyle = css(
				T.dark ? mix(T.teal, T.seafoam, 0.5) : mix(T.lane, T.road, 0.3),
				0.9
			);
			offCtx.lineWidth = Math.max(0.8, Math.min(2.4, focal * 0.02));
			const w1 = project(-ROAD_HALF - 0.35, 1.25, NEAR);
			const w2 = project(-ROAD_HALF - 0.35, 1.25, 150);
			offCtx.beginPath();
			offCtx.moveTo(w1[0], w1[1]);
			offCtx.lineTo(w2[0], w2[1]);
			offCtx.stroke();

			// Curbs
			const curb = css(T.dark ? mix(T.teal, T.bg, 0.5) : mix(T.amber, T.bg, 0.25), 0.8);
			groundQuad(ROAD_HALF + 0.2, 0.22, NEAR, 120, curb);

			// Lane paint: the centre dashes rush under the car, the side lines
			// hold steady.
			const paint = css(T.lane, T.dark ? 0.65 : 0.9);
			// The paint scrolls toward us: each dash is 3.4 m long on a 7 m beat,
			// and the beat's phase is the distance already driven.
			// Paint starts a few metres out: the nearest dash would otherwise be a
			// slab of colour under the camera.
			const PAINT_NEAR = 6;
			const dashPhase = travel % 7;
			for (let z = NEAR - dashPhase; z < 130; z += 7) {
				const z0 = Math.max(z, PAINT_NEAR);
				const z1 = Math.min(z + 3.4, 130);
				if (z1 > z0 + 0.15) groundQuad(0, 0.16, z0, z1, paint);
				const s0 = Math.max(z + 3.5, PAINT_NEAR);
				const s1 = Math.min(z + 6.9, 130);
				if (s1 > s0 + 0.15) {
					groundQuad(-3.2, 0.12, s0, s1, paint);
					groundQuad(3.2, 0.12, s0, s1, paint);
				}
			}
			const edgePhase = travel % 10;
			for (let z = NEAR - edgePhase; z < 130; z += 10) {
				const z0 = Math.max(z, PAINT_NEAR);
				const z1 = Math.min(z + 8, 130);
				if (z1 <= z0 + 0.15) continue;
				groundQuad(-ROAD_HALF, 0.11, z0, z1, paint);
				groundQuad(ROAD_HALF, 0.11, z0, z1, paint);
			}
		}

		function drawWind() {
			// Dust and torn leaves, flung outward from the vanishing point.
			const strength = 0.22 + clamp((speed - 12) / 26) * 0.9;
			for (let i = 0; i < 24; i++) {
				const phase = (hash(i, 101) + travel * (0.03 + hash(i, 102) * 0.05)) % 1;
				const z = 3 + phase * 24;
				const xw = (hash(i, 103) - 0.5) * 15;
				const yw = 0.2 + hash(i, 104) * 2.4;
				const a = project(xw, yw, z);
				const b = project(xw, yw, z * 1.7);
				const alpha = (1 - phase) * 0.35 * strength;
				if (alpha < 0.02) continue;
				offCtx.strokeStyle = css(T.lane, alpha);
				offCtx.lineWidth = Math.max(0.7, 0.4 + phase * 1.3);
				offCtx.beginPath();
				offCtx.moveTo(a[0], a[1]);
				offCtx.lineTo(b[0], b[1]);
				offCtx.stroke();
			}
		}

		function drawLow(now: number) {
			const t = now / 1000;
			offCtx.setTransform(1, 0, 0, 1, 0, 0);
			drawSky(t);
			// The far city sits on the horizon, behind everything the road brings.
			drawSkyline();
			drawGround(t);

			const sorted = props.slice().sort((a, b) => b.z - a.z);
			for (const p of sorted) {
				if (p.kind === BUILDING) drawBuilding(p);
				else if (p.kind === PALM) drawPalm(p, t);
				else drawLamp(p);
			}

			drawWind();

			// Soften the very edges into the page, so the hero's copy never
			// fights the picture.
			const edge = offCtx.createLinearGradient(0, 0, 0, gh);
			edge.addColorStop(0, css(T.bg, T.dark ? 0.4 : 0.55));
			edge.addColorStop(0.22, css(T.bg, 0));
			edge.addColorStop(0.88, css(T.bg, 0));
			edge.addColorStop(1, css(T.bg, T.dark ? 0.4 : 0.18));
			offCtx.fillStyle = edge;
			offCtx.fillRect(0, 0, gw, gh);
		}

		// --- the halftone print -------------------------------------------------
		const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
			(v) => v / 16 - 0.47
		);
		// Sixteen ink levels: enough to keep a gradient smooth, few enough that
		// the ordered dither still shows its grid.
		const LEVELS = 8;

		function renderDots() {
			const px = offCtx.getImageData(0, 0, gw, gh).data;
			ctx.fillStyle = css(T.bg);
			ctx.fillRect(0, 0, width, height);

			const palette = T.palette;
			const maxR = cell * 0.6;
			// Keyed by ink and level; a Path2D per bucket, filled once each.
			const buckets: Record<number, Path2D> = {};

			for (let gy = 0; gy < gh; gy++) {
				for (let gx = 0; gx < gw; gx++) {
					const i = (gy * gw + gx) * 4;
					const r = px[i];
					const g = px[i + 1];
					const b = px[i + 2];
					const cellLum = (0.3 * r + 0.59 * g + 0.11 * b) / 255;

					// How much ink the cell asks for: on paper, its darkness; on the
					// night page, its light. Silhouettes stay paper, lights bloom.
					const cover = Math.pow(
						clamp(T.dark ? cellLum * 1.2 : 1 - cellLum),
						T.dark ? 0.55 : 0.72
					);
					if (cover <= 0.05) continue;

					// The ink nearest the cell's hue.
					let best = 0;
					let bd = Infinity;
					for (let p = 0; p < palette.length; p++) {
						const c = palette[p];
						const dr = c[0] - r;
						const dg = c[1] - g;
						const db = c[2] - b;
						const d = 0.3 * dr * dr + 0.5 * dg * dg + 0.2 * db * db;
						if (d < bd) {
							bd = d;
							best = p;
						}
					}

					const v = cover * LEVELS + BAYER[((gy & 3) << 2) | (gx & 3)] * 0.85;
					const level = Math.round(v);
					if (level <= 0) continue;

					const rad = maxR * Math.sqrt(level / LEVELS);
					const key = (best << 4) | level;
					let path = buckets[key];
					if (!path) {
						path = new Path2D();
						buckets[key] = path;
					}
					const px2 = gx * cell + cell * 0.5;
					const py2 = gy * cell + cell * 0.5;
					path.moveTo(px2 + rad, py2);
					path.arc(px2, py2, rad, 0, TAU);
				}
			}

			const keys = Object.keys(buckets)
				.map(Number)
				.sort((a, b) => a - b);
			for (const key of keys) {
				ctx.fillStyle = css(palette[key >> 4]);
				ctx.fill(buckets[key]);
			}
		}

		// --- the drive ---------------------------------------------------------
		function update(dt: number) {
			travel += speed * dt;
			for (const p of props) {
				p.z -= speed * dt;
				if (p.z < NEAR) p.z += SPAN;
			}
		}

		function drawFrame(now: number) {
			drawLow(now);
			renderDots();
		}

		let raf = 0;
		let last = 0;
		let running = false;
		let inView = true;

		function tick(now: number) {
			// The scene is a slow drive; 30fps is plenty and leaves the page smooth.
			if (now - last >= 31) {
				const dt = Math.min(0.1, (now - last) / 1000 || 0.033);
				last = now;
				const target = driving ? 34 : 17;
				speed += (target - speed) * Math.min(1, dt * 2.4);
				update(dt);
				drawFrame(now);
			}
			raf = requestAnimationFrame(tick);
		}

		function start() {
			if (running || reduced.matches || !inView || document.hidden) return;
			running = true;
			last = performance.now();
			raf = requestAnimationFrame(tick);
		}

		function stop() {
			running = false;
			cancelAnimationFrame(raf);
		}

		function resize() {
			const rect = host.getBoundingClientRect();
			const w = Math.max(320, Math.round(rect.width));
			const h = Math.max(240, Math.round(rect.height));
			if (w === width && h === height && gw > 1) return;
			width = w;
			height = h;
			dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvas.width = Math.round(w * dpr);
			canvas.height = Math.round(h * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.imageSmoothingEnabled = true;

			// One dot per cell, roughly the same grid at any window size.
			cell = Math.max(3, Math.min(7, Math.round(w / 300)));
			gw = Math.max(48, Math.ceil(w / cell));
			gh = Math.max(36, Math.ceil(h / cell));
			off.width = gw;
			off.height = gh;
			cx = gw * 0.6;
			horizon = gh * (width / height < 1.05 ? 0.54 : 0.66);
			focal = gw * (width / height < 1.05 ? 0.82 : 0.52);

			if (!running) drawFrame(performance.now());
		}

		seedScenery();
		resize();

		void Promise.all(PALM_ART.map((url) => loadPalm(url).catch(() => null))).then((list) => {
			palmImages = list.filter((img): img is HTMLImageElement => img !== null);
			buildPalmSprites();
			if (!running) drawFrame(performance.now());
		});

		const resizeObserver = new ResizeObserver(() => resize());
		resizeObserver.observe(host);

		// The theme can change under us; rebuild the inks from the new tokens.
		const themeObserver = new MutationObserver(() => {
			T = buildTheme();
			buildPalmSprites();
			if (!running) drawFrame(performance.now());
		});
		themeObserver.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['class', 'data-mode', 'style']
		});

		const viewObserver = new IntersectionObserver((entries) => {
			inView = entries.some((e) => e.isIntersecting);
			if (inView) start();
			else stop();
		});
		viewObserver.observe(host);

		const onVisibility = () => {
			if (document.hidden) stop();
			else start();
		};
		document.addEventListener('visibilitychange', onVisibility);

		if (reduced.matches) drawFrame(performance.now());
		else start();

		return () => {
			stop();
			resizeObserver.disconnect();
			themeObserver.disconnect();
			viewObserver.disconnect();
			document.removeEventListener('visibilitychange', onVisibility);
		};
	});
</script>

<div
	bind:this={host}
	class="vice-drive pointer-events-none absolute inset-0 overflow-hidden"
	aria-hidden="true">
	<canvas bind:this={canvas} class="vice-canvas block h-full w-full"></canvas>
</div>

<style>
	.vice-drive {
		isolation: isolate;
	}

	.vice-canvas {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
