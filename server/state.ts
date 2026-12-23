import type { ReleaseLookupParameters } from '@/lookup.ts';
import { assertTimestamp } from '@/harmonizer/timestamp.ts';
import type { CountryCode, HarmonyRelease, ProviderNameAndId, ReleaseOptions } from '@/harmonizer/types.ts';
import type { ProviderRegistry } from '@/providers/registry.ts';
import { ensureValidGTIN } from '@/utils/gtin.ts';
import { isNotEmpty } from '@/utils/predicate.ts';
import { assertCountryCode } from '@/utils/regions.ts';
import { getCookies } from 'std/http/cookie.ts';

/** Default regions which will be used for lookups if no regions could be obtained otherwise. */
export const defaultRegions = ['GB', 'US', 'DE', 'JP'];

/**
 * Parses a region string from an HTML form.
 * Also accepts comma-separated regions for convenience.
 */
function parseRegions(region: string): CountryCode[] {
	return region.toUpperCase().split(',').map((code) => code.trim());
}

/**
 * Extracts all release state (parameters and options) from the given lookup URL.
 *
 * Parses and validates all form parameters and permalink parameters.
 */
export function extractReleaseLookupState(
	lookupUrl: URL,
	providers: Pick<ProviderRegistry, 'internalNames' | 'filterInternalNamesByCategory'>,
	headers?: Headers,
): ReleaseLookupParameters & ReleaseOptions & { externalUrls: string[] } {
	const { searchParams } = lookupUrl;
	const cookies = headers ? getCookies(headers) : {};

	const gtin = searchParams.get('gtin')?.trim() ?? undefined;
	if (gtin) {
		ensureValidGTIN(gtin);
	}

	const urls = searchParams.getAll('url').filter(isNotEmpty)
		.map((url) => new URL(url));
	const externalUrls = searchParams.getAll('external_url').filter(isNotEmpty).map((value) => {
		const url = new URL(value);
		if (url.protocol !== 'https:' && url.protocol !== 'http:') {
			throw new Error(`Unsupported external URL protocol: ${url.protocol}`);
		}
		return url.href;
	});

	let regions = searchParams.getAll('region').filter(isNotEmpty)
		.flatMap(parseRegions);
	if (!regions.length) {
		regions = cookies.region ? parseRegions(decodeURIComponent(cookies.region)) : defaultRegions;
	}
	for (const countryCode of regions) {
		assertCountryCode(countryCode);
	}

	const category = searchParams.get('category');
	const requestedProviders = new Set(category ? providers.filterInternalNamesByCategory(category, cookies) : undefined);
	const templateProviders = new Set<string>();

	const providerNames = providers.internalNames;
	const providerIds: ProviderNameAndId[] = [];
	for (let [name, value] of searchParams) {
		if (providerNames.has(name)) {
			requestedProviders.add(name);
			if (value) {
				providerIds.push([name, value]);
			}
		} else if (name.endsWith('!')) {
			// Internal provider names are alphanumeric, the `!` suffix indicates a template provider.
			name = name.slice(0, -1);
			// Only a specific release with an ID (value) is allowed to be used as a template.
			if (value && providerNames.has(name)) {
				// We only accept MusicBrainz releases as templates for now.
				if (name !== 'musicbrainz') {
					continue;
				}
				templateProviders.add(name);
				requestedProviders.add(name);
				providerIds.push([name, value]);
			}
		}
	}

	const ts = searchParams.get('ts');
	let snapshotMaxTimestamp: number | undefined = undefined;
	if (ts) {
		snapshotMaxTimestamp = parseInt(ts);
		assertTimestamp(snapshotMaxTimestamp);
	}

	return {
		providers: requestedProviders,
		regions: new Set(regions),
		gtin,
		urls,
		externalUrls: [...new Set(externalUrls)],
		providerIds,
		snapshotMaxTimestamp,
		templateProviders,
	};
}

/** Adds user-supplied external URLs after the release lookup has finished. */
export function addExternalUrls(release: HarmonyRelease, externalUrls: string[]) {
	if (!externalUrls.length) return;
	release.info.externalUrls = externalUrls;
	for (const url of externalUrls) {
		if (!release.externalLinks.some((link) => link.url === url)) {
			release.externalLinks.push({ url });
		}
	}
}
