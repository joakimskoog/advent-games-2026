const VILLAGE_TREE_X = SLOPE.finish + 34;
const GIFT_BEAT = .52, GIFT_FLIGHT = .46;

function newCelebration() {
  return { age: 0, litAt: null, giftsAt: null, total: 0, delivered: 0, finaleAt: null, done: false };
}
function stepCelebration(c, s, dt, cue) {
  c.age += dt;
  if (c.litAt === null && c.age >= .45 && (s.x >= SLOPE.finish + 13 || s.stopped)) {
    c.litAt = c.age;
    cue('light');
  }
  if (c.litAt === null || !s.stopped || c.age < c.litAt + .9) return;
  if (c.giftsAt === null) {
    c.total = s.presents;
    c.giftsAt = c.age + .16;
  }
  while (c.delivered < c.total && c.age >= c.giftsAt + c.delivered * GIFT_BEAT + GIFT_FLIGHT) {
    cue('gift', c.delivered++);
  }
  if (c.finaleAt === null && c.age >= c.giftsAt + (c.total ? (c.total - 1) * GIFT_BEAT + GIFT_FLIGHT : 0) + .4) {
    c.finaleAt = c.age;
    cue('finale', c.total);
  }
  if (c.finaleAt !== null && c.age >= c.finaleAt + 1.65) c.done = true;
}
function activeGift(c) {
  if (!c || c.giftsAt === null || c.delivered >= c.total) return null;
  const progress = (c.age - c.giftsAt - c.delivered * GIFT_BEAT) / GIFT_FLIGHT;
  return progress < 0 ? null : { i: c.delivered, progress: sat(progress) };
}
