import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { buildLevel } from './level/buildLevel';
import { cellCenter, facingToYaw, parseLevel } from './level/level';
import { LEVEL_0 } from './level/level0';
import { PlayerController } from './player';
import { RoomHum } from './audio/roomHum';

const canvas = document.getElementById('renderCanvas') as HTMLCanvasElement;
const overlay = document.getElementById('overlay') as HTMLElement;

const engine = new Engine(canvas, true, { stencil: true });
const scene = new Scene(engine);
scene.clearColor = new Color4(0, 0, 0, 1);

const level = parseLevel(LEVEL_0);
buildLevel(scene, level);

const camera = new FreeCamera('camera', Vector3.Zero(), scene);
camera.minZ = 0.05;
camera.fov = 1.0; // vertical, radians (about 57 degrees)

const start = cellCenter(level, level.spawn);
const player = new PlayerController(scene, camera, canvas, {
  ...start,
  yaw: facingToYaw(level.spawn.facing),
});

const hum = new RoomHum();

// Clicking captures the mouse and starts the audio; Esc releases the mouse (browser default).
overlay.addEventListener('click', () => {
  void canvas.requestPointerLock();
  hum.start();
});
document.addEventListener('pointerlockchange', () => {
  const active = player.isActive;
  overlay.hidden = active;
  if (active) hum.start();
  else hum.pause();
});

engine.runRenderLoop(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.1);
  player.update(dt);
  scene.render();
});

window.addEventListener('resize', () => {
  engine.resize();
});
