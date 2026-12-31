// The card decks, bundled into the page. Edit the JSON files in cards/ and rebuild.
import pdfBlack from '../../cards/pdf-black.json';
import pdfWhite from '../../cards/pdf-white.json';
import extra from '../../cards/extra.json';
import spicy from '../../cards/spicy.json';
import english from '../../cards/en.json';
import likely from '../../cards/likely.json';

const dedupe = (arr) => [...new Set(arr)];

export const decks = {
  classic: {
    black: [...pdfBlack, ...extra.black],
    white: dedupe([...pdfWhite, ...extra.white]),
  },
  spicy: { black: spicy.black, white: dedupe(spicy.white) },
  english: { black: english.black, white: dedupe(english.white) },
  likely: { black: likely.prompts.map((text) => ({ text, pick: 1 })) },
};
