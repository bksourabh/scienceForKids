// Entry point: a small hash router. Hash URLs work on any static host with no server rules.
//
//   #/                       landing page (topics)
//   #/topic/<topic id>       a topic's lessons and quiz
//   #/explore[?body=saturn]  3D solar system explorer
//   #/lesson/<lesson id>[?step=2]
//   #/quiz/<topic id>
//   #/meditation[?from=<chapter id>]  the guided meditation
import { homeScreen, topicScreen } from './ui/pages.js';
import { twinkleLayer } from './ui/art.js';
import { topicById } from './data/topics.js';
import { lessonById } from './data/lessons.js';

const app = document.getElementById('app');
document.getElementById('backdrop').append(twinkleLayer());

let disposeCurrent = () => {};
let currentPath = null;
/** Set by the screen on show: called when only the ?query part of the address changes. */
let queryChanged = null;
const scrollPositions = new Map();

function parse() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, queryString = ''] = raw.split('?');
  return { path: path || '/', query: new URLSearchParams(queryString) };
}

function navigate(path) {
  if (`#${path}` === location.hash) render();
  else location.hash = path;
}

/** Update ?key=value in the address without adding a history entry (null removes a key). */
function setQuery(values) {
  const { path, query } = parse();
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined) query.delete(key);
    else query.set(key, value);
  }
  const text = query.toString();
  history.replaceState(null, '', `#${path}${text ? `?${text}` : ''}`);
}

async function render() {
  const { path, query } = parse();
  // The query as it is now: it can change while a screen's code is still being fetched.
  const latest = () => parse().query;
  if (path === currentPath) {
    // Only the query changed (an edited address, or a link to another step of the same lesson).
    queryChanged?.(query);
    return;
  }
  if (currentPath !== null) scrollPositions.set(currentPath, window.scrollY);
  currentPath = path;
  disposeCurrent();
  disposeCurrent = () => {};
  queryChanged = null;
  app.replaceChildren();

  const [, section, id] = path.split('/');
  const context = { id, navigate, setQuery, onQuery: handler => { queryChanged = handler; } };
  let title = 'Science for Kids';
  let immersive = false;

  if (section === 'topic' && topicById(id)) {
    title = `${topicById(id).title} · Science for Kids`;
    disposeCurrent = topicScreen(app, context);
  } else if (section === 'explore') {
    title = 'Explore the Solar System · Science for Kids';
    immersive = true;
    const { explorerScreen } = await import('./ui/explorer.js');
    if (currentPath !== path) return;
    disposeCurrent = explorerScreen(app, { ...context, body: latest().get('body') });
  } else if (section === 'lesson' && lessonById(id)) {
    title = `${lessonById(id).title} · Science for Kids`;
    immersive = true;
    const { lessonScreen } = await import('./ui/lesson.js');
    if (currentPath !== path) return;
    disposeCurrent = lessonScreen(app, { ...context, step: Number(latest().get('step')) || 0 });
  } else if (section === 'meditation') {
    title = 'Guided Meditation · Science for Kids';
    immersive = true;
    const { meditationScreen } = await import('./ui/meditation.js');
    if (currentPath !== path) return;
    const query = latest();
    disposeCurrent = meditationScreen(app, { ...context, from: query.get('from'), at: query.has('t') ? Number(query.get('t')) : null, lang: query.get('lang') });
  } else if (section === 'quiz' && topicById(id)?.quizTitle) {
    title = `${topicById(id).quizTitle} · Science for Kids`;
    const { quizScreen } = await import('./ui/quiz.js');
    if (currentPath !== path) return;
    disposeCurrent = quizScreen(app, { ...context, demo: Number(latest().get('demo')) || 0 });
  } else {
    if (path !== '/') history.replaceState(null, '', '#/');
    currentPath = '/';
    disposeCurrent = homeScreen(app, context);
  }

  document.title = title;
  document.body.classList.toggle('immersive', immersive);
  window.scrollTo(0, immersive ? 0 : scrollPositions.get(currentPath) || 0);
}

window.addEventListener('hashchange', render);
render();
