// The science subjects on the landing page. A port of ScienceTopic.swift.
// To add a topic: add an entry here, give its lessons this `id` as their `topic` in lessons.js,
// add questions to quiz-bank.js and a picture in ui/art.js.
import { LESSONS } from './lessons.js';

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
];

export const topicById = id => TOPICS.find(topic => topic.id === id);
export const lessonsOf = topic => LESSONS.filter(lesson => lesson.topic === topic.id);
/** Position of a lesson within its topic, starting at 1. */
export const lessonNumber = lesson => LESSONS.filter(l => l.topic === lesson.topic).indexOf(lesson) + 1;

export const highlightsOf = topic => [
  topic.hasExplorer ? { icon: 'rotate-3d', text: '3D explorer' } : { icon: 'rotate-3d', text: '3D scenes' },
  { icon: 'book-open', text: `${lessonsOf(topic).length} lessons` },
  { icon: 'badge-check', text: 'Quiz' },
];
