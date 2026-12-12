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

const canvas = document.getElementById('renderCanvas') as HTMLCanvasElement;
const overlay = document.getElementById('overlay') as HTMLElement;
const endScreen = document.getElementById('end-screen') as HTMLElement;
const endText = document.getElementById('end-text') as HTMLElement;
const playAgain = document.getElementById('play-again') as HTMLButtonElement;
playAgain.textContent = GAME_CONFIG.text.playAgain;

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
const round = new EscapeRound(scene, level, built, camera, player, new Hud(), (seconds) => {
  escaped = true;
  // Walking through the light takes the player back to where they started.
  player.reset(start);
  endText.textContent = GAME_CONFIG.text.escaped.replace('{time}', formatTime(seconds));
  endScreen.hidden = false;
  document.exitPointerLock();
});
round.start();

// Clicking captures the mouse and starts the audio; Esc releases the mouse (browser default).
function enterGame() {
  void canvas.requestPointerLock();
  hum.start();
}
overlay.addEventListener('click', enterGame);
playAgain.addEventListener('click', () => {
  escaped = false;
  endScreen.hidden = true;
  player.reset(start);
  round.start();
  enterGame();
});
document.addEventListener('pointerlockchange', () => {
  const active = player.isActive;
  overlay.hidden = active || escaped;
  if (active) hum.start();
  else hum.pause();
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
