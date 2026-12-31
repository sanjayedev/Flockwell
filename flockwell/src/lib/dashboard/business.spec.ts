import { it, expect } from 'vitest';
import { seed, tabs, catalog, day } from './catalog.js';
import { summary, validate, invoice, alertsFor, balance, extra } from './business.js';
it('exposes every register and validates the seeded company', () => {
	const db = seed();
	expect(validate(db)).toBe('');
	expect(new Set(tabs.flat())).toEqual(new Set(Object.keys(catalog)));
	expect(summary(db)).toMatchObject({
		birds: 128460,
		feed: 36400,
		consumed: 16000,
		eggs: 42850,
		chicks: 8940,
		revenue: 862000,
		outstanding: 658000,
		payableTotal: 440000
	});
});
it('applies transfers and counts without accepting negative stock', () => {
	const db = seed();
	db.stock.push({ ...db.stock[0], ID: 'ST-7', Warehouse: 'Salem', Opening: '0' });
	db.moves.unshift({
		ID: 'MV-1',
		Stock: 'ST-1',
		Type: 'Transfer',
		Quantity: '500',
		Destination: 'ST-7',
		Date: day,
		Department: 'Inventory',
		Reference: 'ABC'
	});
	expect(validate(db)).toBe('');
	expect(balance(db, db.stock[0])).toBe(700);
	expect(balance(db, db.stock[6])).toBe(500);
	db.moves[0].Quantity = '1201';
	expect(validate(db)).toMatch(/Insufficient/);
	db.moves[0].Type = 'Count';
	db.moves[0].Quantity = '3000';
	expect(alertsFor(db).some((a) => a.id === 'ST-1')).toBe(false);
});
it('matches customer credit, tax, collections and returns', () => {
	const db = seed();
	db.orders[0]['Tax %'] = '5';
	db.returns.push({
		ID: 'SR-1',
		Order: 'SO-1048',
		Date: day,
		'Returned quantity': '400',
		Reason: 'Short delivery'
	});
	db.receipts.push({ ...db.receipts[0], ID: 'RC-2', Order: 'SO-1048', 'Amount ₹': '250000' });
	expect(invoice(db, db.orders[0])).toMatchObject({ net: 250000, tax: 12500, due: 12500 });
	expect(validate(db)).toBe('');
	db.receipts[1]['Amount ₹'] = '350000';
	expect(validate(db)).toMatch(/exceed/);
});
it('rejects orphan records, invalid flock counts and excessive allocations', () => {
	const db = seed();
	db.transfers[0].Chicks = '9999';
	expect(validate(db)).toMatch(/allocations/);
	db.transfers = [];
	db.birds[0].Deaths = '999999';
	expect(validate(db)).toMatch(/negative/);
	db.batches = [];
	expect(validate(db)).toMatch(/linked/);
});
it('tracks hatchability and trade costs separately', () => {
	const db = seed();
	expect(extra(db, 'hatches', db.hatches[1]).Hatchability).toBe('90%');
	expect(extra(db, 'shipments', db.shipments[0])['Export profit']).toBe('₹80,400');
});
