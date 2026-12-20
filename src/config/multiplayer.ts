import type { Refusal } from '../../shared/protocol';

/**
 * Multiplayer: playing a round with friends through the game server. Rules the game and the server
 * must agree on (the longest name, the words in a code) are in shared/protocol.ts; the server's
 * own limits are in server/config.ts.
 */
export const MULTIPLAYER_CONFIG = {
  connection: {
    /** How long to wait for the server to answer before saying multiplayer is not available, seconds. */
    connectTimeoutSeconds: 8,
    /**
     * After a lost connection, how long before the first try to come back, seconds. Each later
     * pause is twice the last, up to retryMaxSeconds. The game keeps trying until the place is no
     * longer held (SHARED_RULES.awayHoldSeconds), except while the browser says it is offline.
     */
    retrySeconds: 2,
    /** The longest pause between tries to come back, seconds. */
    retryMaxSeconds: 15,
  },
  /** The host's round, kept in the browser so a reload or reopening the game carries it on. */
  hostRound: {
    /**
     * The host's own position is saved at most this often, seconds. The round's decisions are
     * saved as they are made.
     */
    saveSeconds: 1,
  },
  /** Where a newly accepted player appears: beside the host, on open floor in sight of them. */
  joinBeside: {
    /** How far from the host, metres. */
    distanceMetres: 1.5,
    /**
     * Directions tried in turn, degrees from the way the host faces (positive to the right); the
     * first that is clear of walls is used.
     */
    anglesDegrees: [90, -90, 180, 135, -135, 45, -45, 0],
    /** Least distance from where another player stands, so two do not appear on one spot, metres. */
    clearOfOthersMetres: 1,
  },
  /**
   * How often each browser sends where its player stands, times per second. It is sent only when
   * it has changed, and again whenever someone joins.
   */
  poseUpdatesPerSecond: 10,
  /** How many of each other player's latest positions are kept, to draw them eased between. */
  posesKept: 4,
  /**
   * Other players are drawn this far in the past, eased between the positions they sent, so
   * they move smoothly although positions arrive only now and then, seconds.
   */
  drawDelaySeconds: 0.15,
  /**
   * Another player's figure: a few simple shapes, standing on the floor, facing +z before it is
   * turned. Its head is at about eye height (PLAYER_CONFIG.eyeHeight).
   */
  figure: {
    /** Colours of the figures, given out in turn by player number. */
    colors: [
      '#3a6fd8',
      '#d84a3a',
      '#3fae4f',
      '#8a4fd0',
      '#e08a2a',
      '#2aa8a8',
      '#d65aa0',
      '#e8e8e8',
    ],
    legs: { lengthMetres: 0.85, thicknessMetres: 0.15, spacingMetres: 0.2 },
    torso: { lengthMetres: 0.6, widthMetres: 0.42, depthMetres: 0.24 },
    arms: { lengthMetres: 0.62, thicknessMetres: 0.1 },
    /** Gap between the top of the torso and the head, metres. */
    neckMetres: 0.03,
    head: { diameterMetres: 0.26 },
    /** A dark band across the front of the head, like a visor, showing which way it faces. */
    face: {
      color: '#1b1b1b',
      widthMetres: 0.2,
      heightMetres: 0.07,
      depthMetres: 0.05,
      /** How far the band sits above the middle of the head, metres. */
      raiseMetres: 0.02,
    },
    /**
     * The key a player holds, in their figure's right hand while they hold one, so the others can
     * see who has a key: a ring at the hand, and a shaft with two teeth hanging below it, upright
     * across the figure. Larger than a real key, to be seen from a distance.
     */
    key: {
      color: '#e0b84a',
      ringDiameterMetres: 0.09,
      ringThicknessMetres: 0.022,
      shaftLengthMetres: 0.13,
      shaftThicknessMetres: 0.022,
      toothLengthMetres: 0.04,
      /** Gap between the teeth along the shaft, metres. */
      toothGapMetres: 0.03,
      /** How far in front of the arm the key is held, metres. */
      forwardMetres: 0.06,
      /**
       * The least light the key takes, as a share of full light (0 to 1), so a key stays easy to
       * see in the dark stretches.
       */
      minLight: 0.6,
    },
    /** Sides around round parts (legs, arms, head, the key's ring). */
    segments: 12,
    /**
     * Light on a surface facing straight down, as a share of one facing straight up (0 to 1);
     * in between it blends, like the level's fill light. Gives the figure some shape.
     */
    downShade: 0.6,
    /**
     * Height at which the light falling on the figure is taken from the level's lighting,
     * metres above the floor. It is taken each frame where the figure stands.
     */
    lightHeightMetres: 1.2,
    /**
     * A player who is away (their connection dropped, their place held): their figure looks stuck
     * in the floor, sunk part way down, and flickers as if about to fade out. It rises out again
     * when they are back.
     */
    away: {
      /** How far the figure sinks into the floor, metres (the legs are about 0.85 m). */
      sinkMetres: 0.7,
      /** How long sinking all the way, or rising all the way out, takes, seconds. */
      sinkSeconds: 1.2,
      /** How see-through the figure is between flickers: its opacity, 0 to 1. */
      opacity: 0.85,
      /** The flicker: short dips in opacity at random moments. */
      flicker: {
        /** Average time between dips, seconds (they come at random). */
        meanGapSeconds: 0.5,
        /** How long each dip lasts, seconds. */
        dipSeconds: 0.07,
        /** The figure's opacity during a dip, 0 to 1. */
        dipOpacity: 0.15,
      },
    },
  },
  /**
   * Players cannot walk through each other. Each has a hitbox the size of their figure's torso
   * seen from above (figure.torso width and depth), from the floor to the shoulders, turning with
   * them. Walking into someone stops you, and both players hear a short, low grunt.
   */
  bump: {
    /**
     * A player already this far inside someone's hitbox (joining on the same spot, or both
     * stepping into the same place at once) can walk out of it freely, metres.
     */
    overlapToleranceMetres: 0.05,
    /**
     * Every move into someone's hitbox grunts, but at most once in this long for the same
     * player, seconds.
     */
    minGapSeconds: 0.1,
    /**
     * The grunt, generated in code: a low buzzing voice whose pitch falls, shaped into an "uh" by
     * two vowel resonances, with a little breath, over in a moment.
     */
    grunt: {
      /** Loudness, 0 to 1. */
      gain: 0.18,
      /** Pitch of the voice at the start and at the end, Hz. */
      startHz: 125,
      endHz: 85,
      /** Random change in the pitch each time, as a share, 0 to 1. */
      pitchVariation: 0.1,
      /** How quickly it starts, and how long it lasts in all, seconds. */
      attackSeconds: 0.02,
      durationSeconds: 0.24,
      /** The vowel's resonances: centre, Hz; sharpness (Q); and loudness, 0 to 1. */
      formants: [
        { hz: 520, q: 5, gain: 1 },
        { hz: 1100, q: 7, gain: 0.35 },
      ],
      /** Breath under the voice: loudness, 0 to 1, and the centre of its band, Hz. */
      breath: { gain: 0.25, hz: 700, q: 1.5 },
    },
  },
  /** Keys in a multiplayer round: the first player to find the key gets one, and copies it on. */
  key: {
    /**
     * A key holder this close to a player without a key, centre to centre, with no wall between
     * them, gives them a copy, metres. Must be more than the hitboxes let two players come (about
     * 0.42 m face to face, 0.51 m side by side, 0.54 m corner on), or nobody could get close
     * enough: so a copy passes when they bump.
     */
    touchDistanceMetres: 0.75,
  },
  /**
   * Another player on the small and large maps: a dot in their figure's colour, shown only while
   * they stand on a cell this player has already seen.
   */
  mapDot: {
    /** Diameter, CSS pixels. */
    diameterPx: 7,
    /** The ring around the dot, so dark colours show on the dark map. */
    outlineColor: 'rgba(255, 255, 255, 0.85)',
    /** Width of the ring, CSS pixels. */
    outlinePx: 1.5,
  },
  /**
   * The name above another player's figure, always turned to face the viewer; seen from behind
   * the player, it reads backwards.
   */
  nameSign: {
    /** Height of the sign, metres, when near. */
    heightMetres: 0.2,
    /**
     * Least height the sign takes up on screen, degrees of view: further away it grows, so the
     * name can still be read from across a room.
     */
    minHeightDegrees: 1.1,
    /** Gap between the top of the head and the bottom of the sign, metres. */
    gapAboveHeadMetres: 0.12,
    /** The name's lettering on the sign's texture: CSS font weight and family, and its size, pixels. */
    fontWeight: 'bold',
    fontFamily: 'sans-serif',
    fontSizePx: 64,
    /** Space around the name on the texture, pixels. */
    paddingPx: 14,
    textColor: '#ffffff',
    backgroundColor: '#000000',
    /** Opacity of the sign's background, 0 to 1. */
    backgroundOpacity: 0.45,
  },
  /** Keys in the browser's storage (localStorage). */
  storage: {
    /** The name last used, offered again next time. */
    name: 'game001.multiplayer.name',
    /** The browser's own random identifier, so the admin can tell hosts apart (no other use). */
    browserId: 'game001.multiplayer.browserId',
    /**
     * This browser's place in a game (its code, secret, role, number and name), so any tab of
     * the browser comes back to it (add-rejoining design.md decision 1).
     */
    place: 'game001.multiplayer.place',
    /** The host's round: the map, its start, the referee and where the host stands. */
    hostRound: 'game001.multiplayer.hostRound',
  },
  /** The address parameter of an invite link, holding the invite code. */
  joinLinkParam: 'join',
  /** How an invite code is shown to the host: its words joined by this. */
  codeDisplaySeparator: ' ',
  /** The host's answer to a join request, as KeyboardEvent.code values. */
  keys: {
    yes: ['KeyY'],
    no: ['KeyN'],
  },
  /** How long short notices over the game stay on screen (someone left, where the code is), seconds. */
  noticeSeconds: 4,
  /** How long "Link copied" stays on the pause screen, seconds. */
  copiedSeconds: 2.5,
  /** The host's list of players on the pause screen (add-rejoining design.md decisions 16 and 17). */
  hostList: {
    /** How often the list is brought up to date while it shows, seconds. */
    refreshSeconds: 0.5,
    /** Kick and Ban need a second click within this long, seconds. */
    confirmSeconds: 3,
  },
  text: {
    /** The start screen's multiplayer part. */
    heading: 'Play with friends',
    nameLabel: 'Your name',
    startGame: 'Start a multiplayer game',
    /** Starting a multiplayer game whose first round has no creature (decision 30). */
    startGameWithoutCreature: 'Start without the creature',
    joinGame: 'Join a game',
    /** Shown while the server is creating the host's game. */
    starting: 'Starting a game…',
    /** When the name field is empty. */
    needName: 'Please give your name.',
    /** The join screen. */
    joinTitle: 'Join a game',
    codeLabel: 'Invite code',
    codePlaceholder: 'five words',
    askToJoin: 'Ask to join',
    back: 'Back',
    /** When the code field is empty. */
    needCode: 'Please enter the invite code.',
    /** The waiting screen, while the host decides. */
    waiting: 'Asking the host to let you in…',
    cancel: 'Cancel',
    /** The pause screen, for the host. {code} becomes the invite code. */
    inviteCode: 'Invite code: {code}',
    copyLink: 'Copy invite link',
    linkCopied: 'Link copied',
    /** If the browser will not copy: {link} becomes the link, to copy by hand. */
    copyFailed: 'Copy this link: {link}',
    /** Shown to the host as they enter a new game, for the mouse or for touch. */
    inviteHint: {
      mouse: 'Press Esc for the invite code',
      touch: 'Tap ❚❚ for the invite code',
    },
    /** The host's notice when someone asks to join. {name} becomes their name. */
    joinRequest: '{name} wants to join',
    /** The notice's buttons, with the mouse (naming the keys) and by touch. */
    yes: { mouse: 'Yes (Y)', touch: 'Yes' },
    no: { mouse: 'No (N)', touch: 'No' },
    /** Over the game when another player leaves. {name} becomes their name. */
    playerLeft: '{name} left the game.',
    /** Over the game when another player's connection drops, and when they are back. */
    playerAway: '{name} lost connection…',
    playerBack: '{name} is back.',
    /** While this player's own connection is lost and the game tries to come back. */
    reconnecting: 'Reconnecting…',
    /** After a reload, while the page goes back into its game. */
    rejoining: 'Rejoining…',
    /** A guest who needs the host's answer while the host is away. */
    waitingForHost: 'Waiting for the host…',
    /** Leaving a multiplayer game on purpose (pause, reconnecting and waiting screens). */
    leaveGame: 'Leave game',
    /** Coming back too late: a guest (who then sees the join screen), and the host. */
    placeGone: 'Your place in the game has gone.',
    gameOver: 'The game is over.',
    /** This tab's place was taken by another tab with the same place (a duplicated tab). */
    replaced: 'This game was opened in another tab.',
    /** Notices over the game about keys and the crack. {name} becomes the other player's name. */
    keyFound: '{name} found the key. Look for the crack of light.',
    keyCopied: '{name} gave you a copy of the key.',
    keyPassed: '{name} left the game, so their key passed to you.',
    /** When the creature caught the last key holder inside. */
    keyPassedCaught: 'It caught {name}, so their key passed to you.',
    gotOut: '{name} got out.',
    /** To the others when the creature catches a player. */
    caught: 'It caught {name}.',
    needKey: 'You need a key to go through.',
    /** Stands in for the name of a player who is no longer known. */
    someone: 'Someone',
    /** The screen an escaped player waits on, listing every player in the game. */
    out: {
      title: 'You got out. Waiting for the others…',
      /** The title for a player the creature caught. */
      caughtTitle: 'It caught you. Waiting for the others…',
      /** One line per player. {name} becomes their name. */
      player: {
        out: '{name}: out',
        caught: '{name}: caught',
        withKey: '{name}: inside, has a key',
        withoutKey: '{name}: inside, no key',
      },
      /** After this player's own name, as in "Sam (you): out". */
      you: ' (you)',
    },
    /**
     * How a level or the round ended, on the card under the won or lost heading
     * (add-creature-to-multiplayer design.md decision 13). {time} becomes the level's time (or the
     * round's, on the last level), as minutes:seconds, and {names} the names.
     */
    ending: {
      /** A won level or round, as each player sees it. */
      won: {
        everyoneOut: 'Everyone got out in {time}.',
        /** To those who got out, followed by who was caught and who was left behind. */
        youGotOut: 'You got out in {time}.',
        othersCaught: 'It caught {names}.',
        othersLeft: 'You left {names} behind.',
        youWereCaught: 'It caught you, but the others got out in {time}.',
        youWereLeft: 'The others left without you, but they got out in {time}.',
      },
      /** Under it, unless everyone got out: how many got out, of everyone in the game. */
      score: 'Score: {escaped} of {total}',
      /** A lost round: the creature caught everyone still inside, and nobody got out. */
      allCaught: 'It caught everyone.',
      /** Under allCaught: the round's time. */
      allCaughtTime: 'Time: {time}',
      /** Joining a list of names: between all but the last two, and before the last. */
      namesSeparator: ', ',
      namesLastSeparator: ' and ',
      /** The host's buttons for the next round, with the creature and without it. */
      playAgain: 'Play again',
      playAgainWithoutCreature: 'Play again without the creature',
      /** What guests see instead, while the host decides. */
      waitForHost: 'Waiting for the host to start the next round.',
      /** To a player let in after the round ended (who also sees waitForHost). */
      joinedAfter: 'You joined after the round ended.',
    },
    /** The screen when a game ends for this player, and its button back to the start screen. */
    hostLeft: 'The host left, so the game is over.',
    stopped: 'The game was stopped.',
    removed: 'You were removed from the game.',
    /** When the host kicked or banned this player. */
    removedByHost: 'The host removed you from the game.',
    /** To a guest the host moved beside them. */
    broughtByHost: 'The host brought you to them.',
    /** The host's list of players on the pause screen. */
    hostList: {
      title: 'Players',
      /** After the host's own name. */
      you: ' (you)',
      connected: 'connected',
      /** {time} becomes how long the place is still held, as minutes:seconds. */
      away: 'away, {time} left',
      inside: 'inside, no key',
      withKey: 'inside, has a key',
      out: 'out',
      caught: 'caught',
      /** Heading of the players asking to join, each with yes and no. */
      waitingTitle: 'Asking to join',
      yes: 'Yes',
      no: 'No',
      kick: 'Kick',
      ban: 'Ban',
      bringHere: 'Bring to me',
      goTo: 'Go to them',
      /** On Kick or Ban after the first click, until the second. */
      confirm: 'Sure?',
    },
    lost: 'The connection to the game was lost.',
    ok: 'OK',
    /** Told to a player whose copy of the game is older or newer than the server's. */
    reload: 'The game has been updated. Please reload the page.',
    /** Shown when the server cannot be reached. */
    notAvailable: 'Multiplayer is not available right now.',
    /** Why the server would not let a player start or join a game. {max} is the longest name. */
    refused: {
      'not-found': 'No game was found with that code.',
      full: 'That game is full.',
      'name-taken': 'Someone in that game already has that name. Please choose another.',
      'bad-name': 'Please give a name of up to {max} characters.',
      'host-said-no': 'The host did not let you in.',
      'new-games-off': 'New games are not being started right now.',
      busy: 'Too many games are running right now. Please try again later.',
      'too-many-tries': 'Too many tries from this connection. Please wait a while and try again.',
      blocked: 'You cannot play from this connection.',
      'place-gone': 'Your place in the game has gone.',
      banned: 'The host has not let you back into this game.',
    } satisfies Record<Refusal, string>,
  },
};
