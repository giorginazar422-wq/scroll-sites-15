import * as THREE from 'three';
import { curve, curves, step } from './easing.js';

const PI = Math.PI;
const TAU = PI * 2;

// The story: every pose as a curve over the scroll position (0 = top, 1 = end)
export const REST = [0, .3, .56, .82, 1];
export const SLOT = .58, BOXED = .475; // size at the end of the page, and the smaller size inside the case
export const TILT = -.54, OUT = new THREE.Vector3(0, -Math.sin(TILT), Math.cos(TILT)); // OUT: straight up out of the open case
// The case first backs away along OUT, so its open lid slides past the hearing aids without touching them. Only then it drops.
export const CASE = curves({ back: [[0, 0], [.12, 2.9]], y: [[.06, 0], [.12, -1.6], [.23, -13]], roll: [[.1, 0], [.22, .35]] });
export const PAIR = curve([[.095, 0], [.3, TAU], [.58, TAU], [.82, TAU + .5], [1, TAU]]); // one single spin
export const STORY = {
  wide: {
    r: curve([[.08, 2.1], [.2, 2.6], [.3, 2.72], [.56, 1.6], [.82, 2.2]]),
    a: curves({
      x: [[.1, 0], [.3, 0], [.56, .65], [.82, 2]],
      y: [[.1, .3], [.3, 0], [.56, .1], [.82, .15]],
      s: [[.1, .86], [.3, .98], [.56, 1.42], [.82, 2.22], [.95, .8], [1, SLOT]],
      roll: [[.08, -.18], [.19, .12], [.3, 0], [.56, .66], [.82, 2.42], [.98, 0]],
      own: [[.58, 0], [.82, PI]], pivot: [[.58, 0], [.82, 1], [.96, 0]],
    }),
    b: curves({
      x: [[.1, 0], [.3, 0], [.56, .75], [.71, 12], [.87, 12], [1, 0]],
      y: [[.1, -.3], [.3, 0], [.56, .35], [.72, .7], [.86, -.3]],
      z: [[.3, 0], [.56, -3], [.72, -3], [.86, 0]],
      s: [[.1, .86], [.3, .98], [.56, .8], [.86, .9], [1, SLOT]],
      roll: [[.08, .18], [.19, -.12], [.3, 0], [.56, -.03], [.72, .3], [.86, .4], [.98, 0]],
      own: [[.75, 0], [.82, PI]],
    }),
    pose: curve([[.2, 0], [.3, 1], [.56, 1], [.68, .1]]),
  },
};
// Phones and upright tablets: own framing, the subject stays whole and large.
STORY.tall = {
  r: curve([[.08, 1.1], [.19, 1.7], [.3, 1.02], [.56, .9], [.82, 1.2]]),
  a: curves({
    x: [[.1, 0], [.3, -.75], [.56, 1.25], [.82, .5]],
    y: [[.1, .55], [.18, .95], [.3, 1.2], [.56, 0], [.82, .05]],
    s: [[.1, .74], [.3, .73], [.56, 1.14], [.82, 1.5], [.95, .75], [1, SLOT]],
    roll: [[.08, -.18], [.19, .12], [.3, 0], [.56, .56], [.82, 2.02], [.98, 0]],
    own: [[.58, 0], [.82, PI]], pivot: [[.58, 0], [.82, 1], [.96, 0]],
  }),
  b: curves({
    x: [[.1, 0], [.3, .75], [.56, 1], [.71, 8], [.87, 8], [1, 0]],
    y: [[.1, -.45], [.18, -1.1], [.3, -1.4], [.56, 1.1], [.72, 1.3], [.86, -.6]],
    z: [[.3, 0], [.56, -3], [.72, -3], [.86, 0]],
    s: [[.1, .74], [.3, .73], [.56, .68], [.86, .75], [1, SLOT]],
    roll: [[.08, .18], [.19, -.12], [.3, 0], [.56, -.03], [.72, .3], [.86, .4], [.98, 0]],
    own: [[.75, 0], [.82, PI]],
  }),
  pose: curve([[.2, 0], [.3, .6], [.56, 1], [.68, 0]]),
};
export const RISE_A = p => step(0, .125, p), RISE_B = p => step(.008, .133, p), AWAY_A = p => step(.085, .235, p), AWAY_B = p => step(.095, .245, p);
export const OPEN = curve([[.66, 0], [.8, 1], [.85, 1], [.94, 0]]);
export const FOCUS = curve([[.44, 0], [.53, 1], [.6, 1], [.68, 0]]);
