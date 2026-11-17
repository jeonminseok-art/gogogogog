// 세계 시뮬레이션만 관찰: 플레이어는 자택에서 버틴다(욕구 고정). 도시별 감염·정부 단계·기반시설 추이.
const { loadEngine } = require('./load_engine');
const seeds = (process.argv[2] || '11,22,33').split(',').map(Number), days = +(process.argv[3] || 30);
for (const seed of seeds){
  const E = loadEngine(); E.HOOK.toast = () => {}; E.newGame(seed); const st = E.st;
  console.log(`\n=== seed ${seed} outbreak ${E.stamp(st.world.outbreakAt)} origin ${st.world.originB}`);
  let line = '';
  for (let d = 0; d < days; d++){
    for (let h = 0; h < 24; h++){
      const p = st.player; p.hunger = p.thirst = p.fatigue = 10; p.cold = 0; p.hp = 100; p.bleeding = 0; p.infected = false; p.exposure = null;
      st.events.crisis = null; st.events.current = null; st.events.night = null; st.events.encounter = null; st.events.combat = null; st.events.queue = [];
      E.advanceTime(60, { interruptible:false });
    }
    if (d % 2 === 1 || d === days - 1){
      const cs = ['BUKRYEONG','HACHEON','BAEKSAN','DOUNSAN'].map(c => { const x = st.cities[c]; return c.slice(0,2) + ' I' + E.cityPressure(c) + ' s' + x.stage + (x.failed ? 'F' : x.recovered ? 'R' : '') + ' c' + Math.round(x.control) + ' p' + Math.round(x.power) + ' w' + Math.round(x.water) + ' m' + Math.round(x.mobile) + ' f' + Math.round(x.food); }).join(' | ');
      const routes = Object.keys(E.ROUTES).filter(r => st.routes[r].status !== 'open').map(r => r + ':' + st.routes[r].status).join(',');
      console.log('D' + String(d + 1).padStart(2) + ' ' + cs + ' | WJ ' + (st.cities.WONJU.safeOpen ? 'open' : '-') + ' CO ' + (st.cities.COAST.safeOpen ? 'open' : '-') + ' | ' + routes);
    }
  }
  const shops = Object.keys(E.B).filter(b => st.buildings[b].stock).map(b => b + ':' + st.buildings[b].shopMode[0]).join(' ');
  console.log('shops', shops); console.log('news', st.news.items.length, 'npc', Object.values(st.npcs).map(n => n.id + (n.alive ? '' : '✝') + '@' + (n.travel ? 'travel' : n.loc.b) + (n.missing ? '(missing)' : '')).join(' '));
}
