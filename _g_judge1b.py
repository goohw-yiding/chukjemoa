# -*- coding: utf-8 -*-
import sys, urllib.request, re
sys.stdout.reconfigure(encoding="utf-8")
from google.oauth2 import service_account
from googleapiclient.discovery import build
sc = build("searchconsole", "v1", credentials=service_account.Credentials.from_service_account_file(r"C:\dev\traffic-dashboard\sa-key.json", scopes=["https://www.googleapis.com/auth/webmasters"]), cache_discovery=False)
S = "https://chukjemoa.co.kr/"
print(urllib.request.urlopen(S + "robots.txt", timeout=15).read().decode()[:400])
for p in ["", "2026-12/", "2026-11/", "jangteo/", "busan/", "busan/2026-12/", "blog/winter-festivals-holiday-guide-2026-27/"]:
    try:
        s = sc.urlInspection().index().inspect(body={"inspectionUrl": S + p, "siteUrl": S, "languageCode": "ko"}).execute()["inspectionResult"]["indexStatusResult"]
        print("/" + p, "|", s.get("coverageState"), "| 크롤", (s.get("lastCrawlTime") or "")[:10], "| 구글정규", (s.get("googleCanonical") or "")[-40:], "| robots", s.get("robotsTxtState"), s.get("indexingState"))
    except Exception as e:
        print("/" + p, "ERR", str(e)[:80])
for m in sc.sitemaps().list(siteUrl=S).execute().get("sitemap", []):
    print("sitemap", m["path"], (m.get("lastDownloaded") or "")[:10], "err", m.get("errors", 0), "warn", m.get("warnings", 0))
