import type { JSX } from 'preact';
import InputWithOverlay from '@/server/components/InputWithOverlay.tsx';
import { SpriteIcon } from '@/server/components/SpriteIcon.tsx';

export function GTINInput(props: JSX.HTMLAttributes<HTMLInputElement>) {
	return (
		<InputWithOverlay
			placeholder='GTIN/EAN/UPC (Barcode)'
			{...props}
			onInput={(event) => event.currentTarget.value = event.currentTarget.value.replaceAll(/\D/g, '')}
		>
			<SpriteIcon name='barcode' />
		</InputWithOverlay>
	);
}
