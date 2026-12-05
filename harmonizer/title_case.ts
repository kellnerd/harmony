import type { HarmonyRelease } from './types.ts';
import lande from 'lande';

/** Capitalization rules for a language which uses sentence case instead of English title case. */
interface SentenceCaseLanguage {
	/** English name of the language. */
	name: string;
	/** URL of the MusicBrainz language-specific style guideline. */
	guideline: string;
	/** Short function words (articles, prepositions, conjunctions) which are written in lower case within a title. */
	lowerCaseWords: Set<string>;
}

/**
 * Languages for which MusicBrainz style guidelines prescribe sentence case.
 *
 * Only unambiguous function words are listed, which should (almost) never be capitalized inside a title.
 */
const sentenceCaseLanguages: Record<string, SentenceCaseLanguage> = {
	spa: {
		name: 'Spanish',
		guideline: 'https://musicbrainz.org/doc/Style/Language/Spanish',
		lowerCaseWords: new Set([
			'el',
			'la',
			'los',
			'las',
			'un',
			'una',
			'unos',
			'unas',
			'de',
			'del',
			'al',
			'a',
			'en',
			'con',
			'por',
			'para',
			'sin',
			'sobre',
			'y',
			'o',
			'que',
		]),
	},
	fra: {
		name: 'French',
		guideline: 'https://musicbrainz.org/doc/Style/Language/French',
		lowerCaseWords: new Set([
			'le',
			'la',
			'les',
			'un',
			'une',
			'des',
			'de',
			'du',
			'au',
			'aux',
			'à',
			'en',
			'dans',
			'sur',
			'pour',
			'par',
			'avec',
			'sans',
			'et',
			'ou',
		]),
	},
	ita: {
		name: 'Italian',
		guideline: 'https://musicbrainz.org/doc/Style/Language/Italian',
		lowerCaseWords: new Set([
			'il',
			'lo',
			'la',
			'gli',
			'le',
			'un',
			'una',
			'di',
			'del',
			'della',
			'dei',
			'delle',
			'a',
			'al',
			'alla',
			'da',
			'in',
			'nel',
			'nella',
			'con',
			'per',
			'su',
			'tra',
			'fra',
			'e',
			'o',
		]),
	},
	por: {
		name: 'Portuguese',
		guideline: 'https://musicbrainz.org/doc/Style/Language/Portuguese',
		lowerCaseWords: new Set([
			'o',
			'a',
			'os',
			'as',
			'um',
			'uma',
			'de',
			'do',
			'da',
			'dos',
			'das',
			'em',
			'no',
			'na',
			'nos',
			'nas',
			'com',
			'por',
			'para',
			'sem',
			'e',
			'ou',
		]),
	},
};

/** Minimum share of titles (with at least one function word) which have to be capitalized in title case. */
const minTitleCaseRatio = 0.5;

/** Minimum confidence of a language guess, if the release language is unknown. */
const minGuessConfidence = 0.5;

/** Maximum number of example titles which are listed in the message. */
const maxExamples = 3;

/**
 * Checks whether the given title capitalizes a function word which should be written in lower case.
 *
 * The first word is ignored because it is always capitalized.
 * Words after sentence-ending punctuation, colons, dashes or opening brackets/quotes are ignored as well,
 * since they start a new (sub)title.
 */
export function hasCapitalizedFunctionWord(title: string, lowerCaseWords: Set<string>): boolean | undefined {
	const words = title.split(/\s+/).filter(Boolean);
	let foundFunctionWord = false;

	for (let index = 1; index < words.length; index++) {
		const previous = words[index - 1];
		// Skip words which start a new (sub)title.
		if (/[.!?:;\-–—/]$/.test(previous)) continue;

		if (/^[(\[{"'«“‘¿¡]/.test(words[index])) continue;

		// Ignore trailing punctuation such as commas.
		const word = words[index].replace(/[\p{P}]+$/u, '');

		const lowerCaseWord = word.toLocaleLowerCase();
		if (!lowerCaseWords.has(lowerCaseWord)) continue;

		foundFunctionWord = true;
		// Function word with an initial capital letter (all caps titles are not considered to be title case).
		if (word !== lowerCaseWord && word !== word.toLocaleUpperCase()) {
			return true;
		}
	}

	// Titles without any (non-initial) function word are inconclusive.
	return foundFunctionWord ? false : undefined;
}

/**
 * Warns if the release and track titles of a release in a language which uses sentence case
 * appear to be capitalized in English title case.
 *
 * Many providers apply English title case to all titles, which does not follow the MusicBrainz
 * style guidelines for these languages and has to be corrected manually.
 * Titles are not changed automatically, because proper nouns can not be detected reliably.
 */
export function checkTitleCapitalization(release: HarmonyRelease): void {
	const allTitles = release.media.flatMap((medium) => medium.tracklist.map((track) => track.title));
	allTitles.push(release.title);

	let languageCode = release.language?.code;
	if (!languageCode && allTitles.length > 2) {
		// The release language is only set for confident guesses, but a less confident guess is good enough
		// for a warning, because the function word heuristic below provides additional evidence.
		const [topLanguage] = lande(allTitles.join('\n'));
		if (topLanguage && topLanguage[1] >= minGuessConfidence) {
			languageCode = topLanguage[0];
		}
	}
	if (!languageCode) return;

	const language = sentenceCaseLanguages[languageCode];
	if (!language) return;

	const titleCaseTitles: string[] = [];
	let conclusiveTitleCount = 0;

	for (const title of allTitles) {
		const isTitleCase = hasCapitalizedFunctionWord(title, language.lowerCaseWords);
		if (isTitleCase === undefined) continue;
		conclusiveTitleCount++;
		if (isTitleCase) {
			titleCaseTitles.push(title);
		}
	}

	if (!titleCaseTitles.length || titleCaseTitles.length / conclusiveTitleCount < minTitleCaseRatio) return;

	const examples = titleCaseTitles.slice(0, maxExamples).map((title) => `“${title}”`).join(', ');
	release.info.messages.push({
		type: 'warning',
		text: `Titles seem to use English title case (e.g. ${examples}), but ${language.name} titles ` +
			`should use sentence case according to the [MusicBrainz guidelines](${language.guideline}). ` +
			'Please check the capitalization before submitting.',
	});
}
