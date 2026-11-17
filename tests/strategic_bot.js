// 전략적 봇: 사태 전 출근·비축, 사태 후 자택 거점화, 신중한 수색. 장기 진행(Day 30+) 검증용.
const { loadEngine } = require('./load_engine');
const { invariants } = require('./autoplay');
function strategic(E, seed){
  const errors = []; E.HOOK.toast = m => { if (/^오류/.test(m)) errors.push(m); };
  E.newGame(seed); let fails = 0;
  const act = (id, a) => { const r = E.runAction(id, a || {}); if (!r.ok) fails++; else fails = 0; if (r.ctx && r.ctx.lines.some(l => /처리 중 오류/.test(l))) errors.push(id + JSON.stringify(a) + r.ctx.lines.join('|')); return r; };
  const st = () => E.st;
  function homeFood(){ const b = st().bases.HOME; return E.FOOD_IDS ? 0 : 0; }
  function step(){
    const S = st(), ev = S.events, p = S.player;
    if (!p.alive || S.ending?.final) return false;
    if (S.ending) return act('endingChoice', { c:'continue' }), true;
    if (ev.crisis){ const o = E.crisisOptions(); const pref = ['stairs','lock','water','continue','shelter']; return act('crisisChoice', { c:(o.find(x => pref.includes(x.c)) || o[0]).c }), true; }
    if (ev.combat){ const alive = ev.combat.enemies.filter(x => x.hp > 0); if (p.bleeding > 0 && E.nearby('bandage') && p.hp < 50) return act('fight', { c:'bandage' }), true; return act('fight', { c: p.hp < 75 || alive.length > 1 || alive[0].type.includes('빠른') ? 'flee' : 'attack' }), true; }
    if (ev.encounter) return act('encChoice', { c: E.nearby('noisemaker') || E.nearby('bat') > 2 ? 'distract' : ev.encounter.tried.includes('hide') ? 'retreat' : (ev.encounter.kind === 'survivor' ? 'talk' : 'retreat') }), true;
    if (ev.night){ const o = E.nightOptions().filter(x => x.on); return act('nightChoice', { c:(o.find(x => ['hide','refuse','power','medical'].includes(x.c)) || o[0]).c }), true; }
    if (ev.current){ const o = E.STORY[ev.current.id].options(ev.current.ctx); return act('storyChoice', { i:0 }), true; }
    if (ev.travelEvent){ act('travelTurnBack'); S.events.travelEvent = null; return true; }
    if (p.travel){ act('travelStep'); return true; }
    if (p.bleeding > 0 && E.nearby('bandage')) return act('useItem', { item:'bandage' }), true;
    if (p.exposure && E.nearby('disinf')) return act('useItem', { item:'disinf' }), true;
    if (p.thirst > 55 && E.waterTotal() >= .5) return act('drink'), true;
    if (p.hunger > 55 && E.foodTotal() > 0) return act('eat'), true;
    const here = p.loc.b, H = S.bases.HOME, started = S.world.started;
    if (!started){
      const wd = !E.isWeekend(), m = E.minOfDay();
      if (here === 'HOME' && wd && m < 600 && !S.work.paid[E.dayOf()]) return act('moveTo', { b:'OFFICE' }), true;
      if (here === 'OFFICE' && wd && m < 1080 && !S.work.paid[E.dayOf()]) { const r = act('work'); if (r.ok || fails < 2) return true; }
      // 퇴근 후 장보기: 집 비축 목표 식량 28, 물 50L, 의약품
      const stockF = E.foodTotal(), stockW = E.waterTotal(), med = E.nearby('bandage') + E.nearby('disinf');
      const needMart = (stockF < 28 || stockW < 50) && S.player.bank > 40000, needPharm = med < 8 && S.player.bank > 40000;
      if (here === 'OFFICE' || (here !== 'HOME' && here !== 'MART' && here !== 'PHARM')){ if (needMart && m < 1260) return act('moveTo', { b:'MART' }), true; if (needPharm && m < 1200) return act('moveTo', { b:'PHARM' }), true; return act('moveTo', { b:'HOME' }), true; }
      if (here === 'MART'){ const want = stockW < 50 ? (S.buildings.MART.stock.water > 0 ? 'water' : 'water05') : stockF < 28 ? ['can','rice','meal','bar'].find(k => S.buildings.MART.stock[k] > 0) : null; if (want && S.buildings.MART.stock[want] > 0 && m < 1300){ const r = act('buy', { item:want }); if (r.ok) return true; if (/무게|공간/.test(r.msg || '') || fails > 1) return act('moveTo', { b:'HOME' }), true; } if (needPharm && m < 1200) return act('moveTo', { b:'PHARM' }), true; return act('moveTo', { b:'HOME' }), true; }
      if (here === 'OUTDOOR'){ if (!p.inv.jacket && S.buildings.OUTDOOR.stock.jacket > 0){ const r = act('buy', { item:'jacket' }); if (r.ok) return true; } if (!E.nearby('bedding') && S.buildings.OUTDOOR.stock.bedding > 0){ const r = act('buy', { item:'bedding' }); if (r.ok) return true; } return act('moveTo', { b:'HOME' }), true; }
      if (here === 'PHARM'){ const want = E.nearby('bandage') < 5 ? 'bandage' : 'disinf'; if (needPharm && S.buildings.PHARM.stock[want] > 0){ const r = act('buy', { item:want }); if (r.ok) return true; } return act('moveTo', { b:'HOME' }), true; }
      if (here === 'HOME'){ for (const k of Object.keys(p.inv)) if (['water','can','rice','bar'].includes(k) && p.inv[k] > 2){ act('transfer', { item:k, from:'inv', to:'base', n:p.inv[k] - 2 }); return true; }
        if (H.water < H.cleanCap && S.cities.BUKRYEONG.water > 40) return act('baseRes', { k:'tap' }), true;
        if (E.weekday() === 5 && m < 900 && !p.inv.jacket && S.player.bank > 100000) return act('moveTo', { b:'OUTDOOR' }), true;
        return act('sleep', { hours: m > 1260 || m < 360 ? 8 : 2 }), true; }
      return act('rest', { hours:1 }), true;
    }
    // 사태 이후: 자택 거점화 → 농성 → 신중한 수색
    if (here !== 'HOME' && E.foodTotal() > 6 && E.waterTotal() > 4 && p.loc.city === 'BUKRYEONG') return act('moveTo', { b:'HOME' }), true;
    if (here === 'HOME' && !H.designated){ const r = act('secureRoom', { room:'HOME_R0' }); return true; }
    if (here === 'HOME'){
      if (H.water < 6 && S.cities.BUKRYEONG.water > 40) return act('baseRes', { k:'tap' }), true;
      if (H.water < 6 && E.nearby('water') && H.water + 2 <= H.cleanCap) return act('baseRes', { k:'pour' }), true;
      if (p.fatigue > 60 || E.isNight()) return act('sleep', { hours:8 }), true;
      if (!H.bedReady && E.nearby('bedding')) return act('upgrade', { k:'bedding' }), true;
      if (E.foodTotal() >= 2 && E.waterTotal() >= 2) return act('rest', { hours:3 }), true;
      // 식량·물 부족 → 인근 수색
      const targets = ['APT_B','CONV','MART','BIKE','OUTDOOR','PHARM','TOOL','TAE_HOME','GYM'];
      const tgt = targets.find(b => !(S.botDone && S.botDone[b]) && (S.intel.buildings[b]?.danger ?? 0) < 45 && E.cityPressure('BUKRYEONG') < 80 && Object.values(S.buildings[b].objects).some(o => !o.searched || Object.keys(o.loot).some(k => ['water','water05','can','rice','bar','meal','ramen','cereal','jerky'].includes(k))));
      if (tgt) return act('moveTo', { b:tgt }), true;
      return act('rest', { hours:4 }), true;
    }
    // 수색 중: 다 뒤진 구역은 건너뛰고, 건물이 비면 집으로
    const bs = S.buildings[here]; const useful = k => ['water','water05','can','rice','bar','meal','ramen','cereal','jerky','bandage','disinf','medkit','wood','gas','crop','preserved','ration'].includes(k);
    const doneRoom = r => (r.investigated && r.infected > 0) || (r.investigated && r.objects.every(oid => { const o = bs.objects[oid]; return (o.searched || o.locked || (o.powered && !E.buildingPower(here).any)) && !Object.keys(o.loot).some(useful); }));
    const r = Object.values(bs.rooms).find(x => !doneRoom(x));
    if (r){
      if (p.loc.room !== r.id){ act('enterRoom', { room:r.id }); return true; }
      if (!r.investigated){ act('investigateRoom', { room:r.id }); return true; }
      for (const oid of r.objects){ const o = bs.objects[oid];
        if (!o.searched && !o.locked && !(o.powered && !E.buildingPower(here).any)){ act('searchObject', { obj:oid }); return true; }
        const k = Object.keys(o.loot).find(useful);
        if (o.searched && k){ const r2 = act('takeLoot', { obj:oid, item:k, all:true }); if (r2.ok) return true; S.exhausted = S.exhausted || {}; } }
    }
    S.botDone = S.botDone || {}; S.botDone[here] = true;
    return act('moveTo', { b:'HOME' }), true;
  }
  return { step, errors };
}
module.exports = { strategic };
if (require.main === module){
  const seeds = (process.argv[2] || '1,2,3').split(',').map(Number), days = +(process.argv[3] || 32);
  let alive = 0;
  for (const seed of seeds){
    const E = loadEngine(); const P = strategic(E, seed); let n = 0; const inv = new Set(); const t0 = Date.now();
    while (E.dayOf() < days && n < 30000){ if (!P.step()) break; n++; if (n % 5 === 0) for (const b of invariants(E)) inv.add(b); }
    const S = E.st; if (S.player.alive) alive++;
    const goals = Object.entries(S.goals).filter(([, g]) => g.state !== 'hidden').map(([k, g]) => k + ':' + g.state[0]).join(' ');
    console.log(`seed ${seed}: ${E.stamp()} alive ${S.player.alive} ${S.ending?.cause || ''} outbreak ${E.stamp(S.world.outbreakAt)} steps ${n} err ${P.errors.length} inv ${inv.size} | base ${S.bases.HOME.designated} water ${Math.round(S.bases.HOME.water)} food ${E.foodTotal()} | goals ${goals} | ${Date.now() - t0}ms`);
    if (P.errors.length) console.log('  ERR', P.errors.slice(0, 3)); if (inv.size) console.log('  INV', [...inv].slice(0, 6));
  }
  console.log('alive', alive, '/', seeds.length);
}
