// Where each lesson's interactive scene lives. Loaded on demand so the first page stays light.
//
// A lesson module's default export is:
//   {
//     createStage(): Stage,
//     setup({ stage, controller, widget }): { configure(step), tick?(dt), dispose?() }
//   }
// `controller` is the StageView (camera: follow / setPose), `widget` is the empty element at the
// top of the lesson panel to fill with controls. `configure` runs for the first step and on every
// step change; `tick` runs every frame.
export const LESSON_MODULES = {
  orbit: () => import('./orbit.js'),
  rotation: () => import('./rotation.js'),
  seasons: () => import('./seasons.js'),
  magnet: () => import('./magnet.js'),
  bigBang: () => import('./bigBang.js'),
  galaxies: () => import('./galaxies.js'),
  milkyWay: () => import('./milkyWay.js'),
  andromeda: () => import('./andromeda.js'),
  nebula: () => import('./nebula.js'),
  stars: () => import('./stars.js'),
  blackHole: () => import('./blackHole.js'),
};
