<script lang="ts">
	import { page } from '$app/state';
	import { haptic } from '#lib/actions/haptics.js';
	import { navItems } from '#lib/config.js';
	import { EnvelopeSimple, Folder, Pen, User } from '#lib/assets/icons/icons.js';

	type Props = {
		visible?: boolean;
	};

	let { visible = false }: Props = $props();

	const navIconMap: Record<string, typeof Pen> = {
		'/blogs': Pen,
		'/projects': Folder,
		'/about': User,
		'/contact': EnvelopeSimple
	};

	const links = $derived([...navItems]);

	function isActive(path: string) {
		if (path === '/') return page.url.pathname === '/';
		return page.url.pathname.startsWith(path);
	}
</script>

<!-- Desktop-only: hidden below md so mobile BottomNav is untouched.
	 Flip rail: the top horizontal bar "turns" 90° around its right edge and docks
	 flush to the left border of the max-w-6xl page container. Every cell is square
	 (aspect-square of the 68px-wide rail), KN cap included. -->
<aside
	class="fixed top-1/2 z-40 hidden -translate-y-1/2 md:block left-3 xl:left-[calc(50%-36rem-76px)] [perspective:1200px]"
	aria-label="floating navigation"
	aria-hidden={!visible}>
	<nav
		aria-label="scrolled section menu"
		class="relative flex w-17 flex-col items-stretch border border-border/80 bg-background/95 shadow-lg shadow-black/5 transition-[transform,opacity,background-color] duration-500 [transform-style:preserve-3d] [backface-visibility:hidden] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] {visible
			? 'pointer-events-auto opacity-100 [transform:translateX(0)_rotateY(0deg)]'
			: 'pointer-events-none opacity-0 [transform:translateX(-2rem)_rotateY(68deg)]'}"
		style="transform-origin: right center;">
		<!-- brand cap — this IS the home button, mirroring the "Khoa Nguyen" logo cell of the top bar -->
		<a
			href="/"
			use:haptic={'selection'}
			tabindex={visible ? 0 : -1}
			aria-label="Khoa Nguyen — home"
			aria-current={isActive('/') ? 'page' : undefined}
			class="flex aspect-square w-full items-center justify-center border-b border-border/70 font-fancy text-sm tracking-tight transition-colors {isActive(
				'/'
			)
				? 'bg-primary/15 text-primary'
				: 'text-foreground hover:text-primary'}">
			KN
		</a>

		{#each links as link, i (link.path)}
			{@const Icon = navIconMap[link.path] ?? Pen}
			{@const active = isActive(link.path)}
			<a
				href={link.path}
				use:haptic={'selection'}
				tabindex={visible ? 0 : -1}
				aria-label={link.title}
				aria-current={active ? 'page' : undefined}
				class="group relative flex aspect-square w-full flex-col items-center justify-center gap-1 border-b border-border/50 px-1 transition-colors duration-200 last:border-b-0 {active
					? 'bg-primary/15 text-primary'
					: 'text-foreground/65 hover:bg-muted hover:text-foreground'}">
				<Icon width="19" height="19" />
				<span class="text-sm font-normal">{link.title}</span>
			</a>
		{/each}

		
	</nav>
</aside>
