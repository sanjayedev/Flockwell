<script lang="ts">
	import { columnsFor, rowsFor, sections } from './demo';
	let {
		section,
		overview = false,
		open
	}: { section: number; overview?: boolean; open: (id: number) => void } = $props();
	let selected = $state<string[]>([]);
	let dialog: HTMLDialogElement;
	let columns = $derived(columnsFor(section));
	let rows = $derived(rowsFor(section));
</script>

<section>
	<div class="row">
		<h2>
			{overview ? 'Today’s dispatches' : rows.length + ' record' + (rows.length === 1 ? '' : 's')}
		</h2>
		<button class="green push" onclick={() => open(overview ? 7 : 0)}>
			{overview ? 'View all' : 'Overview'}
		</button>
	</div>
	<div class="records-scroll">
		<table>
			<thead>
				<tr>
					{#each columns as title (title)}<th>{title}</th>{/each}
				</tr>
			</thead>
			<tbody>
				{#each rows.slice(0, overview ? 3 : rows.length) as row (row.join('|'))}
					<tr>
						{#each row as cell, j (j)}
							<td>
								{#if j === 0}<button
										class="record"
										onclick={() => {
											selected = row;
											dialog.showModal();
										}}
									>
										{cell}
									</button>
								{:else if columns[j] === 'Status'}<mark
										class={{ pending: cell === 'Pending', transit: cell === 'In transit' }}
									>
										{cell}
									</mark>
								{:else}{cell}{/if}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>
<dialog bind:this={dialog} aria-label={sections[section]}>
	<h2>{sections[section]}</h2>
	{#each selected as cell, i (i)}<p>{columns[i]} <b>{cell}</b></p>{/each}
	<button onclick={() => dialog.close()}>Close</button>
</dialog>

<style>
	.pending {
		background: #fff2db;
		color: #945a0a;
	}
	.transit {
		background: #ecf2fc;
		color: #355f90;
	}
</style>
