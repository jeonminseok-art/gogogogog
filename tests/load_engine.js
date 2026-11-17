// Node에서 엔진(UI 제외)만 불러와 테스트한다.
const fs = require('fs'), vm = require('vm'), path = require('path');
function loadEngine(){
  const code = fs.readFileSync(path.join(__dirname, '..', 'build', 'engine.js'), 'utf8');
  const ctx = { console, Math, Date, JSON, Object, Array, Number, String, Set, Map, Uint32Array, crypto: require('crypto').webcrypto };
  vm.createContext(ctx);
  vm.runInContext(code + `
;globalThis.E = { get st(){ return st; }, set st(v){ st = v; }, newGame, runAction, ACTIONS, advanceTime, B, CITIES, ROUTES, ITEMS, mainChoices, stamp, dayOf, hourOf, minOfDay,
  migrateLegacy, ensureState, validState, importJSON, cityPressure, stageLabel, routeIntel, canRead, readNewsItem, signals, situationMonologue, preludePhase, HOOK, baseDefense,
  claimSteps, crisisOptions, nightOptions, unreadCount, STORY, deep, now, weekday, isWeekend, travelEstimate, departReason, routeKnown, intraPlan, dangerEstimate, baseHere, nearby, foodTotal, waterTotal,
  companions, npcsAt, GOAL_DEF, ENDINGS, buildingPower, partOfDay, sleepSafety, isNight, FOOD_IDS, routeHour, hourlyTick, learnRoute, intelAge, hasMem, addMemory, absAt, chain, startOutbreak, save, loadGame, claimReason, detourOptions, newsHour, pushNews, cityHour, governmentUpdate, MONO, LEGACY, setEnding, checkEndingTriggers, selfSufficient, storageCap, makeBase, travelEventTitle, routeIntel, observeRoute, rumorPost, situationBrief };`, ctx, { filename:'engine.js' });
  return ctx.E;
}
module.exports = { loadEngine };
