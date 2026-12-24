// Lists every piece of text the narrator reads aloud, with the name of its sound clip.
//
//   node tools/narration/collect.mjs            → JSON on standard output, read by generate.py
//   node tools/narration/collect.mjs --check    → also checks the iPhone app has the same text
//
// A clip is named after the text it speaks (see clipName), so the website and the iPhone app find
// it without sharing any list, and changed text can never play old words: it has no clip until
// generate.py is run again.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** The data files are browser modules; load one that imports nothing else. */
const load = path => import('data:text/javascript,' + encodeURIComponent(readFileSync(join(root, path), 'utf8')));

/** FNV-1a over the UTF-8 bytes. The same sum is in docs/js/ui/narrator.js and Narrator.swift. */
export function clipName(text) {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

const { LESSONS } = await load('docs/js/data/lessons.js');
const { ALL_BODIES, BODIES } = await load('docs/js/data/bodies.js');
const { QUIZ_BANK } = await load('docs/js/data/quiz-bank.js');
const { CHAPTERS, TOTAL } = await load('docs/js/data/meditation.js');

/** Said after an answer and at the end of a round; the same words are in quiz.js and QuizView.swift. */
export const PHRASES = [
  "That's right!",
  'Not quite',
  'Out of this world! You really know your science.',
  'Great work, space explorer!',
  'Good try! Every explorer gets better with practice.',
];

// Lines of one text are spoken with a pause between them.
const clips = new Map();
const add = (text, where, extra = {}) => {
  const name = clipName(text);
  const known = clips.get(name);
  if (known && known.text !== text) throw new Error(`Two texts share the clip name ${name}: "${known.text}" and "${text}"`);
  if (!known) clips.set(name, { name, text, where, ...extra });
};

for (const lesson of LESSONS) {
  lesson.steps.forEach((step, index) => add(`${step.title}\n${step.text}`, `lesson ${lesson.id} step ${index + 1}`));
}
for (const body of new Set([...ALL_BODIES, ...Object.values(BODIES)])) {
  add(`${body.name}\n${body.tagline}\n${body.story}`, `explorer ${body.id}`);
}
QUIZ_BANK.forEach((entry, index) => {
  const where = `quiz ${entry.lesson ?? 'general'} ${index + 1}`;
  add(entry.prompt, `${where} question`);
  for (const option of [entry.answer, ...entry.wrong]) add(option, `${where} answer`);
  add(entry.why, `${where} explanation`);
});
for (const phrase of PHRASES) add(phrase, 'quiz phrase');

// The guided meditation is spoken slowly and calmly (`style`), one line at a set second of the film.
// `room` is the time a line has before the next one starts; generate.py --timing checks each clip fits.
const spoken = CHAPTERS.flatMap(chapter => chapter.lines.map((line, index) => ({ chapter, index, text: line.text, at: chapter.start + line.at })));
spoken.forEach((line, index) => {
  const next = index + 1 < spoken.length ? spoken[index + 1].at : TOTAL;
  add(line.text, `meditation ${line.chapter.id} line ${line.index + 1}`, { style: 'calm', at: line.at, room: next - line.at });
});

if (process.argv.includes('--check')) {
  // Every line must also be in the Swift sources, word for word, or the app would look for another clip.
  const swift = ['scienceForKids/Lessons', 'scienceForKids/Model', 'scienceForKids/UI']
    .flatMap(folder => readdirSync(join(root, folder)).filter(file => file.endsWith('.swift')).map(file => join(root, folder, file)))
    .map(file => readFileSync(file, 'utf8')).join('\n');
  let missing = 0;
  for (const clip of clips.values()) {
    for (const line of clip.text.split('\n')) {
      if (swift.includes(`"${line.replaceAll('"', '\\"')}"`)) continue;
      missing += 1;
      console.error(`Not in the iPhone app (${clip.where}): ${line}`);
    }
  }
  console.error(missing ? `${missing} lines differ between the website and the iPhone app.` : `All ${clips.size} texts match the iPhone app.`);
  process.exitCode = missing ? 1 : 0;
} else {
  console.log(JSON.stringify([...clips.values()], null, 1));
}
