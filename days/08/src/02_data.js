// =====================================================================================
//  Battle data: the field, the three unit roles (both armies share them), economy,
//  Santa (the power you earn), the workshop cannons and how Jack Frost plays. Units are in pixels
//  and seconds. tools/test.mjs plays whole battles with bots to keep these honest.
// =====================================================================================
const FIELD = {
  W: 600,                // lane length in pixels
  youFront: 60,          // the face of Santa's Workshop (enemies stop here to hit it)
  foeFront: 540,         // the face of the Frost Workshop
  youDoor: 36, foeDoor: 564,
  depth: 9,              // lane depth: units spread over this many pixels so crowds read
};
// counter: the type this unit hits for COUNTER x damage. w: body width used for spacing and reach.
const UNITS = {
  elf:      { cost: 15, hp: 44, dmg: 9,  rate: 0.7,  range: 7,  speed: 27, cd: 0.9, bounty: 11, w: 8,  counter: 'snowman',  hitAt: 0.12 },
  snowman:  { cost: 30, hp: 52, dmg: 11, rate: 1.25, range: 56, speed: 14, cd: 2.0, bounty: 21, w: 10, counter: 'reindeer', hitAt: 0.16, ranged: true, throwH: 15 },
  reindeer: { cost: 45, hp: 80, dmg: 13, rate: 0.95, range: 8,  speed: 42, cd: 3.0, bounty: 31, w: 15, counter: 'elf',      hitAt: 0.14, charge: 2.5 },
  // Santa is never bought: you call him (SANTA below). His sack hits every foe within range + splash; siege replaces BASE.siege.
  santa:    { cost: 0,  hp: 300, dmg: 10, rate: 0.95, range: 10, speed: 22, cd: 0,   bounty: 0,  w: 16, counter: null,       hitAt: 0.2, splash: 18, siege: 3, hero: true },
};
const ORDER = ['elf', 'snowman', 'reindeer'];
const NAMES = { elf: ['Elf', 'Frost Imp'], snowman: ['Snowman', 'Ice Snowman'], reindeer: ['Reindeer', 'Frost Elk'], santa: ['Santa', 'Santa'] };
const COUNTER = 2;
const MAXU = 16;                                     // per side, so the lane stays readable
const ECON = { start: 60, trickle: 3 };
// Calling Santa: the meter fills from the damage and defeats your army deals, but not while he is on the field.
// When full, his sleigh flies over and he drops (drop seconds) in front of your army, or in front of the nearest frost
// troop if one is closer to home, but never further than `reach` of the way up the lane (no dropping him on Jack's door), stomping every foe within stompR for stomp damage and knocking them back.
// He fights for `stay` seconds, then his sleigh takes him home (unless Jack's troops beat him first). The meter starts at
// `start`, and every call makes the next one slower to charge (tire), so he can't hold off a long siege forever.
const SANTA = { full: 100, start: 50, perDmg: 0.16, perKill: 5, tire: 0.8, reach: 0.55, drop: 1.1, stomp: 26, stompR: 30, stay: 20 };
const BASE = { hp: 500, range: 74, dmg: 8, rate: 1.7, siege: 3 };
// workshop cannons (Age of War style): each side starts with one and can build two more in fixed slots.
// slot dx is measured back from the front line, z is the barrel height; ledge = it stands on a little wall shelf.
const CANNON = { costs: [0, 70, 110], max: 3, at: [
  [{ dx: 4, z: 49, ledge: 1 }, { dx: -4, z: 31, ledge: 1 }, { dx: 36, z: 70 }],      // Santa: eave, wall corner, roof
  [{ dx: 4, z: 49, ledge: 1 }, { dx: -4, z: 31, ledge: 1 }, { dx: 34, z: 69, ledge: 1 }]] };  // Jack: tower, wall, gable
const cslot = (team, i) => CANNON.at[team][i];
// Jack Frost plays like a second player: the same troops, prices, cooldowns and unit cap as you. His candy comes from the
// same steady income as yours (plus ramp per second of battle, if any) and a share (bounty) of the usual candy for each of your troops he
// beats. He looks at the lane every `think` seconds (a player's reaction time, not a machine's):
//   - defend first: your troops within `alert` px of his door and his army out there worth less than defRatio times
//     theirs. He drops any planned push and sends the troop that beats what's coming hardest as soon as he can pay for it
//     (the counter to the next threat while that one's cooling down);
//     within `door` px of his door, whatever is ready. `miss` of the time he misreads it. These defenders are guards:
//     worth guardBounty of the usual candy, so pinning your army at his door and feeding it doesn't pay
//   - a cannon at the buildAt times (seconds), or the second one sooner once his workshop is hurt; he saves for it
//     before his next push
//   - a push when he's holding the lane: a planned group that walks out as the cooldowns allow, worth push + pushGrow
//     per minute of candy, counterShare of it answering what you have been sending
// His troops get hpGrow tougher per minute; after `patience` seconds he loses it and they get another `rage` per minute,
// and his income grows another furyIncome per minute, so a stalemate ends.
const AI = { start: 60, income: 3, ramp: 0, bounty: 0.55, think: [0.8, 1.2], alert: 260, door: 40, defRatio: 1.1, miss: 0.35, guardBounty: 0.5,
  firstPush: 14, push: 70, pushGrow: 25, pushMax: 260, pushRest: [4, 8], counterShare: 0.6,
  buildAt: [60, 125], buildHurt: 0.65, hpGrow: 0.04, patience: 180, rage: 0.9, furyIncome: 0.8 };
