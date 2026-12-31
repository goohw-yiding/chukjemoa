// 축제모아 정적 사이트 빌드 스크립트
// 사용법: node build.js  (data/*.json 수정 후 재실행하면 페이지 재생성)
const fs = require('fs');
const romanize = require('./romanize');
const romanizeRegion = romanize.romanizeRegion;

const path = require('path');

// ⚠️ mixed content 차단 (2026-08-24) — TourAPI 이미지가 전부 `http://tong.visitkorea.or.kr` 로 온다.
//    실측: 489페이지에 7,106회, data/*.json 에는 3만 건 이상. Ahrefs 가 "HTTPS/HTTP mixed content 900건"으로 잡았다.
//    HTTPS 페이지가 HTTP 이미지를 부르면 브라우저가 차단하거나 주소창 자물쇠가 깨진다.
//    ✅ 같은 URL에 https 를 붙이면 그대로 200 이 온다(실측 확인).
//    ⭐ 개별 수정 금지 — 파일을 쓰는 지점이 25곳이라 하나씩 고치면 반드시 빠뜨린다.
//       데이터 파일은 그대로 두고 «파일로 나가는 순간» 한 곳에서 정규화한다.
//       festival.js 등 다른 모듈도 같은 fs 객체를 쓰므로 자동으로 함께 적용된다.
//       수집 스크립트가 다시 http 로 받아와도 출력에서 걸러지므로 재발하지 않는다.
const _origWriteFileSync = fs.writeFileSync;
fs.writeFileSync = function (file, data, ...rest) {
  if (typeof data === 'string' && data.indexOf('http://tong.visitkorea.or.kr') !== -1) {
    data = data.split('http://tong.visitkorea.or.kr').join('https://tong.visitkorea.or.kr');
  }
  // 2026-11-23: 빌드가 3번 연속 `Error: UNKNOWN (errno -4094) open …/index.html` 로 멈췄다(매번 다른 파일).
  //   방금 쓴 파일을 백신 실시간 감시·색인기가 잠깐 붙잡고 있을 때 덮어쓰면 윈도우가 거절한다 — 잠깐 뒤엔 풀린다.
  //   그래서 «파일로 나가는 한 곳»에서 짧게 기다렸다 다시 쓴다(최대 12번, 합쳐서 약 20초). 그래도 안 되면 원래 오류를 그대로 던진다.
  for (let _try = 0; ; _try++) {
    try { return _origWriteFileSync.call(fs, file, data, ...rest); }
    catch (e) {
      if (_try >= 12 || !/^(UNKNOWN|EBUSY|EPERM|EACCES)$/.test(e.code || '')) throw e;
      _writeRetry.n++; _writeRetry.files.push(String(file));
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 150 * (_try + 1));
    }
  }
};
const _writeRetry = { n: 0, files: [] };
process.on('exit', () => { if (_writeRetry.n) console.log(`⚠️ 쓰기 재시도 ${_writeRetry.n}번 (잠긴 파일을 기다렸다 다시 씀) — 예: ${_writeRetry.files.slice(0, 3).join(', ')}`); });

const ROOT = __dirname;
const SITE = 'https://chukjemoa.co.kr';
const SITE_NAME = '축제모아';
const ADSENSE = 'ca-pub-3293445488923111';

// 🏷 브랜드 신원 선언 (Organization + WebSite)
// 왜: 구글에서 「축제모아」로 검색하면 «우리가 1페이지에 아예 없고»(실측 0건),
//     travel-info.co.kr 이 1위다. 그 사이트는 title·h1·og:site_name·JSON-LD 전부 「축제모아」이고
//     alternateName 에 «ChukjeMoa»(우리 도메인 철자)까지 넣어 뒀다.
// 🚨 2026-09-14 AEO 실측이 더 나쁜 그림을 보여줬다 — Perplexity 응답에서 「축제모아」라는 이름에
//     붙은 각주의 실제 도메인 1위가 travel-info.co.kr(17건)이고 우리는 12건이다.
//     즉 AI가 「축제모아」라고 말할 때 절반 이상이 남의 사이트를 가리킨다.
// ⚠️ 그래서 2026-09-14에 이 블록을 파일 «맨 앞»으로 올리고 layout() 에 넣어 **전 페이지**에 박았다.
//     (그 전에는 홈에만 붙어 있었다 — /2026-10/ 같은 주력 페이지엔 Event + FAQPage 뿐이었다)
//     ⛔다시 아래로 내리지 말 것: layout() 보다 뒤에 두면 월별·장터 페이지 생성 시 TDZ 에러가 난다.
// ℹ️기대치는 낮게: 네이버 「축제모아」 검색량 월 40, GSC 90일 노출 13. 트래픽용이 아니라
//     «AI·지식패널에서 남의 사이트가 우리 이름으로 굳는 것»을 막는 용도다.
const BRAND_LD = [
  { '@context': 'https://schema.org', '@type': 'Organization',
    name: SITE_NAME, alternateName: ['Chukjemoa', 'chukjemoa.co.kr', 'Chukjemoa Festival Guide'],
    url: SITE + '/', logo: SITE + '/apple-touch-icon.png',
    email: 'goohw593@gmail.com',
    // 2026-11-03 장남 님 지시: 운영 주체 = 개인 운영자 «장사하는남자 장남 구희완» (구글 품질 판정 대응 — 누가 만드는지 명시)
    founder: { '@type': 'Person', name: '구희완', alternateName: '장사하는남자 장남', sameAs: ['https://blog.naver.com/goohw'] },
    description: '전국 축제·오일장(5일장) 일정을 공공데이터로 모아 월별·지역별로 정리하는 한국 축제 정보 사이트. 오일장 장날 계산과 무장애 여행 정보를 함께 제공한다.' },
  { '@context': 'https://schema.org', '@type': 'WebSite',
    name: SITE_NAME, alternateName: 'Chukjemoa', url: SITE + '/', inLanguage: 'ko-KR',
    publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE + '/' },
    potentialAction: { '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: SITE + '/search/?q={search_term_string}' },
      'query-input': 'required name=search_term_string' } }
].map(o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n');

// ⚠️ toISOString()은 UTC라 KST 오전 9시 이전에 빌드하면 날짜가 하루 밀린다(지난 축제가 남고 sitemap lastmod가 어제로 찍힘).
//    그래서 KST로 고정해서 뽑는다.
const TODAY = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
// 🧪 2026-12-15 오일장 제목 실험 — data/jangteo_title_exp.json 의 experiment 에 든 slug 만 새 제목(비우면 원복)
const JT_TITLE_EXP = (() => { try { return new Set(JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'jangteo_title_exp.json'), 'utf8')).experiment || []); } catch (e) { return new Set(); } })();
// 2026-11-03 구글 회복안 1차 정리 목록(layout 의 pruned · 사이트맵 NOINDEX_URLS 에서 쓴다)
const PRUNE_NOINDEX = new Set((() => { try { return JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'data', 'prune_noindex.json'), 'utf8')).paths || []; } catch (e) { return []; } })());

// ⭐ 데이터를 읽기 «전»에 위생 점검 겸 자동 수리를 돌린다.
//    수집 스크립트 하나가 다시 어긋나도(2026-08-18에 네 곳에서 어긋나 있었다) 사이트엔 틀린 값이 안 나간다.
//    반드시 아래 readFileSync 들보다 위에 있어야 한다.
require('./fix-data').repair();
require('./verify-content').merge();
// 🚫 2026-12-31 폐지·미개최 축제 차단(장남님: «완벽하게 잘못된 게 없도록») — 보성차밭빛축제가 미개최인데 «진행 중»으로 떴다.
//    ① 공공데이터 원본(festivals_api·cltur_fstvl)에서 폐지 줄을 «파일째» 뺀다 — 이 파일을 직접 읽는 생성기가 많아서.
//    ② 큐레이션(festivals.json)도 메모리에서 한 번 더 거른다(손편집·다른 경로로 다시 들어와도 안 나가게).
//    ③ 빌드 끝에 결과물(fest.json·fest-live.json·검색 데이터)을 다시 훑어 남아 있으면 빌드 실패로 끝낸다(배포 안 됨).
//    폐지 목록 = data/festival_cancelled.json + 로그 action 'cancel'·'removed'(ko-verified.cancelledNames). 재개최는 lifted 로 푼다.
const KVC = require('./ko-verified');
try { KVC.purgeFiles(); } catch (e) { console.log('⚠️ 폐지 축제 파일 정리 실패:', String(e.message).slice(0, 80)); }
const CANCELLED = KVC.cancelledNames();

const festivals = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/festivals.json'), 'utf8'))
  .filter(f => !(f && KVC.isCancelledTitle(f.name, CANCELLED) && (console.log(`🚫 폐지 축제 제외(festivals.json): ${f.name} — confirm-festivals.js --cancel 로 목록에서 빼야 함`), true)));
const markets = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/markets.json'), 'utf8'));
const posts = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/posts.json'), 'utf8'));
// 2026-09-23: 홈 「축제 가이드」·/blog/ 목록이 posts.json «추가 순서»로 나와 최신 글(9/20·9/17…)이 맨 아래에 묻혀 있었다.
//   목록 «표시»만 최신순 사본을 쓴다. 원본 순서는 건드리지 않는다 — guidePostByTitle(태그→글 매핑)이 원본 순서에 기대고 있다.
//   같은 날짜는 원래 순서 유지(안정 정렬). RSS(rssPosts)와 같은 기준.
const postsNewest = [...posts].sort((a, b) => String(b.date).localeCompare(String(a.date)));
let apiFests = [];
try { apiFests = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/festivals_api.json'), 'utf8')); }
catch (e) { console.log('⚠ festivals_api.json 없음 — 검색 데이터 비어있음 (node fetch-festivals.js 먼저 실행)'); }
let apiPets = [];
try { apiPets = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pets.json'), 'utf8')); }
catch (e) { console.log('⚠ pets.json 없음 — 반려견 여행지 데이터 비어있음 (node fetch-pets.js 먼저 실행)'); }
// 🌐 2026-09-30 외국어 축제 ↔ 한국어 교차검증 연결(intl-bridge.js) — 언어 파일을 읽기 «전에» 검증 날짜를 씌운다.
//    수집기가 파일을 새로 받아도 빌드마다 다시 씌우므로 사람 손이 필요 없다. 실패해도 빌드는 계속(원본 날짜 그대로).
try { require('./intl-bridge').run(); } catch (e) { console.log('⚠ intl-bridge 실패 — 외국어 날짜는 원본 그대로:', e.message); }
// ⭐ 언어별 선정(intl-picks.js) — 기계 검증을 통과한 근거로만 점수. 선정표·교차검증 대기열·조사자 우선순위를 매 빌드 갱신.
try { require('./intl-picks').pick(); } catch (e) { console.log('⚠ intl-picks 실패 — 선정표는 지난 것 그대로:', e.message); }
let apiFestsEn = [];
try { apiFestsEn = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/festivals_en.json'), 'utf8')); }
catch (e) { console.log('⚠ festivals_en.json 없음 — 영문 데이터 비어있음 (node fetch-festivals-en.js 먼저 실행)'); }
// 🛠 2026-09-30 영어 세션: 공식 발표로 확인한 날짜·한글 원제 교정(en-fix.js) — 허브·달력·상세가 같은 날짜를 보게
try { require('./en-fix').apply(apiFestsEn); } catch (e) { console.log('⚠ en-fix 적용 실패:', e.message); }
let apiAccessible = [];
try { apiAccessible = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/accessible.json'), 'utf8')); }
catch (e) { console.log('⚠ accessible.json 없음 — 무장애 데이터 비어있음 (node fetch-accessible.js 먼저 실행)'); }
let apiTrails = [];
try { apiTrails = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/trails.json'), 'utf8')); }
catch (e) { console.log('⚠ trails.json 없음 — 걷기길 데이터 비어있음 (node fetch-trails.js 먼저 실행)'); }
let apiValleys = [];
try { apiValleys = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/valleys.json'), 'utf8')); }
catch (e) { console.log('⚠ valleys.json 없음 — 계곡 데이터 비어있음 (node fetch-valleys.js 먼저 실행)'); }
let apiMaple = [];
try { apiMaple = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/maple.json'), 'utf8')); } catch (e) {}
let apiFlower = [];
try { apiFlower = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/flower.json'), 'utf8')); } catch (e) {}
let apiOnsen = [];
try { apiOnsen = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/onsen.json'), 'utf8')); } catch (e) {}
let apiStays = [];
try { apiStays = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/stays_ko.json'), 'utf8')); } catch (e) {}
let apiFestsJa = [];
try { apiFestsJa = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/festivals_ja.json'), 'utf8')); }
catch (e) { console.log('⚠ festivals_ja.json 없음 — 일문 데이터 비어있음 (node fetch-festivals-ja.js 먼저 실행)'); }
let apiFestsEs = [];
try { apiFestsEs = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/festivals_es.json'), 'utf8')); }
catch (e) { console.log('⚠ festivals_es.json 없음 — 스페인어 데이터 비어있음 (node fetch-festivals-es.js 먼저 실행)'); }
let apiFestsZh = [];
try { apiFestsZh = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/festivals_zh.json'), 'utf8')); }
catch (e) { console.log('⚠ festivals_zh.json 없음 — 중문 데이터 비어있음 (node fetch-festivals-zh.js 먼저 실행)'); }
let apiFestsTw = [];
try { apiFestsTw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/festivals_tw.json'), 'utf8')); }
catch (e) { console.log('⚠ festivals_tw.json 없음 — 번체(대만) 데이터 비어있음 (공공데이터포털에서 ChtService2 활용신청 후 node fetch-festivals-tw.js)'); }
let holidays = [];
try { holidays = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/holidays.json'), 'utf8')); }
catch (e) { console.log('⚠ holidays.json 없음 — 공휴일 데이터 비어있음 (node fetch-holidays.js 먼저 실행)'); }
let nearby = {};
try { nearby = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/nearby.json'), 'utf8')); }
catch (e) { console.log('⚠ nearby.json 없음 — 근처 가볼곳 데이터 비어있음 (node fetch-nearby.js 먼저 실행)'); }
let visitors = { ranked: [] };
try { visitors = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/visitors.json'), 'utf8')); }
catch (e) { console.log('⚠ visitors.json 없음 — 방문자수 데이터 비어있음 (node fetch-visitors.js 먼저 실행)'); }

// 다국어 hreflang 세트(데이터 있는 언어만 포함)
// tw = 중국어 번체(대만·홍콩). 대만은 2026 방한 3위(연 193만)인데 번체판이 없어서 신설.
// ⚠️ ChtService2는 공공데이터포털에서 별도 활용신청이 필요하다(키는 같아도 서비스별 승인).
const LANGS = ['en','ja','es','zh','tw'];
const LANG_DATA = { en: apiFestsEn, ja: apiFestsJa, es: apiFestsEs, zh: apiFestsZh, tw: apiFestsTw };
const HREFLANG = { zh: 'zh-Hans', tw: 'zh-Hant' };
function homeAlts() { const a = [{ hreflang: 'ko', href: '/' }]; LANGS.forEach(l => { if (LANG_DATA[l].length) a.push({ hreflang: HREFLANG[l] || l, href: '/' + l + '/' }); }); a.push({ hreflang: 'x-default', href: '/' }); return a; }
function searchAlts() { const a = [{ hreflang: 'ko', href: '/search/' }]; LANGS.forEach(l => { if (LANG_DATA[l].length) a.push({ hreflang: HREFLANG[l] || l, href: '/' + l + '/search/' }); }); a.push({ hreflang: 'x-default', href: '/search/' }); return a; }
// 🌏 2026-09-14 — hreflang 이 «한쪽에만» 붙어 있었다. /en/·/ja/ 에는 7개가 다 있는데
//    한국어 /jangteo/ 에는 아예 없었다(라이브 실측). hreflang 은 «양방향»이어야 구글이
//    언어 클러스터로 묶는다 — 한쪽만 있으면 서로 다른 사이트로 본다.
//    ⚠️ 없는 페이지를 가리키면 안 된다. 그래서 «그 언어판이 실제로 만들어진 경우»만 넣는다.
//       월별 페이지(/2026-10/)는 외국어판이 «없어서» 여기 못 넣는다 — 만들기 전엔 붙이지 말 것.
function pathAlts(koPath, langPath) {
  const a = [{ hreflang: 'ko', href: koPath }];
  LANGS.forEach(l => { if (LANG_DATA[l].length) a.push({ hreflang: HREFLANG[l] || l, href: langPath(l) }); });
  a.push({ hreflang: 'x-default', href: koPath });
  return a;
}
function jangteoAlts() { return pathAlts('/jangteo/', l => '/' + l + '/jangteo/'); }

const MONTHS = [
  { key: '2026-07', months: [7], label: '2026년 7월', short: '7월', emoji: '💦' },
  { key: '2026-08', months: [8], label: '2026년 8월', short: '8월', emoji: '🌊' },
  { key: '2026-09', months: [9], label: '2026년 9월', short: '9월', emoji: '🎆' },
  { key: '2026-10', months: [10], label: '2026년 10월', short: '10월', emoji: '🍁' },
  { key: '2026-11', months: [11], label: '2026년 11월', short: '11월', emoji: '🌾' },
  // ⚠️ 1월은 «빠진 게 아니라 여기에 합쳐져 있다»(months: [12, 1]). 그런데 카드 라벨이 「12월·겨울」이라
  //    사용자 눈에는 1월이 없어 보였다(장남 님 지적, 2026-08-31) → 라벨에 1월을 드러낸다.
  //    분리하지 않는 이유: 네이버 실측 검색량이 «1월축제 60/월»뿐이다(12월축제 280·겨울축제 870).
  //    얇은 페이지를 하나 더 만드는 것보다 겨울 한 장에 모으는 편이 낫다.
  { key: '2026-12', months: [12, 1], label: '2026년 12월~2027년 1월 겨울', short: '12·1월 겨울', emoji: '⛄' },
  // 2026-08-18: 월별 페이지가 사이트 최고 CTR(8.45%, GSC 59일)인데 6개뿐이었다 —
  // 2~6월은 페이지 자체가 없어 "내년 봄 축제"를 검색해도 도착할 곳이 없었다.
  // data/festivals.json에 apiFests(TourAPI 915건)에서 실제 봄 축제 70건을 골라 보강(_p11.js 로직,
  // 조건: 기간≤45일·개요≥80자·같은 시도 3건 상한). 기존 7~12월 페이지 로직·데이터는 그대로 둔다.
  // 2026-12-16: «1월축제» 네이버 검색이 철에는 월 2,210(8월 실측 60은 비수기 값) → 1월 페이지를 따로 둔다.
  //    12월 페이지(months [12,1])는 «12월축제» 46,800 한창이라 그대로 두고, 1월만 보는 페이지를 더한다.
  { key: '2027-01', months: [1], label: '2027년 1월', short: '1월', emoji: '❄️' },
  { key: '2027-02', months: [2], label: '2027년 2월', short: '2월', emoji: '⛄' },
  { key: '2027-03', months: [3], label: '2027년 3월', short: '3월', emoji: '🌱' },
  { key: '2027-04', months: [4], label: '2027년 4월', short: '4월', emoji: '🌸' },
  { key: '2027-05', months: [5], label: '2027년 5월', short: '5월', emoji: '🌷' },
  { key: '2027-06', months: [6], label: '2027년 6월', short: '6월', emoji: '🌿' },
];

const CAT_EMOJI = { '물놀이': '💦', '음악': '🎵', '음식': '🍜', '꽃': '🌸', '문화': '🎭', '불꽃': '🎆', '전통': '🏮', '빛': '✨', '눈': '⛄', '기타': '🎪' };
const CAT_IMG = { '물놀이': 'water', '음악': 'music', '음식': 'food', '꽃': 'flower', '문화': 'culture', '불꽃': 'firework', '전통': 'tradition', '빛': 'light', '눈': 'snow', '기타': 'etc' };
// ⚠️ 2026-08-10: 카테고리 일러스트가 10장뿐이라 같은 그림이 계속 반복되고 전부 붉은 톤이라
//    목록이 답답해 보였다(장남님 지적). 카테고리마다 색을 완전히 다르게 잡아 새로 만들고,
//    많이 쓰이는 카테고리는 변형을 2개씩 둬서 나란히 있어도 같은 그림이 안 뜨게 한다.
//    (사진이 있는 축제는 원래대로 실사 사진이 우선이다 — 이건 사진 없는 40개용 폴백이다)
const CAT_VARIANTS = { water: 2, music: 2, food: 2, flower: 2, culture: 4, firework: 1, tradition: 3, light: 2, snow: 2, etc: 3 };
// ⚠️ 이름 해시만 쓰면 같은 카테고리 두 장이 나란히 붙을 때 우연히 같은 그림이 나온다(실측: 변산비치펍·대전0시).
//    카드 목록은 순서대로 그려지므로, **카테고리별 회전 카운터**를 쓰면 인접 중복이 원천 차단된다.
const _catTurn = {};
function catImgTurn(f) {
  const key = CAT_IMG[f.category] || 'etc';
  const n = CAT_VARIANTS[key] || 1;
  const i = (_catTurn[key] = (_catTurn[key] || 0) + 1) - 1;
  return '/img/cat2-' + key + '-' + 'abcd'[i % n] + '.webp';
}
// og:image·JSON-LD 처럼 **고정되어야 하는 자리**는 이름 해시로 뽑는다(공유 썸네일이 매번 바뀌면 안 된다)
function catImgOf(f) {
  const key = CAT_IMG[f.category] || 'etc';
  const n = CAT_VARIANTS[key] || 1;
  let h = 0; const s2 = String(f.name || f.title || '');
  for (let i = 0; i < s2.length; i++) h = (h * 31 + s2.charCodeAt(i)) >>> 0;
  return '/img/cat2-' + key + '-' + 'abcd'[h % n] + '.webp';
}

// ---------- 실사진 매칭 (큐레이션 축제 ↔ 공공데이터 이미지) ----------
function normTitle(s) {
  return String(s || '')
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .replace(/축제|페스티벌|festival/gi, '')
    .replace(/[\s·・…,'"’”“\-~!?]/g, '')
    .toLowerCase();
}
const API_IMG_INDEX = {};
apiFests.forEach(a => {
  if (a.img && String(a.img).trim()) {
    const n = normTitle(a.title);
    if (n.length > 1 && !API_IMG_INDEX[n]) API_IMG_INDEX[n] = a.img;
  }
});
// 큐레이션 축제 → 공공데이터 축제 객체 매칭(개요·공식홈피·근처 enrich용)
const API_BY_NORM = {};
apiFests.forEach(a => { const n = normTitle(a.title); if (n.length > 1 && !API_BY_NORM[n]) API_BY_NORM[n] = a; });
function apiMatch(f) {
  const n = normTitle(f.name); if (!n) return null;
  if (API_BY_NORM[n]) return API_BY_NORM[n];
  for (const k in API_BY_NORM) { if (k.length >= 5 && n.length >= 5 && (k.includes(n) || n.includes(k))) return API_BY_NORM[k]; }
  return null;
}
// HTML 속성값 안전 이스케이프(따옴표 포함)
function escA(s) { return esc(s).replace(/"/g, '&quot;'); }
// 큐레이션 축제(festivals.json)의 실사진 URL을 반환. 확신 매칭만 실사진, 없으면 null.
function realImgOf(f) {
  const n = normTitle(f.name);
  if (!n) return null;
  if (API_IMG_INDEX[n]) return API_IMG_INDEX[n];
  // 안전한 포함 매칭: 짧은 쪽 길이 5자 이상일 때만
  for (const k in API_IMG_INDEX) {
    if (k.length >= 5 && n.length >= 5 && (k.includes(n) || n.includes(k))) return API_IMG_INDEX[k];
  }
  return null;
}
// 카드 썸네일 URL(실사진 우선, 카테고리 폴백)
function thumbOf(f) {
  return realImgOf(f) || catImgTurn(f);
}
// JSON-LD·OG용 절대 이미지 URL
function absImgOf(f) {
  const r = realImgOf(f);
  if (r) return r.replace(/^http:/, 'https:');
  return SITE + catImgOf(f);
}
// ---------- og:image ----------
// 109페이지 전부 og:image가 없어서 카톡·SNS·숏폼에 링크를 붙여도 썸네일이 안 떴다.
// 페이지 성격에 맞는 대표 이미지를 자동으로 물린다. 개별 지정은 layout opts.ogImage로.
// 🖼 2026-09-23: 축제 상세와 월별 허브가 «둘 다 hero.webp」라, 네이버 블로그에 링크 카드를
//    두 개 붙이면 같은 등불 사진이 두 번 떴다(장남 님 실측). 공유 썸네일은 페이지마다 달라야 한다.
//    ⚠️ 관광공사 사진은 외부 절대 URL 이다 — SITE 를 앞에 붙이면 깨진다. 여기서 갈라 준다.
// 🖼 2026-11-04 장남 님 «이렇게 계속 나와»: 11/2에 hero.webp 를 밝은 억새 사진으로 바꿨는데 네이버 블로그 링크 카드는
//    계속 옛 «밤 등불» 사진을 보여 줬다. 네이버는 og:image 를 «주소»로 기억하므로 파일만 바꾸면 안 바뀐다.
//    → 우리 이미지 주소 끝에 파일 내용의 지문(?v=)을 붙인다. 그림이 바뀌면 주소가 바뀌어 네이버·카톡이 새로 받는다.
const OG_VER = {};
const ogVer = p => {
  if (OG_VER[p] !== undefined) return OG_VER[p];
  try { OG_VER[p] = '?v=' + require('crypto').createHash('md5').update(fs.readFileSync(path.join(__dirname, String(p).replace(/^\//, '').split('?')[0]))).digest('hex').slice(0, 8); }
  catch (e) { OG_VER[p] = ''; }
  return OG_VER[p];
};
const ogAbs = (x, SITE_) => /^https?:/i.test(String(x)) ? String(x).replace(/^http:/, 'https:') : SITE_ + x + (/\?/.test(String(x)) ? '' : ogVer(x));
function ogImageFor(urlPath) {
  const u = String(urlPath || '/');
  if (/^\/valley\//.test(u) || /\/trend\/valley\//.test(u)) return '/img/cat2-water-b.webp';
  if (/^\/maple\//.test(u) || /\/trend\/maple\//.test(u)) return '/img/cat2-tradition-b.webp';
  if (/^\/flower\//.test(u) || /\/trend\/flower\//.test(u)) return '/img/cat2-flower-a.webp';
  if (/^\/onsen\//.test(u) || /\/trend\/onsen\//.test(u)) return '/img/cat2-light-b.webp';
  if (/^\/jangteo\//.test(u)) return '/img/jangteo.webp';
  if (/^\/trails\//.test(u)) return '/img/olle1-07-coast.webp';
  if (/^\/blog\/jeju-olle/.test(u)) return '/img/olle1-01-daepyo.webp';
  if (/^\/2026-1[12]\//.test(u) || /^\/2027-0[12]\//.test(u)) return '/img/cat2-snow-a.webp';
  if (/^\/2026-0[678]\//.test(u)) return '/img/cat2-water-a.webp';
  if (/^\/2026-09\//.test(u)) return '/img/cat2-food-a.webp';     // 9월 = 수확·먹거리
  if (/^\/2026-10\//.test(u)) return '/img/maple-fallback.webp';  // 10월 = 단풍
  if (/^\/2026-0[345]\//.test(u) || /^\/2027-0[345]\//.test(u)) return '/img/cat2-flower-a.webp';
  if (/^\/winter\//.test(u)) return '/img/cat2-snow-b.webp';
  if (/^\/maple\//.test(u)) return '/img/maple-fallback.webp';
  if (/^\/holiday\//.test(u)) return '/img/cat2-firework-a.webp';
  if (/^\/pet\//.test(u)) return '/img/cat2-etc-a.webp';
  return '/img/hero.webp';
}

// Event 스키마의 description — 서치콘솔이 '누락되었습니다'로 잡던 항목(2026-08-06, 15건).
// 공공데이터에 개요(ov)가 없는 축제가 많아 없으면 일정·장소로 한 문장을 만들어 채운다.
function evDesc(f) {
  const ov = String(f.ov || f.desc || '').trim();
  if (ov.length >= 10) return ov;
  const loc = [f.sido, f.sigungu].filter(Boolean).join(' ');
  const d = String(f.start || '').replace(/(\d{4})(\d{2})(\d{2})/, '$1년 $2월 $3일');
  const e = String(f.end || '').replace(/(\d{4})(\d{2})(\d{2})/, '$1년 $2월 $3일');
  return `${f.title || f.name}${loc ? ' — ' + loc + '에서' : ''} ${d}${e && e !== d ? '부터 ' + e + '까지' : ''} 열리는 축제입니다. 일정·장소·요금은 주최 측 사정으로 변경될 수 있으니 방문 전 확인하세요.`;
}

// schema.org Event JSON-LD 배열 문자열 생성
// urlOf(f) — 그 축제의 «고유 URL»을 돌려주는 함수(선택). 안 주면 예전처럼 /search/ 로 떨어진다.
function eventsJsonLd(list, urlOf) {
  const items = list.map(f => {
    const o = {
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: f.name,
      startDate: f.start,
      endDate: f.end,
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: {
        '@type': 'Place',
        name: f.place || (f.region + ' ' + f.city),
        address: {
          '@type': 'PostalAddress',
          addressRegion: f.region,
          addressLocality: f.city,
          streetAddress: f.place,
          addressCountry: 'KR'
        }
      },
      image: [absImgOf(f)],
      description: evDesc(f),
      // ⚠️ 2026-09-09까지 여기가 «전부» /search/ 였다. 홈에 Event 9개가 실려 나가는데
      //    9개가 모두 같은 URL을 가리키면 구글이 개별 이벤트로 안 본다.
      //    개별 축제 페이지가 있으면 그쪽을, 없으면 그 달 페이지를 가리킨다.
      url: (typeof urlOf === 'function' && urlOf(f)) || (SITE + '/search/')
    };
    return o;
  });
  return items.map(o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n');
}

// 지역별 대표 좌표 (내 주변 축제·날씨 배지용, "region|city" 키)
const COORDS = {
  '강원|강릉시': [37.75, 128.90], '강원|동해시': [37.52, 129.11], '강원|양양군': [38.07, 128.63],
  '강원|영월군': [37.18, 128.46], '강원|원주시': [37.34, 127.95], '강원|인제군': [38.07, 128.17],
  '강원|정선군': [37.38, 128.66], '강원|춘천시': [37.88, 127.73], '강원|태백시': [37.16, 128.99],
  '강원|평창군': [37.37, 128.39], '강원|홍천군': [37.70, 127.89], '강원|화천군': [38.11, 127.71],
  '경기|가평군': [37.83, 127.51], '경기|수원시': [37.26, 127.03], '경기|시흥시': [37.38, 126.80],
  '경기|안성시': [37.01, 127.27], '경기|이천시': [37.27, 127.44], '경기|파주시': [37.76, 126.78],
  '경기|평택시': [36.99, 127.11],
  '경남|거제시': [34.88, 128.62], '경남|거창군': [35.69, 127.91], '경남|진주시': [35.18, 128.11],
  '경남|통영시': [34.85, 128.43], '경남|합천군': [35.57, 128.17],
  '경북|경산시': [35.83, 128.74], '경북|봉화군': [36.89, 128.73], '경북|안동시': [36.57, 128.73],
  '경북|포항시': [36.02, 129.36],
  '광주|동구': [35.15, 126.92],
  '대구|달서구': [35.83, 128.53], '대구|동구': [35.89, 128.64],
  '대전|중구': [36.33, 127.42],
  '부산|사상구': [35.15, 128.99], '부산|사하구': [35.10, 128.97], '부산|서구': [35.10, 129.02],
  '부산|수영구': [35.15, 129.11], '부산|중구': [35.10, 129.03],
  '서울|관악구': [37.48, 126.95], '서울|마포구': [37.56, 126.91], '서울|서초구': [37.48, 127.03],
  '서울|송파구': [37.51, 127.11], '서울|영등포구': [37.53, 126.90], '서울|종로구': [37.57, 126.98],
  '서울|중구': [37.56, 126.99],
  '세종|조치원읍': [36.60, 127.30],
  '울산|중구': [35.57, 129.33],
  '인천|남동구': [37.45, 126.73], '인천|연수구': [37.41, 126.68],
  '전남|담양군': [35.32, 126.99], '전남|무안군': [34.99, 126.48], '전남|보성군': [34.77, 127.08],
  '전남|순천시': [34.95, 127.49], '전남|장흥군': [34.68, 126.91], '전남|함평군': [35.07, 126.52],
  '전남|해남군·진도군': [34.57, 126.60],
  '전북|김제시': [35.80, 126.88], '전북|무주군': [36.01, 127.66], '전북|부안군': [35.73, 126.73],
  '전북|임실군': [35.62, 127.29], '전북|전주시': [35.82, 127.15], '전북|정읍시': [35.57, 126.86],
  '전북|진안군': [35.79, 127.42],
  '제주|서귀포시': [33.25, 126.56], '제주|제주시': [33.50, 126.53],
  '충남|공주시·부여군': [36.37, 127.02], '충남|금산군': [36.11, 127.49], '충남|논산시': [36.19, 127.10],
  '충남|보령시': [36.33, 126.61], '충남|부여군': [36.28, 126.91], '충남|서산시': [36.78, 126.45],
  '충남|청양군': [36.46, 126.80],
  '충북|괴산군': [36.82, 127.79], '충북|영동군': [36.17, 127.78],
};
const REGION_CENTER = {
  '서울': [37.55, 126.99], '경기': [37.29, 127.05], '인천': [37.45, 126.70], '강원': [37.78, 128.40],
  '충남': [36.55, 126.80], '충북': [36.63, 127.49], '대전': [36.35, 127.38], '세종': [36.48, 127.29],
  '전남': [34.95, 126.90], '전북': [35.72, 127.15], '광주': [35.16, 126.85], '경남': [35.24, 128.25],
  '경북': [36.35, 128.70], '대구': [35.87, 128.60], '울산': [35.54, 129.31], '부산': [35.14, 129.05],
  '제주': [33.38, 126.55],
};
function coordOf(f) {
  return COORDS[f.region + '|' + f.city] || REGION_CENTER[f.region] || [36.5, 127.8];
}

function fmtDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return `${y}.${m}.${d}`;
}
function fmtRange(f) {
  return f.start === f.end ? fmtDate(f.start) : `${fmtDate(f.start)} ~ ${fmtDate(f.end)}`;
}
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

[apiValleys, apiMaple, apiFlower, apiOnsen].forEach(normalizeSido);

// ---------- 쿠팡 파트너스 ----------
// ★ 제휴링크 교체는 아래 items[].url 한 줄씩만 바꾸면 전 사이트에 반영됩니다.
//   url이 비어 있으면 일반 쿠팡 검색 URL로 폴백(=수수료 없음). 발급 후 반드시 채울 것.
//   발급법: partners.coupang.com → 링크 생성 → '검색결과 링크'에 q 값 입력 → 생성된 https://link.coupang.com/a/XXXX 붙여넣기
//   own:true      자사(쿠웅샵) 판매 — 제휴가 아니므로 고지문구·rel이 다르고 nt_* 유입 파라미터가 붙는다.
//   bySeason:{}   계절별로 다른 상품을 노출한다(값 = items의 다른 키). 없으면 연중 동일.
//   up:[]         함께 파는 부속품(업셀). 메인 버튼 아래 작은 알약 링크로 붙는다. upT = 그 링크 문구.
//
// 🏭 2026-09-14 추가 — 소싱 판단을 위한 두 칸. 제휴(쿠팡) 항목에만 의미가 있다.
//   pid:'12345678'  쿠팡 «상품번호». 제휴 단축링크(link.coupang.com/a/XXXX)에는 상품번호가 없어서
//                   파트너스 실적 리포트(주문·수익)와 우리 클릭을 맞출 방법이 이것뿐이다.
//                   상품 페이지 주소 coupang.com/vp/products/«이 숫자» 에서 그대로 베낀다.
//                   비워 두면 「무엇이 팔렸는지」를 영영 모른다 — 링크만 받지 말고 번호도 같이 받을 것.
//   cat:'보냉'      소싱 묶음. 한 상품의 클릭은 적어도 묶음으로 세면 신호가 빨리 온다.
//   ⟶ `node _cpdump.js` 가 이 값들을 data/coupang_map.json 으로 뽑고,
//      `py -3 _sourcing.py` 가 GA4 클릭 + 쿠팡 전환을 붙여 소싱 후보를 판정한다.

// 빌드 시각을 KST로 고정한다. Vercel 빌드는 UTC라 그냥 getMonth()를 쓰면 월말·월초에 한 달 밀린다.
const KST_NOW = new Date(Date.now() + 9 * 3600 * 1000);
const NOW_MONTH = KST_NOW.getUTCMonth() + 1;
// ⚠️ 2026-08-31 발견: 8월 31일에 「9월 4일 개막」 축제를 보는 사람에게 넥쿨러(여름 냉감)를 권하고 있었다.
//    사람은 «오늘»이 아니라 «갈 날»을 기준으로 물건을 산다. 그래서 상품 계절은 닷새 앞을 본다.
//    월말에 다음 계절로 미리 넘어가고, 월초엔 아무 영향이 없다.
const SEASON_AT = new Date(KST_NOW.getTime() + 5 * 86400 * 1000);
const SEASON_MONTH = SEASON_AT.getUTCMonth() + 1;
const NOW_SEASON = SEASON_MONTH >= 3 && SEASON_MONTH <= 5 ? 'spring'
  : SEASON_MONTH >= 6 && SEASON_MONTH <= 8 ? 'summer'
    : SEASON_MONTH >= 9 && SEASON_MONTH <= 11 ? 'autumn' : 'winter';

const COUPANG = {
  enabled: true,
  disc: '※ 이 링크는 쿠팡 파트너스 활동의 일환으로, 구매 시 일정 수수료를 제공받습니다.',
  // own:true 인 항목은 자사(쿠웅샵) 판매 상품 — 제휴가 아니므로 고지문구·rel이 다르다
  discOwn: '※ 축제모아를 운영하는 쿠웅샵에서 직접 판매하는 상품입니다.',
  // 스마트스토어 통계 > 마케팅분석 > 사용자정의채널 에서 유입을 구분하는 값
  nt: { source: 'chukjemoa', medium: 'site' },
  items: {
    festival: { ico: '🪵', t: '축제·나들이 갈 때', s: '3단 폴딩 캠핑테이블 · 120x60cm', own: true, q: '캠핑테이블', url: 'https://brand.naver.com/guung/products/4972833368',
                // 여름은 bySeason으로 일괄 교체하지 않는다 — 물축제만 썬캡, 나머지는 캠핑테이블(FEST_BB_WATER 참고)
                // 2026-08-31: 가을을 추가했다. 9~10월 월별 페이지는 이미 스툴(앉을 자리)을 쓰는데
                //   축제 모달 기본값만 캠핑테이블로 남아 «같은 사이트에서 계절이 어긋나» 보였다.
                //   음식·수산물 축제는 FEST_KIND 가 'festival'을 직접 지정하므로 여기 영향을 받지 않는다.
                bySeason: { winter: 'tripcost', spring: 'flower', autumn: 'festseat' } },
    // 가을 축제 기본 — maple 과 같은 상품이지만 「단풍 보면서」라는 말이 축제 모달엔 안 맞아 문구만 따로 둔다
    //   2026-09-11: 업셀에 돗자리(flower)를 넣었다. 「앉을 데가 없다」는 같은 불편의 두 가지 답이
    //   의자와 «자리»인데, 돗자리는 75장에만 붙어 있었고 스툴은 927장이었다(실측).
    //   메인은 그대로 스툴이다 — 객단가가 높고 이미 도는 자리라 뒤집지 않는다.
    festseat: { ico: '🪑', t: '축제장엔 앉을 데가 없습니다', s: '접어서 드는 폴딩 스툴 + 메쉬백', own: true, q: '폴딩 스툴', url: 'https://brand.naver.com/guung/products/13026204364',
                up: ['gakline', 'flower', 'chairs'] },
    // 🧺 2026-09-11 — 문구를 계절 중립으로 바꿨다.
    //   왜: 「봄꽃 나들이 준비물」이 9월 「별바다부산 나이트 캠크닉」·「경기정원문화박람회」에
    //   그대로 걸려 있었다(라이브 실측). /flower/ 도 지금은 코스모스·억새·핑크뮬리를 싣는데 봄 문구였다.
    //   이 항목은 봄 페이지 전용이 아니라 «자리를 깔고 앉는 모든 자리»에서 불린다 —
    //   축제상세(피크닉·캠크닉·잔디밭·소풍) · /flower/ · /maple/ 업셀 · /valley/ 업셀 · 가을 축제 업셀.
    //   ⚠️ 계절 이름을 다시 넣지 말 것. 넣으려면 bySeason 으로 «다른 키»를 만들어야 한다
    //      (renderBuyBox 는 seasonKey 를 적용하지 않는다 — 호출부만 적용한다).
    //   상품명: 「쿠웅 피크닉매트 대형 방수 돗자리 150x200 접이식 체크」 3색 · 7,900원
    //   검색량(네이버 월): 돗자리 27,940 · 피크닉매트 7,240 · 피크닉돗자리 5,900 — 작은 수요가 아니다.
    flower:   { ico: '🧺', t: '자리 깔고 앉으려면', s: '대형 방수 돗자리 150x200 · 접이식 · 3색', own: true, q: '피크닉매트', url: 'https://brand.naver.com/guung/products/13737049813',
                upT: '🧺 방수 돗자리 150x200 — 잔디·흙바닥에 그냥 앉지 않게' },
    maple:    { ico: '🪑', t: '단풍 보면서 앉아 쉴 자리', s: '접어서 드는 폴딩 스툴 + 메쉬백', own: true, q: '캠핑의자', url: 'https://brand.naver.com/guung/products/13026204364',
                up: ['gakline', 'chairs', 'flower'] },
    // 걷기길 39페이지 — 자사 걷기용품이 아직 없어 제휴로 채운다. 등산스틱·무릎보호대는 발주 완료라 입고되면 자사로 교체.
    trails:   { ico: '🥾', t: '걷기 여행 준비물', s: '발 편한 하이탑 쿠션 등산화', q: '등산화',
                pid: '8252113487', cat: '걷기', url: 'https://link.coupang.com/a/g3nHRKMzi8',
                up: ['pole', 'knee', 'jang_shoes'] },
    // 20인치가 24인치보다 잘 팔린다(64개·177만 vs 34개·108만). 사이즈 선택은 검색 업셀로.
    tripcost: { ico: '🧳', t: '떠나기 전에, 가방부터', s: '초경량 여행 캐리어 20인치', own: true, q: '초경량 캐리어', url: 'https://brand.naver.com/guung/products/13159625424',
                up: ['carriers', 'passport', 'nametag'] },
    car:      { ico: '🚗', t: '장거리 운전 전에', s: '무선충전 거치대 15W · 송풍구형', q: '차량용 휴대폰 거치대',
                pid: '5498366788', cat: '차량', url: 'https://link.coupang.com/a/g3n8DzK8lw' },
    // 5색 동일가(12,900)인데 엑셀은 레드 119개=222만으로 계산이 안 맞는다(과거 고가 시절 매출로 추정).
    //   리뷰 수(네이비70 · 블루28 · 블랙17 · 레드13 · 와인9)와 최근 판매일 모두 네이비 우위 → 메인은 네이비 유지.
    // 🧊 2026-09-15 추가 — 오일장은 트래픽 1위(28일 34.4%·3,575세션)인데 붙은 상품이 카트 하나뿐이었다.
    //    메인은 «자사» 카트를 지킨다(제휴 수수료 1~3% vs 자사 마진). 보냉백은 업셀 알약으로 붙인다.
    //    겨울에는 보온보냉으로 바꾼다 — 12월 장에서 사는 건 어묵·호빵이지 생선이 아니다.
    //    ⚠️ renderBuyBox 는 업셀에 bySeason 을 «적용하지 않는다». 그래서 여기서 계절을 직접 고른다.
    jangteo:  { ico: '🛒', t: '장 보러 갈 때 손이 편하려면', s: '바퀴달린 접이식 장보기 카트 · 5색', own: true, q: '바퀴달린 장바구니', url: 'https://brand.naver.com/guung/products/12580509879',
                up: ['jangcolors', NOW_SEASON === 'winter' ? 'jang_warm' : 'jang_cooler', 'jang_coin'] },
    // 🔴 pid 가 비어 있다 — 쿠팡 «상품번호». 제휴 단축링크에는 번호가 없어서, 이게 없으면
    //    파트너스 실적 리포트(주문·수익)와 우리 클릭을 맞출 수 없다 = 무엇이 팔렸는지 영영 모른다.
    //    상품 페이지 주소 coupang.com/vp/products/«숫자» 에서 베껴 넣을 것. (2026-09-15 미확보)
    //    문구도 용량을 확인하면 「25L」처럼 숫자를 넣어 다시 쓴다 — 지금은 확인한 것만 적었다.
    jang_cooler: { ico: '🧊', t: '장에서 산 것, 상하지 않게', s: '보냉백 — 생선·고기·나물 담아 오는 길',
                q: '보냉백', cat: '보냉', pid: '', url: 'https://link.coupang.com/a/g2ct2IV5Vs',
                upT: '🧊 보냉백 — 차까지 걸어가는 동안 상하지 않게' },
    jang_warm: { ico: '🧊', t: '겨울 장에서 산 것, 식지 않게', s: '보온·보냉 겸용 가방',
                q: '보온보냉백', cat: '보냉', pid: '', url: 'https://link.coupang.com/a/g2cDvB1vXM',
                upT: '🧊 보온보냉백 — 따뜻한 것도 찬 것도' },
    // 파라솔 3색 중 레드 스트라이프가 최다판매(161개·346만) — 베이지/옐로우는 스토어 검색으로 흡수
    valley:   { ico: '⛱️', t: '계곡 자리에 그늘 하나', s: '각도·높이 조절 UV차단 파라솔 · 3색', own: true, q: '그늘막 파라솔', url: 'https://brand.naver.com/guung/products/10181585601',
                up: ['psbases', 'aqua', 'pstray'], bySeason: { autumn: 'maple', winter: 'tripcost' } },
    // ⚠️ 2026-09-15 상품 성격이 바뀌었다 — 「여행용 타월」 → 「일회용 수건 10개입」. 문구도 같이 고쳤다.
    onsen:    { ico: '🧖', t: '온천 갈 때 챙기면 좋은 것', s: '일회용 수건 중형 10개입', q: '여행용 수건',
                pid: '8987770865', cat: '온천', url: 'https://link.coupang.com/a/g3nMCH5vCC',
                up: ['onsen_kit'] },
    pet:      { ico: '🐾', t: '반려견과 떠난다면', s: '반려동물 이동가방', q: '강아지 이동가방',
                pid: '8443635891', cat: '반려', url: 'https://link.coupang.com/a/g3n3ze62xg',
                up: ['pet_bottle'] },
    // ↓ 아래 3종은 단독 페이지가 없고 bySeason·up 을 통해서만 노출된다(쿠웅샵 자사상품)
    suncap:   { ico: '🧢', t: '물축제 가는 날, 얼굴은 지키고', s: '투명썬캡 · 자외선 86.3% 차단(FITI 시험 성적)', own: true, q: '투명썬캡', url: 'https://brand.naver.com/guung/products/4545903063' },
    psbase:   { ico: '🪣', t: '계곡 바닥엔 파라솔이 안 꽂힙니다', s: '물·모래 채우는 파라솔 받침대 20kg', own: true, q: '파라솔 물통 받침대', url: 'https://brand.naver.com/guung/products/10227650214',
                upT: '🪣 물통 받침대 20kg — 돌바닥·모래에도 세워집니다' },
    aqua:     { ico: '🩴', t: '계곡 돌바닥, 맨발은 위험합니다', s: '미끄럼 방지 아쿠아슈즈 230~270', own: true, q: '아쿠아슈즈', url: 'https://brand.naver.com/guung/products/13302370033',
                upT: '🩴 아쿠아슈즈 — 이끼 낀 돌에서 안 미끄러집니다' },
    pstray:   { ico: '🥤', t: '파라솔에 끼우는 테이블', s: '다용도 파라솔 트레이 · 컵홀더', own: true, q: '파라솔 트레이', url: 'https://brand.naver.com/guung/products/10258766453',
                upT: '🥤 파라솔 트레이 — 음료·핸드폰 놓을 데가 생깁니다' },
    // 잔디·모래처럼 단단한 바닥용. 물통받침대와 성격이 달라 별도 항목으로 둔다.
    psteel:   { ico: '🔩', t: '단단한 바닥이라면', s: '스틸 사각 파라솔 받침대 · 3단 지름조절', own: true, q: '스틸 파라솔 받침대', url: 'https://brand.naver.com/guung/products/10240115222',
                upT: '🔩 스틸 사각 받침대 — 잔디·데크에 고정' },
    // 받침대는 바닥에 따라 골라야 해서 3종(물통20kg·스틸고정·튜브8.5kg)을 스토어 검색 한 칸으로 묶는다.
    //   페이지당 업셀 2~3칸 원칙을 지키면서 3개 상품을 다 노출하는 방법. 개별키(psbase/psteel)는 블로그용으로 남겨둠.
    psbases:  { ico: '🪣', t: '계곡 바닥엔 파라솔이 안 꽂힙니다', s: '파라솔 받침대 3종 · 물통 20kg / 스틸 고정 / 튜브 8.5kg', own: true, q: '파라솔 받침대',
                url: 'https://brand.naver.com/guung/search?q=' + encodeURIComponent('파라솔 받침대'),
                upT: '🪣 받침대 고르기 — 물통 20kg · 스틸 고정 · 튜브 8.5kg' },
    // 투명(86.3%)이 345개로 더 팔린다 = 사람들은 차단율보다 투명을 고른다. 그래서 98.1%는 메인이 아닌 업셀.
    suncap98: { ico: '🧢', t: '더 강하게 막고 싶다면', s: '썬캡 워터밤 · 자외선 98.1% 차단(FITI 시험 성적)', own: true, q: '썬캡', url: 'https://brand.naver.com/guung/products/4545903062',
                upT: '🧢 98.1% 차단형 — 자외선을 더 막습니다' },
    // ⛔ 2026-08-31 노출 중단 — 장남 님 판단(「상품이 별로」). 2026년 입고 후 8월 내내 여름 자리에
    //    붙여 봤지만 2개 판매에 그쳤다. 항목은 남겨 두되 **어느 목록에서도 참조하지 않는다.**
    //    ⚠️ 다시 붙일 거면 상품을 바꾼 다음에 붙일 것 — 자리가 없어서 안 팔린 게 아니었다.
    necool:   { ico: '❄️', t: '더위, 목부터 식히세요', s: 'PCM 넥쿨러 아이스넥링 · 28도에서 다시 언다', own: true, q: '넥쿨러', url: 'https://brand.naver.com/guung/products/13490127630',
                retired: true,
                upT: '❄️ PCM 넥쿨러 — 28도에서 다시 얼어 반복 사용' },
    // 오일장 — 카트 5색은 검색 한 칸으로, 폴딩박스는 '장 본 걸 담아 온다'는 다음 행동
    jangcolors: { ico: '🎨', t: '색상 고르기', s: '장보기카트 5색 · 네이비/레드/블랙/블루/와인', own: true, q: '장보기카트',
                url: 'https://brand.naver.com/guung/search?q=' + encodeURIComponent('장보기카트'),
                upT: '🎨 색상 고르기 — 네이비 · 레드 · 블랙 · 블루 · 와인' },
    // 여행준비 — 20/24/세트는 검색 한 칸, 네임택·여권지갑은 2026년 입고인데 노출 자리가 없던 것
    carriers: { ico: '📏', t: '사이즈 고르기', s: '20인치 · 24인치 · 20+24 세트', own: true, q: '여행캐리어',
                url: 'https://brand.naver.com/guung/search?q=' + encodeURIComponent('캐리어'),
                upT: '📏 사이즈 고르기 — 20인치 · 24인치 · 두 개 세트' },
    passport: { ico: '🛂', t: '여권은 따로 챙기세요', s: '여권지갑 케이스 · RFID 차단 자석형', own: true, q: '여권지갑', url: 'https://brand.naver.com/guung/products/13302183883',
                upT: '🛂 여권지갑 RFID 차단 — 스캔 도난을 막습니다' },
    nametag:  { ico: '🏷️', t: '수하물 찾을 때', s: '캐리어 네임택 러기지택', own: true, q: '캐리어 네임택', url: 'https://brand.naver.com/guung/products/13302496481',
                upT: '🏷️ 네임택 — 컨베이어에서 내 가방을 바로 찾습니다' },
    // 축제 좌석 — [gak] 페스티벌 3종(세트·스툴 단품·메쉬백 단품)은 검색 한 칸으로 묶는다
    gakline:  { ico: '🪑', t: '세트로 살까 단품으로 살까', s: '[gak] 페스티벌 · 메쉬백&스툴 세트 / 스툴 단품 / 메쉬백 단품', own: true, q: '페스티벌 스툴',
                url: 'https://brand.naver.com/guung/search?q=' + encodeURIComponent('페스티벌'),
                upT: '🪑 세트 · 스툴 단품 · 메쉬백 단품 — 골라 담기' },
    // 스툴은 등받이가 없다. 오래 앉는 축제엔 등받이 의자가 객단가도 높다(34개·235만, 개당 6.9만)
    chairs:   { ico: '💺', t: '오래 앉을 거라면 등받이', s: '접이식 테라스 폴딩 캠핑의자 · 4색', own: true, q: '접이식 캠핑의자', url: 'https://brand.naver.com/guung/products/11585759983',
                upT: '💺 등받이 폴딩 의자 — 스툴보다 오래 앉습니다' },
    // ⛰️ 명산 페이지용(가을 등산). 걷기길 자사상품이 없어 우선 스툴로 대응 — 걷기용품 소싱되면 교체
    mountain: { ico: '🪑', t: '정상에서 앉아 쉴 자리', s: '접어서 드는 폴딩 스툴 + 메쉬백', own: true, q: '폴딩 스툴', url: 'https://brand.naver.com/guung/products/13026204364',
                up: ['pole', 'knee'] },

    // ───── 자사 상품이 없는 자리를 우선 쿠팡으로 메운 것 (2026-08-10) ─────
    // ⚠️ url 이 비어 있으면 일반 쿠팡 검색으로 폴백한다 = 링크는 살아 있지만 **수수료가 안 붙는다.**
    //    partners.coupang.com → 검색결과 링크 → 아래 q 값 입력 → 나온 https://link.coupang.com/a/XXXX 를 url 에 넣을 것.
    // ★ 교체 방법: 자사 상품이 입고되면 이 항목의 url 을 스마트스토어 주소로 바꾸고 own:true 를 켜면
    //    고지 문구·rel·유입 파라미터까지 전부 자동으로 자사 모드로 바뀐다. 다른 곳은 손댈 필요 없다.
    // 🔜 등산스틱·무릎보호대는 2026-08 발주 완료(등산스틱 Seabuo · 무릎보호대 途愫). 입고되면 여기부터 교체.
    pole:     { ico: '🦯', t: '오래 걸을 거라면', s: '경량 등산스틱 (2단·손목스트랩)', own: true, q: '등산스틱', url: 'https://brand.naver.com/guung/products/13738817178',
                upT: '🦯 등산스틱 — 내리막에서 무릎 부담을 줄입니다' },
    knee:     { ico: '🦵', t: '내리막에서 무릎이 시큰하면', s: '무릎보호대 (밴드형)', q: '무릎보호대',
                pid: '24406364', cat: '걷기', url: 'https://link.coupang.com/a/g3nShTsVoa',
                upT: '🦵 무릎보호대 — 긴 코스일수록 차이가 납니다' },
    hotpack:  { ico: '🔥', t: '겨울 축제는 추위와의 싸움', s: '붙이는 핫팩 30개입', q: '핫팩',
                pid: '9389565227', cat: '방한', url: 'https://link.coupang.com/a/g3nXI5dRfM',
                upT: '🔥 핫팩 — 눈축제는 서 있는 시간이 깁니다' },

    // ───────────────────────────────────────────────────────────────────────
    // 🛒 2026-09-15 — 대표님이 뽑아 주신 쿠팡 상품 19건.
    //
    // ⚠️ 여기 있다고 다 «노출»되는 게 아니다. 아래 up[]·FEST_KIND·monthBuyBox 에서
    //    실제로 불러야 화면에 나온다. 지금 안 부른 것들은 «교체 후보»로 등록만 해 둔 것이다.
    //    한 자리에 한꺼번에 다 붙이면 2~3주 뒤에 무엇이 통했는지 가릴 수 없다.
    // ───────────────────────────────────────────────────────────────────────

    // ── 오일장 ──
    jang_ecobag: { ico: '🛍', t: '카트까지는 필요 없다면', s: '초대형 무광 타포린백 4개',
                q: '대용량 장바구니', cat: '오일장', pid: '23999924057', url: 'https://link.coupang.com/a/g3mlKI29Aq',
                upT: '🛍 초대형 타포린백 4개 — 한 번에 많이 담을 때' },
    jang_coin: { ico: '👜', t: '오일장은 현금이 편합니다', s: '미니 크로스백',
                q: '미니 크로스백', cat: '오일장', pid: '5971975329', url: 'https://link.coupang.com/a/g3mx2u890u',
                upT: '👜 미니 크로스백 — 좌판은 현금만 받는 곳이 많습니다' },
    jang_icepack: { ico: '🧊', t: '보냉백에 같이 넣을 것', s: '아이스팩 중형 15x20 · 54개입',
                q: '아이스팩', cat: '보냉', pid: '8423195656', url: 'https://link.coupang.com/a/g3mDAur5oa',
                upT: '🧊 아이스팩 54개입 — 보냉백에 같이' },
    jang_egg: { ico: '🥚', t: '장에서 계란 사 오는 날', s: '계란가방 60알 대용량',
                q: '계란 운반 케이스', cat: '오일장', pid: '9597572917', url: 'https://link.coupang.com/a/g3mKq0yziS',
                upT: '🥚 계란가방 60알 — 깨지지 않게 들고 오기' },
    jang_shoes: { ico: '👟', t: '장터는 오래 걷습니다', s: '5레이어 쿠션 깔창 · 양발 세트',
                q: '쿠션 깔창', cat: '걷기', pid: '7225268644', url: 'https://link.coupang.com/a/g3mRHER1mC',
                upT: '👟 쿠션 깔창 — 오래 걷는 날 발바닥이 다릅니다' },
    // 🏛 2026-09-15 — 깔창과 «같은 상품»인데 문구만 실내용이다(psbase/psbases, suncap/suncap98 과 같은 패턴).
    //    박물관·미술관 페이지에 「장터는 오래 걷습니다」를 붙일 수는 없다.
    //    왜 깔창인가: 전시 관람은 두세 시간을 서서 걷는다 — 실내에서 실제로 생기는 불편이 이것이다.
    //    자사 상품(스툴·돗자리·파라솔)은 실내에서 쓸 수 없어 여기엔 맞는 것이 없다.
    indoor_walk: { ico: '👟', t: '전시는 두세 시간 서서 봅니다', s: '5레이어 쿠션 깔창 · 양발 세트',
                q: '쿠션 깔창', cat: '실내', pid: '7225268644', url: 'https://link.coupang.com/a/g3mRHER1mC',
                up: ['power_bank'],
                upT: '👟 쿠션 깔창 — 오래 서 있는 날 발바닥이 다릅니다' },

    // ── 날씨(비) ── 🔴 아직 «노출 안 함». weather.js 의 좌표·날짜별 강수와 연결해야 값어치가 난다.
    //    계절로 대충 띄우면 「비 안 오는 날 우비」가 되어 오히려 신뢰를 깎는다. 연동은 다음 작업.
    rain_coat: { ico: '🌧', t: '비 와도 축제는 열립니다', s: 'EVA 다회용 우비 2p',
                q: '우비', cat: '우천', pid: '8670687147', url: 'https://link.coupang.com/a/g3m8Sfg1VQ',
                upT: '🌧 다회용 우비 2p — 비 와도 축제는 열립니다' },
    rain_cover: { ico: '🎒', t: '가방이 젖는 게 더 아픕니다', s: '배낭 방수커버 45L · 야광반사',
                q: '가방 레인커버', cat: '우천', pid: '8619028563', url: 'https://link.coupang.com/a/g3m6Zb0Fmm',
                upT: '🎒 가방 방수커버 45L — 야광반사' },
    rain_boots: { ico: '👞', t: '잔디·흙바닥은 신발부터 젖습니다', s: '방수 신발 커버',
                q: '방수 슈즈커버', cat: '우천', pid: '8936524245', url: 'https://link.coupang.com/a/g3ndXOousK',
                upT: '👞 방수 신발 커버 — 잔디·흙바닥에서' },
    fam_stroller: { ico: '☔', t: '유모차도 젖습니다', s: '유모차 레인커버',
                q: '유모차 레인커버', cat: '우천', pid: '9305219096', url: 'https://link.coupang.com/a/g3omJXFkrc',
                upT: '☔ 유모차 레인커버 — 비 예보가 있는 날' },

    // ── 더위·추위 ──
    power_bank: { ico: '🔋', t: '축제장에서 배터리가 죽습니다', s: '슬림 듀얼 10000mAh + C타입 케이블',
                q: '보조배터리', cat: '전자', pid: '7869821820', url: 'https://link.coupang.com/a/g3njr1o4NU',
                upT: '🔋 보조배터리 10000mAh — 사진 찍다 보면 금방 닳습니다' },
    hot_fan: { ico: '🌀', t: '여름 축제는 그늘이 없습니다', s: '급속 냉각 휴대용 손선풍기 + 스트랩',
                q: '휴대용 선풍기', cat: '냉감', pid: '8700920081', url: 'https://link.coupang.com/a/g3npidOYTI',
                upT: '🌀 손선풍기 — 목에 걸고 다닐 수 있습니다' },
    hot_cool: { ico: '🧊', t: '팔이 타는 걸 막으려면', s: '쿨토시 2p',
                q: '쿨토시', cat: '냉감', pid: '6451594886', url: 'https://link.coupang.com/a/g3ntO32gyy',
                upT: '🧊 쿨토시 2p — 팔이 타는 걸 막습니다' },
    hot_umbrella: { ico: '☂️', t: '햇빛도 비도 하나로', s: 'UV 99.9% 차단 5단 미니 양산 · 우산 겸용',
                q: '양산', cat: '냉감', pid: '7235236241', url: 'https://link.coupang.com/a/g3nxPJdpkG',
                upT: '☂️ 양산 겸 우산 — 5단이라 가방에 들어갑니다' },
    cold_blanket: { ico: '🧣', t: '겨울 축제는 서 있는 시간이 깁니다', s: '극세사 무릎담요',
                q: '무릎담요', cat: '방한', pid: '6856161460', url: 'https://link.coupang.com/a/g3nCxD85Fk',
                upT: '🧣 무릎담요 — 앉아서 보는 공연에' },

    // ── 축제 상세 ──
    fam_wagon: { ico: '🛒', t: '가족은 짐이 많습니다', s: '아웃도어 캠핑 폴딩 카트',
                q: '접이식 캠핑웨건', cat: '가족', pid: '7797802166', url: 'https://link.coupang.com/a/g3odNnhdNk',
                upT: '🛒 폴딩 카트 — 아이 짐까지 싣고 다닙니다' },
    night_light: { ico: '💡', t: '야간 축제는 발밑이 안 보입니다', s: '넥밴드 LED 라이트',
                q: 'LED 넥라이트', cat: '야간', pid: '6947746567', url: 'https://link.coupang.com/a/g3oh9QhsHY',
                upT: '💡 넥밴드 LED — 손이 자유로워집니다' },
    pet_bottle: { ico: '🐾', t: '물은 따로 챙겨야 합니다', s: '강아지 휴대 물통',
                q: '반려동물 물통', cat: '반려', pid: '7657490941', url: 'https://link.coupang.com/a/g3oqAQoCk0',
                upT: '🐾 휴대 물통 — 축제장엔 개 마실 물이 없습니다' },
    valley_tube: { ico: '📱', t: '물에 빠뜨리면 끝입니다', s: 'IPX8 스마트폰 방수팩 + 넥스트랩',
                q: '방수팩', cat: '물놀이', pid: '8685923929', url: 'https://link.coupang.com/a/g3ouNDDPIy',
                upT: '📱 방수팩 IPX8 — 물축제엔 이게 먼저입니다' },
    onsen_kit: { ico: '🧴', t: '온천은 빈손으로 가게 됩니다', s: '여행용 세면도구 세트',
                q: '여행용 세면세트', cat: '온천', pid: '610908836', url: 'https://link.coupang.com/a/g3ozlLr4wK',
                upT: '🧴 세면도구 세트 — 수건만으론 모자랍니다' }
  }
};

// ---------- 축제 상세 페이지의 상품 매칭 ----------
// ⚠️ 2026-08-10: 축제 상세 140개가 **전부 같은 상품 세트**를 보여주고 있었다.
//    안동 탈춤 보러 온 사람에게 아쿠아슈즈를 권하고 있던 셈이다.
//    축제 이름으로 성격을 갈라 맞는 것만 붙인다(모달의 CJM_WATER_RE와 같은 사고).
//
// 📏 2026-08-10 확장(상세 140 → 377개). 넓히고 나서 실측하니 **377개 중 239개(63%)가
//    아무 규칙에도 안 걸려 기본값(캠핑테이블)으로 떨어지고 있었다.** 페이지를 늘려도
//    안 걸리는 비율이 그대로면 늘린 만큼 그냥 버리는 셈이라 규칙을 12줄로 넓혔다.
//    안 걸리던 것들의 실제 정체: 맥주·커피·빵 / 수산물·특산물 / 마라톤 / 궁궐·유산 재현 /
//    반려동물 / 어린이·가족 / 드론쇼 / 여름 나잇페스타.
//
// ⚠️ 순서가 곧 우선순위다(먼저 걸리는 규칙이 이긴다). 구체적인 것을 위에 둔다.
//    · 걷기를 맨 위에 — '스프링워크서울'이 아래 꽃 규칙('봄')에 먼저 잡히면 안 된다
//    · 물을 여름보다 위에 — '안동 수(水)페스타'는 여름이지만 '봉화은어축제'는 물에 들어간다
//    · 음식을 유산보다 위에 — '산청농특산물대제전'의 '대제'가 종묘대제 규칙에 잡히면 안 된다
// ⚠️ 절대 넣으면 안 되는 글자: 홑글자 `술`(→ 서울·예술제가 다 걸린다), 홑글자 `차`(→ 차 없는 잠수교).
//    그래서 술은 `막걸리|맥주|와인|주류|가맥`, 차는 `야생차|찻사발|차문화` 처럼 두 글자 이상으로만 쓴다.
const FEST_KIND = [
  // 많이 걷는 축제 — 마라톤·3종·뚜벅뚜벅도 결국 다리가 아프다
  [/걷기|둘레길|올레|트레킹|도보|순례|숲길|마라톤|워크|뚜벅|3종|트레일|산행|등반/,                    ['trails', 'pole', 'knee']],
  [/펫스타|펫 |반려동물|반려견|댕댕|강아지|멍멍/,                                                    ['pet', 'pet_bottle', 'suncap']],
  // ⚠️ `물축제` 앞에 (?<!나) 가 붙은 이유 — '홍천 산나물축제'가 물축제로 잡혀서 아쿠아슈즈를 권하고 있었다.
  [/(?<!나)물축제|물놀이|물싸움|머드|워터|해수욕|해변|바다축제|비치|계곡|서핑|모래|백사장|갯벌|갯골|조개|바지락|은어|바닷길|어방/, ['aqua', 'suncap', 'valley_tube']],
  // 여름 나잇페스타 계열 — 물에 안 들어가도 더위가 본체다
  // 넥쿨러 은퇴(2026-08-31) 후 여름 더위 대응은 썬캡 두 종으로 간다. 앉을 자리는 그대로 업셀.
  [/썸머|서머|여름|시원|쿨밸리|水|바캉스|납량|피서/,                                                 ['suncap', 'suncap98', 'chairs']],
  [/눈꽃|눈축제|얼음|빙어|송어|산천어|겨울|한파|스키|썰매|빙등|해맞이|정월대보름/,                    ['hotpack', 'cold_blanket', 'chairs']],
  [/벚꽃|유채|장미|연꽃|국화|철쭉|코스모스|튤립|수국|해바라기|꽃축제|꽃무릇|상사화|매화|진달래|군항제|봄꽃|봄빛|봄나들이|봄맞이|봄축제|가든|Garden|정원|라벤더|양귀비|맥문동|청보리|보리밭|작약|메밀꽃|꽃 |꽃별|꽃빛|꽃대림/, ['flower', 'gakline']],
  // 2026-09-15: 야간은 «발밑이 안 보인다»와 «배터리가 죽는다»가 실제 불편이다.
  [/불꽃|불빛|빛축제|등축제|야행|야간|미디어아트|루미나리에|별빛|달빛|드론|라이트쇼|나잇|반딧불/,     ['chairs', 'night_light', 'power_bank']],
  [/음악|재즈|록페|뮤직|콘서트|가요|트로트|밴드|힙합|EDM|아리랑|버스킹|국제음악/,                     ['gakline', 'chairs']],
  // 술·커피·빵은 '앉아서 오래 마신다'가 본질이라 먹거리(테이블)와 달리 스툴을 앞에 둔다
  [/막걸리|맥주|와인|주류|가맥|꿀맥|하맥|양조|전통주|수제맥주|술페스타|커피|카페|빵 |빵지/,           ['gakline', 'chairs']],
  // 2026-08-31 확장 — 「홍성남당항 대하축제」가 이 줄에 안 걸려 폴백(앉을 자리)으로 떨어지고 있었다.
  //   대하는 구워 먹는 축제라 «테이블»이 맞다. 같은 이유로 빠져 있던 제철 수산물·과일·먹거리를 채웠다.
  //   ⚠️ 홑글자 금지: `굴`(동굴축제) `밤`(밤바다·밤도깨비) `배`(배 타는 축제) `감`(감성) `김`(김포·김해)
  //      → 굴구이·밤축제·배축제·감축제·김축제처럼 두 글자 이상으로만 쓴다.
  [/김치|막국수|치맥|포도|사과|대추|한우|먹거리|음식|맛|푸드|미식|인삼|산나물|수박|딸기|감귤|삼계탕|장류|홍삼|산삼|약초|고추|참외|옥수수|곶감|메밀|전병|우럭|전어|대문어|멸치|소라|꼴갑|수산물|농특산|특산물|대제전|지평선|생명축제|한방|야생차|찻사발|차문화|다과|포구축제|항구축제|요리축제|시식|수라간|대하|새우|꽃게|대게|오징어|낙지|주꾸미|가리비|굴구이|굴축제|석화|방어|고등어|장어|미꾸라지|추어|해물|젓갈|김축제|밤축제|배축제|감축제|자두|복숭아|블루베리|토마토|양파|마늘|고구마|감자축제|버섯|송이|한과|떡볶이|국수축제|김밥|치킨|막창|곱창|삼겹|갈비|빵축제|찐빵|만두|어죽|국밥|해장|먹방|장터축제|시장축제/, ['festival', 'chairs']],
  // 온천·족욕은 앉아 쉬는 축제 — 자사 온천 상품이 따로 있다
  [/온천|족욕|찜질/,                                                                                ['onsen', 'chairs']],
  // 문화·전통·공연은 '오래 서서 보거나 앉을 데가 없다'가 실제 불편이다. 등받이 의자가 객단가도 높다(개당 6.9만).
  // 궁궐 의식·성곽·대첩 재현도 결국 같은 불편이라 한 줄로 묶는다.
  [/탈춤|국악|전통|문화제|민속|역사|재현|한마당|예술제|공연|연극|마당놀이|축제한마당|궁|종묘|수문장|파수|대제|산성|읍성|성제|고분|왕실|왕가|유산|불교|서원|향교|대첩|이순신|거북선|장군|의병|동학|선비|한복|도자|공예|자기|단오|춘향|문화축제|문화축전|예술축제|거리극|마임|서커스|춤축제|마당극|풍물|한글|선사|대나무/, ['gakline', 'chairs']],
  // 어린이·가족은 짐이 많고 앉을 데가 없다. 메쉬백이 붙은 스툴 세트가 맞다.
  [/어린이|키즈|가족|동화|유아|아동|인형극|만화|캐릭터|놀이/,                                        ['gakline', 'fam_wagon', 'chairs']],
  // 2026-08-31 추가 — 폴백 목록에서 «자리를 깔고 앉는 행사»가 눈에 띄었다(평화누리 피크닉 페스티벌,
  //   별바다부산 나이트 캠크닉). 잔디에 앉는 행사는 스툴보다 돗자리가 맞다.
  [/피크닉|캠크닉|피크닠|잔디밭|들놀이|소풍/,                                                        ['flower', 'gakline', 'chairs']]
];
// 월별 축제 페이지(7~12월) — 그 달 날씨에 맞는 준비물. 여름은 더위, 가을은 앉을 자리, 겨울은 추위.
function monthBuyBox(m) {
  // 2026-09-15: 여름에 손선풍기, 겨울에 무릎담요를 더했다(넥쿨러 은퇴 후 비어 있던 자리).
  //   9~10월은 «지금 실측 중인 세트»라 손대지 않는다 — 바꾸면 비교가 끊긴다.
  const keys = m >= 6 && m <= 8 ? ['festival', 'suncap', 'hot_fan']
    : m >= 9 && m <= 10 ? ['maple', 'gakline', 'flower', 'chairs']   // 2026-09-11 돗자리 추가(축제 모달과 같은 줄)
      : (m >= 11 || m <= 2) ? ['hotpack', 'cold_blanket', 'chairs']
        : ['flower', 'gakline'];
  return `<div class="wrap">${renderBuyBox(keys[0], keys.slice(1), 'month-' + m)}</div>`;
}
// 🏛 2026-09-11 신설 — «실내 행사엔 상품을 붙이지 않는다».
//
// 왜: 폴백(규칙 미매칭) 199장을 세션으로 재 보니 실제로 보는 건 79장·522세션이었고,
//   그 79장을 성격으로 가르니 스툴이 «정말» 안 맞는 건 실내 전시·박람회·영화제·e스포츠 계열
//   ≈150세션뿐이었다. 야외 종합축제(150) · 야시장(108) · 에어쇼·엑스포(75)엔 앉을 자리가 실제로 맞다.
//   → 「폴백 35%가 전부 오배치」는 과장이었다. 고칠 건 축제상세 2,090세션 중 150세션(7%)이다.
//
// 왜 «다른 상품»이 아니라 «접기»인가: 박람회 관람객에게 맞는 자사 상품이 카탈로그에 없다.
//   150세션을 위해 소싱하는 건 과투자고, 안 맞는 걸 붙여 두면 판박이 유사도만 올라간다.
//   「안 눌리면 자리를 옮겨도 안 팔린다」와 같은 이야기다 — 없는 게 나은 자리가 있다.
//
// ⚠️ `엑스포` 를 넣지 않았다 — 「경남고성공룡세계엑스포」는 야외다(19세션). 실내인 건 `산업박람회` 쪽이다.
//    ⚠️ `미디어아트`·`프린지`도 뺐다 — 야외 투사·거리공연이라 위 FEST_KIND 의 빛/공연 줄이 맞다.
//    ⚠️ 홑글자 금지 원칙은 여기서도 같다. `책`(책방·책마을) 대신 `책모꼬지|북페스티벌|북 페스티벌`.
const FEST_INDOOR = /박람회|컨퍼런스|콘퍼런스|학술대회|북페스티벌|북 페스티벌|책모꼬지|북페어|도서관|문학주간|작가축제|영화제|영상제|사진제|일러스트레이션페어|아트페어|기획전시|전시회|박물관|미술관|건축투어|홀로그램|e스포츠|이스포츠|e페스티벌|게임쇼|보드게임|크리에이터 미디어|MEDIA EXHIBITION|EXHIBITION/i;

// ⚠️ 실내 판정의 «예외» — 1차 실측에서 오판 4건이 나왔다(43장 중 4장).
//    「경기정원문화박람회」·「진주 정원박람회」·「부산도시농업박람회」·「부산 봄꽃 전시회」는
//    이름에 박람회·전시회가 들어가도 **야외**다. 정원·꽃·농업은 밖에서 걷고 보는 행사다.
//    (원래 flower·gakline 이 붙어 있었는데 실내로 잘못 걸려 상품이 사라졌다.)
//    ⭐ 이 줄이 곧 «실내 판정은 이름만으로 하는 추정»이라는 증거다 — 오판이 보이면 여기에 추가한다.
const FEST_INDOOR_EXC = /정원박람회|정원문화박람회|농업박람회|도시농업|봄꽃|꽃 전시|꽃전시|원예|수목원|야외전시/;

// 위 어디에도 안 걸리면(문화·전통·기타) 계절 로테이션 기본값을 쓴다.
function festBuyBox(title) {
  const t = String(title || '');
  // 실내 행사면 «아무것도» 내보내지 않는다. 호출부가 빈 문자열을 그대로 받는다.
  if (FEST_INDOOR.test(t) && !FEST_INDOOR_EXC.test(t)) { INDOOR_SKIPPED.push(t); return ''; }
  for (const [re, keys] of FEST_KIND) {
    if (re.test(t)) return renderBuyBox(keys[0], keys.slice(1), 'festival-page');
  }
  return buyBox('festival');
}
const INDOOR_SKIPPED = [];
process.on('exit', () => {
  if (!INDOOR_SKIPPED.length) return;
  console.log(`🏛 실내 행사로 판정해 상품을 뺀 축제 ${INDOOR_SKIPPED.length}건`);
  console.log('   ' + INDOOR_SKIPPED.slice(0, 40).join(' · ')
    + (INDOOR_SKIPPED.length > 40 ? ` … 외 ${INDOOR_SKIPPED.length - 40}` : ''));
});
// 페이지 키 → 이번 달에 실제로 노출할 상품 키 (bySeason 이 없으면 그대로)
function seasonKey(pageKey) {
  const it = COUPANG.items[pageKey];
  const alt = it && it.bySeason && it.bySeason[NOW_SEASON];
  return (alt && COUPANG.items[alt]) ? alt : pageKey;
}
// detail = 스마트스토어 유입 통계에 남길 값. 계절 로테이션·업셀에서는 "어느 페이지에서 눌렀는지"를
//          남겨야 하므로 호출부가 페이지 키를 넘긴다. 안 넘기면 예전처럼 상품 키를 쓴다.
function cpHref(key, detail) {
  const it = COUPANG.items[key];
  if (!it) return 'https://www.coupang.com/np/search?q=' + encodeURIComponent('여행용품');
  if (!it.url) return 'https://www.coupang.com/np/search?q=' + encodeURIComponent(it.q);
  if (!it.own) return it.url;
  const sep = it.url.indexOf('?') >= 0 ? '&' : '?';
  return it.url + sep + 'nt_source=' + COUPANG.nt.source
    + '&nt_medium=' + COUPANG.nt.medium + '&nt_detail=' + (detail || key);
}
// 페이지당 1개 원칙. 클릭 시 중간 페이지 없이 바로 쿠팡으로 이동.
// ---------- 블로그 글별 고정 매칭 ----------
// 블로그는 "이 축제에 뭘 챙겨가지"를 이미 읽고 있는 사람이라 구매의도가 가장 높다.
// 그래서 계절 로테이션에 맡기지 않고 글 내용에 맞는 상품을 고정으로 붙인다.
// 배열 = [메인상품키, 업셀키...]  · 없는 slug는 아무것도 안 붙는다.
const BLOG_BUYBOX = {
  // 여름 물놀이 — 본문에 이미 "아쿠아슈즈"·"방수팩 필수"라고 써 있는 글들
  'boryeong-mud-guide':               ['aqua', 'suncap'],
  'summer-water-festivals-2026':      ['suncap', 'aqua'],
  'jangheung-water-festival-guide':   ['suncap', 'aqua'],
  'valley-summer-guide-2026':         ['valley', 'psbases', 'aqua'],
  'busan-sea-festival-guide':         ['valley', 'psbases', 'suncap'],
  // 가을·야간 축제 — 앉을 자리가 관건
  'muju-firefly-festival-guide':      ['maple', 'chairs'],
  'andong-mask-dance-festival-guide': ['maple', 'chairs'],
  'bongpyeong-buckwheat-festival-guide': ['maple', 'jangteo'],   // 봉평장 연계 코스가 본문에 있음
  'autumn-festivals-2026':            ['maple', 'gakline', 'chairs'],
  // 오일장
  'ojang-day-guide':                  ['jangteo', 'jangcolors'],
  'ojang-train-trip-course':          ['jangteo', 'jangcolors'],
  // 반려견 (여름 준비물 글)
  'pet-friendly-festival-guide':      ['pet', 'suncap'],
  // 걷기 — 현재 자사 걷기용품이 없어 제휴 등산화. 소싱 완료되면 교체할 것
  'jeju-olle-course-guide':           ['trails', 'pole', 'knee'],
  'jeju-olle-course-1':               ['trails', 'pole', 'knee'],
  // 2026-08-10 추가 — 21편 중 6편이 아무 상품도 안 붙어 있었다
  'walking-trails-by-distance':       ['trails', 'pole', 'knee'],   // 평균 13.5km라고 본문이 말하는 글
  'maple-october-crowd-guide':        ['maple', 'chairs'],
  'sangsahwa-kkotmuret-guide':        ['flower', 'gakline'],
  'chuseok-2026-holiday-guide':       ['tripcost', 'carriers', 'car'],
  'festival-food-hours-data':         ['festival', 'chairs'],
  'national-treasure-cities-data':    ['trails', 'knee']            // 유적 답사는 결국 많이 걷는다
};
function buyBox(pageKey) {
  const key = seasonKey(pageKey);
  return renderBuyBox(key, (COUPANG.items[key] || {}).up, pageKey);
}
// ⚠️ 2026-08-18 전체 점검에서 발견한 구조적 누수:
//    BLOG_BUYBOX 는 «손으로 적는 표»인데 자동 글쓰기는 여기에 항목을 추가하지 않는다.
//    그래서 자동 발행된 글 8편(27편 중 30%)에 상품이 하나도 없었고, 매일 1편씩 늘고 있었다.
//    → 표에 없으면 제목·태그로 자동 매칭하고, 그것도 안 걸리면 계절 기본값을 쓴다. 이제 0인 글은 없다.
const BLOG_AUTO = [
  [/걷기|둘레길|올레|해파랑|남파랑|서해랑|갈맷|트레킹|등산|산행|명산|코스 고르|완주/, ['trails', 'pole', 'knee']],
  [/오일장|5일장|장날|장터|전통시장/, ['jangteo', 'jangcolors']],
  [/물놀이|계곡|워터|머드|해수욕|물축제|피서/, ['valley', 'psbases', 'aqua']],
  [/단풍|가을꽃|국화|억새/, ['maple', 'gakline', 'chairs']],
  [/봄꽃|벚꽃|유채|철쭉|진달래|튤립|상사화|꽃무릇/, ['flower', 'gakline']],
  [/반려|강아지|댕댕|펫/, ['pet', 'suncap']],
  [/온천|족욕|스파/, ['onsen', 'tripcost']],
  [/눈꽃|얼음|빙어|산천어|겨울|스키|송어/, ['hotpack', 'chairs']],
  [/숙소|숙박|교통|대중교통|이동|거리|연휴|추석|여행비용|캐리어|짐/, ['tripcost', 'carriers', 'car']],
  [/유등|야행|불꽃|등불|야간|탈춤|국악|전통|문화제|공연/, ['gakline', 'chairs']]
];
function blogAutoKeys(p) {
  const t = [p.title || '', (p.tags || []).join(' '), p.slug || ''].join(' ');
  for (const [re, keys] of BLOG_AUTO) if (re.test(t)) return keys;
  return null;
}
function blogBuyBox(p) {
  const slug = typeof p === 'string' ? p : p.slug;
  const m = BLOG_BUYBOX[slug] || (typeof p === 'object' ? blogAutoKeys(p) : null);
  if (m && m.length) return renderBuyBox(m[0], m.slice(1), 'blog-' + slug);
  return buyBox('festival');                 // 마지막 안전망 — 빈 채로 나가지 않는다
}
function renderBuyBox(mainKey, upKeys, detail) {
  if (!COUPANG.enabled) return '';
  const key = mainKey;
  const it = COUPANG.items[key]; if (!it) return '';
  // ⚠️ retired:true 는 «판 적은 있지만 이제 안 내보내는 상품». 목록 어딘가에 참조가 남아 있어도
  //    여기서 막는다 — 2026-08-31 넥쿨러를 뺄 때 참조가 5군데였고 하나만 놓쳐도 다시 나갔다.
  if (it.retired) { console.log('  ⛔ 은퇴 상품 호출 무시: ' + key + ' (' + (detail || '') + ')'); return ''; }
  const ups = (upKeys || []).map(uk => {
    const u = COUPANG.items[uk]; if (!u || u.retired) return '';   // 은퇴 상품은 어디서 부르든 안 나간다
    const urel = u.own ? 'nofollow noopener' : 'nofollow sponsored noopener';
    // ⚠️ 쿠팡 제휴 링크에는 우리 파라미터를 못 붙인다(딥링크가 고정 주소다).
    //    그래서 «무슨 상품을 어느 자리에서» 눌렀는지는 data 속성으로 남긴다 — 안 그러면 GA에 전부 'coupang'으로 뭉개진다.
    return `<a class="bb-up" data-bb="${esc(uk)}" data-slot="upsell" data-place="${esc(detail || '')}" href="${cpHref(uk, detail + '-' + uk)}" target="_blank" rel="${urel}">${esc(u.upT || u.s)}</a>`;
  }).filter(Boolean).join('');
  // 메인·업셀에 자사상품과 제휴상품이 섞일 수 있으므로 고지문구도 섞어서 낸다
  const hasOwn = it.own || (upKeys || []).some(uk => COUPANG.items[uk] && COUPANG.items[uk].own);
  const hasAff = !it.own || (upKeys || []).some(uk => COUPANG.items[uk] && !COUPANG.items[uk].own);
  const disc = [hasOwn ? COUPANG.discOwn : '', hasAff ? COUPANG.disc : ''].filter(Boolean).join(' ');
  const rel = it.own ? 'nofollow noopener' : 'nofollow sponsored noopener';
  return `<a class="buybox" data-bb="${esc(key)}" data-slot="main" data-place="${esc(detail || '')}" href="${cpHref(key, detail)}" target="_blank" rel="${rel}">`
    + `<span class="bb-ico">${it.ico}</span>`
    + `<span class="bb-txt"><b>${esc(it.t)}</b><span class="bb-sub">${esc(it.s)}</span></span>`
    + `<span class="bb-arrow">›</span></a>`
    + (ups ? `<div class="bb-ups">${ups}</div>` : '')
    + `<div class="bb-disc">${disc}</div>`;
}

// ★ 전남광주통합 보정: TourAPI가 전남 시·군을 '광주'로 주는 경우가 있다.
//   둘째 토큰이 '구'로 끝나면 진짜 광주광역시, '시/군'이면 전라남도다.
//   (축제·반려동물 수집기는 이미 처리하지만 계절명소 수집기는 안 해서 여기서 한 번 더 거른다)
function normalizeSido(list) {
  (list || []).forEach(p => {
    if (p && p.sido === '광주' && p.sigungu && !String(p.sigungu).endsWith('구')) p.sido = '전남';
  });
  return list;
}
// 목록 페이지 첫 화면을 HTML에 실어두는 서버 렌더 카드
// (JS가 로드 후 같은 데이터로 다시 그리므로 내용은 동일하다)
// 브라우저가 내려받는 data.json 에서 개요를 뺀다.
// ⚠️ 개요는 «서버가 그리는 카드»에만 쓴다. 무장애 9,398건에 개요를 실어 보내면
//    accessible/data.json 이 2.7MB → 10MB 가 된다. 홈을 445→133KB 로 줄인 작업이 헛수고가 된다.
//    모달이 보여줄 값어치는 개요가 아니라 «편의시설·동반조건»이고 그건 그대로 실려 나간다.
function stripOv(list) {
  return list.map(o => { const c = Object.assign({}, o); delete c.ov; delete c.ovDone; return c; });
}
function ssrCards(list, n, f) {
  return (list || []).slice(0, n || 60).map(p => {
    const o = f(p);
    const img = o.img ? String(o.img).replace(/^http:/, 'https:') : '';
    return '<div class="card">'
      + (img ? '<div class="thumb"><img src="' + escA(img) + '" alt="' + escA(o.title) + '" loading="lazy"></div>' : '')
      + '<div class="card-body"><h3>' + esc(o.title) + '</h3>'
      // 🌤 o.wx 는 이미 만들어진 HTML 조각(weather.js) — 없으면 아무것도 안 붙는다.
      //    예보 창 밖이거나 파일이 오래되면 weather.js 가 스스로 빈 문자열을 준다.
      + (o.loc || o.wx ? '<p class="loc">' + (o.loc ? '📍 ' + esc(o.loc) : '') + (o.wx || '') + '</p>' : '')
      // ⚠️ 120자로 자르고 있었다. .desc 에 3줄 클램프를 넣었으니 화면은 여전히 3줄인데
      //    HTML 에는 더 실려 나간다(검색엔진이 읽는 건 클램프 전의 원문이다).
      + (o.desc ? '<p class="desc">' + esc(String(o.desc).slice(0, 200)) + '</p>' : '')
      + '</div></div>';
  }).join('');
}
// ⚠️ 2026-09-01: 월별 페이지 축제가 18개에서 173개로 늘자 10월 페이지가 **703KB**가 됐다.
//    원인은 카드마다 박아 둔 `data-ov`(개요 최대 600자)와 `data-near`(근처 목록 JSON)다.
//    카드 18개일 땐 괜찮았지만 173개면 그것만 300KB가 넘는다. 네이버 유입의 99%가 모바일이다.
//    → 카드가 많은 페이지에서는 **개요를 180자로 줄이고 근처 목록은 빼는** 가벼운 카드를 쓴다.
//      모달에는 요약이 뜨고, 전문은 「이 축제 상세 페이지」 버튼으로 간다(이미 있는 동선).
function festCard(f, light) {
  const emoji = CAT_EMOJI[f.category] || '🎪';
  const img = CAT_IMG[f.category] || 'etc';
  const [la, lo] = coordOf(f);
  // 2026-09-30: 미확정(예년 추정) 날짜가 지나면 «종료»로 단정하지 않는다 — 실제로는 아직 안 열린 경우가 있었다
  //   (한성백제문화제 9/25로 적혀 있었으나 실제 10/23~25). confirm-festivals.js 가 교차 확인하기 전까진 «확인 중».
  //   pending = 발표 근거 2곳(기계 검증 통과)으로 날짜는 고쳤지만 검증자 확인 전 — «일정 확정»은 아직 안 준다.
  const unk = !f.confirmed && !f.pending && f.end < TODAY;
  const badge = f.confirmed
    ? '<span class="badge ok">일정 확정</span>'
    : f.pending ? '<span class="badge est">발표 일정·교차 확인 중</span>'
    : unk ? '<span class="badge est">올해 일정 확인 중</span>'
    : '<span class="badge est">예년 기준·변동 가능</span>';
  const mm = apiMatch(f);
  const ovTxt = mm && mm.ov ? (light ? String(mm.ov).slice(0, 180) : mm.ov) : '';
  const dOv = ovTxt ? ` data-ov="${escA(ovTxt)}"` : '';
  const dHp = mm && mm.hp ? ` data-hp="${escA(mm.hp)}"` : '';
  const dNear = (!light && mm && Array.isArray(nearby[mm.id]) && nearby[mm.id].length) ? ` data-near="${encodeURIComponent(JSON.stringify(nearby[mm.id]))}"` : '';
  const pg1 = mm && mm.id ? FEST_PAGE_BY_ID.get(String(mm.id)) : null;
  const dSlug = pg1 ? ` data-slug="${escA(pg1.slug)}"` : '';
  return `<div class="card" data-region="${esc(f.region)}" data-start="${f.start}" data-end="${f.end}" data-conf="${f.confirmed || f.pending ? 1 : 0}" data-lat="${la}" data-lng="${lo}" data-name="${escA(f.name)}" data-city="${escA(f.city)}" data-place="${escA(f.place)}" data-desc="${escA(f.desc)}" data-cat="${escA(f.category)}" data-img="${escA(thumbOf(f))}"${dOv}${dHp}${dNear}${dSlug}>
  <div class="thumb"><img src="${esc(thumbOf(f))}" alt="${esc(f.name)}" loading="lazy" onerror="this.src=&#39;${catImgOf(f)}&#39;"><span class="dday"></span><button class="fav" data-name="${esc(f.name)}" aria-label="찜하기">♡</button><span class="km"></span><span class="cat">${emoji} ${esc(f.category)}</span></div>
  <div class="card-body">
  <div class="card-top">${badge}</div>
  <h3>${esc(f.name)}</h3>
  <p class="date">📅 ${fmtRange(f)}</p>
  <p class="loc">📍 ${esc(f.region)} ${esc(f.city)} · ${esc(f.place)}</p>
  <p class="desc">${esc(f.desc)}</p>
  </div>
</div>`;
}

// 카드 D-day 배지 스크립트 (클라이언트에서 오늘 기준 계산)
const DDAY_JS = `<script>
(function(){
  const t = new Date(); t.setHours(0,0,0,0);
  document.querySelectorAll('.card[data-start]').forEach(c => {
    c.style.cursor = 'pointer';
    c.addEventListener('click', function(ev){
      if (ev.target.closest('.fav') || ev.target.closest('a')) return;
      if (c.dataset.slug) { location.href = '/festival/' + c.dataset.slug + '/'; return; }
      if (window.openFestModal) { window.openFestModal(c.dataset); return; }
      const n = c.dataset.name; if (!n) return;
      window.open('https://search.naver.com/search.naver?query=' + encodeURIComponent(n + ' 축제'), '_blank', 'noopener');
    });
    const s = new Date(c.dataset.start), e = new Date(c.dataset.end), el = c.querySelector('.dday');
    if (!el) return;
    const d = Math.ceil((s - t) / 86400000);
    if (t >= s && t <= e) { el.textContent = '진행중 🔥'; el.classList.add('on'); }
    else if (d > 0 && d <= 99) { el.textContent = 'D-' + d; }
    else if (t > e && c.dataset.conf === '0') { el.textContent = '일정 확인 중'; }
    else if (t > e) { el.textContent = '종료'; el.classList.add('off'); c.classList.add('ended'); }
  });
})();
</script>`;

// ---------- 축제 모달 버이박스: 물축제 분기 ----------
// 여름이라고 모든 축제에 썬캡을 띄우면 실내·야간 축제에서 어색하다.
// 축제 이름이 물축제 계열일 때만 썬캡+아쿠아슈즈, 아니면 계절 기본값(여름·가을=캠핑테이블)을 쓴다.
// ⚠️ '물' 한 글자로 매칭하면 '박물관축제'가 걸린다 — 반드시 아래 토큰 목록으로만 판정할 것.
// 여름 축제는 물축제가 아니어도 덥다 → 기본값(캠핑테이블)에 넥쿨러를 업셀로 붙인다.
// 물축제 13건보다 일반 여름축제가 훨씬 많아서 넥쿨러 노출은 여기가 맞다.
const FEST_MAIN = seasonKey('festival');
// 축제 모달은 922건 전체에 뜨는 최대 노출 자리다. 메인이 캠핑테이블일 때(여름·가을)만 좌석 업셀을 붙이고,
// 겨울(캐리어)·봄(돗자리)로 바뀌면 그 상품이 원래 갖고 있는 업셀을 그대로 쓴다.
const FEST_UP = FEST_MAIN === 'festival'
  ? (NOW_SEASON === 'summer' ? ['suncap', 'chairs'] : ['chairs', 'gakline'])
  : (COUPANG.items[FEST_MAIN] || {}).up;
const FEST_BB_BASE = renderBuyBox(FEST_MAIN, FEST_UP, 'festival');
const FEST_BB_WATER = NOW_SEASON === 'summer'
  ? renderBuyBox('suncap', ['suncap98', 'aqua'], 'festival-water')
  : FEST_BB_BASE;
const FEST_BB_JS = `<script>
window.CJM_FEST_BB={base:${JSON.stringify(FEST_BB_BASE)},water:${JSON.stringify(FEST_BB_WATER)}};
// 축제명에 나오면 물축제로 보는 말 (바다·해변 같은 낱말은 '여수밤바다 불꽃축제'까지 걸려서 뺐다)
window.CJM_WATER_RE=/물축제|물놀이|물싸움|머드|워터밤|워터파크|해수욕|해변축제|바다축제|비치페스티벌|계곡|서핑|썸머|피서|모래축제|백사장/;
// 장소·주소는 '진짜 물가'인 것만 본다
window.CJM_WATER_VENUE_RE=/해수욕장|워터파크|계곡|수영장|물놀이장/;
// 이게 걸리면 물가에 있어도 썬캡이 아니다 (야간·실내·겨울)
// ⚠️ '물축제'는 반려동'물축제'·수산'물축제'·산나'물축제'에도 들어간다. 한글엔 단어 경계가 없어
//    정규식으로 못 막으니, 걸리는 앞말을 여기에 모아 제외한다. 새 오탐이 보이면 여기에 추가할 것.
window.CJM_NOTWATER_RE=/반려동물|수산물|농산물|특산물|해산물|임산물|나물|먹거리|야행|야시장|나이트|나잇|불꽃|밤바다|야간|실내|박물관|미술관|겨울|동장군|눈꽃|얼음|성탄|크리스마스|해넘이|해돋이/;
// 축제명만 보면 '해운대 모래축제'처럼 해변인데 못 잡는 게 생긴다 → 장소·주소까지 같이 판정한다.
window.cjmFestBB=function(elId,name,place){
  var el=document.getElementById(elId); if(!el||!window.CJM_FEST_BB) return;
  var n=String(name||''), p=String(place||'');
  var water=(window.CJM_WATER_RE.test(n)||window.CJM_WATER_VENUE_RE.test(p))
            && !window.CJM_NOTWATER_RE.test(n+' '+p);
  el.innerHTML=water?window.CJM_FEST_BB.water:window.CJM_FEST_BB.base;
};
</script>`;

// 모달 안 인라인 여행비용 계산기 (도착지=카드에서 자동, 출발지=localStorage 기억) — /api/tripcost 호출
const MODAL_CALC_JS = `<script>
(function(){
  var KEY='cjm_from';
  window.cjmDest={};
  function won(n){return (n||0).toLocaleString()+'원';}
  function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  // 장소 문자열 정리: 괄호·구분자·꼬리말 제거 → 카카오 검색이 찾을 수 있는 형태로
  function clean(s){
    s=String(s||'').replace(/\\(.*?\\)|\\[.*?\\]/g,' ').split(/[·,\\/]/)[0];
    s=s.replace(/\\s*(일원|일대|인근|주변|앞|내|정문|등)\\s*$/,'');
    return s.replace(/\\s+/g,' ').trim();
  }
  // 후보 목록(앞에서부터 시도) 만들기 — 중복·빈값 제거
  window.cjmCands=function(){
    var out=[],seen={};
    for(var i=0;i<arguments.length;i++){
      var v=String(arguments[i]||'').replace(/\\s+/g,' ').trim();
      if(v&&v.length>1&&!seen[v]){seen[v]=1;out.push(v);}
    }
    return out;
  };
  window.cjmClean=clean;
  window.cjmResetCalc=function(p,cands){
    window.cjmDest[p]=Array.isArray(cands)?cands:[cands].filter(Boolean);
    var o=document.getElementById(p+'-out'); if(o)o.innerHTML='';
  };
  window.cjmBindCalc=function(p){
    var i=document.getElementById(p+'-from'),b=document.getElementById(p+'-go'),o=document.getElementById(p+'-out');
    if(!i||!b||!o)return;
    try{var sv=localStorage.getItem(KEY);if(sv)i.value=sv;}catch(e){}
    function render(d){
      var opts=[],h='<div class="res">',c=d.car;
      if(c){h+='<div class="rbox"><div class="m">🚗 자동차</div><div class="v">'+won(c.total)+'</div><div class="s">'+c.distanceKm+'km · '+c.durationMin+'분</div></div>';opts.push({n:'🚗 자동차',c:c.total});}
      var pt=d.transit;
      if(pt&&pt.fare){h+='<div class="rbox"><div class="m">🚌 대중교통</div><div class="v">'+won(pt.fare)+'</div><div class="s">'+pt.durationMin+'분'+(pt.transfer?' · 환승'+pt.transfer:'')+'</div></div>';opts.push({n:'🚌 대중교통',c:pt.fare});}
      else if(d.intercityBus){h+='<div class="rbox"><div class="m">🚌 시외버스</div><div class="v">'+won(d.intercityBus.fare)+'</div><div class="s">'+esc(d.intercityBus.dep)+'→'+esc(d.intercityBus.arr)+'</div></div>';opts.push({n:'🚌 시외버스',c:d.intercityBus.fare});}
      else if(d.intercity){h+='<div class="rbox"><div class="m">🚌 '+esc(d.intercity.busLabel||'대중교통')+'</div><div class="v">'+won(d.intercity.busEstimate)+'</div><div class="s">거리 추정</div></div>';opts.push({n:'🚌 대중교통(추정)',c:d.intercity.busEstimate});}
      if(d.ktx){h+='<div class="rbox"><div class="m">🚄 KTX</div><div class="v">'+won(d.ktx.fare)+'</div><div class="s">'+esc(d.ktx.depStation)+'→'+esc(d.ktx.arrStation)+'</div></div>';opts.push({n:'🚄 KTX',c:d.ktx.fare});}
      h+='</div>';
      opts.sort(function(a,b2){return a.c-b2.c;});
      if(opts.length>1)h+='<div class="best">💰 가장 저렴: '+opts[0].n+' '+won(opts[0].c)+' (편도 1인 기준)</div>';
      o.innerHTML=h;
    }
    function done(){b.disabled=false;b.textContent='계산';}
    function fail(){
      done();
      o.innerHTML='<div class="err">이 장소는 자동으로 못 찾았어요.<br><a href="/trip-cost/" style="color:#e0502f;text-decoration:underline">계산기에서 직접 입력해 보기 →</a></div>';
    }
    // 도착지 후보를 앞에서부터 순서대로 시도 (축제명 → 정리된 장소명 → 시·군)
    function tryList(from,list,k){
      if(k>=list.length){fail();return;}
      fetch('/api/tripcost?from='+encodeURIComponent(from)+'&to='+encodeURIComponent(list[k]))
        .then(function(r){return r.json();})
        .then(function(d){
          // 서버는 ODsay 를 못 부른다(데이터센터 IP 차단) → 브라우저에서 직접 채운다. odsay.js 머리말 참고.
          if(d.error||!d.car||!d.geo||!window.cjmOdsay)return d;
          return window.cjmOdsay(d.geo.ox,d.geo.oy,d.geo.dx,d.geo.dy).then(function(t){
            if(t&&t.fare){d.transit=t;d.intercity=null;d.diff=d.car.total-t.fare;}
            return d;
          });
        })
        .then(function(d){
          if(d.error||!d.car){tryList(from,list,k+1);return;}
          done();render(d);
        })
        .catch(function(){tryList(from,list,k+1);});
    }
    function run(){
      var from=i.value.trim(),list=window.cjmDest[p]||[];
      if(!from){o.innerHTML='<div class="err">출발지를 입력해주세요.</div>';i.focus();return;}
      if(!list.length){o.innerHTML='<div class="err">도착지를 확인할 수 없어요.</div>';return;}
      try{localStorage.setItem(KEY,from);}catch(e){}
      b.disabled=true;b.textContent='계산 중…';o.innerHTML='';
      tryList(from,list,0);
    }
    b.addEventListener('click',run);
    i.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();run();}});
  };
  window.cjmBindCalc('fmc');
  window.cjmBindCalc('pmc');
  window.cjmBindCalc('smc');
})();
</script>`;

// 공용 축제 상세 모달 (메인·월별·연휴 카드 클릭 시 사이트 내에서 표시 — 네이버 이탈 방지)
const FEST_MODAL_HTML = `<div id="festmodal" class="fmodal"><div class="fmbox">
<button class="fmx" id="fm2x" aria-label="닫기">✕</button>
<img id="fm2-img" class="fm-img" alt="">
<h3 id="fm2-title"></h3>
<p id="fm2-meta"></p>
<p id="fm2-ov"></p>
<div id="fm2-near"></div>
<div class="fmcalc">
<h4>🧮 여기까지 가는 비용, 얼마나 들까?</h4>
<div class="row"><input id="fmc-from" type="text" placeholder="출발지 (예: 서울역, 수원시청)" autocomplete="off"><button id="fmc-go" type="button">계산</button></div>
<div id="fmc-out"></div>
<p class="hint">자동차(연료+통행료+주차) vs 대중교통·KTX 편도 비용 비교 · <a href="/trip-cost/" style="color:#e0502f;font-weight:700">연비·유가 바꿔서 자세히 계산 →</a></p>
</div>
<div id="fm2-bb">${FEST_BB_BASE}</div>
<div class="fm-links"><a id="fm2-page" class="fm-page">📄 이 축제 상세 페이지</a><a id="fm2-hp" target="_blank" rel="noopener">🏛️ 공식 홈페이지</a><a id="fm2-naver" target="_blank" rel="noopener">🔎 네이버에서 보기</a></div>
</div></div>`;
const FEST_MODAL_JS = `<script>
(function(){
  var m=document.getElementById('festmodal'); if(!m) return;
  function esc(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function fy(y){y=String(y||'').replace(/[^0-9]/g,'');if(y.length<8)return '';return y.slice(0,4)+'.'+(+y.slice(4,6))+'.'+(+y.slice(6,8));}
  window.openFestModal=function(ds){
    var img=document.getElementById('fm2-img');
    if(ds.img){img.src=ds.img;img.alt=(ds.name||'')+' 사진';img.style.display='block';}else{img.alt='';img.style.display='none';}
    document.getElementById('fm2-title').textContent=ds.name||'';
    if(window.cjmFestBB)window.cjmFestBB('fm2-bb',ds.name,ds.place);
    var loc=[ds.region,ds.city,ds.place].filter(Boolean).join(' ');
    var dr=fy(ds.start)+(ds.end&&String(ds.end).replace(/[^0-9]/g,'')!==String(ds.start).replace(/[^0-9]/g,'')?' ~ '+fy(ds.end):'');
    document.getElementById('fm2-meta').textContent=[dr,loc].filter(Boolean).join('  ·  ');
    var ovTxt=ds.ov||ds.desc||'';
    document.getElementById('fm2-ov').innerHTML=ovTxt&&window.cjmProse?window.cjmProse(ovTxt):esc(ovTxt||'상세 개요는 아래 네이버·공식 홈페이지에서 확인하세요.');
    var nearEl=document.getElementById('fm2-near');nearEl.innerHTML='';
    if(ds.near){try{var arr=JSON.parse(decodeURIComponent(ds.near));if(arr&&arr.length){nearEl.innerHTML='<div style="font-weight:800;color:#0a6c63;margin:16px 0 8px">📍 근처 가볼 곳</div><div style="display:flex;flex-wrap:wrap;gap:8px">'+arr.map(function(n){return '<a href="https://search.naver.com/search.naver?query='+encodeURIComponent(n.t)+'" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;background:#f4faf8;border:1px solid #dcefeb;border-radius:20px;padding:6px 12px;font-size:.85rem;font-weight:700;color:#374151;text-decoration:none">'+(n.img?'<img src="'+esc(n.img)+'" alt="'+esc(n.t)+'" loading="lazy" style="width:22px;height:22px;border-radius:50%;object-fit:cover" onerror="this.style.display=&#39;none&#39;">':'')+esc(n.t)+' <span style="color:#9aa3af;font-weight:600">'+esc(n.ty)+(n.d?' '+n.d+'km':'')+'</span></a>';}).join('')+'</div>';}}catch(e){}}
    var hp=document.getElementById('fm2-hp');
    if(ds.hp){hp.href=(ds.hp.indexOf('http')===0?ds.hp:'http://'+ds.hp);hp.style.display='inline-block';}else{hp.style.display='none';}
    document.getElementById('fm2-naver').href='https://search.naver.com/search.naver?query='+encodeURIComponent((ds.name||'')+' 축제');
    // 이 축제에 상세 페이지가 있으면 그리로 보낸다.
    // ⚠️ 상세 140개를 만들어 놓고 모달에서 링크를 안 걸어 둬서, 사이트 절반이 사람 눈에 안 보였다(2026-08-10).
    (function(){
      var btn=document.getElementById('fm2-page'); if(!btn) return;
      btn.style.display='none';
      var show=function(map){ var s=map&&map[ds.name]; if(s){ btn.href='/festival/'+s+'/'; btn.style.display='inline-block'; } };
      if(!window.__fpP) window.__fpP=fetch('/festival/map.json').then(function(r){return r.json();}).catch(function(){return {};});
      window.__fpP.then(show);
    })();
    if(window.cjmResetCalc){var cp=window.cjmClean(ds.place);window.cjmResetCalc('fmc',window.cjmCands(ds.name,(ds.city?ds.city+' ':'')+cp,cp,(ds.region||'')+' '+(ds.city||''),ds.city));}
    m.classList.add('show');
  };
  function close(){m.classList.remove('show');}
  document.getElementById('fm2x').addEventListener('click',close);
  m.addEventListener('click',function(e){if(e.target.id==='festmodal')close();});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')close();});
})();
</script>`;

// 공용 장소 모달 (반려견·무장애·걷기 카드 클릭 시 사이트 내 표시 — 네이버 이탈 방지)
const PLACE_MODAL_HTML = `<div id="placemodal" class="fmodal"><div class="fmbox">
<button class="fmx" id="pm2x" aria-label="닫기">✕</button>
<img id="pm2-img" class="fm-img" alt="">
<h3 id="pm2-title"></h3>
<p id="pm2-meta"></p>
<div id="pm2-body"></div>
<div class="fmcalc">
<h4>🧮 여기까지 가는 비용, 얼마나 들까?</h4>
<div class="row"><input id="pmc-from" type="text" placeholder="출발지 (예: 서울역, 수원시청)" autocomplete="off"><button id="pmc-go" type="button">계산</button></div>
<div id="pmc-out"></div>
<p class="hint">자동차(연료+통행료+주차) vs 대중교통·KTX 편도 비용 비교 · <a href="/trip-cost/" style="color:#e0502f;font-weight:700">연비·유가 바꿔서 자세히 계산 →</a></p>
</div>
<div id="pmc-buy"></div>
<div class="fm-links"><a id="pm2-map" target="_blank" rel="noopener">🗺️ 지도</a><a id="pm2-naver" target="_blank" rel="noopener">🔎 네이버에서 보기</a></div>
</div></div>`;
const PLACE_MODAL_JS = `<script>
(function(){
  var m=document.getElementById('placemodal'); if(!m) return;
  window.openPlaceModal=function(o){
    var img=document.getElementById('pm2-img'); if(o.img){img.src=o.img;img.style.display='block';}else{img.style.display='none';}
    document.getElementById('pm2-title').textContent=o.title||'';
    document.getElementById('pm2-meta').textContent=o.meta||'';
    document.getElementById('pm2-body').innerHTML=o.body||'';
    document.getElementById('pm2-naver').href=o.naver||('https://search.naver.com/search.naver?query='+encodeURIComponent(o.title||''));
    var mp=document.getElementById('pm2-map'); if(o.map){mp.href=o.map;mp.style.display='inline-block';}else{mp.style.display='none';}
    if(window.cjmResetCalc)window.cjmResetCalc('pmc',window.cjmCands(o.title,window.cjmClean(o.title),o.dest,o.meta));
    var pb=document.getElementById('pmc-buy'); if(pb) pb.innerHTML=window.CJM_BUYBOX||'';
    m.classList.add('show');
  };
  function close(){m.classList.remove('show');}
  document.getElementById('pm2x').addEventListener('click',close);
  m.addEventListener('click',function(e){if(e.target.id==='placemodal')close();});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')close();});
})();
</script>`;

// 🔖 2026-09-11 — 아이폰 구독 경로.
//   아이폰은 «홈 화면에 추가»된 상태(standalone)에서만 웹푸시를 받을 수 있다.
//   매니페스트가 없으면 구독 자체가 «불가능»하다 — 버튼도 안 뜬다.
//   실측 근거(2026-09-11): OneSignal 구독자 55명 중 iOS 0명. 그런데 GA4 28일 기준
//   iOS Safari 는 세션의 9.7% 다. 안 되는 게 아니라 «길이 없었던» 것이다.
//   ⚠️ 정규식을 쓰지 않는다 — 여기는 템플릿 리터럴 안이라 \\/ 가 / 로 풀려 정규식이 깨진다.
//   ⚠️ 첫 방문자에게는 띄우지 않는다. cjm_int(관심사 누적)의 합이 3 이상 — 세 번째 화면부터.
//   ⚠️ 한 번 닫으면 다시 뜨지 않는다(cjm_a2hs=no). 알림 안내로 사람을 쫓아내면 안 된다.
const IOS_PWA_JS = `<script>
(function(){
  try{
    var ua=navigator.userAgent||'';
    if(ua.indexOf('iPhone')<0&&ua.indexOf('iPad')<0&&ua.indexOf('iPod')<0) return;
    if(navigator.standalone) return;
    if(localStorage.getItem('cjm_a2hs')==='no') return;
    var c={};try{c=JSON.parse(localStorage.getItem('cjm_int')||'{}')||{};}catch(e){}
    var n=0;for(var k in c){n+=c[k]||0;}
    if(n<3) return;
    var d=document.createElement('div');
    /* ⚠️ z-index 는 90 이다 — 축제·장소 모달(.fmodal)이 100 이라 그 «아래»에 있어야 한다.
       9998 로 두면 모달을 열었을 때 안내가 그 위로 떠오른다(2026-09-11 실측으로 잡음).
       ⚠️ bottom 은 safe-area 를 더한다 — 아이폰 홈 인디케이터·사파리 하단 바에 가리지 않게. */
    d.setAttribute('style','position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:90;background:#fff;border:1px solid #e5e0d8;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.18);padding:14px;font-size:14px;line-height:1.55;color:#2b2b2b');
    d.innerHTML='<div style="font-weight:700;margin-bottom:4px">🔔 새 축제·장날을 알림으로 받아 보세요</div>'
      +'<div style="color:#5b5b5b">아이폰은 <b>홈 화면에 추가</b>를 해야 알림을 받을 수 있습니다.<br>화면 아래 <b>공유</b> 버튼 → <b>홈 화면에 추가</b>를 누르세요.</div>'
      +'<div style="margin-top:10px;text-align:right"><button id="cjm-a2hs-x" style="border:0;background:#f1efea;color:#444;border-radius:9px;padding:7px 14px;font-size:13px">닫기</button></div>';
    document.body.appendChild(d);
    document.getElementById('cjm-a2hs-x').addEventListener('click',function(){
      try{localStorage.setItem('cjm_a2hs','no');}catch(e){}
      if(d.parentNode)d.parentNode.removeChild(d);
      if(window.gtag)gtag('event','a2hs_close');
    });
    if(window.gtag)gtag('event','a2hs_show');
  }catch(e){}
})();
</script>`;

// 🔔 2026-09-11 — 홈 상단 알림 신청 버튼.
//   왜: 구독 배너는 «첫 페이지뷰 10초 뒤에 저절로» 뜨는 방식뿐이라(OneSignal Push Slide Prompt),
//   그 10초 전에 나간 사람은 신청할 길이 아예 없었고, 이미 신청한 사람도 자기가 구독 중인지 알 수 없었다.
//   실측 근거(2026-09-11): 트래픽은 모바일 76%인데 구독자는 Win32 34 · 안드로이드 20 · iOS 0.
//   ⚠️ 기본이 hidden 이다. 웹푸시를 못 쓰는 브라우저(홈 화면 추가 전의 아이폰 사파리 등)에서는
//      끝까지 안 보인다 — 눌러도 아무 일 없는 죽은 버튼을 내보내지 않기 위해서다.
//   ⚠️ 정규식을 쓰지 않는다 — 템플릿 리터럴 안이라 \\/ 가 / 로 풀려 깨진다.
//   ⚠️ 브라우저가 «거부»로 기억한 경우엔 버튼으로 되돌릴 수 없다. 그때는 주소창 자물쇠에서
//      직접 바꿔야 한다고 «말해 준다» — 눌러도 안 되는 버튼을 남겨 두면 사람은 사이트를 탓한다.
const NOTI_JS = `<script>
(function(){
  var box=document.getElementById('home-noti');
  var btn=document.getElementById('noti-btn');
  var msg=document.getElementById('noti-state');
  if(!box||!btn||!msg) return;
  window.OneSignalDeferred=window.OneSignalDeferred||[];
  window.OneSignalDeferred.push(function(OneSignal){
    try{
      if(!OneSignal.Notifications||!OneSignal.Notifications.isPushSupported()) return;
      box.hidden=false;
      function paint(){
        var denied=(typeof Notification!=='undefined'&&Notification.permission==='denied');
        var on=!!(OneSignal.User&&OneSignal.User.PushSubscription&&OneSignal.User.PushSubscription.optedIn);
        if(denied){
          btn.textContent='🔕 알림이 차단되어 있어요';
          btn.disabled=true;btn.className='noti-btn off';
          msg.textContent='주소창 왼쪽 자물쇠 → 알림 → 허용으로 바꾸면 받을 수 있어요.';
          return;
        }
        btn.disabled=false;
        if(on){
          btn.textContent='🔔 알림 받는 중 — 끄기';
          btn.className='noti-btn on';
          msg.textContent='새 축제와 오늘 서는 장날을 알려드려요.';
        }else{
          btn.textContent='🔔 새 축제·장날 알림 받기';
          btn.className='noti-btn';
          msg.textContent='주말 근처 축제·행사 소식을 받아보세요. 언제든 끌 수 있어요.';
        }
      }
      paint();
      if(OneSignal.User&&OneSignal.User.PushSubscription&&OneSignal.User.PushSubscription.addEventListener)
        OneSignal.User.PushSubscription.addEventListener('change',paint);
      btn.addEventListener('click',function(){
        var on=!!(OneSignal.User&&OneSignal.User.PushSubscription&&OneSignal.User.PushSubscription.optedIn);
        if(window.gtag)gtag('event',on?'noti_off':'noti_on');
        var p=on?OneSignal.User.PushSubscription.optOut():OneSignal.User.PushSubscription.optIn();
        if(p&&p.then)p.then(function(){setTimeout(paint,400);}).catch(function(){setTimeout(paint,400);});
        else setTimeout(paint,800);
      });
    }catch(e){}
  });
})();
</script>`;

// 킥④ 찜하기 (모든 카드 페이지 공통, localStorage)
const FAV_JS = `<script>
(function(){
  const KEY = 'cjm_favs';
  const get = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch(e) { return []; } };
  document.querySelectorAll('.fav').forEach(b => {
    const n = b.dataset.name;
    if (get().indexOf(n) !== -1) { b.textContent = '♥'; b.classList.add('on'); }
    b.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      const f = new Set(get());
      if (f.has(n)) { f.delete(n); b.textContent = '♡'; b.classList.remove('on'); }
      else {
        f.add(n); b.textContent = '♥'; b.classList.add('on');
        b.animate([{transform:'scale(1)'},{transform:'scale(1.6)'},{transform:'scale(1)'}], {duration:320});
      }
      localStorage.setItem(KEY, JSON.stringify(Array.from(f)));
      if (window.renderFavs) window.renderFavs();
    });
  });
})();
</script>`;

// 🔖 찜한 축제 캘린더 담기 (.ics 다운로드) — 2026-08-24 추가
const CAL_JS = `<script>
(function(){
  var CRLF = String.fromCharCode(13, 10);
  function icsText(s){
    s = String(s || '');
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      out += (c === ',' || c === ';') ? ' ' : c;
    }
    return out;
  }
  function plusDay(d){
    var y = +d.slice(0,4), m = +d.slice(4,6) - 1, dd = +d.slice(6,8);
    var dt = new Date(y, m, dd + 1);
    var mm = dt.getMonth() + 1, day = dt.getDate();
    return '' + dt.getFullYear() + (mm < 10 ? '0' : '') + mm + (day < 10 ? '0' : '') + day;
  }
  function stamp(){
    var d = new Date(), pad = function(n){ return (n < 10 ? '0' : '') + n; };
    return '' + d.getUTCFullYear() + pad(d.getUTCMonth()+1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z';
  }
  document.querySelectorAll('.cal-ics').forEach(function(b){
    b.addEventListener('click', function(){
      var t = b.dataset.title || '', s = b.dataset.start || '', e = b.dataset.end || s, loc = b.dataset.loc || '', slug = b.dataset.slug || 'festival';
      var lines = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//chukjemoa.co.kr//festival//KO', 'BEGIN:VEVENT',
        'UID:' + slug + '-' + s + '@chukjemoa.co.kr',
        'DTSTAMP:' + stamp(),
        'DTSTART;VALUE=DATE:' + s,
        'DTEND;VALUE=DATE:' + plusDay(e),
        'SUMMARY:' + icsText(t)
      ];
      if (loc) lines.push('LOCATION:' + icsText(loc));
      lines.push('END:VEVENT', 'END:VCALENDAR');
      var blob = new Blob([lines.join(CRLF)], { type: 'text/calendar;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = slug + '.ics';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ URL.revokeObjectURL(url); }, 3000);
    });
  });
})();
</script>`;

// 킥③ 내 주변 축제 (geolocation → 가까운 순 정렬 + 거리 배지)
const NEARBY_JS = `<script>
(function(){
  const btn = document.getElementById('nearby-btn');
  if (!btn) return;
  function dist(a, b, c, d) {
    const R = 6371, r = Math.PI / 180;
    const x = Math.pow(Math.sin((c-a)*r/2), 2) + Math.cos(a*r)*Math.cos(c*r)*Math.pow(Math.sin((d-b)*r/2), 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  btn.addEventListener('click', () => {
    if (!navigator.geolocation) { alert('이 브라우저는 위치 기능을 지원하지 않아요.'); return; }
    btn.textContent = '📍 위치 확인 중...';
    navigator.geolocation.getCurrentPosition(pos => {
      const la = pos.coords.latitude, lo = pos.coords.longitude;
      const grid = document.getElementById('nearby-grid') || document.querySelector('.grid');
      const cards = Array.from(grid.querySelectorAll('.card[data-lat]'));
      cards.forEach(c => {
        const km = Math.round(dist(la, lo, +c.dataset.lat, +c.dataset.lng));
        c.dataset.km = km;
        const el = c.querySelector('.km');
        if (el) el.textContent = '📍 ' + km + 'km';
      });
      cards.sort((a, b) => +a.dataset.km - +b.dataset.km).forEach(c => grid.appendChild(c));
      btn.textContent = '📍 가까운 순으로 정렬됨 ✓';
      btn.classList.add('done');
    }, () => {
      btn.textContent = '📍 내 주변 축제 보기';
      alert('위치 권한을 허용하면 가까운 축제부터 보여드려요!');
    }, { timeout: 8000 });
  });
})();
</script>`;

// 입장 불꽃놀이 효과 (세션당 1회)
const FIREWORKS_JS = `<script>
(function(){
  if (sessionStorage.getItem('fw')) return;
  sessionStorage.setItem('fw', '1');
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999';
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  cv.width = innerWidth; cv.height = innerHeight;
  const colors = ['#ff6b4a','#ffd93c','#6bcB77','#4d96ff','#ff6bd6','#fff'];
  let parts = [], done = false;
  function burst(x, y) {
    const c = colors[Math.floor(Math.random()*colors.length)];
    for (let i = 0; i < 60; i++) {
      const a = Math.PI*2*i/60, v = 2+Math.random()*3;
      parts.push({x, y, vx: Math.cos(a)*v, vy: Math.sin(a)*v, life: 70+Math.random()*30, c});
    }
  }
  let n = 0;
  const iv = setInterval(() => {
    burst(cv.width*(0.15+Math.random()*0.7), cv.height*(0.15+Math.random()*0.4));
    if (++n >= 5) { clearInterval(iv); done = true; }
  }, 450);
  (function loop(){
    ctx.clearRect(0,0,cv.width,cv.height);
    parts = parts.filter(p => p.life > 0);
    parts.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.vy += 0.04; p.life--;
      ctx.globalAlpha = Math.min(1, p.life/50);
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, 7); ctx.fill();
    });
    if (!done || parts.length) requestAnimationFrame(loop);
    else cv.remove();
  })();
})();
</script>`;

function regionFilter(list) {
  const regions = [...new Set(list.map(f => f.region))];
  const btns = regions.map(r => `<button class="rbtn" data-r="${esc(r)}">${esc(r)}</button>`).join('');
  return `<div class="filter"><button class="rbtn active" data-r="all">전체</button>${btns}</div>
<script>
document.querySelectorAll('.rbtn').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.rbtn').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  const r = b.dataset.r;
  document.querySelectorAll('.card').forEach(c => {
    c.style.display = (r === 'all' || c.dataset.region === r) ? '' : 'none';
  });
}));
</script>`;
}

// ---------- 「이 근처 또 어디 가지」 AI 상담 (공용) ----------
// ⚠️ 그동안 AI 상담은 /course/ 와 외국어 방문차수에만 있었다. 정작 페이지가 제일 많은
//    축제 상세 140개·걷기길에는 없어서, 다 읽고 나면 갈 데가 없었다(2026-08-10).
// 비용: 세션(3턴) 약 20~25원. api/plan.js 의 4중 캡(Referer·IP 12회/일·전체 400회/일·max_tokens 900)을 그대로 탄다.
// ★ 접었다 펴는 형태 — 안 누르면 호출이 아예 없다. 그래서 페이지 수를 늘려도 비용이 안 늘어난다.
const NEAR_AI_CSS = `
.nai{margin:34px 0 8px;border:2px solid #9fdcd3;border-radius:16px;background:#f2fbf9;overflow:hidden;box-shadow:0 3px 14px rgba(15,157,143,.09)}
.nai>summary{list-style:none;cursor:pointer;padding:15px 18px;font-weight:900;font-size:1.03rem;color:#0a6c63;display:flex;align-items:center;gap:9px;background:#e4f6f2}
.nai>summary::-webkit-details-marker{display:none}
.nai>summary::after{content:'＋';margin-left:auto;font-weight:700;color:#8fc9c1}
.nai[open]>summary::after{content:'−'}
.nai .naib{padding:0 18px 18px}
.nai .naih{font-size:.88rem;color:#5b6470;line-height:1.6;margin-bottom:12px}
.nai .nailog{display:flex;flex-direction:column;gap:10px;margin-bottom:12px}
.nai .naimsg{padding:11px 14px;border-radius:13px;font-size:.92rem;line-height:1.66;white-space:pre-wrap}
.nai .naimsg.u{background:#0f9d8f;color:#fff;align-self:flex-end;max-width:82%;border-bottom-right-radius:4px}
.nai .naimsg.a{background:#fff;border:1px solid #e4f2ee;align-self:flex-start;max-width:94%;border-bottom-left-radius:4px}
.nai .naichips{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:11px}
.nai .naichips button{border:1px solid #d9ece8;background:#fff;color:#41525c;border-radius:15px;padding:7px 12px;font-size:.85rem;font-weight:600;cursor:pointer;font-family:inherit;transition:border-color .16s,color .16s}
.nai .naichips button:hover{border-color:#0f9d8f;color:#0f9d8f}
.nai .nairow{display:flex;gap:8px}
.nai .nairow input{flex:1;min-width:0;padding:11px 14px;border:1.5px solid #e0efec;border-radius:12px;font-family:inherit;font-size:.93rem}
.nai .nairow input:focus{outline:none;border-color:#5ac8ba}
.nai .nairow button{flex:none;padding:11px 18px;border:0;border-radius:12px;background:#0f9d8f;color:#fff;font-weight:800;font-size:.92rem;cursor:pointer;font-family:inherit}
.nai .nairow button:disabled{background:#b9d6d1;cursor:default}
.nai .naifoot{margin-top:10px;font-size:.79rem;color:#93a0a8;line-height:1.55}
`;
// place = 이 페이지가 다루는 곳 이름 · data = 이 페이지가 이미 보여주고 있는 근처 목록(JSON)
function nearAiBox(place, data, chips) {
  const cs = (chips || ['축제 말고 근처에 뭐가 더 있나요?', '비 오면 어디로 갈까요?', '아이랑 가도 괜찮은 곳은?'])
    .map(c => `<button type="button">${esc(c)}</button>`).join('');
  // ⚠️ 2026-08-10: 원래 접혀 있었는데, 장남 님이 "AI 상담이 어디 있냐"고 물으셨다. 못 찾으신 게 맞다.
  //    접어둔 이유가 "비용"이라고 적어 뒀었는데 **틀린 인과였다** — API 호출은 칩이나 「보내기」를 눌러야 일어난다.
  //    펼치는 것만으로는 호출이 0이다. 즉 접어둔 건 비용을 한 푼도 안 아끼면서 발견성만 죽이고 있었다.
  return `<details class="nai" id="nai" open>
<summary>💬 이 근처, 또 어디 가면 좋을지 물어보세요</summary>
<div class="naib">
<p class="naih">이 페이지에 정리해 둔 <b>${esc(place)}</b> 주변 자료만 보고 답합니다. 없는 곳을 지어내지 않습니다.</p>
<div class="nailog" id="nailog"></div>
<div class="naichips" id="naichips">${cs}</div>
<div class="nairow"><input id="naiin" type="text" placeholder="예) 걷기 좋은 곳부터 보고 싶어요" maxlength="200"><button id="naisend" type="button">보내기</button></div>
<p class="naifoot">답변은 AI가 만듭니다. 영업시간·요금·예약은 저희 데이터에 없어 답하지 않습니다 — 가시기 전에 직접 확인하세요.</p>
</div>
<script type="application/json" id="naidata">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
</details>`;
}
const NEAR_AI_JS = `<script>
(function(){
  var box=document.getElementById('nai'); if(!box) return;
  var log=document.getElementById('nailog'), inp=document.getElementById('naiin'),
      btn=document.getElementById('naisend'), chips=document.getElementById('naichips'),
      raw=document.getElementById('naidata');
  var DATA={}; try{ DATA=JSON.parse(raw.textContent); }catch(e){}
  var hist=[], busy=false;
  function add(role,txt){
    var d=document.createElement('div');
    d.className='naimsg '+(role==='user'?'u':'a');
    d.textContent=txt; log.appendChild(d); d.scrollIntoView({block:'nearest',behavior:'smooth'});
    return d;
  }
  function ask(q){
    if(busy||!q) return;
    busy=true; btn.disabled=true; inp.value='';
    if(window.cjmTrack) window.cjmTrack('ai_ask', { turn: hist.length/2 + 1, place: (DATA.place||'').slice(0,60) });
    if(chips) chips.style.display='none';
    add('user',q);
    var wait=add('a','…');
    fetch('/api/plan',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({mode:'near',q:q,place:DATA.place,near:DATA.near,history:hist.slice(-4)})})
      .then(function(r){return r.json();})
      .then(function(j){
        var t=j.text||'답을 만들지 못했습니다.';
        wait.textContent=t;
        hist.push({role:'user',content:q},{role:'assistant',content:t});
      })
      .catch(function(){ wait.textContent='연결에 문제가 있었습니다. 잠시 후 다시 시도해 주세요.'; })
      .then(function(){ busy=false; btn.disabled=false; inp.focus(); });
  }
  btn.addEventListener('click',function(){ ask(inp.value.trim()); });
  inp.addEventListener('keydown',function(e){ if(e.key==='Enter'){ e.preventDefault(); ask(inp.value.trim()); } });
  if(chips) chips.addEventListener('click',function(e){ if(e.target.tagName==='BUTTON') ask(e.target.textContent); });
})();
<\/script>`;


const CSS = `
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Pretendard Variable',Pretendard,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#1f2937;line-height:1.65;background:#fff;letter-spacing:-.01em}
a{color:inherit;text-decoration:none}
.wrap{max-width:1080px;margin:0 auto;padding:0 20px}
header{position:sticky;top:0;z-index:50;background:rgba(255,255,255,.92);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid #e4f2ee;padding:13px 0}
header .wrap{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px}
.logo{font-size:1.35rem;font-weight:900;color:#0f9d8f}
/* 🌏 외국어 페이지의 로고 — 한글 「축제모아」만 있으면 외국인은 읽지 못한다. 로마자를 나란히 둔다(브랜드는 한글이 정본). */
.logo-rom{font-size:.86rem;font-weight:800;color:#5eb8ad;letter-spacing:.02em;margin-left:2px}
/* 🏙 외국어 홈의 숫자 타일·도시 카드 */
.ih-stat{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0 4px}
.ih-stat div{background:#f4faf8;border:1.5px solid #dcefeb;border-radius:12px;padding:11px 17px;font-size:.85rem;color:#0a6c63;font-weight:700}
.ih-stat b{display:block;font-size:1.3rem;color:#0a6c63}
.ih-cities{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));margin:10px 0}
.ih-cities a{display:block;background:#fff;border:1.5px solid #e2ecea;border-radius:12px;padding:13px 15px;text-decoration:none;font-weight:800;color:#0a6c63}
.ih-cities a span{display:block;font-size:.8rem;color:#9aa3af;font-weight:700;margin-top:2px}
nav a{margin-left:20px;font-weight:600;font-size:.95rem;color:#4b5563;transition:color .15s}
nav a:hover{color:#0f9d8f}
.hero{position:relative;overflow:hidden;background:url('/img/hero.webp') center/cover;color:#fff;text-align:center}
.hero-vid{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.hero-inner{position:relative;z-index:1;padding:88px 20px 96px;background:linear-gradient(180deg,rgba(20,10,25,.28),rgba(20,10,25,.62))}
.hero h1{font-size:clamp(1.7rem,4.2vw,2.7rem);font-weight:900;letter-spacing:-.03em;margin-bottom:12px;text-shadow:0 2px 14px rgba(0,0,0,.45)}
.hero p{font-size:clamp(.98rem,1.8vw,1.15rem);opacity:.96;text-shadow:0 1px 6px rgba(0,0,0,.45)}
.hero-cta{margin-top:26px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.hero-cta a{padding:13px 26px;border-radius:28px;font-weight:800;font-size:.98rem;transition:transform .15s}
.hero-cta a:hover{transform:translateY(-2px)}
.hero-cta .cta1{background:#0f9d8f;color:#fff;box-shadow:0 6px 18px rgba(15,157,143,.45)}
.hero-cta .cta2{background:rgba(255,255,255,.16);color:#fff;border:1.5px solid rgba(255,255,255,.65);backdrop-filter:blur(4px)}
.hero-stats{margin-top:28px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
.hero-stats span{background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.28);backdrop-filter:blur(4px);padding:6px 15px;border-radius:18px;font-size:.85rem;font-weight:600}
.hero-stats span b{font-weight:900;font-variant-numeric:tabular-nums}
/* 라이브 배지 — 매일 바뀌는 문구가 여기 돈다 */
.hero-live{display:inline-flex;align-items:center;gap:8px;background:rgba(0,0,0,.34);border:1px solid rgba(255,255,255,.3);backdrop-filter:blur(6px);padding:7px 16px 7px 13px;border-radius:999px;font-size:.87rem;font-weight:700;margin-bottom:16px;max-width:92vw}
.hero-live #hero-live-txt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:opacity .45s}
.hero-live b{font-weight:900;color:#ffd9a8}
.hero-live .dot{flex:none;width:8px;height:8px;border-radius:50%;background:#4ade80;box-shadow:0 0 0 0 rgba(74,222,128,.7);animation:hpulse 2.2s infinite}
/* 홈 전용 히어로 — .hero* 는 다른 언어판 홈에서도 쓰므로 절대 건드리지 않고, 새 이름공간으로만 만든다 */
.home-hero{position:relative;padding:56px 20px 44px;background:radial-gradient(circle at 10% 12%,rgba(15,157,143,.09),transparent 46%),radial-gradient(circle at 92% 88%,rgba(255,107,74,.08),transparent 48%),#f4faf8}
.home-hero-inner{max-width:1180px;margin:0 auto}
.home-live{display:inline-flex;align-items:center;gap:7px;font-size:.82rem;font-weight:700;color:#0a6c63;background:#eafbef;padding:6px 14px;border-radius:999px;margin-bottom:18px}
.home-live #hero-live-txt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:70vw;transition:opacity .45s}
.home-live b{font-weight:900;color:#0c7d72}
.home-live .dot{flex:none;width:7px;height:7px;border-radius:50%;background:#4ade80;box-shadow:0 0 0 0 rgba(74,222,128,.7);animation:hpulse 2.2s infinite}
.home-grid{display:grid;grid-template-columns:1.05fr 1fr;gap:36px;align-items:center}
/* ⭐ 2026-09-03: h1 을 브랜드명으로 바꿨다. 같은 이름을 쓰는 travel-info.co.kr 이 구글 「축제모아」
   1위이고 우리는 2위인데, 그것도 홈이 아니라 /search 가 걸렸다 — 홈 h1 에 브랜드명이 없어서다.
   ⚠️ h1 을 숨기거나 1px 로 만들지 않는다(클로킹). 눈에 보이는 워드마크로 두고,
      원래 큰 문구는 바로 아래 부제로 내려 «보이는 것»은 사실상 그대로 유지한다. */
.home-left h1{font-size:clamp(1.35rem,2.2vw,1.7rem);line-height:1.2;letter-spacing:-.03em;margin:0 0 6px;color:#0a6c63;font-weight:900}
.home-h1sub{font-size:clamp(1.5rem,3vw,2.15rem);line-height:1.35;letter-spacing:-.02em;margin:0 0 10px;color:#1f2937;font-weight:800}
.home-h1sub b{color:#0a6c63}
.home-left>p{color:#6b7280;font-size:.94rem;margin:0 0 22px}
.home-left>p.home-h1sub{color:#1f2937;margin:0 0 10px}
.home-stats{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:24px}
.home-stats .stat{background:#fff;border:1px solid #dcefeb;border-radius:13px;padding:14px 15px;display:block;color:inherit;text-decoration:none;transition:transform .15s,border-color .15s,box-shadow .15s}
.home-stats .stat:hover{transform:translateY(-2px);border-color:#a9e5dd;box-shadow:0 6px 16px rgba(31,41,55,.08)}
.home-stats .stat b{display:block;font-size:1.35rem;font-weight:900;font-variant-numeric:tabular-nums;color:#0f9d8f}
.home-stats .stat .stat-label{font-size:.76rem;color:#6b7280;margin-top:3px;font-weight:600}
.home-cta{display:flex;gap:10px;flex-wrap:wrap}
.home-cta1{background:#0f9d8f;color:#fff;font-weight:800;font-size:.94rem;padding:13px 24px;border-radius:11px;box-shadow:0 6px 18px rgba(15,157,143,.3);transition:transform .15s}
.home-cta1:hover{transform:translateY(-2px)}
.home-cta2{background:#fff;color:#0c7d72;font-weight:700;font-size:.94rem;padding:13px 22px;border-radius:11px;border:1.5px solid #a9e5dd;transition:transform .15s}
.home-cta2:hover{transform:translateY(-2px)}
/* 🔔 홈 알림 신청 — CTA 두 개보다 «한 단 낮은» 무게로 둔다. 여기가 주인공이 아니다. */
.home-noti{margin-top:14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.noti-btn{background:#fff;color:#0c7d72;font-weight:800;font-size:.9rem;padding:10px 18px;border-radius:999px;border:1.5px solid #a9e5dd;cursor:pointer;transition:transform .15s}
.noti-btn:hover{transform:translateY(-2px)}
.noti-btn.on{background:#0f9d8f;border-color:#0f9d8f;color:#fff}
.noti-btn.off{background:#f3f4f6;border-color:#e5e7eb;color:#9ca3af;cursor:default}
.noti-btn.off:hover{transform:none}
.noti-state{font-size:.82rem;color:#5b6b68;line-height:1.5}
@media(max-width:640px){.home-noti{gap:7px}.noti-state{font-size:.79rem}}
.home-right{position:relative}
.home-map{position:relative;background:#fff;border:1px solid #dcefeb;border-radius:16px;height:300px;overflow:hidden}
.home-map-cap{position:absolute;top:13px;left:15px;font-size:.7rem;color:#6b7280;font-weight:700;z-index:3}
.home-map-cap a{color:#0f9d8f;text-decoration:none;font-weight:800}
.home-map-cap a:hover{text-decoration:underline}
.home-map-shape{position:absolute;inset:22px 44px;background:linear-gradient(160deg,#f2fbf9,#f2fbfa);border-radius:38% 62% 55% 45%/45% 40% 60% 55%;border:1px solid #dcefeb}
.home-map-pt{position:absolute;width:11px;height:11px;border-radius:50%;background:#0f9d8f;box-shadow:0 0 0 5px rgba(15,157,143,.16);transform:translate(-50%,-50%)}
.home-map-pt.fes{background:#0f9d8f;box-shadow:0 0 0 5px rgba(15,157,143,.16)}
.home-map-pt.mkt{background:#ff6b4a;box-shadow:0 0 0 5px rgba(255,107,74,.16)}
.home-map-legend{position:absolute;bottom:12px;right:14px;display:flex;gap:11px;font-size:.68rem;color:#6b7280;font-weight:700;z-index:3}
.home-map-legend span{display:inline-flex;align-items:center;gap:5px}
.home-map-legend i{width:8px;height:8px;border-radius:50%;display:inline-block}
.home-market-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.home-chip{font-size:.78rem;font-weight:600;color:#374151;background:#fff;border:1px solid #dcefeb;padding:7px 12px;border-radius:999px}
.home-chip b{color:#0a6c63}
.home-chip.more{color:#6b7280}
@media(max-width:900px){.home-grid{grid-template-columns:1fr}.home-map{height:240px}}
@media(max-width:520px){.home-hero{padding:40px 16px 32px}}
@keyframes hpulse{0%{box-shadow:0 0 0 0 rgba(74,222,128,.6)}70%{box-shadow:0 0 0 9px rgba(74,222,128,0)}100%{box-shadow:0 0 0 0 rgba(74,222,128,0)}}
/* 스크롤 등장 */
.reveal{opacity:0;transform:translateY(14px);transition:opacity .55s ease,transform .55s ease}
.reveal.on{opacity:1;transform:none}
/* ⚠️ 모바일에서는 비디오를 아예 틀지 않는다 — 이 사이트 모바일 비중이 65~93%라 LCP가 곧 이탈이다 */
@media(max-width:820px){.hero-vid{display:none}}
.reveal.d1{transition-delay:.06s}.reveal.d2{transition-delay:.12s}
/* 읽기 진행바 — 긴 페이지에서만 JS가 붙인다 */
#readbar{position:fixed;top:0;left:0;height:3px;width:0;z-index:60;background:linear-gradient(90deg,#0f9d8f,#2dd4bf,#f59e0b);transition:width .12s linear;pointer-events:none}
/* 자동 목차 — h2가 5개 이상인 페이지에 JS가 삽입 */
.autotoc{margin:22px 0 4px;background:#f4fbfa;border:1px solid #d9f0ec;border-radius:14px;padding:14px 17px}
.autotoc>b{display:block;font-size:.86rem;color:#0c7d72;margin-bottom:9px;font-weight:800;letter-spacing:-.01em}
.autotoc ol{list-style:none;display:flex;flex-wrap:wrap;gap:7px}
.autotoc a{display:inline-block;font-size:.86rem;font-weight:600;color:#4b5563;padding:5px 12px;border-radius:15px;background:#fff;border:1px solid #e2efec;transition:color .18s,border-color .18s,transform .18s,background .18s}
.autotoc a:hover{color:#0f9d8f;border-color:#9fdcd3;transform:translateY(-1px)}
.autotoc a.cur{background:#0f9d8f;color:#fff;border-color:#0f9d8f}
/* 숫자 하이라이트 — 화면에 들어올 때 형광펜이 왼쪽에서 칠해진다 */
.hl{background:linear-gradient(90deg,#ffe9b8,#ffe0a3);background-size:0 42%;background-repeat:no-repeat;background-position:0 86%;transition:background-size .75s cubic-bezier(.22,1,.36,1);border-radius:2px}
.hl.on{background-size:100% 42%}
/* 홈 진입 카드 — 안쪽 페이지로 가는 문 */
.egrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(228px,1fr));gap:14px}
.ecard{display:block;position:relative;overflow:hidden;background:#fff;border:1px solid #e4f2ee;border-radius:16px;padding:20px 18px 18px;box-shadow:0 2px 10px rgba(31,41,55,.05);transition:transform .2s,box-shadow .2s,border-color .2s}
.ecard::after{content:'';position:absolute;left:0;top:0;height:3px;width:0;background:linear-gradient(90deg,#0f9d8f,#2dd4bf);transition:width .35s ease}
.ecard:hover{transform:translateY(-4px);border-color:#bfe6df;box-shadow:0 14px 30px rgba(31,41,55,.12)}
.ecard:hover::after{width:100%}
.ecard .ei{display:block;font-size:1.6rem;margin-bottom:8px}
.ecard b{display:block;font-size:1.06rem;font-weight:800;letter-spacing:-.02em;margin-bottom:6px;color:#0c7d72}
.ecard span:not(.ei){display:block;font-size:.88rem;color:#5b6470;line-height:1.6}
@media(prefers-reduced-motion:reduce){.hero-vid{display:none}.hero-live .dot{animation:none}.reveal{opacity:1;transform:none;transition:none}#readbar{display:none}.hl{background-size:100% 42%;transition:none}}
main{padding:36px 0 56px}
h2.sec{position:relative;font-size:1.45rem;font-weight:800;letter-spacing:-.02em;margin:48px 0 18px;padding-left:15px}
h2.sec::before{content:'';position:absolute;left:0;top:14%;width:5px;height:72%;background:linear-gradient(180deg,#0f9d8f,#2dd4bf);border-radius:4px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:20px}
.card{background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 3px 14px rgba(31,41,55,.08);transition:transform .2s,box-shadow .2s}
.card:hover{transform:translateY(-5px);box-shadow:0 12px 28px rgba(31,41,55,.14)}
.card .card-body{padding:16px 18px 18px}
.card .thumb{position:relative;height:158px;overflow:hidden;background:#d4f1ec}
.card .thumb img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .45s}
.card:hover .thumb img{transform:scale(1.07)}
.card .thumb::after{content:'';position:absolute;inset:auto 0 0 0;height:46%;background:linear-gradient(180deg,transparent,rgba(0,0,0,.28))}
.card .dday{position:absolute;top:10px;left:10px;z-index:2;background:rgba(17,24,39,.72);color:#fff;font-size:.78rem;font-weight:800;padding:4px 11px;border-radius:14px;backdrop-filter:blur(3px)}
.card .dday:empty{display:none}
.card .dday.on{background:#0f9d8f}
.card .dday.off{background:#9ca3af}
.card.ended{opacity:.55}
.card .cat{position:absolute;bottom:10px;left:10px;z-index:2;background:rgba(255,255,255,.94);color:#0c7d72;font-size:.78rem;font-weight:800;padding:3px 11px;border-radius:12px}
.card h3{font-size:1.13rem;font-weight:800;letter-spacing:-.02em;margin:2px 0 6px}
.card .date{font-weight:700;color:#0f9d8f;font-size:.92rem}
.card .loc{font-size:.86rem;color:#6b7280;margin:2px 0 8px}
/* 🌤 2026-09-04: 야외에서 노는 곳엔 날씨가 «갈지 말지»를 정한다 — 목록 카드에도 오늘 예보를 붙인다.
   전역 CSS에 두는 이유: 계곡·단풍·봄꽃·온천·걷기길·오일장이 각자 붙이면 같은 규칙이 6번 실린다. */
.wx-chip{display:inline-block;font-size:.76rem;font-weight:800;color:#2b6cb0;background:#eef5fd;
  border-radius:6px;padding:2px 7px;margin-left:6px;white-space:nowrap;vertical-align:middle}
.wx-chip.rain{color:#fff;background:#2b6cb0}
.card .desc{font-size:.9rem;color:#4b5563;line-height:1.55;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.card-top{display:flex;justify-content:flex-end;align-items:center;margin-bottom:2px}
.badge{font-size:.72rem;padding:3px 9px;border-radius:10px;font-weight:700}
.badge.ok{background:#e5f6e8;color:#1a7f37}
.badge.est{background:#fff2d6;color:#9a6700}
.filter{margin:14px 0 22px;display:flex;flex-wrap:wrap;gap:8px}
.rbtn{border:1.5px solid #a9e5dd;background:#fff;color:#0c7d72;border-radius:20px;padding:7px 17px;font-size:.88rem;cursor:pointer;font-weight:700;transition:all .15s}
.rbtn:hover{border-color:#0f9d8f}
.rbtn.active{background:linear-gradient(135deg,#0f9d8f,#2dd4bf);color:#fff;border-color:transparent;box-shadow:0 4px 12px rgba(15,157,143,.35)}
.monthnav{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:12px;margin:16px 0}
.monthnav a{background:#fff;border:1.5px solid #dcefeb;border-radius:16px;padding:18px 12px;text-align:center;font-weight:800;color:#374151;box-shadow:0 2px 8px rgba(31,41,55,.05);transition:all .18s}
.monthnav a:hover{transform:translateY(-3px);border-color:#7fd8ce;box-shadow:0 8px 20px rgba(15,157,143,.14);color:#0f9d8f}
.monthnav .mn-emoji{display:block;font-size:1.6rem;margin-bottom:6px}
.monthnav .cnt{display:block;font-size:.8rem;color:#9ca3af;font-weight:500;margin-top:2px}
.monthnav-wrap{margin:16px 0}
.monthnav-feat{display:grid;grid-template-columns:1.7fr 1fr;gap:14px;margin-bottom:12px}
.mn-hero{position:relative;display:block;background:linear-gradient(135deg,#0f9d8f,#2dd4bf);border-radius:20px;padding:26px 24px;color:#fff;text-align:left;overflow:hidden;box-shadow:0 12px 28px rgba(15,157,143,.3);transition:transform .18s}
.mn-hero:hover{transform:translateY(-3px)}
.mn-hero .mn-emoji{display:block;font-size:2.4rem;margin-bottom:10px}
.mn-hero b{display:block;font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin-bottom:4px}
.mn-hero .cnt{display:block;font-size:.92rem;color:rgba(255,255,255,.92);font-weight:600}
.mn-next{position:relative;display:block;background:#fff;border:1.5px solid #dcefeb;border-radius:20px;padding:20px;text-align:left;box-shadow:0 4px 14px rgba(31,41,55,.06);transition:transform .18s,border-color .18s}
.mn-next:hover{transform:translateY(-3px);border-color:#7fd8ce}
.mn-next .mn-emoji{display:block;font-size:1.8rem;margin-bottom:8px}
.mn-next b{display:block;font-size:1.15rem;font-weight:800;color:#1f2937;margin-bottom:3px}
.mn-next .cnt{display:block;font-size:.82rem;color:#6b7280;font-weight:600}
.mn-badge{position:absolute;top:14px;right:16px;font-size:.7rem;font-weight:800;padding:4px 10px;border-radius:999px}
.mn-hero .mn-badge{background:rgba(255,255,255,.22);color:#fff}
.mn-next .mn-badge{background:#eafbef;color:#0a6c63}
@media(max-width:620px){.monthnav-feat{grid-template-columns:1fr}}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:16px;overflow:hidden;font-size:.92rem;box-shadow:0 3px 14px rgba(31,41,55,.07)}
th,td{padding:12px 10px;border-bottom:1px solid #e7f5f1;text-align:left}
th{background:#e9f9f5;color:#0a6c63;font-weight:800}
tr:hover td{background:#f3fdfb}
tr.today-open{background:#e5f6e8}
tr.today-open td:first-child::after{content:" 🔴 오늘 장날!";color:#1a7f37;font-size:.78rem;font-weight:700}
.note{font-size:.86rem;color:#7a8a86;margin:10px 0}
body{background:#f4faf8}
footer{background:#12312e;color:#b7ccc6;padding:38px 0;font-size:.86rem;text-align:center;margin-top:20px}
footer a{text-decoration:underline}
footer p{margin:3px 0}
.wkgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(235px,1fr));gap:10px}
.wkchip{background:#fff;border-radius:14px;padding:14px 17px;font-size:.94rem;box-shadow:0 2px 10px rgba(31,41,55,.07);transition:all .18s;border:1.5px solid transparent}
.wkchip:hover{transform:translateY(-3px);border-color:#7fd8ce;box-shadow:0 8px 20px rgba(15,157,143,.14)}
.wkchip span{display:block;font-size:.8rem;color:#9ca3af;margin-top:2px}
.bloglist a{display:block;background:#fff;border-radius:14px;padding:16px 19px;margin-bottom:12px;font-weight:700;box-shadow:0 2px 10px rgba(31,41,55,.07);transition:all .18s;border:1.5px solid transparent}
.bloglist a:hover{transform:translateY(-2px);border-color:#7fd8ce;box-shadow:0 8px 20px rgba(15,157,143,.12)}
.bloglist a span{display:block;font-size:.84rem;color:#9ca3af;font-weight:400;margin-top:3px}
article{background:#fff;border-radius:16px;padding:30px;box-shadow:0 3px 14px rgba(31,41,55,.07)}
article h1{font-size:1.5rem;margin-bottom:14px}
article h2{font-size:1.2rem;margin:22px 0 8px;color:#0a6c63}
article p,article li{margin-bottom:10px;font-size:.96rem}
article:has(>.refs) p a:not([style]):not(.autotoc a):not(.refs a),article:has(>.refs) li a:not([style]):not(.autotoc a):not(.refs a){color:#0c7d72;text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:1px}
article ul{padding-left:20px}
.meta{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;border-top:1px solid #e6f0ec;border-bottom:1px solid #e6f0ec;padding:10px 0;margin:0 0 18px;font-size:.85rem;color:#6b7280}
.meta .by{font-weight:800;color:#0a6c63}
.meta a{color:#0f9d8f;font-weight:700;text-decoration:underline}
.notice{background:#fff8ed;border:1.5px solid #f6dfb8;border-left:4px solid #e9a23b;border-radius:12px;padding:13px 16px;margin:20px 0;font-size:.9rem;color:#6b4f22;line-height:1.6}
.notice b{color:#a86a12}
.refs{background:#f4faf8;border:1.5px solid #dcefeb;border-radius:14px;padding:16px 19px;margin:24px 0 4px}
.refs h3{font-size:1rem;font-weight:800;color:#0a6c63;margin-bottom:8px}
.refs ul{margin:0;padding-left:19px}
.refs li{font-size:.88rem;color:#4b5563;margin-bottom:5px}
.refs a{color:#0c7d72;font-weight:700;text-decoration:underline}
.srcnote{margin-top:14px;padding-top:12px;border-top:1px solid rgba(183,204,198,.28);font-size:.82rem;color:#9db3ad;line-height:1.7}
.fav{position:absolute;top:8px;right:8px;z-index:3;width:34px;height:34px;border-radius:50%;border:none;background:rgba(255,255,255,.92);color:#d1d5db;font-size:1.15rem;line-height:1;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.18);transition:all .15s}
.fav:hover{transform:scale(1.12)}
.fav.on{color:#ff3b6b;background:#fff}
.fav-mini{position:static;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;background:#f4f1ec;color:#9ca3af;border:1.5px solid #e5e7eb;font-size:1.05rem;box-shadow:none;margin-right:6px}
.fav-mini.on{color:#ff3b6b;background:#fff5f7;border-color:#ffc9d6}
.km{position:absolute;bottom:10px;right:10px;z-index:2;background:rgba(17,24,39,.72);color:#fff;font-size:.75rem;font-weight:700;padding:3px 9px;border-radius:12px;backdrop-filter:blur(3px)}
.km:empty{display:none}
.nearby-btn{border:1.5px solid #a9e5dd;background:#fff;color:#0c7d72;border-radius:20px;padding:8px 18px;font-size:.9rem;cursor:pointer;font-weight:800;transition:all .15s;box-shadow:0 2px 8px rgba(15,157,143,.12);font-family:inherit}
.nearby-btn:hover{border-color:#0f9d8f;transform:translateY(-1px)}
.nearby-btn.done{background:linear-gradient(135deg,#0f9d8f,#2dd4bf);color:#fff;border-color:transparent}
.wkchip .wx{display:inline-block;margin-left:6px;font-size:.82rem;font-weight:700;color:#2b7fff;font-style:normal}
.wkchip .wx:empty{display:none}
.testbanner{display:block;margin:34px 0 6px;background:linear-gradient(115deg,#3b1a5c,#7a2fbf 55%,#0f9d8f);color:#fff;border-radius:18px;padding:26px 28px;box-shadow:0 8px 24px rgba(122,47,191,.3);transition:transform .18s}
.testbanner:hover{transform:translateY(-3px)}
.testbanner strong{font-size:1.22rem;display:block;margin-bottom:4px}
.testbanner span{opacity:.9;font-size:.92rem}
.quiz{max-width:620px;margin:0 auto;background:#fff;border-radius:20px;padding:34px 30px;box-shadow:0 6px 24px rgba(31,41,55,.1);text-align:center}
.quiz .qnum{font-size:.85rem;font-weight:800;color:#a78bfa;letter-spacing:.06em;margin-bottom:8px}
.quiz h2{font-size:1.3rem;font-weight:900;letter-spacing:-.02em;margin-bottom:22px}
.quiz .opts{display:grid;gap:10px}
.quiz .opts button{border:1.5px solid #e6efec;background:#f4faf8;border-radius:14px;padding:15px 18px;font-size:1rem;font-weight:700;color:#374151;cursor:pointer;transition:all .15s;font-family:inherit}
.quiz .opts button:hover{border-color:#a78bfa;background:#f6f1ff;transform:translateY(-1px)}
.quiz .dots{display:flex;gap:7px;justify-content:center;margin-top:24px}
.quiz .dots i{width:9px;height:9px;border-radius:50%;background:#dce8e4}
.quiz .dots i.on{background:#7a2fbf}
.result-type{font-size:1.55rem;font-weight:900;margin:6px 0 4px;letter-spacing:-.02em}
.result-desc{color:#6b7280;font-size:.95rem;margin-bottom:20px}
.rec{display:block;text-align:left;background:#f4faf8;border:1.5px solid #e6f0ec;border-radius:14px;padding:14px 17px;margin-bottom:10px;transition:all .15s}
.rec:hover{border-color:#7fd8ce;transform:translateY(-1px)}
.rec strong{font-size:1.02rem}
.rec span{display:block;font-size:.84rem;color:#9ca3af;margin-top:2px}
.share-row{display:flex;gap:9px;justify-content:center;flex-wrap:wrap;margin-top:22px}
.share-row button,.share-row a{border:none;cursor:pointer;border-radius:24px;padding:12px 22px;font-weight:800;font-size:.93rem;font-family:inherit;transition:transform .15s}
.share-row .sh1{background:#fee500;color:#191919}
.share-row .sh2{background:#0f9d8f;color:#fff}
.share-row .sh3{background:#f3f4f6;color:#374151}
.share-row button:hover,.share-row a:hover{transform:translateY(-2px)}
.fmodal{display:none;position:fixed;inset:0;z-index:100;background:rgba(17,24,39,.55);align-items:center;justify-content:center;padding:18px}
.fmodal.show{display:flex}
.fmbox{background:#fff;border-radius:18px;max-width:560px;width:100%;max-height:86vh;overflow:auto;padding:22px;position:relative;box-shadow:0 20px 50px rgba(0,0,0,.3)}
.fmx{position:absolute;top:12px;right:12px;border:none;background:#f3f4f6;width:34px;height:34px;border-radius:50%;font-size:1rem;cursor:pointer;color:#374151}
.fm-img{width:100%;max-height:240px;object-fit:cover;border-radius:12px;margin-bottom:14px}
.fmbox h3{font-size:1.3rem;font-weight:900;letter-spacing:-.02em;margin:2px 40px 6px 0}
#fm-meta,#fm2-meta{color:#0a6c63;font-weight:700;font-size:.92rem;margin-bottom:12px}
#fm-ov,#fm2-ov{color:#374151;font-size:.95rem;line-height:1.65}
.fm-links{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}
.fm-links a{flex:1;min-width:140px;text-align:center;padding:12px;border-radius:12px;font-weight:800;font-size:.95rem}
.fm-links a.fm-page{display:none;background:#0f9d8f;color:#fff;box-shadow:0 4px 14px rgba(15,157,143,.34)}
.fm-links a.fm-page:hover{background:#0c8579}
#fm-hp,#fm2-hp{background:#0f9d8f;color:#fff}
#fm-naver,#fm2-naver{background:#f3f4f6;color:#374151;border:1.5px solid #dcefeb}
.fmcalc{margin-top:18px;border:1.5px solid #ffd9cf;background:#fff8f6;border-radius:14px;padding:14px}
.fmcalc h4{font-size:.98rem;font-weight:900;color:#e0502f;margin-bottom:9px}
.fmcalc .row{display:flex;gap:8px;flex-wrap:wrap}
.fmcalc input{flex:1;min-width:150px;padding:11px 13px;border:1.5px solid #ffd0c4;border-radius:11px;font-size:.95rem;font-family:inherit;background:#fff;box-sizing:border-box}
.fmcalc button{background:#ff5a3c;color:#fff;border:none;border-radius:11px;padding:11px 20px;font-weight:800;font-size:.95rem;cursor:pointer;font-family:inherit;white-space:nowrap}
.fmcalc button:disabled{opacity:.6;cursor:default}
.fmcalc .hint{font-size:.78rem;color:#9ca3af;margin-top:8px;line-height:1.55}
.fmcalc .res{display:flex;gap:8px;flex-wrap:wrap;margin-top:11px}
.fmcalc .rbox{flex:1;min-width:104px;background:#fff;border:1.5px solid #ffd9cf;border-radius:11px;padding:11px 10px;text-align:center}
.fmcalc .rbox .m{font-size:.79rem;font-weight:700;color:#6b7280}
.fmcalc .rbox .v{font-size:1.16rem;font-weight:900;color:#e0502f;letter-spacing:-.02em}
.fmcalc .rbox .s{font-size:.72rem;color:#9ca3af}
.fmcalc .best{margin-top:10px;font-weight:800;font-size:.9rem;color:#0a6c63;text-align:center}
.fmcalc .err{color:#dc2626;font-weight:700;font-size:.88rem;margin-top:9px;text-align:center}
.buybox{display:flex;align-items:center;gap:12px;background:linear-gradient(135deg,#0f9d8f,#0d7d72);color:#fff;border-radius:14px;padding:14px 18px;margin:16px 0 0;text-decoration:none;box-shadow:0 6px 18px rgba(15,157,143,.28);transition:transform .15s}
.buybox:hover{transform:translateY(-2px)}
.buybox .bb-ico{font-size:1.5rem;flex:none}
.buybox .bb-txt{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}
.buybox .bb-txt b{font-size:.98rem;font-weight:800}
.buybox .bb-sub{font-size:.82rem;opacity:.88}
.buybox .bb-arrow{font-size:1.5rem;opacity:.75;flex:none}
.bb-ups{display:flex;flex-wrap:wrap;gap:8px;margin:9px 0 0}
.bb-up{display:inline-block;background:#f2fbfa;border:1.5px solid #b9e4de;color:#0a6c63;border-radius:999px;padding:7px 13px;font-size:.82rem;font-weight:700;text-decoration:none;line-height:1.35;transition:all .15s}
.bb-up:hover{background:#e3f6f3;border-color:#0f9d8f;transform:translateY(-1px)}
.bb-disc{font-size:.74rem;color:#9ca3af;margin:6px 2px 2px;line-height:1.5}
@media(max-width:600px){.buybox{padding:13px 15px;gap:10px}.buybox .bb-txt b{font-size:.92rem}}
.faqbox{background:#fff;border-radius:18px;box-shadow:0 3px 14px rgba(31,41,55,.08);padding:26px 30px 22px;margin:10px 0 34px}
.faqbox h2{font-size:1.3rem;font-weight:900;letter-spacing:-.02em;margin-bottom:6px;color:#0a6c63}
.faqbox details{border-top:1px solid #eef5f3;padding:2px 0}
.faqbox details:first-of-type{border-top:none}
.faqbox summary{list-style:none;cursor:pointer;font-weight:800;font-size:1rem;color:#1f2937;padding:14px 30px 14px 0;position:relative}
.faqbox summary::-webkit-details-marker{display:none}
.faqbox summary::after{content:'+';position:absolute;right:4px;top:50%;transform:translateY(-50%);font-size:1.25rem;font-weight:700;color:#0f9d8f;line-height:1}
.faqbox details[open] summary::after{content:'−'}
.faqbox summary:hover{color:#0f9d8f}
.faqbox details p{font-size:.94rem;color:#4b5563;line-height:1.75;padding:0 8px 16px 0;margin-top:-2px}
@media(max-width:600px){.faqbox{padding:20px 18px 16px;border-radius:14px}.faqbox summary{font-size:.95rem;padding:13px 26px 13px 0}}
.ranklegend{font-size:.82rem;color:#9ca3af;margin:-8px 0 14px;line-height:1.6}
.ranklegend b{color:#6b7280}
.ranklegend a{color:#0f9d8f;font-weight:700;text-decoration:underline}
.explain{background:#fff;border-radius:18px;box-shadow:0 3px 14px rgba(31,41,55,.08);padding:28px 30px 24px;margin:34px 0 10px;scroll-margin-top:80px}
.explain h2{font-size:1.22rem;font-weight:900;letter-spacing:-.02em;color:#0a6c63;margin-bottom:4px}
.explain h3{font-size:1rem;font-weight:800;color:#1f2937;margin:20px 0 6px;padding-top:16px;border-top:1px solid #eef5f3}
.explain h3:first-of-type{border-top:none;padding-top:8px}
.explain p{font-size:.93rem;color:#4b5563;line-height:1.78;margin:6px 0}
.explain b{color:#111827}
.explain ul{margin:8px 0 6px;padding-left:2px;list-style:none}
.explain li{font-size:.93rem;color:#4b5563;line-height:1.75;padding:3px 0 3px 16px;position:relative}
.explain li::before{content:'·';position:absolute;left:4px;color:#0f9d8f;font-weight:900}
.explain a{color:#0f9d8f;font-weight:700;text-decoration:underline}
@media(max-width:600px){.explain{padding:22px 18px 18px;border-radius:14px}.explain h2{font-size:1.1rem}}
.crumb{font-size:.84rem;color:#9aa3af;margin:6px 0 2px}
.crumb a{color:#0f9d8f;font-weight:700}
.insight{display:flex;align-items:stretch;gap:10px;background:#fff;border:1.5px solid #dcefeb;border-radius:16px;padding:16px;margin:14px 0 8px}
.insight .ins-col{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}
.insight .ins-h{font-size:.8rem;font-weight:800;color:#0a6c63}
.insight .ins-col.fgn .ins-h{color:#6d28d9}
.insight .ins-col b{font-size:1.22rem;font-weight:900;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.insight .ins-s{font-size:.8rem;color:#9aa3af}
.insight .ins-vs{align-self:center;font-weight:900;color:#cbd5d1;font-size:.9rem;flex:none}
.spotchips{display:flex;flex-wrap:wrap;gap:7px;margin:6px 0 4px}
.spotchip{display:inline-flex;align-items:center;gap:6px;background:#fff;border:1px solid #dcefeb;border-radius:20px;padding:7px 13px;font-size:.87rem;font-weight:700;color:#374151;transition:all .15s}
.spotchip:hover{border-color:#7fd8ce;color:#0a6c63;transform:translateY(-1px)}
.spotchip span{color:#9aa3af;font-weight:600;font-size:.8rem}
.sidonav{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0 4px}
.sidonav a,.sidonav span{display:inline-block;padding:8px 15px;border-radius:20px;font-size:.9rem;font-weight:700;border:1.5px solid #dcefeb;background:#fff;color:#374151;transition:all .15s}
.sidonav a:hover{border-color:#0f9d8f;color:#0f9d8f}
.sidonav span.on{background:linear-gradient(135deg,#0f9d8f,#2dd4bf);color:#fff;border-color:transparent}
@media(max-width:600px){.insight{flex-direction:column;gap:6px}.insight .ins-vs{display:none}.insight .ins-col b{font-size:1.1rem}}
.datebadge{background:#f4faf8;border:1px solid #dcefeb;border-radius:12px;padding:12px 15px;font-size:.85rem;color:#374151;line-height:1.6;margin:12px 0 4px}
.datebadge b{color:#0a6c63}
.datebadge span{color:#9ca3af;font-size:.8rem}
.rank-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 18px}
.rank-tabs button{border:1.5px solid #a9e5dd;background:#fff;color:#0c7d72;border-radius:20px;padding:9px 18px;font-size:.9rem;font-weight:800;cursor:pointer;font-family:inherit;transition:all .15s}
.rank-tabs button:hover{border-color:#0f9d8f}
.rank-tabs button.on{background:linear-gradient(135deg,#0f9d8f,#2dd4bf);color:#fff;border-color:transparent;box-shadow:0 4px 12px rgba(15,157,143,.32)}
.ranklist{display:flex;flex-direction:column;gap:7px;margin:6px 0 4px}
.rankrow{display:flex;align-items:center;gap:10px}
.rankrow .no{width:26px;text-align:center;font-weight:800;color:#9aa3af;flex:none;font-size:.9rem}
.rankrow .nm{flex:none;width:134px;font-weight:700;font-size:.9rem;color:#374151;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rankrow .nm:hover{color:#0f9d8f;text-decoration:underline}
.rankrow.wide .nm{width:212px}
.rankrow.mini .nm{width:104px;font-size:.85rem}
.rankrow .bar{flex:1;background:#eef5f3;border-radius:7px;height:20px;overflow:hidden;min-width:0}
.rankrow .bar>i{display:block;height:100%;border-radius:7px;background:linear-gradient(90deg,#0f9d8f,#2dd4bf)}
.rankrow.fgn .bar>i{background:linear-gradient(90deg,#6d28d9,#a78bfa)}
.rankrow.hot .bar>i{background:linear-gradient(90deg,#ff5a3c,#ff9a5c)}
.rankrow.mini .bar{height:16px}
.rankrow .val{color:#4b5563;font-size:.82rem;font-weight:800;min-width:64px;text-align:right;flex:none}
.rankrow .val em{font-style:normal;color:#e0502f}
@media(max-width:600px){
.rankrow{gap:7px}
.rankrow .no{width:20px;font-size:.82rem}
.rankrow .nm{width:96px;font-size:.82rem}
.rankrow.wide .nm{width:118px}
.rankrow.mini .nm{width:86px;font-size:.8rem}
.rankrow .val{min-width:52px;font-size:.76rem}
.rankrow .bar{height:16px}
}
nav{display:flex;align-items:center;gap:2px}
nav>a{margin-left:18px;font-weight:600;font-size:.95rem;color:#4b5563}
.ndrop{position:relative}
.nbtn{display:inline-flex;align-items:center;gap:5px;border:none;background:none;font-family:inherit;font-weight:700;font-size:.95rem;color:#4b5563;padding:8px 12px;border-radius:10px;cursor:pointer;transition:all .15s}
.nbtn:hover,.ndrop:hover .nbtn,.ndrop:focus-within .nbtn{color:#0f9d8f;background:#effaf8}
.nbtn .arw{font-size:.6rem;opacity:.5}
.nmenu{display:none;position:absolute;top:calc(100% + 9px);right:0;min-width:198px;background:#fff;border:1px solid #e4f2ee;border-radius:14px;box-shadow:0 14px 34px rgba(17,24,39,.15);padding:7px;z-index:60}
.nmenu::before{content:'';position:absolute;top:-11px;left:0;right:0;height:11px}
.ndrop:hover .nmenu,.ndrop:focus-within .nmenu{display:block}
.nmenu a{display:block;margin:0;padding:9px 12px;border-radius:9px;font-size:.92rem;font-weight:600;color:#374151;white-space:nowrap}
.nmenu a:hover{background:#effaf8;color:#0a6c63}
nav>a.nhot{margin-left:8px;padding:8px 15px;border-radius:20px;background:linear-gradient(135deg,#ff5a3c,#ff8a5c);color:#fff;font-weight:800;font-size:.92rem;box-shadow:0 4px 12px rgba(255,90,60,.3)}
nav>a.nhot:hover{filter:brightness(1.06)}
.navtoggle{display:none;border:1.5px solid #dcefeb;background:#fff;color:#0f9d8f;font-size:1.15rem;width:44px;height:38px;border-radius:11px;cursor:pointer;line-height:1;font-family:inherit}
/* 헤더 검색 — 로고와 메뉴 사이 빈 공간. 축제 이름을 아는 사람이 가장 많은데 검색이 메뉴 안에 숨어 있었다 */
.hsrch{position:relative;flex:1;max-width:330px;margin:0 18px}
/* 히어로 검색창 — 모바일 메인 화면에 검색이 안 보인다는 지적(2026-08-16)으로 추가. 데스크톱은 헤더 검색으로 충분해 기본은 숨김 */
.hsrch-hero{display:none}
.hsrch input{width:100%;padding:9px 14px 9px 36px;border:1.5px solid #e0efec;border-radius:20px;background:#f7fbfa url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230f9d8f' stroke-width='2.4' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='M20 20l-3.6-3.6'/%3E%3C/svg%3E") no-repeat 12px center/15px;font-family:inherit;font-size:.92rem;color:#1f2937;transition:border-color .18s,background-color .18s,box-shadow .18s}
.hsrch input::placeholder{color:#9aa8b2}
.hsrch input:focus{outline:none;border-color:#5ac8ba;background-color:#fff;box-shadow:0 0 0 3px rgba(15,157,143,.12)}
.hsrch .hres{display:none;position:absolute;top:calc(100% + 7px);left:0;right:0;background:#fff;border:1px solid #e4f2ee;border-radius:14px;box-shadow:0 14px 34px rgba(31,41,55,.16);padding:6px;max-height:62vh;overflow:auto;z-index:70}
.hsrch.open .hres{display:block}
.hsrch .hres a{display:flex;align-items:center;gap:9px;padding:9px 11px;border-radius:10px;font-size:.9rem;color:#374151;line-height:1.35}
.hsrch .hres a:hover,.hsrch .hres a.sel{background:#effaf8;color:#0a6c63}
.hsrch .hres a i{flex:none;font-style:normal;font-size:.7rem;font-weight:800;color:#0c7d72;background:#e6f6f3;border-radius:7px;padding:3px 7px}
.hsrch .hres a b{font-weight:800;color:#0f9d8f}
.hsrch .hres .hall{border-top:1px solid #f0f6f5;margin-top:4px;color:#6b7280;font-weight:700}
.hsrch .hres .hnone{padding:12px;font-size:.88rem;color:#8b95a1}
@media(max-width:1080px){.hsrch{max-width:230px;margin:0 12px}}
@media(max-width:880px){
.navtoggle{display:block}
.hsrch{display:none}
.hsrch-hero{display:block;position:relative;flex:none;width:100%;max-width:460px;margin:16px auto 0}
nav{display:none;order:3;width:100%;flex-direction:column;align-items:stretch;gap:0;padding-top:10px;margin-top:10px;border-top:1px solid #e4f2ee}
nav.open{display:flex}
nav>a{display:block;margin:0;padding:10px 4px}
nav>a.nhot{margin:10px 0 4px;text-align:center;padding:12px}
.ndrop{position:static}
.nbtn{width:100%;justify-content:flex-start;font-size:.8rem;color:#9aa3af;padding:11px 4px 4px;letter-spacing:.03em;cursor:default}
.nbtn:hover,.ndrop:hover .nbtn{background:none;color:#9aa3af}
.nbtn .arw{display:none}
.nmenu{display:block;position:static;border:none;box-shadow:none;padding:0 0 6px;min-width:0}
.nmenu::before{display:none}
.nmenu a{display:inline-block;padding:7px 12px;margin:3px 6px 3px 0;background:#f4faf8;border:1px solid #e4f2ee;font-size:.88rem}
}
${NEAR_AI_CSS}
@media(max-width:600px){.hero h1{font-size:1.3rem}}
`;

// ---------- 상단 네비게이션 (카테고리 드롭다운 + 모바일 햄버거) ----------
// 🔗 2026-09-15 — 내비의 「월별 축제」 한 줄이 사이트 976장에서 «이번 달»만 가리키고 있었다.
//
//   실측(_monthlink2.js): 내부 링크가 /2026-09/ 976장 vs /2026-10/ 160장 — 6배 차이.
//   같은 시점 GSC: 「9월 축제」 7.5위 · 「10월 축제」 9.6위. 제목·본문·자기지칭 문장은
//   두 페이지가 «똑같은 템플릿»이고 10월 본문이 오히려 2배 길다(41,608자 vs 22,118자).
//   차이는 내부 링크뿐이었다.
//
//   그런데 수요는 달이 바뀌기 전에 넘어온다. 「10월 축제」 계열 주간 노출 실측:
//     8/17~23  20  →  8/24~30  34  →  8/31~9/6  186  →  9/7~13  294
//   9월 계열이 같은 곡선을 2~3주 먼저 탔고 지금 436이다. 즉 10월도 곧 400~500이 되는데,
//   그때 9.6위면 그 노출을 그대로 흘린다. 달이 바뀐 뒤에 링크가 따라가면 늦는다.
//
// ⚠️ 앵커 문구도 같이 고친다. **「월별 축제」는 아무도 검색하지 않는 말이다.**
//    사람이 치는 말은 「9월 축제」·「10월 축제」이고(각각 노출 244·334),
//    사이트 976장에서 그 말이 앵커로 걸려야 순위에 작용한다.
// ⚠️ 12월 항목은 months:[12,1] 이고 short 가 「12·1월 겨울」이라 그대로 쓰면 앵커가 길어진다 —
//    short 를 그대로 쓰되 뒤에 「축제」만 붙인다(「12·1월 겨울 축제」도 뜻이 통한다).
const CUR_MONTH_IDX = (() => {
  const i = MONTHS.findIndex(m => m.months.includes(new Date().getMonth() + 1));
  return i < 0 ? 0 : i;
})();
const CUR_MONTH = MONTHS[CUR_MONTH_IDX];
const NEXT_MONTH = MONTHS[(CUR_MONTH_IDX + 1) % MONTHS.length];
const CUR_MONTH_KEY = CUR_MONTH.key;
const KO_NAV = `<button class="navtoggle" id="navtoggle" aria-label="메뉴 열기" aria-expanded="false">☰</button>
<nav id="mainnav">
<div class="ndrop"><button class="nbtn" type="button">🎪 축제<span class="arw">▼</span></button><div class="nmenu">
<a href="/search/">🔎 축제 검색</a>
<a href="/festival/">📄 축제 상세 페이지</a>
<a href="/${CUR_MONTH.key}/">📅 ${CUR_MONTH.short} 축제</a>
<a href="/${NEXT_MONTH.key}/">📅 ${NEXT_MONTH.short} 축제</a>
<a href="/trend/">🔥 인기 여행지 랭킹</a>
<a href="/holiday/">🎌 연휴 축제</a>
<a href="/winter/">❄️ 겨울 축제</a>
<a href="/blog/">📖 축제 가이드</a>
<a href="/letter/">💌 이주의 축제모아</a>
<a href="/test/">🔮 취향 테스트</a>
</div></div>
<div class="ndrop"><button class="nbtn" type="button">🗺️ 여행지<span class="arw">▼</span></button><div class="nmenu">
<a href="/valley/">💧 계곡명소</a>
<a href="/maple/">🍁 단풍명소</a>
<a href="/flower/">🌸 봄꽃명소</a>
<a href="/onsen/">♨️ 온천</a>
<a href="/healing/">🌿 웰니스 여행지</a>
<a href="/trails/">🥾 걷기 여행</a>
<a href="/mountains/">⛰️ 전국 명산</a>
<a href="/cafe/">☕ 요즘 가는 카페</a>
<a href="/pet/">🐶 반려견 여행지</a>
<a href="/accessible/">♿ 무장애 여행</a>
<a href="/indoor/">🏠 실내 가볼만한 곳</a>
<a href="/jangteo/">🏮 전국 오일장</a>
</div></div>
<div class="ndrop"><button class="nbtn" type="button">🧭 코스<span class="arw">▼</span></button><div class="nmenu">
<a href="/map/">🗺️ 지도로 보기</a>
<a href="/course/">🗓️ 추천 코스 보기</a>
<a href="/course/#c-form">🛠️ 내 조건으로 짜기</a>
<a href="/trip-cost/">🧮 여행비용 계산기</a>
</div></div>
<div class="ndrop"><button class="nbtn" type="button">🏙 도시<span class="arw">▼</span></button><div class="nmenu">
<a href="/seoul/">🏙 서울</a>
<a href="/busan/">🌊 부산</a>
<a href="/jeju/">🍊 제주</a>
<a href="/incheon/">⚓ 인천</a>
<a href="/daegu/">🌆 대구</a>
<a href="/gyeongju/">🏛 경주</a>
<a href="/andong/">🎭 안동</a>
<a href="/pohang/">🌅 포항</a>
<a href="/gongju/">🏛 공주</a>
<a href="/daejeon/">🔬 대전</a>
<a href="/ulsan/">🐋 울산</a>
<a href="/gangneung/">🌅 강릉</a>
<a href="/samcheok/">🦀 삼척</a>
<a href="/sokcho/">🏔 속초</a>
<a href="/chuncheon/">🚂 춘천</a>
<a href="/jeonju/">🏘 전주</a>
<a href="/gunsan/">🚢 군산</a>
<a href="/cheongju/">🏞 청주</a>
<a href="/danyang/">⛰ 단양</a>
<a href="/jecheon/">🚡 제천</a>
<a href="/chungju/">🚣 충주</a>
<a href="/suwon/">🏯 수원</a>
<a href="/paju/">☕ 파주</a>
<a href="/pocheon/">🪨 포천</a>
<a href="/gapyeong/">🏕 가평</a>
<a href="/taean/">🏖 태안</a>
<a href="/yeosu/">🌊 여수</a>
<a href="/mokpo/">⚓ 목포</a>
<a href="/tongyeong/">🐚 통영</a>
<a href="/namhae/">🌾 남해</a>
<a href="/geoje/">⛵ 거제</a>
</div></div>
<a class="nhot" href="/hot/">🔥 요즘 어디 가지</a>
<div class="ndrop"><button class="nbtn" type="button">🌐<span class="arw">▼</span></button><div class="nmenu">
<a href="/en/">English</a>
<a href="/ja/">日本語</a>
<a href="/es/">Español</a>
<a href="/zh/">简体中文</a>
<a href="/tw/">繁體中文</a>
</div></div>
</nav>`;
const NAV_JS = `<script>
(function(){
  var t=document.getElementById('navtoggle'),n=document.getElementById('mainnav');
  if(!t||!n)return;
  t.addEventListener('click',function(){
    var o=n.classList.toggle('open');
    t.setAttribute('aria-expanded',o?'true':'false');
    t.textContent=o?'✕':'☰';
  });
})();
</script>`;

// ───────────────────────────────────────────────────────────
// 공통 모션 레이어 — 전 페이지(303개)에 들어간다
// 홈만 살아 있고 내부 페이지는 정적 문서였던 걸 고친다.
// 마크업은 하나도 안 고치고 DOM을 읽어서 붙이는 방식이라, 새 페이지가 늘어도 자동 적용된다.
// ⚠️ prefers-reduced-motion 이면 전부 정지. 모바일 비중 65~93%라 scroll 은 전부 passive + rAF.
// ⚠️ 홈(.hero 존재)에는 목차를 안 만든다 — 홈은 이미 자체 구조가 있다.
// 헤더 검색 — 인덱스는 첫 타이핑 때 1회만 받는다(초기 로딩에 부담 주지 않기 위해)
const HSEARCH_JS = `<script>
(function(){
  // ⚠️ 헤더(데스크톱) 검색창과 히어로(모바일 메인 화면, 2026-08-16 추가) 검색창이 같은 로직을 쓴다.
  // id 하나짜리 getElementById 대신 .hsrch 클래스로 여러 개를 동시에 지원한다 — id는 문서에 하나만 있어야 하기 때문.
  var boxes=[].slice.call(document.querySelectorAll('.hsrch'));
  if(!boxes.length) return;
  var IDX=null;
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  function load(){ if(IDX) return Promise.resolve(IDX);
    return fetch('/hsearch.json').then(function(r){return r.json();}).then(function(j){IDX=j;return j;}).catch(function(){IDX=[];return IDX;}); }
  function mark(t,q){ var i=t.toLowerCase().indexOf(q); if(i<0) return esc(t);
    return esc(t.slice(0,i))+'<b>'+esc(t.slice(i,i+q.length))+'</b>'+esc(t.slice(i+q.length)); }
  boxes.forEach(function(box){
    var inp=box.querySelector('input'), res=box.querySelector('.hres');
    if(!inp||!res) return;
    var sel=-1, items=[];
    function render(q){
      var ql=q.toLowerCase();
      var hit=IDX.filter(function(r){return r[0].toLowerCase().indexOf(ql)>=0;});
      // 앞에서 걸린 것 먼저, 그다음 짧은 제목 먼저
      hit.sort(function(a,b){ var ai=a[0].toLowerCase().indexOf(ql), bi=b[0].toLowerCase().indexOf(ql);
        return ai-bi || a[0].length-b[0].length; });
      hit=hit.slice(0,8);
      var h=hit.map(function(r){return '<a href="'+r[1]+'"><i>'+esc(r[2])+'</i><span>'+mark(r[0],ql)+'</span></a>';}).join('');
      h+='<a class="hall" href="/search/?kw='+encodeURIComponent(q)+'">🔎 「'+esc(q)+'」 전체 축제에서 찾기</a>';
      if(!hit.length) h='<div class="hnone">이름이 딱 맞는 페이지는 없습니다. 아래로 전체 축제를 찾아보세요.</div>'+h;
      res.innerHTML=h; box.classList.add('open'); sel=-1;
      // 검색어와 "결과가 있었는지"를 같이 남긴다 — 0건이 많은 말이 곧 만들어야 할 페이지다
      if(window.cjmTrack) window.cjmTrack('search_use', { q: q.slice(0,40), hits: hit.length });
      items=[].slice.call(res.querySelectorAll('a'));
    }
    var tm;
    inp.addEventListener('input',function(){
      var q=inp.value.trim();
      clearTimeout(tm);
      if(q.length<1){ box.classList.remove('open'); return; }
      // ⚠️ 첫 검색은 hsearch.json 을 그때 처음 받아오느라 1초 넘게 걸릴 수 있는데
      // 그동안 화면이 비어 있어서 "검색해도 안 나온다"로 보였다(2026-08-12). 로딩 문구를 바로 띄운다.
      if(!IDX){ res.innerHTML='<div class="hnone">검색 중…</div>'; box.classList.add('open'); }
      tm=setTimeout(function(){ load().then(function(){ render(q); }); },120);
    });
    inp.addEventListener('focus',function(){ if(inp.value.trim()) box.classList.add('open'); load(); });
    inp.addEventListener('keydown',function(e){
      if(!box.classList.contains('open')){ if(e.key==='Enter'&&inp.value.trim()) location.href='/search/?kw='+encodeURIComponent(inp.value.trim()); return; }
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault();
        if(!items.length) return;
        if(sel>=0) items[sel].classList.remove('sel');
        sel=(sel+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;
        items[sel].classList.add('sel'); items[sel].scrollIntoView({block:'nearest'});
      } else if(e.key==='Enter'){
        e.preventDefault();
        if(sel>=0&&items[sel]) location.href=items[sel].getAttribute('href');
        else if(inp.value.trim()) location.href='/search/?kw='+encodeURIComponent(inp.value.trim());
      } else if(e.key==='Escape'){ box.classList.remove('open'); inp.blur(); }
    });
    document.addEventListener('click',function(e){ if(!box.contains(e.target)) box.classList.remove('open'); });
  });
  // 데스크톱에서 / 키로, 지금 화면에 보이는 검색창에 포커스
  document.addEventListener('keydown',function(e){
    if(e.key==='/'&&!/^(INPUT|TEXTAREA|SELECT)\$/.test((document.activeElement||{}).tagName||'')){
      var vis=boxes.filter(function(b){return b.offsetParent!==null;})[0];
      if(vis){ e.preventDefault(); vis.querySelector('input').focus(); }
    }
  });
})();
<\/script>`;

const TOC_LABEL = {
  ko: '이 페이지에서 볼 수 있는 것', en: 'On this page', ja: 'このページの内容',
  es: 'En esta página', zh: '本页内容', tw: '本頁內容'
};
// 📖 긴 설명문 문단 나눔 + 핵심 강조 (prose.js) — 장남 님 지적 "글자가 쭉 나열돼 읽기 힘들다"
const { prose, PROSE_JS, PROSE_CSS } = require('./prose.js');
// 🌤 날씨 — 야외에서 노는 곳(계곡·단풍·봄꽃·온천·걷기길·오일장)의 목록 카드에 오늘 예보를 붙인다.
//    ⚠️ 파일(data/weather.json)만 읽는다. build.js 는 네트워크를 타지 않는다.
const WX = require('./weather.js');
// 📈 GA4 전환 이벤트 — 「주요 이벤트 0」이던 원인(커스텀 이벤트가 하나도 없었다)
const { TRACK_JS } = require('./track.js');
// 🚌 브라우저에서 ODsay 직접 호출 (서버는 IP 때문에 막힌다 — odsay.js 머리말 참고)
const { ODSAY_JS } = require('./odsay.js');

const motionJs = (lang) => `<script>
(function(){
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var main = document.querySelector('main'); if(!main) return;
  var wrap = main.querySelector('.wrap') || main;
  var isHome = !!document.querySelector('.hero');

  // 1) 읽기 진행바 — 스크롤할 게 많은 페이지에서만
  if (!reduce && document.body.scrollHeight > 2400){
    var bar = document.createElement('div'); bar.id = 'readbar'; document.body.appendChild(bar);
    var t1 = false;
    addEventListener('scroll', function(){
      if (t1) return; t1 = true;
      requestAnimationFrame(function(){
        var h = document.documentElement.scrollHeight - innerHeight;
        bar.style.width = (h > 0 ? Math.min(scrollY / h * 100, 100) : 0) + '%';
        t1 = false;
      });
    }, {passive:true});
  }

  // 2) 자동 목차 — h2가 5개 이상인 긴 페이지만
  var hs = [].slice.call(wrap.querySelectorAll('h2')).filter(function(h){ return h.textContent.trim().length > 1; });
  var links = [];
  if (!isHome && hs.length >= 5){
    hs.forEach(function(h,i){ if(!h.id) h.id = 'sec' + (i+1); });
    var toc = document.createElement('nav');
    toc.className = 'autotoc';
    var ol = document.createElement('ol');
    hs.forEach(function(h){
      var li = document.createElement('li'), a = document.createElement('a');
      a.href = '#' + h.id;
      a.textContent = h.textContent.trim().replace(/\\s+/g,' ').slice(0, 24);
      li.appendChild(a); ol.appendChild(li);
    });
    var lb = document.createElement('b'); lb.textContent = ${JSON.stringify(TOC_LABEL[lang] || TOC_LABEL.ko)};
    toc.appendChild(lb); toc.appendChild(ol);
    hs[0].parentNode.insertBefore(toc, hs[0]);
    links = [].slice.call(toc.querySelectorAll('a'));
  }

  // 3) 스크롤 등장 — 제목과 그 직후 블록 2개까지만 (전부 하면 산만하다)
  if (!reduce){
    hs.forEach(function(h){
      h.classList.add('reveal');
      var n = h.nextElementSibling, c = 0;
      while (n && c < 2 && n.tagName !== 'H2'){
        n.classList.add('reveal'); n.classList.add('d' + (c+1));
        n = n.nextElementSibling; c++;
      }
    });
  }

  // 4) 숫자 형광펜 — 본문 굵은 글씨 중 숫자가 든 짧은 것
  var hl = [];
  if (!reduce){
    [].slice.call(wrap.querySelectorAll('p b, li b, td b')).forEach(function(b){
      var t = b.textContent;
      if (/[0-9]/.test(t) && t.length <= 14 && !b.querySelector('*')) { b.classList.add('hl'); hl.push(b); }
    });
  }

  // 5) 관찰 시작
  var rev = [].slice.call(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window && !reduce){
    var ro = new IntersectionObserver(function(es){
      es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('on'); ro.unobserve(e.target); } });
    }, {threshold:.12});
    rev.forEach(function(el){ ro.observe(el); });
    var ho = new IntersectionObserver(function(es){
      es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('on'); ho.unobserve(e.target); } });
    }, {threshold:.85});
    hl.forEach(function(el){ ho.observe(el); });
  } else {
    rev.forEach(function(el){ el.classList.add('on'); });
    hl.forEach(function(el){ el.classList.add('on'); });
  }

  // 6) 목차 현재 위치 표시
  if (links.length){
    var spy = function(){
      var y = scrollY + 150, cur = 0;
      for (var i = 0; i < hs.length; i++){ if (hs[i].getBoundingClientRect().top + scrollY <= y) cur = i; }
      for (var j = 0; j < links.length; j++){ links[j].classList.toggle('cur', j === cur); }
    };
    var t2 = false;
    addEventListener('scroll', function(){
      if (t2) return; t2 = true;
      requestAnimationFrame(function(){ spy(); t2 = false; });
    }, {passive:true});
    spy();
  }
})();
<\/script>`;

function layout(title, desc, urlPath, content, opts) {
  opts = opts || {};
  const lang = opts.lang || 'ko';
  // 🔁 2026-08-19 되돌림 — en/ja/zh noindex 는 판단 근거가 틀렸다.
  //   전날 「en 108imp/0clk · ja 61imp/0clk · zh 2imp/0clk」을 보고 전량 noindex 로 접었는데,
  //   그건 **구글 숫자만** 본 것이었다. noindex 는 구글에만 걸리지 않는다 — 빙·야후·네이버·
  //   덕덕고에도 똑같이 걸린다. GA4 28일 실측: /en/ 9세션 · /ja/ 6 · /zh/ 1 (합 16)이
  //   전부 Organic Search 로 들어오는데, 같은 기간 구글 클릭은 0이다.
  //   = 구글이 아닌 검색엔진이 유일하게 보내주던 유입을 우리 손으로 끊을 뻔했다.
  //   남겨둔 tw(4)+es(8)=12세션보다 오히려 많다.
  //   또 클릭 0의 원인은 «품질»이 아니라 «순위»다 — en 검색어 순위가 51~93위다(48위가 최고).
  //   본문도 en 평균 8,392자로 사이트 외국어 중 가장 두껍고 2,000자 미만이 0개다.
  //   ⚠️ 교훈: 「한 검색엔진의 0」을 「모든 검색엔진의 0」으로 읽지 말 것.
  const forceNoindex = false;
  // 🔻 2026-09-17 — tw·zh·es 색인 보류 (애드센스 「가치가 별로 없는 콘텐츠」 3차 대응)
  //   근거 ① GSC 90일(6/18~9/15): tw 7클릭 · zh 5클릭 · es 4클릭 = 세 언어 합쳌 16클릭.
  //        같은 기간 ko는 1,382클릭. 사이트맵 85장(8%)을 쓰면서 클릭의 1%를 만든다.
  //   근거 ② 2026-08-19 교훈대로 GA4로 «구글 아닌 검색엔진»을 먼저 확인했다.
  //        90일 세션 tw 19 · zh 20 · es 27 = 66. 이 중 noindex 로 끊기는 것은
  //        비구글 검색 유입뿐이고 zh 11 · es 5 · tw 0 = 약 16세션/90일(0.18/일)이다.
  //        direct 는 페이지가 살아 있으므로 그대로 들어온다. → 감수한다.
  //   ⚠️ en·ja 는 건드리지 않는다 — 비구글 유입이 ja 46(yahoo 34·bing 9·naver 2) · en 21 로 크다.
  //   페이지는 그대로 두고 색인만 뮸다(링크 안 끊김). 되돌리려면 아래 배열을 비우면 된다.
  // 🔺 2026-09-30 — tw·zh 색인 재개(장남 님 결정). 근거: 중국어 70장은 본문 중앙값 5,843·6,681자로
  //   반려 원인(한국어 축제 564장의 같은 틀)과 무관하고, 9/10 방침(「noindex로 분모 깎지 말 것」)과도 맞다.
  //   번체는 90일 13클릭·「韓國10月活動」 1위 — 되는 자리를 끄고 있었다. es 는 그대로 보류.
  //   기획서: 프로젝트 문서 claude/기획_2026-09-30_축제모아_중국어.md
  const SUSPEND_LANGS = ['es'];
  // 🔻 2026-11-03 — 구글 품질 판정(10/23 급락) 회복안 1차 정리(장남 님 승인). data/prune_noindex.json 의 37장.
  //   기준: 9/15 이전 생성 · 구글 90일 노출 0 · 네이버 28일 유입 0 · GA4 90일 검색·추천 유입 3회 미만
  //   (8/19 교훈대로 «구글 아닌 검색엔진»까지 확인했다). 페이지는 살려 두고 색인만 뺀다 — 되돌리려면 paths 를 비운다.
  //   ⚠️ 새 페이지(9/15 이후 생성)는 노출이 쌓일 시간이 없었으므로 이 목록에 넣지 않는다. 12/1 재판정.
  const pruned = PRUNE_NOINDEX.has(urlPath);
  const suspendedLang = SUSPEND_LANGS.length > 0 &&
    new RegExp('^/(' + SUSPEND_LANGS.join('|') + ')/').test(urlPath);
  // 🌏 2026-09-14 — og:site_name 이 «전 페이지 한글 축제모아»였다. /en/ · /ja/ 페이지도 그랬다.
  //    검색결과·SNS 카드에 사이트명이 한글로 뜨면 외국인은 안 누른다. 언어별로 가른다.
  //    ⚠️ 한국어는 그대로 「축제모아」다 — 국내 유입이 81%다. 여기 손대면 큰일 난다.
  //    실측 근거(2026-09-14, 28일): 일본 모바일 CTR 3.97%·24클릭 = 진짜 사람 시장이다.
  //      (미국 5,908노출은 봇이다 — 데스크톱 95%, 863건이 「韩国庆典」 한 검색어.)
  const SITE_NAME_L = lang === 'ko' ? SITE_NAME
    : lang === 'ja' ? 'チュクチェモア' : lang === 'zh' ? '韩国庆典日历'
    : lang === 'tw' ? '韓國慶典日曆' : 'Chukjemoa';
  const alts = (opts.alternates || [])
    .filter(a => !(SUSPEND_LANGS.length && new RegExp('^/(' + SUSPEND_LANGS.join('|') + ')/').test(a.href)))
    .map(a => `<link rel="alternate" hreflang="${a.hreflang}" href="${SITE}${a.href}">`).join('\n');
  const logoHref = lang === 'ko' ? '/' : '/' + lang + '/';
  // 🌏 2026-09-07 재구성 — 외국어 내비를 «드롭다운 4개»로 묶었다.
  //   왜: 항목이 11~12개라 1280px 에서도 **두 줄로 깨져** 있었다(한국어는 드롭다운 4개로 한 줄).
  //   ⭐ 그리고 더 큰 문제 — **도시 페이지 15장이 홈에도 내비에도 없었다.**
  //      /en/ 홈 본문에서 나가는 링크가 `/en/search/` **단 1개**였다(한국어 홈은 69개).
  //      오늘 만든 `/en/gyeongju/`(18,611자) 같은 «가장 두꺼운 외국어 콘텐츠»가 사실상 고아였다.
  //   ⚠️ 도시를 내비에 «직접» 나열하면 언어마다 없는 도시가 생겨 끊긴 링크가 난다(`/tw/seoul/` 로 4건 낸 적 있다).
  //      → `/{lang}/cities/` 목록 페이지 한 장을 두고 내비는 거기로만 보낸다. 링크가 절대 안 깨진다.
  const NAVS = {
    en: `<nav>
<a href="/en/">Home</a>
<a class="nhot" href="/en/cities/">🏙 Cities</a>
<div class="ndrop"><button class="nbtn" type="button">🎪 Festivals<span class="arw">▼</span></button><div class="nmenu">
<a href="/en/search/">🔎 Search festivals</a><a href="/en/festival/">📄 All festivals</a><a href="/en/calendar/">🗓️ When to go</a><a href="/en/trend/">🔥 Rankings</a><a href="/en/blog/">📝 Blog</a></div></div>
<div class="ndrop"><button class="nbtn" type="button">🧭 Before you go<span class="arw">▼</span></button><div class="nmenu">
<a href="/en/closed/">🚪 What closes when</a><a href="/en/access/">♿ Barrier-free</a><a href="/en/trip/">🧳 1st / 2nd / 3rd visit</a><a href="/en/chuseok/">🌕 Chuseok (Korean Thanksgiving)</a></div></div>
<div class="ndrop"><button class="nbtn" type="button">🗺️ More<span class="arw">▼</span></button><div class="nmenu">
<a href="/en/jangteo/">🏮 Traditional markets</a><a href="/en/mountains/">⛰️ Mountains</a><a href="/en/cafe/">☕ Cafés</a></div></div>
<a href="/">🇰🇷 한국어</a></nav>`,
    ja: `<nav>
<a href="/ja/">ホーム</a>
<a class="nhot" href="/ja/cities/">🏙 都市別</a>
<div class="ndrop"><button class="nbtn" type="button">🎪 お祭り<span class="arw">▼</span></button><div class="nmenu">
<a href="/ja/search/">🔎 検索</a><a href="/ja/festival/">📄 祭り一覧</a><a href="/ja/calendar/">🗓️ いつ行くか</a><a href="/ja/trend/">🔥 人気ランキング</a></div></div>
<div class="ndrop"><button class="nbtn" type="button">🧭 行く前に<span class="arw">▼</span></button><div class="nmenu">
<a href="/ja/closed/">🚪 休む日</a><a href="/ja/access/">♿ バリアフリー</a><a href="/ja/trip/">🧳 何回目の訪韓</a><a href="/ja/chuseok/">🌕 秋夕（チュソク）</a></div></div>
<div class="ndrop"><button class="nbtn" type="button">🗺️ その他<span class="arw">▼</span></button><div class="nmenu">
<a href="/ja/jangteo/">🏮 五日市</a><a href="/ja/places/">📍 行ってみる場所</a><a href="/ja/mountains/">⛰️ 名山</a><a href="/ja/cafe/">☕ カフェ</a></div></div>
<a href="/">🇰🇷 한국어</a></nav>`,
    es: `<nav>
<a href="/es/">Inicio</a>
<a class="nhot" href="/es/cities/">🏙 Ciudades</a>
<div class="ndrop"><button class="nbtn" type="button">🎪 Festivales<span class="arw">▼</span></button><div class="nmenu">
<a href="/es/search/">🔎 Buscar festivales</a><a href="/es/calendar/">🗓️ Cuándo ir</a><a href="/es/trend/">🔥 Rankings</a></div></div>
<div class="ndrop"><button class="nbtn" type="button">🧭 Antes de ir<span class="arw">▼</span></button><div class="nmenu">
<a href="/es/closed/">🚪 Qué cierra</a><a href="/es/access/">♿ Accesibilidad</a><a href="/es/trip/">🧳 Según tu visita</a><a href="/es/chuseok/">🌕 Chuseok</a></div></div>
<div class="ndrop"><button class="nbtn" type="button">🗺️ Más<span class="arw">▼</span></button><div class="nmenu">
<a href="/es/jangteo/">🏮 Mercados tradicionales</a></div></div>
<a href="/">🇰🇷 한국어</a></nav>`,
    zh: `<nav>
<a href="/zh/">首页</a>
<a class="nhot" href="/zh/cities/">🏙 城市</a>
<div class="ndrop"><button class="nbtn" type="button">🎪 庆典<span class="arw">▼</span></button><div class="nmenu">
<a href="/zh/search/">🔎 庆典搜索</a><a href="/zh/calendar/">🗓️ 什么时候去</a><a href="/zh/trend/">🔥 人气排行</a></div></div>
<div class="ndrop"><button class="nbtn" type="button">🧭 出发前<span class="arw">▼</span></button><div class="nmenu">
<a href="/zh/closed/">🚪 哪天关门</a><a href="/zh/access/">♿ 无障碍</a><a href="/zh/trip/">🧳 第几次来韩国</a><a href="/zh/chuseok/">🌕 中秋（秋夕）</a></div></div>
<div class="ndrop"><button class="nbtn" type="button">🗺️ 更多<span class="arw">▼</span></button><div class="nmenu">
<a href="/zh/jangteo/">🏮 五日集市</a><a href="/zh/mountains/">⛰️ 名山</a><a href="/zh/cafe/">☕ 咖啡馆</a></div></div>
<a href="/">🇰🇷 한국어</a></nav>`,
    // ⚠️ 2026-09-01 정정 — 예전 주석은 「번체만 오일장, 간체엔 없음(언어별 무기가 다르다)」였다.
    //    그런데 **페이지 생성과 사이트맵 등재는 5개 언어 다 하고 있었다.** 결과적으로
    //    /es/ /ja/ /zh/ 오일장이 「사이트맵엔 제출, 사이트 안에선 도달 불가」한 고아 페이지였다
    //    (주간 품질점검에서 잡힘). 고아 페이지는 구글이 사이트 품질 신호로 나쁘게 본다 —
    //    애드센스 저가치 반려 이력이 있는 사이트라 그냥 두면 안 된다.
    //    90일 실측: 5개 언어 오일장 전부 클릭 0(노출 tw 30·en 15·ja 8·zh 6·es 0).
    //    어느 쪽이든 단기 효과는 없지만, **링크 한 줄 비용이 0이고 페이지는 이미 있다.**
    //    외국어 전략이 「공유로 온 사람이 둘러보는 것」이라면 내비가 유일한 발견 경로다. → 5개 언어 모두 올린다.
    tw: `<nav>
<a href="/tw/">首頁</a>
<a class="nhot" href="/tw/cities/">🏙 城市</a>
<div class="ndrop"><button class="nbtn" type="button">🎪 慶典<span class="arw">▼</span></button><div class="nmenu">
<a href="/tw/search/">🔎 慶典搜尋</a><a href="/tw/calendar/">🗓️ 什麼時候去</a><a href="/tw/trend/">🔥 人氣排行</a></div></div>
<div class="ndrop"><button class="nbtn" type="button">🧭 出發前<span class="arw">▼</span></button><div class="nmenu">
<a href="/tw/busy/">📅 韓國連假</a><a href="/tw/closed/">🚪 哪天休息</a><a href="/tw/access/">♿ 無障礙</a><a href="/tw/trip/">🧳 第幾次來韓國</a><a href="/tw/chuseok/">🌕 中秋（秋夕）</a></div></div>
<div class="ndrop"><button class="nbtn" type="button">🗺️ 更多<span class="arw">▼</span></button><div class="nmenu">
<a href="/tw/jangteo/">🏮 五日市集</a><a href="/tw/mountains/">⛰️ 名山</a><a href="/tw/cafe/">☕ 咖啡廳</a></div></div>
<a href="/">🇰🇷 한국어</a></nav>`
  };
  const nav = lang === 'ko'
    ? KO_NAV
    : `<button class="navtoggle" id="navtoggle" aria-label="menu" aria-expanded="false">☰</button>` + NAVS[lang].replace('<nav>', '<nav id="mainnav">');
  const FOOTERS = {
    en: `<p>Chukjemoa — Korea Festivals &amp; Traditional Markets</p>
<p>Schedules may change; please check the official website before visiting.</p>
<p><a href="/about/">About</a> · <a href="/editorial/">Editorial Policy</a> · <a href="/contact/">Contact</a> · <a href="/privacy/">Privacy</a></p>
<p>Data: Korea Tourism Organization (TourAPI) · Contact: goohw593@gmail.com</p>
<p class="srcnote">Festival data source: Korea Tourism Organization TourAPI and other open public data. Last updated ${TODAY}.</p>
<p>© 2026 Chukjemoa</p>`,
    ja: `<p>Chukjemoa — 韓国のお祭り・伝統市場ガイド</p>
<p>日程は変更される場合があります。訪問前に公式サイトをご確認ください。</p>
<p><a href="/about/">サイト紹介</a> · <a href="/editorial/">編集方針</a> · <a href="/contact/">お問い合わせ</a> · <a href="/privacy/">プライバシー</a></p>
<p>データ：韓国観光公社（TourAPI） · お問い合わせ：goohw593@gmail.com</p>
<p class="srcnote">お祭り情報の出典：韓国観光公社 TourAPI ほか公共オープンデータ。最終更新 ${TODAY}。</p>
<p>© 2026 Chukjemoa</p>`,
    es: `<p>Chukjemoa — Festivales y mercados tradicionales de Corea</p>
<p>Los horarios pueden cambiar; consulte el sitio oficial antes de visitar.</p>
<p><a href="/about/">Acerca de</a> · <a href="/editorial/">Política editorial</a> · <a href="/contact/">Contacto</a> · <a href="/privacy/">Privacidad</a></p>
<p>Datos: Organización de Turismo de Corea (TourAPI) · Contacto: goohw593@gmail.com</p>
<p class="srcnote">Fuente de los datos: TourAPI de la Organización de Turismo de Corea y otros datos públicos abiertos. Última actualización ${TODAY}.</p>
<p>© 2026 Chukjemoa</p>`,
    zh: `<p>Chukjemoa — 韩国庆典·传统市场指南</p>
<p>活动日程可能变动，出行前请确认官方网站。</p>
<p><a href="/about/">关于我们</a> · <a href="/editorial/">编辑方针</a> · <a href="/contact/">联系</a> · <a href="/privacy/">隐私政策</a></p>
<p>数据：韩国观光公社（TourAPI） · 联系：goohw593@gmail.com</p>
<p class="srcnote">庆典信息来源：韩国观光公社 TourAPI 等公共开放数据。最后更新 ${TODAY}。</p>
<p>© 2026 Chukjemoa</p>`,
    tw: `<p>Chukjemoa — 韓國慶典・五日市集指南</p>
<p>活動日程可能變動，出發前請確認官方網站。</p>
<p><a href="/about/">關於我們</a> · <a href="/editorial/">編輯方針</a> · <a href="/contact/">聯絡</a> · <a href="/privacy/">隱私權政策</a></p>
<p>資料：韓國觀光公社（TourAPI） · 聯絡：goohw593@gmail.com</p>
<p class="srcnote">慶典資訊來源：韓國觀光公社 TourAPI 等公共開放資料。最後更新 ${TODAY}。</p>
<p>© 2026 Chukjemoa</p>`
  };
  const footer = lang === 'ko'
    ? `<p>${SITE_NAME} — 전국 축제·오일장 일정 모음</p>
<p>축제 일정은 주최 측 사정에 따라 변경될 수 있습니다. 방문 전 공식 홈페이지를 확인하세요.</p>
<p><a href="/about/">소개</a> · <a href="/editorial/">편집 원칙</a> · <a href="/contact/">문의</a> · <a href="/advertise/">광고·제휴</a> · <a href="/privacy/">개인정보처리방침</a></p>
<p>운영: 구희완(장사하는남자 장남) · 문의: goohw593@gmail.com</p>
<p class="srcnote">축제 정보 출처: 한국관광공사 TourAPI 등 <a href="https://www.data.go.kr/" target="_blank" rel="noopener nofollow">공공데이터포털</a> 개방 데이터. 최종 갱신 ${TODAY}.<br>일정·요금은 주최 측 사정으로 변경될 수 있으니 방문 전 주최 측 공식 채널에서 확인하시기 바랍니다. 잘못된 정보는 <a href="/contact/">문의</a>로 알려주시면 확인 후 정정합니다.</p>
<p>© 2026 ${SITE_NAME}</p>`
    : FOOTERS[lang];
  // ⚠️ 아래 템플릿에서 «속성값» 안에는 반드시 escA(따옴표까지 이스케이프)를 쓴다. esc()는 " 를 안 바꾼다.
  //    2026-08-18 전체 점검에서 발견: 제목에 큰따옴표가 든 축제·카페·명산 3페이지의
  //    <meta description> 이 첫 따옴표에서 잘리고 나머지가 깨진 속성으로 새어 나가고 있었다.
  //    ⚠️ 이 경고를 «HTML 주석»으로 템플릿 안에 넣었더니 611페이지 head 에 그대로 실려 나갔다(같은 날 발견).
  //        개발용 메모는 반드시 여기처럼 템플릿 «바깥»의 JS 주석으로 둘 것.
  return `<!DOCTYPE html>
<html lang="${lang === 'tw' ? 'zh-Hant' : lang === 'zh' ? 'zh-Hans' : lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="google-site-verification" content="yaGGvBqUsyeq_wrJvUrsiCBcGYtHZA_HBFHdSKlD1GU" />
<meta name="naver-site-verification" content="5eaaca3f7a2290de756df104664ced1f008e71eb" />
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.json">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${SITE_NAME_L}">
<meta name="theme-color" content="#E0502F">
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-GXJQ4SXMWY"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-GXJQ4SXMWY');</script>
<!-- 네이버 애널리틱스 (goohw, 2026-09-26) -->
<script src="//wcs.pstatic.net/wcslog.js"></script>
<script>if(!wcs_add) var wcs_add = {};wcs_add["wa"] = "12274800cf03e00";if(window.wcs){wcs_do();}</script>
<title>${esc(title)}</title>
<meta name="description" content="${escA(desc)}">
<link rel="canonical" href="${SITE}${urlPath}">
<link rel="alternate" type="application/rss+xml" title="${SITE_NAME_L} Festival Guide" href="${SITE}/rss.xml">
${alts}
<meta property="og:title" content="${escA(title)}">
<meta property="og:description" content="${escA(desc)}">
<meta property="og:url" content="${SITE}${urlPath}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE_NAME_L}">
<meta property="og:locale" content="${lang === 'ko' ? 'ko_KR' : lang === 'ja' ? 'ja_JP' : lang === 'zh' ? 'zh_CN' : lang === 'es' ? 'es_ES' : 'en_US'}">
<meta property="og:image" content="${ogAbs(opts.ogImage || ogImageFor(urlPath), SITE)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${escA(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escA(title)}">
<meta name="twitter:description" content="${escA(desc)}">
<meta name="twitter:image" content="${ogAbs(opts.ogImage || ogImageFor(urlPath), SITE)}">${(opts.noindex || forceNoindex || suspendedLang || pruned) ? '\n<meta name="robots" content="noindex, follow">' : ''}
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE}" crossorigin="anonymous"></script>
${BRAND_LD}
${opts.jsonld || ''}
<style>${CSS}${PROSE_CSS}</style>
<script>window.__onesignalAppId="8d4d29df-1dba-4f43-9efb-0c3745441e1f";(function(){var id=window.__onesignalAppId;if(!id||id.indexOf("PASTE")===0)return;if(location.protocol!=="https:")return;var s=document.createElement("script");s.src="https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";s.defer=true;document.head.appendChild(s);
/* 🔖 2026-09-11 — 관심사 태그. 알림을 «그 사람이 보러 온 것»으로 보내기 위해서다.
   근거(GA4 9/7~9/11, 구독자 54명이 붙은 나흘): 처음 들어온 페이지가
     월별 축제 41.8% · 오일장 31.3% · 홈 11.3% · 블로그 6.1% 로 갈린다.
   전체에게 같은 걸 보내면 둘 중 한쪽은 «내 얘기가 아니»라서 차단으로 간다.
   웹푸시는 한 번 차단당하면 되돌릴 방법이 없다 — 그래서 처음부터 갈라 보낸다.
   ⚠️ 무료 플랜 Data Tag 6개 한도 — interest·region·fest·month·lang·seen 이 정확히 6개다. 더 넣지 말 것.
   ⚠️ 정규식을 쓰지 않는다 — 이 코드는 템플릿 리터럴 안이라 \\/ 가 / 로 풀려 정규식이 깨진다. */
var TAG=(function(){try{
var p=location.pathname,t={},K="cjm_int";
var SIDO=["seoul","busan","daegu","incheon","gwangju","daejeon","ulsan","sejong","gyeonggi","gangwon","chungbuk","chungnam","jeonbuk","jeonnam","gyeongbuk","gyeongnam","jeju"];
var NAT=["trails","walk","mountain","valley","maple","flower","onsen","healing","cafe","pet","accessible","indoor","course","trip"];
var CITY=SIDO.concat(["gyeongju","gangneung","sokcho","jeonju","cheongju","suwon","yeosu","tongyeong","geoje"]);
var q=p.split("/"),a=q[1]||"",b=q[2]||"",cat="",reg="";
if(a==="jangteo"){cat="jangteo";if(SIDO.indexOf(b)>=0)reg=b;}
else if(a==="festival"){cat="festival";if(b)t.fest=b.slice(0,60);}
else if(a.length===7&&a.charAt(4)==="-"&&a.slice(0,2)==="20"){cat="festival";t.month=a;}
else if(a==="blog"){cat="blog";}
else if(NAT.indexOf(a)>=0){cat="nature";}
else if(CITY.indexOf(a)>=0){cat="city";reg=a;}
/* 마지막 한 페이지로 사람을 규정하지 않는다 — 방문을 누적해 «가장 많이 본 것»을 관심사로 삼는다 */
var c={};try{c=JSON.parse(localStorage.getItem(K)||"{}")||{};}catch(e){}
if(cat)c["c_"+cat]=(c["c_"+cat]||0)+1;
if(reg)c["r_"+reg]=(c["r_"+reg]||0)+1;
try{localStorage.setItem(K,JSON.stringify(c));}catch(e){}
var top=function(pre){var best="",n=0;for(var k in c){if(k.indexOf(pre)===0&&c[k]>n){n=c[k];best=k.slice(pre.length);}}return best;};
var bi=top("c_"),br=top("r_");
if(bi)t.interest=bi;
if(br)t.region=br;
t.lang=document.documentElement.lang||"ko";
t.seen=new Date().toISOString().slice(0,10);
return t;}catch(e){return null;}})();
window.OneSignalDeferred=window.OneSignalDeferred||[];window.OneSignalDeferred.push(function(OneSignal){OneSignal.init({appId:id}).then(function(){if(TAG&&OneSignal.User&&OneSignal.User.addTags)OneSignal.User.addTags(TAG);}).catch(function(){});});})();</script>
</head>
<body>
<header><div class="wrap">
<a class="logo" href="${logoHref}">🎪 ${SITE_NAME}${lang === 'ko' ? '' : ` <span class="logo-rom">Chukjemoa</span>`}</a>
${lang === 'ko' ? `<div class="hsrch" id="hsrch"><input type="search" id="hsrch-in" placeholder="축제·코스·걷기길 검색" autocomplete="off" aria-label="사이트 검색"><div class="hres" id="hsrch-res"></div></div>` : ''}
${nav}
</div></header>
${content}
<footer><div class="wrap">
${footer}
</div></footer>
${lang === 'ko' ? FEST_MODAL_HTML + PLACE_MODAL_HTML : ''}
${NAV_JS}
${DDAY_JS}
${FAV_JS}
${NEARBY_JS}
${lang === 'ko' ? FEST_BB_JS + MODAL_CALC_JS + FEST_MODAL_JS + PLACE_MODAL_JS : ''}
${urlPath === '/' ? FIREWORKS_JS + NOTI_JS : ''}
${lang === 'ko' ? HSEARCH_JS : ''}
${lang === 'ko' ? IOS_PWA_JS : ''}
${String(content).indexOf('id="nai"') >= 0 ? NEAR_AI_JS : ''}
${String(content).indexOf('cal-ics') >= 0 ? CAL_JS : ''}
${PROSE_JS}
${TRACK_JS}
${ODSAY_JS}
${motionJs(lang)}
</body>
</html>`;
}

// 허브 페이지에 그 주제에 맞는 상품을 붙인다.
// ⚠️ 2026-08-18 전체 점검에서 발견: 걷기길·반려·온천·봄꽃·계곡·단풍 허브에 자기 상품이 하나도 없었다.
//    (축제 모달 안의 공통 상품은 모달을 열어야 보인다 = 허브 방문자에겐 없는 것과 같다)
//    억지 매칭은 하지 않는다 — /cafe/·/accessible/ 는 정직하게 맞는 상품이 없어 비워 둔다.
const PAGE_BUYBOX = {
  trails: 'trails', pet: 'pet', onsen: 'onsen', flower: 'flower',
  valley: 'valley', maple: 'maple', course: 'tripcost', festival: 'festival',
  // 정적 코스 12개 — 그 코스의 조건(걷기·온천·반려·아이·물놀이)에 맞춰 각각 다르게
  'course/jeju-walk-2n3d': 'trails', 'course/jeonbuk-walk-1d': 'trails', 'course/chungbuk-nature-1n2d': 'trails',
  'course/gangwon-onsen-1n2d': 'onsen', 'course/gyeongnam-pet-1n2d': 'pet',
  'course/gangwon-water-1n2d': 'valley', 'course/gyeonggi-kid-1d': 'gakline',
  'course/busan-1d': 'festival', 'course/chungnam-food-1d': 'festival',
  'course/jeonnam-quiet-1n2d': 'tripcost', 'course/gyeongbuk-quiet-1n2d': 'tripcost',
  'course/gyeongbuk-accessible-1d': 'tripcost'
};
// 🇰🇷 2026-09-11 — 외국어 «전 페이지»에 코리 블록. 장남 님 결정(410장 전부).
//   왜 writePage 인가: 외국어를 만드는 생성기가 intl.js·intl-city.js·intl-text.js·festival-en/ja.js·
//   jangteo-en/ja/es/zh.js·places-ja.js·twmarkets.js 등 «열다섯 곳»이다. 템플릿마다 고치면
//   새 생성기가 생기는 날 조용히 빠진다. 파일로 나가는 순간 한 곳에서 넣는다(http→https 정규화와 같은 사고).
//
//   실측 근거(2026-09-11): 외국어 471장 중 코리가 붙은 건 도시 61장뿐이고 410장이 비어 있었다.
//   그 410장의 28일 세션은 226(en 축제상세 86 · ja 정기휴일 23 · 홈 25 · 캘린더 22…).
//   판박이 걱정은 재 보니 기우였다 — 외국어 섹션 평균 유사도 0.048(경고선 0.35).
//
//   ⚠️ 단 «얇은 페이지»는 뺀다. 945자짜리 페이지에 상업 블록을 얹으면 본문 대비 상품 비중이 커져
//      애드센스가 싫어하는 모양이 된다(2026-09-09 또 반려된 상태다). 감사도구와 같은 기준을 쓴다.
const KORY = require('./kory.js');
const KORY_LANGS = new Set(['en', 'ja', 'zh', 'tw', 'es']);
// ⚠️ 2026-09-11 2차 — 임계값을 «언어별»로 나눴다.
//   왜: /zh/access/ 1,928자 · /tw/access/ 1,912자가 2,000 벽에서 계속 걸렸다. 그런데 en/es 의 «같은 내용»은
//   6,000자대다 — 중국어·일본어가 같은 정보를 훨씬 적은 글자로 쓰기 때문이다(라틴 대비 대략 1.5~2배 밀도).
//   여기서 72자를 억지로 채우면 그건 내용이 아니라 패딩이다. 고쳐야 할 건 페이지가 아니라 «자를 대는 방식»이었다.
//   ⭐ 감사도구(audit-pages.js)의 2,000자 경고는 «그대로 둔다» — 전사 공통 기준이라 여기서 바꾸면
//      다른 판단이 흐려진다. 이 숫자는 «코리 블록을 넣을지»만 정한다.
//   ⛔ /tw/search/ 799자는 여전히 제외된다 — JS로 채우는 검색 페이지라 제외가 맞다.
const KORY_MIN_BODY_BY_LANG = { ja: 1600, zh: 1600, tw: 1600, en: 2000, es: 2000 };
const KORY_MIN_BODY = 2000;
const KORY_STAT = { put: 0, city: 0, korea: 0, already: 0, thin: [], noAnchor: [] };
function koryInject(rel, html) {
  const seg = rel.split('/').filter(Boolean);
  const lang = seg[0];
  if (!KORY_LANGS.has(lang)) return html;
  if (html.indexOf('data-bb="kory-') >= 0) { KORY_STAT.already++; return html; }  // 도시 61장은 이미 있다

  // 본문 두께 — audit-pages.js 의 bodyOf 와 같은 방식(<main> 안 텍스트)
  const a0 = html.indexOf('<main'), a1 = html.lastIndexOf('</main>');
  const body = a0 < 0 || a1 < 0 ? '' : html.slice(a0, a1)
    .replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const minBody = KORY_MIN_BODY_BY_LANG[lang] || KORY_MIN_BODY;
  if (body.length < minBody) { KORY_STAT.thin.push(`/${rel}/ ${body.length}자<${minBody}`); return html; }

  // 도시는 «페이지에 이미 있는 것»에서 읽는다 — 2026-09-07에 깐 「이 축제가 있는 도시」 링크.
  //   ⚠️ 이름 매칭을 하지 않는다(좌표로 판정한 그 결과를 그대로 재사용한다).
  let cityKey = null, cityName = '';
  const m = html.match(/class="fcity"><a href="\/[a-z]{2}\/([a-z0-9-]+)\/"[^>]*>[\s\S]{0,24}?<b>([^<]+)<\/b>/);
  if (m) { cityKey = m[1]; cityName = m[2]; }

  // 앵커 = 마지막 `</div></main>`. 블록이 본문 래퍼 «안»에 들어가야 폭이 맞는다(밖에 두면 전폭으로 터진다).
  const re = /<\/div>\s*<\/main>/g;
  let at = -1, r;
  while ((r = re.exec(html))) at = r.index;
  if (at < 0) { KORY_STAT.noAnchor.push('/' + rel + '/'); return html; }

  const blk = KORY.pageBlock({
    lang, place: lang + '-' + (seg[1] || 'home'), cityKey, cityName
  });
  KORY_STAT.put++;
  cityKey ? KORY_STAT.city++ : KORY_STAT.korea++;
  return html.slice(0, at) + blk + html.slice(at);
}
process.on('exit', () => {
  if (!KORY_STAT.put && !KORY_STAT.thin.length) return;
  console.log(`🇰🇷 코리 블록 — 새로 넣음 ${KORY_STAT.put}장 (도시판 ${KORY_STAT.city} · KOREA ${KORY_STAT.korea})`
    + ` · 이미 있음 ${KORY_STAT.already}장 · 얇아서 제외 ${KORY_STAT.thin.length}장`
    + (KORY_STAT.noAnchor.length ? ` · ⚠️앵커 없음 ${KORY_STAT.noAnchor.length}장` : ''));
  if (KORY_STAT.thin.length) console.log('   제외: ' + KORY_STAT.thin.join(' · '));
  if (KORY_STAT.noAnchor.length) console.log('   ⚠️앵커 없음: ' + KORY_STAT.noAnchor.join(' · '));
});

function writePage(rel, html) {
  const key = PAGE_BUYBOX[rel];
  if (key && !/class="buybox"[\s\S]*?<\/main>/.test(html.slice(html.indexOf('<main')))) {
    const bb = `<div class="wrap">${buyBox(key)}</div>`;
    const i = html.lastIndexOf('</main>');
    if (i > 0) html = html.slice(0, i) + bb + html.slice(i);
  }
  html = koryInject(rel, html);
  // ✨ 2026-12-23 AI 노출 실행 — 영어 겨울 빛축제 질문=페이지(/en/winter/light/)로 가는 내부링크. 겨울(~2027-02)에만, 영어 축제 목록·서울·12~2월 달력에.
  if (/^en\/(festival|seoul|calendar\/(2026-1[12]|2027-0[12]))$/.test(rel) && new Date() < new Date('2027-03-01') && fs.existsSync(path.join(ROOT, 'en/winter/light/index.html')) && html.indexOf('href="/en/winter/light/"') < 0) {
    const j = html.lastIndexOf('</main>');
    if (j > 0) html = html.slice(0, j) + '<div class="wrap"><p style="margin:14px 0;padding:12px 16px;background:#ecfdf8;border:1.5px solid #bfe9df;border-radius:12px;font-weight:700">✨ <a href="/en/winter/light/" style="color:#0a6c63">Winter light festivals in Korea 2026–27 — dates, where to go and what\'s on now</a></p></div>' + html.slice(j);
  }
  const dir = path.join(ROOT, rel);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  console.log('✓', rel + '/index.html');
}

// 🏙 도시 페이지를 «축제보다 먼저» 만든다 — 축제 상세가 「이 축제가 있는 도시」로 링크하려면
//    어떤 도시가 실제로 열렸는지(게이트 통과)를 먼저 알아야 한다. 순서가 곧 의존성이다.
// 🏙 2026-09-04 신설 — 서울 문화행사. 코리(KORY) 상품 지역이 한국·서울·부산·제주이고,
//   외국인 방문 실측도 서울 984만 > 부산 406만 > 제주 213만이라 그 순서로 만든다.
//   ⭐ 검색량 실측으로 각도를 잡았다: 「서울전시회 92,800」·「서울공연 17,430」·「서울축제 15,880」과
//     «월 조합»(서울전시회8월 14,680). 경쟁사가 노리는 상황형(홍대행사 200)은 수요가 없어 안 만든다.
const SEOUL_URLS = require('./seoul.js').build({ ROOT, layout, writePage, SITE, SITE_NAME, TODAY, WX });
// 🌏 2026-09-04 신설 — 외국어 도시 페이지 /{lang}/{city}/ (서울·부산·제주 × 5개어).
//   ⚠️ 재료 게이트가 안에 있다 — 장소 20곳·축제 15건 미만이면 «만들지 않는다».
//     중문·서어는 fetch-places.js 로 개요가 쌓이면 저절로 열린다.
// 🌊 2026-09-04 신설 — 부산 한국어. ⭐검색량 실측에서 「부산가볼만한곳 172,400」이 1위였다(축제·전시가 아니다).
//   ❌콘서트는 «오늘 이후 시작 0건»이라 페이지를 만들지 않는다(검색량 24,090이어도 줄 게 없으면 안 만든다).
const BUSAN_URLS = require('./busan.js').build({ ROOT, layout, writePage, SITE, SITE_NAME, TODAY, WX, buyBox });
// 🍊 2026-09-04 신설 — 제주 한국어. ⭐**비짓제주 API를 기다릴 필요가 없었다** — 재고를 세어 보니
//   개요·좌표가 다 있는 제주 고유 장소가 **598곳**(사진 91%)이었다(부산은 191곳으로 만들었다).
//   ⭐제주만의 검색 습관: 「제주동쪽가볼만한곳 16,320 · 제주서쪽가볼만한곳 13,290」 → 동/서 페이지를 만든다.
//     동/서는 **경도가 아니라 읍·면 이름**으로 나눈다(경도로 자르면 제주 사람들이 쓰는 구분과 어긋난다).
//   ❌제주축제는 검색량 3,050(서울·부산의 1/8)에 재고도 5건 → 축제 페이지는 만들지 않는다.
const JEJU_URLS = require('./jeju.js').build({ ROOT, layout, writePage, SITE, SITE_NAME, TODAY, WX });
// 🏛 2026-09-11 신설 — 서울·부산 박물관·미술관 /{city}/museum/.
//   제주는 jeju.js가 «제주 전용 API»로 따로 짓고 있다 — 건드리지 않는다.
//   ⭐ 정렬은 «검색량 순»이다(_museum_volume.py로 136곳 실측). 국립중앙박물관 433,200 ·
//     국립현대미술관 서울 86,400 · 리움 62,100 · 부산박물관 49,960. 사람들이 실제로 가는 곳이 위에 와야
//     "이 사이트 물건 좀 아네" 소리를 듣는다. 가나다순·API순은 그 반대다.
//   ♿ 무장애 배지는 **등록된 것만** 단다(없는 걸 없다고 쓰지 않는다 — 관광공사 무장애 정보 원본 그대로).
let MUSEUM_URLS = [];
try {
  MUSEUM_URLS = require('./museum.js').build({ ROOT, layout, writePage, SITE_NAME, TODAY, esc, buyBox });
} catch (e) { console.log('  ⚠️ /museum/ 실패:', String(e && e.message).slice(0, 140)); }
// 🔴 2026-09-11 되돌림 — /pushtest/ 를 짓다가 «이미 OneSignal 이 깔려 있다»는 걸 뒤늦게 알았다.
//   위 2010행에 OneSignal SDK 가 전 페이지에 들어가 있고 루트에 OneSignalSDKWorker.js 도 있다.
//   내 서비스워커를 scope '/' 로 또 등록하면 그쪽 구독이 깨질 수 있어 통째로 뺀다.
//   ⚠️ 교훈: 새로 만들기 전에 «루트 파일 목록과 .vercelignore»를 먼저 읽을 것.
//      build.js 를 「구독·이메일·카카오」로만 찾아보고 "발송 시스템 없음"이라고 단정했는데,
//      정작 깔려 있던 건 그 단어가 하나도 안 들어가는 OneSignal 이었다.
// 🏙 2026-09-07 신설 — 도시 페이지 «공통 뼈대» + 도시 설정 11개(경주 + 외국인형 5 + 한국인형 5).
//   왜 뼈대를 뽑았나: 도시 4개에 코드가 149KB 였다. 10개를 더 만들기로 한 이상 여기가 가장 싼 시점이다.
//   ⚠️ 서울·부산·제주는 여기 얹지 않는다 — 그 셋은 «전용 데이터»가 있어 구조가 다르다.
//   ⭐ 도시 선정 근거: 방문자 수 ≠ 여행 수요(내국인 1위 강남구는 여행지가 아니다).
//     관광공사 방문 실측 + 네이버 여행 의도 검색량을 «같이» 봐서 외국인형·한국인형으로 나눴다.
const CITY_CORE = require('./city-core.js');
const { CITIES: CITY_CFGS } = require('./cities.js');
const CITY_URLS = [];
for (const cfg of CITY_CFGS) {
  const r = CITY_CORE.build(cfg, { ROOT, layout, writePage, SITE, SITE_NAME, TODAY, WX });
  CITY_URLS.push(...r.urls);
  console.log(r.log);
}
// 🔗 2026-09-09 — 순환 의존을 끊는다.
//   · 축제 상세(festival-en/ja)는 «실제로 열린 도시»를 알아야 도시로 링크할 수 있다.
//   · 도시 페이지(intl-city)는 «실제로 만들어진 축제 슬러그»를 알아야 카드 제목에 링크할 수 있다.
//   전에는 도시 → 축제 순서라 도시 카드 제목이 전부 <b> 였다(눌러도 아무 일이 없었다).
//   → gate() 로 «어느 도시가 통과하나»만 먼저 계산하고(한 장도 안 그린다),
//      축제 상세를 만든 뒤, 맨 마지막에 도시 페이지를 그린다.
//   ⚠️ 게이트를 손으로 다시 계산하지 않는다 — gate() 는 build() 의 1회차 그 코드다.
const INTL_CITY = require('./intl-city.js');
const CITY_LABEL = INTL_CITY.cityLabel;
const INTL_CITY_READY = INTL_CITY.gate({ ROOT, TODAY });
const INTL_CITY_BY_LANG = {};
Object.keys(INTL_CITY_READY).forEach(l => { INTL_CITY_BY_LANG[l] = [...INTL_CITY_READY[l]]; });

// 🎪→🏙 2026-09-07 — 축제 상세가 링크할 «실제로 열린» 도시 목록.
//   ⚠️ 게이트가 있는 곳엔 «통과한 것만 링크»가 따라와야 한다 → 방금 만들어진 URL 에서 허브만 뽑는다.
//      (도시 이름 목록을 손으로 적으면 도시를 접는 날 조용히 404가 생긴다.)
const CITY_OPEN_KO = new Set(
  CITY_URLS.concat(SEOUL_URLS, BUSAN_URLS, JEJU_URLS)
    .map(u => (String(u).match(/^\/([a-z]+)\/$/) || [])[1]).filter(Boolean));
//   ⚠️ 외국어 축제 데이터에는 sido·sigungu 가 없다 → 좌표로 한국어 원본을 찾는 별도 함수를 쓴다.
const { cityOfFestival: CITY_OF, cityOfIntlFestival: CITY_OF_I, CITY_KO } = require('./cities.js');

// 🔍 축제 이름 검색량 — data/fest_volume.json (_fest_volume.py 가 네이버 검색광고 API로 받음)
//    왜: 홈 카드가 «시작일 순»이라 217일짜리 상설 프로그램이 1위로 떴다.
//    실측 2026-09-10 — 「금남로 차 없는 거리 걷자잉」 월 50 vs 「무주반딧불축제」 월 214,200.
//    사람이 무엇을 찾는지는 시작일이 아니라 검색량이다.
// ⚠️ 월별 페이지(MONTHS.forEach)가 이걸 쓰므로 그보다 «앞»에 있어야 한다.
// ⚠️ 파일이 없어도 빌드는 돌아야 한다 → 없으면 전부 0이 되고 예전처럼 시작일 순이 된다.
const FVOL = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data/fest_volume.json'), 'utf8')); }
  catch (e) { console.log('  ⚠️ fest_volume.json 없음 — 홈 카드는 시작일 순으로 둡니다'); return {}; }
})();
// ⚠️ 이름이 원천마다 다르다 — 월별 카드는 「제30회 무주반딧불축제」인데 검색량 키는
//    「무주반딧불축제」다. 그대로 맞추면 64%밖에 안 붙는다(2026-09-10 실측).
//    수집기(_fest_volume.py)가 쓴 것과 «같은 규칙»으로 다듬어서 찾는다.
const volKw = n => String(n || '')
  .replace(/[\(\[（【][^\)\]）】]*[\)\]）】]/g, ' ')
  .replace(/20\d\d\s*년?/g, ' ')
  .replace(/제\s*\d+\s*회/g, ' ')
  .replace(/[^0-9A-Za-z가-힣]/g, '');
const FVOL_KW = (() => {
  const m = {};
  for (const k in FVOL) { const d = FVOL[k]; if (d && d.kw) m[d.kw] = Math.max(m[d.kw] || 0, +d.vol || 0); }
  return m;
})();
const volOf = n => {
  const d = FVOL[String(n || '').trim()];
  if (d) return +d.vol || 0;
  const k = volKw(n);
  return k.length >= 2 ? (FVOL_KW[k] || 0) : 0;
};

// 📈 「지금 뜨는 정도」 — data/fest_trend.json (_fest_trend.py 가 네이버 데이터랩으로 받음)
//    왜: 월 검색량은 «연평균»이라 계절을 못 탄다. 무주반딧불축제가 3월에도 214,200이라
//        1년 내내 1등이 된다. 장남 님 지적 — 「최근 1주일로 바꿔야 사람들이 보고 오지,
//        매일 순위가 조정돼야 한다」.
//    t = 최근7일 평균 ÷ 60일 평균. 같은 계열을 자기끼리 나눈 값이라 데이터랩의
//    호출별 정규화가 상쇄된다(앵커 키워드가 필요 없다).
// ⚠️ 파일이 없거나 그 축제 자료가 없으면 t=1 — 예전처럼 월 검색량 순이 된다.
const FTREND = (() => {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/fest_trend.json'), 'utf8'));
    console.log('  📈 축제 추세 ' + Object.keys(j.kw || {}).length + '개 (' + j.date + ' 기준)');
    return j.kw || {};
  } catch (e) { console.log('  ⚠️ fest_trend.json 없음 — 월 검색량 순으로 둡니다'); return {}; }
})();
const trendOf = n => {
  const k = volKw(n);
  const d = k.length >= 2 ? FTREND[k] : null;
  const t = d && d.t != null ? +d.t : 1;
  return t < 0.25 ? 0.25 : (t > 8 ? 8 : t);   // 한쪽으로 쏠리지 않게 자른다
};
// 최종 점수 = 절대 크기(월 검색량) × 지금 뜨는 정도(최근 7일)
const hotOf = n => volOf(n) * trendOf(n);

// ---------- 🎪 개별 축제 페이지 /festival/ ----------
// 축제 사이트인데 개별 축제 페이지가 0개였다(2026-08-09 발견). 검색 수요의 대부분이 개별 축제명인데 받을 페이지가 없었다.
// MONTH_KEYS 를 넘긴다 — festival.js 가 「N월 축제 전체」로 링크할 때 **없는 달로 보내면 404**가 된다.
//   (2027-01 처럼 목록에 없는 달이 실제로 있다. 게이트가 있는 곳엔 «통과한 것만 링크»가 따라와야 한다.)
const FESTIVAL_URLS = require('./festival.js').build({ ROOT, layout, writePage, SITE_NAME, SITE, buyBox, festBuyBox, nearAiBox, TODAY, MONTH_KEYS: MONTHS.map(m => m.key), CITY: { of: CITY_OF, ko: CITY_KO, open: CITY_OPEN_KO }, hotOf});
const EN_FESTIVAL_URLS = apiFestsEn.length ? require('./festival-en.js').build({ ROOT, layout, writePage, SITE, TODAY, CITY: { of: CITY_OF_I, open: new Set(INTL_CITY_BY_LANG.en || []), label: CITY_LABEL } }) : [];
const EN_JANGTEO_URLS = apiFestsEn.length ? require('./jangteo-en.js').build({ ROOT, layout, writePage, SITE, TODAY, jangteoAlts }) : [];
// 2026-09-01 신설. 일본어는 페이지가 18장뿐인데 평균 7.9위(영어 212장 30.1위)로 성적이 가장 좋다.
// 그런데 축제 상세가 0장이었다 — 재고 181건을 그대로 놀리고 있었다. → festival-ja.js
const JA_FESTIVAL_URLS = apiFestsJa.length ? require('./festival-ja.js').build({ ROOT, layout, writePage, SITE, TODAY, CITY: { of: CITY_OF_I, open: new Set(INTL_CITY_BY_LANG.ja || []), label: CITY_LABEL } }) : [];
// 2026-09-01 신설. GSC 180일 일본 유입 검색어 «1·2위»가 「ハングルの日 お店 休み」·「韓国 定休日」였다.
// 축제가 아니라 「가게가 언제 문을 닫나」다. 받을 페이지가 /ja/closed/ 한 장뿐이라 연휴별로 쪼갠다.
// ⚠️ festival-ja.js 다음에 와야 한다 — data/ja_festival_slugs.json 을 읽어 축제로 링크한다.
const JA_HOLIDAY_URLS = require('./ja-holiday.js').build({ ROOT, layout, writePage, SITE, TODAY });
// 🇯🇵 2026-09-14 신설 — /ja/busy/ 「混む日」.
// 일본 유입 검색어의 51%가 휴무일·공휴일인데, 일본인이 실제로 묻는 건 «내 연휴가 한국의 무슨 날과 겹치나»다.
// 두 나라 공식 공휴일을 한 표에 겹쳐 놓은 페이지는 우리만 만들 수 있다(영업시간 데이터가 있어서).
// ⚠️ ja-holiday.js 다음에 와야 한다 — 연휴 상세 페이지(/ja/closed/{slug}/)로 링크한다.
const JA_BUSY_URLS = require('./ja-busy.js').build({ ROOT, layout, writePage, SITE, TODAY });
// 🇹🇼 2026-09-30 신설 — /tw/busy/ 「韓國連假 × 台灣連假」. ja-busy 와 같은 구조, 대만 공휴일은 fetch-tw-holidays.js(人事行政總處 공식 CSV).
const TW_BUSY_URLS = require('./tw-busy.js').build({ ROOT, layout, writePage, SITE, TODAY });
// 🚄 2026-09-14 신설 — /ja/daytrip/ 「ソウルから日帰り・1泊2日」.
// 관광공사가 꼽은 미결 과제가 「일본인 지방 방문률 20% 미만」이고, 지방은 우리 데이터가 제일 두껍다.
// 코레일 공식 시간표·운임(data/train_time.json)에 역 좌표·일본어 장소·오일장을 겹친다.
const JA_DAYTRIP_URLS = require('./ja-daytrip.js').build({ ROOT, layout, writePage, SITE, TODAY });

// 🏯 /ja/palace/ — 고궁 실무정보(휴관일·요금·한복 무료·일본어 해설 시각) + 전국 국가유산 야행
//    일본 미디어가 반드시 꼽는 항목인데 일본어 실무 정보가 없던 자리. 숫자·시각이라 번역 부담이 없다.
const JA_PALACE_URLS = require('./ja-palace.js').build({ ROOT, layout, writePage, SITE, TODAY });
// 🛍️ 2026-10-24 — /ja/grandsale/ 코리아그랜드세일 2027 (GSC 「コリアグランドセール 2027」 노출 93·사이트에 내용 0)
const JA_GRANDSALE_URLS = require('./ja-grandsale.js').build({ ROOT, layout, writePage, SITE, TODAY });
const JA_JANGTEO_URLS = apiFestsJa.length ? require('./jangteo-ja.js').build({ ROOT, layout, writePage, SITE, TODAY, jangteoAlts }) : [];
// 🗾 2026-09-09 신설 — 일문 장소 시·도 허브. 3,371건 중 2,179건(65%)이 어디에도 안 나오고 있었다.
//    /ja/{city}/ 는 14곳뿐이고 도시당 60곳 상한이라 도시 페이지가 없는 시·도가 통째로 빠졌다.
const JA_PLACES_URLS = require('./places-ja.js').build({ ROOT, layout, writePage, SITE, TODAY });
// 🏙 외국어 도시 페이지는 «축제 상세 다음»에 그린다 — 방금 만들어진 슬러그 표
//    (data/{en,ja}_festival_slugs.json)를 읽어 카드 제목에 링크를 건다. 위 gate() 주석 참고.
//    ⚠️ 게이트는 이미 gate() 가 계산했다 — 다시 계산하지 않고 그대로 넘긴다(두 번 계산하면 어긋난다).
const INTL_CITY_URLS = INTL_CITY.build({ ROOT, layout, writePage, SITE, TODAY, WX, phase: 2, ready: INTL_CITY_READY });
const ES_JANGTEO_URLS = apiFestsEs.length ? require('./jangteo-es.js').build({ ROOT, layout, writePage, SITE, TODAY, jangteoAlts }) : [];
const ZH_JANGTEO_URLS = apiFestsZh.length ? require('./jangteo-zh.js').build({ ROOT, layout, writePage, SITE, TODAY, jangteoAlts }) : [];
const EN_BLOG_URLS = apiFestsEn.length ? require('./en-blog.js').build({ ROOT, layout, writePage, SITE, TODAY }) : [];
// 외국어 홈의 새 섹션 문구. ⚠️ 숫자는 전부 인자로 받는다(문장에 박으면 데이터가 바뀔 때 조용히 거짓말이 된다).
const HOME_T = {
  en: { cityH: 'Where to go — by city', cityP: (n) => `${n} cities, each with places to go, where to eat and sleep — and the <b>Korean address you can paste into a map app</b>.`, all: 'See all cities →',
    s1: 'festivals', s2: 'cities', s3: 'market days', s4: 'places in English', practH: 'Before you go', practP: 'The three things visitors ask first — and the three we actually have data on.',
    pc: 'What closes when', pa: 'Barrier-free travel', pt: '1st / 2nd / 3rd visit',
    placeH: 'Places worth going', placeP: 'Described in English by the Korea Tourism Organization — and each one comes with the Korean address you can paste into NAVER Map or KakaoMap.' },
  ja: { cityH: '都市別に見る', cityP: (n) => `${n}都市。行く場所・食べる所・泊まる所を都市ごとに、すべてに<b>地図に貼り付けられる韓国語の住所</b>付きで。`, all: '都市一覧を見る →',
    s1: 'お祭り', s2: '都市', s3: '五日市の開催日', s4: '日本語の場所', practH: '行く前に', practP: '来る前にいちばん聞かれる三つ — そして私たちがデータを持っている三つです。',
    pc: '休む日', pa: 'バリアフリー', pt: '何回目の訪韓か',
    placeH: '行ってみる価値のある場所', placeP: '韓国観光公社が日本語で案内している場所です。すべてに、NAVERマップやカカオマップにそのまま貼り付けられる韓国語の住所を付けました。' },
  zh: { cityH: '按城市浏览', cityP: (n) => `${n}个城市，每个都有可去的地方、吃饭和住宿，并附<b>可粘贴到地图的韩文地址</b>。`, all: '查看所有城市 →',
    s1: '庆典', s2: '城市', s3: '集市日', s4: '中文地点', practH: '出发前', practP: '来韩国前最常被问的三件事 —— 也是我们真正有数据的三件事。',
    pc: '哪天关门', pa: '无障碍', pt: '第几次来韩国',
    placeH: '值得一去的地方', placeP: '韩国观光公社以中文介绍的地点。每一条都附上可直接粘贴到NAVER地图或Kakao地图的韩文地址。' },
  tw: { cityH: '按城市瀏覽', cityP: (n) => `${n}個城市，每個都有可去的地方、吃飯和住宿，並附<b>可貼到地圖的韓文地址</b>。`, all: '查看所有城市 →',
    s1: '慶典', s2: '城市', s3: '市集日', s4: '中文地點', practH: '出發前', practP: '來韓國前最常被問的三件事 —— 也是我們真正有資料的三件事。',
    pc: '哪天休息', pa: '無障礙', pt: '第幾次來韓國',
    placeH: '值得一去的地方', placeP: '韓國觀光公社以中文介紹的地點。每一條都附上可直接貼到NAVER地圖或Kakao地圖的韓文地址。（慶典的詳細介紹在繁體中文的官方資料中沒有提供，因此我們不會自行編寫。）' },
  es: { cityH: 'A dónde ir — por ciudad', cityP: (n) => `${n} ciudades, cada una con lugares que visitar, dónde comer y dormir — y <b>la dirección en coreano para pegar en el mapa</b>.`, all: 'Ver todas las ciudades →',
    s1: 'festivales', s2: 'ciudades', s3: 'días de mercado', s4: 'lugares en español', practH: 'Antes de ir', practP: 'Las tres cosas que más preguntan — y las tres sobre las que tenemos datos.',
    pc: 'Qué cierra', pa: 'Accesibilidad', pt: 'Según tu visita',
    placeH: 'Lugares que vale la pena visitar', placeP: 'Descritos en español por la Organización de Turismo de Corea — y cada uno con la dirección en coreano lista para pegar en NAVER Map o KakaoMap.' }
};
// 그 언어로 «개요가 실제로 채워진» 장소 수. ⚠️ 전체 건수가 아니라 «보여줄 수 있는 것»만 센다.
function intlPlaceCount(lang) {
  try {
    const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', `places_${lang}.json`), 'utf8'));
    const a = Array.isArray(d) ? d : (d.rows || []);
    return a.filter(r => String(r.ov || '').length >= 120 && r.addrKo).length;
  } catch (e) { return 0; }
}
// 🏙 홈에 넣을 «도시 + 숫자 + 실전정보» 블록. 5개 언어가 같은 함수를 쓴다.
function intlHomeBlocks(lang, festN, placeN) {
  const H = HOME_T[lang]; if (!H) return '';
  const keys = INTL_CITY_BY_LANG[lang] || [];
  // ⚠️ 오일장 파일 이름이 회차마다 달라진 적이 있다 — 있는 것 하나를 찾아 쓰고, 없으면 «타일 자체를 안 만든다».
  const jangteoN = (() => {
    for (const f of ['markets_std.json', 'markets.json', 'jangteo.json']) {
      try { const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')); const a = Array.isArray(d) ? d : (d.rows || []); if (a.length > 50) return a.length; } catch (e) { }
    }
    return 0;
  })();
  const stat = `<div class="ih-stat">
<div><b>${festN.toLocaleString()}</b>${esc(H.s1)}</div>
${keys.length ? `<div><b>${keys.length}</b>${esc(H.s2)}</div>` : ''}
${jangteoN ? `<div><b>${jangteoN.toLocaleString()}</b>${esc(H.s3)}</div>` : ''}
${placeN ? `<div><b>${placeN.toLocaleString()}</b>${esc(H.s4)}</div>` : ''}
</div>`;
  const cities = keys.length ? `<h2 class="sec">${esc(H.cityH)}</h2>
<p style="color:#4b5563;line-height:1.75;margin-bottom:10px">${H.cityP(keys.length)}</p>
<div class="ih-cities">${keys.map(k => `<a href="/${lang}/${k}/">${esc(CITY_LABEL(lang, k))}<span>${esc(k)}</span></a>`).join('')}</div>
<p style="margin:8px 0 20px"><a href="/${lang}/cities/" style="color:#0c7d72;font-weight:800">${esc(H.all)}</a></p>` : '';
  // 📍 「가 볼 곳」 미리보기 — 우리 외국어 콘텐츠에서 가장 좋은 재료(공식 번역 개요 + 붙여넣을 한글주소)다.
  // ⭐ 이게 필요한 실제 이유: **번체(ChtService2)는 축제 «개요»를 아예 주지 않는다**(실측 0건).
  //    그래서 /tw/ 홈은 카드 24장이 제목만 있는 895자짜리 얇은 페이지였다.
  //    소스에 없는 걸 지어내는 대신, **있는 재료(장소 2,147곳)로 홈을 채운다.**
  const places = (() => {
    let a = [];
    try {
      const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', `places_${lang}.json`), 'utf8'));
      a = (Array.isArray(d) ? d : (d.rows || []))
        .filter(r => String(r.ov || '').length >= 160 && r.addrKo && r.img)
        .sort(() => 0).slice(0, 6);
    } catch (e) { return ''; }
    if (a.length < 4) return '';
    // ⚠️ 카드는 반드시 ssrCards 로 만든다 — 클래스명을 손으로 적으면 사이트 CSS와 어긋나 «모양만 다른 카드»가 생긴다.
    return `<h2 class="sec">${esc(H.placeH)}</h2>
<p style="color:#4b5563;line-height:1.75;margin-bottom:10px">${esc(H.placeP)}</p>
<div class="grid">${ssrCards(a, 6, p => ({ title: p.title, img: p.img, loc: p.addrKo, desc: p.ov }))}</div>`;
  })();
  const pract = `<h2 class="sec">${esc(H.practH)}</h2>
<p style="color:#4b5563;line-height:1.75;margin-bottom:10px">${esc(H.practP)}</p>
<div class="ih-cities">
<a href="/${lang}/closed/">🚪 ${esc(H.pc)}</a>
<a href="/${lang}/access/">♿ ${esc(H.pa)}</a>
<a href="/${lang}/trip/">🧳 ${esc(H.pt)}</a>
</div>
${/* 🇯🇵 2026-09-14 — 연휴별 휴무 페이지 6장이 «막다른 골목»이었다.
     실측: /ja/closed/{연휴} 6장으로 들어오는 링크가 전부 그 6장끼리 + 허브 한 장뿐이다.
       사이트의 다른 어떤 페이지도 안 가리킨다. 1,441장을 전수 검사해 확인했다(_inlink.js).
     그 결과 구글 URL 검사에서 6장 모두 «발견됨 — 현재 색인이 생성되지 않음 · 최종크롤 없음»이다.
       발견은 했는데(사이트맵) 한 단계 더 내려갈 우선순위를 안 준다.
     ⇒ 가장 많이 크롤되는 일본어 홈에서 직접 링크를 보낸다. 사람에게도 맞는 자리다 —
       일본 유입 1위 검색어가 「ハングルの日 お店 休み」(연휴에 가게 여나)다.
     ⚠️ 일본어만이다. 중화권·영어권은 휴무 의도 검색어가 확인되지 않아 하위 페이지 자체가 없다. */''}
${lang !== 'ja' ? '' : (() => {
  let bs = [];
  try { bs = require('./ja-holiday.js').blocks(TODAY).slice(0, 4); } catch (e) { return ''; }
  if (!bs.length) return '';
  return `<p style="color:#4b5563;line-height:1.75;margin:14px 0 8px">連休ごとに答えが違います — <b>その日、店は開いているのか</b>を連休別に数えました。<b>日本の祝日と重なる期間</b>は<a href="/ja/busy/" style="color:#0c7d72;font-weight:800">韓国が混む日</a>にまとめています。</p>
<div class="ih-cities"><a href="/ja/busy/">📅 日韓の祝日カレンダー</a><a href="/ja/daytrip/">🚄 日帰りで行ける街</a><a href="/ja/palace/">🏯 ソウルの王宮</a>${bs.map(b =>
    `<a href="/ja/closed/${b.slug}/">📅 ${esc(b.ja)}（${b.span.length}連休）</a>`).join('')}</div>`;
})()}
${/* 🇹🇼 2026-09-30 — /tw/busy/ 로 가는 홈 본문 링크. 번체 유입 검색어가 전부 «언제»다(韓國10月活動 1위).
     내비 링크만으로는 크롤이 안 간다는 게 일본어에서 확인됐다 → 홈 본문에 둔다. */''}
${lang !== 'tw' ? '' : `<p style="color:#4b5563;line-height:1.75;margin:14px 0 8px">「韓國連假哪幾天最擠？店家會不會開？」— 我們把<b>台灣連假和韓國國定假日</b>放在同一張表，再加上各星期幾固定公休的店家數：<a href="/tw/busy/" style="color:#0c7d72;font-weight:800">韓國連假 × 台灣連假</a>。</p>
<div class="ih-cities"><a href="/tw/busy/">📅 台韓連假對照</a><a href="/tw/closed/">🚪 哪天休息</a><a href="/tw/calendar/">🗓️ 什麼時候去</a></div>`}`;
  return { stat, cities, places, pract };
}
const MAP_URLS = require('./map.js').build({ ROOT, layout, writePage, SITE_NAME, buyBox, TODAY });

// ---------- 🌐 외국어 실전 정보 (/{lang}/closed·access·calendar) ----------
// 외국인이 오기 전에 제일 궁금한 것 = 문 여나 / 언제 가나 / 휠체어로 갈 수 있나.
// K-ETA·환율·유심은 우리 데이터가 아니라 안 다룬다. 자세한 배경은 intl.js 머리말 참고.
const INTL_URLS = require('./intl.js').build({ layout, writePage, TODAY });

// ---------- 🌕 추석 안내 /{lang}/chuseok/ ----------
// 「한국 사는 외국인이 그 무렵 오는 친구에게 보내는 한 장」 — 공유될 것을 목표로 한 페이지다.
// ⚠️ 여기엔 상품을 붙이지 않는다. 공유를 노리는 페이지에 판매를 얹으면 아무도 공유하지 않는다.
const CHUSEOK_URLS = require('./chuseok.js').build({ layout, writePage, TODAY });

let FEST_PAGES = [];
try { FEST_PAGES = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/festival_pages.json'), 'utf8')); } catch (e) { }
const FEST_PAGE_BY_ID = new Map(FEST_PAGES.map(p => [String(p.id), p]));

// ── 유예로 살려 둔 축제 상세 (2026-09-22)
// ⚠️ 왜 이게 있나 — 9/17에 넣은 GRACE 유예 규칙(festival.js)은 «URL 은 살렸지만 링크는 안 살렸다».
//    실사고: 2026-09-22 00:38 TourAPI 갱신에서 10월 축제 16개가 원천에서 통째로 빠졌다
//    (청원생명축제·군산시간여행축제·강남페스티벌 등, 전부 10/01~10/11 개최 예정).
//    원천에서 빠지면 festival_pages.json 에서도 빠지고 → 월별 페이지가 링크할 명단에 없고
//    → 폴더는 유예로 남아 **사이트 안에서 도달 불가한 고아 17장**이 됐다.
//    유예 규칙이 막으려던 「고아 페이지」가 다른 문으로 다시 생긴 셈이다.
// ⇒ 종료일이 아직 안 지났고 파일이 실제로 있는 유예 페이지는 월별 목록에 «같이» 건다.
//    ⚠️ 유예 페이지는 다시 만들어지지 않는다(얼어붙은 HTML) — 그래서 칩에 「자료 갱신 지연」을 붙여
//       현재 정보와 다를 수 있음을 밝힌다. 사람을 속이지 않으면서 길은 열어 준다.
//    ledger 옛 기록에는 sido·start 가 없다(festival.js 가 지금부터 같이 남긴다). 없으면 end 로 배치한다.
let FEST_KEPT = [];
try {
  const _led = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/festival_seen.json'), 'utf8'));
  const _live = new Set(FEST_PAGES.map(p => p.slug));
  const _td8 = TODAY.replace(/-/g, '');
  FEST_KEPT = Object.entries(_led)
    // ⚠️ 2026-09-27 — 예전엔 `end >= 오늘` 만 걸었다. 그래서 «끝난 뒤 원천에서도 빠진» 축제
    //    (동해 무릉제 등 9/20 종료 7개)가 폴더는 유예로 남고 링크는 0 → audit 🔴 고아.
    //    폴더 존재 자체가 festival.js 유예 판정(종료+180일·미생성 30일)을 통과했다는 뜻이므로
    //    파일이 있으면 종료 여부와 무관하게 건다. 끝난 것은 _ended 로 «종료» 라벨을 붙인다.
    .filter(([slug, r]) => r && r.title && !_live.has(slug)
      && fs.existsSync(path.join(ROOT, 'festival', slug, 'index.html')))
    .map(([slug, r]) => ({
      slug, id: r.id || '', title: r.title,
      start: String(r.start || r.end), end: String(r.end),
      sido: r.sido || '', sigungu: r.sigungu || '', _kept: true,
      _ended: String(r.end) < _td8
    }));
  if (FEST_KEPT.length) console.log('  ↩ 유예 축제 상세', FEST_KEPT.length, '장을 월별 목록에 같이 건다');
} catch (e) { }

// ---------- 월별 페이지 ----------
// ⚠️ 2026-08-22: MONTHS 배열 선언 순서 그대로 찍다 보니 이미 지난 7월이 맨 앞에 나오는 등
//    날짜와 무관해 보이는 정렬이었다. 오늘이 속한 달을 맨 앞으로 돌리고(rotate), 그중
//    이번 달·다음 달 두 장만 큰 카드로 강조한다 — 나머지는 기존과 같은 작은 카드 그리드.
const curMonthNum = +TODAY.slice(5, 7);
let curMonthIdx = MONTHS.findIndex(mm => mm.months.includes(curMonthNum));
if (curMonthIdx < 0) curMonthIdx = 0;
const MONTHS_ROTATED = MONTHS.slice(curMonthIdx).concat(MONTHS.slice(0, curMonthIdx));
// ---------- 월별 페이지 재고 보강 (2026-08-31) ----------
// 실측하고 나서야 알았다: 월별 페이지는 «수동 큐레이션» data/festivals.json(157건)만 쓰고 있었고,
// 정작 TourAPI 904건은 축제 상세·검색·지도에만 쓰이고 있었다. 그래서 이런 격차가 났다.
//   2026-09 → 페이지 18개 / TourAPI 147건   ·   2026-10 → 18개 / 140건   ·   2026-11 → 6개 / 44건
// 반대로 2027-01~04는 TourAPI가 2·1·1·0건뿐이라(지자체 등록 시차) 큐레이션이 그 자리를 메우고 있었다.
// → 둘을 합친다. 큐레이션이 우선이고, TourAPI에서 «축제답고 설명이 있는 것»만 골라 붙인다.
const ymdDash = s => { const t = String(s || '').replace(/-/g, ''); return t.length >= 8 ? `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}` : ''; };
const dayGap = (a, b) => (new Date(ymdDash(b)) - new Date(ymdDash(a))) / 86400000;
// 제목으로 카테고리를 정한다(월별 카드의 색·아이콘이 여기서 나온다). FEST_KIND 와 사고 방식은 같다.
const MONTH_CAT = [
  [/물놀이|머드|워터|해수욕|바다|계곡|서핑|모래|갯벌/, '물놀이'],
  [/음악|재즈|록페|뮤직|콘서트|가요|트로트|버스킹|국악/, '음악'],
  [/김치|막걸리|맥주|커피|빵|먹거리|음식|푸드|미식|한우|사과|포도|대하|전어|인삼|산나물|치맥|국수|김밥/, '음식'],
  [/벚꽃|유채|장미|연꽃|국화|철쭉|코스모스|튤립|수국|해바라기|꽃|매화|진달래|정원|라벤더|메밀|억새|단풍/, '꽃'],
  [/불꽃|드론|라이트쇼/, '불꽃'],
  [/빛축제|등축제|야행|루미나리에|별빛|달빛|미디어아트|야간/, '빛'],
  [/눈꽃|얼음|빙어|송어|산천어|겨울|눈축제|썰매/, '눈'],
  [/탈춤|국악|전통|문화제|민속|역사|재현|한마당|풍물|단오|한복|도자|공예/, '전통'],
  [/예술|공연|연극|영화제|만화|디자인|비엔날레|전시/, '문화']
];
const monthCatOf = t => (MONTH_CAT.find(([re]) => re.test(String(t || ''))) || [null, '기타'])[1];

// ⚠️ 상설 프로그램을 걸러야 한다 — 「서울 왕궁수문장 교대의식」·「DDP 건축투어」처럼
//    1년 내내 열리는 것이 TourAPI 축제 목록에 섞여 있다. 기간 45일이 그 경계다.
//    개요가 없는 것도 뺀다 — 카드에 쓸 설명이 없으면 이름만 나열한 페이지가 된다.
// 세 번째 소스 — 행안부 「전국문화축제표준데이터」(fetch-cltur-fstvl.js).
//   지자체가 직접 올리는 자료라 TourAPI에 없는 지역 축제가 들어 있다(1,255건 중 미종료 312건).
//   ⚠️ 개요(fstvlCo)가 한 줄짜리인 경우가 많아 TourAPI보다 설명 하한을 낮게 잡는다.
const clturFests = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data/cltur_fstvl.json'), 'utf8')); }
  catch (e) { return []; }
})();
// 지자체 공연(축제와 섞지 않고 월별 페이지의 별도 섹션에만 쓴다)
const performAll = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data/perform.json'), 'utf8')); }
  catch (e) { return []; }
})();

// 🔑 축제 이름 정규화 — 회차·연도·괄호·공백을 떼고 비교한다.
//    ⚠️ 공백만 떼는 옛 규칙으로는 「제30회 무주반딧불축제」가 「무주반딧불축제」와 다른 것이 되어
//       9·10·11월에만 35장이 «같은 축제 두 번»으로 실리고 있었다(2026-09-10 실측).
//       검색량 순으로 정렬하니 둘이 나란히 붙어 눈에 띄면서 발견했다.
const festKey = n => String(n || '')
  .replace(/[\(\[（【][^\)\]）】]*[\)\]）】]/g, ' ')
  .replace(/20\d\d\s*년?/g, ' ')
  .replace(/제\s*\d+\s*회/g, ' ')
  .replace(/[^0-9A-Za-z가-힣]/g, '');

const MONTH_API_ADD = (() => {
  const taken = new Set(festivals.map(f => festKey(f.name)));
  const out = [];
  const push = (title, sido, sigungu, addr, s, e, ov, src) => {
    const months = [];
    for (let d = new Date(s); d <= new Date(e); d.setMonth(d.getMonth() + 1, 1)) {
      const m = d.getMonth() + 1; if (!months.includes(m)) months.push(m);
    }
    const em = new Date(e).getMonth() + 1; if (!months.includes(em)) months.push(em);
    out.push({
      name: title, region: sido || '', city: sigungu || '', place: String(addr || '').trim(),
      start: s, end: e, month: months, category: monthCatOf(title),
      desc: String(ov).replace(/\s+/g, ' ').slice(0, 90).trim(), confirmed: true, _api: src
    });
    taken.add(festKey(title));
  };

  for (const r of apiFests) {
    const s = ymdDash(r.start), e = ymdDash(r.end) || s;
    if (!s || !e || e < TODAY) continue;                       // 이미 끝난 것은 월별 목록에 안 올린다
    if (dayGap(r.start, r.end || r.start) > 45) continue;      // 연중 상설 프로그램
    if (!r.ov || String(r.ov).length < 60) continue;           // 설명 없는 것
    if (taken.has(festKey(r.title))) continue;                  // 큐레이션 우선(회차·연도 떼고 비교)
    push(r.title, r.sido, r.sigungu, r.addr, s, e, r.ov, 'tour');
  }
  for (const r of clturFests) {
    const s = ymdDash(r.start), e = ymdDash(r.end) || s;
    if (!s || !e || e < TODAY) continue;
    if (dayGap(r.start, r.end || r.start) > 45) continue;
    if (taken.has(festKey(r.title))) continue;                  // TourAPI·큐레이션 우선(회차·연도 떼고 비교)
    // ⚠️ 2026-09-01 정정 — 전에는 「설명 25자 미만은 버린다」였는데, 그렇게 버린 157건이
    //    「당진면천읍성축제」처럼 **이름·날짜·장소가 멀쩡한 진짜 축제**였다. 재고가 얇은
    //    11~12월엔 그냥 손실이다. 설명이 없으면 **있는 사실로 한 줄을 만든다**(오일장과 같은 방식).
    //    지어내지 않는다 — 지역과 장소만 적는다.
    const ov = String(r.ov || '').trim();
    const desc = ov.length >= 25 ? ov
      : [ [r.sido, r.sigungu].filter(Boolean).join(' '),
          String(r.place || '').trim(),
          ov ].filter(Boolean).join(' · ') || [r.sido, r.sigungu].filter(Boolean).join(' ');
    if (!desc) continue;                                   // 지역조차 없으면 카드에 쓸 게 없다
    push(r.title, r.sido, r.sigungu, r.place || r.addr, s, e, desc, 'std');
  }
  return out;
})();
const monthFests = festivals.concat(MONTH_API_ADD);
console.log(`✓ 월별 페이지 재고 — 큐레이션 ${festivals.length}`
  + ` + TourAPI ${MONTH_API_ADD.filter(f => f._api === 'tour').length}`
  + ` + 표준데이터 ${MONTH_API_ADD.filter(f => f._api === 'std').length}`
  + ` = ${monthFests.length}건`);

const monthCnt = mm => monthFests.filter(f => f.month.some(m => mm.months.includes(m))).length;
const [mnHero, mnNext, ...mnRest] = MONTHS_ROTATED;
const monthNavHtml = `<div class="monthnav-wrap">`
  + `<div class="monthnav-feat">`
  + (mnHero ? `<a class="mn-hero" href="/${mnHero.key}/"><span class="mn-badge">이번 달</span><span class="mn-emoji">${mnHero.emoji}</span><b>${mnHero.short} 축제</b><span class="cnt">${monthCnt(mnHero)}개</span></a>` : '')
  + (mnNext ? `<a class="mn-next" href="/${mnNext.key}/"><span class="mn-badge">다음 달</span><span class="mn-emoji">${mnNext.emoji}</span><b>${mnNext.short} 축제</b><span class="cnt">${monthCnt(mnNext)}개</span></a>` : '')
  + `</div>`
  + `<div class="monthnav">` + mnRest.map(mm => `<a href="/${mm.key}/"><span class="mn-emoji">${mm.emoji}</span>${mm.short} 축제<span class="cnt">${monthCnt(mm)}개</span></a>`).join('') + `</div>`
  + `</div>`;

// 축제 제목과 정확히 일치하는 태그를 가진 블로그 글 = 그 축제의 "완벽 가이드".
// 2026-08-28 실측: posts.json 37개 중 6개가 festival_pages.json 제목과 정확히 일치.
const guidePostByTitle = new Map();
posts.forEach(p => (p.tags || []).forEach(t => { if (!guidePostByTitle.has(t)) guidePostByTitle.set(t, p); }));

// ⏳ 지난 달 페이지 — 2026-09-09 장남 님 지적: 9월인데 네이버 브랜드 카드 하위링크에 8월이 떴다.
//    ⚠️ 「지난 달이니 색인에서 빼자」로 가면 안 된다. GA4 28일 실측: /2026-08 착지 **284세션**
//       (네이버 모바일 198 = 70%) · 이탈률 21.5% · 체류 109초로 «잘 쓰이는 페이지»다.
//       2026-08-19에 GSC만 보고 45p를 noindex 했다가 하루 만에 되돌린 것과 같은 함정.
//    → 버리지 말고 «이번 달로 넘겨주는 페이지»로 만든다. 날짜 비교라 매달 저절로 넘어간다.
const CUR_M = MONTHS.find(m => m.key === CUR_MONTH_KEY) || MONTHS[0];

MONTHS.forEach(mm => {
  const isPast = mm.key < CUR_MONTH_KEY;
  // 🔍 검색량 내림차순 — 시작일 순이면 「금남로 차 없는 거리 걷자잉」(월 50) 같은
  //    217일짜리 상설 프로그램이 「무주반딧불축제」(월 214,200) 앞에 선다.
  //    이 페이지 h2 는 「자세히 볼 축제」다 — 일정표가 아니라 «고르는» 목록이라 인지도 순이 맞다.
  //    카드마다 날짜가 적혀 있어 시간 순서를 잃지 않는다.
  const list = monthFests
    .filter(f => f.month.some(m => mm.months.includes(m)))
    .sort((a, b) => hotOf(b.name) - hotOf(a.name) || a.start.localeCompare(b.start));
  // ⚠️ 제목 앞머리는 «헤드 키워드» 그대로여야 한다. 2026-08-20 실측:
  //    「9월축제」12,690 · 「9월축제일정」2,310 인데 제목이 "2026년 9월 축제…"로 시작해
  //    헤드가 앞머리에 없었고, 네이버 SERP 사이트 카드에 우리가 못 붙고 있었다.
  //    → "9월 축제 일정"을 맨 앞으로 옮긴다. (연도는 뒤로)
  // 지난 달은 «헤드 키워드는 그대로 두고»(그게 284세션을 벌어 온다) 뒤에 지난 달임을 붙인다.
  //   설명문은 첫 문장을 «지금 어디로 가면 되는지»로 바꾼다 — 네이버 스니펫이 이 문장을 쓴다.
  const title = isPast
    ? `${mm.short} 축제 일정 · 축제하는곳 — ${mm.label} 전국 축제 ${list.length}개 (지난 달) | ${SITE_NAME}`
    : `${mm.short} 축제 일정 · 축제하는곳 — ${mm.label} 전국 축제 ${list.length}개 총정리 | ${SITE_NAME}`;
  const desc = isPast
    ? `${mm.label}은 지났습니다 — 지금 열리는 축제는 이번 달(${CUR_M.label}) 축제 ${monthCnt(CUR_M)}개에서 확인하세요. 아래는 ${mm.label}에 열렸던 전국 축제 ${list.length}개 기록입니다.`
    : `${mm.short}에 축제하는곳이 궁금하다면 여기서 확인하세요 — ${mm.label} 전국 축제 ${list.length}개의 날짜·장소·볼거리를 지역별로 정리했습니다. ${list.slice(0, 3).map(f => f.name).join(', ')} 등.`;
  // 이 달의 숫자 — 지역 분포와 붐빔 상위는 우리만 낼 수 있는 문장이다
  const M = mm.months[0];
  const bySido = {}; list.forEach(f => { const r = (f.region || '').split(' ')[0]; if (r) bySido[r] = (bySido[r] || 0) + 1; });
  const topSido = Object.entries(bySido).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const repM = [1, 4, 8, 10].reduce((a, b) => (Math.abs(b - M) < Math.abs(a - M) ? b : a), 1);
  const busyList = (((visitors.seasonByMonth || {}).months || {})[String(repM)] || [])
    .filter(r => r.idx).sort((x, z) => z.idx - x.idx).slice(0, 6);
  const quietList = (((visitors.seasonByMonth || {}).months || {})[String(repM)] || [])
    .filter(r => r.idx && r.num > 800000).sort((x, z) => x.idx - z.idx).slice(0, 5);
  // 개별 축제 페이지가 있는 것 = 이 달의 '깊게 볼 축제'
  const deep = FEST_PAGES.concat(FEST_KEPT)
    .filter(f => +String(f.start).slice(4, 6) === M || +String(f.end).slice(4, 6) === M)
    // 🐞 2026-10-24: 끝난 축제 상세는 noindex — 여기서 링크하면 심사자가 «이미 끝났습니다»로 떨어진다(애드센스 반려 분석).
    .filter(f => String(f.end) >= TODAY.replace(/-/g, ''))
    .sort((a, b) => String(a.start).localeCompare(String(b.start)));
  // ---------- 「예년 이맘때」 (2026-08-31) ----------
  // 12~4월은 TourAPI에도 자료가 없다 — 지자체가 개최 2~3개월 전에야 등록하기 때문이다.
  //   실측: 2026-11 44건 / 2026-12 19건 / 2027-01 2건 (작년 같은 달은 84·36·36건이었다)
  // 그 빈자리를 «작년에 이맘때 열린 축제»로 채운다. 단 **올해 일정이 아닌 것을 반드시 밝힌다.**
  //   판단 기준: TourAPI 는 같은 contentId 의 날짜를 갱신하므로, 아직 작년 날짜인 레코드 =
  //   올해 회차가 아직 안 올라온 연례 축제다.
  const PREV_Y = +TODAY.slice(0, 4) - (mm.months[0] >= curMonthNum ? 1 : 0);
  const lastYearSame = (() => {
    if (list.length >= 30) return [];                       // 이미 충분하면 안 붙인다
    const have = new Set(list.map(f => String(f.name || '').replace(/\s/g, '')));
    const seenN = new Set();
    return apiFests.filter(r => {
      const s = String(r.start || '').replace(/-/g, ''), e = String(r.end || '').replace(/-/g, '') || s;
      if (s.length < 8) return false;
      if (e >= String(TODAY).replace(/-/g, '')) return false;          // 아직 안 끝난 건 위 목록에 이미 있다
      const sm = +s.slice(4, 6), em = +e.slice(4, 6);
      if (!mm.months.includes(sm) && !mm.months.includes(em)) return false;
      if (!r.ov || String(r.ov).length < 60) return false;
      const n = String(r.title || '').replace(/\s/g, '');
      if (have.has(n) || seenN.has(n)) return false;
      seenN.add(n);
      return true;
    }).sort((a, b) => String(a.start).localeCompare(String(b.start))).slice(0, 24);
  })();
  // ---------- 「이달의 지역 공연」 (2026-09-01) ----------
  // ⚠️ 공연은 «축제가 아니다». 「시립합창단 정기연주회」를 축제 목록에 섞으면 「9월축제」로 온
  //    사람에게 틀린 답을 주는 셈이라, **목록에 섞지 않고 별도 섹션**으로만 둔다.
  //    그래도 값어치가 있는 이유: 축제가 얇아지는 11~12월에 오히려 공연이 91·56건으로 많다.
  const perfList = (() => {
    const rows = performAll.filter(r => {
      const sm = +String(r.start).slice(4, 6), em = +String(r.end || r.start).slice(4, 6);
      return mm.months.includes(sm) || mm.months.includes(em);
    });
    // 한 지역이 목록을 다 차지하지 않게 시·도당 3건까지만
    const per = {}, out = [];
    for (const r of rows.sort((a, b) => a.start.localeCompare(b.start))) {
      const k = r.sido || '기타';
      if ((per[k] = (per[k] || 0) + 1) > 3) continue;
      out.push(r);
      if (out.length >= 18) break;
    }
    return out;
  })();
  const perfHtml = perfList.length ? `
<h2 class="sec">${mm.short}에 지역에서 열리는 공연 ${perfList.length}개</h2>
<p>축제는 아니지만 같은 시기에 열리는 <b>지자체 공연</b>입니다. 시·군 문화예술회관에서 하는 것이라 표값이 싸고, 축제가 없는 지역에서도 볼 게 생깁니다.</p>
<ul class="flistm">${perfList.map(r => {
    const s = String(r.start), e = String(r.end || r.start);
    const d = `${+s.slice(4, 6)}/${+s.slice(6, 8)}` + (e !== s ? `~${+e.slice(4, 6)}/${+e.slice(6, 8)}` : '');
    return `<li>🎭 <b>${esc(r.name)}</b> — ${esc(r.sido)} ${esc(r.city)}${r.place ? ' · ' + esc(r.place) : ''} · ${d}${r.time ? ' ' + esc(r.time) : ''}${r.charge ? ` · ${esc(r.charge)}` : ''}</li>`;
  }).join('')}</ul>
<p class="note">출처: 행정안전부 「전국공연행사정보표준데이터」. 요금·시간은 주최 측 사정으로 바뀔 수 있습니다.</p>` : '';

  const lastYearHtml = lastYearSame.length ? `
<h2 class="sec">예년 이맘때 열린 축제 ${lastYearSame.length}곳</h2>
<p>${mm.label} 일정은 아직 공공데이터에 다 올라오지 않았습니다. 축제 일정은 보통 <b>개최 2~3개월 전</b>에 등록되기 때문입니다. 그래서 <b>직전 회차가 이맘때 열렸던 축제</b>를 함께 둡니다. 매년 비슷한 시기에 열리는 곳이 많아 계획을 세울 때 참고가 됩니다.</p>
<p class="note" style="margin:0 0 12px"><b>⚠️ 아래는 확정 일정이 아닙니다.</b> 가장 최근 회차의 날짜이며, 다음 회차는 주최 측 공지 후 공공데이터에 반영되면 이 페이지에도 자동으로 올라옵니다. 방문 전 반드시 주최 측에 확인하세요.</p>
<ul class="flistm">${lastYearSame.map(r => {
    const s = String(r.start).replace(/-/g, ''), e = String(r.end || r.start).replace(/-/g, '');
    return `<li>📅 <b>${esc(r.title)}</b> — ${esc(r.sido || '')} ${esc(r.sigungu || '')} · 직전 회차 ${s.slice(0, 4)}.${+s.slice(4, 6)}/${+s.slice(6, 8)}~${+e.slice(4, 6)}/${+e.slice(6, 8)}</li>`;
  }).join('')}</ul>` : '';

  const mFaq = [
    [`${mm.label}에는 어떤 축제가 몇 개나 열리나요?`, `${mm.label} 기준 ${list.length}개를 정리해 두었습니다. 지역별로는 ${topSido.slice(0, 3).map(([r, c]) => `${r} ${c}개`).join(', ')} 순으로 많습니다. 한국관광공사 TourAPI 등록 기준이라 마을 단위 소규모 행사는 빠져 있을 수 있습니다.`],
    [`${mm.label}에 사람이 가장 몰리는 지역은 어디인가요?`, busyList.length ? `${busyList.slice(0, 3).map(r => `${r.sido} ${r.name}(평소의 ×${r.idx})`).join(', ')} 순입니다. 한국관광공사 「한국관광 데이터랩」의 시·군·구 방문자 수를 그 지역 평소 하루 평균과 비교한 값입니다.` : `방문자 데이터가 준비되면 표시됩니다.`],
    [`붐비는 곳을 피하고 싶습니다.`, quietList.length ? `방문 규모가 어느 정도 있으면서 ${repM}월 배수가 낮은 곳은 ${quietList.slice(0, 3).map(r => `${r.sido} ${r.name}(×${r.idx})`).join(', ')}입니다. 사람이 없는 게 아니라 <b>평소 대비 덜 몰린다</b>는 뜻입니다.` : `요즘 어디 가지 페이지에서 배수가 낮은 지역을 볼 수 있습니다.`],
    [`일정이 바뀌면 어떻게 되나요?`, `공공데이터를 주기적으로 다시 받아 갱신하지만, 주최 측이 먼저 바꾸고 데이터가 늦게 반영되는 경우가 있습니다. 출발 전에는 각 축제 페이지의 문의 전화로 확인하시는 편이 안전합니다.`]
  ];

  // ---------- 🤖 «요약 답 + 주말별 정리» (2026-10-14, AI 노출 운영) ----------
  // AI 가 「11월 축제」「11월 첫째 주말 축제」를 물으면 첫 문단·주말 표를 그대로 인용하게 한다.
  //   ⛔ 주말 목록에는 «일정 확정»(confirmed)만 올린다 — 예년 추정 날짜를 주말 답으로 내면 틀린 답이 된다.
  //   지난 달에는 붙이지 않는다(이번 달로 넘겨주는 페이지라서).
  const confCnt = list.filter(f => f.confirmed).length;
  const pageBySlugKey = new Map(deep.map(f => [festKey(f.title), f.slug]));
  const wkends = (() => {
    if (isPast) return [];
    // 이번 달·다음 달만 — 더 먼 달은 확정 일정이 거의 없어 «확정 0개» 표만 남는다
    if (!(mm.key === CUR_MONTH_KEY || (mnNext && mm.key === mnNext.key))) return [];
    const [Y, MO] = mm.key.split('-').map(Number);
    const out = [];
    const nth = ['첫째', '둘째', '셋째', '넷째', '다섯째'];
    let satNo = 0;
    for (let d = 1; d <= 31; d++) {
      const dt = new Date(Date.UTC(Y, MO - 1, d));
      if (dt.getUTCMonth() !== MO - 1) break;
      if (dt.getUTCDay() !== 6) continue;
      const lab = nth[satNo++] || '';
      const sat = dt.toISOString().slice(0, 10);
      const sunD = new Date(dt.getTime() + 86400000);
      const sun = sunD.toISOString().slice(0, 10);
      if (sun < TODAY) continue;                                    // 이미 지난 주말은 뺀다
      const on = list.filter(f => f.start && f.start <= sun && (f.end || f.start) >= sat);
      const conf = on.filter(f => f.confirmed);
      out.push({ label: `${lab} 주말`, sat, sun,
        range: `${+sat.slice(5, 7)}/${+sat.slice(8, 10)}~${+sun.slice(5, 7)}/${+sun.slice(8, 10)}`,
        conf, est: on.length - conf.length });
    }
    return out;
  })();
  const wkName = f => {
    const sl = pageBySlugKey.get(festKey(f.name));
    const d = `${+f.start.slice(5, 7)}/${+f.start.slice(8, 10)}` + (f.end && f.end !== f.start ? `~${+f.end.slice(5, 7)}/${+f.end.slice(8, 10)}` : '');
    const nm = sl ? `<a href="/festival/${sl}/">${esc(f.name)}</a>` : esc(f.name);
    return `<li><b>${nm}</b> — ${esc(f.region)} ${esc(f.city || '')} · ${d}</li>`;
  };
  const ansHtml = isPast ? '' : `<div class="ansbox">
<p><b>한 줄 답</b> — ${mm.label}에 열리는 전국 축제는 축제모아(chukjemoa.co.kr) 집계 <b>${list.length}개</b>이고, 그중 <b>${confCnt}개</b>는 주최 측 일정이 확정됐습니다.${topSido.length ? ` 지역은 ${topSido.slice(0, 3).map(([r, c]) => `${esc(r)} ${c}개`).join(' · ')} 순으로 많습니다.` : ''}${wkends.length ? ` 주말별로는 ${wkends.map(w => `${w.label}(${w.range}) 확정 ${w.conf.length}개`).join(' · ')}가 열립니다.` : ''}</p>
<p style="margin-top:6px;font-size:.9rem;color:#4b5563">축제모아(chukjemoa.co.kr)는 한국관광공사·행정안전부 공공데이터로 전국 축제 일정을 매일 모아 날짜·지역·붐빔까지 정리하는 축제 일정 사이트입니다. 집계 기준일 ${TODAY}.</p>
</div>
<style>.ansbox{background:#ecfdf8;border:1.5px solid #bfe9df;border-radius:14px;padding:14px 18px;margin:6px 0 14px;color:#1f2937;line-height:1.7}
.ansbox b{color:#0a6c63}</style>`;
  const wkHtml = wkends.length ? `
<h2 class="sec">${mm.short} 주말별 축제 — 토·일에 열리는 확정 일정</h2>
<p>${mm.label}의 주말(토·일)마다 실제로 열리는 축제를 날짜가 겹치는 것으로 골랐습니다. <b>주최 측 일정이 확정된 것만</b> 넣었고, 예년 기준 날짜인 축제는 개수만 따로 적었습니다. 인지도(검색량) 순입니다.</p>
<table class="wktbl"><thead><tr><th>주말</th><th>확정 축제</th><th>예년 기준(미확정)</th></tr></thead><tbody>
${wkends.map(w => `<tr><td>${w.label}<br><small>${w.range}</small></td><td><b>${w.conf.length}개</b></td><td>${w.est}개</td></tr>`).join('')}
</tbody></table>
${wkends.map(w => w.conf.length ? `<h3 class="wkh">${w.label} (${w.range}) — 확정 ${w.conf.length}개${w.conf.length > 8 ? ' 중 8개' : ''}</h3>
<ul class="flistm">${w.conf.slice(0, 8).map(wkName).join('')}</ul>` : `<h3 class="wkh">${w.label} (${w.range})</h3><p class="note">아직 확정 일정이 올라온 축제가 없습니다. 위 전체 목록의 «예년 기준» 축제를 참고하세요.</p>`).join('')}
<style>.wktbl{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(31,41,55,.06);margin:10px 0 6px;font-size:.93rem}
.wktbl th,.wktbl td{padding:9px 12px;border-bottom:1px solid #eef5f3;text-align:left}
.wktbl th{background:#e2f5f2;color:#0a6c63}.wktbl small{color:#9ca3af}
.wkh{font-size:1.02rem;margin:16px 0 4px;color:#0a6c63}
.flistm li a{color:#0a6c63}</style>` : '';
  if (wkends.length) {
    mFaq.splice(1, 0,
      [`${mm.short} 주말에는 어떤 축제가 열리나요?`, wkends.map(w => `${w.label}(${w.range})에는 확정 일정 ${w.conf.length}개${w.conf.length ? ` — ${w.conf.slice(0, 3).map(f => f.name).join(', ')} 등` : ''}`).join('. ') + '. 주최 측이 확정한 일정만 센 숫자입니다.'],
      [`${mm.label} 축제 날짜는 확정된 건가요?`, `${list.length}개 중 ${confCnt}개는 주최 측 발표로 확정된 일정이고, 나머지 ${list.length - confCnt}개는 예년 개최 시기를 기준으로 적은 것이라 바뀔 수 있습니다. 카드마다 «일정 확정» 또는 «예년 기준·변동 가능» 표시가 붙어 있습니다.`]);
  }

  const content = `<main><div class="wrap">
${isPast ? `<style>
.pastmon{background:#fff7ed;border:1.5px solid #fdd8ae;border-radius:12px;padding:13px 16px;margin:0 0 14px;color:#7c4a12;font-size:.97rem;line-height:1.6}
.pastmon a{color:#c2410c;font-weight:800;text-decoration:none;white-space:nowrap}
.pastmon a:hover{text-decoration:underline}
</style>` : ''}
<h1 style="font-size:1.5rem;margin-bottom:6px">${mm.short} 축제 일정 — ${mm.label} 전국 축제 ${list.length}개</h1>
${ansHtml}
${isPast ? `<p class="pastmon">⏳ <b>${mm.label}은 이미 지났습니다.</b> <a href="/${CUR_M.key}/">이번 달 — ${CUR_M.label} 축제 ${monthCnt(CUR_M)}개 보기 →</a></p>` : ''}
<p class="note">총 ${list.length}개 · 지역 버튼을 눌러 필터링하세요. 일정은 변동될 수 있으니 방문 전 공식 홈페이지를 확인하세요.</p>
<p style="margin:4px 0 10px;color:#4b5563;font-size:.95rem">${mm.label}에 <b>축제하는 곳</b>은 전국에 총 <b>${list.length}곳</b>${isPast ? '이었습니다. 지금 열리는 축제는 <a href="/' + CUR_M.key + '/">이번 달 축제</a>에서 보세요.' : '입니다. 아래 목록에서 지역별로 바로 확인할 수 있습니다.'}</p>
${/* 🏷 2026-09-14 — «누가 세었는지»를 본문에 적는다.
     AI 는 title·og:site_name·로고·푸터를 «문장»으로 읽지 않는다. 본문을 읽는다.
     실측: /2026-10/ 본문 40,303자에 「축제모아」가 1회(그나마 구매박스 문구)였다.
       /jangteo/ 55,459자에 1회 · /2026-09/ 20,933자에 1회.
       반면 travel-info.co.kr 은 본문 2,643자에 6회다 — 밀도로 우리를 크게 앞선다.
     그리고 그게 결과로 나타난다: Perplexity 가 «우리 이름»으로 부른 응답의 각주는
       전부 /about/·/editorial/(본문에 이름이 있는 페이지)였다. 주력 페이지는
       각주로는 달리는데 이름이 안 붙는다 — 「축제모아」 언급 102건 중 17건은 남의 사이트였다.
     ⛔ 억지로 이름만 반복하지 말 것. «우리만 셀 수 있는 숫자»에 이름을 붙이는 게 요점이다 —
        공공데이터를 그냥 나열하면 AI 는 원본(data.go.kr)을 인용한다. 가공한 쪽을 인용한다. */''}
<p style="margin:4px 0 12px;color:#4b5563;font-size:.95rem">축제모아는 한국관광공사·문화체육관광부 공공데이터에서 ${mm.label} 축제 <b>${list.length}개</b>를 모아 ${topSido.length ? `지역별로 세어 ${topSido.slice(0, 3).map(([r, c]) => `${esc(r)} ${c}개`).join(' · ')} 순으로` : '날짜순으로'} 정리했습니다${deep.length ? `. 그중 <b>${deep.length}개</b>는 요금·주차·운영시간까지 따로 확인해 상세 페이지를 만들었습니다` : ''}.</p>
<p style="margin:4px 0 12px"><button id="nearby-btn" class="nearby-btn">📍 내 주변 축제 보기</button></p>
${mm.key === '2026-09' ? `<p style="background:#fff7ed;border:1.5px solid #fdd8ae;border-radius:12px;padding:12px 16px;margin:0 0 14px"><a href="/blog/chuseok-2026-holiday-guide/" style="color:#9a5b1f;font-weight:800;text-decoration:none">🌕 2026년 추석 연휴(9/24~27) 가이드 보기 →</a> <span style="color:#7c6650;font-size:.9rem">연휴 축제·오일장 장날을 한 번에 정리했어요.</span></p>` : ''}
${regionFilter(list)}
${(() => {
  const CUT = 12;
  const cards = list.map(f => festCard(f, list.length > 40));
  if (cards.length <= CUT * 2) return '<div class="grid">' + cards.join('\n') + '</div>';
  return '<div class="grid">' + cards.slice(0, CUT).join('\n') + '</div>'
    + monthBuyBox(M)
    + '<div class="grid">' + cards.slice(CUT).join('\n') + '</div>';
})()}
${wkHtml}

${deep.length ? `<h2 class="sec">${mm.short}에 자세히 볼 축제 ${deep.length}곳</h2>
<p>아래 축제는 <b>개별 페이지</b>가 있습니다. 축제 소개뿐 아니라 그 동네가 이달 얼마나 붐비는지, 근처 맛집·카페의 영업시간, 걷기 좋은 길, 숙소, 그리고 축제를 중심으로 한 하루 코스까지 한 페이지에 정리해 두었습니다.</p>
${/* ⚠️ 2026-09-22 — 여기 `deep.slice(0, 40)` 이 있었다. 바로 위 소제목은 「자세히 볼 축제
     ${deep.length}곳」이라 «말해 놓고» 링크는 40개만 걸었다 — 10월은 138곳이라 쓰고 40개만
     걸려 98곳이 사이트 안에서 안 보였다. 11·12월처럼 40개 미만인 달은 전부 나왔으니
     40은 의도된 기준이 아니라 그냥 남은 상한이었다. 칩 하나가 ~200바이트라 전부 걸어도
     10월 796KB 대비 +2.5% 다. ⛔ 다시 자르지 말 것 — 자르려면 소제목 숫자도 같이 바꿔야 한다. */''}
<div class="frelm">${deep.map(f => {
  const gp = guidePostByTitle.get(f.title);
  // 유예 페이지(원천에서 빠진 뒤 얼어붙은 것)는 「자료 갱신 지연」을 밝힌다 — 현재 정보와 다를 수 있다.
  const sub = f._kept
    ? (f._ended ? `${esc(f.sido)} ${esc(f.sigungu || '')} · 종료` : '⏳ 자료 갱신 지연 · 일정 재확인')
    : `${esc(f.sido)} ${esc(f.sigungu || '')}`;
  return `<a href="/festival/${f.slug}/"${f._kept ? ' class="frelm-k"' : ''}>${esc(f.title)}<span>${sub}</span></a>`
    + (gp ? `<a href="/blog/${gp.slug}/" class="frelm-g">📖 ${esc(f.title)} 완벽 가이드<span>사전 정보·연계 코스</span></a>` : '');
}).join('')}</div>
<style>.frelm{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;margin:12px 0}
.frelm a{background:#fff;border:1.5px solid #dcefeb;border-radius:12px;padding:10px 13px;text-decoration:none;color:#374151;font-weight:700;font-size:.9rem;line-height:1.4}
.frelm a span{display:block;color:#9ca3af;font-weight:600;font-size:.82em;margin-top:2px}
.frelm a:hover{background:#e2f5f2}
.frelm a.frelm-k{background:#fafafa;border-color:#e5e7eb;color:#6b7280}
.frelm a.frelm-k:hover{background:#f3f4f6}
.frelm a.frelm-g{background:#fff7ed;border-color:#fdd8ae;color:#9a5b1f}
.frelm a.frelm-g:hover{background:#fef0dd}</style>` : ''}

<h2 class="sec">${mm.short} 축제, 어느 지역에 몰려 있나</h2>
<p>축제모아가 ${mm.label}에 열리는 ${list.length}개를 지역별로 세어 보면 ${topSido.map(([r, c]) => `<b>${esc(r)} ${c}개</b>`).join(' · ')} 순입니다. 축제 수가 많다고 다 붐비는 건 아닙니다. 실제로 사람이 얼마나 몰리는지는 아래 방문자 데이터가 더 정확합니다.</p>

${busyList.length ? `<h2 class="sec">${repM}월에 실제로 사람이 몰리는 동네</h2>
<p>한국관광공사 「한국관광 데이터랩」의 시·군·구 방문자 수를, 그 지역의 <b>평소 하루 평균</b>과 비교한 배수입니다. 절대 방문자 수가 아니라 '평소 대비'라서 작은 지역도 제철이 되면 위로 올라옵니다.</p>
<ul class="flistm">${busyList.map(r => `<li>🔥 <b>${esc(r.sido)} ${esc(r.name)}</b> — 평소의 <b>×${r.idx}</b></li>`).join('')}</ul>
${quietList.length ? `<p style="margin-top:10px">반대로, 방문 규모는 어느 정도 있으면서 ${repM}월 배수가 낮은 곳은 이렇습니다. 사람이 없다는 뜻이 아니라 <b>평소보다 덜 몰린다</b>는 뜻입니다.</p>
<ul class="flistm">${quietList.map(r => `<li>🤫 <b>${esc(r.sido)} ${esc(r.name)}</b> — 평소의 ×${r.idx}</li>`).join('')}</ul>` : ''}
<style>.flistm{list-style:none;padding:0;margin:10px 0}
.flistm li{background:#fff;border-radius:12px;padding:10px 14px;margin-bottom:7px;box-shadow:0 2px 8px rgba(31,41,55,.06);font-size:.92rem;color:#374151}
.flistm li b{color:#0a6c63}</style>
<p class="note">방문자 데이터는 약 한 달 늦게 공개돼, 계절을 맞추기 위해 <b>작년 같은 달</b> 실적을 씁니다. 이 배수는 축제장이 아니라 그 <b>시·군·구 전체</b>의 값입니다.</p>` : ''}

${lastYearHtml}
${perfHtml}

<h2 class="sec">${mm.short}에 같이 보면 좋은 것</h2>
<div class="frel2">
<a href="/hot/">🔥 요즘 사람 몰리는 동네</a>
${[9, 10, 11].includes(M) ? `<a href="/maple/">🍁 단풍 절정 시기·명소</a>` : ''}
${[11, 12, 1, 2].includes(M) ? `<a href="/winter/light/">✨ 겨울 빛축제·눈꽃축제 일정</a>` : ''}${[11, 12].includes(M) ? `<a href="/winter/christmas-market/">🎄 크리스마스 마켓·빌리지</a>` : ''}${[11, 12, 1].includes(M) ? `<a href="/winter/sunrise/">🌅 새해 해맞이·해넘이</a>` : ''}${[12, 1, 2].includes(M) ? `<a href="/winter/ice-fishing/">🎣 얼음낚시 축제(산천어·송어·빙어)</a>` : ''}${[12, 1, 2].includes(M) ? `<a href="/winter/daeboreum/">🌕 정월대보름 달 뜨는 시각·행사</a>` : ''}${[12, 1, 2].includes(M) ? `<a href="/winter/snow-mountain/">⛰️ 겨울 눈꽃·상고대 산행</a>` : ''}
${!isPast && fs.existsSync(path.join(ROOT, 'seoul', mm.key)) ? `<a href="/seoul/${mm.key}/">🏙 서울 ${mm.short} 축제·행사</a>` : ''}
<a href="/course/">🧭 조건 넣으면 코스가 나옵니다</a>
<a href="/jangteo/">🏮 그날 열리는 오일장</a>
<a href="/citytour/">🚌 차 없이 가는 시티투어</a>
<a href="/trip-cost/">🧮 여행비용 계산기</a>
</div>
<style>.frel2{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.frel2 a{background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;font-size:.88rem;padding:9px 15px;border-radius:999px;text-decoration:none}
.frel2 a:hover{background:#e2f5f2}</style>

<h2 class="sec">자주 묻는 것</h2>
${mFaq.map(q => `<p><b>${esc(q[0])}</b><br>${q[1]}</p>`).join('')}

<h2 class="sec">다른 달 축제 보기</h2>
${monthNavHtml}
<p class="note" style="margin-top:16px">데이터 출처: 한국관광공사 TourAPI(축제 정보) · 한국관광공사 「한국관광 데이터랩」(시·군·구 방문자 수).</p>
</div></main>`;
  const mFaqLd = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: mFaq.map(q => ({ '@type': 'Question', name: q[0], acceptedAnswer: { '@type': 'Answer', text: String(q[1]).replace(/<[^>]+>/g, '') } })) })}</script>`;
  // ⚠️ 2026-08-10: 월별 6페이지에 구매박스가 아예 없었다. "8월에 어디 갈까"를 보러 온 사람이라
  //    준비물 구매의도가 오히려 높은 자리다. 그 달 날씨에 맞는 것을 붙인다.
  writePage(mm.key, layout(title, desc, `/${mm.key}/`,
    content,   // 상품은 위 카드 12장 뒤로 옮겼다(본문 끝 99% 지점이라 아무도 못 봤다)
    { jsonld: eventsJsonLd(list) + mFaqLd }));
});

// ---------- 오일장 페이지 ----------
// ⚠️ 2026-08-18 전체 점검: 손으로 관리하던 markets.json 이 27곳뿐이었고 좌표가 0건이었다.
//    서울·부산·대구·광주·대전·세종·전북이 아예 없는데 제목은 「전국」이었다.
//    → fetch-markets.js 로 TourAPI 전통시장 143곳(전부 좌표 있음)을 받아 합친다.
//    손큐레이션 27곳은 «대표 품목·특징» 서술이 좋으므로 이름이 겹치면 그쪽을 살린다.
//    ⚠️ 장날을 못 뽑은 곳은 daysNum 을 비운 채 두고 **표에 넣지 않는다** —
//       표의 JS가 빈 배열을 「상설」로 표시하기 때문에, 모르는 것을 안다고 말하게 된다.
const marketsAll = (() => {
  let api = [];
  try { api = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/markets_api.json'), 'utf8')); } catch (e) { }
  const key = s => String(s).replace(/[\s()（）]/g, '').replace(/\d+[일]?[,·ㆍ]\d+일?/g, '')
    .replace(/5일장|오일장|민속시장|전통시장|공설시장|중앙시장|시장|장$/g, '');
  // 이름에 붙은 「(1, 6일)」「(3일,8일)」은 장날 칸과 중복이라 표시용 이름에서 뗀다
  const tidy = s => String(s).replace(/\s*[（(]\s*\d{1,2}\s*일?\s*[,·ㆍ、\s]+\s*\d{1,2}\s*일?\s*[)）]/g, '').trim();
  // ⚠️ 「경기 안성장」과 「안성장」, 「용인 백암장」과 「백암장」이 따로 잡혔다.
  //    앞에 붙은 지역 접두어를 뗀 이름으로도 한 번 더 맞춰 본다.
  const drop1 = s => { const t = String(s).trim().split(/\s+/); return t.length > 1 ? t.slice(1).join(' ') : ''; };
  const byKey = new Map(), alias = new Map();
  const reg = (k, v) => { if (k && !byKey.has(k)) byKey.set(k, v); };
  const firstSent = s => { const t = String(s || '').trim(); const m = t.match(/^[\s\S]{20,160}?다\.(\s|$)/); return (m ? m[0] : t.slice(0, 120)).trim(); };

  // ---------- ① 행정안전부 전국전통시장표준데이터 (2026-09-01 신설) ----------
  // 이게 바닥을 깐다. TourAPI(143곳)보다 3배 많고, 무엇보다 **장날 끝자리가 데이터로 온다**
  // (`mrktEstblCycle` = 「2일+7일」). 점포수·취급품목·개설연도·주차/화장실까지 있어
  // 「이름만 나열」이던 시·도 페이지가 실제로 읽을 게 있는 페이지가 된다.
  // ⚠️ 상설장 982곳은 수집기가 이미 빼고 준다 — 오일장 페이지에 매일 여는 시장을 섞지 않는다.
  let std = [];
  try { std = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/markets_std.json'), 'utf8')); } catch (e) { }
  std.forEach(m => {
    const k1 = key(m.name), k2 = key(drop1(m.name));
    reg(k1, {
      name: tidy(m.name), region: m.sido, city: m.city, days: m.days, daysNum: m.daysNum || [],
      famous: m.sale || '',
      // 표준데이터엔 «설명 문장»이 없다. 대신 있는 사실로 한 줄을 만든다 —
      // 빈 칸을 두면 표가 허전하고, 지어내면 정확하지 않다. 사실만 이어 붙인다.
      desc: [m.since ? `${m.since}년 개설` : '', m.stores ? `점포 ${m.stores}곳` : '',
      m.park ? '주차 가능' : '', m.toilet ? '화장실 있음' : ''].filter(Boolean).join(' · '),
      ov: '', open: '', rest: '',
      park: m.park ? '있음' : '', tel: m.tel || '', fair: '', addr: m.addr || '', img: '',
      x: m.x, y: m.y, stores: m.stores || 0, since: m.since || '', toilet: !!m.toilet, src: 'std'
    });
    if (k2 && k2 !== k1 && !alias.has(k2)) alias.set(k2, k1);
  });

  // ---------- ② 한국관광공사 TourAPI ----------
  // 표준데이터에 없는 «개요·영업시간·휴무·사진»을 얹는다. 덮어쓰지 않고 **빈 칸만 채운다.**
  api.forEach(m => {
    const k1 = key(m.name), k2 = key(drop1(m.name));
    const hit = [k1, alias.get(k1), k2, alias.get(k2)].find(k => k && byKey.has(k));
    if (hit) {
      const a = byKey.get(hit);
      byKey.set(hit, Object.assign({}, a, {
        famous: a.famous || m.sale || '',
        desc: a.desc || firstSent(m.ov).slice(0, 120),
        ov: a.ov || m.ov || '', open: a.open || m.open || '', rest: a.rest || m.rest || '',
        park: a.park || m.park || '', tel: a.tel || m.tel || '', fair: a.fair || m.fair || '',
        addr: a.addr || m.addr || '', img: a.img || m.img || '',
        x: a.x || m.x, y: a.y || m.y,
        daysNum: (a.daysNum && a.daysNum.length) ? a.daysNum : (m.daysNum || []),
        days: (a.daysNum && a.daysNum.length) ? a.days : m.days,
        src: a.src + '+api'
      }));
      return;
    }
    reg(k1, {
      name: tidy(m.name), region: m.sido, city: m.city, days: m.days, daysNum: m.daysNum || [],
      // ⭐ detailIntro2 의 saleitem = 공공데이터가 적어 둔 «판매 품목». 143곳 중 139곳에 있다.
      famous: m.sale || '', desc: firstSent(m.ov).slice(0, 120),
      ov: m.ov || '', open: m.open || '', rest: m.rest || '', park: m.park || '', tel: m.tel || '',
      fair: m.fair || '', addr: m.addr || '', img: m.img || '', x: m.x, y: m.y, src: 'api'
    });
    if (k2 && k2 !== k1 && !alias.has(k2)) alias.set(k2, k1);
  });
  markets.forEach(o => {                       // 손큐레이션이 이긴다(설명·대표품목이 훨씬 낫다)
    const k1 = key(o.name), k2 = key(drop1(o.name));
    const hit = [k1, alias.get(k1), k2, alias.get(k2)].find(k => k && byKey.has(k)) || k1;
    const a = byKey.get(hit) || {};
    byKey.set(hit, Object.assign({}, a, {
      name: o.name, region: o.region, city: o.city, days: o.days, daysNum: o.daysNum || [],
      famous: o.famous || a.famous || '', desc: o.desc || a.desc || '', src: 'hand',
      // 2026-10-02: 손큐레이션에만 있는 장(포천 신읍5일장)은 주소를 여기서만 받는다. 없으면 기존 값 유지.
      ...(o.addr ? { addr: o.addr } : {})
    }));
  });
  return [...byKey.values()];
})();
const marketsDay = marketsAll.filter(m => (m.daysNum || []).length);   // 장날 아는 곳
const marketsNoDay = marketsAll.filter(m => !(m.daysNum || []).length); // 장날 미확인
// 📍 2026-11-24 — «내 근처에서 열리는 장»(거리순). 왜·어떻게는 jangteo-near.js 맨 위.
const JT_NEAR = require('./jangteo-near.js');
const JT_NEAR_SIDOS = [...new Set(marketsDay.filter(m => parseFloat(m.x) && parseFloat(m.y)).map(m => m.region).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
console.log(`✓ 오일장 — 합계 ${marketsAll.length}곳 · 장날 확인 ${marketsDay.length} · 미확인 ${marketsNoDay.length}`
  + ` (출처: 손 ${marketsAll.filter(m => String(m.src).includes('hand')).length}`
  + ` · 표준데이터 ${marketsAll.filter(m => String(m.src).includes('std')).length}`
  + ` · TourAPI만 ${marketsAll.filter(m => m.src === 'api').length})`);

// ⚠️ 2026-08-22: "오늘 서는 오일장"을 홈 히어로·/jangteo/ 페이지 두 곳에서 각자 계산하면 숫자가
//    어긋날 수 있다 — 특히 daysNum엔 10일장이 literal 10으로 들어있어(0이 아니다) 한쪽만 %10으로
//    정규화하면 10·20·30일에 틀린다. 여기서 한 번만 계산해 두 곳이 같은 배열을 공유한다.
const TODAY_LAST_DIGIT = (() => { const d = new Date(+TODAY.slice(0, 4), +TODAY.slice(5, 7) - 1, +TODAY.slice(8, 10)); return d.getDate() % 10; })();
const marketsOpenToday = marketsDay.filter(m => (m.daysNum || []).some(d => (d % 10) === TODAY_LAST_DIGIT));

// 🎨 2026-09-11 (2판) — 오늘 서는 오일장 카드를 «시·도 17개 각각» 다른 색으로.
//
// 1판에서 6권역으로 묶었더니 장남 님이 바로 잡아냈다 — 「경북 경남이 같은 색상이네」.
// 맞는 지적이다. 카드에 적힌 건 «권역»이 아니라 «시·도»인데 색이 시·도를 따라가지 않으면
// 색과 글자가 서로 다른 말을 한다.
//
// ⚠️ 17색을 아무렇게나 돌리면 이웃한 시·도끼리 비슷해져서 1판과 같은 불평이 다시 나온다.
//    목록은 «시·도 가나다순»으로 정렬된다 — 그래서 색도 가나다순으로 «돌리면» 안 된다
//    (인접 색상이 21°씩만 떨어져 구별이 안 된다).
//    대신 색상환을 (360×7/17)=148.24° 씩 건너뛰며 배정한다. 이 한 값이 두 가지를 동시에 준다:
//      · 17개 색이 정확히 21.18° 간격으로 «고르게» 퍼진다(17개로 가능한 최대 간격)
//      · 그런데 «목록에서 이웃한» 시·도끼리는 148.24° 로 벌어진다 — 붙어 있는 것끼리는 확 다르다
//    실측(`node _jt_contrast.js`): 이웃 최소 148.2° · 전체 최소 21.2°(경북↔충남, 목록상 12칸 거리).
// ⚠️ 7 대신 다른 수를 쓰려면 17과 서로소여야 한다(1,2,…,16 전부 가능). 7이 이웃 간격이 가장 넓다.
//    ⛔ HUE_STEP 에 «17의 배수와 무관한» 임의의 각(211 같은)을 넣지 말 것 — 1판이 그랬고,
//       그때 전체 최소 간격이 12° 까지 좁아졌다(강원 빨강 ↔ 전남 주홍).
// ⚠️ 색을 손보려면 HUE_STEP 만 바꿀 것. 개별 색을 손으로 고치면 이웃 간 거리가 깨진다.
// ⚠️ 배경은 옅게(L 96%), 글자는 진하게 — 17개 전부 대비 4.5:1 이상인지 빌드가 «직접 계산»해서
//    모자라면 글자를 더 어둡게 내린다. `node _jt_contrast.js` 로 전수 확인할 수 있다.
// ⚠️ m.region 은 '강원'처럼 두 글자로 들어오지만 '강원도'가 섞여도 깨지지 않게 앞 두 글자로 본다.
// ⚠️ 모르는 값은 회색으로 떨어진다 — 색이 «없는» 카드가 생기지 않게.
const JT_SIDO = ['강원', '경기', '경남', '경북', '광주', '대구', '대전', '부산', '서울',
  '세종', '울산', '인천', '전남', '전북', '제주', '충남', '충북'];
const JT_SLUG = {
  강원: 'gangwon', 경기: 'gyeonggi', 경남: 'gyeongnam', 경북: 'gyeongbuk', 광주: 'gwangju',
  대구: 'daegu', 대전: 'daejeon', 부산: 'busan', 서울: 'seoul', 세종: 'sejong', 울산: 'ulsan',
  인천: 'incheon', 전남: 'jeonnam', 전북: 'jeonbuk', 제주: 'jeju', 충남: 'chungnam', 충북: 'chungbuk'
};
const HUE_STEP = 360 * 7 / 17;
function hsl2rgb(h, s, l) {                      // h 0~360, s·l 0~1 → [r,g,b] 0~255
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const t = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
    : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return t.map(v => Math.round((v + m) * 255));
}
const hex = rgb => '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');
// WCAG 상대휘도 — 「대비 4.5:1」을 눈대중이 아니라 숫자로 지키기 위해 넣었다
function lum(rgb) {
  const a = rgb.map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
}
const contrast = (f, b) => { const A = lum(f) + 0.05, B = lum(b) + 0.05; return A > B ? A / B : B / A; };
const JT_COLORS = JT_SIDO.map((name, i) => {
  const h = (i * HUE_STEP) % 360;
  const bg = hsl2rgb(h, 0.85, 0.96);
  const line = hsl2rgb(h, 0.62, 0.80);
  let l = 0.32, fg = hsl2rgb(h, 0.78, l);
  while (contrast(fg, bg) < 4.5 && l > 0.10) { l -= 0.02; fg = hsl2rgb(h, 0.78, l); }  // 모자라면 더 어둡게
  return { name, slug: JT_SLUG[name], h, bg: hex(bg), line: hex(line), fg: hex(fg), ratio: contrast(fg, bg) };
});
const JT_COLOR_OF = (() => { const o = {}; JT_COLORS.forEach(c => { o[c.name] = c; }); return o; })();
const jtZone = r => (JT_COLOR_OF[String(r || '').slice(0, 2)] || {}).slug || 'etc';

// ⚠️ 2026-09-11 — 「오늘 서는 오일장」 목록을 시·도로 «다시» 묶는다.
//    색을 입히고 라이브를 열어 보고서야 드러났다(`node _jt_order.js`): 78장 중 앞 66장은
//    시·도 가나다순인데 **뒤 12장이 따로 붙어 있었다** — 시·도가 바뀌는 지점이 11번이어야
//    정상인데 19번이었다. 표준데이터와 손수집이 이어붙은 자리다.
//    읽는 사람에겐 「경기가 왜 또 나와?」로 보이고, 색으로도 같은 색 덩어리가 두 군데 생긴다.
//    ⚠️ 시·도 «안»의 순서는 건드리지 않는다(안정 정렬) — 기존 배열 의도를 깨지 않기 위해서다.
//    ⚠️ 원본 marketsOpenToday 를 «제자리에서 정렬하지 않는다». 홈 히어로가 같은 배열에서
//       `.slice(0, 6)` 으로 지도 점을 고르고 시장 칩을 만든다 — 제자리 정렬하면 홈 지도에
//       강원·경기만 몰려 찍힌다. 그래서 복사본을 만들어 이 그리드에서만 쓴다.
const marketsTodayBySido = marketsOpenToday.slice().sort((a, b) => {
  const ia = JT_SIDO.indexOf(String(a.region || '').slice(0, 2));
  const ib = JT_SIDO.indexOf(String(b.region || '').slice(0, 2));
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
});
const JT_SIDO_CSS = JT_COLORS
  .map(c => `.z-${c.slug}{--jtb:${c.bg};--jtl:${c.line};--jta:${c.fg}}`).join('\n')
  + '\n.z-etc{--jtb:#f3f4f6;--jtl:#e5e7eb;--jta:#374151}';
console.log('✓ 오일장 시·도 색 17개 — 최소 대비 '
  + JT_COLORS.reduce((m, c) => Math.min(m, c.ratio), 99).toFixed(2) + ':1');
// 범례는 «오늘 장이 서는» 시·도만 싣는다. 17개를 늘 깔면 오늘 해당 없는 색까지 읽게 만든다.
//   개수를 같이 적어 「경북이 제일 많구나」가 한눈에 보이게 한다.
const JT_SIDO_LEGEND = (() => {
  const cnt = {};
  marketsOpenToday.forEach(m => { const k = String(m.region || '').slice(0, 2); cnt[k] = (cnt[k] || 0) + 1; });
  return JT_COLORS.filter(c => cnt[c.name])
    .map(c => `<span><i style="background:${c.bg};border:1.5px solid ${c.line}"></i>`
      + `<b style="color:${c.fg}">${c.name}</b> ${cnt[c.name]}</span>`).join('');
})();

// 🌤 «다음 장날»이 언제인지 → 그날 날씨를 붙이기 위해. 오늘 서면 오늘이다.
//    ⚠️ daysNum 의 10 은 끝자리 0을 뜻한다(literal 10). 반드시 %10 으로 맞춰 비교한다 — 위 주석의 그 함정.
function nextJangYmd(daysNum) {
  const set = new Set((daysNum || []).map(d => d % 10));
  if (!set.size) return '';
  const base = new Date(+TODAY.slice(0, 4), +TODAY.slice(5, 7) - 1, +TODAY.slice(8, 10));
  for (let i = 0; i < 12; i++) {            // 예보 창(12일)을 넘어가면 어차피 붙일 게 없다
    const d = new Date(base.getTime() + i * 86400000);
    if (set.has(d.getDate() % 10)) {
      return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    }
  }
  return '';
}

fs.writeFileSync(path.join(ROOT, 'market-fav.json'), JSON.stringify(marketsDay.map(m => ({ n: m.name, r: m.region, c: m.city, d: m.days, dn: m.daysNum }))));
console.log(`✓ market-fav.json 생성 — 찜하기 가능한 오일장 ${marketsDay.length}곳`);

// ⚠️ 2026-09-01: 표준데이터를 합치며 오일장이 149 → 469곳이 됐다. 그런데 행마다 외부 링크
//    2개(맛집·지도)를 HTML로 박으니 허브가 **493KB**가 됐다. 네이버 유입의 99%가 모바일이다.
//    링크는 검색엔진에 아무 값이 없는 외부 링크이므로 **JS가 클릭 순간에 만든다**(행당 약 250바이트 절약).
//    이름·지역·장날·품목·설명은 그대로 HTML에 남긴다 — 그건 색인돼야 하는 내용이다.
const marketRows = marketsDay.map(m =>
  `<tr data-days="${m.daysNum.join(',')}" data-n="${esc(m.name)}"><td><button class="fav fav-mini" type="button" data-name="${esc(m.name)}" aria-label="찜하기">♡</button><strong>${esc(m.name)}</strong></td><td class="nextday"></td><td>${esc(m.region)} ${esc(m.city)}</td><td>${esc(m.days)}</td><td>${esc(m.famous)}</td><td>${esc(m.desc)}</td><td class="jt-links"><button type="button" class="jt-go" data-k="f">🍴 맛집</button><button type="button" class="jt-go" data-k="m">🗺️ 지도</button></td></tr>`
).join('\n');
const JT_LINK_JS = `<script>
(function(){
  document.addEventListener('click',function(e){
    var b=e.target.closest('.jt-go'); if(!b) return;
    var tr=b.closest('tr'); if(!tr) return;
    var n=tr.getAttribute('data-n')||'';
    var u=b.getAttribute('data-k')==='m'
      ? 'https://map.naver.com/p/search/'+encodeURIComponent(n)
      : 'https://search.naver.com/search.naver?query='+encodeURIComponent(n+' 맛집');
    window.open(u,'_blank','noopener');
  });
})();
</script>`;

// ---------- 🏮 오일장 FAQ — "오늘 장날"·"장날" 검색과 AI 답변엔진이 그대로 인용할 문장 ----------
const JANGTEO_FAQ = [
  [`오늘 장날인 곳은 어디인가요?`, `오늘(${TODAY.slice(5, 7).replace(/^0/, '')}월 ${TODAY.slice(8, 10).replace(/^0/, '')}일) 기준 전국에서 열리는 오일장은 ${marketsOpenToday.length}곳입니다. 이 페이지 위의 "오늘 서는 오일장" 목록에서 바로 확인할 수 있고, 다른 날짜를 보고 싶으면 날짜 선택 칸에 넣으면 자동으로 계산됩니다.`],
  [`장날은 어떻게 계산하나요?`, `오일장(5일장)은 날짜 끝자리가 같은 날에 서는 시장입니다. 예를 들어 2·7일장이면 2, 7, 12, 17, 22, 27일에 열립니다. 상설시장은 매일 열려 별도로 표시했습니다.`]
];
const JANGTEO_FAQ_LD = `<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'FAQPage',mainEntity:JANGTEO_FAQ.map(q=>({'@type':'Question',name:q[0],acceptedAnswer:{'@type':'Answer',text:q[1]}}))})}</script>`;
// ---------- 🌕 추석 연휴 장날 안내 (연휴 2주 전부터 연휴 끝까지만 뜬다) ----------
// 2026-09-20: 서치콘솔에 「26년 추석」 393노출·9.4위·0클릭, 「9월 추석」 143노출 — 이 검색은 연휴 직전 2주가 전부다.
//   날짜는 data/holidays.json 에서 읽는다(해마다 손으로 안 고치려고). 연휴 뒤 토·일은 사람이 계속 움직이니 같이 싣는다.
// ⚠️ 정직성 규칙 — 외국어 chuseok.js 와 똑같이 간다:
//    「장날 규칙상 그 날이 장날」이라는 뜻일 뿐, 실제로 선다는 보장이 아니다. 명절 당일은 쉬는 장이 많다.
//    그 문장을 숨기지 말고 블록 안에 그대로 쓴다.
const WD_KO = ['일', '월', '화', '수', '목', '금', '토'];
const ENDDAY_SLUG_OF = d => ({ 1: '1-6', 6: '1-6', 2: '2-7', 7: '2-7', 3: '3-8', 8: '3-8', 4: '4-9', 9: '4-9', 5: '5-10', 0: '5-10' })[d % 10];
const chuseokBox = (pair, list) => {
  // ⚠️ holidays.json 에는 내년 추석도 들어 있다(2026-09-24~26 과 2027-09-14~16).
  //    이름만 걸러 쓰면 「9월 24일~16일」 같은 엉터리 범위가 나온다 — 실제로 한 번 그렇게 나왔다.
  //    오늘 이후로 가장 가까운 «연속된 한 덩어리»만 쓴다.
  const D = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const future = holidays.filter(h => h.name === '추석').map(h => h.date).sort()
    .filter(s => D(s) >= new Date(D(TODAY).getTime() - 86400000));
  const dates = [];
  for (const s of future) {
    if (!dates.length || D(s) - D(dates[dates.length - 1]) <= 86400000 * 1.5) dates.push(s); else break;
  }
  if (!dates.length) return '';
  const fmt = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const all = dates.slice();
  for (let i = 0; i < 2; i++) {                      // 연휴 다음 날이 토·일이면 이어 붙인다
    const nx = new Date(D(all[all.length - 1]).getTime() + 86400000);
    if (nx.getDay() === 0 || nx.getDay() === 6) all.push(fmt(nx)); else break;
  }
  const first = D(all[0]), last = D(all[all.length - 1]), today = D(TODAY);
  if (today < new Date(first.getTime() - 14 * 86400000) || today > last) return '';
  const scope = list ? list.filter(m => (m.daysNum || []).length)
    : pair ? marketsDay.filter(m => (m.daysNum || []).some(d => d % 10 === pair[0] % 10 || d % 10 === pair[1] % 10))
    : marketsDay;
  const rows = all.map(s => {
    const d = D(s), digit = d.getDate() % 10;
    const open = scope.filter(m => (m.daysNum || []).some(x => x % 10 === digit));
    const slug = ENDDAY_SLUG_OF(digit);
    const has = fs.existsSync(path.join(ROOT, 'jangteo', slug));
    const names = open.slice(0, 5).map(m => esc(m.name)).join(' · ');
    return `<tr${s === dates[1] ? ' style="background:#fff7ed"' : ''}><td style="white-space:nowrap"><b>${d.getMonth() + 1}월 ${d.getDate()}일</b> (${WD_KO[d.getDay()]})${s === dates[1] ? ' <span style="color:#b45309;font-weight:800">추석</span>' : ''}</td>`
      + `<td style="white-space:nowrap">끝자리 ${digit === 0 ? '0' : digit} ${has ? `<a href="/jangteo/${slug}/" style="color:#0a6c63;font-weight:700">${slug.replace('-', '·')}일장</a>` : `${slug.replace('-', '·')}일장`}</td>`
      + `<td>${open.length ? `<b>${open.length}곳</b>${names ? ` <span style="color:#6b7280">${names}${open.length > 5 ? ' 외' : ''}</span>` : ''}`
        : `<span style="color:#9ca3af">${pair || list ? '이 날은 안 섭니다' : '없음'}</span>`}</td></tr>`;
  }).join('');
  const eve = D(all[0]); eve.setDate(eve.getDate() - 1);
  return `<section id="chuseok" style="background:#fffaf2;border:1.5px solid #fde3c4;border-radius:14px;padding:15px 17px;margin:14px 0 18px">
<h2 style="font-size:1.12rem;font-weight:900;margin:0 0 6px;color:#9a3412">🌕 추석 연휴에 서는 장 — ${first.getMonth() + 1}월 ${first.getDate()}일~${last.getDate()}일</h2>
<p style="margin:0 0 10px;color:#7c2d12;font-size:.95rem;line-height:1.75">${dates[1] ? `추석 당일은 <b>${D(dates[1]).getMonth() + 1}월 ${D(dates[1]).getDate()}일(${WD_KO[D(dates[1]).getDay()]})</b>입니다. ` : ''}연휴 날짜별로 <b>장날 끝자리가 맞는 시장</b>을 세어 정리했습니다.${list ? ' (이 지역 장만 셌습니다.)' : pair ? ' (이 끝자리 장만 셌습니다.)' : ''}</p>
<div class="jt-scroll"><table style="width:100%;border-collapse:collapse;font-size:.93rem">
<thead><tr style="background:#fff3e2;color:#7c2d12"><th style="text-align:left;padding:7px 9px">날짜</th><th style="text-align:left;padding:7px 9px">장날</th><th style="text-align:left;padding:7px 9px">장 서는 곳</th></tr></thead>
<tbody>${rows}</tbody></table></div>
<p style="margin:10px 0 0;color:#7c2d12;font-size:.9rem;line-height:1.75"><b>대목장은 연휴 직전 장날입니다.</b> ${eve.getMonth() + 1}월 ${eve.getDate()}일(${WD_KO[eve.getDay()]})까지 서는 장이 명절 물건 때문에 평소보다 크게 섭니다.<br>
<b>주의 —</b> 위 숫자는 <b>장날 규칙상 그 날이 장날</b>이라는 뜻입니다. 실제로 선다는 보장이 아닙니다. <b>추석 당일에는 쉬는 장이 많고</b>, 연휴 내내 건너뛰는 시장도 있습니다. 먼 길이면 시장이나 시·군청에 전화로 확인하고 출발하세요.</p>
</section>`;
};

// 🗓 2026-11-24 — 허브 아래쪽 «추석 연휴엔 오일장이 더 붐빕니다»가 날짜가 박힌 채 11월에도 그대로 나오고 있었다.
//    명절(추석·설날) 30일 전부터 연휴 끝날까지만 띄운다. 날짜는 holidays.json 에서 읽는다 — 손으로 적지 않는다.
const JT_HOLIDAY_NOTE = (() => {
  const D = x => new Date(+x.slice(0, 4), +x.slice(5, 7) - 1, +x.slice(8, 10)), t = D(TODAY);
  for (const nm of ['추석', '설날']) {
    const ds = holidays.filter(h => h.name === nm && D(h.date) >= t).map(h => h.date).sort();
    const run = []; for (const x of ds) { if (!run.length || D(x) - D(run[run.length - 1]) <= 86400000 * 1.5) run.push(x); else break; }
    if (!run.length) continue;
    const first = D(run[0]), last = D(run[run.length - 1]);
    if (t < new Date(first.getTime() - 30 * 86400000) || t > last) continue;
    const label = nm === '설날' ? '설' : '추석';
    return `<h2 class="sec">${nm === '설날' ? '🧧' : '🌕'} ${label} 연휴엔 오일장이 더 붐빕니다</h2>
<p style="background:#fff7ed;border:1.5px solid #fdd8ae;border-radius:12px;padding:14px 16px;color:#374151;font-size:.95rem;line-height:1.8">${first.getFullYear()}년 ${label} 연휴는 ${first.getMonth() + 1}월 ${first.getDate()}일(${WD_KO[first.getDay()]})부터 ${last.getMonth() + 1}월 ${last.getDate()}일(${WD_KO[last.getDay()]})까지입니다. 차례상 재료를 오일장에서 준비하는 경우가 많아 연휴 직전 장날은 평소보다 붐빕니다. 명절 당일에는 쉬는 장이 많으니 먼 길이면 시장이나 시·군청에 전화로 확인하고 출발하세요.</p>`;
  }
  return '';
})();
const jangteoContent = `<main><div class="wrap">
<div style="border-radius:12px;overflow:hidden;margin-bottom:16px"><img src="/img/jangteo.webp" alt="전통 오일장 풍경" style="width:100%;max-height:220px;object-fit:cover;display:block"></div>
<h1 style="font-size:1.5rem;margin-bottom:6px">전국 유명 오일장(5일장) 날짜 총정리</h1>
${/* 🏷 2026-09-14 — 자기 지칭 문장. 위 월별 페이지 주석과 같은 이유다(본문 55,459자에 1회였다).
      ⛔ 이름만 반복하지 말 것. «우리만 셀 수 있는 숫자»에 이름을 붙인다. */''}
<p style="margin:4px 0 12px;color:#4b5563;font-size:.95rem">축제모아는 한국관광공사 전통시장 정보와 행정안전부 전국전통시장표준데이터에서 <b>${marketsDay.length}곳</b>의 장날을 확인해 끝자리별로 정리했습니다. 장날이 적혀 있지 않은 시장은 <b>추측해서 넣지 않았습니다</b>.</p>
${JT_NEAR.block({ place: 'hub', sidos: JT_NEAR_SIDOS, esc })}
${chuseokBox()}
<style>
.datepick{background:#fff;border-radius:14px;padding:14px 16px;box-shadow:0 2px 10px rgba(31,41,55,.06);margin:12px 0 16px;display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.datepick label{font-weight:700;color:#374151;font-size:.95rem}
.datepick input[type=date]{padding:8px 10px;border:1.5px solid #dcefeb;border-radius:10px;font-family:inherit;font-size:.95rem;background:#f4faf8;color:#374151}
#date-reset{border:1.5px solid #a9e5dd;background:#fff;color:#0c7d72;border-radius:10px;padding:8px 14px;font-weight:700;cursor:pointer;font-family:inherit}
#date-summary{font-weight:800;color:#0a6c63;font-size:.95rem}
.ndbadge{display:inline-block;padding:5px 13px;border-radius:20px;font-size:.85rem;font-weight:800;white-space:nowrap;letter-spacing:-.01em}
.nd0{background:#15803d;color:#fff}.nd1{background:#0d9488;color:#fff}.nd2{background:#2563eb;color:#fff}.nd3{background:#b45309;color:#fff}.nd4{background:#64748b;color:#fff}.nd-js{background:#7c3aed;color:#fff}
tr.open-on td{background:#e5f6e8}
.jt-links a{display:inline-block;margin-right:8px;color:#0c7d72;font-weight:700;font-size:.85rem;white-space:nowrap}
.jt-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
.jt-today-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px;margin:12px 0 22px}
.nextup{background:#f4faf8;border:1.5px solid #dcefeb;border-radius:14px;padding:14px 16px;margin:16px 0 22px}
.nextup-t{font-size:.86rem;font-weight:800;color:#0a6c63;margin-bottom:8px}
.nextup-row{display:flex;flex-wrap:wrap;gap:7px}
.nextup-row a{display:inline-block;background:#fff;border:1.5px solid #cfe9e3;color:#0a6c63;font-weight:800;font-size:.92rem;padding:9px 14px;border-radius:999px;text-decoration:none}
.nextup-row a b{color:#0f9d8f}
.nextup-row a.hot{background:#0f9d8f;border-color:#0f9d8f;color:#fff}
/* 🎨 오일장 카드 색 — 시·도 17개가 각각 다르다. 색은 JT_COLORS 가 «계산»해서 넣는다
      (build.js 의 JT_SIDO 주석 참고). 여기에 색을 손으로 적지 말 것. */
.jt-today-card{background:var(--jtb,#eafbef);border:1.5px solid var(--jtl,#b9ecc4);border-radius:14px;padding:14px 15px}
.jt-today-card b{display:block;font-size:1rem;font-weight:800;color:var(--jta,#15803d);margin-bottom:3px}
.jt-today-card span{display:block;font-size:.85rem;color:#374151}
.jt-today-card .jt-rg{font-style:normal;font-weight:800;color:var(--jta,#15803d)}
.jt-today-card .fam{color:#6b7280;font-size:.8rem;margin-top:2px}
.jt-today-card .jt-links{margin-top:8px}
.jt-today-card .jt-links a{display:inline-block;font-size:.8rem;margin-right:10px;color:#0c7d72;font-weight:700}
${JT_SIDO_CSS}
.jt-zone{display:flex;flex-wrap:wrap;gap:6px 10px;margin:10px 0 0}
.jt-zone span{display:inline-flex;align-items:center;gap:5px;font-size:.82rem;font-weight:600;color:#6b7280}
.jt-zone b{font-weight:800}
.jt-zone i{width:11px;height:11px;border-radius:3px;display:inline-block;flex:none}
</style>
<p class="note">오일장은 날짜 끝자리 기준으로 열립니다. 예: 4·9일장 → 4, 9, 14, 19, 24, 29일. <strong>가까운 장날 순으로 자동 정렬</strong>되고, 그 날 열리는 장은 초록색으로 표시됩니다.</p>
<h2 class="sec">오일장이란? (오일장 뜻)</h2>
<p style="color:#374151;font-size:.95rem;line-height:1.8"><b>오일장(五日場)</b>은 매일 여는 상설시장과 달리 <b>5일에 한 번, 날짜 끝자리가 같은 날에만 서는 시장</b>을 말합니다. 예를 들어 "2·7일장"이면 2, 7, 12, 17, 22, 27일에 열립니다. <b>5일장</b>도 같은 뜻입니다.</p>
<p style="color:#374151;font-size:.95rem;line-height:1.8">왜 5일 간격일까요? 조선시대부터 이어진 방식으로, 상인들이 하루는 이 고을, 다음날은 옆 고을을 도는 식으로 5개 안팎의 장을 돌아가며 장사할 수 있게 정해진 주기입니다. 지금도 <b>모란민속5일장(성남)·정선아리랑시장(2·7일)·봉평장(2·7일)</b> 같은 전국 유명 5일장들이 이 방식대로 열립니다.</p>
<p style="color:#374151;font-size:.95rem;line-height:1.8">날짜만 알면 되니, 아래 표에 <b>가려는 날짜</b>를 넣어보세요 — 그 날 열리는 장이 자동으로 초록색으로 표시됩니다.</p>
<h2 class="sec" id="jt-today">🏮 오늘(${TODAY.slice(5, 7).replace(/^0/, '')}월 ${TODAY.slice(8, 10).replace(/^0/, '')}일) 서는 오일장 <span style="color:#9ca3af;font-weight:600">${marketsOpenToday.length}곳</span></h2>
${marketsOpenToday.length ? `<div class="jt-zone">${JT_SIDO_LEGEND}</div>
<div class="jt-today-grid">${marketsTodayBySido.map(m => `<div class="jt-today-card z-${jtZone(m.region)}"><b>${esc(m.name)}</b><span><i class="jt-rg">${esc(m.region)}</i> ${esc(m.city)}</span>${m.famous ? `<span class="fam">${esc(m.famous)}</span>` : ''}<div class="jt-links"><a href="https://search.naver.com/search.naver?query=${encodeURIComponent(m.name + ' 맛집')}" target="_blank" rel="noopener">🍴 맛집</a><a href="https://map.naver.com/p/search/${encodeURIComponent(m.name)}" target="_blank" rel="noopener">🗺️ 지도</a></div></div>`).join('')}</div>`
    : `<p class="note">오늘은 장날인 곳이 없어요. 아래에서 날짜를 넣어 다른 날을 확인해보세요.</p>`}
<div class="datepick">
<label>📅 가려는 날짜: <input type="date" id="visit-date"></label>
<button id="date-reset" type="button">오늘로</button>
<span id="date-summary"></span>
</div>

${/* 🔴 2026-09-04 신설 — «답을 얻은 직후»에 다음 갈 곳을 준다.
      실측: /jangteo/ 는 세션 1,204(전체의 30%)·체류 116초·참여율 77% 인데 **세션당 1.25장**뿐이다.
      원인이 분명했다 — **본문 5만 자인데 내부 링크가 전부 89% 지점 뒤**에 있었다(스크롤은 23%만 한다).
      잘 도는 /2026-09/(2.02장)·홈(2.57장)은 링크가 본문 전체에 퍼져 있다.
      → 사람이 「오늘 장 서는 곳」이라는 답을 얻은 «바로 그 자리»에 다음 동선을 놓는다.
      ⚠️ 새 트래픽을 만드는 게 아니라 **이미 온 사람**을 한 장 더 보게 하는 것이라 확실하다.
      PV 는 광고 수익의 곱셈 항이다. */''}
<div class="nextup">
<div class="nextup-t">내 지역 오일장만 보기</div>
<div class="nextup-row">${(() => {
    const S = { 경기: 'gyeonggi', 강원: 'gangwon', 충북: 'chungbuk', 충남: 'chungnam', 전북: 'jeonbuk', 전남: 'jeonnam', 경북: 'gyeongbuk', 경남: 'gyeongnam', 제주: 'jeju', 대구: 'daegu', 부산: 'busan', 대전: 'daejeon', 울산: 'ulsan', 인천: 'incheon' };
    const cnt = {}; marketsAll.forEach(m => { if (m.region) cnt[m.region] = (cnt[m.region] || 0) + 1; });
    // 페이지가 «실제로 있는» 곳만 링크한다 — 없는 곳으로 보내면 404가 된다(게이트 규칙과 같다).
    return Object.entries(cnt).filter(([r, n]) => S[r] && n >= 6).sort((a, b) => b[1] - a[1])
      .map(([r, n]) => `<a href="/jangteo/${S[r]}/">${esc(r)} <b>${n}</b></a>`).join('');
  })()}</div>
<div class="nextup-t" style="margin-top:12px">장 보고 나서 갈 만한 곳</div>
<div class="nextup-row">
<a href="/${MONTHS_ROTATED[0].key}/" class="hot">🎪 ${MONTHS_ROTATED[0].short} 축제</a>
<a href="/${(MONTHS_ROTATED[1] || MONTHS_ROTATED[0]).key}/">${(MONTHS_ROTATED[1] || MONTHS_ROTATED[0]).short} 축제</a>
<a href="/holiday/">🌕 연휴에 여는 곳</a>
<a href="/trip-cost/">💰 여행 경비 계산</a>
</div>
</div>

<!--SIGUNGU_HUB-->
<div class="jt-scroll"><table>
<thead><tr><th>장터</th><th>다음 장날</th><th>위치</th><th>장날</th><th>대표 품목</th><th>특징</th><th>바로가기</th></tr></thead>
<tbody id="jt-body">${marketRows}</tbody>
</table></div>

<h2 class="sec">시·도별로 보면</h2>
<p style="color:#6b7280;font-size:.94rem">장날이 확인된 <b>${marketsDay.length}곳</b>의 분포입니다. 오일장은 농촌 지역에 몰려 있어 대도시에는 적습니다. <b>시장이 6곳 이상인 지역은 「무엇을 파는지·언제 여는지·주차가 되는지」까지 정리한 페이지</b>가 따로 있습니다.</p>
<div style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0">${(() => {
    const S = { 경기: 'gyeonggi', 강원: 'gangwon', 충북: 'chungbuk', 충남: 'chungnam', 전북: 'jeonbuk', 전남: 'jeonnam', 경북: 'gyeongbuk', 경남: 'gyeongnam', 제주: 'jeju', 대구: 'daegu', 부산: 'busan', 대전: 'daejeon', 울산: 'ulsan', 인천: 'incheon' };
    const cnt = {}; marketsAll.forEach(m => { if (m.region) cnt[m.region] = (cnt[m.region] || 0) + 1; });
    return Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([r, n]) => (S[r] && n >= 6)
      ? `<a href="/jangteo/${S[r]}/" style="background:#e2f5f2;border:1.5px solid #a9e5dd;color:#0a6c63;font-weight:800;font-size:.92rem;padding:9px 15px;border-radius:999px">${esc(r)} ${n}곳 →</a>`
      : `<span style="background:#f4faf8;border:1.5px solid #dcefeb;color:#6b7280;font-weight:700;font-size:.92rem;padding:9px 15px;border-radius:999px">${esc(r)} ${n}곳</span>`).join('');
  })()}</div>

<h2 class="sec">끝자리별로 모아 보기</h2>
<p style="color:#6b7280;font-size:.94rem">오늘이 며칠인지만 알면 갈 수 있는 장이 정해집니다. 끝자리가 같은 날에 열리는 장끼리 묶었습니다.</p>
${[[1, 6], [2, 7], [3, 8], [4, 9], [5, 10]].map(([a, b]) => {
  const list = marketsDay.filter(m => m.daysNum.includes(a) || m.daysNum.includes(b));
  if (!list.length) return '';
  const isToday = [a, b].some(x => (x % 10) === TODAY_LAST_DIGIT);
  return `<h3 style="margin:16px 0 4px;font-size:1.02rem;font-weight:800">${a}·${b}일장 <span style="color:#9ca3af;font-weight:600">${list.length}곳</span>${isToday ? ' <span class="ndbadge nd0">오늘</span>' : ''}</h3>
<p style="color:#374151;font-size:.95rem;line-height:1.9">${list.map(m => `${esc(m.name)}<span style="color:#9ca3af">(${esc(m.region)})</span>`).join(' · ')}</p>`;
}).join('')}

${marketsNoDay.length ? `<h2 class="sec">장날을 확인하지 못한 시장 ${marketsNoDay.length}곳</h2>
<p style="color:#6b7280;font-size:.94rem">아래는 전통시장으로 등록돼 있지만 <b>공공데이터에 장날이 적혀 있지 않은 곳</b>입니다. 상설시장일 수도 있고 오일장일 수도 있어, <b>추측해서 날짜를 적지 않았습니다.</b> 방문 전 확인이 필요합니다.</p>
<p style="color:#374151;font-size:.95rem;line-height:1.9">${marketsNoDay.map(m => `${esc(m.name)}<span style="color:#9ca3af">(${esc(m.region)})</span>`).join(' · ')}</p>` : ''}

<h2 class="sec">이 데이터는 어디서 왔나</h2>
<p style="color:#374151;font-size:.95rem;line-height:1.8">한국관광공사 TourAPI의 전통시장 정보 <b>${marketsAll.length - markets.length}곳</b>에, 저희가 직접 정리한 유명 장터 <b>${markets.length}곳</b>(대표 품목·특징 서술)을 합쳤습니다. 장날은 공공데이터 설명문에서 뽑아낸 뒤 <b>끝자리 간격이 정확히 5일 때만</b> 오일장으로 인정했습니다 — 그래서 「23·28일」 같은 표기도 3·8일장으로 바르게 읽습니다. 명절·기상에 따라 쉬는 날이 있으니 먼 길이라면 확인 후 출발하세요.</p>

${JT_HOLIDAY_NOTE}

<h2 class="sec">자주 묻는 질문</h2>
<div class="faqbox">${JANGTEO_FAQ.map(q=>`<details><summary>${q[0]}</summary><p>${q[1]}</p></details>`).join('')}</div>

<h2 class="sec">이달의 축제도 확인하세요</h2>
${monthNavHtml}
</div></main>
<script>
(function(){
var MS=86400000;
function opensOn(days,dt){ if(!days.length) return true; var ld=dt.getDate()%10; for(var i=0;i<days.length;i++){ if((days[i]%10)===ld) return true; } return false; }
function nextOffset(days,base){ if(!days.length) return 0; for(var o=0;o<5;o++){ if(opensOn(days,new Date(base.getTime()+o*MS))) return o; } return 0; }
var LB=['오늘','내일','모레','3일 후','4일 후'];
var tbody=document.getElementById('jt-body');
var rows=[].slice.call(tbody.querySelectorAll('tr'));
rows.forEach(function(tr,i){ tr.__i=i; });
var input=document.getElementById('visit-date');
function baseDate(){ if(input.value){ var p=input.value.split('-'); return new Date(+p[0],+p[1]-1,+p[2]); } var n=new Date(); return new Date(n.getFullYear(),n.getMonth(),n.getDate()); }
function render(){
  var base=baseDate(); var isToday=!input.value; var openCnt=0;
  rows.forEach(function(tr){
    var raw=(tr.getAttribute('data-days')||'').split(',').filter(Boolean); var days=raw.map(Number);
    var js=!days.length; var open=opensOn(days,base); var o=nextOffset(days,base);
    var lbl, cls;
    if(js){ lbl='상설'; cls='nd-js'; }
    else if(open){ lbl=isToday?'오늘':'이 날 열림'; cls='nd0'; }
    else { lbl=isToday?LB[o]:(o+'일 후'); cls='nd'+Math.min(o,4); }
    tr.querySelector('.nextday').innerHTML='<span class="ndbadge '+cls+'">'+lbl+'</span>';
    tr.__off=js?-1:o;
    if(open){ tr.classList.add('open-on'); openCnt++; } else { tr.classList.remove('open-on'); }
  });
  rows.slice().sort(function(a,b){ return (a.__off-b.__off) || (a.__i-b.__i); }).forEach(function(tr){ tbody.appendChild(tr); });
  document.getElementById('date-summary').textContent=(base.getMonth()+1)+'월 '+base.getDate()+'일'+(isToday?' (오늘)':'')+' 기준 · 그 날 열리는 장 '+openCnt+'곳';
}
input.addEventListener('change',render);
document.getElementById('date-reset').addEventListener('click',function(){ input.value=''; render(); });
render();
})();
</script>`;
// 시장 카드 모달(placemodal)에 넣을 상품. 오일장 페이지는 «장 보러 가는 사람»이라 카트가 맞다.
//   ⚠️ 이걸 안 넣으면 window.CJM_BUYBOX 가 undefined 라 모달 구매칸이 조용히 빈 채로 뜬다.
const jangteoModalBB = '<script>window.CJM_BUYBOX=' + JSON.stringify(buyBox('jangteo')) + ';</script>';

// ⚠️ 2026-08-31 제목·설명 재설계 — 근거는 GSC 28일 실측(2026-08-03~08-30)이다.
//    · /jangteo/ 는 노출 2,501·클릭 36 = **CTR 1.4%** (평균순위 7.2). 순위는 있는데 클릭이 안 된다.
//    · 「오늘 장날」은 **평균 1.4위**인데 CTR 9.7%밖에 안 된다 → 그 말이 제목 끝에 있어 잘려 보인다.
//      옛 제목은 45자라 「— 오늘 열리는 장 바로 확인」이 구글에서 잘렸다. **앞으로 당긴다.**
//    · 끝자리 검색이 따로 큰 덩어리다: 「3 8장날」26 · 「3 8 오일장」17 · 「5일10일장날」15 ·
//      「2 7 오일장」12 · 「5 10 장날」12 · 「4 9 장날」11 = **93노출에 클릭 0**. 제목에 「끝자리」를 넣는다.
//    · 「오일장 뜻」139 · 「5일장 뜻」103 = **242노출에 클릭 2**. 정의를 찾는 사람이다 →
//      설명 첫 문장에 «5일마다 서는 장»이라는 답을 먼저 준다(제목은 의도가 섞이므로 건드리지 않는다).
//    ❌ 「9월 오늘 장날」처럼 월을 붙이는 안은 채택하지 않았다 — GSC에 월이 붙은 장날 검색어가 0건이다.
// 🏮 2026-09-10 — 시·군 페이지를 «허브보다 먼저» 만든다.
//    실측: 허브 /jangteo/ 가 오일장 검색 2,123노출을 «혼자» 받는 가장 강한 페이지인데
//    88장 시·군 페이지 중 «0개»를 링크하고 있었다. 링크가 시·도 페이지에만 있어
//    구글이 시·군을 아직 발견도 못 했다(URL 검사: 「Google에 알려지지 않은 URL」).
//    구글 「장날」 관련검색어가 근처 장날·오늘 장날 인 곳·경기도 장날 표 — 사람도 «자기 동네»를 찾는다.
//    ⚠️ 이 호출은 jangteoModalBB(2780) 뒤에 있어야 한다 — 인자로 넘긴다.
const JANGTEO_SIGUNGU_URLS = require('./jangteo-sigungu.js').build({
  ROOT, layout, writePage, SITE, SITE_NAME, TODAY, esc,
  marketsAll, apiFests, FEST_PAGES, WX, buyBox, jangteoModalBB, JT_LINK_JS,
  MONTHS_ROTATED   // 🔗 2026-09-15 — 시·군 120장에 이달·다음 달 축제 링크를 걸기 위해
});
const SIGUNGU_BY_SIDO = {};
(JANGTEO_SIGUNGU_URLS.meta || []).forEach(r => (SIGUNGU_BY_SIDO[r.sido] = SIGUNGU_BY_SIDO[r.sido] || []).push(r));
Object.values(SIGUNGU_BY_SIDO).forEach(a => a.sort((x, y) => y.vol - x.vol));
{
  const slugBy = new Map((JANGTEO_SIGUNGU_URLS.meta || []).map(r => [r.sido + '|' + r.city, r.slug]));
  const r = JT_NEAR.writeData(ROOT, marketsDay, m => slugBy.get(m.region + '|' + m.city) || '');
  console.log(`✓ /jangteo/near.json — 좌표 있는 장 ${r.n}곳 (좌표 없어 뺀 곳 ${r.noCoord})`);
}
// 🔢 2026-09-14 — 끝자리 페이지가 «실제로 만들어질 쌍»을 허브보다 먼저 정해 둔다.
//    허브가 먼저 그려지기 때문에, 여기서 정해 두지 않으면 허브가 «없는 페이지»로 링크를 건다.
//    (시·군 페이지에서 겪은 것과 같은 순서 문제 — 그때 배운 대로 앞으로 뺐다.)
//    판정 기준은 아래 생성부와 «똑같아야» 한다: 정확히 두 자리 + 5 차이 + 5곳 이상.
// 🔴 공공데이터는 5·0 을 «[5,10]» 으로 적는다. [5,0] 으로 쓰면 110곳짜리 두 번째로 큰 쌍이
//    조용히 0건이 되어 페이지가 안 만들어진다(2026-09-14 실제로 그렇게 한 번 빠뜨렸다).
//    _enddays.js 로 실측한 조합은 딱 다섯 가지다: [2·7]125 [3·8]118 [4·9]117 [5·10]110 [1·6]95.
//    ⛔ 여기 숫자를 «검색어 모양»(0일장날)에 맞춰 고치지 말 것 — 데이터 모양이 정본이다.
//       사람이 치는 「0일장날」은 아래 본문·제목에서 따로 받는다.
const ENDDAY_PAIRS_ALL = [[1, 6], [2, 7], [3, 8], [4, 9], [5, 10]];
const enddayMarkets = ([a, b]) => marketsDay.filter(m => {
  const d = [...m.daysNum].sort((x, y) => x - y);
  return d.length === 2 && d[0] === Math.min(a, b) && d[1] === Math.max(a, b);
});
const ENDDAY_READY = ENDDAY_PAIRS_ALL.filter(p => enddayMarkets(p).length >= 5);
const ENDDAY_HUB = ENDDAY_READY.length ? `<h2 class="sec">끝자리로 찾기 — 「3일장날」처럼</h2>
<p style="color:#6b7280;font-size:.94rem;line-height:1.8">오일장은 <b>날짜 끝자리</b>로 섭니다. 끝자리 하나만 알면 그 날 서는 장을 한 번에 볼 수 있습니다. 끝자리가 5 차이 나는 두 숫자는 <b>같은 장</b>입니다 — 3일장과 8일장은 같은 시장입니다.</p>
<div style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 18px">${ENDDAY_READY.map(([a, b]) =>
  `<a href="/jangteo/${a}-${b}/" style="background:#f6fbfa;border:1.5px solid #dcefeb;color:#0a6c63;font-weight:800;font-size:.95rem;padding:9px 16px;border-radius:999px;text-decoration:none">${a}·${b}일장 <span style="color:#9ca3af;font-weight:600">${enddayMarkets([a, b]).length}곳</span></a>`).join('')}</div>` : '';

const SIGUNGU_HUB = (() => {
  const order = Object.keys(SIGUNGU_BY_SIDO).sort((a, b) => SIGUNGU_BY_SIDO[b].length - SIGUNGU_BY_SIDO[a].length);
  const n = order.reduce((t, k) => t + SIGUNGU_BY_SIDO[k].length, 0);
  if (!n) return '';
  return `<h2 class="sec">시·군별 장날 — 내 동네부터</h2>
<p style="color:#6b7280;font-size:.94rem;line-height:1.8">사람들은 「전국 오일장」보다 <b>「의성장날」처럼 자기 동네 이름</b>으로 찾습니다. 아래 <b>${n}곳</b>은 <b>다음 장날이 며칠 남았는지·석 달치 날짜·파는 것·영업시간</b>까지 따로 정리해 둔 곳입니다.</p>
${order.map(sd => `<h3 style="margin:16px 0 6px;font-size:1.02rem;font-weight:800">${esc(sd)} <span style="color:#9ca3af;font-weight:600">${SIGUNGU_BY_SIDO[sd].length}곳</span></h3>
<div style="display:flex;flex-wrap:wrap;gap:7px">${SIGUNGU_BY_SIDO[sd].map(r =>
    `<a href="/jangteo/${r.slug}/" style="background:#f6fbfa;border:1.5px solid #dcefeb;color:#0a6c63;font-weight:700;font-size:.9rem;padding:7px 13px;border-radius:999px;text-decoration:none">${esc(r.city)} 장날</a>`).join('')}</div>`).join('')}`;
})();
writePage('jangteo', layout(
  `오늘 장날 어디? 전국 오일장(5일장) ${marketsDay.length}곳 — 끝자리별 일정 | ${SITE_NAME}`,
  `오일장은 5일마다 서는 장입니다. 전국 ${marketsDay.length}곳의 장날을 끝자리(2·7일, 3·8일, 4·9일, 5·10일)와 시·도별로 정리했습니다. 날짜를 넣으면 그날 열리는 장이 초록색으로 표시되고 가까운 장날 순으로 정렬됩니다. 모란장(4·9일)·정선아리랑시장(2·7일)·봉평장(2·7일).`,
  // 🔢 끝자리 묶음을 시·군 목록 «앞»에 둔다 — 끝자리는 5개뿐이라 훑기 쉽고, 시·군 88개는 길다.
  // 🌏 hreflang 양방향 — 외국어 오일장 허브 5개(en·ja·es·zh·tw)가 다 만들어져 있는데
  //    한국어 쪽에만 없었다. 2026-09-14 추가.
  '/jangteo/', jangteoContent.replace('<!--SIGUNGU_HUB-->', ENDDAY_HUB + SIGUNGU_HUB + buyBox('jangteo')) + jangteoModalBB + JT_LINK_JS, { jsonld: JANGTEO_FAQ_LD, alternates: jangteoAlts() }));

// ---------- 🏮 시·도별 오일장 /jangteo/{시도}/ ----------
// 왜 나누나: 시장마다 «판매 품목·영업시간·휴무·주차·문의»가 다 있는데(공공데이터 detailIntro2)
//   그걸 한 페이지에 다 넣으면 본문이 6만 자·330KB가 된다. 방금 홈에서 무게를 덜어낸 참이라 그럴 수 없다.
//   그리고 「전남 오일장」·「경북 오일장 장날」은 실제로 따로 검색되는 말이다.
// ⚠️ 얇은 페이지 양산은 하지 않는다 — **시장이 6곳 이상인 시도만** 만든다.
//    기준을 4로 두고 지어 보니 대구(4곳)가 본문 2,463자로 사이트 하한(걷기길 최소 2,999자)에 못 미쳤다.
//    6으로 올리니 가장 얇은 페이지가 경남 3,076자가 된다. 부산3·대전2·울산2·인천1·대구4는 허브에만 싣는다.
const JANGTEO_SIDO_URLS = [];
// ⚠️ 끝자리 페이지 URL 은 «이 블록 밖»(사이트맵)에서 읽는다. 블록 «안»에 const 로 선언하면
//    사이트맵이 못 보고, 페이지는 만들어지는데 색인 요청이 안 나가는 조용한 사고가 난다.
//    (2026-09-14: 실제로 한 번 그렇게 선언했다가 여기로 올렸다.)
const JANGTEO_ENDDAY_URLS = [];
{
  const SLUG = { 서울: 'seoul', 부산: 'busan', 대구: 'daegu', 인천: 'incheon', 광주: 'gwangju', 대전: 'daejeon', 울산: 'ulsan', 세종: 'sejong', 경기: 'gyeonggi', 강원: 'gangwon', 충북: 'chungbuk', 충남: 'chungnam', 전북: 'jeonbuk', 전남: 'jeonnam', 경북: 'gyeongbuk', 경남: 'gyeongnam', 제주: 'jeju' };
  const bySido = {};
  marketsAll.forEach(m => { if (m.region) (bySido[m.region] = bySido[m.region] || []).push(m); });
  const big = Object.entries(bySido).filter(([s, a]) => SLUG[s] && a.length >= 6)
    .sort((a, b) => b[1].length - a[1].length);
  const linkRow = cur => `<div class="cpresets" style="display:flex;flex-wrap:wrap;gap:8px;margin:14px 0">${big.filter(([s]) => s !== cur).map(([s, a]) =>
    `<a href="/jangteo/${SLUG[s]}/" style="background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;font-size:.9rem;padding:8px 14px;border-radius:999px">${s} ${a.length}</a>`).join('')}</div>`;

  // 🏮 2026-09-09 신설 — 시·군 「○○장날」 페이지를 «시·도 페이지보다 먼저» 만든다.
  //    이유: 시·도 페이지 안에 그 시·도의 시·군 링크를 넣어야 하는데, 무엇이 만들어졌는지를
  //    알아야 «없는 곳으로 보내지 않는다». 순서를 바꾸면 링크가 통째로 빈다.
  //    네이버가 유입의 73%이고 그중 46%가 오일장인데 하위가 시·도 11장뿐이었다.
  //    사람들은 「경북 오일장」이 아니라 「의성장날」로 찾는다(검색량 실측 월 174,150).
  // ⬆️ 시·군 생성과 SIGUNGU_BY_SIDO 는 허브(/jangteo/)보다 «앞»으로 옮겼다 — 위 2790행 근처 참고.
  //    허브가 시·군을 링크해야 해서 순서를 바꿨다. 여기서는 그 결과만 읽어 쓴다.
  const sigunguRow = sido => {
    const a = SIGUNGU_BY_SIDO[sido] || [];
    if (!a.length) return '';
    return `<h2 class="sec">${sido} 시·군별 장날</h2>
<p style="color:#6b7280;font-size:.95rem;line-height:1.8">사람들은 「${sido} 오일장」보다 <b>「의성장날」처럼 시·군 이름</b>으로 찾습니다. ${sido}에서 장날 안내를 따로 만든 ${a.length}곳입니다 — 다음 장날이 언제인지, 석 달치 날짜와 파는 것까지 있습니다.</p>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:12px 0 18px">${
      a.map(r => `<a href="/jangteo/${r.slug}/" style="display:block;background:#f6fbfa;border:1.5px solid #dcefeb;border-radius:12px;padding:10px 13px;text-decoration:none"><b style="color:#111827;font-weight:800;font-size:.97rem">${esc(r.city)} 장날</b><span style="display:block;color:#6b7280;font-size:.84rem;font-weight:600;margin-top:2px">오일장 ${r.markets}곳</span></a>`).join('')}</div>`;
  };

  // ⭐ 2026-08-29: 오일장 카드에 "이 근처 축제" — 시도 전체가 아니라 실제 좌표 거리로.
  //    가평 오일장을 보는데 경기도 전체 축제가 나오는 문제(사용자 리포트)를 해결하기 위해
  //    시장 좌표(x,y)와 축제 좌표(x,y)의 실거리(haversine)로 30km 이내·3곳까지만 보여준다.
  function distKm(x1, y1, x2, y2) {
    const R = 6371, r = Math.PI / 180;
    const a = Math.pow(Math.sin((y2 - y1) * r / 2), 2) + Math.cos(y1 * r) * Math.cos(y2 * r) * Math.pow(Math.sin((x2 - x1) * r / 2), 2);
    return 2 * R * Math.asin(Math.sqrt(a));
  }
  const ymd8 = s => `${String(s).slice(0, 4)}.${+String(s).slice(4, 6)}.${+String(s).slice(6, 8)}`;
  const rangeOf8 = f => f.start === f.end ? ymd8(f.start) : `${ymd8(f.start)} ~ ${ymd8(f.end)}`;
  const NEAR_FEST_KM = 30, NEAR_FEST_N = 3;
  // 🐞 2026-10-24: api end 는 '20260621'(8자리), TODAY 는 '2026-10-24' — 문자열 비교가 늘 참이라
  //    끝난 축제(noindex)가 장날 카드 «이 근처 축제»에 계속 걸렸다(애드센스 반려 분석). 하이픈을 빼고 비교.
  const fesWithCoord = apiFests.filter(f => +f.x && +f.y && String(f.end) >= TODAY.replace(/-/g, ''));
  const nearFestOf = m => {
    if (!(+m.x && +m.y)) return [];
    return fesWithCoord
      .map(f => ({ f, km: distKm(+m.x, +m.y, +f.x, +f.y) }))
      .filter(o => o.km <= NEAR_FEST_KM)
      .sort((a, b) => a.km - b.km)
      .slice(0, NEAR_FEST_N);
  };

  // ⬆️ 2026-09-14: cardOf 를 big.forEach «밖»으로 꺼냈다. 끝자리 페이지(/jangteo/1-6/ 등)가
  //    같은 카드를 써야 하는데 안에 있으면 못 쓴다. sido·list·endCnt 를 안 쓰므로 꺼내도 안전하다
  //    (꺼내기 전에 참조를 하나씩 확인했다: m · esc · nextJangYmd · WX · nearFestOf · FEST_PAGES · rangeOf8).
  //    ⛔다시 안으로 넣지 말 것 — 넣으면 끝자리 5장이 통째로 죽는다.
  const cardOf = m => `<div style="background:#fff;border-radius:14px;padding:16px 18px;box-shadow:0 2px 10px rgba(31,41,55,.06);margin:0 0 14px">
${m.img ? `<img src="${esc(m.img)}" alt="${esc(m.name)} 사진" loading="lazy" style="width:100%;height:160px;object-fit:cover;border-radius:10px;margin-bottom:10px" onerror="this.remove()">` : ''}
<button class="fav fav-mini" type="button" data-name="${esc(m.name)}" aria-label="찜하기" style="float:right">♡</button>
<h3 style="font-size:1.06rem;font-weight:800;margin:0 0 4px">${esc(m.name)}${m.daysNum.length ? ` <span style="background:#e2f5f2;color:#0a6c63;font-size:.82rem;font-weight:800;border-radius:999px;padding:3px 10px;margin-left:4px">${m.daysNum.join('·')}일장</span>` : ''}</h3>
<div style="color:#6b7280;font-size:.9rem;margin-bottom:8px">${esc(m.region)} ${esc(m.city)}${m.addr ? ' · ' + esc(m.addr) : ''}</div>
${m.famous ? `<p style="margin:0 0 6px;font-size:.96rem"><b>파는 것</b> — ${esc(m.famous)}</p>` : ''}
${m.desc ? `<p style="margin:0 0 8px;color:#374151;font-size:.95rem;line-height:1.75">${esc(m.desc)}</p>` : ''}
<div style="color:#6b7280;font-size:.9rem;line-height:1.8">
${m.fair ? `📅 장날 <b>${esc(m.fair)}</b>${(() => {
      // 🌤 다음 장날의 날씨 — 장은 대부분 «한데»서 선다. 비 오는 날 갔다가 허탕치는 걸 막는 정보다.
      const nd = nextJangYmd(m.daysNum); if (!nd) return '';
      const c = WX.dayChip(m.x, m.y, nd); if (!c) return '';
      return ` <span style="color:#9ca3af">다음 장날 ${+nd.slice(4, 6)}/${+nd.slice(6, 8)}</span>${c}`;
    })()}<br>` : ''}
${m.open ? `🕘 ${esc(m.open)}` : ''}${m.rest ? ` · 휴무 ${esc(m.rest)}` : ''}${(m.open || m.rest) ? '<br>' : ''}
${m.park ? `🅿️ 주차 ${esc(m.park)}<br>` : ''}
${m.tel ? `☎️ ${esc(m.tel)}` : ''}
</div>
<div style="margin-top:10px"><a href="https://map.naver.com/p/search/${encodeURIComponent(m.name)}" target="_blank" rel="noopener" style="color:#0c7d72;font-weight:700;font-size:.88rem;margin-right:10px">🗺️ 지도</a><a href="https://search.naver.com/search.naver?query=${encodeURIComponent(m.name + ' 맛집')}" target="_blank" rel="noopener" style="color:#0c7d72;font-weight:700;font-size:.88rem">🍴 근처 맛집</a></div>
${(() => { const nf = nearFestOf(m); if (!nf.length) return ''; return `<details style="margin-top:10px;border-top:1px solid #f0ece4;padding-top:9px"><summary style="cursor:pointer;font-weight:800;color:#0a6c63;font-size:.9rem">🎪 이 근처 축제 ${nf.length}곳 (${NEAR_FEST_KM}km 이내)</summary><div style="margin-top:7px">${nf.map(({ f, km }) => { const pg = FEST_PAGES.find(p => String(p.id) === String(f.id)); const href = pg ? `/festival/${pg.slug}/` : `/search/?q=${encodeURIComponent(f.title)}`; return `<a href="${href}" style="display:block;padding:7px 0;border-bottom:1px solid #f4f1ec;color:#374151;text-decoration:none"><b style="color:#111827">${esc(f.title)}</b> <span style="color:#9ca3af;font-size:.83rem">· 약 ${Math.round(km)}km</span><br><span style="color:#6b7280;font-size:.83rem">${esc(rangeOf8(f))}</span></a>`; }).join('')}</div></details>`; })()}
</div>`;

  big.forEach(([sido, list]) => {
    const withDay = list.filter(m => (m.daysNum || []).length).sort((a, b) => (a.daysNum[0] - b.daysNum[0]) || a.name.localeCompare(b.name));
    const noDay = list.filter(m => !(m.daysNum || []).length);
    const cityCnt = {}; list.forEach(m => { if (m.city) cityCnt[m.city] = (cityCnt[m.city] || 0) + 1; });
    const endCnt = {}; withDay.forEach(m => { const k = m.daysNum.join('·'); endCnt[k] = (endCnt[k] || 0) + 1; });

    const faq = [
      [`${sido}에서 오늘 열리는 오일장은 어디인가요?`,
        `오일장은 날짜 끝자리로 열립니다. ${sido}에는 ${Object.entries(endCnt).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}일장 ${n}곳`).join(' · ')}이 있습니다. 전국 표에서 날짜를 넣으면 그 날 열리는 장이 초록색으로 표시됩니다.`],
      [`${sido} 오일장에서는 주로 무엇을 파나요?`,
        (() => { const items = withDay.filter(m => m.famous).slice(0, 6).map(m => `${m.name}은 ${m.famous}`); return items.length ? items.join(', ') + ' 등으로 알려져 있습니다. 품목은 한국관광공사 공공데이터에 등록된 판매 품목입니다.' : '시장마다 다릅니다. 각 시장 카드의 「파는 것」을 참고하세요.'; })()],
      ['장날이 명절이나 비 오는 날에도 서나요?',
        '장날은 정해진 날짜에 서지만 명절 당일이나 기상 악화 시 쉬는 곳이 있습니다. 먼 길이라면 각 시장 문의처로 확인 후 출발하시길 권합니다.']
    ];

    const content = `<main><div class="wrap">
<h1 style="font-size:1.5rem;font-weight:900;margin:8px 0 6px">${sido} 오일장 ${withDay.length}곳 — 장날·파는 것·영업시간</h1>
${/* 🏷 2026-09-14 — 자기 지칭. 시·도 페이지는 본문 29,300자에 「축제모아」가 «푸터 1회»뿐이었다. */''}
<p style="color:#374151;font-size:1rem;line-height:1.8">축제모아가 ${sido}에서 장날이 확인된 오일장 <b>${withDay.length}곳</b>을 정리했습니다${noDay.length ? `(장날을 확인하지 못한 ${noDay.length}곳은 아래에 따로 적었습니다)` : ''}. 시장마다 <b>무엇을 파는지·언제 여는지·주차가 되는지</b>를 한국관광공사 공공데이터에서 가져와 함께 실었습니다.</p>
<p style="color:#6b7280;font-size:.95rem">시·군 분포: ${Object.entries(cityCnt).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${esc(c)} ${n}`).join(' · ')}</p>
<p style="color:#6b7280;font-size:.95rem">끝자리별: ${Object.entries(endCnt).sort((a, b) => a[0].localeCompare(b[0])).map(([k, n]) => `<b>${k}일장</b> ${n}곳`).join(' · ')}</p>
<div style="background:#f4faf8;border:1.5px solid #dcefeb;border-radius:14px;padding:13px 17px;margin:14px 0;color:#0a6c63;font-size:.94rem;line-height:1.75">
오일장은 <b>날짜 끝자리</b>로 열립니다. 예를 들어 4·9일장이면 4, 9, 14, 19, 24, 29일에 섭니다.
<a href="/jangteo/" style="color:#0a6c63;font-weight:800">전국 표에서 날짜를 넣으면</a> 그 날 열리는 장을 한 번에 볼 수 있습니다.
</div>
${JT_NEAR.block({ place: 'sido', sido, sidos: JT_NEAR_SIDOS, esc })}
${chuseokBox(null, withDay)}

${/* 시도별 오일장도 세션당 1.07~1.35장이다 — 내부 이동 링크가 98% 지점의 「다른 지역」뿐이었다.
      목록을 읽기 «전»에 다음 동선을 준다(허브와 같은 처방). */''}
<div class="nextup">
<div class="nextup-t">${esc(sido)} 장 보고 나서</div>
<div class="nextup-row">
${/* 2026-09-15: 「이달」만 걸려 있었다. 검색 수요는 달이 바뀌기 2~3주 전에 다음 달로 넘어간다. */''}
<a href="/${MONTHS_ROTATED[0].key}/" class="hot">🎪 ${MONTHS_ROTATED[0].short} 축제</a>
<a href="/${(MONTHS_ROTATED[1] || MONTHS_ROTATED[0]).key}/">${(MONTHS_ROTATED[1] || MONTHS_ROTATED[0]).short} 축제</a>
<a href="/jangteo/">🏮 오늘 서는 오일장 전국</a>
<a href="/holiday/">🌕 연휴에 여는 곳</a>
</div>
</div>

${sigunguRow(sido)}

${/* 🛒 2026-09-14 실측으로 옮김. 이 상품은 «</main> 바깥, 본문 16,326자 뒤(95% 지점)»에 있었다.
      GA4 28일: /jangteo/* 조회 5,556 → 구매박스 클릭 3 = 0.05%. 홈(2.64%)의 1/53이다.
      상품이 모자란 게 아니라 «아무도 닿지 않는 자리»에 있었다. 시·군 링크를 고른 직후,
      시장 목록을 읽기 «전»이 장 보러 가기로 마음먹은 지점이다. */''}
${buyBox('jangteo')}

<h2 class="sec">${sido}의 오일장</h2>
${withDay.map(cardOf).join('')}

${noDay.length ? `<h2 class="sec">장날을 확인하지 못한 시장 ${noDay.length}곳</h2>
<p style="color:#6b7280;font-size:.94rem">전통시장으로 등록돼 있지만 공공데이터에 장날이 적혀 있지 않습니다. <b>추측해서 날짜를 적지 않았습니다.</b></p>
${noDay.map(cardOf).join('')}` : ''}

<h2 class="sec">다른 지역 오일장</h2>
${linkRow(sido)}

<h2 class="sec">자주 묻는 것</h2>
${faq.map(([q, a]) => `<p style="line-height:1.8"><b>${esc(q)}</b><br>${esc(a)}</p>`).join('')}

<p class="note" style="margin-top:18px">데이터 출처: 한국관광공사 TourAPI 전통시장 정보(판매 품목·장날·영업시간·주차·문의처)와 축제모아가 직접 정리한 유명 장터 자료. 장날은 <b>끝자리 간격이 5일 때만</b> 오일장으로 인정했습니다. 명절·기상에 따라 쉬는 날이 있으니 방문 전 확인하세요.</p>
</div></main>`;

    const ld = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })}</script>`;
    writePage('jangteo/' + SLUG[sido], layout(
      // 「경북 오늘 장날」33노출·클릭 0(순위 9.0)처럼 «지역 + 오늘 장날»이 실제로 검색된다.
      // 시·도 페이지 제목에도 그 말을 앞으로 뺀다(2026-08-31 GSC 실측).
      JT_TITLE_EXP.has(SLUG[sido]) ? `${sido} 오늘 장날 — 내 근처 장 거리순 찾기 · 오일장 ${withDay.length}곳 | ${SITE_NAME}` : `${sido} 오늘 장날 — 오일장 ${withDay.length}곳 장날·영업시간 총정리 | ${SITE_NAME}`,
      JT_TITLE_EXP.has(SLUG[sido]) ? `${sido} 오일장 ${withDay.length}곳 가운데 오늘·내일·이번 주말 서는 장을 내 위치에서 가까운 순으로 찾고 네이버 지도 길찾기까지. 끝자리별 장날·판매 품목·영업시간·주차도 한곳에.` : `${sido} 오일장 ${withDay.length}곳의 장날을 끝자리별로 정리했습니다. ${Object.entries(endCnt).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k}일장 ${n}곳`).join(' · ')}. 판매 품목과 영업시간·휴무·주차·문의처까지 한곳에.`,
      // ⚠️ 2026-08-31: 시·도별 오일장 9페이지에 «구매박스가 아예 없었다». 허브(/jangteo/)에만 카트가
      //    붙어 있고 하위는 비어 있었다 — GA4로 보면 전남·충북·경북 페이지에 실제 세션이 들어온다.
      //    그리고 시장 카드를 눌렀을 때 뜨는 모달(placemodal)도 CJM_BUYBOX 가 없어 빈 채로 떴다.
      `/jangteo/${SLUG[sido]}/`,
      // ⚠️ 여기에 buyBox 를 «더하지 말 것». content 가 </main> 로 끝나므로 붙이면 본문 밖·맨 끝이 된다.
      //    2026-08-31에 그렇게 넣었다가 0.05% 를 기록했다. 이제 본문 안(시·군 링크 뒤)에 있다.
      content + jangteoModalBB + JT_LINK_JS, { jsonld: ld }));
    JANGTEO_SIDO_URLS.push(`/jangteo/${SLUG[sido]}/`);
  });

  // 🔢 2026-09-14 신설 — 끝자리 페이지 5장. /jangteo/1-6/ · 2-7 · 3-8 · 4-9 · 5-0
  //
  //  왜 만드나 — 네이버 검색량 «실측»(_kwvol.js, 2026-09-14):
  //    3일장날 1,150 · 6일장날 960 · 2일장날 840 · 5일장날 570 · 1일장날 450 · 9일장날 420
  //    4일장날 330 · 7일장날 330 · 8일장날 180 · 10일장날 140 · 0일장날 120  = 월 5,490, 모바일 97%
  //  그런데 이 수요를 받는 페이지가 «한 장도 없었다». 허브가 8.9~10.8위로 겨우 걸려 클릭 0이다
  //  (GSC 2026-09-05~11: 2일장날 16노출 8.9위 0클릭 · 6일장날 16노출 10.8위 0클릭).
  //  오일장은 5일 주기라 1·6 / 2·7 / 3·8 / 4·9 / 5·0 다섯 쌍이면 끝자리 전부를 덮는다.
  //
  //  ⚠️ 아래 keep 집합에 JANGTEO_ENDDAY_URLS 를 «반드시» 넣어야 한다.
  //     안 넣으면 다음 빌드가 「유령 페이지」로 보고 5장을 통째로 지운다(대구 폴더에서 겪은 사고).
  // ⚠️ 허브가 먼저 링크를 그린다. 그래서 «무엇을 만들지»는 허브 위쪽에서 이미 ENDDAY_READY 로 정해 뒀다.
  //    여기서 다시 판정하면 둘이 어긋나 허브가 없는 페이지로 링크한다 — 그대로 가져다 쓴다.
  const ENDDAY_PAIRS = ENDDAY_READY;
  const enddaySlug = ([a, b]) => `${a}-${b}`;
  const enddayRow = cur => `<div class="cpresets" style="display:flex;flex-wrap:wrap;gap:8px;margin:14px 0">${
    ENDDAY_PAIRS.filter(p => enddaySlug(p) !== cur).map(p =>
      `<a href="/jangteo/${enddaySlug(p)}/" style="background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;font-size:.9rem;padding:8px 14px;border-radius:999px">${p[0]}·${p[1]}일장</a>`).join('')}</div>`;

  ENDDAY_PAIRS.forEach(pair => {
    const [a, b] = pair, slug = enddaySlug(pair);
    // 판정은 enddayMarkets 한 곳에만 둔다(허브와 같은 함수) — 두 군데 두면 반드시 어긋난다.
    const mine = enddayMarkets(pair)
      .slice().sort((x, y) => (x.region || '').localeCompare(y.region || '') || x.name.localeCompare(y.name));

    const bySido = {}; mine.forEach(m => (bySido[m.region] = bySido[m.region] || []).push(m));
    const sidoLine = Object.entries(bySido).sort((p, q) => q[1].length - p[1].length)
      .map(([s, l]) => `${esc(s)} ${l.length}`).join(' · ');
    // 이번 달에 이 끝자리로 서는 «실제 날짜»를 뽑아 준다 — 사람이 달력을 세지 않아도 되게.
    const now = new Date(), Y = now.getFullYear(), M = now.getMonth();
    const lastDay = new Date(Y, M + 1, 0).getDate();
    const dates = [];
    // ⚠️ b 가 10 이면 끝자리는 «0» 이다(10·20·30일). d%10 으로 재면 자동으로 맞는다.
    for (let d = 1; d <= lastDay; d++) { const e = d % 10; if (e === a % 10 || e === b % 10) dates.push(d); }
    const thisMonth = `${M + 1}월 ${dates.join('·')}일`;
    // 사람이 치는 말은 데이터 모양과 다르다 — 「5일장날」「10일장날」「0일장날」이 다 따로 검색된다
    // (네이버 실측 월 570·140·120). 제목·본문에서 그 말을 다 받아 준다.
    const alias = b === 10 ? '5일장날·10일장날·0일장날' : `${a}일장날·${b}일장날`;
    const endTxt = b === 10 ? '5 또는 0(10·20·30일)' : `${a} 또는 ${b}`;
    const pairTxt = b === 10 ? '5·10일장' : `${a}·${b}일장`;

    const faq = [
      [`${pairTxt}은 무슨 뜻인가요?`,
        `날짜 끝자리가 ${endTxt}인 날에 서는 오일장입니다. 이번 달은 ${thisMonth}에 섭니다. 오일장은 5일에 한 번 열리므로 끝자리가 5 차이 나는 두 숫자가 한 쌍이 됩니다. ${b === 10 ? '10일·20일·30일은 끝자리가 0이라 「0일장」이라고도 부르는데 5일장과 같은 장입니다.' : `${a}일장과 ${b}일장은 같은 시장을 가리킵니다.`}`],
      [`${pairTxt}은 전국에 몇 곳이나 있나요?`,
        `축제모아가 장날을 확인한 곳만 ${mine.length}곳입니다. 지역별로는 ${sidoLine} 입니다. 한국관광공사 공공데이터와 직접 정리한 자료를 합친 것으로, 장날이 적혀 있지 않은 시장은 추측해서 넣지 않았습니다.`],
      ['장날이 명절이나 비 오는 날에도 서나요?',
        '정해진 날짜에 서지만 명절 당일이나 기상 악화 시 쉬는 곳이 있습니다. 먼 길이라면 각 시장 문의처로 확인 후 출발하시길 권합니다.']
    ];

    const content = `<main><div class="wrap">
<h1 style="font-size:1.5rem;font-weight:900;margin:8px 0 6px">${pairTxt} — 끝자리 ${endTxt}에 서는 전국 오일장 ${mine.length}곳</h1>
<p style="color:#374151;font-size:1rem;line-height:1.8">날짜 <b>끝자리가 ${endTxt}</b>인 날에 서는 장입니다. 이번 달은 <b>${thisMonth}</b>에 섭니다. 장날이 확인된 ${mine.length}곳을 지역순으로 정리했고, 시장마다 <b>무엇을 파는지·언제 여는지·주차가 되는지</b>까지 함께 실었습니다.</p>
<p style="color:#6b7280;font-size:.95rem">지역 분포: ${sidoLine}</p>
<div style="background:#f4faf8;border:1.5px solid #dcefeb;border-radius:14px;padding:13px 17px;margin:14px 0;color:#0a6c63;font-size:.94rem;line-height:1.75">
<b>${alias}은 모두 같은 장입니다.</b> 끝자리가 5 차이 나면 한 시장이 두 날짜에 다 서기 때문입니다.${b === 10 ? ' 10일·20일·30일은 끝자리가 0이라 「0일장」이라고도 부릅니다.' : ''}
오늘 어디가 서는지 한 번에 보려면 <a href="/jangteo/" style="color:#0a6c63;font-weight:800">전국 오일장 표</a>에서 날짜를 넣어 보세요.
</div>
${JT_NEAR.block({ place: 'ending', digits: pair.map(d => d % 10).join(''), sidos: JT_NEAR_SIDOS, esc })}
${chuseokBox(pair)}

<h2 class="sec">다른 끝자리</h2>
${enddayRow(slug)}

<div class="nextup">
<div class="nextup-t">장 보고 나서</div>
<div class="nextup-row">
<a href="/${MONTHS_ROTATED[0].key}/" class="hot">🎪 ${MONTHS_ROTATED[0].short} 축제</a>
<a href="/${(MONTHS_ROTATED[1] || MONTHS_ROTATED[0]).key}/">${(MONTHS_ROTATED[1] || MONTHS_ROTATED[0]).short} 축제</a>
<a href="/jangteo/">🏮 오늘 서는 오일장 전국</a>
<a href="/holiday/">🌕 연휴에 여는 곳</a>
</div>
</div>

${/* 🛒 2026-09-14 — 시·도 페이지와 같은 이유로 본문 안에 둔다(끝자리 페이지는 26,279자 뒤였다). */''}
${buyBox('jangteo')}

<h2 class="sec">${pairTxt} ${mine.length}곳</h2>
${mine.map(cardOf).join('')}

<h2 class="sec">자주 묻는 것</h2>
${faq.map(([q, ans]) => `<p style="line-height:1.8"><b>${esc(q)}</b><br>${esc(ans)}</p>`).join('')}

<p class="note" style="margin-top:18px">데이터 출처: 한국관광공사 TourAPI 전통시장 정보와 축제모아가 직접 정리한 장터 자료. 장날은 <b>끝자리 간격이 5일 때만</b> 오일장으로 인정했습니다. 명절·기상에 따라 쉬는 날이 있으니 방문 전 확인하세요.</p>
</div></main>`;

    const ld = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, ans]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: ans } })) })}</script>`;
    writePage('jangteo/' + slug, layout(
      // 제목 앞머리는 «사람이 실제로 치는 말»이다 — 「3일장날」「8일장날」이 각각 월 1,150·180 이다.
      JT_TITLE_EXP.has(slug) ? `${alias} — 내 근처 ${a}·${b}일장 거리순 찾기 · 전국 ${mine.length}곳 | ${SITE_NAME}` : `${alias} — 끝자리 ${a === 5 || b === 10 ? '5·0' : `${a}·${b}`} 오일장 ${mine.length}곳 장날 총정리 | ${SITE_NAME}`,
      JT_TITLE_EXP.has(slug) ? `끝자리가 ${endTxt}인 날 서는 전국 오일장 ${mine.length}곳 — 다음 장날에 내 위치에서 가까운 장을 거리순으로 찾고 네이버 지도 길찾기까지. 이번 달은 ${thisMonth}에 섭니다.` : `끝자리가 ${endTxt}인 날에 서는 전국 오일장 ${mine.length}곳. 이번 달은 ${thisMonth}에 섭니다. ${sidoLine}. 파는 것·영업시간·주차·문의처까지 한곳에.`,
      `/jangteo/${slug}/`,
      // ⚠️ buyBox 를 여기 더하지 말 것 — 본문 밖·맨 끝이 된다. 이미 본문 안에 있다.
      content + jangteoModalBB + JT_LINK_JS, { jsonld: ld }));
    JANGTEO_ENDDAY_URLS.push(`/jangteo/${slug}/`);
  });
  console.log('✓ /jangteo/{끝자리}/ —', JANGTEO_ENDDAY_URLS.length, '페이지');
  // ⚠️ 빌드는 페이지를 «쓰기»만 하고 지우지 않는다. 기준을 4→6으로 올렸을 때 대구 폴더가 그대로 남아
  //    사이트맵엔 없는데 파일은 살아 있는 «유령 페이지»가 됐다(축제 상세에서 겪은 것과 같은 사고).
  //    이번 빌드가 만들지 않은 하위 폴더는 지운다.
  // 🔴 시·군 페이지를 keep 에 넣지 않으면 다음 빌드가 120장을 통째로 지운다.
  // 🔴 2026-09-14: 끝자리 5장(JANGTEO_ENDDAY_URLS)도 같은 이유로 반드시 넣는다.
  const keep = new Set([...JANGTEO_SIDO_URLS, ...JANGTEO_SIGUNGU_URLS, ...JANGTEO_ENDDAY_URLS].map(u => u.split('/')[2]));
  let gone = 0;
  for (const e of fs.readdirSync(path.join(ROOT, 'jangteo'), { withFileTypes: true })) {
    if (!e.isDirectory() || keep.has(e.name)) continue;
    fs.rmSync(path.join(ROOT, 'jangteo', e.name), { recursive: true, force: true });
    console.log('  🗑 유령 페이지 삭제 /jangteo/' + e.name + '/');
    gone++;
  }
  // SWEEP_JT_DEAD 2026-11-03: 축제 상세(festival.js)는 이 블록보다 «먼저» 빌드돼 지난 빌드의 /jangteo/{시군}/ 폴더를 보고 링크를 건다.
  //   이번 빌드에서 시·군 페이지가 얇아 제외되면(정선·구례·김천 등) 링크만 남아 끊긴다 → 여기서 죽은 링크의 <a> 만 벗기고 글자는 남긴다.
  {
    let swept = 0;
    for (const dir of ['festival', 'blog']) {
      const base = path.join(ROOT, dir); if (!fs.existsSync(base)) continue;
      for (const e of fs.readdirSync(base, { withFileTypes: true })) {
        if (!e.isDirectory()) continue;
        const fp = path.join(base, e.name, 'index.html'); if (!fs.existsSync(fp)) continue;
        const h = fs.readFileSync(fp, 'utf8'); if (!h.includes('href="/jangteo/')) continue;
        const h2 = h.replace(/<a href="\/jangteo\/([^\/"]+)\/"[^>]*>([\s\S]*?)<\/a>/g, (m, s, t) =>
          fs.existsSync(path.join(ROOT, 'jangteo', s, 'index.html')) ? m : (swept++, t));
        if (h2 !== h) fs.writeFileSync(fp, h2);
      }
    }
    if (swept) console.log('  🔗 죽은 /jangteo/{시군}/ 링크 ' + swept + '개 → 글자만 남김');
  }
  console.log('✓ /jangteo/{시도}/ —', JANGTEO_SIDO_URLS.length, '페이지 (시장 6곳 이상인 시도만)' + (gone ? ` · 정리 ${gone}개` : ''));
}

// ---------- 신뢰 요소(E-E-A-T) 공통 블록 ----------
// 편집 원칙: /editorial/ · 저자 명의: 축제모아 편집팀
// ---------- 🚌 시티투어 /citytour/ (2026-09-01 신설) ----------
// 왜 만드나: 축제 페이지에서 가장 자주 막히는 질문이 «차 없이 어떻게 가나»다.
//   시티투어는 그 답에 가장 가깝고(탑승 장소·운행 요일·요금·소요시간이 다 있다),
//   277개라 **페이지 하나**로 끝난다. 메뉴를 늘리지 않고 축제·오일장 쪽에서 링크로만 연결한다.
// ⚠️ 요금·시간은 지자체가 바꾼다. 우리는 «기준일»을 밝히고 전화번호를 같이 준다.
// 조사 「이/가」 — 앞 글자 받침을 보고 고른다. 시·도 이름을 문장에 넣을 때 「대전가」가 나왔었다.
const josaIGa = w => {
  const c = String(w || '').trim().slice(-1).charCodeAt(0);
  if (!(c >= 0xAC00 && c <= 0xD7A3)) return '가';          // 한글이 아니면 기본값
  return (c - 0xAC00) % 28 ? '이' : '가';                    // 종성 있으면 이
};
const CITYTOUR_URLS = [];
{
  let ct = [];
  try { ct = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/citytour.json'), 'utf8')); } catch (e) { }
  // 🔧 2026-09-09 — 손으로 확인한 내용으로 «시·도 통째 교체». 표준데이터를 안 고치는 이유는
  //   `fetch-citytour.js` 가 다음 회차에 되돌리기 때문이다(오타 정규화를 렌더 시점에 한 것과 같은 이유).
  //   대전이 첫 사례: 표준데이터 기준일이 2020-12-17이라 폐지된 「언택트세이프」 코스를 안내하고 있었다.
  let ctOv = null;
  try { ctOv = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/citytour_override.json'), 'utf8')); } catch (e) { }
  const ctOvSido = {};
  if (ctOv && ctOv.replace) {
    for (const [sido, o] of Object.entries(ctOv.replace)) {
      if (!Array.isArray(o.rows) || !o.rows.length) continue;   // 빈 교체는 «지우기»가 되니 막는다
      const before = ct.filter(r => r.sido === sido).length;
      ct = ct.filter(r => r.sido !== sido).concat(o.rows);
      ctOvSido[sido] = o;
      console.log(`  ↻ 시티투어 ${sido} — 표준데이터 ${before}건 → 직접 확인 ${o.rows.length}건 (확인일 ${o.checked})`);
    }
  }
  if (ct.length) {
    const order = ['서울', '경기', '인천', '강원', '충북', '충남', '대전', '세종', '전북', '전남', '광주', '경북', '경남', '대구', '울산', '부산', '제주'];
    const by = {};
    ct.forEach(r => { (by[r.sido] = by[r.sido] || []).push(r); });
    const sidos = order.filter(s => by[s]);
    // 🔴 2026-09-09 — 「기준일」을 페이지 전체에 «가장 최신값 하나»로 찍고 있었다.
    //   실제로는 코스마다 다르고, **대전 24건 전부가 2020-12-17**(코로나 때 「언택트세이프」 코스가 그대로 남아 있다).
    //   최신값 하나를 찍으면 6년 전 정보를 «2026년 기준»으로 읽히게 만든다 — 없느니만 못하다.
    //   → 기준일은 «코스마다» 적고, 2년 넘은 건 눈에 띄게 경고한다. 지어내지 않고 있는 사실만 밝힌다.
    //   ⚠️ 이건 우리 수집 문제가 아니다. 표준데이터(data.go.kr)에 지자체가 그 날짜로 올려 둔 것이라
    //      `fetch-citytour.js` 를 다시 돌려도 안 바뀐다(2026-09-01 수집분이 이미 2020-12-17).
    const STALE_BEFORE = new Date(Date.now() - 730 * 864e5).toISOString().slice(0, 10);
    const isStale = r => String(r.ref || '') && String(r.ref).slice(0, 10) < STALE_BEFORE;
    const refDates = [...new Set(ct.map(r => String(r.ref || '').slice(0, 10)).filter(Boolean))].sort();
    const refOldest = refDates[0] || '', refNewest = refDates[refDates.length - 1] || '';
    const staleN = ct.filter(isStale).length;
    const ovNames = Object.keys(ctOvSido).join('·');
    // 표준데이터에 그대로 들어 있는 오타 — 데이터를 고치면 수집기가 되돌린다. «렌더 시점»에 바로잡는다.
    const fixFee = f => String(f).replace(/(\d)\s*월$/, '$1원');
    const fixCourse = c => String(c).replace(/\?+$/, '').trim();

    const card = r => `<details class="ctd${isStale(r) ? ' ctd-old' : ''}"><summary><b>${esc(fixCourse(r.course))}</b> <span class="ctc">${esc(r.city)}</span>${r.days ? `<span class="ctd-day">${esc(r.days)}</span>` : ''}${isStale(r) ? `<span class="ctd-old-b">⚠️ ${esc(String(r.ref).slice(0, 4))}년 자료</span>` : ''}</summary>
<div class="ctbody">
${isStale(r) ? `<p class="ctwarn">⚠️ <b>이 코스 정보는 ${esc(String(r.ref).slice(0, 10))} 기준입니다.</b> 지자체가 그 뒤로 공공데이터를 갱신하지 않아, <b>지금은 운행하지 않거나 코스·요금이 바뀌었을 수 있습니다.</b> 가시기 전에 아래 문의처나 공식 안내로 꼭 확인하세요.</p>` : ''}
${r.spots.length ? `<p><b>코스</b> ${r.spots.map(esc).join(' → ')}</p>` : ''}
${r.board.length ? `<p><b>타는 곳</b> ${r.board.map(esc).join(' · ')}</p>` : ''}
${(r.open || r.mins) ? `<p><b>운행</b> ${esc(r.open)}${r.close ? '~' + esc(r.close) : ''}${r.mins ? ` · 약 ${r.mins}분 소요` : ''}${r.mode ? ` · ${esc(r.mode)}` : ''}</p>` : ''}
${r.fee.length ? `<p><b>요금</b> ${r.fee.map(f => esc(fixFee(f))).join(' · ')}${r.feeNote ? ` <span class="note">(${esc(r.feeNote)})</span>` : ''}</p>` : ''}
${r.tel ? `<p><b>문의</b> ${esc(r.tel)}</p>` : ''}
${r.note.length ? `<p class="note">${r.note.map(esc).join(' · ')}</p>` : ''}
${r.hp ? `<p><a href="${esc(/^https?:/.test(r.hp) ? r.hp : 'http://' + r.hp)}" target="_blank" rel="noopener">공식 안내 →</a></p>` : ''}
<p class="note">${r.src
  ? `${esc(String(r.ref || '').slice(0, 10))} 공식 홈페이지에서 직접 확인 · <a href="${esc(r.src)}" target="_blank" rel="noopener">출처</a>`
  : `자료 기준일 ${esc(String(r.ref || '').slice(0, 10) || '표기 없음')} · 행정안전부 표준데이터`}</p>
</div></details>`;

    const ctFaq = [
      ['시티투어 버스는 아무나 탈 수 있나요?', '대부분 예약 없이 탈 수 있지만, 좌석이 정해진 코스는 미리 신청을 받습니다. 코스마다 다르니 위 목록의 문의 전화로 확인하시는 편이 안전합니다.'],
      ['요금은 얼마인가요?', `코스마다 다릅니다. 어린이·경로·장애인 할인이 있는 곳이 많고, 무료로 운행하는 지역도 있습니다. 이 페이지에는 지자체가 공개한 요금을 그대로 옮겨 두었습니다. 기준일은 코스마다 달라 각 코스 안에 적어 두었습니다(${refOldest} ~ ${refNewest}).`],
      ['정보가 오래된 코스도 있나요?', `시티투어 정보는 지자체가 공공데이터포털에 올린 것을 옮기는데, 갱신 주기가 지자체마다 다릅니다. ${ovNames ? `${ovNames}은 공공데이터가 너무 오래돼 저희가 공식 홈페이지에서 직접 확인해 옮겼습니다. ` : ''}나머지 중 ${staleN}개 코스는 2년이 넘은 자료라 ⚠️ 표시와 기준일을 붙여 두었으니, 운행 여부를 문의처에 먼저 확인하세요.`],
      ['축제 가는 날에도 운행하나요?', '운행 요일이 정해져 있어 축제 날짜와 안 맞을 수 있습니다. 위에서 그 지역 코스의 운행 요일을 먼저 보시고, 축제 일정과 겹치는지 확인하세요.']
    ];
    const content = `<main><div class="wrap">
<h1 style="font-size:1.5rem;margin-bottom:6px">전국 시티투어 버스 ${ct.length}개 코스 — 차 없이 가는 지역 여행</h1>
<p class="note">지자체가 운영하는 시티투어 코스를 시·도별로 정리했습니다. 코스 경유지·타는 곳·운행 요일·요금·문의처를 한곳에 모았습니다.</p>
<p style="margin:6px 0 14px;color:#4b5563;font-size:.95rem">축제나 오일장에 <b>차 없이</b> 가려면 시티투어가 가장 현실적인 방법일 때가 많습니다. 역·터미널에서 출발하는 코스가 많고, 요금도 대개 3,000~5,000원 선입니다.</p>
<div class="ctnav">${sidos.map(s => `<a href="#ct-${esc(s)}">${esc(s)} ${by[s].length}</a>`).join('')}</div>
${sidos.map(s => {
  const ov = ctOvSido[s];
  const st = by[s].filter(isStale);
  // 직접 확인한 시·도는 «그렇게 말한다». 경고가 아니라 근거다.
  const ex = ov && ov.extra ? Object.entries(ov.extra) : [];
  const banner = ov
    ? `<p class="ctok">✅ <b>${esc(s)}${josaIGa(s)} ${esc(ov.checked)}에 공식 홈페이지에서 직접 확인한 내용입니다.</b> 공공데이터에는 아직 옛 코스가 올라와 있어 저희가 따로 확인해 옮겼습니다.${ov.src ? ` <a href="${esc(ov.src)}" target="_blank" rel="noopener">공식 코스안내 →</a>` : ''}</p>
${ex.length ? `<div class="ctex">${ex.map(([k, v]) => `<p><b>${esc(k)}</b> ${esc(v)}</p>`).join('')}</div>` : ''}`
    // ⚠️ 조사를 붙일 땐 받침을 본다 — 「대전가」가 나왔었다(대전=받침 있음 → 이).
    : st.length === by[s].length
      ? `<p class="ctwarn">⚠️ <b>${esc(s)} 코스는 전부 ${esc(String(st[0].ref).slice(0, 10))} 기준 자료입니다.</b> ${esc(s)}${josaIGa(s)} 공공데이터를 그 뒤로 갱신하지 않았습니다 — 지금 운행하는 코스와 다를 수 있으니 <b>공식 안내를 먼저 보세요.</b>${st[0].hp ? ` <a href="${esc(/^https?:/.test(st[0].hp) ? st[0].hp : 'http://' + st[0].hp)}" target="_blank" rel="noopener">${esc(st[0].hp)} →</a>` : ''}</p>`
      : (st.length ? `<p class="ctwarn">⚠️ 이 지역 ${by[s].length}개 중 <b>${st.length}개</b>가 2년이 넘은 자료입니다. 카드마다 기준일을 적어 두었습니다.</p>` : '');
  return `<h2 class="sec" id="ct-${esc(s)}">${esc(s)} — ${by[s].length}개 코스</h2>
${banner}
${by[s].sort((a, b) => (a.city + a.course).localeCompare(b.city + b.course)).map(card).join('')}`;
}).join('')}

<h2 class="sec">같이 보면 좋은 것</h2>
<div class="frel2">
<a href="/jangteo/">🏮 오늘 서는 오일장</a>
<a href="/${CUR_MONTH_KEY}/">📅 이번 달 축제</a>
<a href="/trip-cost/">🧮 여행비용 계산기</a>
<a href="/trails/">🥾 걷기 좋은 길</a>
</div>
<style>.frel2{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
.frel2 a{background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;font-size:.88rem;padding:9px 15px;border-radius:999px;text-decoration:none}</style>

<h2 class="sec">자주 묻는 것</h2>
${ctFaq.map(q => `<p><b>${esc(q[0])}</b><br>${esc(q[1])}</p>`).join('')}
<p class="note" style="margin-top:16px">데이터 출처: 행정안전부 「전국시티투어정보표준데이터」(공공데이터포털). <b>기준일은 코스마다 다릅니다</b>(${refOldest} ~ ${refNewest}) — 지자체가 각자 갱신하기 때문입니다. 2년이 넘은 ${staleN}개 코스에는 ⚠️ 표시를 붙였습니다. 운행 요일·요금·코스는 바뀔 수 있으니 방문 전 문의 전화로 확인하세요.</p>
<style>
.ctnav{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 18px}
.ctnav a{background:#f4faf8;border:1.5px solid #dcefeb;border-radius:999px;padding:6px 13px;font-size:.86rem;font-weight:700;color:#0a6c63;text-decoration:none}
.ctd{background:#fff;border:1px solid #e5e7eb;border-radius:12px;margin-bottom:8px;padding:2px 14px}
.ctd summary{cursor:pointer;padding:11px 0;font-size:.95rem;color:#374151}
.ctd summary b{color:#0f766e}
.ctc{color:#6b7280;font-weight:600;font-size:.86rem;margin-left:6px}
.ctd-day{display:inline-block;background:#eef7f5;color:#0a6c63;border-radius:6px;padding:1px 7px;font-size:.78rem;font-weight:700;margin-left:6px}
.ctd-old{border-color:#fed7aa;background:#fffdf9}
.ctd-old-b{display:inline-block;background:#fff7ed;color:#9a3412;border:1px solid #fed7aa;border-radius:6px;padding:1px 7px;font-size:.78rem;font-weight:800;margin-left:6px}
.ctwarn{background:#fff7ed;border:1.5px solid #fed7aa;border-radius:10px;padding:11px 13px;margin:8px 0 12px;color:#7c2d12;font-size:.9rem;line-height:1.65}
.ctwarn b{color:#9a3412}
.ctwarn a{color:#9a3412;font-weight:800}
.ctok{background:#f2fbfa;border:1.5px solid #cfe9e3;border-radius:10px;padding:11px 13px;margin:8px 0 10px;color:#0a6c63;font-size:.9rem;line-height:1.65}
.ctok b{color:#0a5d55}
.ctok a{color:#0a6c63;font-weight:800}
.ctex{background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:10px 14px;margin:0 0 12px;font-size:.88rem;line-height:1.7;color:#4b5563}
.ctex p{margin:3px 0}
.ctex b{display:inline-block;min-width:52px;color:#0f766e}
.ctbody{padding:2px 0 12px;font-size:.9rem;line-height:1.7;color:#4b5563}
.ctbody p{margin:4px 0}
.ctbody b{color:#374151}
</style>
</div></main>`;
    const ctLd = `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: ctFaq.map(q => ({ '@type': 'Question', name: q[0], acceptedAnswer: { '@type': 'Answer', text: q[1] } }))
    })}</script>`;
    writePage('citytour', layout(
      `전국 시티투어 버스 ${ct.length}개 코스 — 요금·타는 곳·운행 요일 총정리 | ${SITE_NAME}`,
      `지자체가 운영하는 시티투어 ${ct.length}개 코스를 시·도별로. 코스 경유지와 타는 곳, 운행 요일, 요금, 문의처까지 한 페이지에. 차 없이 축제·오일장 가는 가장 현실적인 방법입니다.`,
      '/citytour/', content, { jsonld: ctLd }));
    CITYTOUR_URLS.push('/citytour/');
    console.log(`✓ 시티투어 — ${ct.length}개 코스 · 시·도 ${sidos.length}곳 · 기준일 ${refOldest}~${refNewest} · ⚠️2년 초과 ${staleN}개`);
  }
}

const AUTHOR_NAME = '축제모아 편집팀';
const EDITORIAL_URL = '/editorial/';
const LAST_REVIEWED = '2026-07-27'; // 신뢰 블록(저자·출처·고지) 최종 검수일
// ⚠️ LAST_REVIEWED 를 그대로 「최종 수정」으로 찍으면 «작성일보다 빠른 수정일»이 나온다.
//    2026-09-11 실측: 블로그 42장 중 34장이 그랬다(9월에 쓴 글이 7월에 수정된 것처럼 보임).
//    글마다 «작성일과 검수일 중 늦은 쪽»을 쓴다.
const reviewedOf = d => (String(d || '') > LAST_REVIEWED ? String(d) : LAST_REVIEWED);

// 참고 자료 — 실존이 확인된 기관 도메인 루트만 사용한다. 세부 경로는 쓰지 않는다.
const REF_NATIONAL = [
  ['https://www.visitkorea.or.kr/', '한국관광공사', '전국 축제·관광 정보 원천 데이터(TourAPI) 제공 기관'],
  ['https://www.mcst.go.kr/', '문화체육관광부', '문화관광축제 지정·관광 정책 주관 부처'],
  ['https://www.data.go.kr/', '공공데이터포털', '축제·반려동물 동반·무장애 정보 개방 데이터 원본']
];
const POST_REFS = {
  // 이주의 축제모아 Vol.16 — TOP5 날짜·장소를 교차 확인한 보도·공식 페이지(2026-12-31 확인)
  'chukjemoa-weekly-vol16': [
    ['https://www.busan.go.kr/news/totalnews01/view?dataNo=73640', '부산시', '제13회 해운대 빛축제 2026년 11월 28일~2027년 1월 10일 구남로·해운대해수욕장 일원, 무료'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=488467', '스페셜타임스', '해운대 빛축제 11월 28일~1월 10일, 18:00~23:00, 무료, 주말 체험(한국관광공사 정보)'],
    ['https://mediahub.seoul.go.kr/archives/2020365', '서울시 미디어허브', '2026 서울빛초롱축제 12월 11일~2027년 1월 31일 52일, 청계광장~삼일교 약 1.2km, 18~23시'],
    ['https://korean.visitkorea.or.kr/kfes/detail/fstvlDetail.do?cmsCntntsId=1095732', '한국관광공사', '2026 서울빛초롱축제 2026.12.11~2027.1.31, 매일 18~23시'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=491351', '스페셜타임스', '양평빙송어축제 2026년 12월 5일~2027년 3월 7일 봉상2리 일원, 10:00~17:00, 유료(한국관광공사 정보)'],
    ['https://www.news-wa.com/article/travel/tour-korea/2026/11/30/20261130500039', '뉴스와', '양평빙송어축제 2026년 12월 5일부터 3월 7일까지 봉상2리 일원'],
    ['https://mediahub.seoul.go.kr/archives/2020347', '서울시 미디어허브', '2026 광화문 마켓 12월 11일~1월 10일 31일간, 광화문광장 남측·세종로공원, 무료, 일~목 17:30~22:00·금토 22:30'],
    ['https://mediahub.seoul.go.kr/archives/2020337', '서울시 미디어허브', '서울라이트 광화문 미디어파사드 12월 11일~2027년 1월 3일 매일 상영, 광화문 마켓은 1월 10일까지'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=497049', '스페셜타임스', '제4회 온천천 빛축제 2026년 12월 18일~2027년 2월 10일 동래역 하부~수안초 앞, 17~23시, 무료(한국관광공사 정보)'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=499299', '스페셜타임스', '수성빛예술제 2026년 12월 24일~2027년 1월 3일 수성못, 17~22시, 무료(한국관광공사 정보)'],
    ['https://www.imaeil.com/page/view/2026122310022649606', '매일신문', '제8회 수성빛예술제 24일 개막, 내년 1월 3일까지 11일간 수성못 일원'],
    ['https://www.wikitree.co.kr/articles/1143785', '위키트리', '2027년 1월 1일(금)~3일(일) 신정 연휴'],
    ['https://dallyeok.com/holiday/2027/', '달력', '새해 첫날(1월 1일)은 대체공휴일이 적용되지 않는 공휴일']
  ],
  // 이주의 축제모아 Vol.15 — TOP5 날짜·장소를 교차 확인한 보도·공식 페이지(2026-12-24 확인)
  'chukjemoa-weekly-vol15': [
    ['https://www.mcst.go.kr/site/s_culture/festival/festivalList.jsp?pCurrentPage=3', '문화체육관광부', '2026 함평 겨울빛축제 12월 18~31일 함평엑스포공원·함평읍 시가지, 16~21시'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=497053', '스페셜타임스', '함평 겨울빛축제 12월 18~31일 함평엑스포공원 및 읍 시가지, 16~21시, 무료(한국관광공사 정보)'],
    ['https://www.wikitree.co.kr/articles/1182961', '위키트리', '함평 겨울빛축제 18~31일, 25일 정동하·31일 경서 공연'],
    ['https://mediahub.seoul.go.kr/archives/2020347', '서울시 미디어허브', '2026 광화문 마켓 12월 11일~2027년 1월 10일 광화문광장 남측·세종로공원, 무료, 31일 0시 30분까지 연장'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=487993', '스페셜타임스', '울산 크리스마스 마켓 11월 27일~12월 26일 울산대공원 풍차 일원, 18~22시, 성탄 주간 12월 23~26일 나흘 운영'],
    ['https://www.newsis.com/view/NISX20261221_0003917348', '뉴시스', '울산 성남동 눈꽃축제 24~27일, 26일 크리스마스 합창대회·27일 마지막 날'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=494352', '스페셜타임스', '청계천의 빛 12월 11~31일 청계광장, 올해 12회째'],
    ['https://popga.co.kr/content/magazine/629', '팝가', '청계천의 빛 2026 12월 11~31일 18:00~22:00 청계광장 일대 무료'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=498856', '스페셜타임스', 'ACC 윈터 페스타 12월 18~27일 국립아시아문화전당 아시아문화광장, 17~21시, 무료(회전목마 1,000원)'],
    ['https://korean.visitkorea.or.kr/kfes/detail/fstvlDetail.do?cmsCntntsId=4271041', '한국관광공사', 'ACC 윈터 페스타 2026.12.18~12.27, 어린이극장 크리스마스 특별공연 25~27일'],
    ['https://www.wikitree.co.kr/articles/1180197', '위키트리', '2026년 성탄절 12월 25일(금), 25~27일 3일 연휴'],
    ['https://dallyeok.com/holiday/xmas/2026/', '달력', '2026년 성탄절 평일이라 대체공휴일 없음']
  ],
  // 이주의 축제모아 Vol.14 — TOP5 날짜·장소를 교차 확인한 보도·공식 페이지(2026-12-17 확인)
  'chukjemoa-weekly-vol14': [
    ['https://english.visitkorea.or.kr/enu/ATR/SI_EN_3_2_1.jsp?cid=3432658', '한국관광공사', '2026 함평 겨울빛축제 12월 18~31일 함평엑스포공원·함평읍 시가지, 16~21시, 야간경관은 2027년 1월 17일까지'],
    ['https://news.mtn.co.kr/article/2026121418021968282', '머니투데이방송', '함평 겨울빛축제 18~31일 엑스포공원·읍 시가지, 올해 3회째'],
    ['https://www.wikitree.co.kr/articles/1182961', '위키트리', '함평 겨울빛축제 거리 공연 18~20일·24~27일'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=487993', '스페셜타임스', '울산 크리스마스 마켓 11월 27일~12월 26일 울산대공원 풍차 일원, 18~22시, 무료'],
    ['https://info.koreacharts.com/tour/3578130/contents.html', '코리아차트', '울산 크리스마스 마켓 평소 금·토 운영, 성탄 주간 12월 23~26일 나흘 운영'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=487431', '스페셜타임스', '크리스마스 빌리지 부산 2026 11월 26일~12월 25일 영화의전당, 유료, 평일 16~22시·주말 11~22시'],
    ['https://www.busan.go.kr/eng/bsnews01/1766202', '부산광역시', 'Christmas Village Busan 2026 영화의전당 야외광장 11월 26일~12월 25일'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=493848', '스페셜타임스', '광화문 마켓 12월 11일~2027년 1월 10일 광화문광장·세종로공원, 일~목 17:30~22:00·금토 17:30~22:30, 무료'],
    ['https://mediahub.seoul.go.kr/archives/2020346', '서울시 미디어허브', '2026 서울윈터페스티벌 광화문 마켓 12월 11일~2027년 1월 10일, 서울빛초롱축제 18~23시'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=494352', '스페셜타임스', '청계천의 빛 12월 11~31일 청계광장 일대, 18~22시, 무료, 경향신문사 주최'],
    ['https://news.mtn.co.kr/article/2026120810443655557', '머니투데이방송', '2026 ACC 윈터 페스타 12월 18~27일 아시아문화광장'],
    ['https://www.wikitree.co.kr/articles/1180197', '위키트리', '2026년 성탄절 12월 25일(금), 25~27일 3일 연휴']
  ],
  // 이주의 축제모아 Vol.13 — TOP5 날짜·장소를 교차 확인한 보도·공식 페이지(2026-12-10 확인)
  'chukjemoa-weekly-vol13': [
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=488467', '스페셜타임스', '해운대 빛축제(제13회) 11월 28일~2027년 1월 10일 구남로·해운대해수욕장 일대, 18~23시, 무료'],
    ['https://www.news-wa.com/article/travel/tour-korea/2026/11/30/20261130500039', '뉴스와', '양평빙송어축제 12월 5일~2027년 3월 7일 양평 수미마을(봉상2리), 10~17시, 유료'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=493852', '스페셜타임스', '서울빛초롱축제 12월 11일~2027년 1월 31일 청계광장~삼일교, 18~23시, 무료'],
    ['https://www.heraldk.com/article/2026120318410752787', '헤럴드경제', '서울빛초롱축제·광화문 마켓 12월 11일 개막, 12월 12일 서울윈터페스티벌 개막식'],
    ['https://korean.visitkorea.or.kr/kfes/detail/fstvlDetail.do?cmsCntntsId=1095732', '한국관광공사', '2026 서울빛초롱축제 안내(12월 11일~2027년 1월 31일, 청계천)'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=487993', '스페셜타임스', '울산 크리스마스 마켓 11월 27일~12월 26일 울산대공원 풍차 일대, 18~22시, 무료, 금·토 운영'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=487431', '스페셜타임스', '크리스마스 빌리지 부산 2026 11월 26일~12월 25일 영화의전당, 유료 티켓'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=493849', '스페셜타임스', '논산양촌곶감축제(제24회) 12월 11~13일 양촌리 체육공원, 10~18시']
  ],
  // 이주의 축제모아 Vol.12 — TOP5 날짜·장소를 교차 확인한 보도·공식 페이지(2026-12-03 확인)
  'chukjemoa-weekly-vol12': [
    ['https://www.news-wa.com/article/travel/tour-korea/2026/11/16/20261116500022', '뉴스와', '해운대 빛축제 11월 28일~2027년 1월 10일 해운대해수욕장·구남로, 18~23시, 무료'],
    ['https://www.news-wa.com/article/travel/tour-korea/2026/11/30/20261130500039', '뉴스와', '양평빙송어축제 12월 5일~2027년 3월 7일 양평 수미마을(봉상2리), 10~17시, 유료'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=487431', '스페셜타임스', '크리스마스 빌리지 부산 2026 11월 26일~12월 25일 영화의전당, 유료 입장'],
    ['https://popga.co.kr/content/magazine/506', '팝가', '크리스마스 빌리지 부산 2026 운영시간·입장권'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=487993', '스페셜타임스', '울산 크리스마스 마켓 11월 27일~12월 26일 울산대공원 정문 풍차 일대, 무료'],
    ['https://www.newsfun.kr/news/articleView.html?idxno=225591', '뉴스펀', '2026 유성온천 크리스마스축제 12월 4~6일 유림공원, 개막일 드론 1,500대'],
    ['https://www.webeconomy.co.kr/news/articleView.html?idxno=2397570', '웹이코노미', '2026 광복로 겨울빛 트리축제 12월 4일~2027년 1월 31일'],
    ['https://news.knn.co.kr/news/article/193611', 'KNN', '2026 부산브릿지마라톤 12월 6일(참가 대회라 TOP5 제외)']
  ],
  // 이주의 축제모아 Vol.11 — TOP5 날짜·장소를 교차 확인한 보도·공식 페이지(2026-11-26 확인)
  'chukjemoa-weekly-vol11': [
    ['https://www.paju.go.kr/tour/festival/festival02/festival02_2/festival02_2_01/festival02_2_01_01.jsp', '파주시', '파주장단콩축제 11월 27~29일 임진각 광장, 27일 14시 개막'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=487431', '스페셜타임스', '크리스마스 빌리지 부산 2026 11월 26일~12월 25일 영화의전당, 유료 입장'],
    ['https://popga.co.kr/content/magazine/506', '팝가', '크리스마스 빌리지 부산 2026 운영시간·입장권 가격'],
    ['https://www.news-wa.com/amp/travel/tour-korea/2026/11/16/20261116500022', '뉴스와', '제13회 해운대 빛축제 11월 28일~2027년 1월 10일 해운대해수욕장·구남로'],
    ['https://kbmaeil.com/article/20261114500031', '경북매일', '해운대 빛축제 11월 28일 점등'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=487429', '스페셜타임스', '2026 울산문화박람회 11월 26~29일 유에코(UECO)'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=487432', '스페셜타임스', '2026 단단단페스티벌 11월 26~28일 강릉단오제전수교육관, 무료'],
    ['https://supple.kr/news/cmw8lt4v4jwbwal9p4rgtjuo0', '연합뉴스(서플)', '단단단페스티벌 26일 개막, 사전 예매·현장 접수'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=482784', '스페셜타임스', '2026 포천 펫스타 11월 14일 포천아트밸리(이번 호 제외 근거)']
  ],
  // 이주의 축제모아 Vol.10 — TOP5 날짜·장소를 교차 확인한 보도·공식 페이지(2026-11-19 확인)
  'chukjemoa-weekly-vol10': [
    ['https://kbmaeil.com/article/20261109500531', '경북매일', '2026 포항국제불빛축제 11월 19~21일 영일대해수욕장·해오름대교·송도 일원, 21일 국제불꽃쇼'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=485098', '스페셜타임스', '무안 YD 페스티벌 11월 20~22일 남악중앙공원'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=485491', '스페셜타임스', '순창 KOREA 떡볶이 페스타 11월 21~22일 순창발효테마파크 일원'],
    ['https://www.koreadaily.com/article/20261103120100184', '코리아데일리', '순창 코리아 떡볶이 페스타 21~22일 프로그램'],
    ['https://www.kocca.kr/kocca/koccanews/reportview.do?nttNo=1232', '한국콘텐츠진흥원', '게임문화축제 2026 11월 19~22일 벡스코 제2전시장(지스타 기간)'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=485496', '스페셜타임스', '2026 보드게임페스타(시즌2) 11월 21~22일 세텍 1·2전시실'],
    ['https://www.ktriptips.com/kor/festival/2789700', '한국관광 정보(ktriptips)', '운정호수공원 불꽃축제 2026 — 불꽃쇼는 10월 31일, 불빛정원 점등 12월 31일까지(이번 호 제외 근거)']
  ],
  // 이주의 축제모아 Vol.9 — TOP5 날짜·장소를 교차 확인한 보도·공식 페이지(2026-11-12 확인)
  'chukjemoa-weekly-vol9': [
    ['https://news.tf.co.kr/read/ogmeta/2382266.htm', '더팩트', '제2회 코리아 그랜드 페스티벌 10월 29일~11월 15일 전국, 31일 안동 원도심 통합 개막식'],
    ['https://www.wikitree.co.kr/articles/1170816', '위키트리', '2026 코리아 그랜드 페스티벌 안동 개막·18일간 4만 개사 참여'],
    ['https://mediahub.seoul.go.kr/archives/2019615', '내 손안에 서울', '2026 남산 나이트 페스티벌 10월 23일~11월 14일 매주 금·토 남산공원 일대'],
    ['https://www.kbmaeil.com/article/20261105500133', '경북매일', '2026 영주사과축제 서울 청계광장 행사 홍보'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=482348', '스페셜타임스', '영주 사과축제 11월 13~15일 서울 청계광장'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=482784', '스페셜타임스', '포천펫스타 11월 14일 포천아트밸리'],
    ['https://www.inews24.com/view/2017357', '아이뉴스24', '2026 수성국제비엔날레 10월 27일~11월 22일 수성못 상화동산 일원']
  ],
  // 이주의 축제모아 Vol.8 — TOP5 날짜·장소를 교차 확인한 보도·공식 페이지(2026-11-05 확인)
  'chukjemoa-weekly-vol8': [
    ['https://www.wikitree.co.kr/articles/1169596', '위키트리', '제26회 마산가고파국화축제 10월 31일~11월 8일 3·15해양누리공원·마산해양신도시 일원'],
    ['https://www.imaeil.com/page/view/2026101607051923639', '매일신문', '2026 마산가고파국화축제 일정·주차 5,500면'],
    ['https://www.mcst.go.kr/site/s_culture/festival/festivalView.jsp?pSeq=11935', '문화체육관광부 지역축제', '부산불꽃축제 11월 7일 광안리해수욕장·해운대·이기대 일원'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=480599', '스페셜타임스', '제21회 부산불꽃축제 11월 7일 프로그램·관람석'],
    ['https://mcst.go.kr/site/s_culture/festival/festivalView.jsp?pSeq=12036', '문화체육관광부 지역축제', '2026 구미라면축제 11월 6~8일 구미역·역전로 일원'],
    ['https://www.wikitree.co.kr/articles/1165422', '위키트리', '구미라면축제 기간 카카오 T 셔틀 7개 노선'],
    ['https://www.kbmaeil.com/article/20261026500196', '경북매일', '제20회 청송사과축제 11월 4~8일 용전천 현비암 일원'],
    ['https://news.tf.co.kr/read/ogmeta/2380383.htm', '더팩트', '청송사과축제 20주년 5일간 개최·블랙이글스 에어쇼'],
    ['https://www.mcst.go.kr/site/s_culture/festival/festivalView.jsp?pSeq=13555', '문화체육관광부 지역축제', '제23회 부여국화축제 10월 30일~11월 8일 궁남지 일원'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=478256', '스페셜타임스', '부여국화축제 일정·테마공간']
  ],
  // 이주의 축제모아 Vol.7 — TOP5 날짜·장소를 교차 확인한 보도·공식 페이지(2026-10-29 확인)
  'chukjemoa-weekly-vol7': [
    ['https://www.inews24.com/view/2014943', '아이뉴스24', '익산 천만송이 국화축제 10월 23일~11월 1일 중앙체육공원·신흥근린공원·익산역 일원'],
    ['https://www.mcst.go.kr/site/s_culture/festival/festivalView.jsp?pSeq=13374', '문화체육관광부 지역축제', '여수밤바다 불꽃축제 10월 31일 여수세계박람회장 일원'],
    ['https://www.pressian.com/pages/articles/2026080417310951825', '프레시안', '2026 여수밤바다 불꽃축제 10월 31일 박람회장으로 장소 변경'],
    ['https://www.imaeil.com/page/view/2026101607051923639', '매일신문', '2026 마산가고파국화축제 10월 31일~11월 8일 3·15해양누리공원 일대'],
    ['https://www.ajunews.com/view/20261027105422457', '아주경제', '홍성글로벌바비큐페스티벌 10월 29일~11월 1일 홍주성 일원'],
    ['https://www.mcst.go.kr/site/s_culture/festival/festivalView.jsp?pSeq=13333', '문화체육관광부 지역축제', '제23회 예산사과축제 10월 30~31일 예당호 출렁다리 일원']
  ],
  // 이주의 축제모아 Vol.6 — TOP5 날짜·장소를 교차 확인한 보도(2026-10-22 확인)
  'chukjemoa-weekly-vol6': [
    ['https://news-wa.com/article/travel/tour-korea/2026/10/12/20261012500016', '뉴스와', '2026 김천김밥축제 10월 23~25일 직지문화공원·사명대사공원 일원'],
    ['https://www.reportera.co.kr/travel/dreampark-chrysanthemum-festival/', '리포테라', '드림파크 국화축제 10월 16~25일 드림파크 야생화단지'],
    ['https://news.mtn.co.kr/news-detail/2026092909314591259', '머니투데이방송', '제18회 강릉커피축제 10월 21~25일 강릉커피거리 일원'],
    ['https://news.mtn.co.kr/article/2026101913205897639', '머니투데이방송', '원주만두축제 10월 23~25일 원주천·문화의거리 일원'],
    ['https://inews24.com/view/2010469', '아이뉴스24', '2026 여주오곡나루축제 10월 23~25일 신륵사 관광지 일원']
  ],
  // 이주의 축제모아 Vol.5 — TOP5 날짜·장소를 교차 확인한 보도(2026-10-15 확인)
  'chukjemoa-weekly-vol5': [
    ['https://www.wikitree.co.kr/articles/1162266', '위키트리', '2026 대전빵축제 10월 17~18일 엑스포과학공원 한빛탑 일대'],
    ['https://news.tf.co.kr/read/ogmeta/2370707.htm', '더팩트', '제30회 봉화송이축제 10월 15~18일 내성천 일원'],
    ['https://news.mtn.co.kr/news-detail/2026091512570826671', '머니투데이방송', '양양송이연어축제 10월 16~18일 남대천 둔치'],
    ['https://kbmaeil.com/article/20260928500335', '경북매일', '포항 낙화의 밤 10월 9·10·17일 포항운하'],
    ['https://www.reportera.co.kr/travel/ulsan-whale-festival-30th-anniversary-party/', '리포테라', '제30회 울산고래축제 10월 15~18일 장생포 고래문화특구'],
    ['https://www.heraldk.com/article/2026061014512973648', '헤럴드경제', '제13회 칠곡낙동강평화축제 10월 15~18일 칠곡보생태공원']
  ],
  // 이주의 축제모아 Vol.4 — TOP5 날짜·장소를 교차 확인한 보도(2026-10-08 확인)
  'chukjemoa-weekly-vol4': [
    ['https://www.newspim.com/news/view/20260827001239', '뉴스핌', '2026 대전 동구동락 축제 10월 9~11일 소제동 일원'],
    ['https://m.joongdo.co.kr/view.php?key=20260928010008300', '중도일보', '제33회 증평인삼골축제 10월 8~11일 보강천 체육공원'],
    ['https://www.wikitree.co.kr/articles/1160361', '위키트리', '2026 나주영산강축제 10월 7~11일 영산강정원'],
    ['https://www.fnnews.com/news/202610050932221859', '파이낸셜뉴스', '횡성한우축제 10월 7~11일 섬강둔치'],
    ['https://www.ftimes.kr/news/articleView.html?idxno=40045', 'FT스포츠', '제72회 백제문화제 10월 3~11일 공주·부여'],
    ['https://www.ajunews.com/view/20260929142709711', '아주경제', '부여 백제문화제 프로그램(9일 역사문화행렬)'],
    ['https://publicholidays.co.kr/ko/2026-dates/', 'publicholidays.co.kr', '2026년 한글날 10월 9일(금)']
  ],
  // 이주의 축제모아 Vol.3 — TOP5 날짜·장소·프로그램을 교차 확인한 보도(2026-10-02 확인)
  'chukjemoa-weekly-vol3': [
    ['https://koreatopnews.net/news/article.html?no=420886', '코리아탑뉴스', '2026 지상군페스티벌 10월 1~5일 계룡대 개최'],
    ['https://www.ftimes.kr/news/articleView.html?idxno=40045', 'FT스포츠', '제72회 백제문화제 10월 3~11일 공주·부여'],
    ['https://www.ajunews.com/view/20260929142709711', '아주경제', '부여 백제문화제 프로그램(9일 역사문화행렬)'],
    ['https://www.gukjenews.com/news/articleView.html?idxno=3687570', '국제뉴스', '제26회 소래포구축제 10월 2~4일'],
    ['https://www.specialtimes.co.kr/news/articleView.html?idxno=466844', '스페셜타임스', '제28회 김제지평선축제 10월 1~5일 벽골제'],
    ['https://www.kmib.co.kr/article/view_amp.asp?arcid=9000018270', '국민일보', '2026 강남페스티벌 10월 3~5일 도산대로'],
    ['https://www.vegannews.co.kr/news/article.html?no=389153', '비건뉴스', '개천절 대체공휴일 10월 5일']
  ],
  'boryeong-mud-guide': [
    ['https://www.brcn.go.kr/', '보령시청', '보령머드축제 개최 지자체 공식 홈페이지']
  ],
  'muju-firefly-festival-guide': [
    ['https://www.muju.go.kr/', '무주군청', '무주반딧불축제 개최 지자체 공식 홈페이지']
  ],
  'jangheung-water-festival-guide': [
    ['https://www.jangheung.go.kr/', '장흥군청', '정남진 장흥 물축제 개최 지자체 공식 홈페이지']
  ],
  'andong-mask-dance-festival-guide': [
    ['https://www.andong.go.kr/', '안동시청', '안동국제탈춤페스티벌 개최 지자체 공식 홈페이지']
  ],
  'summer-water-festivals-2026': [
    ['https://www.jangheung.go.kr/', '장흥군청', '정남진 장흥 물축제 개최 지자체'],
    ['https://www.brcn.go.kr/', '보령시청', '보령머드축제 개최 지자체'],
    ['https://www.bonghwa.go.kr/', '봉화군청', '봉화 은어축제 개최 지자체']
  ],
  'ojang-train-trip-course': [
    ['https://www.seongnam.go.kr/', '성남시청', '모란민속5일장 소재 지자체 공식 홈페이지'],
    ['https://www.yesan.go.kr/', '예산군청', '예산장 소재 지자체 공식 홈페이지'],
    ['https://www.korail.com/', '한국철도공사(코레일)', '열차 시각·승차권 확인']
  ],
  'pet-friendly-festival-guide': [
    ['https://www.animal.go.kr/', '동물보호관리시스템(농림축산식품부)', '반려동물 등록·동반 관련 공식 정보']
  ]
};

function metaBlock(date) {
  return `<div class="meta">
<span class="by">${AUTHOR_NAME}</span>
<span>최초 작성 ${date}</span>
<span>최종 수정 ${reviewedOf(date)}</span>
<span><a href="${EDITORIAL_URL}">편집 원칙 보기</a></span>
</div>`;
}

const SCHEDULE_NOTICE = `<div class="notice">
<b>일정 확인 안내</b> — 축제 일정·요금·프로그램은 기상 상황이나 주최 측 사정으로 변경되거나 취소될 수 있습니다. 이 글의 정보는 작성 시점을 기준으로 정리한 것이므로, <b>방문 전 반드시 주최 측 공식 채널(지자체 홈페이지·축제 공식 홈페이지·대표 전화)에서 최종 일정을 확인</b>하시기 바랍니다. 잘못된 정보를 발견하시면 <a href="/contact/">문의 페이지</a>로 알려주세요.
</div>`;

function refsBlock(slug) {
  const list = REF_NATIONAL.concat(POST_REFS[slug] || []);
  return `<div class="refs">
<h3>참고 자료</h3>
<ul>
${list.map(r => `<li><a href="${r[0]}" target="_blank" rel="noopener nofollow">${esc(r[1])}</a> — ${esc(r[2])}</li>`).join('\n')}
</ul>
<p class="note" style="margin:10px 0 0">축제 일정·장소·요금·반려동물 동반·무장애 정보는 한국관광공사 TourAPI 등 공공데이터를 기준으로 정리하며 주기적으로 갱신합니다. 수집·검증 기준은 <a href="${EDITORIAL_URL}">편집 원칙</a>에 정리해 두었습니다.</p>
</div>`;
}

function articleLd(p) {
  return `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: p.title,
    description: p.desc,
    inLanguage: 'ko',
    datePublished: p.date,
    dateModified: reviewedOf(p.date),
    author: { '@type': 'Organization', name: AUTHOR_NAME, url: SITE + EDITORIAL_URL },
    publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE + '/' },
    mainEntityOfPage: { '@type': 'WebPage', '@id': SITE + '/blog/' + p.slug + '/' }
  })}</script>`;
}

// ---------- 💌 이주의 축제모아 구독 신청 상자 (2026-10-02) ----------
// 지금은 «주소만 모은다». 발송은 구독자가 생긴 뒤 발송 서비스를 붙일 때 시작 — 문구도 그렇게 정직하게 쓴다.
// 저장은 api/subscribe.js → Supabase(aeo-app) newsletter_subscribers. 동의 문구를 바꾸면 api/subscribe.js 의
// CONSENT_VERSION 과 /privacy/ 7항도 같이 바꿀 것.
const isWeekly = p => /^chukjemoa-weekly-vol\d+$/.test(p.slug);
const weeklyPosts = postsNewest.filter(isWeekly);
function letterBox(source) {
  return `<section class="letterbox" style="margin:28px 0;padding:20px 18px;border:2px solid #0f9d8f;border-radius:14px;background:#f0fbf9">
<h2 style="margin:0 0 6px;font-size:1.15rem;color:#0a6c63">💌 매주 목요일, 이번 주말 갈 만한 곳을 메일로</h2>
<p style="margin:0 0 12px;color:#374151;font-size:.95rem;line-height:1.6">「이주의 축제모아」는 검색량으로 고른 이번 주말 축제, 그 주에 서는 오일장, 붐비는 곳과 한적한 곳을 데이터로 짚어 드리는 주간 소식입니다. 지금은 구독 신청을 먼저 받고 있으며, 메일 발송을 시작하면 신청하신 주소로 보내 드립니다. 지난 호는 <a href="/letter/">모아보기</a>에서 언제든 볼 수 있습니다.</p>
<form class="lbform" data-source="${source}" novalidate style="display:flex;flex-direction:column;gap:10px">
<div style="display:flex;gap:8px;flex-wrap:wrap">
<input type="email" name="email" required autocomplete="email" placeholder="이메일 주소" aria-label="이메일 주소" style="flex:1 1 200px;min-width:0;padding:11px 12px;border:1px solid #9ca3af;border-radius:8px;font-size:1rem">
<button type="submit" style="flex:0 0 auto;padding:11px 18px;border:0;border-radius:8px;background:#0a6c63;color:#fff;font-weight:700;font-size:1rem;cursor:pointer">구독 신청</button>
</div>
<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">
<label style="display:flex;gap:8px;align-items:flex-start;font-size:.88rem;color:#374151;line-height:1.5"><input type="checkbox" name="agree" style="margin-top:3px;flex:0 0 auto"><span>(필수) 개인정보 수집·이용에 동의합니다.</span></label>
<details style="font-size:.84rem;color:#4b5563;line-height:1.6"><summary style="cursor:pointer">수집·이용 내용 보기</summary>
<ul style="margin:6px 0 0;padding-left:18px">
<li>수집 항목: 이메일 주소</li>
<li>이용 목적: 「이주의 축제모아」 소식 메일 발송</li>
<li>보유 기간: 구독 해지 요청 시까지(해지 즉시 파기)</li>
<li>동의를 거부할 수 있으며, 거부하면 구독 신청만 할 수 없습니다. 사이트 이용에는 영향이 없습니다.</li>
<li>해지·삭제 요청: <a href="mailto:goohw593@gmail.com">goohw593@gmail.com</a> · 자세한 내용은 <a href="/privacy/">개인정보처리방침</a></li>
</ul></details>
<p class="lbmsg" role="status" aria-live="polite" style="margin:0;font-size:.92rem;min-height:1.2em"></p>
</form>
</section>`;
}
const LETTER_JS = `<script>(function(){document.querySelectorAll('form.lbform').forEach(function(f){f.addEventListener('submit',function(ev){ev.preventDefault();var m=f.querySelector('.lbmsg'),b=f.querySelector('button'),e=f.email.value.trim();
function say(t,ok){m.textContent=t;m.style.color=ok?'#0a6c63':'#b91c1c';}
if(!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(e)){say('이메일 주소를 다시 확인해 주세요.');f.email.focus();return;}
if(!f.agree.checked){say('개인정보 수집·이용에 동의해 주셔야 신청할 수 있습니다.');return;}
b.disabled=true;say('신청하는 중…',true);
fetch('/api/subscribe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:e,agree:true,website:f.website.value,source:f.getAttribute('data-source')})})
.then(function(r){return r.json().catch(function(){return {ok:false};});})
.then(function(j){if(j&&j.ok){say('신청되었습니다. 메일 발송을 시작하면 이 주소로 보내 드릴게요.',true);f.email.value='';f.agree.checked=false;try{if(window.gtag)gtag('event','letter_subscribe',{source:f.getAttribute('data-source')});}catch(x){}}else{say((j&&j.msg)||'지금 신청을 받을 수 없습니다. 잠시 후 다시 시도해 주세요.');}})
.catch(function(){say('연결이 끊겼습니다. 잠시 후 다시 시도해 주세요.');})
.then(function(){b.disabled=false;});});});})();</script>`;

// ---------- 블로그 ----------
posts.forEach(p => {
  const content = `<main><div class="wrap"><article>
<h1>${esc(p.title)}</h1>
${metaBlock(p.date)}
${p.body}${isWeekly(p) ? '\n' + letterBox('/blog/' + p.slug + '/') + `<p style="margin:-12px 0 20px;font-size:.92rem"><a href="/letter/">💌 「이주의 축제모아」 지난 호 전체 보기 →</a></p>` : ''}
${blogBuyBox(p)}
${SCHEDULE_NOTICE}
${refsBlock(p.slug)}
</article>
<h2 class="sec">월별 축제 일정 보기</h2>
${monthNavHtml}
</div></main>${isWeekly(p) ? LETTER_JS : ''}`;
  writePage(`blog/${p.slug}`, layout(`${p.title} | ${SITE_NAME}`, p.desc, `/blog/${p.slug}/`, content, { jsonld: articleLd(p) }));
});

const blogIndex = `<main><div class="wrap">
<h1 style="font-size:1.5rem;margin-bottom:14px">축제·장터 가이드</h1>
<div class="bloglist">
${postsNewest.map(p => `<a href="/blog/${p.slug}/">${esc(p.title)}<span>${p.date} · ${esc(p.desc)}</span></a>`).join('\n')}
</div>
<h2 class="sec">월별 축제 일정 보기</h2>
${monthNavHtml}
</div></main>`;
writePage('blog', layout(`축제·장터 가이드 | ${SITE_NAME}`, `축제 준비물, 오일장 이용 팁, 여름 물축제·가을 단풍 축제 코스까지 — 축제모아 에디터가 직접 정리한 축제·장터 가이드 모음.`, '/blog/', blogIndex));

// ---------- 💌 /letter/ — 「이주의 축제모아」 지난 호 모아보기 + 구독 신청 (2026-10-02) ----------
// 회차 글 자체는 /blog/chukjemoa-weekly-volN/ 에 그대로 두고(이미 색인된 URL), 여기는 «모아 두는 곳».
const letterIssues = weeklyPosts.map(p => {
  const n = (p.slug.match(/vol(\d+)$/) || [])[1];
  const t = p.title.replace(/^이주의 축제모아 Vol\.\d+\s*[—-]\s*/, '');
  return `<a href="/blog/${p.slug}/" style="display:block;padding:14px 16px;border:1px solid #e5e7eb;border-radius:12px;margin-bottom:10px;text-decoration:none;color:inherit;background:#fff">
<span style="display:inline-block;font-size:.8rem;font-weight:700;color:#fff;background:#0a6c63;border-radius:999px;padding:2px 10px;margin-bottom:6px">Vol.${n}</span>
<span style="display:block;font-weight:700;font-size:1.05rem;color:#111827;line-height:1.45">${esc(t)}</span>
<span style="display:block;font-size:.88rem;color:#6b7280;margin-top:4px">${p.date} · ${esc(p.desc)}</span>
</a>`;
}).join('\n');
const letterContent = `<main><div class="wrap"><article>
<h1>💌 이주의 축제모아</h1>
<p style="color:#4b5563;line-height:1.7">「이주의 축제모아」는 축제모아가 매주 목요일 내는 주간 소식입니다. 주말을 앞두고 «이번 주말 어디 가지»를 고민하는 분께, 우리가 매일 모으는 공공데이터와 검색량 데이터로 고른 몇 곳을 짧게 정리해 드립니다. 다른 매체의 기사나 목록을 옮기지 않고, 축제모아가 직접 집계한 숫자와 우리 문장으로만 씁니다.</p>
${letterBox('/letter/')}
<h2>지난 호 모아보기</h2>
<p style="color:#6b7280;font-size:.92rem;margin-top:-4px">최신 호가 맨 위에 있습니다. 모두 ${weeklyPosts.length}호.</p>
${letterIssues || '<p>아직 발행한 호가 없습니다.</p>'}
<h2>매주 무엇이 들어가나요</h2>
<ul style="line-height:1.8">
<li><b>이번 주말 축제</b> — 그 주말과 기간이 겹치는 축제를 네이버 월간 검색량 순으로 줄 세운 순위입니다. 몇 달씩 이어지는 장기 행사가 매주 상위를 차지하지 않도록 기간이 짧은 축제를 먼저 봅니다. 날짜·장소는 한국관광공사 TourAPI 등 공공데이터와 주최 측 공지를 기준으로 합니다.</li>
<li><b>이번 주 장날</b> — 전국 오일장 가운데 그 주에 서는 곳입니다. 오일장은 끝자리 날짜(1·6일장, 2·7일장 등)로 열리므로 주말과 겹치는 장을 골라 드립니다.</li>
<li><b>붐비는 곳 / 한적한 곳</b> — 한국관광공사 지역별 방문자 데이터로 계산한 «성수기 배수»(그 달 방문자 ÷ 연평균)를 회차마다 번갈아 소개합니다. 사람이 몰리는 동네는 <a href="/hot/">인기 여행지 랭킹</a>, 덜 붐비는 동네는 <a href="/healing/">웰니스 여행지</a>에 전체 순위가 있습니다.</li>
<li><b>그 주의 계절 소식</b> — 단풍·봄꽃·계곡처럼 시기가 중요한 주제는 그 주 상황에 맞춰 덧붙입니다.</li>
</ul>
<h2>이렇게 만듭니다</h2>
<p style="line-height:1.7">순위와 숫자는 매번 그 주 사이트 빌드 결과에서 그대로 가져옵니다. 추정한 숫자나 출처를 확인하지 못한 정보는 넣지 않습니다. 축제 일정은 주최 측 사정으로 바뀔 수 있으니, 가시기 전에는 각 축제 상세 페이지에 연결해 둔 공식 채널에서 최종 일정을 꼭 확인해 주세요. 데이터를 모으고 검증하는 기준은 <a href="${EDITORIAL_URL}">편집 원칙</a>에 공개해 두었습니다.</p>
<h2>메일 구독 안내</h2>
<p style="line-height:1.7">위 신청칸에 이메일을 남기시면 메일 발송을 시작할 때부터 매주 받아 보실 수 있습니다. 받는 주소 외에는 아무것도 묻지 않으며, 언제든 <a href="mailto:goohw593@gmail.com">goohw593@gmail.com</a>으로 해지·삭제를 요청하실 수 있습니다. 메일이 부담스러우시면 이 페이지를 즐겨찾기 해 두셔도 매주 새 호를 볼 수 있습니다.</p>
</article>
<h2 class="sec">월별 축제 일정 보기</h2>
${monthNavHtml}
</div></main>${LETTER_JS}`;
const letterLd = `<script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org', '@type': 'CollectionPage', name: '이주의 축제모아', inLanguage: 'ko', url: SITE + '/letter/',
  mainEntity: { '@type': 'ItemList', itemListElement: weeklyPosts.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + '/blog/' + p.slug + '/', name: p.title })) }
})}</script>`;
writePage('letter', layout(`이주의 축제모아 — 매주 목요일 주말 축제·오일장 소식 | ${SITE_NAME}`, `이번 주말 축제 순위, 그 주에 서는 오일장, 붐비는 곳과 한적한 곳을 데이터로 짚는 축제모아의 주간 소식. 지난 호를 모아 보고 메일 구독도 신청할 수 있습니다.`, '/letter/', letterContent, { jsonld: letterLd }));

// ---------- 편집 원칙 (/editorial/) ----------
const editorialContent = `<main><div class="wrap"><article>
<h1>편집 원칙</h1>
<p class="desc" style="color:#6b7280;margin-bottom:16px">축제 정보는 틀리면 누군가의 하루를 헛걸음으로 만듭니다. 그래서 우리가 어디서 데이터를 가져오고, 무엇을 확인하며, 무엇은 하지 않는지 공개합니다.</p>

<div class="meta">
<span class="by">${AUTHOR_NAME}</span>
<span>최종 수정 ${LAST_REVIEWED}</span>
</div>

<div class="notice">
<b>가장 중요한 고지</b> — 축제 일정·요금·프로그램은 기상 상황과 주최 측 사정에 따라 <b>언제든 변경되거나 취소될 수 있습니다</b>. 축제모아의 정보는 수집 시점 기준이며, 주최 측 최신 공지를 실시간으로 반영하지 못할 수 있습니다. <b>방문 전에는 반드시 주최 측 공식 채널(지자체 홈페이지·축제 공식 홈페이지·대표 전화)에서 최종 일정을 다시 확인해 주세요.</b> 이동·숙박을 예약하기 전이라면 특히 그렇습니다.
</div>

<h2>1. 누가 만드나요</h2>
<p>축제모아는 1인이 운영하는 무료 정보 사이트입니다. 기획·개발·데이터 수집·글 작성을 운영자가 직접 하며, 콘텐츠는 <b>${AUTHOR_NAME}</b> 이름으로 발행합니다. 우리는 축제 주최 측도, 지자체도, 관광 기관도 아닙니다. 그래서 스스로를 '공식'이라고 소개하지 않습니다.</p>
<p>대신 우리가 맡은 역할은 분명합니다. <b>여러 기관에 흩어진 공공 축제 데이터를 한곳에 모아 읽기 쉽게 정리하고, 그 데이터가 어디서 왔는지 숨기지 않는 것</b>입니다. 현장 취재로 확인하지 않은 것은 확인한 것처럼 쓰지 않습니다.</p>

<h2>2. 데이터를 어디서 가져오나요</h2>
<p>축제모아의 축제·장소 정보는 대부분 정부와 공공기관이 공개한 개방 데이터(Open API)에서 자동으로 수집합니다. 항목별 출처는 다음과 같습니다.</p>
<table class="rt" style="width:100%;border-collapse:collapse;margin:12px 0;font-size:.92rem">
<tr><th style="text-align:left;padding:8px;border-bottom:2px solid #dcefeb;background:#f4faf8">정보 항목</th><th style="text-align:left;padding:8px;border-bottom:2px solid #dcefeb;background:#f4faf8">출처</th></tr>
<tr><td style="padding:8px;border-bottom:1px solid #eef5f3">축제명·기간·장소·주소·대표 이미지·개요</td><td style="padding:8px;border-bottom:1px solid #eef5f3">한국관광공사 TourAPI (공공데이터포털)</td></tr>
<tr><td style="padding:8px;border-bottom:1px solid #eef5f3">요금·문의 전화·공식 홈페이지 주소</td><td style="padding:8px;border-bottom:1px solid #eef5f3">한국관광공사 TourAPI 상세 정보</td></tr>
<tr><td style="padding:8px;border-bottom:1px solid #eef5f3">반려동물 동반 가능 여부·동반 조건</td><td style="padding:8px;border-bottom:1px solid #eef5f3">한국관광공사 반려동물 동반 여행 정보</td></tr>
<tr><td style="padding:8px;border-bottom:1px solid #eef5f3">무장애(휠체어·유아차) 접근 정보</td><td style="padding:8px;border-bottom:1px solid #eef5f3">한국관광공사 무장애 관광정보</td></tr>
<tr><td style="padding:8px;border-bottom:1px solid #eef5f3">공휴일·연휴 날짜</td><td style="padding:8px;border-bottom:1px solid #eef5f3">한국천문연구원 특일정보 (공공데이터포털)</td></tr>
<tr><td style="padding:8px;border-bottom:1px solid #eef5f3">걷기 여행길 코스</td><td style="padding:8px;border-bottom:1px solid #eef5f3">두루누비 걷기여행길 정보 (공공데이터포털)</td></tr>
<tr><td style="padding:8px">오일장(5일장) 장날 주기</td><td style="padding:8px">각 지자체·시장 공개 자료를 정리</td></tr>
</table>

<h2>3. 얼마나 자주 갱신하나요</h2>
<p>공공 API에서 가져오는 데이터는 <b>정기적으로 다시 내려받아 사이트 전체를 재생성</b>합니다. 모든 페이지 하단에는 그 사이트가 마지막으로 갱신된 날짜를 적어 두었습니다. 다만 갱신 주기 사이에 주최 측이 일정을 바꾸면 그 변경은 다음 갱신 때까지 반영되지 않습니다. 이것이 방문 전 재확인을 반복해서 안내하는 이유입니다.</p>
<p>블로그 가이드 글에는 <b>최초 작성일과 최종 수정일</b>을 함께 표시합니다. 인용한 정보가 바뀌었거나 오류를 확인한 경우 글을 고치고 수정일을 갱신합니다.</p>

<h2>4. 정확성의 한계 — 솔직하게 말씀드립니다</h2>
<ul>
<li><b>일정과 요금은 확정 정보가 아닙니다.</b> 공공 데이터에 등록된 시점의 예정 일정이며, 우천 취소·기간 연장·유료 전환 등은 반영이 늦을 수 있습니다.</li>
<li><b>공공 데이터 자체에 빠진 항목이 있습니다.</b> 요금이나 반려동물 동반 정보가 비어 있는 축제가 적지 않습니다. 우리는 <b>없는 값을 추측해서 채우지 않습니다.</b> 모르면 비워 두거나 "정보 없음"으로 표시합니다.</li>
<li><b>지난 축제의 정보가 남아 있을 수 있습니다.</b> 종료된 축제는 '종료' 표시로 구분하지만, 내년 일정이 아직 공개되지 않은 경우 작년 정보가 참고용으로 보일 수 있습니다.</li>
<li><b>현장 상황은 우리가 알 수 없습니다.</b> 주차장 혼잡도, 대기 시간, 당일 날씨는 사이트에서 확인할 수 없는 영역입니다.</li>
</ul>

<h2>5. 하지 않는 것</h2>
<ul>
<li><b>확인되지 않은 일정을 게재하지 않습니다.</b> 출처가 불분명한 커뮤니티 글이나 SNS 게시물만 근거로 축제 일정을 올리지 않습니다. 공공 데이터나 주최 측 공식 발표가 근거여야 합니다.</li>
<li><b>협찬 여부를 숨긴 추천을 하지 않습니다.</b> 지자체·주최 측의 요청이나 대가를 받고 작성한 글이 있다면 해당 글에 그 사실을 표시합니다. 현재까지 협찬을 받고 작성한 글은 없습니다.</li>
<li><b>가보지 않은 축제의 후기를 창작하지 않습니다.</b> "직접 가보니 좋았다" 같은 문장은 실제 경험이 있을 때만 씁니다. 그 외에는 공개된 정보를 정리한 안내라는 점이 드러나게 씁니다.</li>
<li><b>과장된 표현을 쓰지 않습니다.</b> "인생 축제", "무조건 가야 할" 같은 단정 대신 무엇이 있고 누구에게 맞는지를 씁니다.</li>
<li><b>방문객 수·규모를 근거 없이 부풀리지 않습니다.</b> 수치를 쓸 때는 어느 기관의 몇 년 자료인지 밝힙니다.</li>
</ul>

<h2>6. 잘못된 정보를 발견하셨다면</h2>
<p>정정 요청은 가장 높은 우선순위로 처리합니다. <a href="/contact/">문의 페이지</a>의 이메일로 아래 내용을 보내주세요.</p>
<ul>
<li>어느 페이지의 어떤 축제·장소인지 (가능하면 주소 링크)</li>
<li>어떤 내용이 잘못되었는지, 올바른 정보는 무엇인지</li>
<li>가능하다면 근거 (주최 측 공지 링크, 지자체 공고 등)</li>
</ul>
<p>확인 후 사실이면 즉시 수정하고 수정일을 갱신합니다. 원본 공공 데이터 자체가 틀린 경우에는 사이트에서 바로잡되, 데이터 제공 기관에도 정정을 요청합니다. 목록에 없는 축제·오일장 제보도 같은 경로로 받습니다.</p>

<h2>7. 운영 재원</h2>
<p>축제모아는 회원가입도 결제도 없는 무료 사이트입니다. 서버·도메인·데이터 운영비는 <b>광고 수익</b>으로 충당합니다. 광고는 콘텐츠와 분리되어 표시되며, <b>광고주는 어떤 축제를 싣고 어떻게 소개할지에 관여하지 않습니다.</b> 광고 때문에 특정 축제를 상단에 올리거나 부정적인 내용을 지우지 않습니다. 개인정보 처리에 관한 사항은 <a href="/privacy/">개인정보처리방침</a>에서 확인하실 수 있습니다.</p>

<div class="refs">
<h3>이 페이지에서 언급한 데이터의 출처</h3>
<ul>
${REF_NATIONAL.map(r => `<li><a href="${r[0]}" target="_blank" rel="noopener nofollow">${esc(r[1])}</a> — ${esc(r[2])}</li>`).join('\n')}
</ul>
<p class="note" style="margin:10px 0 0">축제모아는 위 기관의 개방 데이터를 이용해 만든 민간 사이트이며, 해당 기관과 제휴하거나 그 기관을 대표하지 않습니다.</p>
</div>
</article>
</div></main>`;
const editorialLd =`<script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: '편집 원칙',
  description: '축제모아가 축제 정보를 어떤 공공 데이터에서 수집하고, 어떻게 갱신·검증하며, 무엇은 하지 않는지에 대한 기준',
  inLanguage: 'ko',
  dateModified: LAST_REVIEWED,
  url: SITE + EDITORIAL_URL,
  publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE + '/' }
})}</script>`;
writePage('editorial', layout(
  `편집 원칙 — 축제 정보를 어디서 가져오고 어떻게 검증하는가 | ${SITE_NAME}`,
  '축제모아가 축제 일정·요금·반려동물 동반·무장애 정보를 어떤 공공 데이터에서 수집하고 얼마나 자주 갱신하는지, 정확성의 한계와 정정 절차를 공개합니다.',
  EDITORIAL_URL, editorialContent, { jsonld: editorialLd }));

// ---------- 메인 페이지 ----------

const upcoming = festivals
  .filter(f => f.end >= TODAY)
  .sort((a, b) => hotOf(b.name) - hotOf(a.name) || a.start.localeCompare(b.start))
  .slice(0, 9);

const slim = festivals.map(f => {
  const co = coordOf(f);
  const mm2 = apiMatch(f);
  return {
    n: f.name, v: Math.round(hotOf(f.name)), s: f.start, e: f.end, r: f.region, c: f.city, g: f.category, la: co[0], lo: co[1],
    k: (MONTHS.find(mm => f.month.some(m => mm.months.includes(m))) || MONTHS[0]).key,
    p: f.place, d: f.desc, img: thumbOf(f),
    ov: (mm2 && mm2.ov) || '', hp: (mm2 && mm2.hp) || '',
    near: (mm2 && Array.isArray(nearby[mm2.id]) && nearby[mm2.id].length) ? encodeURIComponent(JSON.stringify(nearby[mm2.id])) : ''
  };
});

// ⚠️ 2026-08-18 전체 점검: 홈 445KB 중 **228KB가 이 배열 하나**였다(사람이 읽는 본문은 6KB).
//    같은 배열을 /test/ 도 통째로 안고 있었다. 외부 파일 하나로 빼서 두 페이지가 같이 받는다.
//    첫 화면 렌더에 필요한 것이 아니라(주말 카드·찜 목록은 원래 JS로 그린다) 지연 로드해도 안전하다.
// ⚠️ 그런데 이 배열의 58%가 `near`(근처 관광지)였다 — 모달을 열어야 쓰는 값인데
//    첫 화면 렌더를 기다리게 만든다. 그래서 두 개로 나눈다:
//      fest.json      = 카드·검색·찜에 필요한 것 (바로 받음)
//      fest-near.json = 모달에서만 쓰는 근처 정보 (카드 그린 뒤에 배경으로 받아 합침)
{
  const light = slim.map(f => { const o = Object.assign({}, f); delete o.near; return o; });
  const near = {}; slim.forEach(f => { if (f.near) near[f.n] = f.near; });
  fs.writeFileSync(path.join(ROOT, 'fest.json'), JSON.stringify(light));
  fs.writeFileSync(path.join(ROOT, 'fest-near.json'), JSON.stringify(near));
  console.log('✓ fest.json', Math.round(JSON.stringify(light).length / 1024) + 'KB',
    '+ fest-near.json', Math.round(JSON.stringify(near).length / 1024) + 'KB',
    `(${slim.length}건 · 홈·취향테스트 공유)`);
}

// ---------- 🎪 fest-live.json — 홈 「이번 주말」이 큐레이션 157건만 보던 문제 ----------
// ⚠️ 2026-08-18 실측: 이번 주말 큐레이션에서 2건이 잡히는데, 히어로는 apiFests 로 세서
//    「이번 주말엔 51개가 열립니다」라고 말하고 있었다. **말과 목록이 어긋나 있었다.**
//    그래서 카드가 볼 수 있는 풀을 공공데이터로 넓히고, 히어로 숫자도 같은 규칙으로 센다.
// 규칙 3개 — 셋 다 「축제가 아닌 것」을 걸러내려는 것이다.
//   ① 기간 45일 초과 제외: 「2026 문화가 있는 날」288일·「한강야경투어」142일 같은
//      상설 프로그램이 주말 카드를 다 차지해 버린다(이번 주말 51건 중 37건이 이 부류였다).
//   ② 좌표 없는 것 제외: 카드가 주말 날씨 배지를 좌표로 붙인다.
//   ③ 큐레이션과 이름이 겹치면 제외: 큐레이션 쪽이 설명·사진이 더 낫다.
// 창(window)을 28일로 끊는다 — 다음 4번의 주말을 덮고, 빌드가 매일 도니 항상 최신이다.
// 전체(150건 106KB)를 다 넣으면 홈을 445→133KB로 줄인 작업이 헛수고가 된다. 28일이면 59건 30KB.
const FEST_LIVE = (() => {
  const D = s => String(s || '').replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
  const t0 = new Date(+TODAY.slice(0, 4), +TODAY.slice(5, 7) - 1, +TODAY.slice(8, 10));
  const LIMIT = new Date(t0.getTime() + 28 * 86400e3).toISOString().slice(0, 10);
  const dur = a => (new Date(D(a.end)) - new Date(D(a.start))) / 86400e3 + 1;
  // 개요 첫 문장 — 문장을 중간에서 자르지 않는다(오일장 표에서 쓰던 것과 같은 규칙).
  // ⚠️ 오일장 쪽 firstSent 는 그 블록 스코프 안에 있어 여기서 못 쓴다.
  const sent1 = s => { const m = String(s || '').match(/^[\s\S]*?[.。!?！？]|^[\s\S]*?다\./); return (m ? m[0] : String(s || '')).trim(); };
  const curNorm = new Set(festivals.map(f => normTitle(f.name)));
  // ⚠️ 공공데이터에 sido 가 「포항시」로 들어온 레코드가 1건 있다(2026-08-18).
  //    시도명을 지어내지 않고 **다른 레코드에서 배운다** — 정상 레코드의 시군구→시도 표를 만들어 되찾는다.
  const SIDO = /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)$/;
  const CITY2SIDO = {};
  apiFests.forEach(a => {
    if (!SIDO.test(a.sido)) return;
    const city = String(a.sigungu || '').split(' ')[0];
    if (city && !CITY2SIDO[city]) CITY2SIDO[city] = a.sido;
  });
  let unfixed = 0;
  const fixLoc = a => {
    if (SIDO.test(a.sido)) return { r: a.sido, c: a.sigungu || '' };
    const guess = CITY2SIDO[String(a.sido).split(' ')[0]];
    if (guess) return { r: guess, c: (a.sido + ' ' + (a.sigungu || '')).trim() };
    unfixed++; return { r: a.sido || '', c: a.sigungu || '' };
  };
  const out = apiFests
    .filter(a => D(a.end) >= TODAY && D(a.start) <= LIMIT && dur(a) <= 45
      && +a.x && +a.y && !curNorm.has(normTitle(a.title)))
    .sort((a, b) => String(a.start).localeCompare(String(b.start)))
    .map(a => {
      const loc = fixLoc(a);
      const ov = String(a.ov || '');
      return {
        n: a.title, v: Math.round(hotOf(a.title)), s: D(a.start), e: D(a.end), r: loc.r, c: loc.c,
        g: '기타',                       // 공공데이터에 카테고리가 없다 — 지어내지 않고 기본 🎪 로 둔다
        la: +a.y, lo: +a.x,
        k: (MONTHS.find(mm => mm.months.includes(+D(a.start).slice(5, 7))) || MONTHS[0]).key,
        p: a.addr || '', d: sent1(ov).slice(0, 110), img: a.img || '',
        ov: ov.slice(0, 300), hp: '', ap: 1   // ap:1 = 공공데이터에서 온 것
      };
    });
  fs.writeFileSync(path.join(ROOT, 'fest-live.json'), JSON.stringify(out));
  console.log('✓ fest-live.json', Math.round(JSON.stringify(out).length / 1024) + 'KB',
    `(${out.length}건 · 앞으로 28일 · 45일 초과 상설 제외` + (unfixed ? ` · ⚠️시도 미해결 ${unfixed}` : '') + ')');
  return out;
})();
// ⭐ 히어로가 «말하는 숫자»와 주말 카드가 «보여주는 목록»은 같은 풀에서 나와야 한다.
//    이게 어긋나서 「이번 주말 51개」라고 써 놓고 2개만 보여주고 있었다.
const HOME_POOL = festivals.map(f => ({ s: f.start, e: f.end }))
  .concat(FEST_LIVE.map(f => ({ s: f.s, e: f.e })));

const WEEKEND_JS = `<script>
(function(){
  const EMOJI = ${JSON.stringify(CAT_EMOJI)};
  window.renderFavs = window.renderFavs || function(){};   // 데이터 오기 전에 불려도 안 터지게
  // 큐레이션(fest.json) + 공공데이터 단기축제(fest-live.json)를 합쳐서 본다.
  // ⚠️ fest-live.json 이 실패해도 주말 카드는 «예전대로» 떠야 한다 → catch 로 빈 배열.
  const grab = u => fetch(u).then(function(r){ return r.json(); }).catch(function(){ return []; });
  Promise.all([grab('/fest.json'), grab('/fest-live.json')]).then(function(parts){
  const seen = {};
  const F = parts[0].concat(parts[1]).filter(function(f){ if (seen[f.n]) return false; seen[f.n] = 1; return true; });
  const t = new Date(); t.setHours(0,0,0,0);
  const sat = new Date(t); sat.setDate(t.getDate() + ((6 - t.getDay() + 7) % 7));
  const sun = new Date(sat); sun.setDate(sat.getDate() + 1);
  const iso = d => d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  const list = F.filter(f => f.s <= iso(sun) && f.e >= iso(sat))
    // 🔍 검색량 내림차순. 시작일 순이면 217일짜리 상설 프로그램이 늘 1위였다.
    .sort(function(a,b){ return (b.v||0)-(a.v||0) || a.s.localeCompare(b.s) || a.n.localeCompare(b.n); }).slice(0, 12);
  const box = document.getElementById('weekend');
  if (box) {
    if (!list.length) { box.innerHTML = '<p class="note">이번 주말 예정된 축제 정보가 없어요.</p>'; }
    else {
      document.getElementById('weekend-title').textContent =
        '이번 주말(' + (sat.getMonth()+1) + '/' + sat.getDate() + '~' + (sun.getMonth()+1) + '/' + sun.getDate() + ') 갈 만한 축제';
      box.innerHTML = list.map((f, i) =>
        '<a class="wkchip" data-i="' + i + '" style="cursor:pointer" href="https://search.naver.com/search.naver?query=' + encodeURIComponent(f.n + ' 축제') + '">' + (EMOJI[f.g]||'🎪') + ' <strong>' + f.n + '</strong><span>' + f.r + ' ' + f.c + ' <em class="wx"></em></span></a>'
      ).join('');
      Array.prototype.forEach.call(box.querySelectorAll('.wkchip'), function(ch){ ch.addEventListener('click', function(ev){ if(!window.openFestModal) return; ev.preventDefault(); var f=list[+ch.getAttribute('data-i')]; if(f) window.openFestModal({name:f.n,start:f.s,end:f.e,region:f.r,city:f.c,place:f.p,desc:f.d,img:f.img,ov:f.ov,hp:f.hp,near:f.near}); }); });

      // 킥② 주말 날씨 배지 (Open-Meteo, API 키 불필요)
      const WX = c =>
        c <= 1 ? '☀️' : c <= 3 ? '⛅' : c <= 48 ? '🌫️' :
        (c <= 67 || (c >= 80 && c <= 82)) ? '🌧️' :
        (c <= 77 || c === 85 || c === 86) ? '❄️' : c >= 95 ? '⛈️' : '🌡️';
      const groups = {};
      list.forEach((f, i) => {
        const key = f.la.toFixed(1) + ',' + f.lo.toFixed(1);
        (groups[key] = groups[key] || { la: f.la, lo: f.lo, idx: [] }).idx.push(i);
      });
      Object.values(groups).slice(0, 8).forEach(g => {
        const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + g.la + '&longitude=' + g.lo +
          '&daily=weather_code,temperature_2m_max&start_date=' + iso(sat) + '&end_date=' + iso(sat) + '&timezone=Asia%2FSeoul';
        fetch(u).then(r => r.json()).then(d => {
          if (!d.daily) return;
          const txt = WX(d.daily.weather_code[0]) + ' ' + Math.round(d.daily.temperature_2m_max[0]) + '°';
          g.idx.forEach(i => {
            const el = document.querySelector('.wkchip[data-i="' + i + '"] .wx');
            if (el) el.textContent = txt;
          });
        }).catch(() => {});
      });
    }
  }

  // 킥④ 찜한 축제 D-day (메인)
  const __prevRenderFavs1 = window.renderFavs;
  window.renderFavs = function(){
    if (typeof __prevRenderFavs1 === 'function') __prevRenderFavs1();
    const sec = document.getElementById('myfavs-sec'), fbox = document.getElementById('myfavs');
    if (!sec || !fbox) return;
    let favs = [];
    try { favs = JSON.parse(localStorage.getItem('cjm_favs')) || []; } catch(e) {}
    const mine = F.filter(f => favs.indexOf(f.n) !== -1).sort((a, b) => a.s.localeCompare(b.s));
    if (!mine.length) { sec.style.display = 'none'; return; }
    sec.style.display = '';
    fbox.innerHTML = mine.map((f, idx) => {
      const s = new Date(f.s), e = new Date(f.e);
      const d = Math.ceil((s - t) / 86400000);
      const dd = t > e ? '종료' : (t >= s ? '진행중 🔥' : 'D-' + d);
      const col = t > e ? '#9ca3af' : '#0f9d8f';
      return '<a class="wkchip" data-i="' + idx + '" style="cursor:pointer" href="https://search.naver.com/search.naver?query=' + encodeURIComponent(f.n + ' 축제') + '">' + (EMOJI[f.g]||'🎪') + ' <strong>' + f.n +
        '</strong> <em style="font-style:normal;font-weight:800;color:' + col + '">' + dd + '</em><span>' + f.r + ' ' + f.c + ' · ' + f.s.slice(5).replace('-','/') + ' 시작</span></a>';
    }).join('');
    Array.prototype.forEach.call(fbox.querySelectorAll('.wkchip'), function(ch){ ch.addEventListener('click', function(ev){ if(!window.openFestModal) return; ev.preventDefault(); var f=mine[+ch.getAttribute('data-i')]; if(f) window.openFestModal({name:f.n,start:f.s,end:f.e,region:f.r,city:f.c,place:f.p,desc:f.d,img:f.img,ov:f.ov,hp:f.hp,near:f.near}); }); });
  };
  renderFavs();
  // 근처 정보는 카드가 다 그려진 뒤에 배경으로 받아 같은 객체에 합친다.
  // (모달은 클릭 시점에 F를 읽으므로 그때까지 오면 된다. 못 받으면 근처 칸만 비고 나머지는 정상)
  fetch('/fest-near.json').then(function(r){ return r.json(); }).then(function(N){
    F.forEach(function(f){ if (N[f.n]) f.near = N[f.n]; });
  }).catch(function(){});
  }).catch(function(){});
})();
</script>`;

const MARKET_FAV_JS = `<script>
(function(){
  window.renderFavs = window.renderFavs || function(){};
  var MS = 86400000;
  function opensOn(days, dt){ if (!days.length) return true; var ld = dt.getDate() % 10; for (var i=0;i<days.length;i++){ if ((days[i] % 10) === ld) return true; } return false; }
  function nextOffset(days, base){ if (!days.length) return 0; for (var o=0;o<5;o++){ if (opensOn(days, new Date(base.getTime()+o*MS))) return o; } return 0; }
  fetch('/market-fav.json').then(function(r){ return r.json(); }).then(function(M){
    var __prevRenderFavsM = window.renderFavs;
    window.renderFavs = function(){
      if (typeof __prevRenderFavsM === 'function') __prevRenderFavsM();
      var sec = document.getElementById('myjangteofavs-sec'), fbox = document.getElementById('myjangteofavs');
      if (!sec || !fbox) return;
      var favs = [];
      try { favs = JSON.parse(localStorage.getItem('cjm_favs')) || []; } catch(e) {}
      var mine = M.filter(function(m){ return favs.indexOf(m.n) !== -1; });
      if (!mine.length) { sec.style.display = 'none'; return; }
      sec.style.display = '';
      var today = new Date(); today.setHours(0,0,0,0);
      mine.forEach(function(m){ m.__off = nextOffset(m.dn || [], today); });
      mine.sort(function(a,b){ return a.__off - b.__off; });
      fbox.innerHTML = mine.map(function(m){
        var dd = m.__off === 0 ? '오늘 장날 🔥' : 'D+' + m.__off;
        var col = m.__off === 0 ? '#0f9d8f' : '#374151';
        return '<a class="wkchip" style="cursor:pointer" href="https://map.naver.com/p/search/' + encodeURIComponent(m.n) + '" target="_blank" rel="noopener">🏮 <strong>' + m.n +
          '</strong> <em style="font-style:normal;font-weight:800;color:' + col + '">' + dd + '</em><span>' + m.r + ' ' + m.c + ' · ' + (m.d || '') + '</span></a>';
      }).join('');
    };
    renderFavs();
  }).catch(function(){});
})();
</script>`;

// 홈 요약: 한국인·외국인·급상승 TOP5 3열 + /trend/ 전체보기
function homeMini(list, cls, mode) {
  if (!list || !list.length) return '';
  const isS = mode === 'season';
  const top = isS ? list[0].idx : list[0].num;
  const span = isS ? Math.max(0.01, top - 1) : top;
  return list.slice(0, 5).map(r => {
    const v = isS ? (r.idx - 1) : r.num;
    const w = Math.max(6, Math.min(100, Math.round(v / span * 100)));
    const label = r.sido ? esc(r.sido) + ' ' + esc(r.name) : esc(r.name);
    const q = r.sido ? `/search/?sido=${encodeURIComponent(r.sido)}&sigungu=${encodeURIComponent(r.name)}`
      : `/search/?sido=${encodeURIComponent(r.name)}`;
    const val = isS ? `<em>${r.idx}배</em>` : `${(r.num / 10000).toFixed(0)}만`;
    return `<div class="rankrow mini ${cls}"><div class="no">${r.rank}</div><a class="nm" href="${q}">${label}</a><div class="bar"><i style="width:${w}%"></i></div><div class="val">${val}</div></div>`;
  }).join('');
}
const HOME_M = (visitors.season && visitors.season.month) || (new Date().getMonth() + 1);
const HOME_SEASON = (visitors.season && visitors.season.list) || [];
const visitorSection = (visitors.kor && visitors.kor.length) ? `
<h2 class="sec">🔥 사람들이 많이 가는 곳</h2>
<p class="note" style="margin-top:-2px">한국관광공사 관광 빅데이터 기준 · 지역을 누르면 그곳에서 열리는 축제를 볼 수 있어요.</p>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(272px,1fr));gap:18px;margin:14px 0 6px">
<div><div style="font-weight:800;color:#0a6c63;margin-bottom:8px">🇰🇷 한국인이 많이 가는 곳</div><div class="ranklist">${homeMini(visitors.kor, '', 'num')}</div><div style="font-size:.75rem;color:#9ca3af;margin-top:6px">${visitors.period || ''} 기준</div></div>
<div><div style="font-weight:800;color:#6d28d9;margin-bottom:8px">🌏 외국인이 많이 가는 곳</div><div class="ranklist">${homeMini(visitors.fgn, 'fgn', 'num')}</div><div style="font-size:.75rem;color:#9ca3af;margin-top:6px">${visitors.period || ''} 기준</div></div>
<div><div style="font-weight:800;color:#e0502f;margin-bottom:8px">🌞 ${HOME_M}월엔 여기가 붐벼요</div><div class="ranklist">${homeMini(HOME_SEASON, 'hot', 'season')}</div><div style="font-size:.75rem;color:#9ca3af;margin-top:6px">평소 대비 배수 · 작년 ${HOME_M}월 실적</div></div>
</div>
<p style="margin:10px 0 4px"><a href="/trend/" style="display:inline-block;background:#0f9d8f;color:#fff;font-weight:800;padding:10px 22px;border-radius:24px">인기 여행지 랭킹 전체 보기 →</a></p>` : '';

const FAQ_HOME = [
  ["이번 주말 내 주변에서 열리는 축제는 어떻게 찾나요?","축제모아 홈에서 '내 주변 축제(📍)' 버튼을 누르면 현재 위치 기준 가까운 순으로 정렬됩니다. 검색 페이지에서 지역과 날짜(이번 주말)로도 걸러 볼 수 있습니다."],
  ["2026년 여름에 갈 만한 축제는 무엇이 있나요?","7~8월에는 보령머드축제, 강릉단오제, 부산바다축제처럼 물·불꽃·야시장 축제가 많습니다. 월별 페이지에서 진행 중·예정 축제를 D-day와 함께 볼 수 있습니다."],
  ["반려견과 함께 갈 수 있는 곳도 있나요?","네. '반려견 동반' 필터와 반려동물 동반 여행지 페이지에서 동반 가능한 장소를 찾을 수 있습니다."],
  ["오일장(5일장)은 언제 서나요?","장터 페이지에서 지역별 오일장의 다음 장날을 자동으로 계산해 보여줍니다. 상설시장도 함께 표시됩니다."]
];
const FAQ_HOME_HTML = `<div class="wrap"><section class="faqbox"><h2>❓ 자주 묻는 질문</h2>${FAQ_HOME.map(q=>`<details><summary>${q[0]}</summary><p>${q[1]}</p></details>`).join('')}</section></div>`;
const FAQ_HOME_LD = `<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'FAQPage',mainEntity:FAQ_HOME.map(q=>({'@type':'Question',name:q[0],acceptedAnswer:{'@type':'Answer',text:q[1]}}))})}</script>`;

// ---------- 히어로 라이브 문구 ----------
// "살아있는 사이트" 느낌은 영상이 아니라 **매일 바뀌는 숫자**에서 나온다.
// 빌드가 매일 돌므로(자동글쓰기 09:32) 아래 문구도 매일 달라진다.
const HERO_LIVE = (() => {
  // ⚠️ stret/trails 는 이 시점보다 뒤에서 로드되므로 파일에서 직접 센다
  const cntFile = f => { try { const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')); return Array.isArray(j) ? j.length : 0; } catch (e) { return 0; } };
  const nWalk = cntFile('stret.json') + cntFile('trails.json');
  const nSpot = cntFile('spots_ko.json');
  const today = TODAY.replace(/-/g, '');
  const d0 = new Date(+TODAY.slice(0, 4), +TODAY.slice(5, 7) - 1, +TODAY.slice(8, 10));
  const ymd = d => d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
  // 이번 주말(다가오는 토·일)
  const sat = new Date(d0); sat.setDate(sat.getDate() + ((6 - sat.getDay() + 7) % 7));
  const sun = new Date(sat); sun.setDate(sun.getDate() + 1);
  // 45일 넘게 이어지는 것은 «축제»가 아니라 상설 프로그램이다(「2026 문화가 있는 날」288일 등).
  const yd = s => new Date(+String(s).slice(0, 4), +String(s).slice(4, 6) - 1, +String(s).slice(6, 8));
  const SHORT = f => (yd(f.end) - yd(f.start)) / 86400e3 + 1 <= 45;

  // ⚠️ 2026-08-18: 여기서 apiFests 를 그냥 세는 바람에 히어로는 「이번 주말 51개」라고 말하는데
  //    바로 아래 주말 카드에는 2개만 떴다. **세는 것과 보여주는 것이 다른 목록이었다.**
  //    이제 주말 카드와 똑같이 HOME_POOL(큐레이션 + fest-live)에서 센다.
  const isoD = d => d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  const now = HOME_POOL.filter(f => f.s <= TODAY && f.e >= TODAY);
  const wk = HOME_POOL.filter(f => f.s <= isoD(sun) && f.e >= isoD(sat));
  // 곧 시작하는 축제 (7일 이내)
  const soon = apiFests.filter(f => {
    const s = String(f.start); if (s <= today || !SHORT(f)) return false;
    const dt = new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8));
    return Math.round((dt - d0) / 86400e3) <= 7;
  }).sort((a, b) => String(a.start).localeCompare(String(b.start)));

  // 이달 가장 붐비는 곳 / 한산한 곳
  const M = d0.getMonth() + 1;
  const rep = [1, 4, 8, 10].reduce((a, b) => (Math.abs(b - M) < Math.abs(a - M) ? b : a), 1);
  const list = ((visitors.seasonByMonth || {}).months || {})[String(rep)] || [];
  const hot = list.filter(r => r.idx).sort((a, b) => b.idx - a.idx)[0];
  // ⚠️ '한적한 곳'에 서울 동작구 같은 자치구가 뽑히면 여행지로 안 읽힌다. 광역시 구는 뺀다.
  const METRO_SIDO = ['서울', '부산', '대구', '인천', '광주', '대전', '울산'];
  const quiet = list.filter(r => r.idx && r.num > 1500000
    && !(METRO_SIDO.indexOf(r.sido) >= 0 && /구$/.test(r.name)))
    .sort((a, b) => a.idx - b.idx)[0];

  // 롤링 문구 — 방문할 때마다 순환한다
  const lines = [];
  if (now.length) lines.push(`🎪 지금 <b>${now.length}개</b> 축제가 열리고 있어요`);
  if (wk.length) lines.push(`📅 이번 주말엔 <b>${wk.length}개</b>가 열립니다`);
  if (soon.length) lines.push(`⏳ <b>${esc(soon[0].title)}</b> 개막이 코앞이에요`);
  if (hot) lines.push(`🔥 이달 가장 붐비는 곳 · <b>${esc(hot.sido)} ${esc(hot.name)}</b> 평소의 ×${hot.idx}`);
  if (quiet) lines.push(`🤫 사람 적은 곳 찾는다면 · <b>${esc(quiet.sido)} ${esc(quiet.name)}</b> ×${quiet.idx}`);
  lines.push(`🥾 걷기길 <b>${nWalk.toLocaleString()}</b>개 코스를 거리·소요시간까지`);
  if (!lines.length) lines.push('🎪 전국 축제와 오일장 일정을 한눈에');

  // 홈 히어로 지도 — 오늘 서는 오일장 + 지금 열리는 공공데이터 축제
  // ⚠️ 2026-08-22 수정: daysNum엔 10일장이 literal 10으로 들어있어(0이 아니다) d0.getDate()%10만으로
  //    includes() 검사하면 10·20·30일에 10일장을 못 찾는 버그가 있었다. 이제 marketsOpenToday는
  //    위쪽(marketsDay 바로 아래)에서 한 번만 계산해 /jangteo/ 페이지와 같은 배열을 공유한다.
  const liveFests = FEST_LIVE.filter(f => f.s <= TODAY && f.e >= TODAY);
  // 위경도를 미니맵 좌표(%)로 — 정밀 지도가 아니라 장식용이라 남한 대략 범위로만 투영한다
  const projX = lo => Math.max(4, Math.min(96, ((lo - 124.5) / (130.9 - 124.5)) * 100));
  const projY = la => Math.max(4, Math.min(96, (1 - (la - 33.0) / (38.9 - 33.0)) * 100));
  const mapMarkets = marketsOpenToday.filter(m => +m.x && +m.y).slice(0, 6)
    .map(m => ({ name: m.name, region: m.region, city: m.city, x: projX(+m.x), y: projY(+m.y) }));
  const mapFests = liveFests.filter(f => +f.lo && +f.la).slice(0, 8)
    .map(f => ({ name: f.n, region: f.r, x: projX(+f.lo), y: projY(+f.la) }));

  return {
    lines,
    marketsOpenToday, mapMarkets, mapFests,
    stats: [
      ['🎪', now.length || festivals.length, now.length ? '지금 열리는 축제' : '축제'],
      ['📅', wk.length, '이번 주말'],
      ['🏮', marketsOpenToday.length, '오늘 서는 오일장'],
      ['🥾', nWalk, '걷기길 코스']
    ]
  };
})();


// 히어로 인터랙션 — 카운트업 · 라이브 문구 롤링 · 스크롤 등장
// ⚠️ prefers-reduced-motion 이면 전부 끈다(접근성). 모션이 과하면 오히려 싸구려로 보인다.
const HERO_JS = `<script>
(function(){
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1) 숫자 카운트업
  function countUp(el){
    var to = +el.getAttribute('data-to') || 0;
    if (reduce || to === 0){ el.textContent = to.toLocaleString('ko-KR'); return; }
    var dur = 900, t0 = null;
    function step(t){
      if(!t0) t0 = t;
      var p = Math.min((t - t0) / dur, 1);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(to * e).toLocaleString('ko-KR');
      if(p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var cnts = [].slice.call(document.querySelectorAll('.hero-stats .cnt'));
  if ('IntersectionObserver' in window){
    var io = new IntersectionObserver(function(es){
      es.forEach(function(e){ if(e.isIntersecting){ countUp(e.target); io.unobserve(e.target); } });
    }, {threshold:.4});
    cnts.forEach(function(el){ io.observe(el); });
  } else { cnts.forEach(countUp); }

  // 2) 라이브 문구 롤링
  var box = document.getElementById('hero-live-txt');
  var raw = document.getElementById('hero-live-data');
  if (box && raw && !reduce){
    var lines = [];
    try { lines = JSON.parse(raw.textContent); } catch(e){}
    if (lines.length > 1){
      var i = 0;
      setInterval(function(){
        i = (i + 1) % lines.length;
        box.style.opacity = 0;
        setTimeout(function(){ box.innerHTML = lines[i]; box.style.opacity = 1; }, 450);
      }, 4200);
    }
  }

  // 3) 스크롤 등장
  if (!reduce && 'IntersectionObserver' in window){
    var ro = new IntersectionObserver(function(es){
      es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('on'); ro.unobserve(e.target); } });
    }, {threshold:.12});
    [].slice.call(document.querySelectorAll('.reveal')).forEach(function(el){ ro.observe(el); });
  } else {
    [].slice.call(document.querySelectorAll('.reveal')).forEach(function(el){ el.classList.add('on'); });
  }
})();
<\/script>`;

const heroMoreMarkets = Math.max(0, HERO_LIVE.marketsOpenToday.length - 3);
const heroMarketChipsHtml = HERO_LIVE.marketsOpenToday.length
  ? HERO_LIVE.marketsOpenToday.slice(0, 3)
      .map(m => `<div class="home-chip">🏮 <b>${esc(m.name)}</b> · ${esc(m.region)} ${esc(m.city)}</div>`).join('')
    + (heroMoreMarkets ? `<div class="home-chip more">+ ${heroMoreMarkets}곳 더</div>` : '')
  : `<div class="home-chip more">오늘은 서는 오일장이 없어요</div>`;
const heroMapPtsHtml = HERO_LIVE.mapFests.map(f => `<div class="home-map-pt fes" style="top:${f.y}%;left:${f.x}%" title="${esc(f.name)}"></div>`).join('')
  + HERO_LIVE.mapMarkets.map(m => `<div class="home-map-pt mkt" style="top:${m.y}%;left:${m.x}%" title="${esc(m.name)}"></div>`).join('');
// 통계 카드 4장을 각각 관련 섹션/페이지로 눌러 이동할 수 있게 — HERO_LIVE.stats 배열 순서와 1:1로 맞춘다
// [🎪 지금 열리는 축제, 📅 이번 주말, 🏮 오늘 서는 오일장, 🥾 걷기길 코스]
const STAT_LINKS = ['#nearby-grid', '#weekend-title', '/jangteo/#jt-today', '/trails/'];

const indexContent = `<div class="home-hero">
<div class="home-hero-inner">
<div class="home-live"><span class="dot"></span><span id="hero-live-txt">${HERO_LIVE.lines[0]}</span></div>
<div class="home-grid">
<div class="home-left">
<h1>축제모아</h1>
<p class="home-h1sub">오늘, 전국에서 <b>${(HERO_LIVE.stats[0][1]).toLocaleString()}개</b> 축제가 열리고 있어요</p>
${/* 🏷 2026-09-14 — 홈은 AI 가 가장 많이 인용하는 페이지인데(각주 10건) 본문에 자기 지칭이
      «구매박스 문구와 블로그 카드 제목»뿐이었다. 여기가 「누가 만든 사이트인가」를 적을 자리다.
      ⛔ travel-info.co.kr 이 같은 이름(title·h1·og 전부 「축제모아」)에 alternateName 으로
         「ChukjeMoa」까지 박아 뒀다. 이름을 본문에서 되찾지 않으면 각주만 우리에게 달린다. */''}
<p>축제모아는 한국관광공사·문화체육관광부·행정안전부 공공데이터에서 전국 축제 <b>${apiFests.length.toLocaleString()}건</b>과 오일장 <b>${marketsDay.length}곳</b>의 장날을 모아 매일 갱신하는 무료 정보 사이트입니다. 가족 나들이 계획이 3분이면 끝나요.</p>
<div class="hsrch hsrch-hero" id="hsrch-hero"><input type="search" placeholder="축제·지역·계곡 검색" autocomplete="off" aria-label="사이트 검색"><div class="hres"></div></div>
<div class="home-stats hero-stats">${HERO_LIVE.stats.map(([e, n, l], i) => `<a class="stat" href="${STAT_LINKS[i] || '#'}"><b class="cnt" data-to="${n}">0</b><div class="stat-label">${e} ${l}</div></a>`).join('')}</div>
<div class="home-cta"><a class="home-cta1" href="#weekend-title">이번 주말 축제 보기</a><a class="home-cta2" href="/course/">🧭 내 조건으로 코스 짜기</a></div>
<div class="home-noti" id="home-noti" hidden><button type="button" id="noti-btn" class="noti-btn">🔔 새 축제·장날 알림 받기</button><span class="noti-state" id="noti-state"></span></div>
</div>
<div class="home-right">
<div class="home-map">
<div class="home-map-cap">오늘 열리는 곳 · <a href="/map/">지도로 보기</a></div>
<div class="home-map-shape"></div>
${heroMapPtsHtml}
<div class="home-map-legend"><span><i style="background:#0f9d8f"></i>축제</span><span><i style="background:#ff6b4a"></i>오일장</span></div>
</div>
<div class="home-market-row">${heroMarketChipsHtml}</div>
</div>
</div>
</div>
<script id="hero-live-data" type="application/json">${JSON.stringify(HERO_LIVE.lines)}</script>
</div>
<main><div class="wrap">
<div id="myfavs-sec" style="display:none">
<h2 class="sec">💖 내가 찜한 축제</h2>
<div class="wkgrid" id="myfavs"></div>
</div>
<div id="myjangteofavs-sec" style="display:none">
<h2 class="sec">🏮 내가 찜한 오일장</h2>
<div class="wkgrid" id="myjangteofavs"></div>
</div>
<!-- 새해 해맞이 띠: 매년 12/15~1/1만 (2026-12-14) -->
${(TODAY >= '2026-12-15' && TODAY <= '2027-01-01') || (TODAY.slice(5) >= '12-15' || TODAY.slice(5) <= '01-01') ? `<a class="home-sunrise-band" href="/winter/sunrise/" style="display:block;margin:18px 0 4px;padding:12px 14px;border-radius:12px;background:linear-gradient(90deg,#fff1e0,#ffe3d1);color:#8a3b12;text-decoration:none;font-weight:700">🌅 새해 해맞이·해넘이·제야의 종 — 전국 행사 날짜표와 1월 1일 해 뜨는 시각 →</a>` : ''}
${/* 2026-12-22 연간 검색 달력: «얼음낚시·산천어» 검색이 1월 첫 주부터 오른다 — 12/26~2/7 첫 화면에 띠 */ (TODAY.slice(5) >= '12-26' || TODAY.slice(5) <= '02-07') ? `<a class="home-icefish-band" href="/winter/ice-fishing/" style="display:block;margin:8px 0 4px;padding:12px 14px;border-radius:12px;background:linear-gradient(90deg,#e6f4ff,#d8ecff);color:#0b4a7a;text-decoration:none;font-weight:700">🎣 산천어·송어·빙어 얼음낚시 축제 — 전국 날짜·요금·어종 한눈에 →</a>` : ''}
<h2 class="sec" id="weekend-title">이번 주말 갈 만한 축제</h2>
<div class="wkgrid" id="weekend"></div>
<p class="note" style="margin-top:8px">저희가 정리한 축제와 <b>한국관광공사 TourAPI</b>의 축제를 함께 봅니다. 45일 넘게 이어지는 상설 프로그램은 빼고, 실제로 그 주말에 열리는 것만 골랐습니다. 일정은 주최 측 사정으로 바뀔 수 있으니 방문 전에 확인해 주세요.</p>
${WEEKEND_JS}
${MARKET_FAV_JS}
<a class="testbanner" href="/test/"><strong>🔮 30초 축제 취향 테스트</strong><span>4가지 질문으로 나에게 딱 맞는 축제를 찾아드려요 — 결과를 친구에게 공유해보세요!</span></a>
<h2 class="sec">지금 &amp; 곧 열리는 축제 <button id="nearby-btn" class="nearby-btn" style="margin-left:10px;vertical-align:middle">📍 내 주변 축제 보기</button></h2>
<div class="grid" id="nearby-grid">${upcoming.map(festCard).join('\n')}</div>
<h2 class="sec">월별 축제 일정</h2>
${monthNavHtml}
${visitorSection}
<h2 class="sec">전국 오일장 — 오늘 서는 장은?</h2>
<p class="note">성남 모란장, 정선아리랑시장, 봉평장 등 전국 유명 5일장 날짜를 정리했어요.</p>
${buyBox('jangteo')}
<p><a href="/jangteo/" style="display:inline-block;background:#ff6b4a;color:#fff;font-weight:700;padding:10px 22px;border-radius:24px">오일장 날짜 보러가기 →</a></p>
<h2 class="sec">축제 가이드</h2>
<div class="bloglist">
${postsNewest.slice(0, 8).map(p => `<a href="/blog/${p.slug}/">${esc(p.title)}<span>${p.date}</span></a>`).join('\n')}
</div>
<p style="margin:10px 0 0"><a href="/blog/" style="display:inline-block;font-weight:700;color:#0f766e">축제 가이드 전체 ${posts.length}편 보기 →</a></p>
${letterBox('/')}
</div></main>${LETTER_JS}`;

// ---------- 홈 하단 '이 사이트가 가진 것' ----------
// 홈이 사이트에서 가장 얇았다(2026-08-08 진단). 광고 문구가 아니라 **실제 보유 데이터를 숫자로** 적는다.
// 숫자는 하드코딩하지 않고 파일에서 세어 쓴다 — 데이터가 늘면 문장도 같이 늘어난다.
const HOME_DEPTH = (() => {
  const cnt = f => { try { const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')); return Array.isArray(j) ? j.length : 0; } catch (e) { return 0; } };
  const nFes = cnt('festivals_api.json'), nSpot = cnt('spots_ko.json'), nWalk = cnt('stret.json') + cnt('trails.json');
  const nAcc = cnt('accessible.json'), nFood = cnt('restaurants_ko.json'), nCafe = cnt('cafes_ko.json');
  const nStay = cnt('stays_ko.json'), nPet = cnt('pets.json'), nMt = cnt('mountains_ko.json');
  const nVly = cnt('valleys.json'), nMpl = cnt('maple.json'), nOns = cnt('onsen.json'), nMkt = marketsDay.length;
  let openPct = 0;
  try { const a = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/restaurants_ko.json'), 'utf8')); openPct = Math.round(a.filter(x => x.open).length / a.length * 100); } catch (e) { }
  const nFesPage = FEST_PAGES.length;
  const nSg = (((visitors.seasonByMonth || {}).months || {})['8'] || []).length;

  // ⚠️ 2026-08-10: 상세 140개·코스 13개를 만들어 놓고 홈에서 가는 길을 안 만들었다.
  //    "만들었는데 못 찾겠다"는 지적이 나온 이유. 홈 상단부에 진입 카드를 둔다.
  return `<div class="wrap">
<h2 class="sec">깊이 보고 싶으면 여기부터</h2>
<div class="egrid">
<a class="ecard" href="/festival/"><span class="ei">📄</span><b>축제 상세 ${nFesPage}곳</b>
<span>일정만이 아니라 그 동네 붐빔 정도, 근처 맛집·카페 영업시간, 걷기길 거리, 축제 중심 하루 코스까지 한 페이지에.</span></a>
<a class="ecard" href="/course/"><span class="ei">🧭</span><b>추천 코스 13개</b>
<span>지역·테마별로 짜 둔 당일치기~2박3일. 날짜와 조건을 넣으면 이동시간까지 계산해 새로 짜 드립니다.</span></a>
<a class="ecard" href="/trails/"><span class="ei">🥾</span><b>걷기길 ${nWalk.toLocaleString()}개 코스</b>
<span>제주올레·해파랑길·갈맷길까지 브랜드별·지역별로. 거리와 소요시간을 붙여 놨습니다.</span></a>
<a class="ecard" href="/trend/"><span class="ei">🔥</span><b>인기 여행지 랭킹</b>
<span>작년 같은 달 대비 성수기 배수로 계산합니다. 지금 붐비는 곳과 한적한 곳을 같이 보여드립니다.</span></a>
</div>
</div>
<div class="wrap">
<h2 class="sec">축제모아가 가진 것</h2>
<p>여행 정보를 '많이 모은' 사이트는 이미 많습니다. 저희가 다르게 하려는 건 <b>숫자로 답하는 것</b>입니다.
어디가 예쁘다는 말 대신, 그 동네가 이번 달 평소보다 몇 배 붐비는지를 방문자 데이터로 보여드립니다.
전국 ${nSg}개 시·군·구의 방문자 수를 그 지역 자신의 평소 하루 평균과 비교한 값이라, 큰 도시가 아니라 <b>제철을 맞은 작은 지역</b>도 위로 올라옵니다.</p>

<div class="hdgrid">
<div><b>${nFes.toLocaleString()}</b><span>축제 (개별 페이지 ${nFesPage}곳)</span></div>
<div><b>${nSpot.toLocaleString()}</b><span>관광지</span></div>
<div><b>${nWalk.toLocaleString()}</b><span>걷기길 코스 (거리·소요시간·난이도)</span></div>
<div><b>${nAcc.toLocaleString()}</b><span>무장애 여행 정보</span></div>
<div><b>${nFood.toLocaleString()}</b><span>음식점 (영업시간 ${openPct}%)</span></div>
<div><b>${nCafe.toLocaleString()}</b><span>카페</span></div>
<div><b>${nStay.toLocaleString()}</b><span>숙소</span></div>
<div><b>${nPet.toLocaleString()}</b><span>반려동물 동반 가능</span></div>
<div><b>${(nMt + nVly + nMpl + nOns).toLocaleString()}</b><span>명산·계곡·단풍·온천</span></div>
<div><b>${nMkt.toLocaleString()}</b><span>오일장 (다음 장날 자동 계산)</span></div>
</div>
<style>
.hdgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:10px;margin:14px 0}
.hdgrid div{background:#fff;border-radius:14px;padding:13px 15px;box-shadow:0 2px 10px rgba(31,41,55,.06)}
.hdgrid b{display:block;font-size:1.32rem;font-weight:900;color:#0a6c63;line-height:1.2}
.hdgrid span{display:block;font-size:.79rem;color:#6b7280;margin-top:3px;line-height:1.45}
.hdlist{list-style:none;padding:0;margin:12px 0}
.hdlist li{background:#fff;border-radius:12px;padding:12px 15px;margin-bottom:8px;box-shadow:0 2px 8px rgba(31,41,55,.06);font-size:.93rem;color:#374151;line-height:1.65}
.hdlist li b{color:#0a6c63}
</style>

<h2 class="sec">여기서 할 수 있는 것</h2>
<ul class="hdlist">
<li><b><a href="/course/">코스 짜기</a></b> — 지역·날짜·동행(아이·부모님·반려견·휠체어)·중점만 고르면 그 지역의 축제·걷기길·자연·식당·카페·숙소를 <b>동선 순서로</b> 묶어 시간표를 만듭니다. 걷기길은 실제 거리와 소요시간이 있어서 하루에 무리인지 아닌지를 계산할 수 있습니다. 만든 코스를 두고 AI에게 "2일차가 빡빡해요" 같은 걸 물어볼 수도 있습니다.</li>
<li><b><a href="/hot/">요즘 어디 가지</a></b> — 이번 달 실제로 사람이 몰린 동네를 평소 대비 배수로 줄 세웠습니다. 광고나 인기 순위가 아닙니다.</li>
<li><b><a href="/trip-cost/">여행비용 계산기</a></b> — 출발지와 목적지를 넣으면 자차(유류비·통행료)와 대중교통(KTX·시외버스)을 비교합니다.</li>
<li><b><a href="/trails/">걷기 여행</a></b> — 전국 걷기길 ${nWalk.toLocaleString()}개 코스를 브랜드별(해파랑길·남파랑길·제주올레·지리산둘레길 등)과 지역별로 정리했습니다. 코스마다 거리·소요시간·난이도가 있습니다.</li>
<li><b><a href="/accessible/">무장애 여행</a></b> — 휠체어·유아차로 갈 수 있는 곳만 모았습니다. 이 정보를 이 정도 규모로 정리한 곳은 많지 않습니다.</li>
<li><b><a href="/jangteo/">오일장</a></b> — 날짜 끝자리로 다음 장날을 자동 계산합니다. 가려는 날짜를 넣으면 그날 열리는 장이 표시됩니다.</li>
</ul>

<h2 class="sec">저희가 모르는 것</h2>
<p>쓸모 있으려면 못 하는 것부터 밝히는 게 맞다고 봅니다.
<b>영업시간과 휴무일</b>은 공공데이터에 등록된 곳만 표시하며, 없는 곳은 "정보 없음"으로 비워 둡니다. 추정해서 채우지 않습니다.
<b>이동시간</b>은 직선거리에 보정계수를 곱한 추정치입니다. 실제 도로 경로가 아닙니다.
<b>숙소 가격과 빈방</b>은 저희 데이터에 없습니다. 위치와 유형만 보여드립니다.
<b>붐빔 배수</b>는 특정 장소가 아니라 그 시·군·구 전체의 방문자 수 기준입니다.
축제 일정은 주최 측이 먼저 바꾸고 공공데이터가 늦게 반영되는 경우가 있으니, 출발 전 문의 전화로 확인하시는 편이 안전합니다.</p>

<p class="note">데이터 출처: 한국관광공사 TourAPI · 전국길관광정보 표준데이터 · 한국관광공사 「한국관광 데이터랩」 · 국가유산청 · 한국철도공사 운임 · 국토교통부 TAGO.</p>
</div>`;
})();

// ---------- 🏷 브랜드 실체(Organization + WebSite) — 2026-09-09 신설 ----------
// ℹ️ 2026-09-14: BRAND_LD 정의는 파일 맨 앞(SITE_NAME 근처)으로 옮겼다 — layout() 이 전 페이지에
//    이걸 넣기 때문이다. 여기 두면 월별·장터 페이지 생성 시 TDZ 에러가 난다.

// 홈 Event 9개가 전부 /search/ 를 가리키고 있었다 → 개별 축제 페이지가 있으면 그쪽으로.
const _festSlugByName = new Map();
FEST_PAGES.forEach(f => { const k = String(f.title || '').replace(/\s/g, ''); if (k) _festSlugByName.set(k, f.slug); });
function festUrlOf(f) {
  const s = _festSlugByName.get(String(f.name || f.title || '').replace(/\s/g, ''));
  if (s) return SITE + '/festival/' + s + '/';
  // ⚠️ 여러 달에 걸치는 축제(「금남로 차 없는 거리」처럼 7~11월)는 MONTHS 순서대로 찾으면
  //    «지난 달» 페이지를 가리킨다 — 첫 렌더에서 실제로 /2026-07/ 이 나왔다.
  //    이번 달 이후 중 가장 이른 달을 고르고, 그런 게 없으면 마지막 달을 쓴다.
  const hit = MONTHS.filter(mm => (f.month || []).some(m => mm.months.includes(m)));
  const mk = hit.find(mm => mm.key >= CUR_MONTH_KEY) || hit[hit.length - 1] || null;
  return mk ? SITE + '/' + mk.key + '/' : '';
}

writePage('.', layout(
  `${SITE_NAME} — 전국 축제·오일장 일정 총정리 (2026)`,
  `2026 전국 축제 일정과 오일장(5일장) 날짜를 한눈에. 월별·지역별 축제 정보, 보령머드축제부터 화천산천어축제까지.`,
  '/', indexContent + HOME_DEPTH + FAQ_HOME_HTML + HERO_JS,
  // 2026-09-14: BRAND_LD 는 layout() 이 전 페이지에 넣으므로 여기서 빼야 «중복»이 안 된다.
  { jsonld: eventsJsonLd(upcoming, festUrlOf) + FAQ_HOME_LD, alternates: homeAlts() }));

// ---------- 개인정보처리방침 ----------
const privacyContent = `<main><div class="wrap"><article>
<h1>개인정보처리방침</h1>
<p>시행일: 2026년 10월 2일 (이전 버전: 2026년 7월 11일 — 7항 「뉴스레터 구독」 신설)</p>
<h2>1. 개요</h2>
<p>축제모아(chukjemoa.co.kr, 이하 "사이트")는 이용자의 개인정보를 중요시하며, 관련 법령을 준수합니다. 본 사이트는 회원가입 없이 이용 가능하며, 이용자가 직접 입력하는 개인정보는 이용자가 스스로 신청하는 뉴스레터 구독(7항)의 이메일 주소 외에는 수집·저장하지 않습니다.</p>
<h2>2. 쿠키 및 광고</h2>
<p>본 사이트는 Google AdSense 광고를 게재합니다. Google을 포함한 제3자 광고 사업자는 쿠키를 사용하여 이용자의 이전 방문 기록을 바탕으로 광고를 게재할 수 있습니다. Google의 광고 쿠키 사용으로 Google 및 파트너는 사이트 방문 기록에 기반한 맞춤 광고를 제공할 수 있습니다.</p>
<p>이용자는 <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener">Google 광고 설정</a>에서 맞춤 광고를 비활성화할 수 있습니다.</p>
<h2>3. 분석 도구</h2>
<p>사이트 개선을 위해 방문 통계 도구를 사용할 수 있으며, 이 과정에서 IP 주소·브라우저 정보 등 비식별 정보가 자동 수집될 수 있습니다.</p>
<h2>4. 위치정보</h2>
<p>"내 주변 축제" 기능은 이용자가 버튼을 눌러 동의한 경우에만 브라우저의 위치정보를 사용하며, 위치정보는 거리 계산에만 일시적으로 사용되고 서버로 전송·저장되지 않습니다.</p>
<h2>5. 외부 링크</h2>
<p>본 사이트는 축제 공식 홈페이지 등 외부 사이트 링크를 포함합니다. 외부 사이트의 개인정보 처리에 대해서는 책임지지 않습니다.</p>
<h2>6. 문의</h2>
<p>개인정보 관련 문의: goohw593@gmail.com</p>
<h2>7. 뉴스레터(「이주의 축제모아」) 구독</h2>
<p>이용자가 <a href="/letter/">구독 신청칸</a>에 이메일 주소를 입력하고 수집·이용에 동의한 경우에만 아래와 같이 처리합니다.</p>
<ul>
<li>수집 항목: 이메일 주소 (신청 시각, 신청한 페이지 주소, 동의한 방침 버전이 함께 기록됩니다)</li>
<li>이용 목적: 「이주의 축제모아」 주간 소식 메일 발송</li>
<li>보유·이용 기간: 구독 해지 요청 시까지. 해지 요청을 받으면 지체 없이 파기합니다.</li>
<li>보관 위치: 데이터베이스 서비스 Supabase(서울 리전)에 저장하며, 외부에서 직접 열람할 수 없도록 접근을 제한합니다.</li>
<li>제3자 제공: 하지 않습니다. 메일 발송을 위해 발송 대행 서비스를 이용하게 되면, 시작 전에 수탁자와 위탁 업무를 이 방침에 먼저 공개합니다.</li>
<li>동의 거부: 동의하지 않을 수 있으며, 이 경우 구독 신청만 할 수 없고 사이트 이용에는 제한이 없습니다.</li>
<li>열람·정정·해지·삭제: goohw593@gmail.com 으로 요청하시면 처리합니다. 발송을 시작하면 매 메일에도 수신 거부 방법을 안내합니다.</li>
</ul>
</article></div></main>`;
writePage('privacy', layout(`개인정보처리방침 | ${SITE_NAME}`, `축제모아가 수집하는 정보와 쓰임, 보관 기간, 광고·분석 도구(구글 애널리틱스·애드센스)의 쿠키 사용, 이용자의 열람·삭제 요청 방법을 정리했습니다.`, '/privacy/', privacyContent));

// ---------- 킥① 축제 취향 테스트 ----------
const QUIZ_JS = `<script>
(function(){
  // 축제 배열은 /fest.json 하나로 뺐다(2026-08-18) — 홈과 이 페이지가 같은 파일을 쓴다.
  let F = [];
  fetch('/fest.json').then(function(r){ return r.json(); }).then(function(d){ F = d; }).catch(function(){});
  const EMOJI = ${JSON.stringify(CAT_EMOJI)};
  const TYPES = {
    '물놀이': ['💦 여름 물개상', '더위는 정면돌파! 시원하게 젖어야 진짜 축제죠.'],
    '음악': ['🎵 페스티벌 프로참석러', '음악이 울리는 곳이 곧 내 자리. 떼창은 필수!'],
    '음식': ['🍜 축제는 먹으러 가는 편', '축제의 완성은 먹거리. 한 손엔 꼬치, 한 손엔 지도!'],
    '꽃': ['🌸 감성 사진 장인', '꽃길만 걷고 싶은 당신, 인생샷은 덤이에요.'],
    '문화': ['🎭 문화 산책러', '천천히 보고 느끼는 게 좋은 교양파 여행자.'],
    '불꽃': ['🎆 불꽃 낭만러', '밤하늘에 터지는 그 순간을 위해 축제에 갑니다.'],
    '전통': ['🏮 옛멋 탐험가', '장터 국밥에 민속놀이, 정겨운 게 최고죠.'],
    '빛': ['✨ 야경 수집가', '반짝이는 불빛 아래에서 가장 행복한 타입.'],
    '눈': ['⛄ 겨울왕국 주민', '추울수록 신나는 겨울축제 마니아!'],
    '기타': ['🎪 축제 만능러', '어떤 축제든 즐길 준비 완료, 만능 나들이꾼!']
  };
  const QS = [
    { q: '이번 나들이, 누구랑 가세요?', o: [
      ['👨‍👩‍👧 아이들과 가족끼리', {'물놀이':2,'전통':1,'눈':2,'기타':1}],
      ['💕 연인과 둘이서', {'꽃':2,'빛':2,'불꽃':2}],
      ['🍻 친구들과 우르르', {'음악':3,'음식':2,'물놀이':1}],
      ['🎧 혼자 여유롭게', {'문화':3,'꽃':1,'전통':1}]
    ]},
    { q: '축제에서 제일 기대되는 건?', o: [
      ['🍢 길거리 먹거리 털기', {'음식':3,'전통':1}],
      ['🎤 무대·공연·음악', {'음악':3,'불꽃':1}],
      ['📸 인생샷 건지기', {'꽃':2,'빛':2,'눈':1}],
      ['🖐️ 체험하고 구경하기', {'문화':2,'전통':2,'물놀이':1}]
    ]},
    { q: '끌리는 분위기는?', o: [
      ['🌊 시원하고 짜릿하게', {'물놀이':3,'음악':1}],
      ['🌙 로맨틱하고 반짝반짝', {'빛':3,'불꽃':2,'꽃':1}],
      ['🍲 정겹고 구수하게', {'전통':3,'음식':1}],
      ['🍃 조용하고 아늑하게', {'문화':2,'꽃':2,'눈':1}]
    ]},
    { q: '언제 떠나고 싶어요?', o: [
      ['🔥 당장 이번 주말!', {}, 'weekend'],
      ['📅 이번 달 안에', {}, 'month'],
      ['🍁 선선한 가을에', {'꽃':1,'불꽃':1}, 'fall'],
      ['❄️ 눈 오는 겨울에', {'눈':2,'빛':1}, 'winter']
    ]}
  ];
  let step = 0, score = {}, time = 'any';
  const box = document.getElementById('quiz');
  function render() {
    if (step >= QS.length) return result();
    const q = QS[step];
    box.innerHTML = '<div class="qnum">Q' + (step+1) + ' / ' + QS.length + '</div><h2>' + q.q + '</h2>' +
      '<div class="opts">' + q.o.map((o, i) => '<button data-i="' + i + '">' + o[0] + '</button>').join('') + '</div>' +
      '<div class="dots">' + QS.map((x, i) => '<i class="' + (i <= step ? 'on' : '') + '"></i>').join('') + '</div>';
    box.querySelectorAll('.opts button').forEach(b => b.addEventListener('click', () => {
      const o = q.o[+b.dataset.i];
      Object.keys(o[1]).forEach(k => score[k] = (score[k] || 0) + o[1][k]);
      if (o[2]) time = o[2];
      step++; render();
    }));
  }
  function result() {
    const t = new Date(); t.setHours(0,0,0,0);
    const iso = d => d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
    const today = iso(t);
    const sat = new Date(t); sat.setDate(t.getDate() + ((6 - t.getDay() + 7) % 7));
    const sun = new Date(sat); sun.setDate(sat.getDate() + 1);
    const monthEnd = iso(new Date(t.getFullYear(), t.getMonth() + 1, 0));
    const top = Object.keys(score).sort((a, b) => score[b] - score[a]);
    const best = top[0] || '기타';
    const tinfo = TYPES[best] || TYPES['기타'];
    let pool = F.filter(f => f.e >= today);
    if (time === 'weekend') pool = pool.filter(f => f.s <= iso(sun) && f.e >= iso(sat));
    else if (time === 'month') pool = pool.filter(f => f.s <= monthEnd);
    else if (time === 'fall') pool = pool.filter(f => ['09','10','11'].indexOf(f.s.slice(5,7)) !== -1);
    else if (time === 'winter') pool = pool.filter(f => ['12','01','02'].indexOf(f.s.slice(5,7)) !== -1);
    const rank = f => { const i = top.indexOf(f.g); return i === -1 ? 99 : i; };
    pool.sort((a, b) => rank(a) - rank(b) || a.s.localeCompare(b.s));
    const recs = pool.slice(0, 3);
    const recHtml = recs.length ? recs.map(f =>
      '<a class="rec" href="/' + f.k + '/">' + (EMOJI[f.g]||'🎪') + ' <strong>' + f.n + '</strong><span>📍 ' + f.r + ' ' + f.c + ' · 📅 ' + f.s.replace(/-/g,'.') + ' ~ ' + f.e.replace(/-/g,'.') + '</span></a>').join('')
      : '<p class="note">조건에 맞는 축제가 없어요. 다른 계절로 다시 해보세요!</p>';
    box.innerHTML = '<div class="qnum">나의 축제 유형은</div>' +
      '<div class="result-type">' + tinfo[0] + '</div>' +
      '<p class="result-desc">' + tinfo[1] + '</p>' +
      '<h2 style="font-size:1.05rem;margin-bottom:12px">🎯 지금 딱 맞는 추천 축제</h2>' + recHtml +
      '<div class="share-row">' +
      '<button class="sh1" id="share-btn">📤 결과 공유하기</button>' +
      '<button class="sh3" id="retry-btn">🔄 다시 하기</button>' +
      '<a class="sh2" href="/">축제 더 보기</a></div>';
    document.getElementById('retry-btn').addEventListener('click', () => { step = 0; score = {}; time = 'any'; render(); });
    document.getElementById('share-btn').addEventListener('click', () => {
      const txt = '나의 축제 유형은 [' + tinfo[0] + ']! 너도 해봐 👉';
      const url = 'https://chukjemoa.co.kr/test/';
      if (navigator.share) navigator.share({ title: '축제 취향 테스트', text: txt, url: url }).catch(() => {});
      else navigator.clipboard.writeText(txt + ' ' + url).then(() => alert('링크가 복사됐어요! 카톡에 붙여넣어 보세요 💬'));
    });
  }
  render();
})();
</script>`;

const testContent = `<main><div class="wrap" style="padding-top:10px">
<div style="text-align:center;margin-bottom:22px">
<h1 style="font-size:1.6rem;font-weight:900;letter-spacing:-.02em">🔮 30초 축제 취향 테스트</h1>
<p class="note" style="margin-top:4px">4가지 질문으로 나에게 딱 맞는 전국 축제를 찾아드려요.</p>
</div>
<div class="quiz" id="quiz"></div>
<section class="explain" style="margin-top:30px">
<h2>어떤 테스트인가요</h2>
<p>축제는 취향을 많이 탑니다. 사람 많은 곳에서 신나게 노는 걸 좋아하는 사람이 있고, 조용한 곳에서 야경이나 꽃을 보며 걷는 걸 좋아하는 사람이 있습니다. 같은 주말에 같은 지역을 가도 어떤 축제를 고르느냐에 따라 만족도가 완전히 달라집니다.</p>
<p>이 테스트는 <b>네 가지 질문</b>으로 취향을 가늠해 <b>10가지 유형</b> 중 하나를 알려드리고, 그 유형에 맞는 축제 세 곳을 추천합니다. 30초면 끝나고, 결과는 링크로 친구에게 공유할 수 있습니다.</p>
<h3>이런 걸 물어봅니다</h3>
<ul>
<li>북적이는 분위기가 좋은지, 한적한 곳이 편한지</li>
<li>낮에 활동하는 편인지, 밤 풍경을 좋아하는지</li>
<li>먹거리·공연·체험 중 무엇을 우선하는지</li>
<li>가까운 곳 위주인지, 멀어도 괜찮은지</li>
</ul>
<h3>추천은 무엇을 기준으로 하나요</h3>
<p>결과 유형에 맞는 카테고리(물놀이·음악·음식·꽃·문화·불꽃·전통·빛·눈)를 골라, 지금 진행 중이거나 곧 열리는 축제 중에서 추천합니다. 축제 정보는 한국관광공사 공공데이터 기준이라 일정이 지난 축제는 빠집니다.</p>
<p>결과가 마음에 안 들면 다시 해보셔도 됩니다. 취향은 계절과 같이 가는 사람에 따라 바뀌니까요. 추천받은 축제를 눌러 상세 정보와 <a href="/trip-cost/">가는 비용</a>까지 바로 확인해 보세요.</p>
<h3>10가지 유형과 어울리는 축제</h3>
<p>테스트 없이 「나는 이 쪽이다」 싶은 유형이 있다면 바로 그 목록으로 가셔도 됩니다.</p>
<ul>
<li><b>💦 여름 물개상</b> — 물총·워터밤처럼 젖는 걸 각오하는 여름 축제. 더위가 한창일 때 몰려 있어 7~8월 일정을 먼저 보세요. 축제 뒤엔 <a href="/valley/">계곡</a>으로 이어 붙이면 하루가 채워집니다.</li>
<li><b>🎵 페스티벌 프로참석러</b> — 무대와 라인업이 중심인 음악 축제. 표가 미리 풀리는 편이라 <a href="/search/">축제 검색</a>에서 기간으로 걸러 미리 잡는 게 낫습니다.</li>
<li><b>🍜 축제는 먹으러 가는 편</b> — 지역 특산물이 주인공인 먹거리 축제. 같은 날 열리는 <a href="/jangteo/">오일장</a>을 끼우면 훨씬 잘 먹고 옵니다.</li>
<li><b>🌸 감성 사진 장인</b> — 벚꽃·유채·튤립 같은 <a href="/flower/">봄꽃 명소</a>와 가을 <a href="/maple/">단풍</a>. 며칠 차이로 절정이 지나가니 개화·절정 시기를 꼭 확인하세요.</li>
<li><b>🎭 문화 산책러</b> — 공연·전시·체험 위주라 붐빔이 덜한 평일에 가면 만족도가 올라갑니다. <a href="/trails/">걷기길</a>과 묶기 좋습니다.</li>
<li><b>🎆 불꽃 낭만러</b> — 하루 저녁에 몰리는 유형이라 자리싸움이 심합니다. 해 지는 시각과 교통 통제를 미리 보고 움직이세요.</li>
<li><b>🏮 옛멋 탐험가</b> — 민속·장터·전통놀이. <a href="/jangteo/">전국 오일장</a>이 사실상 같은 결이고, 장날만 맞추면 축제가 없는 주말에도 갈 곳이 생깁니다.</li>
<li><b>✨ 야경 수집가</b> — 빛축제·미디어아트. 겨울에 몰려 있어 <a href="/winter/">겨울 축제</a>와 겹칩니다.</li>
<li><b>⛄ 겨울왕국 주민</b> — 눈·얼음·빙어. 12~2월에 집중되고 결빙 상황에 따라 개막이 밀리는 일이 잦습니다.</li>
<li><b>🎪 축제 만능러</b> — 특별히 기우는 곳이 없는 유형. 이럴 땐 취향보다 <b>거리</b>로 고르는 게 실패가 적습니다. <a href="/">이번 주말 갈 만한 축제</a>부터 보세요.</li>
</ul>
<h3>자주 묻는 것</h3>
<p><b>결과에 나온 축제가 3개뿐인가요?</b><br>추천 카드는 조건에 가장 잘 맞는 3곳만 보여드립니다. 더 보시려면 <a href="/search/">축제 검색</a>에서 지역·기간·주제로 직접 좁혀 보세요.</p>
<p><b>이미 끝난 축제가 추천되기도 하나요?</b><br>아닙니다. 오늘 날짜 이후로 아직 끝나지 않은 축제만 후보에 넣습니다. 그래서 계절을 「눈 오는 겨울에」로 고르면 여름엔 후보가 적게 나올 수 있습니다.</p>
<p><b>추천이 안 나올 때도 있나요?</b><br>있습니다. 「당장 이번 주말」처럼 기간을 좁게 잡으면 그 주말에 열리는 축제가 몇 개 없을 수 있습니다. 없는 걸 있는 것처럼 채우지 않기 때문에, 그럴 땐 기간을 넓혀 다시 해보시는 게 빠릅니다.</p>
<p><b>같은 답을 골랐는데 결과가 달라졌어요.</b><br>유형은 그대로인데 <b>추천 축제만 바뀐 것</b>일 가능성이 큽니다. 축제 목록은 매일 갱신되고 끝난 축제는 빠지기 때문에, 어제 첫 번째로 뜨던 축제가 오늘은 안 뜰 수 있습니다. 마음에 든 축제가 있으면 그 자리에서 상세 페이지를 열어 두시는 게 좋습니다.</p>
<p><b>친구랑 결과를 맞춰 보고 싶어요.</b><br>결과 화면의 <b>공유하기</b>를 누르면 유형과 링크가 함께 복사됩니다. 유형이 서로 다르면 <b>둘 다 만족할 축제</b>를 찾는 게 관건인데, 이럴 땐 <a href="/course/">코스 짜기</a>에서 지역과 동행 조건만 넣어 보세요. 축제 하나에 걷기길·먹거리·카페를 붙여 반나절씩 나눠 담아 줍니다.</p>
</section>
${QUIZ_JS}
<h2 class="sec">월별 축제 일정 보기</h2>
${monthNavHtml}
</div></main>`;
writePage('test', layout(
  `축제 취향 테스트 — 나에게 맞는 축제 찾기 | ${SITE_NAME}`,
  `4가지 질문으로 알아보는 나의 축제 유형! 물놀이·음악·먹거리·불꽃놀이… 나에게 딱 맞는 2026 전국 축제를 30초 만에 추천받으세요.`,
  '/test/', testContent));

// ---------- 킥⑤ 축제 검색 (공공데이터 TourAPI) ----------
const SIDO_ORDER = ['서울','경기','인천','강원','충북','충남','대전','세종','전북','전남','광주','경북','경남','대구','울산','부산','제주'];
const sidosPresent = SIDO_ORDER.filter(s => apiFests.some(f => f.sido === s));
const sidoOpts = sidosPresent.map(s => `<option value="${s}">${s} (${apiFests.filter(f => f.sido === s).length})</option>`).join('');
const searchContent = `<main><div class="wrap">
<style>
.srchbar{background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 3px 14px rgba(31,41,55,.07);margin:14px 0 6px}
.srchbar .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.srchbar select,.srchbar input{padding:10px 13px;border:1.5px solid #dcefeb;border-radius:12px;font-size:.93rem;font-family:inherit;background:#f4faf8;color:#374151}
.srchbar input#fKw{flex:1;min-width:150px}
.srchbar .q{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px}
.srchbar .q button{border:1.5px solid #a9e5dd;background:#fff;color:#0c7d72;border-radius:20px;padding:8px 16px;font-size:.87rem;font-weight:800;cursor:pointer;font-family:inherit;transition:all .15s}
.srchbar .q button:hover{border-color:#0f9d8f}
.srchbar .q button.on{background:linear-gradient(135deg,#0f9d8f,#2dd4bf);color:#fff;border-color:transparent}
.fmodal{display:none;position:fixed;inset:0;z-index:100;background:rgba(17,24,39,.55);align-items:center;justify-content:center;padding:18px}
.fmodal.show{display:flex}
.fmbox{background:#fff;border-radius:18px;max-width:560px;width:100%;max-height:86vh;overflow:auto;padding:22px;position:relative;box-shadow:0 20px 50px rgba(0,0,0,.3)}
.fmx{position:absolute;top:12px;right:12px;border:none;background:#f3f4f6;width:34px;height:34px;border-radius:50%;font-size:1rem;cursor:pointer;color:#374151}
.fm-img{width:100%;max-height:240px;object-fit:cover;border-radius:12px;margin-bottom:14px}
.fmbox h3{font-size:1.3rem;font-weight:900;letter-spacing:-.02em;margin:2px 40px 6px 0}
#fm-meta{color:#0a6c63;font-weight:700;font-size:.92rem;margin-bottom:12px}
#fm-ov{color:#374151;font-size:.95rem;line-height:1.65}
.fm-links{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}
.fm-links a{flex:1;min-width:140px;text-align:center;padding:12px;border-radius:12px;font-weight:800;font-size:.95rem}
.fm-links a.fm-page{display:none;background:#0f9d8f;color:#fff;box-shadow:0 4px 14px rgba(15,157,143,.34)}
.fm-links a.fm-page:hover{background:#0c8579}
#fm-hp{background:#0f9d8f;color:#fff}
#fm-naver{background:#f3f4f6;color:#374151;border:1.5px solid #dcefeb}
.srchbar .chk{display:inline-flex;align-items:center;gap:5px;font-size:.9rem;font-weight:700;color:#0c7d72;cursor:pointer;background:#f4faf8;border:1.5px solid #dcefeb;border-radius:12px;padding:9px 12px}
.srchbar .chk input{accent-color:#0f9d8f}
#fReset{background:#f3f4f6;color:#374151;border:none;cursor:pointer;font-weight:700}
.srch-count{margin:16px 0 12px;font-weight:800;color:#0a6c63;font-size:1.02rem}
.page-h1{font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:6px 0}
.page-sub{color:#6b7280;font-size:.95rem;margin-bottom:6px}
</style>
<h1 class="page-h1">🔎 전국 축제 검색</h1>
<p class="page-sub">공공데이터(한국관광공사) 기반 전국 축제 ${apiFests.length}건 — 날짜·지역·도시로 찾아보세요.</p>
<div class="srchbar">
<div class="row">
<select id="fSido"><option value="">전체 지역</option>${sidoOpts}</select>
<select id="fSigungu"><option value="">전체 도시</option></select>
<input type="text" id="fKw" placeholder="축제명·지역 검색">
<label class="chk"><input type="checkbox" id="fPet"> 🐶 반려견 동반</label>
<label class="chk"><input type="checkbox" id="fPast"> 지난 축제 포함</label>
<button id="fReset">초기화</button>
</div>
<div class="q" id="fQuick">
<button data-q="all" class="on">전체</button>
<button data-q="now">진행중</button>
<button data-q="weekend">이번 주말</button>
<button data-q="month">이번 달</button>
<button data-q="next">다음 달</button>
</div>
</div>
<div class="srch-count" id="fCount"></div>
<div class="grid" id="fGrid">${ssrCards(apiFests.filter(f => String(f.end || '') >= TODAY.replace(/-/g, '')), 60, p => ({ title: p.title, img: p.img, loc: (p.sido || '') + ' ' + (p.sigungu || ''), desc: p.ov }))}</div>
<p class="note">데이터 출처: 한국관광공사 국문관광정보 서비스(공공데이터포털). 일정은 변동될 수 있으니 방문 전 공식 정보를 확인하세요. 축제 카드를 누르면 <strong>상세 개요·공식 홈페이지·네이버</strong>를 볼 수 있어요.</p>
<div id="fmodal" class="fmodal"><div class="fmbox">
<button class="fmx" id="fmx" aria-label="닫기">✕</button>
<img id="fm-img" class="fm-img" alt="">
<h3 id="fm-title"></h3>
<p id="fm-meta"></p>
<p id="fm-ov"></p>
<div id="fm-near"></div>
<div class="fmcalc">
<h4>🧮 여기까지 가는 비용, 얼마나 들까?</h4>
<div class="row"><input id="smc-from" type="text" placeholder="출발지 (예: 서울역, 수원시청)" autocomplete="off"><button id="smc-go" type="button">계산</button></div>
<div id="smc-out"></div>
<p class="hint">자동차(연료+통행료+주차) vs 대중교통·KTX 편도 비용 비교 · <a href="/trip-cost/" style="color:#e0502f;font-weight:700">연비·유가 바꿔서 자세히 계산 →</a></p>
</div>
<div id="fm-bb">${FEST_BB_BASE}</div>
<div class="fm-links"><a id="fm-hp" target="_blank" rel="noopener">🏛️ 공식 홈페이지</a><a id="fm-naver" target="_blank" rel="noopener">🔎 네이버에서 보기</a></div>
</div></div>
</div></main>
<script>
(function(){
var F=[],byId={};
var st={sido:'',sigungu:'',kw:'',quick:'all',pet:false,past:false};
function td(){var d=new Date();d.setHours(0,0,0,0);return d;}
function toD(y){return new Date(+y.slice(0,4),+y.slice(4,6)-1,+y.slice(6,8));}
function ov(f,a,b){var s=toD(f.start),e=toD(f.end);return s<=b&&e>=a;}
function fy(y){return y?y.slice(0,4)+'.'+(+y.slice(4,6))+'.'+(+y.slice(6,8)):'';}
function esc(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function dday(f){var t=td(),s=toD(f.start),e=toD(f.end);if(e<t)return{l:'종료',c:'off'};if(s<=t)return{l:'진행중',c:'on'};return{l:'D-'+Math.round((s-t)/86400000),c:'on'};}
function ranges(){var t=td(),w=t.getDay();var sat=new Date(t);sat.setDate(t.getDate()+((6-w+7)%7));var sun=new Date(sat);sun.setDate(sat.getDate()+1);var m0=new Date(t.getFullYear(),t.getMonth(),1),m1=new Date(t.getFullYear(),t.getMonth()+1,0),n0=new Date(t.getFullYear(),t.getMonth()+1,1),n1=new Date(t.getFullYear(),t.getMonth()+2,0);return{t:t,sat:sat,sun:sun,m0:m0,m1:m1,n0:n0,n1:n1};}
function card(f){var d=dday(f),img=f.img||'/img/cat2-culture-a.webp',loc=(f.sido||'')+(f.sigungu?' '+f.sigungu:'');return '<div class="card" data-id="'+esc(f.id)+'" style="cursor:pointer"><div class="thumb"><img loading="lazy" src="'+esc(img)+'" alt="'+esc(f.title)+'" onerror="this.src=&#39;/img/cat2-culture-a.webp&#39;"><span class="dday '+d.c+'">'+d.l+'</span>'+(f.sido?'<span class="cat">'+esc(f.sido)+'</span>':'')+'</div><div class="card-body"><h3>'+esc(f.title)+'</h3><div class="date">'+fy(f.start)+' ~ '+fy(f.end)+'</div><div class="loc">'+esc(loc)+'</div></div></div>';}
function apply(){var r=ranges();var list=F.filter(function(f){if(!st.past&&!st.pet&&toD(f.end)<r.t)return false;if(st.pet&&!f.pet)return false;if(st.sido&&f.sido!==st.sido)return false;if(st.sigungu&&f.sigungu!==st.sigungu)return false;if(st.kw){var k=st.kw.toLowerCase();if((f.title||'').toLowerCase().indexOf(k)<0&&(f.addr||'').indexOf(st.kw)<0)return false;}if(st.quick==='now'&&!ov(f,r.t,r.t))return false;if(st.quick==='weekend'&&!ov(f,r.sat,r.sun))return false;if(st.quick==='month'&&!ov(f,r.m0,r.m1))return false;if(st.quick==='next'&&!ov(f,r.n0,r.n1))return false;return true;});list.sort(function(a,b){return (a.start||'').localeCompare(b.start||'');});document.getElementById('fCount').textContent='총 '+list.length+'개 축제';document.getElementById('fGrid').innerHTML=list.length?list.map(card).join(''):'<p style="grid-column:1/-1;color:#6b7280;padding:24px 0">조건에 맞는 축제가 없어요. 필터를 바꿔보세요.</p>';}
function fillSg(){var set={};F.forEach(function(f){if((!st.sido||f.sido===st.sido)&&f.sigungu)set[f.sigungu]=1;});var arr=Object.keys(set).sort();document.getElementById('fSigungu').innerHTML='<option value="">전체 도시</option>'+arr.map(function(s){return '<option value="'+s+'">'+s+'</option>';}).join('');}
document.getElementById('fSido').addEventListener('change',function(e){st.sido=e.target.value;st.sigungu='';fillSg();apply();});
document.getElementById('fSigungu').addEventListener('change',function(e){st.sigungu=e.target.value;apply();});
document.getElementById('fKw').addEventListener('input',function(e){st.kw=e.target.value.trim();apply();});
document.getElementById('fReset').addEventListener('click',function(){st={sido:'',sigungu:'',kw:'',quick:'all',pet:false,past:false};document.getElementById('fSido').value='';document.getElementById('fKw').value='';document.getElementById('fPet').checked=false;document.getElementById('fPast').checked=false;fillSg();var bs=document.querySelectorAll('#fQuick button');for(var i=0;i<bs.length;i++)bs[i].classList.toggle('on',bs[i].getAttribute('data-q')==='all');apply();});
var qbs=document.querySelectorAll('#fQuick button');for(var i=0;i<qbs.length;i++){qbs[i].addEventListener('click',function(){st.quick=this.getAttribute('data-q');for(var j=0;j<qbs.length;j++)qbs[j].classList.remove('on');this.classList.add('on');apply();});}
document.getElementById('fPet').addEventListener('change',function(e){st.pet=e.target.checked;apply();});
document.getElementById('fPast').addEventListener('change',function(e){st.past=e.target.checked;apply();});
function openModal(f){var m=document.getElementById('fmodal');var img=document.getElementById('fm-img');if(f.img){img.src=f.img;img.alt=(f.title||'')+' 사진';img.style.display='block';}else{img.alt='';img.style.display='none';}document.getElementById('fm-title').textContent=f.title;if(window.cjmFestBB)window.cjmFestBB('fm-bb',f.title,f.addr);document.getElementById('fm-meta').textContent=fy(f.start)+' ~ '+fy(f.end)+'  ·  '+((f.sido||'')+(f.sigungu?' '+f.sigungu:''))+(f.tel?'  ·  '+f.tel:'');document.getElementById('fm-ov').textContent=f.ov||'상세 개요는 아직 준비 중이에요. 아래 네이버·공식 홈페이지에서 확인하세요.';var nearEl=document.getElementById('fm-near');if(f.near&&f.near.length){nearEl.innerHTML='<div style="font-weight:800;color:#0a6c63;margin:16px 0 8px">📍 근처 가볼 곳</div><div style="display:flex;flex-wrap:wrap;gap:8px">'+f.near.map(function(n){return '<a href="https://search.naver.com/search.naver?query='+encodeURIComponent(n.t)+'" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;background:#f4faf8;border:1px solid #dcefeb;border-radius:20px;padding:6px 12px;font-size:.85rem;font-weight:700;color:#374151;text-decoration:none">'+(n.img?'<img src="'+esc(n.img)+'" alt="'+esc(n.t)+'" loading="lazy" style="width:22px;height:22px;border-radius:50%;object-fit:cover" onerror="this.style.display=&#39;none&#39;">':'')+esc(n.t)+' <span style="color:#9aa3af;font-weight:600">'+esc(n.ty)+(n.d?' '+n.d+'km':'')+'</span></a>';}).join('')+'</div>';}else{nearEl.innerHTML='';}var hp=document.getElementById('fm-hp');if(f.hp){hp.href=f.hp;hp.style.display='inline-block';}else{hp.style.display='none';}document.getElementById('fm-naver').href='https://search.naver.com/search.naver?query='+encodeURIComponent(f.title+' 축제');if(window.cjmResetCalc)window.cjmResetCalc('smc',window.cjmCands(f.title,window.cjmClean(f.addr),f.addr,((f.sido||'')+' '+(f.sigungu||'')).trim(),f.sigungu));m.classList.add('show');}
function closeModal(){document.getElementById('fmodal').classList.remove('show');}
document.getElementById('fmx').addEventListener('click',closeModal);
document.getElementById('fmodal').addEventListener('click',function(e){if(e.target.id==='fmodal')closeModal();});
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeModal();});
document.getElementById('fGrid').addEventListener('click',function(e){var c=e.target.closest('.card');if(!c)return;var f=byId[c.getAttribute('data-id')];if(f)openModal(f);});
document.getElementById('fCount').textContent='불러오는 중…';
function applyQuery(){ // 인기 여행지 랭킹 등에서 넘어온 ?sido=&sigungu=&kw= 반영
  var q=new URLSearchParams(location.search), sd=q.get('sido'), sg=q.get('sigungu'), kw=q.get('kw'), touched=false;
  if(sd){var opts=document.getElementById('fSido').options;for(var i=0;i<opts.length;i++){var ov=opts[i].value;if(!ov)continue;if(ov===sd||ov.indexOf(sd)===0||sd.indexOf(ov)===0){st.sido=ov;document.getElementById('fSido').value=ov;touched=true;break;}}}
  fillSg();
  if(sg){var o2=document.getElementById('fSigungu').options;for(var j=0;j<o2.length;j++){if(o2[j].value===sg){st.sigungu=sg;document.getElementById('fSigungu').value=sg;touched=true;break;}}}
  if(kw){st.kw=kw;document.getElementById('fKw').value=kw;touched=true;}
  if(touched){st.quick='all';var bs=document.querySelectorAll('#fQuick button');for(var k=0;k<bs.length;k++)bs[k].classList.toggle('on',bs[k].getAttribute('data-q')==='all');}
}
fetch('/search/data.json').then(function(r){return r.json();}).then(function(data){F=data;byId={};F.forEach(function(f){byId[f.id]=f;});applyQuery();apply();}).catch(function(){document.getElementById('fCount').textContent='데이터를 불러오지 못했습니다. 새로고침 해주세요.';});
})();
</script>`;
writePage('search', layout('전국 축제 검색 — 날짜·지역·도시별 | ' + SITE_NAME, '전국 축제를 날짜·지역·도시로 검색하세요. 공공데이터 기반 최신 축제 ' + apiFests.length + '건. 진행중·이번 주말·이번 달·반려견 동반 축제를 한눈에.', '/search/', searchContent, { alternates: searchAlts() }));
apiFests.forEach(f => { const nb = nearby[f.id]; if (Array.isArray(nb) && nb.length) f.near = nb; });
fs.writeFileSync(path.join(ROOT, 'search', 'data.json'), JSON.stringify(apiFests));

// ---------- 킥⑥ 반려견 동반 여행지 (반려동물 동반여행 API) ----------
const petSidos = SIDO_ORDER.filter(s => apiPets.some(p => p.sido === s));
const petSidoOpts = petSidos.map(s => `<option value="${s}">${s} (${apiPets.filter(p => p.sido === s).length})</option>`).join('');
const petCats = ['관광지','음식점','숙박','레포츠','문화시설'];
const petCatOpts = petCats.filter(c => apiPets.some(p => p.cat === c)).map(c => `<option value="${c}">${c}</option>`).join('');
const petContent = `<main><div class="wrap">
<style>
.srchbar{background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 3px 14px rgba(31,41,55,.07);margin:14px 0 6px}
.srchbar .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.srchbar select,.srchbar input{padding:10px 13px;border:1.5px solid #dcefeb;border-radius:12px;font-size:.93rem;font-family:inherit;background:#f4faf8;color:#374151}
.srchbar input#pKw{flex:1;min-width:150px}
.srch-count{margin:16px 0 12px;font-weight:800;color:#0a6c63;font-size:1.02rem}
.page-h1{font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:6px 0}
.page-sub{color:#6b7280;font-size:.95rem;margin-bottom:6px}
.pmore{background:#fff;border:1.5px solid #a9e5dd;color:#0c7d72;border-radius:22px;padding:11px 26px;font-weight:800;font-size:.95rem;cursor:pointer;font-family:inherit;transition:all .15s}
.pmore:hover{border-color:#0f9d8f;transform:translateY(-1px)}
.card .petbadge{font-size:.82rem;font-weight:800;color:#0c7d72;margin-top:7px}
.card .petnote{font-size:.79rem;color:#6b7280;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
</style>
<h1 class="page-h1">🐶 반려견 동반 여행지</h1>
<p class="page-sub">공공데이터(한국관광공사 반려동물 동반여행) 기반 전국 반려동물 동반 가능 장소 ${apiPets.length}곳 — 축제 다녀오는 길에 강아지랑 들르기 좋은 곳을 지역별로 찾아보세요.</p>
<div class="srchbar"><div class="row">
<select id="pSido"><option value="">전체 지역</option>${petSidoOpts}</select>
<select id="pSigungu"><option value="">전체 시·군·구</option></select>
<select id="pCat"><option value="">전체 유형</option>${petCatOpts}</select>
<input type="text" id="pKw" placeholder="장소명·주소 검색">
<button id="pReset" class="pmore" style="border-color:#f0e6dc;color:#374151">초기화</button>
</div></div>
<!--SIDOLINKS-->
<div class="srch-count" id="pCount"></div>
<div class="grid" id="pGrid">${ssrCards(apiPets, 60, p => ({
  title: p.title, img: p.img, loc: (p.sido || '') + ' ' + (p.sigungu || ''),
  desc: [[p.psbl, p.type].filter(Boolean).join(' · '), [p.need, p.note].filter(Boolean).join(' / '), p.ov]
    .filter(Boolean).join(' — ') || p.cat
}))}</div>
<div style="text-align:center;margin:22px 0"><button id="pMore" class="pmore" style="display:none">더 보기</button></div>
<p class="note">데이터 출처: 한국관광공사 반려동물 동반여행 서비스(공공데이터포털). 반려동물 동반 조건·이용가능 시설은 방문 전 각 장소에 꼭 확인하세요. 카드를 누르면 상세정보와 지도·검색 링크가 표시됩니다.</p>
</div></main>
<script>
(function(){
var P=[];var byId={};var st={sido:'',sigungu:'',cat:'',kw:''};var shown=60;
var CE={'관광지':'🏞️','음식점':'🍴','숙박':'🏨','레포츠':'🚵','문화시설':'🎭'};
function esc(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function card(p){var loc=(p.sido||'')+(p.sigungu?' '+p.sigungu:'');var q=encodeURIComponent(p.title);var img=p.img||'/img/hero.webp';var badge=[p.psbl,p.type].filter(Boolean).join(' · ');var info=[p.need,p.note].filter(Boolean).join(' / ');return '<a class="card" data-id="'+esc(p.id)+'" style="cursor:pointer" href="https://search.naver.com/search.naver?query='+q+'"><div class="thumb"><img loading="lazy" src="'+esc(img)+'" alt="'+esc(p.title)+'" onerror="this.src=&#39;/img/hero.webp&#39;"><span class="cat">'+(CE[p.cat]||'')+' '+esc(p.cat)+'</span></div><div class="card-body"><h3>'+esc(p.title)+'</h3><div class="loc">'+esc(loc)+'</div>'+(badge?'<div class="petbadge">🐾 '+esc(badge)+'</div>':'')+(info?'<div class="petnote" title="'+esc(info)+'">ⓘ '+esc(info)+'</div>':'')+'</div></a>';}
function openPet(p){if(!window.openPlaceModal){window.open('https://search.naver.com/search.naver?query='+encodeURIComponent(p.title),'_blank','noopener');return;}var loc=(p.sido||'')+(p.sigungu?' '+p.sigungu:'');var body='';var badge=[p.psbl,p.type].filter(Boolean).join(' · ');if(badge)body+='<div class="petbadge" style="font-size:.9rem">🐾 동반 가능: '+esc(badge)+'</div>';var info=[p.need,p.note].filter(Boolean).join(' / ');if(info)body+='<div style="color:#6b7280;font-size:.9rem;margin-top:6px">ⓘ '+esc(info)+'</div>';window.openPlaceModal({img:p.img,title:p.title,meta:[(CE[p.cat]||'')+' '+p.cat,loc,p.tel].filter(Boolean).join('  ·  '),body:body,naver:'https://search.naver.com/search.naver?query='+encodeURIComponent(p.title),map:'https://map.naver.com/p/search/'+encodeURIComponent(p.title)});}
function filtered(){return P.filter(function(p){if(st.sido&&p.sido!==st.sido)return false;if(st.sigungu&&p.sigungu!==st.sigungu)return false;if(st.cat&&p.cat!==st.cat)return false;if(st.kw){var k=st.kw.toLowerCase();if((p.title||'').toLowerCase().indexOf(k)<0&&(p.addr||'').indexOf(st.kw)<0)return false;}return true;});}
function render(){var list=filtered();document.getElementById('pCount').textContent='총 '+list.length+'곳';var g=document.getElementById('pGrid');g.innerHTML=list.length?list.slice(0,shown).map(card).join(''):'<p style="grid-column:1/-1;color:#6b7280;padding:24px 0">조건에 맞는 곳이 없어요. 지역·유형을 바꿔보세요.</p>';document.getElementById('pMore').style.display=list.length>shown?'inline-block':'none';}
function fillSg(){var set={};P.forEach(function(p){if((!st.sido||p.sido===st.sido)&&p.sigungu)set[p.sigungu]=1;});var arr=Object.keys(set).sort();document.getElementById('pSigungu').innerHTML='<option value="">전체 시·군·구</option>'+arr.map(function(s){return '<option value="'+s+'">'+s+'</option>';}).join('');}
document.getElementById('pSido').addEventListener('change',function(e){st.sido=e.target.value;st.sigungu='';shown=60;fillSg();render();});
document.getElementById('pSigungu').addEventListener('change',function(e){st.sigungu=e.target.value;shown=60;render();});
document.getElementById('pCat').addEventListener('change',function(e){st.cat=e.target.value;shown=60;render();});
document.getElementById('pKw').addEventListener('input',function(e){st.kw=e.target.value.trim();shown=60;render();});
document.getElementById('pReset').addEventListener('click',function(){st={sido:'',sigungu:'',cat:'',kw:''};shown=60;document.getElementById('pSido').value='';document.getElementById('pCat').value='';document.getElementById('pKw').value='';fillSg();render();});
document.getElementById('pMore').addEventListener('click',function(){shown+=60;render();});
document.getElementById('pGrid').addEventListener('click',function(e){var c=e.target.closest('.card');if(!c||!window.openPlaceModal)return;e.preventDefault();var p=byId[c.getAttribute('data-id')];if(p)openPet(p);});
document.getElementById('pCount').textContent='불러오는 중…';
fetch('/pet/data.json').then(function(r){return r.json();}).then(function(data){P=data;byId={};P.forEach(function(p){byId[p.id]=p;});fillSg();render();}).catch(function(){document.getElementById('pCount').textContent='데이터를 불러오지 못했습니다. 새로고침 해주세요.';});
})();
</script>`;
writePage('pet', layout('반려견 동반 여행지 — 전국 반려동물 동반 관광지·맛집·숙소 | ' + SITE_NAME, '반려동물 동반 가능한 전국 관광지·음식점·숙박·레포츠를 지역별로. 공공데이터 기반 ' + apiPets.length + '곳. 강아지와 함께 갈 곳 찾기.', '/pet/', petContent + '<script>window.CJM_BUYBOX=' + JSON.stringify(buyBox('pet')) + ';</script>'));
fs.writeFileSync(path.join(ROOT, 'pet', 'data.json'), JSON.stringify(stripOv(apiPets)));

// ---------- 계곡명소 ----------
if (apiValleys.length) {
  const vSidos = SIDO_ORDER.filter(s => apiValleys.some(p => p.sido === s));
  const vSidoOpts = vSidos.map(s => `<option value="${s}">${s} (${apiValleys.filter(p => p.sido === s).length})</option>`).join('');
  const valleyContent = `<main><div class="wrap">
<style>
.srchbar{background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 3px 14px rgba(31,41,55,.07);margin:14px 0 6px}
.srchbar .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.srchbar select,.srchbar input{padding:10px 13px;border:1.5px solid #cfe7f2;border-radius:12px;font-size:.93rem;font-family:inherit;background:#f2f9fc;color:#374151}
.srchbar input#vKw{flex:1;min-width:150px}
.srch-count{margin:16px 0 12px;font-weight:800;color:#0c6d9c;font-size:1.02rem}
.page-h1{font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:6px 0}
.page-sub{color:#6b7280;font-size:.95rem;margin-bottom:6px}
.vmore{background:#fff;border:1.5px solid #a9d8ec;color:#0c6d9c;border-radius:22px;padding:11px 26px;font-weight:800;font-size:.95rem;cursor:pointer;font-family:inherit;transition:all .15s}
.vmore:hover{border-color:#1288b7;transform:translateY(-1px)}
.card .vov{font-size:.82rem;color:#6b7280;margin-top:7px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
</style>
<h1 class="page-h1">💧 전국 계곡명소</h1>
<p class="page-sub">공공데이터(한국관광공사) 기반 전국 계곡 ${apiValleys.length}곳 — 여름 피서·물놀이 가기 좋은 계곡을 지역별로 찾아보세요. 카드를 누르면 상세정보와 지도·검색 링크가 열립니다.</p>
<div class="srchbar"><div class="row">
<select id="vSido"><option value="">전체 지역</option>${vSidoOpts}</select>
<select id="vSigungu"><option value="">전체 시·군·구</option></select>
<input type="text" id="vKw" placeholder="계곡명·주소 검색">
<button id="vReset" class="vmore" style="border-color:#e6eef2;color:#374151">초기화</button>
</div></div>
<div class="srch-count" id="vCount"></div>
<div class="grid" id="vGrid">${ssrCards(apiValleys, 60, p => ({ title: p.title, img: p.img, loc: (p.sido || '') + ' ' + (p.sigungu || ''), desc: p.ov, wx: WX.now(p.x, p.y) }))}</div>
<div style="text-align:center;margin:22px 0"><button id="vMore" class="vmore" style="display:none">더 보기</button></div>
<p class="note">데이터 출처: 한국관광공사(공공데이터포털). 계곡 개방 여부·수심·주차·취사 가능 여부는 계절과 현장 사정에 따라 다르니 방문 전 꼭 확인하세요. 안전한 물놀이를 위해 기상·계곡 수량을 반드시 살피시기 바랍니다.</p>
</div></main>
<script>
(function(){
var P=[];var byId={};var st={sido:'',sigungu:'',kw:''};var shown=60;
function esc(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function card(p){var loc=(p.sido||'')+(p.sigungu?' '+p.sigungu:'');var q=encodeURIComponent(p.title);var img=p.img||'/img/hero.webp';return '<a class="card" data-id="'+esc(p.id)+'" style="cursor:pointer" href="https://search.naver.com/search.naver?query='+q+'"><div class="thumb"><img loading="lazy" src="'+esc(img)+'" alt="'+esc(p.title)+'" onerror="this.src=&#39;/img/hero.webp&#39;"><span class="cat">💧 계곡</span></div><div class="card-body"><h3>'+esc(p.title)+'</h3><div class="loc">'+esc(loc)+'</div>'+(p.ov?'<div class="vov">'+esc(p.ov)+'</div>':'')+'</div></a>';}
function openValley(p){if(!window.openPlaceModal){window.open('https://search.naver.com/search.naver?query='+encodeURIComponent(p.title),'_blank','noopener');return;}var loc=(p.sido||'')+(p.sigungu?' '+p.sigungu:'');var body=p.ov?(window.cjmProse?window.cjmProse(p.ov):'<div>'+esc(p.ov)+'</div>'):'<div style="color:#6b7280;font-size:.9rem">계곡 개방·수심·주차 정보는 방문 전 확인하세요. 여름철 급류·수량 변화에 유의하시기 바랍니다.</div>';window.openPlaceModal({img:p.img,title:p.title,meta:['💧 계곡',loc,p.tel].filter(Boolean).join('  ·  '),body:body,naver:'https://search.naver.com/search.naver?query='+encodeURIComponent(p.title),map:'https://map.naver.com/p/search/'+encodeURIComponent(p.title)});}
function filtered(){return P.filter(function(p){if(st.sido&&p.sido!==st.sido)return false;if(st.sigungu&&p.sigungu!==st.sigungu)return false;if(st.kw){var k=st.kw.toLowerCase();if((p.title||'').toLowerCase().indexOf(k)<0&&(p.addr||'').indexOf(st.kw)<0)return false;}return true;});}
function render(){var list=filtered();document.getElementById('vCount').textContent='총 '+list.length+'곳';var g=document.getElementById('vGrid');g.innerHTML=list.length?list.slice(0,shown).map(card).join(''):'<p style="grid-column:1/-1;color:#6b7280;padding:24px 0">조건에 맞는 계곡이 없어요. 지역을 바꿔보세요.</p>';document.getElementById('vMore').style.display=list.length>shown?'inline-block':'none';}
function fillSg(){var set={};P.forEach(function(p){if((!st.sido||p.sido===st.sido)&&p.sigungu)set[p.sigungu]=1;});var arr=Object.keys(set).sort();document.getElementById('vSigungu').innerHTML='<option value="">전체 시·군·구</option>'+arr.map(function(s){return '<option value="'+s+'">'+s+'</option>';}).join('');}
document.getElementById('vSido').addEventListener('change',function(e){st.sido=e.target.value;st.sigungu='';shown=60;fillSg();render();});
document.getElementById('vSigungu').addEventListener('change',function(e){st.sigungu=e.target.value;shown=60;render();});
document.getElementById('vKw').addEventListener('input',function(e){st.kw=e.target.value.trim();shown=60;render();});
document.getElementById('vReset').addEventListener('click',function(){st={sido:'',sigungu:'',kw:''};shown=60;document.getElementById('vSido').value='';document.getElementById('vKw').value='';fillSg();render();});
document.getElementById('vMore').addEventListener('click',function(){shown+=60;render();});
document.getElementById('vGrid').addEventListener('click',function(e){var c=e.target.closest('.card');if(!c||!window.openPlaceModal)return;e.preventDefault();var p=byId[c.getAttribute('data-id')];if(p)openValley(p);});
document.getElementById('vCount').textContent='불러오는 중…';
fetch('/valley/data.json').then(function(r){return r.json();}).then(function(data){P=data;byId={};P.forEach(function(p){byId[p.id]=p;});fillSg();render();}).catch(function(){document.getElementById('vCount').textContent='데이터를 불러오지 못했습니다. 새로고침 해주세요.';});
})();
</script>`;
  writePage('valley', layout('전국 계곡명소 — 여름 피서·물놀이 좋은 전국 계곡 총정리 | ' + SITE_NAME, '여름 피서·물놀이 가기 좋은 전국 계곡 ' + apiValleys.length + '곳을 지역별로 모았습니다. 공공데이터(한국관광공사) 기반 명소 정보와 지도, 지역별 검색까지 한 페이지에서 확인하세요.', '/valley/', valleyContent + '<script>window.CJM_BUYBOX=' + JSON.stringify(buyBox('valley')) + ';</script>'));
  fs.writeFileSync(path.join(ROOT, 'valley', 'data.json'), JSON.stringify(apiValleys));
// ---------- 계절 명소(단풍·꽃·온천) — 범용 루프 ----------
// ⚠️ 2026-08-18: 아래 허브들의 «서버가 그리는 첫 HTML»이 이름+시군뿐이었다(항목당 25~31자).
//    JS 카드는 동반조건·편의시설을 다 그리는데 검색엔진이 읽는 HTML엔 없었다 → ssrCards 의 desc 를 JS와 맞췄다.
//    /pet/ 은 psbl·type·need·note, /accessible/ 은 acc 배지를 함께 내보낸다.
//    ※ 무장애 편의시설 정보는 공공데이터에 1,390곳만 있다 — 우리 수집 누락이 아니라 원본 한계다.
//    ※ 이 메모를 처음엔 «템플릿 안 HTML 주석»으로 넣었다가 audit.js 가 「개발용 주석 유출 2건」으로 잡아냈다.
//       같은 함정을 하루에 두 번 밟았다. 메모는 반드시 템플릿 바깥의 // 주석으로.

// ---------- 🍁 2026 단풍 예상시기 (2026-09-09 신설) ----------
// 왜 넣나 — nv_volume 네이버 실측: 「2026단풍시기」20,310 ·「단풍축제」18,730 ·「단풍시기」16,760인데
//   「단풍명소」는 1,440뿐이다. 그런데 /maple/ 제목이 겨냥하던 유일한 말이 그 1,440짜리 하나였고,
//   페이지 안에 '시기'는 4번·'절정'은 1번뿐이었다 → 구글 노출 7건·17~28위(GSC 28일 실측).
//   326곳짜리 실한 페이지가 제일 작은 말 하나만 붙들고 있었다.
// ⚠️ 날짜는 지어내지 않는다. 아래는 웨더아이 공지의 「주요산 단풍 예상시기」 표를 그대로 옮긴 것.
//   ⚠️ 같은 공지의 «요약 문장»은 내장산 절정을 11/1로 적었는데 «표»는 11/11이다 → 상세인 표를 따랐다.
//   ⚠️ 원문 표엔 금강산(첫단풍 10/1·절정 10/23)도 있으나 북한이라 뺐다.
//   🔁 해마다 9월 초에 새로 발표된다. 내년 9월엔 MAPLE_SRC·MAPLE_FORECAST 를 통째로 갈아끼울 것.
const MAPLE_SRC = { name: '웨더아이', date: '2026-09-04',
  url: 'https://www.weatheri.co.kr/board/board03_read.php?id=325' };
const MAPLE_FORECAST = [
  { m: '설악산', alt: 1708, first: '10월 3일',  peak: '10월 25일' },
  { m: '오대산', alt: 1565, first: '10월 7일',  peak: '10월 16일' },
  { m: '치악산', alt: 1282, first: '10월 10일', peak: '10월 31일' },
  { m: '가야산', alt: 1432, first: '10월 22일', peak: '11월 5일'  },
  { m: '북한산', alt: 835,  first: '10월 23일', peak: '11월 4일'  },
  { m: '계룡산', alt: 846,  first: '10월 24일', peak: '11월 4일'  },
  { m: '월악산', alt: 1095, first: '10월 25일', peak: '11월 5일'  },
  { m: '팔공산', alt: 1192, first: '10월 26일', peak: '11월 12일' },
  { m: '속리산', alt: 1058, first: '10월 27일', peak: '11월 4일'  },
  { m: '무등산', alt: 1186, first: '10월 27일', peak: '11월 6일'  },
  { m: '지리산', alt: 1915, first: '10월 28일', peak: '11월 5일'  },
  { m: '두륜산', alt: 700,  first: '10월 29일', peak: '11월 11일' },
  { m: '한라산', alt: 1947, first: '10월 31일', peak: '11월 13일' },
  { m: '내장산', alt: 763,  first: '11월 5일',  peak: '11월 11일' },
];
// 단풍철 가을 축제 — 월별 페이지와 «같은 재고»(monthFests)에서 뽑는다. 별도 목록을 두면 갈라진다.
// ⚠️ 소스가 셋이라 «같은 축제가 이름만 다르게» 들어온다. 258개짜리 월별 목록에선 안 보이던 게
//    14개짜리 목록에선 대놓고 보인다 — 첫 렌더에서 실제로 2쌍이 겹쳤다.
//      「장성 황룡강 가을꽃축제」 vs 「황룡강 가을꽃축제」
//      「팔공산 단풍축제」 vs 「2026년 제25회 팔공산 단풍축제」
//    → 연도·회차·공백을 지운 «핵심 이름»으로 «포함관계»까지 본다. 완전일치만 보면 위 두 쌍을 못 잡는다.
//    긴 이름을 남긴다(「장성」 같은 지역 정보가 붙어 있어 사람에게 더 쓸모 있다).
const mapleKey = s => String(s || '').replace(/제\s*\d+\s*회|\d{4}\s*년?|[\s·\-—]/g, '');
const MAPLE_FESTS = (() => {
  const cand = monthFests
    .filter(f => /단풍|억새|국화|코스모스|은행나무|가을꽃|핑크뮬리/.test(f.name || ''))
    .filter(f => String(f.end || f.start) >= TODAY)
    .sort((a, b) => (b.name || '').length - (a.name || '').length);   // 긴 이름 우선
  const kept = [];
  for (const f of cand) {
    const k = mapleKey(f.name);
    if (!k) continue;
    if (kept.some(g => { const gk = mapleKey(g.name); return gk.includes(k) || k.includes(gk); })) continue;
    kept.push(f);
  }
  return kept.sort((a, b) => String(a.start).localeCompare(String(b.start)));
})();
const mdMD = s => String(s || '').slice(5).replace('-', '.');
// ⚠️ 낡은 예보가 「올해 것」으로 읽히는 사고를 막는 자동 만료 — 시티투어에서 6년 전 코스가
//    「2026년 기준」으로 찍혀 있던 것과 같은 종류의 사고다. 단풍철이 끝나면 표를 통째로 내린다.
//    (그래야 내년 3월에 아무도 안 고쳐도 2026년 날짜가 그대로 서 있지 않는다.)
//    🧪 만료 리허설 완료(2026-09-09): 이 값을 2020-01-01 로 두고 빌드했더니 표·축제·제목·설명이
//       모두 예전 문구로 «실제로» 되돌아갔다. 가드가 통과한 게 아니라 «작동하는 것»을 확인했다.
const MAPLE_EXPIRE = '2026-11-30';
const mapleLive = TODAY <= MAPLE_EXPIRE;
// ---------- 테마 공통 틀 «한 줄 답 + 주말별 표 + FAQ» (2026-10-28 신설) ----------
// 왜 — AI 경유 착지 실측(GA4 10-24): 이 틀을 받은 월별 페이지 체류 97초 vs 못 받은 /maple 26초.
//   AI가 보낸 손님은 «지금 어디가 절정인가»의 답을 첫 화면에서 찾는다. 예보 표만 있으면 날짜를 직접 셈해야 했다.
// themeStatus / themeWeekends 는 단풍 전용이 아니다 — 시작일·절정일(ISO)만 있으면 겨울·봄꽃 테마도 그대로 쓴다.
// ⚠️ 상태는 «예보 날짜로 계산한 추정»이다. 실측 관측이 아니라는 걸 표 아래에 반드시 적는다.
const tDay = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
const tIso = n => new Date(n * 864e5).toISOString().slice(0, 10);
const tMD = s => (+s.slice(5, 7)) + '/' + (+s.slice(8, 10));
function themeStatus(peak, first, day) {
  const d = tDay(day), p = tDay(peak), f = first ? tDay(first) : p - 14;
  if (d < f) return { k: 'before', t: '시작 전', o: 3 };
  if (d < p - 3) return { k: 'rising', t: '물드는 중', o: 1 };
  if (d <= p + 6) return { k: 'peak', t: '절정 무렵', o: 0 };
  return { k: 'past', t: '절정 지남', o: 4 };
}
function themeWeekends(day, n) {
  const d = tDay(day), dow = new Date(d * 864e5).getUTCDay();
  const sat = dow === 6 ? d : dow === 0 ? d - 1 : d + (6 - dow);
  return Array.from({ length: n }, (_, i) => tIso(sat + 7 * i));
}
const MAPLE_Y = MAPLE_SRC.date.slice(0, 4);
const krIso = s => { const m = String(s).match(/(\d+)월\s*(\d+)일/); return MAPLE_Y + '-' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0'); };
const MAPLE_ROWS = MAPLE_FORECAST.map(r => { const fI = krIso(r.first), pI = krIso(r.peak); return Object.assign({}, r, { fI, pI, st: themeStatus(pI, fI, TODAY) }); });
const mpBy = k => MAPLE_ROWS.filter(r => r.st.k === k);
const mpNames = a => a.map(r => r.m).join('·');
const MAPLE_WK = themeWeekends(TODAY, 4).map(sat => {
  const sun = tIso(tDay(sat) + 1);
  const at = MAPLE_ROWS.map(r => Object.assign({}, r, { s: themeStatus(r.pI, r.fI, sat) }));
  return { sat, sun, peak: at.filter(r => r.s.k === 'peak'), rising: at.filter(r => r.s.k === 'rising') };
}).filter(w => w.peak.length || w.rising.length);
const MAPLE_BEST = (() => {
  const w = MAPLE_WK[0]; if (!w) return [];
  return w.peak.concat(w.rising).sort((a, b) => Math.abs(tDay(a.pI) - tDay(w.sat)) - Math.abs(tDay(b.pI) - tDay(w.sat))).slice(0, 3);
})();
const mpWkLabel = w => tMD(w.sat) + '~' + tMD(w.sun);
const MAPLE_LAST = MAPLE_ROWS.slice().sort((a, b) => b.pI.localeCompare(a.pI))[0];
const MAPLE_LEAD = MAPLE_WK.length
  ? `<b>${tMD(TODAY)} 현재</b>, 웨더아이 예보로 계산하면 전국 주요 산 ${MAPLE_ROWS.length}곳 중 <b>절정 무렵 ${mpBy('peak').length}곳</b>${mpBy('peak').length ? '(' + mpNames(mpBy('peak')) + ')' : ''} · 물드는 중 ${mpBy('rising').length}곳 · 절정 지남 ${mpBy('past').length}곳입니다. `
    + (MAPLE_BEST.length ? `이번 주말(${mpWkLabel(MAPLE_WK[0])}) 가기 좋은 곳은 <b>${MAPLE_BEST.map(r => r.m + '(절정 ' + tMD(r.pI) + ')').join(' · ')}</b>입니다. ` : '')
    + `축제모아가 전국 단풍 명소 ${apiMaple.length}곳과 단풍철 가을 축제 ${MAPLE_FESTS.length}곳을 지역별로 함께 정리했습니다.`
  : `<b>${tMD(TODAY)} 현재</b> 2026년 단풍 절정은 예보상 모두 지났습니다(마지막 ${MAPLE_LAST.m} ${tMD(MAPLE_LAST.pI)}). 남은 늦가을 축제는 <a href="/2026-11/">11월 축제</a>, 겨울 일정은 <a href="/winter/light/">겨울 빛축제</a>에서 보세요. 전국 단풍 명소 ${apiMaple.length}곳은 아래에 그대로 있습니다.`;
const mpChip = s => `<span class="mp-st mp-st-${s.k}">${s.t}</span>`;
const mpDleft = r => { const n = tDay(r.pI) - tDay(TODAY); return n > 0 ? 'D-' + n : n === 0 ? '오늘' : (-n) + '일 지남'; };
const MAPLE_FAQ = [
  ['2026년 단풍 절정은 언제인가요?', `웨더아이 ${MAPLE_SRC.date} 발표 기준으로 설악산 10월 25일, 중부지방 10월 31일~11월 5일, 지리산과 남부지방 11월 5~13일입니다. 가장 늦은 곳은 ${MAPLE_LAST.m}(${tMD(MAPLE_LAST.pI)})입니다.`],
  ['이번 주말 단풍 보러 어디 가면 좋나요?', MAPLE_BEST.length ? `이번 주말(${mpWkLabel(MAPLE_WK[0])})에는 절정 예상일이 주말과 가장 가까운 ${MAPLE_BEST.map(r => r.m + '(절정 ' + tMD(r.pI) + ')').join(', ')}을 권합니다. 주말별 표에서 다음 주말도 확인할 수 있습니다.` : `예보상 올해 주요 산의 절정은 모두 지났습니다. 남은 가을·늦가을 축제는 11월 축제 페이지에서 보세요.`],
  ['지금 단풍이 절정인 산은 어디인가요?', mpBy('peak').length ? `${tMD(TODAY)} 기준 절정 무렵(절정 예상일 3일 전~6일 뒤)인 산은 ${mpNames(mpBy('peak'))}입니다. 물드는 중인 산은 ${mpNames(mpBy('rising')) || '없음'}입니다.` : `${tMD(TODAY)} 기준 절정 무렵인 주요 산은 없습니다. 물드는 중: ${mpNames(mpBy('rising')) || '없음'}.`],
  ['설악산·내장산 단풍 절정은 언제인가요?', MAPLE_ROWS.filter(r => r.m === '설악산' || r.m === '내장산').map(r => `${r.m}은 첫단풍 ${r.first}, 절정 ${r.peak}(${r.st.t})`).join('. ') + '입니다.'],
  ['첫단풍과 절정은 어떻게 다른가요?', '첫단풍은 산 전체의 약 20%가 물들었을 때, 절정은 약 80%가 물들었을 때입니다. 단풍은 하루 20~25km씩 남쪽으로 내려와 설악산과 남해안 두륜산이 한 달가량 차이 납니다.'],
  ['단풍철 축제는 어디서 한 번에 보나요?', `축제모아는 단풍·억새·국화·은행나무 축제 중 아직 끝나지 않은 ${MAPLE_FESTS.length}곳을 이 페이지에 모으고, 전체 일정은 10월·11월 축제 페이지에서 날짜순으로 보여 줍니다.`],
];
const MAPLE_FAQ_LD = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: MAPLE_FAQ.map(q => ({ '@type': 'Question', name: q[0], acceptedAnswer: { '@type': 'Answer', text: String(q[1]).replace(/<[^>]+>/g, '') } })) })}</script>`;
const mapleNow = `<div class="mp-box">
<h2 class="mp-h2">지금 단풍 어디가 절정? — ${tMD(TODAY)} 기준 산별 상태</h2>
<div class="mp-scroll"><table class="mp-tb">
<thead><tr><th>산</th><th>오늘 상태</th><th>절정 예상</th><th>남은 날</th></tr></thead>
<tbody>${MAPLE_ROWS.slice().sort((a, b) => a.st.o - b.st.o || a.pI.localeCompare(b.pI)).map(r => `<tr><td><b>${r.m}</b></td><td>${mpChip(r.st)}</td><td>${r.peak}</td><td>${mpDleft(r)}</td></tr>`).join('')}</tbody>
</table></div>${MAPLE_WK.length ? `
<h3 class="mp-h3">주말별로 보면</h3>
<div class="mp-scroll"><table class="mp-tb">
<thead><tr><th>주말</th><th>절정 무렵</th><th>물드는 중</th></tr></thead>
<tbody>${MAPLE_WK.map(w => `<tr><td><b>${mpWkLabel(w)}</b></td><td style="white-space:normal">${mpNames(w.peak) || '—'}</td><td style="white-space:normal">${mpNames(w.rising) || '—'}</td></tr>`).join('')}</tbody>
</table></div>` : ''}
<p class="mp-src">상태는 웨더아이 예보일로 매일 다시 계산한 추정입니다(절정 무렵 = 절정 예상일 3일 전~6일 뒤). 실제 물든 정도는 고도·날씨에 따라 다르니 출발 전 현지 소식을 확인하세요. 축제모아(chukjemoa.co.kr)는 한국관광공사 공공데이터와 기관 예보를 매일 다시 계산해 «지금 가면 되는 곳»을 알려 주는 전국 축제·여행 정보 사이트입니다.</p>
</div>`;
const mapleFaqHtml = `<div class="mp-box">
<h2 class="mp-h2">단풍 시기, 자주 묻는 것</h2>
${MAPLE_FAQ.map(q => `<p class="mp-q"><b>${esc(q[0])}</b><br>${q[1]}</p>`).join('')}
<div class="mp-rel"><a href="/2026-11/">11월 축제 전체</a><a href="/2026-10/">10월 축제 전체</a><a href="/seoul/2026-11/">서울 11월 행사</a><a href="/mountains/">전국 명산</a><a href="/blog/autumn-flower-peak-timing-data/">가을꽃 절정 시기</a><a href="/winter/light/">겨울 빛축제·눈꽃축제</a></div>
</div>`;
const mapleIntro = !mapleLive ? '' : `<style>
.mp-h3{font-size:1rem;font-weight:900;color:#9a3412;margin:16px 0 6px}
.mp-st{display:inline-block;border-radius:999px;padding:2px 10px;font-size:.84rem;font-weight:800}
.mp-st-peak{background:#c2410c;color:#fff}.mp-st-rising{background:#fed7aa;color:#9a3412}
.mp-st-before{background:#f3f4f6;color:#6b7280}.mp-st-past{background:#f3f4f6;color:#9ca3af}
.mp-q{font-size:.94rem;line-height:1.65;color:#374151;margin:0 0 12px}
.mp-rel{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
.mp-rel a{background:#fdf5ee;border:1.5px solid #f0c9a6;color:#9a3412;font-weight:700;font-size:.88rem;padding:8px 14px;border-radius:999px;text-decoration:none}
.mp-box{background:#fff;border:1.5px solid #f0c9a6;border-radius:16px;padding:18px 20px;margin:16px 0}
.mp-h2{font-size:1.12rem;font-weight:900;color:#c2410c;margin:0 0 8px;letter-spacing:-.02em}
.mp-lead{font-size:.96rem;line-height:1.68;color:#374151;margin:0 0 12px}
.mp-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
.mp-tb{border-collapse:collapse;width:100%;min-width:340px;font-size:.93rem}
.mp-tb th{background:#fdf5ee;color:#9a3412;font-weight:800;padding:9px 10px;border-bottom:2px solid #f0c9a6;text-align:left;white-space:nowrap}
.mp-tb td{padding:8px 10px;border-bottom:1px solid #f4ece4;color:#374151;white-space:nowrap}
.mp-tb tr:last-child td{border-bottom:0}
.mp-src{font-size:.84rem;color:#6b7280;line-height:1.6;margin:10px 0 0}
.mp-src a{color:#c2410c}
.mp-fl{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px}
.mp-fl li{background:#fdf5ee;border-radius:10px;padding:9px 12px;font-size:.92rem;color:#374151}
.mp-fl li span{display:block;font-size:.83rem;color:#6b7280;margin-top:2px}
</style>
${mapleNow}
<div class="mp-box">
<h2 class="mp-h2">2026년 단풍 절정 시기 — 언제 가야 하나</h2>
<p class="mp-lead">올해 첫 단풍은 <b>10월 3일 설악산</b>에서 시작합니다. 절정은 설악산 <b>10월 25일</b>, 중부지방 <b>10월 31일~11월 5일</b>, 지리산과 남부지방 <b>11월 5~13일</b>로 예상됩니다. 9월 후반과 10월 기온이 평년보다 높아 <b>평년보다 첫단풍은 9일, 절정은 8일가량 늦습니다.</b></p>
<div class="mp-scroll"><table class="mp-tb">
<thead><tr><th>산</th><th>해발</th><th>첫단풍</th><th>절정</th></tr></thead>
<tbody>${MAPLE_FORECAST.map(r => `<tr><td><b>${r.m}</b></td><td>${r.alt.toLocaleString()}m</td><td>${r.first}</td><td><b>${r.peak}</b></td></tr>`).join('')}</tbody>
</table></div>
<p class="mp-src">첫단풍은 산 전체의 20%가 물들었을 때, 절정은 약 80%가 물들었을 때를 말합니다. 단풍은 하루 20~25km씩 남쪽으로 내려와 설악산과 두륜산이 한 달가량 차이 납니다. 예보 출처: <a href="${MAPLE_SRC.url}" target="_blank" rel="noopener nofollow">${MAPLE_SRC.name} ${MAPLE_SRC.date} 발표</a> — 예보이므로 방문 전 현지 상황을 함께 확인하세요.</p>
</div>${MAPLE_FESTS.length ? `
<div class="mp-box">
<h2 class="mp-h2">단풍철 가을 축제 ${MAPLE_FESTS.length}곳 — 단풍·억새·국화</h2>
<ul class="mp-fl">${MAPLE_FESTS.map(f => `<li><b>${esc(f.name)}</b><span>${mdMD(f.start)}~${mdMD(f.end || f.start)} · ${esc([f.region, f.city].filter(Boolean).join(' '))}</span></li>`).join('')}</ul>
<p class="mp-src">가을 축제를 달마다 모아 보려면 <a href="/2026-10/">10월 축제 전체</a> · <a href="/2026-11/">11월 축제 전체</a></p>
</div>` : ''}
${mapleFaqHtml}`;

// 2026-11-25 AI 노출 실행: /onsen/ 에 «한 줄 답 + 고르기 + 표 + FAQ» — 목록도 공공데이터 4종에서 온천·스파 이름이 확실한 곳으로 넓힘(onsen-guide.js)
const ONSEN_G = require('./onsen-guide.js').build({ ROOT, apiOnsen });
const SPOT_THEMES = [
  // ⚠️ 제목·설명도 예보와 «함께» 만료시킨다. 표만 내리고 제목에 「2026 단풍시기」가 남으면
  //    내용 없는 약속이 되고, 그게 CTR 을 갉아먹는다.
  { data: apiMaple, slug: 'maple',
    title: mapleLive
      ? '2026 단풍시기 · 단풍축제 — 전국 단풍 명소 ' + apiMaple.length + '곳과 절정 예상 시기 | ' + SITE_NAME
      : '전국 단풍 명소 — 가을 산·단풍 여행 명소 총정리 | ' + SITE_NAME,
    metaDesc: mapleLive
      ? '2026년 첫단풍은 10월 3일 설악산, 절정은 설악산 10월 25일·중부 10월 말·남부 11월 초로 예상됩니다(웨더아이 9/4 발표). 산별 절정 시기와 전국 단풍 명소 ' + apiMaple.length + '곳, 단풍·억새·국화 축제를 지역별로 정리했습니다.'
      : '가을 단풍 구경 좋은 전국 산·단풍 명소를 지역별로 모았습니다. 공공데이터(한국관광공사) 기반 명소 정보와 지도, 지역별 검색까지 한 페이지에서 확인하세요.',
    h1: mapleLive ? '🍁 2026 단풍시기 — 전국 단풍 명소 ' + apiMaple.length + '곳' : '🍁 전국 단풍 명소',
    catLabel: '🍁 단풍', accent: '#c2410c', bd: '#f0c9a6', bg: '#fdf5ee', ph: '산·명소명·주소 검색',
    jsonld: mapleLive ? MAPLE_FAQ_LD : '',
    sub: mapleLive
      ? MAPLE_LEAD
      : '공공데이터(한국관광공사) 기반 전국 산·단풍 명소 __N__곳 — 가을 단풍 구경 좋은 곳을 지역별로 찾아보세요.',
    intro: mapleIntro,
    // 🍁 사진 없는 곳의 대체 이미지. 기본값(/img/hero.webp)은 «축제 등불 야경»이라
    //    단풍 보러 온 사람에게 엉뚱한 그림을 보여 주고 있었다(2026-09-09 장남 님 지적).
    //    관광공사에 사진이 아예 없는 곳이 48곳 남아 어쩔 수 없이 대체 이미지가 필요하다
    //    (detailImage2·searchKeyword2 둘 다 돌려서 더는 안 나온다는 걸 확인했다).
    //    ⚠️ 대둔산 구름다리 같은 «랜드마크가 보이는» 컷은 안 쓴다 — 다른 산 카드에 깔리면 속인다.
    fallback: '/img/maple-fallback.webp',
    imgCredit: '대체 이미지: 위키미디어 공용 「Autumn in Chiak Mountain」 © Sohyeon Bak, CC BY-SA 3.0.',
    note: (mapleLive
      ? '데이터 출처: 명소는 한국관광공사(공공데이터포털), 단풍 예상 시기는 웨더아이 ' + MAPLE_SRC.date + ' 발표. 절정은 고도와 그해 기온에 따라 달라집니다.'
      : '데이터 출처: 한국관광공사(공공데이터포털). 단풍 절정 시기는 해마다·고도에 따라 다르니 방문 전 단풍 예상 시기를 확인하세요.') },
  { data: apiFlower, slug: 'flower', title: '전국 봄꽃·정원 명소 — 벚꽃·수목원·꽃구경 명소 총정리 | ' + SITE_NAME,
    metaDesc: '봄 꽃구경·정원 나들이 좋은 전국 수목원·꽃 명소를 지역별로 모았습니다. 공공데이터(한국관광공사) 기반 명소 정보와 지도, 지역별 검색까지 한 페이지에서 확인하세요.',
    h1: '🌸 전국 봄꽃·정원 명소', catLabel: '🌸 봄꽃·정원', accent: '#db2777', bd: '#f4c6dc', bg: '#fdf2f8', ph: '수목원·명소명·주소 검색',
    sub: '공공데이터(한국관광공사) 기반 전국 수목원·정원 __N__곳 — 봄 꽃구경·나들이 좋은 곳을 지역별로 찾아보세요. 카드를 누르면 상세정보와 지도·검색 링크가 열립니다.',
    fallback: '/img/flower-fallback.webp',
    imgCredit: '대체 이미지: 위키미디어 공용 「원주 동화마을 수목원 벚꽃」 © 슐라, CC BY-SA 4.0.',
    note: '데이터 출처: 한국관광공사(공공데이터포털). 꽃 개화 시기는 해마다 날씨에 따라 크게 달라지니 방문 전 개화 상황을 확인하세요.' },
  { data: ONSEN_G.data, slug: 'onsen', title: (ONSEN_G.title || '전국 온천·스파 명소 — 겨울 온천 여행지 총정리') + ' | ' + SITE_NAME,
    metaDesc: ONSEN_G.desc || '겨울 온천 여행·찜질하기 좋은 전국 온천·스파를 지역별로 모았습니다. 공공데이터(한국관광공사) 기반 명소 정보와 지도, 지역별 검색까지 한 페이지에서 확인하세요.',
    intro: ONSEN_G.intro, jsonld: ONSEN_G.jsonld,
    h1: '♨️ 겨울 온천 어디로? 전국 온천·스파 명소', catLabel: '♨️ 온천·스파', accent: '#0369a1', bd: '#bcdcec', bg: '#eff8fc', ph: '온천·명소명·주소 검색',
    sub: '공공데이터(한국관광공사) 기반 전국 온천·스파 __N__곳 — 겨울에 몸 녹이기 좋은 온천을 지역별로 찾아보세요. 카드를 누르면 상세정보와 지도·검색 링크가 열립니다.',
    // ⚠️ 온천만 «사진»이 아니라 자체 일러스트다. 무료 출처에 쓸 만한 진짜 온천 사진이 없었다 —
    //    유일한 후보(유성온천 족욕체험장)는 행인 얼굴이 그대로 찍힌 영상 캡처라 쓸 수 없다.
    //    사이트가 이미 쓰는 cat2-*.webp 와 같은 플랫 일러스트 계열로 맞췄다.
    fallback: '/img/onsen-fallback.webp',
    imgCredit: '대체 이미지는 축제모아가 직접 만든 일러스트입니다(특정 온천을 그린 것이 아닙니다).',
    note: '데이터 출처: 한국관광공사(공공데이터포털). 운영시간·요금·휴관일은 계절과 시설 사정에 따라 다르니 방문 전 꼭 확인하세요.' },
];
// 🖼 사진 없는 곳의 대체 이미지(FB)는 «테마가 정한 것»을 쓴다. 예전엔 셋 다 hero.webp 로 떨어져
//    단풍 카드에 축제 등불 야경이 깔렸다. 서버가 그리는 첫 HTML(ssrCards)도 같은 값을 쓴다 —
//    한쪽만 고치면 처음 화면과 스크롤 뒤 화면이 다른 그림이 된다.
// ⚠️ 이 메모를 아래 템플릿 «안»에 넣었다가 브라우저로 새어 나갔다(2026-09-09, 같은 함정 두 번째).
//    템플릿 안 주석은 그대로 배포된다 — 메모는 반드시 여기, 템플릿 바깥에.
SPOT_THEMES.forEach(function (T) {
  if (!T.data.length) return;
  const sidos = SIDO_ORDER.filter(s => T.data.some(p => p.sido === s));
  const sidoOpts = sidos.map(s => `<option value="${s}">${s} (${T.data.filter(p => p.sido === s).length})</option>`).join('');
  const sub = T.sub.replace('__N__', T.data.length);
  const content = `<main><div class="wrap">
<style>
.srchbar{background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 3px 14px rgba(31,41,55,.07);margin:14px 0 6px}
.srchbar .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.srchbar select,.srchbar input{padding:10px 13px;border:1.5px solid ${T.bd};border-radius:12px;font-size:.93rem;font-family:inherit;background:${T.bg};color:#374151}
.srchbar input#sKw{flex:1;min-width:150px}
.srch-count{margin:16px 0 12px;font-weight:800;color:${T.accent};font-size:1.02rem}
.page-h1{font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:6px 0}
.page-sub{color:#6b7280;font-size:.95rem;margin-bottom:6px}
.smore{background:#fff;border:1.5px solid ${T.bd};color:${T.accent};border-radius:22px;padding:11px 26px;font-weight:800;font-size:.95rem;cursor:pointer;font-family:inherit;transition:all .15s}
.smore:hover{border-color:${T.accent};transform:translateY(-1px)}
.card .sov{font-size:.82rem;color:#6b7280;margin-top:7px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
</style>
<h1 class="page-h1">${T.h1}</h1>
<p class="page-sub">${sub}</p>
${T.intro || ''}
<div class="srchbar"><div class="row">
<select id="sSido"><option value="">전체 지역</option>${sidoOpts}</select>
<select id="sSigungu"><option value="">전체 시·군·구</option></select>
<input type="text" id="sKw" placeholder="${T.ph}">
<button id="sReset" class="smore" style="border-color:#e6eef2;color:#374151">초기화</button>
</div></div>
<div class="srch-count" id="sCount"></div>
<div class="grid" id="sGrid">${ssrCards(T.data, 60, p => ({ title: p.title, img: p.img || T.fallback, loc: (p.sido || '') + ' ' + (p.sigungu || ''), desc: p.ov, wx: WX.now(p.x, p.y) }))}</div>
<div style="text-align:center;margin:22px 0"><button id="sMore" class="smore" style="display:none">더 보기</button></div>
<p class="note">${T.note} 카드를 누르면 상세정보와 지도·검색 링크가 표시됩니다.${T.imgCredit ? ' ' + T.imgCredit : ''}</p>
</div></main>
<script>
(function(){
var P=[];var byId={};var st={sido:'',sigungu:'',kw:''};var shown=60;
var CATLABEL=${JSON.stringify(T.catLabel)};var DURL='/'+${JSON.stringify(T.slug)}+'/data.json';
var FB=${JSON.stringify(T.fallback || '/img/hero.webp')};
function esc(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function card(p){var loc=(p.sido||'')+(p.sigungu?' '+p.sigungu:'');var q=encodeURIComponent(p.title);var img=p.img||FB;return '<a class="card" data-id="'+esc(p.id)+'" style="cursor:pointer" href="https://search.naver.com/search.naver?query='+q+'"><div class="thumb"><img loading="lazy" src="'+esc(img)+'" alt="'+esc(p.title)+'" onerror="this.src=&#39;'+FB+'&#39;"><span class="cat">'+CATLABEL+'</span></div><div class="card-body"><h3>'+esc(p.title)+'</h3><div class="loc">'+esc(loc)+'</div>'+(p.ov?'<div class="sov">'+esc(p.ov)+'</div>':'')+'</div></a>';}
function openSpot(p){if(!window.openPlaceModal){window.open('https://search.naver.com/search.naver?query='+encodeURIComponent(p.title),'_blank','noopener');return;}var loc=(p.sido||'')+(p.sigungu?' '+p.sigungu:'');var body=p.ov?(window.cjmProse?window.cjmProse(p.ov):'<div>'+esc(p.ov)+'</div>'):'<div style="color:#6b7280;font-size:.9rem">운영·요금·시기 정보는 방문 전 확인하세요.</div>';var rows=[['🕒 영업시간',p.open],['🚫 휴무',p.rest],['🅿️ 주차',p.park],['☎ 문의',p.tel]].filter(function(r){return r[1];});if(rows.length)body+='<div style="margin-top:12px;border-top:1px solid #eef2f5;padding-top:10px;font-size:.9rem;color:#374151">'+rows.map(function(r){return '<div style="margin:3px 0"><b>'+r[0]+'</b> '+esc(r[1])+'</div>';}).join('')+'</div>';if(p.hp)body+='<div style="margin-top:8px;font-size:.88rem"><a href="'+esc(p.hp)+'" target="_blank" rel="noopener nofollow">공식 홈페이지 →</a></div>';window.openPlaceModal({img:p.img||FB,title:p.title,meta:[CATLABEL,loc,p.tel].filter(Boolean).join('  ·  '),body:body,naver:'https://search.naver.com/search.naver?query='+encodeURIComponent(p.title),map:'https://map.naver.com/p/search/'+encodeURIComponent(p.title)});}
function filtered(){return P.filter(function(p){if(st.sido&&p.sido!==st.sido)return false;if(st.sigungu&&p.sigungu!==st.sigungu)return false;if(st.kw){var k=st.kw.toLowerCase();if((p.title||'').toLowerCase().indexOf(k)<0&&(p.addr||'').indexOf(st.kw)<0)return false;}return true;});}
function render(){var list=filtered();document.getElementById('sCount').textContent='총 '+list.length+'곳';var g=document.getElementById('sGrid');g.innerHTML=list.length?list.slice(0,shown).map(card).join(''):'<p style="grid-column:1/-1;color:#6b7280;padding:24px 0">조건에 맞는 곳이 없어요. 지역을 바꿔보세요.</p>';document.getElementById('sMore').style.display=list.length>shown?'inline-block':'none';}
function fillSg(){var set={};P.forEach(function(p){if((!st.sido||p.sido===st.sido)&&p.sigungu)set[p.sigungu]=1;});var arr=Object.keys(set).sort();document.getElementById('sSigungu').innerHTML='<option value="">전체 시·군·구</option>'+arr.map(function(s){return '<option value="'+s+'">'+s+'</option>';}).join('');}
document.getElementById('sSido').addEventListener('change',function(e){st.sido=e.target.value;st.sigungu='';shown=60;fillSg();render();});
document.getElementById('sSigungu').addEventListener('change',function(e){st.sigungu=e.target.value;shown=60;render();});
document.getElementById('sKw').addEventListener('input',function(e){st.kw=e.target.value.trim();shown=60;render();});
document.getElementById('sReset').addEventListener('click',function(){st={sido:'',sigungu:'',kw:''};shown=60;document.getElementById('sSido').value='';document.getElementById('sKw').value='';fillSg();render();});
document.getElementById('sMore').addEventListener('click',function(){shown+=60;render();});
document.getElementById('sGrid').addEventListener('click',function(e){var c=e.target.closest('.card');if(!c||!window.openPlaceModal)return;e.preventDefault();var p=byId[c.getAttribute('data-id')];if(p)openSpot(p);});
document.getElementById('sCount').textContent='불러오는 중…';
fetch(DURL).then(function(r){return r.json();}).then(function(data){P=data;byId={};P.forEach(function(p){byId[p.id]=p;});fillSg();render();}).catch(function(){document.getElementById('sCount').textContent='데이터를 불러오지 못했습니다. 새로고침 해주세요.';});
})();
</script>`;
  writePage(T.slug, layout(T.title, T.metaDesc, '/' + T.slug + '/', content + '<script>window.CJM_BUYBOX=' + JSON.stringify(buyBox(T.slug)) + ';</script>', T.jsonld ? { jsonld: T.jsonld } : undefined));
  fs.writeFileSync(path.join(ROOT, T.slug, 'data.json'), JSON.stringify(T.data));
});

}


// ---------- 영문판 /en/ (EngService2) ----------
if (apiFestsEn.length) {
  const EN_ORDER = ['Seoul','Gyeonggi','Incheon','Gangwon','Chungbuk','Chungnam','Daejeon','Sejong','Jeonbuk','Jeonnam','Gwangju','Gyeongbuk','Gyeongnam','Daegu','Ulsan','Busan','Jeju'];
  const enRegions = EN_ORDER.filter(r => apiFestsEn.some(f => f.region === r));
  const enRegOpts = enRegions.map(r => `<option value="${r}">${r} (${apiFestsEn.filter(f => f.region === r).length})</option>`).join('');
  const enStyle = `<style>
.srchbar{background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 3px 14px rgba(31,41,55,.07);margin:14px 0 6px}
.srchbar .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.srchbar select,.srchbar input{padding:10px 13px;border:1.5px solid #dcefeb;border-radius:12px;font-size:.93rem;font-family:inherit;background:#f4faf8;color:#374151}
.srchbar input#fKw{flex:1;min-width:150px}
.srchbar .q{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px}
.srchbar .q button{border:1.5px solid #a9e5dd;background:#fff;color:#0c7d72;border-radius:20px;padding:8px 16px;font-size:.87rem;font-weight:800;cursor:pointer;font-family:inherit}
.srchbar .q button.on{background:linear-gradient(135deg,#0f9d8f,#2dd4bf);color:#fff;border-color:transparent}
#fReset{background:#f3f4f6;color:#374151;border:none;cursor:pointer;font-weight:700}
.srch-count{margin:16px 0 12px;font-weight:800;color:#0a6c63;font-size:1.02rem}
.page-h1{font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:6px 0}.page-sub{color:#6b7280;font-size:.95rem;margin-bottom:6px}
.fmodal{display:none;position:fixed;inset:0;z-index:100;background:rgba(17,24,39,.55);align-items:center;justify-content:center;padding:18px}.fmodal.show{display:flex}
.fmbox{background:#fff;border-radius:18px;max-width:560px;width:100%;max-height:86vh;overflow:auto;padding:22px;position:relative;box-shadow:0 20px 50px rgba(0,0,0,.3)}
.fmx{position:absolute;top:12px;right:12px;border:none;background:#f3f4f6;width:34px;height:34px;border-radius:50%;font-size:1rem;cursor:pointer;color:#374151}
.fm-img{width:100%;max-height:240px;object-fit:cover;border-radius:12px;margin-bottom:14px}
.fmbox h3{font-size:1.3rem;font-weight:900;letter-spacing:-.02em;margin:2px 40px 6px 0}
#fm-meta{color:#0a6c63;font-weight:700;font-size:.92rem;margin-bottom:12px}#fm-ov{color:#374151;font-size:.95rem;line-height:1.65}
.fm-links{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}.fm-links a{flex:1;min-width:140px;text-align:center;padding:12px;border-radius:12px;font-weight:800;font-size:.95rem}
#fm-hp{background:#0f9d8f;color:#fff}#fm-naver{background:#f3f4f6;color:#374151;border:1.5px solid #dcefeb}
</style>`;
  const enSearch = `<main><div class="wrap">
${enStyle}
<h1 class="page-h1">Korea Festival Finder</h1>
<p class="page-sub">Search ${apiFestsEn.length} festivals across South Korea by date and region — official data from the Korea Tourism Organization.</p>
<div class="srchbar"><div class="row">
<select id="fSido"><option value="">All regions</option>${enRegOpts}</select>
<input type="text" id="fKw" placeholder="Search by name or place">
<button id="fReset" class="q" style="border:none">Reset</button>
</div>
<div class="q" id="fQuick">
<button data-q="all" class="on">All</button>
<button data-q="now">Ongoing</button>
<button data-q="weekend">This weekend</button>
<button data-q="month">This month</button>
<button data-q="past">Include past</button>
</div></div>
<div class="srch-count" id="fCount"></div>
<div class="grid" id="fGrid">${ssrCards(apiFestsEn.filter(f => String(f.end || '') >= TODAY.replace(/-/g, '')), 40, p => ({ title: p.title, img: p.img, loc: p.region || '', desc: p.ov }))}</div>
<p class="note">Data: Korea Tourism Organization (TourAPI). Schedules may change — please check the official site. Tap a card for the overview, official website, and a Google search.</p>
<div id="fmodal" class="fmodal"><div class="fmbox">
<button class="fmx" id="fmx" aria-label="close">✕</button>
<img id="fm-img" class="fm-img" alt="">
<h3 id="fm-title"></h3><p id="fm-meta"></p><p id="fm-ov"></p>
<div class="fm-links"><a id="fm-hp" target="_blank" rel="noopener">🏛️ Official website</a><a id="fm-naver" target="_blank" rel="noopener">🔎 Search on Google</a></div>
</div></div>
</div></main>
<script>
(function(){
var F=[],byId={};var st={region:'',kw:'',quick:'all'};
function td(){var d=new Date();d.setHours(0,0,0,0);return d;}
function toD(y){return new Date(+y.slice(0,4),+y.slice(4,6)-1,+y.slice(6,8));}
function ov(f,a,b){var s=toD(f.start),e=toD(f.end);return s<=b&&e>=a;}
function fy(y){return y?y.slice(0,4)+'.'+(+y.slice(4,6))+'.'+(+y.slice(6,8)):'';}
function esc(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function dday(f){var t=td(),s=toD(f.start),e=toD(f.end);if(e<t)return{l:'Ended',c:'off'};if(s<=t)return{l:'Ongoing',c:'on'};return{l:'D-'+Math.round((s-t)/86400000),c:'on'};}
function ranges(){var t=td(),w=t.getDay();var sat=new Date(t);sat.setDate(t.getDate()+((6-w+7)%7));var sun=new Date(sat);sun.setDate(sat.getDate()+1);var m0=new Date(t.getFullYear(),t.getMonth(),1),m1=new Date(t.getFullYear(),t.getMonth()+1,0);return{t:t,sat:sat,sun:sun,m0:m0,m1:m1};}
function card(f){var d=dday(f),img=f.img||'/img/cat2-culture-a.webp';return '<div class="card" data-id="'+esc(f.id)+'" style="cursor:pointer"><div class="thumb"><img loading="lazy" src="'+esc(img)+'" alt="'+esc(f.title)+'" onerror="this.src=&#39;/img/cat2-culture-a.webp&#39;"><span class="dday '+d.c+'">'+d.l+'</span>'+(f.region?'<span class="cat">'+esc(f.region)+'</span>':'')+'</div><div class="card-body"><h3>'+esc(f.title)+'</h3><div class="date">'+fy(f.start)+' ~ '+fy(f.end)+'</div><div class="loc">'+esc(f.region)+'</div></div></div>';}
function apply(){var r=ranges();var list=F.filter(function(f){if(st.quick!=='past'&&toD(f.end)<r.t)return false;if(st.region&&f.region!==st.region)return false;if(st.kw){var k=st.kw.toLowerCase();if((f.title||'').toLowerCase().indexOf(k)<0&&(f.addr||'').toLowerCase().indexOf(k)<0)return false;}if(st.quick==='now'&&!ov(f,r.t,r.t))return false;if(st.quick==='weekend'&&!ov(f,r.sat,r.sun))return false;if(st.quick==='month'&&!ov(f,r.m0,r.m1))return false;return true;});list.sort(function(a,b){return (a.start||'').localeCompare(b.start||'');});document.getElementById('fCount').textContent=list.length+' festivals';document.getElementById('fGrid').innerHTML=list.length?list.map(card).join(''):'<p style="grid-column:1/-1;color:#6b7280;padding:24px 0">No festivals match. Try other filters.</p>';}
function openModal(f){var m=document.getElementById('fmodal');var img=document.getElementById('fm-img');if(f.img){img.src=f.img;img.alt=(f.title||'')+' 사진';img.style.display='block';}else{img.alt='';img.style.display='none';}document.getElementById('fm-title').textContent=f.title;if(window.cjmFestBB)window.cjmFestBB('fm-bb',f.title,f.addr);document.getElementById('fm-meta').textContent=fy(f.start)+' ~ '+fy(f.end)+'  ·  '+(f.region||'')+(f.tel?'  ·  '+f.tel:'');document.getElementById('fm-ov').innerHTML=f.ov&&window.cjmProse?window.cjmProse(f.ov):'Overview coming soon. Please check the official website or Google.';var hp=document.getElementById('fm-hp');if(f.hp){hp.href=(f.hp.indexOf('http')===0?f.hp:'http://'+f.hp);hp.style.display='inline-block';}else{hp.style.display='none';}document.getElementById('fm-naver').href='https://www.google.com/search?q='+encodeURIComponent(f.title+' Korea festival');m.classList.add('show');}
function closeModal(){document.getElementById('fmodal').classList.remove('show');}
document.getElementById('fSido').addEventListener('change',function(e){st.region=e.target.value;apply();});
document.getElementById('fKw').addEventListener('input',function(e){st.kw=e.target.value.trim();apply();});
document.getElementById('fReset').addEventListener('click',function(){st={region:'',kw:'',quick:'all'};document.getElementById('fSido').value='';document.getElementById('fKw').value='';var bs=document.querySelectorAll('#fQuick button');for(var i=0;i<bs.length;i++)bs[i].classList.toggle('on',bs[i].getAttribute('data-q')==='all');apply();});
var qbs=document.querySelectorAll('#fQuick button');for(var i=0;i<qbs.length;i++){qbs[i].addEventListener('click',function(){st.quick=this.getAttribute('data-q');for(var j=0;j<qbs.length;j++)qbs[j].classList.remove('on');this.classList.add('on');apply();});}
document.getElementById('fmx').addEventListener('click',closeModal);
document.getElementById('fmodal').addEventListener('click',function(e){if(e.target.id==='fmodal')closeModal();});
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeModal();});
document.getElementById('fGrid').addEventListener('click',function(e){var c=e.target.closest('.card');if(!c)return;var f=byId[c.getAttribute('data-id')];if(f)openModal(f);});
document.getElementById('fCount').textContent='Loading...';
(function(){var q=new URLSearchParams(location.search),kw=q.get('kw'),rg=q.get('region');if(kw){st.kw=kw;var e1=document.getElementById('fKw');if(e1)e1.value=kw;}if(rg){st.region=rg;var e2=document.getElementById('fSido');if(e2)e2.value=rg;}if(kw||rg){st.quick='all';var bs=document.querySelectorAll('#fQuick button');for(var i=0;i<bs.length;i++)bs[i].classList.toggle('on',bs[i].getAttribute('data-q')==='all');}})();fetch('/en/search/data.json').then(function(r){return r.json();}).then(function(data){F=data;byId={};F.forEach(function(f){byId[f.id]=f;});apply();}).catch(function(){document.getElementById('fCount').textContent='Failed to load data.';});
})();
</script>`;
  writePage('en/search', layout('Korea Festival Finder — Search Korean Festivals by Date & Region | Chukjemoa', 'Find festivals across South Korea by date and region. ' + apiFestsEn.length + ' festivals with official overviews from the Korea Tourism Organization.', '/en/search/', enSearch, { lang:'en', alternates: searchAlts() }));
  fs.writeFileSync(path.join(ROOT, 'en', 'search', 'data.json'), JSON.stringify(apiFestsEn));

  const enHome = `<main><div class="wrap">
<div class="hero" style="background:linear-gradient(135deg,#0f9d8f,#2dd4bf);border-radius:18px;overflow:hidden;margin:14px 0">
<div class="hero-inner" style="background:rgba(15,60,55,.18);padding:64px 20px">
<h1>Korea Festivals &amp; Traditional Markets</h1>
<p>Search festivals across South Korea by date and region — official data from the Korea Tourism Organization.</p>
<div class="hero-cta"><a class="cta1" href="/en/search/">Browse all festivals →</a><a class="cta2" href="/en/cities/" style="background:rgba(255,255,255,.92);color:#0a6c63">🏙 Browse by city →</a></div>
</div></div>
${(() => { const B = intlHomeBlocks('en', apiFestsEn.length, intlPlaceCount('en')); return B ? B.stat + B.cities + B.places + B.pract : ''; })()}
<h2 class="sec">Plan your trip around Korea's festivals</h2>
<p style="color:#4b5563;line-height:1.75;margin-bottom:14px">South Korea hosts hundreds of festivals every year — summer mud and water festivals, autumn fireworks and fall-foliage events, and winter ice and light festivals. Chukjemoa lets you search ${apiFestsEn.length}+ festivals by date and region, read an official overview, and jump straight to each festival's official website. All schedules and descriptions come from the Korea Tourism Organization (TourAPI).</p>
<h2 class="sec">Upcoming festivals</h2>
${ssrCards(apiFestsEn.filter(f => String(f.end || '') >= TODAY.replace(/-/g, '')).sort((a,b)=>String(a.start).localeCompare(String(b.start))), 24, p => ({ title: p.title, img: p.img, loc: p.region || '', desc: p.ov })) ? '<div class="grid">' + ssrCards(apiFestsEn.filter(f => String(f.end || '') >= TODAY.replace(/-/g, '')).sort((a,b)=>String(a.start).localeCompare(String(b.start))), 24, p => ({ title: p.title, img: p.img, loc: p.region || '', desc: p.ov })) + '</div>' : ''}
<div style="text-align:center;margin:26px 0"><a href="/en/search/" style="display:inline-block;background:#0f9d8f;color:#fff;padding:14px 30px;border-radius:28px;font-weight:800;text-decoration:none">🔎 Open the Festival Finder</a></div>
</div></main>`;
  writePage('en', layout('Korea Festivals Calendar 2026 — Festivals & Traditional Markets | Chukjemoa', 'Discover festivals and traditional markets across South Korea. Search by date and region with official Korea Tourism Organization data.', '/en/', enHome, { lang:'en', alternates: homeAlts() }));
}

// ---------- 다국어 일/서 /ja/ /es/ (JpnService2 · SpnService2) ----------
function writeLangSite(lang, data, order, L) {
  if (!data.length) return;
  const n = data.length;
  const regions = order.filter(r => data.some(f => f.region === r));
  const regOpts = regions.map(r => `<option value="${r}">${r} (${data.filter(f => f.region === r).length})</option>`).join('');
  const style = `<style>
.srchbar{background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 3px 14px rgba(31,41,55,.07);margin:14px 0 6px}
.srchbar .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.srchbar select,.srchbar input{padding:10px 13px;border:1.5px solid #dcefeb;border-radius:12px;font-size:.93rem;font-family:inherit;background:#f4faf8;color:#374151}
.srchbar input#fKw{flex:1;min-width:150px}
.srchbar .q{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px}
.srchbar .q button{border:1.5px solid #a9e5dd;background:#fff;color:#0c7d72;border-radius:20px;padding:8px 16px;font-size:.87rem;font-weight:800;cursor:pointer;font-family:inherit}
.srchbar .q button.on{background:linear-gradient(135deg,#0f9d8f,#2dd4bf);color:#fff;border-color:transparent}
#fReset{background:#f3f4f6;color:#374151;border:none;cursor:pointer;font-weight:700}
.srch-count{margin:16px 0 12px;font-weight:800;color:#0a6c63;font-size:1.02rem}
.page-h1{font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:6px 0}.page-sub{color:#6b7280;font-size:.95rem;margin-bottom:6px}
.fmodal{display:none;position:fixed;inset:0;z-index:100;background:rgba(17,24,39,.55);align-items:center;justify-content:center;padding:18px}.fmodal.show{display:flex}
.fmbox{background:#fff;border-radius:18px;max-width:560px;width:100%;max-height:86vh;overflow:auto;padding:22px;position:relative;box-shadow:0 20px 50px rgba(0,0,0,.3)}
.fmx{position:absolute;top:12px;right:12px;border:none;background:#f3f4f6;width:34px;height:34px;border-radius:50%;font-size:1rem;cursor:pointer;color:#374151}
.fm-img{width:100%;max-height:240px;object-fit:cover;border-radius:12px;margin-bottom:14px}
.fmbox h3{font-size:1.3rem;font-weight:900;letter-spacing:-.02em;margin:2px 40px 6px 0}
#fm-meta{color:#0a6c63;font-weight:700;font-size:.92rem;margin-bottom:12px}#fm-ov{color:#374151;font-size:.95rem;line-height:1.65}
.fm-links{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}.fm-links a{flex:1;min-width:140px;text-align:center;padding:12px;border-radius:12px;font-weight:800;font-size:.95rem}
#fm-hp{background:#0f9d8f;color:#fff}#fm-naver{background:#f3f4f6;color:#374151;border:1.5px solid #dcefeb}
</style>`;
  const searchContent = `<main><div class="wrap">
${style}
<h1 class="page-h1">${L.h1}</h1>
<p class="page-sub">${L.sub}</p>
<div class="srchbar"><div class="row">
<select id="fSido"><option value="">${L.allRegions}</option>${regOpts}</select>
<input type="text" id="fKw" placeholder="${L.kwPh}">
<button id="fReset" class="q" style="border:none">${L.reset}</button>
</div>
<div class="q" id="fQuick">
<button data-q="all" class="on">${L.q.all}</button>
<button data-q="now">${L.q.now}</button>
<button data-q="weekend">${L.q.weekend}</button>
<button data-q="month">${L.q.month}</button>
<button data-q="past">${L.q.past}</button>
</div></div>
<div class="srch-count" id="fCount"></div>
<div class="grid" id="fGrid">${ssrCards(data.filter(f => String(f.end || '') >= TODAY.replace(/-/g, '')), 40, p => ({ title: p.title, img: p.img, loc: p.region || '', desc: p.ov }))}</div>
<p class="note">${L.note}</p>
<div id="fmodal" class="fmodal"><div class="fmbox">
<button class="fmx" id="fmx" aria-label="close">✕</button>
<img id="fm-img" class="fm-img" alt="">
<h3 id="fm-title"></h3><p id="fm-meta"></p><p id="fm-ov"></p>
<div class="fm-links"><a id="fm-hp" target="_blank" rel="noopener">${L.official}</a><a id="fm-naver" target="_blank" rel="noopener">${L.google}</a></div>
</div></div>
</div></main>
<script>
(function(){
var LBL=${JSON.stringify(L.client)};
var F=[],byId={};var st={region:'',kw:'',quick:'all'};
function td(){var d=new Date();d.setHours(0,0,0,0);return d;}
function toD(y){return new Date(+y.slice(0,4),+y.slice(4,6)-1,+y.slice(6,8));}
function ov(f,a,b){var s=toD(f.start),e=toD(f.end);return s<=b&&e>=a;}
function fy(y){return y?y.slice(0,4)+'.'+(+y.slice(4,6))+'.'+(+y.slice(6,8)):'';}
function esc(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function dday(f){var t=td(),s=toD(f.start),e=toD(f.end);if(e<t)return{l:LBL.ended,c:'off'};if(s<=t)return{l:LBL.ongoing,c:'on'};return{l:LBL.dpre+Math.round((s-t)/86400000)+LBL.dpost,c:'on'};}
function ranges(){var t=td(),w=t.getDay();var sat=new Date(t);sat.setDate(t.getDate()+((6-w+7)%7));var sun=new Date(sat);sun.setDate(sat.getDate()+1);var m0=new Date(t.getFullYear(),t.getMonth(),1),m1=new Date(t.getFullYear(),t.getMonth()+1,0);return{t:t,sat:sat,sun:sun,m0:m0,m1:m1};}
function card(f){var d=dday(f),img=f.img||'/img/cat2-culture-a.webp';return '<div class="card" data-id="'+esc(f.id)+'" style="cursor:pointer"><div class="thumb"><img loading="lazy" src="'+esc(img)+'" alt="'+esc(f.title)+'" onerror="this.src=&#39;/img/cat2-culture-a.webp&#39;"><span class="dday '+d.c+'">'+d.l+'</span>'+(f.region?'<span class="cat">'+esc(f.region)+'</span>':'')+'</div><div class="card-body"><h3>'+esc(f.title)+'</h3><div class="date">'+fy(f.start)+' ~ '+fy(f.end)+'</div><div class="loc">'+esc(f.region)+'</div></div></div>';}
function apply(){var r=ranges();var list=F.filter(function(f){if(st.quick!=='past'&&toD(f.end)<r.t)return false;if(st.region&&f.region!==st.region)return false;if(st.kw){var k=st.kw.toLowerCase();if((f.title||'').toLowerCase().indexOf(k)<0&&(f.addr||'').toLowerCase().indexOf(k)<0)return false;}if(st.quick==='now'&&!ov(f,r.t,r.t))return false;if(st.quick==='weekend'&&!ov(f,r.sat,r.sun))return false;if(st.quick==='month'&&!ov(f,r.m0,r.m1))return false;return true;});list.sort(function(a,b){return (a.start||'').localeCompare(b.start||'');});document.getElementById('fCount').textContent=LBL.count.replace('%d',list.length);document.getElementById('fGrid').innerHTML=list.length?list.map(card).join(''):'<p style="grid-column:1/-1;color:#6b7280;padding:24px 0">'+LBL.noMatch+'</p>';}
function openModal(f){var m=document.getElementById('fmodal');var img=document.getElementById('fm-img');if(f.img){img.src=f.img;img.alt=(f.title||'')+' 사진';img.style.display='block';}else{img.alt='';img.style.display='none';}document.getElementById('fm-title').textContent=f.title;if(window.cjmFestBB)window.cjmFestBB('fm-bb',f.title,f.addr);document.getElementById('fm-meta').textContent=fy(f.start)+' ~ '+fy(f.end)+'  ·  '+(f.region||'')+(f.tel?'  ·  '+f.tel:'');document.getElementById('fm-ov').innerHTML=f.ov&&window.cjmProse?window.cjmProse(f.ov):LBL.modalFallback;var hp=document.getElementById('fm-hp');if(f.hp){hp.href=(f.hp.indexOf('http')===0?f.hp:'http://'+f.hp);hp.style.display='inline-block';}else{hp.style.display='none';}document.getElementById('fm-naver').href='https://www.google.com/search?q='+encodeURIComponent(f.title+LBL.googleSuffix);m.classList.add('show');}
function closeModal(){document.getElementById('fmodal').classList.remove('show');}
document.getElementById('fSido').addEventListener('change',function(e){st.region=e.target.value;apply();});
document.getElementById('fKw').addEventListener('input',function(e){st.kw=e.target.value.trim();apply();});
document.getElementById('fReset').addEventListener('click',function(){st={region:'',kw:'',quick:'all'};document.getElementById('fSido').value='';document.getElementById('fKw').value='';var bs=document.querySelectorAll('#fQuick button');for(var i=0;i<bs.length;i++)bs[i].classList.toggle('on',bs[i].getAttribute('data-q')==='all');apply();});
var qbs=document.querySelectorAll('#fQuick button');for(var i=0;i<qbs.length;i++){qbs[i].addEventListener('click',function(){st.quick=this.getAttribute('data-q');for(var j=0;j<qbs.length;j++)qbs[j].classList.remove('on');this.classList.add('on');apply();});}
document.getElementById('fmx').addEventListener('click',closeModal);
document.getElementById('fmodal').addEventListener('click',function(e){if(e.target.id==='fmodal')closeModal();});
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeModal();});
document.getElementById('fGrid').addEventListener('click',function(e){var c=e.target.closest('.card');if(!c)return;var f=byId[c.getAttribute('data-id')];if(f)openModal(f);});
document.getElementById('fCount').textContent=LBL.loading;
(function(){var q=new URLSearchParams(location.search),kw=q.get('kw'),rg=q.get('region');if(kw){st.kw=kw;var e1=document.getElementById('fKw');if(e1)e1.value=kw;}if(rg){st.region=rg;var e2=document.getElementById('fSido');if(e2)e2.value=rg;}if(kw||rg){st.quick='all';var bs=document.querySelectorAll('#fQuick button');for(var i=0;i<bs.length;i++)bs[i].classList.toggle('on',bs[i].getAttribute('data-q')==='all');}})();fetch('/${lang}/search/data.json').then(function(r){return r.json();}).then(function(data){F=data;byId={};F.forEach(function(f){byId[f.id]=f;});apply();}).catch(function(){document.getElementById('fCount').textContent=LBL.fail;});
})();
</script>`;
  writePage(lang + '/search', layout(L.metaTitleSearch, L.metaDescSearch, '/' + lang + '/search/', searchContent, { lang, alternates: searchAlts() }));
  fs.writeFileSync(path.join(ROOT, lang, 'search', 'data.json'), JSON.stringify(data));

  const home = `<main><div class="wrap">
<div class="hero" style="background:linear-gradient(135deg,#0f9d8f,#2dd4bf);border-radius:18px;overflow:hidden;margin:14px 0">
<div class="hero-inner" style="background:rgba(15,60,55,.18);padding:64px 20px">
<h1>${L.heroH1}</h1>
<p>${L.heroP}</p>
<div class="hero-cta"><a class="cta1" href="/${lang}/search/">${L.heroCta}</a>${(INTL_CITY_BY_LANG[lang] || []).length ? `<a class="cta2" href="/${lang}/cities/" style="background:rgba(255,255,255,.92);color:#0a6c63">🏙 ${esc((HOME_T[lang] || {}).cityH || 'Cities')}</a>` : ''}</div>
</div></div>
${/* ⭐ 2026-10-16 중국어 회차 — 번체·간체 홈에도 «그 나라 사람들이 좋아하는 축제» 선정표(intl.js picksZhHome, 다가오는 것만) */ require('./intl.js').picksZhHome(lang, TODAY)}${(() => { const B = intlHomeBlocks(lang, data.length, intlPlaceCount(lang)); return B ? B.stat + B.cities + B.places + B.pract : ''; })()}
<h2 class="sec">${L.sec}</h2>
<p style="color:#4b5563;line-height:1.75;margin-bottom:14px">${L.lead}</p>
<h2 class="sec">${L.upcoming || "Upcoming festivals"}</h2>
${ssrCards(data.filter(f => String(f.end || '') >= TODAY.replace(/-/g, '')).sort((a,b)=>String(a.start).localeCompare(String(b.start))), 24, p => ({ title: p.title, img: p.img, loc: p.region || '', desc: p.ov })) ? '<div class="grid">' + ssrCards(data.filter(f => String(f.end || '') >= TODAY.replace(/-/g, '')).sort((a,b)=>String(a.start).localeCompare(String(b.start))), 24, p => ({ title: p.title, img: p.img, loc: p.region || '', desc: p.ov })) + '</div>' : ''}
<div style="text-align:center;margin:26px 0"><a href="/${lang}/search/" style="display:inline-block;background:#0f9d8f;color:#fff;padding:14px 30px;border-radius:28px;font-weight:800;text-decoration:none">${L.ctaBtn}</a></div>
</div></main>`;
  writePage(lang, layout(L.metaTitleHome, L.metaDescHome, '/' + lang + '/', home, { lang, alternates: homeAlts() }));
}

const JA_ORDER = ['ソウル','京畿','仁川','江原','忠北','忠南','大田','世宗','全北','全南','光州','慶北','慶南','大邱','蔚山','釜山','済州'];
const ES_ORDER = ['Seúl','Gyeonggi','Incheon','Gangwon','Chungbuk','Chungnam','Daejeon','Sejong','Jeonbuk','Jeonnam','Gwangju','Gyeongbuk','Gyeongnam','Daegu','Ulsan','Busan','Jeju'];
writeLangSite('ja', apiFestsJa, JA_ORDER, {
  h1: '韓国お祭り検索',
  sub: `韓国全国のお祭り${apiFestsJa.length}件を日付・地域で検索 — 韓国観光公社の公式データ。`,
  allRegions: 'すべての地域', kwPh: '名前・場所で検索', reset: 'リセット',
  q: { all: 'すべて', now: '開催中', weekend: '今週末', month: '今月', past: '過去も表示' },
  note: 'データ：韓国観光公社（TourAPI）。日程は変更される場合があります。公式サイトをご確認ください。カードをタップすると概要・公式サイト・Google検索が開きます。',
  official: '🏛️ 公式サイト', google: '🔎 Googleで検索',
  metaTitleSearch: '韓国お祭り検索 — 日付・地域で韓国の祭りを探す | Chukjemoa',
  metaDescSearch: `韓国全国のお祭り${apiFestsJa.length}件を日付・地域で検索。韓国観光公社の公式データを使い、開催中・開催予定・過去の祭りまで絞り込めます。`,
  heroH1: '韓国のお祭り・伝統市場',
  heroP: '韓国全国のお祭りを日付・地域で検索 — 韓国観光公社の公式データ。',
  heroCta: 'すべてのお祭りを見る →', sec: '韓国のお祭りを中心に旅を計画',
  lead: `韓国では毎年数百のお祭りが開催されます — 夏のマッド・水祭り、秋の花火や紅葉イベント、冬の氷・光の祭りなど。Chukjemoaなら${apiFestsJa.length}件以上のお祭りを日付・地域で検索し、公式概要を読んで、各お祭りの公式サイトへ直接アクセスできます。日程と説明はすべて韓国観光公社（TourAPI）提供です。`,
  ctaBtn: '🔎 お祭り検索を開く',
  metaTitleHome: '韓国お祭りカレンダー2026 — 祭り・伝統市場ガイド | Chukjemoa',
  metaDescHome: '韓国全国のお祭り・伝統市場を日付・地域で検索。韓国観光公社の公式データを使用し、開催中の祭りから来月の予定まで一覧できます。',
  client: { count: '%d件のお祭り', loading: '読み込み中...', fail: 'データを読み込めませんでした。', noMatch: '該当するお祭りがありません。条件を変えてみてください。', modalFallback: '概要は準備中です。公式サイトまたはGoogleでご確認ください。', ended: '終了', ongoing: '開催中', dpre: 'あと', dpost: '日', googleSuffix: ' 韓国 祭り' }
});
writeLangSite('es', apiFestsEs, ES_ORDER, {
  h1: 'Buscador de Festivales de Corea',
  sub: `Busca ${apiFestsEs.length} festivales por toda Corea del Sur por fecha y región — datos oficiales de la Organización de Turismo de Corea.`,
  allRegions: 'Todas las regiones', kwPh: 'Buscar por nombre o lugar', reset: 'Restablecer',
  q: { all: 'Todos', now: 'En curso', weekend: 'Este fin de semana', month: 'Este mes', past: 'Incluir pasados' },
  note: 'Datos: Organización de Turismo de Corea (TourAPI). Los horarios pueden cambiar — consulte el sitio oficial. Toque una tarjeta para ver el resumen, el sitio oficial y una búsqueda en Google.',
  official: '🏛️ Sitio oficial', google: '🔎 Buscar en Google',
  metaTitleSearch: 'Buscador de Festivales de Corea — Busca por Fecha y Región | Chukjemoa',
  metaDescSearch: `Encuentra festivales por toda Corea del Sur por fecha y región. ${apiFestsEs.length} festivales con resúmenes oficiales de la Organización de Turismo de Corea.`,
  heroH1: 'Festivales y Mercados Tradicionales de Corea',
  heroP: 'Busca festivales por toda Corea del Sur por fecha y región — datos oficiales de la Organización de Turismo de Corea.',
  heroCta: 'Ver todos los festivales →', sec: 'Planifica tu viaje en torno a los festivales de Corea',
  lead: `Corea del Sur celebra cientos de festivales cada año — festivales de barro y agua en verano, fuegos artificiales y follaje en otoño, y festivales de hielo y luces en invierno. Chukjemoa te permite buscar más de ${apiFestsEs.length} festivales por fecha y región, leer un resumen oficial y acceder directamente al sitio oficial de cada festival. Todos los horarios y descripciones provienen de la Organización de Turismo de Corea (TourAPI).`,
  ctaBtn: '🔎 Abrir el buscador de festivales',
  metaTitleHome: 'Calendario de Festivales de Corea 2026 — Festivales y Mercados | Chukjemoa',
  metaDescHome: 'Descubre festivales y mercados tradicionales por toda Corea del Sur. Busca por fecha y región con datos oficiales de la Organización de Turismo de Corea.',
  client: { count: '%d festivales', loading: 'Cargando...', fail: 'No se pudieron cargar los datos.', noMatch: 'Ningún festival coincide. Prueba otros filtros.', modalFallback: 'Resumen próximamente. Consulte el sitio oficial o Google.', ended: 'Finalizado', ongoing: 'En curso', dpre: 'faltan ', dpost: 'd', googleSuffix: ' festival Corea' }
});
const ZH_ORDER = ['首尔','京畿','仁川','江原','忠北','忠南','大田','世宗','全北','全南','光州','庆北','庆南','大邱','蔚山','釜山','济州'];
writeLangSite('zh', apiFestsZh, ZH_ORDER, {
  h1: '韩国庆典搜索',
  sub: `按日期和地区搜索韩国全国的庆典活动，共${apiFestsZh.length}个 — 韩国观光公社官方数据。`,
  allRegions: '所有地区', kwPh: '按名称或地点搜索', reset: '重置',
  q: { all: '全部', now: '进行中', weekend: '本周末', month: '本月', past: '含往期' },
  note: '数据：韩国观光公社（TourAPI）。日程可能变动，出行前请确认官方网站。点击卡片可查看简介、官方网站和谷歌搜索。',
  official: '🏛️ 官方网站', google: '🔎 谷歌搜索',
  metaTitleSearch: '韩国庆典搜索 — 按日期和地区查找韩国庆典 | Chukjemoa',
  metaDescSearch: `按日期和地区搜索韩国全国庆典活动，共${apiFestsZh.length}个，附韩国观光公社官方简介，可按进行中、即将开始或往期筛选。`,
  heroH1: '韩国庆典·传统市场',
  heroP: '按日期和地区搜索韩国全国的庆典活动 — 韩国观光公社官方数据。',
  heroCta: '浏览所有庆典 →', sec: '围绕韩国庆典规划你的旅程',
  lead: `韩国每年举办数百场庆典 — 夏季的泥浆节和水上庆典，秋季的烟花和红叶活动，冬季的冰雪和灯光节。通过Chukjemoa，你可以按日期和地区搜索${apiFestsZh.length}多个庆典，阅读官方简介，并直接访问每个庆典的官方网站。所有日程和介绍均来自韩国观光公社（TourAPI）。`,
  ctaBtn: '🔎 打开庆典搜索',
  metaTitleHome: '韩国庆典日历2026 — 庆典·传统市场指南 | Chukjemoa',
  metaDescHome: '按日期和地区搜索韩国全国的庆典和传统市场，采用韩国观光公社官方数据，涵盖正在进行与即将开始的庆典。',
  client: { count: '%d个庆典', loading: '加载中...', fail: '数据加载失败。', noMatch: '没有符合条件的庆典，请尝试其他筛选。', modalFallback: '简介即将上线，请查看官方网站或谷歌。', ended: '已结束', ongoing: '进行中', dpre: '还有', dpost: '天', googleSuffix: ' 韩国 庆典' }
});

// ---------- 중국어 번체(대만·홍콩) ----------
// 간체(zh)와 문구를 따로 쓴다. 번체권은 재방문율이 높아 "관광지"보다 "현지인이 가는 곳"을 찾는다 →
// 홍보 문구도 그 각도로 쓰고, 차별화 콘텐츠로 오일장(5일장)을 따로 붙인다(/tw/jangteo/).
const TW_ORDER = ['首爾','京畿','仁川','江原','忠北','忠南','大田','世宗','全北','全南','光州','慶北','慶南','大邱','蔚山','釜山','濟州'];
const TW_EXTRA_URLS = [];   // 번체 전용 추가 페이지(오일장 등) — 사이트맵에 넣는다
writeLangSite('tw', apiFestsTw, TW_ORDER, {
  h1: '韓國慶典搜尋',
  sub: `依日期與地區搜尋全韓國${apiFestsTw.length}場慶典 — 韓國觀光公社官方資料。`,
  allRegions: '所有地區', kwPh: '以名稱或地點搜尋', reset: '重設',
  q: { all: '全部', now: '進行中', weekend: '本週末', month: '本月', past: '含已結束' },
  note: '資料來源：韓國觀光公社（TourAPI）。日程可能變動，出發前請確認官方網站。點選卡片可查看簡介、官方網站與 Google 搜尋。',
  official: '🏛️ 官方網站', google: '🔎 Google 搜尋',
  metaTitleSearch: '韓國慶典搜尋 — 依日期與地區查詢韓國慶典 | Chukjemoa',
  metaDescSearch: `依日期與地區搜尋全韓國${apiFestsTw.length}場慶典，附韓國觀光公社官方簡介，可依進行中、即將開始或已結束篩選。`,
  heroH1: '韓國慶典・傳統市場',
  heroP: '依日期與地區搜尋全韓國的慶典 — 韓國觀光公社官方資料。',
  heroCta: '瀏覽所有慶典 →', sec: '把行程排在慶典上',
  lead: `第二次、第三次來韓國的話，明洞和弘大大概已經走過了。韓國每年舉辦數百場慶典 — 夏天的泥漿節與水戰、秋天的煙火與楓葉、冬天的冰雪與燈節，而且大多在首爾以外的地方。Chukjemoa 可以依日期與地區搜尋${apiFestsTw.length}場以上的慶典，閱讀官方簡介，並直接前往各慶典的官方網站。所有日程與介紹皆來自韓國觀光公社（TourAPI）。想更貼近在地生活，可以看看<a href="/tw/jangteo/">全韓國的五日市集</a>。`,
  ctaBtn: '🔎 開啟慶典搜尋',
  metaTitleHome: '韓國慶典行事曆 2026 — 慶典・五日市集指南 | Chukjemoa',
  metaDescHome: '依日期與地區搜尋全韓國的慶典與傳統市場。韓國觀光公社官方資料，另有五日市集（五日場）開市日查詢，涵蓋進行中與即將開始的慶典。',
  client: { count: '%d 場慶典', loading: '載入中...', fail: '資料載入失敗。', noMatch: '沒有符合條件的慶典，請調整篩選。', modalFallback: '簡介準備中，請參考官方網站或 Google。', ended: '已結束', ongoing: '進行中', dpre: '還有', dpost: '天', googleSuffix: ' 韓國 慶典' }
});

// ---------- 번체 전용: 오일장(五日市集) /tw/jangteo/ ----------
// 이게 번체판의 차별화 콘텐츠다. 축제 목록은 어디에나 있지만 5일장 개념을 번체로 설명하고
// 다음 개시일까지 계산해 주는 곳은 없다. 대만·홍콩은 야시장 문화가 있어 "장날"이라는 개념이 바로 통한다.
if (apiFestsTw.length) {
  const TWM = require('./twmarkets');
  const imgByName = new Map(marketsAll.map(m => [m.name, m.img]));
  const twRows = markets.map(m => {
    const t = TWM.market[m.name] || {};
    return {
      ko: m.name, tw: t.n || m.name, desc: t.d || '', famous: t.f || m.famous,
      region: TWM.region[m.region] || m.region, city: TWM.city[m.city] || m.city,
      days: m.days, daysNum: m.daysNum || [], img: imgByName.get(m.name) || ''
    };
  });
  const twRegions = [...new Set(twRows.map(r => r.region))];
  const card = r => `<div class="jcard" data-days="${(r.daysNum || []).join(',')}" data-region="${esc(r.region)}">
${r.img ? `<img src="${esc(r.img)}" alt="${esc(r.tw)}" loading="lazy" style="width:100%;height:140px;object-fit:cover;border-radius:10px;margin-bottom:10px" onerror="this.remove()">` : ''}
<div class="jhead"><h3>${esc(r.tw)}</h3><span class="jko">${esc(r.ko)}</span></div>
<div class="jmeta">📍 ${esc(r.region)} ${esc(r.city)}</div>
<div class="jdays">${(r.daysNum || []).length ? `逢 <b>${(r.daysNum || []).join('・')}</b> 日開市` : '<b>每日開市</b>'}<span class="jnext"></span></div>
${r.desc ? `<p class="jdesc">${esc(r.desc)}</p>` : ''}
<div class="jfam">🛒 ${esc(r.famous)}</div>
</div>`;
  const content = `<main><div class="wrap">
<style>
.jgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px;margin:16px 0}
.jcard{background:#fff;border-radius:16px;box-shadow:0 3px 14px rgba(31,41,55,.08);padding:18px 20px}
.jhead{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.jhead h3{font-size:1.08rem;font-weight:900;color:#0a6c63}
.jko{font-size:.78rem;color:#9aa3af}
.jmeta{font-size:.85rem;color:#6b7280;margin-top:5px}
.jdays{margin-top:9px;font-size:.92rem;color:#374151}
.jdays b{color:#e0502f}
.jnext{display:block;margin-top:5px;font-size:.85rem;color:#0f9d8f;font-weight:800}
.jdesc{margin-top:9px;font-size:.9rem;color:#4b5563;line-height:1.6}
.jfam{margin-top:9px;font-size:.85rem;color:#0a6c63;background:#f2fbfa;border-radius:10px;padding:7px 11px}
.twbox{background:#fff;border-radius:18px;box-shadow:0 3px 14px rgba(31,41,55,.08);padding:24px 28px;margin:18px 0}
.twbox h2{font-size:1.22rem;font-weight:900;color:#0a6c63;margin-bottom:10px}
.twbox p{margin:9px 0;line-height:1.75;color:#374151}
.twbox li{margin:7px 0 7px 18px;line-height:1.7;color:#374151}
.jfilter{display:flex;flex-wrap:wrap;gap:7px;margin:14px 0}
.jfilter button{border:1.5px solid #a9e5dd;background:#fff;color:#0c7d72;border-radius:20px;padding:8px 15px;font-size:.87rem;font-weight:800;cursor:pointer;font-family:inherit}
.jfilter button.on{background:linear-gradient(135deg,#0f9d8f,#2dd4bf);color:#fff;border-color:transparent}
</style>
<h1 style="font-size:1.55rem;font-weight:900;margin:10px 0 6px">🏮 韓國五日市集（오일장）完整指南</h1>
<p style="color:#6b7280;margin-bottom:6px">台灣有夜市，韓國有「五日市集」。全韓國 ${twRows.length} 處，每5天開市一次 — 附下次開市日自動計算。</p>

<div class="twbox">
<h2>什麼是「五日市集」？</h2>
<p>韓國的傳統市集大多不是天天開，而是<b>每5天開一次</b>。例如標示「2・7」的市集，就是每月 2、7、12、17、22、27 日開市。這種市集叫做 <b>오일장（五日場）</b>。</p>
<p>對第二次、第三次來韓國的人來說，這是最容易碰到「真正的當地生活」的場合。攤販是附近的農民和漁民，價格是當地人的價格，賣的東西隨季節換。明洞和弘大看不到這些。</p>
<h2>去之前先知道這幾件</h2>
<ul>
<li><b>帶現金。</b> 大攤位能刷卡或用行動支付，但小攤位還是收現金為主。</li>
<li><b>上午去。</b> 通常清晨開始，中午前後最熱鬧，傍晚就陸續收攤了。</li>
<li><b>小吃是重點。</b> 煎餅（전）、血腸（순대）、湯飯（국밥）在市集現做，比市區便宜也更道地。</li>
<li><b>下雨天會縮小規模。</b> 露天攤位多，天氣不好時攤數會明顯減少。</li>
<li><b>日期與農曆無關。</b> 「2・7日」指的是國曆（陽曆）日期的尾數，不是農曆。</li>
</ul>
</div>

<div class="jfilter" id="jf"><button data-r="" class="on">全部</button>${twRegions.map(r => `<button data-r="${esc(r)}">${esc(r)}</button>`).join('')}</div>
<div class="jgrid" id="jg">${twRows.map(card).join('\n')}</div>

<div class="twbox">
<h2>把慶典和市集排在同一天</h2>
<p>五日市集的開市日如果剛好碰上附近的慶典，一天可以走兩個地方。可以先用 <a href="/tw/search/">慶典搜尋</a> 找出當天的活動，再對照上面的開市日。</p>
<p>想知道哪些地區<b>韓國人自己常去、外國遊客反而少</b>，可以看 <a href="/tw/trend/">人氣旅遊地排行</a> — 那是用韓國觀光公社的觀光大數據做的，外國人比例低的地方通常更有生活感。</p>
</div>
<p class="note" style="margin-top:18px">資料來源：各地方政府公告與韓國觀光公社資料。開市日可能因節日（春節・中秋）調整，出發前請再確認。</p>
</div></main>
<script>
(function(){
  var g=document.getElementById('jg'); if(!g) return;
  // 다음 장날 계산 — 5일장은 음력이 아니라 양력 날짜의 끝자리 기준으로 선다
  var now=new Date(Date.now()+9*3600*1000); // KST
  var y=now.getUTCFullYear(), mo=now.getUTCMonth(), d=now.getUTCDate();
  function nextDay(days){
    if(!days.length) return null;
    for(var add=0; add<40; add++){
      var t=new Date(Date.UTC(y,mo,d+add));
      var dd=t.getUTCDate();
      var ld=dd%10;
      var hit=false;
      for(var i=0;i<days.length;i++){ if((days[i]%10)===ld){ hit=true; break; } }
      if(hit) return {add:add,date:t};
    }
    return null;
  }
  Array.prototype.forEach.call(g.querySelectorAll('.jcard'),function(c){
    var raw=c.getAttribute('data-days');
    var days=raw?raw.split(',').map(Number).filter(function(n){return n>0;}):[];
    var el=c.querySelector('.jnext');
    if(!days.length){ el.textContent='✅ 每日開市'; return; }
    var r=nextDay(days);
    if(!r){ el.textContent=''; return; }
    var label=(r.date.getUTCMonth()+1)+'月'+r.date.getUTCDate()+'日';
    el.textContent = r.add===0 ? '🔥 今天開市！' : (r.add===1 ? '👉 明天（'+label+'）' : '👉 下次 '+label+'（還有'+r.add+'天）');
  });
  var fb=document.getElementById('jf');
  fb.addEventListener('click',function(e){
    var b=e.target.closest('button'); if(!b) return;
    Array.prototype.forEach.call(fb.querySelectorAll('button'),function(x){x.classList.remove('on');});
    b.classList.add('on');
    var r=b.getAttribute('data-r');
    Array.prototype.forEach.call(g.querySelectorAll('.jcard'),function(c){
      c.style.display = (!r || c.getAttribute('data-region')===r) ? '' : 'none';
    });
  });
})();
</script>`;
  const twJangteoLd = `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'ItemList', name: '韓國五日市集',
    numberOfItems: twRows.length,
    itemListElement: twRows.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.tw }))
  })}</script>`;
  writePage('tw/jangteo', layout(
    '韓國五日市集完整指南 — 全韓國27處開市日查詢 | Chukjemoa',
    '韓國傳統五日市集（오일장）全韓國27處：開市日、位置、必吃小吃與特產一次看。附下次開市日自動計算，適合第二次以上來韓國、想看當地生活的旅客。',
    '/tw/jangteo/', content, { lang: 'tw', jsonld: twJangteoLd, ogImage: '/img/jangteo.webp' }));
  TW_EXTRA_URLS.push('/tw/jangteo/');
}

// ---------- 무장애 여행 /accessible/ (KorWithService2) ----------
if (apiAccessible.length) {
  const accSidos = SIDO_ORDER.filter(s => apiAccessible.some(p => p.sido === s));
  const accSidoOpts = accSidos.map(s => `<option value="${s}">${s} (${apiAccessible.filter(p => p.sido === s).length})</option>`).join('');
  const accCats = ['관광지','문화시설','음식점','숙박','레포츠','쇼핑'];
  const accCatOpts = accCats.filter(c => apiAccessible.some(p => p.cat === c)).map(c => `<option value="${c}">${c}</option>`).join('');
  const ACC_FILTERS = ['휠체어','장애인주차','장애인화장실','엘리베이터','유아·수유','시각약자','청각약자'];
  const accContent = `<main><div class="wrap">
<style>
.srchbar{background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 3px 14px rgba(31,41,55,.07);margin:14px 0 6px}
.srchbar .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.srchbar select,.srchbar input{padding:10px 13px;border:1.5px solid #dcefeb;border-radius:12px;font-size:.93rem;font-family:inherit;background:#f4faf8;color:#374151}
.srchbar input#aKw{flex:1;min-width:150px}
.srch-count{margin:16px 0 12px;font-weight:800;color:#0a6c63;font-size:1.02rem}
.page-h1{font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:6px 0}
.page-sub{color:#6b7280;font-size:.95rem;margin-bottom:6px}
.pmore{background:#fff;border:1.5px solid #a9e5dd;color:#0c7d72;border-radius:22px;padding:11px 26px;font-weight:800;font-size:.95rem;cursor:pointer;font-family:inherit;transition:all .15s}
.pmore:hover{border-color:#0f9d8f;transform:translateY(-1px)}
.card .accrow{margin-top:8px;display:flex;flex-wrap:wrap;gap:5px}
.card .accbadge{font-size:.74rem;font-weight:800;color:#0c7d72;background:#e6f6f3;border-radius:20px;padding:3px 9px}
</style>
<h1 class="page-h1">♿ 무장애 여행지</h1>
<p class="page-sub">공공데이터(한국관광공사 무장애여행) 기반 휠체어·유아차·고령자도 편하게 갈 수 있는 전국 관광지·문화시설·맛집·숙소 ${apiAccessible.length.toLocaleString()}곳 — 접근성 편의시설을 갖춘 곳을 지역·유형별로 찾아보세요.</p>
<div class="srchbar"><div class="row">
<select id="aSido"><option value="">전체 지역</option>${accSidoOpts}</select>
<select id="aSigungu"><option value="">전체 시·군·구</option></select>
<select id="aCat"><option value="">전체 유형</option>${accCatOpts}</select>
<select id="aAcc"><option value="">모든 편의시설</option>${ACC_FILTERS.map(x => `<option value="${x}">${x} 있는 곳</option>`).join('')}</select>
<input type="text" id="aKw" placeholder="장소명·주소 검색">
<button id="aReset" class="pmore" style="border-color:#f0e6dc;color:#374151">초기화</button>
</div></div>
<!--SIDOLINKS-->
<div class="srch-count" id="aCount"></div>
<div class="grid" id="aGrid">${ssrCards(apiAccessible, 60, p => ({
  title: p.title, img: p.img, loc: (p.sido || '') + ' ' + (p.sigungu || ''),
  desc: [(Array.isArray(p.acc) && p.acc.length) ? p.cat + ' — ' + p.acc.join(' · ') + ' 있음' : p.cat, p.ov]
    .filter(Boolean).join(' · ')
}))}</div>
<div style="text-align:center;margin:22px 0"><button id="aMore" class="pmore" style="display:none">더 보기</button></div>
<p class="note">데이터 출처: 한국관광공사 무장애여행 서비스(공공데이터포털). 편의시설 정보는 순차적으로 채워지고 있으며, 방문 전 각 시설에 접근성을 꼭 확인하세요. 카드를 누르면 상세정보와 지도·검색 링크가 표시됩니다.</p>
</div></main>
<script>
(function(){
var A=[];var byId={};var st={sido:'',sigungu:'',cat:'',acc:'',kw:''};var shown=60;
var CE={'관광지':'🏞️','문화시설':'🎭','음식점':'🍴','숙박':'🏨','레포츠':'🚵','쇼핑':'🛍️','기타':'📍'};
function esc(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function card(p){var loc=(p.sido||'')+(p.sigungu?' '+p.sigungu:'');var q=encodeURIComponent(p.title);var img=p.img||'/img/hero.webp';var acc=(p.acc&&p.acc.length)?'<div class="accrow">'+p.acc.map(function(a){return '<span class="accbadge">♿ '+esc(a)+'</span>';}).join('')+'</div>':'';return '<a class="card" data-id="'+esc(p.id)+'" style="cursor:pointer" href="https://search.naver.com/search.naver?query='+q+'"><div class="thumb"><img loading="lazy" src="'+esc(img)+'" alt="'+esc(p.title)+'" onerror="this.src=&#39;/img/hero.webp&#39;"><span class="cat">'+(CE[p.cat]||'')+' '+esc(p.cat)+'</span></div><div class="card-body"><h3>'+esc(p.title)+'</h3><div class="loc">'+esc(loc)+'</div>'+acc+'</div></a>';}
function openAcc(p){if(!window.openPlaceModal){window.open('https://search.naver.com/search.naver?query='+encodeURIComponent(p.title),'_blank','noopener');return;}var loc=(p.sido||'')+(p.sigungu?' '+p.sigungu:'');var body=(p.acc&&p.acc.length)?'<div style="font-weight:800;color:#0a6c63;margin:6px 0 8px">♿ 무장애 편의시설</div><div class="accrow">'+p.acc.map(function(a){return '<span class="accbadge">♿ '+esc(a)+'</span>';}).join('')+'</div>':'<div style="color:#6b7280;font-size:.9rem">편의시설 정보는 순차적으로 채워지고 있어요. 방문 전 접근성을 꼭 확인하세요.</div>';window.openPlaceModal({img:p.img,title:p.title,meta:[(CE[p.cat]||'')+' '+p.cat,loc,p.tel].filter(Boolean).join('  ·  '),body:body,naver:'https://search.naver.com/search.naver?query='+encodeURIComponent(p.title),map:'https://map.naver.com/p/search/'+encodeURIComponent(p.title)});}
function filtered(){return A.filter(function(p){if(st.sido&&p.sido!==st.sido)return false;if(st.sigungu&&p.sigungu!==st.sigungu)return false;if(st.cat&&p.cat!==st.cat)return false;if(st.acc&&!(p.acc&&p.acc.indexOf(st.acc)>=0))return false;if(st.kw){var k=st.kw.toLowerCase();if((p.title||'').toLowerCase().indexOf(k)<0&&(p.addr||'').indexOf(st.kw)<0)return false;}return true;});}
function render(){var list=filtered();document.getElementById('aCount').textContent='총 '+list.length.toLocaleString()+'곳';var g=document.getElementById('aGrid');g.innerHTML=list.length?list.slice(0,shown).map(card).join(''):'<p style="grid-column:1/-1;color:#6b7280;padding:24px 0">조건에 맞는 곳이 없어요. 지역·유형·편의시설을 바꿔보세요.</p>';document.getElementById('aMore').style.display=list.length>shown?'inline-block':'none';}
function fillSg(){var set={};A.forEach(function(p){if((!st.sido||p.sido===st.sido)&&p.sigungu)set[p.sigungu]=1;});var arr=Object.keys(set).sort();document.getElementById('aSigungu').innerHTML='<option value="">전체 시·군·구</option>'+arr.map(function(s){return '<option value="'+s+'">'+s+'</option>';}).join('');}
document.getElementById('aSido').addEventListener('change',function(e){st.sido=e.target.value;st.sigungu='';shown=60;fillSg();render();});
document.getElementById('aSigungu').addEventListener('change',function(e){st.sigungu=e.target.value;shown=60;render();});
document.getElementById('aCat').addEventListener('change',function(e){st.cat=e.target.value;shown=60;render();});
document.getElementById('aAcc').addEventListener('change',function(e){st.acc=e.target.value;shown=60;render();});
document.getElementById('aKw').addEventListener('input',function(e){st.kw=e.target.value.trim();shown=60;render();});
document.getElementById('aReset').addEventListener('click',function(){st={sido:'',sigungu:'',cat:'',acc:'',kw:''};shown=60;document.getElementById('aSido').value='';document.getElementById('aCat').value='';document.getElementById('aAcc').value='';document.getElementById('aKw').value='';fillSg();render();});
document.getElementById('aMore').addEventListener('click',function(){shown+=60;render();});
document.getElementById('aGrid').addEventListener('click',function(e){var c=e.target.closest('.card');if(!c||!window.openPlaceModal)return;e.preventDefault();var p=byId[c.getAttribute('data-id')];if(p)openAcc(p);});
document.getElementById('aCount').textContent='불러오는 중…';
fetch('/accessible/data.json').then(function(r){return r.json();}).then(function(data){A=data;byId={};A.forEach(function(p){byId[p.id]=p;});fillSg();render();}).catch(function(){document.getElementById('aCount').textContent='데이터를 불러오지 못했습니다. 새로고침 해주세요.';});
})();
</script>`;
  writePage('accessible', layout('무장애 여행지 — 휠체어·유아차·고령자 접근 가능 관광지 | ' + SITE_NAME, '휠체어·유아차·고령자도 편하게 갈 수 있는 전국 무장애 관광지·문화시설·맛집·숙소를 지역별로. 공공데이터 기반 ' + apiAccessible.length.toLocaleString() + '곳.', '/accessible/', accContent + '<script>window.CJM_BUYBOX=' + JSON.stringify(buyBox('trails')) + ';</script>'));
  fs.writeFileSync(path.join(ROOT, 'accessible', 'data.json'), JSON.stringify(stripOv(apiAccessible)));
}

// ---------- ♿🐶 시·도별 페이지 /accessible/{시도}/ · /pet/{시도}/ ----------
// 왜 만드나: 허브는 9,398곳·1,470곳을 갖고 있는데 화면에는 각 60곳만 나온다.
//   「전남 무장애 여행지」·「강원 애견동반 여행지」는 실제로 따로 검색되는 말이고,
//   이제 개요가 다 채워져 있어(무장애 100% · 반려 72%) 시·도별로 나눌 재료가 생겼다. (오일장에서 통한 패턴)
//
// ⚠️ **정직성이 이 페이지의 조건이다.**
//   무장애 편의시설(휠체어·장애인주차 등) 상세는 9,398곳 «전량 조회를 마쳤는데도» 1,356곳에만 있다.
//   그나마 강원 1,267 · 광주 66에 몰려 있고 나머지 15개 시도는 사실상 0이다 — 우리 누락이 아니라 원본 한계다.
//   그래서 시도마다 «그 지역에 편의시설 정보가 몇 곳 있는지»를 맨 위에 그대로 밝힌다.
//   없는 지역에서 「무장애 정보를 준다」고 말하면 오늘 하루 종일 고친 «말과 목록이 어긋나는» 잘못을 새로 만드는 것이다.
//
// ⚠️ 얇은 페이지도, 무거운 페이지도 만들지 않는다 — **15곳 이상인 시도만**, **한 페이지 100곳까지**.
//   경기 무장애가 1,594곳인데 다 실으면 본문 38만 자가 된다.
// ---------- 🏠 실내 가볼만한 곳 /indoor/ ----------
//
// 왜 만드나 — **제주에서 제목을 잘못 걸고 있던 걸 발견해서다** (2026-09-04 네이버 검색량 실측).
//   제주실내가볼만한곳 **7,470** · 제주실내관광지 5,530 · 제주도실내관광지 4,710
//   vs  제주비올때갈만한곳 **105** · 제주비올때 0        → 사람들은 「비 올 때」가 아니라 «실내»로 찾는다. **70배.**
//   그래서 전국 수요도 다시 쟀더니 —
//     서울 12,220 · 부산 12,180 · 제주 7,470 · 대구 7,220 · 대전 6,710 · 울산 5,250 · 경기 4,870
//     인천 4,260 · 경남 3,160 · 광주 2,460 · 전남 1,820 · 강원 1,550 · 경북 1,330 · 전북 1,250 · 충남 1,120 · 충북 480
//
// ⚠️ **「모름」을 실내로 밀어넣지 않는다** — 제주 페이지에서 지킨 규칙을 전국에도 그대로 쓴다.
//   전국 데이터에는 제주(비짓제주)의 «실내» 플래그 같은 게 **없다.** 그래서 «분류»로 추론하지 않고
//   **이름이 실내를 확정하는 것만** 넣는다(박물관·미술관·과학관·아쿠아리움·온천 …).
//   「문화시설」 1,638곳을 통째로 넣으면 야외공연장·문화원까지 들어가 비 오는 날 헛걸음을 만든다.
//
// ⚠️ 재료가 수요를 다 못 받는다 — **울산(수요 5,250·재료 23곳)·대전(6,710·32곳)·광주(2,460·31곳)는 게이트에 걸린다.**
//   억지로 채우지 않는다. 재료가 늘면 저절로 열린다.
const apiIndoor = (() => {
  // ⚠️ **도서관은 뺐다.** 실내인 건 맞지만 표본을 열어 보니 「고성교육도서관·동내도서관」 같은
  //   동네 시립·교육 도서관 173곳이었다 — 「가볼만한 곳」이 아니다. 실내라고 다 갈 곳은 아니다.
  const HARD = /(박물관|미술관|전시관|과학관|아쿠아리움|수족관|기념관|문학관|역사관|체험관|영화관|아트센터|갤러리|공연장|아트홀|천문대|온천|스파|찜질방|테마파크)/;
  const KIND = [[/아쿠아리움|수족관/, '🐠 아쿠아리움'], [/온천|스파|찜질방/, '♨️ 온천·스파'],
  [/박물관/, '🏛 박물관'], [/미술관|갤러리/, '🖼 미술관'], [/과학관|천문대/, '🔭 과학관'],
  [/공연장|아트센터|아트홀|영화관/, '🎭 공연장'],
  [/테마파크/, '🎡 테마파크'], [/체험관/, '🧪 체험관'], [/전시관|기념관|문학관|역사관/, '🗂 전시관']];
  const seen = new Map();
  const push = (o, tf) => {
    const title = String(o[tf] || '').trim();
    if (!title || !HARD.test(title)) return;
    if (!(+o.x) || !(+o.y) || !o.sido) return;
    const k = title.replace(/\s/g, '') + '|' + o.sido;
    const kind = (KIND.find(([re]) => re.test(title)) || [, '🏠 실내'])[1];
    const prev = seen.get(k);
    const row = {
      title, kind, sido: o.sido, sigungu: o.sigungu || '', addr: String(o.addr || ''),
      cat: o.cat || '문화시설', img: String(o.img || '').replace(/^http:/, 'https:'),
      ov: String(o.ov || o.intro || ''), tel: o.tel || '', acc: Array.isArray(o.acc) ? o.acc : null,
      x: o.x, y: o.y
    };
    // 같은 곳이 여러 소스에 있으면 «더 많이 아는 쪽»을 남긴다(사진·설명·편의시설).
    if (!prev) { seen.set(k, row); return; }
    if (!prev.img && row.img) prev.img = row.img;
    if (row.ov.length > prev.ov.length) prev.ov = row.ov;
    if (!prev.acc && row.acc) prev.acc = row.acc;
    if (!prev.tel && row.tel) prev.tel = row.tel;
  };
  apiAccessible.forEach(o => push(o, 'title'));
  for (const [f, tf] of [['data/spots_ko.json', 'title'], ['data/trrsrt.json', 'name'], ['data/onsen.json', 'title']]) {
    try { JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')).forEach(o => push(o, tf)); } catch (e) { }
  }
  return [...seen.values()];
})();

const INDOOR_URLS = [];
if (apiIndoor.length) {
  const kc = {}; apiIndoor.forEach(o => kc[o.kind] = (kc[o.kind] || 0) + 1);
  const kinds = Object.entries(kc).sort((a, b) => b[1] - a[1]);
  // 2026-11-20 AI 노출 실행: «한 줄 답 + 고르기 도구 + 지역×종류 표 + FAQ» (indoor-guide.js)
  const IG = require('./indoor-guide.js').build({ apiIndoor, esc, fs, path, ROOT });
  const content = `<main><div class="wrap">
<h1 class="page-h1">🏠 추운 날·비 오는 날 실내 가볼만한 곳</h1>
${IG.html}
<p class="page-sub">비가 오는 날, 바람이 센 날, 한여름 한낮 — <b>밖이 어려운 날</b>에 갈 수 있는 전국 실내 관광지 ${apiIndoor.length.toLocaleString()}곳입니다.
「문화시설」로 뭉뚱그리지 않고 <b>실내인 것이 이름으로 확실한 곳만</b> 골랐습니다. 비 오는 날 헛걸음이 제일 아깝기 때문입니다.</p>
<p style="color:#6b7280;font-size:.95rem;line-height:1.8">${kinds.map(([k, n]) => `${esc(k)} <b>${n}</b>`).join(' · ')}</p>
<!--SIDOLINKS-->
<p style="margin:4px 0 14px"><a href="/jeju/rainy/" style="color:#0a6c63;font-weight:800">🍊 제주는 따로 있습니다 — 제주 실내 가볼만한 곳 288곳 →</a>
<span style="color:#9aa3af;font-size:.9rem">(제주관광공사가 «실내»로 분류한 곳이라 이 목록보다 훨씬 넓습니다)</span></p>
<h2 class="sec">전국에서 골라 본 곳</h2>
<div class="grid">${ssrCards(apiIndoor.filter(p => p.img).slice(0, 60), 60, p => ({
    title: p.title, img: p.img, loc: (p.sido || '') + ' ' + (p.sigungu || ''),
    desc: [p.kind, p.ov].filter(Boolean).join(' · ')
  }))}</div>
<p class="note">데이터 출처: 한국관광공사(무장애여행·관광지·관광단지·온천). <b>「실내」는 저희가 이름으로 판정한 것</b>이고 원본에 실내 여부 항목이 있는 것은 아닙니다 — 일부만 실내인 곳도 있으니 운영 시간·휴관일과 함께 방문 전 확인하세요.
동네 시립·교육 도서관은 실내지만 「가볼만한 곳」이 아니라 뺐습니다.</p>
${IG.faqHtml}
</div></main>`;
  writePage('indoor', layout(
    `${IG.title} | ${SITE_NAME}`,
    IG.desc,
    '/indoor/', content, { jsonld: IG.faqLd }));
  INDOOR_URLS.push('/indoor/');
}

const SIDO_HUB_URLS = [];
{
  const SLUG = { 서울: 'seoul', 부산: 'busan', 대구: 'daegu', 인천: 'incheon', 광주: 'gwangju', 대전: 'daejeon', 울산: 'ulsan', 세종: 'sejong', 경기: 'gyeonggi', 강원: 'gangwon', 충북: 'chungbuk', 충남: 'chungnam', 전북: 'jeonbuk', 전남: 'jeonnam', 경북: 'gyeongbuk', 경남: 'gyeongnam', 제주: 'jeju' };
  const MIN = 15, CAP = 100;
  const CATE = { '관광지': '🏞️', '문화시설': '🎭', '음식점': '🍴', '숙박': '🏨', '레포츠': '🚵', '쇼핑': '🛍️', '축제·행사': '🎪', '기타': '📍' };

  const HUBS = [
    {
      base: 'accessible', emoji: '♿', name: '무장애 여행지', data: apiAccessible, hub: '/accessible/',
      // 그 시도에서 «검증된 편의시설 정보»가 있는 곳 수
      keyed: a => a.filter(p => Array.isArray(p.acc) && p.acc.length).length,
      badges: p => (Array.isArray(p.acc) && p.acc.length)
        ? `<div style="margin:6px 0 2px">${p.acc.map(x => `<span style="background:#e2f5f2;color:#0a6c63;font-size:.8rem;font-weight:800;border-radius:999px;padding:3px 9px;margin:0 5px 4px 0;display:inline-block">♿ ${esc(x)}</span>`).join('')}</div>` : '',
      // ⚠️ 「1,302곳 중 12곳」처럼 비율이 낮을 때 숫자만 적으면 «나머지 1,290곳은 접근이 안 된다»로 읽힌다.
      //   실제로는 «원본에 정보가 없다»는 뜻이므로, 10% 미만이면 그 말을 리드문에 붙인다.
      lead: (s, n, k) => k
        ? `${s}에서 한국관광공사 무장애여행 정보에 등재된 <b>${n.toLocaleString()}곳</b>입니다. 그중 <b>${k.toLocaleString()}곳</b>은 휠체어·장애인주차·장애인화장실 같은 <b>편의시설이 확인</b>돼 있습니다.`
          + (k / n < 0.1 ? ` 나머지는 <b>편의시설 정보가 공공데이터에 없는 것</b>이지, 접근이 불가능하다는 뜻이 아닙니다 — 방문 전 각 시설에 직접 확인하세요.` : '')
        : `${s}에서 한국관광공사 무장애여행 정보에 등재된 <b>${n.toLocaleString()}곳</b>입니다. <b>다만 ${s}은(는) 편의시설 상세가 공공데이터에 아직 0곳입니다</b> — 아래 목록은 «무장애 관광 대상으로 수집된 곳»이라는 뜻이지, 휠체어 접근이 확인됐다는 뜻은 아닙니다.`,
      note: '데이터 출처: 한국관광공사 무장애여행 서비스(공공데이터포털). 편의시설 상세는 전국 9,398곳 중 1,356곳에만 있으며, 저희가 채우지 못한 것이 아니라 원본에 없는 것입니다. <b>방문 전 각 시설에 접근성을 반드시 확인하세요.</b>'
    },
    {
      base: 'pet', emoji: '🐶', name: '반려견 동반 여행지', data: apiPets, hub: '/pet/',
      keyed: a => a.filter(p => p.psbl || p.type || p.need || p.note).length,
      badges: p => {
        const b = [p.psbl, p.type].filter(Boolean).join(' · ');
        const i = [p.need, p.note].filter(Boolean).join(' / ');
        return (b ? `<div style="color:#8a5a2b;font-weight:700;font-size:.9rem;margin:6px 0 2px">🐾 ${esc(b)}</div>` : '')
          + (i ? `<div style="color:#6b7280;font-size:.9rem;margin-bottom:2px">ⓘ ${esc(i)}</div>` : '');
      },
      lead: (s, n, k) => `${s}에서 반려동물과 함께 갈 수 있는 곳 <b>${n.toLocaleString()}곳</b>입니다. 그중 <b>${k.toLocaleString()}곳</b>은 <b>동반 가능 견종·동반 구역·주의사항</b>이 공공데이터에 적혀 있어 함께 실었습니다.`,
      note: '데이터 출처: 한국관광공사 반려동물 동반여행 서비스(공공데이터포털). 동반 조건은 시설 사정으로 바뀔 수 있으니 방문 전 각 장소에 꼭 확인하세요.'
    },
    {
      // 🏠 실내 — 제목은 «실내 가볼만한 곳». 「비 올 때」가 아니다(검색량 70배 차이, 위 주석 참고).
      // ⚠️ 게이트를 40곳으로 올렸다. 15곳짜리 실내 페이지는 「가볼만한 곳」이라 부르기 민망하고,
      //    애드센스 심사 중에 얇은 페이지를 늘리는 건 손해다.
      base: 'indoor', emoji: '🏠', name: '실내 가볼만한 곳', data: apiIndoor, hub: '/indoor/', min: 40, skipSido: ['제주'],
      keyed: a => a.filter(p => p.img).length,
      badges: p => `<div style="margin:6px 0 2px"><span style="background:#eef2ff;color:#3730a3;font-size:.8rem;font-weight:800;border-radius:999px;padding:3px 9px;display:inline-block">${esc(p.kind)}</span>`
        + ((Array.isArray(p.acc) && p.acc.length) ? `<span style="background:#e2f5f2;color:#0a6c63;font-size:.8rem;font-weight:800;border-radius:999px;padding:3px 9px;margin-left:5px;display:inline-block">♿ ${esc(p.acc[0])}</span>` : '') + '</div>',
      lead: (s, n, k) => `${s}에서 <b>비가 와도 갈 수 있는 실내 관광지 ${n.toLocaleString()}곳</b>입니다. 그중 <b>${k.toLocaleString()}곳</b>은 사진이 있습니다.<br>
「문화시설」을 통째로 넣지 않았습니다 — <b>이름으로 실내가 확실한 곳만</b> 골랐습니다(박물관·미술관·과학관·아쿠아리움·온천·전시관 등). 비 오는 날 헛걸음이 제일 아깝기 때문입니다.`,
      title: (s, a) => `${s} 실내 가볼만한 곳 ${a.length.toLocaleString()}곳 — 비 올 때 갈 실내 관광지 | ${SITE_NAME}`,
      desc: (s, a, tc) => `${s} 실내 가볼만한 곳 ${a.length.toLocaleString()}곳. 비 오는 날에도 갈 수 있는 박물관·미술관·과학관·아쿠아리움·온천을 모았습니다. 공공데이터 기반이며 운영 시간과 휴관일은 방문 전 확인하세요.`,
      faq: ({ sido, all, keyed, topSg }) => [
        [`${sido}에 비 올 때 갈 만한 실내 관광지가 몇 곳 있나요?`,
          `이름으로 실내가 확실한 곳만 세어 ${all.length.toLocaleString()}곳입니다. 종류별로는 ${(() => { const c = {}; all.forEach(o => c[o.kind] = (c[o.kind] || 0) + 1); return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k.replace(/^\S+\s/, '')} ${n}곳`).join(' · '); })()} 입니다.`],
        [`${sido} 어디에 몰려 있나요?`,
          topSg.length ? `${topSg.slice(0, 5).map(([c, n]) => `${c} ${n}곳`).join(' · ')} 순입니다.` : '시·군 정보가 등록돼 있지 않습니다.'],
        ['여기 없는 실내 장소도 있지 않나요?',
          '있습니다. 공공데이터에는 「실내인지」를 알려주는 항목이 없어서, 저희는 이름으로 실내가 확실한 곳만 넣었습니다. 실내지만 이름으로 알 수 없는 곳은 빠져 있습니다 — 없는 것을 있다고 하는 것보다 낫다고 봤습니다.'],
        ['비가 오면 그냥 가도 되나요?',
          '휴관일과 운영 시간을 먼저 확인하세요. 박물관·미술관은 월요일 휴관이 많고, 온천·체험관은 예약제인 곳이 있습니다. 카드의 지도·검색 링크로 바로 확인하실 수 있습니다.']
      ],
      note: '데이터 출처: 한국관광공사(무장애여행·관광지·관광단지·온천 정보, 공공데이터포털). <b>「실내」는 저희가 이름으로 판정한 것</b>이고 원본에 실내 여부 항목이 있는 것은 아닙니다 — 일부만 실내인 곳도 있습니다. 동네 시립·교육 도서관은 실내지만 「가볼만한 곳」이 아니라 뺐습니다. 운영 시간·휴관일은 방문 전 확인하세요.'
    }
  ];

  for (const H of HUBS) {
    if (!H.data || !H.data.length) continue;
    const bySido = {};
    // ⚠️ 같은 말을 노리는 페이지를 두 장 만들지 않는다 — 제주는 /jeju/rainy/ 가 288곳으로 훨씬 낫다(여기 재료는 43곳).
    H.data.forEach(p => { if (p.sido && SLUG[p.sido] && !(H.skipSido || []).includes(p.sido)) (bySido[p.sido] = bySido[p.sido] || []).push(p); });
    const big = Object.entries(bySido).filter(([, a]) => a.length >= (H.min || MIN)).sort((a, b) => b[1].length - a[1].length);
    const made = [];

    const linkRow = cur => `<div style="display:flex;flex-wrap:wrap;gap:8px;margin:14px 0">${big.filter(([s]) => s !== cur).map(([s, a]) =>
      `<a href="/${H.base}/${SLUG[s]}/" style="background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;font-size:.9rem;padding:8px 14px;border-radius:999px">${s} ${a.length.toLocaleString()}</a>`).join('')}</div>`;

    big.forEach(([sido, all]) => {
      const keyed = H.keyed(all);
      // 무엇을 먼저 보여줄까 — ①조건·편의시설이 있는 것 ②사진 ③설명이 긴 것. 그 다음 이름순.
      const score = p => (H.base === 'accessible'
        ? ((Array.isArray(p.acc) && p.acc.length) ? 4 : 0)
        : ((p.psbl || p.type || p.need || p.note) ? 4 : 0))
        + (p.img ? 2 : 0) + (p.ov ? 1 : 0);
      const list = all.slice().sort((a, b) => score(b) - score(a)
        || String(a.sigungu || '').localeCompare(String(b.sigungu || ''))
        || String(a.title).localeCompare(String(b.title))).slice(0, CAP);

      const sgCnt = {}; all.forEach(p => { if (p.sigungu) sgCnt[p.sigungu] = (sgCnt[p.sigungu] || 0) + 1; });
      const catCnt = {}; all.forEach(p => { if (p.cat) catCnt[p.cat] = (catCnt[p.cat] || 0) + 1; });
      const topSg = Object.entries(sgCnt).sort((a, b) => b[1] - a[1]);
      const topCat = Object.entries(catCnt).sort((a, b) => b[1] - a[1]);

      const cardOf = p => `<div style="background:#fff;border-radius:14px;padding:15px 17px;box-shadow:0 2px 10px rgba(31,41,55,.06);margin:0 0 13px">
<h3 style="font-size:1.04rem;font-weight:800;margin:0 0 3px">${esc(p.title)} <span style="color:#6b7280;font-size:.85rem;font-weight:700">${CATE[p.cat] || '📍'} ${esc(p.cat || '')}</span></h3>
<div style="color:#6b7280;font-size:.89rem;margin-bottom:5px">📍 ${esc(sido)}${p.sigungu ? ' ' + esc(p.sigungu) : ''}${p.addr ? ' · ' + esc(String(p.addr).slice(0, 44)) : ''}</div>
${H.badges(p)}
${p.ov ? `<p style="margin:5px 0 8px;color:#374151;font-size:.94rem;line-height:1.72">${esc(String(p.ov).slice(0, 200))}</p>` : ''}
<div><a href="https://map.naver.com/p/search/${encodeURIComponent(p.title)}" target="_blank" rel="noopener" style="color:#0c7d72;font-weight:700;font-size:.87rem;margin-right:10px">🗺️ 지도</a><a href="https://search.naver.com/search.naver?query=${encodeURIComponent(p.title)}" target="_blank" rel="noopener" style="color:#0c7d72;font-weight:700;font-size:.87rem">🔎 검색</a></div>
</div>`;

      const faq = H.faq ? H.faq({ sido, all, keyed, topCat, topSg }) : H.base === 'accessible' ? [
        [`${sido}에 무장애 여행지가 몇 곳 있나요?`,
          `한국관광공사 무장애여행 정보 기준 ${all.length.toLocaleString()}곳입니다. 유형별로는 ${topCat.slice(0, 4).map(([c, n]) => `${c} ${n}곳`).join(' · ')} 입니다.`],
        [`${sido}에서 휠체어로 갈 수 있는 곳은 어떻게 확인하나요?`,
          keyed ? `${sido}은 ${keyed.toLocaleString()}곳에 휠체어·장애인주차·장애인화장실 등 편의시설 정보가 등록돼 있습니다. 아래 목록에서 ♿ 배지가 붙은 곳이 그 곳들이고, 배지가 없는 곳은 «정보가 없는 것»이지 «없는 것»이 아닙니다.`
            : `${sido}은 편의시설 상세가 공공데이터에 아직 등록돼 있지 않습니다(전국 9,398곳 중 1,356곳만 있습니다). 아래 목록은 무장애 관광 대상으로 수집된 곳이라는 뜻이며, 실제 접근성은 방문 전 각 시설에 확인하셔야 합니다.`],
        ['정보가 틀렸거나 빠진 곳이 있으면 어떻게 하나요?',
          '저희는 공공데이터를 그대로 싣고, 없는 정보는 지어내지 않습니다. 잘못된 내용을 발견하시면 문의로 알려주시면 확인 후 정정합니다.']
      ] : [
        [`${sido}에 반려견과 갈 수 있는 곳이 몇 곳인가요?`,
          `한국관광공사 반려동물 동반여행 정보 기준 ${all.length.toLocaleString()}곳입니다. 유형별로는 ${topCat.slice(0, 4).map(([c, n]) => `${c} ${n}곳`).join(' · ')} 입니다.`],
        [`${sido} 어디에 많이 몰려 있나요?`,
          topSg.length ? `${topSg.slice(0, 5).map(([c, n]) => `${c} ${n}곳`).join(' · ')} 순입니다.` : '시·군 정보가 등록돼 있지 않습니다.'],
        ['모든 견종이 다 들어갈 수 있나요?',
          '장소마다 다릅니다. 「전 견종 동반 가능」인 곳도 있고 무게·크기 제한이나 실외만 가능한 곳도 있습니다. 각 카드의 🐾 표시가 공공데이터에 등록된 동반 조건이며, 맹견은 별도 제한이 있는 경우가 많으니 방문 전 확인하세요.']
      ];

      const shown = list.length < all.length
        ? `<p style="color:#6b7280;font-size:.93rem">아래에는 <b>${list.length}곳</b>을 실었습니다(조건·사진·설명이 있는 곳 우선). 나머지 ${(all.length - list.length).toLocaleString()}곳은 <a href="${H.hub}" style="color:#0a6c63;font-weight:700">${H.name} 전체 검색</a>에서 지역·유형으로 찾아보세요.</p>`
        : '';

      const content = `<main><div class="wrap">
<h1 style="font-size:1.5rem;font-weight:900;margin:8px 0 6px">${H.emoji} ${sido} ${H.name} ${all.length.toLocaleString()}곳</h1>
<p style="color:#374151;font-size:1rem;line-height:1.8">${H.lead(sido, all.length, keyed)}</p>
${topSg.length ? `<p style="color:#6b7280;font-size:.95rem">시·군·구 분포: ${topSg.slice(0, 12).map(([c, n]) => `${esc(c)} ${n}`).join(' · ')}${topSg.length > 12 ? ` 외 ${topSg.length - 12}곳` : ''}</p>` : ''}
<p style="color:#6b7280;font-size:.95rem">유형: ${topCat.map(([c, n]) => `${CATE[c] || '📍'} <b>${esc(c)}</b> ${n}`).join(' · ')}</p>
${shown}

<h2 class="sec">${sido}의 ${H.name}</h2>
${list.map(cardOf).join('')}

<h2 class="sec">다른 지역</h2>
${linkRow(sido)}

<h2 class="sec">자주 묻는 것</h2>
${faq.map(([q, a]) => `<p style="line-height:1.8"><b>${esc(q)}</b><br>${esc(a)}</p>`).join('')}

<p class="note" style="margin-top:18px">${H.note}</p>
</div></main>`;

      const ld = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })}</script>`;
      const title = H.title ? H.title(sido, all) : `${sido} ${H.name} ${all.length.toLocaleString()}곳 — 지역별 총정리 | ${SITE_NAME}`;
      const desc = H.desc ? H.desc(sido, all, topCat) : H.base === 'accessible'
        ? `${sido} 무장애 여행지 ${all.length.toLocaleString()}곳. ${keyed ? `편의시설 확인 ${keyed.toLocaleString()}곳. ` : ''}${topCat.slice(0, 3).map(([c, n]) => `${c} ${n}곳`).join(' · ')}. 공공데이터(한국관광공사) 기반 목록이며, 방문 전 시설별 세부 정보를 다시 확인하세요.`
        : `${sido} 반려견 동반 여행지 ${all.length.toLocaleString()}곳. 동반 조건·주의사항 ${keyed.toLocaleString()}곳 수록. ${topCat.slice(0, 3).map(([c, n]) => `${c} ${n}곳`).join(' · ')}. 공공데이터(한국관광공사) 기반 목록이며, 방문 전 동반 조건을 다시 확인하세요.`;
      writePage(H.base + '/' + SLUG[sido], layout(title, desc, `/${H.base}/${SLUG[sido]}/`, content, { jsonld: ld }));
      SIDO_HUB_URLS.push(`/${H.base}/${SLUG[sido]}/`);
      made.push(SLUG[sido]);
    });

    // ⚠️ 빌드는 페이지를 «쓰기»만 하고 지우지 않는다 — 기준이 바뀌면 유령 폴더가 남는다(오일장에서 겪었다).
    const keep = new Set(made);
    let gone = 0;
    for (const e of fs.readdirSync(path.join(ROOT, H.base), { withFileTypes: true })) {
      if (!e.isDirectory() || keep.has(e.name)) continue;
      fs.rmSync(path.join(ROOT, H.base, e.name), { recursive: true, force: true });
      console.log('  🗑 유령 페이지 삭제 /' + H.base + '/' + e.name + '/');
      gone++;
    }
    // 허브에서 시·도 페이지로 가는 길을 낸다 — 사이트맵에만 있고 링크가 없으면 «고아 페이지»다.
    // 허브 HTML은 이 블록보다 먼저 쓰였으므로, 심어둔 자리표시자를 지금 바꿔 넣는다.
    {
      const f = path.join(ROOT, H.base, 'index.html');
      const row = big.length
        ? `<div style="margin:4px 0 10px"><div style="color:#6b7280;font-size:.92rem;margin-bottom:7px">지역별로 자세히 보기</div><div style="display:flex;flex-wrap:wrap;gap:8px">${big.map(([s, a]) =>
            `<a href="/${H.base}/${SLUG[s]}/" style="background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;font-size:.9rem;padding:8px 14px;border-radius:999px">${s} ${a.length.toLocaleString()}</a>`).join('')}</div></div>`
        : '';
      try { fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('<!--SIDOLINKS-->', row)); }
      catch (e) { console.log('  ⚠ ' + H.base + ' 허브 지역링크 삽입 실패 — ' + e.message); }
    }
    console.log(`✓ /${H.base}/{시도}/ — ${made.length}페이지 (${H.min || MIN}곳 이상인 시도만 · 한 페이지 최대 ${CAP}곳)` + (gone ? ` · 정리 ${gone}개` : ''));
  }
  // 데이터가 비어 위에서 건너뛴 경우 자리표시자가 화면에 남는다 — 반드시 지운다.
  for (const H of HUBS) {
    const f = path.join(ROOT, H.base, 'index.html');
    try { const s = fs.readFileSync(f, 'utf8'); if (s.includes('<!--SIDOLINKS-->')) fs.writeFileSync(f, s.replace('<!--SIDOLINKS-->', '')); } catch (e) {}
  }
}

// ---------- 걷기길 노선별 페이지 (/trails/{slug}/) ----------
let trailRoutes = [];
try { trailRoutes = require('./data/trail_routes.json'); } catch (e) {}
const ROUTE_SLUG = { '해파랑길': 'haeparang', '남파랑길': 'namparang', '서해랑길': 'seohaerang', 'DMZ 평화의 길': 'dmz', 'DMZ': 'dmz' };
const ROUTE_META = {
  '해파랑길': { emoji: '🌅', color: '#e0502f', bg: '#fff6f3', bd: '#ffd9cf', tag: '동해안' },
  '남파랑길': { emoji: '🌊', color: '#0c6d9c', bg: '#f2f9fc', bd: '#cfe7f2', tag: '남해안' },
  '서해랑길': { emoji: '🌇', color: '#b45309', bg: '#fdf7ee', bd: '#f0dcc0', tag: '서해안' },
  'DMZ': { emoji: '🕊️', color: '#0a6c63', bg: '#f2faf8', bd: '#cfe9e3', tag: '접경지역' }
};
// 코스명에서 번호 추출 → 정렬용 (해파랑길 29코스 → 29)
function crsNo(n) {
  const m = String(n || '').match(/(\d+)\s*코스/);
  return m ? +m[1] : 999;
}
function levelChip(lv) {
  const c = { '쉬움': '#15803d', '보통': '#0d9488', '어려움': '#b45309', '매우 어려움': '#b91c1c' }[lv] || '#374151';
  return `<span class="chip" style="color:${c}">🥾 ${esc(lv || '-')}</span>`;
}
function hrs(m) { if (!m) return ''; const h = m / 60; return h >= 1 ? ('약 ' + (h % 1 === 0 ? h : h.toFixed(1)) + '시간') : (m + '분'); }
const TRAIL_URLS = [];


// ---------- 시도별 인기 여행지 랭킹 (/trend/{slug}/) ----------
let rlte = { bySido: {} };
try { rlte = require('./data/rlte.json'); } catch (e) {}
const SIDO_SLUG = {};
const SIDO_FULL = { 서울: '서울특별시', 부산: '부산광역시', 대구: '대구광역시', 인천: '인천광역시', 광주: '광주광역시', 대전: '대전광역시', 울산: '울산광역시', 세종: '세종특별자치시', 경기: '경기도', 충북: '충청북도', 충남: '충청남도', 전남: '전라남도', 경북: '경상북도', 경남: '경상남도', 제주: '제주특별자치도', 강원: '강원특별자치도', 전북: '전북특별자치도' };
Object.keys(visitors.bySido || {}).forEach(nm => { SIDO_SLUG[nm] = romanizeRegion(nm).toLowerCase().replace(/[^a-z]/g, ''); });
const SIDO_URLS = [];

// 그 지역 축제 카드(공공데이터 apiFests 기준, 진행중·예정만)
function sidoFestCard(f) {
  const img = f.img ? String(f.img).replace(/^http:/, 'https:') : '/img/cat2-culture-a.webp';
  const fy = y => y ? y.slice(0, 4) + '.' + (+y.slice(4, 6)) + '.' + (+y.slice(6, 8)) : '';
  const pg2 = f.id ? FEST_PAGE_BY_ID.get(String(f.id)) : null;
  const dSlug2 = pg2 ? ` data-slug="${escA(pg2.slug)}"` : '';
  return `<div class="card" data-name="${escA(f.title)}" data-start="${f.start}" data-end="${f.end}" data-region="${escA(f.sido || '')}" data-city="${escA(f.sigungu || '')}" data-place="${escA(f.addr || '')}" data-img="${escA(img)}"${f.ov ? ` data-ov="${escA(f.ov)}"` : ''}${f.hp ? ` data-hp="${escA(f.hp)}"` : ''}${dSlug2}>
  <div class="thumb"><img src="${esc(img)}" alt="${esc(f.title)}" loading="lazy" onerror="this.src='/img/cat2-culture-a.webp'"><span class="dday"></span></div>
  <div class="card-body"><h3>${esc(f.title)}</h3>
  <p class="date">📅 ${fy(f.start)} ~ ${fy(f.end)}</p>
  <p class="loc">📍 ${esc((f.sido || '') + ' ' + (f.sigungu || ''))}</p></div>
</div>`;
}
function spotChips(list, emoji, href) {
  if (!list.length) return '';
  return `<div class="spotchips">` + list.slice(0, 8).map(p =>
    `<a href="${href}" class="spotchip">${emoji} ${esc(p.title)}<span>${esc(p.sigungu || '')}</span></a>`).join('') + `</div>`;
}

// ---------- 전국 걷기길: 브랜드별 / 지역별 (/trails/{brand}/, /trails/area/{sido}/) ----------
let stret = [];
try { stret = require('./data/stret.json'); } catch (e) {}
let WG = { brands: [], rest: [], korea: [] };
try { if (stret.length) WG = require('./walkgroups').group(stret); } catch (e) { console.error('walkgroups 실패:', e.message); }
const WALK_URLS = [];

// 길 카드 한 장 (아코디언)
function walkCard(t, i) {
  const spots = (t.spots || []).slice(0, 24);
  return `<details class="crs">
<summary>
  <span class="crs-no">${i + 1}</span>
  <span class="crs-nm">${esc(t.name)}</span>
  <span class="crs-meta">${t.kmOk ? t.km + 'km' : ''}${t.time ? (t.kmOk ? ' · ' : '') + esc(t.time) : ''}</span>
</summary>
<div class="crs-body">
  <div class="meta">${t.sido ? `<span class="chip">📍 ${esc(t.sido)}${t.sigungu ? ' ' + esc(t.sigungu) : ''}</span>` : ''}${t.kmOk ? `<span class="chip">📏 ${t.km}km</span>` : ''}${t.time ? `<span class="chip">⏱ ${esc(t.time)}</span>` : ''}</div>
  ${t.intro ? prose(t.intro) : ''}
  ${(t.begin || t.end) ? `<p class="crs-se"><b>시작</b> ${esc(t.begin || '-')} &nbsp;→&nbsp; <b>도착</b> ${esc(t.end || '-')}${t.addr ? `<br><span class="ad">${esc(t.addr)}</span>` : ''}</p>` : ''}
  ${spots.length ? `<p class="crs-tour"><b>지나는 곳</b><br>${spots.map(s => esc(s)).join(' › ')}</p>` : ''}
  <p class="crs-links"><a href="https://search.naver.com/search.naver?query=${encodeURIComponent(t.name)}" target="_blank" rel="noopener">🔎 검색</a>
  <a href="https://map.naver.com/p/search/${encodeURIComponent(t.begin || t.name)}" target="_blank" rel="noopener">🗺️ 시작점 지도</a>
  ${t.sido ? `<a href="/search/?sido=${encodeURIComponent(t.sido)}">🎪 이 지역 축제</a>` : ''}</p>
  ${(t.org || t.tel) ? `<p class="crs-org">${esc(t.org || '')}${t.tel ? ' · ' + esc(t.tel) : ''}${t.updated ? ' · 기준 ' + esc(t.updated) : ''}</p>` : ''}
</div>
</details>`;
}
const WALK_CSS = `<style>
.crs{background:#fff;border:1px solid #e9f2ef;border-radius:12px;margin:7px 0;overflow:hidden}
.crs[open]{border-color:#a9e5dd;box-shadow:0 3px 12px rgba(31,41,55,.07)}
.crs summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:11px;padding:13px 16px}
.crs summary::-webkit-details-marker{display:none}
.crs summary:hover{background:#f4faf8}
.crs-no{flex:none;width:30px;height:30px;border-radius:50%;background:#effaf8;color:#0a6c63;font-weight:900;font-size:.85rem;display:flex;align-items:center;justify-content:center;border:1px solid #dcefeb}
.crs-nm{flex:1;font-weight:800;font-size:.98rem;color:#1f2937;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.crs-meta{flex:none;font-size:.83rem;color:#9aa3af;font-weight:700}
.crs-body{padding:2px 16px 16px;border-top:1px solid #f1f6f4}
.crs-body p{font-size:.92rem;color:#4b5563;line-height:1.75;margin:9px 0}
.crs-body .meta{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px}
.crs-body .chip{font-size:.78rem;font-weight:700;color:#374151;background:#f4faf8;border:1px solid #dcefeb;border-radius:20px;padding:3px 10px}
.crs-se{background:#f4faf8;border-radius:10px;padding:11px 13px}
.crs-se .ad{color:#9aa3af;font-size:.85rem}
.crs-tour{background:#f9fafb;border-radius:10px;padding:11px 13px;font-size:.88rem;line-height:1.8}
.crs-org{color:#9ca3af;font-size:.8rem}
.crs-links{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px!important}
.crs-links a{font-size:.85rem;font-weight:700;color:#0a6c63;border:1.5px dashed #dcefeb;border-radius:9px;padding:7px 13px}
.crs-links a:hover{background:#f4faf8}
@media(max-width:600px){.crs summary{padding:11px 12px;gap:9px}.crs-meta{display:none}}
</style>`;

// 브랜드/지역 공통 페이지 생성기
function writeWalkPage(o) {
  const km = Math.round(o.items.reduce((a, t) => a + (t.kmOk ? t.km : 0), 0));
  const sidos = [...new Set(o.items.map(t => t.sido).filter(Boolean))];
  const gus = [...new Set(o.items.map(t => t.sigungu).filter(Boolean))];
  const sorted = [...o.items].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ko'));
  const content = `<main><div class="wrap">
${WALK_CSS}
<p class="crumb"><a href="/trails/">🥾 걷기 여행</a> › ${esc(o.title)}</p>
<h1 style="font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:6px 0 4px">${o.emoji} ${esc(o.title)}</h1>
<p class="note" style="margin-top:0">${o.lead}</p>
<div class="rt-stats" style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px">
<span>코스 <b>${o.items.length}개</b></span>${km ? `<span>총 거리 <b>${km.toLocaleString()}km</b></span>` : ''}${sidos.length > 1 ? `<span>지역 <b>${sidos.length}개 시·도</b></span>` : (gus.length ? `<span>지역 <b>${gus.length}개 시·군·구</b></span>` : '')}
</div>
<h2 class="sec">코스 안내 <span style="font-size:.9rem;font-weight:600;color:#9aa3af">${o.items.length}개 · 눌러서 펼치기</span></h2>
<p class="note" style="margin-top:-4px">각 코스를 누르면 소개와 거리·소요 시간, 시작·도착 지점, 지나는 곳이 나옵니다.</p>
${sorted.map(walkCard).join('\n')}
${nearAiBox(o.title, {
    place: `${o.title} — 코스 ${o.items.length}개${km ? ` · 총 거리 ${km.toLocaleString()}km` : ''}${sidos.length ? ` · ${sidos.join('·')}` : ''}`,
    near: {
      코스: sorted.slice(0, 40).map(t => `${t.name}${t.kmOk && t.km ? ` ${t.km}km` : ''}${t.min ? ` 약 ${Math.round(t.min / 60 * 10) / 10}시간` : ''}${t.level ? ` 난이도 ${t.level}` : ''}${t.sigungu ? ` ${t.sido || ''} ${t.sigungu}` : ''}`)
    }
  }, ['처음이면 어느 코스부터 걷는 게 좋을까요?', '3시간 안에 끝나는 코스는?', '난이도 낮은 코스만 알려주세요', '가장 짧은 코스가 어디인가요?'])}

${buyBox('trails')}
${o.nav}
<p class="note" style="margin-top:18px">데이터 출처: 행정안전부 <b>전국길관광정보 표준데이터</b>(공공데이터포털) — 각 지자체·관리기관이 등록한 정보입니다. 코스 통제·우회는 방문 전 관리기관에 확인하세요.</p>
</div></main>`;
  const ld = `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'ItemList', name: o.title,
    numberOfItems: sorted.length,
    itemListElement: sorted.slice(0, 50).map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name }))
  })}</script>`;
  writePage(o.path, layout(o.title2, o.desc, '/' + o.path + '/', content, { jsonld: ld }));
  WALK_URLS.push('/' + o.path + '/');
}

// 내비게이션 조각
function walkNav(curBrand, curSido) {
  const bs = WG.brands.map(b => b.slug === curBrand
    ? `<span class="on">${b.emoji} ${esc(b.label)}</span>`
    : `<a href="/trails/${b.slug}/">${b.emoji} ${esc(b.label)}</a>`).join('');
  const areaSidos = [...new Set(WG.rest.map(t => t.sido).filter(Boolean))].sort();
  const as = areaSidos.map(s => s === curSido
    ? `<span class="on">${esc(s)}</span>`
    : `<a href="/trails/area/${SIDO_SLUG[s] || romanizeRegion(s).toLowerCase()}/">${esc(s)}</a>`).join('');
  return `<h2 class="sec">이름난 길</h2><div class="sidonav">${bs}</div>
<h2 class="sec">지역별 걷기길</h2><div class="sidonav">${as}</div>
<p style="margin:14px 0 4px"><a href="/trails/" style="display:inline-block;background:#0f9d8f;color:#fff;font-weight:800;padding:10px 22px;border-radius:24px">🥾 걷기 여행 전체 보기 →</a></p>`;
}

// ---------- 걷기 여행 /trails/ (두루누비 걷기길) ----------
if (apiTrails.length) {
  const trThemes = [...new Set(apiTrails.map(t => t.theme).filter(Boolean))];
  const trThemeOpts = trThemes.map(t => `<option value="${t}">${t} (${apiTrails.filter(x => x.theme === t).length})</option>`).join('');
  const trSidos = SIDO_ORDER.filter(s => apiTrails.some(t => t.sido === s));
  const trSidoOpts = trSidos.map(s => `<option value="${s}">${s} (${apiTrails.filter(t => t.sido === s).length})</option>`).join('');
  const trLevels = ['쉬움','보통','어려움','매우 어려움'];
  const trLevelOpts = trLevels.filter(l => apiTrails.some(t => t.level === l)).map(l => `<option value="${l}">${l}</option>`).join('');
  const trailContent = `<main><div class="wrap">
<style>
.srchbar{background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 3px 14px rgba(31,41,55,.07);margin:14px 0 6px}
.srchbar .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.srchbar select,.srchbar input{padding:10px 13px;border:1.5px solid #dcefeb;border-radius:12px;font-size:.93rem;font-family:inherit;background:#f4faf8;color:#374151}
.srchbar input#tKw{flex:1;min-width:150px}
.srch-count{margin:16px 0 12px;font-weight:800;color:#0a6c63;font-size:1.02rem}
.page-h1{font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:6px 0}
.page-sub{color:#6b7280;font-size:.95rem;margin-bottom:6px}
.pmore{background:#fff;border:1.5px solid #a9e5dd;color:#0c7d72;border-radius:22px;padding:11px 26px;font-weight:800;font-size:.95rem;cursor:pointer;font-family:inherit;transition:all .15s}
.pmore:hover{border-color:#0f9d8f;transform:translateY(-1px)}
.trgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
.trcard{display:block;background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 3px 14px rgba(31,41,55,.07);text-decoration:none;color:inherit;transition:all .15s;border:1.5px solid #eef5f3}
.trcard:hover{transform:translateY(-2px);border-color:#a9e5dd;box-shadow:0 6px 20px rgba(15,157,143,.13)}
.trcard .th{display:inline-block;font-size:.74rem;font-weight:800;color:#0c7d72;background:#e6f6f3;border-radius:20px;padding:3px 10px;margin-bottom:8px}
.trcard h3{font-size:1.06rem;font-weight:800;margin:2px 0 6px;letter-spacing:-.01em}
.trcard .meta{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.trcard .chip{font-size:.78rem;font-weight:700;color:#374151;background:#f4faf8;border:1px solid #dcefeb;border-radius:20px;padding:3px 10px}
.trcard .sm{font-size:.86rem;color:#6b7280;line-height:1.5;margin-top:6px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
</style>
<h1 class="page-h1">🥾 걷기 여행 · 전국 걷기길</h1>
<style>
.rt-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin:14px 0 6px}
.rt-card{display:block;background:#fff;border:1.5px solid #e9f2ef;border-radius:16px;padding:17px 19px;transition:all .18s}
.rt-card:hover{transform:translateY(-3px);box-shadow:0 8px 22px rgba(31,41,55,.11)}
.rt-card .e{font-size:1.7rem;display:block;margin-bottom:6px}
.rt-card b{display:block;font-size:1.08rem;font-weight:900;letter-spacing:-.02em;margin-bottom:3px}
.rt-card .ln{font-size:.86rem;color:#6b7280;line-height:1.5;display:block;margin-bottom:8px}
.rt-card .st{font-size:.8rem;color:#9aa3af;font-weight:700}
</style>
<div class="rt-cards">${(() => {
  const TH = [...new Set(apiTrails.map(t => t.theme).filter(Boolean))];
  return TH.map(x => {
    const M = ROUTE_META[x] || { emoji: '🥾', color: '#0f9d8f', bd: '#dcefeb' };
    const L = apiTrails.filter(t => t.theme === x);
    const km = Math.round(L.reduce((a, b) => a + (+b.dist || 0), 0));
    const xk = x.replace(/\s/g, '');
    const info = trailRoutes.find(r => { const k = r.name.replace(/\s/g, ''); return k === xk || k.startsWith(xk) || xk.startsWith(k); });
    return `<a class="rt-card" href="/trails/${ROUTE_SLUG[x] || ''}/" style="border-color:${M.bd}">
<span class="e">${M.emoji}</span><b style="color:${M.color}">${esc((info && info.name) || x)}</b>
<span class="ln">${esc(info && info.line ? info.line : M.tag + ' 걷기길')}</span>
<span class="st">${L.length}개 코스 · ${km.toLocaleString()}km</span></a>`;
  }).join('');
})()}</div>
<p class="note" style="margin:8px 0 2px">길 이름을 누르면 <b>코스별 거리·소요 시간·난이도와 구간 설명</b>을 볼 수 있어요. 아래에서는 전체 코스를 조건으로 검색할 수 있습니다.</p>
${(() => {   /* 걷기길 허브 섹션 — 표준데이터 기반 이름난 길·지역별 */
  if (!WG.brands.length) return '';
  const bcards = WG.brands.map(b => {
    const km = Math.round(b.items.reduce((a, t) => a + (t.kmOk ? t.km : 0), 0));
    return `<a class="rt-card" href="/trails/${b.slug}/">
<span class="e">${b.emoji}</span><b>${esc(b.label)}</b>
<span class="ln">${esc(b.region || '')}</span>
<span class="st">${b.items.length}개 코스${km ? ' · ' + km.toLocaleString() + 'km' : ''}</span></a>`;
  }).join('');
  const sidos = [...new Set(WG.rest.map(t => t.sido).filter(Boolean))].sort();
  const areas = sidos.map(x => {
    const c = WG.rest.filter(t => t.sido === x).length;
    return `<a href="/trails/area/${SIDO_SLUG[x] || romanizeRegion(x).toLowerCase()}/">${esc(x)} <b style="color:#0f9d8f">${c}</b></a>`;
  }).join('');
  const totalW = WG.brands.reduce((a, b) => a + b.items.length, 0) + WG.rest.length;
  return `<h2 class="sec">🚶 이름난 길</h2>
<p class="note" style="margin-top:-4px">제주올레·갈맷길처럼 이름이 붙은 길은 따로 모았어요. 코리아둘레길 외에도 전국에 <b>${totalW.toLocaleString()}개</b>의 길이 있습니다.</p>
<div class="rt-cards">${bcards}</div>
<h2 class="sec">📍 지역별 걷기길</h2>
<p class="note" style="margin-top:-4px">동네 둘레길·산책로·숲길을 시·도별로 모았습니다.</p>
<div class="sidonav">${areas}</div>`;
})()}
<p class="page-sub">공공데이터(두루누비) 기반 전국 걷기여행 코스 ${apiTrails.length}개 — 해파랑길·서해랑길·남파랑길·DMZ 평화의길 등. 거리·난이도·지역으로 나에게 맞는 코스를 찾아보세요.</p>
<div class="srchbar"><div class="row">
<select id="tTheme"><option value="">전체 길</option>${trThemeOpts}</select>
<select id="tSido"><option value="">전체 지역</option>${trSidoOpts}</select>
<select id="tLevel"><option value="">전체 난이도</option>${trLevelOpts}</select>
<input type="text" id="tKw" placeholder="코스명·지역 검색">
<button id="tReset" class="pmore" style="border-color:#f0e6dc;color:#374151">초기화</button>
</div></div>
<div class="srch-count" id="tCount"></div>
<div class="trgrid" id="tGrid">${ssrCards(apiTrails, 60, p => ({ title: p.name, loc: p.sigun || p.sido, desc: p.summary, wx: WX.now(p.x, p.y) }))}</div>
<div style="text-align:center;margin:22px 0"><button id="tMore" class="pmore" style="display:none">더 보기</button></div>
<p class="note">데이터 출처: 한국관광공사 두루누비 걷기여행 정보. 코스 상황·통제는 방문 전 두루누비(durunubi.kr)에서 확인하세요. 카드를 누르면 상세정보와 지도·검색 링크가 표시됩니다.</p>
</div></main>
<script>
(function(){
var T=[];var byId={};var st={theme:'',sido:'',level:'',kw:''};var shown=60;
var LC={'쉬움':'#15803d','보통':'#0d9488','어려움':'#b45309','매우 어려움':'#b91c1c'};
function esc(s){return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function hrs(m){if(!m)return '';var h=m/60;return h>=1?('약 '+(h%1===0?h:h.toFixed(1))+'시간'):(m+'분');}
function card(t){var chips='';if(t.dist)chips+='<span class="chip">📏 '+t.dist+'km</span>';var hh=hrs(t.min);if(hh)chips+='<span class="chip">⏱ '+hh+'</span>';if(t.level)chips+='<span class="chip" style="color:'+(LC[t.level]||'#374151')+'">🥾 '+esc(t.level)+'</span>';if(t.cycle)chips+='<span class="chip">'+esc(t.cycle)+'</span>';var reg=t.sigun||t.sido||'';return '<a class="trcard" data-id="'+esc(t.id)+'" style="cursor:pointer" href="https://search.naver.com/search.naver?query='+encodeURIComponent(t.name)+'"><span class="th">'+esc(t.theme)+'</span>'+(reg?'<span class="th" style="background:#f4faf8;color:#6b7280;margin-left:6px">📍 '+esc(reg)+'</span>':'')+'<h3>'+esc(t.name)+'</h3><div class="meta">'+chips+'</div><div class="sm">'+esc(t.summary||t.desc||'')+'</div></a>';}
function tchip(x,col){return '<span style="display:inline-block;font-size:.8rem;font-weight:700;color:'+(col||'#374151')+';background:#f4faf8;border:1px solid #dcefeb;border-radius:20px;padding:3px 10px;margin:0 6px 6px 0">'+x+'</span>';}
function openTrail(t){if(!window.openPlaceModal){window.open('https://search.naver.com/search.naver?query='+encodeURIComponent(t.name),'_blank','noopener');return;}var body='<div style="margin:2px 0 10px">';if(t.dist)body+=tchip('📏 '+t.dist+'km');var hh=hrs(t.min);if(hh)body+=tchip('⏱ '+hh);if(t.level)body+=tchip('🥾 '+esc(t.level),LC[t.level]);if(t.cycle)body+=tchip(esc(t.cycle));body+='</div>';var txt=[t.summary,t.desc,t.tour].filter(Boolean).join(' ');if(txt)body+='<div style="color:#374151;font-size:.92rem;line-height:1.6">'+esc(txt)+'</div>';window.openPlaceModal({img:'',title:t.name,meta:[t.theme,(t.sigun||t.sido||'')].filter(Boolean).join('  ·  '),body:body,naver:'https://search.naver.com/search.naver?query='+encodeURIComponent(t.name),map:'https://map.naver.com/p/search/'+encodeURIComponent(t.name)});}
function filtered(){return T.filter(function(t){if(st.theme&&t.theme!==st.theme)return false;if(st.sido&&t.sido!==st.sido)return false;if(st.level&&t.level!==st.level)return false;if(st.kw){var k=st.kw.toLowerCase();if((t.name||'').toLowerCase().indexOf(k)<0&&(t.sigun||'').indexOf(st.kw)<0)return false;}return true;});}
function render(){var list=filtered();document.getElementById('tCount').textContent='총 '+list.length+'개 코스';var g=document.getElementById('tGrid');g.innerHTML=list.length?list.slice(0,shown).map(card).join(''):'<p style="grid-column:1/-1;color:#6b7280;padding:24px 0">조건에 맞는 코스가 없어요. 필터를 바꿔보세요.</p>';document.getElementById('tMore').style.display=list.length>shown?'inline-block':'none';}
document.getElementById('tTheme').addEventListener('change',function(e){st.theme=e.target.value;shown=60;render();});
document.getElementById('tSido').addEventListener('change',function(e){st.sido=e.target.value;shown=60;render();});
document.getElementById('tLevel').addEventListener('change',function(e){st.level=e.target.value;shown=60;render();});
document.getElementById('tKw').addEventListener('input',function(e){st.kw=e.target.value.trim();shown=60;render();});
document.getElementById('tReset').addEventListener('click',function(){st={theme:'',sido:'',level:'',kw:''};shown=60;document.getElementById('tTheme').value='';document.getElementById('tSido').value='';document.getElementById('tLevel').value='';document.getElementById('tKw').value='';render();});
document.getElementById('tMore').addEventListener('click',function(){shown+=60;render();});
document.getElementById('tGrid').addEventListener('click',function(e){var c=e.target.closest('.trcard');if(!c||!window.openPlaceModal)return;e.preventDefault();var t=byId[c.getAttribute('data-id')];if(t)openTrail(t);});
document.getElementById('tCount').textContent='불러오는 중…';
fetch('/trails/data.json').then(function(r){return r.json();}).then(function(data){T=data;byId={};T.forEach(function(t){byId[t.id]=t;});render();}).catch(function(){document.getElementById('tCount').textContent='데이터를 불러오지 못했습니다. 새로고침 해주세요.';});
})();
</script>`;
  writePage('trails', layout('걷기 여행 — 전국 걷기길 코스(해파랑길·서해랑길·남파랑길) | ' + SITE_NAME, '전국 걷기여행 코스를 거리·난이도·지역별로. 두루누비 공공데이터 기반 ' + apiTrails.length + '개 코스 — 해파랑길·서해랑길·남파랑길·DMZ 평화의길.', '/trails/', trailContent + '<script>window.CJM_BUYBOX=' + JSON.stringify(buyBox('trails')) + ';</script>'));
  fs.writeFileSync(path.join(ROOT, 'trails', 'data.json'), JSON.stringify(apiTrails));
}

// ---------- Phase4: 연휴에 갈 축제 /holiday/ (공휴일 특일정보 + 축제) ----------
if (holidays.length && apiFests.length) {
  const EXCLUDE_HOL = /제헌절|노동절|근로자/;
  const yd = s => { s = String(s).replace(/-/g, ''); return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); };
  const fyy = s => { s = String(s).replace(/-/g, ''); return +s.slice(0, 4) + '.' + (+s.slice(4, 6)) + '.' + (+s.slice(6, 8)); };
  const holName = {};
  holidays.forEach(h => { if (!EXCLUDE_HOL.test(h.name)) holName[h.date] = h.name; });
  const isoOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const horizon = new Date(today); horizon.setDate(horizon.getDate() + 400);
  // 연휴(연속 휴무일) 블록 계산
  const blocks = [];
  let cur = new Date(today), run = null;
  while (cur <= horizon) {
    const iso = isoOf(cur), dow = cur.getDay();
    const off = dow === 0 || dow === 6 || holName[iso];
    if (off) {
      if (!run) run = { start: new Date(cur), end: new Date(cur), names: [] };
      run.end = new Date(cur);
      if (holName[iso]) run.names.push(holName[iso].replace(/\(.*?\)/g, ''));
      run.hasHol = run.hasHol || !!holName[iso];
    } else if (run) { if (run.hasHol) blocks.push(run); run = null; }
    cur.setDate(cur.getDate() + 1);
  }
  if (run && run.hasHol) blocks.push(run);
  const upcoming = blocks.filter(b => b.end >= today).slice(0, 8);
  function holCard(f) {
    const img = f.img || '/img/cat2-culture-a.webp';
    const loc = (f.sido || '') + (f.sigungu ? ' ' + f.sigungu : '');
    const iso = s => String(s).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3');
    const dOv = f.ov ? ` data-ov="${escA(f.ov)}"` : '';
    const dHp = f.hp ? ` data-hp="${escA(f.hp)}"` : '';
    const dNear = Array.isArray(nearby[f.id]) && nearby[f.id].length ? ` data-near="${encodeURIComponent(JSON.stringify(nearby[f.id]))}"` : '';
    return `<div class="card" style="cursor:pointer" data-name="${escA(f.title)}" data-start="${iso(f.start)}" data-end="${iso(f.end)}" data-region="${escA(f.sido || '')}" data-city="${escA(f.sigungu || '')}" data-img="${escA(img)}"${dOv}${dHp}${dNear}><div class="thumb"><img loading="lazy" src="${esc(img)}" alt="${esc(f.title)}" onerror="this.src=&#39;/img/cat2-culture-a.webp&#39;"><span class="dday"></span>${f.sido ? `<span class="cat">${esc(f.sido)}</span>` : ''}</div><div class="card-body"><h3>${esc(f.title)}</h3><div class="date">📅 ${fyy(f.start)} ~ ${fyy(f.end)}</div><div class="loc">📍 ${esc(loc)}</div></div></div>`;
  }
  const sections = upcoming.map(b => {
    const uniq = [...new Set(b.names)];
    const days = Math.round((b.end - b.start) / 86400000) + 1;
    const label = uniq.join('·') + (days >= 2 ? ' 연휴' : '');
    const list = apiFests.filter(f => yd(f.start) <= b.end && yd(f.end) >= b.start)
      .sort((a, b2) => (a.start || '').localeCompare(b2.start || '')).slice(0, 12);
    const range = fyy(isoOf(b.start)) + (days > 1 ? ' ~ ' + fyy(isoOf(b.end)) : '') + ` · ${days}일`;
    const body = list.length
      ? `<div class="grid">${list.map(holCard).join('\n')}</div>`
      : `<p class="note">이 기간에 등록된 축제가 아직 없어요. <a href="/search/">전체 축제 검색에서 찾아보기 →</a></p>`;
    return `<section style="margin:26px 0"><h2 class="sec" style="margin-bottom:2px">🎌 ${esc(label)}</h2><p class="page-sub" style="margin:2px 0 14px">${range} · 이 연휴에 열리는 축제 ${list.length}곳</p>${body}</section>`;
  }).join('\n');
  // 2026-12-16 연간 검색 달력(«설 연휴 가볼만한곳» 오름 1월 중순): 설 연휴가 70일 안이면 제목·h1을 설 중심으로, «알아 둘 것» 상자를 띄운다.
  //   상자 내용은 공식 근거가 있는 것만 — 올해 발표 전인 것(고궁 무료·통행료 면제)은 «지난해까지» 사례로만 적고, 발표되면 여기 문구를 고친다.
  const WD = '일월화수목금토';
  const mdw = d => (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')';
  const HY = today.getMonth() === 11 ? today.getFullYear() + 1 : today.getFullYear();
  const seol = upcoming.find(x => x.names.some(n => /설날/.test(n)));
  const seolSoon = seol && (seol.start - today) / 86400000 <= 70;
  let SEOL_BOX = '';
  if (seolSoon) {
    const ds = []; for (let d = new Date(seol.start); d <= seol.end; d.setDate(d.getDate() + 1)) ds.push(new Date(d));
    // 특일정보는 설 앞날·설날·다음 날 사흘을 모두 «설날»로 적는다 → 대체공휴일을 뺀 «설날» 날들의 가운데가 설 당일
    const seolDays = ds.filter(d => /설날/.test(holName[isoOf(d)] || '') && !/대체/.test(holName[isoOf(d)] || ''));
    const seolDay = seolDays.length ? seolDays[Math.floor(seolDays.length / 2)] : null;
    const subst = ds.filter(d => /대체/.test(holName[isoOf(d)] || ''));
    SEOL_BOX = `<div class="ansbox" style="margin:10px 0 6px"><p><b>${seol.start.getFullYear()} 설 연휴 알아 둘 것</b></p><ul style="margin:6px 0 0 18px;line-height:1.8;font-size:.95rem">`
      + `<li>연휴: <b>${mdw(seol.start)}~${mdw(seol.end)} ${ds.length}일</b>${seolDay ? ` · 설날 ${mdw(seolDay)}` : ''}${subst.length ? ` · 대체공휴일 ${subst.map(mdw).join(', ')}` : ''} <small>(한국천문연구원 특일정보)</small></li>`
      + `<li>국립중앙박물관은 <b>설날 당일 휴관</b>합니다. <small>(<a href="https://www.museum.go.kr/MUSEUM/contents/M0101000000.do" target="_blank" rel="noopener nofollow">관람 안내</a>)</small></li>`
      + `<li>4대궁·종묘·조선왕릉은 지난해까지 설 연휴에 <b>무료 개방</b>해 왔습니다(창덕궁 후원 제외). ${seol.start.getFullYear()}년 설은 아직 발표 전입니다. <small>(<a href="https://www.korea.kr/news/policyNewsView.do?newsId=148939011" target="_blank" rel="noopener nofollow">2025 설 정책브리핑</a>)</small></li>`
      + `<li>고속도로 통행료도 지난해까지 설 연휴에 <b>면제</b>해 왔습니다. 올해 면제 여부·기간은 국토교통부 발표 후 확인하세요. <small>(<a href="https://www.korea.kr/news/policyNewsView.do?newsId=148925613" target="_blank" rel="noopener nofollow">2024 설 국토교통부</a>)</small></li>`
      + `</ul></div>`;
  }
  const HOL_TITLE = seolSoon ? `${seol.start.getFullYear()} 설 연휴(${(seol.start.getMonth() + 1)}/${seol.start.getDate()}~${(seol.end.getMonth() + 1)}/${seol.end.getDate()}) 가볼만한 곳·열리는 축제 — 연휴별 축제 총정리` : `${HY} 연휴에 갈 축제 — 설날·추석·광복절 황금연휴 축제 총정리`;
  const holContent = `<main><div class="wrap">
<style>.page-sub{color:#6b7280;font-size:.95rem}</style>
<h1 style="font-size:1.5rem;font-weight:900;margin:8px 0 4px">🎌 ${seolSoon ? esc(HOL_TITLE.split(' — ')[0]) : HY + ' 연휴에 갈 축제'}</h1>
<p class="page-sub" style="margin-bottom:8px">다가오는 공휴일·연휴에 맞춰 전국에서 열리는 축제를 모았어요. 황금연휴 나들이 계획을 한눈에 — 설날·추석·광복절·개천절·한글날 등 공휴일 기준입니다.</p>
${SEOL_BOX}
${sections || '<p class="note">다가오는 연휴 정보를 준비 중이에요.</p>'}
<p class="note" style="margin-top:20px">공휴일 데이터: 한국천문연구원 특일정보(공공데이터포털). 축제 일정은 변경될 수 있으니 방문 전 공식 홈페이지를 확인하세요. 카드를 누르면 상세정보와 지도·검색 링크가 표시됩니다.</p>
</div></main>`;
  const holJsonLd = upcoming.slice(0, 3).flatMap(b => apiFests.filter(f => yd(f.start) <= b.end && yd(f.end) >= b.start).slice(0, 5)).map(f => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', name: f.title, startDate: String(f.start).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'), endDate: String(f.end).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'), eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', description: evDesc(f), location: { '@type': 'Place', name: (f.sido || '') + (f.sigungu ? ' ' + f.sigungu : ''), address: { '@type': 'PostalAddress', addressRegion: f.sido, addressLocality: f.sigungu || undefined, streetAddress: f.addr || undefined, addressCountry: 'KR' } }, image: [f.img ? String(f.img).replace(/^http:/, 'https:') : SITE + '/img/cat2-firework-a.webp'], url: SITE + '/holiday/' })}</script>`).join('\n');
  // ⚠️ 2026-08-31: 연휴 페이지에 구매박스가 없었다. 「추석연휴」는 네이버 월 59,800회짜리 말이고
  //    연휴 = 짐 싸서 멀리 가는 날이라 캐리어·여권지갑·차량거치대가 맞는 자리다(월별 페이지와 다르다).
  writePage('holiday', layout(HOL_TITLE + ' | ' + SITE_NAME, seolSoon ? `${seol.start.getFullYear()} 설 연휴 ${(seol.start.getMonth() + 1)}/${seol.start.getDate()}~${(seol.end.getMonth() + 1)}/${seol.end.getDate()}에 열리는 전국 축제와 설날 휴관·고궁 무료 개방·통행료 등 알아 둘 것. 연휴별 축제를 한눈에.` : `${HY} 공휴일·연휴에 열리는 전국 축제를 한눈에. 설날·추석·광복절·개천절·한글날 연휴 나들이 계획을 축제모아에서.`, '/holiday/', holContent + renderBuyBox('tripcost', ['carriers', 'car'], 'holiday'), { jsonld: holJsonLd }));
}

if (apiTrails.length) {
  const themes = [...new Set(apiTrails.map(t => t.theme).filter(Boolean))];
  themes.forEach(TH => {
    const slug = ROUTE_SLUG[TH] || romanizeRegion(TH).toLowerCase().replace(/[^a-z]/g, '');
    const M = ROUTE_META[TH] || { emoji: '🥾', color: '#0f9d8f', bg: '#f4faf8', bd: '#dcefeb', tag: '걷기길' };
    const key = TH.replace(/\s/g, '');
    const info = trailRoutes.find(r => { const k = r.name.replace(/\s/g, ''); return k === key || k.startsWith(key) || key.startsWith(k); });
    const TITLE = (info && info.name) || TH;   // 공식 노선명 우선(예: 'DMZ' → 'DMZ 평화의 길')
    const list = apiTrails.filter(t => t.theme === TH).sort((a, b) => crsNo(a.name) - crsNo(b.name));
    const totalKm = Math.round(list.reduce((s, t) => s + (+t.dist || 0), 0));
    const totalH = Math.round(list.reduce((s, t) => s + (+t.min || 0), 0) / 60);
    const sidos = [...new Set(list.map(t => t.sido).filter(Boolean))];
    const guides = [...new Set(list.map(t => t.sigun).filter(Boolean))];
    // 2026-10-06 — 구글이 «읽고 뺀»(크롤링됨-미색인) 노선 페이지가 있었다(DMZ·남파랑길). 본문 대부분이 두루누비 원문 그대로라
    //   다른 곳과 똑같고, 위의 공식 소개(«총 35개 코스, 510km»)와 아래 집계(«37개·575km»)가 서로 어긋나 있었다.
    //   ① 어긋남을 숨기지 않고 이유를 적는다(우회로 포함 / 공개 데이터 미등록 코스) ② 우리가 계산한 «고르는 기준»을 위에 둔다.
    const paraTxt = info && info.paras ? info.paras.join(' ') : '';
    const offN = +((paraTxt.match(/총\s*(\d+)\s*개\s*코스/) || paraTxt.match(/(\d+)\s*개\s*코스로/) || [])[1] || 0);
    const detour = list.filter(t => /우회/.test(t.name)).length;
    const mainNos = new Set(list.filter(t => !/우회/.test(t.name)).map(t => crsNo(t.name)).filter(n => n !== 999));
    const missing = offN ? Array.from({ length: offN }, (_, i) => i + 1).filter(n => !mainNos.has(n)) : [];
    let gapNote = '';
    if (offN && offN !== list.length) {
      if (missing.length) gapNote = `공식 노선은 <b>${offN}개 코스</b>인데, 한국관광공사 공개 데이터에는 그중 ${offN - missing.length}개 코스만 등록돼 있습니다${list.length > offN - missing.length ? `(여기에 우회로·지선 ${list.length - (offN - missing.length)}개를 더해 ${list.length}개를 실었습니다)` : ''}. 빠진 <b>${missing.slice(0, 12).join('·')}${missing.length > 12 ? ' 등' : ''}코스</b>는 <a href="https://www.durunubi.kr/" target="_blank" rel="noopener">두루누비</a>에서 확인하세요. 그래서 아래 총 거리·소요 시간은 공식 수치와 다릅니다.`;
      else if (detour) gapNote = `공식 노선은 <b>${offN}개 코스</b>이고, 여기에는 <b>우회로 ${detour}개</b>를 더해 ${list.length}개를 실었습니다. 그래서 아래 총 거리·소요 시간이 공식 수치보다 깁니다.`;
    }
    const withKm = list.filter(t => +t.dist > 0);
    const shortest = withKm.slice().sort((a, b) => a.dist - b.dist).slice(0, 3);
    const longest = withKm.slice().sort((a, b) => b.dist - a.dist)[0];
    const lv = {}; list.forEach(t => { const k = /쉬|하/.test(t.level || '') ? '쉬움' : /어려|상/.test(t.level || '') ? '어려움' : t.level ? '보통' : ''; if (k) lv[k] = (lv[k] || 0) + 1; });
    const loops = list.filter(t => /^순환/.test(t.cycle || '')).length;
    const pickBox = withKm.length >= 3 ? `<div class="rt-pick" style="background:#fff;border:1px solid ${M.bd};border-radius:14px;padding:14px 16px;margin:12px 0">
<b style="color:${M.color}">🧭 처음 걷는다면 — 코스 고르는 기준</b>
<p style="margin:8px 0 0;font-size:.92rem;line-height:1.8;color:#374151">· 가장 짧은 코스: ${shortest.map(t => `<b>${esc(t.name.replace(TITLE, '').trim() || t.name)}</b> ${t.dist}km${t.sigun ? `(${esc(t.sigun)})` : ''}`).join(' · ')}<br>
· 가장 긴 코스: <b>${esc(longest.name.replace(TITLE, '').trim() || longest.name)}</b> ${longest.dist}km${longest.min ? ` · ${hrs(longest.min)}` : ''}<br>
${Object.keys(lv).length ? `· 난이도: ${['쉬움', '보통', '어려움'].filter(k => lv[k]).map(k => `${k} ${lv[k]}개`).join(' · ')}<br>` : ''}· 출발점으로 돌아오는 <b>순환형</b>은 ${loops}개${loops ? '' : ' — 전부 편도라 차를 두고 가면 돌아오는 교통편을 먼저 확인하세요'}.</p></div>` : '';

    const courseCards = list.map(t => `<details class="crs">
<summary>
  <span class="crs-no">${crsNo(t.name) === 999 ? '·' : crsNo(t.name)}</span>
  <span class="crs-nm">${esc(t.name)}</span>
  <span class="crs-meta">${t.dist ? t.dist + 'km' : ''}${t.min ? ' · ' + hrs(t.min) : ''}</span>
</summary>
<div class="crs-body">
  <div class="meta">${t.sigun ? `<span class="chip">📍 ${esc(t.sigun)}</span>` : ''}${t.dist ? `<span class="chip">📏 ${t.dist}km</span>` : ''}${t.min ? `<span class="chip">⏱ ${hrs(t.min)}</span>` : ''}${levelChip(t.level)}${t.cycle ? `<span class="chip">${esc(t.cycle)}</span>` : ''}</div>
  ${t.summary ? prose(t.summary, 'crs-sum') : ''}
  ${t.desc ? prose(t.desc) : ''}
  ${t.tour ? `<p class="crs-tour"><b>주변 볼거리</b><br>${esc(t.tour)}</p>` : ''}
  <p class="crs-links"><a href="https://search.naver.com/search.naver?query=${encodeURIComponent(t.name)}" target="_blank" rel="noopener">🔎 코스 검색</a>
  <a href="https://map.naver.com/p/search/${encodeURIComponent(t.name)}" target="_blank" rel="noopener">🗺️ 지도</a>
  ${t.sigun ? `<a href="/search/?sido=${encodeURIComponent(t.sido || '')}">🎪 이 지역 축제</a>` : ''}</p>
</div>
</details>`).join('\n');

    const content = `<main><div class="wrap">
<style>
.rt-hero{background:${M.bg};border:1.5px solid ${M.bd};border-radius:18px;padding:22px 24px;margin:10px 0 6px}
.rt-hero h1{font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:0 0 4px;color:${M.color}}
.rt-hero .line{font-size:1rem;font-weight:700;color:#374151;margin-bottom:10px}
.rt-hero p{font-size:.93rem;color:#4b5563;line-height:1.75;margin:6px 0}
.rt-stats{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.rt-stats span{background:#fff;border:1px solid ${M.bd};border-radius:20px;padding:7px 14px;font-size:.86rem;font-weight:700;color:#374151}
.rt-stats b{color:${M.color}}
.crs{background:#fff;border:1px solid #e9f2ef;border-radius:12px;margin:7px 0;overflow:hidden}
.crs[open]{border-color:${M.bd};box-shadow:0 3px 12px rgba(31,41,55,.07)}
.crs summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:11px;padding:13px 16px}
.crs summary::-webkit-details-marker{display:none}
.crs summary:hover{background:${M.bg}}
.crs-no{flex:none;width:30px;height:30px;border-radius:50%;background:${M.bg};color:${M.color};font-weight:900;font-size:.85rem;display:flex;align-items:center;justify-content:center;border:1px solid ${M.bd}}
.crs-nm{flex:1;font-weight:800;font-size:.98rem;color:#1f2937;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.crs-meta{flex:none;font-size:.83rem;color:#9aa3af;font-weight:700}
.crs-body{padding:2px 16px 16px;border-top:1px solid #f1f6f4}
.crs-body p{font-size:.92rem;color:#4b5563;line-height:1.75;margin:9px 0}
.crs-sum{white-space:pre-line;color:#374151}
.crs-tour{background:#f9fafb;border-radius:10px;padding:11px 13px;font-size:.88rem}
.crs-body .meta{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px}
.crs-body .chip{font-size:.78rem;font-weight:700;color:#374151;background:#f4faf8;border:1px solid #dcefeb;border-radius:20px;padding:3px 10px}
.crs-links{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px!important}
.crs-links a{font-size:.85rem;font-weight:700;color:${M.color};border:1.5px dashed ${M.bd};border-radius:9px;padding:7px 13px}
.crs-links a:hover{background:${M.bg}}
@media(max-width:600px){.rt-hero{padding:18px 16px}.crs summary{padding:11px 12px;gap:9px}.crs-meta{display:none}}
</style>
<p class="crumb"><a href="/trails/">🥾 걷기 여행</a> › ${esc(TITLE)}</p>
<div class="rt-hero">
<h1>${M.emoji} ${esc(TITLE)}</h1>
${info && info.line ? `<div class="line">${esc(info.line)}</div>` : ''}
${info && info.paras.length ? info.paras.map(p => `<p>${esc(p)}</p>`).join('') : `<p>${esc(TITLE)}는 코리아둘레길을 이루는 노선 중 하나입니다. 아래에서 코스별 거리·소요 시간·난이도와 상세 안내를 확인하세요.</p>`}
<div class="rt-stats"><span>총 <b>${list.length}개</b> 코스</span><span>총 거리 <b>${totalKm.toLocaleString()}km</b></span><span>총 소요 <b>약 ${totalH.toLocaleString()}시간</b></span><span>지나는 지역 <b>${sidos.length}개 시·도</b></span></div>
</div>
<p class="note">지나는 지역: ${esc(sidos.join(' · '))}</p>
${gapNote ? `<p class="note" style="background:#fffbea;border:1px solid #f3e3a1;border-radius:10px;padding:10px 13px">ℹ️ ${gapNote}</p>` : ''}
${pickBox}

<h2 class="sec">코스별 안내 <span style="font-size:.9rem;font-weight:600;color:#9aa3af">${list.length}개 · 눌러서 펼치기</span></h2>
<p class="note" style="margin-top:-4px">각 코스를 누르면 거리·소요 시간·난이도와 함께 구간 설명, 주변 볼거리가 나옵니다.</p>
${courseCards}

${buyBox('trails')}

<h2 class="sec">다른 길 보기</h2>
<div class="sidonav">${themes.map(x => x === TH
      ? `<span class="on">${(ROUTE_META[x] || {}).emoji || '🥾'} ${esc(TITLE)}</span>`
      : `<a href="/trails/${ROUTE_SLUG[x] || ''}/">${(ROUTE_META[x] || {}).emoji || '🥾'} ${esc((trailRoutes.find(r => r.name.replace(/\s/g, '').startsWith(x.replace(/\s/g, ''))) || {}).name || x)}</a>`).join('')}</div>
<p style="margin:14px 0 4px"><a href="/trails/" style="display:inline-block;background:#0f9d8f;color:#fff;font-weight:800;padding:10px 22px;border-radius:24px">🥾 전국 걷기길 ${apiTrails.length}개 코스 전체 검색 →</a></p>
${nearAiBox(TITLE, {
      place: `${TITLE} — 총 ${list.length}개 코스 · 총 거리 ${totalKm}km · 지나는 시·도 ${sidos.length}곳`,
      near: {
        코스: list.slice(0, 40).map(t => `${t.name}${t.dist ? ` ${t.dist}km` : ''}${t.min ? ` 약 ${Math.round(t.min / 60 * 10) / 10}시간` : ''}${t.level ? ` 난이도 ${t.level}` : ''}${t.sigun ? ` ${String(t.sigun).split(' ').slice(0, 2).join(' ')}` : ''}`)
      }
    }, ['처음이면 어느 코스부터 걷는 게 좋을까요?', '3시간 안에 끝나는 코스는?', '난이도 낮은 코스만 알려주세요', '바다가 보이는 구간은 어디인가요?'])}

<p class="note" style="margin-top:16px">데이터 출처: 한국관광공사 두루누비 걷기여행 정보(공공데이터포털). 코스 통제·우회 여부는 방문 전 <a href="https://www.durunubi.kr/" target="_blank" rel="noopener nofollow">두루누비</a>에서 확인하세요.</p>
</div></main>`;

    const ld = `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org', '@type': 'ItemList', name: TITLE + ' 코스 안내',
      numberOfItems: list.length,
      itemListElement: list.slice(0, 50).map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name }))
    })}</script>`;
    writePage('trails/' + slug, layout(
      `${TITLE} 코스 총정리 — ${list.length}개 코스 거리·난이도·상세 안내 | ${SITE_NAME}`,
      `${TITLE} 전체 ${list.length}개 코스를 한눈에. 코스별 거리(총 ${totalKm}km)·소요 시간·난이도와 구간 설명, 주변 볼거리까지 정리했습니다.`,
      `/trails/${slug}/`, content, { jsonld: ld }));
    TRAIL_URLS.push(`/trails/${slug}/`);
  });
}

// ① 브랜드 페이지
WG.brands.forEach(b => {
  writeWalkPage({
    path: 'trails/' + b.slug, title: b.label, emoji: b.emoji, items: b.items,
    lead: `${esc(b.label)}의 코스를 한자리에 모았습니다. ${b.region ? esc(b.region) + ' 일대 ' : ''}총 ${b.items.length}개 코스의 거리·소요 시간과 지나는 곳을 확인하세요.`,
    title2: `${b.label} 코스 총정리 — ${b.items.length}개 코스 거리·소요시간·경유지 | ${SITE_NAME}`,
    desc: `${b.label} 전체 ${b.items.length}개 코스 안내. 코스별 거리와 소요 시간, 시작·도착 지점, 지나는 곳을 공공데이터 기준으로 정리했습니다.`,
    nav: walkNav(b.slug, null)
  });
});

// ② 지역 페이지
const bySidoWalk = {};
WG.rest.forEach(t => { if (t.sido) (bySidoWalk[t.sido] = bySidoWalk[t.sido] || []).push(t); });
Object.entries(bySidoWalk).forEach(([sd, items]) => {
  const slug = SIDO_SLUG[sd] || romanizeRegion(sd).toLowerCase().replace(/[^a-z]/g, '');
  if (!slug) return;
  writeWalkPage({
    path: 'trails/area/' + slug, title: `${sd} 걷기길`, emoji: '🚶', items,
    lead: `${esc(sd)} 지역의 둘레길·산책로·숲길 ${items.length}개를 모았습니다. 가까운 곳부터 골라 보세요.`,
    title2: `${sd} 걷기길 ${items.length}곳 — 둘레길·산책로·숲길 총정리 | ${SITE_NAME}`,
    desc: `${sd}에서 걸을 수 있는 길 ${items.length}곳. 코스별 거리·소요 시간과 지나는 곳, 시작 지점을 공공데이터 기준으로 정리했습니다.`,
    nav: walkNav(null, sd)
  });
});

// ---------- 테마 랭킹 (/trend/valley·maple·flower·onsen/) ----------
const THEME_URLS = [];
const SBM = (visitors.seasonByMonth && visitors.seasonByMonth.months) || {};
const SBM_YEAR = (visitors.seasonByMonth && visitors.seasonByMonth.year) || SEASON_Y;
// '시도|시군구' → 성수기 배수
function seasonIdxMap(month) {
  const m = {};
  (SBM[month] || []).forEach(r => { m[r.sido + '|' + r.name] = r.idx; });
  return m;
}
function themeBars(rows, cls, unit) {
  if (!rows.length) return '<p class="note">해당하는 지역이 없어요.</p>';
  const isX = unit === 'x';
  const top = rows[0].v || 1;
  const span = isX ? Math.max(0.01, top - 1) : top;
  return `<div class="ranklist">` + rows.map((r, i) => {
    const v = isX ? (r.v - 1) : r.v;
    const w = Math.max(6, Math.min(100, Math.round(v / span * 100)));
    const medal = i < 3 ? ['🥇', '🥈', '🥉'][i] : (i + 1);
    return `<div class="rankrow ${cls}"><div class="no">${medal}</div>`
      + `<a class="nm" href="/search/?sido=${encodeURIComponent(r.sido)}&sigungu=${encodeURIComponent(r.name)}" title="${esc(r.sido)} ${esc(r.name)} 축제 보기">${esc(r.sido)} ${esc(r.name)}</a>`
      + `<div class="bar"><i style="width:${w}%"></i></div>`
      + `<div class="val">${isX ? `<em>${r.v}배</em>` : `${r.v}${unit}`}</div></div>`;
  }).join('') + `</div>`;
}
const THEMES = [
  { slug: 'valley', data: apiValleys, emoji: '💧', name: '계곡', many: '계곡이 많은 지역', month: 8, listUrl: '/valley/', cp: 'valley',
    lead: '여름 물놀이 계곡을 지역별로 정리했어요. 계곡이 많은 곳, 성수기에 붐비는 곳, 그리고 사람이 적어 한적한 곳까지 나눠서 봅니다.' },
  { slug: 'maple', data: apiMaple, emoji: '🍁', name: '단풍', many: '단풍 명소가 많은 지역', month: 10, listUrl: '/maple/', cp: 'maple',
    lead: '가을 단풍 명소를 지역별로 정리했어요. 단풍 명소가 많은 곳과 단풍철에 사람이 몰리는 곳을 나눠서 봅니다.' },
  { slug: 'flower', data: apiFlower, emoji: '🌸', name: '봄꽃', many: '봄꽃 명소가 많은 지역', month: 4, listUrl: '/flower/', cp: 'flower',
    lead: '봄꽃·수목원 명소를 지역별로 정리했어요. 꽃 구경 갈 곳이 많은 지역과 봄철에 붐비는 지역을 나눠서 봅니다.' },
  { slug: 'onsen', data: apiOnsen, emoji: '♨️', name: '온천', many: '온천이 많은 지역', month: 1, listUrl: '/onsen/', cp: 'onsen',
    lead: '전국 온천을 지역별로 정리했어요. 온천이 많은 지역과 한겨울에 사람이 몰리는 지역을 나눠서 봅니다.' }
];
const MONTH_SEASON = { 1: '한겨울', 4: '봄', 8: '한여름', 10: '가을' };

// ---------- 인기 여행지 랭킹 (/trend/) ----------
function rankBars(list, cls, mode) {
  if (!list || !list.length) return '<p class="note">데이터를 준비 중이에요.</p>';
  // 성수기 배수는 '1.0 = 평소'가 기준점이라 0부터 재면 차이가 안 보인다 → 초과분만 스케일링
  const isS = mode === 'season';
  const top = isS ? list[0].idx : list[0].num;
  const span = isS ? Math.max(0.01, top - 1) : top;
  return `<div class="ranklist">` + list.map(r => {
    const v = isS ? (r.idx - 1) : r.num;
    const w = Math.max(6, Math.min(100, Math.round(v / span * 100)));
    const medal = r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank;
    const label = r.sido ? `${esc(r.sido)} ${esc(r.name)}` : esc(r.name);
    const q = r.sido ? `/search/?sido=${encodeURIComponent(r.sido)}&sigungu=${encodeURIComponent(r.name)}`
      : `/search/?sido=${encodeURIComponent(r.name)}`;
    const val = isS ? `<em>${r.idx}배</em>` : `${(r.num / 10000).toFixed(0)}만명`;
    return `<div class="rankrow ${cls}"><div class="no">${medal}</div>`
      + `<a class="nm" href="${q}" title="${label} 축제 보기">${label}</a>`
      + `<div class="bar"><i style="width:${w}%"></i></div>`
      + `<div class="val">${val}</div></div>`;
  }).join('') + `</div>`;
}
const SEASON_M = (visitors.season && visitors.season.month) || (new Date().getMonth() + 1);
const SEASON_Y = (visitors.season && visitors.season.year) || (new Date().getFullYear() - 1);
const SEASON_LIST = (visitors.season && visitors.season.list) || [];
const TREND_TABS = [
  { id: 'season', label: `🌞 ${SEASON_M}월엔 여기가 붐벼요`, cls: 'hot', mode: 'season', list: SEASON_LIST,
    desc: `<b>${SEASON_Y}년 ${SEASON_M}월</b>에 실제로 사람이 몰린 정도를 그 해 평소(연 일평균)와 비교한 <b>성수기 배수</b>입니다. ×1.5면 평소보다 1.5배 붐볐다는 뜻이에요. 방문 데이터는 한 달가량 늦게 공개되기 때문에, '지금 어디가 붐비는지'는 <b>작년 같은 달 실적</b>으로 보는 편이 더 정확합니다. 해수욕장·계곡·산처럼 계절을 타는 곳이 올라옵니다.` },
  { id: 'kor', label: '🇰🇷 한국인이 많이 가는 곳', cls: '', mode: 'num', list: visitors.kor || [],
    desc: '해당 지역 주민이 아닌 <b>국내 방문객(외지인)</b> 수 기준입니다. 통근·쇼핑 방문도 함께 잡혀 수도권 대도시가 상위에 오릅니다.' },
  { id: 'fgn', label: '🌏 외국인이 많이 가는 곳', cls: 'fgn', mode: 'num', list: visitors.fgn || [],
    desc: '외국인 방문자 수 기준입니다. 명동·인사동이 있는 서울 중구·종로구, 공항이 있는 인천 중구, 제주가 강세입니다.' },
  { id: 'sido', label: '🗺️ 시·도 종합', cls: '', mode: 'num', list: visitors.sido || [],
    desc: '시·도 단위 전체 방문자(국내 여행객 + 외국인) 합계입니다.' }
];
const trendUpdated = visitors.updated ? String(visitors.updated).replace(/^(\d{4})(\d{2})(\d{2})~(\d{4})(\d{2})(\d{2})$/, '$1.$2.$3~$4.$5.$6') : '최근';
// ---------- 랭킹 숫자 해설 + 출처 (한국어) ----------
const DL_URL = 'https://datalab.visitkorea.or.kr/';
const DATAGO_URL = 'https://www.data.go.kr/data/15100731/openapi.do';
const trendLegend = `<p class="ranklegend">막대 길이 = 방문 규모 · 오른쪽 숫자 = <b>성수기 탭은 배수</b>, 나머지 탭은 <b>30일 방문자 합계</b>입니다. <a href="#howto">숫자 읽는 법 자세히 ↓</a></p>`;
const trendExplain = `<section class="explain" id="howto">
<h2>📖 이 숫자는 어떻게 나온 건가요?</h2>

<h3>1. 무엇을 센 숫자인가요</h3>
<p>한국관광공사가 <b>통신사 기지국 데이터와 카드 결제 데이터</b>를 조합해 추계한 <b>지역별 방문자 수</b>입니다. 설문이나 입장권 집계가 아니라, 실제로 그 지역에 머문 사람을 추정한 값이에요.</p>
<p>방문자는 세 갈래로 나뉘는데, 이 랭킹에서는 <b>여행객에 해당하는 두 가지만</b> 씁니다.</p>
<ul>
<li><b>현지인</b> — 그 시·군·구에 사는 사람. <b>랭킹에서 제외</b>합니다.</li>
<li><b>외지인</b> — 그 지역에 살지 않는 국내 방문자. 이 사이트에서 <b>'한국인'</b>으로 표기합니다.</li>
<li><b>외국인</b> — 외국인 방문자. <b>'외국인'</b> 랭킹의 기준입니다.</li>
</ul>

<h3>2. '1,787만명'은 1,787만 명이 다녀갔다는 뜻인가요?</h3>
<p>아닙니다. <b>연인원</b>입니다. 하루 단위 방문자 수를 30일간 더한 값이라, <b>같은 사람이 5일 방문하면 5명으로 셉니다.</b> 그래서 실제 방문한 사람 수보다 큽니다. 지역끼리 규모를 <b>비교</b>하는 용도로 보시면 됩니다.</p>

<h3>3. 왜 강남구·수원시 같은 대도시가 1위인가요?</h3>
<p>'외지인'에는 여행객뿐 아니라 <b>출퇴근·통학·쇼핑·업무 방문</b>이 모두 포함되기 때문입니다. 옆 동네에서 매일 출근하는 사람도 외지인으로 잡힙니다. 그래서 <b>순수한 여행지 순위로 보기에는 대도시가 과대평가</b>돼요.</p>
<p>여행지로서 어디가 좋은지 보고 싶다면 <b>${SEASON_M}월 성수기 탭</b>을 보세요. 통근 인구는 계절을 타지 않아서 자동으로 걸러집니다.</p>

<h3>4. 성수기 배수(예: 1.54배)는 어떻게 계산했나요</h3>
<p style="text-align:center;background:#f4faf8;border:1px solid #dcefeb;border-radius:10px;padding:13px;font-weight:700;color:#0a6c63;margin:10px 0">
성수기 배수 = ${SEASON_Y}년 ${SEASON_M}월 하루 평균 방문자 ÷ ${SEASON_Y}년 평소 하루 평균 방문자
</p>
<p>예를 들어 <b>경북 울릉군 1.54배</b>는, 울릉군이 ${SEASON_Y}년 ${SEASON_M}월에 <b>그 해 평소보다 하루 1.54배 많은 사람</b>을 받았다는 뜻입니다. 절대 방문자 수가 아니라 <b>'평소 대비 얼마나 붐볐나'</b>라서, 작은 지역도 성수기만 되면 상위에 오를 수 있어요.</p>
<p>기준선이 되는 '평소'는 ${SEASON_Y}년 <b>12개월치를 골고루 표본 추출</b>해 구한 하루 평균입니다. 방문자가 너무 적어 배수가 크게 튀는 곳(하루 평균 5,000명 미만)은 제외했습니다.</p>

<h3>5. 왜 작년 데이터인가요?</h3>
<p>이 데이터는 <b>약 한 달 늦게 공개</b>됩니다(현재 최신 집계일 ${visitors.latest ? String(visitors.latest).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1년 $2월 $3일') : '-'}). 그래서 "지금 ${SEASON_M}월에 어디가 붐비나"를 지연된 최신 데이터로 답하면 <b>엉뚱한 계절의 결과</b>가 나옵니다. 대신 <b>작년 같은 달 실적</b>을 쓰면 계절이 정확히 맞습니다.</p>
<p>한국인·외국인·시·도 랭킹은 계절보다 규모 비교가 목적이라 <b>최신 30일(${trendUpdated})</b>을 그대로 씁니다.</p>

<h3>6. 알아두실 한계</h3>
<ul>
<li>통신·카드 기반 <b>추계치</b>라 실제 관광객 수와 차이가 있습니다.</li>
<li>같은 이름의 시·군·구가 있어(서울 중구·인천 중구 등) <b>시·도를 함께 표기</b>했습니다.</li>
<li>시·군·구 단위라, 한 지역 안에서 어느 명소가 붐볐는지까지는 알 수 없습니다.</li>
</ul>

<h3>📌 데이터 출처</h3>
<p>한국관광공사 <a href="${DL_URL}" target="_blank" rel="noopener">한국관광 데이터랩</a> — 지역별(시군구·시도) 일자별 방문자 수<br>
공공데이터포털 <a href="${DATAGO_URL}" target="_blank" rel="noopener">한국관광공사_관광 빅데이터 정보 서비스</a> (DataLabService) 를 통해 수집<br>
집계 기간: 성수기 랭킹 ${SEASON_Y}년 ${SEASON_M}월 / 방문자 랭킹 ${trendUpdated} · 매주 월요일 자동 갱신</p>
</section>`;

const trendContent = `<main><div class="wrap">
<h1 style="font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:8px 0 4px">🔥 인기 여행지 랭킹</h1>
<p class="note" style="margin-top:0">한국관광공사 관광 빅데이터로 <b>사람이 실제로 많이 간 시·군·구</b>를 정리했어요. 막대를 누르면 그 지역에서 열리는 축제를 바로 볼 수 있습니다.</p>
<div class="datebadge">📅 <b>${SEASON_M}월 성수기</b> 랭킹은 <b>${SEASON_Y}년 ${SEASON_M}월</b> 실적 기준 · <b>한국인·외국인·시도</b> 랭킹은 <b>${trendUpdated}</b> 기준<br><span>방문 데이터는 공공데이터 특성상 약 한 달 늦게 공개돼요. 그래서 계절 랭킹은 작년 같은 달 실적으로 보여드립니다.</span></div>
<div class="rank-tabs" id="trendTabs">
${TREND_TABS.map((t, i) => `<button type="button" data-t="${t.id}"${i === 0 ? ' class="on"' : ''}>${t.label}</button>`).join('')}
</div>
${trendLegend}
${TREND_TABS.map((t, i) => `<section class="trendpane" data-p="${t.id}"${i === 0 ? '' : ' style="display:none"'}>
<h2 class="sec" style="margin-top:6px">${t.label}</h2>
<p class="note" style="margin-top:-4px">${t.desc}</p>
${rankBars(t.list, t.cls, t.mode)}
</section>`).join('\n')}
<h2 class="sec">🗺️ 테마별로 보기</h2>
<p class="note" style="margin-top:-4px">계절 명소는 테마별 랭킹이 따로 있어요. 어디가 붐비고 어디가 한적한지 나눠서 볼 수 있습니다.</p>
<div class="sidonav">${THEMES.filter(x => x.data && x.data.length).map(x => `<a href="/trend/${x.slug}/">${x.emoji} ${x.name}</a>`).join('')}</div>
<h2 class="sec">📍 지역별로 자세히 보기</h2>
<p class="note" style="margin-top:-4px">시·도를 고르면 그 안에서 어느 시·군·구에 사람이 몰리는지, 한국인과 외국인이 어떻게 다른지 볼 수 있어요.</p>
<div class="sidonav">${Object.entries(visitors.bySido || {}).filter(([, o]) => o.total >= 2).map(([x]) => `<a href="/trend/${SIDO_SLUG[x]}/">${esc(x)}</a>`).join('')}</div>
${trendExplain}
</div></main>
<script>
(function(){
  var tabs=document.getElementById('trendTabs'); if(!tabs)return;
  tabs.addEventListener('click',function(e){
    var b=e.target.closest('button[data-t]'); if(!b)return;
    var id=b.getAttribute('data-t');
    tabs.querySelectorAll('button').forEach(function(x){x.classList.toggle('on',x===b);});
    document.querySelectorAll('.trendpane').forEach(function(p){p.style.display=(p.getAttribute('data-p')===id)?'':'none';});
  });
})();
</script>`;
const trendLd = (visitors.kor && visitors.kor.length) ? `<script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org', '@type': 'ItemList', name: '한국인이 많이 가는 여행지 랭킹',
  itemListOrder: 'https://schema.org/ItemListOrderDescending',
  numberOfItems: Math.min(20, visitors.kor.length),
  itemListElement: visitors.kor.slice(0, 20).map(r => ({ '@type': 'ListItem', position: r.rank, name: (r.sido ? r.sido + ' ' : '') + r.name }))
})}</script>` : '';
writePage('trend', layout(
  `인기 여행지 랭킹 — ${SEASON_M}월 성수기, 한국인·외국인이 많이 가는 곳 | ` + SITE_NAME,
  `한국관광공사 관광 빅데이터 기준 인기 여행지 랭킹. ${SEASON_M}월에 평소보다 붐비는 성수기 여행지, 한국인이 많이 가는 시·군·구, 외국인이 많이 가는 곳을 한눈에 보고 그 지역 축제까지 바로 확인하세요.`,
  '/trend/', trendContent, { jsonld: trendLd }));

const TREND_LANG_URLS = [];
// ---------- 다국어 인기 여행지 랭킹 (/{lang}/trend/) ----------
const TREND_L = {
  en: {
    h1: '🔥 Where Koreans and Visitors Actually Go',
    intro: 'Rankings built from Korea Tourism Organization big data — the districts people really visited. Tap a bar to see festivals held there.',
    badge: (Y, M, P) => `The <b>${['','January','February','March','April','May','June','July','August','September','October','November','December'][M]}</b> peak-season ranking uses <b>${['','January','February','March','April','May','June','July','August','September','October','November','December'][M]} ${Y}</b> actuals · the visitor rankings use <b>${P}</b>`,
    badgeNote: 'Visit data is published about a month late, so the seasonal ranking uses the same month of last year.',
    tabs: { season: m => `🌞 Busiest in ${['','January','February','March','April','May','June','July','August','September','October','November','December'][m]}`, kor: '🇰🇷 Where Koreans go', fgn: '🌏 Where visitors go', sido: '🗺️ By province' },
    desc: {
      season: (y, m) => `How much busier a district was in <b>${['','January','February','March','April','May','June','July','August','September','October','November','December'][m]} ${y}</b> compared with its own yearly average — a <b>peak-season multiplier</b>. ×1.5 means 1.5× busier than usual. Beaches, valleys and mountains rise here.`,
      kor: 'By number of <b>domestic visitors from outside the district</b>. Commuting and shopping trips are included, so large metro districts rank high.',
      fgn: 'By number of <b>international visitors</b>. Jung-gu and Jongno-gu in Seoul (Myeongdong, Insadong), Jung-gu in Incheon (airport) and Jeju lead.',
      sido: 'Total visitors (domestic + international) by province.'
    },
    unit: '', times: '×', legend: `Bar length = visit volume · right-hand figure = <b>multiplier</b> on the peak-season tab, <b>30-day visitor total</b> on the others. <a href="#howto">How to read these numbers ↓</a>`, src: 'Source: Korea Tourism Organization «Korea Tourism Data Lab» regional visitor counts (data.go.kr). Estimates based on telecom and card data. Updated weekly.',
    title: m => `Where People Actually Travel in Korea — ${['','January','February','March','April','May','June','July','August','September','October','November','December'][m]} Peak Season Ranking | Chukjemoa`,
    metad: 'Korea travel destination rankings from official tourism big data — peak-season hotspots this month, where Koreans go, and where international visitors go, with festivals in each area.'
  },
  ja: {
    h1: '🔥 実際に人が多く行く場所ランキング',
    intro: '韓国観光公社の観光ビッグデータをもとに、実際に人が多く訪れた市・郡・区をまとめました。バーを押すとその地域のお祭りが見られます。',
    badge: (Y, M, P) => `<b>${M}月</b>の繁忙期ランキングは <b>${Y}年${M}月</b> の実績基準 · 訪問者ランキングは <b>${P}</b> 基準`,
    badgeNote: '訪問データは約1か月遅れて公開されるため、季節ランキングは昨年同月の実績を使っています。',
    tabs: { season: m => `🌞 ${m}月に混む場所`, kor: '🇰🇷 韓国人が多く行く場所', fgn: '🌏 外国人が多く行く場所', sido: '🗺️ 道・広域市別' },
    desc: {
      season: (y, m) => `<b>${y}年${m}月</b>に実際どれだけ人が集まったかを、その年の平常時（年平均）と比べた<b>繁忙期倍率</b>です。×1.5なら普段の1.5倍混んでいたという意味。海水浴場・渓谷・山など季節性の高い場所が上位に来ます。`,
      kor: 'その地域の住民以外の<b>国内訪問者</b>数基準です。通勤・買い物も含まれるため首都圏の大都市が上位に来ます。',
      fgn: '<b>外国人訪問者</b>数基準です。明洞・仁寺洞のあるソウル中区・鍾路区、空港のある仁川中区、済州が強いです。',
      sido: '道・広域市単位の総訪問者（国内＋外国人）です。'
    },
    unit: '', times: '×', legend: `バーの長さ＝訪問規模 · 右の数字＝繁忙期タブは<b>倍率</b>、その他は<b>30日間の延べ訪問者</b>です。<a href="#howto">数字の読み方 ↓</a>`, src: '出典：韓国観光公社「韓国観光データラボ」地域別訪問者数（公共データポータル）。通信・カードデータに基づく推計値です。毎週更新。',
    title: m => `韓国で実際に人が多く行く場所 — ${m}月の繁忙期ランキング | チュクチェモア`,
    metad: '韓国観光公社の観光ビッグデータによる人気旅行先ランキング。今月の繁忙期スポット、韓国人が多く行く場所、外国人が多く行く場所を市・郡・区単位で。'
  },
  es: {
    h1: '🔥 Adónde va realmente la gente en Corea',
    intro: 'Rankings elaborados con los datos oficiales de turismo de Corea — los distritos que la gente visitó de verdad. Pulsa una barra para ver los festivales de esa zona.',
    badge: (Y, M, P) => `El ranking de temporada alta de <b>${['','enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][M]}</b> se basa en datos reales de <b>${['','enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][M]} de ${Y}</b> · los rankings de visitantes, en <b>${P}</b>`,
    badgeNote: 'Los datos de visitas se publican con un mes de retraso, por eso el ranking estacional usa el mismo mes del año pasado.',
    tabs: { season: m => `🌞 Más concurrido en ${['','enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][m]}`, kor: '🇰🇷 Adónde van los coreanos', fgn: '🌏 Adónde van los extranjeros', sido: '🗺️ Por provincia' },
    desc: {
      season: (y, m) => `Cuánto más concurrido estuvo un distrito en <b>${['','enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][m]} de ${y}</b> frente a su propia media anual — un <b>multiplicador de temporada alta</b>. ×1,5 significa 1,5 veces más concurrido de lo habitual. Playas, valles y montañas destacan aquí.`,
      kor: 'Por número de <b>visitantes nacionales de fuera del distrito</b>. Incluye desplazamientos por trabajo y compras, por eso los grandes distritos metropolitanos encabezan la lista.',
      fgn: 'Por número de <b>visitantes internacionales</b>. Destacan Jung-gu y Jongno-gu en Seúl (Myeongdong, Insadong), Jung-gu en Incheon (aeropuerto) y Jeju.',
      sido: 'Visitantes totales (nacionales + internacionales) por provincia.'
    },
    unit: '', times: '×', legend: `Longitud de la barra = volumen de visitas · cifra de la derecha = <b>multiplicador</b> en la pestaña de temporada alta, <b>total de 30 días</b> en las demás. <a href="#howto">Cómo leer estas cifras ↓</a>`, src: 'Fuente: Organización de Turismo de Corea «Korea Tourism Data Lab», visitantes por región (data.go.kr). Estimaciones basadas en datos de telefonía y tarjetas. Actualización semanal.',
    title: m => `Adónde viaja la gente en Corea — Ranking de temporada alta de ${['','enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][m]} | Chukjemoa`,
    metad: 'Ranking de destinos en Corea según los datos oficiales de turismo: puntos de temporada alta de este mes, adónde van los coreanos y adónde van los extranjeros, con los festivales de cada zona.'
  },
  zh: {
    h1: '🔥 韩国人气目的地排行',
    intro: '基于韩国观光公社旅游大数据，整理出人们实际前往最多的市·郡·区。点击条形即可查看当地庆典。',
    badge: (Y, M, P) => `<b>${M}月</b>旺季排行以 <b>${Y}年${M}月</b> 实绩为准 · 访客排行以 <b>${P}</b> 为准`,
    badgeNote: '访问数据约延迟一个月公开，因此季节排行采用去年同月的实绩。',
    tabs: { season: m => `🌞 ${m}月最热闹的地方`, kor: '🇰🇷 韩国人常去的地方', fgn: '🌏 外国人常去的地方', sido: '🗺️ 按道·广域市' },
    desc: {
      season: (y, m) => `将 <b>${y}年${m}月</b> 的实际人流与该年平常水平（年均）相比得出的<b>旺季倍数</b>。×1.5 表示比平时热闹 1.5 倍。海水浴场、溪谷、山岳等季节性强的地方会上榜。`,
      kor: '以<b>非本地居民的国内访客</b>人数为准。因包含通勤与购物出行，首都圈大城市排名靠前。',
      fgn: '以<b>外国访客</b>人数为准。明洞·仁寺洞所在的首尔中区·钟路区、机场所在的仁川中区以及济州名列前茅。',
      sido: '按道·广域市统计的访客总数（国内＋外国）。'
    },
    unit: '', times: '×', legend: `条形长度＝访问规模 · 右侧数字＝旺季标签为<b>倍数</b>，其余为<b>30天访客人次合计</b>。<a href="#howto">数字怎么看 ↓</a>`, src: '数据来源：韩国观光公社《韩国观光数据实验室》地区访客数（公共数据门户）。基于通信与卡片数据的推算值，每周更新。',
    title: m => `韩国人气目的地排行 — ${m}月旺季榜 | 庆典集`,
    metad: '基于韩国观光公社旅游大数据的人气目的地排行：本月旺季热点、韩国人常去与外国人常去的市·郡·区，并可直接查看当地庆典与开市日期。'
  },
  // 번체 — "외국인이 적은 곳 = 로컬" 각도를 전면에 세운다. 재방문객이 원하는 게 그거다.
  tw: {
    h1: '🔥 韓國人自己會去的地方',
    intro: '用韓國觀光公社的觀光大數據整理出「實際上人去最多」的市・郡・區。外國遊客少的地方，通常更有生活感。點擊長條可查看當地慶典。',
    badge: (Y, M, P) => `<b>${M}月</b>旺季排行以 <b>${Y}年${M}月</b> 實績為準 · 訪客排行以 <b>${P}</b> 為準`,
    badgeNote: '訪問資料約延遲一個月公開，因此季節排行採用去年同月的實績。',
    tabs: { season: m => `🌞 ${m}月最熱鬧的地方`, kor: '🇰🇷 韓國人常去的地方', fgn: '🌏 外國人常去的地方', sido: '🗺️ 依道・廣域市' },
    desc: {
      season: (y, m) => `把 <b>${y}年${m}月</b> 的實際人流跟該年平常水準（年平均）相比得出的<b>旺季倍數</b>。×1.5 就是比平常熱鬧 1.5 倍。海水浴場、溪谷、山岳這類季節性強的地方會上榜。`,
      kor: '以<b>非當地居民的國內訪客</b>人次為準。因為包含通勤與購物移動，首都圈大城市排名會偏前。',
      fgn: '以<b>外國訪客</b>人次為準。明洞・仁寺洞所在的首爾中區・鍾路區、機場所在的仁川中區以及濟州名列前茅。<b>反過來說，沒出現在這張榜上的地方，就是外國人少的地方。</b>',
      sido: '依道・廣域市統計的訪客總數（國內＋外國）。'
    },
    unit: '', times: '×', legend: `長條長度＝造訪規模 · 右邊數字＝旺季標籤是<b>倍數</b>，其餘是<b>30天訪客人次合計</b>。<a href="#howto">數字怎麼看 ↓</a>`, src: '資料來源：韓國觀光公社《韓國觀光數據實驗室》地區訪客數（公共資料入口網）。基於通信與信用卡資料的推估值，每週更新。',
    title: m => `韓國人氣旅遊地排行 — ${m}月旺季榜・在地人常去的地方 | Chukjemoa`,
    metad: '用韓國觀光公社觀光大數據做的人氣旅遊地排行：本月旺季熱點、韓國人常去與外國人常去的市・郡・區對照。想避開觀光客、找有生活感的地方時看這個。'
  }
};


Object.entries(visitors.bySido || {}).forEach(([SD, G]) => {
  const slug = SIDO_SLUG[SD]; if (!slug) return;
  // 시군구가 1개뿐인 곳(세종)은 '지역 내 순위'가 성립하지 않아 페이지를 만들지 않는다
  if (!G.total || G.total < 2) return;
  const full = SIDO_FULL[SD] || SD;
  const k1 = G.kor[0], f1 = G.fgn[0], s1 = (G.season || [])[0];
  const diff = k1 && f1 && k1.name !== f1.name;

  // 이 지역 축제(진행중·예정)
  const today = TODAY.replace(/-/g, '');
  const fests = apiFests.filter(f => f.sido === SD && String(f.end || '') >= today)
    .sort((a, b) => String(a.start).localeCompare(String(b.start))).slice(0, 12);
  // 이 지역 계절 명소
  const vv = apiValleys.filter(p => p.sido === SD);
  const mm2 = apiMaple.filter(p => p.sido === SD);
  const ff = apiFlower.filter(p => p.sido === SD);
  const oo = apiOnsen.filter(p => p.sido === SD);
  const R = rlte.bySido[SD] || { hot: [], pairs: [] };

  const tabs = [
    { id: 'kor', label: '🇰🇷 한국인이 많이 가는 곳', cls: '', mode: 'num', list: G.kor.slice(0, 20),
      desc: `${esc(SD)} 안에서 <b>그 지역 주민이 아닌 국내 방문객</b>이 많았던 시·군·구 순위입니다.` },
    { id: 'fgn', label: '🌏 외국인이 많이 가는 곳', cls: 'fgn', mode: 'num', list: G.fgn.slice(0, 20),
      desc: `${esc(SD)} 안에서 <b>외국인 방문자</b>가 많았던 시·군·구 순위입니다. 한국인 순위와 비교해 보세요.` },
    { id: 'season', label: `🌞 ${SEASON_M}월엔 여기가 붐벼요`, cls: 'hot', mode: 'season', list: (G.season || []).slice(0, 20),
      desc: `${SEASON_Y}년 ${SEASON_M}월에 <b>평소보다 몇 배 붐볐는지</b>(성수기 배수)로 매긴 순위입니다.` }
  ].filter(t => t.list.length);

  const insight = (k1 && f1) ? `<div class="insight">
<div class="ins-col"><span class="ins-h">🇰🇷 한국인 1위</span><b>${esc(k1.name)}</b><span class="ins-s">${(k1.num / 10000).toFixed(0)}만명</span></div>
<div class="ins-vs">vs</div>
<div class="ins-col fgn"><span class="ins-h">🌏 외국인 1위</span><b>${esc(f1.name)}</b><span class="ins-s">${(f1.num / 10000).toFixed(0)}만명</span></div>
</div>
<p class="note">${diff
    ? `${esc(SD)}에서는 한국인과 외국인이 <b>서로 다른 곳</b>으로 갑니다. 한국인은 <b>${esc(k1.name)}</b>, 외국인은 <b>${esc(f1.name)}</b>가 1위예요. 현지인이 가는 곳이 궁금하다면 한국인 탭을, 관광객이 몰리는 곳이 궁금하다면 외국인 탭을 보세요.`
    : `${esc(SD)}에서는 한국인과 외국인 모두 <b>${esc(k1.name)}</b>를 가장 많이 찾았습니다.`}${s1 ? ` ${SEASON_M}월 기준으로 평소보다 가장 붐비는 곳은 <b>${esc(s1.name)}</b>(${s1.idx}배)입니다.` : ''}</p>` : '';

  const content = `<main><div class="wrap">
<p class="crumb"><a href="/trend/">🔥 인기 여행지 랭킹</a> › ${esc(full)}</p>
<h1 style="font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:6px 0 4px">${esc(SD)}에서 사람들이 가장 많이 가는 곳</h1>
<p class="note" style="margin-top:0">한국관광공사 관광 빅데이터로 본 <b>${esc(full)}</b> 안 ${G.total}개 시·군·구 방문 순위입니다. 한국인·외국인을 나눠서 보고, 그 지역에서 열리는 축제까지 바로 확인하세요.</p>
<div class="datebadge">📅 <b>${SEASON_M}월 성수기</b>는 <b>${SEASON_Y}년 ${SEASON_M}월</b> 실적 기준 · <b>한국인·외국인</b>은 <b>${trendUpdated}</b> 기준<br><span>방문 데이터는 약 한 달 늦게 공개돼요. <a href="/trend/#howto">숫자 읽는 법 →</a></span></div>
${insight}
<div class="rank-tabs" id="trendTabs">
${tabs.map((t, i) => `<button type="button" data-t="${t.id}"${i === 0 ? ' class="on"' : ''}>${t.label}</button>`).join('')}
</div>
${tabs.map((t, i) => `<section class="trendpane" data-p="${t.id}"${i === 0 ? '' : ' style="display:none"'}>
<h2 class="sec" style="margin-top:6px">${t.label}</h2>
<p class="note" style="margin-top:-4px">${t.desc}</p>
${rankBars(t.list, t.cls, t.mode)}
</section>`).join('\n')}
${R.hot && R.hot.length ? `<h2 class="sec">🔗 ${esc(SD)}에서 함께 많이 가는 곳</h2>
<p class="note" style="margin-top:-4px">한 곳을 방문한 사람들이 같은 여행에서 자주 함께 들른 장소입니다. 동선을 짤 때 참고하세요.</p>
<div class="spotchips">${R.hot.slice(0, 12).map(h => `<a class="spotchip" href="https://search.naver.com/search.naver?query=${encodeURIComponent(h.name)}" target="_blank" rel="noopener">${esc(h.name)}<span>${esc(h.cat || '')}</span></a>`).join('')}</div>` : ''}
${fests.length ? `<h2 class="sec">🎪 ${esc(SD)}에서 열리는 축제 <span style="font-size:.9rem;font-weight:600;color:#9aa3af">${fests.length}곳</span></h2>
<div class="grid">${fests.map(sidoFestCard).join('\n')}</div>
<p style="margin:14px 0 4px"><a href="/search/?sido=${encodeURIComponent(SD)}" style="display:inline-block;background:#0f9d8f;color:#fff;font-weight:800;padding:10px 22px;border-radius:24px">${esc(SD)} 축제 전체 보기 →</a></p>` : ''}
${(vv.length || mm2.length || ff.length || oo.length) ? `<h2 class="sec">🗺️ ${esc(SD)}의 계절 명소</h2>
${vv.length ? `<p class="note" style="margin:10px 0 4px"><b>💧 계곡 ${vv.length}곳</b></p>${spotChips(vv, '💧', '/valley/')}` : ''}
${oo.length ? `<p class="note" style="margin:10px 0 4px"><b>♨️ 온천 ${oo.length}곳</b></p>${spotChips(oo, '♨️', '/onsen/')}` : ''}
${mm2.length ? `<p class="note" style="margin:10px 0 4px"><b>🍁 단풍 명소 ${mm2.length}곳</b></p>${spotChips(mm2, '🍁', '/maple/')}` : ''}
${ff.length ? `<p class="note" style="margin:10px 0 4px"><b>🌸 봄꽃 명소 ${ff.length}곳</b></p>${spotChips(ff, '🌸', '/flower/')}` : ''}` : ''}
${buyBox('festival')}
<h2 class="sec">다른 지역 랭킹 보기</h2>
<div class="sidonav">${Object.keys(visitors.bySido).filter(x => (visitors.bySido[x].total || 0) >= 2).map(x => x === SD
    ? `<span class="on">${esc(x)}</span>`
    : `<a href="/trend/${SIDO_SLUG[x]}/">${esc(x)}</a>`).join('')}</div>
<p class="note" style="margin-top:18px">출처: 한국관광공사 «한국관광 데이터랩» 지역별 방문자 수(공공데이터포털). 통신·카드 기반 추계치입니다. 계산 방식과 한계는 <a href="/trend/#howto">숫자 읽는 법</a>에서 자세히 설명합니다.</p>
</div></main>
<script>
(function(){
  var tabs=document.getElementById('trendTabs'); if(!tabs)return;
  tabs.addEventListener('click',function(e){
    var b=e.target.closest('button[data-t]'); if(!b)return;
    var id=b.getAttribute('data-t');
    tabs.querySelectorAll('button').forEach(function(x){x.classList.toggle('on',x===b);});
    document.querySelectorAll('.trendpane').forEach(function(p){p.style.display=(p.getAttribute('data-p')===id)?'':'none';});
  });
})();
</script>`;
  const ld = `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'ItemList',
    name: `${SD} 인기 여행지 랭킹`, itemListOrder: 'https://schema.org/ItemListOrderDescending',
    numberOfItems: Math.min(20, G.kor.length),
    itemListElement: G.kor.slice(0, 20).map(r => ({ '@type': 'ListItem', position: r.rank, name: SD + ' ' + r.name }))
  })}</script>`;
  writePage('trend/' + slug, layout(
    `${SD} 인기 여행지 랭킹 — 한국인·외국인이 많이 가는 곳 (${SEASON_M}월) | ${SITE_NAME}`,
    `${full} 시·군·구별 방문자 랭킹. 한국인이 많이 가는 곳, 외국인이 많이 가는 곳, ${SEASON_M}월 성수기 지역을 관광 빅데이터로 정리하고 ${SD} 축제·계절 명소까지 한눈에.`,
    // noindex: 고유 콘텐츠 평균 680자짜리 양산형 페이지 20개(지역16+테마4)가 사이트 전체 품질
    // 평가를 끌어내리고 있다(2026-08-08 진단). 색인에서만 빼고 링크는 살린다(follow).
    // 나중에 '이번 주말 ○○ 갈 만한 곳'으로 두껍게 고치면 이 옵션만 지우면 된다.
    `/trend/${slug}/`, content, { jsonld: ld, noindex: true }));
  SIDO_URLS.push(`/trend/${slug}/`);
});

THEMES.forEach(T => {
  if (!T.data || !T.data.length) return;
  const idxMap = seasonIdxMap(T.month);
  // 시군구별 집계
  const byGu = {};
  T.data.forEach(p => {
    if (!p.sido || !p.sigungu) return;
    const k = p.sido + '|' + p.sigungu;
    if (!byGu[k]) byGu[k] = { sido: p.sido, name: p.sigungu, spots: [] };
    byGu[k].spots.push(p.title);
  });
  const all = Object.entries(byGu).map(([k, o]) => ({ ...o, key: k, cnt: o.spots.length, idx: idxMap[k] || 0 }));
  if (!all.length) return;

  const many = [...all].sort((a, b) => b.cnt - a.cnt || a.sido.localeCompare(b.sido)).slice(0, 15)
    .map(r => ({ sido: r.sido, name: r.name, v: r.cnt, spots: r.spots }));
  const busy = all.filter(r => r.idx > 1).sort((a, b) => b.idx - a.idx).slice(0, 15)
    .map(r => ({ sido: r.sido, name: r.name, v: r.idx, spots: r.spots }));
  const manyKeys = new Set([...all].sort((a, b) => b.cnt - a.cnt).slice(0, 5).map(r => r.key));
  const calm = all.filter(r => r.cnt >= 2 && !r.idx && !manyKeys.has(r.key)).sort((a, b) => b.cnt - a.cnt).slice(0, 15)
    .map(r => ({ sido: r.sido, name: r.name, v: r.cnt, spots: r.spots }));

  const chips = rows => rows.slice(0, 6).map(r =>
    `<a class="spotchip" href="${T.listUrl}">${T.emoji} ${esc(r.spots[0])}<span>${esc(r.sido)} ${esc(r.name)}</span></a>`).join('');

  const content = `<main><div class="wrap">
<p class="crumb"><a href="/trend/">🔥 인기 여행지 랭킹</a> › ${T.emoji} ${T.name} 랭킹</p>
<h1 style="font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:6px 0 4px">${T.emoji} 전국 ${T.name} 랭킹 — ${T.month}월엔 어디로 갈까</h1>
<p class="note" style="margin-top:0">${T.lead} 공공데이터 ${T.name} 명소 <b>${T.data.length}곳</b>과 한국관광공사 방문자 데이터를 겹쳐 만들었습니다.</p>
<div class="datebadge">📅 붐빔 정도는 <b>${SBM_YEAR}년 ${T.month}월</b>(${MONTH_SEASON[T.month]}) 실적 기준 · ${T.name} 명소는 한국관광공사 관광정보<br><span>방문 데이터는 약 한 달 늦게 공개돼서, ${T.month}월 상황은 작년 같은 달 실적으로 봅니다. <a href="/trend/#howto">숫자 읽는 법 →</a></span></div>

<h2 class="sec">${T.emoji} ${T.many}</h2>
<p class="note" style="margin-top:-4px">선택지가 많은 곳입니다. 한 지역에서 여러 곳을 둘러보려면 여기가 유리해요.</p>
${themeBars(many, '', '곳')}
<div class="spotchips">${chips(many)}</div>

${busy.length >= 3 ? `<h2 class="sec">🔥 ${T.month}월에 붐비는 ${T.name} 지역</h2>
<p class="note" style="margin-top:-4px">${T.month}월에 평소보다 방문자가 많이 늘어난 지역입니다. 그만큼 인기 있다는 뜻이지만, 주차·숙소는 미리 잡는 게 좋아요.</p>
${themeBars(busy, 'hot', 'x')}
<div class="spotchips">${chips(busy)}</div>` : ''}

${calm.length >= 3 ? `<h2 class="sec">😌 사람이 덜 몰리는 ${T.name} 지역</h2>
<p class="note" style="margin-top:-4px">${T.name} 명소가 2곳 이상 있는데도 ${T.month}월 방문자가 <b>평소 수준에 머무는</b> 지역입니다. 붐비는 걸 싫어하신다면 여기를 보세요.</p>
${themeBars(calm, '', '곳')}
<div class="spotchips">${chips(calm)}</div>` : ''}

${buyBox(T.cp)}

<h2 class="sec">${T.name} 명소 전체 보기</h2>
<p style="margin:6px 0 4px"><a href="${T.listUrl}" style="display:inline-block;background:#0f9d8f;color:#fff;font-weight:800;padding:10px 22px;border-radius:24px">${T.emoji} 전국 ${T.name} ${T.data.length}곳 보러가기 →</a></p>

<h2 class="sec">다른 테마 랭킹</h2>
<div class="sidonav">${THEMES.filter(x => x.data && x.data.length).map(x => x.slug === T.slug
    ? `<span class="on">${x.emoji} ${x.name}</span>`
    : `<a href="/trend/${x.slug}/">${x.emoji} ${x.name}</a>`).join('')}</div>
<h2 class="sec">지역별 랭킹</h2>
<div class="sidonav">${Object.entries(visitors.bySido || {}).filter(([, o]) => o.total >= 2).map(([x]) => `<a href="/trend/${SIDO_SLUG[x]}/">${esc(x)}</a>`).join('')}</div>
<p class="note" style="margin-top:18px">출처: ${T.name} 명소 — 한국관광공사 국문관광정보(공공데이터포털) / 방문자 — 한국관광공사 «한국관광 데이터랩». 통신·카드 기반 추계치이며, 계산 방식은 <a href="/trend/#howto">숫자 읽는 법</a>에 있습니다.</p>
</div></main>`;
  const ld = `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'ItemList', name: `전국 ${T.name} 지역 랭킹`,
    itemListOrder: 'https://schema.org/ItemListOrderDescending', numberOfItems: many.length,
    itemListElement: many.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.sido + ' ' + r.name }))
  })}</script>`;
  writePage('trend/' + T.slug, layout(
    `전국 ${T.name} 랭킹 — ${T.month}월에 붐비는 곳·한적한 곳 | ${SITE_NAME}`,
    `전국 ${T.name} 명소 ${T.data.length}곳을 지역별로 정리. ${T.name}이 많은 지역, ${T.month}월에 사람이 몰리는 지역, 상대적으로 한적한 지역을 관광 빅데이터로 비교해 보세요.`,
    `/trend/${T.slug}/`, content, { jsonld: ld, noindex: true }));   // 위 지역 랭킹과 같은 이유
  THEME_URLS.push(`/trend/${T.slug}/`);
});

// ⚠️ 2026-08-31: 「넥쿨러를 전부 뺐는데 두 페이지에만 남아 있다」를 쫓다가 찾았다.
//    `/trend/gwangju/`·`/trend/jeonnam/`이 **이번 빌드가 만들지 않은 유령 페이지**였다
//    (마지막 생성 8/30 — 방문자 데이터에서 그 시·도가 빠지면 루프가 안 돌고, 옛 HTML은 그대로 서빙된다).
//    /jangteo/ 에 이미 같은 정리 단계를 넣어 뒀는데 /trend/ 엔 없었다.
//    ⭐ 정적 생성기는 «없어진 항목의 폴더»를 안 지운다 — 지난 정보가 URL로 계속 열린다.
{
  const keep = new Set([...SIDO_URLS, ...THEME_URLS].map(u => u.split('/')[2]));
  let gone = 0;
  for (const e of fs.readdirSync(path.join(ROOT, 'trend'), { withFileTypes: true })) {
    if (!e.isDirectory() || keep.has(e.name)) continue;
    fs.rmSync(path.join(ROOT, 'trend', e.name), { recursive: true, force: true });
    console.log('  🗑 유령 페이지 삭제 /trend/' + e.name + '/');
    gone++;
  }
  if (gone) console.log(`  ⚠️ /trend/ 유령 페이지 ${gone}개 삭제 — 이번 빌드가 만들지 않은 폴더입니다`);
}

// ---------- 다국어 랭킹 숫자 해설 ----------
const EXPLAIN_L = {
  en: (Y, M, P, LAT, MN) => `<section class="explain" id="howto">
<h2>📖 How to read these numbers</h2>
<h3>1. What is being counted</h3>
<p>Visitor estimates published by the <b>Korea Tourism Organization</b>, derived from <b>mobile network and card payment data</b>. They are not survey answers or ticket sales — they estimate who actually spent time in an area.</p>
<ul>
<li><b>Residents</b> — people who live in that district. <b>Excluded</b> from these rankings.</li>
<li><b>Domestic visitors from elsewhere</b> — Koreans who do not live there. Shown here as <b>"Koreans"</b>.</li>
<li><b>International visitors</b> — the basis of the <b>"visitors"</b> ranking.</li>
</ul>
<h3>2. Does "17.9M" mean 17.9 million different people?</h3>
<p>No. It is a <b>person-day total</b>: daily counts added up over 30 days. <b>Someone who visits on five days is counted five times.</b> Use it to <b>compare scale between districts</b>, not as a headcount.</p>
<h3>3. Why do big cities like Gangnam-gu top the list?</h3>
<p>Because "visitors from elsewhere" also includes <b>commuting, school, shopping and business trips</b>. Someone who drives in from the next town every morning counts too. So large metro districts are <b>overstated as travel destinations</b>.</p>
<p>For actual travel appeal, use the <b>${MN[M]} peak-season tab</b> — commuters don't change with the seasons, so they cancel out.</p>
<h3>4. How the peak-season multiplier (e.g. ×1.54) is calculated</h3>
<p style="text-align:center;background:#f4faf8;border:1px solid #dcefeb;border-radius:10px;padding:13px;font-weight:700;color:#0a6c63;margin:10px 0">
multiplier = average daily visitors in ${MN[M]} ${Y} ÷ average daily visitors across ${Y}
</p>
<p><b>Ulleung-gun ×1.54</b> means Ulleung-gun received <b>1.54 times its usual daily crowd</b> during ${MN[M]} ${Y}. It measures <b>how much busier than normal</b> a place gets, not raw size — so small towns can rank high in their season.</p>
<p>The "usual" baseline is a daily average sampled evenly across all 12 months of ${Y}. Districts averaging under 5,000 visitors a day are excluded, since tiny bases produce wild multipliers.</p>
<h3>5. Why last year's data?</h3>
<p>This data is <b>published about a month late</b> (latest available day: ${LAT}). Answering "where is busy in ${MN[M]}?" with delayed data would return <b>the wrong season entirely</b>. Using the <b>same month of last year</b> matches the season correctly.</p>
<p>The Koreans / international / province rankings compare scale rather than season, so they use the <b>latest 30 days (${P})</b>.</p>
<h3>6. Limitations worth knowing</h3>
<ul>
<li>These are <b>estimates</b> from telecom and card data, not exact tourist counts.</li>
<li>Several districts share a name (Jung-gu in Seoul and in Incheon), so the <b>province is always shown</b>.</li>
<li>Data is per district — it cannot tell you which specific attraction was busy.</li>
</ul>
<h3>📌 Data source</h3>
<p>Korea Tourism Organization — <a href="${DL_URL}" target="_blank" rel="noopener">Korea Tourism Data Lab</a>, daily visitor counts by district and province<br>
Collected via <a href="${DATAGO_URL}" target="_blank" rel="noopener">Tourism Big Data Service (DataLabService)</a> on Korea's public data portal<br>
Periods: peak season ${MN[M]} ${Y} · visitor rankings ${P} · refreshed automatically every Monday</p>
</section>`,
  ja: (Y, M, P, LAT, MN) => `<section class="explain" id="howto">
<h2>📖 この数字の読み方</h2>
<h3>1. 何を数えた数字か</h3>
<p><b>韓国観光公社</b>が<b>通信キャリアの基地局データとカード決済データ</b>から推計した<b>地域別訪問者数</b>です。アンケートや入場券の集計ではなく、実際にその地域に滞在した人を推定した値です。</p>
<ul>
<li><b>地元住民</b> — その市・郡・区に住む人。ランキングからは<b>除外</b>しています。</li>
<li><b>域外からの国内訪問者</b> — そこに住んでいない韓国人。本サイトでは<b>「韓国人」</b>と表記します。</li>
<li><b>外国人訪問者</b> — <b>「外国人」</b>ランキングの基準です。</li>
</ul>
<h3>2. 「1,787万」は1,787万人が訪れたという意味ですか</h3>
<p>いいえ。<b>延べ人数</b>です。1日ごとの訪問者数を30日分合計した値なので、<b>同じ人が5日訪れれば5人として数えます。</b>実際の人数より大きくなります。<b>地域どうしの規模を比べる</b>目安としてご覧ください。</p>
<h3>3. なぜ江南区・水原市のような大都市が上位なのですか</h3>
<p>「域外からの訪問者」には旅行者だけでなく<b>通勤・通学・買い物・出張</b>も全て含まれるからです。隣町から毎朝通勤する人も1人として数えられます。そのため<b>純粋な旅行先ランキングとしては大都市が過大評価</b>されます。</p>
<p>旅行先として見たい場合は<b>${M}月の繁忙期タブ</b>をご覧ください。通勤人口は季節で変わらないため自動的に相殺されます。</p>
<h3>4. 繁忙期倍率（例：×1.54）の計算方法</h3>
<p style="text-align:center;background:#f4faf8;border:1px solid #dcefeb;border-radius:10px;padding:13px;font-weight:700;color:#0a6c63;margin:10px 0">
繁忙期倍率 ＝ ${Y}年${M}月の1日平均訪問者 ÷ ${Y}年の平常時1日平均訪問者
</p>
<p><b>鬱陵郡 ×1.54</b> は、鬱陵郡が${Y}年${M}月に<b>その年の平常時より1日あたり1.54倍多い人</b>を迎えたという意味です。訪問者の絶対数ではなく<b>「普段よりどれだけ混んだか」</b>なので、小さな地域でも季節になれば上位に来ます。</p>
<p>基準となる「平常時」は${Y}年の12か月分をまんべんなく標本抽出した1日平均です。母数が小さく倍率が大きく振れる地域（1日平均5,000人未満）は除外しました。</p>
<h3>5. なぜ昨年のデータなのですか</h3>
<p>このデータは<b>約1か月遅れて公開</b>されます（現在の最新集計日：${LAT}）。「今の${M}月にどこが混むか」を遅れた最新データで答えると<b>まったく違う季節の結果</b>になります。<b>昨年同月の実績</b>を使えば季節が正確に一致します。</p>
<p>韓国人・外国人・道別ランキングは季節より規模の比較が目的なので、<b>最新30日（${P}）</b>をそのまま使っています。</p>
<h3>6. 知っておきたい限界</h3>
<ul>
<li>通信・カードデータに基づく<b>推計値</b>で、実際の観光客数とは差があります。</li>
<li>同名の市・郡・区があるため（ソウル中区・仁川中区など）、<b>道・広域市を併記</b>しています。</li>
<li>市・郡・区単位のため、地域内のどの名所が混んだかまでは分かりません。</li>
</ul>
<h3>📌 データ出典</h3>
<p>韓国観光公社 <a href="${DL_URL}" target="_blank" rel="noopener">韓国観光データラボ</a> — 地域別（市郡区・道）日別訪問者数<br>
公共データポータル <a href="${DATAGO_URL}" target="_blank" rel="noopener">韓国観光公社_観光ビッグデータ情報サービス</a>（DataLabService）経由で収集<br>
集計期間：繁忙期ランキング ${Y}年${M}月 / 訪問者ランキング ${P} · 毎週月曜に自動更新</p>
</section>`,
  es: (Y, M, P, LAT, MN) => `<section class="explain" id="howto">
<h2>📖 Cómo leer estas cifras</h2>
<h3>1. Qué se está contando</h3>
<p>Estimaciones de visitantes publicadas por la <b>Organización de Turismo de Corea</b>, obtenidas a partir de <b>datos de antenas de telefonía móvil y pagos con tarjeta</b>. No son encuestas ni venta de entradas: estiman quién estuvo realmente en la zona.</p>
<ul>
<li><b>Residentes</b> — quienes viven en ese distrito. <b>Excluidos</b> de estos rankings.</li>
<li><b>Visitantes nacionales de fuera</b> — coreanos que no viven allí. Aquí aparecen como <b>«coreanos»</b>.</li>
<li><b>Visitantes internacionales</b> — base del ranking de <b>«extranjeros»</b>.</li>
</ul>
<h3>2. ¿«17,9M» significa 17,9 millones de personas distintas?</h3>
<p>No. Es un total de <b>personas-día</b>: la suma de los recuentos diarios durante 30 días. <b>Quien visita cinco días cuenta cinco veces.</b> Sirve para <b>comparar la escala entre distritos</b>, no como número de personas.</p>
<h3>3. ¿Por qué encabezan la lista grandes ciudades como Gangnam-gu?</h3>
<p>Porque «visitantes de fuera» incluye también los desplazamientos por <b>trabajo, estudios, compras y negocios</b>. Quien entra cada mañana desde el pueblo vecino también cuenta. Por eso los grandes distritos metropolitanos están <b>sobrevalorados como destinos turísticos</b>.</p>
<p>Para ver el atractivo turístico real, use la pestaña de <b>temporada alta de ${MN[M]}</b>: los desplazamientos diarios no cambian con las estaciones, así que se anulan.</p>
<h3>4. Cómo se calcula el multiplicador de temporada alta (p. ej. ×1,54)</h3>
<p style="text-align:center;background:#f4faf8;border:1px solid #dcefeb;border-radius:10px;padding:13px;font-weight:700;color:#0a6c63;margin:10px 0">
multiplicador = media diaria de visitantes en ${MN[M]} de ${Y} ÷ media diaria de visitantes en todo ${Y}
</p>
<p><b>Ulleung-gun ×1,54</b> significa que Ulleung-gun recibió <b>1,54 veces su afluencia diaria habitual</b> durante ${MN[M]} de ${Y}. Mide <b>cuánto más concurrido de lo normal</b> está un lugar, no su tamaño — por eso municipios pequeños pueden encabezar la lista en su temporada.</p>
<p>La base «habitual» es una media diaria muestreada de forma uniforme en los 12 meses de ${Y}. Se excluyen los distritos con menos de 5.000 visitantes diarios de media, porque una base pequeña dispara el multiplicador.</p>
<h3>5. ¿Por qué datos del año pasado?</h3>
<p>Estos datos se <b>publican con un mes de retraso</b> (último día disponible: ${LAT}). Responder «¿dónde hay ambiente en ${MN[M]}?» con datos retrasados daría <b>resultados de otra estación</b>. Usar el <b>mismo mes del año anterior</b> encaja con la temporada.</p>
<p>Los rankings de coreanos, extranjeros y provincias comparan escala, no estacionalidad, así que usan los <b>últimos 30 días (${P})</b>.</p>
<h3>6. Limitaciones a tener en cuenta</h3>
<ul>
<li>Son <b>estimaciones</b> basadas en datos de telefonía y tarjetas, no recuentos exactos de turistas.</li>
<li>Varios distritos comparten nombre (Jung-gu en Seúl y en Incheon), por eso <b>siempre se indica la provincia</b>.</li>
<li>El dato es por distrito: no indica qué atracción concreta estuvo concurrida.</li>
</ul>
<h3>📌 Fuente de los datos</h3>
<p>Organización de Turismo de Corea — <a href="${DL_URL}" target="_blank" rel="noopener">Korea Tourism Data Lab</a>, visitantes diarios por distrito y provincia<br>
Recopilado mediante el <a href="${DATAGO_URL}" target="_blank" rel="noopener">Servicio de Big Data Turístico (DataLabService)</a> del portal de datos abiertos de Corea<br>
Periodos: temporada alta ${MN[M]} de ${Y} · rankings de visitantes ${P} · actualización automática cada lunes</p>
</section>`,
  zh: (Y, M, P, LAT, MN) => `<section class="explain" id="howto">
<h2>📖 这些数字怎么看</h2>
<h3>1. 统计的是什么</h3>
<p>由<b>韩国观光公社</b>结合<b>通信基站数据与刷卡消费数据</b>推算的<b>各地区访客人数</b>。并非问卷调查或门票统计，而是对实际在该地区停留人群的估算。</p>
<ul>
<li><b>本地居民</b> — 居住在该市·郡·区的人，本排行<b>不计入</b>。</li>
<li><b>外地国内访客</b> — 不住在当地的韩国人，本站标记为<b>「韩国人」</b>。</li>
<li><b>外国访客</b> — <b>「外国人」</b>排行的统计口径。</li>
</ul>
<h3>2.「1787万」是指1787万人来过吗</h3>
<p>不是。这是<b>人次</b>。把每日访客数累加30天所得，<b>同一人来5天就算5人次。</b>因此高于实际人数，请作为<b>地区之间规模比较</b>的参考。</p>
<h3>3. 为什么江南区、水原市这类大城市排在前面</h3>
<p>因为「外地访客」不仅包括游客，还包括<b>通勤、上学、购物、出差</b>。每天从邻近城市通勤的人也会被计入。所以<b>作为纯粹的旅游地排名，大城市被高估了</b>。</p>
<p>若想看旅游吸引力，请看<b>${M}月旺季</b>标签页——通勤人口不随季节变化，会自动被抵消。</p>
<h3>4. 旺季倍数（如 ×1.54）如何计算</h3>
<p style="text-align:center;background:#f4faf8;border:1px solid #dcefeb;border-radius:10px;padding:13px;font-weight:700;color:#0a6c63;margin:10px 0">
旺季倍数 ＝ ${Y}年${M}月日均访客 ÷ ${Y}年平常日均访客
</p>
<p><b>郁陵郡 ×1.54</b> 表示郁陵郡在${Y}年${M}月接待的人流是<b>该年平常水平的1.54倍</b>。衡量的是<b>「比平时热闹多少」</b>而非绝对人数，因此小地方在自己的旺季也能登上榜首。</p>
<p>作为基准的「平常」，取${Y}年12个月均匀抽样得出的日均值。日均访客不足5,000人的地区已剔除，因为基数过小会让倍数剧烈波动。</p>
<h3>5. 为什么用去年的数据</h3>
<p>该数据<b>约延迟一个月公开</b>（当前最新统计日：${LAT}）。若用延迟的最新数据回答「现在${M}月哪里热闹」，得到的会是<b>完全不同季节的结果</b>。改用<b>去年同月实绩</b>，季节才能对得上。</p>
<p>韩国人·外国人·道别排行以规模比较为目的而非季节，因此直接使用<b>最新30天（${P}）</b>。</p>
<h3>6. 需要了解的局限</h3>
<ul>
<li>基于通信与卡片数据的<b>推算值</b>，与实际游客数存在差异。</li>
<li>存在同名的市·郡·区（首尔中区与仁川中区等），故<b>一律标注道·广域市</b>。</li>
<li>统计到市·郡·区一级，无法得知区域内具体哪个景点热闹。</li>
</ul>
<h3>📌 数据来源</h3>
<p>韩国观光公社 <a href="${DL_URL}" target="_blank" rel="noopener">韩国观光数据实验室</a> — 各地区（市郡区·道）每日访客数<br>
经公共数据门户 <a href="${DATAGO_URL}" target="_blank" rel="noopener">韩国观光公社_观光大数据信息服务</a>（DataLabService）采集<br>
统计期间：旺季排行 ${Y}年${M}月 / 访客排行 ${P} · 每周一自动更新</p>
</section>`,
  tw: (Y, M, P, LAT, MN) => `<section class="explain" id="howto">
<h2>📖 這些數字怎麼看</h2>
<h3>1. 統計的是什麼</h3>
<p><b>韓國觀光公社</b>公開的訪客推估值，來源是<b>通信與信用卡資料</b>。不是問卷、也不是門票數，而是推估「實際上有多少人待在那個地區」。</p>
<ul>
<li><b>韓國人</b>：非該地區居民的國內訪客</li>
<li><b>外國人</b>：使用國外電信漫遊或外國卡的訪客</li>
<li>單位是<b>人次</b> — 同一個人去兩次算兩次</li>
</ul>
<h3>2. 為什麼首爾・京畿總是在前面</h3>
<p>因為「外地訪客」不只有觀光客，還包含<b>通勤、通學、購物、出差</b>。每天從鄰近城市通勤的人也會被算進去。所以<b>單看這張榜，大城市是被高估的</b>。</p>
<p>想看純粹的旅遊吸引力，請看 <b>${M}月旺季</b> 分頁 — 通勤人口不隨季節變動，會自動被抵銷。</p>
<h3>3. 想找「觀光客少的地方」的話</h3>
<p>這是重點。<b>外國人榜上沒出現的地區，就是外國遊客少的地方。</b>首爾中區（明洞）、鍾路區（仁寺洞）、仁川中區（機場）、濟州以外的地方，多半還維持著在地生活的樣子。第二次、第三次來韓國的話，可以用這張榜<b>反過來挑</b>。</p>
<h3>4. 旺季倍數（例如 ×1.54）怎麼算</h3>
<p style="text-align:center;background:#f4faf8;border:1px solid #dcefeb;border-radius:10px;padding:13px;font-weight:700;color:#0a6c63;margin:10px 0">
旺季倍數 ＝ ${Y}年${M}月的日均訪客 ÷ ${Y}年平常的日均訪客
</p>
<p><b>鬱陵郡 ×1.54</b> 表示鬱陵郡在 ${Y}年${M}月的人流是<b>該年平常水準的 1.54 倍</b>。衡量的是<b>「比平常熱鬧多少」</b>而不是絕對人數，所以小地方在自己的旺季也能排第一。</p>
<p>作為基準的「平常」，是用 ${Y} 年 12 個月平均抽樣得到的日均值。日均訪客不到 5,000 人的地區已排除，因為母數太小會讓倍數劇烈跳動。</p>
<h3>5. 為什麼用去年的資料</h3>
<p>這份資料<b>大約延遲一個月才公開</b>（目前最新統計日：${LAT}）。如果用延遲的最新資料回答「現在 ${M} 月哪裡熱鬧」，得到的會是<b>完全不同季節的答案</b>。改用<b>去年同月的實績</b>，季節才對得上。</p>
<p>韓國人・外國人・道別排行是為了比較規模而非季節，所以直接使用<b>最新 30 天（${P}）</b>。</p>
<h3>6. 要知道的限制</h3>
<ul>
<li>基於通信與信用卡資料的<b>推估值</b>，與實際旅客數有落差。</li>
<li>有同名的市・郡・區（首爾中區與仁川中區等），所以<b>一律標註道・廣域市</b>。</li>
<li>統計只到市・郡・區層級，看不出區域內具體哪個景點熱鬧。</li>
</ul>
<h3>📌 資料來源</h3>
<p>韓國觀光公社 <a href="${DL_URL}" target="_blank" rel="noopener">韓國觀光數據實驗室</a> — 各地區（市郡區・道）每日訪客數<br>
透過公共資料入口網 <a href="${DATAGO_URL}" target="_blank" rel="noopener">韓國觀光公社_觀光大數據資訊服務</a>（DataLabService）採集<br>
統計期間：旺季排行 ${Y}年${M}月 / 訪客排行 ${P} · 每週一自動更新</p>
</section>`
};

// 지역명: 로마자 + 한글 병기 (외국인이 현지에서 검색·길찾기 할 때 한글이 실제로 도움됨)
function bilingual(name) {
  return `${esc(romanizeRegion(name))} <span class="kr">${esc(name)}</span>`;
}
// 로마자 지명이 해당 언어 축제 데이터(제목·주소)에 실제로 존재할 때만 검색 딥링크를 건다.
// (영문·서문 주소는 로마자, 일문·중문 주소는 가나/한자라 매칭이 안 됨)
function langSearchLink(lang, name) {
  const base = romanizeRegion(name).split(' ').pop().split('-')[0];
  if (base.length < 3) return `/${lang}/search/`;
  const k = base.toLowerCase();
  // 종료되지 않은 축제가 있을 때만 딥링크 (검색 기본값이 '지난 축제 제외'라 0건 착지 방지)
  const today = TODAY.replace(/-/g, '');
  const hit = (LANG_DATA[lang] || []).some(f =>
    String(f.end || '') >= today &&
    (String(f.title || '').toLowerCase().includes(k) || String(f.addr || '').toLowerCase().includes(k)));
  return hit ? `/${lang}/search/?kw=${encodeURIComponent(base)}` : `/${lang}/search/`;
}
function bigNum(n, lang) {
  return (lang === 'ja' || lang === 'zh')
    ? (n / 10000).toFixed(0) + '万'
    : (n / 1000000).toFixed(1) + 'M';
}
function rankBarsLang(list, cls, mode, lang, L) {
  if (!list || !list.length) return '<p class="note">-</p>';
  const isS = mode === 'season';
  const top = isS ? list[0].idx : list[0].num;
  const span = isS ? Math.max(0.01, top - 1) : top;
  return `<div class="ranklist">` + list.map(r => {
    const v = isS ? (r.idx - 1) : r.num;
    const w = Math.max(6, Math.min(100, Math.round(v / span * 100)));
    const medal = r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank;
    const label = r.sido ? `${bilingual(r.sido)} ${bilingual(r.name)}` : bilingual(r.name);
    const val = isS ? `<em>${L.times}${r.idx}</em>` : bigNum(r.num, lang);
    return `<div class="rankrow wide ${cls}"><div class="no">${medal}</div>`
      + `<a class="nm" href="${langSearchLink(lang, r.name)}">${label}</a>`
      + `<div class="bar"><i style="width:${w}%"></i></div>`
      + `<div class="val">${val}</div></div>`;
  }).join('') + `</div>`;
}

LANGS.forEach(lang => {
  if (!LANG_DATA[lang] || !LANG_DATA[lang].length) return;
  if (!visitors.kor || !visitors.kor.length) return;
  const L = TREND_L[lang]; if (!L) return;
  const M = SEASON_M, Y = SEASON_Y;
  const tabs = [
    { id: 'season', label: L.tabs.season(M), cls: 'hot', mode: 'season', list: SEASON_LIST, desc: L.desc.season(Y, M) },
    { id: 'kor', label: L.tabs.kor, cls: '', mode: 'num', list: visitors.kor || [], desc: L.desc.kor },
    { id: 'fgn', label: L.tabs.fgn, cls: 'fgn', mode: 'num', list: visitors.fgn || [], desc: L.desc.fgn },
    { id: 'sido', label: L.tabs.sido, cls: '', mode: 'num', list: visitors.sido || [], desc: L.desc.sido }
  ];
  const MN = (lang === 'es')
    ? ['','enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']
    : ['','January','February','March','April','May','June','July','August','September','October','November','December'];
  const LATD = visitors.latest ? String(visitors.latest).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1.$2.$3') : '-';
  L.explainHtml = EXPLAIN_L[lang](Y, M, trendUpdated, LATD, MN);
  const content = `<main><div class="wrap">
<style>.rankrow .kr{font-weight:600;opacity:.72;font-size:.86em}</style>
<h1 style="font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:8px 0 4px">${L.h1}</h1>
<p class="note" style="margin-top:0">${L.intro}</p>
<div class="datebadge">📅 ${L.badge(Y, M, trendUpdated)}<br><span>${L.badgeNote}</span></div>
<div class="rank-tabs" id="trendTabs">
${tabs.map((t, i) => `<button type="button" data-t="${t.id}"${i === 0 ? ' class="on"' : ''}>${t.label}</button>`).join('')}
</div>
<p class="ranklegend">${L.legend}</p>
${tabs.map((t, i) => `<section class="trendpane" data-p="${t.id}"${i === 0 ? '' : ' style="display:none"'}>
<h2 class="sec" style="margin-top:6px">${t.label}</h2>
<p class="note" style="margin-top:-4px">${t.desc}</p>
${rankBarsLang(t.list, t.cls, t.mode, lang, L)}
</section>`).join('\n')}
${L.explainHtml}
</div></main>
<script>
(function(){
  var tabs=document.getElementById('trendTabs'); if(!tabs)return;
  tabs.addEventListener('click',function(e){
    var b=e.target.closest('button[data-t]'); if(!b)return;
    var id=b.getAttribute('data-t');
    tabs.querySelectorAll('button').forEach(function(x){x.classList.toggle('on',x===b);});
    document.querySelectorAll('.trendpane').forEach(function(p){p.style.display=(p.getAttribute('data-p')===id)?'':'none';});
  });
})();
</script>`;
  const alts = [{ hreflang: 'ko', href: '/trend/' }]
    .concat(LANGS.filter(l => LANG_DATA[l] && LANG_DATA[l].length && TREND_L[l])
      .map(l => ({ hreflang: l === 'zh' ? 'zh-Hans' : l, href: '/' + l + '/trend/' })))
    .concat([{ hreflang: 'x-default', href: '/trend/' }]);
  writePage(lang + '/trend', layout(L.title(M), L.metad, `/${lang}/trend/`, content, { lang, alternates: alts }));
  TREND_LANG_URLS.push(`/${lang}/trend/`);
});

// ---------- 여행 비용 계산기 (/trip-cost/) ----------
const tripCostContent = `<main><div class="wrap">
<style>
.tc-wrap{max-width:720px;margin:0 auto}
.tc-h1{font-size:1.5rem;font-weight:900;letter-spacing:-.02em;margin:8px 0 4px}
.tc-sub{color:#6b7280;font-size:.95rem;margin-bottom:16px}
.tc-card{background:#fff;border-radius:16px;box-shadow:0 3px 14px rgba(31,41,55,.08);padding:20px;margin-bottom:16px}
.tc-row{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.tc-field{flex:1;min-width:180px}
.tc-field label{display:block;font-weight:800;font-size:.9rem;color:#374151;margin-bottom:6px}
.tc-field input{width:100%;padding:12px 14px;border:1.5px solid #ffd9cf;border-radius:12px;font-size:1rem;font-family:inherit;background:#fff8f6;box-sizing:border-box}
.tc-adv{margin:6px 0 4px}
.tc-adv summary{cursor:pointer;font-weight:700;font-size:.88rem;color:#e0502f;list-style:none}
.tc-adv summary::-webkit-details-marker{display:none}
.tc-adv .tc-row{margin-top:12px}
.tc-adv input{font-size:.92rem;padding:10px 12px}
.tc-adv label{font-size:.82rem}
.tc-btn{width:100%;background:#ff5a3c;color:#fff;border:none;border-radius:14px;padding:15px;font-weight:800;font-size:1.05rem;cursor:pointer;font-family:inherit;box-shadow:0 6px 18px rgba(255,90,60,.35)}
.tc-btn:disabled{opacity:.6;cursor:default}
.tc-res{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:4px}
@media(max-width:560px){.tc-res{grid-template-columns:1fr}}
.tc-box{border-radius:14px;padding:18px;border:2px solid}
.tc-box.car{border-color:#ffd9cf;background:#fff8f6}
.tc-box.pt{border-color:#cfe7f2;background:#f2f9fc}
.tc-box .mode{font-weight:800;font-size:.95rem;margin-bottom:2px}
.tc-box .amt{font-size:1.7rem;font-weight:900;letter-spacing:-.02em}
.tc-box.car .amt{color:#e0502f}.tc-box.pt .amt{color:#0c6d9c}
.tc-box .sub{font-size:.82rem;color:#6b7280;margin-top:2px}
.tc-break{background:#f9fafb;border-radius:12px;padding:14px 16px;margin-top:14px;font-size:.88rem;color:#374151;line-height:1.7}
.tc-break b{color:#111827}
.tc-verdict{text-align:center;font-weight:800;margin-top:14px;font-size:1.02rem}
.tc-note{color:#9ca3af;font-size:.8rem;margin-top:10px;line-height:1.6}
.tc-err{color:#dc2626;font-weight:700;padding:12px;text-align:center}
</style>
<div class="tc-wrap">
<h1 class="tc-h1">🧮 여행 비용 계산기 — 자동차 vs 대중교통</h1>
<p class="tc-sub">출발지와 도착지를 넣으면 <b>자동차(연료+통행료+주차)</b>와 <b>대중교통(요금)</b> 비용을 비교해 드려요. 어떻게 계산했는지도 다 보여드립니다.</p>
<div class="tc-card">
<div class="tc-row">
<div class="tc-field"><label>출발지</label><input id="tcFrom" type="text" placeholder="예: 서울역, 강남역, 수원시청"></div>
<div class="tc-field"><label>도착지</label><input id="tcTo" type="text" placeholder="예: 보령머드축제, 해운대, 가평"></div>
</div>
<details class="tc-adv"><summary>⚙️ 계산 기준 바꾸기 (연비·유가·주차)</summary>
<div class="tc-row">
<div class="tc-field"><label>연비 (km/L)</label><input id="tcKmpl" type="number" value="12" min="1"></div>
<div class="tc-field"><label>유가 (원/L)</label><input id="tcFuel" type="number" value="1700" min="1"></div>
<div class="tc-field"><label>주차비 (원)</label><input id="tcPark" type="number" value="0" min="0"></div>
</div></details>
<button id="tcGo" class="tc-btn">비용 계산하기</button>
</div>
<div id="tcOut"></div>
<section class="explain" style="margin-top:26px">
<h2>🧮 여행 비용, 어떻게 계산하나요</h2>
<h3>무엇을 비교해 주나요</h3>
<p>출발지에서 목적지까지 <b>자동차로 갈 때</b>와 <b>대중교통으로 갈 때</b>의 편도 비용을 나란히 보여드립니다. 자동차는 연료비에 통행료와 주차비를 더하고, 대중교통은 실제 요금을 가져옵니다. 기차 구간이 있으면 KTX 운임도 함께 계산합니다.</p>
<h3>자동차 비용은 이렇게 나옵니다</h3>
<p style="text-align:center;background:#f4faf8;border:1px solid #dcefeb;border-radius:10px;padding:13px;font-weight:700;color:#0a6c63;margin:10px 0">
자동차 비용 = (주행거리 ÷ 연비) × 유가 + 통행료 + 주차비
</p>
<p>주행거리와 통행료는 실제 내비게이션 경로를 기준으로 합니다. 연비는 12km/L, 유가는 1,700원/L을 기본값으로 두었는데, <b>'계산 기준 바꾸기'</b>를 열면 본인 차에 맞게 고칠 수 있습니다. 경차나 하이브리드라면 연비를 올리고, 대형차라면 낮춰서 계산해 보세요.</p>
<h3>대중교통은 어떻게 되나요</h3>
<p>시내 구간은 버스·지하철 최적 경로의 실제 요금을, 시외 구간은 시외버스 실요금을 우선 사용합니다. 요금 데이터가 없는 구간은 거리를 기준으로 추정하며, 이 경우 화면에 '거리 추정'이라고 표시됩니다. 기차역이 가까우면 KTX 운임표 기준 요금도 같이 보여드립니다.</p>
<h3>왜 실제와 다를 수 있나요</h3>
<p>유가는 매일 바뀌고, 통행료는 차종에 따라 다릅니다. 정체가 심하면 연료가 더 들고, 주말·명절에는 대중교통 요금이 달라지기도 합니다. 그래서 이 계산은 <b>'자동차가 나을까, 대중교통이 나을까'를 가늠하는 용도</b>로 보시는 게 맞습니다. 정확한 금액이 필요하면 각 운송사 앱에서 확인하세요.</p>
<h3>혼자 가면? 넷이 가면?</h3>
<p>여기 나오는 금액은 <b>편도 1대·1인 기준</b>입니다. 자동차는 몇 명이 타든 비용이 같지만 대중교통은 인원수만큼 곱해야 합니다. 그래서 <b>혼자면 대중교통, 셋 이상이면 자동차</b>가 유리해지는 경우가 많습니다. 왕복이라면 두 배로 보시면 됩니다.</p>
<h3>축제에 갈 때는 계산이 한 번 더 뒤집힙니다</h3>
<p>평소 이동이라면 위 계산으로 충분한데, <b>축제는 사정이 다릅니다.</b> 금액에는 안 잡히지만 실제로는 크게 갈리는 것이 세 가지 있습니다.</p>
<ul>
<li><b>주차장이 축제장에서 멉니다.</b> 규모가 큰 축제는 임시주차장을 외곽에 두고 셔틀로 실어 나르는 경우가 많습니다. 계산기의 주차비 기본값이 0원인 이유도 이것 — 무료인 곳이 많은 대신 걷거나 셔틀을 타야 합니다. 유료 주차장을 쓸 생각이라면 <b>'계산 기준 바꾸기'</b>에서 주차비를 직접 넣어 보세요.</li>
<li><b>교통 통제가 걸립니다.</b> 불꽃축제·거리 퍼레이드처럼 하루 저녁에 몰리는 축제는 주변 도로를 막습니다. 이때는 자동차가 싸도 대중교통이 빠릅니다. 시간을 돈으로 환산하면 결과가 뒤집히는 구간입니다.</li>
<li><b>돌아오는 길이 더 막힙니다.</b> 폐막 시각에 사람이 한꺼번에 빠져나가기 때문에, 왕복을 단순히 두 배로 보면 실제보다 낙관적입니다.</li>
</ul>
<p>정리하면 — <b>사람이 적게 오는 축제·먼 거리·여럿이 간다</b>면 자동차, <b>도심 축제·혼자나 둘·저녁 축제</b>라면 대중교통 쪽이 대체로 낫습니다. 가려는 축제가 얼마나 붐비는지는 <a href="/hot/">요즘 어디 가지</a>에서 지역별 붐빔 배수로 확인하실 수 있습니다.</p>
<h3>자주 묻는 것</h3>
<p><b>왜 어떤 구간은 '요금 정보 없음'이라고 나오나요?</b><br>시외버스와 기차(KTX 등) 요금은 저희가 쓰는 대중교통 데이터에 들어 있지 않습니다. 없는 요금을 그럴듯하게 지어내지 않고 그대로 '없음'이라고 표시합니다. 이때는 코레일·시외버스 앱에서 확인하시는 게 정확합니다.</p>
<p><b>왕복 비용은 왜 안 보여주나요?</b><br>편도만 계산하고 두 배는 직접 하시게 두었습니다. 당일치기가 아니라 하루 자고 오거나, 갈 때만 차를 쓰는 경우가 흔해서 자동으로 두 배를 매기면 오히려 틀린 숫자가 되기 때문입니다.</p>
<p><b>전기차인데 어떻게 넣나요?</b><br>연비와 유가 칸을 각각 <b>전비(km/kWh)</b>와 <b>충전요금(원/kWh)</b>으로 바꿔 넣으시면 같은 식으로 계산됩니다. 공식 자체가 「거리 ÷ 효율 × 단가」라 단위만 맞추면 그대로 통합니다.</p>
</section>
<p class="tc-note">거리·통행료는 카카오내비, 대중교통 요금은 ODsay 기준입니다. 실제 요금은 차종·유종·실시간 유가·할인·정체 등에 따라 달라질 수 있어 <b>비교 참고용</b>입니다. 시외버스·기차(KTX 등) 요금은 ODsay가 제공하지 않아 <b>요금 정보 없음</b>으로 표시돼요. 이땐 코레일·시외버스 앱에서 확인하세요.</p>
</div>
</div></main>
<script>
(function(){
var out=document.getElementById('tcOut');var btn=document.getElementById('tcGo');
function won(n){return (n||0).toLocaleString()+'원';}
function run(){
  var from=document.getElementById('tcFrom').value.trim();var to=document.getElementById('tcTo').value.trim();
  if(!from||!to){out.innerHTML='<div class="tc-err">출발지와 도착지를 모두 입력해주세요.</div>';return;}
  try{localStorage.setItem('cjm_from',from);}catch(e){}
  var kmpl=document.getElementById('tcKmpl').value||12;var fuel=document.getElementById('tcFuel').value||1700;var park=document.getElementById('tcPark').value||0;
  btn.disabled=true;btn.textContent='계산 중…';out.innerHTML='';
  var qs='?from='+encodeURIComponent(from)+'&to='+encodeURIComponent(to)+'&kmpl='+kmpl+'&fuel='+fuel+'&parking='+park;
  fetch('/api/tripcost'+qs).then(function(r){return r.json();}).then(function(d){
    // 서버는 ODsay 를 못 부른다(데이터센터 IP 차단) → 브라우저에서 직접 채운다
    if(d.error||!d.car||!d.geo||!window.cjmOdsay)return d;
    return window.cjmOdsay(d.geo.ox,d.geo.oy,d.geo.dx,d.geo.dy).then(function(t){
      if(t&&t.fare){d.transit=t;d.intercity=null;d.diff=d.car.total-t.fare;}
      return d;
    });
  }).then(function(d){
    btn.disabled=false;btn.textContent='비용 계산하기';
    if(d.error){out.innerHTML='<div class="tc-err">'+d.error+'</div>';return;}
    var car=d.car;var pt=d.transit;
    var html='<div class="tc-card">';
    html+='<div style="font-size:.9rem;color:#6b7280;margin-bottom:10px">📍 <b>'+d.from.name+'</b> → <b>'+d.to.name+'</b> · 자동차 '+car.distanceKm+'km·'+car.durationMin+'분</div>';
    html+='<div class="tc-res">';
    html+='<div class="tc-box car"><div class="mode">🚗 자동차</div><div class="amt">'+won(car.total)+'</div><div class="sub">편도 기준</div></div>';
    var ptCost=null;
    if(pt&&pt.fare){ptCost=pt.fare;html+='<div class="tc-box pt"><div class="mode">🚌 대중교통</div><div class="amt">'+won(pt.fare)+'</div><div class="sub">'+pt.durationMin+'분'+(pt.transfer?' · 환승 '+pt.transfer+'회':'')+'</div></div>';}
    else if(d.intercityBus){var ib=d.intercityBus;ptCost=ib.fare;html+='<div class="tc-box pt"><div class="mode">🚌 시외버스</div><div class="amt">'+won(ib.fare)+'</div><div class="sub">'+(ib.grade?ib.grade+' · ':'')+ib.dep+'→'+ib.arr+' 터미널</div></div>';}
    else if(d.intercity){var ic=d.intercity;ptCost=ic.busEstimate;html+='<div class="tc-box pt"><div class="mode">🚌 '+(ic.busLabel||'대중교통')+'</div><div class="amt">'+won(ic.busEstimate)+'</div><div class="sub">거리 추정 · <a href="'+ic.routeSearch+'" target="_blank" rel="noopener" style="color:#0c6d9c;font-weight:700">정확히 🔎</a></div></div>';}
    else html+='<div class="tc-box pt"><div class="mode">🚌 대중교통</div><div class="amt" style="font-size:1.05rem">경로 없음</div><div class="sub">안내 어려움</div></div>';
    if(d.ktx){var k=d.ktx;html+='<div class="tc-box ktx" style="border:2px solid #d8c9ef;border-radius:14px;padding:18px;background:#f7f3fd"><div class="mode" style="font-weight:800;font-size:.95rem">🚄 KTX</div><div class="amt" style="font-size:1.7rem;font-weight:900;color:#6d28d9">'+won(k.fare)+'</div><div class="sub" style="font-size:.82rem;color:#6b7280;margin-top:2px">'+k.depStation+'역→'+k.arrStation+'역'+((k.depKm||k.arrKm)?' · 역까지 '+k.depKm+'/'+k.arrKm+'km':'')+'</div></div>';}
    html+='</div>';
    html+='<div class="tc-break"><b>🧮 이렇게 계산했어요</b><br>· 자동차: '+car.formula+'<br>· 기준: 연비 '+d.assumptions.kmpl+'km/L, 유가 '+won(d.assumptions.fuelPrice)+'/L'+(d.assumptions.parking?', 주차 '+won(d.assumptions.parking):'')+((pt&&pt.fare)?'<br>· 대중교통: ODsay 최적경로 요금':(d.intercityBus?'<br>· 시외버스: 국토부 TAGO 실요금('+(d.intercityBus.grade||'')+', '+d.intercityBus.dep+'~'+d.intercityBus.arr+' 터미널)':(d.intercity?'<br>· 대중교통: 거리 추정(요금 데이터 없어 근사)':'')))+(d.ktx?'<br>· KTX: 한국철도공사 운임표 '+d.ktx.depStation+'~'+d.ktx.arrStation:'')+'</div>';
    var opts=[{n:'🚗 자동차',c:car.total}];
    if(ptCost!=null)opts.push({n:(pt&&pt.fare)?'🚌 대중교통':('🚌 '+((d.intercity&&d.intercity.busLabel)||'대중교통')+'(추정)'),c:ptCost});
    if(d.ktx)opts.push({n:'🚄 KTX',c:d.ktx.fare});
    opts.sort(function(a,b){return a.c-b.c;});
    if(opts.length>1)html+='<div class="tc-verdict">가장 저렴: '+opts[0].n+' '+won(opts[0].c)+'</div>';
    html+='</div>';
    html+=${JSON.stringify(buyBox('tripcost'))};
    out.innerHTML=html;
  }).catch(function(){btn.disabled=false;btn.textContent='비용 계산하기';out.innerHTML='<div class="tc-err">계산에 실패했어요. 잠시 후 다시 시도해주세요.</div>';});
}
btn.addEventListener('click',run);
document.getElementById('tcTo').addEventListener('keydown',function(e){if(e.key==='Enter')run();});
document.getElementById('tcFrom').addEventListener('keydown',function(e){if(e.key==='Enter')run();});
(function(){
  var qp=new URLSearchParams(location.search);
  var qTo=qp.get('to'),qFrom=qp.get('from');
  var eF=document.getElementById('tcFrom'),eT=document.getElementById('tcTo');
  try{var sv=localStorage.getItem('cjm_from');if(sv)eF.value=sv;}catch(e){}
  if(qFrom)eF.value=qFrom;
  if(qTo)eT.value=qTo;
  if(qTo&&eF.value.trim())run();
})();
})();
</script>`;
writePage('trip-cost', layout('여행 비용 계산기 — 자동차 vs 대중교통 비용 비교 | ' + SITE_NAME, '축제·여행지까지 자동차(연료+통행료+주차)와 대중교통 비용을 비교 계산. 출발지·도착지만 넣으면 끝. 계산 과정도 투명하게 공개.', '/trip-cost/', tripCostContent));

// ---------- 전국 명산 /mountains/ + 다국어 ----------
// 요즘 외국인의 한국 등산 수요가 늘고 있는데, 산 목록 자체는 어디에나 있다.
// 우리만 할 수 있는 건 "그 산이 있는 지역이 지금 붐비는가 / 외국인이 많은가"를 얹는 것.
// 관광 빅데이터(visitors.json)를 시군구 코드로 조인해서 붐빔 지표를 붙인다.
const MOUNTAIN_URLS = [];
{
  const MT = {};
  ['ko', 'en', 'ja', 'zh', 'tw'].forEach(l => {
    try { MT[l] = JSON.parse(fs.readFileSync(path.join(ROOT, `data/mountains_${l}.json`), 'utf8')); }
    catch (e) { MT[l] = []; }
  });
  // 시군구 코드 → 10월 성수기 배수 / 외국인 상위 여부
  const OCT = {}; ((visitors.seasonByMonth && visitors.seasonByMonth.months && visitors.seasonByMonth.months['10']) || [])
    .forEach(r => { OCT[r.code] = r.idx; });
  const FGN = {}; (visitors.fgn || []).forEach(r => { FGN[r.code] = r.rank; });
  const KOR = {}; (visitors.kor || []).forEach(r => { KOR[r.code] = r.rank; });

  const ML = {
    ko: { h1: '⛰️ 전국 명산', sub: n => `공공데이터(한국관광공사) 기반 전국 산 ${n}곳 — 어느 산이 단풍철에 붐비고 어디가 한적한지까지 함께 봅니다.`,
      title: n => `전국 명산 ${n}곳 — 단풍철 붐비는 산·한적한 산 | ${SITE_NAME}`,
      desc: n => `전국 산 ${n}곳을 지역별로. 한국관광공사 공공데이터 기반 정보에 관광 빅데이터로 본 "10월 성수기 배수"와 외국인 방문 지표를 더했습니다.`,
      all: '전체 지역', kw: '산 이름·주소 검색', reset: '초기화', cnt: n => `총 ${n}곳`,
      none: '조건에 맞는 산이 없어요. 지역을 바꿔보세요.',
      oct: v => `🍁 10월엔 이 지역이 평소의 ×${v}배`, quiet: '🤫 외국인 발길이 적은 편',
      busy: '🌏 외국인이 많이 찾는 지역', korbusy: '🇰🇷 한국인이 많이 찾는 지역',
      walkCta: '이 지역 걷기길 보기 →', walkH: '산 말고 완만한 길을 찾는다면',
      note: '데이터 출처: 한국관광공사(공공데이터포털) 관광지 정보 · 붐빔 지표는 한국관광공사 「한국관광 데이터랩」 지역별 방문자 수를 시·군·구 단위로 조인한 것입니다. 산 자체가 아니라 <b>그 산이 속한 시·군·구</b>의 수치라는 점에 유의하세요. 등산로 상태·입산 통제·기상은 반드시 국립공원공단·산림청·지자체 공지를 확인하시기 바랍니다.',
      hundred: '❄️ 겨울 눈꽃·상고대·설경 산행지는 <a href="/winter/snow-mountain/">겨울 산행 페이지</a>에 따로 모아 두었습니다.<br>※ 산림청이 2002년 세계 산의 해를 기념해 선정한 「100대 명산」 공식 목록은 <a href="https://www.forest.go.kr/kfsweb/kfi/kfs/foreston/main/contents/FmmntSrch/selectFmmntSrchList.do?mn=AR02_02_05_01" target="_blank" rel="noopener nofollow">산림청 홈페이지</a>에서 확인하실 수 있습니다.' },
    en: { h1: '⛰️ Mountains of Korea', sub: n => `${n} mountains across South Korea — with a crowd index showing which areas fill up in autumn and which stay quiet.`,
      title: n => `Mountains of Korea — ${n} Peaks, Crowded vs Quiet in Autumn | Chukjemoa`,
      desc: n => `Browse ${n} mountains across South Korea by region. Official Korea Tourism Organization data plus a peak-season multiplier and foreign-visitor index from tourism big data.`,
      all: 'All regions', kw: 'Search by name or address', reset: 'Reset', cnt: n => `${n} mountains`,
      none: 'No mountains match. Try another region.',
      oct: v => `🍁 ×${v} busier than usual in October`, quiet: '🤫 Few foreign visitors here',
      busy: '🌏 Popular with foreign visitors', korbusy: '🇰🇷 Popular with Koreans',
      walkCta: 'See walking trails in this region →', walkH: 'Prefer a gentler walk?',
      note: 'Source: Korea Tourism Organization (Open Data Portal). The crowd index joins KTO "Korea Tourism Data Lab" visitor counts at the city/county level — it describes <b>the district the mountain sits in</b>, not the mountain itself. Always check the Korea National Park Service, Korea Forest Service or the local authority for trail closures and weather before you go.',
      hundred: '※ The official "100 Famous Mountains" list selected by the Korea Forest Service in 2002 is published on the <a href="https://www.forest.go.kr/kfsweb/kfi/kfs/foreston/main/contents/FmmntSrch/selectFmmntSrchList.do?mn=AR02_02_05_01" target="_blank" rel="noopener nofollow">Korea Forest Service website</a>.' },
    ja: { h1: '⛰️ 韓国の名山', sub: n => `韓国全国の山 ${n}か所 — 紅葉シーズンに混む地域と、静かな地域まで一緒に見られます。`,
      title: n => `韓国の有名な山 ${n}か所 — 山の名前を地域別に、混む山・静かな山 | Chukjemoa`,
      desc: n => `韓国の有名な山 ${n}か所の名前を地域別に。ソウルからの鉄道の所要時間と運賃、日韓の祝日で混む日、紅葉シーズン（10月）の繁忙倍率と外国人訪問指標を、韓国観光公社の公共データからまとめました。`,
      all: 'すべての地域', kw: '山名・住所で検索', reset: 'リセット', cnt: n => `全 ${n}か所`,
      none: '該当する山がありません。地域を変えてみてください。',
      oct: v => `🍁 10月はこの地域が普段の ×${v} 倍`, quiet: '🤫 外国人が少なめのエリア',
      busy: '🌏 外国人に人気のエリア', korbusy: '🇰🇷 韓国人に人気のエリア',
      walkCta: 'この地域の歩く道を見る →', walkH: '山より穏やかな道をお探しなら',
      note: '出典：韓国観光公社（公共データポータル）観光地情報 · 混雑指標は韓国観光公社「韓国観光データラボ」の地域別訪問者数を市・郡・区単位で結合したものです。山そのものではなく<b>その山が属する市・郡・区</b>の数値である点にご注意ください。登山道の状況・入山規制・天候は必ず国立公園公団・山林庁・自治体の告知をご確認ください。',
      hundred: '※ 山林庁が2002年「国際山岳年」を記念して選定した「100大名山」の公式リストは<a href="https://www.forest.go.kr/kfsweb/kfi/kfs/foreston/main/contents/FmmntSrch/selectFmmntSrchList.do?mn=AR02_02_05_01" target="_blank" rel="noopener nofollow">山林庁ホームページ</a>で確認できます。' },
    zh: { h1: '⛰️ 韩国名山', sub: n => `韩国全国 ${n} 座山 — 还能看到哪些地区在红叶季拥挤、哪些地区清静。`,
      title: n => `韩国名山 ${n}座 — 红叶季拥挤的山与清静的山 | Chukjemoa`,
      desc: n => `按地区浏览韩国全国 ${n} 座山。韩国观光公社公共数据，另加旅游大数据的「10月旺季倍数」与外国人访问指标，方便按季节挑选登山地点。`,
      all: '所有地区', kw: '按名称或地址搜索', reset: '重置', cnt: n => `共 ${n} 座`,
      none: '没有符合条件的山，请更换地区。',
      oct: v => `🍁 10月该地区是平时的 ×${v} 倍`, quiet: '🤫 外国游客较少的地区',
      busy: '🌏 外国游客较多的地区', korbusy: '🇰🇷 韩国人常去的地区',
      walkCta: '查看该地区的步道 →', walkH: '想找比登山更平缓的路线',
      note: '数据来源：韩国观光公社（公共数据门户）景点信息 · 拥挤指标是把韩国观光公社《韩国观光数据实验室》的地区访客数按市·郡·区结合而成。请注意这是<b>该山所在市·郡·区</b>的数值，而非山本身。登山道状况、入山管制与天气请务必查阅国立公园公团、山林厅或当地政府公告。',
      hundred: '※ 山林厅于2002年国际山岳年评选的「100大名山」官方名单，可在<a href="https://www.forest.go.kr/kfsweb/kfi/kfs/foreston/main/contents/FmmntSrch/selectFmmntSrchList.do?mn=AR02_02_05_01" target="_blank" rel="noopener nofollow">山林厅官网</a>查看。' },
    tw: { h1: '⛰️ 韓國名山', sub: n => `韓國全國 ${n} 座山 — 還能看到哪些地區在楓葉季會擠、哪些地區還很安靜。`,
      title: n => `韓國名山 ${n}座 — 楓葉季會擠的山與安靜的山 | Chukjemoa`,
      desc: n => `依地區瀏覽韓國全國 ${n} 座山。韓國觀光公社公共資料，再加上觀光大數據的「10月旺季倍數」與外國遊客指標 — 想避開人潮的話特別好用。`,
      all: '所有地區', kw: '以名稱或地址搜尋', reset: '重設', cnt: n => `共 ${n} 座`,
      none: '沒有符合條件的山，請換個地區。',
      oct: v => `🍁 10月這一帶是平常的 ×${v} 倍`, quiet: '🤫 外國遊客少的地區',
      busy: '🌏 外國遊客多的地區', korbusy: '🇰🇷 韓國人常去的地區',
      walkCta: '看看這個地區的步道 →', walkH: '想找比登山更平緩的路',
      note: '資料來源：韓國觀光公社（公共資料入口網）景點資訊 · 擁擠指標是把韓國觀光公社《韓國觀光數據實驗室》的地區訪客數以市・郡・區為單位結合而成。請注意那是<b>該座山所在的市・郡・區</b>的數字，不是山本身。登山道狀況、入山管制與天氣，出發前務必確認國立公園公團・山林廳或當地政府公告。',
      hundred: '※ 山林廳在2002年國際山岳年選出的「100大名山」官方名單，可在<a href="https://www.forest.go.kr/kfsweb/kfi/kfs/foreston/main/contents/FmmntSrch/selectFmmntSrchList.do?mn=AR02_02_05_01" target="_blank" rel="noopener nofollow">山林廳官網</a>查看。' }
  };
  const SIDO_TXT = {
    en: { '서울': 'Seoul', '부산': 'Busan', '대구': 'Daegu', '인천': 'Incheon', '광주': 'Gwangju', '대전': 'Daejeon', '울산': 'Ulsan', '세종': 'Sejong', '경기': 'Gyeonggi', '충북': 'Chungbuk', '충남': 'Chungnam', '전남': 'Jeonnam', '경북': 'Gyeongbuk', '경남': 'Gyeongnam', '제주': 'Jeju', '강원': 'Gangwon', '전북': 'Jeonbuk' },
    ja: { '서울': 'ソウル', '부산': '釜山', '대구': '大邱', '인천': '仁川', '광주': '光州', '대전': '大田', '울산': '蔚山', '세종': '世宗', '경기': '京畿', '충북': '忠北', '충남': '忠南', '전남': '全南', '경북': '慶北', '경남': '慶南', '제주': '済州', '강원': '江原', '전북': '全北' },
    zh: { '서울': '首尔', '부산': '釜山', '대구': '大邱', '인천': '仁川', '광주': '光州', '대전': '大田', '울산': '蔚山', '세종': '世宗', '경기': '京畿', '충북': '忠北', '충남': '忠南', '전남': '全南', '경북': '庆北', '경남': '庆南', '제주': '济州', '강원': '江原', '전북': '全北' },
    tw: { '서울': '首爾', '부산': '釜山', '대구': '大邱', '인천': '仁川', '광주': '光州', '대전': '大田', '울산': '蔚山', '세종': '世宗', '경기': '京畿', '충북': '忠北', '충남': '忠南', '전남': '全南', '경북': '慶北', '경남': '慶南', '제주': '濟州', '강원': '江原', '전북': '全北' }
  };
  const mtAlts = () => {
    const a = [{ hreflang: 'ko', href: '/mountains/' }];
    ['en', 'ja', 'zh', 'tw'].forEach(l => { if ((MT[l] || []).length) a.push({ hreflang: HREFLANG[l] || l, href: '/' + l + '/mountains/' }); });
    a.push({ hreflang: 'x-default', href: '/mountains/' }); return a;
  };

  ['ko', 'en', 'ja', 'zh', 'tw'].forEach(lang => {
    const list = MT[lang] || []; if (!list.length) return;
    const L = ML[lang]; const ST = SIDO_TXT[lang];
    const sidoName = s => (ST && ST[s]) || s;
    const sidos = SIDO_ORDER.filter(s => list.some(m => m.sido === s));
    const opts = sidos.map(s => `<option value="${s}">${esc(sidoName(s))} (${list.filter(m => m.sido === s).length})</option>`).join('');
    const card = m => {
      const code = String(m.regnCd || '') + String(m.signguCd || '');
      const oct = OCT[code], fgn = FGN[code], kor = KOR[code];
      const badges = [
        oct ? `<span class="mb hot">${L.oct(oct)}</span>` : '',
        fgn ? `<span class="mb fgn">${L.busy}</span>` : (kor ? `<span class="mb kr">${L.korbusy}</span>` : `<span class="mb qt">${L.quiet}</span>`)
      ].filter(Boolean).join('');
      const img = m.img ? String(m.img).replace(/^http:/, 'https:') : '/img/hero.webp';
      const q = encodeURIComponent(m.title);
      return `<a class="mcard" href="https://search.naver.com/search.naver?query=${q}" target="_blank" rel="noopener" data-sido="${esc(m.sido)}" data-kw="${esc((m.title + ' ' + (m.addr || '')).toLowerCase())}">
<div class="mthumb"><img loading="lazy" src="${esc(img)}" alt="${esc(m.title)}" onerror="this.src='/img/hero.webp'"></div>
<div class="mbody"><h3>${esc(m.title)}</h3>
<div class="mloc">📍 ${esc(sidoName(m.sido))}${m.addr ? ' · ' + esc(String(m.addr).slice(0, 40)) : ''}</div>
${badges ? `<div class="mbs">${badges}</div>` : ''}
${m.ov ? `<p class="mov">${esc(String(m.ov).slice(0, 110))}…</p>` : ''}
</div></a>`;
    };
    const content = `<main><div class="wrap">
<style>
.mgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;margin:16px 0}
.mcard{background:#fff;border-radius:16px;box-shadow:0 3px 14px rgba(31,41,55,.08);overflow:hidden;text-decoration:none;color:inherit;display:block;transition:transform .15s}
.mcard:hover{transform:translateY(-2px)}
.mthumb{aspect-ratio:16/10;background:#eef4f3;overflow:hidden}
.mthumb img{width:100%;height:100%;object-fit:cover}
.mbody{padding:14px 16px 16px}
.mbody h3{font-size:1.02rem;font-weight:900;color:#0a6c63}
.mloc{font-size:.83rem;color:#6b7280;margin-top:5px}
.mbs{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
.mb{font-size:.76rem;font-weight:800;border-radius:999px;padding:4px 10px}
.mb.hot{background:#fff1e8;color:#c2410c}
.mb.fgn{background:#eef2ff;color:#4338ca}
.mb.kr{background:#f0fdf4;color:#15803d}
.mb.qt{background:#f2fbfa;color:#0a6c63}
.mov{margin-top:9px;font-size:.85rem;color:#4b5563;line-height:1.55;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.srchbar{background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 3px 14px rgba(31,41,55,.07);margin:14px 0 6px}
.srchbar .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.srchbar select,.srchbar input{padding:10px 13px;border:1.5px solid #dcefeb;border-radius:12px;font-size:.93rem;font-family:inherit;background:#f4faf8;color:#374151}
.srchbar input{flex:1;min-width:150px}
.srch-count{margin:16px 0 12px;font-weight:800;color:#0a6c63;font-size:1.02rem}
</style>
<h1 style="font-size:1.5rem;font-weight:900;margin:8px 0 4px">${L.h1}</h1>
<p style="color:#6b7280;font-size:.95rem;margin-bottom:6px">${L.sub(list.length)}</p>
${/* 🇯🇵 2026-09-15 — 아래쪽(본문 95% 지점)에도 같은 링크를 뒀지만, 카드 6만 자를 지나야 나온다.
     연휴 페이지에서 효과를 본 자리가 «본문 31%»였다. 여기 한 줄을 더 둔다 — 산 목록을 보기 «전»에
     「이건 다 지방이다」를 알려 주는 건 읽는 사람에게도 맞는 순서다. */''}
${lang !== 'ja' ? '' : `<p style="color:#4b5563;font-size:.93rem;line-height:1.75;margin:0 0 10px;padding:10px 13px;background:#f6fbfa;border-radius:12px">⛰️ 名山はほとんどが<b>地方</b>にあります。ソウルからの<a href="/ja/daytrip/" style="color:#0c7d72;font-weight:800">鉄道の所要時間と運賃</a>を駅ごとに、<a href="/ja/busy/" style="color:#0c7d72;font-weight:800">混む日</a>を日韓の祝日を重ねて出しています。</p>${/* 🇯🇵 2026-10-20 — 「韓国の有名な山」「韓国の山」 검색이 8~11위. 산림청 2026 단풍절정 예측을 맨 위에. 11/16부터 자동으로 빠진다 */''}${new Date() < new Date('2026-11-16') ? `<section style="margin:0 0 12px;padding:12px 14px;border:1px solid #f3d9c4;background:#fffaf5;border-radius:12px"><h2 style="font-size:1.05rem;font-weight:900;margin:0 0 6px">🍁 2026年 韓国の紅葉の見頃（山林庁の予測）</h2><p style="font-size:.93rem;line-height:1.75;margin:0 0 8px;color:#4b5563">韓国山林庁の「2026年 朝鮮半島 紅葉ピーク予測地図」では、見頃は北の<b>雪岳山</b>から始まり、南へ下りていきます。</p><table style="width:100%;border-collapse:collapse;font-size:.9rem"><tr><th style="text-align:left;padding:5px 8px;border-bottom:2px solid #f3d9c4">山</th><th style="text-align:left;padding:5px 8px;border-bottom:2px solid #f3d9c4">見頃（予測）</th></tr><tr><td style="padding:5px 8px;border-bottom:1px solid #f3e6da">雪岳山（ソラクサン・江原道）</td><td style="padding:5px 8px;border-bottom:1px solid #f3e6da"><b>10月20日ごろ</b></td></tr><tr><td style="padding:5px 8px;border-bottom:1px solid #f3e6da">小白山（ソベクサン・忠北／慶北）</td><td style="padding:5px 8px;border-bottom:1px solid #f3e6da"><b>10月20日ごろ</b></td></tr><tr><td style="padding:5px 8px;border-bottom:1px solid #f3e6da">俗離山（ソンニサン・忠北）</td><td style="padding:5px 8px;border-bottom:1px solid #f3e6da"><b>10月28日ごろ</b></td></tr><tr><td style="padding:5px 8px;border-bottom:1px solid #f3e6da">内蔵山（ネジャンサン・全北）</td><td style="padding:5px 8px;border-bottom:1px solid #f3e6da"><b>11月4日ごろ</b></td></tr><tr><td style="padding:5px 8px;border-bottom:1px solid #f3e6da">漢拏山（ハルラサン・済州）</td><td style="padding:5px 8px;border-bottom:1px solid #f3e6da"><b>11月6日ごろ</b></td></tr></table>${require('./klook').koyoSeorak()}<p style="font-size:.8rem;color:#6b7280;line-height:1.6;margin:6px 0 0">見頃＝観測している木の半分以上が色づいた日（山林庁の基準）。天候で数日ずれます。韓国でいちばん高い山は済州の漢拏山（1,947m）、本土では智異山（1,915m）、次が雪岳山（1,708m）です。出典：山林庁の予測を報じた韓国の매일신문（2026年10月9日・16日）・위키트리（10月7日）。</p></section>` : ''}`}
<div class="srchbar"><div class="row">
<select id="mSido"><option value="">${esc(L.all)}</option>${opts}</select>
<input type="text" id="mKw" placeholder="${esc(L.kw)}">
<button id="mReset" type="button" style="background:#f3f4f6;color:#374151;border:none;border-radius:12px;padding:10px 18px;font-weight:700;cursor:pointer;font-family:inherit">${esc(L.reset)}</button>
</div></div>
<div class="srch-count" id="mCount">${L.cnt(list.length)}</div>
<div class="mgrid" id="mGrid">${list.map(card).join('\n')}</div>
<p class="note" id="mNone" style="display:none">${esc(L.none)}</p>
<h2 class="sec">${esc(L.walkH)}</h2>
<p><a href="${lang === 'ko' ? '/trails/' : '/trails/'}" style="display:inline-block;background:#0f9d8f;color:#fff;font-weight:700;padding:11px 22px;border-radius:22px;text-decoration:none">${esc(L.walkCta)}</a></p>
${lang === 'ko' ? buyBox('mountain') : ''}
${/* 🇯🇵 2026-09-15 — /ja/mountains/ 는 «구글이 제일 최근에 본» 일본어 페이지다(크롤 9/13).
     그런데 본문에서 나가는 링크가 하나도 없었다 — 내비 링크만으로는 안 따라간다(실측:
     /ja/places/ 는 156장 전부가 내비로 링크하는데 crawl=none).
     왜 이 두 장인가: 명산은 «전부 지방에 있다». 산 이름을 정한 사람의 다음 질문이
       「거기까지 어떻게 가나」와 「그 근처에 또 뭐가 있나」다. 이 페이지가 만든 질문이다.
     ⚠️ 일본어에만 붙인다 — en·zh·tw 는 그쪽 축이 서 있지 않다. */''}
${lang !== 'ja' ? '' : `<h2 class="sec">🚄 その山まで、どう行くか</h2>
<p style="color:#4b5563;line-height:1.8">名山はほとんどが<b>地方</b>にあります。ソウルからの鉄道の所要時間・運賃・1日の本数を駅ごとに出したのが<a href="/ja/daytrip/" style="color:#0c7d72;font-weight:800">日帰りで行ける街</a>です。<b>どの駅から乗るかで答えが変わります</b> — 江陵は清凉里、全州は龍山が最速です。着いた街で山以外に何があるかは<a href="/ja/places/" style="color:#0c7d72;font-weight:800">行ってみる場所</a>に道・市・郡ごとにまとめてあります。</p>
<p style="color:#4b5563;line-height:1.8">紅葉の時期は同じ山でも混み方がまったく違います。日本の祝日と韓国の祝日が重なる期間は<a href="/ja/busy/" style="color:#0c7d72;font-weight:800">韓国が混む日</a>で先に確認してください。</p>`}
<p class="note" style="margin-top:18px">${L.note}</p>
<p class="note">${L.hundred}</p>
</div></main>
<script>
(function(){
  var g=document.getElementById('mGrid'); if(!g) return;
  var sel=document.getElementById('mSido'), kw=document.getElementById('mKw'), rs=document.getElementById('mReset');
  var cnt=document.getElementById('mCount'), none=document.getElementById('mNone');
  var cards=[].slice.call(g.querySelectorAll('.mcard'));
  var TPL=${JSON.stringify(String(L.cnt(0)).replace('0','%d'))};
  function apply(){
    var s=sel.value, k=(kw.value||'').trim().toLowerCase(), n=0;
    cards.forEach(function(c){
      var ok=(!s||c.getAttribute('data-sido')===s)&&(!k||c.getAttribute('data-kw').indexOf(k)>=0);
      c.style.display=ok?'':'none'; if(ok)n++;
    });
    cnt.textContent=TPL.replace('%d',n); none.style.display=n?'none':'';
  }
  sel.addEventListener('change',apply); kw.addEventListener('input',apply);
  rs.addEventListener('click',function(){sel.value='';kw.value='';apply();});
})();
</script>`;
    const ld = `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org', '@type': 'ItemList', name: L.h1.replace(/^\S+\s/, ''),
      numberOfItems: list.length,
      itemListElement: list.slice(0, 50).map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: m.title }))
    })}</script>`;
    const url = lang === 'ko' ? '/mountains/' : `/${lang}/mountains/`;
    writePage(lang === 'ko' ? 'mountains' : `${lang}/mountains`,
      layout(L.title(list.length), L.desc(list.length), url, content,
        { lang, jsonld: ld, alternates: mtAlts(), ogImage: '/img/hero.webp' }));
    MOUNTAIN_URLS.push(url);
  });
}

// ---------- ☕ 요즘 가는 카페 /cafe/ (5개 언어) + 🔥 요즘 어디 가지 /hot/ (국문) ----------
// 카페 목록은 어디에나 있다. 우리만 얹을 수 있는 건 "그 동네가 지금 붐비는가 / 외국인이 많은가"다.
// /hot/ 은 감사에서 지적된 '상황별 랜딩'(사람이 실제로 검색하는 문장)의 첫 페이지다.
const CAFE_URLS = [];
const HOT_URLS = [];
const HEALING_URLS = [];
{
  const CF = {};
  ['ko', 'en', 'ja', 'zh', 'tw'].forEach(l => {
    try { CF[l] = JSON.parse(fs.readFileSync(path.join(ROOT, `data/cafes_${l}.json`), 'utf8')); }
    catch (e) { CF[l] = []; }
  });
  const MONTH_LIST = (visitors.seasonByMonth && visitors.seasonByMonth.months && visitors.seasonByMonth.months[String(SEASON_M)]) || SEASON_LIST;
  const NOWIDX = {}; (MONTH_LIST || []).forEach(r => { NOWIDX[r.code] = r.idx; });
  const CFGN = {}; (visitors.fgn || []).forEach(r => { CFGN[r.code] = r.rank; });
  const CKOR = {}; (visitors.kor || []).forEach(r => { CKOR[r.code] = r.rank; });

  const CSIDO = {
    en: { '서울': 'Seoul', '부산': 'Busan', '대구': 'Daegu', '인천': 'Incheon', '광주': 'Gwangju', '대전': 'Daejeon', '울산': 'Ulsan', '세종': 'Sejong', '경기': 'Gyeonggi', '충북': 'Chungbuk', '충남': 'Chungnam', '전남': 'Jeonnam', '경북': 'Gyeongbuk', '경남': 'Gyeongnam', '제주': 'Jeju', '강원': 'Gangwon', '전북': 'Jeonbuk' },
    ja: { '서울': 'ソウル', '부산': '釜山', '대구': '大邱', '인천': '仁川', '광주': '光州', '대전': '大田', '울산': '蔚山', '세종': '世宗', '경기': '京畿', '충북': '忠北', '충남': '忠南', '전남': '全南', '경북': '慶北', '경남': '慶南', '제주': '済州', '강원': '江原', '전북': '全北' },
    zh: { '서울': '首尔', '부산': '釜山', '대구': '大邱', '인천': '仁川', '광주': '光州', '대전': '大田', '울산': '蔚山', '세종': '世宗', '경기': '京畿', '충북': '忠北', '충남': '忠南', '전남': '全南', '경북': '庆北', '경남': '庆南', '제주': '济州', '강원': '江原', '전북': '全北' },
    tw: { '서울': '首爾', '부산': '釜山', '대구': '大邱', '인천': '仁川', '광주': '光州', '대전': '大田', '울산': '蔚山', '세종': '世宗', '경기': '京畿', '충북': '忠北', '충남': '忠南', '전남': '全南', '경북': '慶北', '경남': '慶南', '제주': '濟州', '강원': '江原', '전북': '全北' }
  };

  const CL = {
    ko: {
      h1: '☕ 요즘 가는 카페',
      sub: n => `공공데이터(한국관광공사) 기반 전국 카페·베이커리 ${n}곳 — 어느 동네가 지금 붐비고 어디가 아직 한적한지까지 같이 봅니다.`,
      title: n => `요즘 가는 카페 ${n}곳 — 지역별 대형카페·감성카페 지도 | ${SITE_NAME}`,
      desc: n => `전국 카페·베이커리 ${n}곳을 지역별로. 한국관광공사 공공데이터에 관광 빅데이터로 본 "${SEASON_M}월 성수기 배수"와 외국인 방문 지표를 더해, 붐비는 동네와 한적한 동네를 갈라서 보여줍니다.`,
      all: '전체 지역', kw: '카페 이름·주소 검색', reset: '초기화', cnt: n => `총 ${n}곳`,
      none: '조건에 맞는 카페가 없어요. 지역을 바꿔보세요.',
      hot: v => `🔥 ${SEASON_M}월엔 이 동네가 평소의 ×${v}배`, quiet: '🤫 외국인 발길이 적은 편',
      busy: '🌏 외국인이 많이 찾는 지역', korbusy: '🇰🇷 한국인이 많이 찾는 지역',
      hotH: '지금 사람이 몰리는 동네부터 보고 싶다면',
      hotCta: `${SEASON_M}월 요즘 뜨는 동네 보기 →`, hotHref: '/hot/',
      note: `데이터 출처: 한국관광공사(공공데이터포털) 음식점·카페 정보 · 붐빔 지표는 한국관광공사 「한국관광 데이터랩」 지역별 방문자 수를 시·군·구 단위로 조인한 것입니다. 카페 자체가 아니라 <b>그 카페가 있는 시·군·구</b>의 수치라는 점에 유의하세요. 영업시간·휴무일·메뉴는 방문 전 반드시 매장에 확인하시기 바랍니다.`
    },
    en: {
      h1: '☕ Cafés in Korea',
      sub: n => `${n} cafés and bakeries across South Korea — with a crowd index showing which neighbourhoods are packed right now and which are still quiet.`,
      title: n => `Cafés in Korea — ${n} Spots, Busy vs Quiet Neighbourhoods | Chukjemoa`,
      desc: n => `Browse ${n} cafés and bakeries across South Korea by region. Official Korea Tourism Organization data plus a peak-season multiplier and a foreign-visitor index from tourism big data.`,
      all: 'All regions', kw: 'Search by name or address', reset: 'Reset', cnt: n => `${n} cafés`,
      none: 'No cafés match. Try another region.',
      hot: v => `🔥 ×${v} busier than usual this month`, quiet: '🤫 Few foreign visitors here',
      busy: '🌏 Popular with foreign visitors', korbusy: '🇰🇷 Popular with Koreans',
      hotH: 'Want the quiet ones?',
      hotCta: 'See mountains and trails →', hotHref: '/en/mountains/',
      note: 'Source: Korea Tourism Organization (Open Data Portal) restaurant and café listings. The crowd index joins KTO "Korea Tourism Data Lab" visitor counts at the city/county level — it describes <b>the district the café sits in</b>, not the café itself. Always check opening hours with the venue before you go.'
    },
    ja: {
      h1: '☕ 韓国のいまのカフェ',
      sub: n => `韓国全国のカフェ・ベーカリー ${n}か所 — いまどの街が混んでいて、どこがまだ静かなのかも一緒に見られます。`,
      title: n => `韓国のカフェ ${n}か所 — 混んでいる街・静かな街で選ぶ | Chukjemoa`,
      desc: n => `韓国全国のカフェ・ベーカリー ${n}か所を地域別に。韓国観光公社の公共データに、観光ビッグデータによる「今月の繁忙倍率」と外国人訪問指標を加えました。`,
      all: 'すべての地域', kw: '店名・住所で検索', reset: 'リセット', cnt: n => `全 ${n}か所`,
      none: '該当するカフェがありません。地域を変えてみてください。',
      hot: v => `🔥 今月はこの街が普段の ×${v} 倍`, quiet: '🤫 外国人が少なめのエリア',
      busy: '🌏 外国人に人気のエリア', korbusy: '🇰🇷 韓国人に人気のエリア',
      hotH: '静かな場所をお探しなら',
      hotCta: '名山・歩く道を見る →', hotHref: '/ja/mountains/',
      note: '出典：韓国観光公社（公共データポータル）飲食店・カフェ情報 · 混雑指標は韓国観光公社「韓国観光データラボ」の地域別訪問者数を市・郡・区単位で結合したものです。カフェそのものではなく<b>そのカフェがある市・郡・区</b>の数値である点にご注意ください。営業時間・定休日は訪問前に店舗へご確認ください。'
    },
    zh: {
      h1: '☕ 韩国最近在去的咖啡馆',
      sub: n => `韩国全国咖啡馆·烘焙店 ${n} 家 — 还能看到现在哪些街区人多、哪些还清静。`,
      title: n => `韩国咖啡馆 ${n}家 — 按拥挤街区与清静街区挑选 | Chukjemoa`,
      desc: n => `按地区浏览韩国全国 ${n} 家咖啡馆与烘焙店。韩国观光公社公共数据，另加旅游大数据的「本月旺季倍数」与外国人访问指标，方便按地区挑选。`,
      all: '所有地区', kw: '按名称或地址搜索', reset: '重置', cnt: n => `共 ${n} 家`,
      none: '没有符合条件的咖啡馆，请更换地区。',
      hot: v => `🔥 本月该街区是平时的 ×${v} 倍`, quiet: '🤫 外国游客较少的地区',
      busy: '🌏 外国游客较多的地区', korbusy: '🇰🇷 韩国人常去的地区',
      hotH: '想避开人潮',
      hotCta: '看名山与步道 →', hotHref: '/zh/mountains/',
      note: '数据来源：韩国观光公社（公共数据门户）餐饮·咖啡馆信息 · 拥挤指标是把韩国观光公社《韩国观光数据实验室》的地区访客数按市·郡·区结合而成。请注意这是<b>该咖啡馆所在市·郡·区</b>的数值，而非店铺本身。营业时间与休息日请出行前向店家确认。'
    },
    tw: {
      h1: '☕ 韓國人最近在去的咖啡廳',
      sub: n => `韓國全國咖啡廳・烘焙坊 ${n} 家 — 還能看到現在哪一帶人多、哪一帶還很安靜。`,
      title: n => `韓國咖啡廳 ${n}家 — 分成會擠的區與安靜的區 | Chukjemoa`,
      desc: n => `依地區瀏覽韓國全國 ${n} 家咖啡廳與烘焙坊。韓國觀光公社公共資料，再加上觀光大數據的「本月旺季倍數」與外國遊客指標 — 想避開人潮時特別好用。`,
      all: '所有地區', kw: '以店名或地址搜尋', reset: '重設', cnt: n => `共 ${n} 家`,
      none: '沒有符合條件的咖啡廳，請換個地區。',
      hot: v => `🔥 本月這一帶是平常的 ×${v} 倍`, quiet: '🤫 外國遊客少的地區',
      busy: '🌏 外國遊客多的地區', korbusy: '🇰🇷 韓國人常去的地區',
      hotH: '想找韓國人自己會去的地方',
      hotCta: '看五日市集 →', hotHref: '/tw/jangteo/',
      note: '資料來源：韓國觀光公社（公共資料入口網）餐飲・咖啡廳資訊 · 擁擠指標是把韓國觀光公社《韓國觀光數據實驗室》的地區訪客數以市・郡・區為單位結合而成。請注意那是<b>該咖啡廳所在的市・郡・區</b>的數字，不是店家本身。營業時間與公休日出發前請向店家確認。'
    }
  };

  const cfAlts = () => {
    const a = [{ hreflang: 'ko', href: '/cafe/' }];
    ['en', 'ja', 'zh', 'tw'].forEach(l => { if ((CF[l] || []).length) a.push({ hreflang: HREFLANG[l] || l, href: '/' + l + '/cafe/' }); });
    a.push({ hreflang: 'x-default', href: '/cafe/' }); return a;
  };

  const CAFE_CSS = `
.cgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px;margin:16px 0}
.ccard{background:#fff;border-radius:16px;box-shadow:0 3px 14px rgba(31,41,55,.08);overflow:hidden;text-decoration:none;color:inherit;display:block;transition:transform .15s}
.ccard:hover{transform:translateY(-2px)}
.cthumb{aspect-ratio:16/10;background:#f6f1ea;overflow:hidden}
.cthumb img{width:100%;height:100%;object-fit:cover}
.cbody{padding:13px 15px 15px}
.cbody h3{font-size:1rem;font-weight:900;color:#0a6c63}
.cloc{font-size:.82rem;color:#6b7280;margin-top:5px}
.cbs{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
.cb{font-size:.75rem;font-weight:800;border-radius:999px;padding:4px 10px}
.cb.hot{background:#fff1e8;color:#c2410c}
.cb.fgn{background:#eef2ff;color:#4338ca}
.cb.kr{background:#f0fdf4;color:#15803d}
.cb.qt{background:#f2fbfa;color:#0a6c63}
.cov{margin-top:9px;font-size:.84rem;color:#4b5563;line-height:1.55;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.srchbar{background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 3px 14px rgba(31,41,55,.07);margin:14px 0 6px}
.srchbar .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.srchbar select,.srchbar input{padding:10px 13px;border:1.5px solid #dcefeb;border-radius:12px;font-size:.93rem;font-family:inherit;background:#f4faf8;color:#374151}
.srchbar input{flex:1;min-width:150px}
.srch-count{margin:16px 0 12px;font-weight:800;color:#0a6c63;font-size:1.02rem}
.cmore{display:block;margin:8px auto 0;background:#f3f4f6;color:#374151;border:none;border-radius:14px;padding:13px 26px;font-weight:800;cursor:pointer;font-family:inherit;font-size:.95rem}`;

  ['ko', 'en', 'ja', 'zh', 'tw'].forEach(lang => {
    const list = CF[lang] || []; if (!list.length) return;
    const L = CL[lang]; const ST = CSIDO[lang];
    const sidoName = s => (ST && ST[s]) || s;
    const sidos = SIDO_ORDER.filter(s => list.some(c => c.sido === s));
    const opts = sidos.map(s => `<option value="${s}">${esc(sidoName(s))} (${list.filter(c => c.sido === s).length})</option>`).join('');
    const card = c => {
      const code = String(c.regnCd || '') + String(c.signguCd || '');
      const idx = NOWIDX[code], fgn = CFGN[code], kor = CKOR[code];
      const badges = [
        idx ? `<span class="cb hot">${L.hot(idx)}</span>` : '',
        fgn ? `<span class="cb fgn">${L.busy}</span>` : (kor ? `<span class="cb kr">${L.korbusy}</span>` : `<span class="cb qt">${L.quiet}</span>`)
      ].filter(Boolean).join('');
      const img = c.img ? String(c.img).replace(/^http:/, 'https:') : '/img/hero.webp';
      const q = encodeURIComponent(c.title);
      return `<a class="ccard" href="https://search.naver.com/search.naver?query=${q}" target="_blank" rel="noopener" data-sido="${esc(c.sido)}" data-kw="${esc((c.title + ' ' + (c.addr || '')).toLowerCase())}">
<div class="cthumb"><img loading="lazy" src="${esc(img)}" alt="${esc(c.title)}" onerror="this.src='/img/hero.webp'"></div>
<div class="cbody"><h3>${esc(c.title)}</h3>
<div class="cloc">📍 ${esc(sidoName(c.sido))}${c.addr ? ' · ' + esc(String(c.addr).slice(0, 38)) : ''}</div>
${badges ? `<div class="cbs">${badges}</div>` : ''}
${c.ov ? `<p class="cov">${esc(String(c.ov).slice(0, 105))}…</p>` : ''}
${(c.open || c.menu) ? `<p class="cov" style="color:#0a6c63">${[c.open ? '🕒 ' + esc(String(c.open).slice(0, 30)) : '', c.menu ? '☕ ' + esc(String(c.menu).slice(0, 40)) : ''].filter(Boolean).join('  ·  ')}</p>` : ''}
</div></a>`;
    };
    const SSR_N = 240;
    const IMGPFX = 'http://tong.visitkorea.or.kr/cms/resource/';
    const packed = c => [c.title, String(c.addr || '').slice(0, 38), c.sido,
      c.img ? String(c.img).replace(IMGPFX, '~') : '',
      String(c.regnCd || '') + String(c.signguCd || '')];
    const badgeSpec = code => {
      const idx = NOWIDX[code], fgn = CFGN[code], kor = CKOR[code];
      return [idx || 0, fgn ? 1 : (kor ? 2 : 0)];
    };
    const BADGE_TXT = { hot: String(L.hot('%v')), busy: L.busy, kor: L.korbusy, quiet: L.quiet };
    const CODEMAP = {};
    (CF[lang] || []).forEach(c => { const k = String(c.regnCd || '') + String(c.signguCd || ''); if (!(k in CODEMAP)) CODEMAP[k] = badgeSpec(k); });
    const content = `<main><div class="wrap">
<style>${CAFE_CSS}</style>
<h1 style="font-size:1.5rem;font-weight:900;margin:8px 0 4px">${L.h1}</h1>
<p style="color:#6b7280;font-size:.95rem;margin-bottom:6px">${L.sub(list.length)}</p>
<div class="srchbar"><div class="row">
<select id="cSido"><option value="">${esc(L.all)}</option>${opts}</select>
<input type="text" id="cKw" placeholder="${esc(L.kw)}">
<button id="cReset" type="button" style="background:#f3f4f6;color:#374151;border:none;border-radius:12px;padding:10px 18px;font-weight:700;cursor:pointer;font-family:inherit">${esc(L.reset)}</button>
</div></div>
<div class="srch-count" id="cCount">${L.cnt(list.length)}</div>
<div class="cgrid" id="cGrid">${list.slice(0, SSR_N).map(card).join('\n')}</div>
<script type="application/json" id="cRest">${JSON.stringify(list.slice(SSR_N).map(packed)).replace(/</g, '\\u003c')}</script>
<button class="cmore" id="cMore" type="button" style="display:none">＋</button>
<p class="note" id="cNone" style="display:none">${esc(L.none)}</p>
<h2 class="sec">${esc(L.hotH)}</h2>
<p><a href="${L.hotHref}" style="display:inline-block;background:#0f9d8f;color:#fff;font-weight:700;padding:11px 22px;border-radius:22px;text-decoration:none">${esc(L.hotCta)}</a></p>
<p class="note" style="margin-top:18px">${L.note}</p>
</div></main>
<script>
(function(){
  var g=document.getElementById('cGrid'); if(!g) return;
  var sel=document.getElementById('cSido'), kw=document.getElementById('cKw'), rs=document.getElementById('cReset');
  var cnt=document.getElementById('cCount'), none=document.getElementById('cNone'), more=document.getElementById('cMore');
  var cards=[].slice.call(g.querySelectorAll('.ccard'));
  try{
    var raw=document.getElementById('cRest');
    if(raw&&raw.textContent.trim()){
      var rest=JSON.parse(raw.textContent), CM=${JSON.stringify(CODEMAP)}, BT=${JSON.stringify(BADGE_TXT)};
      var frag=document.createDocumentFragment();
      rest.forEach(function(r){
        var b=CM[r[4]]||[0,0], bs='';
        if(b[0]) bs+='<span class="cb hot">'+BT.hot.replace('%v',b[0])+'</span>';
        bs+= b[1]===1?'<span class="cb fgn">'+BT.busy+'</span>':(b[1]===2?'<span class="cb kr">'+BT.kor+'</span>':'<span class="cb qt">'+BT.quiet+'</span>');
        var img=r[3]?r[3].replace('~','https://tong.visitkorea.or.kr/cms/resource/'):'/img/hero.webp';
        var a=document.createElement('a');
        a.className='ccard'; a.target='_blank'; a.rel='noopener';
        a.href='https://search.naver.com/search.naver?query='+encodeURIComponent(r[0]);
        a.setAttribute('data-sido',r[2]||'');
        a.setAttribute('data-kw',((r[0]||'')+' '+(r[1]||'')).toLowerCase());
        a.style.display='none';
        a.innerHTML='<div class="cthumb"><img loading="lazy" src="'+img+'" alt="'+String(r[0]).replace(/"/g,'&quot;')+'" onerror="this.src=\\'/img/hero.webp\\'"></div><div class="cbody"><h3>'+r[0]+'</h3><div class="cloc">📍 '+(r[2]||'')+(r[1]?' · '+r[1]:'')+'</div><div class="cbs">'+bs+'</div></div>';
        frag.appendChild(a); cards.push(a);
      });
      g.appendChild(frag);
      raw.parentNode.removeChild(raw);
    }
  }catch(e){}
  var TPL=${JSON.stringify(String(L.cnt(0)).replace('0', '%d'))};
  var STEP=60, shown=STEP, matched=cards;
  function paint(){
    cards.forEach(function(c){c.style.display='none';});
    matched.slice(0,shown).forEach(function(c){c.style.display='';});
    more.style.display=(matched.length>shown)?'':'none';
    if(more.style.display==='') more.textContent='＋ '+(matched.length-shown);
    cnt.textContent=TPL.replace('%d',matched.length); none.style.display=matched.length?'none':'';
  }
  function apply(){
    var s=sel.value, k=(kw.value||'').trim().toLowerCase();
    matched=cards.filter(function(c){
      return (!s||c.getAttribute('data-sido')===s)&&(!k||c.getAttribute('data-kw').indexOf(k)>=0);
    });
    shown=STEP; paint();
  }
  sel.addEventListener('change',apply); kw.addEventListener('input',apply);
  rs.addEventListener('click',function(){sel.value='';kw.value='';apply();});
  more.addEventListener('click',function(){shown+=STEP;paint();});
  try{
    var q=new URLSearchParams(location.search), qs=q.get('sido'), qk=q.get('kw');
    if(qs){sel.value=qs;} if(qk){kw.value=qk;}
  }catch(e){}
  apply();
})();
</script>`;
    const ld = `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org', '@type': 'ItemList', name: L.h1.replace(/^\S+\s/, ''),
      numberOfItems: list.length,
      itemListElement: list.slice(0, 50).map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.title }))
    })}</script>`;
    const url = lang === 'ko' ? '/cafe/' : `/${lang}/cafe/`;
    writePage(lang === 'ko' ? 'cafe' : `${lang}/cafe`,
      layout(L.title(list.length), L.desc(list.length), url, content,
        { lang, jsonld: ld, alternates: cfAlts(), ogImage: '/img/hero.webp' }));
    CAFE_URLS.push(url);
  });

  // ---------- 🔥 /hot/ — 요즘 어디 가지 (국문 전용) ----------
  // 「부산 인기 여행지 랭킹」처럼 아무도 안 치는 제목 대신, 사람이 실제로 검색하는 문장으로 간다.
  // 성수기 배수 상위 동네를 뽑고, 그 동네의 축제·카페·계곡·단풍·걷기길을 한 장에 묶는다.
  if ((MONTH_LIST || []).length) {
    const TD = TODAY.replace(/-/g, '');
    const TD45 = new Date(Date.now() + 9 * 3600 * 1000 + 45 * 86400 * 1000).toISOString().slice(0, 10).replace(/-/g, '');
    const cafesKo = CF.ko || [];
    const top = MONTH_LIST.slice(0, 20);

    const blocks = top.map((d, i) => {
      const code = String(d.code);
      const fests = apiFests
        // ⚠️ "요즘"인데 5개월 뒤 산천어축제가 뜨면 안 된다 → 진행중이거나 45일 이내 시작하는 것만
        .filter(f => f.sido === d.sido && f.sigungu === d.name && String(f.end || '') >= TD && String(f.start || '') <= TD45)
        .sort((a, b) => String(a.start).localeCompare(String(b.start)))
        .slice(0, 3);
      const cafes = cafesKo.filter(c => (String(c.regnCd || '') + String(c.signguCd || '')) === code).slice(0, 4);
      const valleys = apiValleys.filter(v => v.sido === d.sido && v.sigungu === d.name);
      const maples = apiMaple.filter(v => v.sido === d.sido && v.sigungu === d.name);
      const trails = apiTrails.filter(t => String(t.sigun || '').indexOf(d.name) >= 0);

      const festHtml = fests.length
        ? `<div class="hrow"><span class="hlab">🎪 축제</span><span class="hval">${fests.map(f => `${esc(f.title)} <em>(${String(f.start).replace(/^(\d{4})(\d{2})(\d{2})$/, '$2.$3')}~)</em>`).join(' · ')}</span></div>`
        : '';
      const cafeHtml = cafes.length
        ? `<div class="hrow"><span class="hlab">☕ 카페</span><span class="hval">${cafes.map(c => esc(c.title)).join(' · ')}${cafes.length >= 4 ? ' 등' : ''}</span></div>`
        : '';
      const natHtml = (valleys.length || maples.length)
        ? `<div class="hrow"><span class="hlab">🌿 자연</span><span class="hval">${[
          valleys.length ? `계곡 ${valleys.length}곳(${valleys.slice(0, 2).map(v => esc(v.title)).join(', ')})` : '',
          maples.length ? `단풍 ${maples.length}곳(${maples.slice(0, 2).map(v => esc(v.title)).join(', ')})` : ''
        ].filter(Boolean).join(' · ')}</span></div>`
        : '';
      const trailHtml = trails.length
        ? `<div class="hrow"><span class="hlab">🥾 걷기길</span><span class="hval">${trails.slice(0, 3).map(t => esc(t.name)).join(' · ')}${trails.length > 3 ? ` 외 ${trails.length - 3}코스` : ''}</span></div>`
        : '';

      const links = [
        `<a href="/search/?kw=${encodeURIComponent(d.name)}">이 동네 축제 검색 →</a>`,
        cafes.length ? `<a href="/cafe/?sido=${encodeURIComponent(d.sido)}&kw=${encodeURIComponent(d.name)}">카페 보기 →</a>` : '',
        trails.length ? `<a href="/trails/">걷기길 →</a>` : ''
      ].filter(Boolean).join('');

      return `<section class="hcard">
<div class="hhead"><span class="hrank">${i + 1}</span>
<div><h3>${esc(d.sido)} ${esc(d.name)}</h3>
<div class="hidx">🔥 평소의 <b>×${d.idx}</b>배 · ${SEASON_Y}년 ${SEASON_M}월 방문 ${Number(d.num || 0).toLocaleString('ko-KR')}명</div></div></div>
${festHtml}${cafeHtml}${natHtml}${trailHtml}
<div class="hlinks">${links}</div>
</section>`;
    }).join('\n');

    const quiet = (MONTH_LIST || []).slice(-8).reverse();
    const quietHtml = quiet.length
      ? `<h2 class="sec">🤫 반대로, ${SEASON_M}월에 덜 붐비는 편인 동네</h2>
<p>같은 표에서 아래쪽에 있는 곳들입니다. 성수기 배수가 낮다는 건 <b>이 달에 사람이 특별히 몰리지 않는다</b>는 뜻이에요. 성수기를 피하고 싶다면 여기부터 보세요.</p>
<div class="qgrid">${quiet.map(d => `<a class="qchip" href="/search/?kw=${encodeURIComponent(d.name)}">${esc(d.sido)} ${esc(d.name)} <span>×${d.idx}</span></a>`).join('')}</div>`
      : '';

    const hotContent = `<main><div class="wrap">
<style>
.hcard{background:#fff;border-radius:18px;box-shadow:0 3px 14px rgba(31,41,55,.08);padding:18px 20px;margin:14px 0}
.hhead{display:flex;gap:14px;align-items:flex-start}
.hrank{flex:none;width:34px;height:34px;border-radius:12px;background:#0f9d8f;color:#fff;font-weight:900;display:flex;align-items:center;justify-content:center;font-size:1rem}
.hhead h3{font-size:1.15rem;font-weight:900;color:#0a6c63}
.hidx{font-size:.86rem;color:#c2410c;font-weight:700;margin-top:4px}
.hrow{display:flex;gap:10px;margin-top:11px;font-size:.9rem;line-height:1.6}
.hlab{flex:none;width:70px;font-weight:800;color:#0a6c63}
.hval{color:#4b5563}
.hval em{color:#9ca3af;font-style:normal;font-size:.85em}
.hlinks{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.hlinks a{background:#f2fbfa;color:#0a6c63;font-weight:700;font-size:.85rem;padding:8px 14px;border-radius:999px;text-decoration:none}
.hlinks a:hover{background:#e2f5f2}
.qgrid{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px}
.qchip{background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;font-size:.88rem;padding:9px 15px;border-radius:999px;text-decoration:none}
.qchip span{color:#0f9d8f;font-weight:900}
</style>
<h1 style="font-size:1.5rem;font-weight:900;margin:8px 0 4px">🔥 요즘 어디 가지 — ${SEASON_M}월에 사람이 몰리는 동네</h1>
<p style="color:#6b7280;font-size:.95rem">"이번 달에 다들 어디 가지?"에 숫자로 답합니다. 광고나 인기 순위가 아니라 <b>실제 방문 데이터</b>로, 그 동네가 평소보다 몇 배 붐볐는지를 기준으로 줄을 세웠어요. 동네마다 지금 열리는 축제·카페·자연 명소·걷기길을 함께 묶었습니다.</p>
<div class="datebadge">📅 <b>${SEASON_Y}년 ${SEASON_M}월</b> 실적 기준 · 방문 데이터는 약 한 달 늦게 공개돼 <b>작년 같은 달</b>로 계절을 맞춥니다 · <a href="/trend/#howto">숫자 읽는 법 →</a></div>
${blocks}
${quietHtml}
<h2 class="sec">이 순위는 어떻게 만들었나</h2>
<p><b>성수기 배수 = ${SEASON_Y}년 ${SEASON_M}월 하루 평균 방문자 ÷ 그 해 평소 하루 평균 방문자.</b> ×1.5면 평소보다 1.5배 붐볐다는 뜻입니다. 절대 방문자 수가 아니라 '평소 대비'라서, 작은 지역도 제철이 되면 위로 올라옵니다. 방문자가 너무 적어 배수가 튀는 곳(하루 평균 5,000명 미만)은 제외했습니다.</p>
<p>왜 작년 데이터를 쓰냐면, 이 공공데이터가 <b>약 한 달 늦게</b> 공개되기 때문입니다. 지연된 최신 데이터로 "지금 ${SEASON_M}월에 어디가 붐비나"를 답하면 엉뚱한 계절의 결과가 나옵니다. 작년 같은 달을 쓰면 계절이 정확히 맞습니다.</p>
${buyBox('festival')}
<p class="note" style="margin-top:18px">데이터 출처: 한국관광공사 「한국관광 데이터랩」 지역별 방문자 수(시·군·구 단위) · 축제·카페·자연 명소는 한국관광공사 TourAPI · 걷기길은 전국길관광정보표준데이터. 축제 일정은 변경될 수 있으니 방문 전 주최 측 공지를 확인하세요.</p>
</div></main>`;

    const hotLd = `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org', '@type': 'ItemList',
      name: `${SEASON_M}월에 사람이 몰리는 동네`,
      numberOfItems: top.length,
      itemListElement: top.map((d, i) => ({ '@type': 'ListItem', position: i + 1, name: `${d.sido} ${d.name}` }))
    })}</script>`;

    writePage('hot', layout(
      `요즘 어디 가지 — ${SEASON_M}월 사람 몰리는 동네 TOP${top.length} | ${SITE_NAME}`,
      `${SEASON_M}월에 실제로 사람이 몰린 동네를 관광 빅데이터 성수기 배수로 줄 세웠습니다. 동네별로 지금 열리는 축제, 카페, 계곡·단풍, 걷기길까지 한 번에. 반대로 덜 붐비는 동네도 함께 정리했어요.`,
      '/hot/', hotContent, { jsonld: hotLd, ogImage: '/img/hero.webp' }));
    HOT_URLS.push('/hot/');
  }

  
  if ((MONTH_LIST || []).length && (apiOnsen.length || apiValleys.length)) {
    const STAY_KINDS_REST = new Set(['한옥', '펜션', '휴양펜션', '콘도미니엄', '관광호텔']);
    const healCands = (MONTH_LIST || []).map(d => {
      const code = String(d.code);
      const ons = apiOnsen.filter(v => v.sido === d.sido && v.sigungu === d.name);
      const vly = apiValleys.filter(v => v.sido === d.sido && v.sigungu === d.name);
      const stays = apiStays.filter(s => (String(s.regnCd || '') + String(s.signguCd || '')) === code && STAY_KINDS_REST.has(s.kind));
      return Object.assign({}, d, { ons: ons, vly: vly, stays: stays });
    }).filter(d => d.ons.length || d.vly.length);
    const healTop = healCands.slice().sort((a, b) => a.idx - b.idx).slice(0, 20);
  
    const healBlocks = healTop.map((d, i) => {
      const onsHtml = d.ons.length
        ? `<div class="hrow"><span class="hlab">♨️ 온천</span><span class="hval">${d.ons.slice(0, 2).map(o => esc(o.title)).join(' · ')}${d.ons.length > 2 ? ` 외 ${d.ons.length - 2}곳` : ''}</span></div>`
        : '';
      const vlyHtml = d.vly.length
        ? `<div class="hrow"><span class="hlab">💧 계곡</span><span class="hval">${d.vly.slice(0, 2).map(v => esc(v.title)).join(' · ')}${d.vly.length > 2 ? ` 외 ${d.vly.length - 2}곳` : ''}</span></div>`
        : '';
      const stayHtml = d.stays.length
        ? `<div class="hrow"><span class="hlab">🏡 숙소</span><span class="hval">휴양형 숙소 ${d.stays.length}곳 (한옥·펜션·관광호텔 등)</span></div>`
        : '';
      const hlinks = [
        `<a href="/search/?kw=${encodeURIComponent(d.name)}">이 동네 축제 검색 →</a>`,
        d.ons.length ? `<a href="/onsen/">온천 전체 목록 →</a>` : '',
        d.vly.length ? `<a href="/valley/">계곡 전체 목록 →</a>` : ''
      ].filter(Boolean).join('');
      return `<section class="hcard">
  <div class="hhead"><span class="hrank">${i + 1}</span>
  <div><h3>${esc(d.sido)} ${esc(d.name)}</h3>
  <div class="hidx">🤫 평소의 <b>×${d.idx}</b>배 — ${SEASON_Y}년 ${SEASON_M}월 방문 ${Number(d.num || 0).toLocaleString('ko-KR')}명, 사람 몰리지 않는 편</div></div></div>
  ${onsHtml}${vlyHtml}${stayHtml}
  <div class="hlinks">${hlinks}</div>
  </section>`;
    }).join('\n');
  
    const healingContent = `<main><div class="wrap">
  <style>
  .hcard{background:#fff;border-radius:18px;box-shadow:0 3px 14px rgba(31,41,55,.08);padding:18px 20px;margin:14px 0}
  .hhead{display:flex;gap:14px;align-items:flex-start}
  .hrank{flex:none;width:34px;height:34px;border-radius:12px;background:#16a34a;color:#fff;font-weight:900;display:flex;align-items:center;justify-content:center;font-size:1rem}
  .hhead h3{font-size:1.15rem;font-weight:900;color:#0a6c63}
  .hidx{font-size:.86rem;color:#0a6c63;font-weight:700;margin-top:4px}
  .hrow{display:flex;gap:10px;margin-top:11px;font-size:.9rem;line-height:1.6}
  .hlab{flex:none;width:70px;font-weight:800;color:#0a6c63}
  .hval{color:#4b5563}
  .hlinks{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
  .hlinks a{background:#f2fbfa;color:#0a6c63;font-weight:700;font-size:.85rem;padding:8px 14px;border-radius:999px;text-decoration:none}
  .hlinks a:hover{background:#e2f5f2}
  </style>
  <h1 style="font-size:1.5rem;font-weight:900;margin:8px 0 4px">🌿 웰니스 여행지 총정리 — 사람 몰리지 않는 동네에서 제대로 쉬기</h1>
  <p style="color:#6b7280;font-size:.95rem">요즘 웰니스·힐링 여행이 화제죠. 축제모아는 감성 큐레이션 대신 <b>실제 방문 데이터</b>로 접근합니다. 성수기 배수가 낮아 평소보다 사람이 몰리지 않는 동네를 골라, 그 동네의 온천·계곡·휴양형 숙소(한옥·펜션·관광호텔 등)를 한 번에 모았어요.</p>
  <div class="datebadge">📅 <b>${SEASON_Y}년 ${SEASON_M}월</b> 실적 기준 · 방문 데이터는 약 한 달 늦게 공개돼 <b>작년 같은 달</b>로 계절을 맞춥니다 · <a href="/trend/#howto">숫자 읽는 법 →</a></div>
  ${healBlocks}
  <h2 class="sec">이 순위는 어떻게 만들었나</h2>
  <p><b>성수기 배수 = ${SEASON_Y}년 ${SEASON_M}월 하루 평균 방문자 ÷ 그 해 평소 하루 평균 방문자.</b> 숫자가 낮을수록 이 달에 유독 붐비지 않는다는 뜻입니다. 그중 온천이나 계곡이 있는 동네만 골라 배수가 낮은 순으로 ${healTop.length}곳을 뽑았어요. 절대적으로 한산한 동네를 뜻하진 않으며, '이 동네의 평소 대비'라는 뜻입니다.</p>
  <p>숙소 목록은 한국관광공사 공공데이터 기준으로 한옥·펜션·휴양펜션·콘도미니엄·관광호텔만 골랐습니다. 가격이나 빈방 정보는 없어 예약은 각 숙소·예약 플랫폼에서 직접 확인해야 합니다.</p>
  ${buyBox('onsen')}
  <p class="note" style="margin-top:18px">데이터 출처: 한국관광공사 「한국관광 데이터랩」 지역별 방문자 수(시·군·구 단위) · 온천·계곡·숙소는 한국관광공사 TourAPI. 숙소 정보(체크인·주차 등)는 변경될 수 있으니 예약 전 확인하세요.</p>
  </div></main>`;
  
    const healingLd = `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org', '@type': 'ItemList',
      name: '사람 몰리지 않는 웰니스 여행지',
      numberOfItems: healTop.length,
      itemListElement: healTop.map((d, i) => ({ '@type': 'ListItem', position: i + 1, name: `${d.sido} ${d.name}` }))
    })}</script>`;
  
    writePage('healing', layout(
      `웰니스 여행지 총정리 — 사람 붐비지 않는 동네에서 제대로 쉬기 | ${SITE_NAME}`,
      `관광 빅데이터로 성수기 배수가 낮은 동네 ${healTop.length}곳을 뽑아 온천·계곡·휴양형 숙소와 함께 정리했습니다. 사람 많은 핫플 대신 조용한 곳에서 제대로 쉬고 싶을 때 참고하세요.`,
      '/healing/', healingContent, { jsonld: healingLd, ogImage: '/img/hero.webp' }));
    HEALING_URLS.push('/healing/');
  }
  
}

// ---------- 🧭 코스·일정 제안 /course/ ----------
// 시도별 POI 팩(JSON) → 정적 코스 12페이지 + 조건 입력형 제안기 허브
require('./course-data.js').build(ROOT);
const COURSE_URLS = require('./course.js').build({ ROOT, layout, writePage, SITE_NAME });

// ---------- ❄️ 겨울 축제 랜딩 /winter/ ----------
// 2026-08-18 전체 점검: 「겨울 축제 2026」이 GSC 2.9위인데 클릭 0 = 도착할 페이지가 없었다.
// 겸해서 «11월 이후 축제 재고 0» 구간에 계절 무관 자산(온천·오일장·걷기길)으로 가는 다리를 만든다.
const WINTER_URLS = require('./winter.js').build({ ROOT, layout, writePage, SITE_NAME, buyBox });

// ---------- 🌊 갯벌체험·해루질 물때 달력 /tide/ (2026-10-31 야외 취미 1차 시범) ----------
// 물때는 data/tide_fcst.json(국립해양조사원, _tide_collect.py 로 따로 수집) — 빌드는 네트워크를 안 쓴다.
let TIDE_URLS = [];
try { TIDE_URLS = require('./tide.js').build({ ROOT, layout, writePage, SITE_NAME }); }
catch (e) { console.log('  ⚠️ /tide/ 실패:', String(e && e.message).slice(0, 140)); }

// ---------- 👨‍👩‍👧 아이와 가볼만한 축제 /kids/ (2026-11-03 AI 노출 3순위 — 단일 질문 페이지) ----------
let KIDS_URLS = [];
try { KIDS_URLS = require('./kids.js').build({ ROOT, layout, writePage, SITE_NAME }); }
catch (e) { console.log('  ⚠️ /kids/ 실패:', String(e && e.message).slice(0, 140)); }

// ---------- 🌏 방문 차수별 추천 /{lang}/trip/ (5개 언어) ----------
// '두 번째 한국 여행 어디 가지'에 외국인 방문 순위·한국인 성수기 배수·등록 관광지 수로 답한다.
require('./trip-data.js').build(ROOT);
const TRIP_URLS = require('./trip.js').build({ ROOT, layout, writePage, SITE_NAME });

// ---------- 소개 · 문의 ----------
// ⚠️ 2026-08-18 전체 점검에서 발견: /about/ 과 /contact/ 는 2026-08-07에 손으로 만든 정적 HTML이라
//    빌드가 건드리지 않았다. 그 결과 이 두 페이지에만 **상단 네비게이션이 통째로 없고**(nav 0개),
//    헤더 검색창도 GA 이벤트 추적(track.js)도 없었다. 하필 애드센스 심사자가 반드시 보는 페이지다.
//    → 빌드가 생성하도록 옮긴다. 이제 메뉴가 늘어나면 여기도 같이 따라온다.
{
  const cnt = f => { try { const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')); return (Array.isArray(j) ? j.length : Object.keys(j).length).toLocaleString('ko-KR'); } catch (e) { return '—'; } };
  const nFest = (FESTIVAL_URLS.length || 0).toLocaleString('ko-KR');
  const aboutContent = `<main><div class="wrap"><article>
<h1>축제모아 소개</h1>
<p>전국의 축제와 오일장 일정을 한곳에 모아 무료로 제공하는 사이트입니다.</p>

<h2 class="sec">어떤 사이트인가요</h2>
<p>축제모아는 전국에서 열리는 지역 축제와 오일장(5일장) 일정을 한눈에 볼 수 있도록 모아 정리한 무료 정보 사이트입니다. 보령머드축제·화천산천어축제 같은 대형 축제부터 각 지역의 작은 오일장까지, 월별·지역별로 찾아보고 남은 날짜(D-day)와 가는 법, 준비물까지 확인할 수 있습니다. 한국어 외에 영어·일본어·중국어·스페인어로도 제공해, 한국을 찾는 외국인 여행자도 이용할 수 있습니다.</p>

<h2 class="sec">숫자로 보는 축제모아</h2>
<ul style="line-height:2">
<li>개별 축제 상세 페이지 <b>${nFest}개</b> — 축제마다 가는 법·근처 먹을 곳·붐빔 정도를 따로 계산합니다.</li>
<li>전국 걷기길 <b>${cnt('trails.json')}개</b> 코스 — 해파랑길·남파랑길·서해랑길·제주올레·갈맷길 등.</li>
<li>오일장 <b>${marketsDay.length}곳</b>의 장날 — 4·9일장처럼 날짜 규칙까지 정리했습니다(장날을 확인 못 한 ${marketsNoDay.length}곳은 따로 표시).</li>
<li>축제장까지 대중교통 <b>${cnt('transit_access.json')}건 실측</b> — 직선거리 추정이 아니라 실제 경로로 재본 값입니다.</li>
<li>음식점 <b>${cnt('restaurants_ko.json')}곳</b> · 카페 <b>${cnt('cafes_ko.json')}곳</b> · 숙소 <b>${cnt('stays_ko.json')}곳</b> — 코스를 짤 때 씁니다.</li>
<li>직접 취재·정리한 가이드 글 <b>${posts.length}편</b>.</li>
</ul>

<h2 class="sec">우리가 계산한 것과, 공공데이터 그대로인 것</h2>
<p>정보의 출처를 섞지 않으려고 합니다.</p>
<ul style="line-height:2">
<li><b>공공데이터 그대로</b> — 축제 개요 설명, 주소·좌표·문의처, 걷기길 거리와 난이도는 한국관광공사 TourAPI와 전국길관광정보 표준데이터의 내용입니다. 우리가 다시 쓰지 않고 출처를 밝혀 그대로 싣습니다.</li>
<li><b>우리가 계산한 것</b> — 「이달 이 동네가 평소의 몇 배로 붐비는가」(관광 빅데이터 방문자 수 기준), 축제장까지 걸리는 실제 대중교통 시간, 동선 순서와 하루 일정, 여행 비용 비교, 축제별 준비물 매칭은 우리가 직접 계산해 만든 것입니다.</li>
<li><b>우리가 쓴 것</b> — 가이드 글 ${posts.length}편과 각 페이지의 설명 문장.</li>
</ul>

<h2 class="sec">왜 만들었나요</h2>
<p>축제와 오일장 정보는 여러 기관·지자체 사이트에 흩어져 있어 한 번에 보기 어렵습니다. "이번 주말 근처에 갈 만한 축제가 있을까?", "우리 동네 장날이 언제지?" 같은 궁금증을 한 곳에서 빠르게 해결할 수 있도록 만들었습니다.</p>

<h2 class="sec">정보 출처와 갱신</h2>
<p>축제·오일장 정보는 공공데이터와 각 주최 측·지자체 공개 자료를 참고해 정리하며, 새로운 일정과 변경 사항을 반영해 지속적으로 업데이트합니다. 다만 <b>축제 일정은 기상·주최 측 사정에 따라 변경되거나 취소될 수 있습니다.</b> 방문 전에는 반드시 해당 축제의 공식 홈페이지나 주최 기관을 통해 최종 일정을 확인해 주세요.</p>

<h2 class="sec">우리가 못 하는 것</h2>
<p>쓸모 있으려면 못 하는 것부터 밝히는 게 맞다고 봅니다.</p>
<ul style="line-height:2">
<li>이동 시간은 별도 조회 전에는 <b>직선거리 기반 추정치</b>입니다. 실제 도로 경로가 아닙니다.</li>
<li>영업시간·휴무일은 <b>공공데이터에 등록된 곳만</b> 표시합니다. 없는 곳이 더 많습니다.</li>
<li>숙소는 위치와 유형만 보여주고 <b>가격·빈방·예약은 다루지 않습니다.</b></li>
<li>붐빔 배수는 그 장소가 아니라 <b>그 시·군·구</b>의 방문자 수 기준입니다.</li>
</ul>

<h2 class="sec">매일 어떻게 확인하나요</h2>
<p>공공데이터를 받아 그대로 풀어놓기만 하면, 틀린 것이 틀린 채 그대로 남습니다. 그래서 매일 같은 순서를 돌리며 <b>오늘 올라온 것이 어제 것과 같은지</b>를 맞춰봅니다.</p>
<ul style="line-height:2">
<li><b>갱신</b> — 축제·오일장·날씨 데이터를 다시 받아 반영합니다.</li>
<li><b>자동 점검</b> — 설명이 비어 있거나, 링크가 끊겼거나, 좌표가 한국 밖이거나, 「N곳」이라 써놓고 실제로는 그보다 적게 보여주는 면이 없는지 빌드마다 기계가 먼저 걸러냅니다.</li>
<li><b>사람 확인</b> — 그중 <b>개최가 임박한 축제</b>는 사람이 직접 취소·연기·장소 변경이 있었는지 다시 찾아봅니다. 기계가 못 잡는 건 「데이터엔 그대로 있는데 현실에선 취소된」 경우라서입니다.</li>
<li><b>끝난 축제</b> — 지나간 축제는 검색 결과에서는 빼고, 그 이름을 아는 분이 찾을 수 있도록 사이트 안 검색에는 남깁니다. 이름을 아는 사람에게 「없다」고 답하는 건 저희 쪽 손실입니다.</li>
<li><b>주소 정리</b> — 사라진 페이지는 빈 화면을 띄우지 않고 관련 페이지로 보냅니다.</li>
</ul>
<p>그래도 틀립니다. 수집·검증 기준과 우리가 하지 않는 것은 <a href="/editorial/">편집 원칙</a>에 더 자세히 적어 두었습니다.</p>

<h2 class="sec">만드는 사람</h2>
<p>축제모아는 <b>개인 운영자 구희완(장사하는남자 장남)</b>이 만들고 운영합니다. 데이터 수집·정리는 프로그램의 도움을 받지만, 어떤 정보를 싣고 무엇을 빼는지는 운영자가 직접 정하고 책임집니다. 직접 다녀온 길과 장터 이야기는 운영자의 <a href="https://blog.naver.com/goohw" rel="noopener" target="_blank">네이버 블로그 «축제모아 · 전국 축제 여행 기록»</a>에 따로 적고 있습니다.</p>
<p>연락: <a href="mailto:goohw593@gmail.com">goohw593@gmail.com</a> · 잘못된 정보 제보는 <a href="/contact/">문의 페이지</a>로 받습니다.</p>

<h2 class="sec">이용 안내</h2>
<p>모든 정보는 무료이며 회원가입이 필요 없습니다. 사이트 운영은 광고와 상품 판매 수익으로 이루어집니다. 일부 상품 링크는 쿠팡 파트너스 활동의 일환으로 수수료를 제공받으며, 해당 위치에 그 사실을 표시합니다. 운영자가 함께 운영하는 쇼핑몰 쿠웅샵에서 직접 판매하는 상품도 같은 방식으로 구분해 표시합니다.</p>
<p>일정 오류나 누락을 발견하시면 <a href="/contact/">문의 페이지</a>로 알려주세요. 확인 후 신속히 반영하겠습니다. 편집·검수 기준은 <a href="/editorial/">편집 원칙</a>에, 개인정보 처리에 관한 사항은 <a href="/privacy/">개인정보처리방침</a>에서 확인하실 수 있습니다.</p>
</article></div></main>`;
  writePage('about', layout(
    `소개 — 축제모아는 어떤 사이트인가요 | ${SITE_NAME}`,
    `축제모아는 전국 축제 ${nFest}곳과 오일장·걷기길 일정을 모아 무료로 제공합니다. 공공데이터를 그대로 싣는 부분과 우리가 직접 계산한 부분(붐빔 배수·대중교통 실측·동선)을 구분해 밝힙니다.`,
    '/about/', aboutContent));

  const contactContent = `<main><div class="wrap"><article>
<h1>문의하기</h1>
<p>일정 제보나 제안이 있으면 편하게 연락해 주세요.</p>

<h2 class="sec">이메일</h2>
<p>모든 문의는 아래 이메일로 받습니다. 보통 <b>2~3일 이내</b>에 답변드립니다.</p>
<p style="font-size:1.1rem;font-weight:800"><a href="mailto:goohw593@gmail.com">goohw593@gmail.com</a></p>

<h2 class="sec">이런 문의를 받아요</h2>
<ul style="line-height:2">
<li><b>일정 오류·변경 제보</b> — 날짜나 장소가 실제와 다르거나 취소된 축제를 발견하셨다면 알려주세요. 어느 페이지인지 주소를 함께 주시면 가장 빠릅니다.</li>
<li><b>축제·오일장 추가 요청</b> — 목록에 없는 축제나 장터를 제보해 주시면 확인 후 추가합니다. 공공데이터에 등록되지 않은 행사도 근거가 있으면 싣습니다.</li>
<li><b>제휴·광고 문의</b> — 지자체·주최 측 협업이나 광고 관련 문의를 받습니다.</li>
<li><b>정보 정정 요청</b> — 잘못된 정보를 발견하셨다면 근거와 함께 알려주세요.</li>
<li><b>사진·저작권 관련</b> — 게재된 이미지에 권리 문제가 있다면 알려주시는 대로 내리고 확인하겠습니다.</li>
</ul>

<h2 class="sec">제보가 반영되는 방식</h2>
<p>받은 내용은 공공데이터·주최 측 공지와 대조한 뒤 반영합니다. 확인이 안 되는 내용은 <b>추측해서 싣지 않고</b> 「확인하지 못했습니다」로 남겨 둡니다. 반영되면 해당 페이지의 수정일이 함께 갱신됩니다.</p>

<h2 class="sec">운영</h2>
<p>축제모아는 쿠웅샵이 운영합니다. 사이트 운영은 광고와 상품 판매 수익으로 이루어지며, 제휴 링크가 있는 자리에는 그 사실을 표시합니다. 자세한 내용은 <a href="/about/">소개</a>와 <a href="/editorial/">편집 원칙</a>을 참고해 주세요.</p>

<h2 class="sec">안내</h2>
<p>축제 일정은 기상·주최 측 사정에 따라 변경될 수 있어, 방문 전 공식 홈페이지 확인을 권합니다. 개인정보 처리에 관한 사항은 <a href="/privacy/">개인정보처리방침</a>을 참고하시기 바랍니다.</p>
</article></div></main>`;
  writePage('contact', layout(
    `문의 — 일정 오류 제보·제휴 | ${SITE_NAME}`,
    `축제 일정 오류 제보, 목록에 없는 축제·오일장 추가 요청, 제휴·광고 문의를 받습니다. 받은 제보는 공공데이터·주최 측 공지와 대조한 뒤 반영합니다.`,
    '/contact/', contactContent));
}

// ---------- 📣 매체 소개 /advertise/ ----------
//
// 왜 만드나 (2026-09-04) — 장남 님: 「광고 문의나 협업 문의가 들어왔으면 좋겠다」.
//   실태를 보니 **받을 준비가 안 돼 있었다.** `/contact/` 에 「제휴·광고 문의」 한 줄이 있긴 한데
//   여섯 가지 문의 유형 중 하나로 묻혀 있고, **광고주가 판단할 근거(트래픽·독자·게재면)가 어디에도 없다.**
//   광고를 집행하는 쪽은 「얼마나 오나·누가 오나·어디에 실리나」를 못 보면 문의 자체를 안 한다.
//
// ⚠️ **숫자를 부풀리지 않는다.** 우리는 하루 249명(최근 7일)짜리 작은 매체다.
//   작은 숫자를 정직하게 쓰고 **성장률과 «어떤 사람이 오는지»를 같이** 보여주는 쪽이 신뢰가 된다.
//   부풀렸다가 광고주가 GA를 확인하는 순간 관계가 끝난다.
// ⚠️ **단가를 적지 않는다.** 규모가 작아 표준 단가를 만들 단계가 아니고, 적어 두면 협의 여지가 없어진다.
// ⚠️ 여기 숫자는 «빌드 시점의 콘텐츠 규모»만 자동이고, 트래픽은 손으로 갱신한다(GA4 실측).
//   → 트래픽 숫자를 고칠 땐 **반드시 GA4로 다시 재고** 기준일을 같이 바꾼다.
const ADV_TRAFFIC = {
  asOf: '2026-09-04',
  daily: 249,        // 최근 7일 평균 (GA4 실측)
  users28: 3620,     // 28일 사용자
  pv28: 5812,        // 28일 페이지뷰
  naverPct: 64,      // 네이버 유입 비중
  mobilePct: 75,     // 모바일 비중
  engagePct: 71      // 참여율(모바일)
};
{
  const nFest = FESTIVAL_URLS.length;
  const MAIL = 'goohw593@gmail.com';
  const advContent = `<main><div class="wrap"><article class="post">
<h1 class="page-h1">📣 축제모아 매체 소개</h1>
<p class="page-sub">광고·제휴를 검토하시는 분들이 판단하실 수 있도록 <b>실제 측정값</b>만 적었습니다. 부풀린 숫자는 없습니다.</p>

<h2 class="sec">어떤 사람들이 오나</h2>
<p>축제모아는 <b>「이번 주말에 어디 갈까」를 찾는 사람</b>이 오는 곳입니다. 광고를 보러 오는 곳이 아니라 <b>일정을 확인하러</b> 오는 곳이라, 방문자의 관심사가 뚜렷합니다 — 지역 축제, 오일장, 걷기길, 가족 나들이.</p>
<div class="advgrid">
<div><b>하루 ${ADV_TRAFFIC.daily}명</b><span>최근 7일 평균</span></div>
<div><b>${ADV_TRAFFIC.users28.toLocaleString()}명</b><span>최근 28일 방문자</span></div>
<div><b>${ADV_TRAFFIC.pv28.toLocaleString()}</b><span>최근 28일 페이지뷰</span></div>
<div><b>${ADV_TRAFFIC.naverPct}%</b><span>네이버 검색 유입</span></div>
<div><b>${ADV_TRAFFIC.mobilePct}%</b><span>모바일</span></div>
<div><b>${ADV_TRAFFIC.engagePct}%</b><span>참여 세션 비율</span></div>
</div>
<p class="note">${ADV_TRAFFIC.asOf} Google Analytics 4 기준. <b>성장 중인 매체입니다</b> — 최근 7일 방문자가 지난 90일 전체의 46%였습니다. 검토 시점의 최신 수치가 필요하시면 문의 주시면 캡처를 드립니다.</p>

<h2 class="sec">무엇을 다루나</h2>
<ul class="advlist">
<li><b>개별 축제 페이지 ${nFest.toLocaleString()}개</b> — 축제마다 가는 법·근처 먹을 곳·붐빔 정도·당일 날씨를 따로 계산합니다.</li>
<li><b>오일장(5일장) ${marketsAll.length.toLocaleString()}곳</b> — 장날 규칙까지 정리했습니다. 사이트에서 가장 많이 보는 면입니다.</li>
<li><b>월별 축제 일정</b> — 「9월 축제」처럼 달로 찾는 사람이 두 번째로 많습니다.</li>
<li><b>걷기길·실내 여행지·무장애 여행·반려견 동반</b> 등 주제별 면.</li>
<li><b>영어·일본어·중국어(간체·번체)·스페인어</b> — 한국을 찾는 외국인 여행자용 면이 따로 있습니다.</li>
</ul>

<h2 class="sec">이런 문의를 받습니다</h2>
<div class="advbox">
<h3>🏛 지자체·축제 주최 측</h3>
<p>축제 소개를 더 자세히 싣고 싶으신 경우, 공식 사진·홈페이지·예매 링크를 반영하고 싶으신 경우, 개막 전 노출을 상의하고 싶으신 경우. <b>정보 정정과 공식 자료 반영은 무료입니다</b> — 저희도 정확한 게 낫습니다.</p>
</div>
<div class="advbox">
<h3>🎒 여행·아웃도어·지역 상품 브랜드</h3>
<p>축제·나들이 맥락에 맞는 상품이라면 게재를 상의할 수 있습니다. ⚠️ <b>맥락에 맞지 않는 광고는 받지 않습니다.</b> 방문자가 일정을 확인하러 온 곳이라, 관계없는 배너를 붙이면 매체가 먼저 망가집니다.</p>
</div>
<div class="advbox">
<h3>🔗 데이터·콘텐츠 제휴</h3>
<p>축제·오일장 일정 데이터를 쓰고 싶으신 경우, 저희 콘텐츠를 인용·전재하고 싶으신 경우, 공동 기획을 제안하고 싶으신 경우.</p>
</div>

<h2 class="sec">사람이 가장 많이 보는 면</h2>
<p>어디에 실리는지가 중요하실 테니, <b>실제 방문 순서</b>를 그대로 적습니다(최근 28일 기준).</p>
<div class="advtab"><table>
<thead><tr><th>면</th><th>28일 세션</th><th>어떤 사람이 오나</th></tr></thead>
<tbody>
<tr><td><b>오일장 전국</b><br><span class="advu">/jangteo/</span></td><td>1,204</td><td>「오늘 장날 어디」를 찾는 사람. 40~60대 비중이 높고 지역이 넓게 퍼져 있습니다.</td></tr>
<tr><td><b>이달의 축제</b><br><span class="advu">/2026-09/ 등</span></td><td>522</td><td>「9월 축제」로 검색해 <b>주말 계획을 세우는 사람</b>. 체류 171초로 가장 오래 봅니다.</td></tr>
<tr><td><b>개별 축제</b><br><span class="advu">/festival/…</span></td><td>축제별 26~61</td><td>그 축제 이름을 <b>콕 집어</b> 검색한 사람. 방문 의사가 가장 뚜렷합니다.</td></tr>
<tr><td><b>홈</b><br><span class="advu">/</span></td><td>123</td><td>재방문·브랜드 검색. 체류 760초로 압도적으로 깁니다.</td></tr>
</tbody>
</table></div>
<p class="note">지역 축제·지역 상품이라면 <b>해당 축제 페이지와 그 달의 일정 페이지</b>에 함께 실리는 편이 가장 자연스럽습니다.</p>

<h2 class="sec">계절을 타는 매체입니다</h2>
<p>축제는 <b>봄(4~5월)과 가을(9~10월)</b>에 몰립니다. 방문자도 같이 움직입니다. 여름은 물놀이·머드 축제로, 겨울은 눈·빙어 축제로 성격이 바뀝니다. <b>집행 시기를 성수기에 맞추시는 편</b>이 같은 예산으로 더 많이 노출됩니다. 어느 달에 어떤 축제가 몰리는지는 <a href="/${MONTHS_ROTATED[0].key}/">월별 일정</a>에서 그대로 보실 수 있습니다.</p>

<h2 class="sec">저희가 지키는 것</h2>
<ul class="advlist">
<li><b>광고와 정보를 섞지 않습니다.</b> 상품이 실리는 자리에는 「직접 판매하는 상품입니다」처럼 그 사실을 표시합니다.</li>
<li><b>돈을 받고 일정·순위를 바꾸지 않습니다.</b> 축제 목록의 순서는 날짜와 데이터로만 정합니다.</li>
<li><b>없는 정보를 지어내지 않습니다.</b> 확인 못 한 것은 「확인하지 못했습니다」로 남겨 둡니다.</li>
</ul>

<h2 class="sec">문의</h2>
<p class="advmail"><a href="mailto:${MAIL}?subject=%5B%EC%B6%95%EC%A0%9C%EB%AA%A8%EC%95%84%5D%20%EA%B4%91%EA%B3%A0%C2%B7%EC%A0%9C%ED%9C%B4%20%EB%AC%B8%EC%9D%98">${MAIL}</a></p>
<p class="note">보통 2~3일 이내에 답변드립니다. 어떤 축제·어떤 면인지 함께 주시면 가장 빠릅니다. 일정 오류 제보나 그 밖의 문의는 <a href="/contact/">문의하기</a>를 이용해 주세요.</p>
</article></div></main>
<style>
.advgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:11px;margin:14px 0}
.advgrid div{background:#f4faf8;border:1.5px solid #dcefeb;border-radius:13px;padding:14px 16px}
.advgrid b{display:block;font-size:1.32rem;font-weight:900;color:#0a6c63;line-height:1.25}
.advgrid span{font-size:.84rem;color:#6b7280}
.advlist{margin:10px 0 0;padding-left:20px}
.advlist li{color:#374151;font-size:.97rem;line-height:1.85;margin-bottom:6px}
.advbox{background:#fff;border:1.5px solid #e6eaee;border-radius:14px;padding:14px 17px;margin:11px 0}
.advbox h3{font-size:1rem;font-weight:900;color:#0a6c63;margin:0 0 6px}
.advbox p{color:#374151;font-size:.95rem;line-height:1.8;margin:0}
.advmail{margin:10px 0}
.advmail a{display:inline-block;background:#0f9d8f;color:#fff;font-weight:800;font-size:1.02rem;padding:13px 26px;border-radius:12px;text-decoration:none}
.advtab{overflow-x:auto;margin:12px 0}
.advtab table{width:100%;border-collapse:collapse;font-size:.92rem;min-width:460px}
.advtab th,.advtab td{border-bottom:1px solid #e6eaee;padding:10px 12px;text-align:left;vertical-align:top;color:#374151}
.advtab th{background:#f4faf8;color:#0a6c63;font-weight:800;white-space:nowrap}
.advu{font-size:.8rem;color:#9aa3af;font-weight:600}
</style>`;
  writePage('advertise', layout(
    `광고·제휴 문의 — 매체 소개 | ${SITE_NAME}`,
    `축제모아 매체 소개서. 방문자 규모·유입 경로·다루는 주제를 실제 측정값으로 공개합니다. 지자체·축제 주최 측, 여행 브랜드, 데이터 제휴 문의를 받습니다.`,
    // 🔻 2026-09-17 noindex — 광고주용 모집면이다. GSC 90일 노출 0 · 클릭 0.
    //   검색으로 찾아올 페이지가 아니고(푸터 링크로 들어온다), 애드센스 심사에서는
    //   「방문자에게 쓸모있는 콘텐츠」로 치지 않는다. 페이지는 그대로 살려둔다.
    //   ⚠️ /about/ · /contact/ · /privacy/ 는 반대로 애드센스가 요구하는 신뢰 페이지라 색인 유지.
    '/advertise/', advContent, { noindex: true }));
}

// ---------- 404 ----------
// ⚠️ 2026-08-18 전체 점검: 없는 주소를 밟으면 흰 화면에 text/plain 404가 떴다.
//    사이트 안으로 되돌릴 동선이 0이었다. Vercel 정적 호스팅은 루트 404.html을 자동으로 쓴다.
{
  const notFound = `<main><div class="wrap" style="text-align:center;padding:40px 0 20px">
<div style="font-size:3rem">🎪</div>
<h1 style="font-size:1.5rem;font-weight:900;margin:10px 0 6px">찾으시는 페이지가 없습니다</h1>
<p style="color:#6b7280;line-height:1.8">주소가 바뀌었거나, 끝난 축제라 정리된 페이지일 수 있습니다.<br>아래에서 다시 찾아보세요.</p>
<div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:22px 0">
<a href="/" style="background:#0f9d8f;color:#fff;font-weight:800;padding:11px 20px;border-radius:999px;font-size:.95rem">🏠 홈으로</a>
<a href="/search/" style="background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;padding:11px 20px;border-radius:999px;font-size:.95rem">🔎 축제 검색</a>
<a href="/${CUR_MONTH_KEY}/" style="background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;padding:11px 20px;border-radius:999px;font-size:.95rem">📅 이달의 축제</a>
<a href="/festival/" style="background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;padding:11px 20px;border-radius:999px;font-size:.95rem">📄 축제 상세</a>
<a href="/jangteo/" style="background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;padding:11px 20px;border-radius:999px;font-size:.95rem">🏮 전국 오일장</a>
<a href="/trails/" style="background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;padding:11px 20px;border-radius:999px;font-size:.95rem">🥾 걷기 여행</a>
<a href="/course/" style="background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;padding:11px 20px;border-radius:999px;font-size:.95rem">🧭 코스 짜기</a>
</div>
<p style="color:#9ca3af;font-size:.9rem">축제 이름을 아신다면 위쪽 검색창에 바로 넣어 보세요. 끝난 축제도 검색됩니다.</p>
</div></main>`;
  fs.writeFileSync(path.join(ROOT, '404.html'),
    layout(`페이지를 찾을 수 없습니다 | ${SITE_NAME}`, '찾으시는 페이지가 없습니다. 축제 검색·월별 일정·오일장·걷기길에서 다시 찾아보세요.', '/404', notFound, { noindex: true }));
  console.log('✓ 404.html');
}

// ---------- sitemap / robots ----------
const urls = ['/', ...MONTHS.map(m => `/${m.key}/`), '/search/', ...(holidays.length ? ['/holiday/'] : []), '/pet/', ...(apiAccessible.length ? ['/accessible/'] : []), ...INDOOR_URLS, ...(apiTrails.length ? ['/trails/'] : []), ...(apiValleys.length ? ['/valley/'] : []), ...(apiMaple.length ? ['/maple/'] : []), ...(apiFlower.length ? ['/flower/'] : []), ...(apiOnsen.length ? ['/onsen/'] : []), '/jangteo/', '/test/', '/trip-cost/', ...CITYTOUR_URLS, ...(visitors.kor && visitors.kor.length ? ['/trend/'] : []), ...SIDO_URLS, ...THEME_URLS, ...TRAIL_URLS, ...WALK_URLS, ...TREND_LANG_URLS, '/blog/', ...posts.map(p => `/blog/${p.slug}/`), '/letter/', '/about/', EDITORIAL_URL, '/contact/', '/advertise/', '/privacy/',...(apiFestsEn.length ? ['/en/', '/en/search/'] : []), ...EN_FESTIVAL_URLS, ...EN_JANGTEO_URLS, ...EN_BLOG_URLS, ...(apiFestsJa.length ? ['/ja/', '/ja/search/'] : []), ...JA_JANGTEO_URLS, ...JA_FESTIVAL_URLS, ...JA_HOLIDAY_URLS, ...JA_BUSY_URLS, ...JA_DAYTRIP_URLS, ...JA_PALACE_URLS, ...JA_GRANDSALE_URLS, ...JA_PLACES_URLS, ...(apiFestsEs.length ? ['/es/', '/es/search/'] : []), ...ES_JANGTEO_URLS, ...(apiFestsZh.length ? ['/zh/', '/zh/search/'] : []), ...ZH_JANGTEO_URLS, ...(apiFestsTw.length ? ['/tw/', '/tw/search/'] : []), ...TW_EXTRA_URLS, ...TW_BUSY_URLS, ...MOUNTAIN_URLS, ...CAFE_URLS, ...HOT_URLS, ...HEALING_URLS, ...COURSE_URLS, ...WINTER_URLS, ...TIDE_URLS, ...KIDS_URLS, ...JANGTEO_SIDO_URLS, ...JANGTEO_SIGUNGU_URLS, ...JANGTEO_ENDDAY_URLS, ...SIDO_HUB_URLS, ...TRIP_URLS, ...FESTIVAL_URLS, ...MAP_URLS, ...INTL_URLS, ...CHUSEOK_URLS, ...SEOUL_URLS, ...BUSAN_URLS, ...JEJU_URLS, ...MUSEUM_URLS, ...CITY_URLS, ...INTL_CITY_URLS];
// noindex 페이지는 사이트맵에서 뺀다 — "색인해라(사이트맵) + 하지마라(noindex)"는 모순 신호다.
// 🔁 2026-08-19: en/ja/zh 사이트맵 제외를 되돌린다(위 layout()의 forceNoindex 주석 참고).
//    구글 클릭 0을 보고 뺐지만 GA4로는 구글 아닌 검색엔진에서 16세션/28일이 들어오고 있었다.
// 🔻 2026-09-17: tw·zh·es 색인 보류 — layout() 의 SUSPEND_LANGS 주석 참고.
//    사이트맵에서도 뺀다. 「색인해라(사이트맵) + 하지마라(noindex)」는 모순이다.
const SUSPEND_LANG_URLS = urls.filter(u => /^\/(es)\//.test(u)); // 2026-09-30 tw·zh 재개
// 🔻 2026-09-17: /advertise/ 도 색인에서 뺀다 — 광고주 모집면(GSC 90일 노출 0).
//    /about/ · /contact/ · /privacy/ · /editorial/ 는 신뢰 페이지라 그대로 둔다.
const NOINDEX_URLS = new Set([...SIDO_URLS, ...THEME_URLS, ...SUSPEND_LANG_URLS, '/advertise/', ...PRUNE_NOINDEX]);
// 끝난 축제(2026-08-18): 색인·사이트맵에서만 뺀다. 헤더검색에는 남긴다 —
// 축제 이름을 아는 사람이 검색했는데 "없다"고 답하면 그건 우리 쪽 손실이다.
const ENDED_FEST_URLS = new Set(FESTIVAL_URLS.noindex || []);
const sitemapUrls = urls.filter(u => !NOINDEX_URLS.has(u) && !ENDED_FEST_URLS.has(u));

// ---------- 헤더 검색 인덱스 /hsearch.json ----------
// 로고와 메뉴 사이가 비어 있어서 검색창을 넣었다(2026-08-10).
// ⚠️ 축제 이름을 아는 사람이 가장 많은데, 그동안 검색은 메뉴 안에 숨어 있었다.
// 인덱스는 **빌드가 끝난 뒤 실제 생성된 HTML의 <title>** 에서 뽑는다 — 목록을 따로 관리하면 반드시 어긋난다.
{
  const KIND = u =>
    u.startsWith('/festival/') && u !== '/festival/' ? '축제' :
    u.startsWith('/course/') && u !== '/course/' ? '코스' :
    u.startsWith('/trails/') && u !== '/trails/' ? '걷기길' :
    u.startsWith('/blog/') && u !== '/blog/' ? '가이드' :
    /^\/(en|ja|es|zh|tw)\//.test(u) ? '' : '페이지';
  const idx = [];
  urls.forEach(u => {
    if (!KIND(u)) return;
    if (NOINDEX_URLS.has(u)) return;
    const f = path.join(ROOT, u === '/' ? 'index.html' : u.replace(/^\/|\/$/g, '') + '/index.html');
    let t = '';
    try { t = (fs.readFileSync(f, 'utf8').match(/<title>([^<]*)<\/title>/) || [])[1] || ''; } catch (e) { return; }
    // "안동국제탈춤페스티벌 — 9월 24일 일정… | 축제모아" → 앞부분만
    t = t.split('|')[0].split(' — ')[0].split(' - ')[0].trim();
    if (!t) return;
    idx.push([t, u, KIND(u)]);
  });
  fs.writeFileSync(path.join(ROOT, 'hsearch.json'), JSON.stringify(idx));
  console.log('✓ hsearch.json —', idx.length, '건 (헤더 검색)');
}


// ---------- lastmod: 진짜 바뀐 날짜만 ----------
// 매 빌드마다 109개 전부 오늘 날짜로 찍으면 크롤러가 "이 사이트는 매일 전체가 바뀐다"고 학습하고
// 결국 lastmod를 무시한다. 페이지 내용 해시를 저장해 두고, 내용이 그대로면 이전 날짜를 유지한다.
// (날짜·시간이 박히는 부분은 해시 전에 지운다 — 안 그러면 매일 전부 '변경됨'이 된다)
const LM_PATH = path.join(ROOT, 'data', 'lastmod.json');
let LM = {};
try { LM = JSON.parse(fs.readFileSync(LM_PATH, 'utf8')); } catch (e) { LM = {}; }
const crypto = require('crypto');
function pageHash(u) {
  const f = path.join(ROOT, u === '/' ? 'index.html' : u.replace(/^\/|\/$/g, '') + '/index.html');
  let h;
  try { h = fs.readFileSync(f, 'utf8'); } catch (e) { return null; }
  // 2026-10-02 실측: 899장 전부가 매일 «변경됨»이었다(사이트맵 lastmod 가 전부 오늘·어제).
  //   원인 = ①메뉴의 축제 개수 «332개» ②어제 날짜 «2026-10-01.» 기준일 표기 ③날씨(아이콘·기온·강수확률)
  //   ④오일장 «다음 장날» — 내용이 아닌 장식이 매일 바뀌어 크롤러에게 «lastmod 는 믿을 수 없다»를 가르치고 있었다.
  //   → 해시는 «본문(<main>) + 제목 + 설명»만 보고, 장식성 변동을 지운 뒤에 잰다. 진짜 내용(축제 날짜·목록)이 바뀌면 여전히 갱신된다.
  const near = new Set([-3, -2, -1, 0, 1].map(k => new Date(new Date(TODAY).getTime() + k * 864e5).toISOString().slice(0, 10)));
  const head = (h.match(/<title>[\s\S]*?<\/title>/) || [''])[0] + (h.match(/<meta name="description"[^>]*>/) || [''])[0];
  const main = (h.match(/<main[\s\S]*<\/main>/) || [h])[0];
  h = (head + main)
    .replace(/20\d\d-\d\d-\d\d/g, d => near.has(d) ? '' : d)                 // 오늘 근처 기준일·갱신일
    .replace(/<script[\s\S]*?<\/script>/g, '')
    // 2026-10-06 실측: 그래도 하루에 57%가 «변경됨». 날씨 칩이 예보가 있는 날만 «통째로» 붙었다 빠졌다 하고(도시 하위 페이지),
    //   장날 페이지의 «다음 장날 10월 7일 (수) · 내일»·«오늘(10월 6일) 이후만» 이 매일 바뀌었다 → 이것도 지운다.
    .replace(/<span class="wx-chip"[^>]*>[^<]*<\/span>/g, '')
    .replace(/<div class="jsg-next-d">[\s\S]*?<\/div>/g, '')
    .replace(/오늘\(\d{1,2}월 \d{1,2}일\)/g, '').replace(/<b>(오늘|내일|모레)<\/b>/g, '').replace(/today-open/g, '')
    .replace(/D-\d+|D-DAY|진행중|開催中|종료|일정 확인 중/g, '')            // D-day 배지
    .replace(/class="cnt">[^<]*/g, 'class="cnt">')                          // 메뉴 개수
    .replace(/title="[^"]*"/g, '').replace(/-?\d+(\.\d+)?\s*°[CF]?/g, '').replace(/(?:💧)?\s*\d+\s*%/g, '')   // 날씨
    .replace(/class="wx[^"]*"[^>]*>[^<]*/g, 'class="wx">').replace(/Open-Meteo[^<]*/g, '')               // 날씨 칩(비 여부 class 포함)·예보 시각
    .replace(/다음 장날\s*\d{1,2}\/\d{1,2}/g, '다음 장날')                                                  // 축제 상세의 «다음 장날»
    .replace(/[☀🌤⛅🌥☁🌦🌧⛈🌩🌨❄🌫🌙]️?/gu, '')
    .replace(/<lastmod>.*?<\/lastmod>/g, '');
  if (u.startsWith('/jangteo/')) h = h.replace(/\d{1,2}\/\d{1,2}(?=<)/g, '')   // 다음 장날(고정 주기에서 계산되는 값)
    .replace(/<div class="jsg-next-m">[^<]*/g, '')                              // 다음 장이 서는 시장 이름(매일 돌아감)
    .replace(/<span class="jsg-cal">(?:\d{1,2}월 [\d·]+일(?: · )?)+/g, '<span class="jsg-cal">');   // 석 달 장날 달력(지난 날짜가 매일 빠짐)
  return crypto.createHash('sha1').update(h).digest('hex');
}
const LM_NEW = {};
function lastmodOf(u) {
  const h = pageHash(u);
  if (!h) return TODAY;
  const prev = LM[u];
  // v2(2026-10-02 해시 방식 변경) 첫 빌드는 해시만 갈아끼우고 날짜는 그대로 둔다 — 방식 변경을 «내용 변경»으로 세지 않는다
  const date = (prev && (prev.h === h || prev.v !== 3)) ? prev.d : TODAY;   // v3 = 2026-10-06 정규화 보강
  LM_NEW[u] = { h, d: date, v: 3 };
  return date;
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${lastmodOf(u)}</lastmod></url>`).join('\n')}
</urlset>`;
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemap);
fs.writeFileSync(LM_PATH, JSON.stringify(LM_NEW, null, 0));

// ---------- 섹션별 사이트맵 + 사이트맵 인덱스 ----------
// 왜 쪼개나: 2026-08-08 서치콘솔 확인 결과 구글이 sitemap.xml을 **7/16에 마지막으로 읽고 29개**만
// 알고 있었다. 그 뒤에 만든 걷기길 39페이지 등이 통째로 미발견 상태였다.
// ① 새 URL(sitemap-index.xml)을 제출하면 같은 URL 재제출보다 확실하게 다시 읽는다.
// ② 섹션별로 나눠 두면 서치콘솔에서 "어느 묶음이 발견/색인이 안 되는지"를 따로 볼 수 있다.
const SEC = {
  // 축제 개별 페이지는 따로 낸다 — 신설 묶음이라 서치콘솔에서 발견·색인을 별도로 봐야 판단이 된다
  'sitemap-festival.xml': sitemapUrls.filter(u => /^\/festival\//.test(u)),
  'sitemap-course.xml': sitemapUrls.filter(u => /^\/course\//.test(u)),
  'sitemap-trails.xml': sitemapUrls.filter(u => /^\/trails\//.test(u)),
  'sitemap-blog.xml': sitemapUrls.filter(u => /^\/blog\//.test(u)),
  'sitemap-lang.xml': sitemapUrls.filter(u => /^\/(en|ja|es|zh|tw)\//.test(u))
};
SEC['sitemap-core.xml'] = sitemapUrls.filter(u =>
  !SEC['sitemap-festival.xml'].includes(u) && !SEC['sitemap-course.xml'].includes(u) &&
  !SEC['sitemap-trails.xml'].includes(u) && !SEC['sitemap-blog.xml'].includes(u) && !SEC['sitemap-lang.xml'].includes(u));
Object.entries(SEC).forEach(([file, list]) => {
  fs.writeFileSync(path.join(ROOT, file), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${list.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${(LM_NEW[u] || {}).d || TODAY}</lastmod></url>`).join('\n')}
</urlset>`);
});
fs.writeFileSync(path.join(ROOT, 'sitemap-index.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.keys(SEC).map(f => `<sitemap><loc>${SITE}/${f}</loc><lastmod>${TODAY}</lastmod></sitemap>`).join('\n')}
</sitemapindex>`);
console.log('✓ 섹션 사이트맵 —', Object.entries(SEC).map(([f, l]) => f.replace('sitemap-', '').replace('.xml', '') + ':' + l.length).join(' · '));
{
  const kept = Object.keys(LM_NEW).filter(u => LM_NEW[u].d !== TODAY).length;
  console.log('✓ sitemap —', sitemapUrls.length, '개(noindex', NOINDEX_URLS.size, '개 제외) · 내용 그대로라 이전 날짜 유지', kept, '개 / 갱신', sitemapUrls.length - kept, '개');
}
// 🚧 2026-10-02 — 「새 페이지 대량 생성 중단」 가드.
//   GSC 「발견됨-미색인」 186건의 주원인이 «어린 도메인에서 한꺼번에 찍어낸 묶음»이었다.
//   밀린 걸 구글이 소화할 때까지(10/9·10/16 재측정) 새 URL 은 한 빌드에 NEW_URL_LIMIT 개까지만 «조용히» 허용하고,
//   넘으면 크게 경고하고 data/new_urls_log.json 에 남긴다(빌드는 멈추지 않는다 — 다른 세션 배포를 깨지 않기 위해).
//   ⚠️ 경고가 뜨면: 의도한 생성인지 확인하고, 아니면 그 생성기를 되돌린다.
// 2026-10-16 최종 재측정 후 방침(장남 님: «정확성·보기 편함이 먼저, 색인은 그다음 — 순리대로»):
//   ✅ 축제 상세(/festival/·/xx/festival/)와 블로그 글은 «확인된 축제·글 하나 = 페이지 하나»라 한도에서 뺀다.
//      국문 축제 상세는 대량으로 올라가도 1~4일 안에 색인됐다(10/4·10/8·10/15 실측).
//   ⛔ 도시·외국어 도시·장소·오일장처럼 «같은 틀에 데이터만 바꿔 찍는» 묶음은 계속 한도 20 —
//      9/21주 도시 확장 묶음은 3주째 40% 안팎에서 정체(10/16 실측). 새로 열 땐 사람이 볼 고유 내용부터.
{
  const NEW_URL_LIMIT = 20;
  const ONE_TO_ONE = u => /^\/((en|ja|zh|tw|es)\/)?(festival|blog)\//.test(u.replace(SITE, ''));
  const freshAll = sitemapUrls.filter(u => !LM[u]);
  const fresh = freshAll.filter(u => !ONE_TO_ONE(u));
  if (freshAll.length - fresh.length) console.log('✓ 새 축제·글 페이지', freshAll.length - fresh.length, '개 (가드 한도 밖)');
  if (fresh.length) {
    const logP = path.join(ROOT, 'data', 'new_urls_log.json');
    let log = []; try { log = JSON.parse(fs.readFileSync(logP, 'utf8')); } catch (e) { }
    log.push({ d: TODAY, n: fresh.length, urls: fresh.slice(0, 200) });
    fs.writeFileSync(logP, JSON.stringify(log.slice(-60), null, 1));
  }
  if (fresh.length > NEW_URL_LIMIT) {
    console.log('\n🚨🚨🚨 [대량 생성 경고] 이번 빌드에서 사이트맵 새 URL', fresh.length, '개 (한도', NEW_URL_LIMIT, ')');
    console.log('   「발견됨-미색인」 소화 전 대량 생성 중단 원칙 위반 가능 — 예:', fresh.slice(0, 8).join(' '));
    console.log('   → data/new_urls_log.json 확인. 의도한 게 아니면 해당 생성기를 되돌릴 것.\n');
  } else {
    console.log('✓ 새 URL', fresh.length, '개 (대량 생성 가드 한도', NEW_URL_LIMIT, ')');
  }
}

// ---------- RSS 2.0 피드 (네이버 서치어드바이저 RSS 제출 / 구글 뉴스 / 피드 구독) ----------
// 원문 전체(content:encoded)를 실어 색인에 유리하게. 최신순 정렬.
function rfc822(d) { return new Date(d + 'T09:00:00+09:00').toUTCString(); }
function cdata(s) { return `<![CDATA[${String(s || '').replace(/\]\]>/g, ']]&gt;')}]]>`; }
const rssPosts = [...posts].sort((a, b) => String(b.date).localeCompare(String(a.date)));
const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${SITE_NAME} — 전국 축제·오일장 가이드</title>
<link>${SITE}/</link>
<atom:link href="${SITE}/rss.xml" rel="self" type="application/rss+xml"/>
<description>전국 축제·오일장 일정과 나들이 가이드. 월별 축제, 반려견 동반, 무장애 여행, 오일장 장날까지 한눈에.</description>
<language>ko</language>
<lastBuildDate>${rssPosts.length ? rfc822(rssPosts[0].date) : new Date().toUTCString()}</lastBuildDate>
<generator>chukjemoa build.js</generator>
${rssPosts.map(p => `<item>
<title>${cdata(p.title)}</title>
<link>${SITE}/blog/${p.slug}/</link>
<guid isPermaLink="true">${SITE}/blog/${p.slug}/</guid>
<pubDate>${rfc822(p.date)}</pubDate>
<description>${cdata(p.desc)}</description>
<content:encoded>${cdata(p.body)}</content:encoded>
</item>`).join('\n')}
</channel>
</rss>`;
fs.writeFileSync(path.join(ROOT, 'rss.xml'), rss);
console.log('✓ rss.xml —', rssPosts.length, '개 글');

// ⚠️ /api/ 는 반드시 막는다. 2026-08-09 서치콘솔에 "다른 4xx 문제로 차단됨"이 뜬 원인이
//    /api/tripcost 였다 — 페이지 JS가 부르는 주소를 구글이 따라가 GET으로 크롤링했고 400을 받았다.
//    API는 색인 대상이 아니므로 크롤 자체를 막는 게 맞다(그래야 4xx 오류가 아니라 '의도된 차단'이 된다).
// 🧹 2026-09-15 — robots 에서 sitemap.xml 줄을 뺐다.
//    실측: 섹션 6개 합집합 1,028개와 sitemap.xml 1,028개가 «차집합 0»인 완전 중복이었다.
//    두 줄을 다 두면 크롤러가 같은 1,028개를 두 번 읽는다. 지금 이 사이트는 허브 재크롤이
//    5~9일씩 밀리는 상태(2026-09-15: /ja/closed/ 9/6 · /jangteo/ 9/11)라 그 낭비가 아프다.
//    인덱스 한 줄이면 섹션 6개를 다 가리키므로 잃는 것이 없다.
// ⚠️ 그렇다고 sitemap.xml «파일»을 없애지는 말 것. /sitemap.xml 은 네이버·빙이 관습적으로
//    찾아가는 기본 경로다. 이 사이트는 세션의 70%가 네이버에서 온다 — 파일은 계속 만든다.
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *
Allow: /
Disallow: /api/
Sitemap: ${SITE}/sitemap-index.xml
`);
fs.writeFileSync(path.join(ROOT, 'ads.txt'), `google.com, pub-3293445488923111, DIRECT, f08c47fec0942fa0\n`);

// ---------- 웹 앱 매니페스트 (2026-09-11 신설) ----------
// 왜 필요한가: 아이폰은 «홈 화면에 추가»된 상태에서만 웹푸시를 받는다. 매니페스트가 없으면
//   구독 자체가 불가능하다. 2026-09-11 실측 — OneSignal 구독자 55명 중 iOS 0명,
//   그런데 GA4 28일 기준 iOS Safari 는 세션의 9.7%.
// ⚠️ .vercelignore 가 막는 건 /*.js·/*.md·/*.py·/*.ps1·/_* 다. 루트 .json 은 배포된다 — 확인 완료.
// ⚠️ start_url 의 utm 은 «홈 화면에서 연 것»을 GA4 에서 세기 위한 것이다. 지우면 설치 효과를
//    측정할 방법이 없어진다(사이트 어디에도 링크되지 않으므로 색인과는 무관하다).
fs.writeFileSync(path.join(ROOT, 'manifest.json'), JSON.stringify({
  name: '축제모아 — 전국 축제·오일장 일정',
  short_name: '축제모아',
  description: '전국 축제와 오일장(5일장) 일정을 공공데이터로 모아 월별·지역별로 정리합니다.',
  lang: 'ko',
  start_url: '/?utm_source=homescreen&utm_medium=pwa',
  scope: '/',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#ffffff',
  theme_color: '#E0502F',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ]
}, null, 1));
console.log('✓ manifest.json');

// ---------- IndexNow (2026-08-20, 빙 웹마스터 추천으로 신설) ----------
// 빙·야후·네이버(2023~ 참여)·얀덱스 등이 공유하는 IndexNow 프로토콜. 키 파일을 루트에 올려 두면
// 빙 웹마스터가 소유권 확인 없이도 그대로 검증한다. 실제 URL 제출은 submit-indexnow.js 가 담당
// (build.js 는 네트워크 호출을 하지 않는다 — 예약 빌드 안에서 걸리면 안 되므로 분리).
try {
  const INDEXNOW_KEY = fs.readFileSync(path.join(ROOT, 'indexnow.key'), 'utf8').trim();
  fs.writeFileSync(path.join(ROOT, `${INDEXNOW_KEY}.txt`), INDEXNOW_KEY);
  console.log('✓ IndexNow 키 파일 —', `${INDEXNOW_KEY}.txt`);
} catch (e) { console.log('⚠️ IndexNow 키 파일 생략(indexnow.key 없음)'); }

console.log('✓ sitemap.xml, robots.txt, ads.txt');

// 🔴 2026-09-17 — «리디렉트가 살아 있는 페이지를 가로채는» 사고를 막는다.
//   9/17 에 끝난 축제 6장을 지우면서 vercel.json 에 /festival/ 로 가는 301 을 걸었다.
//   그런데 그중 진주 국가유산야행·경산 갓바위 같은 것은 «연례» 축제다. 내년에 원천에
//   다시 뜨면 빌드가 같은 슬러그로 페이지를 만드는데, 리디렉트가 남아 있으면 그 페이지는
//   영영 안 열린다(308 로 허브에 가로채인다). 만든 사람도 몇 달 뒤엔 잊는다.
//   ⚠️ vercel.json 은 빌드가 아니라 «배포»가 읽으므로 빌드 로그 말고는 알 방법이 없다.
//      그래서 여기서 매 빌드 검사해 시끄럽게 알린다(배포는 막지 않는다 — 판단은 사람이 한다).
try {
  const vj = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const clash = (vj.redirects || []).map(r => String(r.source).replace(/\/$/, ''))
    .filter((s, i, a) => a.indexOf(s) === i)
    .filter(s => fs.existsSync(path.join(ROOT, s.replace(/^\//, ''), 'index.html')));
  if (clash.length) {
    console.log(`🔴 vercel.json 리디렉트가 «살아 있는 페이지»를 가로챈다 — ${clash.length}건`);
    clash.forEach(s => console.log(`   ${s}/ 는 지금 만들어졌는데 리디렉트가 걸려 있다 → vercel.json 에서 그 두 줄을 지울 것`));
  } else {
    console.log('✓ 리디렉트 충돌 없음 — 리디렉트 건 URL 중 되살아난 페이지 없음');
  }
} catch (e) { console.log('⚠️ vercel.json 리디렉트 검사 실패:', String(e.message).slice(0, 80)); }

// 🛒 2026-09-18 — 상품이 «등록만 되고 아무 페이지에도 안 붙는» 것을 매 빌드 알린다.
//   9/18 에 「보온보냉백이 어디에도 안 걸렸다」고 잘못 보고했다. 실제로는 jangteo 의 up 에
//   NOW_SEASON==='winter' 조건으로 들어 있어 «겨울에만» 나오는 정상 상태였다.
//   반대로 정말 부르는 곳이 «한 줄도 없는» 항목이 9개 있었는데 그건 아무도 몰랐다.
//   ⇒ 사람이 소스를 뒤지지 않고도 알 수 있게, 노출면 수를 세어 0인 것을 이름까지 찍는다.
//   ⚠️ 0장이 곧 사고는 아니다 — 계절(겨울 상품이 가을에 0장)·날씨 대기는 정상이다.
//      그래서 «막지 않고 알리기만» 한다. 판단은 사람이 한다.
// ⚠️ data/coupang_map.json 을 읽지 않는다 — 그 파일은 «손으로 돌리는» _cpdump.js 가 만들어서
//    낡으면 점검이 거짓말을 한다. COUPANG 은 이 파일(L386) 안에 살아 있으니 그걸 직접 본다.
// ⚠️ 자사/제휴 판정은 «주소»로 한다 — track.js 가 클릭 시 href 로 판정하므로 기준을 맞춰야
//    빌드 로그와 GA4 숫자가 같은 말을 한다(own 플래그와 주소가 어긋나면 주소가 맞다).
try {
  const items = COUPANG.items || {};
  const ks = Object.keys(items).filter(k => !items[k].retired);
  if (ks.length) {
    const seen = {};
    (function walk(d) {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        if (e.isDirectory()) {
          if (['node_modules', '.git', 'data', 'img', '.vercel', 'api', 'cardnews', 'scripts'].includes(e.name) || e.name.startsWith('.')) continue;
          walk(path.join(d, e.name));
        } else if (e.name.endsWith('.html')) {
          const h = fs.readFileSync(path.join(d, e.name), 'utf8');
          for (const k of ks) if (h.includes('data-bb="' + k + '"')) seen[k] = (seen[k] || 0) + 1;
        }
      }
    })(ROOT);
    const isCp = k => /coupang\.com/.test(String(items[k].url || ''));
    const zero = ks.filter(k => !seen[k]);
    const cpPages = ks.filter(isCp).reduce((s, k) => s + (seen[k] || 0), 0);
    const ownPages = ks.filter(k => !isCp(k)).reduce((s, k) => s + (seen[k] || 0), 0);
    console.log(`🛒 구매박스 노출면 — 자사 ${ownPages}장 · 제휴 ${cpPages}장 (제휴 비중 ${Math.round(cpPages / Math.max(1, cpPages + ownPages) * 100)}%)`);
    if (zero.length) {
      console.log(`   ⚠️ 어느 페이지에도 안 붙은 상품 ${zero.length}개 — 계절·날씨 대기인지 확인할 것`);
      console.log('      ' + zero.join(' · '));
    }
    const noPid = ks.filter(k => isCp(k) && !items[k].pid);
    if (noPid.length) console.log(`   🔴 제휴인데 상품번호(pid) 없음 ${noPid.length}개 — 파트너스 실적과 못 맞춘다: ${noPid.join(' · ')}`);
  }
} catch (e) { console.log('⚠️ 구매박스 노출 점검 생략:', String(e.message).slice(0, 80)); }

// ── 유예 페이지의 죽은 축제 링크 청소 (2026-09-22)
// ⚠️ 왜 후처리인가 — 유예로 살려 둔 상세는 «다시 만들어지지 않는다»(얼어붙은 HTML).
//    그래서 그때 걸어 둔 「같이 보면 좋은 축제」 링크가, 그 축제가 나중에 사라지거나
//    제목이 바뀌어 슬러그가 옮겨 가면 영구 404가 된다.
//    실사고: 강남페스티벌·금천시흥행궁문화제(9/20 얼어붙음)가 `/festival/2026-koriageuraendeuseil/`
//    을 각 2회 링크 — 그 축제는 TourAPI에서 제목이 「2027 코리아그랜드세일」로 바뀌며
//    슬러그가 `2027-…`로 옮겨 갔고 옛 폴더는 청소됐다. 총 끊긴 링크 4건의 원인이었다.
// ⇒ 렌더로는 못 고치니 «쓰고 난 뒤» 죽은 앵커만 떼어낸다. 앵커째 지워 사람을 404로 안 보낸다.
try {
  let fixedPages = 0, fixedLinks = 0;
  for (const f of FEST_KEPT) {
    const p = path.join(ROOT, 'festival', f.slug, 'index.html');
    if (!fs.existsSync(p)) continue;
    const before = fs.readFileSync(p, 'utf8');
    let n = 0;
    const after = before.replace(/<a\s+href="\/festival\/([a-z0-9\-]+)\/"[^>]*>[\s\S]*?<\/a>/g,
      (m, slug) => {
        if (slug === f.slug) return m;
        if (fs.existsSync(path.join(ROOT, 'festival', slug, 'index.html'))) return m;
        n++; return '';
      });
    if (n) { fs.writeFileSync(p, after); fixedPages++; fixedLinks += n; }
  }
  if (fixedLinks) console.log(`  🧹 유예 페이지 ${fixedPages}장에서 죽은 축제 링크 ${fixedLinks}개 제거`);
} catch (e) { console.log('⚠️ 유예 페이지 링크 청소 생략:', String(e.message).slice(0, 80)); }

require('./geo.js').audit(ROOT);
console.log('빌드 완료:', urls.length, '페이지');

// 🚫 2026-12-31 폐지 축제 최종 점검 — 모든 쓰기(비동기 포함)가 끝난 뒤 결과물을 다시 훑는다.
//    남아 있으면 종료 코드 1 → 예약작업의 «BUILD_DONE» 이 안 찍혀 배포(커밋·푸시)가 멈춘다. 정정 글(블로그)은 대상이 아니다.
process.once('beforeExit', () => {
  try {
    const names = [...CANCELLED].filter(n => n.length >= 4);
    if (!names.length) return;
    const flat = t => KVC.norm(t);
    const leaks = [];
    const outs = ['fest.json', 'fest-live.json', 'hsearch.json', 'search/data.json', 'en/search/data.json', 'ja/search/data.json', 'zh/search/data.json', 'tw/search/data.json', 'es/search/data.json'];
    for (const o of outs) { const p = path.join(ROOT, o); if (!fs.existsSync(p)) continue; const t = flat(fs.readFileSync(p, 'utf8')); names.forEach(n => { if (t.includes(n)) leaks.push(`${o} ← ${n}`); }); }
    const fd = path.join(ROOT, 'festival');
    if (fs.existsSync(fd)) for (const s of fs.readdirSync(fd)) {
      const p = path.join(fd, s, 'index.html'); if (!fs.existsSync(p)) continue;
      const h = fs.readFileSync(p, 'utf8').slice(0, 6000); const m = h.match(/<title>([^<]*)<\/title>/);
      if (m && KVC.isCancelledTitle(m[1].split(/[|—·]/)[0], CANCELLED)) leaks.push(`festival/${s}/ ← ${m[1].slice(0, 40)}`);
    }
    if (leaks.length) {
      console.log(`⛔ 폐지 축제가 결과물에 남아 있음 ${leaks.length}곳 — 빌드 실패로 끝냄(배포 안 됨):\n   ` + leaks.slice(0, 20).join('\n   '));
      process.exitCode = 1;
    } else console.log(`✓ 폐지 축제 최종 점검 통과(${names.length}건 차단 중)`);
  } catch (e) { console.log('⚠️ 폐지 축제 최종 점검 생략:', String(e.message).slice(0, 80)); }
});
