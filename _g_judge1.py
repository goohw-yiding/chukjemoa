# -*- coding: utf-8 -*-
"""구글 회복 1차 판정 (12/1) — 10/9~22(급락 전) · 10/23~11/1(급락 후) · 최근 14일(11/16~29) 비교"""
import sys, re, os, csv, json, collections, subprocess, urllib.request
sys.stdout.reconfigure(encoding="utf-8")
from google.oauth2 import service_account
from googleapiclient.discovery import build
from google.analytics.data_v1beta import BetaAnalyticsDataClient
from google.analytics.data_v1beta.types import RunReportRequest, DateRange, Dimension, Metric
K = r"C:\dev\traffic-dashboard\sa-key.json"
SITE = "https://chukjemoa.co.kr/"
sc = build("searchconsole", "v1", credentials=service_account.Credentials.from_service_account_file(K, scopes=["https://www.googleapis.com/auth/webmasters"]), cache_discovery=False)
ga = BetaAnalyticsDataClient(credentials=service_account.Credentials.from_service_account_file(K, scopes=["https://www.googleapis.com/auth/analytics.readonly"]))
P = {"pre": ("2026-10-09", "2026-10-22"), "post": ("2026-10-23", "2026-11-01"), "mid": ("2026-11-02", "2026-11-15"), "now": ("2026-11-16", "2026-11-29")}
def qa(s, e, dims, n=25000):
    return sc.searchanalytics().query(siteUrl=SITE, body={"startDate": s, "endDate": e, "dimensions": dims, "rowLimit": n}).execute().get("rows", [])
out = {}
print("## ① 전체")
for k, (s, e) in P.items():
    pg = qa(s, e, ["page"])
    pages = {x["keys"][0] for x in pg}
    nohash = {u.split("#")[0] for u in pages}
    tot = qa(s, e, [])
    t = tot[0] if tot else {"impressions": 0, "clicks": 0, "position": 0}
    days = (int(e[-2:]) - int(s[-2:]) + 1) if s[5:7] == e[5:7] else 10
    print(f"{k:5s} {s}~{e} 노출페이지 {len(pages)} (#제외 {len(nohash)}) | 노출 {int(t['impressions'])} 하루 {t['impressions']/days:.0f} | 클릭 {int(t['clicks'])} | 평균 {t['position']:.1f}위")
    out[k] = {"pages": len(pages), "pages_nohash": len(nohash), "imp": t["impressions"], "clk": t["clicks"], "days": days}
print("## 일별 노출 (11/2~11/29)")
for x in qa("2026-11-02", "2026-11-29", ["date"]):
    print(" ", x["keys"][0][5:], int(x["impressions"]), int(x["clicks"]))
print("## 넓은 검색어")
BROAD = ["11월 축제", "12월 축제", "부산 축제", "장날"]
for k in ["pre", "post", "now"]:
    rows = qa(*P[k], ["query"])
    res = []
    for b in BROAD:
        bn = b.replace(" ", "")
        hit = [x for x in rows if bn in x["keys"][0].replace(" ", "")]
        imp = sum(x["impressions"] for x in hit); clk = sum(x["clicks"] for x in hit)
        ex = [x for x in rows if x["keys"][0].replace(" ", "") == bn]
        pos = f"{ex[0]['position']:.1f}위({int(ex[0]['impressions'])})" if ex else "정확어 없음"
        res.append(f"{b}: 포함 {len(hit)}개 노출 {int(imp)} 클릭 {int(clk)} / 정확어 {pos}")
    print(k, " | ".join(res))
nowq = qa(*P["now"], ["query"])
print("최근14일 검색어 상위:", [(x["keys"][0], int(x["impressions"]), int(x["clicks"]), round(x["position"], 1)) for x in sorted(nowq, key=lambda x: -x["impressions"])[:20]])
nowp = qa(*P["now"], ["page"])
print("최근14일 페이지 상위:")
for x in sorted(nowp, key=lambda x: -x["impressions"])[:15]:
    print(f"  {int(x['impressions']):4d} 클릭{int(x['clicks'])} {x['position']:.1f}위 {x['keys'][0].replace(SITE[:-1], '')}")
def grp(u):
    p = u.replace("https://chukjemoa.co.kr", "")
    m = re.match(r"^/(en|ja|zh|tw|es)/", p)
    if m: return "외국어-" + m.group(1)
    seg = p.strip("/").split("/")[0].split("#")[0]
    if re.match(r"^20\d\d-\d\d$", seg): return "월별"
    return seg or "홈"
G = {k: collections.Counter() for k in ["pre", "post", "now"]}
for k in G:
    for x in qa(*P[k], ["page"]): G[k][grp(x["keys"][0])] += x["impressions"]
print("## 묶음별 노출 전→후→지금(14일·10일·14일)")
for g, v in G["pre"].most_common(14): print(f"  {g:12s} {int(v):6d} → {int(G['post'][g]):5d} → {int(G['now'][g]):5d}")
# ② 37장
print("## ② 정리 37장")
paths = json.load(open("data/prune_noindex.json", encoding="utf-8"))["paths"]
since = qa("2026-11-04", "2026-11-29", ["page"])
imp37 = sum(x["impressions"] for x in since if x["keys"][0].replace(SITE[:-1], "").split("#")[0] in paths)
print("  11/4 이후 37장 구글 노출 합", int(imp37))
sm = open("sitemap.xml", encoding="utf-8").read()
smurls = []
for s in [l for l in re.findall(r"<loc>(.*?)</loc>", sm) if l.endswith(".xml")]:
    f = s.split("/")[-1]
    if os.path.exists(f): smurls += re.findall(r"<loc>(.*?)</loc>", open(f, encoding="utf-8").read())
smurls = smurls or re.findall(r"<loc>(.*?)</loc>", sm)
print("  사이트맵 URL 수", len(smurls), "| 37장 중 사이트맵 남은 것", sum(1 for p in paths if SITE[:-1] + p in smurls))
live = collections.Counter(); insp = collections.Counter()
for p in paths:
    try:
        h = urllib.request.urlopen(urllib.request.Request(SITE[:-1] + p, headers={"User-Agent": "Mozilla/5.0"}), timeout=15).read().decode("utf-8", "ignore")
        live["noindex" if re.search(r'<meta[^>]+robots[^>]+noindex', h) else "index"] += 1
    except Exception as e:
        live["ERR " + str(e)[:30]] += 1
    try:
        r = sc.urlInspection().index().inspect(body={"inspectionUrl": SITE[:-1] + p, "siteUrl": SITE, "languageCode": "ko"}).execute()
        s = r["inspectionResult"]["indexStatusResult"]
        insp[s.get("coverageState", "?")] += 1
    except Exception as e:
        insp["ERR"] += 1
print("  라이브 noindex:", dict(live)); print("  구글 검사:", dict(insp))
# ③ 52장 · 87장
print("## ③ 재판정")
rows = list(csv.reader(open("_g_prune_list.csv", encoding="utf-8-sig")))[1:]
nav = collections.Counter(); org = collections.Counter()
for x in ga.run_report(RunReportRequest(property="properties/545108776", date_ranges=[DateRange(start_date="28daysAgo", end_date="yesterday")],
        dimensions=[Dimension(name="landingPage"), Dimension(name="sessionSource")], metrics=[Metric(name="sessions")], limit=50000)).rows:
    k = x.dimension_values[0].value.split("?")[0].rstrip("/") + "/"
    if "naver" in x.dimension_values[1].value: nav[k] += int(x.metric_values[0].value)
    if "google" in x.dimension_values[1].value: org[k] += int(x.metric_values[0].value)
gimp = collections.Counter()
for x in since: gimp[x["keys"][0].replace(SITE[:-1], "").split("#")[0]] += x["impressions"]
new = []
for g, p, t, L in rows:
    d = subprocess.run(["git", "log", "--diff-filter=A", "--format=%cs", "--", p.strip("/") + "/index.html"], capture_output=True, text=True).stdout.split()
    if d and d[-1] > "2026-09-15": new.append((g, p, t, d[-1]))
c = collections.Counter(); det = []
for g, p, t, d in new:
    gi, nv = gimp.get(p, 0), nav.get(p, 0)
    v = "살아남(구글노출)" if gi > 0 else ("지킴(네이버유입)" if nv > 0 else "여전히0")
    c[v] += 1; det.append((v, g, p, int(gi), nv, d))
print("  52장(새 페이지) 수:", len(new), dict(c))
by = collections.Counter((v, g) for v, g, *_ in det)
print("  묶음별:", sorted(by.items()))
for v, g, p, gi, nv, d in det:
    if v != "여전히0": print("   ", v, p, "구글", gi, "네이버", nv)
# 87장: 7/24~10/22 구글 0 + 네이버 유입 있던 사이트맵 페이지
r = qa("2026-07-24", "2026-10-22", ["page"])
old = collections.Counter()
for x in r: old[x["keys"][0].split("#")[0]] += x["impressions"]
nav_old = collections.Counter()
for x in ga.run_report(RunReportRequest(property="properties/545108776", date_ranges=[DateRange(start_date="2026-10-06", end_date="2026-11-02")],
        dimensions=[Dimension(name="landingPage"), Dimension(name="sessionSource")], metrics=[Metric(name="sessions")], limit=50000)).rows:
    if "naver" in x.dimension_values[1].value: nav_old[x.dimension_values[0].value.split("?")[0].rstrip("/") + "/"] += int(x.metric_values[0].value)
s87 = []
for u in smurls:
    p = u.replace(SITE[:-1], "")
    if old.get(u, 0) == 0 and nav_old.get(p, 0) > 0: s87.append(p)
c2 = collections.Counter(); g2 = collections.Counter()
for p in s87:
    gi, nv = gimp.get(p, 0), nav.get(p, 0)
    v = "구글 새로 노출" if gi > 0 else ("네이버만 계속" if nv > 0 else "둘 다 0")
    c2[v] += 1; g2[(v, grp(p))] += 1
print("  «구글0·네이버만» 재구성:", len(s87), dict(c2))
print("  묶음별:", sorted(g2.items()))
for p in s87:
    if gimp.get(p, 0) == 0 and nav.get(p, 0) == 0: print("    둘다0", p)
json.dump({"out": out, "new52": det, "s87": [(p, int(gimp.get(p, 0)), nav.get(p, 0)) for p in s87]}, open("_g_judge1.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
