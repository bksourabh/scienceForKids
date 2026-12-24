// The scrolling pages: the landing page and each topic's page. Ports of HomeView and TopicView.
import { h, icon } from './dom.js';
import { topicArt } from './art.js';
import { TOPICS, topicById, lessonsOf, lessonNumber, highlightsOf } from '../data/topics.js';
import { bestScore, ROUND_LENGTH } from '../data/quiz.js';
import { MEDITATION, CHAPTERS, MINUTES } from '../data/meditation.js';

/** Colours for the chapters of the meditation: the room, space, the white light, the golden red light. */
const CHAPTER_COLORS = {
  leave: ['#9e80ff', '#4b3fb0'], earth: ['#9e80ff', '#4b3fb0'], planets: ['#9e80ff', '#4b3fb0'], stars: ['#9e80ff', '#4b3fb0'],
  angels: ['#f4f7ff', '#aebcf5'], home: ['#ffc254', '#e2482a'], supreme: ['#ffc254', '#e2482a'], return: ['#9e80ff', '#4b3fb0'],
};
const chapterColors = chapter => CHAPTER_COLORS[chapter.id] || ['#6bccff', '#4066f2'];

export function homeScreen(root) {
  const el = h('main', { class: 'page home' },
    h('header', { class: 'home-header' },
      h('div', { class: 'brand' }, icon('sparkles', { size: 16 }), h('span', { text: 'Science for Kids' })),
      h('h1', { text: 'What shall we explore today?' }),
      h('p', { class: 'lead', text: 'Pick a topic to see it, play with it and learn how it works.' })),
    h('div', { class: 'topic-grid' }, TOPICS.map(topic =>
      h('a', { class: 'topic-card pressable', href: `#/topic/${topic.id}`, style: { '--glow': topic.glow } },
        h('div', { class: 'topic-card-art' }, topicArt(topic)),
        h('div', { class: 'topic-card-body' },
          h('div', { class: 'topic-card-title' },
            h('h2', { text: topic.title }),
            h('span', { class: 'go' }, icon('arrow-right', { size: 17, strokeWidth: 2.8 }))),
          h('p', { text: topic.summary }),
          h('div', { class: 'tags' }, highlightsOf(topic).map(item =>
            h('span', { class: 'tag' }, icon(item.icon, { size: 13 }), h('span', { text: item.text })))))))),
    h('p', { class: 'coming-soon' }, icon('hourglass', { size: 14 }), h('span', { text: 'More topics are on the way' })),
    h('footer', { class: 'credits' },
      h('p', { text: 'Planet imagery: Solar System Scope (CC BY 4.0). Built with three.js; icons by Lucide; Nunito typeface.' }),
      h('p', {}, h('a', { href: 'privacy.html', text: 'Privacy' }))));
  root.append(el);
  return () => el.remove();
}

export function topicScreen(root, { id, navigate }) {
  const topic = topicById(id);
  if (!topic) {
    navigate('/');
    return () => {};
  }
  const best = topic.quizTitle ? bestScore(topic) : 0;
  const lessons = lessonsOf(topic);
  const el = h('main', { class: 'page topic-page' },
    h('a', { class: 'circle-button page-back', href: '#/', 'aria-label': 'Back to topics' }, icon('chevron-left', { size: 20 })),
    h('header', { class: 'topic-header' },
      h('div', { class: 'topic-hero' }, topicArt(topic)),
      h('h1', { text: topic.title }),
      h('p', { class: 'lead', text: topic.introduction })),
    topic.hasExplorer ? h('a', { class: 'mode-card pressable', href: '#/explore' },
      h('span', { class: 'mode-icon' }, icon('rotate-3d', { size: 28 })),
      h('span', { class: 'mode-text' },
        h('strong', { text: '3D Explorer' }),
        h('span', { text: 'Fly around the solar system and visit every planet' })),
      icon('arrow-right', { size: 20, strokeWidth: 2.8 })) : null,
    topic.meditation ? h('a', { class: 'mode-card meditation-mode pressable', href: '#/meditation' },
      h('span', { class: 'mode-icon' }, icon('sparkles', { size: 28 })),
      h('span', { class: 'mode-text' },
        h('strong', { text: MEDITATION.title }),
        h('span', { text: `${MINUTES} · ${MEDITATION.summary}` })),
      icon('play', { size: 18, filled: true })) : null,
    topic.meditation ? h('section', { class: 'stack' },
      h('h2', { text: 'The journey' }),
      CHAPTERS.map(chapter =>
        h('a', { class: 'lesson-row glass pressable', href: `#/meditation?from=${chapter.id}` },
          h('span', { class: `lesson-icon chapter-number${chapter.id === 'angels' ? ' pale' : ''}`, text: chapter.index + 1,
            style: { background: `linear-gradient(135deg, ${chapterColors(chapter)[0]}, ${chapterColors(chapter)[1]})` } }),
          h('span', { class: 'lesson-text' },
            h('strong', { text: chapter.title }),
            h('span', { class: 'summary', text: chapter.summary })),
          icon('chevron-right', { size: 16, strokeWidth: 3 })))) : null,
    lessons.length ? h('section', { class: 'stack' },
      h('h2', { text: 'Learn' }),
      lessons.map(lesson =>
        h('a', { class: 'lesson-row glass pressable', href: `#/lesson/${lesson.id}` },
          h('span', { class: 'lesson-icon', style: { background: `linear-gradient(135deg, ${lesson.colors[0]}, ${lesson.colors[1]})` } },
            icon(lesson.icon, { size: 28 })),
          h('span', { class: 'lesson-text' },
            h('span', { class: 'eyebrow', style: { color: lesson.colors[0] }, text: `Lesson ${lessonNumber(lesson)}` }),
            h('strong', { text: lesson.title }),
            h('span', { class: 'summary', text: lesson.summary })),
          icon('chevron-right', { size: 16, strokeWidth: 3 })))) : null,
    topic.quizTitle ? h('section', { class: 'stack' },
      h('h2', { text: 'Test yourself' }),
      h('a', {
        class: 'quiz-card pressable', href: `#/quiz/${topic.id}`,
        style: { background: `linear-gradient(135deg, ${topic.quizColors[0]}, ${topic.quizColors[1]})`, '--glow': topic.quizColors[1] },
      },
        h('span', { class: 'mode-icon', text: '?' }),
        h('span', { class: 'mode-text' },
          h('strong', { text: topic.quizTitle }),
          h('span', { text: `${ROUND_LENGTH} quick questions on what you have learned` }),
          best > 0 ? h('span', { class: 'best' }, icon('trophy', { size: 13 }), h('span', { text: `Best: ${best} out of ${ROUND_LENGTH}` })) : null),
        icon('play', { size: 18, filled: true }))) : null,
    h('p', { class: 'footnote', text: topic.footnote }));
  root.append(el);
  return () => el.remove();
}
