// 지워지는 축제 상세 주소를 «그 지역 페이지»로 넘겨준다 (2026-12-24 장남 님 결정 — 서치콘솔 404 134건)
//
// 왜: 매일 갱신(festival.js · festival-en.js · festival-ja.js)이 원천에서 빠진 축제 폴더를 지우면
//     그 주소는 404 가 된다. 이미 구글·블로그에 걸려 있던 주소라 손님은 빈 페이지를 보고 나가고
//     쌓인 검색 점수도 버려진다. → 지울 때 주소를 기록하고, vercel.json 에 301(영구 이동)을 넣는다.
//
// 넘겨줄 곳: 한국어 = 시·군 페이지(/gyeongju/ 등, 있으면) → 시·도 페이지(/busan/ 등) → /festival/
//            영어·일본어 = /en/festival/ · /ja/festival/
//
// 🔴 안전장치: 같은 주소에 축제 폴더가 «다시 생기면» 그 넘김을 즉시 뺀다.
//    Vercel 은 넘김이 정적 파일보다 먼저 걸린다 — 안 빼면 살아난 축제 페이지가 가려진다.
//    (빌드마다 sync() 가 디스크를 보고 판정한다)
const fs = require('fs'), path = require('path');
const ROOT = __dirname;
const FILE = path.join(ROOT, 'data', 'festival_gone.json');
const VJ = path.join(ROOT, 'vercel.json');
const MAX_REDIRECTS = 1800;   // Vercel 상한(2048)보다 넉넉히 아래 — 넘으면 오래된 것부터 뺀다

// 시·군·시·도 이름 → 사이트에 있는 지역 폴더
const CITY = {
  '경주': 'gyeongju', '안동': 'andong', '청주': 'cheongju', '춘천': 'chuncheon', '충주': 'chungju',
  '단양': 'danyang', '강릉': 'gangneung', '가평': 'gapyeong', '거제': 'geoje', '공주': 'gongju',
  '군산': 'gunsan', '제천': 'jecheon', '전주': 'jeonju', '목포': 'mokpo', '남해': 'namhae',
  '파주': 'paju', '포천': 'pocheon', '포항': 'pohang', '삼척': 'samcheok', '속초': 'sokcho',
  '수원': 'suwon', '태안': 'taean', '통영': 'tongyeong', '여수': 'yeosu', '서귀포': 'jeju'
};
const SIDO = {
  '서울': 'seoul', '부산': 'busan', '제주': 'jeju', '인천': 'incheon', '대구': 'daegu',
  '대전': 'daejeon', '울산': 'ulsan'
};
const PREFIX = { ko: '/festival/', en: '/en/festival/', ja: '/ja/festival/', zh: '/zh/festival/' };

function load() { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return {}; } }
function save(g) { fs.writeFileSync(FILE, JSON.stringify(g, null, 1)); }
const hasPage = dir => fs.existsSync(path.join(ROOT, dir, 'index.html'));

// 이 축제를 어디로 넘길까
function targetFor(lang, sido, sigungu) {
  if (lang !== 'ko') return PREFIX[lang] || '/festival/';
  const sg = String(sigungu || ''), sd = String(sido || '');
  for (const k of Object.keys(CITY)) if (sg.startsWith(k) && hasPage(CITY[k])) return '/' + CITY[k] + '/';
  for (const k of Object.keys(SIDO)) if (sd.startsWith(k) && hasPage(SIDO[k])) return '/' + SIDO[k] + '/';
  return '/festival/';
}

// 폴더를 지우기 «직전»에 부른다. info = { sido, sigungu, title, end }
function record(lang, slug, info) {
  const g = load();
  const src = (PREFIX[lang] || '/festival/') + slug;
  const i = info || {};
  g[src] = { to: targetFor(lang, i.sido, i.sigungu), title: i.title || '', end: String(i.end || ''), gone: new Date().toISOString().slice(0, 10) };
  save(g);
  return g[src].to;
}

// vercel.json 의 축제 넘김을 기록과 맞춘다. 빌드마다 불러도 된다(바뀐 게 없으면 파일을 안 건드린다).
function sync(log) {
  log = log || (() => {});
  const g = load();
  // ① 다시 살아난 축제는 기록에서 뺀다
  let revived = 0;
  for (const src of Object.keys(g)) {
    if (hasPage(src.replace(/^\//, ''))) { delete g[src]; revived++; }
  }
  // ② 너무 많으면 오래된 것부터 뺀다
  let keys = Object.keys(g).sort((a, b) => String(g[b].gone).localeCompare(String(g[a].gone)));
  if (keys.length * 2 > MAX_REDIRECTS - 100) {
    const cut = keys.slice(Math.floor((MAX_REDIRECTS - 100) / 2));
    cut.forEach(k => delete g[k]);
    log(`  ⚠️ 축제 넘김이 상한에 가까워 오래된 ${cut.length}개를 뺐습니다`);
    keys = Object.keys(g);
  }
  save(g);

  const raw = fs.readFileSync(VJ, 'utf8');
  const vj = JSON.parse(raw);
  const red = vj.redirects || [];
  const festRe = /^\/(?:(en|ja|zh)\/)?festival\/[^/]+\/?$/;
  const norm = s => s.replace(/\/$/, '');
  const managed = new Set(keys);
  // 기존 축제 넘김 중 — 폴더가 다시 생긴 것, 그리고 이 모듈이 관리하는 것은 뺀 뒤 새로 넣는다
  const kept = red.filter(r => {
    const s = String(r.source || '');
    if (!festRe.test(s) || (r.has && r.has.length)) return true;
    if (hasPage(norm(s).replace(/^\//, ''))) { revived++; return false; }   // 살아난 페이지를 가리면 안 된다
    return !managed.has(norm(s));
  });
  const add = [];
  keys.sort().forEach(src => {
    const to = g[src].to;
    add.push({ source: src, destination: to, permanent: true });
    add.push({ source: src + '/', destination: to, permanent: true });
  });
  vj.redirects = kept.concat(add);
  const out = JSON.stringify(vj, null, 2) + (raw.endsWith('\n') ? '\n' : '');
  if (out !== raw) fs.writeFileSync(VJ, out);
  log(`  ↪ 지워진 축제 주소 넘김 ${keys.length}개 (vercel.json${revived ? ` · 다시 살아나 뺀 것 ${revived}` : ''})`);
  return keys.length;
}

module.exports = { record, sync, targetFor };