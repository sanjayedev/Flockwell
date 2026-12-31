import { day, seed, type Row, type Book } from './catalog.js';
import { live, sum, num, rs } from './business.js';
export function cycles(db: Book) {
	return [...db.batches, ...db.flocks];
}
export function remaining(db: Book, r: Row) {
	return live(db, r, Boolean(r.Hens));
}
export function occupant(db: Book, farm: Row) {
	return cycles(db).find((r) => r.Farm === farm.ID && remaining(db, r) > 0);
}
export function transport(db: Book, id: string) {
	return db.pickups.filter((r) => r.Cycle === id && r.Status !== 'Cancelled');
}
export function settlement(db: Book, terms: Row) {
	const batch = cycles(db).find((r) => r.ID === terms.Cycle)!;
	const logs = batch.Hens
		? db.eggs.filter((r) => r.Flock === batch.ID)
		: db.birds.filter((r) => r.Batch === batch.ID);
	const sales = batch.Hens
		? db.hens.filter((r) => r.Flock === batch.ID)
		: db.harvest.filter((r) => r.Batch === batch.ID);
	const feed = sum(logs, 'Feed kg');
	const deaths = sum(logs, 'Deaths');
	const mortality = (100 * deaths) / Number(batch.Placed || batch.Hens);
	const weight = sum(sales, 'Weight kg');
	const gross = weight * Number(terms['Rate per kg ₹']);
	const feedCharge = feed * Number(terms['Feed deduction per kg ₹']);
	const mortalityCharge = mortality * Number(terms['Mortality deduction per point ₹']);
	const amount = Math.max(0, Math.round((gross - feedCharge - mortalityCharge) * 100) / 100);
	const complete =
		remaining(db, batch) === 0 &&
		weight > 0 &&
		logs.length > 0 &&
		sales.every((s) => Number(s['Weight kg']) > 0);
	return { weight, feed, mortality, gross, feedCharge, mortalityCharge, amount, complete };
}
export function productionDetails(db: Book, key: string, row: Row): Row {
	const isFarm = key === 'farms';
	const cycle = isFarm
		? occupant(db, row)
		: row.Cycle
			? cycles(db).find((c) => c.ID === row.Cycle)
			: row;
	const farm = isFarm ? row : db.farms.find((f) => f.ID === cycle?.Farm);
	const details: Row = {};
	if (!farm) return details;
	if (!isFarm) {
		details['Farm & shed'] = farm.Name + ' · ' + farm.Shed;
		details.Location = farm.Location;
		details.Owner = farm.Owner;
		details.Contact = farm.Contact;
	}
	if (isFarm) {
		details['Loaded birds'] = cycle ? num(remaining(db, cycle)) : '0';
		details['Placement queue'] = cycle ? 'Occupied' : farm['Placement state'];
		details['Assigned load'] = cycle ? '—' : num(+farm.Capacity);
	}
	if (cycle) {
		const trucks = transport(db, cycle.ID);
		details['Vehicle count'] = String(new Set(trucks.map((t) => t.Vehicle)).size);
		for (const t of trucks) {
			const vehicle = db.vehicles.find((v) => v.ID === t.Vehicle);
			const driver = db.drivers.find((v) => v.ID === t.Driver);
			details[t.ID + ' · ' + t.Status] = [
				vehicle?.Registration || t.Vehicle,
				vehicle?.Type,
				driver?.Name || t.Driver,
				t.Date,
				t['Load kg'] + ' kg'
			]
				.filter(Boolean)
				.join(' · ');
		}
	}
	if (key === 'settlements') {
		const s = settlement(db, row);
		return {
			...details,
			'Harvested weight': num(s.weight) + ' kg',
			'Feed used': num(s.feed) + ' kg',
			Mortality: num(s.mortality) + '%',
			Gross: rs(s.gross),
			'Feed deduction': rs(s.feedCharge),
			'Mortality deduction': rs(s.mortalityCharge),
			Payment: s.complete ? rs(s.amount) : 'Pending final records'
		};
	}
	return details;
}
export function normalise(db: Book) {
	for (const rows of [db.batches, db.flocks])
		for (let i = 0; i < rows.length; i++) {
			const r = rows[i];
			const status = remaining(db, r) === 0 ? 'Closed' : 'Active';
			if (r.Status !== status) rows[i] = { ...r, Status: status };
		}
}
export function checkProduction(db: Book) {
	const all = cycles(db);
	for (const farm of db.farms) {
		if (
			db.farms.some(
				(r) =>
					r.ID !== farm.ID &&
					[r.Name, r.Location, r.Shed].join('|').toLowerCase() ===
						[farm.Name, farm.Location, farm.Shed].join('|').toLowerCase()
			)
		)
			return 'This farm and shed already exist.';
		if (farm['Placement state'] === 'On hold' && !farm['Hold reason'])
			return 'Enter the placement hold reason.';
		if (all.filter((c) => c.Farm === farm.ID && remaining(db, c) > 0).length > 1)
			return 'This shed is already occupied.';
	}
	for (const c of all) {
		const farm = db.farms.find((f) => f.ID === c.Farm)!;
		if (farm.Production !== (c.Hens ? 'Layer' : 'Broiler')) return 'Choose a matching farm type.';
		if (remaining(db, c) > 0 && Number(c.Hens || c.Placed) > +farm.Capacity)
			return 'Load exceeds shed capacity.';
		if (c['Harvest state'] === 'On hold' && !c['Hold reason'])
			return 'Enter the harvest hold reason.';
		if (c['Harvest date'] && c['Harvest date'] < c.Placement)
			return 'Harvest cannot precede placement.';
		if (c.Placement > day)
			return 'Use the next placement date for planned loads. Only confirm birds already received.';
		for (const row of [...db.birds, ...db.eggs, ...db.harvest, ...db.hens])
			if ((row.Batch === c.ID || row.Flock === c.ID) && row.Date < c.Placement)
				return 'Entry date precedes placement.';
	}
	for (const t of db.pickups.filter((r) => r.Status === 'Assigned')) {
		const v = db.vehicles.find((v) => v.ID === t.Vehicle)!;
		const batch = all.find((r) => r.ID === t.Cycle)!;
		if (batch['Harvest date'] && t.Date !== batch['Harvest date'])
			return 'Match the planned harvest date or cancel the existing assignment first.';
		if (v.Status === 'Maintenance' || +t['Load kg'] > +v['Capacity kg'])
			return 'Choose an available vehicle with enough capacity.';
		if (
			db.pickups.some(
				(r) =>
					r.ID !== t.ID &&
					r.Status === 'Assigned' &&
					r.Date === t.Date &&
					(r.Vehicle === t.Vehicle || r.Driver === t.Driver)
			) ||
			db.trips.some(
				(r) =>
					r.Status !== 'Delivered' &&
					r.Date === t.Date &&
					(r.Vehicle === t.Vehicle || r.Driver === t.Driver)
			)
		)
			return 'Vehicle or driver already booked on this date.';
	}
	if (new Set(db.settlements.map((r) => r.Cycle)).size !== db.settlements.length)
		return 'Edit the existing payment terms for this cycle.';
	if (
		db.assignments.some(
			(a) =>
				!['Farm Manager', 'Farm Supervisor'].includes(
					db.users.find((u) => u.ID === a.User)?.Role || ''
				)
		)
	)
		return 'Farm access is for farm managers and supervisors. Check the assigned account.';
	return '';
}
export function transitionError(db: Book, key: string, row: Row, before?: Row) {
	if (['batches', 'flocks'].includes(key)) {
		const farm = db.farms.find((f) => f.ID === row.Farm);
		if (before && before.Farm !== row.Farm) return 'A placed cycle cannot move to another shed.';
		if (!before && farm && occupant(db, farm)) return 'This shed is already occupied.';
		if (!before && farm?.['Placement state'] === 'On hold') return 'Resume this placement first.';
	}
	if (
		['harvest', 'hens', 'pickups'].includes(key) &&
		!(key === 'pickups' && row.Status !== 'Assigned')
	) {
		const batch = cycles(db).find((b) => b.ID === (row.Cycle || row.Batch || row.Flock));
		if (!batch || batch['Harvest state'] !== 'Ready')
			return 'Mark the batch or flock ready for harvest first.';
		if (key === 'pickups' && row.Date < batch.Placement)
			return 'Transport date precedes placement.';
		if (!before && remaining(db, batch) === 0) return 'This cycle is complete.';
	}
	return '';
}
// Preserve records created by the original demo when the user reopens it.
export function upgrade(db: Book) {
	if (Object.hasOwn(db, 'farms')) return;
	const defaults = seed();
	for (const key of ['assignments', 'treatments', 'pickups', 'settlements', 'farms']) db[key] = [];
	for (const c of cycles(db)) {
		let farm = db.farms.find((f) => f.Name === c.Farm && f.Shed === c.Shed);
		if (!farm) {
			const example = defaults.farms.find((f) => f.Name === c.Farm && f.Shed === c.Shed);
			farm = {
				Name: c.Farm,
				Owner: 'Update owner',
				Contact: 'Update contact',
				Location: c.Farm,
				Shed: c.Shed,
				Production: c.Hens ? 'Layer' : 'Broiler',
				Variety: 'Unspecified',
				'Placement state': 'Pending',
				...example,
				ID: 'FA-' + (db.farms.length + 1),
				Capacity: String(Math.max(Number(example?.Capacity || 0), Number(c.Hens || c.Placed)))
			};
			db.farms.push(farm);
		}
		c.Farm = farm.ID;
		c.Variety = farm.Variety;
		c['Harvest state'] = 'Growing';
	}
	for (const r of [...db.hatches, ...db.feed]) r.Variety = r.Product || 'Unspecified';
	for (const u of db.users)
		u.Role =
			u.Role === 'Administrator'
				? 'Managing Director'
				: u.Role === 'Manager'
					? 'General Manager'
					: 'Viewer';
	let next = Math.max(0, ...db.users.map((r) => Number(r.ID.slice(3)))) + 1;
	for (const profile of defaults.users)
		if (!db.users.some((u) => u.Role === profile.Role))
			db.users.push({
				...profile,
				ID: 'US-' + next++,
				Branch: db.branches[0]?.ID || profile.Branch
			});
	normalise(db);
}
