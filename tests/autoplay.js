// 무작위 자동 플레이: 장기 진행 중 오류·불변식 위반을 찾는다.
const { loadEngine } = require('./load_engine');
function makePlayer(E, seed, opts = {}){
  const errors = [], toasts = [];
  E.HOOK.toast = m => { toasts.push(m); if (/^오류/.test(m)) errors.push(m); };
  E.newGame(seed);
  let rs = seed * 7 + 3; const R = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  const pickR = a => a[Math.floor(R() * a.length)];
  function act(id, args){ const r = E.runAction(id, args || {}); if (r.ctx && r.ctx.lines.some(l => /처리 중 오류/.test(l))) errors.push(id + ' ' + JSON.stringify(args) + ' ' + r.ctx.lines.join(' | ')); return r; }
  function step(){
    const st = E.st, ev = st.events, p = st.player;
    if (!p.alive || st.ending?.final) return false;
    if (st.ending) return act('endingChoice', { c: opts.finalize ? 'final' : 'continue' }), true;
    if (ev.crisis){ const o = E.crisisOptions(); return act('crisisChoice', { c: pickR(o).c }), true; }
    if (ev.combat){ const c = ev.combat; const choice = p.hp < (opts.smart ? 60 : 35) ? 'flee' : pickR(['attack','attack','heavy','guard','push','cover']); return act('fight', { c: choice }), true; }
    if (ev.encounter){ return act('encChoice', { c: pickR(opts.smart ? ['hide','detour','retreat','observe','distract','fight'] : ['fight','hide','detour','retreat','observe','talk']) }), true; }
    if (ev.night){ const o = E.nightOptions().filter(x => x.on); return act('nightChoice', { c: pickR(o).c }), true; }
    if (ev.current){ const S = E.STORY[ev.current.id]; const o = S.options(ev.current.ctx); return act('storyChoice', { i: Math.floor(R() * o.length) }), true; }
    if (ev.travelEvent){ const e = ev.travelEvent; const opts2 = { checkpoint:['cp_pass','cp_pass','quarantine'], closed:['closed_pass','observe'], block:['block_clear','offroad','walkpast','wait'], snow:['walkpast','wait'], fuel:['gascan','siphon'], breakdown:['continue'], accident:['help','ignore','wait'], convoy:['wait','offroad'], roadside:['help','ignore'], roadside_pre:['help','ignore'] }[e.kind] || ['ignore'];
      const c = pickR(opts2); const r = act('travelChoice', { c }); if (e.tried && e.tried.length > 2 || (e.kind === 'breakdown' && st.vehicles.car.broken)){ if (st.player.travel?.mode === 'car' && st.vehicles.car.broken) act('abandonCar'); else act('travelTurnBack'); st.events.travelEvent = null; } return true; }
    if (p.travel){ act('travelStep'); return true; }
    // 생존 욕구
    if (p.thirst > 60 && E.waterTotal() >= .5) return act('drink'), true;
    if (p.hunger > 60 && E.foodTotal() > 0) return act('eat'), true;
    if (p.fatigue > 75) return act('sleep', { hours: 8 }), true;
    if (p.bleeding > 0 && E.nearby('bandage')) return act('useItem', { item:'bandage' }), true;
    if (p.exposure && E.nearby('disinf')) return act('useItem', { item:'disinf' }), true;
    if (p.hp < 50 && E.nearby('medkit')) return act('useItem', { item:'medkit' }), true;
    // 물·식량 보충 (상점이 열려 있으면 구매, 아니면 수색)
    const bsHere = st.buildings[p.loc.b];
    if ((E.waterTotal() < 3 || E.foodTotal() < 3) && bsHere.stock && !p.travel){ const want = E.waterTotal() < 3 ? ['water','water05'] : ['can','rice','bar','meal','ramen']; const it = want.find(k => bsHere.stock[k] > 0); if (it){ const r = act('buy', { item: it }); if (r.ok) return true; } }
    if ((E.waterTotal() < 1.5 || E.foodTotal() < 1) && !p.travel && opts.smart){
      const shop = Object.keys(E.B).find(b => E.B[b].city === p.loc.city && st.buildings[b].stock && ['OPEN','LIMITED'].includes(st.buildings[b].shopMode) && b !== p.loc.b);
      if (shop && R() < .5) return act('moveTo', { b: shop }), true;
      if (p.loc.b !== 'HOME' && p.loc.city === 'BUKRYEONG') return act('moveTo', { b:'HOME' }), true;
    }
    if (st.bases.HOME && p.loc.b === 'HOME' && E.waterTotal() < 2){ const b = st.bases.HOME; if (st.cities.BUKRYEONG.water >= 40 && b.water < b.cleanCap) return act('baseRes', { k:'tap' }), true; }
    // 일상 / 생존 행동
    const roll = R();
    const here = p.loc.b, B = E.B;
    if (!st.world.started && here === 'HOME' && E.minOfDay() < 600 && !E.isWeekend()) return act('moveTo', { b:'OFFICE' }), true;
    if (!st.world.started && here === 'OFFICE' && E.minOfDay() < 1080 && !E.isWeekend() && !st.work.paid[E.dayOf()]) return act('work'), true;
    if (opts.smart && p.loc.city !== 'BUKRYEONG' && !p.travel && R() < .3){ const routes = Object.keys(E.ROUTES).filter(r => (E.ROUTES[r].a === p.loc.city || E.ROUTES[r].b === p.loc.city) && E.routeKnown(r) && (E.ROUTES[r].a === 'BUKRYEONG' || E.ROUTES[r].b === 'BUKRYEONG')); if (routes.length){ const rid = routes[0]; const mode = E.departReason(rid, 'car') ? 'walk' : 'car'; if (!E.departReason(rid, mode)) return act('depart', { rid, mode }), true; } }
    if (roll < .18){ const cityB = Object.keys(B).filter(b => B[b].city === p.loc.city && b !== here); return act('moveTo', { b: pickR(cityB) }), true; }
    if (roll < (opts.smart ? .2 : .26) && (!opts.smart || (E.waterTotal() > 4 && E.foodTotal() > 3))){ const routes = Object.keys(E.ROUTES).filter(r => (E.ROUTES[r].a === p.loc.city || E.ROUTES[r].b === p.loc.city) && E.routeKnown(r)); if (routes.length){ const rid = pickR(routes); const mode = E.departReason(rid, 'car') ? 'walk' : 'car'; if (!E.departReason(rid, mode)) return act('depart', { rid, mode }), true; } }
    if (roll < .40){ const bs = st.buildings[here]; const rooms = Object.values(bs.rooms); const r = pickR(rooms);
      if (opts.smart && r.investigated && r.infected > 0 && st.world.started) return act('rest', { hours: 1 }), true;
      if (p.loc.room !== r.id) return act('enterRoom', { room: r.id }), true;
      if (!r.investigated) return act('investigateRoom', { room: r.id }), true;
      if (!r.explored) return act('exploreRoom', { room: r.id }), true;
      const objs = r.objects.map(o => bs.objects[o]); const o = pickR(objs) ; if (o && !o.searched && !o.locked) return act('searchObject', { obj: o.id }), true;
      if (o && o.searched){ const k = Object.keys(o.loot)[0]; if (k) return act('takeLoot', { obj:o.id, item:k }), true; }
      if (st.world.started && B[here].base){ if (!bs.surveyed) return act('survey'), true; if (!bs.structure) return act('structure'), true; if (!bs.claim?.occupancy) return act('checkOccupancy'), true; if (r.hazard && r.hazardKnown) return act('fixHazard', { room:r.id }), true; if (!r.cleaned) return act('cleanRoom', { room:r.id }), true; if (!r.secured) return act('secureRoom', { room:r.id }), true; }
      return act('survey'), true; }
    if (roll < .48){ const b = st.buildings[here]; if (b.stock){ const items = Object.keys(b.stock).filter(k => b.stock[k] > 0); if (items.length) return act('buy', { item: pickR(items) }), true; } }
    if (roll < .54){ const its = st.news.items.filter(x => !x.read && E.canRead(x)); if (its.length){ E.readNewsItem(its[0].id); return true; } }
    if (roll < .60){ const ns = E.npcsAt(here).filter(n => n.id !== 'parents' || true); if (ns.length){ const n = pickR(ns); const t = { yun:['routine','supplies'], tae:['roads','building'], soo:['health','family'] }[n.id]; if (t && !st.world.started) return act('talk', { id:n.id, topic: pickR(t) }), true; return act('invite', { id:n.id }), true; } }
    if (roll < .66 && st.bases[here]?.designated){ const k = pickR(['tap','woodAdd','ignite','genToggle','purify','boil']); return act('baseRes', { k }), true; }
    if (roll < .72){ const facs = Object.values(st.buildings[here].rooms).flatMap(r => r.facs); if (facs.length){ const f = pickR(facs); const room = Object.values(st.buildings[here].rooms).find(r => r.facs.includes(f)); if (p.loc.room !== room.id) return act('enterRoom', { room:room.id }), true; return act('fac', { f, op: pickR(['toggle','fuel','observe','view','plant','water','harvest','take','listen','register','receive', undefined]) }), true; } }
    return act('rest', { hours: 1 }), true;
  }
  return { step, errors, toasts };
}
function invariants(E){
  const st = E.st, bad = [];
  const chk = (c, m) => { if (!c) bad.push(m); };
  const p = st.player;
  for (const k of ['hp','hunger','thirst','fatigue','stress']) chk(Number.isFinite(p[k]) && p[k] >= 0 && p[k] <= 100, 'player.' + k + '=' + p[k]);
  chk(Number.isFinite(p.cash) && p.cash >= 0, 'cash ' + p.cash); chk(p.bank >= 0, 'bank ' + p.bank);
  for (const [k, v] of Object.entries(p.inv)) chk(v > 0 && Number.isInteger(v), 'inv ' + k + '=' + v);
  for (const [bid, b] of Object.entries(st.buildings)){ if (b.stock) for (const [k, v] of Object.entries(b.stock)) chk(v >= 0, 'stock ' + bid + '.' + k + '=' + v); for (const o of Object.values(b.objects)) for (const [k, v] of Object.entries(o.loot)) chk(v >= 0, 'loot ' + o.id + k + v); for (const r of Object.values(b.rooms)) chk(r.infected >= 0 && r.infected <= 6, 'infected ' + r.id + '=' + r.infected); }
  for (const b of Object.values(st.bases)){ for (const [k, v] of Object.entries(b.storage)) chk(v > 0, 'store ' + b.id + k + v); chk(Number.isFinite(b.water) && b.water >= -0.01, 'water ' + b.id + b.water); chk(b.battery >= 0 && b.battery <= b.batteryCap + .01, 'battery ' + b.id); chk(Number.isFinite(b.temp), 'temp ' + b.id); }
  for (const [cid, c] of Object.entries(st.cities)) for (const k of ['I','control','power','water','mobile','internet','food','fuel']) chk(Number.isFinite(c[k]), 'city ' + cid + '.' + k + '=' + c[k]);
  if (!st.world.started) for (const c of Object.values(st.cities)) chk(c.I === 0, 'infection before outbreak');
  if (!st.world.started) for (const b of Object.values(st.buildings)) chk(b.infestation === 0, 'infestation before outbreak ' + b.id);
  for (const n of Object.values(st.npcs)){ if (n.travel) continue; chk(!n.loc.b || E.B[n.loc.b], 'npc loc ' + n.id + n.loc.b); if (n.loc.b) chk(E.B[n.loc.b].city === n.loc.city, 'npc city mismatch ' + n.id); }
  if (!p.travel) chk(E.B[p.loc.b] && E.B[p.loc.b].city === p.loc.city, 'player loc mismatch');
  chk(st.vehicles.car.fuel >= 0 && st.vehicles.car.fuel <= 60.01, 'car fuel ' + st.vehicles.car.fuel);
  return bad;
}
module.exports = { makePlayer, invariants, loadEngine };
if (require.main === module){
  const seeds = (process.argv[2] || '1,2,3').split(',').map(Number); const days = +(process.argv[3] || 35);
  for (const seed of seeds){
    const E = loadEngine(); const P = makePlayer(E, seed, { smart: process.argv[4] !== 'dumb' }); let n = 0, badAll = new Set();
    const t0 = Date.now();
    while (E.dayOf() < days && n < 20000){ if (!P.step()) break; n++; for (const b of invariants(E)) badAll.add(b); }
    const st = E.st;
    console.log(`seed ${seed}: steps ${n} day ${E.dayOf()} ${E.stamp()} alive ${st.player.alive} ${st.ending?.cause||''} outbreak ${E.stamp(st.world.outbreakAt)} started ${st.world.started} ` +
      `errors ${P.errors.length} invariants ${badAll.size} ${Date.now() - t0}ms`);
    if (P.errors.length) console.log('  ERR', P.errors.slice(0, 5));
    if (badAll.size) console.log('  INV', [...badAll].slice(0, 8));
  }
}
