// Entry point: a small hash router. Hash URLs work on any static host with no server rules.
//
//   #/                       landing page (topics)
//   #/topic/<topic id>       a topic's lessons and quiz
//   #/explore[?body=saturn]  3D solar system explorer
//   #/lesson/<lesson id>[?step=2]
//   #/quiz/<topic id>
import { homeScreen, topicScreen } from './ui/pages.js';
import { twinkleLayer } from './ui/art.js';
import { topicById } from './data/topics.js';
import { lessonById } from './data/lessons.js';

const app = document.getElementById('app');
document.getElementById('backdrop').append(twinkleLayer());

let disposeCurrent = () => {};
let currentPath = null;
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
  if (path === currentPath) return;   // only the query changed
  if (currentPath !== null) scrollPositions.set(currentPath, window.scrollY);
  currentPath = path;
  disposeCurrent();
  disposeCurrent = () => {};
  app.replaceChildren();

  const [, section, id] = path.split('/');
  const context = { id, navigate, setQuery };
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
    disposeCurrent = explorerScreen(app, { ...context, body: query.get('body') });
  } else if (section === 'lesson' && lessonById(id)) {
    title = `${lessonById(id).title} · Science for Kids`;
    immersive = true;
    const { lessonScreen } = await import('./ui/lesson.js');
    if (currentPath !== path) return;
    disposeCurrent = lessonScreen(app, { ...context, step: Number(query.get('step')) || 0 });
  } else if (section === 'quiz' && topicById(id)) {
    title = `${topicById(id).quizTitle} · Science for Kids`;
    const { quizScreen } = await import('./ui/quiz.js');
    if (currentPath !== path) return;
    disposeCurrent = quizScreen(app, { ...context, demo: Number(query.get('demo')) || 0 });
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
