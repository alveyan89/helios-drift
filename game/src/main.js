/**
 * Entry module for Helios Drift: wires Engine, Renderer, Audio, UI, and input listeners.
 */

import { SoundEngine } from './audio.js';
import { GameEngine } from './engine.js';
import { GameRenderer } from './renderer.js';
import { GameUI } from './ui.js';

const canvas = document.getElementById('game-canvas');
const audio = new SoundEngine();
let ui = null;

const engine = new GameEngine(audio, () => {
  if (ui) ui.render();
});

const renderer = new GameRenderer(canvas);
ui = new GameUI(engine);
ui.render();

// Expose read-only inspection hook for automated testing/telemetry
window.__HELIOS__ = { engine, ui };

function bindControls() {
  document.getElementById('btn-start-game').addEventListener('click', () => {
    audio.unlock();
    engine.started = true;
    audio.playRelay();
    ui.render();
  });

  document.getElementById('btn-scan').addEventListener('click', () => {
    audio.unlock();
    if (engine.mode === 'surface') {
      engine.input.scan = true;
      setTimeout(() => { engine.input.scan = false; }, 1600);
    } else {
      engine.triggerPulseScan();
    }
  });

  document.getElementById('btn-land').addEventListener('click', () => {
    audio.unlock();
    engine.triggerContextAction();
  });

  document.getElementById('btn-autopilot').addEventListener('click', () => {
    audio.unlock();
    engine.engageAutopilotToSelected();
  });

  document.getElementById('btn-brake').addEventListener('click', () => {
    audio.unlock();
    engine.ship.autopilotTarget = null;
    engine.ship.vx *= 0.25;
    engine.ship.vy *= 0.25;
    engine.statusBanner = 'Thrusters stabilized.';
    ui.render();
  });

  document.getElementById('btn-codex').addEventListener('click', () => {
    audio.unlock();
    engine.openModal(engine.modal === 'codex' ? null : 'codex');
  });

  document.getElementById('btn-drydock').addEventListener('click', () => {
    audio.unlock();
    engine.openModal(engine.modal === 'drydock' ? null : 'drydock');
  });

  document.getElementById('btn-mute').addEventListener('click', () => {
    audio.toggleMute();
    ui.render();
  });

  document.getElementById('btn-new-seed').addEventListener('click', () => {
    audio.unlock();
    engine.initGame(engine.seed + 13, true);
  });

  document.getElementById('modal-close').addEventListener('click', () => {
    engine.closeModal();
  });

  canvas.addEventListener('click', (ev) => {
    audio.unlock();
    if (!engine.started || engine.ended || engine.modal) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ev.clientX - rect.left;
    const cy = ev.clientY - rect.top;

    if (engine.mode === 'surface' && engine.surface) {
      const camX = Math.max(0, Math.min(engine.surface.worldWidth - rect.width, engine.surface.rover.x - rect.width * 0.42));
      const worldX = cx + camX;
      // If clicking near an unscanned outcrop, drive toward it and start scan
      for (const node of engine.surface.outcrops) {
        if (!node.scanned && Math.abs(node.x - worldX) < 42) {
          engine.surface.rover.targetX = node.x;
          if (Math.abs(node.x - engine.surface.rover.x) < 115) {
            engine.surface.rover.scanningId = node.id;
          }
          return;
        }
      }
      engine.surface.rover.targetX = worldX;
      return;
    }

    const worldX = cx - rect.width * 0.5 + engine.camera.x;
    const worldY = cy - rect.height * 0.5 + engine.camera.y;
    engine.setCoursePoint(worldX, worldY);
  });

  window.addEventListener('keydown', (ev) => {
    const key = ev.key.toLowerCase();
    if (key === 'w' || key === 'arrowup') engine.input.up = true;
    if (key === 's' || key === 'arrowdown') engine.input.down = true;
    if (key === 'a' || key === 'arrowleft') engine.input.left = true;
    if (key === 'd' || key === 'arrowright') engine.input.right = true;
    if (key === 'x') engine.input.brake = true;

    if (ev.code === 'Space') {
      ev.preventDefault();
      audio.unlock();
      engine.input.scan = true;
      if (engine.mode === 'flight') engine.triggerPulseScan();
    } else if (key === 'e') {
      audio.unlock();
      engine.triggerContextAction();
    } else if (key === 'f') {
      audio.unlock();
      engine.engageAutopilotToSelected();
    } else if (key === 'c') {
      engine.openModal(engine.modal === 'codex' ? null : 'codex');
    } else if (key === 'u') {
      engine.openModal(engine.modal === 'drydock' ? null : 'drydock');
    } else if (key === 'm') {
      audio.toggleMute();
      ui.render();
    } else if (key === 'escape') {
      engine.closeModal();
    }
  });

  window.addEventListener('keyup', (ev) => {
    const key = ev.key.toLowerCase();
    if (key === 'w' || key === 'arrowup') engine.input.up = false;
    if (key === 's' || key === 'arrowdown') engine.input.down = false;
    if (key === 'a' || key === 'arrowleft') engine.input.left = false;
    if (key === 'd' || key === 'arrowright') engine.input.right = false;
    if (key === 'x') engine.input.brake = false;
    if (ev.code === 'Space') engine.input.scan = false;
  });
}

bindControls();

let lastFrame = performance.now();
let uiTimer = 0;

function tick(now) {
  const dt = (now - lastFrame) / 1000;
  lastFrame = now;

  engine.step(dt);
  renderer.render(engine);

  uiTimer += dt;
  if (uiTimer >= 0.14) {
    uiTimer = 0;
    ui.render();
  }
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
