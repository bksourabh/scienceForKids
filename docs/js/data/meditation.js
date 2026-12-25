// The guided meditation of the Spiritual Science topic: what the voice says, and when.
// The same words and times are in scienceForKids/Model/Meditation.swift, so edit both together.
//
// The meditation is one film made of chapters. `length` is how long a chapter lasts in seconds and
// each line's `at` is when the voice starts it, counted from the start of its chapter. After
// changing any words or times, record them (tools/narration/generate.py), run
// `node tools/narration/collect.mjs --check` to compare with the iPhone app, and
// `generate.py --timing` to make sure no line runs into the next.
export const MEDITATION = {
  title: 'Guided Meditation',
  summary: 'A journey of light, from your room to the home of souls',
  chapters: [
    {
      id: 'sit', title: 'Sitting still', length: 36,
      summary: 'Sit comfortably and let your body become still.',
      lines: [
        { at: 2, text: 'Welcome. Sit comfortably, and let your body become still.' },
        { at: 10.5, text: 'Watch the picture, and let each thought become your own.' },
        { at: 19, text: 'I sit quietly. My breath is slow and gentle.' },
        { at: 27, text: 'My hands are resting. My face is soft. I am calm.' },
      ],
    },
    {
      id: 'light', title: 'The light within', length: 31,
      summary: 'Find the tiny point of light at the centre of the forehead.',
      lines: [
        { at: 1.5, text: 'I turn my attention to the centre of my forehead.' },
        { at: 10, text: 'Here, deep inside, shines a tiny point of light.' },
        { at: 19.5, text: 'It is small like a star, and full of power.' },
      ],
    },
    {
      id: 'soul', title: 'I am a soul', length: 50,
      summary: 'I am not this body. I am the light inside.',
      lines: [
        { at: 2, text: 'I am not this body. I am a soul.' },
        { at: 11, text: 'My body is like clothes that I wear. I am the tiny light inside.' },
        { at: 22.5, text: 'I see with these eyes, and hear with these ears. But I am the light that shines within.' },
        { at: 37, text: 'I am a peaceful soul. I am a loving soul.' },
      ],
    },
    {
      id: 'wish', title: 'A wish to fly home', length: 30,
      summary: 'A wish to meet the Supreme Soul, the ocean of peace and love.',
      lines: [
        { at: 2, text: 'Now a thought rises in me.' },
        { at: 8.5, text: 'I would like to fly home, and meet God, the Supreme Soul: the ocean of peace, the ocean of love.' },
      ],
    },
    {
      id: 'leave', title: 'Leaving the body', length: 33,
      summary: 'Float up, out of the body and through the roof.',
      lines: [
        { at: 1.5, text: 'Light as a thought, I float up, out of my body.' },
        { at: 11.5, text: 'I rise through the roof, into the quiet night sky.' },
        { at: 22.5, text: 'My home grows small below me.' },
      ],
    },
    {
      id: 'earth', title: 'Leaving the Earth', length: 25,
      summary: 'Rise above the clouds and see the whole Earth.',
      lines: [
        { at: 0.5, text: 'Higher and higher I fly, through the clouds and out into space.' },
        { at: 11.5, text: 'The whole Earth is a beautiful blue ball beneath me.' },
      ],
    },
    {
      id: 'planets', title: 'Past the planets', length: 31,
      summary: 'Fly past the Moon, the planets and the Sun.',
      lines: [
        { at: 2, text: 'I fly past the Moon, past the Sun, past every planet.' },
        { at: 15, text: 'The whole solar system becomes a tiny speck of light.' },
      ],
    },
    {
      id: 'stars', title: 'Past the stars', length: 42,
      summary: 'Leave the Milky Way and all the galaxies behind.',
      lines: [
        { at: 2, text: 'I fly on, past the stars of our galaxy, the Milky Way.' },
        { at: 14, text: 'Past galaxy after galaxy, more than anyone could count.' },
        { at: 28, text: 'I travel beyond everything that eyes can see.' },
      ],
    },
    {
      id: 'angels', title: 'The world of white light', length: 40,
      summary: 'Pass through a world of white light, where angels live.',
      lines: [
        { at: 3, text: 'Now I enter a world of soft white light.' },
        { at: 11, text: 'Here live the angels and holy spirits: gentle guardians made of light.' },
        { at: 22, text: 'They smile at me, and bless me as I pass.' },
        { at: 30.5, text: 'It is silent and beautiful. And still I travel on.' },
      ],
    },
    {
      id: 'home', title: 'The home of souls', length: 44,
      summary: 'Arrive in Paramdham, the golden red home of all souls.',
      lines: [
        { at: 4, text: 'At last I come to a world of warm, golden red light.' },
        { at: 13, text: 'This is Paramdham, the home of all souls.' },
        { at: 22, text: 'All around me, souls shine like tiny stars, silent and still.' },
        { at: 33, text: 'I am home. Here there is perfect peace.' },
      ],
    },
    {
      id: 'supreme', title: 'With the Supreme Soul', length: 154,
      summary: 'Rest in the light of the Supreme Soul, and ask for wisdom, courage and guidance.',
      lines: [
        { at: 2, text: 'Before me shines the brightest light of all.' },
        { at: 10, text: 'This is God, the Supreme Soul: the ocean of peace, the ocean of love.' },
        { at: 23, text: 'I look at this light, and peace pours into me.' },
        { at: 44, text: 'Love fills me, warm and bright, like sunshine.' },
        { at: 66, text: 'Quietly, I ask: sweet Supreme Soul, give me a clear and wise mind.' },
        { at: 82, text: 'Give me courage to do what is right.' },
        { at: 96, text: 'Guide me, and stay with me always.' },
        { at: 122, text: 'I am full of peace. I am full of love. I am full of strength.' },
      ],
    },
    {
      id: 'return', title: 'The journey back', length: 58,
      summary: 'Carry the peace back, all the way home.',
      lines: [
        { at: 1.5, text: 'Now it is time to return. I take this peace and love with me.' },
        { at: 13, text: 'I fly back through the world of white light, past the angels.' },
        { at: 24, text: 'Past the galaxies, the stars and the Sun, to the blue Earth.' },
        { at: 36, text: 'Down through the clouds, down to my home, and gently back into my body.' },
      ],
    },
    {
      id: 'awake', title: 'Opening my eyes', length: 40,
      summary: 'Open your eyes, calm and full of love.',
      lines: [
        { at: 2, text: 'I am a peaceful soul, sitting here in my body.' },
        { at: 10.5, text: 'I take a slow, deep breath, and gently open my eyes.' },
        { at: 21, text: 'I will share this peace and love with everyone I meet.' },
        { at: 31, text: 'Om shanti.' },
      ],
    },
  ],
};

let clock = 0;
/** The chapters with `start`, the second of the film at which each begins, and `index`. */
export const CHAPTERS = MEDITATION.chapters.map((chapter, index) => {
  const placed = { ...chapter, index, start: clock };
  clock += chapter.length;
  return placed;
});
/** Length of the whole meditation in seconds. */
export const TOTAL = clock;

export const chapterById = id => CHAPTERS.find(chapter => chapter.id === id) || null;

/** Which chapter a moment of the film falls in. */
export function chapterAt(time) {
  for (let i = CHAPTERS.length - 1; i > 0; i--) {
    if (time >= CHAPTERS[i].start) return CHAPTERS[i];
  }
  return CHAPTERS[0];
}

/** How long a line stays on screen: about as long as it takes to say, and a moment more. */
export const captionLength = text => 2.5 + text.length * 0.085;

const spoken = new Map();
/**
 * A chapter's lines as [{ at, text }]: in English, or in the words of another language
 * (see meditation.hi.js), where a line keeps the English line's second unless it gives its own.
 */
export function linesOf(chapter, words = null) {
  const other = words?.chapters?.[chapter.id]?.lines;
  if (!other) return chapter.lines;
  if (!spoken.has(other)) {
    spoken.set(other, chapter.lines.map((line, index) => {
      const said = other[index];
      return typeof said === 'string' ? { at: line.at, text: said } : { at: line.at, ...said };
    }));
  }
  return spoken.get(other);
}

/**
 * The line being spoken (or just spoken) at a moment of the film, as { chapter, index, line, start },
 * or null in the quiet between lines. `words` chooses another language's lines.
 */
export function lineAt(time, words = null) {
  const chapter = chapterAt(time), lines = linesOf(chapter, words);
  for (let index = lines.length - 1; index >= 0; index--) {
    const line = lines[index], start = chapter.start + line.at;
    if (time < start) continue;
    return time < start + captionLength(line.text) ? { chapter, index, line, start } : null;
  }
  return null;
}

/** The meditation's length as people say it, e.g. "10 minutes". */
export const MINUTES = `${Math.round(TOTAL / 60)} minutes`;
