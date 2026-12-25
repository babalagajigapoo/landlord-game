// Which edition this is, and the two questions everybody asks (Tansy, 2026-12-24). tools/make_edition.py writes this file for the clean one.
import { S } from './game.js';

export const EDITION = 'full';   // 'full': Nudity can be switched on. 'clean': it can't, and the art, scenes and words aren't in the files
export const BLUR = true;        // the funny squares, over anybody who'd be undressed and over a covered swear. false: just the towel (and a plain bar over the word)

export const nudity = () => EDITION === 'full' && !!(S && S.settings && S.settings.nudity === true);      // off unless it was switched on
export const cussing = () => !(S && S.settings && S.settings.cussing === false);                         // on unless it was switched off

// an old save's one Modesty switch becomes the two, once: Nudity goes off, Cussing stays the way Modesty had it
export function oldModesty(st) {
  if (typeof st.nudity !== 'boolean') st.nudity = false;
  if (typeof st.cussing !== 'boolean') st.cussing = !st.modesty;
  delete st.modesty; return st;
}
