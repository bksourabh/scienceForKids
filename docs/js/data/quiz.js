// Building quiz rounds. A port of Quiz.swift (the question bank itself is in quiz-bank.js).
import { QUIZ_BANK } from './quiz-bank.js';
import { lessonById } from './lessons.js';

export const ROUND_LENGTH = 8;

function shuffled(items) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** General questions (no lesson) belong to the solar system. */
const topicOf = entry => (entry.lesson ? lessonById(entry.lesson).topic : 'solarSystem');

/**
 * A fresh round for a topic: questions drawn evenly from each of its lessons, with the answers shuffled.
 * Each question is { lesson (id or null), prompt, options, correctIndex, explanation }.
 */
export function makeRound(topicID) {
  const byLesson = new Map();
  for (const entry of QUIZ_BANK) {
    if (topicOf(entry) !== topicID) continue;
    if (!byLesson.has(entry.lesson)) byLesson.set(entry.lesson, []);
    byLesson.get(entry.lesson).push(entry);
  }
  const groups = shuffled([...byLesson.values()].map(shuffled));
  const picked = [];
  while (picked.length < ROUND_LENGTH && groups.some(group => group.length)) {
    for (const group of groups) {
      if (picked.length < ROUND_LENGTH && group.length) picked.push(group.pop());
    }
  }
  return shuffled(picked).map(entry => {
    const options = shuffled([entry.answer, ...entry.wrong]);
    return {
      lesson: entry.lesson, prompt: entry.prompt, options,
      correctIndex: options.indexOf(entry.answer), explanation: entry.why,
    };
  });
}

export function bestScore(topic) {
  try {
    return Number(localStorage.getItem(topic.bestScoreKey)) || 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(topic, score) {
  const best = Math.max(bestScore(topic), score);
  try {
    localStorage.setItem(topic.bestScoreKey, String(best));
  } catch { /* private browsing: the score just is not remembered */ }
  return best;
}
