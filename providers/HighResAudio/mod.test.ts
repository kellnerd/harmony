import { describeProvider, makeProviderOptions } from '@/providers/test_spec.ts';
import { stubFetchWithCache } from '@/utils/fetch_stub.ts';
import { afterAll, describe } from '@std/testing/bdd';
import { assertEquals } from 'std/assert/mod.ts';
import HighResAudioProvider from './mod.ts';

describe('HIGHRESAUDIO provider', () => {
	const fetchStub = stubFetchWithCache();
	const provider = new HighResAudioProvider(makeProviderOptions());
	const albumUrl = new URL('https://www.highresaudio.com/en/album/view/ziyvtx');
	const fullAlbumUrl = new URL(`${albumUrl}/blue-mitchell-funktion-junction-remastered`);

	describeProvider(provider, {
		urls: [{
			url: albumUrl,
			id: { type: 'album', id: 'ziyvtx' },
			isCanonical: true,
		}, {
			url: fullAlbumUrl,
			id: { type: 'album', id: 'ziyvtx' },
		}, {
			url: new URL('https://highresaudio.com/de/album/view/ziyvtx/blue-mitchell-funktion-junction-remastered'),
			id: { type: 'album', id: 'ziyvtx' },
		}, {
			url: new URL('https://www.highresaudio.com/en/artist/view/68ac5a60-d095-41cd-a18b-d54e3e73e2fb'),
			id: { type: 'artist', id: '68ac5a60-d095-41cd-a18b-d54e3e73e2fb' },
			isCanonical: true,
		}, {
			url: new URL('https://www.highresaudio.com/en/'),
			id: undefined,
		}],
		invalidIds: ['', 'foo/bar'],
		releaseLookup: [{
			release: fullAlbumUrl,
			assert: (release) => {
				assertEquals(release.title, 'Funktion Junction (Remastered)');
				assertEquals(release.artists[0].name, 'Blue Mitchell');
				assertEquals(release.labels?.[0].name, 'RCA Victor');
				assertEquals(release.gtin, '196874094556');
				assertEquals(release.releaseDate, {
					date: { year: 2026, month: 3, day: 6 },
					quality: 'assumed-valid',
				});
				assertEquals(release.media.length, 1);
				assertEquals(release.media[0].format, 'Digital Media');
				assertEquals(release.media[0].tracklist.length, 7);
				assertEquals(release.media[0].tracklist[0], {
					number: 1,
					title: "I'm In Heaven (Remastered)",
					length: 337000,
				});
				assertEquals(release.externalLinks[0].url, albumUrl.href);
				assertEquals(
					release.images?.[0].url,
					'https://storage.highresaudio.com/2026/03/04/ziyvtx-funktionju-preview-m3.jpg',
				);
			},
		}],
	});

	afterAll(() => fetchStub.restore());
});
