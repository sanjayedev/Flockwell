import { roles } from './permissions.js';
// Each register declares its fields in display order. Optional fields end in ?.
// Types are explicit or a comma-separated list of choices. @ links to another register.
export const sections = [
	'Overview',
	'Broiler farms',
	'Layer farms',
	'Hatchery',
	'Feed mill',
	'Sales orders',
	'Import & export',
	'Inventory',
	'Finance',
	'Human resources',
	'Fleet & logistics',
	'Administration'
];
export const routes = [
	'overview',
	'broilers',
	'layers',
	'hatchery',
	'feed',
	'sales',
	'trade',
	'inventory',
	'finance',
	'hr',
	'fleet',
	'admin'
];
export const icons = [0, 1, 2, 3, 4, 6, 8, 5, 10, 12, 7, 13];
export const day = '2026-12-31';
export type Row = Record<string, string>;
export type Book = Record<string, Row[]>;
export type Field = { name: string; type: string; optional: boolean };
function register(
	section: number,
	title: string,
	prefix: string,
	definition: string,
	examples: string[] = []
) {
	const fields: Field[] = definition.split('|').map((part) => {
		const [key, type = 'text'] = part.split(':');
		return { name: key.replace('?', ''), optional: key.endsWith('?'), type };
	});
	const rows: Row[] = examples.map((example) => {
		const [ID, ...values] = example.split('|');
		if (values.length !== fields.length) throw new Error('Invalid example ' + ID);
		return { ID, ...Object.fromEntries(fields.map((field, i) => [field.name, values[i]])) };
	});
	return { section, title, prefix, fields, rows };
}
const products = 'Live broilers,Table eggs,Chicks,Feed,Spent hens,Other';
const departments =
	'Broilers,Layers,Hatchery,Feed mill,Sales,Trade,Inventory,Finance,HR,Fleet,Administration';
const status = 'Status:Active,Closed';
const cycle = '|Variety|Harvest state:Growing,Ready,On hold|Harvest date?:date|Hold reason?';
export const catalog: Record<string, ReturnType<typeof register>> = {
	farms: register(
		1,
		'Farms & sheds',
		'FA',
		'Name|Owner|Contact|Location|Shed|Production:Broiler,Layer|Capacity:count|Variety|Next placement?:date|Placement state:Pending,On hold|Hold reason?',
		[
			'FA-1|Palladam|K. Arun|0000000001|Palladam|A1|Broiler|40000|Cobb|2027-01-21|Pending|',
			'FA-2|Pollachi|R. Devi|0000000002|Pollachi|B2|Broiler|45000|Ross||Pending|',
			'FA-3|Namakkal|S. Mani|0000000003|Namakkal|L1|Layer|50000|White Leghorn||Pending|',
			'FA-4|Palladam|K. Arun|0000000001|Palladam|A2|Broiler|12000|Cobb|2027-01-02|Pending|'
		]
	),
	assignments: register(11, 'Farm access', 'AS', 'User:@users|Farm:@farms', [
		'AS-1|US-3|FA-1',
		'AS-2|US-3|FA-4',
		'AS-3|US-4|FA-1',
		'AS-4|US-4|FA-3'
	]),
	treatments: register(
		1,
		'Health records',
		'VT',
		'Cycle:@cycles|Date:date|Observation|Treatment record|Veterinarian|Review?:date|Status:Open,Closed'
	),
	pickups: register(
		10,
		'Harvest vehicles',
		'PK',
		'Cycle:@cycles|Date:date|Vehicle:@vehicles|Driver:@drivers|Load kg:positive|Status:Assigned,Completed,Cancelled|Notes?'
	),
	settlements: register(
		8,
		'Owner settlements',
		'STL',
		'Cycle:@cycles|Rate per kg ₹:positive|Feed deduction per kg ₹:money|Mortality deduction per point ₹:money|Reference'
	),
	batches: register(
		1,
		'Batches',
		'BR',
		'Farm:@farms|Placed:count|Placement:date|Placement cost ₹:money' + cycle,
		[
			'BR-221|FA-1|36200|2026-11-26|1158400|Cobb|Ready|2027-01-02|',
			'BR-222|FA-2|42500|2026-12-05|1360000|Ross|Growing||'
		]
	),
	birds: register(
		1,
		'Daily records',
		'BD',
		'Batch:@batches|Date:date|Deaths:int|Feed kg:money|Average weight kg:money|Feed cost ₹:money|Other costs ₹:money',
		[
			'BD-1|BR-221|2026-12-31|40|5400|2.12|183600|1400',
			'BD-2|BR-222|2026-12-31|40|5100|1.65|173400|1000',
			'BD-3|BR-221|2026-12-30|160|4960|2.02|168640|1200'
		]
	),
	vaccines: register(
		1,
		'Vaccinations',
		'VX',
		'Batch:@batches|Date:date|Vaccine|Lot|Birds:count|Recorded by|Next due?:date',
		['VX-1|BR-221|2026-12-10|Routine vaccination|V-182|36000|Farm supervisor|']
	),
	harvest: register(
		1,
		'Harvest',
		'HV',
		'Batch:@batches|Date:date|Birds:count|Weight kg:positive|Order?:@orders|Notes?'
	),
	flocks: register(2, 'Flocks', 'LY', 'Farm:@farms|Hens:count|Placement:date' + cycle, [
		'LY-118|FA-3|50000|2026-04-12|White Leghorn|Growing||'
	]),
	eggs: register(
		2,
		'Egg collection',
		'EG',
		'Flock:@flocks|Date:date|Grade A:int|Grade B:int|Damaged:int|Rejected:int|Feed kg:money|Deaths:int',
		[
			'EG-1|LY-118|2026-12-31|39200|3200|300|150|5500|0',
			'EG-2|LY-118|2026-12-30|38000|3000|400|120|5450|0'
		]
	),
	hens: register(
		2,
		'Spent hens',
		'SH',
		'Flock:@flocks|Date:date|Birds:count|Order:@orders|Weight kg?:positive'
	),
	hatches: register(
		3,
		'Hatch batches',
		'HT',
		'Location|Scheduled:date|Eggs set:count|Incubator|Hatcher|Set date:date|Egg lot|Status:Scheduled,Incubating,Hatched,Closed,On hold|Variety',
		[
			'HT-204|Namakkal|2026-12-31|12000|I-03|H-02|2026-12-10|E-391|Incubating|Cobb',
			'HT-203|Namakkal|2026-12-31|10000|I-01|H-01|2026-12-10|E-390|Hatched|Ross'
		]
	),
	chicks: register(
		3,
		'Chick output',
		'CH',
		'Batch:@hatches|Date:date|Grade A:int|Grade B:int|Rejected:int',
		['CH-1|HT-203|2026-12-31|8300|640|60']
	),
	transfers: register(
		3,
		'Farm allocations',
		'CA',
		'Batch:@hatches|Farm|Date:date|Chicks:count|Received by',
		['CA-1|HT-203|Pollachi|2026-12-31|4000|Farm supervisor']
	),
	feed: register(
		4,
		'Production',
		'FM',
		'Mill|Product|Date:date|Output kg:positive|Formula:@formulas|Materials ₹:money|Processing ₹:money|Quality:Pending,Passed,Held|Quality notes?|Variety',
		[
			'FM-1|Palladam|Finisher feed|2026-12-31|24000|FR-1|672000|48000|Passed|QC-11|Finisher',
			'FM-2|Palladam|Grower feed|2026-12-31|12400|FR-2|347200|24800|Passed|QC-12|Grower'
		]
	),
	formulas: register(
		4,
		'Formulations',
		'FR',
		'Name|Revision|Ingredient record|Reviewed by|Status:Draft,Approved,Retired',
		[
			'FR-1|Finisher|3|Mill specification F03|Quality lead|Approved',
			'FR-2|Grower|2|Mill specification G02|Quality lead|Approved'
		]
	),
	distribution: register(
		4,
		'Distribution',
		'FD',
		'Batch:@feed|Farm|Date:date|Quantity kg:positive|Vehicle?',
		['FD-1|FM-1|Palladam|2026-12-31|5400|TN 37 AB 2031']
	),
	purchases: register(
		4,
		'Procurement',
		'PO',
		'Supplier:@suppliers|Material|Department:' +
			departments +
			'|Quantity:positive|Unit:kg,pcs,t,L|Amount ₹:positive|Date:date|Due:date|Status:Ordered,Received,Cancelled|Lot?',
		[
			'PO-1|SP-1|Maize|Feed mill|20000|kg|440000|2026-12-31|2027-01-10|Received|M-12',
			'PO-2|SP-2|Hatching eggs|Hatchery|12000|pcs|96000|2026-12-09|2026-12-26|Received|E-391'
		]
	),
	suppliers: register(4, 'Suppliers', 'SP', 'Name|Location|Contact|Materials|Tax ID?', [
		'SP-1|Kaveri Grains|Erode|Procurement desk|Maize|',
		'SP-2|Valley Breeders|Salem|Sales desk|Hatching eggs|'
	]),
	orders: register(
		5,
		'Orders',
		'SO',
		'Customer:@customers|Product:' +
			products +
			'|Quantity:positive|Unit:kg,pcs,t|Rate ₹:positive|Date:date|Terms:Credit,Cash|Due:date|Tax %:percent|Source lot?|Status:Confirmed,Draft,Cancelled',
		[
			'SO-1048|CU-1|Live broilers|2400|kg|125|2026-12-31|Credit|2027-01-07|0|BR-221|Confirmed',
			'SO-1047|CU-2|Table eggs|9600|pcs|6.25|2026-12-31|Credit|2027-01-03|0|LY-118|Confirmed',
			'SO-1046|CU-3|Live broilers|1700|kg|120|2026-12-31|Cash|2026-12-31|0|BR-222|Confirmed',
			'SO-1045|CU-4|Feed|8000|kg|37.25|2026-12-31|Credit|2027-01-09|0|FM-1|Confirmed'
		]
	),
	customers: register(
		5,
		'Customers & dealers',
		'CU',
		'Name|Location|Type:Customer,Dealer|Contact|Credit limit ₹:money|Tax ID?',
		[
			'CU-1|Kovai Fresh|Coimbatore|Dealer|Sales desk|500000|',
			'CU-2|Green Basket|Tiruppur|Customer|Office|100000|',
			'CU-3|Kaveri Foods|Erode|Customer|Office|250000|',
			'CU-4|Sunrise Farms|Salem|Dealer|Buyer|500000|'
		]
	),
	rates: register(
		5,
		'Daily rates',
		'RT',
		'Product:' + products + '|Date:date|Rate ₹:positive|Unit:kg,pcs,t|Market',
		[
			'RT-1|Live broilers|2026-12-31|125|kg|Coimbatore',
			'RT-2|Table eggs|2026-12-31|6.25|pcs|Tiruppur'
		]
	),
	returns: register(
		5,
		'Sales returns',
		'SR',
		'Order:@orders|Date:date|Returned quantity:positive|Reason'
	),
	shipments: register(
		6,
		'Shipments',
		'TR',
		'Direction:Import,Export|Partner:@partners|Contract|Product|Container|Origin|Destination|ETA:date|Currency:USD,EUR,INR,AED,GBP,OMR|Contract value:positive|INR per unit:positive|Freight ₹:money|Other costs ₹:money|Status:Scheduled,In transit,Customs,Delivered',
		[
			'TR-1|Export|IP-1|EX-110|Table eggs|CT-901|Chennai|Muscat|2027-01-08|USD|5600|84|45000|345000|In transit',
			'TR-2|Import|IP-2|IM-108|Maize|CT-834|Dubai|Chennai|2027-01-03|AED|18400|23|30000|24000|Customs'
		]
	),
	partners: register(
		6,
		'Trade partners',
		'IP',
		'Name|Country|Type:Supplier,Customer|Contact|Registration?',
		[
			'IP-1|Oasis Markets|Oman|Customer|Purchasing desk|',
			'IP-2|Gulf Grain|UAE|Supplier|Trade desk|'
		]
	),
	customs: register(
		6,
		'Customs documents',
		'DC',
		'Shipment:@shipments|Document|Reference|Expiry:date|Status:Pending,Filed,Cleared',
		['DC-1|TR-2|Packing declaration|PD-18|2027-01-05|Filed']
	),
	stock: register(
		7,
		'Stock lots',
		'ST',
		'Item|Warehouse|Category:Feed,Raw material,Eggs,Chicks,Medicine,Vaccine,Packaging,Equipment,Other|Lot|Opening:money|Unit:kg,pcs,t,L|Reorder at:money|Expiry?:date',
		[
			'ST-1|Starter feed|Palladam|Feed|S-10|1200|kg|2000|2027-02-11',
			'ST-2|Finisher feed|Palladam|Feed|FM-1|28400|kg|8000|2027-02-19',
			'ST-3|Table eggs|Namakkal|Eggs|LY-118|32800|pcs|3000|2027-01-18',
			'ST-4|Chicks|Namakkal|Chicks|HT-203|4940|pcs|1000|',
			'ST-5|Maize|Palladam|Raw material|M-12|20000|kg|5000|',
			'ST-6|Hatching eggs|Namakkal|Eggs|E-391|12000|pcs|2000|2027-01-18'
		]
	),
	moves: register(
		7,
		'Movements',
		'MV',
		'Stock:@stock|Type:Inward,Outward,Transfer,Count|Quantity:money|Destination?:@stock|Date:date|Department:' +
			departments +
			'|Reference'
	),
	expenses: register(
		8,
		'Expenses',
		'EX',
		'Department:' +
			departments +
			'|Description|Amount ₹:positive|Date:date|Account:Bank,Cash|Invoice?|Tax included ₹:money',
		['EX-1|Administration|Office rent|24000|2026-12-31|Bank|RE-23|0']
	),
	income: register(
		8,
		'Other income',
		'IN',
		'Department:' +
			departments +
			'|Description|Amount ₹:positive|Date:date|Account:Bank,Cash|Reference'
	),
	receipts: register(
		8,
		'Collections',
		'RC',
		'Order:@orders|Amount ₹:positive|Date:date|Account:Bank,Cash|Reference',
		['RC-1|SO-1046|204000|2026-12-31|Cash|C-071']
	),
	payments: register(
		8,
		'Supplier payments',
		'PY',
		'Purchase:@purchases|Amount ₹:positive|Date:date|Account:Bank,Cash|Reference',
		['PY-1|PO-2|96000|2026-12-26|Bank|B-018']
	),
	employees: register(
		9,
		'Employees',
		'EM',
		'Name|Department:' +
			departments +
			'|Role|Location|Shift:Morning,Evening,Night,General|Monthly salary ₹:money|Joined:date|' +
			status,
		[
			'EM-1|Anita Kumar|Hatchery|Supervisor|Namakkal|Morning|32000|2024-06-12|Active',
			'EM-2|Ravi S|Fleet|Driver|Palladam|General|28000|2025-04-01|Active'
		]
	),
	attendance: register(
		9,
		'Attendance',
		'AT',
		'Employee:@employees|Date:date|Shift:Morning,Evening,Night,General|Status:Present,Absent,Leave|Hours:money',
		['AT-1|EM-1|2026-12-31|Morning|Present|8']
	),
	leave: register(
		9,
		'Leave',
		'LV',
		'Employee:@employees|From:date|To:date|Reason|Status:Pending,Approved,Declined'
	),
	advances: register(
		9,
		'Advances',
		'AD',
		'Employee:@employees|Date:date|Amount ₹:positive|Reference'
	),
	payroll: register(
		9,
		'Payroll',
		'PR',
		'Employee:@employees|Date:date|Gross ₹:positive|Advance recovered ₹:money|Deductions ₹:money|Status:Draft,Paid',
		['PR-1|EM-1|2026-12-31|32000|0|0|Paid']
	),
	documents: register(
		9,
		'Staff documents',
		'ED',
		'Employee:@employees|Document|Reference|Expiry?:date|Status:Pending,Verified'
	),
	trips: register(
		10,
		'Dispatch',
		'DS',
		'Order:@orders|Destination|Date:date|Vehicle:@vehicles|Driver:@drivers|Status:Pending,Approved,In transit,Delivered|Fuel L:money|Transport ₹:money|Delivery proof?',
		[
			'DS-1|SO-1048|Coimbatore|2026-12-31|VH-1|DR-1|Pending|0|0|',
			'DS-2|SO-1047|Tiruppur|2026-12-31|VH-2|DR-2|In transit|24|3500|',
			'DS-3|SO-1046|Erode|2026-12-31|VH-1|DR-1|Delivered|32|4800|POD-14'
		]
	),
	vehicles: register(
		10,
		'Vehicles',
		'VH',
		'Registration|Type|Capacity kg:positive|Service due:date|Status:Available,In service,Maintenance',
		[
			'VH-1|TN 37 AB 2031|Truck|5500|2027-03-01|Available',
			'VH-2|TN 39 CA 4120|Van|1500|2027-02-01|In service'
		]
	),
	drivers: register(10, 'Drivers', 'DR', 'Name|Licence|Expiry:date|Contact', [
		'DR-1|Ravi S|DL-01|2027-11-01|Fleet desk',
		'DR-2|Arun K|DL-02|2028-02-12|Fleet desk'
	]),
	maintenance: register(
		10,
		'Maintenance',
		'MT',
		'Vehicle:@vehicles|Date:date|Service|Amount ₹:money|Next due:date'
	),
	users: register(
		11,
		'User accounts',
		'US',
		'Name|Role:' + roles.join(',') + ',Viewer' + '|Branch:@branches|' + status,
		roles.map((role, i) =>
			['US-' + (i + 1), i === 0 ? 'Sanjay E' : 'Demo ' + (i + 1), role, 'BH-1', 'Active'].join('|')
		)
	),
	branches: register(11, 'Branches', 'BH', 'Name|Location|Manager|' + status, [
		'BH-1|Head office|Coimbatore|Sanjay E|Active',
		'BH-2|Hatchery|Namakkal|Anita Kumar|Active'
	]),
	approvals: register(
		11,
		'Approvals',
		'AP',
		'Department:' +
			departments +
			'|Request|Reference|Requested by|Status:Pending,Approved,Declined|Decision notes?'
	)
};
export const tabs = [
	[],
	[
		'batches',
		'farms',
		'birds',
		'vaccines',
		'treatments',
		'harvest',
		'pickups',
		'settlements',
		'orders'
	],
	['flocks', 'farms', 'eggs', 'treatments', 'hens', 'pickups', 'settlements', 'stock', 'orders'],
	['hatches', 'chicks', 'transfers', 'purchases', 'stock', 'orders'],
	['feed', 'formulas', 'distribution', 'purchases', 'suppliers', 'stock', 'orders'],
	['orders', 'customers', 'rates', 'returns', 'receipts', 'trips'],
	['shipments', 'partners', 'customs'],
	['stock', 'moves', 'purchases', 'suppliers'],
	[
		'expenses',
		'settlements',
		'income',
		'orders',
		'receipts',
		'purchases',
		'payments',
		'feed',
		'payroll'
	],
	['employees', 'attendance', 'leave', 'payroll', 'advances', 'documents'],
	['trips', 'pickups', 'vehicles', 'drivers', 'maintenance'],
	['users', 'assignments', 'branches', 'approvals']
];
export function seed(): Book {
	const db: Book = Object.fromEntries(
		Object.entries(catalog).map(([key, def]) => [key, def.rows.map((row) => ({ ...row }))])
	);
	for (let i = 2; i < 56; i++) {
		const date = new Date(Date.UTC(2026, 11, 31 - i)).toISOString().slice(0, 10);
		db.eggs.push({
			ID: 'EG-' + (i + 1),
			Flock: 'LY-118',
			Date: date,
			'Grade A': String(34000 + Math.round(3400 * Math.sin(i * 2) + Math.max(0, 7000 - 500 * i))),
			'Grade B': '2700',
			Damaged: '200',
			Rejected: '100',
			'Feed kg': '5400',
			Deaths: '0'
		});
	}
	for (const row of [...db.batches, ...db.flocks]) row.Status = 'Active';
	return db;
}
