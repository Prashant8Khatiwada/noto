// Opens Sketchroad's own account and publishes its roadmaps (roads.ts), in the database that
// DATABASE_URL names. Run it again after adding one: what's there already is left alone.
//   pnpm official hello@your-domain
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';

const email = process.argv[2]?.trim().toLowerCase();
if (!email?.includes('@')) {
	console.error('Which email address is it for?  pnpm official hello@your-domain');
	process.exit(1);
}
// the app's own code does the work, so its rules hold here too; with a cache of its own,
// or the pages of a dev server that is running would break
const cacheDir = await mkdtemp(join(tmpdir(), 'sketchroad-official-'));
const vite = await createServer({
	cacheDir,
	server: { middlewareMode: true, ws: false, watch: null },
	optimizeDeps: { noDiscovery: true, include: [] },
	appType: 'custom',
	logLevel: 'error'
});
let code = 0;
try {
	/** @type {Record<string, (email: string) => Promise<void>>} */
	const script = await vite.ssrLoadModule('/scripts/official/publish.ts');
	await script.publishOfficial(email);
} catch (e) {
	console.error(e instanceof Error ? e.message : e);
	code = 1;
}
await vite.close();
await rm(cacheDir, { recursive: true, force: true });
process.exit(code);
