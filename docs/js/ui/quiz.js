// A round of multiple-choice questions on one topic's lessons. A port of QuizView.swift.
import { h, icon, fill } from './dom.js';
import { topicById, lessonsOf, lessonNumber } from '../data/topics.js';
import { lessonById } from '../data/lessons.js';
import { makeRound, bestScore, saveBestScore, ROUND_LENGTH } from '../data/quiz.js';
import { narrator, narrationButton } from './narrator.js';

export function quizScreen(root, { id, demo = 0, navigate }) {
  const topic = topicById(id);
  if (!topic) {
    navigate('/');
    return () => {};
  }
  const back = () => navigate(`/topic/${topic.id}`);
  let questions, index, picked, score, missed, finished;

  const progress = h('div', { class: 'quiz-progress', role: 'img' });
  const scoreChip = h('div', { class: 'score-chip' });
  const body = h('div', { class: 'quiz-body' });
  const footer = h('div', { class: 'quiz-footer' });

  const starsFor = () => {
    const fraction = score / Math.max(questions.length, 1);
    return fraction >= 0.85 ? 3 : fraction >= 0.6 ? 2 : fraction >= 0.35 ? 1 : 0;
  };
  const messageFor = stars => (stars === 3 ? 'Out of this world! You really know your science.'
    : stars === 2 ? 'Great work, space explorer!' : 'Good try! Every explorer gets better with practice.');

  /** Read what is on screen: the question and its answers, then the explanation, then the result. */
  const readAloud = () => {
    if (finished) {
      narrator.say(messageFor(starsFor()));
    } else if (picked !== null) {
      const question = questions[index];
      narrator.say([picked === question.correctIndex ? "That's right!" : 'Not quite', question.explanation]);
    } else {
      const question = questions[index];
      // Light up each answer while it is being read.
      narrator.say([question.prompt, ...question.options], {
        onPart: part => body.querySelectorAll('.quiz-option').forEach((option, i) => option.classList.toggle('reading', i === part - 1)),
      });
    }
  };
  const listen = narrationButton(readAloud);

  const el = h('main', { class: 'page quiz-page' },
    h('header', { class: 'quiz-topbar' },
      h('button', { class: 'circle-button', type: 'button', 'aria-label': 'Close quiz', onclick: back }, icon('x', { size: 18, strokeWidth: 2.6 })),
      progress, listen.element, scoreChip),
    body, footer);
  root.append(el);

  const start = () => {
    questions = makeRound(topic.id);
    index = 0;
    picked = null;
    score = 0;
    missed = [];
    finished = false;
  };

  const renderTop = () => {
    fill(progress, questions.map((_, i) =>
      h('span', { class: i < index || finished ? 'bar done' : i === index ? 'bar current' : 'bar' })));
    progress.setAttribute('aria-label', finished ? 'Quiz finished' : `Question ${index + 1} of ${questions.length}`);
    fill(scoreChip, icon('star', { size: 15, filled: true }), h('span', { text: String(score) }));
    scoreChip.setAttribute('aria-label', `Score ${score}`);
  };

  const choose = option => {
    if (picked !== null) return;
    const question = questions[index];
    if (option === question.correctIndex) score += 1;
    else if (question.lesson && !missed.includes(question.lesson)) missed.push(question.lesson);
    picked = option;
    render();
    readAloud();
    footer.querySelector('button')?.focus({ preventScroll: true });
    body.querySelector('.feedback')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  const advance = () => {
    if (index < questions.length - 1) {
      index += 1;
      picked = null;
    } else {
      saveBestScore(topic, score);
      finished = true;
    }
    render(true);
    readAloud();
  };

  const renderQuestion = animate => {
    const question = questions[index];
    const lesson = question.lesson ? lessonById(question.lesson) : null;
    const revealed = picked !== null;
    const options = question.options.map((text, option) => {
      const isCorrect = option === question.correctIndex, isPicked = option === picked;
      const state = !revealed ? '' : isCorrect ? ' correct' : isPicked ? ' wrong' : ' dimmed';
      return h('button', {
        type: 'button', class: `quiz-option${state}`, disabled: revealed,
        'aria-label': revealed ? `${text}. ${isCorrect ? 'Correct answer' : isPicked ? 'Your answer, not correct' : ''}` : text,
        onclick: () => choose(option),
      },
        h('span', { class: 'letter', text: 'ABCD'[option % 4] }),
        h('span', { class: 'option-text', text }),
        revealed && (isCorrect || isPicked) ? icon(isCorrect ? 'circle-check' : 'circle-x', { size: 24 }) : null);
    });
    const correct = picked === question.correctIndex;
    fill(body, h('div', { class: animate ? 'quiz-question slide-in' : 'quiz-question' },
      h('div', { class: 'quiz-meta' },
        h('span', { class: 'eyebrow muted', text: `Question ${index + 1} of ${questions.length}` }),
        h('span', { class: 'lesson-tag', style: { color: lesson ? lesson.colors[0] : 'var(--gold)' } },
          icon(lesson ? lesson.icon : 'globe', { size: 14 }), h('span', { text: lesson ? lesson.shortTitle : 'The Planets' }))),
      h('h1', { class: 'quiz-prompt', text: question.prompt }),
      options,
      revealed ? h('div', { class: 'feedback glass', role: 'status' },
        h('div', { class: correct ? 'feedback-title right' : 'feedback-title' },
          icon(correct ? 'thumbs-up' : 'lightbulb', { size: 18 }), h('span', { text: correct ? "That's right!" : 'Not quite' })),
        h('p', { text: question.explanation })) : null));
    fill(footer, revealed ? h('button', { class: 'pill-button wide', type: 'button', onclick: advance },
      h('span', { text: index === questions.length - 1 ? 'See my score' : 'Next question' })) : null);
  };

  const renderResults = () => {
    const stars = starsFor();
    const message = messageFor(stars);
    const review = lessonsOf(topic).filter(lesson => missed.includes(lesson.id));
    fill(body, h('div', { class: 'quiz-results pop-in' },
      h('div', { class: 'stars', role: 'img', 'aria-label': `${stars} of 3 stars` },
        [0, 1, 2].map(i => h('span', { class: `${i < stars ? 'star on' : 'star'}${i === 1 ? ' big' : ''}` },
          icon('star', { size: i === 1 ? 66 : 50, filled: i < stars, strokeWidth: 1.8 })))),
      h('h1', { text: `${score} out of ${questions.length}` }),
      h('p', { class: 'lead', text: message }),
      h('div', { class: 'best-chip' }, icon('trophy', { size: 16 }), h('span', { text: `Best score: ${bestScore(topic)} out of ${ROUND_LENGTH}` })),
      review.length ? h('div', { class: 'review glass' },
        h('h2', { text: 'Worth another look' }),
        review.map(lesson => h('a', { class: 'review-link', href: `#/lesson/${lesson.id}`, style: { color: lesson.colors[0] } },
          icon(lesson.icon, { size: 16 }), h('span', { text: `Lesson ${lessonNumber(lesson)} · ${lesson.title}` })))) : null,
      h('div', { class: 'result-actions' },
        h('button', { class: 'pill-button wide', type: 'button', onclick: () => { start(); render(true); readAloud(); } },
          icon('rotate-cw', { size: 18, strokeWidth: 2.6 }), h('span', { text: 'Play again' })),
        h('button', { class: 'pill-button ghost wide', type: 'button', onclick: back }, h('span', { text: 'Back to lessons' })))));
    fill(footer);
  };

  const render = (animate = false) => {
    renderTop();
    if (finished) renderResults();
    else renderQuestion(animate);
    if (animate) window.scrollTo(0, 0);
  };

  start();
  // Test hook: #/quiz/<topic>?demo=1 answers the first question correctly, 2 wrongly, 3 shows a finished round.
  if (demo === 1) choose(questions[0].correctIndex);
  else if (demo === 2) choose((questions[0].correctIndex + 1) % questions[0].options.length);
  else if (demo === 3) {
    score = 6;
    missed = lessonsOf(topic).slice(-2).map(lesson => lesson.id);
    index = questions.length - 1;
    finished = true;
  }
  render();
  readAloud();
  return () => {
    narrator.stop();
    listen.dispose();
    el.remove();
  };
}
