// 목록에서 잠시 빠진 항목을 60일 동안 지켜 주는 공용 장치 (2026-12-28 장남 님 승인)
// 왜: 관광공사 외국어 목록은 분류체계 개편 중이라 주마다 크게 출렁인다.
//     영문 축제 266 → 501 → 270 · 일본어 장소 3,344 → 14,818 → 3,752 (12/8 → 12/21 → 12/28)
//     수집기가 «이번 주 목록»만 저장해서, 아직 열리는 행사와 받아 둔 개요가 통째로 사라졌다.
// 규칙:
//   1) 이번 목록에 있으면 lastSeen = 오늘.
//   2) 이번 목록에 없으면 마지막으로 본 날부터 60일까지 그대로 두고 gone:true 를 붙인다. 넘으면 뺀다.
//   3) 같은 곳이 «새 번호»로 들어왔으면 옛 것은 빼고, 받아 둔 개요 등만 새 것에 옮긴다(중복 방지).
// 쓰는 곳: fetch-festivals-{en,ja,zh,tw,es}.js · fetch-ja-places.js   (fetch-places.js 는 같은 규칙을 자체로 갖고 있다)
const fs = require('fs');
const DAYS = 60;
const kst = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const norm = (s) => String(s || '').toLowerCase().replace(/[\s·・!?.,'"“”‘’()（）\[\]<>〈〉《》「」『』:：~～\-–—]/g, '');
const far = (a, b) => +a.x && +a.y && +b.x && +b.y && (Math.abs(a.x - b.x) > 0.02 || Math.abs(a.y - b.y) > 0.02); // 약 2km 넘게 떨어지면 다른 곳

function keepSeen(rows, prev, o, now = Date.now()) {
  const today = kst(now), cutoff = kst(now - DAYS * 86400e3);
  const seen = new Set(), byKey = new Map();
  for (const r of rows) {
    r.lastSeen = today; delete r.gone; seen.add(String(r.id));
    const k = o.key(r); if (k) { if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(r); }
  }
  const old = new Map(prev.map((p) => [String(p.id), p]));
  if (o.fill) for (const r of rows) { const p = old.get(String(r.id)); if (p) for (const c of o.fill) if (!r[c] && p[c]) r[c] = p[c]; }
  const st = { listed: rows.length, kept: 0, twin: 0, expired: 0 };
  for (const p of prev) {
    if (seen.has(String(p.id))) continue;
    const k = o.key(p), twin = k && (byKey.get(k) || []).find((r) => !far(r, p));
    if (twin) { for (const c of o.carry) if (!twin[c] && p[c]) twin[c] = p[c]; st.twin++; continue; }
    const q = { ...p, lastSeen: p.lastSeen || today, gone: true };  // 이 장치 전 기록은 오늘부터 센다
    if (q.lastSeen < cutoff) { st.expired++; continue; }
    rows.push(q); seen.add(String(q.id)); st.kept++;
  }
  console.log(`  🛟 보존: 이번 목록 ${st.listed} + 빠졌지만 60일 안에 본 것 ${st.kept} = ${rows.length}`
    + ` (새 번호로 옮긴 것 ${st.twin} · 60일 지나 뺀 것 ${st.expired})`);
  return st;
}
const read = (f) => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [];  // 깨진 파일이면 멈춘다 — 빈 것으로 읽고 덮어쓰지 않게

const FEST = { key: (r) => r.title ? norm(r.title) + '|' + (r.apiStart || r.start) + '|' + (r.apiEnd || r.end) : '', carry: ['ov', 'hp'] };
const PLACE = {
  key: (r) => r.ko ? [r.kind, norm(r.ko), r.regnCd, r.signguCd].join('|') : '',
  carry: ['ov', 'tel', 'hp', 'ovDone', 'addrKo', 'addrOk', 'addrSrc', 'cat'],
  fill: ['cat']   // 새 목록이 옛 분류코드(cat2)를 비워 보내도 전에 받은 값은 지킨다
  // 개요가 아직 없는 곳도 남긴다(빼면 /ja/daytrip/ 도시가 42 → 35곳). 대신 gone 은 개요를 묻지 않는다 — 없는 번호라 한도만 쓴다
};
function festivals(rows, file) {
  const st = keepSeen(rows, read(file), FEST);
  rows.sort((a, b) => (a.end || '').localeCompare(b.end || ''));
  return st;
}
const places = (rows, file) => keepSeen(rows, read(file), PLACE);
module.exports = { festivals, places, keepSeen, FEST, PLACE };