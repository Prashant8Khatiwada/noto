// Browser notifications while Sketchroad is open in a tab: one nudge a day, at the
// reminder hour, if there's anything for today. The choice lives in this browser.

const KEY = 'noto:notify';
const LAST = 'noto:notified';

type Permission = NotificationPermission | 'unsupported';
export const notify: { enabled: boolean; permission: Permission } = $state({
	enabled: false,
	permission: 'default'
});

export function loadNotify() {
	if (typeof Notification === 'undefined') {
		notify.permission = 'unsupported';
		return;
	}
	notify.permission = Notification.permission;
	notify.enabled = localStorage.getItem(KEY) === '1' && Notification.permission === 'granted';
}

export async function setNotify(on: boolean) {
	if (notify.permission === 'unsupported') return;
	if (on && Notification.permission !== 'granted') {
		notify.permission = await Notification.requestPermission();
		if (notify.permission !== 'granted') return;
	}
	notify.enabled = on;
	localStorage.setItem(KEY, on ? '1' : '0');
}

export const notifiedOn = () => localStorage.getItem(LAST);
export const markNotified = (day: string) => localStorage.setItem(LAST, day);
