import { animateScramble } from "../vendor/text-scramble.js";
import { MAX_DECAY_STEPS } from "./constants.js";
import { createPhotoRandom } from "./decay.js";

const scrambleLetters = "abcdefghijklmnopqrstuvwxyz";
const scrambleSymbols = "!@#$%&*?";

// replace the letters in a word and use one symbol
export function scrambleWord(word, random) {
  const symbolIndex = Math.floor(random() * word.length);

  return [...word]
    .map((letter, index) => {
      const characters =
        index === symbolIndex
          ? scrambleSymbols
          : scrambleLetters.replace(letter.toLowerCase(), "");
      const replacement = characters[Math.floor(random() * characters.length)];
      return letter === letter.toUpperCase()
        ? replacement.toUpperCase()
        : replacement;
    })
    .join("");
}

// replace the selected nouns and preserve the surrounding text
export function renderDecayedCaption(
  output,
  caption,
  nouns,
  photoId,
  animateStarts,
) {
  const content = document.createDocumentFragment();
  const targets = [];
  let cursor = 0;

  const orderedNouns = [...nouns].sort((a, b) => a.start - b.start);
  for (const { word, start, end } of orderedNouns) {
    // add start to differentiate between multiple same words in a caption
    const random = createPhotoRandom(`${photoId}:caption-word:${start}`);
    const replacement = scrambleWord(word, random);

    content.append(caption.slice(cursor, start), "[");
    if (animateStarts.has(start)) {
      const span = document.createElement("span");
      span.textContent = word;
      content.append(span);
      targets.push({ span, replacement });
    } else {
      content.append(replacement);
    }
    content.append("]");
    cursor = end;
  }

  content.append(caption.slice(cursor));
  output.replaceChildren(content);
  return targets.map(({ span, replacement }) =>
    animateScramble(span, replacement),
  );
}

// find nouns once and pick the affected words for any step
export async function createCaptionDecay(caption, photoId) {
  const nouns = await getCaptionNouns(caption);
  const wordCount = caption.match(/\S+/g)?.length ?? 0;

  return function getChangedNouns(step) {
    const random = createPhotoRandom(`${photoId}:caption`);
    return pickDecayedNouns(nouns, wordCount, step, random);
  };
}

// pick at most one new noun per decay step
function pickDecayedNouns(nouns, wordCount, step, random) {
  const remaining = [...nouns];
  const changed = [];
  const nounShare = nouns.length / Math.max(1, wordCount);
  const densityWeight = 0.75 + 0.25 * nounShare;

  for (let i = 0; i < step && i < MAX_DECAY_STEPS && remaining.length; i++) {
    const progress = i / (MAX_DECAY_STEPS - 1);
    const chancePerNoun = (0.08 + 0.2 * progress) * densityWeight;
    const chance = 1 - (1 - chancePerNoun) ** remaining.length;

    if (random() >= chance) continue;

    const index = Math.floor(random() * remaining.length);
    const [noun] = remaining.splice(index, 1);
    changed.push(noun);
  }

  return changed;
}

// find nouns and their positions in the original caption
async function getCaptionNouns(caption) {
  const { default: nlp } = await import("../vendor/compromise.js");

  return nlp(caption)
    .match("#Noun")
    .not("#Pronoun")
    .json({ offset: true })
    .flatMap(({ terms }) => terms)
    .flatMap(({ text, offset }) => {
      if (
        !offset || // compromise didnt share where word starts in caption
        !/^[a-z]{3,}$/i.test(text) // keep words of at least three letters
      ) {
        return [];
      }

      const start = offset.start;
      const end = start + text.length;
      if (caption.slice(start, end) !== text) return [];

      return [{ word: text, start, end }];
    });
}
