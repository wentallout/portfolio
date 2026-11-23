<svelte:options css="injected" />

<script lang="ts">
	let {
		title = 'Untitled Project',
		description = '',
		techStack = [],
		siteUrl = 'wentallout.io.vn'
	}: {
		title: string;
		description?: string;
		techStack?: string[];
		siteUrl?: string;
	} = $props();
</script>

<!-- Ocean Drive: Allo, one weight, two sizes, midnight navy / limestone / teal / coral / amber -->
<div
	style="display:flex;flex-direction:column;width:100%;height:100%;background:#0E1A24;color:#F6F1E7;font-family:Allo,sans-serif;font-weight:500"
>
	<div style="display:flex;width:100%;height:4px;background-image:linear-gradient(90deg,#2FB6B0,#E46A45 55%,#F2B33D)"></div>
	<div style="display:flex;flex-direction:column;flex:1;padding:40px;justify-content:space-between">
		<div style="display:flex;justify-content:space-between;align-items:center">
			<span style="font-size:14px;color:#2FB6B0;letter-spacing:3px">PROJECT — wentallout.io.vn</span>
			<span style="font-size:14px;color:#8FA6B2">{siteUrl}</span>
		</div>
		<div style="display:flex;flex-direction:column;gap:14px">
			<h1 style="font-size:40px;line-height:1.05;margin:0;color:#F6F1E7">{title}</h1>
			{#if description}
				<p style="font-size:14px;line-height:1.6;margin:0;color:#8FA6B2">{description}</p>
			{/if}
		</div>
		<div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid #223747;padding-top:16px">
			<span style="font-size:14px;color:#8FA6B2">
				{#if techStack.length}{techStack.slice(0, 4).join('  ·  ')}{:else}khoa nguyen — product & engineering{/if}
			</span>
			<span style="font-size:14px;color:#E46A45">wentallout.io.vn</span>
		</div>
	</div>
</div>
