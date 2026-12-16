// 🌕 정월대보름 날짜·달 뜨는 시각 — 2026-12-16 AI 노출 실행(질문=페이지 /winter/daeboreum/)
// ① 날짜: 한국천문연구원 특일정보(SpcdeInfoService/getSundryDayInfo, «잡절» 정월대보름) — 올해·지난 2년(지난 행사 날짜 대조용)
// ② 달 뜨는 시각: 한국천문연구원 출몰시각(RiseSetInfoService) — 기준 도시(getAreaRiseSetInfo) + 행사 장소 좌표(getLCRiseSetInfo, 가까운 기준 도시 값)
// 키는 tourapi.key·kasi.key(gitignore)에서 읽고 화면·파일에 찍지 않는다. 실행: node fetch-daeboreum.js → data/daeboreum.json
const fs = require('fs'), path = require('path'), https = require('https');
const ROOT = __dirname;
const TKEY = fs.readFileSync(path.join(ROOT, 'tourapi.key'), 'utf8').trim(), KKEY = fs.readFileSync(path.join(ROOT, 'kasi.key'), 'utf8').trim();
const B = 'https://apis.data.go.kr/B090041/openapi/service/';
const get = u => new Promise((res, rej) => https.get(u, { headers: { 'User-Agent': 'chukjemoa' } }, r => { let b = ''; r.setEncoding('utf8'); r.on('data', c => b += c); r.on('end', () => res(b)); }).on('error', rej));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tag = (b, t) => ((b.match(new RegExp('<' + t + '>([^<]*)</' + t + '>')) || [])[1] || '').trim();
const load = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')); } catch (e) { return []; } };

async function boreum(y) {   // 그 해 정월대보름 양력 날짜(1~3월에서 찾음)
  for (const m of ['01', '02', '03']) {
    for (let i = 0; i < 3; i++) {
      try {
        const j = JSON.parse(await get(`${B}SpcdeInfoService/getSundryDayInfo?serviceKey=${TKEY}&solYear=${y}&solMonth=${m}&numOfRows=30&_type=json`));
        let it = j.response && j.response.body && j.response.body.items && j.response.body.items.item; if (!it) break; if (!Array.isArray(it)) it = [it];
        const h = it.find(x => x.dateName === '정월대보름'); if (h) return String(h.locdate);
        break;
      } catch (e) { await sleep(700 * (i + 1)); }
    }
    await sleep(200);
  }
  return '';
}
const pick = b => ({ loc: tag(b, 'location'), moonrise: tag(b, 'moonrise'), moonset: tag(b, 'moonset'), sunset: tag(b, 'sunset') });
async function area(name, d) { for (let i = 0; i < 3; i++) { try { const b = await get(`${B}RiseSetInfoService/getAreaRiseSetInfo?serviceKey=${KKEY}&locdate=${d}&location=${encodeURIComponent(name)}`); const v = pick(b); if (v.moonrise) return v; return null; } catch (e) { await sleep(700 * (i + 1)); } } return null; }
async function lc(lon, lat, d) { for (let i = 0; i < 3; i++) { try { const b = await get(`${B}RiseSetInfoService/getLCRiseSetInfo?serviceKey=${KKEY}&locdate=${d}&longitude=${lon}&latitude=${lat}&dnYn=Y`); const v = pick(b); if (v.moonrise) return v; return null; } catch (e) { await sleep(700 * (i + 1)); } } return null; }

(async () => {
  const y = +new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 4);
  const Y = new Date(Date.now() + 9 * 3600e3).toISOString().slice(5, 7) >= '04' ? y + 1 : y;   // 4월부터는 다음 해 대보름
  const dates = {}; for (const yy of [Y, Y - 1, Y - 2]) { dates[yy] = await boreum(yy); }
  const D = dates[Y]; if (!D) { console.error('대보름 날짜를 못 받음 — 파일 안 씀'); process.exit(1); }
  const CITIES = ['서울', '인천', '수원', '춘천', '강릉', '대전', '청주', '전주', '광주', '목포', '대구', '안동', '포항', '울산', '부산', '창원', '여수', '제주'];
  const cities = [];
  for (const c of CITIES) { const v = await area(c, D); await sleep(250); if (v) cities.push({ city: c, moonrise: v.moonrise, moonset: v.moonset, sunset: v.sunset }); }
  // 행사 장소 좌표(축제 공공데이터의 대보름 행사)
  const RE = /대보름|달집|쥐불/;
  const byId = {}, cache = new Map();
  for (const x of [...load('festivals_api.json'), ...load('cltur_fstvl.json')]) {
    if (!RE.test(x.title || '')) continue;
    const lon = +x.x, lat = +x.y; if (!(lon > 124 && lon < 132 && lat > 33 && lat < 39)) continue;
    const k = lon.toFixed(2) + ',' + lat.toFixed(2);
    if (!cache.has(k)) { cache.set(k, await lc(lon, lat, D)); await sleep(250); }
    const v = cache.get(k); if (v) byId[String(x.title).replace(/\s/g, '') + '|' + String(x.start).replace(/-/g, '')] = { loc: v.loc, moonrise: v.moonrise };
  }
  const out = { source: '한국천문연구원 특일정보(정월대보름)·출몰시각 정보(공공데이터포털)', fetchedAt: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' '), year: Y, date: D, dates, note: '달 뜨는 시각은 기준 도시의 해수면 기준(산·높은 곳은 조금 이르게 보인다)', cities, byId };
  fs.writeFileSync(path.join(ROOT, 'data', 'daeboreum.json'), JSON.stringify(out, null, 1) + '\n');
  console.log('대보름', JSON.stringify(dates), '도시', cities.length, '/', CITIES.length, '행사 좌표', Object.keys(byId).length);
})();
