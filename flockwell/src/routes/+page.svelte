<script lang="ts">
	import logo from '#lib/assets/favicon.svg';
	import Icon from '#lib/dashboard/Icon.svelte';
	import Farm from '#lib/dashboard/Farm.svelte';
	import Records from '#lib/dashboard/Records.svelte';
	import ProductionChart from '#lib/dashboard/ProductionChart.svelte';
	import { sections, metrics, alerts } from '#lib/dashboard/demo.js';
	let active = $state(0);
	let expanded = $state(false);
	let notice = $state<(typeof alerts)[number]>();
	let dialog: HTMLDialogElement;
	const groups: Record<number, string> = { 0: 'WORKSPACE', 1: 'PRODUCTION', 5: 'COMMERCE' };
	function open(section: number) {
		active = section;
		expanded = false;
		dialog.close();
		window.scrollTo(0, 0);
	}
	function showAlert(item?: typeof notice) {
		notice = item;
		dialog.showModal();
	}
	function points(values: number[]) {
		return values.map((value, i) => i * 10 + ',' + (39 - value * 2)).join(' ');
	}
	function openNotice() {
		if (notice) open(notice.section);
	}
</script>

<svelte:head><title>{sections[active]} | Flockwell</title></svelte:head>
<svelte:window
	onkeydown={(event: KeyboardEvent) => {
		if (event.key === 'Escape') expanded = false;
	}}
/>
{#if expanded}<button class="backdrop" aria-label="Close menu" onclick={() => (expanded = false)}
	></button>{/if}
<nav class={{ show: expanded }}>
	<div><img src={logo} alt="" />Flockwell</div>
	{#each sections as name, i (name)}
		{#if groups[i]}<small>{groups[i]}</small>{/if}
		<button
			class={{ active: i === active }}
			aria-current={i === active ? 'page' : undefined}
			onclick={() => open(i)}
		>
			<Icon index={i} />{name}
		</button>
	{/each}
	<footer>
		<div class="row">
			<span>SE</span>
			<div style="display:block;padding:0;font-size:14px">Sanjay E<em>Administrator</em></div>
		</div>
	</footer>
</nav>
{#snippet issues()}
	{#each alerts as item, i (item.title)}
		<button class="issue" onclick={() => showAlert(item)}>
			<i class={{ warning: i === 0, delivery: i === 2 }}>
				<Icon index={i ? item.section : 11} />
			</i><span>{item.title}<small>{item.summary}</small></span>
		</button>
	{/each}
{/snippet}
<main>
	<header>
		<button
			id="menu"
			aria-label="Menu"
			aria-expanded={expanded}
			onclick={() => (expanded = !expanded)}
		>
			☰
		</button>
		<span class="muted">Workspace / </span><b>{sections[active]}</b>
		<div class="push row muted">31 Dec 2026</div>
		<button aria-label="Notifications" onclick={() => showAlert()}>
			<Icon index={9} /><b style="color:#c47918;margin-left:-16px;margin-top:-16px">•</b>
		</button>
	</header>
	<article>
		<div class="hero">
			<h1>{active ? sections[active] : 'Operations overview'}</h1>
			<p>All locations · Demo data</p>
			<Farm />
		</div>
		{#if active}
			<Records section={active} {open} />
		{:else}
			<div class="grid">
				{#each metrics as metric (metric.label)}
					<button class="stat" onclick={() => open(metric.section)}>
						<div class="label"><Icon index={metric.icon} />{metric.label}</div>
						<strong>{metric.value}</strong><b>+{metric.change}</b><small>vs yesterday</small>
						<svg aria-hidden="true" class="spark" viewBox="0 0 82 40">
							<defs>
								<linearGradient id={'g' + metric.icon} x2="0" y2="1">
									<stop stop-color="#9bd197" stop-opacity=".55" /><stop
										offset="1"
										stop-color="#fff"
									/>
								</linearGradient>
							</defs>
							<polygon
								points={'0,40 ' + points(metric.trend) + ' 80,40'}
								fill={'url(#g' + metric.icon + ')'}
							/><polyline
								points={points(metric.trend)}
								stroke="#39815b"
								stroke-width="2"
								fill="none"
								stroke-linejoin="round"
							/>
						</svg>
					</button>
				{/each}
			</div>
			<div class="split">
				<ProductionChart />
				<section>
					<div class="row" style="margin:7px 0 9px">
						<h2>Needs attention</h2>
						<b class="count">{alerts.length}</b>
					</div>
					{@render issues()}
				</section>
			</div>
			<Records section={7} overview {open} />
		{/if}
	</article>
</main>
<dialog bind:this={dialog} aria-label="Notifications">
	{#if notice}
		<h2>{notice.title}</h2>
		<p>{notice.summary}</p>
		<p>{notice.description}</p>
		<button class="green" onclick={openNotice}>Open {sections[notice.section]}</button>
	{:else}<h2>Needs attention</h2>
		{@render issues()}{/if}
	<button onclick={() => dialog.close()}>Close</button>
</dialog>

<style>
	.warning {
		background: #fff1dd;
		color: #b97014;
	}
	.delivery {
		background: #edf1fb;
		color: #48638e;
	}
</style>
