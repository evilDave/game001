import type { LevelConfig } from './levelConfig';

/**
 * Level 2: the archive (design decision 45). A basement records store below the waiting rooms:
 * grey painted breeze-block walls, a bare concrete floor, grey ceiling tiles, and cold light
 * from narrow tube fittings, some dead. Rows of floor-to-ceiling shelving turn most rooms into
 * aisles, a few room shapes repeat, and closed doors stand in plain walls. A ventilation drone,
 * and now and then a far-off clank. Its own objects. The creature is back. Only what differs from
 * the defaults is here.
 */
export const LEVEL_2: LevelConfig = {
  name: 'Level 2',
  creature: true,
  theme: {
    lighting: {
      // Long, narrow tube fittings rather than square panels.
      panel: { widthMetres: 0.15, lengthMetres: 1.5, color: '#eef4fa', deadColor: '#5a5e62' },
      point: { color: '#dfe8f0', intensity: 0.47 },
      fill: { skyColor: '#d8e0e6', groundColor: '#5e6266', intensity: 0.21 },
    },
    textures: {
      wallKind: 'blockwork',
      floorKind: 'concrete',
      ceiling: {
        baseColor: '#9a9c98',
        pits: { color: '#5a5c58' },
        grid: { color: '#7a7c78' },
      },
      // Grey dirt, a little lighter than the office's.
      wallWear: {
        floorGrime: { color: '#3e403e', strength: 0.35 },
        ceilingDust: { color: '#545654', strength: 0.35 },
        insideCorners: { color: '#484a48', strength: 0.35 },
        outerCorners: { color: '#404240', strength: 0.35 },
      },
    },
    props: {
      kinds: {
        file: {
          message: 'A file. Every page in it is the same form.',
          parts: [
            {
              shape: 'box',
              sizeMetres: [0.24, 0.003, 0.31],
              positionMetres: [0, 0.0015, 0],
              color: '#c9aa6c',
            },
            {
              shape: 'box',
              sizeMetres: [0.21, 0.008, 0.29],
              positionMetres: [0.01, 0.007, 0.005],
              color: '#ece8dc',
            },
            {
              shape: 'box',
              sizeMetres: [0.24, 0.003, 0.31],
              positionMetres: [-0.012, 0.0125, -0.008],
              color: '#c9aa6c',
            },
          ],
        },
        indexCard: {
          message: 'An index card. It says to see another card.',
          parts: [
            {
              shape: 'box',
              sizeMetres: [0.127, 0.002, 0.076],
              positionMetres: [0, 0.001, 0],
              color: '#f2efe6',
            },
            {
              shape: 'box',
              sizeMetres: [0.127, 0.0005, 0.003],
              positionMetres: [0, 0.00225, -0.026],
              color: '#c04a44',
            },
          ],
        },
        boxLid: {
          message: 'The lid of an archive box. The label says PENDING.',
          parts: [
            {
              shape: 'box',
              sizeMetres: [0.27, 0.045, 0.39],
              positionMetres: [0, 0.0225, 0],
              color: '#b09a74',
            },
            {
              shape: 'box',
              sizeMetres: [0.1, 0.002, 0.06],
              positionMetres: [0, 0.046, 0.08],
              color: '#e8e4d8',
            },
          ],
        },
        keys: {
          message: 'A bunch of keys. None of them look like they fit anything.',
          parts: [
            {
              shape: 'cylinder',
              diameterTopMetres: 0.03,
              diameterBottomMetres: 0.03,
              heightMetres: 0.003,
              positionMetres: [0, 0.0015, 0],
              color: '#9a9a9a',
            },
            {
              shape: 'box',
              sizeMetres: [0.055, 0.003, 0.018],
              positionMetres: [0.04, 0.0015, 0.005],
              color: '#c8b060',
            },
            {
              shape: 'box',
              sizeMetres: [0.018, 0.003, 0.055],
              positionMetres: [-0.004, 0.0045, 0.04],
              color: '#b0b0aa',
            },
            {
              shape: 'box',
              sizeMetres: [0.05, 0.003, 0.016],
              positionMetres: [-0.036, 0.0015, -0.012],
              color: '#c8b060',
            },
          ],
        },
        torch: {
          message: 'A torch. The batteries are dead.',
          parts: [
            {
              shape: 'cylinder',
              diameterTopMetres: 0.035,
              diameterBottomMetres: 0.035,
              heightMetres: 0.17,
              positionMetres: [0, 0.085, 0],
              color: '#2a2c30',
            },
            {
              shape: 'cylinder',
              diameterTopMetres: 0.05,
              diameterBottomMetres: 0.038,
              heightMetres: 0.05,
              positionMetres: [0, 0.195, 0],
              color: '#3a3c40',
            },
            {
              shape: 'cylinder',
              diameterTopMetres: 0.044,
              diameterBottomMetres: 0.044,
              heightMetres: 0.003,
              positionMetres: [0, 0.2215, 0],
              color: '#c8c8bc',
            },
          ],
        },
        shoe: {
          message: 'One shoe, set down neatly.',
          parts: [
            {
              shape: 'box',
              sizeMetres: [0.1, 0.02, 0.27],
              positionMetres: [0, 0.01, 0],
              color: '#2a2420',
            },
            {
              shape: 'box',
              sizeMetres: [0.09, 0.07, 0.15],
              positionMetres: [0, 0.055, 0.05],
              color: '#3e2c22',
            },
            {
              shape: 'box',
              sizeMetres: [0.088, 0.04, 0.1],
              positionMetres: [0, 0.04, -0.07],
              color: '#3e2c22',
            },
          ],
        },
        stamp: {
          message: 'A rubber stamp. It says RECEIVED.',
          parts: [
            {
              shape: 'box',
              sizeMetres: [0.06, 0.006, 0.035],
              positionMetres: [0, 0.003, 0],
              color: '#6a2a24',
            },
            {
              shape: 'box',
              sizeMetres: [0.06, 0.02, 0.035],
              positionMetres: [0, 0.016, 0],
              color: '#6a4a32',
            },
            {
              shape: 'cylinder',
              diameterTopMetres: 0.02,
              diameterBottomMetres: 0.015,
              heightMetres: 0.05,
              positionMetres: [0, 0.051, 0],
              color: '#8a5e3c',
            },
            {
              shape: 'cylinder',
              diameterTopMetres: 0.028,
              diameterBottomMetres: 0.03,
              heightMetres: 0.02,
              positionMetres: [0, 0.086, 0],
              color: '#8a5e3c',
            },
          ],
        },
      },
    },
    audio: {
      // A ventilation drone rather than the lights' hum: low, with little buzz and a lot of air.
      hum: {
        volume: 0.24,
        mainsHz: 46,
        mainsGain: 0.3,
        buzz: { gain: 0.03, lowpassHz: 300 },
        overtone: { gain: 0.01 },
        air: { gain: 0.42, lowpassHz: 480 },
        wobble: { rateHz: 0.11, depth: 0.14 },
      },
      // Harder, drier steps on concrete: a sharper thump and less brush.
      footsteps: {
        thump: { cutoffHz: 320, decaySeconds: 0.07 },
        body: { gain: 0.28, decaySeconds: 0.05 },
        brush: { bandHz: 1400, gain: 0.05, decaySeconds: 0.04 },
      },
      clank: { volume: 0.07 },
    },
  },
  // Fewer, bigger rooms, most of them stack rooms, stamped from a few shapes; doors here and there.
  generation: {
    rooms: { count: 26, minSizeCells: 5, maxSizeCells: 9, templates: 3 },
    openAreas: { count: 2, maxSizeCells: 8 },
    shelving: { roomShare: 0.7 },
    doors: { count: 12 },
    lights: { deadShare: 0.15 },
  },
  multiplayerGeneration: {
    rooms: { count: 12, minSizeCells: 5, maxSizeCells: 9, templates: 2 },
    openAreas: { count: 1, maxSizeCells: 8 },
    shelving: { roomShare: 0.7 },
    doors: { count: 6 },
    lights: { deadShare: 0.15 },
  },
};
