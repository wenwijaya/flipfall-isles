// Boot and the one loop. Input is read every frame; the run advances in fixed 1/60 s steps; the
// renderer paints the world and the HUD. ?seed=N picks the world (default 7). ?shot=start|play|
// flip|end stages that scene, paints it twice and sets window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import {
  ACTION_CONFIRM, ACTION_FLIP, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput,
} from './input.js';
import { createRenderer, screenToWorld } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 7;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const audio = createAudio();
const game = createGame(seed, audio);
const renderer = createRenderer(canvas);
// A handle for poking at the run from the console (and for the screenshot script).
window.__flipfall = game;

function runShot(name) {
  stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, { width: 1280, height: 720 });
  let accumulator = 0;
  let last = performance.now();
  let clock = 0;

  function startRun() {
    game.reset();
    game.mode = MODE_PLAY;
    input.clearMouse();
  }

  function handleActions(actions) {
    if (actions === 0) return;
    audio.unlock();
    const mode = game.mode;
    if (actions & ACTION_MUTE) audio.toggleMute();
    if (actions & ACTION_RESTART) {
      startRun();
      return;
    }
    if (mode === MODE_PLAY) {
      if (actions & ACTION_FLIP) game.flipGravity();
      if (actions & ACTION_PAUSE) game.mode = MODE_PAUSED;
      return;
    }
    if (mode === MODE_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) game.mode = MODE_PLAY;
      return;
    }
    if (actions & ACTION_CONFIRM) startRun();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    clock += Math.min((now - last) / 1000, MAX_FRAME);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    handleActions(input.takeActions());
    const slot = input.takeSlot();
    const place = input.takePlace();
    const dig = input.digging();
    const pointer = screenToWorld(game, input.mouse.x, input.mouse.y);

    while (accumulator >= STEP) {
      game.step(STEP, {
        move: input.move(),
        jump: input.jump(),
        dig,
        place,
        slot,
        pointer,
      });
      accumulator -= STEP;
    }
    renderer.draw(game, clock);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.mode === MODE_PLAY) game.mode = MODE_PAUSED;
  });
  window.addEventListener('pointerdown', () => audio.unlock(), { once: false });
  window.addEventListener('keydown', () => audio.unlock(), { once: false });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
