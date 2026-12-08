import { ProviderIcon } from './ProviderIcon.tsx';

import { formatTimestampAsISOString } from '@/harmonizer/timestamp.ts';
import type { ProviderInfo } from '@/harmonizer/types.ts';

export function ProviderList({ providers }: { providers: ProviderInfo[] }) {
	return (
		<ul class='provider-list'>
			{providers.map((provider) => (
				<li data-provider={provider.name}>
					<ProviderIcon providerName={provider.name} size={20} stroke={1.5} />
					{provider.name}: <a class='provider-id' href={provider.url}>{provider.id}</a>
					{provider.apiUrl && <a class='label ml-2' href={provider.apiUrl}>API</a>}
					{provider.cacheTime && (
						<span class='label ml-2'>Cached: {formatTimestampAsISOString(provider.cacheTime)}</span>
					)}
					{provider.processingTime && <span class='label ml-2'>{provider.processingTime.toFixed(0)} ms</span>}
					{provider.name === 'Discogs' && (
						// Required by the Discogs API Terms of Use: "Data provided by Discogs." with a (followed) link
						// to the discogs.com page that includes the data.
						// https://support.discogs.com/hc/en-us/articles/360009334593-API-Terms-of-Use
						<span class='ml-2'>
							<a href={provider.url}>Data provided by Discogs.</a>
						</span>
					)}
				</li>
			))}
		</ul>
	);
}
