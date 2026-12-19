// First, so values tuned in the dev menu are in the config before anything reads it.
import { dev } from './dev/devSettings';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Tools } from '@babylonjs/core/Misc/tools';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { buildLevel, LevelMaterials, type BuiltLevel } from './level/buildLevel';
import { cellCenter, facingToYaw, parseLevel, type Level } from './level/level';
import { generatedMap, mapById, type SeededMap } from './level/maps';
import { GENERATION_CONFIG, MULTIPLAYER_GENERATION_CONFIG } from './config/generation';
import { DEFAULT_THEME } from './config/theme';
import { createRandom, randomSeed } from './random';
import { PlayerController } from './player';
import { RoomHum } from './audio/roomHum';
import { CreatureSounds } from './audio/creatureSounds';
import { KeySounds } from './audio/keySounds';
import { EscapeTune } from './audio/escapeTune';
import { ESCAPE_CONFIG } from './config/escape';
import { setWhite } from './intoTheLight';
import { CAMERA_CONFIG } from './config/camera';
import { RENDERING_CONFIG } from './config/rendering';
import { GAME_CONFIG } from './config/game';
import { EscapeRound } from './escapeRound';
import { Hud } from './hud';
import { Minimap } from './minimap';
import { TouchControls } from './touchControls';
import { TOUCH_CONFIG } from './config/touch';
import { DEV_CONFIG } from './config/dev';
import { DevMenu } from './dev/devMenu';
import { isSignedInAsAdmin } from './dev/adminSignIn';
import { DevLights } from './dev/devLights';
import { Lobby } from './multiplayer/lobby';
import { MULTIPLAYER_CONFIG } from './config/multiplayer';
import { standBeside } from './multiplayer/standBeside';
import { OtherPoses, PoseSender } from './multiplayer/poses';
import { OtherPlayers } from './multiplayer/otherPlayers';
import { Bumps } from './multiplayer/bumps';
import { GruntSound } from './audio/gruntSound';
import { SharedRound } from './multiplayer/sharedRound';
import type { RoundRules } from './roundRules';
import type { RoundSnapshot } from './multiplayer/roundState';
import type { RoundMessage } from './multiplayer/roundMessages';
import type { PlayerId } from '../shared/protocol';
import { hasLineOfSight } from './level/sight';
import { OutScreen } from './multiplayer/outScreen';
import { endingText, roundResult } from './multiplayer/ending';
import type { Ending } from './multiplayer/roundState';
import { formatTime } from './formatTime';
import type { PlayerInfo } from '../shared/protocol';

const canvas = document.getElementById('renderCanvas') as HTMLCanvasElement;
const overlay = document.getElementById('overlay') as HTMLElement;
const enterTitle = document.getElementById('enter-title') as HTMLElement;
const endScreen = document.getElementById('end-screen') as HTMLElement;
const endText = document.getElementById('end-text') as HTMLElement;
const endDetail = document.getElementById('end-detail') as HTMLElement;
const endPlayChoice = document.getElementById('end-play-choice') as HTMLElement;
/** The multiplayer end screen: the host's button for the next round, or the guests' wait. */
const mpEndChoice = document.getElementById('mp-end-choice') as HTMLElement;
const mpEndWait = document.getElementById('mp-end-wait') as HTMLElement;
const mpPlayAgain = document.getElementById('mp-play-again') as HTMLButtonElement;
const playChoice = document.getElementById('play-choice') as HTMLElement;
/** The start and end screens' buttons, each starting a round with or without the creature. */
const playButtons: [id: string, label: string, again: boolean, withCreature: boolean][] = [
  ['play', GAME_CONFIG.text.play, false, true],
  ['play-without', GAME_CONFIG.text.playWithout, false, false],
  ['play-again', GAME_CONFIG.text.playAgain, true, true],
  ['play-again-without', GAME_CONFIG.text.playAgainWithout, true, false],
];

// Touch controls are offered on any touch screen; phones and tablets (touch first) are told to
// tap, devices with both a mouse and a touch screen may do either.
const hasTouch = navigator.maxTouchPoints > 0;
const touchFirst = hasTouch && window.matchMedia('(pointer: coarse)').matches;
const { enter, hint } = GAME_CONFIG.text;
enterTitle.textContent = touchFirst ? enter.touch : hasTouch ? enter.either : enter.mouse;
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
// Nothing reacts to the mouse hovering over meshes, so skip checking every mesh on every move.
scene.skipPointerMovePicking = true;

const materials = new LevelMaterials(
  scene,
  DEFAULT_THEME,
  GENERATION_CONFIG.cellSizeMetres,
  GENERATION_CONFIG.ceilingHeightMetres,
);

const camera = new FreeCamera('camera', Vector3.Zero(), scene);
camera.minZ = CAMERA_CONFIG.nearClipMetres;
camera.fov = Tools.ToRadians(CAMERA_CONFIG.fieldOfViewDegrees);

const player = new PlayerController(scene, camera, canvas, { x: 0, z: 0, yaw: 0 });
const hum = new RoomHum(DEFAULT_THEME.audio.hum);
const creatureSounds = new CreatureSounds();
const keySounds = new KeySounds();
const escapeTune = new EscapeTune();
const gruntSound = new GruntSound();

let roundOver = false;
/**
 * True once the player has started this round with one of the play buttons: from then on the
 * start screen is the pause screen, without the buttons, and a click anywhere resumes.
 */
let started = false;
/** True while the player is being pulled into the light and its tune is playing. */
let escaping = false;
/**
 * Release the mouse if it is captured. iPhone and iPad browsers cannot capture the mouse and have
 * no pointer lock functions at all, so calling them there would throw, and a throw inside the
 * render loop stops it for good (the screen freezes).
 */
function releaseMouse() {
  document.exitPointerLock?.();
}
/** Capture the mouse for looking around (not on iPhones and iPads, see releaseMouse). */
function captureMouse() {
  const request = canvas.requestPointerLock?.() as Promise<void> | undefined;
  request?.catch(() => {
    // Refused (too soon after Esc, say): the pointerlockerror handler deals with it.
  });
}
const hud = new Hud(() => round.interact());
const minimap = new Minimap(player, camera);
/**
 * Show the end screen with `text`, and `detail` under it if given, and leave play. A multiplayer
 * round's end screen has no single-player buttons.
 */
function endRound(text: string, detail?: string, multiplayer = false) {
  roundOver = true;
  outScreen.show(false);
  endText.textContent = text;
  endDetail.textContent = detail ?? '';
  endDetail.hidden = detail === undefined;
  endPlayChoice.hidden = multiplayer;
  // In multiplayer only the host starts the next round; guests wait for it.
  const host = lobby.session?.isHost === true;
  mpEndChoice.hidden = !multiplayer || !host;
  mpEndWait.hidden = !multiplayer || host;
  endScreen.hidden = false;
  devMenu.close();
  releaseMouse();
  leaveTouchPlay();
}
const round = new EscapeRound(
  scene,
  DEFAULT_THEME,
  camera,
  player,
  hud,
  minimap,
  creatureSounds,
  keySounds,
  () => {
    // Into the light: everything else fades out under the tune, which keeps playing (even if
    // the mouse is released) until its last chord has died away.
    escaping = true;
    hum.fadeOut(ESCAPE_CONFIG.tune.worldFadeSeconds);
    escapeTune.play();
    setTimeout(() => {
      escaping = false;
      refresh();
    }, escapeTune.lengthSeconds * 1000);
  },
  (seconds) => {
    setWhite(0, ESCAPE_CONFIG.white.fadeOutSeconds);
    // Out of a multiplayer round: wait for the others, on a screen saying who is out. The player
    // stays where they went in, so a player let in now appears there.
    // If that ended the round, its ending shows instead.
    if (lobby.inGame) {
      if (shared.state.ending) {
        showEnding(shared.state.ending);
        return;
      }
      outScreen.show(true);
      updateOutScreen();
      devMenu.close();
      releaseMouse();
      leaveTouchPlay();
      return;
    }
    // Gone through the light: back to where they started, behind the win screen, as the
    // white fades away.
    player.reset(spawnOf(level));
    endRound(GAME_CONFIG.text.escaped.replace('{time}', formatTime(seconds)));
  },
  () => endRound(GAME_CONFIG.text.caught),
);

let level: Level;
let built: BuiltLevel | undefined;
/** The seed and settings the current round's map was made from, if it was given them. */
let seededMap: SeededMap | undefined;
const spawnOf = (l: Level) => ({ ...cellCenter(l, l.spawn), yaw: facingToYaw(l.spawn.facing) });

/**
 * Make a map, build it, and start a round on it with the player at its start. The map is `seeded`
 * if given (the same seed and settings always give the same map and objects), otherwise a fresh
 * one of the kind chosen in the dev menu (standard if none). Without `creatureAllowed` the round
 * has no creature at all (multiplayer). `rules` decide the key and the exit (single-player's if
 * not given).
 */
function newRound(seeded?: SeededMap, creatureAllowed = true, rules?: RoundRules) {
  seededMap = seeded;
  const random = createRandom(seeded?.seed ?? randomSeed());
  built?.dispose();
  const make = seeded ? generatedMap(seeded.settings) : mapById(dev.mapId).make;
  level = parseLevel(make(random));
  built = buildLevel(scene, level, materials, random);
  player.reset(spawnOf(level));
  setWhite(0);
  round.start(level, built, random, creatureAllowed, rules);
  outScreen.show(false);
  started = false;
  refresh();
}
/** Where the other players in a multiplayer game stand, and sending them where this one does. */
const otherPoses = new OtherPoses();
const poseSender = new PoseSender();
const otherPlayers = new OtherPlayers(scene, otherPoses);
const bumps = new Bumps(() => gruntSound.play());
const outScreen = new OutScreen();
function updateOutScreen() {
  const session = lobby.session;
  if (session && outScreen.shown) outScreen.update(session.players, shared.state, session.you);
}
/** A multiplayer round's key, exit and endings, decided by the host. */
const shared = new SharedRound(round, {
  notice: (text) => hud.showMessage(text, MULTIPLAYER_CONFIG.noticeSeconds),
  changed: () => updateOutScreen(),
  over: (ending) => {
    const session = lobby.session;
    if (session?.isHost) session.sendRoundResult(roundResult(ending, (id) => shared.nameOf(id)));
    round.end();
    // A player being pulled into the light sees the ending once they are through.
    if (!round.isEscaping) showEnding(ending);
  },
});
/** Show how a multiplayer round ended, as this player sees it. */
function showEnding(ending: Ending) {
  const { title, detail } = endingText(ending, lobby.session?.you, (id) => shared.nameOf(id));
  endRound(title, detail, true);
}
const lobby = new Lobby({
  hostStarted: () => {
    newMultiplayerRound();
    lobby.session?.sendRoundStarted();
    enterGame();
  },
  welcome: () => ({
    type: 'welcome',
    map: seededMap!,
    seconds: round.seconds,
    stand: standBeside(level, { ...player.position, yaw: player.yawRadians }, othersStanding()),
    round: shared.snapshot(),
  }),
  guestAccepted: (welcome) => enterRound(welcome),
  leftGame: () => {
    outScreen.show(false);
    endScreen.hidden = true;
    otherPoses.clear();
    otherPlayers.clear();
    bumps.clear();
    roundOver = true;
    releaseMouse();
    leaveTouchPlay();
  },
  backToStart: () => {
    roundOver = false;
    endScreen.hidden = true;
    newRound();
  },
  notice: (text) => hud.showMessage(text, MULTIPLAYER_CONFIG.noticeSeconds),
  playerJoined: (p) => {
    poseSender.resend();
    shared.playerJoined(p);
  },
  playerLeft: (p) => {
    otherPoses.remove(p.id);
    shared.playerLeft(p.id);
  },
  pose: (from, pose) => otherPoses.receive(from, pose, performance.now() / 1000),
  fromPlayer: (from, message) => {
    if (message.type === 'bump') bumps.guestWalkedInto(lobby.session!, from, message.into);
    else shared.fromPlayer(from, message);
  },
  fromHost: (message) => {
    if (message.type === 'bumped') bumps.walkedIntoBy();
    // The host started the next round.
    else if (message.type === 'welcome') enterRound(message);
    else shared.fromHost(message);
  },
});
/** Where the other players inside the round stand now, as last heard from. */
function othersStanding(): { x: number; z: number }[] {
  const standing: { x: number; z: number }[] = [];
  for (const [id, poses] of otherPoses.all) {
    const latest = poses.at(-1);
    if (latest && !shared.state.escaped.has(id)) standing.push(latest.pose);
  }
  return standing;
}
/**
 * Guest: enter the round the host sent, on joining or when the host starts the next one. A guest
 * may have waited a while, so the browser no longer counts their click as a reason to capture the
 * mouse: they click once more to enter. Let in after a round ended, they wait for the next one.
 */
function enterRound(welcome: Extract<RoundMessage, { type: 'welcome' }>) {
  roundOver = false;
  endScreen.hidden = true;
  newMultiplayerRound(welcome.map, welcome.seconds, welcome.round);
  otherPoses.clear();
  poseSender.resend();
  player.reset(welcome.stand);
  if (welcome.round.ending) {
    round.end();
    endRound(MULTIPLAYER_CONFIG.text.ending.joinedAfter, undefined, true);
  }
  refresh();
}
/**
 * Host: start the next round for everyone still in the game, on a fresh map. Each guest is sent
 * it, with a spot of their own beside the host.
 */
function playAgainTogether() {
  const session = lobby.session;
  if (!session?.isHost || !session.inGame) return;
  roundOver = false;
  endScreen.hidden = true;
  newMultiplayerRound();
  session.sendRoundStarted();
  otherPoses.clear();
  poseSender.resend();
  const host = { ...player.position, yaw: player.yawRadians };
  const taken: { x: number; z: number }[] = [host];
  for (const id of session.players.keys()) {
    if (id === session.you) continue;
    const stand = standBeside(level, host, taken);
    taken.push(stand);
    const map = seededMap!;
    session.fromHost({ type: 'welcome', map, seconds: 0, stand, round: shared.snapshot() }, id);
  }
  enterGame();
}
mpPlayAgain.textContent = MULTIPLAYER_CONFIG.text.ending.playAgain;
mpEndWait.textContent = MULTIPLAYER_CONFIG.text.ending.waitForHost;
mpPlayAgain.addEventListener('click', (e) => {
  e.stopPropagation();
  playAgainTogether();
});
// Walking into another player's figure stops this player (its hitbox), and both grunt.
player.onCollide((mesh) => {
  const other = otherPlayers.playerOf(mesh);
  const session = lobby.session;
  if (other !== undefined && session?.inGame) {
    bumps.walkedInto(session, other, performance.now() / 1000);
  }
});

newRound();

/** Show the start screen and play the hum to match whether the player is in the game. */
function refresh() {
  const active = player.isActive;
  overlay.hidden = active || roundOver || escaping || outScreen.shown;
  playChoice.hidden = started;
  // The pause screen of a multiplayer game shows the host the invite code.
  lobby.showInvite(started && !overlay.hidden);
  if (active) hum.start();
  else if (!escaping) hum.pause();
  // The creature's and the key's sounds play through the hum's audio, so they pause with it.
  if (hum.audioContext) {
    creatureSounds.attach(hum.audioContext);
    keySounds.attach(hum.audioContext);
    escapeTune.attach(hum.audioContext);
    gruntSound.attach(hum.audioContext);
  }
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
  devMenu.close();
  const touch = hasTouch && lastPointerType === 'touch';
  document.body.classList.toggle('touch-mode', touch);
  hud.setTouchMode(touch);
  lobby.setTouchMode(touch);
  if (touch) {
    if (TOUCH_CONFIG.fullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        // Not allowed here (most iPhones): play in the normal browser view.
      });
    }
    player.setTouchActive(true);
  } else {
    captureMouse();
  }
  hum.start();
  refresh();
}
// Before a round starts only the play buttons start it; once started, a click anywhere resumes.
overlay.addEventListener('click', () => {
  if (started) enterGame();
});

/** Start the round, with or without the creature. */
function play(withCreature: boolean) {
  round.setWithCreature(withCreature);
  started = true;
  enterGame();
}

/**
 * Start a multiplayer round on `seeded`, by default a fresh multiplayer map, `seconds` after the
 * round began (0 for the host starting it), in the state `snapshot` describes if it is under way.
 * It is played without the creature, with the shared rules, and nobody can pause it: its clock
 * runs on while this player is out of the game.
 */
function newMultiplayerRound(
  seeded: SeededMap = { seed: randomSeed(), settings: MULTIPLAYER_GENERATION_CONFIG },
  seconds = 0,
  snapshot?: RoundSnapshot,
) {
  newRound(seeded, false, shared);
  round.runClockFrom(seconds);
  shared.start(lobby.session!, snapshot);
  started = true;
}

const devMenu = new DevMenu({
  newRound: () => newRound(),
  glitchKey: () => round.glitchKey(),
  canOpenLive: () => player.isActive && !roundOver && !escaping && !outScreen.shown,
  openedLive: () => {
    // Playing on while the mouse is free for the menu.
    player.setDevMenuOpen(true);
    releaseMouse();
    refresh();
  },
  closedLive: (resume) => {
    // Back in once the mouse is captured again (by touch, at once).
    if (resume && document.body.classList.contains('touch-mode')) player.setDevMenuOpen(false);
    else if (resume) captureMouse();
    else player.setDevMenuOpen(false);
    refresh();
  },
});
void isSignedInAsAdmin().then((signedIn) => devMenu.setAdmin(signedIn));
// With the dev menu open over the game, a click on the game goes back into it (not by touch,
// where dragging on the game looks around).
canvas.addEventListener('click', () => {
  if (devMenu.isLive && !document.body.classList.contains('touch-mode')) devMenu.close(true);
});
// The mouse could not be captured to go back in from the dev menu: pause instead.
document.addEventListener('pointerlockerror', () => {
  player.setDevMenuOpen(false);
  refresh();
});
// Quick taps on the title by touch show or hide the dev button: each tap waits a moment for
// another before starting the game, so they can be counted. Mouse clicks start it at once.
let titleTaps = 0;
let titleTapTimer: ReturnType<typeof setTimeout> | undefined;
enterTitle.addEventListener('click', (e) => {
  if (lastPointerType !== 'touch') return;
  e.stopPropagation();
  clearTimeout(titleTapTimer);
  titleTaps++;
  if (titleTaps >= DEV_CONFIG.titleTaps) {
    titleTaps = 0;
    devMenu.toggleUnlocked();
    return;
  }
  titleTapTimer = setTimeout(() => {
    titleTaps = 0;
    if (started) enterGame();
  }, DEV_CONFIG.titleTapWaitSeconds * 1000);
});
for (const [id, label, again, withCreature] of playButtons) {
  const button = document.getElementById(id) as HTMLButtonElement;
  button.textContent = label;
  button.addEventListener('click', (e) => {
    e.stopPropagation();
    if (again) {
      roundOver = false;
      endScreen.hidden = true;
      newRound();
    }
    play(withCreature);
  });
}
document.addEventListener('pointerlockchange', refresh);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leaveTouchPlay();
});

/**
 * Host: where every player stands now, for passing keys on by touch: this player as they are, the
 * others as last heard from (the referee leaves out those who are out).
 */
function insidePositions(): Map<PlayerId, { x: number; z: number }> {
  const positions = new Map<PlayerId, { x: number; z: number }>();
  const you = lobby.session?.you;
  if (you !== undefined && !escaping && !shared.isOut) positions.set(you, player.position);
  for (const [id, poses] of otherPoses.all) {
    const latest = poses.at(-1);
    if (latest) positions.set(id, latest.pose);
  }
  return positions;
}

const devLights = new DevLights();
engine.runRenderLoop(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, RENDERING_CONFIG.maxFrameTimeSeconds);
  player.update(dt);
  const session = lobby.session;
  if (session?.inGame) {
    const view = player.position;
    // Players who are out of the round are no longer seen.
    const inside = new Map<PlayerId, PlayerInfo>();
    for (const [id, info] of session.players)
      if (!shared.state.escaped.has(id)) inside.set(id, info);
    otherPlayers.update(performance.now() / 1000, inside, built?.lighting, view.x, view.z);
  }
  minimap.setOthers(otherPlayers.drawn);
  round.update(dt);
  // The host passes keys on between players who touch.
  if (session?.isHost && session.inGame && !roundOver) {
    shared.update(insidePositions(), (a, b) => hasLineOfSight(level, a, b));
  }
  if (session?.inGame && started && !roundOver && !escaping && !shared.isOut) {
    const pose = { ...player.position, yaw: player.yawRadians };
    poseSender.update(dt, pose, (p) => session.sendPose(p));
  }
  devLights.update(round.keyReadout);
  scene.render();
});

window.addEventListener('resize', () => {
  engine.resize();
});
