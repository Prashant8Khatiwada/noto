import { isIP } from 'node:net';

// Addresses a webhook must never reach: private, loopback, link-local,
// carrier-grade NAT, benchmarking, multicast and reserved ranges.

function privateV4([a, b, c]: number[]) {
	return (
		a === 0 ||
		a === 10 ||
		a === 127 ||
		(a === 100 && b >= 64 && b <= 127) ||
		(a === 169 && b === 254) ||
		(a === 172 && b >= 16 && b <= 31) ||
		(a === 192 && b === 168) ||
		(a === 192 && b === 0 && c === 0) ||
		(a === 198 && (b === 18 || b === 19)) ||
		a >= 224
	);
}

/** The eight groups of an IPv6 address, however it's written. */
function groups(ip: string): number[] {
	const plain = ip.replace(/%.*$/, '').replace(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/, (_, ...p) => {
		const [a, b, c, d] = p.slice(0, 4).map(Number);
		return `${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
	});
	const [head, tail] = plain.split('::');
	const read = (s: string | undefined) => (s ? s.split(':').map((g) => parseInt(g, 16)) : []);
	const [h, t] = [read(head), read(tail)];
	return [...h, ...Array<number>(8 - h.length - t.length).fill(0), ...t];
}

function privateV6(ip: string) {
	const g = groups(ip);
	const v4 = (hi: number, lo: number) => privateV4([hi >> 8, hi & 255, lo >> 8, lo & 255]);
	const zero = (n: number) => g.slice(0, n).every((x) => x === 0);
	// an IPv4 address inside an IPv6 one: judged by that
	if (zero(5) && g[5] === 0xffff) return v4(g[6], g[7]); // ::ffff:a.b.c.d
	if (zero(6)) return true; // ::, ::1 and the old ::a.b.c.d
	if (g[0] === 0x64 && g[1] === 0xff9b) return g[2] !== 0 || v4(g[6], g[7]); // NAT64
	if (g[0] === 0x2002) return v4(g[1], g[2]); // 6to4
	// only 2000::/3 is public; in it, Teredo and the addresses for examples are not
	if (g[0] >> 13 !== 1) return true;
	return g[0] === 0x2001 && (g[1] === 0 || g[1] === 0xdb8);
}

/** True for anything that isn't a public address (including non-addresses). */
export const isPrivateAddress = (ip: string) =>
	isIP(ip) === 4 ? privateV4(ip.split('.').map(Number)) : isIP(ip) === 6 ? privateV6(ip) : true;
