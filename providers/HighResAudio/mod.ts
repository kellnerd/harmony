import type { EntityId, HarmonyRelease, HarmonyTrack, LinkType } from '@/harmonizer/types.ts';
import { type CacheEntry, MetadataProvider, ReleaseLookup } from '@/providers/base.ts';
import type { ProviderCategory } from '@/providers/categories.ts';
import { DurationPrecision, FeatureQuality, FeatureQualityMap } from '@/providers/features.ts';
import type { PartialDate } from '@/utils/date.ts';
import { ProviderError, ResponseError } from '@/utils/errors.ts';
import { isValidGTIN } from '@/utils/gtin.ts';
import { parseDuration } from '@/utils/time.ts';
import { DOMParser } from '@b-fuze/deno-dom';

type AlbumPage = Omit<HarmonyRelease, 'info' | 'releaseDate'> & { releaseDate?: PartialDate };

export default class HighResAudioProvider extends MetadataProvider {
	readonly name = 'HIGHRESAUDIO';

	readonly supportedUrls = new URLPattern({
		hostname: '{www.}?highresaudio.com',
		pathname: '/:language(en|de)/:type(album|artist|label)/view/:id([a-z0-9-]+){/:title}?{/}?',
	});

	override readonly categories = new Set<ProviderCategory>(['digital']);

	override readonly features: FeatureQualityMap = {
		'duration precision': DurationPrecision.SECONDS,
		'GTIN lookup': FeatureQuality.MISSING,
		'MBID resolving': FeatureQuality.PRESENT,
	};

	readonly entityTypeMap = {
		release: 'album',
		artist: 'artist',
		label: 'label',
	};

	override readonly launchDate: PartialDate = { year: 2010 };

	readonly releaseLookup = HighResAudioReleaseLookup;

	constructUrl(entity: EntityId): URL {
		return new URL(`https://www.highresaudio.com/en/${entity.type}/view/${entity.id}`);
	}

	override getLinkTypesForEntity(_entity: EntityId): LinkType[] {
		return ['paid download'];
	}

	scrapeAlbum(html: string, webUrl: URL): AlbumPage {
		const doc = new DOMParser().parseFromString(html, 'text/html');
		if (!doc) {
			throw new ResponseError(this.name, 'Failed to parse HTML', webUrl);
		}
		const meta = (property: string) => doc.querySelector(`meta[property="${property}"]`)?.getAttribute('content');
		const title = meta('og:title');
		const artists = Array.from(doc.querySelectorAll('#h1-album-title .artist a'), (artist) => ({
			name: artist.textContent.trim(),
			externalIds: this.makeExternalIdsFromUrl(artist.getAttribute('href')!, { baseUrl: webUrl }),
		}));
		const tracklist: HarmonyTrack[] = Array.from(
			doc.querySelectorAll('#ul_hratrackplayer li.pltrack'),
			(track) => {
				const duration = track.querySelector('.time')?.textContent.trim();
				return {
					number: Number(track.getAttribute('data-nr')),
					title: track.querySelector('.title')?.textContent.trim() ?? '',
					length: duration ? parseDuration(duration) * 1000 : undefined,
				};
			},
		);
		if (!title || !artists.length || !tracklist.length || tracklist.some((track) => !track.title)) {
			throw new ResponseError(this.name, 'Failed to extract album metadata', webUrl);
		}

		const albumInfo = doc.querySelector('#album-col-info');
		const releaseDateText = Array.from(albumInfo?.querySelectorAll('p') ?? [])
			.find((paragraph) => paragraph.querySelector('strong')?.textContent === 'HRA-Release:')?.textContent;
		const date = releaseDateText?.match(/(\d{2})\.(\d{2})\.(\d{4})/);
		const releaseDate = date ? { day: Number(date[1]), month: Number(date[2]), year: Number(date[3]) } : undefined;
		const gtin = meta('og:upc');
		const cover = meta('og:image');
		const labels = Array.from(albumInfo?.querySelectorAll('a[href*="/label/view/"]') ?? [], (label) => ({
			name: label.textContent.trim(),
			externalIds: this.makeExternalIdsFromUrl(label.getAttribute('href')!, { baseUrl: webUrl }),
		}));

		return {
			title,
			artists,
			labels: labels.length ? labels : undefined,
			gtin: gtin && isValidGTIN(gtin) ? gtin : undefined,
			releaseDate,
			media: [{ format: 'Digital Media', tracklist }],
			status: 'Official',
			packaging: 'None',
			externalLinks: [{ url: webUrl.href, types: ['paid download'] }],
			images: cover ? [{ url: cover, types: ['front'] }] : undefined,
		};
	}

	fetchAlbum(webUrl: URL, maxTimestamp?: number): Promise<CacheEntry<AlbumPage>> {
		return this.fetchJSON<AlbumPage>(webUrl, {
			policy: { maxTimestamp },
			responseMutator: async (response) => {
				const album = this.scrapeAlbum(await response.text(), webUrl);
				return new Response(JSON.stringify(album), response);
			},
		});
	}
}

export class HighResAudioReleaseLookup extends ReleaseLookup<HighResAudioProvider, AlbumPage> {
	constructReleaseApiUrl(): URL | undefined {
		return undefined;
	}

	async getRawRelease(): Promise<AlbumPage> {
		if (this.lookup.method === 'gtin') {
			throw new ProviderError(this.provider.name, 'GTIN lookups are not supported');
		}
		const { content, timestamp } = await this.provider.fetchAlbum(
			this.provider.constructUrl(this.entity!),
			this.options.snapshotMaxTimestamp,
		);
		this.updateCacheTime(timestamp);
		return content;
	}

	convertRawRelease(album: AlbumPage): HarmonyRelease {
		return {
			...album,
			releaseDate: this.convertReleaseDate(album.releaseDate),
			info: this.generateReleaseInfo(),
		};
	}
}
