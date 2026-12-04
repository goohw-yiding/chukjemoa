// ❄️⛰️ 겨울 눈꽃·상고대 산행 원천 — 2026-12-04 AI 노출 실행(질문=페이지 /winter/snow-mountain/ 재료)
// 왜: data/mountains_ko.json(TourAPI cat3=산 271곳)에 덕유산·태백산·소백산·오대산·설악산 같은
//     «국립공원»으로 분류된 큰 산이 빠져 있다(운영판 할 일 0, 11-25 확인). 그 산들은 spots_ko.json 에
//     «자연» 관광지로 들어 있지만 개요(ov)가 없다.
// 무엇: spots_ko 중 자연 관광지이면서 이름이 산·봉·령·오름·국립공원인 곳의 개요만 TourAPI detailCommon2 로 받아
//       mountains_ko 와 합쳐, 개요에 «상고대·눈꽃·설경·설화·겨울 산행»이 «적힌» 곳만 data/winter_mountains.json 에 남긴다.
//   ⛔ 우리가 «겨울에 좋다»고 판단하지 않는다 — 공식 개요에 그 말이 적힌 곳만. 인용 문장은 개요 원문 그대로.
//   재실행이 싸도록 받은 개요는 data/winter_mountains_ov.json 에 캐시한다. 순차 + 120ms (초당 제한).
const fs = require('fs'), path = require('path'), https = require('https');
const ROOT = __dirname;
const KEY = fs.readFileSync(path.join(ROOT, 'tourapi.key'), 'utf8').trim();
const load = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8')); } catch (e) { return d; } };
const get = u => new Promise((res, rej) => { https.get(u, { headers: { 'User-Agent': 'chukjemoa' } }, r => { r.setEncoding('utf8'); let d = ''; r.on('data', c => d += c); r.on('end', () => res(d)); }).on('error', rej); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clean = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const NAME_OK = /(산|봉|령|오름|국립공원)(\s*\(.*\))?$|산\s|국립공원/;
const NAME_NO = /병영성|거리$|벚꽃|12경|해수욕장|자생지|나무|천문대|활공장|수련장|동굴|가는길|휴양림|리조트|케이블카|식물원|목장|마을|계곡|폭포|사찰|사\(|암$|생태|전망대|리프트|모노레일|정원|수목원|박물관|스키|온천|호수|저수지|산림욕장|공원묘|유원지|캠핑|야영|자연학교|지질공원\)|주상절리|풍혈|화석|약수|숲길|둘레길|산성|산단|산업|산책/;
const WIN = /상고대|눈꽃|설경|설화가?\s*(만발|핀|피)|겨울\s*산행|겨울\s*등산|눈\s*덮인|눈으로\s*뒤덮인|하얀\s*눈|백설|은빛\s*세상|은세계|만설/;
const KIND = [['상고대', /상고대/], ['눈꽃', /눈꽃|설화가?\s*(만발|핀|피)/], ['설경', /설경|눈\s*덮인|눈으로\s*뒤덮인|하얀\s*눈|백설|은빛\s*세상|은세계|만설/], ['겨울 산행', /겨울\s*산행|겨울\s*등산/]];

(async () => {
  const mts = load('mountains_ko.json', []), spots = load('spots_ko.json', []);
  const have = new Set(mts.map(m => String(m.id)));
  const cand = spots.filter(s => !/heritage|architecture|industry/.test(s.kind || '') && NAME_OK.test(s.title) && !NAME_NO.test(s.title) && !have.has(String(s.id)));
  const cache = load('winter_mountains_ov.json', {});
  const need = cand.filter(s => !(String(s.id) in cache));
  console.log('명산 데이터', mts.length, '· 추가 후보(자연·산 이름)', cand.length, '· 새로 받을 개요', need.length);
  if (process.argv.includes('--dry')) { console.log(cand.slice(0, 80).map(s => s.title).join(', ')); return; }
  let err = 0;
  for (let i = 0; i < need.length; i++) {
    const u = `https://apis.data.go.kr/B551011/KorService2/detailCommon2?serviceKey=${KEY}&MobileOS=ETC&MobileApp=chukjemoa&_type=json&numOfRows=1&pageNo=1&contentId=${need[i].id}`;
    try {
      const j = JSON.parse(await get(u));
      if (j.OpenAPI_ServiceResponse) { err++; }
      else {
        const it = j.response && j.response.body && j.response.body.items;
        const d = it && it.item ? (Array.isArray(it.item) ? it.item[0] : it.item) : null;
        cache[String(need[i].id)] = d ? clean(d.overview).slice(0, 900) : '';
      }
    } catch (e) { err++; }
    if (i % 20 === 0) { process.stdout.write(`\r개요 ${i + 1}/${need.length}${err ? ' ⚠️오류' + err : ''}`); fs.writeFileSync(path.join(ROOT, 'data', 'winter_mountains_ov.json'), JSON.stringify(cache)); }
    await sleep(120);
  }
  console.log('');
  fs.writeFileSync(path.join(ROOT, 'data', 'winter_mountains_ov.json'), JSON.stringify(cache));

  const sigOf = addr => (String(addr || '').split(/\s+/)[1] || '');
  const quoteOf = ov => {
    const ss = String(ov).split(/(?<=[.다])\s+/);
    const s = ss.find(x => WIN.test(x) && !BAD.test(x)) || '';
    return s.length > 170 ? s.slice(0, 168) + '…' : s;
  };
  // 문장 단위로 본다: «벚꽃이 눈꽃처럼»·«이팝 눈꽃» 같은 봄 비유는 겨울 언급이 아니다\r
  const BAD = /(벚|이팝|조팝|매화|꽃잎|꽃비)[^.]{0,15}(눈꽃|설경|은세계|하얀\s*눈)/;
  // 개요 문장이 «다른 산»을 말하거나 이름 유래일 뿐인 곳(손으로 확인, 2026-12-04)
  const SKIP = { '오대산국립공원': '설경 문장이 이웃 계방산 설명', '백화산(태안)': '이름 유래 설명' };
  const winSents = ov => String(ov).split(/(?<=[.다])\s+/).filter(x => WIN.test(x) && !BAD.test(x));
  const all = [
    ...mts.map(m => ({ id: String(m.id), title: m.title, sido: m.sido, sig: m.sigungu || sigOf(m.addr), addr: m.addr, img: m.img || '', x: m.x, y: m.y, ov: m.ov || '', src: 'mt' })),
    ...cand.map(s => ({ id: String(s.id), title: s.title, sido: s.sido, sig: sigOf(s.addr), addr: s.addr, img: s.img || '', x: s.x, y: s.y, ov: cache[String(s.id)] || '', src: 'spot' }))
  ];
  const out = all.filter(m => winSents(m.ov).length && !SKIP[m.title]).map(m => ({
    id: m.id, title: m.title, sido: m.sido, sig: m.sig, addr: m.addr, img: m.img, x: m.x, y: m.y, src: m.src,
    kinds: KIND.filter(([, re]) => winSents(m.ov).some(x => re.test(x))).map(([k]) => k), quote: quoteOf(m.ov)
  }));
  fs.writeFileSync(path.join(ROOT, 'data', 'winter_mountains.json'), JSON.stringify(out, null, 1));
  console.log('겨울 눈꽃·상고대 언급 산', out.length, '곳 (명산', out.filter(m => m.src === 'mt').length, '· 추가', out.filter(m => m.src === 'spot').length, ')' + (err ? ' ⚠️API 오류 ' + err : ''));
  console.log(out.map(m => m.title + '[' + m.kinds.join('/') + ']').join(', '));
})();
