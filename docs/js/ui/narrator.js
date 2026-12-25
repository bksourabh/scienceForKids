// Reads lesson text aloud from the recorded clips in narration/ (made by tools/narration).
// One narrator for the whole site: starting something new stops whatever was being read.
import { h, icon, fill } from './dom.js';

const STORAGE_KEY = 'narration';
/** Quiet between two texts read one after the other, in seconds. */
const PAUSE = 0.3;

/** A clip is named after the text it speaks: FNV-1a over the UTF-8 bytes (as in tools/narration/collect.mjs). */
export function clipName(text) {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** Clips are kept by language: English in narration/, the meditation's Hindi in narration-hi/. */
const clipURL = (text, folder = 'narration') => new URL(`../../${folder}/${clipName(text)}.m4a`, import.meta.url).href;

function remembered() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

let enabled = remembered();
let speaking = false;
/** What is being read: { parts, index, onPart }. */
let current = null;
/** What the browser would not let us start before the first tap or key press. */
let waiting = null;
let pauseTimer = 0;
/** The request whose voice `pause` is holding. */
let held = null;
const listeners = new Set();

// A single player: phones only let a page start sound by itself on a player that a tap has started once.
const player = new Audio();
player.preload = 'auto';
let unlocked = false;
let silence = null;

function changed() {
  for (const listener of listeners) listener();
}

function setSpeaking(value) {
  if (speaking === value) return;
  speaking = value;
  changed();
}

function finish(request) {
  if (current !== request) return;
  current = null;
  setSpeaking(false);
  request.onPart?.(-1);
}

function playPart(request) {
  if (current !== request) return;
  if (request.index >= request.parts.length) {
    finish(request);
    return;
  }
  player.src = clipURL(request.parts[request.index], request.folder);
  const started = player.play();
  started?.then(() => {
    if (current !== request) return;
    unlocked = true;
    setSpeaking(true);
    request.onPart?.(request.index);
  }, error => {
    if (current !== request) return;
    if (error.name === 'NotAllowedError') {
      // Sound is not allowed until the page has been tapped: start then, from the beginning.
      current = null;
      waiting = request;
      setSpeaking(false);
    } else if (error.name !== 'AbortError') {
      next(request);
    }
  });
}

/** Move on to the following text (straight away when a clip is missing). */
function next(request, pause = 0) {
  if (current !== request) return;
  request.index += 1;
  clearTimeout(pauseTimer);
  if (pause && request.index < request.parts.length) pauseTimer = setTimeout(() => playPart(request), pause * 1000);
  else playPart(request);
}

player.addEventListener('ended', () => {
  if (current && player.src !== silence) next(current, PAUSE);
});
player.addEventListener('error', () => {
  if (current && player.src !== silence) next(current);
});

function begin(request) {
  clearTimeout(pauseTimer);
  waiting = null;
  current = request;
  request.index = 0;
  playPart(request);
}

/** A moment of silence as a sound file, to start the player from a tap before there is anything to say. */
function silentClip() {
  const samples = 800, bytes = new Uint8Array(44 + samples), view = new DataView(bytes.buffer);
  const text = (offset, value) => [...value].forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + samples, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true); view.setUint32(28, 8000, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true);
  text(36, 'data'); view.setUint32(40, samples, true);
  bytes.fill(128, 44);
  return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
}

const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'];
function onGesture() {
  if (waiting) {
    begin(waiting);
  } else if (!unlocked && !current && enabled) {
    silence ??= silentClip();
    player.src = silence;
    player.play().then(() => { unlocked = true; }, () => {});
  }
  if (unlocked) GESTURES.forEach(type => window.removeEventListener(type, onGesture, true));
}
GESTURES.forEach(type => window.addEventListener(type, onGesture, true));

export const narrator = {
  get enabled() { return enabled; },
  get speaking() { return speaking; },

  /**
   * Read one text, or several one after another, if narration is switched on.
   * `onPart(index)` is called as each text starts, and with -1 when the reading is over or stopped.
   * `folder` names where the clips are, for text in a language other than English.
   */
  say(texts, { onPart, folder } = {}) {
    narrator.stop();
    if (!enabled) return;
    begin({ parts: [texts].flat(), index: 0, onPart, folder });
  },

  stop() {
    clearTimeout(pauseTimer);
    waiting = null;
    held = null;
    const request = current;
    current = null;
    if (!player.paused) player.pause();
    setSpeaking(false);
    request?.onPart?.(-1);
  },

  /** Hold the voice where it is (`resume` carries on from there). */
  pause() {
    if (!current || player.paused) return;
    held = current;
    player.pause();
  },

  resume() {
    if (!held || held !== current) return;
    held = null;
    player.play().catch(() => {});
  },

  setEnabled(value) {
    if (!value) narrator.stop();
    if (enabled === value) return;
    enabled = value;
    try {
      localStorage.setItem(STORAGE_KEY, value ? 'on' : 'off');
    } catch { /* private browsing: the choice just is not remembered */ }
    changed();
  },

  /** Call `listener` whenever narration is switched on or off, or starts or stops speaking. */
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

/**
 * The speaker button. While the voice is reading, pressing it switches narration off;
 * otherwise it switches narration on and calls `read` to read the screen from the start.
 * Returns { element, dispose }.
 */
export function narrationButton(read) {
  const element = h('button', { class: 'narration-button', type: 'button' });
  const render = () => {
    const on = narrator.enabled, busy = narrator.speaking;
    fill(element, icon(on ? 'volume-2' : 'volume-x', { size: 18 }));
    element.classList.toggle('on', on);
    element.classList.toggle('speaking', busy);
    element.setAttribute('aria-label', busy ? 'Stop reading aloud' : on ? 'Read this aloud again' : 'Read aloud');
    element.setAttribute('aria-pressed', on ? 'true' : 'false');
    element.title = busy ? 'Stop reading aloud' : 'Read aloud';
  };
  element.addEventListener('click', event => {
    event.stopPropagation();
    if (narrator.speaking) {
      narrator.setEnabled(false);
    } else {
      narrator.setEnabled(true);
      read();
    }
  });
  render();
  const unsubscribe = narrator.subscribe(render);
  return { element, dispose: unsubscribe };
}
