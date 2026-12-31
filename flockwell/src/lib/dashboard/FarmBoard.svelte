<script lang="ts">
	import { day, type Row } from './catalog.js';
	import { num } from './business.js';
	import { occupant, remaining, transport } from './production.js';
	import type { Workspace } from './workspace.svelte.js';
	let {
		ws,
		section,
		open
	}: {
		ws: Workspace;
		section: number;
		open: (section: number, key?: string, id?: string) => void;
	} = $props();
	let db = $derived(ws.db);
	let sites = $derived(
		db.farms
			.filter((r) => section === 10 || r.Production === (section === 1 ? 'Broiler' : 'Layer'))
			.map((farm) => ({ farm, cycle: occupant(db, farm) }))
	);
	let queue = $derived(sites.filter((r) => !r.cycle));
	let active = $derived(
		sites.filter((r) => r.cycle && (section !== 10 || r.cycle['Harvest state'] !== 'Growing'))
	);
	let selected = $state<Row>();
	let current = $state<Row>();
	let action = $state('');
	let reason = $state('');
	let date = $state(day);
	let count = $state(0);
	let cost = $state(0);
	let variety = $state('');
	let problem = $state('');
	let modal: HTMLDialogElement;
	function start(kind: string, farm: Row, cycle?: Row) {
		selected = farm;
		current = cycle;
		action = kind;
		count = +farm.Capacity;
		cost = 0;
		variety = farm.Variety;
		reason = '';
		date = cycle?.['Harvest date'] || day;
		problem = '';
		modal.showModal();
	}
	function confirm(e: SubmitEvent) {
		e.preventDefault();
		if (!selected) return;
		const farm = selected;
		const layer = farm.Production === 'Layer';
		const key = layer ? 'flocks' : 'batches';
		const hold = action.startsWith('Hold');
		if (action === 'Confirm placement') {
			problem = ws.save(key, {
				ID: ws.nextID(key),
				Farm: farm.ID,
				Placement: date,
				Variety: variety.trim(),
				'Harvest state': 'Growing',
				'Harvest date': '',
				'Hold reason': '',
				...(layer
					? { Hens: String(count) }
					: { Placed: String(count), 'Placement cost ₹': String(cost) })
			});
		} else if (current) {
			problem = ws.save(key, {
				...current,
				'Harvest state': hold
					? 'On hold'
					: action === 'Resume harvest' && !current['Harvest date']
						? 'Growing'
						: 'Ready',
				'Harvest date': action === 'Plan harvest' ? date : current['Harvest date'] || '',
				'Hold reason': reason.trim()
			});
		} else {
			problem = ws.save('farms', {
				...farm,
				'Placement state': hold ? 'On hold' : 'Pending',
				'Hold reason': reason.trim()
			});
		}
		if (!problem) modal.close();
	}
	function trucks(row: Row) {
		return transport(db, row.ID).map((t) => {
			const v = db.vehicles.find((r) => r.ID === t.Vehicle);
			const driver = db.drivers.find((r) => r.ID === t.Driver);
			return [
				v?.Registration || t.Vehicle,
				v?.Type,
				driver?.Name || t.Driver,
				driver?.Contact,
				t.Date,
				t['Load kg'] + ' kg',
				t.Status
			]
				.filter(Boolean)
				.join(' · ');
		});
	}
</script>

{#if section !== 10}
	<section class="board">
		<div class="row">
			<h2>Pending placements</h2>
			<b class="count">{queue.length}</b><button
				class="green push"
				onclick={() => open(section, 'farms')}
			>
				Farms & sheds
			</button>
		</div>
		{#if ws.canEdit('farms')}<button class="green" onclick={() => open(section, 'farms', 'new:')}>
				Register farm
			</button>{/if}
		{#each queue as site (site.farm.ID)}
			<div class="line">
				<div>
					<strong>{site.farm.Name} · {site.farm.Shed}</strong>
					<mark>{site.farm['Placement state']}</mark>
					<p>
						{site.farm.Location} · {site.farm.Variety} · {site.farm.Owner} · {site.farm.Contact}
					</p>
					<p>
						Assigned load <b>{num(+site.farm.Capacity)} chicks</b>
						{site.farm['Next placement'] ? ' · ' + site.farm['Next placement'] : ''}
					</p>
					{#if site.farm['Placement state'] === 'On hold'}<p>
							Hold reason · {site.farm['Hold reason']}
						</p>{/if}
				</div>
				{#if ws.canEdit('farms')}
					<div class="row wrap">
						{#if site.farm['Placement state'] === 'On hold'}
							<button onclick={() => start('Resume placement', site.farm)}>Resume placement</button>
						{:else}
							<button onclick={() => start('Hold placement', site.farm)}>Hold placement</button>
							<button class="primary" onclick={() => start('Confirm placement', site.farm)}>
								Confirm placement
							</button>
						{/if}
					</div>{/if}
			</div>
		{:else}<p>No empty sheds in this group.</p>{/each}
	</section>
{/if}
<section class="board">
	<div class="row">
		<h2>Harvest planning</h2>
		<b class="count">{active.length}</b>
		{#if ws.canEdit('pickups')}<button class="green push" onclick={() => open(section, 'pickups')}>
				Harvest vehicles
			</button>{/if}
	</div>
	{#each active as site (site.farm.ID)}
		{#if site.cycle}
			<div class="line">
				<div>
					<strong>{site.farm.Name} · {site.farm.Shed} · {site.cycle.ID}</strong>
					<mark>{site.cycle['Harvest state']}</mark>
					<p>{site.farm.Location} · {site.farm.Owner} · {site.farm.Contact}</p>
					<p>
						{site.cycle.Variety} · {num(remaining(db, site.cycle))} birds · {site.cycle[
							'Harvest date'
						] || 'Unscheduled'}
					</p>
					{#if site.cycle['Harvest state'] === 'On hold'}<p>
							Hold reason · {site.cycle['Hold reason']}
						</p>{/if}
					{#if site.cycle['Harvest state'] !== 'Growing'}<p>
							<b>Vehicles · {trucks(site.cycle).length}</b>
						</p>
						{#each trucks(site.cycle) as truck, i (i)}<p>{truck}</p>{/each}{/if}
				</div>
				<div class="row wrap">
					{#if ws.canEdit('batches')}
						{#if site.cycle['Harvest state'] === 'On hold'}
							<button onclick={() => start('Resume harvest', site.farm, site.cycle)}>
								Resume harvest
							</button>
						{:else}
							<button onclick={() => start('Hold harvest', site.farm, site.cycle)}>
								Hold harvest
							</button>
							<button onclick={() => start('Plan harvest', site.farm, site.cycle)}>
								{site.cycle['Harvest state'] === 'Ready' ? 'Reschedule' : 'Plan harvest'}
							</button>
						{/if}
					{/if}
					{#if site.cycle['Harvest state'] === 'Ready' && ws.canEdit('pickups')}
						<button
							class="primary"
							onclick={() => open(section, 'pickups', 'new:' + site.cycle?.ID)}
						>
							Assign vehicles
						</button>
					{/if}
				</div>
			</div>
		{/if}
	{:else}<p>No harvests to schedule.</p>{/each}
</section>
<dialog bind:this={modal} aria-label={action}>
	{#if selected}
		<h2>{action} · {selected.Name} / {selected.Shed}</h2>
		<form onsubmit={confirm}>
			<div class="fields">
				{#if action === 'Confirm placement'}
					<label>
						Actual load<input
							required
							type="number"
							min="1"
							max={+selected.Capacity}
							bind:value={count}
						/>
					</label>
					<label>Placement date<input required type="date" max={day} bind:value={date} /></label>
					<label>Variety<input required bind:value={variety} /></label>
					{#if selected.Production === 'Broiler'}<label>
							Placement cost ₹<input type="number" step="0.01" min="0" required bind:value={cost} />
						</label>{/if}
				{:else if action === 'Plan harvest'}
					<label>
						Harvest date<input type="date" required min={current?.Placement} bind:value={date} />
					</label>
				{:else if action.startsWith('Hold')}
					<label>Reason<input required maxlength="180" bind:value={reason} /></label>
				{:else}<p>Resume this suspended plan?</p>{/if}
			</div>
			{#if problem}<p role="alert">{problem}</p>{/if}
			<div class="row">
				<button type="submit" class="primary">Confirm</button><button
					type="button"
					onclick={() => modal.close()}
				>
					Cancel
				</button>
			</div>
		</form>
	{/if}
</dialog>

<style>
	.board {
		margin-bottom: 16px;
	}
	.line {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex-wrap: wrap;
		gap: 14px;
		border-top: 1px solid #e5ebe6;
		margin-top: 14px;
		padding-top: 14px;
		font-size: 14px;
		overflow-wrap: anywhere;
	}
	.line p {
		margin-top: 4px;
	}
	.line mark {
		display: inline-block;
		margin-left: 5px;
	}
	.board .row {
		flex-wrap: wrap;
	}
</style>
