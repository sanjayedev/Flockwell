<script lang="ts">
	import logo from '#lib/assets/favicon.svg';
	import Icon from '#lib/dashboard/Icon.svelte';
	import Farm from '#lib/dashboard/Farm.svelte';
	import Records from '#lib/dashboard/Records.svelte';
	import ProductionChart from '#lib/dashboard/ProductionChart.svelte';
	import { metrics as layout } from '#lib/dashboard/demo.js';
	import { onMount } from 'svelte';
	import { sections, routes, icons, catalog } from '#lib/dashboard/catalog.js';
	import { Workspace } from '#lib/dashboard/workspace.svelte.js';
	import { summary, alertsFor, num, rs } from '#lib/dashboard/business.js';
	import FarmBoard from '#lib/dashboard/FarmBoard.svelte';
	import Summary from '#lib/dashboard/Summary.svelte';
	const ws = new Workspace();
	let totals = $derived(summary(ws.db));
	let alerts = $derived(
		alertsFor(ws.db).filter(
			(a) =>
				(ws.sections.includes(a.section) && ws.registers(a.section).includes(a.key)) ||
				(ws.account.Role === 'Farm Supervisor' && ['farms', 'batches', 'flocks'].includes(a.key)) ||
				(['farms', 'batches', 'flocks'].includes(a.key) &&
					ws.account.Role === 'Logistics Manager' &&
					a.key !== 'farms')
		)
	);
	function destination(key: string, preferred: number) {
		return (
			ws.sections.find((i) => i === preferred && ws.registers(i).includes(key)) ??
			ws.sections.find((i) => i > 0 && ws.registers(i).includes(key)) ??
			0
		);
	}
	let metrics = $derived(
		layout.map((item, i) => ({
			...item,
			value: [
				num(totals.birds),
				num(totals.eggs),
				num(totals.feed / 1000) + ' t',
				rs(totals.sales)
			][i]
		}))
	);
	let initial = $state('');
	let focusId = $state('');
	let profile: HTMLDialogElement;
	let finder: HTMLDialogElement;
	let query = $state('');
	let matches = $derived(
		query.trim()
			? Object.entries(catalog)
					.filter(([key, def]) => destination(key, def.section) > 0)
					.flatMap(([key, def]) =>
						ws.db[key]
							.filter((r) =>
								[def.title, ...Object.values(r)]
									.join(' ')
									.toLowerCase()
									.includes(query.trim().toLowerCase())
							)
							.map((r) => ({ key, def, r }))
					)
					.slice(0, 30)
			: []
	);
	let navigation = $state(0);
	function sync() {
		const index = routes.indexOf(location.hash.slice(1));
		if (index === active) return;
		active = ws.sections.includes(index) ? index : 0;
		initial = '';
		focusId = '';
		expanded = false;
	}
	onMount(() => {
		ws.load();
		sync();
		window.addEventListener('popstate', sync);
		return () => window.removeEventListener('popstate', sync);
	});

	let active = $state(0);
	let expanded = $state(false);
	let notice = $state<(typeof alerts)[number]>();
	let dialog: HTMLDialogElement;
	const groups: Record<number, string> = {
		0: 'WORKSPACE',
		1: 'PRODUCTION',
		5: 'COMMERCE',
		8: 'MANAGEMENT'
	};
	function open(section: number, key = '', id = '') {
		if (!ws.sections.includes(section)) section = 0;
		initial = ws.registers(section).includes(key) ? key : '';
		focusId = id;
		active = section;
		if (location.hash !== '#' + routes[section]) location.hash = routes[section];
		navigation++;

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
		if (notice) {
			if (ws.account.Role === 'Farm Supervisor') open(notice.section);
			else if (
				ws.account.Role === 'Logistics Manager' &&
				['batches', 'flocks'].includes(notice.key)
			)
				open(10, 'pickups');
			else open(destination(notice.key, notice.section) || notice.section, notice.key, notice.id);
		}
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
	{#each ws.sections as i (i)}
		{#if groups[i]}<small>{groups[i]}</small>{/if}
		<button
			class={{ active: i === active }}
			aria-current={i === active ? 'page' : undefined}
			onclick={() => open(i)}
		>
			<Icon index={icons[i]} />{sections[i]}
		</button>
	{/each}
	<footer>
		<button
			class="profile"
			onclick={() => {
				expanded = false;
				profile.showModal();
			}}
		>
			<span>
				{ws.account.Name.split(' ')
					.map((word) => word[0])
					.join('')
					.slice(0, 2)
					.toUpperCase()}
			</span><strong>
				{ws.account.Name}<em>{ws.account.Role}</em>
			</strong>
		</button>
	</footer>
</nav>
<dialog bind:this={profile} aria-label="Demo profile">
	<h2>Switch demo account</h2>
	<p>Preview permissions only. All records are local to this browser.</p>
	{#each ws.profiles as user (user.ID)}<button
			class="issue"
			onclick={() => {
				ws.user = user.ID;
				ws.message = '';
				query = '';
				notice = undefined;
				profile.close();
				open(0);
			}}
		>
			{user.Name} · {user.Role}
		</button>{/each}<button onclick={() => profile.close()}>Close</button>
</dialog>

<dialog bind:this={finder} aria-label="Global search">
	<h2>Search all records</h2>
	<input
		class="finder"
		type="search"
		aria-label="Search term"
		placeholder="Find a customer, batch, order or location"
		bind:value={query}
	/>
	{#each matches as match (match.r.ID)}
		<button
			class="issue"
			onclick={() => {
				finder.close();
				open(destination(match.key, match.def.section), match.key, match.r.ID);
			}}
		>
			<span>
				{match.def.title} · {match.r.ID}<small>
					{Object.values(match.r).slice(1, 4).join(' · ')}
				</small>
			</span>
		</button>
	{:else}{#if query.trim()}<p>No matching records.</p>{/if}{/each}
	<button onclick={() => finder.close()}>Close</button>
</dialog>
{#snippet issues(limit = alerts.length)}
	{#each alerts.slice(0, limit) as item, i (item.id)}
		<button class="issue" onclick={() => showAlert(item)}>
			<i class={{ warning: i === 0, delivery: i === 2 }}>
				<Icon index={i ? icons[item.section] : 11} />
			</i><span>{item.title}<small>{item.summary}</small></span>
		</button>
	{:else}<p>No outstanding alerts.</p>{/each}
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
		<div class="push row muted">
			<button
				aria-label="Search all records"
				onclick={() => {
					query = '';
					finder.showModal();
				}}
			>
				<svg
					width="18"
					height="18"
					viewBox="0 0 24 24"
					stroke="currentColor"
					stroke-width="2"
					fill="none"
				>
					<circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
				</svg>
			</button>
			{#if active}<button class="green" onclick={() => open(0)}>Overview</button>{/if}
		</div>
		<button aria-label="Notifications" onclick={() => showAlert()}>
			<Icon index={9} /><b style="color:#c47918;margin-left:-16px;margin-top:-16px">
				{alerts.length || ''}
			</b>
		</button>
	</header>
	<article>
		{#if ws.error}<p role="alert">{ws.error}</p>{/if}
		{#if ws.message}<button class="toast" onclick={() => (ws.message = '')}>
				{ws.message} ×
			</button>{/if}
		<div class="hero">
			<h1>{active ? sections[active] : 'Operations overview'}</h1>
			<p>{ws.executive ? 'All locations' : ws.account.Role} · Local demo · 31 Dec 2026</p>
			<Farm />
		</div>
		{#if active}
			{#if ws.account.Role !== 'Veterinarian'}<Summary section={active} {ws} {open} />{/if}
			{#if [1, 2, 10].includes(active) && ['Managing Director', 'General Manager', 'Farm Manager', 'Logistics Manager'].includes(ws.account.Role)}
				<FarmBoard section={active} {ws} {open} />
			{/if}
			{#key active + ':' + navigation}<Records
					section={active}
					{open}
					{ws}
					{initial}
					{focusId}
				/>{/key}
		{:else if !ws.executive}
			<section class="summary">
				<h2>{ws.account.Role}</h2>
				<div class="tabs" style="margin-top:16px">
					{#each ws.sections.filter((n) => n > 0) as n (n)}
						<button class="chosen" onclick={() => open(n)}>{sections[n]}</button>
					{/each}
				</div>
				<p>Switch demo accounts from the sidebar profile. Access is simulated on this device.</p>
			</section>
			<section>
				<h2>Needs attention</h2>
				{@render issues()}
			</section>
		{:else}
			<div class="grid">
				{#each metrics as metric (metric.label)}
					<button class="stat" onclick={() => open(metric.section)}>
						<div class="label"><Icon index={metric.icon} />{metric.label}</div>
						<strong>{metric.value}</strong><small>
							{metric.label === 'Live birds' ? 'Active flocks & batches' : '31 Dec 2026'}
						</small>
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
				<ProductionChart records={ws.db.eggs} />
				<section>
					<div class="row" style="margin:7px 0 9px">
						<h2>Needs attention</h2>
						<b class="count">{alerts.length}</b>
					</div>
					{@render issues(3)}{#if alerts.length > 3}<button
							class="green"
							onclick={() => showAlert()}
						>
							View all alerts ({alerts.length})
						</button>{/if}
				</section>
			</div>
			<Records section={10} overview {ws} {open} /><Summary section={0} {ws} {open} />
		{/if}
	</article>
</main>
<dialog bind:this={dialog} aria-label="Notifications">
	{#if notice}
		<h2>{notice.title}</h2>
		<p>{notice.summary}</p>
		<p>{notice.description}</p>
		<button class="green" onclick={openNotice}>
			Open {ws.account.Role === 'Logistics Manager' ? sections[10] : sections[notice.section]}
		</button>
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
