// =====================================================================================
//  The evening: the task list, one task at a time, and carrying one thing at a time.
//  Pure logic (no DOM, no GL, no sound): runs in node for the data tests. The game calls
//  evAct(E, act) when something is used and gets back what to say, play and whether the
//  use was spent on a task; evTask(E) is the task shown in the corner.
// =====================================================================================
const OVEN_SECS = 20;
// the countdown lines, made once, so the corner can ask for one every frame without building strings
const WAIT_TXT = Array.from({ length: 121 }, (_, i) => `Wait for the cookies (${i})`);
const TASKS = ['note', 'tree', 'bake', 'milk', 'cookies', 'fire', 'stocking', 'present'];
const CARRY_NAME = { tray: 'the cookie tray', plate: 'cookies and milk', stocking: 'your stocking', present: 'the present' };
function makeEvening() {
  return { ovenSecs: OVEN_SECS, note: false, tree: false, oven: 0, baked: false, milk: false, out: false, placed: false, stocking: false, present: false, carry: null, done: false, n: 0 };
}
const TASK_DONE = {
  note: E => E.note, tree: E => E.tree, bake: E => E.oven !== 0 || E.baked, milk: E => E.milk, cookies: E => E.out,
  fire: E => E.placed, stocking: E => E.stocking, present: E => E.present,
};
function evTask(E) { for (const id of TASKS) if (!TASK_DONE[id](E)) return id; return null; }
// the line in the corner for the current task (it changes as you carry things)
function evText(E) {
  const id = evTask(E);
  switch (id) {
    case 'note': return 'Read the note on the fridge';
    case 'tree': return 'Turn on the Christmas tree lights';
    case 'bake': return 'Put the cookies in the oven';
    case 'milk': return 'Pour Santa a glass of milk';
    case 'cookies': return E.oven > 0 ? WAIT_TXT[Math.min(WAIT_TXT.length - 1, Math.ceil(E.oven))] : 'Take the cookies out of the oven';
    case 'fire': return E.carry === 'plate' ? 'Leave them on the table by the fire' : 'Bring the cookies and milk to the fire';
    case 'stocking': return E.carry === 'stocking' ? 'Hang your stocking on the mantel' : 'Find your stocking in the hall closet';
    case 'present': return E.carry === 'present' ? 'Put the present under the tree' : 'Fetch your present from the hall closet';
  }
  return 'Everything is ready for Santa';
}
// the tree task is done the first time its lights are on, however they got switched on
function evLit(E, lit) { if (lit && !E.tree) { E.tree = true; E.n++; return true; } return false; }
// dev links: start the evening at a later task, everything before it done
function evSkipTo(E, id) {
  const i = TASKS.indexOf(id); if (i < 0) return;
  for (const t of TASKS.slice(0, i)) switch (t) {
    case 'note': E.note = true; break; case 'tree': E.tree = true; break; case 'bake': E.oven = E.ovenSecs; break; case 'milk': E.milk = true; break;
    case 'cookies': E.oven = -1; E.baked = E.out = true; break; case 'fire': E.placed = true; break; case 'stocking': E.stocking = true; break;
  }
  E.n = i;
}
// ticks the oven; returns true on the frame the cookies are done
function evTick(E, dt) {
  if (E.oven > 0) { E.oven = Math.max(0, E.oven - dt); if (E.oven === 0) { E.oven = -1; E.baked = true; return true; } }
  return false;
}
// what an interactable's prompt should say right now (null keeps its name)
function evLabel(E, act) {
  const c = E.carry, t = evTask(E);
  switch (act) {
    case 'tray': return !E.baked && E.oven === 0 && t === 'bake' ? 'Take the cookies' : null;
    case 'oven': return c === 'tray' ? 'Put the cookies in' : E.baked && !E.out && !c ? 'Take the cookies out' : null;
    case 'fridge': return !c && (t === 'milk' || (t === 'cookies' && !E.milk)) ? 'Pour a glass of milk' : null;
    case 'table': return E.out && E.milk && !E.placed && !c ? 'Take the cookies and milk' : null;
    case 'coffee': return c === 'plate' ? 'Leave the cookies and milk' : null;
    case 'closet': return !c && (t === 'stocking' || t === 'present') ? 'Look in the closet' : null;
    case 'mantel': return c === 'stocking' ? 'Hang the stocking' : null;
    case 'tree': return c === 'present' ? 'Put the present under the tree' : null;
  }
  return null;
}
// use something. Returns { say, sound, spent } where spent means the use belonged to the evening
// (the game then skips the thing's own default behaviour), and done when a task was completed.
function evAct(E, act) {
  const c = E.carry, t = evTask(E), r = (say, sound = 'putDown', done = false) => { if (done) E.n++; return { say, sound, spent: true, done }; };
  const full = () => r('Your hands are full.', 'knob');
  switch (act) {
    case 'note': if (!E.note) { E.note = true; E.n++; return { spent: false, done: true }; } return { spent: false };
    case 'tray':
      if (t === 'bake' && E.oven === 0 && !E.baked) { if (c) return full(); E.carry = 'tray'; return r('A tray of cookie dough. Mum rolled it out this morning.', 'pickup'); }
      if (t === 'note' || t === 'tree') return r('A tray of cookie dough. For later, Mum said.', 'knob');
      return { spent: false };
    case 'oven':
      if (c === 'tray') { E.carry = null; E.oven = E.ovenSecs; return r('Into the oven. They smell good already.', 'oven', true); }
      if (E.oven > 0) return r('Not ready yet. The cookies need a little longer.', 'knob');
      if (E.baked && !E.out) { if (c) return full(); E.out = true; return r(E.milk ? 'Warm cookies, golden at the edges. On a plate, beside the milk.' : 'Warm cookies, golden at the edges. On a plate on the kitchen table.', 'putDown', true); }
      return { spent: false };
    case 'fridge':
      if (!E.milk && (t === 'milk' || t === 'cookies')) { if (c) return full(); E.milk = true; return r('A tall glass of milk, on the kitchen table.', 'pour', true); }
      return { spent: false };
    case 'table':
      if (E.out && E.milk && !E.placed && !c) { E.carry = 'plate'; return r('Cookies and milk. Careful now.', 'pickup'); }
      if (E.out && !E.milk) return r('Santa will want milk with those.', 'knob');
      return { spent: false };
    case 'coffee':
      if (c === 'plate') { E.carry = null; E.placed = true; return r('Cookies and milk by the fire, just where Santa will see them.', 'putDown', true); }
      return { spent: false };
    case 'closet':
      if (t === 'stocking' && !c) { E.carry = 'stocking'; return r('Your stocking, the red one with your name knitted in.', 'pickup'); }
      if (t === 'present' && !c) { E.carry = 'present'; return r('Your present for Mum and Dad, hidden behind the boots.', 'pickup'); }
      if (c && (t === 'stocking' || t === 'present')) return full();
      return { spent: false };
    case 'mantel':
      if (c === 'stocking') { E.carry = null; E.stocking = true; return r('The stocking hangs from the mantel.', 'putDown', true); }
      if (c) return full();
      return { spent: false };
    case 'tree':
      if (c === 'present') { E.carry = null; E.present = true; E.done = true; return r('The present sits under the tree.', 'putDown', true); }
      return { spent: false };
    case 'bedroom':
      if (c) return full();
      return { spent: false };
  }
  return { spent: false };
}
