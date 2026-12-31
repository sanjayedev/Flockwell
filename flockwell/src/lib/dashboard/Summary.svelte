<script lang="ts">
	import { type Workspace, download } from './workspace.svelte.js';
	import { day, type Row } from './catalog.js';
	import { rs, num, live, summary, balance, extra, sum, invoice } from './business.js';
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
	let totals = $derived(summary(db));
	let farms = $derived([...db.batches, ...db.flocks].filter((r) => r.Status === 'Active'));
	const today = (rows: Row[]) => rows.filter((r) => r.Date === day);
	let highlights = $derived.by(() => {
		const s = totals;
		const money = {
			Revenue: rs(s.revenue),
			Expenditure: rs(s.costs),
			'Profit / loss': rs(s.profit),
			Receivables: rs(s.outstanding),
			Payables: rs(s.payableTotal)
		};
		const data: Record<number, Record<string, string>> = {
			0: { 'Chicks graded': num(s.chicks), 'Feed consumed': num(s.consumed) + ' kg', ...money },
			1: {
				'Active batches': num(db.batches.filter((r) => r.Status === 'Active').length),
				'Live broilers': num(
					db.batches.filter((r) => r.Status === 'Active').reduce((a, r) => a + live(db, r), 0)
				),
				'Deaths today': num(sum(today(db.birds), 'Deaths')),
				'Feed today': num(sum(today(db.birds), 'Feed kg')) + ' kg'
			},
			2: {
				'Eggs collected': num(s.eggs),
				'Saleable today': num(sum(today(db.eggs), 'Grade A') + sum(today(db.eggs), 'Grade B')),
				'Damaged / rejected': num(sum(today(db.eggs), 'Damaged') + sum(today(db.eggs), 'Rejected')),
				'Feed today': num(sum(today(db.eggs), 'Feed kg')) + ' kg'
			},
			3: {
				'Due today': num(
					db.hatches.filter(
						(r) => r.Scheduled === day && ['Scheduled', 'Incubating'].includes(r.Status)
					).length
				),
				'Chicks graded today': num(s.chicks),
				'Allocated today': num(sum(today(db.transfers), 'Chicks'))
			},
			4: {
				'Feed today': num(s.feed) + ' kg',
				'Production cost': rs(
					sum(today(db.feed), 'Materials ₹') + sum(today(db.feed), 'Processing ₹')
				),
				'Distributed today': num(sum(today(db.distribution), 'Quantity kg')) + ' kg'
			},
			5: {
				'Net sales today': rs(today(db.orders).reduce((a, r) => a + invoice(db, r).net, 0)),
				'Collected today': rs(sum(today(db.receipts), 'Amount ₹')),
				Outstanding: rs(s.outstanding)
			},
			6: {
				Imports: num(db.shipments.filter((r) => r.Direction === 'Import').length),
				Exports: num(db.shipments.filter((r) => r.Direction === 'Export').length),
				Freight: rs(sum(db.shipments, 'Freight ₹'))
			},
			7: {
				Warehouses: num(new Set(db.stock.map((r) => r.Warehouse)).size),
				'Stock lots': num(db.stock.length),
				'Low stock': num(db.stock.filter((r) => balance(db, r) <= +r['Reorder at']).length)
			},
			8: money,
			9: {
				'Active staff': num(db.employees.filter((r) => r.Status === 'Active').length),
				'Present today': num(today(db.attendance).filter((r) => r.Status === 'Present').length),
				'Pending leave': num(db.leave.filter((r) => r.Status === 'Pending').length),
				'Paid gross today': rs(
					sum(
						today(db.payroll).filter((r) => r.Status === 'Paid'),
						'Gross ₹'
					)
				)
			},
			10: {
				Vehicles: num(db.vehicles.length),
				'In transit': num(db.trips.filter((r) => r.Status === 'In transit').length),
				'Fuel today': num(sum(today(db.trips), 'Fuel L')) + ' L',
				'Trip costs today': rs(sum(today(db.trips), 'Transport ₹'))
			},
			11: {
				Users: num(db.users.length),
				Branches: num(db.branches.length),
				'Pending requests': num(db.approvals.filter((r) => r.Status === 'Pending').length)
			}
		};
		return data[section];
	});
	let backup = $state('');
	async function importFile(event: Event) {
		const input = event.target as HTMLInputElement;
		try {
			backup = (await input.files?.[0]?.text()) ?? '';
		} catch {
			ws.error = 'Could not open the selected file.';
		}
		input.value = '';
	}
</script>

<section class="summary">
	{#if !section}<div class="row">
			<h2>Daily performance</h2>
			<button class="green push" onclick={() => open(8)}>Finance</button>
		</div>{/if}
	<dl class="figures">
		{#each Object.entries(highlights) as [name, value] (name)}<div>
				<dt>{name}</dt>
				<dd>{value}</dd>
			</div>{/each}
	</dl>
	{#if !section || section === 8}
		<details>
			<summary>How these figures are calculated</summary>
			<p>
				Revenue includes confirmed orders less returns, before tax, and other income on the demo
				date. Expenses include posted expenses, broiler feed and daily costs, fleet costs and paid
				gross payroll. Enter each cost once. Mill production costs, purchases, placement costs and
				trade margins are reported separately. This is a partial operating result. Receivables and
				payables include all dates.
			</p>
		</details>
	{/if}
	{#if section === 8}
		<details>
			<summary>Department expenses and account movements</summary>
			{#each [...new Set(today(db.expenses).map((r) => r.Department))] as name (name)}
				<p>
					{name} · {rs(
						sum(
							today(db.expenses).filter((r) => r.Department === name),
							'Amount ₹'
						)
					)}
				</p>
			{/each}
			{#each ['Cash', 'Bank'] as account (account)}
				<p>
					{account} · In {rs(
						sum(
							today([...db.income, ...db.receipts]).filter((r) => r.Account === account),
							'Amount ₹'
						)
					)} · Out {rs(
						sum(
							today([...db.expenses, ...db.payments]).filter((r) => r.Account === account),
							'Amount ₹'
						)
					)}
				</p>
			{/each}
		</details>
	{/if}
	{#if section === 11}
		<details>
			<summary>Roles and demo permissions</summary>
			<p>
				Use User accounts to choose a role and Farm access to assign individual sheds to farm
				managers and supervisors. The managing director has company-wide access. System
				administrators manage accounts and configuration. This preview simulates permissions
				locally.
			</p>
		</details>
		{#if ws.executive}<details>
				<summary>Activity and audit history ({ws.log.length})</summary>
				{#each ws.log as e, i (i)}
					<details>
						<summary>{e.action} · {e.actor} · {new Date(e.at).toLocaleString()}</summary>
						{#each [e.before, e.after] as state, j (j)}
							{#if state}<p>
									{j ? 'After' : 'Before'} · {Object.entries(state)
										.map(([k, v]) => k + ' = ' + v)
										.join(' · ')}
								</p>{/if}
						{/each}
					</details>
				{:else}<p>No changes recorded.</p>{/each}
			</details>
		{/if}{#if ws.executive}
			<details>
				<summary>Backup and recovery</summary>
				<p>Backups contain all records and activity from this browser. Only use sample data.</p>
				<div class="row wrap">
					<button
						onclick={() =>
							download(
								'flockwell-demo.json',
								JSON.stringify({ db, log: ws.log }),
								'application/json'
							)}
					>
						Download backup
					</button><input
						aria-label="Backup file"
						type="file"
						accept=".json"
						onchange={importFile}
					/>
				</div>
				{#if backup}<p>Restoring replaces all current demo records and history.</p>
					<div class="row">
						<button
							class="danger"
							onclick={() => {
								ws.read(backup, true);
								backup = '';
							}}
						>
							Confirm restore
						</button><button onclick={() => (backup = '')}>Cancel</button>
					</div>{/if}
			</details>
		{/if}
	{/if}
</section>
{#if !section}
	<section class="summary">
		<h2>Farm performance</h2>
		{#each farms as farm (farm.ID)}
			<button
				class="issue wrap"
				onclick={() => open(farm.Hens ? 2 : 1, farm.Hens ? 'flocks' : 'batches', farm.ID)}
			>
				{db.farms.find((f) => f.ID === farm.Farm)?.Name} · {db.farms.find((f) => f.ID === farm.Farm)
					?.Shed}<span class="muted">{farm.ID}</span>
				<span class="push">{num(live(db, farm, !!farm.Hens))} birds</span>
				<span class="muted">
					{farm.Hens
						? 'Lay rate ' + extra(db, 'flocks', farm)['Lay rate']
						: 'FCR ' + extra(db, 'batches', farm)['FCR (feed / live weight)']}
				</span>
			</button>
		{:else}<p>No active farms.</p>{/each}
	</section>
	<section class="summary">
		<h2>Recent activity</h2>
		{#each ws.log.slice(0, 5) as e, i (i)}<p>{e.action} · {e.actor}</p>{:else}<p>
				No changes recorded in this browser.
			</p>{/each}
	</section>
{/if}
