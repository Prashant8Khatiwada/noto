import { describe, expect, it } from 'vitest';
import { isPrivateAddress } from './ip.js';

describe('isPrivateAddress', () => {
	it('refuses private, loopback, link-local and metadata addresses', () => {
		for (const ip of [
			'127.0.0.1',
			'10.1.2.3',
			'172.16.0.1',
			'172.31.255.255',
			'192.168.1.1',
			'169.254.169.254',
			'100.64.0.1',
			'0.0.0.0',
			'224.0.0.1',
			'::1',
			'::',
			'fd00::1',
			'fe80::1',
			'::ffff:127.0.0.1',
			'not-an-ip'
		])
			expect(isPrivateAddress(ip), ip).toBe(true);
	});
	it('allows public addresses', () => {
		for (const ip of ['8.8.8.8', '1.1.1.1', '172.32.0.1', '2606:4700::1111', '::ffff:8.8.8.8'])
			expect(isPrivateAddress(ip), ip).toBe(false);
	});
});

describe('IPv6 in disguise', () => {
	it.each([
		'::ffff:7f00:1',
		'::ffff:127.0.0.1',
		'::ffff:a9fe:a9fe',
		'0:0:0:0:0:ffff:c0a8:1',
		'::7f00:1',
		'64:ff9b::7f00:1',
		'64:ff9b:1::1',
		'2002:7f00:1::',
		'2001:db8::1',
		'fec0::1',
		'100::1',
		'fe80::1%en0'
	])('%s is not public', (ip) => expect(isPrivateAddress(ip)).toBe(true));
	it.each(['2606:4700::1111', '::ffff:8.8.8.8', '64:ff9b::808:808', '2a00:1450:4001::1'])(
		'%s is public',
		(ip) => expect(isPrivateAddress(ip)).toBe(false)
	);
});
