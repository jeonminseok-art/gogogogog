/* ===================== 시간 진행 · 신체 · 날씨 · 거점 유지 =====================
   모든 행동은 advanceTime() 하나로 시간을 흘린다. 10분 단위로 계산하며
   감염 발생 시각·정시(세계 갱신)·자정(일일 갱신) 경계에서 정확히 멈춘다. */

const INTERRUPT = { NONE:0 };
function advanceTime(mins, opt = {}){
  // opt: { activity, sleep, interruptible(default true), onStep(minutes) }
  const res = { elapsed:0, interrupted:null };
  if (!st.player.alive || st.ending?.final) return res;
  let left = Math.max(0, Math.round(mins));
  const act = opt.activity || 'idle'; const prevAct = st.player.activity; st.player.activity = act;
  while (left > 0){
    const m = now();
    const toHour = 60 - (m % 60 + 60) % 60 || 60;
    const toOutbreak = st.world.started ? Infinity : Math.max(0, st.world.outbreakAt - m);
    let step = Math.min(left, 10, toHour, toOutbreak > 0 ? toOutbreak : 10);
    if (!st.world.started && toOutbreak <= 0){ startOutbreak(); res.interrupted = 'outbreak'; break; }
    step = Math.max(1, step);
    bodyTick(step / 60, opt);
    baseTick(step / 60);
    st.clock.m += step; left -= step; res.elapsed += step;
    if (opt.onStep) opt.onStep(step);
    if ((now() % 60 + 60) % 60 === 0) hourlyTick();
    if (dayOf(now()) !== dayOf(now() - step)) dailyTick(dayOf());
    if (!st.player.alive){ res.interrupted = 'death'; break; }
    if (!st.world.started && now() >= st.world.outbreakAt){ startOutbreak(); res.interrupted = 'outbreak'; break; }
    if (opt.interruptible !== false){
      if (st.events.crisis){ res.interrupted = 'crisis'; break; }
      if (opt.sleep && st.world.started && sleepCheck(step)){ res.interrupted = 'night'; break; }
      if (opt.checkEvent && opt.checkEvent(step)){ res.interrupted = 'event'; break; }
      if (st.events.current || st.events.night || st.events.encounter){ res.interrupted = st.events.night ? 'night' : st.events.encounter ? 'encounter' : 'event'; break; }
    }
  }
  st.player.activity = res.interrupted ? 'idle' : prevAct === act ? 'idle' : prevAct;
  if (!opt.keepActivity) st.player.activity = 'idle';
  checkDeath();
  return res;
}

/* ---------- 신체 ---------- */
function effectiveTemp(){
  const p = st.player; if (p.travel) return st.world.temp - (p.travel.mode === 'car' ? -12 : 0);
  const base = st.bases[p.loc.b];
  if (base && (base.designated || p.loc.b === 'HOME')) return base.temp;
  const d = B[p.loc.b]; if (!d) return st.world.temp;
  if (d.power === 'none' || ['outdoor'].includes(d.kind)) return st.world.temp;
  const c = st.cities[d.city]; const heated = c && c.power > 45 && c.gas > 40 && !['mountain','farm'].includes(d.kind);
  return heated ? 18 : Math.max(st.world.temp + 5, st.world.temp);
}
function bodyTick(h, opt){
  const p = st.player; const act = opt.activity || 'idle'; const sleep = !!opt.sleep;
  const exert = { walk:1.7, bike:1.4, combat:2.2, work:1.05, search:1.25, labor:1.5, drive:.9, idle:1, rest:.6 }[act] ?? 1;
  p.hunger = clamp(p.hunger + (sleep ? 1.0 : 1.65 * (exert > 1.2 ? 1.25 : 1)) * h);
  p.thirst = clamp(p.thirst + (sleep ? 1.5 : 2.2 * (exert > 1.2 ? 1.3 : 1)) * h);
  p.fatigue = clamp(p.fatigue + (sleep ? -11 * (st.bases[p.loc.b]?.bedReady ? 1.15 : 1) : act === 'rest' ? -2.5 : 2.8 * exert) * h);
  let stress = sleep ? -.6 : .12;
  const base = st.bases[p.loc.b];
  if (st.world.started){ stress += base?.designated ? (base.comfort < 25 ? .4 : -.25) + (base.cleanliness < 35 ? .4 : 0) : .3; }
  if (p.hunger > 85 || p.thirst > 82) stress += .5;
  if (p.pain > 40) stress += .3;
  p.stress = clamp(p.stress + stress * h);
  p.morale = clamp(p.morale - Math.max(0, p.stress - 65) / 100 * h + (base?.designated && base.comfort > 65 ? .07 * h : 0) + companionMorale() * h);
  if (p.hunger > 96) p.hp -= 1.4 * h;
  if (p.thirst > 96) p.hp -= 3.5 * h;
  if (p.illness > 65) p.hp -= 1.2 * h;
  if (p.bleeding > 0){ p.hp -= .7 * p.bleeding * h; p.bleeding = Math.max(0, p.bleeding - .15 * h); }
  // 추위
  const eff = effectiveTemp() + (hasItem('jacket') ? 4 : 0) + (sleep && base?.bedReady ? 2 : 0);
  p.cold = clamp(p.cold + (eff < 6 ? (6 - eff) * .3 * h : -1.4 * h));
  if (p.cold > 80) p.hp -= .75 * h;
  // 감염 노출 판정 (잠복 후 확정 또는 해소)
  if (p.exposure && now() >= p.exposure.resolveAt){
    if (rng() < p.exposure.risk){ p.infected = true; p.infectedAt = now(); record('⚠ 상처 부위가 검게 부어오르고 고열이 시작됐다. N-17 감염 증상이다.', 'danger'); }
    else record('며칠간 지켜본 상처가 깨끗하게 아물고 있다. 감염은 아니었던 것 같다.', 'good');
    p.exposure = null;
  }
  if (p.infected){ p.illness = clamp(p.illness + (st.player.inv.antibiotic ? .55 : .75) * h); p.hp -= .32 * h; }
  if (sleep && p.hunger < 85 && p.thirst < 85 && p.hp < 100 && !p.infected) p.hp = Math.min(100, p.hp + .45 * h);
  if (p.pain > 0) p.pain = Math.max(0, p.pain - .4 * h);
}
function checkDeath(){
  const p = st.player;
  if (p.alive && p.hp <= 0){ p.hp = 0; p.alive = false; st.events.combat = null; st.events.encounter = null;
    const cause = p.infected ? 'N-17 감염' : p.thirst > 96 ? '탈수' : p.hunger > 96 ? '굶주림' : p.cold > 80 ? '저체온' : p.bleeding > 0 ? '출혈' : '부상';
    record('당신은 ' + stamp() + ', ' + placeName() + '에서 ' + cause + '(으)로 숨을 거뒀다.', 'danger');
    setEnding('death', { cause });
  }
}

/* ---------- 날씨 ---------- */
function rollWeather(d){
  const month = calDate(absAt(d, 8, 0)).getMonth() + 1;
  const weights = [11,12,1,2].includes(month) ? [19,22,17,10,11,8,5,8] : [20,20,8,3,13,20,11,5];
  const prev = st.world.weather;
  const w = chance(35) ? prev : wpick(weights.map((x, i) => [i, x]));
  st.world.weather = w;
  const base = d < 15 ? 4 : d < 30 ? -1 : d < 65 ? -8 : -4;
  st.world.baseTemp = base + WEATHER[w].offset + Math.round((rng() - .5) * 6);
  if (WEATHER[w].snow) st.world.snow = clamp(st.world.snow + (WEATHER[w].heavy ? 14 : 5), 0, 80);
  else st.world.snow = Math.max(0, st.world.snow - (st.world.baseTemp > 2 ? 6 : 2));
}
function hourTemp(){ const h = hourOf(); const diurnal = Math.cos((h - 14) / 24 * 2 * Math.PI) * 3.5; return Math.round((st.world.baseTemp ?? 5) + diurnal); }
function sunlight(m = now()){ const x = minOfDay(m) / 60; if (x <= 7.5 || x >= 17.1) return 0; return Math.max(0, Math.sin(Math.PI * (x - 7.5) / 9.6)); }

/* ---------- 건물 전력 판정 (모든 시설이 같은 함수를 사용) ---------- */
function cityGridOn(city, bid){
  const c = st.cities[city]; if (!c) return false; if (CITIES[city]?.external) return true;
  if (c.power >= 45) return true;
  if (c.power >= 15) return (hourOf() + hashStr(bid || city)) % 3 !== 0; // 순환 정전
  return false;
}
function buildingPower(bid){
  const d = B[bid]; const res = { grid:false, gen:false, battery:false, any:false, source:'없음' };
  if (!d) return res;
  if (d.power !== 'none' && cityGridOn(d.city, bid)) res.grid = true;
  const bs = st.buildings[bid];
  for (const [fid, f] of Object.entries(bs.fac)) if (FAC[fid]?.kind === 'gen' && f.on && f.fuel > 0) res.gen = true;
  const base = st.bases[bid];
  if (base && base.gen.installed && base.gen.on && base.gen.fuel > 0) res.gen = true;
  if (base && base.battery > 5) res.battery = true;
  if (bid === 'DAM' && st.buildings.DAM.fac.damHydro?.on) res.gen = true;
  res.any = res.grid || res.gen || res.battery;
  res.source = res.grid ? '도시 전력' : res.gen ? '발전기' : res.battery ? '축전지' : '없음';
  return res;
}
function powered(bid, heavy = false){ const p = buildingPower(bid); return heavy ? (p.grid || p.gen) : p.any; }

/* ---------- 거점 유지 (확보된 모든 거점은 플레이어가 없어도 소모·변화) ---------- */
const DEVICES = LEGACY.DEVICES;
function baseList(){ return Object.values(st.bases).filter(b => b.designated || b.id === 'HOME'); }
function baseDemandW(b){ return sum(Object.entries(DEVICES), ([id, x]) => (b.devices[id] && (!x.requires || b.installed[x.requires] || (id === 'satellite' && b.installed.satellite))) ? x.w : 0); }
function baseTick(h){
  for (const b of baseList()){
    const d = B[b.id]; const pw = buildingPower(b.id);
    const w = WEATHER[st.world.weather];
    // 전력
    let solarWh = b.solarW * (w.solarFactor || 0) * sunlight() * h * (b.solarSnow ? .12 : 1) * .85;
    let genWh = 0;
    if (b.gen.installed && b.gen.on){ if (b.gen.fuel > 0){ const burn = Math.min(b.gen.fuel, .34 * h); b.gen.fuel -= burn; genWh = burn / .34 * b.gen.rated; b.noiseGen = 1; }
      if (b.gen.fuel <= 1e-6){ b.gen.fuel = 0; b.gen.on = false; record(b.name + '의 발전기 연료가 바닥나 멈췄다.', 'warn'); } }
    const demand = baseDemandW(b) * h; let supplied = 0;
    if (pw.grid){ supplied = demand; b.powerStats.grid += demand; }
    else {
      const avail = solarWh + genWh + b.battery;
      if (demand > avail + 1e-4){ for (const id of Object.keys(DEVICES).filter(k => b.devices[k]).sort((x, y) => DEVICES[x].priority - DEVICES[y].priority)){
        if (baseDemandW(b) * h <= avail) break; b.devices[id] = false; record('전력 부족: ' + b.name + '의 ' + DEVICES[id].name + ' 전원이 자동으로 꺼졌다.', 'warn'); } }
      const need = baseDemandW(b) * h; supplied = Math.min(need, avail);
      const local = Math.min(solarWh + genWh, supplied); b.battery = Math.max(0, b.battery - (supplied - local));
    }
    let spare = pw.grid ? solarWh + genWh + (b.batteryCap ? 150 * h : 0) : Math.max(0, solarWh + genWh - supplied);
    if (b.batteryCap > 0 && spare > 0) b.battery = Math.min(b.batteryCap, b.battery + spare * .85);
    b.battery = clamp(b.battery, 0, b.batteryCap);
    b.powerStats.used += supplied; b.powerStats.solar += solarWh; b.powerStats.gen += genWh; b.powerStats.deficit += Math.max(0, demand - supplied);
    b.powerLast = { loadW:baseDemandW(b), solarW:Math.round(solarWh / h || 0), source:pw.grid ? '도시 전력' : genWh > 0 ? '발전기' : b.battery > 0 ? '축전지' : '없음' };
    // 빗물
    if (b.rain && (w.rainMM || 0) > 0 && b.rawCap > 0){ const cap = Math.min(w.rainMM * 1.35 * h, b.rawCap - b.raw); b.raw += Math.max(0, cap); }
    // 난방
    const city = st.cities[d.city];
    const ambient = st.world.temp + (d.city === 'DOUNSAN' ? (b.id === 'RELAY' ? -7 : -4) : 0);
    const passive = ambient + (b.insulation || 0) * 2.5 + (d.kind === 'home' ? 2 : 0);   // 단열·주변 세대 열로 유지되는 무난방 실내 온도
    let target = passive, src = '없음';
    if (b.centralHeat && b.heatOn && city.gas > 40 && pw.grid){ target = 21; src = '중앙난방'; }
    else if (b.devices.eheater && b.installed.eheater && (pw.grid || pw.gen || b.battery > 0)){ target = 19; src = '전기히터'; }
    else if (b.stove.installed && b.stove.on && b.stove.wood > 0){
      const eff = b.stove.soot > 70 ? .6 : 1; const use = Math.min(b.stove.wood, .62 * h); b.stove.wood -= use; b.stove.soot = clamp(b.stove.soot + use * 1.6);
      target = ambient + 26 * eff; src = '화목난로';
      if (b.stove.soot > 80 && st.player.loc.b === b.id && rng() < .08 * h){ st.player.hp -= 2; st.player.stress = clamp(st.player.stress + 3); record('연통이 막혀 연기가 실내로 샌다. 머리가 아프다. 연통 점검이 필요하다.', 'warn'); }
      if (b.stove.wood <= 1e-3){ b.stove.wood = 0; b.stove.on = false; record(b.name + '의 장작이 다 타서 난로가 꺼졌다.', 'warn'); }
    }
    if (b.devices.heatmat && b.installed.heatmat && src === '없음') target = passive + 5;
    const loss = Math.max(.008, .062 - (b.insulation || 1) * .009);
    b.temp += (target - b.temp) * Math.min(1, (target > b.temp ? .21 : loss) * h);
    b.temp = clamp(b.temp, ambient - 1, 27); b.heatSource = src;
    if (WEATHER[st.world.weather].snow && b.solarW) b.solarSnow = true;
  }
}
function sleepCheck(step){
  const h = hourOf(); if (!(h < 7 || h >= 21)) return false;
  const p = sleepRiskPerHour(); if (!chance(p * step / 60)) return false;
  startNightEvent(); return true;
}
