import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Tools } from '@babylonjs/core/Misc/tools';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { buildLevel } from './level/buildLevel';
import { cellCenter, facingToYaw, parseLevel } from './level/level';
import { LEVEL_0 } from './level/level0';
import { PlayerController } from './player';
import { RoomHum } from './audio/roomHum';
import { CAMERA_CONFIG } from './config/camera';
import { RENDERING_CONFIG } from './config/rendering';
import { GAME_CONFIG } from './config/game';
import { EscapeRound } from './escapeRound';
import { Hud } from './hud';
import { TouchControls } from './touchControls';
import { TOUCH_CONFIG } from './config/touch';

const canvas = document.getElementById('renderCanvas') as HTMLCanvasElement;
const overlay = document.getElementById('overlay') as HTMLElement;
const endScreen = document.getElementById('end-screen') as HTMLElement;
const endText = document.getElementById('end-text') as HTMLElement;
const playAgain = document.getElementById('play-again') as HTMLButtonElement;
playAgain.textContent = GAME_CONFIG.text.playAgain;

// Touch controls are offered on any touch screen; phones and tablets (touch first) are told to
// tap, devices with both a mouse and a touch screen may do either.
const hasTouch = navigator.maxTouchPoints > 0;
const touchFirst = hasTouch && window.matchMedia('(pointer: coarse)').matches;
const { enter, hint } = GAME_CONFIG.text;
(document.getElementById('enter-title') as HTMLElement).textContent = touchFirst
  ? enter.touch
  : hasTouch
    ? enter.either
    : enter.mouse;
const hints = touchFirst ? [hint.touch] : hasTouch ? [hint.mouse, hint.touch] : [hint.mouse];
(document.getElementById('enter-hints') as HTMLElement).replaceChildren(
  ...hints.map((text) => {
    const p = document.createElement('p');
    p.className = 'hint';
    p.textContent = text;
    return p;
  }),
);

const engine = new Engine(canvas, RENDERING_CONFIG.antialias);
const scene = new Scene(engine);
scene.clearColor = Color4.FromHexString(RENDERING_CONFIG.clearColor);

const level = parseLevel(LEVEL_0);
const built = buildLevel(scene, level);

const camera = new FreeCamera('camera', Vector3.Zero(), scene);
camera.minZ = CAMERA_CONFIG.nearClipMetres;
camera.fov = Tools.ToRadians(CAMERA_CONFIG.fieldOfViewDegrees);

const start = { ...cellCenter(level, level.spawn), yaw: facingToYaw(level.spawn.facing) };
const player = new PlayerController(scene, camera, canvas, start);

const hum = new RoomHum(level.theme.audio.hum);

/** Minutes and seconds, like 3:07. */
function formatTime(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

let escaped = false;
const hud = new Hud(() => round.interact());
const round = new EscapeRound(scene, level, built, camera, player, hud, (seconds) => {
  escaped = true;
  // Walking through the light takes the player back to where they started.
  player.reset(start);
  endText.textContent = GAME_CONFIG.text.escaped.replace('{time}', formatTime(seconds));
  endScreen.hidden = false;
  document.exitPointerLock();
  leaveTouchPlay();
});
round.start();

/** Show the start screen and play the hum to match whether the player is in the game. */
function refresh() {
  const active = player.isActive;
  overlay.hidden = active || escaped;
  if (active) hum.start();
  else hum.pause();
}

/** Stop playing by touch: from the pause button, switching apps, or escaping. */
function leaveTouchPlay() {
  player.setTouchActive(false);
  touchControls.release();
  refresh();
}
const touchControls = new TouchControls(canvas, player, leaveTouchPlay);

// Whether the last press was a finger or a mouse decides how the player enters the game.
let lastPointerType = 'mouse';
document.addEventListener('pointerdown', (e) => (lastPointerType = e.pointerType), true);

// A click captures the mouse (Esc releases it, the browser default). A tap starts touch play,
// fullscreen where the browser allows it. Either one also starts the audio.
function enterGame() {
  const touch = hasTouch && lastPointerType === 'touch';
  document.body.classList.toggle('touch-mode', touch);
  hud.setTouchMode(touch);
  if (touch) {
    if (TOUCH_CONFIG.fullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        // Not allowed here (most iPhones): play in the normal browser view.
      });
    }
    player.setTouchActive(true);
  } else {
    void canvas.requestPointerLock();
  }
  hum.start();
  refresh();
}
overlay.addEventListener('click', enterGame);
playAgain.addEventListener('click', () => {
  escaped = false;
  endScreen.hidden = true;
  player.reset(start);
  round.start();
  enterGame();
});
document.addEventListener('pointerlockchange', refresh);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leaveTouchPlay();
});

engine.runRenderLoop(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, RENDERING_CONFIG.maxFrameTimeSeconds);
  player.update(dt);
  round.update(dt);
  scene.render();
});

window.addEventListener('resize', () => {
  engine.resize();
});
