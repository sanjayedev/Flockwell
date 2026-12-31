import { catalog, seed, type Row, type Book } from './catalog.js';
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
	db = $state<Book>(seed());
	log = $state<Entry[]>([]);
	user = $state('US-1');
	account = $derived(
		this.db.users.find((r) => r.ID === this.user && r.Status === 'Active') ??
			this.db.users.find((r) => r.Role === 'Administrator' && r.Status === 'Active')!
	);
	admin = $derived(this.account.Role === 'Administrator');
	message = $state('');
	error = $state('');
	ready = $state(false);
	canEdit(key: string) {
		return this.admin || (this.account.Role === 'Manager' && catalog[key].section !== 11);
	}
	read(text: string, restore = false) {
		try {
			const data = JSON.parse(text) as { db: Book; log: Entry[] };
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
				if (!this.admin) return;
				data.log.unshift({
					at: new Date().toISOString(),
					actor: this.account.Name,
					action: 'Restored demo backup'
				});
				localStorage.setItem(storageKey, JSON.stringify(data));
				this.message = 'Backup restored';
			}
			this.db = data.db;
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
		if (!this.canEdit(key) || (remove && !this.admin)) return 'Permission denied.';
		const before = this.db[key].find((r) => r.ID === record.ID);
		const rows = before ? this.db[key].filter((r) => r.ID !== record.ID) : this.db[key].slice();
		if (!remove) rows.splice(before ? this.db[key].indexOf(before) : 0, 0, record);
		const db = { ...this.db, [key]: rows };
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
		this.db = db;
		this.log = log;
		this.message = action;
		return '';
	}
}
