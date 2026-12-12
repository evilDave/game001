import { TOUCH_CONFIG } from './config/touch';
import { GAME_CONFIG } from './config/game';
import type { PlayerController } from './player';

function element<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} in index.html`);
  return el as T;
}

/**
 * On-screen controls for touch screens: a joystick fixed in the bottom-left corner walks (any
 * push walks at full speed), dragging anywhere else on the view looks around, and a pause button
 * leaves the game. They are shown only while the body has the `touch-mode` class.
 */
export class TouchControls {
  private readonly joystick = element<HTMLDivElement>('joystick');
  private readonly knob = element<HTMLDivElement>('joystick-knob');
  private readonly pauseButton = element<HTMLButtonElement>('pause-button');
  private joystickPointer: number | undefined;
  private lookPointer: { id: number; x: number; y: number } | undefined;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly player: PlayerController,
    onPause: () => void,
  ) {
    const { joystick, opacity } = TOUCH_CONFIG;
    document.documentElement.style.setProperty('--touch-opacity', String(opacity));
    document.documentElement.style.setProperty('--joystick-margin', `${joystick.marginPx}px`);
    this.joystick.style.width = this.joystick.style.height = `${joystick.diameterPx}px`;
    this.knob.style.width = this.knob.style.height = `${joystick.knobDiameterPx}px`;
    this.pauseButton.textContent = GAME_CONFIG.text.pauseButton;

    this.joystick.addEventListener('pointerdown', (e) => {
      if (this.joystickPointer !== undefined) return;
      this.joystickPointer = e.pointerId;
      this.joystick.setPointerCapture(e.pointerId);
      this.moveJoystick(e);
    });
    this.joystick.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.joystickPointer) this.moveJoystick(e);
    });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      this.joystick.addEventListener(type, (e) => {
        if (e.pointerId === this.joystickPointer) this.releaseJoystick();
      });
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || this.lookPointer) return;
      this.lookPointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookPointer?.id) return;
      this.player.look(
        e.clientX - this.lookPointer.x,
        e.clientY - this.lookPointer.y,
        TOUCH_CONFIG.lookSensitivityDegrees,
      );
      this.lookPointer.x = e.clientX;
      this.lookPointer.y = e.clientY;
    });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      canvas.addEventListener(type, (e) => {
        if (e.pointerId === this.lookPointer?.id) this.lookPointer = undefined;
      });
    }

    this.pauseButton.addEventListener('click', onPause);
  }

  /** Let go of everything, for pausing or the end of a round. */
  release() {
    this.releaseJoystick();
    this.lookPointer = undefined;
  }

  private moveJoystick(e: PointerEvent) {
    const box = this.joystick.getBoundingClientRect();
    const radius = box.width / 2;
    let dx = e.clientX - (box.left + radius);
    let dy = e.clientY - (box.top + radius);
    const distance = Math.hypot(dx, dy);
    if (distance < radius * TOUCH_CONFIG.joystick.deadZoneShare) {
      this.player.setMoveInput(0, 0);
    } else {
      // Screen up is forward. The player walks at full speed whatever the push.
      this.player.setMoveInput(-dy / distance, dx / distance);
    }
    // The knob stays inside the base.
    if (distance > radius) {
      dx *= radius / distance;
      dy *= radius / distance;
    }
    this.knob.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px)`;
  }

  private releaseJoystick() {
    this.joystickPointer = undefined;
    this.knob.style.transform = 'translate(-50%, -50%)';
    this.player.setMoveInput(0, 0);
  }
}
