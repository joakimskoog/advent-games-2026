// Pure 2048 rules on a 4x4 grid of tiers (0 empty, 1 = 2, 2 = 4, ... 11 = 2048). No DOM, so tools/test.mjs runs it in Node.
const Logic = (() => {
  const N = 4, DIRS = ['left', 'right', 'up', 'down'];
  // Each line lists cell indices starting at the edge the tiles slide toward.
  function lines(dir) {
    const out = [];
    for (let i = 0; i < N; i++) {
      const l = [];
      for (let j = 0; j < N; j++) l.push(dir === 'left' || dir === 'right' ? i * N + j : j * N + i);
      if (dir === 'right' || dir === 'down') l.reverse();
      out.push(l);
    }
    return out;
  }
  const value = tier => tier ? 2 ** tier : 0;
  // Returns the new grid, where each tile went (moves), the merges and the points gained.
  function move(grid, dir) {
    const g = new Array(N * N).fill(0), moves = [], merges = [];
    let gained = 0, changed = false;
    for (const line of lines(dir)) {
      let k = 0, mergedAt = -1;
      for (const from of line) {
        const t = grid[from];
        if (!t) continue;
        if (k > 0 && g[line[k - 1]] === t && mergedAt !== k - 1) {
          const to = line[k - 1];
          g[to] = t + 1; mergedAt = k - 1; gained += value(t + 1);
          moves.push({ from, to, merge: true }); merges.push({ at: to, tier: t + 1 });
          changed = true;
        } else {
          const to = line[k];
          g[to] = t; moves.push({ from, to, merge: false });
          if (to !== from) changed = true;
          k++;
        }
      }
    }
    return { grid: g, moves, merges, gained, changed };
  }
  const empties = grid => grid.reduce((a, t, i) => (t ? a : (a.push(i), a)), []);
  // A small, invisible skew toward the player (Joakim: "feel skillful but not a baby game"); FAIR turns it off.
  //   match:  an empty cell next to a tile like the new one is picked (1 + match) times as often
  //   rescue: when the new tile fills the board, this often it becomes the kind (2 or 4) that keeps a move open, if one does
  //   crowd/crowdFour: with this few empty cells or fewer, 4s drop from 10% to crowdFour
  // Measured with tools/assist-sim.mjs (3000 bot games each): a casual bot's median game 198 -> 236 moves and 512 reached
  // 5% -> 11%; a decent bot 278 -> 302 moves, 512 19% -> 29%, 1024 0.1% -> 0.8%. Neither bot reaches 2048 either way.
  const ASSIST = { match: .8, rescue: .6, crowd: 3, crowdFour: .05 }, FAIR = { match: 0, rescue: 0, crowd: 0, crowdFour: .1 };
  const near = i => [i % N ? i - 1 : -1, i % N < N - 1 ? i + 1 : -1, i - N, i + N].filter(j => j >= 0 && j < N * N);
  // Places a Snowflake or a Candy Cane in an empty cell (about 90% / 10%, skewed as above); returns { idx, tier } or null.
  function spawn(grid, rng, a = ASSIST) {
    const e = empties(grid);
    if (!e.length) return null;
    let tier = rng() < (e.length <= a.crowd ? a.crowdFour : .1) ? 2 : 1;
    const w = e.map(i => 1 + (near(i).some(j => grid[j] === tier) ? a.match : 0));
    let r = rng() * w.reduce((x, y) => x + y, 0), k = 0;
    while (r >= w[k] && k < e.length - 1) r -= w[k++];
    const idx = e[k];
    if (e.length === 1 && rng() < a.rescue && !near(idx).some(j => grid[j] === tier)) {
      const other = 3 - tier; if (near(idx).some(j => grid[j] === other)) tier = other;
    }
    grid[idx] = tier;
    return { idx, tier };
  }
  function canMove(grid) {
    for (let i = 0; i < N * N; i++) {
      if (!grid[i]) return true;
      if (i % N < N - 1 && grid[i] === grid[i + 1]) return true;
      if (i < N * (N - 1) && grid[i] === grid[i + N]) return true;
    }
    return false;
  }
  return { N, DIRS, move, spawn, canMove, value, empties, ASSIST, FAIR };
})();
if (typeof module !== 'undefined') module.exports = Logic;
