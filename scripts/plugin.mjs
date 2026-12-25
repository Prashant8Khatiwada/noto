 
// Makes the plugins for Claude and for ChatGPT, for the address Sketchroad is online at:
//   node scripts/plugin.mjs https://sketchroad.example.com
// They come out as folders and as ZIPs in plugins/out/. See docs/connect.md.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const site = process.argv[2] ?? '';
if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(site)) {
	console.error('Give the address it is online at: node scripts/plugin.mjs https://…');
	process.exit(1);
}
const root = fileURLToPath(new URL('..', import.meta.url));
const src = `${root}plugins/sketchroad`;
const out = `${root}plugins/out`;
const version = '1.0.0';
const description =
	'Turn a plan from your chat into a roadmap you can walk in Sketchroad, and ask what comes next.';
const author = { name: 'Sketchroad', url: site };

rmSync(out, { recursive: true, force: true });
/** @param {string} kind @param {Record<string, unknown>} files */
function make(kind, files) {
	const dir = `${out}/${kind}/sketchroad`;
	cpSync(src, dir, { recursive: true });
	for (const [name, content] of Object.entries(files)) {
		mkdirSync(`${dir}/${name}`.replace(/\/[^/]+$/, ''), { recursive: true });
		writeFileSync(`${dir}/${name}`, JSON.stringify(content, null, 2) + '\n');
	}
	return dir;
}
/** The files themselves at the top of the ZIP. @param {string} dir @param {string} zip */
const pack = (dir, zip) => execFileSync('zip', ['-qrX', `${out}/${zip}`, '.'], { cwd: dir });

const claude = make('claude', {
	'.claude-plugin/plugin.json': {
		name: 'sketchroad',
		displayName: 'Sketchroad',
		version,
		description,
		author,
		homepage: site
	},
	'.mcp.json': { mcpServers: { sketchroad: { type: 'http', url: `${site}/mcp` } } }
});
cpSync(`${root}static/icon-512.png`, `${claude}/.claude-plugin/icon.png`);
pack(claude, 'sketchroad-claude.zip');

const chatgpt = make('chatgpt', {
	'plugin.json': {
		$schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json',
		name: 'sketchroad',
		version,
		description,
		author,
		homepage: site,
		keywords: ['roadmap', 'planning', 'to-do'],
		extensions: {
			'com.openai': {
				interface: {
					displayName: 'Sketchroad',
					shortDescription: 'Your plans, drawn as roads',
					longDescription: description,
					developerName: 'Sketchroad',
					category: 'Productivity',
					capabilities: ['Save roadmaps', 'Save to-dos and notes', 'See what’s next'],
					websiteURL: site,
					defaultPrompt: [
						'Save this plan to Sketchroad as a roadmap.',
						'What’s next on my roads?',
						'Put the open questions from this chat in Sketchroad.'
					],
					brandColor: '#1f66e5',
					composerIcon: './assets/icon.png',
					logo: './assets/logo.png'
				}
			}
		}
	},
	'mcp.json': {
		$schema: 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json',
		mcpServers: {
			sketchroad: {
				type: 'streamable-http',
				url: `${site}/mcp`,
				extensions: {
					'com.openai': {
						auth: {
							type: 'oauth',
							authorizationUrl: `${site}/oauth/authorize`,
							tokenUrl: `${site}/oauth/token`,
							registrationUrl: `${site}/oauth/register`,
							client: { mode: 'dcr' },
							defaultScopes: ['read', 'write']
						}
					}
				}
			}
		}
	}
});
mkdirSync(`${chatgpt}/assets`);
cpSync(`${root}static/icon-192.png`, `${chatgpt}/assets/icon.png`);
cpSync(`${root}static/icon-512.png`, `${chatgpt}/assets/logo.png`);
pack(chatgpt, 'sketchroad-chatgpt.zip');
console.log(`Made for ${site}:\n  ${out}/sketchroad-claude.zip\n  ${out}/sketchroad-chatgpt.zip`);
