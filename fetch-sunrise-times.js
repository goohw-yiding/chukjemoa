// 🌅 새해 해맞이 행사 장소별 일출(1/1)·일몰(12/31) 시각 — 한국천문연구원 출몰시각 정보 API(getLCRiseSetInfo)
// 2026-12-14 장남 님 활용신청. 키는 kasi.key(gitignore)에서 읽고 화면·파일에 찍지 않는다.
// ⚠ 이 API는 좌표를 넣어도 «가까운 기준 도시»(포항·강릉·울산·서울 …)의 값을 돌려준다 → loc(기준 도시)를 같이 저장해 «○○ 기준»으로 표시.
// 값은 해수면 기준(높은 곳은 조금 이르게 뜬다). 실행: node fetch-sunrise-times.js  → data/sunrise_times.json
const fs = require('fs'), path = require('path'), https = require('https');
const ROOT = __dirname, KEY = fs.readFileSync(path.join(ROOT, 'kasi.key'), 'utf8').trim();
const RISE_DAY = '20270101', SET_DAY = '20261231';
const load = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')); } catch (e) { return []; } };
const RE = /해맞이|해돋이|일출|해넘이|타종|제야/, SKIP = /마을축제|공연|콘서트/;
const n = s => String(s || '').replace(/-/g, '').slice(0, 8);
const season = s => (s >= '20261225' && s <= '20270115') || (s >= '20251225' && s <= '20260115');
// 직접 정리한 행사(data/festivals.json)는 좌표가 없어 장소 좌표를 적어 둔다(지도상 위치, 소수 4자리).
const MANUAL = { '호미곶한민족해맞이축전': [129.5697, 36.0767], '성산일출축제': [126.9425, 33.4581], '보신각 제야의 종 타종행사': [126.9837, 37.5700] };
const call = (lon, lat, d) => new Promise((res, rej) => https.get(`https://apis.data.go.kr/B090041/openapi/service/RiseSetInfoService/getLCRiseSetInfo?serviceKey=${KEY}&locdate=${d}&longitude=${lon}&latitude=${lat}&dnYn=Y`, r => {
  let b = ''; r.on('data', c => b += c); r.on('end', () => { const g = t => ((b.match(new RegExp('<' + t + '>([^<]*)</' + t + '>')) || [])[1] || '').trim(); g('sunrise') ? res({ loc: g('location'), rise: g('sunrise'), set: g('sunset') }) : rej(new Error('no item ' + r.statusCode)); });
}).on('error', rej));
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function q(lon, lat, d) { for (let i = 0; i < 4; i++) { try { return await call(lon, lat, d); } catch (e) { await sleep(800 * (i + 1)); } } return null; }
(async () => {
  const want = [];   // [kind, id|name, lon, lat]
  [...load('festivals_api.json'), ...load('cltur_fstvl.json')].forEach(x => {
    if (!RE.test(x.title || '') || SKIP.test(x.title || '') || !season(n(x.start))) return;
    const lon = +x.x, lat = +x.y; if (!(lon > 124 && lon < 132 && lat > 33 && lat < 39)) return;
    want.push(['id', String(x.id), lon, lat]);
  });
  Object.entries(MANUAL).forEach(([k, [lon, lat]]) => want.push(['name', k.replace(/\s/g, ''), lon, lat]));
  const cache = new Map(), out = { source: '한국천문연구원 출몰시각 정보(공공데이터포털 getLCRiseSetInfo)', fetchedAt: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' '), riseDay: RISE_DAY, setDay: SET_DAY, note: '좌표에서 가장 가까운 기준 도시(loc)의 해수면 기준 시각', byId: {}, byName: {} };
  let fail = 0;
  for (const [t, k, lon, lat] of want) {
    const ck = lon.toFixed(2) + ',' + lat.toFixed(2);
    if (!cache.has(ck)) { const a = await q(lon, lat, RISE_DAY); await sleep(250); const b = await q(lon, lat, SET_DAY); await sleep(250); cache.set(ck, a && b ? { loc: a.loc, rise: a.rise, set: b.set } : null); }
    const v = cache.get(ck); if (!v) { fail++; continue; }
    (t === 'id' ? out.byId : out.byName)[k] = v;
  }
  fs.writeFileSync(path.join(ROOT, 'data', 'sunrise_times.json'), JSON.stringify(out, null, 1) + '\n');
  console.log('want', want.length, 'coords', cache.size, 'ids', Object.keys(out.byId).length, 'names', Object.keys(out.byName).length, 'fail', fail);
})();