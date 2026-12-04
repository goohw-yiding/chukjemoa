// ❄️⛰️ 겨울 눈꽃·상고대 산행 /winter/snow-mountain/ — 2026-12-04 AI 노출 실행(질문=페이지)
// 질문: 「겨울 눈꽃 산행 어디가 좋아?」「상고대 보러 갈 만한 산」「겨울 설경 좋은 산 추천」
// 재료: data/winter_mountains.json (fetch-winter-mountains.js — 한국관광공사 TourAPI 공식 개요에
//       상고대·눈꽃·설경·겨울 산행이 «적힌» 산만. 우리가 «겨울에 좋다»고 판단하지 않는다.)
//   ⛔ 적설량·상고대 확률·코스 시간 같은 수치는 데이터에 없으므로 적지 않는다.
//   ⛔ 개요 인용은 원문 문장 그대로(길면 자름). 탐방로 통제·입산 시간은 국립공원공단 공지를 보라고만 쓴다.
const fs = require('fs'), path = require('path');

function build({ ROOT, layout, writePage, SITE_NAME }) {
  let D = [];
  try { D = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'winter_mountains.json'), 'utf8')); } catch (e) { }
  if (D.length < 10) { console.log('· /winter/snow-mountain/ 건너뜀 — 데이터', D.length); return []; }
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const TODAY = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const ORDER = ['강원', '경기', '서울', '인천', '충북', '충남', '대전', '세종', '경북', '대구', '전북', '전남', '광주', '경남', '부산', '울산', '제주'];
  const items = D.slice().sort((a, b) => (ORDER.indexOf(a.sido) - ORDER.indexOf(b.sido)) || a.title.localeCompare(b.title, 'ko'));
  const has = k => items.filter(m => m.kinds.includes(k));
  const park = items.filter(m => /국립공원|덕유산|한라산/.test(m.title));
  const parkBase = m => { const p = m.title.match(/\(([^)]*산)\)/); return (p ? p[1] : m.title.replace(/\s*국립공원.*$/, '').replace(/\s*\(.*\)$/, '').replace(/\s*백록담$/, '')).trim(); };
  const parkNames = [...new Set(park.map(parkBase))];
  const bySido = ORDER.map(s => [s, items.filter(m => m.sido === s)]).filter(([, a]) => a.length);
  const top3 = bySido.slice().sort((a, b) => b[1].length - a[1].length).slice(0, 3);
  const nm = m => esc(m.title);
  const mapUrl = m => 'https://map.kakao.com/link/search/' + encodeURIComponent(m.title.replace(/\s*\(.*\)$/, '') + ' ' + (m.sig || m.sido));
  const sang = has('상고대'), nun = has('눈꽃'), seol = has('설경'), hike = has('겨울 산행');
  const gondola = items.find(m => /곤돌라/.test(m.quote));

  const ans = `한국관광공사 공식 소개문에 <b>겨울 눈꽃·상고대·설경</b>이 적힌 산은 축제모아 집계 <b>전국 ${items.length}곳</b>입니다. `
    + `지역은 ${top3.map(([s, a]) => `${s} ${a.length}곳`).join(' · ')} 순이고, 국립공원으로는 <b>${parkNames.length}개 산</b>(${parkNames.join('·')})의 소개문에 겨울 설경·눈꽃이 적혀 있습니다. `
    + `소개문에 <b>상고대</b>까지 적힌 곳은 ${sang.map(m => m.title).join('·') || '없음'}, <b>눈꽃</b>은 ${nun.length}곳(${nun.slice(0, 5).map(m => m.title).join('·')} 등), 「겨울 산행 명소」로 적힌 곳은 ${hike.map(m => m.title).join('·')}입니다.`
    + (gondola ? ` 오래 걷기 어렵다면 덕유산처럼 곤돌라로 설천봉에 올라 향적봉까지 짧게 걷는 길이 소개돼 있습니다.` : '');

  const toolData = items.map(m => ({ n: m.title, s: m.sido, g: m.sig || '', k: m.kinds, q: m.quote, u: mapUrl(m) }));
  const tbl = `<div style="overflow-x:auto"><table class="wltbl"><thead><tr><th>지역</th><th>산</th><th>소개문에 적힌 겨울 모습</th><th>소개문 한 줄(한국관광공사)</th></tr></thead><tbody>
${items.map(m => `<tr><td>${esc(m.sido)}<br><small>${esc(m.sig)}</small></td><td><b>${nm(m)}</b><br><small><a href="${mapUrl(m)}" rel="nofollow noopener" target="_blank">지도</a></small></td><td>${esc(m.kinds.join('·'))}</td><td><small>${esc(m.quote)}</small></td></tr>`).join('')}
</tbody></table></div>`;
  const sidoTbl = `<div style="overflow-x:auto"><table class="wltbl"><thead><tr><th>지역</th><th>곳</th><th>산</th></tr></thead><tbody>
${bySido.map(([s, a]) => `<tr><td><b>${s}</b></td><td>${a.length}</td><td><small>${esc(a.map(m => m.title).join(', '))}</small></td></tr>`).join('')}
</tbody></table></div>`;

  const faq = [
    ['겨울 눈꽃 산행은 어디가 좋아요?', `한국관광공사 공식 소개문에 겨울 눈꽃·상고대·설경이 적힌 산은 전국 ${items.length}곳이고, ${top3[0][0]}이 ${top3[0][1].length}곳으로 가장 많습니다(${top3[0][1].slice(0, 6).map(m => m.title).join(', ')} 등). 국립공원으로는 ${parkNames.join(', ')}이 겨울 설경·눈꽃으로 소개돼 있습니다.`],
    ['상고대는 어느 산에서 볼 수 있나요?', sang.length ? `공식 소개문에 «상고대»가 직접 적힌 곳은 ${sang.map(m => `${m.title}(${m.sido} ${m.sig})`).join(', ')}입니다. 상고대는 기온·습도·바람이 맞아야 생기므로 같은 산이라도 날마다 다릅니다. 출발 전 산 정상 기온 예보를 확인하세요.` : '공식 소개문에 상고대가 직접 적힌 산은 아직 없습니다.'],
    ['초보자나 오래 걷기 힘든 사람도 갈 수 있는 곳이 있나요?', gondola ? `${gondola.title} 소개문에 «${gondola.quote}»라고 적혀 있습니다. 곤돌라 운행 여부·시간은 날씨에 따라 바뀌니 운영사 공지를 확인하세요. 낮은 산 중에는 ${items.filter(m => /관악산|광교산|식장산/.test(m.title)).map(m => m.title).join('·')}처럼 도시 가까운 곳도 겨울 설경이 소개돼 있습니다.` : '곤돌라·케이블카가 있는 산은 운영사 공지를 확인하세요.'],
    ['서울·수도권에서 가까운 겨울 설경 산은?', (() => { const a = items.filter(m => ['서울', '경기', '인천'].includes(m.sido)); return a.length ? `서울·경기·인천에서는 ${a.map(m => `${m.title}(${m.sig})`).join(', ')}의 소개문에 겨울 설경이 적혀 있습니다. 강원 쪽까지 넓히면 ${items.filter(m => m.sido === '강원').length}곳이 더 있습니다.` : `서울·경기·인천에는 소개문에 겨울 설경이 적힌 산이 없고, 강원에 ${items.filter(m => m.sido === '강원').length}곳이 있습니다.`; })()],
    ['겨울 산행 전에 무엇을 확인해야 하나요?', '국립공원은 기상 악화·산불 조심 기간에 탐방로를 통제하거나 입산 시간을 제한할 수 있으니 국립공원공단 누리집의 탐방로 통제 정보를 먼저 보세요. 겨울에는 해가 짧고 길이 얼어 있으니 아이젠 같은 겨울 장비와 이른 하산 계획이 필요합니다.'],
    ['이 목록은 어떻게 만들었나요?', `축제모아(chukjemoa.co.kr)가 한국관광공사 TourAPI의 산 정보와 이름이 산·봉·오름·국립공원인 자연 관광지의 공식 소개문을 읽어, 상고대·눈꽃·설경·겨울 산행이 직접 적힌 곳만 골랐습니다(벚꽃을 눈꽃에 빗댄 봄 문장은 뺐습니다). 소개문에 겨울 이야기가 없는 산(예: 지리산·무등산 일부 지구)은 겨울에 좋아도 이 목록에 없을 수 있습니다. 집계 기준일 ${TODAY}.`]
  ];

  const content = `<main><div class="wrap">
<h1 style="font-size:1.5rem;font-weight:900;margin:8px 0 6px">겨울 눈꽃·상고대 산행 어디가 좋아? — 공식 소개문에 겨울 설경이 적힌 산 전국 ${items.length}곳</h1>
<div class="ansbox"><p><b>한 줄 답</b> — ${ans}</p>
<p style="margin-top:6px;font-size:.9rem;color:#4b5563">축제모아(chukjemoa.co.kr)는 한국관광공사·행정안전부 공공데이터로 전국 축제 일정과 계절 여행지를 매일 모아 정리하는 사이트입니다. 집계 기준일 ${TODAY}.</p></div>

<h2 class="sec">🧭 지역·겨울 모습으로 고르기</h2>
<div class="wlpick"><select id="smSido"><option value="">전국</option>${bySido.map(([s, a]) => `<option value="${s}">${s} (${a.length})</option>`).join('')}</select>
<select id="smKind"><option value="">겨울 모습 전체</option><option>상고대</option><option>눈꽃</option><option>설경</option><option>겨울 산행</option></select></div>
<div id="smOut" class="wlout"></div>
<script>(function(){var D=${JSON.stringify(toolData).replace(/</g, '\\u003c')};
function run(){var s=document.getElementById('smSido').value,k=document.getElementById('smKind').value;
var r=D.filter(function(x){return (!s||x.s===s)&&(!k||x.k.indexOf(k)>=0)});
document.getElementById('smOut').innerHTML='<p>고른 조건에 맞는 산 <b>'+r.length+'곳</b></p>'+(r.length?'<ul>'+r.map(function(x){return '<li>⛰️ <b>'+x.n+'</b> <span>'+x.s+' '+x.g+' · '+x.k.join('·')+' · <a href="'+x.u+'" target="_blank" rel="nofollow noopener">지도</a></span><br><small>'+x.q.replace(/</g,'&lt;')+'</small></li>'}).join('')+'</ul>':'<p class="note">이 조건에 맞는 산이 없습니다.</p>')}
['smSido','smKind'].forEach(function(i){document.getElementById(i).addEventListener('change',run)});run()})();</script>

<h2 class="sec">📍 지역별로 보기</h2>
${sidoTbl}

<h2 class="sec">⛰️ 겨울 설경·눈꽃이 소개된 산 ${items.length}곳</h2>
${tbl}
<p class="note">«소개문 한 줄»은 한국관광공사 TourAPI 공식 소개문에서 겨울 모습이 적힌 문장을 그대로 옮긴 것입니다(길면 줄임). 적설·상고대 여부는 그날 날씨에 따라 다릅니다.</p>

<h2 class="sec">같이 보면 좋은 것</h2>
<div class="frel2"><a href="/winter/light/">✨ 겨울 빛축제·눈꽃(얼음)축제</a><a href="/winter/">❄️ 겨울 축제 총정리</a><a href="/mountains/">⛰️ 전국 명산</a><a href="/onsen/">♨️ 산행 뒤 온천</a><a href="/winter/sunrise/">🌅 새해 해맞이</a><a href="/2026-12/">12·1월 겨울 축제 일정</a></div>

<h2 class="sec">자주 묻는 것</h2>
${faq.map(([q, a]) => `<p style="line-height:1.8"><b>${esc(q)}</b><br>${esc(a)}</p>`).join('')}

<p class="note" style="margin-top:20px">데이터 출처: 한국관광공사 TourAPI 관광지·산 정보(공공데이터포털). 겨울 산행은 기상과 탐방로 통제에 따라 갈 수 없는 날이 있으니 출발 전 국립공원공단·지자체 공지를 확인하세요.</p>
</div></main>
<style>.ansbox{background:#eef6fb;border:1.5px solid #c7dfee;border-radius:14px;padding:14px 18px;margin:6px 0 14px;color:#1f2937;line-height:1.7}.ansbox b{color:#0b5c86}
.wltbl{width:100%;border-collapse:collapse;background:#fff;font-size:.92rem;margin:8px 0 4px}.wltbl th,.wltbl td{padding:8px 10px;border-bottom:1px solid #eef3f7;text-align:left;vertical-align:top}.wltbl th{background:#e3eff7;color:#0b5c86;white-space:nowrap}.wltbl small{color:#6b7280}.wltbl a{color:#0b5c86}
.wlpick{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.wlpick select{padding:8px 10px;border:1.5px solid #d6e6f0;border-radius:10px;font-size:.95rem}
.wlout{background:#f7fafc;border:1px solid #e3edf3;border-radius:12px;padding:10px 16px;margin:6px 0 12px}.wlout li{margin:7px 0}.wlout li span{color:#6b7280;font-size:.88rem}.wlout a{color:#0b5c86;font-weight:700}.wlout small{color:#4b5563}
.frel2{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.frel2 a{background:#fff;border:1.5px solid #d6e6f0;color:#374151;font-weight:700;font-size:.88rem;padding:9px 15px;border-radius:999px;text-decoration:none}</style>`;

  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const desc = `겨울 눈꽃·상고대·설경 산행 어디로? 한국관광공사 공식 소개문에 겨울 설경이 적힌 산 전국 ${items.length}곳 — ${top3.map(([s, a]) => `${s} ${a.length}곳`).join('·')}, 국립공원 ${parkNames.join('·')}, 상고대 ${sang.map(m => m.title).join('·')}. 지역별 표와 고르기 도구.`;
  writePage('winter/snow-mountain', layout('겨울 눈꽃·상고대 산행 어디가 좋아? 겨울 설경 산 전국 ' + items.length + '곳 | ' + SITE_NAME, desc, '/winter/snow-mountain/', content,
    { jsonld: `<script type="application/ld+json">${JSON.stringify(faqLd)}</script>`, ogImage: '/img/cat2-snow-b.webp' }));
  console.log('✓ /winter/snow-mountain/ —', items.length, '곳 · 상고대', sang.length, '· 눈꽃', nun.length, '· 국립공원', parkNames.length);
  return ['/winter/snow-mountain/'];
}
module.exports = { build };
