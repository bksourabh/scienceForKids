// The science subjects on the landing page. A port of ScienceTopic.swift.
// To add a topic: add an entry here, give its lessons this `id` as their `topic` in lessons.js,
// add questions to quiz-bank.js and a picture in ui/art.js.
// A topic with `meditation: true` offers the guided meditation (data/meditation.js) in place of lessons and a quiz.
import { LESSONS } from './lessons.js';
import { MINUTES } from './meditation.js';

export const TOPICS = [
  {
    id: 'solarSystem',
    title: 'Our Solar System',
    summary: 'Meet the Sun and planets, then find out why we have days, nights and seasons.',
    introduction: 'See the Sun and planets up close, then discover why we have days, nights, seasons and a magnetic field.',
    footnote: 'Sizes and distances are squeezed so everything fits. Planet imagery: Solar System Scope, CC BY 4.0.',
    hasExplorer: true,
    quizTitle: 'Space Quiz',
    bestScoreKey: 'quizBestScore',
    quizColors: ['#73f2d1', '#6bccff'],
    glow: '#ff733d',
  },
  {
    id: 'universe',
    title: 'The Universe',
    summary: 'Travel beyond the planets to stars, galaxies, nebulae, black holes and the Big Bang.',
    introduction: 'From the first moment of time to the galaxy next door: explore the biggest things there are.',
    footnote: 'These scenes are models built to show the ideas. Sizes, distances and times are squeezed so everything fits.',
    hasExplorer: false,
    quizTitle: 'Universe Quiz',
    bestScoreKey: 'quizBestScore.universe',
    quizColors: ['#ff668c', '#9e80ff'],
    glow: '#9e80ff',
  },
  {
    id: 'quantum',
    title: 'Quantum Physics',
    summary: 'Shrink down to atoms, quarks and the Higgs boson, and meet the strange rules of the very small.',
    introduction: 'Everything is made of tiny particles that follow surprising rules. Zoom in to atoms and quarks, then see how they built the universe.',
    footnote: 'These scenes are models built to show the ideas. Real atoms and particles are far too small to see, and nothing here is to scale.',
    hasExplorer: false,
    quizTitle: 'Quantum Quiz',
    bestScoreKey: 'quizBestScore.quantum',
    quizColors: ['#6bccff', '#9e80ff'],
    glow: '#6bccff',
  },
  {
    id: 'spiritual',
    title: 'Spiritual Science',
    summary: 'Sit still, find the tiny light within, and fly beyond the stars to a world of peace and love.',
    introduction: 'Science looks outwards, at the world. Meditation looks inwards, at the one who is looking. Sit still and take a journey of light, far beyond the stars and home again.',
    footnote: 'A guided meditation inspired by Raja Yoga. The journey is a picture to hold in your mind, a way to feel calm and loved. It is not a map of outer space.',
    hasExplorer: false,
    meditation: true,
    quizTitle: null,
    bestScoreKey: null,
    quizColors: ['#ffc254', '#ff733d'],
    glow: '#ffb45e',
  },
];

export const topicById = id => TOPICS.find(topic => topic.id === id);
export const lessonsOf = topic => LESSONS.filter(lesson => lesson.topic === topic.id);
/** Position of a lesson within its topic, starting at 1. */
export const lessonNumber = lesson => LESSONS.filter(l => l.topic === lesson.topic).indexOf(lesson) + 1;

export const highlightsOf = topic => topic.meditation ? [
  { icon: 'sparkles', text: 'Guided meditation' },
  { icon: 'timer', text: MINUTES },
  { icon: 'volume-2', text: 'Voice guide' },
] : [
  topic.hasExplorer ? { icon: 'rotate-3d', text: '3D explorer' } : { icon: 'rotate-3d', text: '3D scenes' },
  { icon: 'book-open', text: `${lessonsOf(topic).length} lessons` },
  { icon: 'badge-check', text: 'Quiz' },
];
