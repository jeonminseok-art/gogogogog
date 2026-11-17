/* ===================== 조우 · 턴제 전투 =====================
   무조건 싸우는 구조가 아니라 관찰·은신·우회·유인·후퇴가 가능하다.
   전투 결과는 부상·출혈·감염 노출·소음·탄약·무기 마모·건물 감염자 수로 이후 플레이에 남는다. */

const ENEMIES = LEGACY.ENEMY_VARIANTS.concat([{ type:'무장한 약탈자', hp:42, attack:13, accuracy:56, evasion:16, noise:20, human:true }]);
const ENC_DESC = LEGACY.ENCOUNTER_DESCRIPTIONS;
function encounterArea(bid){ const k = B[bid]?.kind; return ['hospital','medical'].includes(k) ? 'hospital' : ['shop','warehouse','shelter','lab','office','gov','transit'].includes(k) ? 'indoor' : ['mountain','infra'].includes(k) ? 'mountain' : ['farm','outdoor'].includes(k) ? 'rural' : 'city'; }
function startEncounter(o){
  if (st.events.encounter || st.events.combat) return;
  const p = st.player, bid = o.b || p.loc.b;
  const area = o.source === 'travel' ? (ROUTES[p.travel?.rid]?.kind === 'mountain' ? 'mountain' : 'city') : encounterArea(bid);
  const desc = o.kind === 'zombie' ? pick(ENC_DESC[area] || ENC_DESC.city) : o.kind === 'survivor' ? '얼굴을 가린 생존자 한 명이 길가에 서 있다. 손을 들어 멈추라고 신호하지만 주변이 지나치게 조용하다.' : o.kind === 'raider' ? '무기를 든 사람 둘이 길을 막아선다. "가진 거 내려놓고 가."' : '건물 반대편에서 유리 깨지는 소리가 난다. 뒤이어 느린 발소리가 가까워진다.';
  st.events.encounter = Object.assign({ at:now(), observed:false, noticed:false, desc, count:1, tried:[] }, o, { b:bid });
  record((o.source === 'travel' ? '이동 중' : o.source === 'room' ? '실내 탐험 중' : '이동 중') + ' 돌발 조우: ' + encName(st.events.encounter), 'danger');
  HOOK.openBlocking('encounter');
}
function encName(e){ return e.kind === 'zombie' ? '감염자 ' + e.count + '명' : e.kind === 'survivor' ? '낯선 생존자' : e.kind === 'raider' ? '무장한 약탈자' : '정체불명의 소리'; }
function endEncounter(cont, msg, ctx){
  const e = st.events.encounter; st.events.encounter = null; st.events.combat = null;
  if (msg){ record(msg, cont ? 'good' : 'warn'); ctx?.lines.push(msg); }
  if (!e) return;
  if (e.source === 'move' && st.events.pendingMove){ const pm = st.events.pendingMove; st.events.pendingMove = null;
    if (cont) finishIntraMove(pm.to, pm.mode, pm.rest, pm.fuel, ctx); else { if (pm.mode === 'car') st.vehicles.car.fuel = Math.max(0, st.vehicles.car.fuel - pm.fuel); ctx?.lines.push('↩ 출발했던 ' + B[st.player.loc.b].name + '(으)로 되돌아왔다.'); } }
  if (e.source === 'room' && !cont){ st.player.loc.room = null; st.ui.exploreRoom = null; ctx?.lines.push('🚪 구역 밖으로 물러났다.'); }
  HOOK.closeBlocking?.('encounter');
}
function encChance(mode){
  const e = st.events.encounter, p = st.player;
  const ev = e.kind === 'zombie' ? 8 + e.count * 6 : 6; const fat = p.fatigue * .2, noticed = e.noticed ? 20 : 0, obs = e.observed ? 16 : 0;
  const base = { hide:62, detour:76, sneak:58 }[mode] || 60;
  return clamp(base - ev - fat - noticed + obs - (isNight() ? -4 : 0), 12, 94);
}
defAction('encChoice', { name:'조우 대응', allowBlocked:true, title:a => '조우 대응 — ' + ({ fight:'맞서 싸움', observe:'관찰', hide:'숨어서 통과', detour:'우회', retreat:'후퇴', talk:'말을 건다', distract:'소음으로 유인', give:'물자를 내준다' }[a.c] || a.c),
  cond:() => !st.events.encounter ? '조우 상황이 아니다.' : st.events.combat ? '이미 전투 중이다.' : null,
  custom:(a, ctx) => {
    const e = st.events.encounter, p = st.player;
    const spend = m => { const x = advanceTime(m, { activity:'idle', interruptible:false }); return !x.interrupted && p.alive; };
    if (a.c === 'fight') return startCombat(ctx);
    if (a.c === 'observe'){ if (e.observed){ ctx.lines.push('이미 살펴봤다.'); return; } if (!spend(5)) return; e.observed = true;
      if (chance(clamp(70 - p.fatigue * .2 - p.stress * .1 + p.skill.observation * 3, 30, 92))){ e.noticed = false; e.info = e.kind === 'zombie' ? '감염자 ' + e.count + '명. 아직 이쪽을 알아차리지 못했다. 왼쪽 통로로 돌아갈 수 있다.' : e.kind === 'survivor' ? (e.hostile ? '뒤쪽 차량 그늘에 사람이 더 숨어 있다.' : '혼자다. 다리를 절고 있다.') : '소리의 정체: ' + (e.real || '바람에 흔들리는 철판'); }
      else { e.noticed = true; e.info = '관찰하다 소리를 냈다. 상대가 이쪽을 향했다.'; }
      ctx.lines.push('👁 ' + e.info); return; }
    if (a.c === 'hide' || a.c === 'detour'){ if (!spend(a.c === 'hide' ? 12 : 22)) return;
      if (chance(encChance(a.c))) return endEncounter(true, a.c === 'hide' ? '숨을 죽이고 위협을 지나쳤다.' : '멀리 돌아 위협을 피했다. 시간이 더 걸렸다.', ctx);
      e.noticed = true; e.tried.push(a.c); ctx.lines.push('⚠ 들켰다!'); if (e.kind === 'zombie' || e.kind === 'raider' || chance(40)) return startCombat(ctx); return; }
    if (a.c === 'distract'){ const via = nearby('noisemaker') ? 'noisemaker' : nearby('bat') ? 'bat' : null; if (!via){ ctx.lines.push('던져서 소리를 낼 만한 것이 없다.'); return; }
      takeNearby(via); if (!spend(4)) return; const bs = st.buildings[e.b]; if (bs) bs.noise = clamp(bs.noise + 10);
      if (chance(via === 'noisemaker' ? 88 : 55) && e.kind === 'zombie') return endEncounter(true, (via === 'noisemaker' ? '소음 유인기' : '건전지') + '를 멀리 던져 감염자들을 다른 쪽으로 유인했다.', ctx);
      ctx.lines.push('유인에 실패했다.'); e.tried.push('distract'); return; }
    if (a.c === 'talk'){ if (!spend(10)) return;
      if (e.kind === 'survivor'){ if (!e.hostile && chance(68)){ const it = pick(['water05','bar','bandage']); const d = stash(it, 1); learnCity(routeCityNear(), { infection:cityPressure(routeCityNear()) }, now(), '생존자 증언', 75);
          return endEncounter(true, '생존자가 ' + (d ? ITEMS[it].name + '을(를) 건네고 ' : '') + '근처 위험 지역을 알려줬다.', ctx); }
        e.kind = 'raider'; ctx.lines.push('⚠ 함정이었다. 숨어 있던 무리가 튀어나왔다.'); return startCombat(ctx); }
      if (e.kind === 'raider'){ if (chance(30 + p.skill.social * 6 + (partyMembers().some(n => n.id === 'yun') ? 20 : 0))) return endEncounter(true, '말로 설득해 길을 비키게 했다.', ctx); ctx.lines.push('협상이 통하지 않았다.'); e.tried.push('talk'); return; }
      return endEncounter(true, '주변 상황을 확인하고 조심스럽게 지나갔다.', ctx); }
    if (a.c === 'give'){ const goods = Object.keys(p.inv).filter(k => ['food','water','med'].includes(ITEMS[k].type)).slice(0, 2); if (!goods.length){ ctx.lines.push('내줄 물자가 없다.'); return; } for (const k of goods) addTo(p.inv, k, -1); return endEncounter(true, goods.map(k => ITEMS[k].name).join(', ') + '을(를) 내주고 무사히 지나갔다.', ctx); }
    if (a.c === 'retreat'){ if (!spend(5)) return; return endEncounter(false, '무리하지 않고 물러났다.', ctx); }
  } });

/* ---------- 턴제 전투 ---------- */
function startCombat(ctx){
  const e = st.events.encounter; if (!e) return;
  const list = [];
  if (e.kind === 'raider'){ for (let i = 0; i < 2; i++) list.push(Object.assign({}, ENEMIES[4])); }
  else { const n = Math.max(1, e.count || 1); for (let i = 0; i < n; i++) list.push(Object.assign({}, pick(ENEMIES.slice(0, 4)))); }
  st.events.combat = { enemies:list.map((x, i) => ({ type:x.type, hp:x.hp, max:x.hp, acc:x.accuracy, atk:x.attack, eva:x.evasion, dist:e.noticed ? 2 + i * 2 : 4 + i * 3, human:!!x.human })),
    turn:0, log:['⚠ 교전 시작. 거리와 엄폐, 소음을 신경 써야 한다.'], cover:0, noise:0, reinf:0, target:0 };
  record('교전 시작: ' + list.map(x => x.type).join(', '), 'danger');
  ctx?.lines.push('⚔ 전투에 돌입했다.'); HOOK.openBlocking('combat');
}
function combatEnv(){
  const e = st.events.encounter, src = e?.source;
  if (src === 'travel') return { cover:st.player.travel?.mode === 'car' ? '차량' : '버려진 차량', exits:3 };
  if (src === 'room'){ const bs = st.buildings[e.b]; return { cover:'가구·선반', exits:1 + (bs.surveyed ? 1 : 0) + (bs.structure ? 1 : 0) }; }
  return { cover:'건물 모퉁이', exits:2 };
}
function playerHit(dmg, enemy){
  const p = st.player, c = st.events.combat;
  dmg = Math.max(1, Math.round(dmg * (c.cover > 0 ? .6 : 1)));
  p.hp = clamp(p.hp - dmg); p.pain = clamp(p.pain + dmg * .5); p.injury = '타박상 / 긁힌 상처';
  c.log.unshift('⚠ ' + enemy.type + '의 공격! 체력 -' + dmg);
  if (dmg >= 8 && chance(32)){ p.bleeding = Math.min(3, p.bleeding + 1); c.log.unshift('🩸 출혈이 생겼다. 붕대로 지혈해야 한다.'); }
  if (!enemy.human && !p.infected && !p.exposure && chance(4 + (enemy.type.includes('빠른') ? 3 : 0))){ p.exposure = { at:now(), risk:.55, resolveAt:now() + rint(1440, 2880) }; c.log.unshift('☣ 상처가 감염자의 체액에 닿았다. 빨리 소독해야 한다.'); record('☣ 감염 노출 의심 상처. 2~3시간 안에 소독하면 위험이 줄어든다 (게임 규칙).', 'danger'); }
}
function enemyRound(guard){
  const c = st.events.combat, p = st.player;
  for (const en of c.enemies.filter(x => x.hp > 0)){
    if (en.dist > 2.3){ en.dist = Math.max(1, en.dist - (en.type.includes('빠른') ? 4.4 : en.human ? 3 : 2.6)); c.log.unshift(en.type + '가 다가온다 (거리 ' + r1(en.dist) + 'm).'); continue; }
    const hit = clamp(en.acc - (guard ? 28 : 0) - (c.cover > 0 ? 15 : 0) - st.player.skill.survival * 1.5 + p.fatigue * .1, 8, 92);
    if (chance(hit)) playerHit(en.atk * (.65 + rng() * .65) * (guard ? .4 : 1), en); else c.log.unshift(en.type + '의 공격을 피했다.');
  }
  // 동료 지원
  for (const n of partyMembers()){ const t = c.enemies.find(x => x.hp > 0 && x.dist <= 3); if (!t) break; if (chance(55)){ const dmg = rint(8, 16); t.hp -= dmg; c.log.unshift('🤝 ' + npcName(n.id) + '이(가) 거들었다 → ' + t.type + ' -' + dmg); } else if (chance(12)){ n.injured = true; c.log.unshift('🤕 ' + npcName(n.id) + '이(가) 다쳤다.'); } }
  if (c.cover > 0) c.cover--;
  // 소음이 쌓이면 주변 감염자가 몰려온다
  const near = st.player.travel ? routeCityNear() : st.player.loc.city;
  if (st.world.started && c.noise > 40 + c.reinf * 30 && chance(cityPressure(near) * .5 + 15)){ const x = pick(ENEMIES.slice(0, 4)); c.enemies.push({ type:x.type, hp:x.hp, max:x.hp, acc:x.accuracy, atk:x.attack, eva:x.evasion, dist:8 }); c.reinf++; c.log.unshift('🔊 소음을 듣고 ' + x.type + '가 합류했다!'); }
  checkDeath();
}
defAction('fight', { name:'전투 행동', allowBlocked:true, quiet:true, title:a => '전투 — ' + a.c,
  cond:() => !st.events.combat ? '전투 중이 아니다.' : null,
  custom:(a, ctx) => {
    const c = st.events.combat, p = st.player, env = combatEnv();
    const alive = c.enemies.filter(x => x.hp > 0); let t = c.enemies[c.target]; if (!t || t.hp <= 0) t = alive[0]; if (!t) return;
    let secs = 2, guard = false; const weapon = bestWeapon(); let dmg = weapon ? ITEMS[weapon].damage : 8;
    if (a.c === 'flee'){
      const close = alive.filter(x => x.dist <= 3).length;
      const pf = clamp(60 + env.exits * 6 - p.fatigue * .35 - p.pain * .2 - close * 13 + (c.cover > 0 ? 10 : 0) + partyMembers().length * 4, 10, 92);
      if (chance(pf)){ c.log.unshift('🏃 도주 성공!'); advanceTime(3, { activity:'combat', interruptible:false }); return endEncounter(false, '전투에서 빠져나왔다.', ctx); }
      c.log.unshift('도주 실패! 등 뒤를 잡혔다.'); secs = 3;
    } else if (a.c === 'guard'){ guard = true; p.fatigue = clamp(p.fatigue + 1); c.log.unshift('🛡 방어 자세.'); }
    else if (a.c === 'cover'){ c.cover = 2; c.log.unshift('🧱 ' + env.cover + ' 뒤로 몸을 숨겼다. 두 턴 동안 피격 확률 감소.'); }
    else if (a.c === 'distract'){ const via = nearby('noisemaker') ? 'noisemaker' : nearby('bat') ? 'bat' : null; if (!via){ HOOK.toast('던질 만한 물건이 없다.'); return; } takeNearby(via); for (const x of alive) x.dist += via === 'noisemaker' ? 5 : 2.5; c.log.unshift('📢 소리를 내는 물건을 던졌다. 적들이 그쪽으로 몸을 돌린다.'); c.noise += 5; }
    else if (a.c === 'medkit' || a.c === 'bandage'){ if (!takeNearby(a.c)){ HOOK.toast('없다.'); return; } if (a.c === 'medkit'){ p.hp = clamp(p.hp + 22); p.bleeding = 0; } else { p.bleeding = 0; p.pain = clamp(p.pain - 8); } secs = 8; c.log.unshift('🩹 ' + ITEMS[a.c].name + ' 사용.'); }
    else {
      let hit = clamp(76 - p.fatigue * .22 - p.pain * .15 - t.eva + p.skill.strength * 2, 12, 95);
      if (a.c === 'heavy'){ dmg *= 1.55; hit -= 13; secs = 4; p.fatigue = clamp(p.fatigue + 7); c.noise += 6; }
      else if (a.c === 'push'){ dmg *= .35; hit += 8; p.fatigue = clamp(p.fatigue + 3); }
      else if (a.c === 'pistol' || a.c === 'rifle'){ const ammo = a.c === 'pistol' ? 'ammo9' : 'ammo556'; if (!hasItem(a.c) || !hasItem(ammo)){ HOOK.toast('총이나 탄약이 없다.'); return; } addTo(p.inv, ammo, -1); dmg = ITEMS[a.c].damage; hit += a.c === 'rifle' ? 8 : 2; c.noise += a.c === 'rifle' ? 60 : 42; c.log.unshift('💥 총성이 울렸다! 주변이 소란해진다.'); }
      else { c.noise += 3; if (t.dist > 2.7){ hit = 0; c.log.unshift('거리가 멀어 닿지 않는다.'); } }
      if (weapon && !['pistol','rifle'].includes(a.c)){ p.weaponWear[weapon] = Math.max(0, (p.weaponWear[weapon] ?? 100) - (a.c === 'heavy' ? 4 : 2)); if (!p.weaponWear[weapon]){ dmg *= .4; c.log.unshift('⚠ ' + ITEMS[weapon].name + '이(가) 망가져 위력이 떨어졌다.'); } }
      if (chance(hit)){ const d = Math.max(1, Math.round(dmg * (.75 + rng() * .45))); t.hp = Math.max(0, t.hp - d); c.log.unshift('⚔ ' + t.type + '에게 ' + d + ' 피해' + (t.hp <= 0 ? ' — 쓰러뜨렸다.' : '')); if (a.c === 'push' && t.hp > 0) t.dist += 2.7; }
      else if (hit) c.log.unshift('빗나갔다.');
    }
    c.turn++; advanceTime(Math.max(1, Math.round(secs / 2)), { activity:'combat', interruptible:false });
    const bs = st.player.travel ? null : st.buildings[st.player.loc.b]; if (bs) bs.noise = clamp(bs.noise + c.noise * .05);
    if (c.enemies.every(x => x.hp <= 0)) return winCombat(ctx);
    enemyRound(guard);
    if (!p.alive){ st.events.combat = null; st.events.encounter = null; HOOK.closeBlocking?.('combat'); return; }
    c.log = c.log.slice(0, 14);
  } });
function winCombat(ctx){
  const c = st.events.combat, e = st.events.encounter, kills = c.enemies.length;
  st.history.stats.kills += kills;
  if (e?.source === 'room' && e.room){ const bs = st.buildings[e.b], r = bs.rooms[e.room]; r.infected = Math.max(0, r.infected - kills); bs.infestation = sum(Object.values(bs.rooms), x => x.infected); if (!r.infected && !r.hazard) r.cleared = true; observeBuilding(e.b, '교전 후 확인', true); }
  const bs = st.player.travel ? null : st.buildings[st.player.loc.b]; if (bs) bs.noise = clamp(bs.noise + 10 + c.noise * .2);
  st.player.stress = clamp(st.player.stress + 4 + kills);
  endEncounter(true, '교전 종료 — ' + kills + '개체 제압. 소음·부상·무기 상태를 확인하라.', ctx);
}
