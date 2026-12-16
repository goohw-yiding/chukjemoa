// 🌕 정월대보름 /winter/daeboreum/ — 2026-12-16 AI 노출 실행(질문=페이지)
// 질문: 「2027 정월대보름 언제?」「대보름 달 몇 시에 떠?」「달집태우기 어디서 해?」
// 근거: data/season_calendar.json — «정월대보름» 검색 크기 10.7(겨울 주제 중 최대), 오름 1/30·꼭대기 2/13 → 한 달 앞서 공개.
// 원칙(/winter/sunrise/·/winter/ice-fishing/ 와 같음):
//   ⛔ 날짜·달 뜨는 시각은 한국천문연구원 값(data/daeboreum.json, fetch-daeboreum.js)만 쓴다. 지어낸 시각 금지.
//   ⛔ 행사는 공공데이터(TourAPI·행안부 표준데이터·부산시)에 «실제로 열린/등록된» 곳만. 지난해 날짜를 확정처럼 쓰지 않는다 — 상태 표시.
//   ⛔ data/daeboreum.json 이 없거나 날짜가 없으면 페이지를 만들지 않는다.
const fs = require('fs'), path = require('path');

function build({ ROOT, layout, writePage, SITE_NAME }) {
  const load = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')); } catch (e) { return d; } };
  const DB = load('daeboreum.json', null);
  if (!DB || !DB.date) { console.log('· /winter/daeboreum/ — data/daeboreum.json 없음, 건너뜀'); return []; }
  const api = load('festivals_api.json', []), cl = load('cltur_fstvl.json', []), cur = load('festivals.json', []), busan = load('busan_festivals.json', {});
  let pages = []; try { pages = load('festival_pages.json', []); } catch (e) { }
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const n = s => String(s || '').replace(/-/g, '').slice(0, 8);
  const TODAY = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '');
  const Y = DB.year, D = DB.date, PREV = DB.dates[Y - 1] || '', PREV2 = DB.dates[Y - 2] || '';
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const wd = d => WD[new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8))).getUTCDay()];
  const MDs = d => (+d.slice(4, 6)) + '월 ' + (+d.slice(6, 8)) + '일';
  const md = d => (+d.slice(4, 6)) + '.' + (+d.slice(6, 8));
  const YMD = d => d.slice(0, 4) + '.' + md(d);
  const hm = t => { t = String(t || '').trim(); if (t.length < 4) return ''; const h = +t.slice(0, 2), m = +t.slice(2, 4); return (h >= 12 ? '오후 ' + (h > 12 ? h - 12 : h) : '오전 ' + h) + '시 ' + m + '분'; };
  const addD = (ymd, k) => { const d = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8))); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10).replace(/-/g, ''); };
  const EVE = addD(D, -1);

  // ── 행사 모으기
  const RE = /대보름|달집|쥐불/;
  const stem = s => String(s || '').replace(/(특별자치)?(시|군|구)$/, '');
  const clean = t => String(t || '').replace(/^20\d\d(년)?\s*/, '').replace(/^[갑을병정무기경신임계][자축인묘진사오미신유술해]년\s*/, '').replace(/^제\s*\d+\s*회\s*/, '').trim();
  const key = (title, sido, sig) => String(clean(title)).replace(/[\s·.:,'"()\-]/g, '').replace(/(축제|행사|축전|한마당)$/, '') + '|' + String(sido || '').slice(0, 2) + stem(sig);
  const inSeason = (s, yy) => s >= yy + '0101' && s <= yy + '0331';
  const G = new Map();
  const get = (title, sido, sig) => { const k = key(title, sido, sig); if (!G.has(k)) G.set(k, { name: clean(title), sido: String(sido || '').trim().slice(0, 2), sig: String(sig || '').trim(), now: null, prev: null, place: '', tel: '', host: '', ov: '', mr: null, ids: [] }); return G.get(k); };
  [...api.map(x => [x, 'api']), ...cl.map(x => [x, 'cl'])].forEach(([x, src]) => {
    const t = x.title || ''; if (!RE.test(t)) return;
    const s = n(x.start), e = n(x.end) || s;
    const isNow = inSeason(s, Y), isPrev = inSeason(s, Y - 1) || inSeason(s, Y - 2);
    if (!isNow && !isPrev) return;
    const g = get(t, x.sido, x.sigungu);
    g.ids.push(String(x.id));
    if (x.place && !g.place) g.place = String(x.place);
    if (x.tel && !g.tel) g.tel = String(x.tel);
    if (x.host && !g.host) g.host = String(x.host);
    if (x.ov && String(x.ov).length > g.ov.length) g.ov = String(x.ov).replace(/\s*\+\s*/g, ' · ').replace(/\s+/g, ' ').trim().slice(0, 160);
    const mr = (DB.byId || {})[String(t).replace(/\s/g, '') + '|' + s]; if (mr && !g.mr) g.mr = mr;
    if (isNow) { if (!g.now || src === 'api') g.now = { s, e, st: 'reg' }; g.name = clean(t); }
    else if (!g.prev || s > g.prev.s) g.prev = { s, e };
  });
  cur.forEach(f => {
    const t = f.name || ''; if (!RE.test(t)) return;
    const s = n(f.start), e = n(f.end) || s;
    if (!(inSeason(s, Y) || inSeason(s, Y - 1))) return;
    const g = get(t, f.region, f.city);
    if (f.place && !g.place) g.place = f.place;
    if (inSeason(s, Y)) { if (f.confirmed) g.now = { s, e, st: 'conf' }; else if (!g.now) g.now = { s, e, st: 'est' }; }
    else if (!g.prev) g.prev = { s, e };
  });
  // 부산시 축제 데이터: «매년 정월대보름»으로 적힌 곳
  (Array.isArray(busan) ? busan : Object.values(busan)).flat().forEach(b => {
    if (!b || !b.langs || !b.langs.ko) return; const k = b.langs.ko;
    if (!/정월\s*대보름/.test(String(k.day || ''))) return;
    const g = get(b.ko || k.title, '부산', k.gu || '');
    if (!g.place && k.place && String(k.place).replace(/\s/g, '') !== String(b.ko || '').replace(/\s/g, '')) g.place = k.place; if (!g.tel && k.tel) g.tel = k.tel;
    g.everyBoreum = true;
    const tm = String(k.time || '').match(/(20\d\d)\.\s*(\d+)\.\s*(\d+)/); if (tm && !g.prev) { const s = tm[1] + tm[2].padStart(2, '0') + tm[3].padStart(2, '0'); g.prev = { s, e: s }; }
  });

  const onBoreum = s => s === PREV || s === PREV2;
  const items = [...G.values()].filter(g => g.now || g.prev).map(g => {
    if (g.now) { g.win = { s: g.now.s, e: g.now.e }; g.st = g.now.st; }
    else if (onBoreum(g.prev.s) || g.everyBoreum) { g.win = { s: D, e: D }; g.st = 'boreum'; }
    else { const sh = d => String(+d.slice(0, 4) + 1) + d.slice(4); g.win = { s: sh(g.prev.s), e: sh(g.prev.e) }; g.st = 'prev'; }
    g.dalji = /달집/.test(g.name + ' ' + g.ov);
    g.slug = (g.ids.map(i => (pages.find(p => String(p.id) === i) || {}).slug).find(Boolean)) || ((pages.find(p => String(p.title).replace(/\s/g, '') === g.name.replace(/\s/g, '')) || {}).slug) || '';
    return g;
  }).filter(g => g.win.e >= TODAY || g.st !== 'reg').sort((a, b) => (a.st === 'reg' || a.st === 'conf' ? 0 : 1) - (b.st === 'reg' || b.st === 'conf' ? 0 : 1) || a.sido.localeCompare(b.sido) || a.name.localeCompare(b.name));
  const fixed = items.filter(g => g.st === 'conf' || g.st === 'reg');
  const dalji = items.filter(g => g.dalji);
  const bySido = {}; items.forEach(g => { bySido[g.sido] = (bySido[g.sido] || 0) + 1; });
  const sidoTxt = Object.entries(bySido).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('·');
  const lab = g => { const st = stem(g.sig); const known = (st.length >= 2 && g.name.includes(st)) || (g.sido && g.name.includes(g.sido)); return (known ? '' : (g.sido + ' ' + g.sig).trim() + ' ') + g.name; };

  // ── 달 뜨는 시각
  const C = DB.cities || [];
  const cityMap = Object.fromEntries(C.map(c => [c.city, c]));
  const seoul = cityMap['서울'];
  const sortedRise = [...C].sort((a, b) => a.moonrise.localeCompare(b.moonrise));
  const first = sortedRise[0], last = sortedRise[sortedRise.length - 1];
  const SIDO_CITY = { 서울: '서울', 인천: '인천', 경기: '수원', 강원: '춘천', 대전: '대전', 세종: '대전', 충북: '청주', 충남: '대전', 전북: '전주', 광주: '광주', 전남: '목포', 대구: '대구', 경북: '안동', 울산: '울산', 부산: '부산', 경남: '창원', 제주: '제주' };
  const mrOf = g => g.mr ? { loc: g.mr.loc, t: g.mr.moonrise } : (cityMap[SIDO_CITY[g.sido]] ? { loc: SIDO_CITY[g.sido], t: cityMap[SIDO_CITY[g.sido]].moonrise } : null);

  const KIND = { conf: ['일정 확정', '#0a6c63', '#e2f5f2'], reg: ['올해 날짜 등록·변동 가능', '#1d4ed8', '#e8efff'], est: ['예년 기준 예상', '#92400e', '#fff4e0'], boreum: ['지난해 대보름 당일 개최 → 올해 예상', '#92400e', '#fff4e0'], prev: ['지난해 기준', '#6b7280', '#f3f4f6'] };
  const badge = st => `<span style="display:inline-block;font-size:.76rem;font-weight:800;padding:2px 8px;border-radius:999px;color:${KIND[st][1]};background:${KIND[st][2]};white-space:nowrap">${KIND[st][0]}</span>`;
  const nm = g => g.slug ? `<a href="/festival/${g.slug}/" style="color:#0a6c63">${esc(g.name)}</a>` : esc(g.name);
  const fixedTxt = fixed.map(g => `${lab(g)}(${md(g.win.s)})`).join(', ');

  const ans = `${Y}년 정월대보름은 <b>${MDs(D)}(${wd(D)}요일)</b>입니다(한국천문연구원 특일정보, 음력 1월 15일). 그날 달은 서울 기준 <b>${hm(seoul && seoul.moonrise)}</b>에 뜹니다(해 지는 시각 ${hm(seoul && seoul.sunset)}). 가장 이른 곳은 ${first.city} ${hm(first.moonrise)}, 가장 늦은 곳은 ${last.city} ${hm(last.moonrise)}입니다. 정월대보름은 공휴일이 아니며, 오곡밥을 먹는 전날(열나흗날)은 ${MDs(EVE)}(${wd(EVE)})입니다. 축제모아(chukjemoa.co.kr)가 공공데이터에서 모은 대보름 행사는 <b>${items.length}곳</b>(${esc(sidoTxt)})이고, 그중 올해 날짜가 등록된 곳은 <b>${fixed.length}곳</b>${fixed.length ? `(${esc(fixedTxt)})` : ''}, 나머지는 지난해 대보름 당일에 열린 곳이라 올해도 ${md(D)} 전후로 예상됩니다. 달집태우기가 적힌 곳은 ${dalji.length}곳입니다.`;

  const faq = [
    [`${Y}년 정월대보름은 언제인가요?`, `${Y}년 정월대보름은 양력 ${MDs(D)} ${wd(D)}요일입니다(음력 1월 15일, 한국천문연구원 특일정보). 음력 날짜라 해마다 양력이 바뀝니다 — ${PREV ? `${Y - 1}년은 ${MDs(PREV)}` : ''}${PREV2 ? `, ${Y - 2}년은 ${MDs(PREV2)}` : ''}이었습니다.`],
    ['대보름 달은 몇 시에 뜨나요?', `${MDs(D)} 서울 기준 달 뜨는 시각은 ${hm(seoul && seoul.moonrise)}입니다(한국천문연구원). 지역별로는 ${sortedRise.map(c => `${c.city} ${hm(c.moonrise).replace('오후 ', '')}`).join(' · ')}입니다. 동쪽일수록 일찍 뜨고, 해수면 기준이라 산 위나 높은 건물에서는 조금 더 일찍 보입니다. 해 지는 시각과 비슷해 해가 진 직후 동쪽 하늘이 낮게 트인 곳에서 보기 좋습니다.`],
    ['정월대보름은 공휴일인가요?', `아닙니다. 한국천문연구원 특일정보에서 정월대보름은 공휴일이 아닌 «잡절»로 분류됩니다. ${Y}년은 ${wd(D)}요일이라 주말과 겹칩니다. 설 연휴는 ${Y}년 2월 6일~9일(대체공휴일 포함)입니다.`],
    ['달집태우기는 어디서 하나요?', dalji.length ? `공공데이터 행사 소개에 달집태우기가 적힌 곳은 ${dalji.map(g => `${lab(g)}${g.place ? `(${g.place})` : ''}`).join(', ')}입니다. 올해 날짜가 등록된 곳은 ${dalji.filter(g => g.st === 'reg' || g.st === 'conf').map(lab).join(', ') || '아직 없고'}, 나머지는 지난해 기준입니다. 바람이 세거나 건조하면 달집 점화가 취소·축소되기도 하니 당일 주최 측 공지를 확인하세요.` : '아직 달집태우기가 적힌 행사가 공공데이터에 없습니다.'],
    ['오곡밥과 부럼은 언제 먹나요?', `전통적으로 오곡밥·나물은 대보름 전날인 열나흗날 저녁(${Y}년은 ${MDs(EVE)} ${wd(EVE)}요일)에 먹고, 부럼은 대보름 당일(${MDs(D)}) 아침에 깹니다. 지역과 집안에 따라 조금씩 다릅니다.`],
    ['행사 날짜가 «예상»이면 어떻게 보나요?', `대보름 행사는 올해 일정이 아직 공공데이터에 올라오지 않은 곳이 많습니다. 그래서 지난해 대보름 당일(${PREV ? YMD(PREV) : '지난해'})에 열린 행사는 올해도 대보름(${YMD(D)}) 전후로 열린다고 «예상»으로 적었습니다. 올해 날짜가 공공데이터에 등록되면 이 페이지가 매일 빌드 때 자동으로 바뀝니다.`]
  ];

  const toolData = { c: C.map(c => [c.city, c.moonrise, c.sunset]), e: items.map(g => ({ n: g.name, r: g.sido, g: (g.sido + ' ' + g.sig).trim(), d: md(g.win.s), st: g.st, j: g.dalji ? 1 : 0, u: g.slug ? '/festival/' + g.slug + '/' : '' })), map: SIDO_CITY };
  const sidoOpts = [...new Set(Object.keys(SIDO_CITY))];
  const cityTbl = `<div style="overflow-x:auto"><table class="wltbl"><thead><tr><th>기준 도시</th><th>달 뜨는 시각</th><th>해 지는 시각</th><th>달 지는 시각(다음 날)</th></tr></thead><tbody>
${sortedRise.map(c => `<tr><td><b>${esc(c.city)}</b></td><td><b>${hm(c.moonrise)}</b></td><td>${hm(c.sunset)}</td><td>${hm(c.moonset)}</td></tr>`).join('')}
</tbody></table></div>`;
  const evTbl = `<div style="overflow-x:auto"><table class="wltbl"><thead><tr><th>행사</th><th>지역·장소</th><th>${Y} 날짜</th><th>프로그램(공공데이터 소개)</th><th>그 지역 달 뜨는 시각</th></tr></thead><tbody>
${items.map(g => { const m = mrOf(g); return `<tr><td><b>${nm(g)}</b>${g.host ? `<br><small>${esc(g.host)}</small>` : ''}${g.tel ? `<br><small>☎ ${esc(g.tel)}</small>` : ''}</td><td>${esc(g.sido)} ${esc(g.sig)}${g.place ? `<br><small>${esc(String(g.place).slice(0, 34))}</small>` : ''}</td><td>${g.st === 'reg' || g.st === 'conf' ? '' : '≈'}${YMD(g.win.s)}${g.win.e !== g.win.s ? '~' + md(g.win.e) : ''}<br>${badge(g.st)}${g.prev && g.st !== 'reg' && g.st !== 'conf' ? `<br><small>지난해 ${YMD(g.prev.s)}</small>` : ''}</td><td><small>${esc(g.ov || '—')}${g.dalji ? ' 🔥' : ''}</small></td><td>${m ? `${hm(m.t)}<br><small>${esc(m.loc)} 기준</small>` : '—'}</td></tr>`; }).join('')}
</tbody></table></div>`;

  const content = `<main><div class="wrap">
<h1 style="font-size:1.5rem;font-weight:900;margin:8px 0 6px">${Y} 정월대보름 언제? — ${MDs(D)}(${wd(D)}) 달 뜨는 시각·전국 대보름 행사 ${items.length}곳</h1>
<div class="ansbox"><p><b>한 줄 답</b> — ${ans}</p>
<p style="margin-top:6px;font-size:.9rem;color:#4b5563">축제모아(chukjemoa.co.kr)는 한국관광공사·행정안전부 공공데이터로 전국 축제 일정을 매일 모아 날짜·지역·확정 여부까지 정리하는 축제 일정 사이트입니다. 날짜·달 뜨는 시각은 한국천문연구원 공공데이터(${esc(DB.fetchedAt)} 조회), 집계 기준일 ${YMD(TODAY)}.</p></div>

<h2 class="sec">🧭 우리 지역 대보름 — 달 뜨는 시각과 행사</h2>
<p style="color:#6b7280;font-size:.94rem">지역을 고르면 그 지역 기준 도시의 달 뜨는 시각과, 그 지역에서 열리는 대보름 행사만 보여 줍니다.</p>
<div class="wlpick"><select id="dbSido">${sidoOpts.map(s => `<option${s === '서울' ? ' selected' : ''}>${s}</option>`).join('')}</select>
<label style="font-size:.9rem"><input type="checkbox" id="dbDal"> 달집태우기 있는 곳만</label></div>
<div id="dbOut" class="wlout"></div>
<script>(function(){var D=${JSON.stringify(toolData)};
function h(t){var a=+t.slice(0,2),m=+t.slice(2,4);return (a>=12?'오후 '+(a>12?a-12:a):'오전 '+a)+'시 '+m+'분'}
var L={conf:'확정',reg:'올해 등록',est:'예상',boreum:'예상(지난해 대보름 당일 개최)',prev:'지난해 기준'};
function run(){var s=document.getElementById('dbSido').value,j=document.getElementById('dbDal').checked;var cn=D.map[s];var c=D.c.filter(function(x){return x[0]===cn})[0];
var ev=D.e.filter(function(x){return x.r===s&&(!j||x.j)});var all=D.e.filter(function(x){return !j||x.j});
var o=c?'<p>🌕 '+s+'(기준 도시 '+cn+') — 달 뜨는 시각 <b>'+h(c[1])+'</b> · 해 지는 시각 '+h(c[2])+'</p>':'';
o+=ev.length?'<ul>'+ev.map(function(x){return '<li>'+(x.j?'🔥 ':'🌕 ')+(x.u?'<a href="'+x.u+'">'+x.n+'</a>':x.n)+' <span>'+x.g+' · '+x.d+' ('+L[x.st]+')</span></li>'}).join('')+'</ul>':'<p class="note">'+s+'에는 공공데이터에 올라온 대보름 행사가 아직 없습니다. 다른 지역 '+all.length+'곳은 아래 표에 있습니다.</p>';
document.getElementById('dbOut').innerHTML=o}
['dbSido','dbDal'].forEach(function(i){document.getElementById(i).addEventListener('change',run)});run()})();</script>

<h2 class="sec">🌕 ${MDs(D)} 지역별 달 뜨는 시각</h2>
${cityTbl}
<p class="note">출처: 한국천문연구원 출몰시각 정보. 기준 도시의 해수면 기준 값이라 산 위·높은 곳에서는 조금 일찍 보이고, 동쪽 하늘에 산이나 건물이 있으면 그만큼 늦게 보입니다.</p>

<h2 class="sec">🔥 전국 정월대보름 행사 ${items.length}곳</h2>
${evTbl}
<p class="note">프로그램은 주최 측이 공공데이터(행정안전부 전국문화축제표준데이터·한국관광공사·부산시)에 올린 소개를 옮긴 것입니다. 올해 프로그램은 달라질 수 있습니다.</p>

<h2 class="sec">날짜 표시 읽는 법</h2>
<ul style="line-height:1.9;font-size:.95rem;padding-left:20px">
<li>${badge('reg')} 공공데이터에 올해 날짜로 올라온 일정 (주최 측 확정 전일 수 있음)</li>
<li>${badge('boreum')} 지난해 대보름 당일(${PREV ? YMD(PREV) : '-'})에 열린 행사 — 올해 대보름(${YMD(D)}) 전후로 예상</li>
<li>${badge('prev')} 대보름 당일이 아닌 날 열린 행사 — 지난해 날짜를 1년 뒤로 옮겨 적은 것</li>
</ul>

<h2 class="sec">같이 보면 좋은 것</h2>
<div class="frel2"><a href="/2027-02/">📅 2월 축제 일정</a><a href="/2027-01/">📅 1월 축제 일정</a><a href="/holiday/">🧧 연휴 가볼만한 곳</a><a href="/winter/">❄️ 겨울 축제 총정리</a><a href="/winter/sunrise/">🌅 새해 해맞이·해넘이</a><a href="/jangteo/">🏮 전국 오일장(부럼·나물 장보기)</a></div>

<h2 class="sec">자주 묻는 것</h2>
${faq.map(([q, a]) => `<p style="line-height:1.8"><b>${esc(q)}</b><br>${esc(a)}</p>`).join('')}

<p class="note" style="margin-top:20px">데이터 출처: 한국천문연구원 특일정보·출몰시각 정보(공공데이터포털), 행정안전부 전국문화축제표준데이터, 한국관광공사 TourAPI, 부산광역시 축제 정보. 행사는 날씨(강풍·건조)와 주최 측 사정으로 바뀌거나 취소될 수 있으니 방문 전 공지를 확인하세요.</p>
</div></main>
<style>.ansbox{background:#ecfdf8;border:1.5px solid #bfe9df;border-radius:14px;padding:14px 18px;margin:6px 0 14px;color:#1f2937;line-height:1.7}.ansbox b{color:#0a6c63}
.wltbl{width:100%;border-collapse:collapse;background:#fff;font-size:.92rem;margin:8px 0 4px}.wltbl th,.wltbl td{padding:8px 10px;border-bottom:1px solid #eef5f3;text-align:left;vertical-align:top}.wltbl th{background:#e2f5f2;color:#0a6c63;white-space:nowrap}.wltbl small{color:#6b7280}
.wlpick{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.wlpick select{padding:8px 10px;border:1.5px solid #dcefeb;border-radius:10px;font-size:.95rem}
.wlout{background:#f8fbfa;border:1px solid #e5f1ee;border-radius:12px;padding:10px 16px;margin:6px 0 12px}.wlout li{margin:5px 0}.wlout li span{color:#6b7280;font-size:.88rem}.wlout a{color:#0a6c63;font-weight:700}
.frel2{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.frel2 a{background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;font-size:.88rem;padding:9px 15px;border-radius:999px;text-decoration:none}</style>`;

  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const desc = `${Y} 정월대보름은 ${MDs(D)} ${wd(D)}요일(음력 1월 15일). 서울 달 뜨는 시각 ${hm(seoul && seoul.moonrise)} 등 지역별 월출 시각(한국천문연구원)과 달집태우기 등 전국 대보름 행사 ${items.length}곳의 날짜·장소를 정리했습니다.`;
  writePage('winter/daeboreum', layout(`${Y} 정월대보름 언제? ${md(D)}(${wd(D)}) 달 뜨는 시각·대보름 행사 ${items.length}곳 | ${SITE_NAME}`, desc, '/winter/daeboreum/', content,
    { jsonld: `<script type="application/ld+json">${JSON.stringify(faqLd)}</script>`, ogImage: '/img/cat2-snow-b.webp' }));
  console.log('✓ /winter/daeboreum/ —', D, '행사', items.length, '· 등록', fixed.length, '· 달집', dalji.length, '· 도시', C.length);
  return ['/winter/daeboreum/'];
}
module.exports = { build };
