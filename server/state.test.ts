import type { HarmonyRelease } from '@/harmonizer/types.ts';
import { createReleaseSeed } from '@/musicbrainz/seeding.ts';
import { createReleasePermalink } from './permalink.ts';
import { addExternalUrls, extractReleaseLookupState } from './state.ts';
import { describe, it } from '@std/testing/bdd';
import { assertEquals } from 'std/assert/assert_equals.ts';
import { assertThrows } from 'std/assert/assert_throws.ts';

describe('pass-through external URLs', () => {
	const providerUrl = 'https://open.spotify.com/album/6VEJFpGCn7VOVIwqbyXeX6';
	const amazonUrl = 'https://music.amazon.com/albums/B0H8ZHB2GH';
	const beatportUrl = 'https://www.beatport.com/release/example/123';
	const providers = {
		internalNames: new Set(['spotify']),
		filterInternalNamesByCategory: () => [],
	};

	it('preserves additional URLs separately from lookup URLs and seeds them for imports and updates', () => {
		const lookupUrl = new URL('https://harmony.example/release');
		lookupUrl.searchParams.set('url', providerUrl);
		for (const url of [amazonUrl, beatportUrl, providerUrl, amazonUrl, '']) {
			lookupUrl.searchParams.append('external_url', url);
		}
		const state = extractReleaseLookupState(lookupUrl, providers);
		assertEquals(state.urls.map((url) => url.href), [providerUrl]);
		assertEquals(state.externalUrls, [amazonUrl, beatportUrl, providerUrl]);

		const release: HarmonyRelease = {
			title: 'Example release',
			artists: [{ name: 'Example artist' }],
			media: [],
			externalLinks: [{ url: providerUrl, types: ['paid streaming'] }],
			info: {
				providers: [{
					name: 'Spotify',
					internalName: 'spotify',
					id: '6VEJFpGCn7VOVIwqbyXeX6',
					url: providerUrl,
					lookup: { method: 'id', value: '6VEJFpGCn7VOVIwqbyXeX6' },
				}],
				messages: [],
			},
		};
		addExternalUrls(release, state.externalUrls);
		assertEquals(release.externalLinks, [
			{ url: providerUrl, types: ['paid streaming'] },
			{ url: amazonUrl },
			{ url: beatportUrl },
		]);
		const permalink = createReleasePermalink(release.info, lookupUrl);
		assertEquals(extractReleaseLookupState(permalink, providers).externalUrls, state.externalUrls);
		assertEquals(permalink.searchParams.get('spotify'), '6VEJFpGCn7VOVIwqbyXeX6');

		for (const isUpdate of [false, true]) {
			const seed = createReleaseSeed(release, { projectUrl: lookupUrl, isUpdate });
			assertEquals(seed['urls.0.url'], providerUrl);
			assertEquals(String(seed['urls.0.link_type']), '980');
			assertEquals(seed['urls.1.url'], amazonUrl);
			assertEquals(seed['urls.1.link_type'], undefined);
			assertEquals(seed['urls.2.url'], beatportUrl);
			assertEquals(seed['urls.2.link_type'], undefined);
		}
	});

	it('rejects malformed and non-HTTP(S) external URLs', () => {
		const lookupUrl = new URL('https://harmony.example/release');
		for (const url of ['not a URL', 'javascript:alert(1)', 'file:///etc/passwd']) {
			lookupUrl.searchParams.set('external_url', url);
			assertThrows(() => extractReleaseLookupState(lookupUrl, providers));
		}
	});
});
