# -*- coding: utf-8 -*-
import sys, json, re
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
D = json.load(open(r"C:\dev\chukjemoa\data\festivals_en.json", encoding="utf-8-sig"))
L = D if isinstance(D, list) else D.get("items") or D.get("festivals") or list(D.values())
F = json.load(open(r"C:\dev\chukjemoa\data\festivals_en_fix.json", encoding="utf-8-sig"))
pat = re.compile(sys.argv[1], re.I)
for f in L:
    t = f.get("title", "")
    if pat.search(t) or pat.search(str(f.get("addr", ""))):
        fid = str(f.get("id") or f.get("contentid"))
        fx = F.get(fid, {})
        print(fid, "|", t, "|", f.get("start"), f.get("end"), "|", f.get("addr", "")[:50], "| kv:", f.get("kv"), "| fix:", list(fx.keys()))
