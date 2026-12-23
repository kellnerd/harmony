import { assertEquals } from 'std/assert/assert_equals.ts';
import { createCoverArtSeedLink } from './seeding.ts';

Deno.test('seed cover art using the direct image URL', () => {
	const releaseUrl = new URL('https://musicbrainz.org/release/d61335c6-d360-478e-a1a4-36977f6b49b1');
	const origin = new URL('https://harmony.example/release?tidal=58940115&ts=1234567890');
	const artwork = {
		url: 'https://resources.tidal.com/images/cover/origin.jpg?foo=1&bar=2',
		thumbUrl: 'https://resources.tidal.com/images/cover/320x320.jpg',
	};
	const url = createCoverArtSeedLink(releaseUrl, { ...artwork, types: ['front', 'back', 'track'] }, origin);

	assertEquals(url.origin + url.pathname, releaseUrl.href + '/add-cover-art');
	assertEquals(url.searchParams.get('x_seed.image.0.url'), artwork.url);
	assertEquals(url.searchParams.get('x_seed.image.0.types'), '[1,2,7]');
	assertEquals(url.searchParams.get('x_seed.origin'), origin.href);
	assertEquals(createCoverArtSeedLink(releaseUrl, artwork, origin).searchParams.get('x_seed.image.0.types'), '[]');
});
