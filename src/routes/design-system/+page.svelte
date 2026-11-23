<script lang="ts">
	import Breadcrumb from '#lib/components/other/Breadcrumb.svelte';
	import SectionTitle from '#lib/sections/layout/SectionTitle.svelte';

	const colorsList = [
		{
			name: 'Atlantic Teal (Ocean Drive)',
			token: 'var(--primary)',
			desc: 'Primary action and focus colour. Deep enough for white text, cool enough to carry the whole interface.',
			oklch: 'oklch(0.46 0.095 212)',
			hex: '#0F6F7A'
		},
		{
			name: 'Midnight Navy (Structural Ink)',
			token: 'var(--foreground)',
			desc: 'Deep navy text and structural ink in Light Mode. Reads architectural rather than black.',
			oklch: 'oklch(0.19 0.032 250)',
			hex: '#16222E'
		},
		{
			name: 'Limestone (South Beach)',
			token: 'var(--background)',
			desc: 'Warm limestone canvas in Light Mode, borrowed from Miami Art Deco facades.',
			oklch: 'oklch(0.985 0.009 85)',
			hex: '#FBF7EE'
		},
		{
			name: 'Midnight Water (Night Deco)',
			token: 'var(--background) [Dark]',
			desc: 'Deep navy night surface in Dark Mode, lit by aqua and coral rather than pure black.',
			oklch: 'oklch(0.16 0.032 250)',
			hex: '#0E1A24'
		},
		{
			name: 'Seafoam Surface',
			token: 'var(--secondary)',
			desc: 'Quiet aqua surface for secondary containers, code rows, and muted accents.',
			oklch: 'oklch(0.94 0.018 200)',
			hex: '#E7F2F0'
		}
	];

	const typographyList = [
		{
			role: 'Display & Editorial Accents',
			family: 'Allo Variable (ROND 85, optical size auto)',
			sample: 'OCEAN DRIVE — Nghệ thuật kết nối',
			class: 'text-3xl md:text-4xl tracking-tight font-fancy italic'
		},
		{
			role: 'Primary Headings',
			family: 'Allo Variable (weight 500–700)',
			sample: 'Thiết kế website may đo với độ chính xác cao',
			class: 'font-semibold text-xl md:text-2xl text-foreground'
		},
		{
			role: 'Body Text & Prose',
			family: 'Allo Variable (weight 400, optical size auto)',
			sample: 'Clear interfaces, fast websites, and software that does not make people stop and think — Tối ưu hóa trải nghiệm người dùng.',
			class: 'text-sm md:text-base text-foreground/80 leading-relaxed'
		}
	];

	const philosophyItems = [
		{
			title: 'Art Deco Geometry',
			desc: 'Stepped towers, fins, and crisp 1px blueprint borders. The grid stays strict; the decoration comes from sun, skyline, and palms.'
		},
		{
			title: 'The Sunset Gradient',
			desc: 'Indigo → Atlantic teal → burnt coral → amber. Four bands, low saturation in the UI, richer only inside the hero scene.'
		},
		{
			title: 'Salt, Chrome & Restraint',
			desc: 'Limestone and navy carry the page. Coral and amber are accents, never fields. Palms frame the edges; copy keeps the centre.'
		}
	];
</script>

<svelte:head>
	<title>Design System | Ocean Drive / Neon Deco</title>
	<meta
		name="description"
		content="Design system documentation for the portfolio: Atlantic teal, limestone, midnight navy, Allo typography, and the blueprint spacing rules." />
</svelte:head>

<Breadcrumb />

<!-- Header Banner -->
<header class="space-y-4 border-b border-border signature-padding">
	<h1 class="font-fancy text-3xl md:text-5xl text-foreground">Ocean Drive Design System</h1>
	<p class="text-muted-foreground text-sm md:text-base max-w-3xl leading-relaxed">
		A Miami Art Deco system: limestone and navy surfaces, Atlantic teal for action, coral and amber for
		sunset heat, and Allo across every size. Strict blueprint grid, warm coast colour.
	</p>
</header>

<!-- Section 1: Philosophy -->
<section class="space-y-6">
	<SectionTitle sectionTitle="1. Philosophical Foundations" />

	<div class="grid grid-cols-1 md:grid-cols-3 border-t">
		{#each philosophyItems as item (item.title)}
			<div class="blueprint-card space-y-3">
				<h3 class="font-medium text-base text-foreground">{item.title}</h3>
				<p class="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
			</div>
		{/each}
	</div>
</section>

<!-- Section 2: Color Palette -->
<section class="space-y-6">
	<SectionTitle sectionTitle="2. Color System (OKLCH)" />

	<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
		{#each colorsList as color (color.name)}
			<div class="border border-border p-5 bg-card space-y-4">
				<div
					style="background-color: {color.token}; color: {color.name.includes('Limestone') ||
					color.name.includes('Seafoam')
						? '#16222E'
						: '#F6F1E7'};"
					class="w-full h-24 border border-border shadow-inner flex items-end justify-end p-2 text-sm font-mono">
					{color.hex}
				</div>
				<div>
					<h4 class="font-medium text-sm text-foreground">{color.name}</h4>
					<p class="font-mono text-sm text-primary mt-0.5">{color.token}</p>
					<p class="text-sm text-muted-foreground mt-2 leading-normal">{color.desc}</p>
				</div>
			</div>
		{/each}
	</div>
</section>

<!-- Section 3: Typography -->
<section class="space-y-6">
	<SectionTitle sectionTitle="3. Typography Scale" />

	<div class="border border-border divide-y divide-border bg-card">
		{#each typographyList as type (type.role)}
			<div class="p-6 space-y-2">
				<div class="flex flex-wrap justify-between text-sm text-muted-foreground font-mono">
					<span>{type.role}</span>
					<span>{type.family}</span>
				</div>
				<div class={type.class}>
					{type.sample}
				</div>
			</div>
		{/each}
	</div>
</section>

<!-- Section 4: Blueprint Grid & Spacing -->
<section class="space-y-6">
	<SectionTitle sectionTitle="4. Blueprint Grid & Spacing" />

	<div class="blueprint-card space-y-4">
		<h3 class="font-medium text-base text-foreground">
			Gapless Grid System & Intersection Markers
		</h3>
		<p class="text-sm text-muted-foreground leading-relaxed">
			All container components adhere to crisp 1px borders (`border-grid-r`, `border-grid-b`) with
			teal intersection ticks (`+` / `grid-plus`) positioned at pixel origins to mirror
			architectural drafting blueprints.
		</p>
		<div class="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
			<div
				class="p-4 border border-border bg-background text-center font-mono text-sm text-muted-foreground">
				p-6 (1.5rem / 24px)
			</div>
			<div
				class="p-4 border border-border bg-background text-center font-mono text-sm text-muted-foreground">
				pb-20 (5rem / 80px)
			</div>
			<div
				class="p-4 border border-border bg-background text-center font-mono text-sm text-muted-foreground">
				gap-0 (Matrix)
			</div>
			<div
				class="p-4 border border-border bg-background text-center font-mono text-sm text-muted-foreground">
				min text-sm (14px)
			</div>
		</div>
	</div>
</section>
