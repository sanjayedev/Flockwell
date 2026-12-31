export const sections = [
	'Overview',
	'Broiler farms',
	'Layer farms',
	'Hatchery',
	'Feed mill',
	'Inventory',
	'Sales orders',
	'Dispatch',
	'Import & export'
];
export const metrics = [
	{
		label: 'Live birds',
		value: '128,460',
		change: '4.8%',
		icon: 1,
		trend: [4, 6, 5, 10, 8, 9, 14, 12, 16],
		section: 1
	},
	{
		label: 'Eggs collected',
		value: '42,850',
		change: '3.2%',
		icon: 2,
		trend: [4, 8, 6, 6, 11, 10, 15, 13, 16],
		section: 2
	},
	{
		label: 'Feed produced',
		value: '36.4 t',
		change: '6.1%',
		icon: 4,
		trend: [5, 4, 8, 7, 12, 9, 11, 16, 15],
		section: 4
	},
	{
		label: 'Sales today',
		value: '₹8.62L',
		change: '8.4%',
		icon: 10,
		trend: [3, 7, 5, 10, 8, 14, 11, 13, 17],
		section: 6
	}
];
export const alerts = [
	{
		title: 'Feed stock running low',
		summary: 'Starter feed · 1.2 t remaining',
		section: 5,
		description: 'Review stock at the Palladam warehouse and arrange replenishment.'
	},
	{
		title: 'Hatch due today',
		summary: 'Batch HT-204 · 14:00',
		section: 3,
		description: 'Confirm the hatchery team is ready to record the chick count.'
	},
	{
		title: 'Dispatch awaiting approval',
		summary: 'Order SO-1048 · Coimbatore',
		section: 7,
		description: 'Review the order details before releasing the shipment.'
	}
];
export const records = [
	[],
	[
		['Palladam', 'BR-221', '36,000 birds'],
		['Pollachi', 'BR-222', '42,460 birds']
	],
	[['Namakkal', 'LY-118', '50,000 birds · 42,850 eggs']],
	[['Namakkal', 'HT-204', '12,000 eggs · Due 14:00']],
	[
		['Palladam', 'Finisher feed', '24.0 t'],
		['Palladam', 'Grower feed', '12.4 t']
	],
	[
		['Palladam', 'Starter feed', '1.2 t'],
		['Palladam', 'Finisher feed', '28.4 t']
	],
	[],
	[],
	[
		['Import', 'Maize · 20 t', 'Chennai · Received'],
		['Export', 'Table eggs · 48,000', 'Muscat · Scheduled']
	]
];
export const orders = [
	['SO-1048', 'Kovai Fresh', 'Live broilers', '1,200 birds', 'Coimbatore', 'Pending'],
	['SO-1047', 'Green Basket', 'Table eggs', '9,600 eggs', 'Tiruppur', 'In transit'],
	['SO-1046', 'Kaveri Foods', 'Live broilers', '850 birds', 'Erode', 'Delivered'],
	['SO-1045', 'Sunrise Farms', 'Starter feed', '2.4 t', 'Salem', 'Delivered']
];
export function rowsFor(section: number) {
	return section === 6 || section === 7 ? orders : records[section];
}
export function columnsFor(section: number) {
	return section === 6 || section === 7
		? ['Order ID', 'Customer', 'Product', 'Quantity', 'Destination', 'Status']
		: section === 8
			? ['Type', 'Shipment', 'Details']
			: ['Location', section < 4 ? 'Batch' : 'Product', 'Details'];
}
