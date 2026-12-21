import { describeProvider, makeProviderOptions } from '@/providers/test_spec.ts';
import { stubProviderLookups } from '@/providers/test_stubs.ts';
import { afterAll, describe } from '@std/testing/bdd';
import { assertSnapshot } from '@std/testing/snapshot';
import { assertEquals } from 'std/assert/mod.ts';

import FloProvider from './mod.ts';

describe('FLO provider', () => {
	const flo = new FloProvider(makeProviderOptions());
	const lookupStub = stubProviderLookups(flo, { ignoreTrailingSlash: false });

	describeProvider(flo, {
		urls: [{
			description: 'album page',
			url: new URL('https://www.music-flo.com/detail/album/446175128/albumtrack'),
			id: { type: 'album', id: '446175128' },
			isCanonical: true,
		}, {
			description: 'album page without tab',
			url: new URL('https://www.music-flo.com/detail/album/446175128'),
			id: { type: 'album', id: '446175128' },
		}, {
			description: 'album page with details tab',
			url: new URL('https://www.music-flo.com/detail/album/446175128/intro'),
			id: { type: 'album', id: '446175128' },
		}, {
			description: 'mobile album page',
			url: new URL('https://m.music-flo.com/detail/album/446175128'),
			id: { type: 'album', id: '446175128' },
		}, {
			description: 'artist page',
			url: new URL('https://www.music-flo.com/detail/artist/409158025/track'),
			id: { type: 'artist', id: '409158025' },
			isCanonical: true,
		}, {
			description: 'artist page without tab',
			url: new URL('https://www.music-flo.com/detail/artist/409158025'),
			id: { type: 'artist', id: '409158025' },
		}, {
			description: 'artist page with tab and query',
			url: new URL('https://www.music-flo.com/detail/artist/409158025/album?sortType=RECENT&roleType=ALL'),
			id: { type: 'artist', id: '409158025' },
		}, {
			description: 'mobile artist page',
			url: new URL('https://m.music-flo.com/detail/artist/409158025'),
			id: { type: 'artist', id: '409158025' },
		}, {
			description: 'track page',
			url: new URL('https://www.music-flo.com/detail/track/563179999/details'),
			id: { type: 'track', id: '563179999' },
			isCanonical: true,
		}, {
			description: 'track page without tab',
			url: new URL('https://www.music-flo.com/detail/track/563179999'),
			id: { type: 'track', id: '563179999' },
		}, {
			description: 'track page with similar tab',
			url: new URL('https://www.music-flo.com/detail/track/563179999/similar'),
			id: { type: 'track', id: '563179999' },
		}, {
			description: 'mobile track page',
			url: new URL('https://m.music-flo.com/detail/track/563179999'),
			id: { type: 'track', id: '563179999' },
		}, {
			description: 'main page (unsupported)',
			url: new URL('https://www.music-flo.com'),
			id: undefined,
		}],
		invalidIds: ['abc', '123abc'],
		releaseLookup: [{
			description: 'single album',
			release: new URL('https://www.music-flo.com/detail/album/446175128'),
			assert: async (release, ctx) => {
				await assertSnapshot(ctx, release);
				assertEquals(release.types, ['Single']);
				assertEquals(release.media[0].tracklist.map((track) => track.length), [132000, 154000]);
			},
		}, {
			description: 'multi-disc album',
			release: new URL('https://www.music-flo.com/detail/album/404286014'),
			assert: async (release, ctx) => {
				await assertSnapshot(ctx, release);
				assertEquals(release.media.map((medium) => medium.tracklist.length), [9, 9]);
			},
		}, {
			description: 'single marked as regular album',
			release: new URL('https://www.music-flo.com/detail/album/442878411'),
			assert: async (release, ctx) => {
				await assertSnapshot(ctx, release);
				assertEquals(release.types, ['Album']);
				assertEquals(release.info.messages.length, 1);
			},
		}],
	});

	afterAll(() => {
		lookupStub.restore();
	});
});
