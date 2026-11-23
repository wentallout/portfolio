<script lang="ts">
	import './layout.css';
	import { goto, onNavigate } from '$app/navigation';
	import Footer from '#lib/components/layout/footer/Footer.svelte';
	import BottomNav from '#lib/components/layout/bottom/BottomNav.svelte';
	import NavBar from '#lib/components/layout/header/NavBar.svelte';
	import GlassShatter from '#lib/components/GlassShatter.svelte';
	import Revolver from '#lib/components/Revolver.svelte';
	import TargetCursor from '#lib/components/TargetCursor.svelte';
	import SfxProvider from '#lib/components/SfxProvider.svelte';
	import Misc from '#lib/sections/layout/Misc.svelte';
	import HalftonePalm from '#lib/components/HalftonePalm.svelte';
	import SunGlitter from '#lib/components/SunGlitter.svelte';
	// import { attachGlyphnav } from 'glyphnav/sveltekit';
	import { ModeWatcher } from 'mode-watcher';
	import { Toaster } from '#lib/components/ui/sonner/index.js';
	import { onMount } from 'svelte';
	import { authClient } from '#lib/auth-client.js';

	let { children, data } = $props();

	onNavigate((navigation) => {
		if (!document.startViewTransition) return;

		return new Promise<void>((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
				// Let any font face the incoming page needs finish loading before the
				// browser snapshots it, otherwise the cross-fade paints fallback text.
				await document.fonts.ready;
			});
		});
	});

	onMount(() => {
		document.documentElement.toggleAttribute('hydrated', true);

		// Warm the Allo family used across every route, so no page paints fallback
		// text while a face is still resolving. The obliques share the same family.
		void Promise.all([
			document.fonts.load('400 1rem "Allo"'),
			document.fonts.load('italic 400 1rem "Allo"')
		]);


		function getJwtExp(token: string): number | null {
			try {
				const p = token.split('.')[1];
				if (!p) return null;
				const j = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/')));
				return typeof j.exp === 'number' ? j.exp : null;
			} catch {
				return null;
			}
		}

		function persistToken(token: string, expiresAt?: string | Date | number) {
			let expSec: number | null = null;
			if (expiresAt) {
				const d = new Date(expiresAt as string);
				if (!isNaN(d.getTime())) expSec = Math.floor(d.getTime() / 1000);
				else if (typeof expiresAt === 'number') expSec = Math.floor(expiresAt / 1000);
			}
			if (!expSec) expSec = getJwtExp(token);
			const nowSec = Math.floor(Date.now() / 1000);
			let maxAge = expSec ? expSec - nowSec : 60 * 60 * 24 * 7;
			// clamp: at least 1h, at most 30d — "keep me logged in at all times"
			maxAge = Math.max(60 * 60, Math.min(maxAge, 60 * 60 * 24 * 30));
			if (!Number.isFinite(maxAge) || maxAge <= 0) maxAge = 60 * 60 * 24 * 7;
			const secure = window.location.protocol === 'https:' ? '; Secure' : '';
			const base = `path=/; SameSite=Lax; max-age=${maxAge}${secure}`;
			const enc = encodeURIComponent(token);
			document.cookie = `better-auth.session_token=${enc}; ${base}`;
			document.cookie = `__Secure-better-auth.session_token=${enc}; ${base}`;
			document.cookie = `neon_auth_token=${enc}; ${base}`;
		}

		async function syncSession() {
			try {
				const res: any = await authClient.getSession();
				const token = res?.data?.session?.token ?? res?.data?.token;
				const expiresAt = res?.data?.session?.expiresAt;
				if (token) persistToken(token, expiresAt);
			} catch {}
		}

		// Better Auth verifier: after OAuth, Neon redirects to /?neon_auth_session_verifier=...
		const url = new URL(window.location.href);
		const isStudioRoute =
			window.location.pathname === '/studio' || window.location.pathname.startsWith('/studio/');
		if (url.searchParams.has('neon_auth_session_verifier')) {
			authClient.getSession().then((res: any) => {
				try {
					const token = res?.data?.session?.token ?? res?.data?.token;
					const expiresAt = res?.data?.session?.expiresAt;
					if (token) persistToken(token, expiresAt);
				} catch {}
				url.searchParams.delete('neon_auth_session_verifier');
				const dest = url.searchParams.get('redirect') ?? '/studio';
				const clean = dest.startsWith('/') ? dest : '/studio';
				history.replaceState(null, '', url.pathname + url.search);
				goto(clean, { replaceState: true });
			});
		} else if (isStudioRoute) {
			// Public pages skip Neon get-session: avoids third-party cookie warnings,
			// extra network on LCP, and bfcache eviction from active connections.
			// Studio routes still refresh the mirrored cookie.
			if ('requestIdleCallback' in window) {
				(requestIdleCallback as (cb: () => void) => void)(() => syncSession());
			} else {
				setTimeout(syncSession, 3000);
			}
		}

		// Keep-alive only on studio routes — public pages keep bfcache cacheable.
		const interval = isStudioRoute ? window.setInterval(syncSession, 10 * 60 * 1000) : 0;
		const onVisible = () => {
			if (isStudioRoute && document.visibilityState === 'visible') syncSession();
		};
		const onFocus = () => {
			if (isStudioRoute) syncSession();
		};
		document.addEventListener('visibilitychange', onVisible);
		window.addEventListener('focus', onFocus);
		// const detachGlyphnav = attachGlyphnav(goto, {
		// 	animatePopState: true,
		// 	commit: 'before',
		// 	duration: 250
		// }).detach;
		const cleanupKeepAlive = () => {
			clearInterval(interval);
			document.removeEventListener('visibilitychange', onVisible);
			window.removeEventListener('focus', onFocus);
		};

		// WebMCP: expose site tools to AI agents via browser
		// @ts-expect-error - WebMCP is experimental
		const modelContext = navigator.modelContext ?? document.modelContext;
		const registerTool = modelContext?.registerTool ?? modelContext?.provideContext;

		if (typeof modelContext?.registerTool === 'function') {
			const controller = new AbortController();
			const signal = controller.signal;

			// ModelContext requires `execute` inside the tool definition (not as 2nd arg).
			// Wrap in try/catch — different browsers gate the API differently.
			try {
				modelContext.registerTool(
					{
						name: 'search_blogs',
						description: 'Search blog posts by keyword. Returns matching titles and URLs.',
						inputSchema: {
							type: 'object',
							properties: {
								query: { type: 'string', description: 'Search keyword' }
							},
							required: ['query']
						},
						execute: async ({ query }: { query: string }) => {
							try {
								const res = await fetch(`/api/blogs`);
								const blogs = await res.json();
								const q = query.toLowerCase();
								const matches = blogs
									.filter((b: { meta: { title: string; description?: string } }) =>
										`${b.meta.title} ${b.meta.description || ''}`.toLowerCase().includes(q)
									)
									.slice(0, 5)
									.map((b: { meta: { title: string }; path: string }) => ({
										title: b.meta.title,
										path: b.path
									}));
								return { query, results: matches };
							} catch (e) {
								return { error: String(e) };
							}
						}
					},
					{ signal }
				);
			} catch (e) {
				console.warn('[modelContext] search_blogs register failed', e);
			}

			try {
				modelContext.registerTool(
					{
						name: 'get_projects',
						description: 'List portfolio projects with links',
						inputSchema: { type: 'object', properties: {}, required: [] },
						execute: async () => {
							return {
								projects: [
									{ name: 'NVault', path: '/projects/nvault' },
									{ name: 'Reza', path: '/projects/reza' },
									{ name: 'Stock Grabber', path: '/projects/stock-grabber' },
									{ name: 'Super Tab Manager', path: '/projects/super-tab-manager' }
								]
							};
						}
					},
					{ signal }
				);
			} catch (e) {
				console.warn('[modelContext] get_projects register failed', e);
			}

			try {
				modelContext.registerTool(
					{
						name: 'navigate',
						description: 'Navigate to a site section',
						inputSchema: {
							type: 'object',
							properties: {
								path: {
									type: 'string',
									description: 'Path to navigate to',
									enum: ['/', '/about', '/projects', '/blogs', '/contact', '/design-system']
								}
							},
							required: ['path']
						},
						execute: async ({ path }: { path: string }) => {
							await goto(path);
							return { navigated: path };
						}
					},
					{ signal }
				);
			} catch (e) {
				console.warn('[modelContext] navigate register failed', e);
			}

			try {
				modelContext.registerTool(
					{
						name: 'get_contact_info',
						description: 'Get contact information for Khoa Nguyen',
						inputSchema: { type: 'object', properties: {}, required: [] },
						execute: async () => {
							return {
								email: 'wentallout@gmail.com',
								booking: 'https://cal.com/wentallout/web',
								linkedin: 'https://linkedin.com/in/wentallout',
								github: 'https://github.com/wentallout'
							};
						}
					},
					{ signal }
				);
			} catch (e) {
				console.warn('[modelContext] get_contact_info register failed', e);
			}

			return () => {
				controller.abort();
				cleanupKeepAlive();
				// detachGlyphnav();
			};
		} else if (typeof registerTool === 'function') {
			// Fallback for older EPP provideContext API

			registerTool({
				tools: [
					{
						name: 'get_portfolio_info',
						description: 'Get information about the portfolio projects and skills',
						inputSchema: { type: 'object', properties: {} },
						execute: async () => ({
							contact: 'Use /contact to reach out',
							projects: 'Check /projects for a list of my work',
							skills: 'Check /about for my technical stack'
						})
					},
					{
						name: 'search_blogs',
						description: 'Search blogs',
						inputSchema: {
							type: 'object',
							properties: { query: { type: 'string' } },
							required: ['query']
						},
						execute: async ({ query }) => {
							const res = await fetch('/api/blogs');
							const blogs = await res.json();
							return blogs
								.filter((b) => b.meta.title.toLowerCase().includes(query.toLowerCase()))
								.slice(0, 5);
						}
					}
				]
			});
			return () => {
				cleanupKeepAlive();
				// detachGlyphnav();
			};
		}

		return () => {
			cleanupKeepAlive();
			// detachGlyphnav();
		};
	});
</script>

<ModeWatcher defaultMode="system" />
<Toaster closeButton position="top-right" richColors />
<SfxProvider />
<TargetCursor
	hideDefaultCursor={false}
	hoverDuration={0.2}
	parallaxOn={true}
	spinDuration={2}
	targetSelector=".cursor-target" />
<GlassShatter />
<Revolver />
<Misc />

<div
	class="min-h-screen layout-gutter-bg antialiased selection:bg-primary/25 selection:text-primary transition-colors duration-200 overflow-x-hidden relative">
	<!-- The page floor is water catching the sun's light, with the palms in front. -->
	<SunGlitter />

	<!-- Ambient halftone palms in the outer page gutters -->
	<div
		class="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-70 select-none dark:opacity-55"
		aria-hidden="true">
		<div class="absolute -bottom-6 -left-8 w-48 h-48 sm:w-64 sm:h-64">
			<HalftonePalm seed={0} />
		</div>
		<div class="absolute -bottom-10 -right-10 w-56 h-56 sm:w-72 sm:h-72">
			<HalftonePalm flip seed={2} />
		</div>
	</div>

	<div
		class="max-w-6xl mx-auto px-4 sm:px-6 md:px-8 py-4 sm:py-6 md:py-8 min-h-screen flex flex-col text-foreground relative z-10 mb-16 md:mb-0 transition-colors duration-200">
		<NavBar user={data?.user} />

		<main id="main-content" class="grow w-full relative z-10">
			{@render children?.()}
		</main>

		<Footer />
	</div>

	<BottomNav />
</div>
