import { CombinedReleaseLookup } from './lookup.ts';
import { extractReleaseLookupState } from '@/server/state.ts';
import { isValidGTIN } from '@/utils/gtin.ts';

import { describe, it } from '@std/testing/bdd';
import { assertEquals } from 'std/assert/assert_equals.ts';
import { assertThrows } from 'std/assert/assert_throws.ts';

describe('GTIN lookups', () => {
	it('accepts an invalid checksum with a warning', () => {
		const gtin = '505519950563';
		const state = extractReleaseLookupState(new URL(`https://example.com/release?gtin=${gtin}`));
		assertEquals(state.gtin, gtin);
		assertEquals(isValidGTIN(gtin), false);

		const lookup = new CombinedReleaseLookup({}, { providers: new Set() });
		assertEquals(lookup.queueLookupsByGTIN(gtin), true);
		assertEquals(lookup.messages, [{ type: 'warning', text: `Checksum of GTIN '${gtin}' is invalid` }]);
	});

	it('accepts a valid GTIN without a warning', () => {
		const lookup = new CombinedReleaseLookup({}, { providers: new Set() });
		assertEquals(lookup.queueLookupsByGTIN('731453463127'), true);
		assertEquals(lookup.messages, []);
	});

	for (const gtin of ['1234', 'A0123456789B']) {
		it(`rejects malformed GTIN '${gtin}'`, () => {
			assertThrows(() => extractReleaseLookupState(new URL(`https://example.com/release?gtin=${gtin}`)), TypeError);
			const lookup = new CombinedReleaseLookup({}, { providers: new Set() });
			assertEquals(lookup.queueLookupsByGTIN(gtin), false);
			assertEquals(lookup.messages[0].type, 'error');
		});
	}
});
