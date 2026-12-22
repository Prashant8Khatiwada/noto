import { isIP } from 'node:net';

// Addresses a webhook must never reach: private, loopback, link-local,
// carrier-grade NAT, benchmarking, multicast and reserved ranges.

function privateV4(ip: string) {
	const [a, b] = ip.split('.').map(Number);
	return (
		a === 0 ||
		a === 10 ||
		a === 127 ||
		(a === 100 && b >= 64 && b <= 127) ||
		(a === 169 && b === 254) ||
		(a === 172 && b >= 16 && b <= 31) ||
		(a === 192 && b === 168) ||
		(a === 198 && (b === 18 || b === 19)) ||
		a >= 224
	);
}

function privateV6(ip: string) {
	const v = ip.toLowerCase();
	if (v === '::' || v === '::1') return true;
	const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v);
	if (mapped) return privateV4(mapped[1]);
	return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(v);
}

/** True for anything that isn't a public address (including non-addresses). */
export const isPrivateAddress = (ip: string) =>
	isIP(ip) === 4 ? privateV4(ip) : isIP(ip) === 6 ? privateV6(ip) : true;
