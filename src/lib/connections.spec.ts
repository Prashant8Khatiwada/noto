import { expect, it } from 'vitest';
import { LOCAL_APP, appAt, readScopes, sameRedirect } from './connections.js';

it('only goes back to ChatGPT, Claude or this computer', () => {
	expect(appAt('https://claude.ai/api/mcp/auth_callback')).toBe('Claude');
	expect(appAt('https://claude.com/api/mcp/auth_callback')).toBe('Claude');
	expect(appAt('https://chatgpt.com/connector_platform_oauth_redirect')).toBe('ChatGPT');
	expect(appAt('https://chatgpt.com/connector/oauth/aB3-_x')).toBe('ChatGPT');
	expect(appAt('http://localhost:54321/callback')).toBe(LOCAL_APP);
	for (const bad of [
		'https://evil.example/api/mcp/auth_callback',
		'https://claude.ai.evil.example/api/mcp/auth_callback',
		'https://claude.ai/api/mcp/auth_callback?next=https://evil.example',
		'https://claude.ai/api/mcp/auth_callback#x',
		'https://claude.ai/redirect',
		'http://claude.ai/api/mcp/auth_callback',
		'https://chatgpt.com/connector/oauth/../../share',
		'http://localhost@evil.example/callback',
		'http://localhost.evil.example/callback',
		'http://localhost:80@evil.example/',
		'javascript:alert(1)',
		''
	])
		expect(appAt(bad), bad).toBeNull();
});

it('lets only a program on this computer change its port', () => {
	expect(sameRedirect('http://localhost/callback', 'http://localhost:4000/callback')).toBe(true);
	expect(sameRedirect('http://localhost:1/callback', 'http://localhost:4000/callback')).toBe(true);
	expect(sameRedirect('http://localhost:1/callback', 'http://localhost:1/other')).toBe(false);
	expect(sameRedirect('http://localhost:1/callback', 'http://127.0.0.1:1/callback')).toBe(false);
	const claude = 'https://claude.ai/api/mcp/auth_callback';
	expect(sameRedirect(claude, claude)).toBe(true);
	expect(sameRedirect(claude, 'https://claude.com/api/mcp/auth_callback')).toBe(false);
});

it('reads what is asked for', () => {
	expect(readScopes('read')).toEqual(['read']);
	expect(readScopes('write offline_access read')).toEqual(['read', 'write']);
	expect(readScopes('')).toEqual(['read', 'write']);
});
