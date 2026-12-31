import { page } from 'vitest/browser';
import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Dashboard from './+page.svelte';

it('opens stock alerts and dispatch details', async () => {
	await render(Dashboard);
	await page.getByRole('button', { name: /Feed stock running low/ }).click();
	await page.getByRole('button', { name: 'Open Inventory' }).click();
	await page.getByRole('button', { name: 'Close' }).click();
	await expect.element(page.getByRole('heading', { name: 'Inventory' })).toBeInTheDocument();
	await page.getByRole('button', { name: 'Overview' }).last().click();
	await page.getByRole('button', { name: 'SO-1048' }).click();
	await expect.element(page.getByRole('dialog').getByText('Coimbatore')).toBeInTheDocument();
	await page.getByRole('button', { name: 'Close' }).click();
	await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
});
it('changes the production reporting period', async () => {
	await render(Dashboard);
	await page.getByLabelText('Chart period').selectOptions('28');
	await expect.element(page.getByText('4-day average')).toBeInTheDocument();
});
