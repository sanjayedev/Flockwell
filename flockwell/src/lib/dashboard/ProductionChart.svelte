<script lang="ts">
	let period = $state(7);
	const weekly = [39, 41, 38, 44, 42, 41.52, 42.85];
	const monthly = [38, 39, 40, 42, 44, 41, 42.12];
	let current = $derived(period === 7 ? weekly : monthly);
	let previous = $derived(
		period === 7 ? [34, 36, 33, 39, 37, 41, 38] : [32, 35, 34, 38, 39, 40, 37]
	);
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
		{#each [0, 10, 20, 30, 40, 50] as tick (tick)}
			<div class="tick" style:bottom={tick * 2 + '%'}><span>{tick}{tick ? 'k' : ''}</span></div>
		{/each}
		{#each current as value, i (i)}
			<div class="pair" data-tip={value + 'k / ' + previous[i] + 'k'}>
				<div class="bar" style:height={value * 2 + '%'}></div>
				<div class="bar" style:height={previous[i] * 2 + '%'}></div>
				<small>
					{period === 7 ? 25 + i : 4 + i * 4} Dec<span class="sr-only">
						{value} thousand eggs, previously {previous[i]} thousand
					</span>
				</small>
			</div>
		{/each}
	</div>
</section>
