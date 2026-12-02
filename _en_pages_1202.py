# -*- coding: utf-8 -*-
"""/en/ 28일 페이지·검색어 노출 (12/2)"""
import sys
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
exec(open(r"C:\dev\chukjemoa\_en_drop_1202b.py", encoding="utf-8-sig").read().split("for name, f in")[0])
rows = q("2026-11-02", "2026-11-30", ["page"], "chukjemoa.co.kr/en/")
for r in sorted(rows, key=lambda r: -r["impressions"])[:25]:
    print(int(r["impressions"]), int(r["clicks"]), round(r["position"], 1), r["keys"][0].replace("https://chukjemoa.co.kr", ""))
print("--- queries")
rows = q("2026-11-02", "2026-11-30", ["query", "page"], "chukjemoa.co.kr/en/")
for r in sorted(rows, key=lambda r: -r["impressions"])[:25]:
    print(int(r["impressions"]), round(r["position"], 1), r["keys"][0], "|", r["keys"][1].replace("https://chukjemoa.co.kr", ""))
