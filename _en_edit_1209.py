# -*- coding: utf-8 -*-
"""12/9 영어 주간 - 간절곶 해맞이 보강(note·desc)·날짜 대조 checked 기록"""
import json, sys
sys.stdout.reconfigure(encoding="utf-8")
exec(open(r"D:\dev\chukjemoa\_en_edit_1104.py", encoding="utf-8-sig").read().split('T = "2026-11-04')[0])
T = "2026-12-09 영어 세션"
f = F(FP)
n0 = len(f.data)
f.setv("1145227", {
    "note": "Ulju County and the organizers have announced the Ganjeolgot sunrise event for 6 pm on Dec 31, 2026 to 8 am on Jan 1, 2027 around Ganjeolgot 1-gil in Seosaeng-myeon, Ulsan. Programs include a drone show and fireworks, a sunrise performance, a year-end concert, free tteokguk (rice cake soup) for the new year, heated windproof tents, and experience booths. Admission is free. Sunrise on Jan 1 is at 7:32 am in Ulsan (Korea Astronomy and Space Science Institute). Parking is very limited \u2014 past years used temporary lots and free shuttle buses, but this year's shuttle routes and road closures had not been announced as of Dec 8. Inquiries: Ulju Cultural Foundation, +82-52-980-2236.",
    "noteUntil": "20270101",
    "noteFoot": "Source: Segye Ilbo (Dec 3, 2026), citing Ulju County and the organizers (Ulju Cultural Foundation and Ulsan MBC). Checked Dec 9, 2026.",
    "desc": "Dec 31, 2026\u2013Jan 1, 2027 \u00b7 Ganjeolgot, Ulsan. Drone show, fireworks and free tteokguk; sunrise at 7:32 am. Free admission, limited parking.",
    "src": "세계일보 2026-12-03 newsView/20261203512090(간절곶 해맞이 12/31 18시~1/1 08시, 간절곶1길 일대, 드론쇼·불꽃쇼·떡국 나눔·방한텐트, 무료, 일출 7:32, 주최 울주문화재단·울산MBC, 052-980-2236, 셔틀 미발표). TourAPI 20261231~20270101 일치. " + T,
})
f.save()
c = F(CP)
D = "2026-12-09"
add = {
 "1145227": {"title": "Ganjeolgot Sunrise Festival", "date": D, "result": "맞음 12/31 18시~1/1 08시 — note·desc 추가", "src": "세계일보 2026-12-03"},
 "4076928": {"title": "Hangang River Festival", "date": D, "result": "미확인 — 서울시 한강 겨울 행사(뚝섬 마켓 12/24~27 등)는 발표됐으나 이 항목 12/19~27 근거 못 찾음", "src": "검색 2026-12-09"},
 "3565768": {"title": "Suseong Light Art Festival", "date": D, "result": "미확인 — 2026 수성빛예술제 공식 일정 못 찾음", "src": "검색 2026-12-09"},
 "655023": {"title": "Yeongdong Dried Persimmon Festival", "date": D, "result": "미확인 — 2027 영동곶감축제 일정 원문 못 찾음(영동군 리워드 사업은 2/1까지 연계)", "src": "검색 2026-12-09"},
}
for k2, v2 in add.items():
    c.setv(k2, v2)
c.save()
print("ok", n0, len(f.data), len(c.data))
