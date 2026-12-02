# -*- coding: utf-8 -*-
import sys, json
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
F = json.load(open(r"C:\dev\chukjemoa\data\festivals_en_fix.json", encoding="utf-8-sig"))
for k in sys.argv[1:]:
    print(k, json.dumps(F.get(k), ensure_ascii=False, indent=1))
print(open(r"C:\dev\chukjemoa\_en_edit_1125.py", encoding="utf-8-sig").read()[:2500])
