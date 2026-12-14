// =====================================================================================
//  The story: what you can do where, the hint line, captions, the eight little moments and the
//  cabin's tasks. To switch on the lights the cabin needs: the fire lit (firewood from the
//  woodpile), the tree decorated (the box from the old sled) with the three hand-made ornaments
//  hung on it (found around the clearing), a mug of hot cocoa drunk in the armchair (the kettle,
//  snow from the drift, the fire) and the five lanterns along the path lit.
//  Moments (optional): the bell, the robin, the snowman, the rabbit, the birds (seed from the
//  shed), a snow angel, skating on the pond, the bench under the stars. Timers here drive the
//  animals' and poses' animations. DOM-free.
// =====================================================================================
const MOMENTS = ['bell', 'robin', 'snowman', 'rabbit', 'birds', 'angel', 'skate', 'bench'];
const ORN = ['cane', 'bow', 'bauble'];   // one by the path, one by the sled, one out on the ice
const ORN_N = ORN.length;
const ORN_NAME = { cane: 'candy cane', bow: 'red bow', bauble: 'glass bauble' };
const ORN_TXT = {
  cane: 'A striped candy cane, stuck in the snow by the fence.', bow: 'A red velvet bow, half buried in the snow.',
  bauble: 'A blue glass bauble, right out on the ice. Careful now!',
};
const INSIDE_IDS = { fire: 1, tree: 1, kettle: 1, chair: 1 };
const STORY_T = { robinAway: 3.6, rabbitBusy: 7.5, snowStep: .7, bellCool: .9, lockShort: .35, kettleBoil: 7, angel: 3.4, bench: 7, chair: 6.5, seeds: 2.6, skateD: 18 };
function makeStory() {
  return {
    visited: false, wood: false, box: false, fire: false, tree: false, lights: false,
    orn: Object.fromEntries(ORN.map(k => [k, 0])), hungOrder: [], lant: [false, false, false, false, false],
    kettle: 0, mug: false, cocoa: false, seeds: 0, skateD: 0,
    moments: Object.fromEntries(MOMENTS.map(k => [k, false])), snow: 0, rings: 0,
    t: 0, bellT: 99, robinT: 99, rabbitT: 99, snowT: 99, fireT: 99, treeT: 99, woodT: 99, boxT: 99, lightsT: 99, visitT: 99, signT: 99,
    kettleT: 99, lookT: 99, angelT: 99, benchT: 99, chairT: 99, seedsT: 99, hangT: 99, lantT: 99,
    caption: '', captionT: 0, events: [], acts: 0, lockNext: 0,
  };
}
const MOMENT_TXT = {
  bell: 'The little bell rings out across the clearing. Snow slides off its roof.',
  robin: 'A robin, round as a snowball. It tilts its head and chirps hello.',
  snowman: 'A tiny snowman, with a carrot nose. He looks very pleased.',
  rabbit: 'The rabbit twitches its nose, nibbles the carrot and thumps a thank-you.',
  birds: 'Little birds flutter down from the pines and peck at the seeds.',
  angel: 'Flap, flap, flap. A perfect snow angel.',
  skate: 'Wheee! Round and round the frozen pond.',
  bench: 'You sit and watch the snow fall. A shooting star streaks across the sky!',
};
const ornState = (S, v) => ORN.filter(k => S.orn[k] === v);
const ornFound = S => ORN.filter(k => S.orn[k] > 0).length;
const ornHung = S => ornState(S, 2).length;
const lantLit = S => S.lant.filter(Boolean).length;
function lightsReady(S) { return S.fire && S.tree && ornHung(S) === ORN_N && S.cocoa && lantLit(S) === 5; }
// what can be done at each place right now ('' = nothing)
function interLabel(S, id) {
  if (id.startsWith('lant')) return S.lant[+id[4]] ? '' : 'Light the lantern';
  if (S.orn[id] !== undefined) return S.orn[id] === 0 ? 'Pick up the ' + ORN_NAME[id] : '';
  switch (id) {
    case 'sign': return S.signT > 4 ? 'Read the sign' : '';
    case 'bell': return S.bellT > STORY_T.bellCool ? 'Ring the bell' : '';
    case 'robin': return S.seeds === 1 ? 'Scatter the seeds' : S.robinT > STORY_T.robinAway ? 'Say hello to the robin' : '';
    case 'snowman': return S.snow >= 3 || S.snowT < STORY_T.snowStep ? '' : ['Roll a snowball', 'Add the middle', 'Add the head'][S.snow];
    case 'rabbit': return S.moments.rabbit || S.rabbitT < STORY_T.rabbitBusy ? '' : 'Leave a carrot';
    case 'angel': return S.moments.angel ? '' : 'Make a snow angel';
    case 'bench': return S.benchT > STORY_T.bench + .5 ? 'Sit on the bench' : '';
    case 'seeds': return S.seeds === 0 ? 'Take a tin of bird seed' : '';
    case 'drift': return S.kettle === 1 ? 'Fill the kettle with snow' : '';
    case 'wood': return S.wood || S.fire ? '' : 'Take firewood';
    case 'box': return S.box || S.tree ? '' : 'Take the decorations';
    case 'kettle': return ['Take the kettle', '', 'Hang the kettle over the fire', '', 'Pour a mug of cocoa', ''][S.kettle];
    case 'chair': return S.mug ? 'Sit down with your cocoa' : S.cocoa && S.chairT > STORY_T.chair + .5 ? 'Sit in the armchair' : '';
    case 'fire': return S.fire ? '' : S.wood ? 'Light the fire' : S.lookT > 3 ? 'Look at the fireplace' : '';
    case 'tree': {
      if (S.lights) return '';
      const c = ornState(S, 1); if (c.length) return c.length > 1 ? 'Hang the ornaments' : 'Hang the ' + ORN_NAME[c[0]];
      if (!S.tree) return S.box ? 'Decorate the tree' : S.lookT > 3 ? 'Look at the tree' : '';
      return lightsReady(S) ? 'Switch on the lights' : S.lookT > 3 ? 'Look at the tree' : '';
    }
  }
  return '';
}
// the best thing to interact with from where you stand: in reach, the nearest, favouring what you face
function pickInter(W, S, p) {
  let best = null, bs = 1e9;
  const inside = inRoom(p.x, p.z, -.1);
  for (const id in W.inter) {
    const it = W.inter[id], d = Math.hypot(it.x - p.x, it.z - p.z);
    if (d > it.reach) continue;
    if (!!INSIDE_IDS[id] !== inside) continue;
    const label = interLabel(S, id); if (!label) continue;
    const face = Math.cos(angNorm(Math.atan2(it.x - p.x, -(it.z - p.z)) - p.heading));
    const s = d - face * .5; if (s < bs) { bs = s; best = { id, label, d }; }
  }
  return best;
}
function say(S, txt, t = 4.5) { S.caption = txt; S.captionT = t; }
function moment(S, k) { if (S.moments[k]) return; S.moments[k] = true; S.events.push({ type: 'moment', k, n: momentsFound(S) }); }
// what still stands between you and the lights, as a sentence
function stillToDo(S) {
  const out = [];
  if (!S.fire) out.push('light the fire');
  if (!S.tree) out.push('decorate the tree');
  if (ornHung(S) < ORN_N) out.push(`hang the hand-made ornaments (${ornHung(S)} of ${ORN_N})`);
  if (!S.cocoa) out.push('make some hot cocoa');
  if (lantLit(S) < 5) out.push(`light the lanterns along the path (${lantLit(S)} of 5)`);
  return out.length > 1 ? out.slice(0, -1).join(', ') + ' and ' + out[out.length - 1] : out[0] || '';
}
// do it: returns true if something happened
function storyAct(S, W, id) {
  const label = interLabel(S, id); if (!label) return false;
  S.acts++; S.lockNext = 0;
  const ev = e => S.events.push(Object.assign({ type: id }, e));
  if (id.startsWith('lant')) {
    const i = +id[4]; S.lant[i] = true; S.lantT = 0; S.events.push({ type: 'lant', i });
    const n = lantLit(S); if (n === 1) say(S, 'A little candle flickers to life. There are more lanterns along the path.', 3.5); else if (n === 5) say(S, 'All five lanterns glow along the path.', 3); else say(S, `${n} of 5 lanterns lit.`, 1.6);
    return true;
  }
  if (S.orn[id] !== undefined) {
    S.orn[id] = 1; S.events.push({ type: 'orn', k: id }); const n = ornFound(S);
    say(S, `${ORN_TXT[id]} ${n < ORN_N ? `(${n} of ${ORN_N} hand-made ornaments)` : 'That makes all three. Time to hang them on the tree!'}`, 4);
    return true;
  }
  switch (id) {
    case 'sign': S.signT = 0; say(S, 'Up the path: the cabin. Left: the pond, the woodpile and the shed. Right: the old sled. Lanterns along the way.'); ev({}); break;
    case 'bell': S.bellT = 0; S.rings++; ev({}); if (!S.moments.bell) say(S, MOMENT_TXT.bell); moment(S, 'bell'); break;
    case 'robin':
      if (S.seeds === 1) { S.seeds = 2; S.seedsT = 0; ev({ seeds: true }); say(S, 'You scatter the seeds on the snow under the feeder...', 3); break; }
      S.robinT = 0; ev({}); say(S, MOMENT_TXT.robin); moment(S, 'robin'); break;
    case 'snowman': S.snow++; S.snowT = 0; ev({ stage: S.snow }); if (S.snow === 3) { say(S, MOMENT_TXT.snowman); moment(S, 'snowman'); } break;
    case 'rabbit': S.rabbitT = 0; ev({}); say(S, 'You leave a carrot by the burrow and step back...', 3); break;
    case 'angel': S.angelT = 0; S.lockNext = STORY_T.angel; ev({}); S.caption = ''; S.captionT = 0; break;
    case 'bench': S.benchT = 0; S.lockNext = STORY_T.bench; ev({}); say(S, 'You brush the snow off the bench and sit down for a while.', 2.2); break;
    case 'seeds': S.seeds = 1; ev({}); say(S, 'A tin of bird seed. The birds at the feeder will love this.', 3.5); break;
    case 'drift': S.kettle = 2; ev({}); say(S, 'You pack the kettle with clean snow. It will melt over the fire.', 3.5); break;
    case 'wood': S.wood = true; S.woodT = 0; ev({}); say(S, 'An armful of dry logs, strapped to your pack.', 3.5); break;
    case 'box': S.box = true; S.boxT = 0; ev({}); say(S, 'A box of baubles, a string of lights and a star!', 3.5); break;
    case 'kettle':
      if (S.kettle === 0) { S.kettle = 1; ev({ take: true }); say(S, 'An empty kettle. Fill it with clean snow: there is a drift by the porch.', 4); break; }
      if (S.kettle === 2) {
        if (!S.fire) { say(S, 'The fire isn\'t lit yet. Light it first, then hang the kettle over it.'); S.lookT = 0; ev({ look: true }); break; }
        S.kettle = 3; S.kettleT = 0; ev({ hang: true }); say(S, 'The kettle hangs over the flames. Now wait for it to whistle...', 3.5); break;
      }
      if (S.kettle === 4) { S.kettle = 5; S.mug = true; ev({ pour: true }); say(S, 'Hot water, a big spoon of cocoa and a splash of milk. Mmm.', 3.5); }
      break;
    case 'chair':
      S.chairT = 0; S.lockNext = STORY_T.chair;
      if (S.mug) { S.mug = false; S.sipping = true; ev({ cocoa: true }); say(S, 'You sink into the armchair with your cocoa. Warm all the way down to your toes.', 5.5); }
      else { ev({}); say(S, 'Ahh. The fire crackles.', 2.5); }
      break;
    case 'fire':
      if (!S.wood) { say(S, 'The fireplace is cold. There is a woodpile by the frozen pond.'); S.lookT = 0; ev({ look: true }); break; }
      S.wood = false; S.fire = true; S.fireT = 0; ev({}); say(S, 'The fire crackles to life. The room is already warmer.', 3.5); break;
    case 'tree': {
      const carried = ornState(S, 1);
      if (carried.length) {
        for (const k of carried) { S.orn[k] = 2; S.hungOrder.push(k); }
        S.hangT = 0; ev({ hang: carried }); const n = ornHung(S);
        say(S, n < ORN_N ? `You hang the ${carried.map(k => ORN_NAME[k]).join(' and the ')} on the tree. ${n} of ${ORN_N}.` : 'All three hand-made ornaments are on the tree. It looks wonderful.', 3.5);
        break;
      }
      if (!S.tree) {
        if (!S.box) { say(S, 'A bare little tree. The decorations must be somewhere outside: try the old sled.'); S.lookT = 0; ev({ look: true }); break; }
        S.box = false; S.tree = true; S.treeT = 0; ev({}); say(S, 'Baubles, a string of lights, and the star on top.', 3.5); break;
      }
      if (!lightsReady(S)) { say(S, 'Almost ready! Still to do: ' + stillToDo(S) + '.', 5); S.lookT = 0; ev({ look: true }); break; }
      S.lights = true; S.lightsT = 0; S.caption = ''; S.captionT = 0; ev({}); break;
    }
  }
  return true;
}
function storyTick(S, W, p, dt) {
  S.t += dt;
  for (const k of ['bellT', 'robinT', 'rabbitT', 'snowT', 'fireT', 'treeT', 'woodT', 'boxT', 'lightsT', 'visitT', 'signT', 'kettleT', 'lookT', 'angelT', 'benchT', 'chairT', 'seedsT', 'hangT', 'lantT']) S[k] += dt;
  if (S.captionT > 0) { S.captionT -= dt; if (S.captionT <= 0) S.caption = ''; }
  const at = (k, x) => S[k] >= x && S[k] - dt < x;
  if (at('rabbitT', 5.2) && !S.moments.rabbit) { say(S, MOMENT_TXT.rabbit); moment(S, 'rabbit'); }
  if (at('seedsT', STORY_T.seeds) && S.seeds === 2) { say(S, MOMENT_TXT.birds); moment(S, 'birds'); }
  if (at('angelT', STORY_T.angel - .4)) { say(S, MOMENT_TXT.angel, 3); moment(S, 'angel'); }
  if (at('benchT', 2.4)) { if (!S.moments.bench) say(S, MOMENT_TXT.bench, 4); moment(S, 'bench'); }
  if (at('chairT', STORY_T.chair - .3) && S.sipping) { S.sipping = false; S.cocoa = true; S.events.push({ type: 'cocoaDone' }); }
  if (S.kettle === 3 && S.kettleT >= STORY_T.kettleBoil) { S.kettle = 4; S.events.push({ type: 'whistle' }); say(S, 'The kettle whistles! Time for cocoa.', 3); }
  // skating: glide fast enough for long enough on the pond
  if (p.surface === 'ice' && p.speed > 1.6 && !S.moments.skate) { S.skateD += p.speed * dt; if (S.skateD >= STORY_T.skateD) { say(S, MOMENT_TXT.skate, 3.5); moment(S, 'skate'); } }
  if (!S.visited && inRoom(p.x, p.z, .4)) {
    S.visited = true; S.visitT = 0; S.events.push({ type: 'visit' });
    if (!S.fire && !S.tree) say(S, 'Brr! The cabin is cold and dark. It needs a fire, the little tree has nothing on it, and a hot cocoa would be lovely.', 6);
  }
}
function storyHint(S, inside) {
  if (S.lights) return 'Merry Christmas';
  const found = ornFound(S), carried = ornState(S, 1).length;
  // what you're holding comes first
  if (S.wood && !S.fire) return inside ? 'Light the fire' : 'Take the firewood to the fireplace';
  if (S.box && !S.tree) return inside ? 'Decorate the tree' : 'Take the decorations to the tree';
  if (carried && (found === ORN_N || inside)) return inside ? 'Hang the ornaments on the tree' : 'Take the ornaments to the tree';
  if (S.kettle === 1) return 'Fill the kettle with snow: the drift by the porch';
  if (S.kettle === 2) return S.fire ? (inside ? 'Hang the kettle over the fire' : 'Take the kettle back to the fire') : 'Light the fire, then hang the kettle over it';
  if (S.kettle === 3) return 'Wait for the kettle to whistle';
  if (S.kettle === 4) return 'Pour a mug of cocoa';
  if (S.mug) return 'Sit in the armchair with your cocoa';
  if (!S.visited) return lantLit(S) < 5 ? 'Light the lanterns on your way up to the cabin' : 'Follow the path up to the cabin';
  const needWood = !S.fire && !S.wood, needBox = !S.tree && !S.box;
  if (needWood && needBox) return 'Find firewood and the box of decorations';
  if (needWood) return 'Find firewood: the woodpile is by the frozen pond';
  if (needBox) return 'Find the decorations: the old sled, by the big pine';
  if (found < ORN_N) return `Find the hand-made ornaments (${found} of ${ORN_N})`;
  if (!S.cocoa) return S.kettle === 0 ? 'Make hot cocoa: the kettle is by the fireplace' : 'Sit in the armchair with your cocoa';
  if (lantLit(S) < 5) return `Light the lanterns along the path (${lantLit(S)} of 5)`;
  return inside ? 'Switch on the Christmas lights' : 'Go inside and switch on the lights';
}
function momentsFound(S) { return MOMENTS.filter(m => S.moments[m]).length; }
