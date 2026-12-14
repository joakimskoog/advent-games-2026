// Loads the DOM-free sources (core, world, player, story, bot) into one sandbox for the Node tests.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
export function load() {
  const dir = new URL('../src/', import.meta.url);
  const ctx = { Math, console, Map, Set, Float32Array, Float64Array, Int16Array, Int32Array, Uint8Array, Uint16Array, Uint32Array, Array, Object, Number, Infinity, NaN, JSON };
  vm.createContext(ctx);
  vm.runInContext(['01_core.js', '02_world.js', '03_player.js', '04_story.js', '05_bot.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { DISC_R, CABIN, POND, PL, STORY_T, MOMENTS, buildWorld, groundAt, heightAt, surfaceAt, pondE, inRoom, collide, blockedAt, pathDistAt, toW, toM,
  makePlayer, playerUpdate, stickToWorld, worldToStick, makeStory, interLabel, pickInter, storyAct, storyTick, storyHint, momentsFound,
  navGrid, navPath, makeBot, botInput, simulateGame, angNorm, RNG, ORN, GLOBE, lightsReady, ornHung, ornFound, lantLit, stillToDo, INSIDE_IDS };`, ctx);
  return ctx.T;
}
