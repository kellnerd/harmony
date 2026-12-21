import { type ApiQueryOptions, type CacheEntry, MetadataApiProvider, ReleaseApiLookup } from '@/providers/base.ts';
import { DurationPrecision, FeatureQuality, type FeatureQualityMap } from '@/providers/features.ts';
import type { ProviderCategory } from '@/providers/categories.ts';
import { parseCompactDate, type PartialDate } from '@/utils/date.ts';
import { ProviderError } from '@/utils/errors.ts';
import { parseDuration } from '@/utils/time.ts';
import type {
	ArtistCreditName,
	Artwork,
	EntityId,
	HarmonyMedium,
	HarmonyRelease,
	HarmonyTrack,
	LinkType,
	ReleaseGroupType,
} from '@/harmonizer/types.ts';
import type { FloAlbum, FloArtist, FloResponse, FloTrack, FloTrackList } from './api_types.ts';

const API_BASE = 'https://www.music-flo.com/api/meta/v1/';

const defaultTabs: Record<string, string> = {
	album: 'albumtrack',
	artist: 'track',
	track: 'details',
};

export default class FloProvider extends MetadataApiProvider {
	readonly name = 'FLO';

	readonly supportedUrls = new URLPattern({
		hostname: '{(www|m).}?music-flo.com',
		pathname: String.raw`/detail/:type(album|track|artist)/:id(\d+){/:tab}?`,
	});

	override readonly categories = new Set<ProviderCategory>(['digital']);

	override readonly features: FeatureQualityMap = {
		'cover size': 3000,
		'duration precision': DurationPrecision.SECONDS,
		'GTIN lookup': FeatureQuality.MISSING,
		'MBID resolving': FeatureQuality.PRESENT,
		'release label': FeatureQuality.PRESENT,
	};

	readonly entityTypeMap = {
		artist: 'artist',
		release: 'album',
		recording: 'track',
	};

	override readonly availableRegions = new Set(['KR']);

	readonly releaseLookup = FloReleaseLookup;

	override readonly launchDate: PartialDate = {
		year: 2018,
		month: 12,
	};

	constructUrl(entity: EntityId): URL {
		const tab = defaultTabs[entity.type];
		const path = tab ? `${entity.id}/${tab}` : entity.id;
		return new URL(`https://www.music-flo.com/detail/${entity.type}/${path}`);
	}

	override getLinkTypesForEntity(): LinkType[] {
		return ['paid streaming'];
	}

	query<Data>(apiUrl: URL, options?: ApiQueryOptions): Promise<CacheEntry<Data>> {
		return this.fetchJSON<Data>(apiUrl, {
			policy: { maxTimestamp: options?.snapshotMaxTimestamp },
		});
	}
}

export class FloReleaseLookup extends ReleaseApiLookup<FloProvider, FloRawRelease> {
	constructReleaseApiUrl(): URL {
		return new URL(`album/${this.lookup.value}`, API_BASE);
	}

	protected async getRawRelease(): Promise<FloRawRelease> {
		if (this.lookup.method === 'gtin') {
			throw new ProviderError(this.provider.name, 'GTIN lookups are not supported');
		}

		const albumUrl = this.constructReleaseApiUrl();
		const trackListUrl = new URL(`album/${this.lookup.value}/track`, API_BASE);

		const [album, trackList] = await Promise.all([
			this.queryData<FloAlbum>(albumUrl),
			this.queryData<FloTrackList>(trackListUrl),
		]);

		return { album, tracks: trackList.list };
	}

	private async queryData<Data>(apiUrl: URL): Promise<Data> {
		const { content, timestamp } = await this.provider.query<FloResponse<Data>>(apiUrl, {
			snapshotMaxTimestamp: this.options.snapshotMaxTimestamp,
		});
		if (!content.data) {
			throw new ProviderError(this.provider.name, `API returned no data: ${content.message}`);
		}
		this.updateCacheTime(timestamp);
		return content.data;
	}

	protected convertRawRelease({ album, tracks }: FloRawRelease): HarmonyRelease {
		this.entity = { type: 'album', id: String(album.id) };

		// some singles are classified as regular albums by flo
		if (album.albumType === 'RL' && tracks.length <= 3) {
			this.addMessage('FLO classifies this as a regular album, please check the release group type', 'warning');
		}

		const isStreamable = tracks.some((track) => track.svcStreamingYn === 'Y');

		return {
			title: album.title,
			artists: album.artistList.map((artist) => this.convertRawArtist(artist)),
			releaseDate: this.convertReleaseDate(parseCompactDate(album.releaseYmd)),
			// the distributor (`agencyNm`) is not a label and is skipped on purpose
			labels: album.albumLabelList?.map((label) => ({ name: label.labelNm })) ?? [],
			copyright: [album.pline, album.cline].filter(Boolean).join('\n') || undefined,
			images: this.extractImages(album),
			types: mapReleaseType(album.albumType),
			availableIn: ['KR'],
			status: 'Official',
			packaging: 'None',
			media: this.buildMedia(tracks),
			externalLinks: [{
				url: this.provider.constructUrl(this.entity).toString(),
				types: isStreamable ? this.provider.getLinkTypesForEntity() : [],
			}],
			info: this.generateReleaseInfo(),
		};
	}

	private convertRawArtist(artist: FloArtist): ArtistCreditName {
		return {
			name: artist.name,
			creditedName: artist.name,
			externalIds: this.provider.makeExternalIds({ type: 'artist', id: String(artist.id) }),
		};
	}

	private extractImages(album: FloAlbum): Artwork[] {
		const largest = album.imgList.toSorted((a, b) => b.size - a.size)[0];
		if (!largest) return [];

		// dropping the query (which contains the resize parameters) yields the original image
		const originalUrl = new URL(largest.url);
		originalUrl.search = '';

		return [{
			url: originalUrl.href,
			thumbUrl: album.imgList.find((image) => image.size === 500)?.url ?? largest.url,
			types: ['front'],
		}];
	}

	private buildMedia(tracks: FloTrack[]): HarmonyMedium[] {
		const media = new Map<number, HarmonyMedium>();
		for (const track of tracks) {
			const number = Number(track.diskId);
			const medium = media.get(number) ?? { number, format: 'Digital Media', tracklist: [] };
			medium.tracklist.push(this.convertRawTrack(track));
			media.set(number, medium);
		}
		return [...media.values()].sort((a, b) => a.number! - b.number!);
	}

	private convertRawTrack(track: FloTrack): HarmonyTrack {
		return {
			title: track.name,
			artists: track.artistList.map((artist) => this.convertRawArtist(artist)),
			number: Number(track.trackNo),
			length: track.playTime ? parseDuration(track.playTime) * 1000 : undefined,
			recording: {
				externalIds: this.provider.makeExternalIds({ type: 'track', id: String(track.id) }),
			},
		};
	}
}

interface FloRawRelease {
	album: FloAlbum;
	tracks: FloTrack[];
}

const releaseTypes: Record<string, ReleaseGroupType> = {
	SL: 'Single',
	RL: 'Album',
	EP: 'EP',
	OS: 'Soundtrack',
};

function mapReleaseType(albumType: string): ReleaseGroupType[] | undefined {
	const type = releaseTypes[albumType];
	return type ? [type] : undefined;
}
