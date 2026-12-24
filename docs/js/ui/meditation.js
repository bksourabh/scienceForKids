// The guided meditation: a film with a voice, captions and a chapter bar. A port of MeditationView.swift.
//
//   #/meditation               starts at the beginning, once Begin is pressed
//   #/meditation?from=angels   offers to begin from a chapter (ids are in data/meditation.js)
//   #/meditation?t=312         opens paused at a second of the film
import { h, icon, fill } from './dom.js';
import { stageScreen } from './stageScreen.js';
import { MeditationStage } from '../scene/meditationStage.js';
import { MEDITATION, CHAPTERS, TOTAL, chapterAt, chapterById, lineAt } from '../data/meditation.js';
import { narrator, narrationButton } from './narrator.js';

/** The moment of the film shown behind the opening card: the meditator sitting in the room. */
const PREVIEW = 16;
/** Seconds without a touch before the buttons fade away while the film plays. */
const QUIET_AFTER = 3.5;

const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function meditationScreen(root, { navigate, onQuery, from = null, at = null }) {
  const stage = new MeditationStage();
  const back = () => navigate('/topic/spiritual');
  const firstChapter = chapterById(from) || CHAPTERS[0];
  /** 'ready' (the opening card), 'playing', 'paused' or 'done'. */
  let phase = 'ready';
  let lineKey = null, chapterShown = null, cuts = -1, lastTouch = performance.now(), wakeLock = null, wasQuiet = false;

  // ---- Top bar
  const readLine = () => {
    const now = lineAt(stage.time);
    if (now) narrator.say(now.line.text);
  };
  const listen = narrationButton(readLine);
  listen.element.classList.add('on-stage');
  const screen = stageScreen(root, { stage, title: MEDITATION.title, subtitle: firstChapter.title, onBack: back, trailing: [listen.element], hint: false });
  const view = screen.view;
  screen.el.classList.add('meditation');
  const chapterName = screen.el.querySelector('.stage-title .eyebrow');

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
      type: 'button', class: 'segment', title: chapter.title, 'aria-label': `${chapter.index + 1}. ${chapter.title}`,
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

  // ---- Opening and closing cards
  const beginLabel = firstChapter.index ? `Begin from “${firstChapter.title}”` : 'Begin';
  const startCard = h('section', { class: 'meditation-card glass' },
    h('span', { class: 'card-light', 'aria-hidden': 'true' }),
    h('h2', { text: MEDITATION.title }),
    h('p', { text: `A ${Math.round(TOTAL / 60)}-minute journey of light. Find a quiet place, sit comfortably and turn the sound on.` }),
    h('button', { class: 'pill-button', type: 'button', onclick: () => begin() },
      h('span', { text: beginLabel }), icon('play', { size: 16, filled: true, strokeWidth: 1.5 })),
    h('p', { class: 'small', text: 'Every word is also shown on the screen, so you can follow in silence.' }));
  const endCard = h('section', { class: 'meditation-card glass', hidden: true },
    h('span', { class: 'card-light', 'aria-hidden': 'true' }),
    h('h2', { text: 'Om shanti' }),
    h('p', { text: 'You are a peaceful soul. You can come back to this peace whenever you like.' }),
    h('div', { class: 'card-buttons' },
      h('button', { class: 'pill-button ghost', type: 'button', onclick: () => { seek(0, true); } },
        icon('rotate-cw', { size: 17 }), h('span', { text: 'Again' })),
      h('button', { class: 'pill-button', type: 'button', onclick: back },
        h('span', { text: 'Done' }), icon('check', { size: 18, strokeWidth: 2.6 }))));
  screen.overlay.append(caption, controls, startCard, endCard);
  if (view) {
    screen.setPanels([controls]);
    view.canvas.setAttribute('aria-label', 'Animated picture of the meditation. The words spoken appear below it.');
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
    playButton.setAttribute('aria-label', phase === 'playing' ? 'Pause' : 'Play');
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
    const now = lineAt(time);
    const key = now ? `${now.chapter.id}/${now.index}` : '';
    if (key !== lineKey) {
      lineKey = key;
      caption.classList.toggle('shown', !!now && phase !== 'ready');
      if (now) {
        caption.textContent = now.line.text;
        if (phase === 'playing' && time - now.start < 1) narrator.say(now.line.text);
      }
    }

    // Before the film starts, name the chapter it will start from.
    const chapter = phase === 'ready' ? firstChapter : chapterAt(time);
    if (chapter !== chapterShown) {
      chapterShown = chapter;
      chapterName.textContent = `${chapter.index + 1} of ${CHAPTERS.length} · ${chapter.title}`;
      bar.querySelectorAll('.segment').forEach((segment, index) => segment.classList.toggle('current', index === chapter.index));
    }
    CHAPTERS.forEach((each, index) => {
      const done = Math.min(Math.max((time - each.start) / each.length, 0), 1);
      if (fills[index]._done !== done) {
        fills[index]._done = done;
        fills[index].style.width = `${(done * 100).toFixed(1)}%`;
      }
    });
    const remaining = `${clock(Math.max(TOTAL - time, 0))} left`;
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
