import type { Scene } from '@babylonjs/core/scene';
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
// Side effect: lets the scene pick meshes along a ray.
import '@babylonjs/core/Culling/ray';
import { GAME_CONFIG } from './config/game';
import { CONTROLS_CONFIG } from './config/controls';
import { cellCenter, isFloor, type Level } from './level/level';
import type { BuiltLevel } from './level/buildLevel';
import type { PlayerController } from './player';
import type { Prop } from './props';
import type { Random } from './random';
import type { Hud } from './hud';
import { ExitDoor } from './exitDoor';
import { IntoTheLight } from './intoTheLight';
import type { Minimap } from './minimap';
import { Creature } from './creature';
import type { CreaturePlace } from './creatureMind';
import { CREATURE_CONFIG } from './config/creature';
import type { CreatureSounds } from './audio/creatureSounds';
import type { KeyHearing, KeySoundLevels, KeySounds } from './audio/keySounds';
import type { LookSound } from './audio/lookSound';
import type { CrackSound } from './audio/crackSound';
import { KeyGlitch } from './keyGlitch';
import { hasLineOfSight } from './level/sight';
import { chairRowFootprint, isNear } from './level/chairs';
import { walkingDistanceAt, walkingDistances } from './level/walkingDistance';
import { dev } from './dev/devSettings';
import { SinglePlayerRules, type RoundActions, type RoundRules } from './roundRules';

/** The player's id for the creature, playing alone. */
const SOLO_PLAYER = 0;

/** For the key's sounds once it is gone. */
const NOTHING_TO_HEAR: KeyHearing = {
  present: false,
  walkingMetres: Infinity,
  straightMetres: Infinity,
  clearView: false,
};

/**
 * One round of the game: office objects are scattered over the floor, and one of them, which
 * looks like the rest but now and then glitches and buzzes with static, is secretly the key. Looking closer at it takes the key, and a crack of
 * light appears on a random wall. Walking into the light escapes (it pulls the player in); being caught by the creature
 * that roams the maze loses. The clock runs only while the
 * player is in the game. Each round is played on a freshly generated level.
 *
 * Who gets the key, where the crack appears and who may leave through it are decided by the
 * round's rules (RoundRules): alone, or with others. The round carries them out (RoundActions).
 */
export class EscapeRound implements RoundActions {
  private readonly creature: Creature;
  private readonly keyGlitch: KeyGlitch;
  private random: Random = Math.random;
  private level: Level | undefined;
  private built: BuiltLevel | undefined;
  private colliders = new Set<AbstractMesh>();
  private props: Prop[] = [];
  private propOfMesh = new Map<AbstractMesh, Prop>();
  /** The doors to nowhere, and what looking closer at each says. */
  private doorLines = new Map<AbstractMesh, string>();
  private keyProp: Prop | undefined;
  /** How far it is to walk to the key's object from each floor cell, metres (for its sounds). */
  private keyWalking = new Float64Array(0);
  private door: ExitDoor | undefined;
  /** Being pulled into the light, once the player has reached it. */
  private intoLight: IntoTheLight | undefined;
  private rules: RoundRules = new SinglePlayerRules(this, Math.random);
  private hasKey = false;
  /** Whether the player was within reach of the crack last frame. */
  private atExit = false;
  private finished = false;
  /** The player's choice of playing with the creature or without it, for the whole round. */
  private withCreature = true;
  /**
   * False for a level that has no creature at all (a level without one, or multiplayer): it is
   * not even started.
   */
  private creatureAllowed = true;
  /** False on a guest's browser until the host has said where the creature is. */
  private creatureShown = true;
  /** The clock, seconds: in single-player it runs only while the player is in the game. */
  private elapsedSeconds = 0;
  /**
   * In multiplayer the clock never stops until the round ends, even while this player is out of
   * the game or the page is hidden: it runs from this time (performance.now(), milliseconds).
   */
  private clockStartedAt: number | undefined;

  constructor(
    private readonly scene: Scene,
    private readonly camera: FreeCamera,
    private readonly player: PlayerController,
    private readonly hud: Hud,
    private readonly minimap: Minimap,
    private readonly sounds: CreatureSounds,
    private readonly keySounds: KeySounds,
    /** The sounds of looking closer at an ordinary object, and of the crack appearing. */
    private readonly effects: { look: LookSound; crack: CrackSound },
    /** Called once, when the player reaches the light and starts being pulled into it. */
    private readonly onEscaping: () => void,
    /** Called once, when the player has gone into the light, with the time taken in seconds. */
    private readonly onEscape: (seconds: number) => void,
    /** Called once, when the creature catches the player, with the time taken in seconds. */
    private readonly onCaught: (seconds: number) => void,
  ) {
    this.creature = new Creature(scene);
    this.keyGlitch = new KeyGlitch(scene);

    // Only while the mouse is captured: the click that captures it does not count, and taps on a
    // touch screen (which can also send mouse events) never do.
    document.addEventListener('mousedown', (e) => {
      if (document.pointerLockElement && e.button === CONTROLS_CONFIG.interactMouseButton) {
        this.interact();
      }
    });
  }

  /**
   * Clear the last level and set up a new one, freshly built, `seconds` into the round (0 for a
   * new round; the time so far when moving on to the next level). Without `creatureAllowed` (a
   * level without the creature, or multiplayer) the creature is left out entirely: not started,
   * so it draws none of the level's random numbers, and never seen, heard or shown on the map.
   * `rules` decide the key and the exit: by default, the single-player rules.
   */
  start(
    level: Level,
    built: BuiltLevel,
    random: Random,
    creatureAllowed = true,
    rules: RoundRules = new SinglePlayerRules(this, random),
    seconds = 0,
  ) {
    for (const prop of this.props) prop.mesh.dispose();
    this.door?.dispose();
    this.door = undefined;
    this.intoLight = undefined;
    this.props = [];
    this.propOfMesh.clear();
    this.rules = rules;
    this.hasKey = false;
    this.atExit = false;
    this.finished = false;
    this.elapsedSeconds = seconds;
    this.clockStartedAt = undefined;
    this.hud.reset();
    this.minimap.start(level);

    this.level = level;
    this.built = built;
    this.colliders = new Set(built.colliders);
    this.doorLines = new Map(built.doors);
    this.random = random;
    this.placeProps(level, built);
    this.keyProp = this.makeKey(built);
    if (this.keyProp) this.keyWalking = walkingDistances(level, this.keyProp);
    this.keyGlitch.start(this.keyProp);
    this.creatureAllowed = creatureAllowed;
    // The host's browser or a player alone moves it; a guest draws the host's, once it is heard of.
    this.creatureShown = rules.creatureRole !== 'guest';
    if (creatureAllowed && rules.creatureRole === 'guest') this.creature.follow(level);
    else if (creatureAllowed) this.creature.start(level, random, [this.player.position]);
    this.sounds.reset(this.creature.metresWalked);
  }

  /**
   * Run this round's clock without stopping (a multiplayer round), from `seconds` already gone:
   * 0 for the host starting it, or the host's time for a player joining it under way.
   */
  runClockFrom(seconds: number) {
    this.clockStartedAt = performance.now() - seconds * 1000;
  }

  /** How long this round has been played, seconds. */
  get seconds(): number {
    return this.clockStartedAt === undefined
      ? this.elapsedSeconds
      : (performance.now() - this.clockStartedAt) / 1000;
  }

  /** Play this round with the creature, or without it (it is hidden and harmless). */
  setWithCreature(withCreature: boolean) {
    this.withCreature = withCreature;
  }

  /** Advance by dt seconds. */
  update(dt: number) {
    const active = this.player.isActive;
    // The creature can be left out by the player's choice, or taken out from the dev menu.
    const creatureOn = this.withCreature && this.creatureAllowed && dev.creature;
    // In multiplayer the host moves it for everyone even once this player is out of the level.
    const spotted = this.runCreature(dt, creatureOn, active);
    const creatureShown = creatureOn && this.creatureShown;
    this.creature.setVisible(creatureShown);

    if (this.intoLight && this.door) {
      this.door.update(dt, this.camera);
      if (this.intoLight.update(dt)) {
        this.intoLight = undefined;
        this.onEscape(this.seconds);
      }
      return;
    }
    if (this.finished) return;
    if (active && !creatureShown) {
      this.elapsedSeconds += dt;
      this.sounds.update(dt, Infinity, false, this.creature.metresWalked, false);
    } else if (active) {
      this.elapsedSeconds += dt;
      const player = this.player.position;
      const distance = this.distanceToCreature();
      if (spotted) this.sounds.groan(distance);
      this.sounds.update(
        dt,
        distance,
        this.creature.hasClearViewTo(player),
        this.creature.metresWalked,
        this.creature.isHunting,
      );
    }
    if (dev.revealMap) this.minimap.revealAll();
    const key = this.keyProp;
    this.minimap.showKey(dev.showKey ? key : undefined);
    this.minimap.update(creatureShown ? this.creature.location : undefined);
    this.updateKey(dt);
    this.hud.update(dt);
    const aimed = active ? this.aimedMesh() : undefined;
    this.hud.showPrompt(!!aimed && (this.propOfMesh.has(aimed) || this.doorLines.has(aimed)));

    if (this.door) {
      this.door.update(dt, this.camera);
      const { x, z } = this.player.position;
      const dx = x - this.door.floorPosition.x;
      const dz = z - this.door.floorPosition.z;
      const atExit = Math.hypot(dx, dz) < GAME_CONFIG.exitReachMetres;
      if (atExit && !this.atExit) this.rules.reachedExit();
      this.atExit = atExit;
      if (this.intoLight) {
        // Escaping: the creature's sounds fade with everything else.
        this.sounds.update(dt, Infinity, false, this.creature.metresWalked, false);
        return;
      }
    }

    // Alone it catches the player only while they play; in multiplayer nobody can pause, so it
    // catches them whenever the rules allow (add-creature-to-multiplayer design.md decision 6).
    const catchable = this.rules.creatureRole === 'alone' ? active : this.rules.mayBeCaught;
    if (
      catchable &&
      creatureShown &&
      this.distanceToCreature() < CREATURE_CONFIG.catchDistanceMetres
    ) {
      this.end();
      this.rules.caught();
      this.onCaught(this.seconds);
    }
  }

  /**
   * Move the creature, or draw it where the host says, as this browser's part is
   * (`rules.creatureRole`). Returns true if it has just spotted someone, for this player's groan.
   */
  private runCreature(dt: number, on: boolean, active: boolean): boolean {
    if (!on) return false;
    switch (this.rules.creatureRole) {
      case 'alone': {
        // Alone it moves only while the player plays, and stops with the round.
        if (!active || this.finished || this.intoLight) return false;
        const players = new Map([[SOLO_PLAYER, this.player.position]]);
        return this.creature.update(dt, players) !== undefined;
      }
      case 'host': {
        const players = this.rules.huntable();
        if (!players) return false;
        const spotted = this.creature.update(dt, players);
        this.rules.creatureMoved(this.creature.place, this.creature.isHunting, spotted);
        return spotted !== undefined;
      }
      case 'guest': {
        const seen = this.rules.creatureSeen();
        if (seen) {
          this.creature.show(seen.place, seen.hunting);
          this.creatureShown = true;
        }
        return false;
      }
    }
  }

  /** How far the creature is from this player, metres in a straight line. */
  private distanceToCreature(): number {
    const player = this.player.position;
    const creature = this.creature.location;
    return Math.hypot(player.x - creature.x, player.z - creature.z);
  }

  /** The creature spotted someone, as the host says: its groan, as heard from here. */
  creatureGroans() {
    const on = this.withCreature && this.creatureAllowed && dev.creature && this.creatureShown;
    if (on && !this.finished && this.player.isActive) this.sounds.groan(this.distanceToCreature());
  }

  /** Where the creature is and how it stands, if it is in this level and this browser moves it. */
  get creaturePlace(): CreaturePlace | undefined {
    return this.creatureAllowed && this.creature.moves ? this.creature.place : undefined;
  }

  /** Put the creature at `place`, roaming (a host back after a reload). */
  moveCreature(place: CreaturePlace) {
    if (this.creatureAllowed && this.creature.moves) this.creature.moveTo(place);
  }

  /** Whether this player is being pulled into the light. */
  get isEscaping(): boolean {
    return this.intoLight !== undefined;
  }

  /**
   * Stop the round where it is for this player: the creature and the key's sounds stop. Alone,
   * the clock stops with it; in multiplayer it runs on until the round ends for everyone.
   */
  end() {
    this.finished = true;
    this.keyGlitch.stop();
    this.keySounds.update(NOTHING_TO_HEAR);
    this.hud.reset();
    this.minimap.setLargeOpen(false);
  }

  /** Glitch the key's object now and then, and let it buzz while it is in sight. */
  private updateKey(dt: number) {
    const key = this.keyProp;
    const glitched = this.keyGlitch.update(dt, this.camera);
    if (!key || !this.level) {
      this.keySounds.update(NOTHING_TO_HEAR);
      return;
    }
    const player = this.player.position;
    this.keySounds.update({
      present: true,
      walkingMetres: walkingDistanceAt(this.level, this.keyWalking, player),
      straightMetres: Math.hypot(player.x - key.x, player.z - key.z),
      clearView: hasLineOfSight(this.level, player, key),
    });
    if (glitched) this.keySounds.glitch();
  }

  /** What the key is doing, for the dev menu's lights. */
  get keyReadout(): KeySoundLevels & { glitching: boolean } {
    return { ...this.keySounds.levels, glitching: this.keyGlitch.isGlitching };
  }

  /** Make the key's object glitch now (a dev menu aid). */
  glitchKey() {
    this.keyGlitch.glitchNow();
  }

  /** Look closer at the object in the middle of the view (left click, or the touch button). */
  interact() {
    if (this.finished || !this.player.isActive) return;
    const mesh = this.aimedMesh();
    const doorLine = mesh && this.doorLines.get(mesh);
    if (doorLine) {
      this.hud.showMessage(doorLine, GAME_CONFIG.messageSeconds);
      this.effects.look.play();
      return;
    }
    const prop = mesh && this.propOfMesh.get(mesh);
    if (!prop) return;
    if (prop === this.keyProp) {
      this.rules.lookedAtKey();
    } else {
      this.hud.showMessage(prop.kind.message, GAME_CONFIG.messageSeconds);
      this.minimap.markChecked(prop.x, prop.z);
      this.effects.look.play();
    }
  }

  /**
   * The object or door in the middle of the view, if it is within reach and not behind a wall
   * (or the wall itself, which is neither).
   */
  private aimedMesh(): AbstractMesh | undefined {
    const ray = this.camera.getForwardRay(GAME_CONFIG.interactReachMetres);
    const hit = this.scene.pickWithRay(
      ray,
      (mesh) => this.propOfMesh.has(mesh) || this.doorLines.has(mesh) || this.colliders.has(mesh),
    );
    return hit?.pickedMesh ?? undefined;
  }

  private placeProps(level: Level, built: BuiltLevel) {
    const { objects } = GAME_CONFIG;
    const kinds = Object.values(level.theme.props.kinds);
    const cells: { col: number; row: number }[] = [];
    for (let row = 0; row < level.rows; row++) {
      for (let col = 0; col < level.cols; col++) {
        if (isFloor(level, col, row)) cells.push({ col, row });
      }
    }

    const placed: { x: number; z: number }[] = [];
    const usable = level.cellSize / 2 - objects.wallMarginMetres;
    const chairs = level.theme.chairs;
    const chairFloor = level.chairRows.map((row) => chairRowFootprint(level, row, chairs));
    const count = Math.round(objects.perFloorCell * cells.length);
    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < objects.maxPlacementTries; attempt++) {
        const center = cellCenter(level, this.pick(cells));
        const x = center.x + (this.random() * 2 - 1) * usable;
        const z = center.z + (this.random() * 2 - 1) * usable;
        if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < objects.minSpacingMetres)) continue;
        if (chairFloor.some((rect) => isNear(rect, x, z, chairs.objectMarginMetres))) continue;
        placed.push({ x, z });
        const yaw = this.random() * Math.PI * 2;
        const prop = built.props.create(this.pick(kinds), x, z, yaw, built.lighting);
        this.props.push(prop);
        this.propOfMesh.set(prop.mesh, prop);
        break;
      }
    }
  }

  /**
   * Pick an object at random to hide the key, and swap it for a spotless copy (it is a fake), so
   * it lacks the wear of all the others.
   */
  private makeKey(built: BuiltLevel): Prop | undefined {
    const picked = this.props[Math.floor(this.random() * this.props.length)];
    if (!picked) return undefined;
    const key = built.props.create(
      picked.kind,
      picked.x,
      picked.z,
      picked.yaw,
      built.lighting,
      true,
    );
    this.removeProp(picked);
    this.props.push(key);
    this.propOfMesh.set(key.mesh, key);
    return key;
  }

  private removeProp(prop: Prop) {
    this.propOfMesh.delete(prop.mesh);
    prop.mesh.dispose();
    this.props = this.props.filter((p) => p !== prop);
  }

  takeKey() {
    if (this.hasKey) return;
    this.hasKey = true;
    this.keySounds.pickup();
    this.hud.showKey(true);
  }

  keyGiven() {
    this.keySounds.pickup();
  }

  setKeyQuietly(holds: boolean) {
    this.hasKey = holds;
    this.hud.showKey(holds);
  }

  get isAtExit(): boolean {
    return this.atExit;
  }

  get holdsKey(): boolean {
    return this.hasKey;
  }

  removeKeyObject() {
    const key = this.keyProp;
    if (!key) return;
    this.keyProp = undefined;
    this.keyGlitch.stop();
    this.removeProp(key);
  }

  get wallCount(): number {
    return this.built?.wallFaces.length ?? 0;
  }

  openExit(wall: number, appearing = true) {
    const face = this.built?.wallFaces[wall];
    if (!this.level || !this.built || !face || this.door) return;
    this.door = new ExitDoor(this.scene, this.level.theme.exitDoor, face, this.built.colliders);
    this.minimap.showExit(this.door.floorPosition.x, this.door.floorPosition.z);
    if (appearing) this.effects.crack.play();
  }

  /**
   * Escape: the clock and the creature stop, and the light pulls the player in (their sounds fade
   * as the round goes on).
   */
  escape() {
    if (!this.door || this.intoLight) return;
    this.end();
    this.player.hold();
    this.intoLight = new IntoTheLight(this.camera, this.door);
    this.onEscaping();
  }

  private pick<T>(items: T[]): T {
    return items[Math.floor(this.random() * items.length)];
  }
}
