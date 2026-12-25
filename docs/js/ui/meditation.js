// The guided meditation: a film with a voice, captions and a chapter bar. It began as a port of
// MeditationView.swift; the choice of language is the website's own.
//
//   #/meditation               starts at the beginning, once Begin is pressed
//   #/meditation?from=angels   offers to begin from a chapter (ids are in data/meditation.js)
//   #/meditation?t=312         opens paused at a second of the film
//   #/meditation?lang=hi       opens in Hindi for this visit, whatever was chosen before
import { h, icon, fill } from './dom.js';
import { stageScreen } from './stageScreen.js';
import { MeditationStage } from '../scene/meditationStage.js';
import { MEDITATION, CHAPTERS, TOTAL, chapterAt, chapterById, lineAt } from '../data/meditation.js';
import { HINDI } from '../data/meditation.hi.js';
import { narrator, narrationButton } from './narrator.js';

/**
 * The languages the meditation can be heard and read in. English is the default.
 * `words` are the lines and chapter titles (null = those of data/meditation.js) and `folder` is
 * where that language's recorded clips are.
 */
const LANGUAGES = {
  en: {
    name: 'English', short: 'EN', words: null, folder: 'narration',
    title: MEDITATION.title,
    intro: minutes => `A ${minutes}-minute journey of light. Find a quiet place, sit comfortably and turn the sound on.`,
    begin: 'Begin',
    beginFrom: title => `Begin from “${title}”`,
    follow: 'Every word is also shown on the screen, so you can follow in silence.',
    endTitle: 'Om shanti',
    endText: 'You are a peaceful soul. You can come back to this peace whenever you like.',
    again: 'Again',
    done: 'Done',
    chapter: (number, count, title) => `${number} of ${count} · ${title}`,
    left: time => `${time} left`,
    play: 'Play',
    pause: 'Pause',
    switchTo: 'Switch to English',
  },
  hi: {
    name: 'हिन्दी', short: 'हि', words: HINDI, folder: 'narration-hi',
    title: HINDI.title,
    intro: minutes => `प्रकाश की ${minutes} मिनट की यात्रा। एक शांत जगह चुनिए, आराम से बैठिए और आवाज़ चालू कर लीजिए।`,
    begin: 'शुरू करें',
    beginFrom: title => `“${title}” से शुरू करें`,
    follow: 'हर शब्द स्क्रीन पर भी दिखता है, ताकि आप मौन में भी साथ चल सकें।',
    endTitle: 'ओम् शांति',
    endText: 'आप एक शांत स्वरूप आत्मा हैं। जब भी चाहें, इस शांति में लौट सकते हैं।',
    again: 'फिर से',
    done: 'पूरा हुआ',
    chapter: (number, count, title) => `${count} में से ${number} · ${title}`,
    left: time => `${time} शेष`,
    play: 'चलाएँ',
    pause: 'रोकें',
    switchTo: 'हिन्दी में सुनें',
  },
};
const LANGUAGE_KEY = 'meditation-language';

function rememberedLanguage() {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    return LANGUAGES[saved] ? saved : 'en';
  } catch {
    return 'en';
  }
}

/** The moment of the film shown behind the opening card: the meditator sitting in the room. */
const PREVIEW = 7;
/** Seconds without a touch before the buttons fade away while the film plays. */
const QUIET_AFTER = 3.5;

const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function meditationScreen(root, { navigate, onQuery, from = null, at = null, lang = null }) {
  const stage = new MeditationStage();
  const back = () => navigate('/topic/spiritual');
  const firstChapter = chapterById(from) || CHAPTERS[0];
  /** 'ready' (the opening card), 'playing', 'paused' or 'done'. */
  let phase = 'ready';
  let lineKey = null, chapterShown = null, cuts = -1, lastTouch = performance.now(), wakeLock = null, wasQuiet = false;
  /** The language in use: a key of LANGUAGES, and that entry. */
  let language = LANGUAGES[lang] ? lang : rememberedLanguage(), words = LANGUAGES[language];
  const titleOf = chapter => words.words?.chapters?.[chapter.id]?.title ?? chapter.title;

  // ---- Top bar
  const readLine = () => {
    const now = lineAt(stage.time, words.words);
    if (now) narrator.say(now.line.text, { folder: words.folder });
  };
  const listen = narrationButton(readLine);
  listen.element.classList.add('on-stage');
  // Changes the language while the film is open: it shows the language it would change to.
  const other = () => (language === 'en' ? 'hi' : 'en');
  const languageButton = h('button', {
    class: 'language-button', type: 'button',
    onclick: event => {
      event.stopPropagation();
      setLanguage(other());
    },
  });
  const screen = stageScreen(root, { stage, title: words.title, subtitle: titleOf(firstChapter), onBack: back, trailing: [languageButton, listen.element], hint: false });
  const view = screen.view;
  screen.el.classList.add('meditation');
  const chapterName = screen.el.querySelector('.stage-title .eyebrow');
  const filmName = screen.el.querySelector('.stage-title h1');

  // ---- The veil the picture dips through between worlds, and the words
  const veil = h('div', { class: 'meditation-veil', 'aria-hidden': 'true' });
  screen.el.firstChild.after(veil);
  const caption = h('p', { class: 'meditation-caption', 'aria-live': 'polite' });

  // ---- Play / pause and the chapter bar
  const playButton = h('button', { class: 'circle-button prominent', type: 'button' });
  const fills = [];
  const bar = h('div', { class: 'meditation-bar', role: 'group', 'aria-label': 'Chapters' }, CHAPTERS.map(chapter => {
    const filled = h('span', { class: 'fill' });
    fills.push(filled);
    return h('button', {
      type: 'button', class: 'segment',
      style: { flexGrow: chapter.length },
      onclick: event => {
        // After a tap or a click, give the keyboard back to the film, so that Space pauses it.
        if (event.detail) event.currentTarget.blur();
        seek(chapter.start, true);
      },
    }, filled);
  }));
  const left = h('span', { class: 'meditation-time' });
  const controls = h('div', { class: 'meditation-controls' }, playButton, bar, left);

  // ---- Opening and closing cards. Their words are filled in by `showWords`.
  const text = { title: h('h2'), intro: h('p'), begin: h('span'), follow: h('p', { class: 'small' }),
    endTitle: h('h2'), endText: h('p'), again: h('span'), done: h('span') };
  // Each language is named in its own letters, so it can be found by someone who reads only that one.
  const choices = Object.entries(LANGUAGES).map(([code, each]) => h('button', {
    type: 'button', class: 'language-option', role: 'radio', lang: code, text: each.name, onclick: () => setLanguage(code),
  }));
  const picker = h('div', { class: 'language-picker', role: 'radiogroup', 'aria-label': 'Language · भाषा' }, choices);
  const startCard = h('section', { class: 'meditation-card glass' },
    h('span', { class: 'card-light', 'aria-hidden': 'true' }),
    text.title,
    text.intro,
    picker,
    h('button', { class: 'pill-button', type: 'button', onclick: () => begin() },
      text.begin, icon('play', { size: 16, filled: true, strokeWidth: 1.5 })),
    text.follow);
  const endCard = h('section', { class: 'meditation-card glass', hidden: true },
    h('span', { class: 'card-light', 'aria-hidden': 'true' }),
    text.endTitle,
    text.endText,
    h('div', { class: 'card-buttons' },
      h('button', { class: 'pill-button ghost', type: 'button', onclick: () => { seek(0, true); } },
        icon('rotate-cw', { size: 17 }), text.again),
      h('button', { class: 'pill-button', type: 'button', onclick: back },
        text.done, icon('check', { size: 18, strokeWidth: 2.6 }))));
  screen.overlay.append(caption, controls, startCard, endCard);
  if (view) {
    screen.setPanels([controls]);
    view.canvas.setAttribute('aria-label', 'Animated picture of the meditation. The words spoken appear below it.');
  }

  // ---- Language

  /** Put every word on the screen into the language in use. */
  function showWords() {
    screen.el.lang = language;
    filmName.textContent = words.title;
    text.title.textContent = words.title;
    text.intro.textContent = words.intro(Math.round(TOTAL / 60));
    text.begin.textContent = firstChapter.index ? words.beginFrom(titleOf(firstChapter)) : words.begin;
    text.follow.textContent = words.follow;
    text.endTitle.textContent = words.endTitle;
    text.endText.textContent = words.endText;
    text.again.textContent = words.again;
    text.done.textContent = words.done;
    choices.forEach((choice, index) => choice.setAttribute('aria-checked', Object.keys(LANGUAGES)[index] === language ? 'true' : 'false'));
    const next = LANGUAGES[other()];
    languageButton.textContent = next.short;
    languageButton.lang = other();
    languageButton.title = next.switchTo;
    languageButton.setAttribute('aria-label', next.switchTo);
    bar.querySelectorAll('.segment').forEach((segment, index) => {
      segment.title = titleOf(CHAPTERS[index]);
      segment.setAttribute('aria-label', `${index + 1}. ${titleOf(CHAPTERS[index])}`);
    });
    playButton.setAttribute('aria-label', phase === 'playing' ? words.pause : words.play);
    // The line and the chapter on show are written again on the next frame.
    lineKey = null;
    chapterShown = null;
    left.textContent = '';
  }

  function setLanguage(code) {
    if (code === language || !LANGUAGES[code]) return;
    language = code;
    words = LANGUAGES[code];
    try {
      localStorage.setItem(LANGUAGE_KEY, code);
    } catch { /* private browsing: the choice just is not remembered */ }
    // A line half said in one language is not finished in the other; the next line starts in the new one.
    narrator.stop();
    showWords();
  }

  // ---- State

  async function keepAwake(on) {
    try {
      if (on && !wakeLock && navigator.wakeLock) {
        const lock = await navigator.wakeLock.request('screen');
        lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; });
        wakeLock = lock;
        // Asked to let go while the lock was being fetched.
        if (phase !== 'playing') keepAwake(false);
      } else if (!on && wakeLock) {
        const lock = wakeLock;
        wakeLock = null;
        await lock.release();
      }
    } catch { /* the screen may dim; nothing else is lost */ }
  }

  function setPhase(next) {
    phase = next;
    stage.isPlaying = phase === 'playing';
    startCard.hidden = phase !== 'ready';
    endCard.hidden = phase !== 'done';
    controls.hidden = phase === 'ready' || phase === 'done';
    fill(playButton, icon(phase === 'playing' ? 'pause' : 'play', { size: 18, filled: true, strokeWidth: 1.5 }));
    playButton.setAttribute('aria-label', phase === 'playing' ? words.pause : words.play);
    lastTouch = performance.now();
    lineKey = null;
    keepAwake(phase === 'playing');
    screen.measure?.();
  }

  function begin() {
    seek(firstChapter.start, true);
  }

  /** Go to a second of the film; `play` starts it running from there. */
  function seek(time, play = phase === 'playing') {
    narrator.stop();
    stage.time = time;
    lineKey = null;
    setPhase(play ? 'playing' : 'paused');
  }

  function toggle() {
    if (phase === 'playing') {
      narrator.pause();
      setPhase('paused');
    } else if (phase === 'paused') {
      narrator.resume();
      setPhase('playing');
    }
  }

  function skip(delta) {
    if (phase === 'ready' || phase === 'done') return;
    const chapter = chapterAt(stage.time);
    // Back first returns to the start of this chapter, then to the one before.
    const target = delta < 0 && stage.time - chapter.start > 3 ? chapter : CHAPTERS[chapter.index + delta];
    if (target) seek(target.start);
  }

  playButton.addEventListener('click', toggle);

  // ---- Every frame

  function tick() {
    // Camera: glide, or jump when the picture has cut to another set.
    const pose = { ...stage.pose };
    // On a wide screen the picture is less tall, so step back until the whole shot fits.
    const tall = Math.tan(view.camera.fov * Math.PI / 360);
    if (stage.reach) pose.distance = Math.max(pose.distance, stage.reach / tall);
    if (stage.cuts !== cuts) {
      cuts = stage.cuts;
      Object.assign(view.pose, pose);
      Object.assign(view.targetPose, pose);
    }
    view.setPose(pose);

    const { color, alpha } = stage.veil;
    veil.style.opacity = phase === 'ready' ? '0' : alpha.toFixed(3);
    if (alpha > 0) veil.style.backgroundColor = `rgb(${color.map(c => Math.round(c * 255)).join(' ')})`;

    // Words: show the line being spoken, and say it as it starts.
    const time = stage.time;
    const now = lineAt(time, words.words);
    const key = now ? `${language}/${now.chapter.id}/${now.index}` : '';
    if (key !== lineKey) {
      lineKey = key;
      caption.classList.toggle('shown', !!now && phase !== 'ready');
      if (now) {
        caption.textContent = now.line.text;
        if (phase === 'playing' && time - now.start < 1) narrator.say(now.line.text, { folder: words.folder });
      }
    }

    // Before the film starts, name the chapter it will start from.
    const chapter = phase === 'ready' ? firstChapter : chapterAt(time);
    if (chapter !== chapterShown) {
      chapterShown = chapter;
      chapterName.textContent = words.chapter(chapter.index + 1, CHAPTERS.length, titleOf(chapter));
      bar.querySelectorAll('.segment').forEach((segment, index) => segment.classList.toggle('current', index === chapter.index));
    }
    CHAPTERS.forEach((each, index) => {
      const done = Math.min(Math.max((time - each.start) / each.length, 0), 1);
      if (fills[index]._done !== done) {
        fills[index]._done = done;
        fills[index].style.width = `${(done * 100).toFixed(1)}%`;
      }
    });
    const remaining = words.left(clock(Math.max(TOTAL - time, 0)));
    if (left.textContent !== remaining) left.textContent = remaining;

    if (phase === 'playing' && stage.finished) {
      narrator.stop();
      setPhase('done');
    }
    screen.el.classList.toggle('quiet', phase === 'playing' && performance.now() - lastTouch > QUIET_AFTER * 1000);
  }

  // ---- Input

  const touched = () => { lastTouch = performance.now(); };
  const pressed = () => {
    wasQuiet = screen.el.classList.contains('quiet');
    touched();
  };
  const onKey = event => {
    touched();
    if (event.target.closest?.('button, a, input') && (event.key === ' ' || event.key === 'Enter')) return;
    if (event.key === ' ' || event.key === 'k') {
      event.preventDefault();
      if (phase === 'ready') begin();
      else toggle();
    } else if (event.key === 'ArrowRight') skip(1);
    else if (event.key === 'ArrowLeft') skip(-1);
  };
  // A tap on the picture pauses or plays; while the buttons are hidden, the first tap only brings them back.
  const onScene = event => {
    if (event.target.closest('button, a, .meditation-card')) return;
    if (!wasQuiet) toggle();
  };
  const onHide = () => {
    if (document.hidden && phase === 'playing') toggle();
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointermove', touched);
  window.addEventListener('pointerdown', pressed, true);
  screen.el.addEventListener('click', onScene);
  document.addEventListener('visibilitychange', onHide);

  showWords();
  setPhase('ready');
  stage.time = PREVIEW;
  if (at !== null && Number.isFinite(at)) seek(at, false);
  // The address was changed while the film is open: go to the second it names.
  onQuery?.(query => {
    if (query.has('t') && Number.isFinite(Number(query.get('t')))) seek(Number(query.get('t')), false);
  });
  if (view) view.onTick = tick;
  else {
    // No 3D here: the film cannot be shown.
    startCard.hidden = true;
    controls.hidden = true;
  }

  return () => {
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('pointermove', touched);
    window.removeEventListener('pointerdown', pressed, true);
    document.removeEventListener('visibilitychange', onHide);
    narrator.stop();
    listen.dispose();
    keepAwake(false);
    screen.dispose();
  };
}
