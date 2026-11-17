'use strict';
/* DAY ZERO: LAST SHELTER — v1.1 unified engine.
   단일 상태(st) + 단일 시간 진행(advanceTime) + 단일 행동 처리기(runAction).
   이전 v0.3~v1.0의 계층형 덮어쓰기 구조를 하나의 엔진으로 통합했다. */
const BUILD = '1.1.0';
const SAVE_KEY = 'dayzero_last_shelter_v11';
const LEGACY_KEYS = ['dayzero_last_shelter_v10','dayzero_last_shelter_v9','dayzero_last_shelter_v8','dayzero_last_shelter_v7','dayzero_last_shelter_v6','dayzero_last_shelter_v5','dayzero_last_shelter_v4','dayzero_last_shelter_v3'];
let st = null;               // 유일한 게임 상태
const HOOK = { notify(){}, toast(){}, render(){}, openBlocking(){} }; // UI가 덮어쓴다 (Node 테스트에서는 no-op)

const clamp = (x, a = 0, b = 100) => Math.min(b, Math.max(a, Number.isFinite(x) ? x : a));
const nfmt = n => Math.round(Number(n) || 0).toLocaleString('ko-KR');
const r1 = n => Math.round(n * 10) / 10;
function esc(t){ return String(t ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x])); }
function deep(o){ return JSON.parse(JSON.stringify(o)); }
function sum(arr, f = x => x){ return arr.reduce((a, b) => a + f(b), 0); }

/* ---------- 결정적 난수 (저장 파일에 상태가 포함되어 불러오기 후에도 동일하게 진행) ---------- */
function rng(){ st.rng = (st.rng * 48271) % 2147483647; if (st.rng <= 0) st.rng += 2147483646; return st.rng / 2147483647; }
function chance(p){ return rng() * 100 < p; }
function pick(arr){ return arr[Math.floor(rng() * arr.length)]; }
function rint(a, b){ return a + Math.floor(rng() * (b - a + 1)); }
function wpick(pairs){ const t = sum(pairs, p => p[1]); let r = rng() * t; for (const [v, w] of pairs){ r -= w; if (r <= 0) return v; } return pairs[pairs.length - 1][0]; }
function hashStr(s){ let h = 2166136261; for (const c of String(s)){ h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return Math.abs(h); }
function newSeed(){ let x = Date.now() % 2147483647; try { const a = new Uint32Array(1); crypto.getRandomValues(a); x = a[0] % 2147483647; } catch(e){} return Math.max(7, x); }

/* ---------- 시간: m = DAY 0 08:00부터 흐른 분 ---------- */
const now = () => st.clock.m;
const dayOf = (m = now()) => Math.floor((480 + m) / 1440);
const minOfDay = (m = now()) => ((480 + m) % 1440 + 1440) % 1440;
const hourOf = (m = now()) => Math.floor(minOfDay(m) / 60);
function hhmm(m = now()){ const x = minOfDay(m); return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(Math.floor(x % 60)).padStart(2, '0'); }
function stamp(m = now()){ return 'DAY ' + dayOf(m) + ' ' + hhmm(m); }
function absAt(day, h, mi){ return day * 1440 + h * 60 + mi - 480; }
const WEEKDAYS = ['월','화','수','목','금','토','일'];
function calDate(m = now()){ const [y, mo, d] = st.meta.startDate.split('-').map(Number); return new Date(y, mo - 1, d + dayOf(m)); }
function weekday(m = now()){ return (calDate(m).getDay() + 6) % 7; } // 월=0
function isWeekend(m = now()){ return weekday(m) >= 5; }
function dateStr(m = now()){ const d = calDate(m); return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0') + ' (' + WEEKDAYS[weekday(m)] + ')'; }
function isNight(m = now()){ const h = hourOf(m); return h < 6 || h >= 19; }
function partOfDay(m = now()){ const x = minOfDay(m); return x < 300 ? '새벽' : x < 660 ? '아침' : x < 1020 ? '낮' : x < 1260 ? '저녁' : '밤'; }
function ago(at){ const d = Math.max(0, now() - at); return d < 60 ? Math.round(d) + '분 전' : d < 1440 ? Math.round(d / 60) + '시간 전' : Math.round(d / 1440) + '일 전'; }
function durText(min){ min = Math.round(min); return min < 60 ? min + '분' : Math.floor(min / 60) + '시간' + (min % 60 ? ' ' + (min % 60) + '분' : ''); }

/* ---------- 기록 ---------- */
function record(text, kind = 'log'){
  if (!st) return;
  st.history.journal.unshift({ t: stamp(), at: now(), text, kind });
  if (st.history.journal.length > 400) st.history.journal.length = 400;
  HOOK.notify(text, kind);
}
