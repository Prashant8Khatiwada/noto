import { expect, it } from 'vitest';
import { forged } from './csrf.js';

const at = (path: string, headers: Record<string, string> = {}, method = 'POST') => {
	const url = new URL(path, 'https://sketchroad.example');
	return forged(new Request(url, { method, headers }), url);
};
const form = { 'content-type': 'application/x-www-form-urlencoded' };

it('refuses forms from elsewhere', () => {
	expect(at('/login', { ...form, origin: 'https://sketchroad.example' })).toBe(false);
	expect(at('/login', { ...form, origin: 'https://evil.example' })).toBe(true);
	expect(at('/login', form)).toBe(true);
	expect(at('/login')).toBe(true);
	expect(at('/login', { 'content-type': 'Text/Plain; charset=x', origin: 'null' })).toBe(true);
	expect(at('/oauth/authorize', { ...form, origin: 'https://evil.example' })).toBe(true);
	expect(at('/account', { origin: 'https://evil.example' }, 'DELETE')).toBe(true);
	expect(at('/login', {}, 'GET')).toBe(false);
});

it('lets servers in where cookies are never read', () => {
	expect(at('/oauth/token', form)).toBe(false);
	expect(at('/cron/digest')).toBe(false);
	expect(at('/api/v1/items')).toBe(false);
	expect(at('/mcp')).toBe(false);
	expect(at('/mcp/../account', form)).toBe(true);
	expect(at('/oauth/token/x', form)).toBe(true);
});
