<script lang="ts">
	import { catalog, day, sections, type Row, type Field } from './catalog.js';
	import { cycles } from './production.js';
	import { extra, find, invoice, rs } from './business.js';
	import { csv, type Workspace } from './workspace.svelte.js';
	let {
		section,
		ws,
		open,
		overview = false,
		initial = '',
		focusId = ''
	}: {
		section: number;
		ws: Workspace;
		open: (section: number, key?: string, id?: string) => void;
		overview?: boolean;
		initial?: string;
		focusId?: string;
	} = $props();
	let selectedTab = $state('');
	let key = $derived(selectedTab || initial || ws.registers(section)[0]);
	let def = $derived(catalog[key]);
	let search = $state('');
	let filter = $state('');
	let sort = $state('');
	let descending = $state(false);
	let page = $state(0);
	let mode = $state<'detail' | 'edit' | 'remove'>('detail');
	let selected = $state<Row>({ ID: '' });
	let dialog: HTMLDialogElement;
	let problem = $state('');
	let pending = $derived(
		ws.db[key].filter((r) => {
			if (section !== 1 && section !== 2) return true;
			const kind = section === 1 ? 'Broiler' : 'Layer';
			if (key === 'farms') return r.Production === kind;
			if (r.Cycle) return r.Cycle.startsWith(section === 1 ? 'BR-' : 'LY-');
			return true;
		})
	);
	function options(type: string) {
		if (type === '@users' && key === 'assignments')
			return ws.db.users.filter((r) => ['Farm Manager', 'Farm Supervisor'].includes(r.Role));
		if (type === '@cycles')
			return cycles(ws.db).filter((r) =>
				section === 1 ? !r.Hens : section === 2 ? !!r.Hens : true
			);
		const list = ws.db[type.slice(1)];
		if (type === '@farms' && ['batches', 'flocks'].includes(key))
			return list.filter((f) => f.Production === (key === 'batches' ? 'Broiler' : 'Layer'));
		if (type === '@orders' && key === 'hens') return list.filter((o) => o.Product === 'Spent hens');
		if (type === '@orders' && key === 'harvest')
			return list.filter((o) => o.Product === 'Live broilers');
		return list;
	}
	function label(row: Row) {
		return [
			row.ID,
			row.Name ||
				row.Item ||
				row.Farm ||
				row.Product ||
				row.Registration ||
				row.Location ||
				row.Customer,
			row.Shed,
			row.Farm ? ws.db.farms.find((f) => f.ID === row.Farm)?.Name : '',
			row.Variety,
			row.Warehouse,
			row.Lot
		]
			.filter(Boolean)
			.join(' · ');
	}
	function display(field: Field, row: Row) {
		const value = row[field.name];
		if (value && field.type.startsWith('@')) {
			const match = options(field.type).find((r) => r.ID === value);
			if (match) return label(match);
		}
		return value || '—';
	}
	function view(row: Row): Row {
		if (key === 'trips') {
			const order = find(ws.db, 'orders', row.Order);
			return {
				Order: row.Order,
				Customer: order ? find(ws.db, 'customers', order.Customer)?.Name || '—' : '—',
				Product: order?.Product || '—',
				Quantity: order ? order.Quantity + ' ' + order.Unit : '—',
				Destination: row.Destination,
				Status: row.Status
			};
		}
		const cells: Row = { ID: row.ID };
		for (const f of def.fields) cells[f.name] = display(f, row);
		return { ...cells, ...extra(ws.db, key, row) };
	}
	const priority: Record<string, string[]> = {
		farms: ['Name', 'Shed', 'Owner', 'Capacity', 'Loaded birds', 'Placement queue'],
		settlements: ['Cycle', 'Owner', 'Harvested weight', 'Feed used', 'Mortality', 'Payment'],
		pickups: ['Cycle', 'Farm & shed', 'Vehicle', 'Driver', 'Load kg', 'Status'],
		batches: ['Farm', 'Variety', 'Live birds', 'Deaths', 'Latest kg', 'Status'],
		flocks: ['Farm', 'Variety', 'Live hens', 'Eggs today', 'Lay rate', 'Status'],
		stock: ['Item', 'Warehouse', 'Lot', 'On hand', 'Stock status'],
		orders: ['Customer', 'Product', 'Quantity', 'Invoice total', 'Balance', 'Status'],
		feed: ['Mill', 'Product', 'Output kg', 'Cost / kg', 'Quality'],
		hatches: ['Location', 'Scheduled', 'Eggs set', 'Hatchability', 'Status'],
		shipments: ['Direction', 'Partner', 'Product', 'Destination', 'ETA', 'Status'],
		purchases: ['Supplier', 'Material', 'Amount ₹', 'Payable', 'Status'],
		payroll: ['Employee', 'Date', 'Gross ₹', 'Net pay', 'Status']
	};
	let columns = $derived(
		key === 'trips'
			? ['Order', 'Customer', 'Product', 'Quantity', 'Destination', 'Status']
			: ['ID', ...(priority[key] ?? def.fields.slice(0, 6).map((f) => f.name))]
	);
	let category = $derived(
		key === 'stock'
			? 'Stock status'
			: (def.fields.find((f) => f.name === 'Status')?.name ??
					def.fields.find((f) => f.type.includes(',') || f.type.startsWith('@'))?.name ??
					columns[1])
	);
	let rows = $derived(
		pending.filter((r) => !overview || r.Date === day).map((row) => ({ row, cells: view(row) }))
	);
	let choices = $derived([...new Set(rows.map((x) => x.cells[category]))]);
	let results = $derived(
		rows
			.filter(
				({ cells, row }) =>
					(!filter || cells[category] === filter) &&
					[...Object.values(cells), ...Object.values(row)]
						.join(' ')
						.toLowerCase()
						.includes(search.trim().toLowerCase())
			)
			.sort((a, b) => (sort ? (descending ? -1 : 1) * compare(a.cells[sort], b.cells[sort]) : 0))
	);
	let current = $derived(Math.min(page, Math.max(0, Math.ceil(results.length / 8) - 1)));
	function compare(left: string, right: string) {
		const numeric = (text: string) => Number(text.replace(/[₹,]/g, '').split(' ')[0]);
		if (Number.isFinite(numeric(left)) && Number.isFinite(numeric(right)))
			return numeric(left) - numeric(right);
		return left.localeCompare(right, 'en', { numeric: true });
	}
	function clear() {
		search = '';
		filter = '';
		sort = '';
		page = 0;
		descending = false;
	}
	function show(r: Row, edit = false) {
		selected = r;
		problem = '';
		mode = edit ? 'edit' : 'detail';
		if (!dialog.open) dialog.showModal();
		dialog.scrollTop = 0;
	}
	let opened = $state(false);
	$effect(() => {
		if (!opened && focusId) {
			opened = true;
			if (focusId.startsWith('new:') && ws.canEdit(key)) {
				const cycle = cycles(ws.db).find((r) => r.ID === focusId.slice(4));
				if (key === 'pickups' && cycle)
					show({ ID: '', Cycle: cycle.ID, Date: cycle['Harvest date'] || day }, true);
				if (key === 'farms')
					show({ ID: '', Production: section === 2 ? 'Layer' : 'Broiler' }, true);
				return;
			}
			const r = find(ws.db, key, focusId);
			if (r) show(r);
		}
	});
	function submit(event: SubmitEvent) {
		event.preventDefault();
		const values = new FormData(event.currentTarget as HTMLFormElement);
		const row: Row = { ID: selected.ID || ws.nextID(key) };
		for (const f of def.fields) {
			const value = values.get(f.name);
			row[f.name] = typeof value === 'string' ? value.trim() : '';
		}
		problem = ws.save(key, row);
		if (!problem) {
			dialog.close();
			clear();
		}
	}
	function remove() {
		problem = ws.save(key, selected, true);
		if (!problem) {
			dialog.close();
			clear();
		}
	}
	function printInvoice() {
		document.body.classList.add('printing');
		window.print();
		document.body.classList.remove('printing');
	}
</script>

{#if !overview}
	<div class="tabs" aria-label="Registers">
		{#each ws.registers(section) as tab (tab)}
			<button
				class={{ chosen: key === tab }}
				onclick={() => {
					selected = { ID: '' };
					mode = 'detail';
					selectedTab = tab;
					clear();
				}}
			>
				{catalog[tab].title}
			</button>
		{/each}
	</div>
{/if}
<section>
	<div class="row wrap">
		<h2>{overview ? 'Today’s dispatches' : def.title}</h2>
		{#if overview}<button class="green push" onclick={() => open(10)}>View all</button>
		{:else}
			<span class="count">{results.length}</span>
			<div class="row push wrap">
				<button
					disabled={!results.length}
					onclick={() =>
						csv(
							key,
							results.map(({ row }) => ({ ...row, ...extra(ws.db, key, row) }))
						)}
				>
					Export CSV
				</button>
				{#if ws.canEdit(key)}<button
						class="primary"
						onclick={() =>
							show(
								{
									ID: '',
									...(key === 'farms' ? { Production: section === 2 ? 'Layer' : 'Broiler' } : {}),
									...(key === 'purchases' && [3, 4].includes(section)
										? { Department: section === 3 ? 'Hatchery' : 'Feed mill' }
										: {})
								},
								true
							)}
					>
						{key === 'farms'
							? '+ Add farm'
							: key === 'settlements'
								? '+ Set payment terms'
								: key === 'pickups'
									? '+ Assign vehicle'
									: '+ Add record'}
					</button>{/if}
			</div>
		{/if}
	</div>
	{#if !overview}
		<div class="row tools wrap">
			<input
				type="search"
				aria-label="Search records"
				placeholder={'Search ' + def.title.toLowerCase()}
				bind:value={search}
				oninput={() => (page = 0)}
			/>
			<select aria-label={'Filter by ' + category} bind:value={filter} onchange={() => (page = 0)}>
				<option value="">All · {category}</option>{#each choices as option (option)}<option>
						{option}
					</option>{/each}
			</select>
			<button onclick={clear}>Clear</button>
		</div>
		{#if def.section !== section}<p>
				Shared register · All {def.title.toLowerCase()} from {sections[def.section]}
			</p>{/if}
		{#if key === 'stock' || key === 'moves'}<p>
				Post receipts and issues under Movements. Counts replace the balance in entry order.
				Transfers require matching lots at both warehouses.
			</p>{/if}
		{#if key === 'settlements'}<p>
				Proposed contract formula · Harvest kg × rate − feed kg × deduction − mortality percentage
				points × deduction. Minimum ₹0. Enter agreed rates, including zero for any waived deduction.
				No money is transferred.
			</p>{/if}
		{#if key === 'farms'}<p>
				Register one shed at a time. Capacity sets its pending load. Confirm actual placement from
				the farm list.
			</p>{/if}
		{#if key === 'pickups'}<p>
				Assign one vehicle and driver per record. Choose a ready flock or batch. Save another record
				for each additional truck.
			</p>{/if}
		{#if key === 'orders'}<p>
				Use the source batch ID to link broiler sales to farm results. Record payments under
				Collections.
			</p>{/if}
	{/if}
	{#if results.length}
		<div class="records-scroll">
			<table>
				<thead>
					<tr>
						{#each columns as col (col)}
							<th aria-sort={sort === col ? (descending ? 'descending' : 'ascending') : 'none'}>
								<button
									onclick={() => {
										descending = sort === col && !descending;
										sort = col;
										page = 0;
									}}
								>
									{col}{sort === col ? (descending ? ' ↓' : ' ↑') : ''}
								</button>
							</th>
						{/each}
					</tr>
				</thead><tbody>
					{#each results.slice(current * 8, overview ? 3 : current * 8 + 8) as item (item.row.ID)}
						<tr>
							{#each columns as col, i (col)}
								<td>
									{#if i === 0}<button class="record" onclick={() => show(item.row)}>
											{item.cells[col]}
										</button>
									{:else if ['Status', 'Stock status', 'Quality'].includes(col)}<mark
											class={{
												caution: [
													'Pending',
													'Held',
													'Low',
													'Expired',
													'Draft',
													'Declined',
													'Cancelled'
												].includes(item.cells[col])
											}}
										>
											{item.cells[col]}
										</mark>
									{:else}{item.cells[col]}{/if}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if results.length > 8 && !overview}<div class="row pager">
				<button disabled={!current} onclick={() => (page = current - 1)}>Previous</button>Page {current +
					1} of {Math.ceil(results.length / 8)}<button
					disabled={(current + 1) * 8 >= results.length}
					onclick={() => (page = current + 1)}
				>
					Next
				</button>
			</div>{/if}
	{:else}<p>
			{search || filter ? 'No matches. Change your search or clear filters.' : 'No records yet.'}
		</p>{/if}
</section>
<dialog bind:this={dialog} aria-label={def.title} class="details">
	<h2>
		{mode === 'remove'
			? 'Delete record?'
			: mode === 'edit'
				? (selected.ID ? 'Edit ' : 'Add ') + def.title
				: def.title}
		{selected.ID}
	</h2>
	{#if mode === 'edit'}
		<form onsubmit={submit}>
			{#if key === 'settlements'}<p>
					Proposed contract formula · Harvest kg × rate − feed kg × deduction − mortality percentage
					points × deduction. Minimum ₹0. Enter agreed rates, including zero for any waived
					deduction. No money is transferred.
				</p>{/if}
			{#if key === 'farms'}<p>
					Register one shed at a time. Capacity sets its pending load. Confirm actual placement from
					the farm list.
				</p>{/if}
			{#if key === 'pickups'}<p>
					Assign one vehicle and driver per record. Choose a ready flock or batch. Save another
					record for each additional truck.
				</p>{/if}
			{#if key === 'orders'}<p>
					Use kg for live broilers and pcs for eggs, chicks or spent hens. Use Collections to post
					payment, including cash.
				</p>{/if}
			{#if key === 'moves'}<p>
					For a transfer, choose a destination lot with the same item and unit in another warehouse.
				</p>{/if}
			{#if key === 'trips'}<p>Delivered trips require a proof of delivery reference.</p>{/if}
			<div class="fields">
				{#each def.fields as f (f.name)}
					<label>
						{f.name}{f.optional ? ' (optional)' : ''}
						{#if f.type.includes(',') || f.type.startsWith('@')}
							<select
								name={f.name}
								required={!f.optional || (key === 'hens' && f.name === 'Weight kg')}
							>
								{#if f.type.startsWith('@')}
									<option value="">Select {f.name}</option>
									{#each options(f.type) as r (r.ID)}<option
											value={r.ID}
											selected={selected[f.name] === r.ID}
										>
											{label(r)}
										</option>{/each}
								{:else}
									{#each f.type.split(',') as opt (opt)}<option selected={selected[f.name] === opt}>
											{opt}
										</option>{/each}
								{/if}
							</select>
						{:else if f.type === 'date'}<input
								type="date"
								name={f.name}
								required={!f.optional || (key === 'hens' && f.name === 'Weight kg')}
								value={selected[f.name] ?? (f.optional ? '' : day)}
							/>
						{:else if f.type === 'text'}<input
								type="text"
								name={f.name}
								maxlength="180"
								required={!f.optional || (key === 'hens' && f.name === 'Weight kg')}
								value={selected[f.name] || ''}
							/>
						{:else}<input
								type="number"
								name={f.name}
								required={!f.optional || (key === 'hens' && f.name === 'Weight kg')}
								min={f.type === 'positive' ? 0.01 : f.type === 'count' ? 1 : 0}
								max={f.type === 'percent' ? 100 : 999999999}
								step={['int', 'count'].includes(f.type) ? 1 : 0.01}
								value={selected[f.name] ??
									(['money', 'int', 'percent'].includes(f.type) ? 0 : undefined)}
							/>
						{/if}
					</label>
				{/each}
			</div>
			<div class="row">
				<button type="submit" class="primary">Save record</button><button
					type="button"
					onclick={() => dialog.close()}
				>
					Cancel
				</button>
			</div>
		</form>
	{:else if mode === 'remove'}
		<p>Delete {selected.ID} from this browser? Linked records must be removed first.</p>
		<div class="row">
			<button class="danger" onclick={remove}>Confirm delete</button><button
				onclick={() => show(selected)}
			>
				Cancel
			</button>
		</div>
	{:else if selected.ID}
		{#if key === 'orders' && selected.Status === 'Confirmed'}<p>
				Flockwell · Demo invoice INV-{selected.ID} · {rs(invoice(ws.db, selected).total)}
			</p>{/if}
		<dl class="fields">
			{#each def.fields as f (f.name)}<div>
					<dt>{f.name}</dt>
					<dd>{display(f, selected)}</dd>
				</div>{/each}
			{#each Object.entries(extra(ws.db, key, selected)) as [name, value] (name)}<div>
					<dt>{name}</dt>
					<dd>{value}</dd>
				</div>{/each}
		</dl>
		<div class="row wrap">
			{#if ws.canEdit(key)}<button class="primary" onclick={() => show(selected, true)}>
					Edit
				</button>{/if}
			{#if key === 'orders' && selected.Status === 'Confirmed'}<button onclick={printInvoice}>
					Print invoice
				</button>{/if}
			{#if ws.admin}<button class="danger" onclick={() => (mode = 'remove')}>Delete</button>{/if}
			<button class="push" onclick={() => dialog.close()}>Close</button>
		</div>
	{/if}
	{#if problem}<p role="alert">{problem}</p>{/if}
</dialog>
