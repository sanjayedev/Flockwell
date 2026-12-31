import { it, expect } from 'vitest';
import { seed, day, type Row } from './catalog.js';
import { alertsFor, validate } from './business.js';
import { occupant, transitionError, settlement, normalise } from './production.js';
import { roles, visibleBook, permitted, allowedSections } from './permissions.js';
it('scopes all 14 profiles and filters farm-linked records', () => {
	const db = seed();
	expect(db.users.map((u) => u.Role)).toEqual(roles);
	for (const role of roles) expect(allowedSections(role).length).toBeGreaterThan(1);
	const manager = visibleBook(db, db.users[2]);
	expect(manager.batches.map((b) => b.ID)).toEqual(['BR-221']);
	expect(manager.birds.every((r) => r.Batch === 'BR-221')).toBe(true);
	expect(manager.payroll).toEqual([]);
	expect(permitted('Farm Supervisor', 'birds', true)).toBe(true);
	expect(permitted('Farm Supervisor', 'batches', true)).toBe(false);
	expect(permitted('System Administrator', 'payroll')).toBe(false);
	expect(permitted('Veterinarian', 'treatments', true)).toBe(true);
});
it('keeps held empty farms visible and prevents overloading or double placement', () => {
	const db = seed(),
		f = db.farms[3],
		row: Row = { ...db.batches[0], ID: 'BR-223', Farm: f.ID };
	f['Placement state'] = 'On hold';
	f['Hold reason'] = 'Maintenance';
	expect(alertsFor(db).find((a) => a.id === f.ID)?.title).toContain('On hold');
	expect(transitionError(db, 'batches', row)).toMatch(/Resume/);
	f['Placement state'] = 'Pending';
	db.batches.push(row);
	expect(validate(db)).toMatch(/capacity/);
	row.Placed = f.Capacity;
	expect(validate(db)).toBe('');
	db.batches.push({ ...row, ID: 'BR-224' });
	expect(validate(db)).toMatch(/occupied/);
});
it('keeps partial harvest pending and calculates the owner amount after final harvest', () => {
	const db = seed(),
		terms = {
			Cycle: 'BR-221',
			'Rate per kg ₹': '6',
			'Feed deduction per kg ₹': '0.5',
			'Mortality deduction per point ₹': '362'
		};
	db.harvest.push({ ID: 'HV-1', Batch: 'BR-221', Date: day, Birds: '10000', 'Weight kg': '20000' });
	expect(settlement(db, terms).complete).toBe(false);
	db.harvest.push({ ID: 'HV-2', Batch: 'BR-221', Date: day, Birds: '26000', 'Weight kg': '52000' });
	normalise(db);
	expect(validate(db)).toBe('');
	expect(settlement(db, terms)).toMatchObject({
		amount: 426620,
		complete: true,
		weight: 72000,
		feed: 10360
	});
	expect(occupant(db, db.farms[0])).toBeUndefined();
	expect(alertsFor(db).some((a) => a.id === 'FA-1')).toBe(true);
});
it('checks harvest holds, bookings and vehicle limits', () => {
	const db = seed();
	const row = {
		ID: 'PK-1',
		Cycle: 'BR-221',
		Vehicle: 'VH-1',
		Driver: 'DR-1',
		Date: '2027-01-02',
		'Load kg': '5200',
		Status: 'Assigned'
	};
	db.pickups.push(row);
	expect(validate(db)).toBe('');
	db.batches[0]['Harvest state'] = 'On hold';
	expect(transitionError(db, 'harvest', { Batch: row.Cycle })).toMatch(/ready/);
	db.batches[0]['Harvest state'] = 'Ready';
	db.pickups.push({ ...row, ID: 'PK-2' });
	expect(validate(db)).toMatch(/booked/);
	db.pickups.pop();
	row['Load kg'] = '6000';
	expect(validate(db)).toMatch(/capacity/);
});
it('uses layer feed, deaths and harvested weight for spent hens', () => {
	const db = seed();
	db.eggs = [{ ...db.eggs[0], Deaths: '500', 'Feed kg': '14000' }];
	db.hens = [{ Flock: 'LY-118', Birds: '49500', 'Weight kg': '74250' }];
	const result = settlement(db, {
		Cycle: 'LY-118',
		'Rate per kg ₹': '4',
		'Feed deduction per kg ₹': '1',
		'Mortality deduction per point ₹': '600'
	});
	expect(result).toMatchObject({ mortality: 1, amount: 282400, complete: true });
});
it('allows a held harvest to resume and prevents placement over live birds', () => {
	const db = seed();
	const batch = db.batches[0];
	batch['Harvest state'] = 'On hold';
	batch['Hold reason'] = 'Vehicle delay';
	expect(alertsFor(db).find((r) => r.id === batch.ID)?.title).toContain('on hold');
	expect(transitionError(db, 'batches', { Farm: batch.Farm })).toMatch(/occupied/);
	batch['Harvest state'] = 'Ready';
	expect(transitionError(db, 'harvest', { Batch: batch.ID })).toBe('');
});
