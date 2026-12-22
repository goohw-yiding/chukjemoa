// 🇯🇵 /ja/closed/{연휴}/ — 연휴별 「그날 한국 가게가 여나」
//
// 왜 이것부터인가 (2026-09-01 GSC 180일, country=jpn 실측)
//   일본에서 들어온 검색어 «전량»을 뽑아 보니 1·2위가 축제가 아니었다:
//     ハングルの日 お店 休み   노출 5 · 5.2위 · 클릭 1
//     韓国 定休日             노출 3 · 9.7위
//   나머지는 전부 노출 1건짜리다. 즉 **일본인이 우리를 찾은 이유 1위는 「가게가 언제 문을 닫나」**이고,
//   그 트래픽은 전부 /ja/closed/(6.9위) 한 장으로 갔다.
//   → 연휴 «하나하나»가 검색어인데 받을 페이지가 한 장뿐이었다. 연휴별로 쪼갠다.
//
// 무엇을 쓰나 — 전부 우리 데이터. 지어내지 않는다.
//   · 정확한 날짜·요일·대체공휴일·주말이 붙어 며칠 연휴가 되는지
//   · ⭐ **그 연휴 요일에 걸리는 «정기휴무»** — 한글날은 금요일이라 금요일 정기휴무 가게가 겹친다.
//     이건 공휴일 안내만 보는 사람은 절대 알 수 없고, 우리는 영업시간 데이터로 셀 수 있다.
//   · 명절(설·추석)이면 명절 휴무를 명시한 업소 수
//   · 그 연휴에 열리는 축제(일본어판) · 그 연휴에 서는 오일장 날짜
'use strict';
const fs = require('fs'), path = require('path');
const load = f => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'data', f), 'utf8')); } catch (e) { return []; } };
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nf = n => Number(n || 0).toLocaleString('ja-JP');
const WD = ['日', '月', '火', '水', '木', '金', '土'];

// 한국 공휴일 이름 → 일본어. 없으면 만들지 않는다(로마자로 얼버무리지 않는다).
const NAME = {
  '추석': { ja: 'チュソク（秋夕）', slug: 'chuseok', big: true },
  '설날': { ja: 'ソルラル（旧正月）', slug: 'seollal', big: true },
  '개천절': { ja: '開天節', slug: 'gaecheonjeol' },
  '한글날': { ja: 'ハングルの日', slug: 'hangeul-day' },
  '기독탄신일': { ja: 'クリスマス', slug: 'christmas' },
  '1월1일': { ja: '元日', slug: 'new-year' },
  '삼일절': { ja: '三一節', slug: 'samiljeol' },
  '어린이날': { ja: 'こどもの日', slug: 'childrens-day' },
  '현충일': { ja: '顕忠日', slug: 'hyeonchungil' },
  '광복절': { ja: '光復節', slug: 'gwangbokjeol' },
  '부처님오신날': { ja: '釈迦誕生日', slug: 'buddha-birthday' },
  '노동절': { ja: 'メーデー', slug: 'labour-day' }
};
const baseName = n => String(n || '').replace(/^대체공휴일\(|\)$/g, '').trim();

/** 앞으로 오는 연휴를 «덩어리»로 묶어 돌려준다(주말이 붙는 것까지 계산). */
function blocks(TODAY) {
  const hol = load('holidays.json').filter(h => h.date >= TODAY)
    .sort((a, b) => a.date.localeCompare(b.date));
  const out = [];
  hol.forEach(h => {
    const last = out[out.length - 1];
    const prev = last && last.days[last.days.length - 1];
    // 사이에 주말만 끼어 있으면 같은 연휴로 본다(개천절 토 + 대체 월 = 3연휴)
    const gap = prev ? (new Date(h.date) - new Date(prev.date)) / 86400000 : 99;
    if (prev && gap <= 3) last.days.push(h); else out.push({ days: [h] });
  });
  return out.map(b => {
    // 주말을 앞뒤로 붙여 «실제로 쉬는 날»을 만든다
    const ds = b.days.map(d => d.date);
    let s = new Date(ds[0]), e = new Date(ds[ds.length - 1]);
    while (s.getDay() === 0 || s.getDay() === 6) s = new Date(s.getTime() - 86400000);
    s = new Date(s.getTime() + 86400000);
    while (e.getDay() === 0 || e.getDay() === 6) e = new Date(e.getTime() + 86400000);
    e = new Date(e.getTime() - 86400000);
    const span = [];
    for (let d = new Date(ds[0]); d <= new Date(ds[ds.length - 1]); d = new Date(d.getTime() + 86400000)) {
      span.push(new Date(d));
    }
    // 앞뒤 주말 확장
    let a = new Date(span[0]), z = new Date(span[span.length - 1]);
    while (true) { const p = new Date(a.getTime() - 86400000); if (p.getDay() === 0 || p.getDay() === 6) { span.unshift(p); a = p; } else break; }
    while (true) { const p = new Date(z.getTime() + 86400000); if (p.getDay() === 0 || p.getDay() === 6) { span.push(p); z = p; } else break; }
    const key = baseName(b.days.find(d => NAME[baseName(d.name)])?.name || b.days[0].name);
    const meta = NAME[key];
    return meta ? {
      key, slug: meta.slug, ja: meta.ja, big: !!meta.big,
      days: b.days, span,
      start: span[0].toISOString().slice(0, 10),
      end: span[span.length - 1].toISOString().slice(0, 10)
    } : null;
  }).filter(Boolean);
}

// ── 영업시간 문자열에서 정기휴무 요일을 센다 (intl.js 의 closeStat 과 같은 규칙)
const DN = ['일', '월', '화', '수', '목', '금', '토'];
function dayStat(list) {
  const day = [0, 0, 0, 0, 0, 0, 0]; let always = 0, hol = 0, brk = 0;
  list.forEach(x => {
    const s = String(x.rest || '');
    if (/브레이크|준비\s*시간|준비시간|라스트오더|마지막\s*주문/.test(String(x.open || ''))) brk++;
    if (!s) return;
    if (/연중무휴|무휴/.test(s)) { always++; return; }
    DN.forEach((d, i) => { if (new RegExp(d + '요일|매주\\s*' + d + '|' + d + '휴').test(s)) day[i]++; });
    if (/명절|설날|추석/.test(s)) hol++;
  });
  return { n: list.length, day, always, hol, brk };
}

// ── 정기휴무·영업시간의 «표기 실물» 빈도 (2026-09-11 신설)
//
// 왜: /ja/closed/ 하위 7장이 945~1,600자로 얇아 코리 블록 반입에서도 제외됐고,
//   무엇보다 **일본 유입 1·2위 검색어(「ハングルの日 お店 休み」「韓国 定休日」)의 착지점인데
//   「그래서 문 앞에 뭐라고 적혀 있나」를 안 알려 주고 있었다.**
//   공휴일 표는 어디에나 있다. 우리만 줄 수 있는 건 **8,638곳의 영업시간 데이터에서 센 표기 실물**이다.
//
// ⚠️ 이 섹션은 «의도적으로 한국어를 남긴다» — 현지 가게 문에 붙어 있는 글자를 읽는 법이기 때문이다.
//   (외국어 페이지의 한국어 누출 금지 원칙의 예외: 「지도·현지에서 찾아야 하는 글자는 한글이 정답」)
//   실측 표기 상위: 연중무휴 4,519 · 매주 일요일 922 · 매주 월요일 563 · 설·추석 연휴 138 · 설·추석 당일 107
function exprStat(list) {
  const c = { n: list.length, always: 0, weekly: 0, biweek: 0, namDay: 0, namHol: 0, lastOrder: 0, breakTime: 0, blank: 0 };
  list.forEach(x => {
    const r = String(x.rest || ''), o = String(x.open || ''), b = r + ' ' + o;
    if (!r.trim()) { c.blank++; return; }
    if (/연중무휴/.test(r)) c.always++;
    if (/매주/.test(r)) c.weekly++;
    if (/첫째|둘째|셋째|넷째|격주/.test(r)) c.biweek++;
    if (/설·추석\s*당일|명절\s*당일/.test(r)) c.namDay++;
    if (/설·추석\s*연휴|명절\s*연휴/.test(r)) c.namHol++;
    if (/마지막\s*주문|라스트\s*오더|라스트오더/.test(b)) c.lastOrder++;
    if (/준비\s*시간|준비시간|브레이크/.test(b)) c.breakTime++;
  });
  return c;
}

const CSS = `
<style>
.hjw{background:#fff7ed;border:1.5px solid #fed7aa;border-radius:15px;padding:16px 18px;margin:14px 0}
.hjw h2{font-size:1.06rem;font-weight:900;color:#9a3412;margin:0 0 7px}
.hjw p{color:#7c2d12;font-size:.95rem;line-height:1.85;margin:0}
.hjc{background:#fff;border-radius:16px;padding:18px 20px;margin:14px 0;box-shadow:0 2px 10px rgba(31,41,55,.06)}
.hjc h2{font-size:1.05rem;font-weight:900;color:#0a6c63;margin:0 0 8px}
.hjc p{color:#374151;font-size:.95rem;line-height:1.85;margin:0 0 8px}
.hjt{width:100%;border-collapse:collapse;font-size:.93rem;margin:8px 0}
.hjt th{background:#f6fbfa;color:#0a6c63;font-weight:800;text-align:left;padding:9px 11px;border-bottom:2px solid #dcefeb}
.hjt td{padding:9px 11px;border-bottom:1px solid #eef2f1;color:#374151}
.hjt td.n{text-align:right;font-weight:800}
.hjt tr.off td{background:#fff7ed}
.hjbar{display:flex;align-items:center;gap:9px;margin:5px 0}
.hjbar .l{width:34px;font-weight:800;color:#374151;font-size:.9rem}
.hjbar .b{flex:1;background:#f1f5f4;border-radius:999px;height:15px;overflow:hidden}
.hjbar .b i{display:block;height:100%;background:#cfe9e4;border-radius:999px}
.hjbar.on .b i{background:#f0803c}
.hjbar .v{width:74px;text-align:right;font-weight:800;color:#374151;font-size:.87rem}
.hjlist{display:grid;gap:8px;margin-top:8px}
.hjlist a,.hjlist div.it{display:block;border:1.5px solid #eef2f1;border-radius:11px;padding:10px 12px;text-decoration:none}
.hjlist .nm{font-weight:800;color:#0c7d72;font-size:.94rem}
.hjlist .mt{color:#6b7280;font-size:.83rem;margin-top:2px}
.hjnav{display:flex;flex-wrap:wrap;gap:8px;margin:20px 0}
.hjnav a{background:#fff;border:1.5px solid #dcefeb;color:#374151;font-weight:700;font-size:.88rem;padding:9px 14px;border-radius:999px;text-decoration:none}
.hjnote{color:#9aa3af;font-size:.81rem;line-height:1.65;margin-top:9px}
.hjk{font-weight:800;color:#1c1917;font-size:1rem;white-space:nowrap}
.hjol{margin:6px 0 0;padding-left:22px}
.hjol li{color:#374151;font-size:.95rem;line-height:1.85;margin-bottom:6px}
</style>`;

function md(d) { return `${d.getMonth() + 1}月${d.getDate()}日（${WD[d.getDay()]}）`; }

// 🗓️ 2026-10-06 — 연휴마다 «그 연휴에만 있는 것».
//   /ja/closed/new-year/ 가 한 달째 「발견됨-미색인」 — 크리스마스·설과 숫자만 다른 같은 틀이었다.
//   공식·보도로 확인한 사실만 쓴다. 다음 회차 세부가 발표 전이면 「直近の実績」으로 밝힌다.
const EXTRA = {
  'christmas': `<div class="hjc"><h2>🎄 2026年のクリスマス連休に見られるもの（公式発表で確認済み）</h2>
<ul class="hjol">
<li><b>ソウルランタンフェスティバル（서울빛초롱축제）</b>：2026年12月11日〜2027年1月31日、清渓川（チョンゲチョン）一帯。光化門広場などで同じ期間に開かれるソウル市の冬の行事「ソウルウィンターフェスティバル」の一つです。</li>
<li><b>ソウルライト光化門（서울라이트 광화문）</b>：2026年12月11日〜2027年1月10日、光化門（クァンファムン）広場一帯。建物の壁に映すメディアファサードと光の作品の展示で、これも「ソウルウィンターフェスティバル」の一つです。同じ期間、広場の南側から世宗路公園までは<b>「光化門マーケット（광화문 마켓）」</b>（サンタ村がテーマのクリスマス雑貨・屋台・体験）も開かれます。</li>
<li><b>ソウルライトDDP（서울라이트 DDP）</b>：メインイベントは2026年12月17日〜31日、東大門（トンデムン）のDDP（東大門デザインプラザ）の外壁に映すメディアアート。毎日18時〜22時（金・土曜と12月24日・25日は23時まで）、12月31日は23時から年越しイベントがあります。</li>
<li><b>ロマンティック漢江クリスマスマーケット（로맨틱 한강 크리스마스마켓）</b>：2026年12月24日〜27日、14時〜21時、纛島（トゥクソム）漢江公園の清潭（チョンダム）大橋の下あたり。フードトラック・路上ライブ・フォトゾーンがあります（ソウル市の発表）。</li>
<li><b>江南（カンナム）アイズ メディア・ウィンターフェスタ（강남아이즈 미디어 윈터페스타）</b>：2026年12月3日〜27日、三成（サムソン）駅5・6番出口前の広場と貿易センター一帯。大型電光掲示板で流れるクリスマスのメディアアートショーが1日14回（12時26分〜17時26分は毎時26分、その後21時26分まで30分おき）です（江南区の発表）。</li>
<li><b>大川冬の海愛祭り（대천겨울바다사랑축제）</b>：2026年12月24日〜27日、忠清南道・保寧（ポリョン）市の保寧マッドテーマパークとマッド広場。26日21時に海辺で花火があり、夜の景観照明は2027年1月10日まで続きます（保寧市の発表、連合ニュース12月17日）。</li>
<li><b>クリスマスビレッジ釜山</b>：2026年11月26日〜12月25日、釜山・映画の殿堂（영화의전당）。有料で、YES24での事前予約制です。</li>
<li><b>広安里（クァンアンリ）ドローンショー</b>：釜山・広安里海水浴場で毎週土曜（10〜2月は19時と21時）。この連休では12月26日（土）が当たります。</li>
<li><b>蔚山（ウルサン）クリスマスマーケット</b>：2026年11月27日〜12月26日の毎週金・土曜、蔚山大公園の風車一帯。12月25日（金）・26日（土）も開催日です。</li>
</ul>
<p style="font-size:.85rem;color:#666">日付はソウル市の祭り案内「ファンソウル」・釜山市の告知・主催団体の発表と、2026年10〜12月の報道で確認しました。漢江マーケット・江南アイズ・大川の日付はソウル市・江南区・保寧市の発表です。</p></div>`,
  'new-year': `<div class="hjc"><h2>🔔 大晦日の夜 — ソウル・普信閣の「除夜の鐘」</h2>
<p>韓国の年越しの名物は、ソウル中心部・鐘路（チョンノ）にある<b>普信閣（보신각）</b>の鐘です。直近（2025年12月31日）は<b>23時に行事が始まり、0時に33回</b>鐘が打たれ、0時20分ごろに終わりました。</p>
<ul class="hjol">
<li>周辺の鍾路・清渓川路などは<b>18時から翌朝7時まで車両通行止め</b>。タクシーは近くまで入れません。</li>
<li>最寄りの地下鉄<b>鐘閣駅（종각역）は23時〜翌1時に通過</b>（停まらない）扱いでした。鍾路3街駅・光化門駅などから歩くことになります。</li>
<li>地下鉄1〜9号線などの<b>終電は、終点に午前2時ごろ着くまで延長</b>されました。帰りはそれでも大混雑します。</li>
</ul>
<p class="hjnote">2026年末の時間・規制は、ソウル市が例年12月下旬に発表します。上は2025年末の実績です（出典：ソウル市メディアハブ 2025年12月）。地図アプリには <b>보신각</b> と貼れば出ます。</p></div>
<div class="hjc"><h2>🌅 元日の朝 — 陸地でいちばん早い初日の出は「艮絶岬」</h2>
<p>夏は東端の浦項（ポハン）・<b>虎尾串（호미곶）</b>がいちばん早く日が昇りますが、冬は太陽が南東から昇るため、少し南にある蔚山（ウルサン）・<b>艮絶岬（간절곶）</b>のほうが約1分早くなります。2026年1月1日の予想は艮絶岬 7時31分、虎尾串 7時32分でした（独島は7時26分）。</p>
<p class="hjnote">出典：大邱MBC（天文データにもとづく報道）。どちらも大晦日の夜から人と車が集まり、周辺は渋滞します。</p></div>
<div class="hjc"><h2>🇯🇵 日本の年末年始と重なります</h2>
<p>韓国は元日1日だけが祝日ですが、日本は元日が祝日で、年末年始にまとめて休む職場が多い時期です。日本からの航空券・ホテルがいちばん高く、早く埋まるのがこの数日です。日本と韓国の休みを1枚に重ねた<a href="/ja/busy/" style="color:#0c7d72;font-weight:700">韓国が混む日</a>で前後の空き具合を先に見てください。</p></div>`,
};

function build(ctx) {
  const { layout, writePage, TODAY } = ctx;
  const T = String(TODAY).replace(/-/g, '');
  const bs = blocks(TODAY).slice(0, 6);        // 앞으로 6개 연휴까지
  if (!bs.length) return [];

  const R = dayStat(load('restaurants_ko.json'));
  const C = dayStat(load('cafes_ko.json'));
  const EX = exprStat(load('restaurants_ko.json').concat(load('cafes_ko.json')));
  const jaFes = load('festivals_ja.json');
  const slugs = (() => { try { return load('ja_festival_slugs.json'); } catch (e) { return {}; } })();
  const MKT = load('markets_std.json').filter(m =>
    Array.isArray(m.daysNum) && m.daysNum.length === 2 && Math.abs(m.daysNum[0] - m.daysNum[1]) === 5);

  const urls = [];
  bs.forEach((b, bi) => {
    const wdays = [...new Set(b.span.map(d => d.getDay()))].sort();
    // 이 연휴에 걸리는 요일 중 정기휴무가 많은 순
    const wsort = wdays.slice().sort((x, y) => (R.day[y] + C.day[y]) - (R.day[x] + C.day[x]));
    const worst = wsort[0];

    const rowsH = b.span.map(d => {
      const ymd = d.toISOString().slice(0, 10);
      const h = b.days.find(x => x.date === ymd);
      const wk = d.getDay() === 0 || d.getDay() === 6;
      return `<tr class="${h || wk ? 'off' : ''}"><td>${md(d)}</td><td>${
        h ? esc((NAME[baseName(h.name)] || {}).ja || h.name) + (/대체/.test(h.name) ? '（振替休日）' : '')
          : (wk ? '週末' : '平日')}</td></tr>`;
    }).join('');

    // ⚠️ 처음엔 «요일별»로 그렸더니 어느 연휴든 「일요일 824店」이 1등이라 그 연휴 이야기가 안 됐다.
    //    → 날짜별로 그린다. 「10月9日（金）は28店」처럼 그날 이야기가 되어야 쓸모가 있다.
    const holSet = new Set(b.days.map(d => d.date));
    const cnt = d => R.day[d.getDay()] + C.day[d.getDay()];
    const mx = Math.max(...b.span.map(cnt)) || 1;
    const bars = b.span.map(d => {
      const isHol = holSet.has(d.toISOString().slice(0, 10));
      return `<div class="hjbar${isHol ? ' on' : ''}"><span class="l">${d.getMonth() + 1}/${d.getDate()}</span>
<span class="b"><i style="width:${Math.round(cnt(d) / mx * 100)}%"></i></span><span class="v">${WD[d.getDay()]} ${nf(cnt(d))}店</span></div>`;
    }).join('');
    const holDays = b.span.filter(d => holSet.has(d.toISOString().slice(0, 10)));

    // 🔤 문 앞 표기 사전 — «이 연휴에 걸리는 요일»만 골라 넣는다(연휴마다 표가 달라진다).
    //   ⚠️ 왼쪽 칸은 한국어를 그대로 둔다. 현지에서 눈으로 맞춰 봐야 하는 글자다.
    const gloss = [];
    gloss.push(['연중무휴', '年中無休。この連休も開いています', EX.always]);
    wsort.forEach(w => {
      const n = R.day[w] + C.day[w];
      if (!n) return;
      gloss.push([`매주 ${DN[w]}요일`, `毎週${WD[w]}曜が定休 — この連休は${
        b.span.filter(d => d.getDay() === w).map(d => `${d.getMonth() + 1}/${d.getDate()}`).join('・')}が${WD[w]}曜です`, n, true]);
    });
    if (EX.namHol) gloss.push(['설·추석 연휴', 'ソルラル・チュソクは連休まるごと休み', EX.namHol, b.big]);
    if (EX.namDay) gloss.push(['설·추석 당일', 'ソルラル・チュソクは当日だけ休み（前後は営業）', EX.namDay, b.big]);
    if (EX.biweek) gloss.push(['격주 / 첫째·셋째', '隔週・第1第3のように月内の週で決まる定休', EX.biweek]);
    const glossRows = gloss.map(([ko, ja, n, on]) =>
      `<tr class="${on ? 'off' : ''}"><td class="hjk">${esc(ko)}</td><td>${ja}</td><td class="n">${nf(n)}</td></tr>`).join('');

    // 이 연휴에 열리는 축제(일본어판)
    // ⚠️ 그냥 「기간이 겹치는 것」으로 뽑았더니 «연중 상설 공연»(01/01〜12/31, 土曜常設公演)이 목록을
    //    도배했다. 그건 「이 연휴에 열리는 축제」가 아니다. 45일 넘게 이어지는 것은 뺀다.
    const s8 = b.start.replace(/-/g, ''), e8 = b.end.replace(/-/g, '');
    const dayLen = f => {
      const a = String(f.start || ''), z = String(f.end || '');
      if (!/^\d{8}$/.test(a) || !/^\d{8}$/.test(z)) return 999;
      return (new Date(`${z.slice(0, 4)}-${z.slice(4, 6)}-${z.slice(6, 8)}`)
        - new Date(`${a.slice(0, 4)}-${a.slice(4, 6)}-${a.slice(6, 8)}`)) / 86400000 + 1;
    };
    const fes = jaFes
      .filter(f => String(f.start || '') <= e8 && String(f.end || '') >= s8 && dayLen(f) <= 45)
      .sort((x, y) => (slugs[String(y.id)] ? 1 : 0) - (slugs[String(x.id)] ? 1 : 0)
        || String(x.start).localeCompare(String(y.start)))
      .slice(0, 8);

    // 이 연휴에 서는 오일장 — 날짜별로 몇 곳인지
    const mdays = [];
    b.span.forEach(d => {
      const last = d.getDate() % 10;
      const n = MKT.filter(m => m.daysNum.some(x => (x % 10) === last)).length;
      if (n) mdays.push({ d, n });
    });

    const content = `<main><div class="wrap">${CSS}
<p style="font-size:.85rem;color:#9aa3af;margin:8px 0"><a href="/ja/" style="color:#0c7d72">ホーム</a> › <a href="/ja/closed/" style="color:#0c7d72">休む日</a> › ${esc(b.ja)}</p>
<h1 style="font-size:1.44rem;font-weight:900;letter-spacing:-.02em;margin:6px 0 4px">${esc(b.ja)}（${
      b.span.length}連休）— 韓国のお店は開いていますか</h1>
<p style="color:#6b7280;font-size:.93rem;line-height:1.75;margin:0 0 6px">${
      md(b.span[0])}〜${md(b.span[b.span.length - 1])}。韓国観光公社に登録された飲食店${nf(R.n)}店・カフェ${nf(C.n)}店の営業時間データから、この連休に何が閉まるのかを数えました。</p>

${b.big ? `<div class="hjw"><h2>⚠️ ${esc(b.ja)}は「街が止まる」連休です</h2>
<p>韓国の二大名節（ソルラル・チュソク）は、多くの個人経営の店が数日まとめて休みます。営業時間データに「名節休業」と明記している店だけでも<b>${nf(R.hol + C.hol)}店</b>あり、明記していない店も当日になって閉まっていることが珍しくありません。宮殿や大型施設は開いていますが、路地の食堂は期待しないでください。</p></div>`
      : `<div class="hjc"><h2>結論から</h2><p>${esc(b.ja)}は名節（ソルラル・チュソク）ではないので、<b>飲食店やカフェが一斉に閉まることはありません</b>。デパート・コンビニ・カフェチェーンは通常営業です。閉まるのは官公庁・銀行・一部の博物館で、注意すべきなのはむしろ下の「曜日の定休日」の方です。</p></div>`}
${EXTRA[b.slug] || ''}

<div class="hjc"><h2>この連休の日付</h2>
<table class="hjt"><thead><tr><th>日付</th><th>区分</th></tr></thead><tbody>${rowsH}</tbody></table>
<p class="hjnote">韓国は祝日が土日と重なると振替休日になります（すべての祝日ではありません）。上の表は公式の祝日カレンダーに基づいています。</p></div>

<div class="hjc"><h2>⭐ 見落としやすいのは「曜日の定休日」</h2>
<p>祝日カレンダーだけ見ていると気づきませんが、韓国の個人店は<b>曜日で定休日を決めています</b>。この連休に含まれる曜日で、定休日にしている店が何店あるかを数えました。</p>
${bars}
<p>${holDays.map(d => `<b>${md(d)}</b>は${WD[d.getDay()]}曜日で、この曜日を定休日にしている店が<b>${nf(cnt(d))}店</b>あります。`).join('')}
この連休で最も休みが多いのは<b>${md(b.span.reduce((a, d) => cnt(d) > cnt(a) ? d : a, b.span[0]))}</b>です。行きたい店が決まっているなら、その日は営業しているか先に確認してください。</p>
<p class="hjnote">飲食店${nf(R.n)}店・カフェ${nf(C.n)}店のうち、営業時間欄に定休日を書いている店を数えたものです。書いていない店（無休とは限りません）は含みません。年中無休と明記している店は飲食店${nf(R.always)}店・カフェ${nf(C.always)}店あります。</p></div>

<div class="hjc"><h2>🔤 店先の韓国語を読む — 定休日はこう書かれています</h2>
<p>韓国の店は、定休日を入口のドアや看板に<b>韓国語のまま</b>書きます。ここでは韓国語を訳して消していません — 現地で実際に目で照らし合わせる文字だからです。${
      nf(EX.n)}店の営業時間データに出てくる表記を、この連休に関係するものだけ選んで並べました。オレンジの行が<b>この連休に当たる</b>ものです。</p>
<table class="hjt"><thead><tr><th>お店の表記</th><th>意味</th><th class="n">店数</th></tr></thead><tbody>${glossRows}</tbody></table>
<p>いちばん多いのは<b>연중무휴</b>（年中無休）で${nf(EX.always)}店。つまり${
      Math.round(100 * EX.always / EX.n)}%の店は連休でも開いています。一方で曜日を指定して休む店は${
      nf(EX.weekly)}店あり、そのほとんどが「매주（毎週）＋曜日」の形で書かれています。<b>요일</b>が曜日、<b>휴무</b>が休業です。</p>
<p class="hjnote">「정기휴일」「휴무일」という言い方もありますが、データ上はごく少数です。書き方が店ごとに違うので、上の3語（연중무휴・매주・휴무）を覚えておけばほぼ読めます。</p></div>

<div class="hjc"><h2>⏱ 「준비시간」と書いてあったら中休みです</h2>
<p>連休で狙って行ったのに閉まっている、という失敗のもう一つの原因が<b>中休み</b>です。昼の営業と夜の営業のあいだに店を閉める習慣があり、営業時間欄に中休み（<b>준비시간</b>＝準備時間 / <b>브레이크타임</b>＝ブレイクタイム）を書いている店が<b>${
      nf(EX.breakTime)}店</b>あります。</p>
<p>さらに、閉店時刻とは別に<b>마지막 주문</b>（ラストオーダー）や<b>라스트오더</b>を書いている店が<b>${
      nf(EX.lastOrder)}店</b>。これは「その時刻を過ぎると注文できない」という意味で、閉店時刻ではありません。表示が<b>21:00</b>でもラストオーダーが<b>20:30</b>なら、入れるのは20:30までです。</p>
<p class="hjnote">飲食店・カフェ合わせて${nf(EX.n)}店のうち、営業時間または休業欄にその語が入っている店を数えました。</p></div>

<div class="hjc"><h2>✅ 出かける前に確認すること</h2>
<ol class="hjol">
<li>行きたい店の定休日が<b>この連休の曜日に当たっていないか</b> — 上のグラフで、${
      md(b.span.reduce((a, d) => cnt(d) > cnt(a) ? d : a, b.span[0]))}がこの連休でいちばん休みが多い日です。</li>
<li>店の情報に<b>연중무휴</b>があれば、この連休は気にしなくて大丈夫です。</li>
<li>${b.big
      ? `名節なので<b>설·추석 연휴</b>（連休まるごと休み）と<b>설·추석 당일</b>（当日だけ休み）のどちらが書かれているかを見てください。前者なら連休中は行けません。`
      : `この連休は名節ではないので、一斉休業の心配はありません。むしろ曜日の定休日だけ確認すれば十分です。`}</li>
<li><b>준비시간</b>や<b>마지막 주문</b>の時刻を先に見て、その時間を避けて動いてください。</li>
<li>営業時間欄が空欄の店が${nf(EX.blank)}店あります。<b>空欄は「無休」ではありません</b> — 情報がないという意味なので、電話かSNSで確認してください。</li>
</ol>
${require('./klook.js').esim('ja-closed-' + b.slug)}</div>

${mdays.length ? `<div class="hjc"><h2>🏮 この連休に立つ五日市</h2>
<p>韓国の田舎の市場は日付の末尾で決まった日だけ、5日ごとに開きます。連休中に開く市場の数を日ごとに出しました。</p>
<table class="hjt"><thead><tr><th>日付</th><th class="n">開く市場</th></tr></thead><tbody>${
      mdays.map(x => `<tr><td>${md(x.d)}</td><td class="n">${nf(x.n)}ヶ所</td></tr>`).join('')}</tbody></table>
<p class="hjnote">全国${nf(MKT.length)}ヶ所の五日市（行政安全部の標準データ）から計算しました。場所は<a href="/ja/jangteo/" style="color:#0c7d72;font-weight:700">五日市のページ</a>で探せます。</p></div>` : ''}

${fes.length ? `<div class="hjc"><h2>🎪 この連休に開かれている祭り</h2>
<div class="hjlist">${fes.map(f => {
      const sl = slugs[String(f.id)];
      const inner = `<span class="nm">${esc(f.title)}</span><span class="mt">${String(f.start).slice(4, 6)}/${String(f.start).slice(6, 8)}〜${String(f.end).slice(4, 6)}/${String(f.end).slice(6, 8)} · ${esc(f.addr || f.region || '')}</span>`;
      return sl ? `<a href="/ja/festival/${esc(sl)}/">${inner}</a>` : `<div class="it">${inner}</div>`;
    }).join('')}</div>
<p class="hjnote"><a href="/ja/festival/" style="color:#0c7d72;font-weight:700">韓国の祭り一覧</a>で月ごとに探せます。</p></div>` : ''}

<div class="hjnav">
${bs.filter(o => o.slug !== b.slug).map(o => `<a href="/ja/closed/${o.slug}/">${esc(o.ja)}（${o.span.length}連休）</a>`).join('')}
<a href="/ja/busy/">📅 日韓の祝日が重なる日</a><a href="/ja/closed/">🚪 休む日まとめ</a><a href="/ja/calendar/">🗓️ いつ行くか</a></div>
</div></main>`;

    writePage(`ja/closed/${b.slug}`, layout(
      // 2026-10-06: 실제 검색어가 「ハングルの日 お店 休み」(48노출·5.4위·클릭 0) — 「休み」를 제목 앞쪽에 넣는다.
      `${b.ja}（${b.span.length}連休）韓国のお店は休み？開いてる店と定休日を数えました | Chukjemoa`,
      `${md(b.span[0])}〜${md(b.span[b.span.length - 1])}。飲食店${nf(R.n)}店・カフェ${nf(C.n)}店の営業時間データから、この連休に閉まる店と曜日ごとの定休日を数えました。`,
      `/ja/closed/${b.slug}/`, content, { lang: 'ja' }));
    urls.push(`/ja/closed/${b.slug}/`);
  });

  // 유령 정리 — 지난 연휴 페이지는 지운다(날짜로 거르는 페이지는 매번 유령을 만든다)
  const keep = new Set(bs.map(b => b.slug));
  const dir = path.join(ctx.ROOT || __dirname, 'ja', 'closed');
  if (fs.existsSync(dir)) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory() || keep.has(e.name)) continue;
      fs.rmSync(path.join(dir, e.name), { recursive: true, force: true });
      console.log('  🗑 유령 페이지 삭제 /ja/closed/' + e.name + '/');
    }
  }
  console.log(`✓ /ja/closed/{연휴}/ — ${urls.length}개 (${bs.map(b => b.slug + b.span.length + '일').join(' · ')})`);
  return urls;
}

module.exports = { build, blocks, NAME, baseName };
