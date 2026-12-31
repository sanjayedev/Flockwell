import {
	checkProduction,
	cycles,
	occupant,
	productionDetails,
	remaining,
	transport
} from './production.js';
import { catalog, day, type Row, type Book } from './catalog.js';
export const num = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const rs = (n: number) => '₹' + num(n);
export const sum = (rows: Row[], field: string) =>
	rows.reduce((total, r) => total + Number(r[field] || 0), 0);
const linked = (rows: Row[], field: string, id: string) => rows.filter((r) => r[field] === id);
const round = (n: number) => Math.round(n * 100) / 100;
export function find(db: Book, key: string, id: string) {
	return db[key].find((r) => r.ID === id);
}
export function eggs(r: Row) {
	return +r['Grade A'] + +r['Grade B'] + +r.Damaged + +r.Rejected;
}
export function live(db: Book, r: Row, layer = false) {
	return layer
		? +r.Hens -
				sum(linked(db.eggs, 'Flock', r.ID), 'Deaths') -
				sum(linked(db.hens, 'Flock', r.ID), 'Birds')
		: +r.Placed -
				sum(linked(db.birds, 'Batch', r.ID), 'Deaths') -
				sum(linked(db.harvest, 'Batch', r.ID), 'Birds');
}
export function balance(db: Book, r: Row) {
	let quantity = +r.Opening;
	for (const m of [...db.moves].reverse()) {
		if (m.Stock === r.ID)
			quantity =
				m.Type === 'Count' ? +m.Quantity : quantity + (m.Type === 'Inward' ? 1 : -1) * +m.Quantity;
		if (m.Type === 'Transfer' && m.Destination === r.ID) quantity += +m.Quantity;
	}
	return round(quantity);
}
export function invoice(db: Book, r: Row) {
	const returned = sum(linked(db.returns, 'Order', r.ID), 'Returned quantity');
	const net = r.Status === 'Confirmed' ? round((+r.Quantity - returned) * +r['Rate ₹']) : 0;
	const tax = round((net * +r['Tax %']) / 100);
	const paid = sum(linked(db.receipts, 'Order', r.ID), 'Amount ₹');
	return { returned, net, tax, paid, total: round(net + tax), due: round(net + tax - paid) };
}
const payable = (db: Book, r: Row) =>
	round(
		(r.Status === 'Cancelled' ? 0 : +r['Amount ₹']) -
			sum(linked(db.payments, 'Purchase', r.ID), 'Amount ₹')
	);
export function extra(db: Book, key: string, r: Row): Row {
	const id = r.ID;
	switch (key) {
		case 'farms':
		case 'pickups':
		case 'settlements':
		case 'treatments':
			return productionDetails(db, key, r);
		case 'orders': {
			const v = invoice(db, r);
			return {
				'Net sales': rs(v.net),
				Tax: rs(v.tax),
				'Invoice total': rs(v.total),
				Paid: rs(v.paid),
				Balance: rs(v.due),
				Returned: num(v.returned)
			};
		}
		case 'purchases':
			return { Payable: rs(payable(db, r)) };
		case 'customers':
			return {
				Outstanding: rs(
					linked(db.orders, 'Customer', id).reduce((a, o) => a + invoice(db, o).due, 0)
				)
			};
		case 'suppliers':
			return {
				Payable: rs(linked(db.purchases, 'Supplier', id).reduce((a, o) => a + payable(db, o), 0))
			};
		case 'stock': {
			const q = balance(db, r);
			return {
				'On hand': num(q) + ' ' + r.Unit,
				'Stock status':
					r.Expiry && r.Expiry <= day ? 'Expired' : q <= +r['Reorder at'] ? 'Low' : 'Available'
			};
		}
		case 'batches': {
			const logs = linked(db.birds, 'Batch', id).sort((a, b) => b.Date.localeCompare(a.Date));
			const feed = sum(logs, 'Feed kg'),
				weight = Number(logs[0]?.['Average weight kg'] || 0),
				birds = live(db, r);
			const output = birds * weight + sum(linked(db.harvest, 'Batch', id), 'Weight kg');
			const cost = +r['Placement cost ₹'] + sum(logs, 'Feed cost ₹') + sum(logs, 'Other costs ₹');
			const harvested = linked(db.harvest, 'Batch', id).map((h) => h.Order);
			const sales = db.orders
				.filter(
					(o) =>
						(harvested.includes(o.ID) || o['Source lot'] === id) && o.Product === 'Live broilers'
				)
				.reduce((s, o) => s + invoice(db, o).net, 0);
			return {
				...productionDetails(db, key, r),
				'Live birds': num(birds),
				Deaths: num(sum(logs, 'Deaths')),
				'Feed kg': num(feed),
				'Latest kg': num(weight),
				'FCR (feed / live weight)': output ? num(feed / output) : '—',
				'Recorded costs': rs(cost),
				'Sales to date': rs(sales),
				'Batch result': rs(sales - cost)
			};
		}
		case 'flocks': {
			const hens = live(db, r, true),
				collected = linked(db.eggs, 'Flock', id)
					.filter((x) => x.Date === day)
					.reduce((a, x) => a + eggs(x), 0);
			return {
				...productionDetails(db, key, r),
				'Live hens': num(hens),
				'Eggs today': num(collected),
				'Lay rate': hens ? num((100 * collected) / hens) + '%' : '—'
			};
		}
		case 'eggs':
			return { Collected: num(eggs(r)), Saleable: num(+r['Grade A'] + +r['Grade B']) };
		case 'hatches': {
			const rows = linked(db.chicks, 'Batch', id),
				saleable = sum(rows, 'Grade A') + sum(rows, 'Grade B');
			return {
				Hatchability: num((100 * (saleable + sum(rows, 'Rejected'))) / +r['Eggs set']) + '%',
				'Graded chicks': num(saleable),
				'Allocated to farms': num(sum(linked(db.transfers, 'Batch', id), 'Chicks'))
			};
		}
		case 'feed': {
			const cost = +r['Materials ₹'] + +r['Processing ₹'];
			return {
				'Production cost': rs(cost),
				'Cost / kg': rs(cost / +r['Output kg']),
				'Distributed kg': num(sum(linked(db.distribution, 'Batch', id), 'Quantity kg'))
			};
		}
		case 'shipments': {
			const value = +r['Contract value'] * +r['INR per unit'],
				cost = +r['Freight ₹'] + +r['Other costs ₹'];
			return r.Direction === 'Export'
				? { 'Export profit': rs(value - cost) }
				: { 'Landed cost': rs(value + cost) };
		}
		case 'payroll':
			return { 'Net pay': rs(+r['Gross ₹'] - +r['Advance recovered ₹'] - +r['Deductions ₹']) };
		default:
			return {};
	}
}
export function summary(db: Book) {
	const today = (rows: Row[]) => rows.filter((r) => r.Date === day);
	const revenue =
		today(db.orders).reduce((n, r) => n + invoice(db, r).net, 0) +
		sum(today(db.income), 'Amount ₹');
	const costs =
		sum(today(db.expenses), 'Amount ₹') +
		sum(today(db.birds), 'Feed cost ₹') +
		sum(today(db.birds), 'Other costs ₹') +
		sum(today(db.trips), 'Transport ₹') +
		sum(today(db.maintenance), 'Amount ₹') +
		sum(
			today(db.payroll).filter((r) => r.Status === 'Paid'),
			'Gross ₹'
		);
	const outstanding = db.orders.reduce((a, o) => a + invoice(db, o).due, 0);
	const payableTotal = db.purchases.reduce((a, o) => a + payable(db, o), 0);
	return {
		revenue,
		sales: revenue - sum(today(db.income), 'Amount ₹'),
		costs,
		outstanding,
		payableTotal,
		profit: revenue - costs,
		birds:
			db.batches.filter((r) => r.Status === 'Active').reduce((a, r) => a + live(db, r), 0) +
			db.flocks.filter((r) => r.Status === 'Active').reduce((a, r) => a + live(db, r, true), 0),
		eggs: today(db.eggs).reduce((a, r) => a + eggs(r), 0),
		chicks: sum(today(db.chicks), 'Grade A') + sum(today(db.chicks), 'Grade B'),
		feed: sum(today(db.feed), 'Output kg'),
		consumed: sum(today(db.birds), 'Feed kg') + sum(today(db.eggs), 'Feed kg')
	};
}
export function alertsFor(db: Book) {
	const list: {
		title: string;
		summary: string;
		section: number;
		description: string;
		key: string;
		id: string;
	}[] = [];
	function add(key: string, r: Row, title: string, summary: string, description: string) {
		list.push({ title, summary, description, section: catalog[key].section, key, id: r.ID });
	}
	for (const farm of db.farms) {
		const c = occupant(db, farm);
		const label = farm.Name + ' · ' + farm.Shed;
		if (!c) {
			const held = farm['Placement state'] === 'On hold';
			add(
				'farms',
				farm,
				held ? 'Empty shed · On hold' : 'Empty shed · Placement pending',
				label + ' · ' + num(+farm.Capacity) + ' chicks',
				held ? farm['Hold reason'] : 'Confirm the actual load when the chicks arrive.'
			);
			list[list.length - 1].section = farm.Production === 'Layer' ? 2 : 1;
		} else if (c['Harvest state'] !== 'Growing') {
			const held = c['Harvest state'] === 'On hold';
			add(
				c.Hens ? 'flocks' : 'batches',
				c,
				held ? 'Harvest on hold' : 'Harvest ready',
				label + ' · ' + num(remaining(db, c)) + ' birds',
				held
					? c['Hold reason']
					: transport(db, c.ID).length + ' vehicle assignments. Review transport before harvest.'
			);
		}
	}
	for (const r of db.stock)
		if (balance(db, r) <= +r['Reorder at'])
			add(
				'stock',
				r,
				r.Category === 'Feed' ? 'Feed stock running low' : 'Low stock',
				r.Item + ' · ' + num(balance(db, r)) + ' ' + r.Unit + ' remaining',
				'Review stock at ' + r.Warehouse + ' and arrange replenishment.'
			);
	for (const r of db.hatches)
		if (r.Scheduled <= day && ['Scheduled', 'Incubating'].includes(r.Status))
			add(
				'hatches',
				r,
				r.Scheduled === day ? 'Hatch due today' : 'Hatch overdue',
				r.ID + ' · ' + r.Location,
				'Record chick output and update the batch status.'
			);
	for (const r of db.trips)
		if (r.Status === 'Pending')
			add(
				'trips',
				r,
				'Dispatch awaiting approval',
				r.Order + ' · ' + r.Destination,
				'Review the vehicle, driver and order before approval.'
			);
	for (const key of ['customs', 'documents', 'stock', 'drivers', 'vehicles', 'vaccines'])
		for (const r of db[key]) {
			const expiry = r.Expiry || r['Service due'] || r['Next due'];
			if (expiry && Date.parse(expiry) - Date.parse(day) <= 7 * 86400000)
				add(
					key,
					r,
					catalog[key].title + ' · ' + (expiry < day ? 'Overdue' : 'Due soon'),
					r.ID + ' · ' + expiry,
					'Review this record and update the date after renewal or service.'
				);
		}
	for (const key of ['approvals', 'leave'])
		for (const r of db[key])
			if (r.Status === 'Pending')
				add(
					key,
					r,
					'Pending approval',
					r.ID + ' · ' + catalog[key].title,
					'Review the request and record a decision.'
				);
	for (const r of db.orders)
		if (r.Due < day && invoice(db, r).due > 0)
			add(
				'orders',
				r,
				'Overdue invoice',
				r.ID + ' · ' + rs(invoice(db, r).due),
				'Review outstanding collections.'
			);
	return list;
}
export function validate(db: Book): string {
	for (const [key, def] of Object.entries(catalog)) {
		const rows = db[key];
		if (!Array.isArray(rows) || new Set(rows.map((r) => r.ID)).size !== rows.length)
			return 'Invalid register: ' + def.title;
		for (const r of rows) {
			if (
				!r.ID ||
				!r.ID.startsWith(def.prefix + '-') ||
				!/^([A-Z]+)-[0-9]+$/.test(r.ID) ||
				Object.values(r).some((v) => typeof v !== 'string')
			)
				return 'Invalid record ID';
			for (const f of def.fields) {
				const value = r[f.name];
				if (f.optional && !value) continue;
				if (typeof value !== 'string' || !value.trim()) return 'Enter ' + f.name;
				const t = f.type;
				if (
					t.startsWith('@') &&
					!(t === '@cycles' ? cycles(db).some((r) => r.ID === value) : find(db, t.slice(1), value))
				)
					return r.ID + ' needs a valid ' + f.name + '. Check linked records first.';
				if (t.includes(',') && !t.split(',').includes(value)) return 'Invalid ' + f.name;
				if (t === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'Invalid date';
				if (
					['money', 'positive', 'int', 'count', 'percent'].includes(t) &&
					(!Number.isFinite(+value) ||
						+value < 0 ||
						(['count', 'positive'].includes(t) && +value === 0) ||
						(['int', 'count'].includes(t) && !Number.isInteger(+value)) ||
						(t === 'percent' && +value > 100))
				)
					return 'Check ' + f.name;
			}
		}
	}
	for (const [key, field] of [
		['birds', 'Batch'],
		['attendance', 'Employee'],
		['eggs', 'Flock']
	]) {
		const entries = db[key].map((r) => r[field] + '-' + r.Date);
		if (new Set(entries).size !== entries.length)
			return 'A daily record already exists. Edit that record instead.';
	}
	for (const r of db.orders) {
		if (r.Product === 'Live broilers' && r['Source lot'] && !find(db, 'batches', r['Source lot']))
			return 'Enter an existing broiler batch ID for the source lot.';
	}
	for (const r of db.harvest) {
		if (r.Order) {
			const order = find(db, 'orders', r.Order);
			if (
				order?.Product !== 'Live broilers' ||
				order.Status !== 'Confirmed' ||
				(order['Source lot'] && order['Source lot'] !== r.Batch) ||
				db.harvest.some((h) => h.Order === r.Order && h.Batch !== r.Batch)
			)
				return 'Link a confirmed live broiler order from this batch.';
		}
	}
	for (const r of db.hens)
		if (find(db, 'orders', r.Order)?.Product !== 'Spent hens') return 'Select a spent hen order.';
	if (!db.users.some((r) => r.Role === 'Managing Director' && r.Status === 'Active'))
		return 'Keep at least one active managing director.';
	for (const r of db.orders) {
		if (
			['Table eggs', 'Chicks', 'Spent hens'].includes(r.Product) &&
			(r.Unit !== 'pcs' || !Number.isInteger(+r.Quantity))
		)
			return 'Use whole pieces for eggs and birds.';
		if (r.Product === 'Live broilers' && r.Unit !== 'kg')
			return 'Live broilers are sold by weight in kg.';
		if (invoice(db, r).due < 0 || invoice(db, r).returned > +r.Quantity)
			return 'Returns or collections exceed the order balance.';
		if (r.Due < r.Date) return 'Payment due date precedes the order.';
	}
	for (const r of db.purchases)
		if (payable(db, r) < 0) return 'Payment exceeds the purchase balance.';
	for (const r of db.moves) {
		if (r.Type !== 'Count' && +r.Quantity === 0) return 'Enter a positive movement quantity.';
		if (r.Type === 'Transfer') {
			const a = find(db, 'stock', r.Stock),
				b = find(db, 'stock', r.Destination);
			if (
				!a ||
				!b ||
				a.ID === b.ID ||
				a.Item !== b.Item ||
				a.Unit !== b.Unit ||
				a.Lot !== b.Lot ||
				a.Warehouse === b.Warehouse
			)
				return 'Choose the same item, unit and lot in a different warehouse.';
		}
	}
	if (db.stock.some((r) => balance(db, r) < 0)) return 'Insufficient stock for this movement.';
	if (db.batches.some((r) => live(db, r) < 0) || db.flocks.some((r) => live(db, r, true) < 0))
		return 'Bird count cannot be negative.';
	for (const r of db.hatches) {
		const output = linked(db.chicks, 'Batch', r.ID),
			graded = sum(output, 'Grade A') + sum(output, 'Grade B');
		if (
			r.Scheduled < r['Set date'] ||
			graded + sum(output, 'Rejected') > +r['Eggs set'] ||
			sum(linked(db.transfers, 'Batch', r.ID), 'Chicks') > graded
		)
			return 'Check hatch schedule, egg count and chick allocations.';
	}
	for (const r of db.feed)
		if (sum(linked(db.distribution, 'Batch', r.ID), 'Quantity kg') > +r['Output kg'])
			return 'Distribution exceeds production.';
	for (const r of db.trips) {
		if (find(db, 'orders', r.Order)?.Status !== 'Confirmed')
			return 'Dispatch requires a confirmed order.';
		if (r.Status === 'Delivered' && !r['Delivery proof'])
			return 'Add a proof of delivery reference.';
	}
	if (db.payroll.some((r) => +r['Gross ₹'] < +r['Advance recovered ₹'] + +r['Deductions ₹']))
		return 'Deductions exceed gross pay.';
	if (db.leave.some((r) => r.From > r.To) || db.attendance.some((r) => +r.Hours > 24))
		return 'Check leave dates and attendance hours.';
	return checkProduction(db);
}
