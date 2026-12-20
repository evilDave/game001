import type { LevelConfig } from './levelConfig';

/**
 * Level 1: the waiting rooms (design decision 43). An endless public waiting area: pale
 * institutional green paint with a darker band at waist height, speckled grey lino, off-white
 * ceiling tiles, and cooler light with some panels dead. Its own hum, at 50 Hz with more air. Its
 * own small objects. No creature. Only what differs from the defaults is here.
 */
export const LEVEL_1: LevelConfig = {
  name: 'Level 1',
  creature: false,
  theme: {
    chairs: {
      seat: { color: '#566a7c' },
      back: { color: '#566a7c' },
    },
    lighting: {
      panel: { color: '#f0f6f4', deadColor: '#6c706a' },
      point: { color: '#e6f0ea', intensity: 0.5 },
      fill: { skyColor: '#e4ece2', groundColor: '#6c746a', intensity: 0.23 },
    },
    textures: {
      wallKind: 'paint',
      floorKind: 'lino',
      paint: {
        baseColor: '#b9c7ae',
        band: { color: '#7f9579', heightMetres: 1 },
        rail: { color: '#d8dccd', heightMetres: 0.05 },
      },
      lino: { baseColor: '#9a9a92' },
      ceiling: {
        baseColor: '#d2d2c8',
        pits: { color: '#6a6a62' },
        grid: { color: '#9a9a90' },
      },
      // Less worn than the office, in greyer, greener dirt.
      wallWear: {
        floorGrime: { color: '#4a5046', strength: 0.3 },
        ceilingDust: { color: '#606458', strength: 0.3 },
        insideCorners: { color: '#555a4e', strength: 0.3 },
        outerCorners: { color: '#4a4e44', strength: 0.3 },
      },
    },
    props: {
      kinds: {
        paperCup: {
          message: 'A paper cup. There is still a little water in it.',
          parts: [
            {
              shape: 'cylinder',
              diameterTopMetres: 0.07,
              diameterBottomMetres: 0.05,
              heightMetres: 0.09,
              positionMetres: [0, 0.045, 0],
              color: '#ece9e0',
            },
          ],
        },
        numberTicket: {
          message: 'A queue ticket. The number has faded away.',
          parts: [
            {
              shape: 'box',
              sizeMetres: [0.05, 0.003, 0.08],
              positionMetres: [0, 0.0015, 0],
              color: '#ecdfa8',
            },
          ],
        },
        magazine: {
          message: 'A magazine from years ago. The pages are stuck together.',
          parts: [
            {
              shape: 'box',
              sizeMetres: [0.21, 0.008, 0.28],
              positionMetres: [0, 0.004, 0],
              color: '#a84e3c',
            },
          ],
        },
        clipboard: {
          message: 'A clipboard. The form asks for your name, then asks again.',
          parts: [
            {
              shape: 'box',
              sizeMetres: [0.23, 0.008, 0.32],
              positionMetres: [0, 0.004, 0],
              color: '#8a6a44',
            },
            {
              shape: 'box',
              sizeMetres: [0.21, 0.002, 0.27],
              positionMetres: [0, 0.009, -0.015],
              color: '#eeeadf',
            },
            {
              shape: 'box',
              sizeMetres: [0.08, 0.015, 0.03],
              positionMetres: [0, 0.0155, 0.14],
              color: '#9a9a9a',
            },
          ],
        },
        umbrella: {
          message: 'A black umbrella. It is dry.',
          parts: [
            {
              shape: 'box',
              sizeMetres: [0.06, 0.06, 0.8],
              positionMetres: [0, 0.03, 0],
              color: '#262c34',
            },
            {
              shape: 'box',
              sizeMetres: [0.03, 0.03, 0.12],
              positionMetres: [0, 0.03, -0.46],
              color: '#3a2a20',
            },
            {
              shape: 'box',
              sizeMetres: [0.08, 0.03, 0.03],
              positionMetres: [0.04, 0.03, -0.51],
              color: '#3a2a20',
            },
          ],
        },
        glove: {
          message: 'A single glove. Nobody came back for it.',
          parts: [
            {
              shape: 'box',
              sizeMetres: [0.09, 0.02, 0.11],
              positionMetres: [0, 0.01, 0],
              color: '#5e4636',
            },
            {
              shape: 'box',
              sizeMetres: [0.08, 0.016, 0.08],
              positionMetres: [0, 0.008, 0.095],
              color: '#5e4636',
            },
            {
              shape: 'box',
              sizeMetres: [0.025, 0.016, 0.05],
              positionMetres: [0.06, 0.008, 0.02],
              color: '#5e4636',
            },
          ],
        },
      },
    },
    audio: {
      hum: {
        mainsHz: 50,
        mainsGain: 0.3,
        buzz: { gain: 0.06, lowpassHz: 400 },
        overtone: { gain: 0.02 },
        air: { gain: 0.28, lowpassHz: 900 },
      },
      chime: { volume: 0.05 },
    },
  },
  // More, mid-sized rooms (the waiting rooms), and fewer, smaller open areas.
  generation: {
    rooms: { count: 50, minSizeCells: 3, maxSizeCells: 6 },
    chairs: { wallShare: 0.6, facingWallShare: 0.3 },
    openAreas: { count: 2, maxSizeCells: 8 },
    lights: { darkPatches: 3, deadShare: 0.12 },
  },
  multiplayerGeneration: {
    rooms: { minSizeCells: 3, maxSizeCells: 6 },
    chairs: { wallShare: 0.6, facingWallShare: 0.3 },
    openAreas: { count: 1, maxSizeCells: 8 },
    lights: { darkPatches: 2, deadShare: 0.12 },
  },
};
