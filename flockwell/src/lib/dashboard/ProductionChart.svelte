<script lang="ts">
	import type { Row } from './catalog.js';
	import { eggs } from './business.js';
	let { records }: { records: Row[] } = $props();
	let period = $state(7);
	function daily(index: number) {
		const date = new Date(Date.UTC(2026, 11, index)).toISOString().slice(0, 10);
		return records.filter((r) => r.Date === date).reduce((a, r) => a + eggs(r), 0) / 1000;
	}
	function series(end: number, size: number) {
		return Array.from(
			{ length: 7 },
			(_, i) =>
				Math.round(
					(100 *
						Array.from({ length: size }, (_, j) => daily(end - (6 - i) * size - j)).reduce(
							(a, b) => a + b,
							0
						)) /
						size
				) / 100
		);
	}
	let current = $derived(series(31, period / 7));
	let previous = $derived(series(31 - period, period / 7));
	let scale = $derived(Math.max(5, Math.ceil(Math.max(...current, ...previous) / 5) * 5));
</script>

<section>
	<div class="row">
		<h2>Egg production</h2>
		<select class="push" aria-label="Chart period" bind:value={period}>
			<option value={7}>Last 7 days</option><option value={28}>Last 28 days</option>
		</select>
	</div>
	<div class="legend">
		<span>{period === 7 ? 'Daily collection' : '4-day average'}</span><span>Previous period</span>
	</div>
	<div class="plot">
		{#each [0, 1, 2, 3, 4, 5] as tick (tick)}<div class="tick" style:bottom={tick * 20 + '%'}>
				<span>{(tick * scale) / 5}{tick ? 'k' : ''}</span>
			</div>{/each}
		{#each current as value, i (i)}
			<div class="pair" data-tip={value + 'k / ' + previous[i] + 'k'}>
				<div class="bar" style:height={(value * 100) / scale + '%'}></div>
				<div class="bar" style:height={(previous[i] * 100) / scale + '%'}></div>
				<small>
					{31 - ((6 - i) * period) / 7} Dec<span class="sr-only">
						{value} thousand eggs, previously {previous[i]} thousand
					</span>
				</small>
			</div>
		{/each}
	</div>
</section>
