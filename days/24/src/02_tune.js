// =====================================================================================
//  TUNING: every feel value in one place. Metres, seconds, radians.
// =====================================================================================
const TUNE = {
  // the night
  DAWN: 126,              // the length of the sky's scale. It is not a clock: only deliveries move the night on
  STAR2: 5, STAR3: 10,    // lighting every house is one star; a chain this long on the way is two, or three
  // flying
  CRUISE: 21.8, VMIN: 13.1, VMAX: 38.3,
  GRAV: 18.3,               // how strongly diving speeds up and climbing slows down
  DRAG: 0.32,             // how fast the speed settles back to cruise
  TURN: 1.24,             // turn rate at cruise (rad/s); a little less when fast
  TURN_EASE: 5.2,         // how quickly a turn starts and stops
  PITCH: 0.62,            // steepest climb or dive
  PITCH_EASE: 4.0,
  CEIL: 86, EDGE: 235,    // soft ceiling and the edge of the village
  // aiming: raise CATCH_* and YAW_HELP for an easier game, 0 for YAW_HELP turns the nudge off
  CATCH_ALONG: 9, CATCH_SIDE: 6.5,   // how far off a drop may be and still curve into the chimney
  CATCH_LOSS: 0.11,       // the catch shrinks by this much for each metre of height
  CATCH_MIN: 0.5,         // ...but never below this share
  YAW_HELP: 0.55,         // nudge towards a chimney you are nearly lined up with
  DROP_V: 5, FALL: 24, DROP_GAP: 0.32,
  LOW: 10,                // a drop from less than this above the chimney is a low pass
  CHAIN_MAX: 5,           // points grow with the chain up to here
  // the four acts: calm, northern lights, snowstorm, then a clear night for the lanterns. Where each begins on the sky's scale.
  ACT: [0, 34, 71, 103],
  // the sky follows your deliveries: this many houses lit brings each act on. Between them it drifts on slowly, but never
  // into the next act. SKY_RATE: how fast it catches up after a delivery
  ACT_HOUSES: [0, 4, 8, 12], SKY_RATE: 4.7,
  // the chain now runs out: a house in this many seconds keeps it going, and a trick tops it up
  CHAIN_TIME: 17, TRICK_CHAIN: 10,
  // tricks: each gives a few points and keeps the chain alive, less when you repeat that kind soon after (it heals in TRICK_HEAL seconds)
  TRICK_PTS: 40, TRICK_FADE: .5, TRICK_HEAL: 18, TRICK_COOL: 5,
  BEAM_W: .7,             // how fast the lighthouse beam sweeps round (rad/s)
  SPRAY_H: 6.4, SPRAY_T: 1.1,   // low enough over the sea, for this long
  GATE_GAP: 15, GATE_WIN: 4.6, GATE_H: 10,    // trees this far apart; pass within GATE_WIN of the middle, lower than GATE_H
  // the storm
  STORM_FOG: .0165, NOSE_R: 58,
  // every GUST_EVERY seconds lightning lights up the village, then a gust pushes the sleigh sideways at up to GUST m/s
  GUST: 9.6, GUST_EVERY: 5.5,
};
