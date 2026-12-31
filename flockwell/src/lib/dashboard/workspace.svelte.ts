import { allowedSections, inScope, permitted, visibleBook } from './permissions.js';
import { cycles, normalise, transitionError, upgrade } from './production.js';
import { catalog, seed, tabs, type Row, type Book } from './catalog.js';
import { validate } from './business.js';
type Entry = { at: string; actor: string; action: string; before?: Row; after?: Row };
const storageKey = 'flockwell-demo-v1';
export function download(name: string, content: string, type: string) {
	const url = URL.createObjectURL(new Blob([content], { type }));
	const a = document.createElement('a');
	a.href = url;
	a.download = name;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function csv(key: string, rows: Row[]) {
	const quote = (s: string) =>
		'"' + (/^[\s]*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"';
	const headers = Object.keys(rows[0]);
	download(
		key + '.csv',
		'\uFEFF' +
			[headers, ...rows.map((r) => headers.map((h) => r[h] || ''))]
				.map((row) => row.map(quote).join(','))
				.join('\r\n'),
		'text/csv;charset=utf-8'
	);
}
export class Workspace {
	private full = $state<Book>(seed());
	user = $state('US-1');
	account = $derived(
		this.full.users.find((r) => r.ID === this.user && r.Status === 'Active') ??
			this.full.users.find((r) => r.Role === 'Managing Director' && r.Status === 'Active')!
	);
	db = $derived(visibleBook(this.full, this.account));
	profiles = $derived(
		this.full.users
			.filter((u) => u.Status === 'Active')
			.map(({ Name, ID, Role }) => ({ Name, ID, Role }))
	);
	sections = $derived(allowedSections(this.account.Role));
	executive = $derived(this.account.Role === 'Managing Director');
	registers(section: number) {
		if (this.account.Role === 'Veterinarian')
			return section === 1 ? ['vaccines', 'treatments'] : section === 2 ? ['treatments'] : [];
		if (this.account.Role === 'Farm Supervisor')
			return section === 1 ? ['birds'] : section === 2 ? ['eggs'] : [];
		if (!this.sections.includes(section)) return [];
		return tabs[section].filter(
			(key) =>
				permitted(this.account.Role, key) &&
				(this.executive ||
					this.account.Role === 'General Manager' ||
					catalog[key].section === section ||
					['farms', 'treatments', 'pickups'].includes(key) ||
					this.canEdit(key) ||
					this.account.Role === 'Accountant' ||
					(this.account.Role === 'Veterinarian' && key === 'treatments'))
		);
	}
	nextID(key: string) {
		const prefix = catalog[key].prefix + '-';
		const all = [...this.full[key].map((r) => r.ID), ...this.log.map((e) => e.before?.ID || '')];
		return (
			prefix +
			(Math.max(
				0,
				...all
					.filter((id) => id.startsWith(prefix))
					.map((id) => Number(id.slice(prefix.length)) || 0)
			) +
				1)
		);
	}

	log = $state<Entry[]>([]);
	admin = $derived(['Managing Director', 'System Administrator'].includes(this.account.Role));
	message = $state('');
	error = $state('');
	ready = $state(false);
	canEdit(key: string) {
		return permitted(this.account.Role, key, true);
	}
	read(text: string, restore = false) {
		try {
			const data = JSON.parse(text) as { db: Book; log: Entry[] };
			upgrade(data.db);
			normalise(data.db);
			const problem = validate(data.db);
			if (
				problem ||
				!Array.isArray(data.log) ||
				data.log.some(
					(e) =>
						typeof e.at !== 'string' || typeof e.action !== 'string' || typeof e.actor !== 'string'
				)
			)
				throw Error('Invalid backup');
			if (restore) {
				if (!this.executive) return;
				data.log.unshift({
					at: new Date().toISOString(),
					actor: this.account.Name,
					action: 'Restored demo backup'
				});
				localStorage.setItem(storageKey, JSON.stringify(data));
				this.message = 'Backup restored';
			}
			this.full = data.db;
			this.log = data.log;
			this.error = '';
		} catch {
			this.error = 'Could not read the demo data. Restore a valid Flockwell backup.';
		}
	}
	load() {
		try {
			const stored = localStorage.getItem(storageKey);
			if (stored) this.read(stored);
		} catch {
			this.error = 'Browser storage is unavailable.';
		}
		this.ready = true;
	}
	save(key: string, record: Row, remove = false) {
		if (
			key === 'users' &&
			record.ID === this.account.ID &&
			(remove || record.Status !== 'Active' || record.Role !== this.account.Role)
		)
			return 'Switch to another authorized account before changing your current access.';
		if (!this.canEdit(key) || (remove && !this.admin)) return 'Permission denied.';
		const before = this.full[key].find((r) => r.ID === record.ID);
		if (before && !inScope(this.full, this.account, key, before))
			return 'Record outside your assigned scope.';
		const ownFarm = key === 'farms' && !before && this.account.Role === 'Farm Manager';
		if (!ownFarm && !inScope(this.full, this.account, key, record))
			return 'Choose a record within your assigned scope.';
		if (!remove) {
			const warning = transitionError(this.full, key, record, before);
			if (warning) return warning;
		}
		const rows = before ? this.full[key].filter((r) => r.ID !== record.ID) : this.full[key].slice();
		if (!remove) rows.splice(before ? this.full[key].indexOf(before) : 0, 0, record);
		const db: Book = {
			...this.full,
			batches: [...this.full.batches],
			flocks: [...this.full.flocks],
			[key]: rows
		};
		if (ownFarm)
			db.assignments = [
				{ ID: this.nextID('assignments'), Farm: record.ID, User: this.account.ID },
				...db.assignments
			];
		normalise(db);
		if (!remove && ['batches', 'flocks'].includes(key) && !before)
			db.farms = db.farms.map((f) => (f.ID === record.Farm ? { ...f, 'Next placement': '' } : f));
		if (!remove && ['harvest', 'hens'].includes(key)) {
			const id = record.Batch || record.Flock;
			if (cycles(db).find((c) => c.ID === id)?.Status === 'Closed')
				db.pickups = db.pickups.map((t) =>
					t.Cycle === id && t.Status === 'Assigned' ? { ...t, Status: 'Completed' } : t
				);
		}
		const error = validate(db);
		if (error) return error;
		const action =
			(remove ? 'Deleted' : before ? 'Updated' : 'Added') +
			' ' +
			record.ID +
			' · ' +
			catalog[key].title;
		const log = [
			{
				actor: this.account.Name,
				action,
				at: new Date().toISOString(),
				before,
				after: remove ? undefined : record
			},
			...this.log
		];
		try {
			localStorage.setItem(storageKey, JSON.stringify({ db, log }));
		} catch {
			return 'Could not save. Check available browser storage.';
		}
		this.full = db;
		this.log = log;
		this.message = action;
		return '';
	}
}
