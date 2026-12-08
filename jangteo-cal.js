// 📅 2026-12-01 — 오일장 AI 브리핑 대응 2주차 (인계서 claude/인계서_2026-11-24_오일장_AI브리핑대응.md P2·P3)
//
// 왜
//   네이버가 «○○장날»을 AI 브리핑으로 바로 답하면서 클릭이 줄었다(10/27주 4,615 → 11/17주 1,960).
//   AI 는 «끝자리 규칙»까지만 말한다. 우리가 줄 수 있는 것은 ① 이번 장이 정말 열리는지(확인된 예외)
//   ② 검색을 다시 거치지 않고 오게 하는 것(내 캘린더에 장날 넣기 · 홈 화면에 추가) 이다.
//
// P2 확인된 예외 — data/jangteo_exceptions.json
//   · 시·군청·시장 공식 공지로 «확인된 것만» items 에 넣는다(src = 공지 주소, checked = 확인한 날).
//     추측·예년 관행으로 넣지 않는다. 확인 못 한 곳은 아무것도 표시하지 않는다(«정상»이라고도 쓰지 않는다).
//   · item: { city:"담양군", market:"담양시장"(없으면 그 시·군 전체), date:"2027-02-08",
//             status:"closed"|"moved", to:"2027-02-09"(moved 일 때), note:"설 연휴", src, checked }
//   · 지난 날짜는 자동으로 안 보인다. 페이지 «다음 장날» 아래와 캘린더 파일 둘 다에 반영된다.
//
// P3 캘린더(.ics) — 정적 파일을 만들지 않고 «누를 때» 브라우저 안에서 만든다.
//   정적 .ics 를 시장마다 만들면 날짜가 매일 바뀌어 매일 수백 개 파일이 커밋된다(lastmod 신뢰 문제 — build.js 8874 주석).
//   앞으로 90일치 장날을 종일 일정으로 넣는다. 날짜 규칙은 페이지와 같다(일 % 10, daysNum 의 10 = 끝자리 0).
//   31일은 끝자리 1로 계산되지만 «31일에는 장이 안 선다»는 곳이 있다는 말이 있어(공식 근거는 못 찾음, 12/1)
//   그날 일정 제목에 «열리는지 확인»을 붙인다. GA4: jangteo_ics_download { scope: market | city }.
//
// 홈 화면에 추가 띠 — 오일장 페이지 두 번째 방문부터, 들어오고 12초 뒤에, 닫으면 30일 동안 안 보인다(localStorage, 실패해도 무시).
const fs = require('fs'), path = require('path');

function loadExceptions(ROOT, TODAY) {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/jangteo_exceptions.json'), 'utf8'));
    return (j.items || []).filter(x => x && x.city && x.date && x.src && x.checked && x.date >= TODAY
      && (x.status === 'closed' || (x.status === 'moved' && x.to)));
  } catch (e) { return []; }
}

function exceptionsHtml(items, esc) {
  if (!items.length) return '';
  const md = s => `${+s.slice(5, 7)}월 ${+s.slice(8, 10)}일`;
  return `<div class="jtc-exc"><div class="jtc-exc-t">✅ 확인된 장날 변경</div><ul>${items.map(x =>
    `<li><b>${esc(x.market || x.city + ' 전체')}</b> — ${md(x.date)} ${x.status === 'closed' ? '<b>쉼</b>' : `→ <b>${md(x.to)}</b>로 옮김`}${x.note ? ` (${esc(x.note)})` : ''}
<span class="jtc-src"><a href="${esc(x.src)}" target="_blank" rel="noopener nofollow">공지</a> · ${esc(x.checked)} 확인</span></li>`).join('')}</ul></div>`;
}

// m: [이름, 끝자리문자열(예 "27"), 주소, 주차]
function btn(scope, label, title, url, markets, esc, i) {
  const data = JSON.stringify({ s: scope, t: title, u: url, m: markets, i: i || 0 });
  const at = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');   // ⚠️ 사이트 esc 는 따옴표를 안 바꾼다(12/1 라이브에서 JSON 이 깨져 버튼이 안 먹음)
  return `<button type="button" class="jtc-btn" data-cal="${at(data)}">${label}</button>`;
}

const CSS = `<style>
.jtc-btn{display:inline-flex;align-items:center;gap:4px;border:1px solid #2E9E5B;background:#fff;color:#1f6f43;border-radius:999px;padding:7px 14px;font-size:.92rem;font-weight:600;cursor:pointer;margin:6px 6px 0 0}
.jtc-btn:active{background:#eaf6ef}
.jtc-season{background:#f0fdf4;border-left:4px solid #2E9E5B;border-radius:8px;padding:10px 12px;margin:12px 0;font-size:.95rem;line-height:1.7}.jtc-season a{color:#4b5563;font-size:.85rem}
.jtc-row{margin:10px 0 4px}.jtc-hint{color:#6b7280;font-size:.85rem;margin:4px 0 0}
.jtc-exc{border:1px solid #f59e0b;background:#fffbeb;border-radius:12px;padding:12px 14px;margin:12px 0}
.jtc-exc-t{font-weight:700;margin-bottom:6px}.jtc-exc ul{margin:0;padding-left:18px}.jtc-src{color:#6b7280;font-size:.85rem;margin-left:6px}
#jtc-a2hs{position:fixed;left:12px;right:12px;bottom:12px;z-index:60;background:#1f2937;color:#fff;border-radius:14px;padding:12px 40px 12px 14px;font-size:.92rem;line-height:1.5;box-shadow:0 6px 24px rgba(0,0,0,.25)}
#jtc-a2hs b{color:#86efac}#jtc-a2hs button.x{position:absolute;right:8px;top:6px;background:none;border:0;color:#fff;font-size:1.3rem;cursor:pointer}
#jtc-a2hs button.go{margin-top:6px;background:#2E9E5B;color:#fff;border:0;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer}
@media(min-width:900px){#jtc-a2hs{left:auto;width:380px}}
</style>`;

const BAND_JS = `(function(){try{
var K='jtc_v',D='jtc_x',ls=window.localStorage;var n=+(ls.getItem(K)||0)+1;ls.setItem(K,n);
if(n<2)return;var x=+(ls.getItem(D)||0);if(x&&Date.now()-x<30*864e5)return;
if(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)return;
var ios=/iphone|ipad|ipod/i.test(navigator.userAgent),dp=null;
var b=document.createElement('div');b.id='jtc-a2hs';
b.innerHTML='<button class="x" aria-label="닫기">×</button>📲 <b>홈 화면에 추가</b>해 두면 다음엔 검색 없이 바로 오늘 서는 장을 볼 수 있어요.'+(ios?'<br><span style="color:#d1d5db">사파리 아래 공유 버튼 → «홈 화면에 추가»</span>':'<br><span class="hw" style="color:#d1d5db">브라우저 메뉴(⋮) → «홈 화면에 추가»</span>');
setTimeout(function(){document.body.appendChild(b)},12000);   // 첫 화면의 «내 위치» 버튼을 가리지 않게 12초 뒤에
b.querySelector('.x').onclick=function(){ls.setItem(D,Date.now());b.remove();try{window.cjmTrack&&cjmTrack('jangteo_a2hs',{act:'close'})}catch(e){}};
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();dp=e;var g=document.createElement('button');g.className='go';g.textContent='홈 화면에 추가';g.onclick=function(){dp.prompt();try{window.cjmTrack&&cjmTrack('jangteo_a2hs',{act:'prompt'})}catch(e){}};var h=b.querySelector('.hw');if(h)h.replaceWith(g);});
}catch(e){}})();`;

const CAL_JS = `(function(){
var MS=864e5,EXC=window.JT_EXC||[];
function p2(n){return(n<10?'0':'')+n}
function ymd(d){return d.getFullYear()+p2(d.getMonth()+1)+p2(d.getDate())}
function iso(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())}
function e(s){return String(s||'').replace(/\\\\/g,'\\\\\\\\').replace(/[,;]/g,function(c){return'\\\\'+c}).replace(/\\r?\\n/g,'\\\\n')}
function fold(l){var o='';while(l.length>24){o+=l.slice(0,24)+'\\r\\n ';l=l.slice(24)}return o+l}
function build(c){
 var t=new Date();t=new Date(t.getFullYear(),t.getMonth(),t.getDate());var L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//chukjemoa//jangnal//KO','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:'+e(c.t),'X-WR-TIMEZONE:Asia/Seoul'],k=0,now=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
 c.m.forEach(function(m){
  var dg=String(m[1]);
  for(var i=0;i<90;i++){var d=new Date(t.getTime()+i*MS);if(dg.indexOf(String(d.getDate()%10))<0)continue;
   var day=iso(d),x=null;for(var j=0;j<EXC.length;j++){var q=EXC[j];if(q.date===day&&(!q.market||q.market===m[0]))x=q}
   var dd=d,note='';if(x){if(x.status==='closed')continue;dd=new Date(+x.to.slice(0,4),+x.to.slice(5,7)-1,+x.to.slice(8,10));note=' (공지로 '+(d.getMonth()+1)+'/'+d.getDate()+'에서 옮김)'}
   var s=m[0]+' 장날'+(dd.getDate()===31?' (31일 — 열리는지 확인)':'')+note;
   var desc='끝자리 '+dg.split('').map(function(z){return z==='0'?'10':z}).join('·')+'일장'+(m[3]?' · 주차 '+m[3]:'')+'\\n명절·궂은 날엔 쉬기도 합니다. 가기 전 확인: https://chukjemoa.co.kr'+c.u;
   var n=new Date(dd.getTime()+MS);
   L.push('BEGIN:VEVENT','UID:'+ymd(dd)+'-'+(k++)+'@chukjemoa.co.kr','DTSTAMP:'+now,'DTSTART;VALUE=DATE:'+ymd(dd),'DTEND;VALUE=DATE:'+ymd(n),fold('SUMMARY:'+e(s)),fold('LOCATION:'+e(m[2]||m[0])),fold('DESCRIPTION:'+e(desc)),'TRANSP:TRANSPARENT','END:VEVENT');
  }});
 L.push('END:VCALENDAR');return L.join('\\r\\n')+'\\r\\n';
}
document.addEventListener('click',function(ev){var b=ev.target.closest&&ev.target.closest('.jtc-btn');if(!b)return;
 try{var c=JSON.parse(b.getAttribute('data-cal'));var blob=new Blob([build(c)],{type:'text/calendar;charset=utf-8'});
 var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='jangnal-'+(c.u.split('/').filter(Boolean).pop()||'jangteo')+(c.s==='market'?'-'+(c.i||0):'')+'.ics';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},1500);
 try{window.cjmTrack&&cjmTrack('jangteo_ics_download',{scope:c.s})}catch(e){}
 var h=b.parentNode&&b.parentNode.querySelector('.jtc-hint');if(h)h.textContent='받은 파일을 열면 휴대폰 캘린더에 앞으로 90일 장날이 들어갑니다.';}catch(e){}
});})();`;

// 🥬 2026-12-08 P4 — «이달 제철» 한 줄. data/jangteo_season.json 의 그 달 품목(정부 기관 선정, 출처 있는 것만).
//   시장 «파는 것»(공공데이터 famous)에 그 품목이 있으면 시장 이름을 같이 적는다 — 없으면 전국 목록만.
function loadSeason(ROOT, TODAY) {
  try { const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/jangteo_season.json'), 'utf8'));
    return (j.months || {})[TODAY.slice(0, 7)] || []; } catch (e) { return []; }
}
function seasonHtml(items, markets, M, esc) {
  items = (items || []).filter(x => x && x.name && x.src && x.checked);
  if (!items.length) return '';
  const groups = {}; items.forEach(x => { (groups[x.by] = groups[x.by] || []).push(x); });
  const list = Object.keys(groups).map(by => `<b>${groups[by].map(x => esc(x.name)).join('·')}</b>(<a href="${esc(groups[by][0].src)}" target="_blank" rel="noopener nofollow">${esc(by)}</a>)`).join(' · ');
  const hit = [];
  // «굴비»는 굴이 아니다 — 굴 뒤에 «비»가 오면 빼고 센다
  (markets || []).forEach(m => { const f = String(m.famous || ''); const got = items.filter(x => new RegExp(x.name + (x.name === '굴' ? '(?!비)' : '')).test(f)).map(x => x.name); if (got.length) hit.push(`${esc(m.name)}(${got.map(esc).join('·')})`); });
  return `<p class="jtc-season">🥬 <b>${M}월 제철</b> — ${list}.${hit.length ? ` 이 지역 장 가운데 <b>${hit.slice(0, 3).join(', ')}</b>은 공공데이터에 판매 품목으로 올라 있습니다.` : ''}</p>`;
}

module.exports = { loadExceptions, exceptionsHtml, btn, CSS, BAND_JS, CAL_JS, loadSeason, seasonHtml };