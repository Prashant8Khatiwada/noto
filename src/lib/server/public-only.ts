import { lookup } from 'node:dns';
import type { LookupFunction } from 'node:net';
import { dev } from '$app/env';
import { isPrivateAddress } from '#lib/server/ip.js';

/**
 * Looks a host up and lets only public addresses through. Checked here, at the moment of
 * connecting: a name can point somewhere else than when targetProblem() looked.
 */
export const publicOnly: LookupFunction = (host, options, done) =>
	lookup(host, { ...options, all: true }, (e, found) => {
		if (e) return done(e, '');
		if (!dev && found.some((a) => isPrivateAddress(a.address)))
			return done(new Error('That address is on a private network'), '');
		if (options.all) return done(null, found);
		done(null, found[0].address, found[0].family);
	});
