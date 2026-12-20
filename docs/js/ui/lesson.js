// Common layout for every lesson: the scene fills the screen, with an interactive widget and
// the step-by-step story in a panel. A port of LessonScaffold.swift.
import { h, icon, fill } from './dom.js';
import { stageScreen } from './stageScreen.js';
import { lessonById } from '../data/lessons.js';
import { lessonNumber } from '../data/topics.js';
import { LESSON_MODULES } from '../lessons/index.js';
import { narrator, narrationButton } from './narrator.js';

export function lessonScreen(root, { id, step: startStep = 0, navigate, setQuery, onQuery }) {
  const lesson = lessonById(id);
  if (!lesson) {
    navigate('/');
    return () => {};
  }
  const back = () => navigate(`/topic/${lesson.topic}`);
  let disposed = false;
  let screen = null, api = null, listen = null;
  const loading = h('main', { class: 'stage-screen' }, h('div', { class: 'stage-loading', text: 'Loading…' }));
  root.append(loading);

  const onKey = event => {
    if (event.target.closest?.('input, select, textarea')) return;
    if (event.key === 'ArrowRight') go(1);
    if (event.key === 'ArrowLeft') go(-1);
  };
  let go = () => {};
  /** Show the step named in the address, when it is changed while the lesson is open. */
  let jump = value => { startStep = value; };
  onQuery?.(query => jump(Number(query.get('step')) || 0));

  LESSON_MODULES[id]().then(module => {
    if (disposed) return;
    loading.remove();
    const definition = module.default;
    const stage = definition.createStage();
    const steps = lesson.steps;
    let step = Math.min(Math.max(startStep, 0), steps.length - 1);
    // Put right an address that asked for a step this lesson does not have.
    setQuery({ step: step || null });
    let storyHidden = false;

    screen = stageScreen(root, {
      stage, title: lesson.shortTitle, subtitle: `Lesson ${lessonNumber(lesson)}`, onBack: back,
    });

    // ---- Panel
    const widget = h('div', { class: 'lesson-widget' });
    const badge = h('span', { class: 'step-badge', style: { background: `linear-gradient(180deg, ${lesson.colors[0]}, ${lesson.colors[1]})` } });
    const stepTitle = h('h2', { class: 'step-title' });
    const chevron = icon('chevron-down', { size: 16, strokeWidth: 3 });
    const storyToggle = h('button', { class: 'story-toggle', type: 'button', 'aria-expanded': 'true' }, badge, stepTitle, chevron);
    const text = h('p', { class: 'step-text' });
    const readAloud = () => narrator.say(`${steps[step].title}\n${steps[step].text}`);
    listen = narrationButton(readAloud);
    const dots = h('div', { class: 'step-dots', role: 'img', style: { '--tint': lesson.colors[0] } });
    const previous = h('button', { class: 'pill-button ghost', type: 'button', 'aria-label': 'Previous step' }, icon('arrow-left', { size: 18 }));
    const next = h('button', { class: 'pill-button', type: 'button' });
    const panel = h('section', { class: 'lesson-panel glass', 'aria-label': 'Lesson' },
      widget,
      h('div', { class: 'divider' }),
      h('div', { class: 'story' }, h('div', { class: 'story-head' }, storyToggle, listen.element), text, h('div', { class: 'step-nav' }, previous, dots, next)));
    screen.overlay.append(panel);
    screen.setPanels([panel]);

    const render = () => {
      badge.textContent = step + 1;
      stepTitle.textContent = steps[step].title;
      text.textContent = steps[step].text;
      text.hidden = storyHidden;
      storyToggle.setAttribute('aria-expanded', storyHidden ? 'false' : 'true');
      storyToggle.setAttribute('aria-label', `${steps[step].title}. ${storyHidden ? 'Show the explanation' : 'Hide the explanation'}`);
      chevron.style.transform = storyHidden ? 'rotate(180deg)' : '';
      fill(dots, steps.map((_, index) => h('span', { class: index === step ? 'dot current' : 'dot' })));
      dots.setAttribute('aria-label', `Step ${step + 1} of ${steps.length}`);
      previous.disabled = step === 0;
      const last = step === steps.length - 1;
      fill(next, h('span', { text: last ? 'Done' : 'Next' }), icon(last ? 'check' : 'arrow-right', { size: 18, strokeWidth: 2.6 }));
    };

    const setStep = value => {
      step = value;
      setQuery({ step: step || null });
      render();
      text.classList.remove('fade-in');
      void text.offsetWidth;
      text.classList.add('fade-in');
      api?.configure(step);
      readAloud();
    };
    go = delta => {
      const target = step + delta;
      if (target < 0) return;
      if (target >= steps.length) back();
      else setStep(target);
    };
    jump = value => {
      const target = Math.min(Math.max(value, 0), steps.length - 1);
      if (target !== step) setStep(target);
      else setQuery({ step: step || null });
    };
    previous.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));
    storyToggle.addEventListener('click', () => {
      storyHidden = !storyHidden;
      render();
    });

    render();
    if (screen.view) {
      api = definition.setup({ stage, controller: screen.view, widget });
      api.configure(step);
      if (api.tick) screen.view.onTick = dt => api.tick(dt);
    }
    if (!widget.childNodes.length) panel.classList.add('no-widget');
    screen.measure?.();
    readAloud();
  }).catch(error => {
    console.error(error);
    if (disposed) return;
    fill(loading, h('div', { class: 'stage-fallback glass' },
      h('h2', { text: 'This lesson could not be loaded' }),
      h('p', { text: 'Check your connection and try again.' }),
      h('button', { class: 'pill-button', type: 'button', onclick: back }, h('span', { text: 'Back to lessons' }))));
  });

  window.addEventListener('keydown', onKey);
  return () => {
    disposed = true;
    window.removeEventListener('keydown', onKey);
    narrator.stop();
    listen?.dispose();
    api?.dispose?.();
    screen?.dispose();
    loading.remove();
  };
}
