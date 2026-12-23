// ✨ /en/winter/light/ — English «question = page» for winter light festivals (2026-12-23, AI 노출 실행)
// 근거: 축제모아 운영판 할 일 00000 — 영어 «겨울 빛축제» 질문 ChatGPT 0/33·인용 0(4주), 답할 영어 페이지가 없었다.
// 데이터는 한국어 /winter/light/ 와 «같은 items»(winter-light.js 가 넘겨줌) — 숫자를 따로 만들지 않는다.
// 영어 이름: 관광공사 영문 API(festivals_en.json)에 intl-bridge 로 이어진 것만 공식 영문명, 나머지는
//   «Light festival in 〇〇» 같은 설명 + 한국어 원제(지도앱에 붙여 넣는 용도). ⛔ 요금·운영시간·인파는 데이터에 없으니 쓰지 않는다.
const fs = require('fs'), path = require('path');
const { romanizeRegion } = require('./romanize');

const SIDO_EN = { 서울: 'Seoul', 부산: 'Busan', 대구: 'Daegu', 인천: 'Incheon', 광주: 'Gwangju', 대전: 'Daejeon', 울산: 'Ulsan', 세종: 'Sejong', 경기: 'Gyeonggi', 강원: 'Gangwon', 충북: 'Chungbuk', 충남: 'Chungnam', 전북: 'Jeonbuk', 전남: 'Jeonnam', 경북: 'Gyeongbuk', 경남: 'Gyeongnam', 제주: 'Jeju', 충청: 'Chungcheong', 전라: 'Jeolla', 경상: 'Gyeongsang' };
const sidoKey = s => { s = String(s || ''); if (/^충청북/.test(s)) return '충북'; if (/^충청남/.test(s)) return '충남'; if (/^전라북|^전북/.test(s)) return '전북'; if (/^전라남/.test(s)) return '전남'; if (/^경상북/.test(s)) return '경북'; if (/^경상남/.test(s)) return '경남'; return s.slice(0, 2); };
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MD = d => MN[+d.slice(4, 6) - 1] + ' ' + (+d.slice(6, 8));
const MDY = d => MD(d) + ', ' + d.slice(0, 4);
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ymd = dt => dt.toISOString().slice(0, 10).replace(/-/g, '');

function build({ ROOT, layout, writePage, items, TODAY }) {
  const load = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')); } catch (e) { return null; } };
  const bridge = (load('festival_bridge.json') || {}).links || {};
  const enList = load('festivals_en.json') || [], enSlug = load('en_festival_slugs.json') || {};
  const enById = new Map(enList.map(x => [String(x.id), x]));
  const koApiToEn = new Map();
  Object.entries(bridge.en || {}).forEach(([enId, v]) => { if (v && v.apiId) koApiToEn.set(String(v.apiId), enId); });

  const L = items.map(g => {
    const enId = g.ids.map(i => koApiToEn.get(String(i))).find(Boolean);
    const en = enId ? enById.get(enId) : null;
    const slug = enId ? enSlug[enId] : '';
    const enUrl = slug && fs.existsSync(path.join(ROOT, 'en', 'festival', slug, 'index.html')) ? '/en/festival/' + slug + '/' : '';
    const prov = SIDO_EN[sidoKey(g.sido)] || '';
    let city = ''; try { city = g.sig ? romanizeRegion(g.sig) : ''; } catch (e) { }
    const where = [city, prov].filter(Boolean).join(', ');
    const what = g.kind === 'ice' ? 'Ice & snow festival' : 'Light festival';
    const title = en && en.title ? en.title : `${what} in ${city ? (/-gu$/.test(city) && prov ? city + ', ' + prov : city.replace(/-(si|gun)$/, '')) : prov}`;
    return { ...g, title, official: !!(en && en.title), enUrl, where, prov };
  });
  const light = L.filter(g => g.kind === 'light'), ice = L.filter(g => g.kind === 'ice');
  if (light.length < 5) { console.log('· /en/winter/light/ 건너뜀 — 빛축제', light.length); return []; }
  const fixed = L.filter(g => g.st === 'conf' || g.st === 'reg');
  const median = arr => { const a = arr.slice().sort(); return a.length ? a[Math.floor((a.length - 1) / 2)] : ''; };
  const lightMed = median(light.map(g => g.win.s));
  const lightLongest = light.slice().sort((a, b) => b.win.e.localeCompare(a.win.e))[0];
  const on = (g, a, b) => g.win.s <= b && g.win.e >= a;
  const xmas = light.filter(g => on(g, '20261224', '20261225'));
  const capital = light.filter(g => /^(Seoul|Gyeonggi|Incheon)$/.test(g.prov));
  const seoul = light.filter(g => g.prov === 'Seoul');
  const byProv = {}; light.forEach(g => { if (g.prov) byProv[g.prov] = (byProv[g.prov] || 0) + 1; });
  const topProv = Object.entries(byProv).sort((a, b) => b[1] - a[1]).slice(0, 3);

  // 주말별(오늘 이후 토요일 ~ 2월 말)
  const weekends = [];
  { const t = new Date(Date.UTC(+TODAY.slice(0, 4), +TODAY.slice(4, 6) - 1, +TODAY.slice(6, 8)));
    while (t.getUTCDay() !== 6) t.setUTCDate(t.getUTCDate() + 1);
    for (; ymd(t) <= '20270228'; t.setUTCDate(t.getUTCDate() + 7)) {
      const sat = ymd(t), sunD = new Date(t); sunD.setUTCDate(sunD.getUTCDate() + 1); const sun = ymd(sunD);
      const open = light.filter(g => on(g, sat, sun));
      weekends.push({ sat, sun, open });
    } }
  const best = weekends.slice().sort((a, b) => b.open.length - a.open.length)[0];

  const ST = { conf: ['confirmed', '#0a6c63', '#e2f5f2'], reg: ['registered', '#1d4ed8', '#e8efff'], est: ['expected', '#92400e', '#fff4e0'], prev: ['last year\'s dates', '#6b7280', '#f3f4f6'] };
  const badge = st => `<span class="wlb" style="color:${ST[st][1]};background:${ST[st][2]}">${ST[st][0]}</span>`;
  const nm = g => `${g.enUrl ? `<a href="${g.enUrl}">${esc(g.title)}</a>` : `<b>${esc(g.title)}</b>`}<br><small class="ko" lang="ko">${esc(g.name)}</small>`;
  const when = g => `${g.win.approx ? '≈ ' : ''}${MD(g.win.s)} – ${MDY(g.win.e)}`;
  const table = list => `<div style="overflow-x:auto"><table class="wltbl"><thead><tr><th>Festival</th><th>Where</th><th>Dates (2026–27)</th><th>Status</th><th>Name to paste into a map app</th></tr></thead><tbody>
${list.map(g => `<tr><td>${nm(g)}</td><td>${esc(g.where)}</td><td>${when(g)}</td><td>${badge(g.st)}</td><td lang="ko">${esc(g.name)}</td></tr>`).join('\n')}
</tbody></table></div>`;
  const label = g => g.official ? g.title : `${g.title} (${g.name})`;
  const names = (list, k) => list.slice(0, k).map(label).join('; ');

  const ans = `This winter <b>${light.length} light and lantern festivals</b> are listed across Korea — <b>${light.filter(g => g.st === 'conf' || g.st === 'reg').length}</b> with 2026–27 dates already confirmed or registered in public data, the rest expected from last year's dates. The median switch-on date is <b>${MD(lightMed)}</b>, and most stay lit every evening into January${lightLongest ? ` (the longest runs to ${MD(lightLongest.win.e)})` : ''}. ${seoul.length ? `In Seoul there are <b>${seoul.length}</b>; ` : ''}${capital.length} are in the Seoul–Gyeonggi–Incheon area${topProv.length ? `, and the most are in ${topProv.map(([p, c]) => `${p} (${c})`).join(', ')}` : ''}.`;

  const faq = [
    ['When do Korea\'s winter light festivals start?', `Across the ${light.length} light festivals we track, the median start date is ${MD(lightMed)}. Some switch on as early as October or November, but most light up between late November and mid-December and run every evening into January${lightLongest ? ` — ${label(lightLongest)} runs until ${MDY(lightLongest.win.e)}` : ''}.`],
    ['Which winter light festivals are in or near Seoul?', capital.length ? `In the Seoul, Gyeonggi and Incheon area there are ${capital.length}: ${names(capital, 10)}${capital.length > 10 ? ', and more' : ''}. The table above shows dates and the Korean name of each.` : 'None are listed in the Seoul area yet.'],
    ['Which light festivals are open on Christmas (Dec 24–25)?', xmas.length ? `Based on this winter's dates (or last year's where none are announced yet), ${xmas.length} are open on Dec 24–25: ${names(xmas, 10)}${xmas.length > 10 ? ', and more' : ''}. Use the date picker above to check any other day.` : 'None of the listed festivals cover Dec 24–25.'],
    ['Which weekend has the most light festivals open?', best ? `Weekend of ${MD(best.sat)}–${MD(best.sun)}: ${best.open.length} of ${light.length} are open (counting expected dates). See the weekend table above for every weekend through February.` : 'See the weekend table above.'],
    ['Are Korea\'s winter light festivals free?', 'Our data does not include admission fees for most of these events, so we do not list prices — please check each festival\'s official page before you go.'],
    ['How do I find the venue?', 'Copy the Korean name from the last column into a Korean map app (Naver Map or KakaoMap) — Korean names give the most reliable search results there. Dates marked "expected" or "last year\'s dates" are not yet announced for this winter, so confirm with the organizer before travelling.']
  ];

  const toolData = L.map(g => ({ n: g.title, k: g.kind, r: g.where, s: g.win.s, e: g.win.e, a: g.win.approx ? 1 : 0, st: g.st, u: g.enUrl }));
  const calLinks = ['2026-12', '2027-01', '2027-02'].filter(m => fs.existsSync(path.join(ROOT, 'en', 'calendar', m, 'index.html')))
    .map(m => `<a href="/en/calendar/${m}/">${MN[+m.slice(5) - 1]} ${m.slice(0, 4)} festival calendar</a>`).join('');

  const content = `<main><div class="wrap">
<p style="font-size:.85rem;color:#9aa3af;margin:8px 0"><a href="/en/" style="color:#0c7d72">Home</a> › <a href="/en/festival/" style="color:#0c7d72">Festivals</a> › Winter light festivals</p>
<h1 style="font-size:1.5rem;font-weight:900;margin:8px 0 6px">Winter light festivals in Korea 2026–27: dates, where to go and what's on now</h1>
<div class="ansbox"><p><b>Short answer</b> — ${ans}</p>
<p style="margin-top:6px;font-size:.9rem;color:#4b5563">Chukjemoa (chukjemoa.co.kr) is a Korean festival calendar built from Korea Tourism Organization open data, updated daily. Counts as of ${MDY(TODAY)}.</p></div>

<h2 class="sec">🗓 Pick a date — what's lit that evening?</h2>
<p style="color:#6b7280;font-size:.94rem">Choose a date to see only the festivals open that day. "≈" means this winter's dates are not announced yet, so last year's period is used.</p>
<div class="wlpick"><input type="date" id="wlDate" value="2026-12-24" min="2026-11-01" max="2027-03-01">
<button data-d="2026-12-24">Christmas Eve</button><button data-d="2026-12-31">New Year's Eve</button><button data-d="2027-01-16">Mid-January</button><button data-d="2027-02-06">Early February</button>
<select id="wlKind"><option value="light">Light festivals</option><option value="">Light + ice &amp; snow</option><option value="ice">Ice &amp; snow only</option></select></div>
<div id="wlOut" class="wlout"></div>
<script>(function(){var D=${JSON.stringify(toolData).replace(/</g, '\\u003c')};var L={conf:'confirmed',reg:'registered',est:'expected',prev:"last year's dates"};var M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function f(d){return M[+d.slice(4,6)-1]+' '+(+d.slice(6,8))}
function h(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')}
function run(){var v=document.getElementById('wlDate').value.replace(/-/g,''),k=document.getElementById('wlKind').value;if(!v)return;
var r=D.filter(function(x){return x.s<=v&&x.e>=v&&(!k||x.k===k)});
document.getElementById('wlOut').innerHTML='<p><b>'+f(v)+'</b>: <b>'+r.length+'</b> open</p>'+(r.length?'<ul>'+r.map(function(x){return '<li>'+(x.k==='ice'?'🧊 ':'✨ ')+(x.u?'<a href="'+x.u+'">'+h(x.n)+'</a>':h(x.n))+' <span>'+h(x.r)+' · '+(x.a?'≈ ':'')+f(x.s)+' – '+f(x.e)+' ('+L[x.st]+')</span></li>'}).join('')+'</ul>':'<p class="note">Nothing listed for this date.</p>')}
document.getElementById('wlDate').addEventListener('change',run);document.getElementById('wlKind').addEventListener('change',run);
[].forEach.call(document.querySelectorAll('.wlpick button'),function(b){b.addEventListener('click',function(){document.getElementById('wlDate').value=b.getAttribute('data-d');run()})});run()})();</script>

<h2 class="sec">✨ All ${light.length} winter light festivals — by start date</h2>
${table(light)}

<h2 class="sec">📅 Weekend by weekend (through February)</h2>
<div style="overflow-x:auto"><table class="wltbl"><thead><tr><th>Weekend</th><th>Light festivals open</th><th>Which ones</th></tr></thead><tbody>
${weekends.map(w => `<tr><td style="white-space:nowrap">${MD(w.sat)}–${MD(w.sun)}</td><td><b>${w.open.length}</b></td><td>${esc(w.open.slice(0, 6).map(label).join('; '))}${w.open.length > 6 ? ' …' : ''}</td></tr>`).join('\n')}
</tbody></table></div>

${ice.length ? `<h2 class="sec">🧊 Ice &amp; snow festivals (${ice.length}) — mostly January</h2>
<p style="color:#6b7280;font-size:.94rem">These need rivers and reservoirs to freeze, so openings can be delayed in a mild winter. Check the organizer's notice before you go.</p>
${table(ice)}` : ''}

<h2 class="sec">How to read the status</h2>
<ul style="line-height:1.9;font-size:.95rem;padding-left:20px">
<li>${badge('conf')} dates confirmed by the organizer</li>
<li>${badge('reg')} this winter's dates registered in Korea Tourism Organization / Ministry of the Interior and Safety open data (may still change)</li>
<li>${badge('est')} expected from the festival's usual timing</li>
<li>${badge('prev')} no 2026–27 dates yet — last winter's actual period shown, marked "≈"</li>
</ul>

<h2 class="sec">Frequently asked questions</h2>
${faq.map(([q, a]) => `<p style="line-height:1.8"><b>${esc(q)}</b><br>${esc(a)}</p>`).join('\n')}

<h2 class="sec">See also</h2>
<div class="frel2"><a href="/en/festival/">All Korean festivals (English)</a>${calLinks}<a href="/en/seoul/">Seoul guide</a><a href="/winter/light/" lang="ko" hreflang="ko">한국어: 겨울 빛축제·눈꽃축제</a></div>

<p class="note" style="margin-top:20px">Sources: Korea Tourism Organization TourAPI (Korean and English services), Ministry of the Interior and Safety national cultural festival standard data, and Chukjemoa's own festival list — the same data as our Korean page. English names are shown where the Korea Tourism Organization's English service lists the festival; otherwise a short description is given with the Korean name. Dates can change with weather and organizers' decisions — confirm on the official channel before you travel.</p>
</div></main>
<style>.ansbox{background:#ecfdf8;border:1.5px solid #bfe9df;border-radius:14px;padding:14px 18px;margin:6px 0 14px;color:#1f2937;line-height:1.7}.ansbox b{color:#0a6c63}
.sec{font-size:1.15rem;font-weight:900;margin:24px 0 8px}
.wltbl{width:100%;border-collapse:collapse;background:#fff;font-size:.92rem;margin:8px 0 4px}.wltbl th,.wltbl td{padding:8px 10px;border-bottom:1px solid #eef5f3;text-align:left;vertical-align:top}.wltbl th{background:#e2f5f2;color:#0a6c63;white-space:nowrap}.wltbl small.ko{color:#9aa3af}.wltbl a{color:#0a6c63;font-weight:700}
.wlb{display:inline-block;font-size:.76rem;font-weight:800;padding:2px 8px;border-radius:999px;white-space:nowrap}
.wlpick{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.wlpick input,.wlpick select{padding:8px 10px;border:1.5px solid #dcefeb;border-radius:10px;font-size:.95rem}.wlpick button{background:#fff;border:1.5px solid #dcefeb;border-radius:999px;padding:7px 13px;font-weight:700;font-size:.86rem;cursor:pointer}
.wlout{background:#f8fbfa;border:1px solid #e5f1ee;border-radius:12px;padding:10px 16px;margin:6px 0 12px}.wlout li{margin:5px 0}.wlout li span{color:#6b7280;font-size:.88rem}.wlout a{color:#0a6c63;font-weight:700}
.frel2{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.frel2 a{background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;font-size:.88rem;padding:9px 15px;border-radius:999px;text-decoration:none}</style>`;

  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: 'en', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const desc = `${light.length} winter light festivals in Korea for 2026–27 — median switch-on ${MD(lightMed)}, ${capital.length} near Seoul, ${xmas.length} open at Christmas. Dates with confirmed/expected status, weekend table and a date picker. Updated daily from Korea Tourism Organization data.`;
  const alternates = [{ hreflang: 'ko', href: '/winter/light/' }, { hreflang: 'en', href: '/en/winter/light/' }, { hreflang: 'x-default', href: '/winter/light/' }];
  writePage('en/winter/light', layout(`Winter Light Festivals in Korea 2026–27: Dates & Where to Go (${light.length} listed) | Chukjemoa`, desc, '/en/winter/light/', content,
    { lang: 'en', alternates, jsonld: `<script type="application/ld+json">${JSON.stringify(faqLd)}</script>`, ogImage: '/img/cat2-snow-b.webp' }));
  console.log('✓ /en/winter/light/ — light', light.length, '· ice', ice.length, '· official EN names', L.filter(g => g.official).length, '· EN pages linked', L.filter(g => g.enUrl).length);
  return ['/en/winter/light/'];
}
module.exports = { build };
