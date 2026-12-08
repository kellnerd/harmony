import { describe, it } from '@std/testing/bdd';
import { assert, assertEquals, assertStringIncludes } from 'std/assert/mod.ts';
import { checkTitleCapitalization, hasCapitalizedFunctionWord } from './title_case.ts';
import type { HarmonyRelease } from './types.ts';

const spanishWords = new Set(['el', 'la', 'las', 'de', 'del', 'con', 'por', 'y']);

describe('hasCapitalizedFunctionWord', () => {
	it('detects capitalized function words inside a title', () => {
		assertEquals(hasCapitalizedFunctionWord('Solo Con Las Estrellas', spanishWords), true);
		assertEquals(hasCapitalizedFunctionWord('Indios Por La Llanura', spanishWords), true);
	});

	it('accepts titles in sentence case', () => {
		assertEquals(hasCapitalizedFunctionWord('Solo con las estrellas', spanishWords), false);
		assertEquals(hasCapitalizedFunctionWord('Estero de Camaguán', spanishWords), false);
	});

	it('ignores the first word', () => {
		assertEquals(hasCapitalizedFunctionWord('La noche de ronda', spanishWords), false);
	});

	it('returns undefined for titles without function words', () => {
		assertEquals(hasCapitalizedFunctionWord('Sabaneando', spanishWords), undefined);
		assertEquals(hasCapitalizedFunctionWord('Sueño Azul', spanishWords), undefined);
	});

	it('ignores words which start a new (sub)title', () => {
		assertEquals(hasCapitalizedFunctionWord('Concierto: La noche de ronda', spanishWords), false);
		assertEquals(hasCapitalizedFunctionWord('Canción (La versión de la radio)', spanishWords), false);
		assertEquals(hasCapitalizedFunctionWord('Joropo - El regreso del llanero', spanishWords), false);
	});

	it('ignores titles in all caps', () => {
		assertEquals(hasCapitalizedFunctionWord('SOLO CON LAS ESTRELLAS', spanishWords), false);
	});

	it('ignores trailing punctuation', () => {
		assertEquals(hasCapitalizedFunctionWord('Ay, Del, Ay', spanishWords), true);
	});
});

describe('checkTitleCapitalization', () => {
	it('warns about Spanish titles in English title case', () => {
		const release = fakeRelease('spa', 'Nikary', [
			'Solo Con Las Estrellas',
			'Sublime Inspiración',
			'Chipoleando',
			'Terepaima',
			'Sabaneando',
			'Sueño Azul',
			'Sinfonia Del Palmar',
			'Indios Por La Llanura',
			'Estero de Camaguan',
			'Marines',
		]);
		checkTitleCapitalization(release);
		assertEquals(release.info.messages.length, 1);
		const [message] = release.info.messages;
		assertEquals(message.type, 'warning');
		assertStringIncludes(message.text, 'Spanish');
		assertStringIncludes(message.text, 'https://musicbrainz.org/doc/Style/Language/Spanish');
		assertStringIncludes(message.text, '“Solo Con Las Estrellas”');
	});

	it('does not warn about Spanish titles in sentence case', () => {
		const release = fakeRelease('spa', 'Criollísima', [
			'Concierto en la llanura',
			'Que bellas son las flores',
			'El bachaco / Mi coletón / Josefina',
			'Visión porteña',
		]);
		checkTitleCapitalization(release);
		assertEquals(release.info.messages, []);
	});

	it('does not warn if only a minority of titles is capitalized', () => {
		const release = fakeRelease('spa', 'Álbum', [
			'Noche de ronda',
			'Luna de miel',
			'Camino del sur',
			'Niña De Mis Ojos',
		]);
		checkTitleCapitalization(release);
		assertEquals(release.info.messages, []);
	});

	it('ignores languages which use title case', () => {
		const release = fakeRelease('eng', 'Songs Of The Plains', ['Alone With The Stars', 'Dance In The Night']);
		checkTitleCapitalization(release);
		assertEquals(release.info.messages, []);
	});

	it('guesses the language with lower confidence if it is unknown', () => {
		// Real tracklist (from Apple Music) whose language guess is not confident enough to set the release language.
		const release = fakeRelease(undefined, 'Nikary', [
			'Solo Con Las Estrellas',
			'Sublime Inspiración',
			'Chipoleando',
			'Terepaima',
			'Sabaneando',
			'Sueño Azul',
			'Sinfonia Del Palmar',
			'Indios Por La Llanura',
			'Estero de Camaguan',
			'Marines',
		]);
		checkTitleCapitalization(release);
		assertStringIncludes(release.info.messages[0]?.text, 'Spanish');
	});

	it('does not guess the language of releases with very few titles', () => {
		const release = fakeRelease(undefined, 'Solo Con Las Estrellas', ['Indios Por La Llanura']);
		checkTitleCapitalization(release);
		assertEquals(release.info.messages, []);
	});

	it('supports French titles', () => {
		const release = fakeRelease('fra', 'Chansons', ['La Vie En Rose', 'Sous Le Ciel De Paris']);
		checkTitleCapitalization(release);
		assert(release.info.messages[0]?.text.includes('French'));
	});
});

function fakeRelease(language: string | undefined, title: string, trackTitles: string[]): HarmonyRelease {
	return {
		title,
		artists: [],
		externalLinks: [],
		language: language ? { code: language } : undefined,
		media: [{ tracklist: trackTitles.map((title, index) => ({ number: index + 1, title })) }],
		info: { providers: [], messages: [] },
	};
}
