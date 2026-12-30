// ❄️ 겨울 축제 랜딩 /winter/
// 만든 이유(2026-08-18 전체 점검): 서치콘솔에서 「겨울 축제 2026」이 이미 2.9위에 노출되는데
// 클릭이 0이었다. 순위 문제가 아니라 «도착할 페이지가 없어» 엉뚱한 페이지가 잡히고 있었다.
// 그리고 TourAPI 915건 중 709건(77%)이 이미 끝났고 앞으로 180일 안에 열리는 건 206건뿐이다 —
// 90일 뒤부터는 3건밖에 안 늘어난다. 즉 11월 중순 이후 축제 재고가 사실상 0이다.
// ⚠️ 그래서 이 페이지는 «올겨울 확정 일정»인 척하지 않는다. 공공데이터에 아직 안 올라왔다는 사실을
//    먼저 밝히고, 예년 겨울에 실제로 열린 축제를 시기별로 정리해 «언제쯤 어디서»를 답한다.
const fs = require('fs'), path = require('path');

function build({ ROOT, layout, writePage, SITE_NAME, buyBox }) {
  const load = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')); } catch (e) { return []; } };
  const api = load('festivals_api.json');
  const cur = load('festivals.json');
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const n = s => String(s || '').replace(/-/g, '');
  const MD = s => (+n(s).slice(4, 6)) + '월 ' + (+n(s).slice(6, 8)) + '일';

  // ── 예년 겨울(12·1·2월 시작)에 실제로 열린 축제
  const winter = api.filter(f => ['12', '01', '02'].includes(n(f.start).slice(4, 6)) && f.x && f.y);
  const good = winter.filter(f => (f.ov || '').length >= 150);
  const byMonth = { 12: [], 1: [], 2: [] };
  good.forEach(f => byMonth[+n(f.start).slice(4, 6)].push(f));
  Object.values(byMonth).forEach(a => a.sort((x, y) => n(x.start).slice(6) - n(y.start).slice(6)));

  // ── 성격별 (제목으로 분류 — 억지로 나누지 않고 실제로 걸리는 것만)
  const KIND = [
    ['🎄 빛·등불·크리스마스', /빛|등불|불빛|일루미|크리스마스|루미나|산타/, '해가 일찍 지는 계절이라 «밤에 보는 축제»가 겨울에 가장 많습니다.'],
    ['🧊 얼음·눈', /얼음|빙어|송어|산천어|눈꽃|썰매|스키|빙/, '강이 얼어야 열리는 축제라 그해 날씨에 따라 개막이 밀리거나 앞당겨집니다.'],
    ['♨️ 온천', /온천|스파|족욕/, '축제가 없는 날에도 갈 수 있는 곳이라 겨울 일정의 기둥으로 쓰기 좋습니다.'],
    ['🌅 해돋이', /해돋이|일출|해맞이/, '1월 1일 하루에 몰려 있어 숙소·교통을 미리 잡아야 합니다.']
  ];

  const card = f => `<li style="margin:0 0 14px;padding:0 0 14px;border-bottom:1px solid #eef2f1">
<b style="font-size:1rem">${esc(f.title)}</b>
<div style="color:#6b7280;font-size:.9rem;margin:3px 0">${esc(f.sido || '')}${f.sigungu ? ' ' + esc(f.sigungu) : ''} · 예년 ${MD(f.start)}~${MD(f.end)}</div>
<div style="color:#374151;font-size:.94rem;line-height:1.75">${esc((f.ov || '').replace(/\s+/g, ' ').slice(0, 170))}…</div></li>`;

  const monthBlock = (m, title, note) => byMonth[m].length ? `
<h2 class="sec">${title} <span style="color:#9ca3af;font-weight:600;font-size:.9rem">— 예년 ${byMonth[m].length}곳</span></h2>
<p style="color:#6b7280;font-size:.94rem">${note}</p>
<ul style="list-style:none;padding:0;margin:12px 0 0">${byMonth[m].slice(0, 14).map(card).join('')}</ul>` : '';

  const kindBlock = KIND.map(([label, re, why]) => {
    const list = good.filter(f => re.test(f.title));
    if (list.length < 2) return '';
    return `<h3 style="margin:18px 0 6px;font-size:1.02rem;font-weight:800">${label} <span style="color:#9ca3af;font-weight:600">${list.length}곳</span></h3>
<p style="color:#6b7280;font-size:.93rem;margin-bottom:6px">${why}</p>
<p style="color:#374151;font-size:.95rem;line-height:1.9">${list.slice(0, 10).map(f => `<b>${esc(f.title)}</b>(${esc(f.sido || '')})`).join(' · ')}</p>`;
  }).filter(Boolean).join('');

  // ── 큐레이션 데이터의 겨울 항목 (예년 기준·변동 가능)
  const curW = cur.filter(f => [].concat(f.month || []).some(m => m === 12 || m === 1 || m === 2));
  const curBlock = curW.length ? `
<h2 class="sec">해마다 열리는 겨울 축제 ${curW.length}곳</h2>
<p style="color:#6b7280;font-size:.94rem">아래는 매년 비슷한 시기에 열려 온 축제입니다. <b>날짜는 예년 기준이라 해마다 며칠씩 달라집니다.</b></p>
<ul style="line-height:1.95;font-size:.96rem;padding-left:20px;margin-top:10px">
${curW.slice(0, 30).map(f => `<li><b>${esc(f.name)}</b> <span style="color:#9ca3af">${esc(f.region || '')}${f.city ? ' ' + esc(f.city) : ''}</span>${f.desc ? ' — ' + esc(f.desc) : ''}</li>`).join('')}
</ul>` : '';

  // ── 올겨울(2026-11 ~ 2027-02 시작)로 «이미 공공데이터에 올라온» 일정 (2026-10-04)
  //    예년 기준 목록만 있으면 지금 확정된 일정이 있어도 못 보여 준다. TourAPI + 행안부 문화축제표준데이터에서
  //    실제 2026~27 날짜가 붙은 것만 따로 싣는다. 확정 전이라 변동 가능 — 그 사실을 같이 적는다.
  const clturAll = load('cltur_fstvl.json');
  let pageById = new Map(), pageByTitle = new Map();
  try {
    JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'festival_pages.json'), 'utf8')).forEach(p => {
      pageById.set(String(p.id), p.slug); pageByTitle.set(String(p.title).replace(/\s/g, ''), p.slug);
    });
  } catch (e) { }
  const inWin = x => n(x.start) >= '20261101' && n(x.start) <= '20270228' && n(x.end) >= n(x.start);
  const seenT = new Set();
  const liveList = [];
  api.concat(clturAll).filter(inWin).sort((a, b) => n(a.start).localeCompare(n(b.start))).forEach(x => {
    const k = String(x.title || '').replace(/\s/g, '');
    if (!k || seenT.has(k)) return;
    seenT.add(k);
    liveList.push(x);
  });
  // 2026-12-30 AI 노출 실행(운영판 할 일 0-5): 이미 끝난 일정(개천절·11월 홍보행사 등)이 목록 맨 앞을 차지하던 것을 뺀다.
  //   집계(아래 winterNow)는 원래 end ≥ 오늘로 셌다 — 목록도 같은 기준으로 맞춘다. 날짜 순서·출처는 그대로.
  const todayK = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '');
  //   같은 김에 «축제입니다»라고 소개하는 목록에 전시·공연·박람회가 맨 앞에 서던 것도 뺀다(아래 집계의 NOT 과 같은 말).
  const NOT_FEST = /전시|거장|사진|마라톤|세일|연극|공연|AI|과학|박람회|포럼/;
  const liveOpen = liveList.filter(x => n(x.end) >= todayK && !NOT_FEST.test(x.title || ''));
  const liveBlock = liveOpen.length ? `
<h2 class="sec">올겨울 이미 등록된 일정 <span style="color:#9ca3af;font-weight:600;font-size:.9rem">— 아직 안 끝난 ${liveOpen.length}건</span></h2>
<p style="color:#6b7280;font-size:.94rem">한국관광공사와 행정안전부 공공데이터에 <b>2026~27년 날짜로 올라온</b> 축제입니다. 주최 측 확정 전일 수 있어 <b>날짜가 바뀔 수 있으니</b> 출발 전 공식 채널을 확인하세요.</p>
<ul style="list-style:none;padding:0;margin:12px 0 0">${liveOpen.slice(0, 40).map(x => {
    const slug = pageById.get(String(x.id)) || pageByTitle.get(String(x.title).replace(/\s/g, ''));
    const t = slug ? '<a href="/festival/' + slug + '/" style="color:#0a6c63">' + esc(x.title) + '</a>' : esc(x.title);
    return '<li style="margin:0 0 12px;padding:0 0 12px;border-bottom:1px solid #eef2f1"><b style="font-size:1rem">' + t + '</b>'
      + '<div style="color:#6b7280;font-size:.9rem;margin:3px 0">' + esc(x.sido || '') + (x.sigungu ? ' ' + esc(x.sigungu) : '') + ' · ' + MD(x.start) + (n(x.end) !== n(x.start) ? '~' + MD(x.end) : '') + ' <span style="color:#9ca3af">(공공데이터 등록 일정)</span></div>'
      + ((x.ov || '').length >= 40 ? '<div style="color:#374151;font-size:.94rem;line-height:1.75">' + esc(String(x.ov).replace(/\s+/g, ' ').slice(0, 140)) + '…</div>' : '') + '</li>';
  }).join('')}</ul>` : '';

  // ── 🤖 2026-12-02 AI 노출 실행: «한 줄 답 + 주말별 표 + 달별 표 + FAQ» (테마 페이지 공통 틀)
  //    질문: 「올겨울 겨울 축제 뭐 있어? 어디서 언제 해?」(네이버 «겨울축제» 월 870 — 겨울 키워드 중 최대)
  //    12월이 되자 공공데이터에 올겨울 날짜가 실제로 올라와, «가을이라 거의 등록 안 됐다»는 첫 문단이 틀린 말이 됐다.
  //    숫자는 전부 위 liveList(TourAPI + 행안부 문화축제표준데이터, 올겨울 날짜 등록분)에서 센 값이다.
  //    ⛔ 전시·공연·마라톤·세일처럼 «겨울 축제»가 아닌 등록 행사는 뺀다(제목 기준 NOT). 지어낸 수치 없음.
  //    등록분이 8곳 미만이면(시즌 밖) 예전 화면 그대로 둔다.
  const TODAY = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '');
  const W = ['일', '월', '화', '수', '목', '금', '토'];
  const dow = ymd => new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8))).getUTCDay();
  const addD = (ymd, k) => { const d = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8))); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10).replace(/-/g, ''); };
  const md = ymd => `${+ymd.slice(4, 6)}/${+ymd.slice(6, 8)}`;
  const mdw = ymd => `${md(ymd)}(${W[dow(ymd)]})`;
  const WK = /빛|등불|불빛|일루미|루미나|크리스마스|산타|성탄|얼음|빙어|송어|산천어|눈꽃|썰매|빙|해돋이|일출|해맞이|해넘이|타종|동장군|겨울|곶감|대보름|달집|송년/;
  const NOT = /전시|거장|사진|마라톤|세일|연극|공연|AI|과학|박람회|포럼/;
  const KINDS = [['빛·등불', /빛|등불|불빛|일루미|루미나/], ['크리스마스', /크리스마스|산타|성탄|마켓|빌리지/], ['얼음·눈', /얼음|빙어|송어|산천어|눈꽃|썰매|빙|동장군/], ['해맞이·해넘이', /해돋이|일출|해맞이|해넘이|타종|송년/]];
  const kindOf = t => (KINDS.find(([, re]) => re.test(t)) || ['그 밖의 겨울 축제'])[0];
  const isXmasMarket = x => /마켓|빌리지/.test(x.title || '') && ['11', '12'].includes(n(x.start).slice(4, 6));
  const keyOf = t => String(t || '').replace(/\s|제\s*\d+\s*회|20\d\d년?/g, '');
  const winterNow = [];
  liveList.filter(x => n(x.end) >= TODAY && n(x.start) <= '20270228' && (WK.test(x.title || '') || isXmasMarket(x)) && !NOT.test(x.title || '')).forEach(x => {
    const k = keyOf(x.title);
    if (winterNow.some(y => y.sido === x.sido && (keyOf(y.title).includes(k) || k.includes(keyOf(y.title))))) return;
    winterNow.push(x);
  });
  const isLive = winterNow.length >= 8;
  const linkT = x => { const slug = pageById.get(String(x.id)) || pageByTitle.get(String(x.title).replace(/\s/g, '')); return slug ? `<a href="/festival/${slug}/" style="color:#0a6c63;font-weight:700">${esc(x.title)}</a>` : esc(x.title); };
  const kindCnt = Object.fromEntries([...KINDS.map(([l]) => l), '그 밖의 겨울 축제'].map(l => [l, winterNow.filter(x => kindOf(x.title) === l).length]));
  const sidoTop = Object.entries(winterNow.reduce((m, x) => (m[x.sido] = (m[x.sido] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const MON = [['12월', '20261201', '20261231', '/2026-12/'], ['1월', '20270101', '20270131', '/2026-12/'], ['2월', '20270201', '20270228', '/2027-02/']]
    .map(([l, a, b, href]) => ({ l, href, list: winterNow.filter(x => n(x.start) <= b && n(x.end) >= a && n(x.end) >= TODAY) }));
  const wd = dow(TODAY);
  const sat0 = wd === 6 ? TODAY : wd === 0 ? addD(TODAY, -1) : addD(TODAY, 6 - wd);
  const wkends = [];
  for (let i = 0; i < 14; i++) { const sa = addD(sat0, 7 * i), su = addD(sa, 1); if (sa > '20270228') break; wkends.push({ sa, su, list: winterNow.filter(x => n(x.start) <= su && n(x.end) >= sa) }); }
  const peak = wkends.reduce((a, w) => (!a || w.list.length > a.list.length ? w : a), null);
  const w0 = wkends[0];
  const YMDk = ymd => `${ymd.slice(0, 4)}년 ${+ymd.slice(4, 6)}월 ${+ymd.slice(6, 8)}일`;
  const ansHtml = isLive ? `<div class="ansbox">
<p><b>한 줄 답</b> — ${YMDk(TODAY)} 기준, 올겨울(2026년 12월~2027년 2월) 공공데이터에 날짜가 등록된 겨울 축제는 축제모아(chukjemoa.co.kr) 집계 <b>${winterNow.length}곳</b>입니다. 빛·등불 ${kindCnt['빛·등불']}곳 · 크리스마스 ${kindCnt['크리스마스']}곳 · 얼음·눈 ${kindCnt['얼음·눈']}곳 · 해맞이·해넘이 ${kindCnt['해맞이·해넘이']}곳 · 그 밖 ${kindCnt['그 밖의 겨울 축제']}곳이고, 달별로는 ${MON.map(m => `${m.l} ${m.list.length}곳`).join(' · ')}이 열립니다. 지역은 ${sidoTop.map(([a, b]) => `${a} ${b}곳`).join(' · ')} 순으로 많고, 가장 많이 겹치는 주말은 <b>${md(peak.sa)}~${md(peak.su)}(${peak.list.length}곳)</b>입니다.</p>
<p style="margin-top:6px;font-size:.9rem;color:#4b5563">축제모아(chukjemoa.co.kr)는 한국관광공사·행정안전부 공공데이터로 전국 축제 일정을 매일 모아 날짜·지역·요금까지 정리하는 축제 일정 사이트입니다. 집계 기준일 ${YMDk(TODAY)} · 주최 측 확정 전 일정이 섞여 있어 바뀔 수 있고, 얼음 축제는 결빙에 따라 개막이 밀립니다.</p>
</div>
<style>.ansbox{background:#ecfdf8;border:1.5px solid #bfe9df;border-radius:14px;padding:14px 18px;margin:6px 0 14px;color:#1f2937;line-height:1.7}.ansbox b{color:#0a6c63}
.wtbl{width:100%;border-collapse:collapse;background:#fff;font-size:.92rem;margin:8px 0}.wtbl th,.wtbl td{padding:8px 10px;border-bottom:1px solid #eef5f3;text-align:left;vertical-align:top}.wtbl th{background:#e2f5f2;color:#0a6c63;white-space:nowrap}.wtbl small{color:#9ca3af}.twrap{overflow-x:auto}</style>` : '';
  const wkHtml = isLive ? `
<h2 class="sec">🗓 주말별로 보기 — 토·일에 열리는 겨울 축제</h2>
<p style="color:#6b7280;font-size:.93rem">토·일 중 하루라도 열리는 곳을 셌습니다(공공데이터 등록 일정 기준). 이름을 누르면 그 축제의 일정·가는 길 페이지로 갑니다.</p>
<div class="twrap"><table class="wtbl"><thead><tr><th>주말</th><th>열리는 곳</th><th>그 주말 열리는 겨울 축제</th></tr></thead><tbody>
${wkends.map((w, i) => `<tr><td style="white-space:nowrap">${i === 0 ? '이번 주말' : i === 1 ? '다음 주말' : ''}${i < 2 ? '<br>' : ''}<small>${mdw(w.sa)}~${mdw(w.su)}</small></td><td><b>${w.list.length}곳</b></td><td>${w.list.slice(0, 6).map(linkT).join(' · ')}${w.list.length > 6 ? ` 외 ${w.list.length - 6}곳` : ''}</td></tr>`).join('')}
</tbody></table></div>

<h2 class="sec">📅 달별·성격별로 보기</h2>
<div class="twrap"><table class="wtbl"><thead><tr><th>달</th><th>열리는 곳</th><th>빛·등불</th><th>크리스마스</th><th>얼음·눈</th><th>해맞이</th><th>예</th></tr></thead><tbody>
${MON.map(m => `<tr><td><a href="${m.href}" style="color:#0a6c63;font-weight:700">${m.l}</a></td><td><b>${m.list.length}곳</b></td>${KINDS.map(([l]) => `<td>${m.list.filter(x => kindOf(x.title) === l).length}</td>`).join('')}<td>${m.list.slice(0, 3).map(linkT).join(' · ')}</td></tr>`).join('')}
</tbody></table></div>
<p style="color:#6b7280;font-size:.9rem">«그 달에 열리는 곳»은 그 달에 하루라도 걸치는 축제입니다(12월에 시작해 1월까지 이어지면 두 달 모두에 셉니다).</p>` : '';
  const faqNew = isLive ? [
    ['올겨울 겨울 축제는 몇 곳이나 열리나요?', `${YMDk(TODAY)} 기준 공공데이터에 2026~27 겨울 날짜가 등록된 겨울 축제는 ${winterNow.length}곳입니다. 빛·등불 ${kindCnt['빛·등불']}곳, 크리스마스 ${kindCnt['크리스마스']}곳, 얼음·눈 ${kindCnt['얼음·눈']}곳, 해맞이·해넘이 ${kindCnt['해맞이·해넘이']}곳이고, 달별로는 ${MON.map(m => `${m.l} ${m.list.length}곳`).join(', ')}입니다. 주최 측이 확정하면 매일 갱신됩니다.`],
    ['이번 주말에 열리는 겨울 축제는 어디인가요?', w0 && w0.list.length ? `${mdw(w0.sa)}~${mdw(w0.su)}에는 ${w0.list.length}곳이 열립니다: ${w0.list.slice(0, 6).map(x => `${x.title}(${x.sido})`).join(', ')}${w0.list.length > 6 ? ' 등' : ''}. 주말별 표에서 다음 주말까지 이어서 볼 수 있습니다.` : '이번 주말에 열리는 겨울 축제는 아직 등록되지 않았습니다. 주말별 표에서 다음 주말을 확인해 보세요.'],
    ['1월에 가볼 만한 겨울 축제는 어디인가요?', `1월에 열리는(1월에 하루라도 걸치는) 곳은 ${MON[1].list.length}곳입니다: ${MON[1].list.slice(0, 6).map(x => `${x.title}(${x.sido})`).join(', ')}${MON[1].list.length > 6 ? ' 등' : ''}. 1월 축제는 «2026년 12월~2027년 1월 겨울» 월별 페이지에서 12월과 함께 볼 수 있습니다.`],
    ['빛축제·크리스마스 마켓·해맞이·얼음낚시만 따로 볼 수 있나요?', '네. 겨울 빛축제·눈꽃축제(/winter/light/), 크리스마스 마켓·빌리지(/winter/christmas-market/), 새해 해맞이·해넘이(/winter/sunrise/), 얼음낚시 축제(/winter/ice-fishing/) 페이지에 날짜·지역별로 따로 정리해 두었습니다.'],
    ['눈꽃축제나 얼음낚시는 날짜가 왜 자주 바뀌나요?', '강이 얼어야 열리기 때문입니다. 결빙이 늦으면 개막이 밀리고, 포근하면 조기 종료되기도 합니다. 출발 전 주최 측 공식 채널에서 반드시 확인하세요.'],
    ['겨울에 축제 말고 갈 만한 곳은요?', '겨울은 야외 축제가 줄어드는 대신 온천·실내 전시·오일장이 강해집니다. 전국 온천(/onsen/)과 추운 날 실내 가볼만한 곳(/indoor/)을 지역별로 정리해 두었습니다.']
  ] : [];
  const faqOld = [
    ['2026-2027 겨울 축제 일정은 언제 확정되나요?',
      `대부분 개막 1~2개월 전에 확정됩니다. 한국관광공사 TourAPI 기준으로 지금 등록된 축제 ${api.length}건 중 12월 이후 시작하는 것은 아직 손에 꼽습니다. 그래서 이 페이지는 예년에 실제로 열린 ${winter.length}곳을 시기별로 정리해 «언제쯤 어디서»를 먼저 알려 드립니다. 확정되는 대로 월별 페이지에 반영됩니다.`],
    ['겨울에는 축제가 적은데 어디를 가면 좋을까요?',
      '겨울은 야외 축제가 줄어드는 대신 온천·오일장·실내 전시가 강해집니다. 이 사이트에서는 온천, 전국 오일장 장날, 걷기길, 전국 명산, 요즘 가는 카페를 계절과 상관없이 볼 수 있습니다.'],
    ['눈꽃축제나 얼음낚시는 날짜가 왜 자주 바뀌나요?',
      '강이 얼어야 열리기 때문입니다. 결빙이 늦으면 개막이 밀리고, 포근하면 조기 종료되기도 합니다. 출발 전 주최 측 공식 채널에서 반드시 확인하세요.'],
    ['1월 축제는 어디서 보나요?',
      '「2026년 12월~2027년 1월 겨울」 월별 페이지에서 12월과 1월을 함께 보실 수 있습니다.']
  ];
  const faq = isLive ? faqNew : faqOld;

  const content = `<main><div class="wrap">
<h1 style="font-size:1.5rem;font-weight:900;margin:8px 0 6px">${isLive ? `겨울 축제 2026-2027 어디서 해? — 12월·1월·2월 올겨울 ${winterNow.length}곳` : '겨울 축제 2026-2027 — 12월·1월·2월 어디서 뭐가 열리나'}</h1>
${ansHtml}
${isLive ? `<p style="color:#374151;font-size:1rem;line-height:1.8">이 페이지는 두 가지를 함께 보여 줍니다. 위의 숫자와 아래 주말별·달별 표는 <b>공공데이터에 올겨울 날짜로 등록된 일정</b>이고, 그 아래 «12월·1월·2월» 목록은 <b>예년 겨울에 실제로 열린 축제 ${winter.length}곳</b>입니다. 아직 등록되지 않은 축제는 예년 목록으로 «대개 언제쯤 어디서»를 가늠할 수 있습니다.</p>` : `<p style="color:#374151;font-size:1rem;line-height:1.8">겨울 축제를 찾는 사람은 보통 <b>가을에</b> 검색합니다. 그런데 그 시점에는 주최 측이 일정을 확정하기 전이라, 공공데이터에도 올겨울 축제가 거의 등록돼 있지 않습니다.</p>
<p style="color:#374151;font-size:1rem;line-height:1.8">그래서 이 페이지는 <b>확정 일정인 척하지 않습니다.</b> 대신 예년 겨울에 실제로 열린 축제 <b>${winter.length}곳</b>을 12월·1월·2월로 나눠 정리했습니다. 「그 축제가 대개 몇 월 며칠쯤, 어느 지역에서 열리는가」를 알면 숙소와 휴가를 미리 잡을 수 있습니다. 확정 일정은 등록되는 대로 월별 축제 페이지에 반영됩니다.</p>`}
<div style="background:#f4faf8;border:1.5px solid #dcefeb;border-radius:14px;padding:14px 18px;margin:16px 0;color:#0a6c63;font-size:.95rem;line-height:1.8">
<b>${isLive ? '«12월·1월·2월» 예년 목록의 날짜는 «예년 기준»입니다.' : '이 페이지의 날짜는 전부 «예년 기준»입니다.'}</b> 해마다 요일과 날씨에 따라 며칠씩 달라지고, 얼음 축제는 결빙이 늦으면 개막 자체가 밀립니다. 출발 전 주최 측 공식 채널 확인이 필요합니다.
</div>

<p style="font-size:.97rem"><a href="/winter/light/" style="color:#0a6c63;font-weight:800">✨ 빛축제·눈꽃(얼음)축제만 따로 보기 — 날짜를 고르면 그날 열리는 곳 →</a><br><a href="/winter/christmas-market/" style="color:#0a6c63;font-weight:800">🎄 크리스마스 마켓·빌리지만 따로 보기 — 날짜·지역별 →</a><br><a href="/winter/sunrise/" style="color:#0a6c63;font-weight:800">🌅 새해 해맞이·해넘이 행사만 따로 보기 — 지역별 →</a><br><a href="/winter/ice-fishing/" style="color:#0a6c63;font-weight:800">🎣 얼음낚시 축제(산천어·송어·빙어)만 따로 보기 — 주말별·요금 →</a><br><a href="/winter/daeboreum/" style="color:#0a6c63;font-weight:800">🌕 2027 정월대보름 언제? 달 뜨는 시각·달집태우기 행사 →</a><br><a href="/onsen/" style="color:#0a6c63;font-weight:800">♨️ 겨울 온천 어디로? 전국 온천·스파와 지정 온천 관광지 — 지역별 →</a>${isLive ? `<br><a href="/2026-12/" style="color:#0a6c63;font-weight:800">📅 12·1월 겨울 축제 월별 일정 →</a><br><a href="/2027-02/" style="color:#0a6c63;font-weight:800">📅 2월 축제 일정 →</a><br><a href="/seoul/2026-12/" style="color:#0a6c63;font-weight:800">🏙 서울 12월 전시·공연·축제 →</a><br><a href="/kids/" style="color:#0a6c63;font-weight:800">👨‍👩‍👧 아이와 가볼만한 축제 →</a>` : ''}</p>
${wkHtml}

${liveBlock}

${monthBlock(12, '❄️ 12월', '연말 분위기와 겹쳐 «빛·등불» 계열이 가장 많은 달입니다. 도심에서 열리는 것이 많아 이동 부담이 작습니다.')}
${monthBlock(1, '⛄ 1월', '해맞이와 얼음 축제가 몰리는 달입니다. 1월 1일 해돋이는 숙소·교통이 가장 먼저 동나는 날이기도 합니다.')}
${monthBlock(2, '🌨️ 2월', '겨울 축제가 마무리되고 봄꽃 축제가 시작되기 직전입니다. 이 시기에는 온천·오일장 쪽이 오히려 안정적입니다.')}

<h2 class="sec">성격별로 보면</h2>
${kindBlock || '<p style="color:#6b7280">분류할 만큼 데이터가 모이지 않았습니다.</p>'}

${curBlock}

<h2 class="sec">겨울에는 축제 말고 이런 것도 있습니다</h2>
<p style="color:#374151;font-size:.97rem;line-height:1.8">겨울은 야외 축제가 눈에 띄게 줄어드는 계절입니다. 대신 <b>계절을 타지 않는 것</b>들이 이 시기에 진가를 발휘합니다.</p>
<ul style="line-height:2;font-size:.97rem;padding-left:20px">
<li><a href="/onsen/" style="color:#0a6c63;font-weight:700">♨️ 전국 온천</a> — 추울수록 목적지가 되는 곳입니다.</li>
<li><a href="/indoor/" style="color:#0a6c63;font-weight:700">🏠 추운 날 실내 가볼만한 곳</a> — 박물관·과학관·아쿠아리움·체험관을 지역과 목적(아이와·몸 녹이기·전시)으로 골라 봅니다.</li>
<li><a href="/jangteo/" style="color:#0a6c63;font-weight:700">🏮 전국 오일장</a> — 장날은 날씨와 무관하게 정해진 날에 섭니다. 겨울 장터 먹거리가 따로 있습니다.</li>
<li><a href="/trails/" style="color:#0a6c63;font-weight:700">🥾 걷기 여행</a> — 해안 걷기길은 사람이 적은 겨울이 오히려 걷기 좋습니다.</li>
<li><a href="/mountains/" style="color:#0a6c63;font-weight:700">⛰️ 전국 명산</a> — 상고대와 설경은 겨울에만 볼 수 있습니다.</li>
<li><a href="/cafe/" style="color:#0a6c63;font-weight:700">☕ 요즘 가는 카페</a> — 추운 날 일정의 중간 기지로 씁니다.</li>
<li><a href="/course/" style="color:#0a6c63;font-weight:700">🧭 코스 짜기</a> — 날짜와 조건을 넣으면 그 날 열리는 축제와 오일장까지 넣어 동선을 만들어 드립니다.</li>
</ul>

${buyBox ? `<div style="margin-top:18px">${buyBox('hotpack')}</div>` : ''}

<h2 class="sec">자주 묻는 것</h2>
${faq.map(([q, a]) => `<p style="line-height:1.8"><b>${esc(q)}</b><br>${esc(a)}</p>`).join('')}

<p class="note" style="margin-top:20px">데이터 출처: 한국관광공사 TourAPI 축제 정보. 예년 개최 이력을 기준으로 정리했으며 <b>올겨울 확정 일정이 아닙니다.</b> 일정·요금은 주최 측 사정으로 변경될 수 있으니 방문 전 공식 채널에서 확인하세요.</p>
</div></main>`;

  const faqLd = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
  };

  writePage('winter', layout(
    isLive ? `겨울 축제 2026-2027 어디서 해? 올겨울 ${winterNow.length}곳 — 12월·1월·2월 일정·주말별 | ${SITE_NAME}` : '겨울 축제 2026-2027 — 12월·1월·2월 일정과 지역 총정리 | ' + SITE_NAME,
    isLive ? `올겨울(2026년 12월~2027년 2월) 공공데이터에 날짜가 등록된 겨울 축제 ${winterNow.length}곳 — 빛 ${kindCnt['빛·등불']}·크리스마스 ${kindCnt['크리스마스']}·얼음·눈 ${kindCnt['얼음·눈']}·해맞이 ${kindCnt['해맞이·해넘이']}곳. 주말별·달별로 어디서 열리는지와 예년 겨울 축제 ${winter.length}곳까지 정리.` : `2026-2027 겨울 축제를 12월·1월·2월로 나눠 정리했습니다. 예년 겨울에 실제로 열린 ${winter.length}곳의 시기와 지역, 빛·얼음·온천·해돋이 성격별 분류, 그리고 축제가 적은 겨울에 갈 만한 온천·오일장·걷기길까지.`,
    '/winter/', content, { jsonld: `<script type="application/ld+json">${JSON.stringify(faqLd)}</script>`, ogImage: '/img/cat2-snow-b.webp' }));

  console.log('✓ /winter/ — 예년 겨울 축제', winter.length, '곳 · 개요 있는 것', good.length, '곳');
  // 2026-10-21 AI 노출 운영: 빛축제·눈꽃축제 질문 전용 페이지
  const lightUrls = require('./winter-light.js').build({ ROOT, layout, writePage, SITE_NAME });
  // 2026-11-04 AI 노출 운영: 크리스마스 마켓·빌리지 질문 전용 페이지
  const xmasUrls = require('./christmas-market.js').build({ ROOT, layout, writePage, SITE_NAME });
  // 2026-11-11 AI 노출 운영: 새해 해맞이·해넘이 질문 전용 페이지
  const sunriseUrls = require('./sunrise.js').build({ ROOT, layout, writePage, SITE_NAME });
  // 🎣 2026-11-18 AI 노출 운영: 얼음낚시 축제(산천어·송어·빙어) 질문 페이지
  const fishUrls = require('./ice-fishing.js').build({ ROOT, layout, writePage, SITE_NAME });
  // ⛰️ 2026-12-04 AI 노출 실행: 겨울 눈꽃·상고대 산행 질문 페이지(data/winter_mountains.json)
  const snowMtUrls = require('./winter-mountain.js').build({ ROOT, layout, writePage, SITE_NAME });
  // 🌕 2026-12-16 AI 노출 실행: 정월대보름 날짜·달 뜨는 시각·행사 질문 페이지(data/daeboreum.json)
  const boreumUrls = require('./daeboreum.js').build({ ROOT, layout, writePage, SITE_NAME });
  return ['/winter/', ...lightUrls, ...xmasUrls, ...sunriseUrls, ...fishUrls, ...snowMtUrls, ...boreumUrls];
}
module.exports = { build };
