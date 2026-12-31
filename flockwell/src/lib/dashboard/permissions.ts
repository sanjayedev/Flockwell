import type { Book, Row } from './catalog.js';
export const roles = [
	'Managing Director',
	'General Manager',
	'Farm Manager',
	'Farm Supervisor',
	'Hatchery Manager',
	'Feed Mill Manager',
	'Veterinarian',
	'Accountant',
	'Sales Executive',
	'Warehouse Manager',
	'HR Manager',
	'Logistics Manager',
	'Trade Manager',
	'System Administrator'
];
const operations = 'farms batches flocks birds eggs vaccines treatments harvest hens pickups';
const grants: Record<string, string> = {
	'Farm Manager': operations,
	'Farm Supervisor': 'birds eggs',
	'Hatchery Manager': 'hatches chicks transfers purchases',
	'Feed Mill Manager': 'feed formulas distribution purchases suppliers',
	Veterinarian: 'vaccines treatments',
	Accountant: 'expenses income receipts payments settlements',
	'Sales Executive': 'customers orders rates returns receipts',
	'Warehouse Manager': 'stock moves purchases suppliers',
	'HR Manager': 'employees attendance leave payroll advances documents',
	'Logistics Manager': 'vehicles drivers maintenance trips pickups',
	'Trade Manager': 'shipments partners customs',
	'System Administrator': 'users branches assignments'
};
const readers: Record<string, string> = {
	'System Administrator': 'farms',
	'Farm Supervisor': 'farms batches flocks',
	'Hatchery Manager': 'suppliers',
	Accountant:
		'orders purchases customers suppliers returns feed payroll farms batches flocks birds eggs harvest hens trips maintenance',
	'Logistics Manager': 'farms batches flocks birds eggs harvest hens orders',
	Veterinarian: 'batches flocks farms',
	'Farm Manager': 'vehicles drivers orders',
	'Feed Mill Manager': 'stock'
};
export function permitted(role: string, key: string, write = false) {
	if (role === 'Managing Director') return true;
	if (role === 'General Manager')
		return !['users', 'branches', 'assignments', 'payroll', 'advances', 'documents'].includes(key);
	return (
		(grants[role] || '').split(' ').includes(key) ||
		(!write && (readers[role] || '').split(' ').includes(key))
	);
}
export function allowedSections(role: string) {
	const sections: Record<string, number[]> = {
		'Farm Manager': [1, 2],
		'Farm Supervisor': [1, 2],
		Veterinarian: [1, 2],
		'Hatchery Manager': [3],
		'Feed Mill Manager': [4],
		Accountant: [8],
		'Sales Executive': [5],
		'Warehouse Manager': [7],
		'HR Manager': [9],
		'Logistics Manager': [10],
		'Trade Manager': [6],
		'System Administrator': [11]
	};
	return [
		0,
		...(sections[role] ??
			(role === 'Managing Director'
				? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
				: role === 'General Manager'
					? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
					: []))
	];
}
export function farmId(db: Book, key: string, row: Row) {
	if (key === 'farms') return row.ID;
	if (['batches', 'flocks'].includes(key)) return row.Farm;
	const id = row.Cycle || row.Batch || row.Flock || row['Source lot'];
	return [...db.batches, ...db.flocks].find((r) => r.ID === id)?.Farm;
}
export function inScope(db: Book, user: Row, key: string, row: Row) {
	if (!permitted(user.Role, key)) return false;
	if (
		['Farm Manager', 'Farm Supervisor'].includes(user.Role) &&
		!['vehicles', 'drivers'].includes(key)
	) {
		return db.assignments.some((a) => a.User === user.ID && a.Farm === farmId(db, key, row));
	}
	if (key === 'purchases' && ['Feed Mill Manager', 'Hatchery Manager'].includes(user.Role))
		return row.Department === (user.Role === 'Feed Mill Manager' ? 'Feed mill' : 'Hatchery');
	return true;
}
export function visibleBook(db: Book, user: Row): Book {
	if (user.Role === 'Managing Director') return db;
	return Object.fromEntries(
		Object.entries(db).map(([key, rows]) => [key, rows.filter((r) => inScope(db, user, key, r))])
	);
}
