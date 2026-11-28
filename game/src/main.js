// Boot: grab the canvas, read the seed and the optional screenshot scene from
// the query string, build the game and let it run. When a scene is staged,
// window.__shotReady flips true once the scene has actually been painted.

import { Game } from './game.js';
import { applyShot, shotFromSearch } from './shots.js';

const canvas = document.getElementById('game');
const { shot, seed } = shotFromSearch(window.location.search);

const game = new Game(canvas, { seed });
window.game = game;

if (shot) {
  window.__shotReady = false;
  applyShot(game, shot);
  let painted = 0;
  const announce = () => {
    painted += 1;
    if (painted >= 4) {
      window.__shotReady = true;
    } else {
      requestAnimationFrame(announce);
    }
  };
  requestAnimationFrame(announce);
} else {
  window.__shotReady = true;
  canvas.focus?.();
}
