<script lang="ts">
	import { tooltip } from '#lib/actions/tooltip.js';
	import BlurText from '#lib/components/BlurText.svelte';
	import MiamiVice from '#lib/components/ViceDrive.svelte';
	import { CAL_BOOKING_LINK } from '#lib/constants/personal.js';
	import { Button } from '#lib/components/ui/button/index.js';

	const calBookingLink = CAL_BOOKING_LINK;

	let driving = $state(false);

	function isInteractive(target: EventTarget | null) {
		return (
			target instanceof Element &&
			target.closest('a, button, input, textarea, select, [role="button"]') !== null
		);
	}

	function startDrive(event: PointerEvent) {
		if (isInteractive(event.target)) return;
		driving = true;
	}

	function endDrive() {
		driving = false;
	}
</script>

<svelte:window onblur={endDrive} onpointercancel={endDrive} onpointerup={endDrive} />

<!-- Full-bleed halftone drive. Hold anywhere to boost; links and buttons
     keep their normal click behaviour. -->
<div
	class="hero relative w-full overflow-hidden border border-border select-none cursor-grab active:cursor-grabbing"
	aria-label="Animated halftone night drive scene"
	onpointerdown={startDrive}
	onpointerleave={endDrive}
	role="region">
	<div class="absolute inset-0 z-0" aria-hidden="true">
		<MiamiVice {driving} />
	</div>

	<!-- Soft veil, not a card: keeps the copy readable while the scene stays visible. -->
	<div class="hero-veil absolute inset-0 z-10 pointer-events-none"></div>

	<div
		class="relative z-20 flex min-h-152 flex-col px-8 pt-10 pb-12 md:min-h-144 md:justify-center">
		<div class="max-w-xl flex flex-col items-start text-left">
			<h1
				class="text-2xl sm:text-2xl md:text-2xl font-medium tracking-tight text-foreground mb-5 leading-tight w-full flex flex-wrap items-baseline gap-x-1 text-pretty">
				<BlurText
					class="text-4xl sm:text-5xl md:text-6xl font-medium tracking-tight leading-none text-foreground"
					animateBy="words"
					direction="top"
					stepDuration={0.35}
					text="I make apps people enjoy."
					threshold={0.1} />
			</h1>

			<p
				class="text-sm sm:text-base text-muted-foreground max-w-lg font-normal leading-relaxed mb-8 text-pretty">
				I'm Khoa Nguyen. I care about simple software.
			</p>

			<div class="flex flex-wrap items-center justify-start gap-4">
				<span use:tooltip={{ position: 'top', text: 'Schedule a friendly discovery call' }}>
					<Button
						class="h-auto px-6 py-2.5 text-base has-[>svg]:px-6"
						href={calBookingLink}
						size="lg">
						Let's talk
					</Button>
				</span>

				<Button
					class="h-auto px-6 py-2.5 text-base has-[>svg]:px-6"
					href="/projects"
					size="lg"
					variant="outline">
					See my work
				</Button>
			</div>
		</div>
	</div>
</div>

<style>
	.hero {
		background-color: var(--background);
	}

	.hero-veil {
		background: linear-gradient(
			90deg,
			color-mix(in oklch, var(--background) 74%, transparent) 0%,
			color-mix(in oklch, var(--background) 66%, transparent) 16%,
			color-mix(in oklch, var(--background) 44%, transparent) 32%,
			color-mix(in oklch, var(--background) 14%, transparent) 50%,
			transparent 68%
		);
	}

	@media (max-width: 767px) {
		.hero-veil {
			background: linear-gradient(
				180deg,
				color-mix(in oklch, var(--background) 80%, transparent) 0%,
				color-mix(in oklch, var(--background) 68%, transparent) 46%,
				color-mix(in oklch, var(--background) 40%, transparent) 62%,
				color-mix(in oklch, var(--background) 12%, transparent) 80%,
				transparent 100%
			);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.hero {
			cursor: default;
		}
	}
</style>
