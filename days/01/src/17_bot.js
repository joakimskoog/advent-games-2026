const snowplowBot = (game) => {
  let scenario, goal, complete, jumped;
  return {
    get goal() { return goal; },
    get complete() { return complete; },
    stop() {
      scenario = goal = null;
      complete = false;
      game.script(null);
    },
    start({ scenario: next = 'plow' } = {}) {
      if (!['plow', 'ramp', 'delivery', 'festival'].includes(next)) throw new RangeError(`Unknown scenario: ${next}`);
      scenario = next;
      complete = jumped = false;
      goal = { plow: 'plow-start', ramp: 'ramp', delivery: 'return-to-tree', festival: 'last-bauble' }[scenario];
      if (scenario === 'ramp') {
        const ramp = game.jumpRamps[0];
        game.stage({ x: ramp.x, z: ramp.z - ramp.run - 3.4, yaw: 0 });
      }
      if (scenario === 'delivery' || scenario === 'festival') {
        const tokens = game.arcade.tokens;
        const last = tokens[0], tree = game.treeSpot;
        const yaw = Math.atan2(tree.x - last.x, tree.z - last.z);
        game.stage({ x: last.x - 3.5 * Math.sin(yaw), z: last.z - 3.5 * Math.cos(yaw), yaw },
          { collected: tokens.filter(t => scenario === 'delivery' || t !== last).map(t => t.id) });
      }
    },
    tick() {
      if (!scenario || complete) return;
      game.script({});
      const p = game.state;
      switch (scenario) {
        case 'ramp':
          if (p.air) { jumped = true; goal = 'ramp-jump'; }
          if (jumped && !p.air) { complete = true; goal = 'landing'; break; }
          game.script({ throttle: 1 });
          break;
        case 'delivery':
        case 'festival':
          if (game.festival.delivering) {
            goal = 'tree-delivery';
            complete = scenario === 'delivery' && game.festival.mounted >= 4;
            break;
          }
          if (game.festival.active) { complete = true; goal = 'festival'; break; }
          if (game.arcade.revealing) goal = 'bauble-reveal';
          else {
            if (game.festival.pending) goal = 'return-to-tree';
            game.script({ throttle: 1 });
          }
          break;
        default:
          if (game.arcade.baubles > 0 && !game.arcade.revealing && p.removed > 10) {
            complete = true; goal = 'first-bauble'; break;
          }
          if (p.removed > 10) goal = 'plowing';
          if (game.arcade.revealing) goal = 'bauble-reveal';
          else game.script({ throttle: 1 });
      }
    }
  };
};
window.__dev.bot = snowplowBot(window.__dev);