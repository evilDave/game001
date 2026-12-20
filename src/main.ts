// First, so values tuned in the dev menu are in the config before anything reads it.
import { dev } from './dev/devSettings';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Tools } from '@babylonjs/core/Misc/tools';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { buildLevel, type BuiltLevel } from './level/buildLevel';
import { cellCenter, facingToYaw, parseLevel, type Level } from './level/level';
import { generatedMap, mapById, type SeededMap } from './level/maps';
import { LevelLooks } from './level/levelLooks';
import { isLastLevel, levelConfig, levelGeneration, levelTheme } from './level/levels';
import { LEVELS } from './config/levels';
import { levelTimesText, type LevelTime } from './levelTimes';
import { createRandom, randomSeed } from './random';
import { PlayerController } from './player';
import { RoomHum } from './audio/roomHum';
import { Chime } from './audio/chime';
import { Clank } from './audio/clank';
import { CreatureSounds } from './audio/creatureSounds';
import { KeySounds } from './audio/keySounds';
import { EscapeTune } from './audio/escapeTune';
import { ESCAPE_CONFIG } from './config/escape';
import { CREATURE_CONFIG } from './config/creature';
import { setLevelTitle, setWhite } from './intoTheLight';
import { CAMERA_CONFIG } from './config/camera';
import { RENDERING_CONFIG } from './config/rendering';
import { GAME_CONFIG } from './config/game';
import { EscapeRound } from './escapeRound';
import { Hud } from './hud';
import { Minimap } from './minimap';
import { TouchControls } from './touchControls';
import { TOUCH_CONFIG } from './config/touch';
import { DevMenu } from './dev/devMenu';
import { DevLights } from './dev/devLights';
import { Lobby } from './multiplayer/lobby';
import { MULTIPLAYER_CONFIG } from './config/multiplayer';
import { standBeside } from './multiplayer/standBeside';
import { OtherPoses, PoseSender } from './multiplayer/poses';
import { OtherPlayers } from './multiplayer/otherPlayers';
import { Bumps } from './multiplayer/bumps';
import { GruntSound } from './audio/gruntSound';
import { Footsteps } from './audio/footsteps';
import { LookSound } from './audio/lookSound';
import { CrackSound } from './audio/crackSound';
import { CaughtSound } from './audio/caughtSound';
import { SharedRound } from './multiplayer/sharedRound';
import type { RoundRules } from './roundRules';
import type { RoundSnapshot } from './multiplayer/roundState';
import type { RoundMessage } from './multiplayer/roundMessages';
import type { PlayerId, Pose } from '../shared/protocol';
import { hasLineOfSight } from './level/sight';
import { outCardText } from './multiplayer/outCard';
import { endingText, levelWonText, roundResult, type CardText } from './multiplayer/ending';
import { Card, type CardKind } from './card';
import type { Ending } from './multiplayer/roundState';
import { formatTime } from './formatTime';
import { loadHostRound, saveHostRound as storeHostRound } from './multiplayer/hostRound';
import { HostPanel } from './multiplayer/hostPanel';
import type { PlayerInfo } from '../shared/protocol';

const canvas = document.getElementById('renderCanvas') as HTMLCanvasElement;
const overlay = document.getElementById('overlay') as HTMLElement;
const enterTitle = document.getElementById('enter-title') as HTMLElement;
/** The pause screen's buttons for another round, once a round is won: alone, and the host's. */
const endPlayChoice = document.getElementById('end-play-choice') as HTMLElement;
const mpEndChoice = document.getElementById('mp-end-choice') as HTMLElement;
const mpPlayAgain = document.getElementById('mp-play-again') as HTMLButtonElement;
const mpPlayAgainWithout = document.getElementById('mp-play-again-without') as HTMLButtonElement;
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

/** Each level's materials and objects, made the first time the level is built. */
const looks = new LevelLooks(scene);

const camera = new FreeCamera('camera', Vector3.Zero(), scene);
camera.minZ = CAMERA_CONFIG.nearClipMetres;
camera.fov = Tools.ToRadians(CAMERA_CONFIG.fieldOfViewDegrees);

const player = new PlayerController(scene, camera, canvas, { x: 0, z: 0, yaw: 0 });
const hum = new RoomHum(levelTheme(0).audio.hum);
const chime = new Chime(levelTheme(0).audio.chime);
const clank = new Clank(levelTheme(0).audio.clank);
const creatureSounds = new CreatureSounds();
const keySounds = new KeySounds();
const escapeTune = new EscapeTune();
const gruntSound = new GruntSound();
const footsteps = new Footsteps(levelTheme(0).audio.footsteps);
const lookSound = new LookSound();
const crackSound = new CrackSound();
const caughtSound = new CaughtSound();

let roundOver = false;
/**
 * True once the player has started this round with one of the play buttons: from then on the
 * start screen is the pause screen, without the buttons, and a click anywhere resumes.
 */
let started = false;
/** True while the player is being pulled into the light and its tune is playing. */
let escaping = false;
/** True while the sound of being caught plays on after the round has ended. */
let caughtSoundPlaying = false;
/**
 * True from the end of the pull into the light until the next level shows (its name in the
 * white): the player is held, and the hum stays faded out.
 */
let movingOn = false;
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
/** The live card over the game when a level ends (add-creature-to-multiplayer design.md decision 13). */
const card = new Card();
/**
 * Show a card of `kind` over the game, saying `text`, with `hint` under it if given. The game
 * stays in view and the mouse captured, with the player held where they stand; Esc opens the pause
 * screen over it.
 */
function showCard(kind: CardKind, text: CardText, hint?: string) {
  card.show(kind, text, hint);
  player.hold();
  devMenu.close();
  refresh();
}
/** How to get to the pause screen's Play again buttons, by mouse or by touch. */
function playAgainHint(): string {
  const touch = document.body.classList.contains('touch-mode');
  return touch ? GAME_CONFIG.text.playAgainHint.touch : GAME_CONFIG.text.playAgainHint.mouse;
}
/**
 * The round is won: its card stays until the next round starts, from the pause screen's Play
 * again (alone, or the host's); guests wait for the host.
 */
function showWon(text: CardText) {
  roundOver = true;
  const guest = lobby.inGame && lobby.session?.isHost !== true;
  showCard('won', text, guest ? MULTIPLAYER_CONFIG.text.ending.waitForHost : playAgainHint());
}
/**
 * The round is lost: its card shows for a while, then the first level's name in the white, and
 * the round starts again there, the clock from 0 (by the host, for everyone, in multiplayer).
 */
function showLost(text: CardText) {
  roundOver = true;
  // A guest holds the host's welcome to the new round until the first level's name has shown.
  movingOn = true;
  titleShown = false;
  showCard('lost', text);
  later(GAME_CONFIG.cards.lostSeconds, () =>
    throughWhiteTo(firstLevel(), () => {
      if (!lobby.inGame) {
        newRound(undefined, undefined, true);
        started = true;
        finishMovingOn();
      } else if (lobby.session?.isHost) {
        startRoundForEveryone(true);
        finishMovingOn();
      } else {
        enterPendingWelcome();
      }
    }),
  );
}
/**
 * Bumped whenever a level starts or the game is left, so a step timed with later for the one
 * before is dropped.
 */
let generation = 0;
/** Take `step` after `seconds`, unless a level has started (or the game was left) meanwhile. */
function later(seconds: number, step: () => void) {
  const at = generation;
  setTimeout(() => {
    if (at === generation) step();
  }, seconds * 1000);
}
/**
 * Fade to white with level `number`'s name and hold this player still; once it has shown long
 * enough, take `then` (which starts the level, and calls finishMovingOn).
 */
function throughWhiteTo(number: number, then: () => void) {
  const { title } = ESCAPE_CONFIG.nextLevel;
  movingOn = true;
  titleShown = false;
  card.hide();
  player.hold();
  devMenu.close();
  setWhite(1, title.fadeInSeconds);
  setLevelTitle(levelConfig(number).name, title.fadeInSeconds);
  refresh();
  later(title.holdSeconds, () => {
    titleShown = true;
    then();
  });
}
const round = new EscapeRound(
  scene,
  camera,
  player,
  hud,
  minimap,
  creatureSounds,
  keySounds,
  { look: lookSound, crack: crackSound },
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
    // Out of a multiplayer round: wait for the others, on a screen saying who is out. The player
    // stays where they went in, so a player let in now appears there.
    // If that ended the round, its ending shows instead.
    if (lobby.inGame) {
      setWhite(0, ESCAPE_CONFIG.white.fadeOutSeconds);
      if (shared.state.levelOver) {
        showLevelWon();
        return;
      }
      if (shared.state.ending) {
        showEnding(shared.state.ending);
        return;
      }
      showOutScreen();
      return;
    }
    levelTimes.push({ level: levelNumber, seconds: seconds - levelStartSeconds });
    if (!isLastLevel(levelNumber)) {
      moveOn(seconds);
      return;
    }
    // Gone through the last level's light: the win shows over the level as the white fades away.
    setWhite(0, ESCAPE_CONFIG.white.fadeOutSeconds);
    showWon({
      title: GAME_CONFIG.text.won,
      lines: [
        GAME_CONFIG.text.escaped.replace('{time}', formatTime(seconds)),
        levelTimesText(levelTimes),
      ],
    });
  },
  () => {
    // The hum cuts dead under the crash, and the audio keeps running until it has played out.
    hum.fadeOut(CREATURE_CONFIG.sound.caught.humCutSeconds);
    caughtSound.play();
    caughtSoundPlaying = true;
    setTimeout(() => {
      caughtSoundPlaying = false;
      refresh();
    }, caughtSound.lengthSeconds * 1000);
    // In multiplayer the caught player is out of the level and waits for the others
    // (add-creature-to-multiplayer design.md decision 8); the host has been told.
    if (lobby.inGame) showOutScreen();
    else showLost({ title: GAME_CONFIG.text.lost, lines: [GAME_CONFIG.text.caught] });
  },
);

let level: Level;
let built: BuiltLevel | undefined;
/** The level being played: its number in LEVELS. */
let levelNumber = 0;
/** The round's clock when this level started, seconds. */
let levelStartSeconds = 0;
/** How long each level this round has taken so far, in order. */
let levelTimes: LevelTime[] = [];
/** The seed and settings the current level's map was made from, if it was given them. */
let seededMap: SeededMap | undefined;
const spawnOf = (l: Level) => ({ ...cellCenter(l, l.spawn), yaw: facingToYaw(l.spawn.facing) });

/** The level a round starts on: Level 0, or another chosen in the dev menu. */
function firstLevel(): number {
  return Math.min(Math.max(0, Math.floor(dev.startLevel)), LEVELS.length - 1);
}

/**
 * Make a map of level `number`, build it in the level's look, and start it with the player at its
 * start, `seconds` into the round. The map is `seeded` if given (the same seed and settings always
 * give the same map and objects), otherwise a fresh one of the kind chosen in the dev menu
 * (standard if none), from the level's own settings. The creature is on it if the level's config
 * has it (and the round, see setWithCreature). `rules` decide the key, the exit and who moves the
 * creature (single-player's if not given).
 */
function startLevel(number: number, seeded?: SeededMap, rules?: RoundRules, seconds = 0) {
  generation++;
  levelNumber = number;
  levelStartSeconds = seconds;
  seededMap = seeded;
  const config = levelConfig(number);
  const theme = levelTheme(number);
  const random = createRandom(seeded?.seed ?? randomSeed());
  built?.dispose();
  const definition = seeded
    ? generatedMap(random, seeded.settings, config.name)
    : mapById(dev.mapId).make(random, levelGeneration(number, false), config.name);
  level = parseLevel(definition, theme);
  built = buildLevel(scene, level, looks.get(number, level), random);
  hum.setTheme(theme.audio.hum);
  chime.setTheme(theme.audio.chime);
  clank.setTheme(theme.audio.clank);
  footsteps.setTheme(theme.audio.footsteps);
  player.reset(spawnOf(level));
  footsteps.reset();
  round.start(level, built, random, config.creature, rules, seconds);
}

/**
 * Start a new round: on the level of `seeded` if given, otherwise the first level. See startLevel.
 * While `arriving` on the next level of a multiplayer round, the white and its name stay up.
 */
function newRound(seeded?: SeededMap, rules?: RoundRules, arriving = false) {
  levelTimes = [];
  if (!arriving) {
    movingOn = false;
    titleShown = false;
    pendingWelcome = undefined;
    setLevelTitle(undefined);
    setWhite(0);
  }
  startLevel(seeded?.level ?? firstLevel(), seeded, rules);
  card.hide();
  started = false;
  refresh();
}

/**
 * Alone, through the light of a level that is not the last, `seconds` into the round: show the
 * next level's name in the white, then build the next level behind it and fade the white away
 * with the player at its start, in control, the clock running on (design decision 43).
 */
function moveOn(seconds: number) {
  const next = levelNumber + 1;
  throughWhiteTo(next, () => {
    startLevel(next, undefined, undefined, seconds);
    finishMovingOn();
  });
}
/** Where the other players in a multiplayer game stand, and sending them where this one does. */
const otherPoses = new OtherPoses();
const poseSender = new PoseSender();
const otherPlayers = new OtherPlayers(scene, otherPoses);
const bumps = new Bumps(() => gruntSound.play());
/** The out card's list, brought up to date, while it shows. */
function updateOutScreen() {
  if (card.kind === 'out') card.show('out', outText());
}
/** What the out card says: who is out, caught or still inside. */
function outText(): CardText {
  const session = lobby.session!;
  return outCardText(session.players, shared.state, session.you, shared.isCaught);
}
/** Out of a multiplayer level: wait for the others on the card saying who is out. */
function showOutScreen() {
  showCard('out', outText());
}
/** Hold this player still: their control stops, and a screen over the game says why. */
function holdStill() {
  devMenu.close();
  releaseMouse();
  leaveTouchPlay();
}
/** A multiplayer round's key, exit and endings, decided by the host. */
const shared = new SharedRound(round, {
  notice: (text) => hud.showMessage(text, MULTIPLAYER_CONFIG.noticeSeconds),
  changed: () => {
    updateOutScreen();
    saveHostRound();
  },
  over: (ending) => {
    const session = lobby.session;
    if (session?.isHost) session.sendRoundResult(roundResult(ending, (id) => shared.nameOf(id)));
    round.end();
    // A player being pulled into the light sees the ending once they are through.
    if (!round.isEscaping) showEnding(ending);
  },
  waitingForHost: (waiting) => {
    lobby.showWaitingForHost(waiting);
    if (waiting) holdStill();
  },
  levelOver: () => moveOnTogether(),
});
/**
 * Multiplayer: the host's welcome to the next level, kept until this player's own way there has
 * shown the level's name long enough (or their pull into the light has finished).
 */
let pendingWelcome: Extract<RoundMessage, { type: 'welcome' }> | undefined;
/** Multiplayer: whether this player's way to the next level has shown its name long enough. */
let titleShown = false;
/**
 * Multiplayer: this level is won and is not the last, so the whole game moves on to the next
 * together (design decision 43). A player still being pulled into the light finishes first (the
 * escape handler carries on from there).
 */
function moveOnTogether() {
  movingOn = true;
  titleShown = false;
  if (!round.isEscaping) showLevelWon();
}
/**
 * Multiplayer: show how the level was won, as this player sees it, then fade to white with the
 * next level's name. Then the host starts it for everyone; a guest enters it when the host's
 * welcome is here (add-creature-to-multiplayer design.md decision 13).
 */
function showLevelWon() {
  movingOn = true;
  titleShown = false;
  const session = lobby.session!;
  const { escaped, caught, inside } = shared.state.outcomes(session.players.keys());
  const seconds = shared.state.levelTimes.at(-1)?.seconds ?? 0;
  const nameOf = (id: PlayerId) => shared.nameOf(id);
  const outcomes = { escaped, caught, abandoned: inside };
  showCard('level-won', levelWonText(outcomes, seconds, session.you, nameOf));
  later(GAME_CONFIG.cards.levelWonSeconds, () =>
    throughWhiteTo(levelNumber + 1, () => {
      if (lobby.session?.isHost) startNextLevelForEveryone();
      else enterPendingWelcome();
    }),
  );
}
/** Guest: enter the level the host's welcome, kept while its name showed, is for. */
function enterPendingWelcome() {
  const welcome = pendingWelcome;
  pendingWelcome = undefined;
  if (welcome) enterRound(welcome);
}
/** The next level shows: the white and its name fade away. */
function finishMovingOn() {
  movingOn = false;
  titleShown = false;
  setLevelTitle(undefined, ESCAPE_CONFIG.white.fadeOutSeconds);
  setWhite(0, ESCAPE_CONFIG.white.fadeOutSeconds);
  if (player.isActive) hum.fadeIn(ESCAPE_CONFIG.nextLevel.humFadeInSeconds);
  refresh();
}
/**
 * Host: start the next level for everyone still in the game, on a fresh map, the round's clock
 * running on. Each guest is sent it, with a spot of their own beside the host.
 */
function startNextLevelForEveryone() {
  const session = lobby.session;
  if (!session?.isHost || !session.inGame) return;
  const next = levelNumber + 1;
  const seconds = round.seconds;
  const snapshot = shared.state.nextLevel();
  newMultiplayerRound(
    { level: next, seed: randomSeed(), settings: levelGeneration(next, true) },
    seconds,
    snapshot,
    true,
  );
  otherPoses.clear();
  poseSender.resend();
  sendWelcomeBeside(session, seconds);
  saveHostRound();
  finishMovingOn();
}
/** Show how a multiplayer round ended, as this player sees it. */
function showEnding(ending: Ending) {
  const text = endingText(ending, lobby.session?.you, (id) => shared.nameOf(id));
  if (ending.outcome === 'caught') showLost(text);
  else showWon(text);
}
// Host: keep the round as it is when the page goes, before the lobby (whose own listener is added
// after this one) closes the connection.
window.addEventListener('pagehide', () => saveHostRound());
const lobby = new Lobby({
  hostStarted: (withCreature) => {
    hostWithCreature = withCreature;
    newMultiplayerRound();
    lobby.session?.sendRoundStarted();
    enterGame();
  },
  welcome: (returning) => welcomeMessage(returning),
  hostCameBack: () => {
    if (!carryOnHostRound()) startRoundForEveryone();
  },
  hostReconnected: () => refreshGuests(),
  holdStill: () => holdStill(),
  guestAccepted: (welcome) => enterRound(welcome),
  leftGame: () => {
    generation++;
    card.hide();
    otherPoses.clear();
    otherPlayers.clear();
    bumps.clear();
    roundOver = true;
    releaseMouse();
    leaveTouchPlay();
  },
  backToStart: () => {
    roundOver = false;
    newRound();
  },
  notice: (text) => hud.showMessage(text, MULTIPLAYER_CONFIG.noticeSeconds),
  playerJoined: (p) => {
    poseSender.resend();
    shared.resendCreature();
    shared.playerJoined(p);
  },
  playerLeft: (p) => {
    otherPoses.remove(p.id);
    shared.playerLeft(p.id);
  },
  // An away player's figure stays where it stood (their last positions are kept), shown as away.
  playerAway: (p) => shared.playerAway(p.id, true),
  playerBack: (p) => {
    poseSender.resend();
    shared.resendCreature();
    shared.playerAway(p.id, false);
  },
  pose: (from, pose) => otherPoses.receive(from, pose, performance.now() / 1000),
  fromPlayer: (from, message) => {
    if (message.type === 'bump') bumps.guestWalkedInto(lobby.session!, from, message.into);
    else shared.fromPlayer(from, message);
  },
  fromHost: (message) => {
    if (message.type === 'bumped') bumps.walkedIntoBy();
    else if (message.type === 'teleport') broughtByHost(message.to);
    // The host started the next round.
    else if (message.type === 'welcome') enterRound(message);
    else shared.fromHost(message);
  },
});
/**
 * Host: what to send a newly accepted player, so they enter the round being played; or, with
 * `returning`, what to send a guest already in the game to bring them into line, standing where
 * they were last heard from.
 */
function welcomeMessage(returning?: PlayerId): Extract<RoundMessage, { type: 'welcome' }> {
  const lastPose = returning === undefined ? undefined : otherPoses.all.get(returning)?.at(-1);
  const stand =
    lastPose?.pose ??
    standBeside(level, { ...player.position, yaw: player.yawRadians }, othersStanding());
  return {
    type: 'welcome',
    map: seededMap!,
    seconds: round.seconds,
    stand,
    round: shared.snapshot(),
    ...(returning === undefined ? {} : { refresh: true }),
  };
}
/** Guest: the host moved this player to `to` (add-rejoining design.md decision 17). */
function broughtByHost(to: Pose) {
  if (roundOver || escaping || shared.isOut) return;
  player.reset(to);
  poseSender.resend();
  hud.showMessage(MULTIPLAYER_CONFIG.text.broughtByHost, MULTIPLAYER_CONFIG.noticeSeconds);
}
/** Where every other player stands, as last heard from, but `except`, and the host. */
function standingExcept(except: PlayerId): { x: number; z: number }[] {
  const standing: { x: number; z: number }[] = [player.position];
  for (const [id, poses] of otherPoses.all) {
    const latest = poses.at(-1);
    if (latest && id !== except && !shared.state.isOut(id)) standing.push(latest.pose);
  }
  return standing;
}
/** `spot`, turned to face `toward` (forward is (sin yaw, cos yaw)), so a moved player sees who they were moved to. */
function facing(spot: Pose, toward: { x: number; z: number }): Pose {
  const dx = toward.x - spot.x;
  const dz = toward.z - spot.z;
  return dx === 0 && dz === 0 ? spot : { ...spot, yaw: Math.atan2(dx, dz) };
}
/** The host's list of players on the pause screen, and what its buttons do. */
const hostPanel = new HostPanel({
  kick: (id, ban) => lobby.session?.kick(id, ban),
  bringHere: (id) => {
    const session = lobby.session;
    if (!session?.isHost) return;
    const host = { ...player.position, yaw: player.yawRadians };
    const to = facing(standBeside(level, host, standingExcept(id)), host);
    session.fromHost({ type: 'teleport', to }, id);
  },
  goTo: (id) => {
    const guest = otherPoses.all.get(id)?.at(-1)?.pose;
    if (!guest || !lobby.session?.isHost) return;
    const others = standingExcept(id).slice(1); // Not where the host stands now.
    player.reset(facing(standBeside(level, guest, others), guest));
    poseSender.resend();
  },
  answer: (id, accept) => lobby.answerJoin(id, accept),
});
/** When the host's list was last brought up to date, seconds (performance.now()). */
let hostPanelShownAt = 0;
/** Show the host's list on the pause screen, up to date, or hide it. */
function updateHostPanel() {
  const session = lobby.session;
  const shown = started && !overlay.hidden && session?.isHost === true && session.inGame;
  hostPanelShownAt = performance.now() / 1000;
  hostPanel.show(
    shown && session.you !== undefined
      ? {
          players: session.players,
          you: session.you,
          away: session.away,
          round: shared.state,
          waiting: lobby.waitingToJoin,
        }
      : undefined,
  );
}
/** Where the other players inside the round stand now, as last heard from. */
function othersStanding(): { x: number; z: number }[] {
  const standing: { x: number; z: number }[] = [];
  for (const [id, poses] of otherPoses.all) {
    const latest = poses.at(-1);
    if (latest && !shared.state.isOut(id)) standing.push(latest.pose);
  }
  return standing;
}
/**
 * Guest: enter the round the host sent, on joining or when the host starts the next one. A guest
 * may have waited a while, so the browser no longer counts their click as a reason to capture the
 * mouse: they click once more to enter. Let in after a round ended, they wait for the next one.
 */
function enterRound(welcome: Extract<RoundMessage, { type: 'welcome' }>) {
  if (welcome.refresh && seededMap !== undefined && sameMap(welcome.map, seededMap)) {
    refreshRound(welcome);
    return;
  }
  // On the way to the next level, or back to the first after a loss: enter it once its name has
  // shown (design decision 43).
  const arriving = movingOn;
  if (arriving && !titleShown) {
    pendingWelcome = welcome;
    return;
  }
  roundOver = false;
  newMultiplayerRound(welcome.map, welcome.seconds, welcome.round, arriving);
  otherPoses.clear();
  poseSender.resend();
  player.reset(welcome.stand);
  followHostRound(welcome.round, welcome.refresh === true);
  shared.hostIsBack();
  if (arriving) finishMovingOn();
  refresh();
}
/**
 * Guest: show this player the round as the host has it: the out screen if they are out, or how
 * it ended. A player let in after the round ended is told so; one coming back (`returning`) sees
 * its ending as the others did.
 */
function followHostRound(snapshot: RoundSnapshot, returning: boolean) {
  const you = lobby.session?.you;
  if (snapshot.ending) {
    if (roundOver) return;
    round.end();
    if (returning) {
      showEnding(snapshot.ending);
    } else {
      roundOver = true;
      const text = { title: MULTIPLAYER_CONFIG.text.ending.joinedAfter, lines: [] };
      showCard('joined-after', text, MULTIPLAYER_CONFIG.text.ending.waitForHost);
    }
    return;
  }
  if (snapshot.levelOver) {
    if (!movingOn) moveOnTogether();
    return;
  }
  const out = you !== undefined && isOutIn(snapshot, you);
  if (out && card.kind !== 'out' && !escaping) {
    showOutScreen();
  } else if (!out && card.kind === 'out') {
    card.hide();
    player.letGo();
    refresh();
  }
}
/** Whether player `id` is out of the level in `snapshot`: through the crack, or caught. */
function isOutIn(snapshot: RoundSnapshot, id: PlayerId): boolean {
  return snapshot.escaped.includes(id) || (snapshot.caught ?? []).includes(id);
}
/**
 * Guest: the host's round, sent to bring this player into line with it (add-rejoining design.md decision 8),
 * on the map this player already has: keep the world and where they stand, and take the round's
 * clock and shared state.
 */
function refreshRound(welcome: Extract<RoundMessage, { type: 'welcome' }>) {
  round.runClockFrom(welcome.seconds);
  shared.start(lobby.session!, welcome.round);
  followHostRound(welcome.round, true);
  shared.hostIsBack();
  refresh();
}
function sameMap(a: SeededMap, b: SeededMap): boolean {
  return (
    a.level === b.level &&
    a.seed === b.seed &&
    JSON.stringify(a.settings) === JSON.stringify(b.settings)
  );
}
/** Host: bring every guest into line with the host's round (add-rejoining design.md decision 8). */
function refreshGuests() {
  const session = lobby.session;
  if (!session?.isHost || !session.inGame) return;
  for (const id of session.players.keys()) {
    if (id !== session.you && !session.away.has(id)) session.fromHost(welcomeMessage(id), id);
  }
}
/** When the multiplayer round being played began, milliseconds since 1970. */
let roundStartedAt = 0;
/** When the host's round was last saved, seconds (performance.now()). */
let hostRoundSavedAt = 0;
/**
 * Host: keep the round in the browser (add-rejoining design.md decision 9), so a reload or reopening the game
 * carries it on: on every decision, and as the host moves at most every saveSeconds.
 */
function saveHostRound() {
  const session = lobby.session;
  if (!session?.isHost || !session.inGame || !seededMap) return;
  if (session.code === undefined || session.secret === undefined) return;
  hostRoundSavedAt = performance.now() / 1000;
  storeHostRound({
    code: session.code,
    secret: session.secret,
    map: seededMap,
    startedAt: roundStartedAt,
    round: shared.snapshot(),
    pose: { ...player.position, yaw: player.yawRadians },
    creature: round.creaturePlace,
  });
}
/**
 * Host, back after a reload with a round saved for this place: carry it on, on the same map, with
 * the clock running from the round's real start, standing where the host stood, and bring every
 * guest into line. Returns false if no readable round was saved (a new round is started instead).
 * The round is not new, so the server is not told a round started.
 */
function carryOnHostRound(): boolean {
  const session = lobby.session;
  if (!session?.isHost || session.secret === undefined) return false;
  const saved = loadHostRound(session.secret);
  if (!saved || saved.code !== session.code) return false;
  roundOver = false;
  newMultiplayerRound(saved.map, (Date.now() - saved.startedAt) / 1000, saved.round);
  otherPoses.clear();
  poseSender.resend();
  player.reset(saved.pose);
  if (saved.creature) round.moveCreature(saved.creature);
  const you = session.you;
  if (saved.round.ending) {
    round.end();
    showEnding(saved.round.ending);
  } else if (saved.round.levelOver) {
    round.end();
    moveOnTogether();
  } else if (you !== undefined && isOutIn(saved.round, you)) {
    showOutScreen();
  }
  refreshGuests();
  refresh();
  return true;
}
/**
 * Host: start the next round for everyone still in the game, on a fresh map, and enter it. Each
 * guest is sent it, with a spot of their own beside the host.
 */
function playAgainTogether(withCreature: boolean) {
  hostWithCreature = withCreature;
  if (startRoundForEveryone()) enterGame();
}
/**
 * Host: start a new round for everyone still in the game, on a fresh map, ready to enter with a
 * click or tap. Each guest is sent it, with a spot of their own beside the host. While `arriving`
 * back on the first level after a loss, the white and its name stay up. Returns false if this
 * player is not the host of a game.
 */
function startRoundForEveryone(arriving = false): boolean {
  const session = lobby.session;
  if (!session?.isHost || !session.inGame) return false;
  roundOver = false;
  newMultiplayerRound(undefined, 0, undefined, arriving);
  session.sendRoundStarted();
  otherPoses.clear();
  poseSender.resend();
  sendWelcomeBeside(session, 0);
  refresh();
  return true;
}
/**
 * Host: send every guest the level just started, `seconds` into the round, each with a spot of
 * their own beside the host.
 */
function sendWelcomeBeside(session: NonNullable<typeof lobby.session>, seconds: number) {
  const host = { ...player.position, yaw: player.yawRadians };
  const taken: { x: number; z: number }[] = [host];
  for (const id of session.players.keys()) {
    if (id === session.you) continue;
    const stand = standBeside(level, host, taken);
    taken.push(stand);
    const map = seededMap!;
    session.fromHost({ type: 'welcome', map, seconds, stand, round: shared.snapshot() }, id);
  }
}
mpPlayAgain.textContent = MULTIPLAYER_CONFIG.text.ending.playAgain;
mpPlayAgainWithout.textContent = MULTIPLAYER_CONFIG.text.ending.playAgainWithoutCreature;
for (const [button, withCreature] of [
  [mpPlayAgain, true],
  [mpPlayAgainWithout, false],
] as const) {
  button.addEventListener('click', (e) => {
    e.stopPropagation();
    playAgainTogether(withCreature);
  });
}
// Walking into another player's figure stops this player (its hitbox), and both grunt.
player.onCollide((mesh) => {
  const other = otherPlayers.playerOf(mesh);
  const session = lobby.session;
  if (other !== undefined && session?.inGame && !shared.mustWaitForHost('bump')) {
    bumps.walkedInto(session, other, performance.now() / 1000);
  }
});

newRound();
// Back into this tab's game after a reload, if its place is still held.
lobby.begin();

/** Show the start screen and play the hum to match whether the player is in the game. */
function refresh() {
  const active = player.isActive;
  // A card over the game stays in view under the pause screen (add-creature-to-multiplayer
  // design.md decision 13).
  overlay.hidden = active || escaping;
  card.setCovered(!overlay.hidden);
  playChoice.hidden = started;
  // Once a round is won, the pause screen offers the next: alone, or the host's for everyone.
  const won = card.kind === 'won';
  endPlayChoice.hidden = !won || lobby.inGame;
  mpEndChoice.hidden = !won || !lobby.inGame || lobby.session?.isHost !== true;
  // The pause screen of a multiplayer game shows the host the invite code.
  lobby.showOnPause(started && !overlay.hidden);
  updateHostPanel();
  if (active && !movingOn && !card.shown) hum.start();
  else if (!active && !escaping && !caughtSoundPlaying) hum.pause();
  // Every other sound plays through the hum's audio, so it pauses with it.
  if (hum.audioContext) {
    creatureSounds.attach(hum.audioContext);
    keySounds.attach(hum.audioContext);
    escapeTune.attach(hum.audioContext);
    gruntSound.attach(hum.audioContext);
    footsteps.attach(hum.audioContext);
    lookSound.attach(hum.audioContext);
    crackSound.attach(hum.audioContext);
    caughtSound.attach(hum.audioContext);
    chime.attach(hum.audioContext);
    clank.attach(hum.audioContext);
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
  // On the way to the next level, and while a card shows, the hum stays faded out.
  if (!movingOn && !card.shown) hum.start();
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
 * Host: whether the next new round has the creature, as the host chose when starting the game or
 * playing again (add-creature-to-multiplayer design.md decision 10). The admin's dev menu can take
 * it out for everyone.
 */
let hostWithCreature = true;

/**
 * Start a multiplayer round on `seeded`, by default a fresh multiplayer map, `seconds` after the
 * round began (0 for the host starting it), in the state `snapshot` describes if it is under way,
 * by default a new round with the creature if the host chose it. It is played with the shared
 * rules, and nobody can pause it: its clock runs on while this player is out of the game.
 */
function newMultiplayerRound(
  seeded: SeededMap = {
    level: firstLevel(),
    seed: randomSeed(),
    settings: levelGeneration(firstLevel(), true),
  },
  seconds = 0,
  snapshot?: RoundSnapshot,
  arriving = false,
) {
  const session = lobby.session!;
  const state: RoundSnapshot = snapshot ?? {
    level: seeded.level,
    levelTimes: [],
    holders: [],
    escaped: [],
    caught: [],
    creature: hostWithCreature && dev.creature,
  };
  // Before the level is built: the round asks who moves the creature as it starts.
  shared.attach(session);
  round.setWithCreature(state.creature === true);
  newRound(seeded, shared, arriving);
  round.runClockFrom(seconds);
  roundStartedAt = Date.now() - seconds * 1000;
  shared.start(session, state);
  started = true;
}

const devMenu = new DevMenu({
  newRound: () => newRound(),
  glitchKey: () => round.glitchKey(),
  canOpenLive: () => player.isActive && !card.shown && !movingOn && !escaping,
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
for (const [id, label, again, withCreature] of playButtons) {
  const button = document.getElementById(id) as HTMLButtonElement;
  button.textContent = label;
  button.addEventListener('click', (e) => {
    e.stopPropagation();
    if (again) {
      roundOver = false;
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
  footsteps.update(dt, player.lastMoveMetres);
  const session = lobby.session;
  if (session?.inGame) {
    const view = player.position;
    // Players who are out of the round are no longer seen.
    const inside = new Map<PlayerId, PlayerInfo>();
    for (const [id, info] of session.players) if (!shared.state.isOut(id)) inside.set(id, info);
    otherPlayers.update(
      performance.now() / 1000,
      inside,
      built?.lighting,
      view.x,
      view.z,
      session.away,
      shared.state.holders,
    );
  }
  minimap.setOthers(otherPlayers.drawn);
  round.update(dt);
  // The level's far-off chime and clank count down only while the player is in the level.
  if (player.isActive && !card.shown && !escaping && !movingOn && !round.isEscaping) {
    chime.update(dt);
    clank.update(dt);
  }
  // The host passes keys on between players who touch.
  if (session?.isHost && session.inGame && !roundOver) {
    shared.update(insidePositions(), (a, b) => hasLineOfSight(level, a, b));
  }
  if (session?.inGame && started && !roundOver && !escaping && !shared.isOut) {
    const pose = { ...player.position, yaw: player.yawRadians };
    poseSender.update(dt, pose, (p) => session.sendPose(p));
  }
  if (
    session?.isHost &&
    performance.now() / 1000 - hostRoundSavedAt >= MULTIPLAYER_CONFIG.hostRound.saveSeconds
  ) {
    saveHostRound();
  }
  if (
    session?.isHost &&
    !overlay.hidden &&
    performance.now() / 1000 - hostPanelShownAt >= MULTIPLAYER_CONFIG.hostList.refreshSeconds
  ) {
    updateHostPanel();
  }
  devLights.update(round.keyReadout);
  scene.render();
});

window.addEventListener('resize', () => {
  engine.resize();
});
