import type { Artwork } from '@/harmonizer/types.ts';
import { selectLargestImage } from '@/utils/image.ts';

export function selectTidalArtwork(images: Parameters<typeof selectLargestImage>[0]): Artwork | undefined {
	const artwork = selectLargestImage(images, ['front']);
	if (artwork) {
		artwork.url = artwork.url.replace(/\/\d+x\d+\.jpg$/, '/origin.jpg');
	}
	return artwork;
}
