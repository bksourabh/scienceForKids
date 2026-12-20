// The whole solar system with the free 3D camera. A port of ExplorerView.swift.
import { h, icon, fill } from './dom.js';
import { stageScreen } from './stageScreen.js';
import { SolarSystemStage } from '../scene/solarSystemStage.js';
import { ALL_BODIES, BODIES } from '../data/bodies.js';
import { narrator, narrationButton } from './narrator.js';

const SPEEDS = [{ value: 0.25, title: 'Slow' }, { value: 1, title: 'Normal' }, { value: 4, title: 'Fast' }, { value: 16, title: 'Super fast' }];

export function explorerScreen(root, { body: startBody = null, navigate, setQuery, onQuery }) {
  const stage = new SolarSystemStage();
  let paused = false, speed = 1;

  // ---- Top bar controls
  const pauseButton = h('button', { class: 'circle-button', type: 'button' });
  const renderPause = () => {
    fill(pauseButton, icon(paused ? 'play' : 'pause', { size: 18, filled: true, strokeWidth: 1.5 }));
    pauseButton.setAttribute('aria-label', paused ? 'Play' : 'Pause');
  };
  pauseButton.addEventListener('click', () => {
    paused = !paused;
    stage.isPaused = paused;
    renderPause();
  });
  renderPause();

  const menu = h('div', { class: 'options-menu glass', hidden: true });
  const optionsButton = h('button', { class: 'circle-button', type: 'button', 'aria-label': 'View options', 'aria-expanded': 'false' },
    icon('sliders-horizontal', { size: 18 }));
  const setMenu = open => {
    menu.hidden = !open;
    optionsButton.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  optionsButton.addEventListener('click', event => {
    event.stopPropagation();
    setMenu(menu.hidden);
  });
  const closeMenu = event => {
    if (!menu.hidden && !menu.contains(event.target)) setMenu(false);
  };
  document.addEventListener('pointerdown', closeMenu);

  const speedGroup = h('div', { class: 'menu-group', role: 'radiogroup', 'aria-label': 'Speed' });
  const renderSpeeds = () => fill(speedGroup, SPEEDS.map(option =>
    h('button', {
      type: 'button', class: 'menu-item', role: 'radio', 'aria-checked': option.value === speed ? 'true' : 'false',
      onclick: () => {
        speed = option.value;
        stage.yearsPerSecond = speed / 24;
        renderSpeeds();
      },
    }, h('span', { text: option.title }), option.value === speed ? icon('check', { size: 16, strokeWidth: 3 }) : null)));
  renderSpeeds();

  const check = (label, get, set) => {
    const button = h('button', { type: 'button', class: 'menu-item', role: 'menuitemcheckbox' });
    const render = () => {
      fill(button, h('span', { text: label }), get() ? icon('check', { size: 16, strokeWidth: 3 }) : null);
      button.setAttribute('aria-checked', get() ? 'true' : 'false');
    };
    button.addEventListener('click', () => {
      set(!get());
      render();
    });
    render();
    return button;
  };
  menu.append(
    h('div', { class: 'menu-heading', text: 'Speed' }), speedGroup,
    h('div', { class: 'divider' }),
    check('Planet names', () => stage.showLabels, value => { stage.showLabels = value; }),
    check('Orbit paths', () => stage.showOrbits, value => { stage.showOrbits = value; }));

  const screen = stageScreen(root, {
    stage, title: 'Explore', onBack: () => navigate('/topic/solarSystem'),
    trailing: [pauseButton, h('div', { class: 'menu-anchor' }, optionsButton, menu)],
  });
  const view = screen.view;

  // ---- Body picker and fact card
  const card = h('section', { class: 'body-card glass', hidden: true, 'aria-live': 'polite' });
  const picker = h('nav', { class: 'body-picker', 'aria-label': 'Choose a body' });
  const chips = new Map();
  for (const body of ALL_BODIES) {
    const chip = h('button', { type: 'button', class: 'body-chip' },
      body.icon
        ? h('span', { class: 'chip-icon', style: { '--tint': body.tint } }, icon(body.icon, { size: 18, strokeWidth: 2.4 }))
        : h('span', { class: body.id === 'sun' ? 'orb glow' : 'orb', style: { '--tint': body.tint } }),
      h('span', { text: body.shortName || body.name }));
    chip.addEventListener('click', () => view?.select(view.selectedBodyID === body.id ? null : body.id));
    chips.set(body.id, chip);
    picker.append(chip);
  }
  screen.overlay.append(card, picker);

  // The buttons wrap onto two rows on wide screens, so the card sits on top of however tall they are.
  const pickerSize = new ResizeObserver(() => {
    screen.overlay.style.setProperty('--picker-height', `${picker.offsetHeight}px`);
    screen.measure?.();
  });
  pickerSize.observe(picker);
  // A mouse wheel scrolls the single row sideways.
  picker.addEventListener('wheel', event => {
    if (picker.scrollWidth <= picker.clientWidth || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    event.preventDefault();
    picker.scrollLeft += event.deltaY;
  }, { passive: false });

  let listen = null;
  const renderSelection = id => {
    const body = id ? BODIES[id] : null;
    for (const [bodyID, chip] of chips) {
      chip.classList.toggle('selected', bodyID === id);
      chip.setAttribute('aria-pressed', bodyID === id ? 'true' : 'false');
    }
    stage.isCloseUp = !!body;
    stage.selectedID = id;
    card.hidden = !body;
    setQuery({ body: id });
    listen?.dispose();
    listen = null;
    if (!body) narrator.stop();
    if (body) {
      const readAloud = () => narrator.say(`${body.name}\n${body.tagline}\n${body.story}`);
      listen = narrationButton(readAloud);
      readAloud();
      fill(card,
        h('div', { class: 'body-card-head' },
          h('div', {},
            h('div', { class: 'eyebrow', style: { color: body.tint }, text: body.kind }),
            h('h2', { text: body.name }),
            h('p', { class: 'tagline', text: body.tagline })),
          h('div', { class: 'body-card-buttons' }, listen.element,
            h('button', { class: 'close-button', type: 'button', 'aria-label': 'Close', onclick: () => view.select(null) }, icon('x', { size: 15, strokeWidth: 3 })))),
        h('p', { class: 'story-text', text: body.story }),
        h('div', { class: 'fact-grid' }, body.facts.map(fact =>
          h('div', { class: 'fact' },
            h('span', { class: 'fact-icon', style: { color: body.tint } }, icon(fact.icon, { size: 16 })),
            h('div', {}, h('div', { class: 'fact-label', text: fact.label }), h('div', { class: 'fact-value', text: fact.value }))))));
      chips.get(id)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
    screen.measure?.();
  };

  if (view) {
    screen.setPanels([card, picker]);
    view.onSelect = renderSelection;
    if (startBody && BODIES[startBody]) view.select(startBody);
    // The address was changed while the explorer is open: visit the body it names.
    onQuery?.(query => {
      const id = BODIES[query.get('body')] ? query.get('body') : null;
      if (id !== view.selectedBodyID) view.select(id);
      else setQuery({ body: id });
    });
  }

  return () => {
    narrator.stop();
    listen?.dispose();
    document.removeEventListener('pointerdown', closeMenu);
    pickerSize.disconnect();
    screen.dispose();
  };
}
