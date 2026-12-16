# -*- coding: utf-8 -*-
import json, sys
sys.stdout.reconfigure(encoding="utf-8")
exec(open(r"D:\dev\chukjemoa\_en_edit_1104.py", encoding="utf-8-sig").read().split('T = "2026-11-04')[0])
T = "2026-12-16 en session"
f = F(FP)
bad = {"4189912":"Clean Air day vs 'Yeongyang pepper H.O.T'","4190696":"Medical Tourism Convention vs science festival","4190521":"Entertech Seoul vs DDP kids design","4189803":"Gyeonggi Content Festival vs rice gimbap","4189687":"Gangnam architecture exhibition vs Buddhist expo","4191233":"Music Performers vs night tour","4190957":"Traditional Market Expo vs Busan family fest","4190588":"Apple promo vs pepper festival","4190821":"AI Education vs Seoul Design Week","4189878":"Dandandan vs Gangneung Dano","4191057":"AI Film Festival vs ocean film","4190544":"Ulsan Culture Expo vs 119 safety","4190716":"Yuseong Christmas vs hot spring culture","3086356":"Saejogae (cockle) vs daeha (shrimp) festival"}
for k, why in bad.items():
    v = dict(f.data.get(k, {})); v["ko"] = None
    v["src"] = (v.get("src","") + " / ko box hidden: coordinate-only match to a different event (" + why + "). " + T).strip(" /")
    f.setv(k, v)
SRC1 = "Korea Tourism Organization festival listing (korean.visitkorea.or.kr/kfes cmsCntntsId=1095732)"
f.setv("1121607", {
 "note": "The 2026 Seoul Lantern Festival runs Dec 11, 2026 - Jan 31, 2027 (52 days, the longest run yet) along about 1.2 km of Cheonggyecheon Stream, from the Cheonggye Plaza fountain to Samilgyo Bridge. It is lit every night from 6 pm to 11 pm and admission is free, though some experiences and merchandise cost extra. This year's theme is \u201cRomance of Seoul: Symphony of Light\u201d, pairing hanji paper lanterns with media art in four zones. It is part of Seoul Winter Festival 2026; the joint opening ceremony was held at Gwanghwamun Square on Dec 12.",
 "noteUntil": "20270131",
 "noteFoot": "Sources: Korea Tourism Organization festival listing; Seoul Metropolitan Government announcement (Seoul Mediahub, Nov 25, 2026); Wikitree (Dec 2026). Checked Dec 16, 2026.",
 "desc": "Dec 11, 2026\u2013Jan 31, 2027 \u00b7 Cheonggyecheon Stream, Seoul. Free hanji lanterns and media art along 1.2 km, lit nightly 6\u201311 pm.",
 "src": SRC1 + ": 12/11-1/31, 18:00-23:00 daily; wikitree 1182461 (free, 52 days, opened Dec 11); heraldk 2026120318410752787 (Seoul Tourism Foundation, ceremony Dec 12 18:00 Gwanghwamun). Replaces 12/2 note that said hours unpublished. " + T})
f.setv("3583850", {
 "note": "Ulsan Christmas Market 2026 runs Nov 27 \u2013 Dec 26 around the windmill at the entrance of Ulsan Grand Park (Nam-gu). It opens from 6 pm to 10 pm every Friday and Saturday, and daily from Dec 23 to 26. Expect about 48 craft, food and activity booths plus food trucks, a carousel, a snow play zone, a big Christmas tree and Santa's house, with stage performances (carols, orchestra, magic shows) from 7 to 8 pm on Fridays and Saturdays. Entry is free.",
 "noteUntil": "20261226",
 "noteFoot": "Sources: The Korea Herald business edition (Nov 25, 2026); Korea Tourism Organization listing (free admission). Checked Dec 16, 2026.",
 "desc": "Nov 27\u2013Dec 26, 2026 \u00b7 Ulsan Grand Park. Free night market with a carousel, snow zone and carols; Fri\u2013Sat 6\u201310 pm, daily Dec 23\u201326.",
 "src": "mbiz.heraldcorp.com article/10948371 (2026-11-25: 11/27-12/26, Ulsan Grand Park windmill, Fri/Sat 18-22 and daily 12/23-26, 48 booths, 7-8pm stage); specialtimes idxno=487993 citing KTO (free, 18:00-22:00, host Ulsan City / Ulsan Culture & Tourism Foundation). TourAPI 20261127-20261226 matches. " + T})
v = dict(f.data["4135883"])
v.update({
 "note": "Christmas Village Busan 2026 runs Nov 26 \u2013 Dec 25 on the outdoor plaza of the Busan Cinema Center in Centum City. It is a paid, ticketed event this year: book on YES24, and children under 36 months do not need a ticket. Open Thursday and Friday 4\u201310 pm and Saturday and Sunday 11 am\u201310 pm, and every day from Dec 21 to 25. The plaza has a big Christmas tree and bell tower, simulated snowfall, a Santa parade, choir concerts and busking. Ticket prices vary by day and time, so check the YES24 page.",
 "noteFoot": "Sources: Busan Metropolitan City English news (Dec 4, 2026); Korea Tourism Organization listing. Checked Dec 16, 2026.",
 "src": v.get("src","") + " / 12/16: busan.go.kr/eng/bsnews01/1766202 (11/26-12/25 outdoor plaza Busan Cinema Center, Thu-Fri 16-22, Sat-Sun 11-22, daily 12/21-25, YES24 booking, under 36 months free); fee amounts differ between secondary sources so not stated. " + T})
f.setv("4135883", v)
f.save()
c = F(CP)
c.setv("3583850", {"title":"Ulsan Christmas Market","date":"2026-12-16","result":"OK 2026-11-27~12-26 - note+desc added","src":"Korea Herald 2026-11-25"})
c.setv("4135883", {"title":"Busan Christmas Village","date":"2026-12-16","result":"OK 2026-11-26~12-25 - note refreshed (official Busan city page)","src":"busan.go.kr/eng 2026-12-04"})
c.setv("1121607", {"title":"Seoul Lantern Festival","date":"2026-12-16","result":"OK 2026-12-11~2027-01-31, 18-23h free - note refreshed","src":"KTO kfes 1095732; wikitree"})
c.setv("3507211", {"title":"Jemulpo Wave Market","date":"2026-12-16","result":"unconfirmed - 12/19~20 not found in official sources (3rd was 10/17-18; a 4th is listed without dates)","src":"search 2026-12-16"})
c.save()
print("ok", len(f.data))