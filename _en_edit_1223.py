# -*- coding: utf-8 -*-
"""12/23 영어 주간 - 강릉 해맞이 note·desc, 날짜 대조 기록"""
import json, sys
sys.stdout.reconfigure(encoding="utf-8")
exec(open(r"D:\dev\chukjemoa\_en_edit_1104.py", encoding="utf-8-sig").read().split('T = "2026-11-04')[0])
T = "2026-12-23 영어 세션"
f = F(FP)
n0 = len(f.data)
v = dict(f.data.get("1117592", {}))
v.update({
 "note": "Gangneung has announced its New Year sunrise events for Dec 31, 2026 \u2013 Jan 1, 2027, free to attend. Events run from 9 pm on Dec 31 to 12:30 am, then resume around sunrise (7\u20138 am) on Jan 1; sunrise in Gangneung is at 7:40 am. At Jumunjin Dokkaebi Breakwater, drones and lights create floating \u201cgoblin fire\u201d over the night sea, followed by about 20 minutes of large fireworks after the midnight countdown. Gyeongpo Beach Central Plaza has sheep-themed light photo zones and a wishing tree, and Jeongdongjin Sandglass Park has a stage show and a sandglass-turning ceremony at midnight. Parking: Jumunjin Port public lot; Gyeongpo public lot and Gyeongpo Lake Plaza lot; for Jeongdongjin, Jeongdong Elementary School's playground opens as a temporary lot from 6 pm on Dec 31.",
 "noteUntil": "20270101",
 "noteFoot": "Source: Segye Ilbo (Dec 10, 2026), citing Gangneung City. Checked Dec 23, 2026.",
 "desc": "Dec 31, 2026\u2013Jan 1, 2027 \u00b7 Gangneung, Gangwon. Drone \u201cgoblin fire\u201d and fireworks at Jumunjin, plus Gyeongpo and Jeongdongjin events. Free.",
 "src": v.get("src", "") + " / 12/23: 세계일보 2026-12-10 newsView/20261210505878(강릉시 정미년 해맞이 행사 12/31 21시~1/1 0:30·1/1 7~8시, 주문진 도깨비 방파제 드론·조명·0시 후 약 20분 불꽃, 경포해변 중앙광장, 정동진 모래시계공원 0시 모래시계 반 바퀴, 정동초 임시주차장 12/31 18시~, 강릉 일출 7:40, 무료). TourAPI 20261231~20270101 일치. " + T,
})
f.setv("1117592", v)
f.save()
c = F(CP)
D = "2026-12-23"
add = {
 "1117592": {"title": "Jumunjin Sunrise & Goblin Fireworks Festival", "date": D, "result": "맞음 12/31~1/1 - note·desc 추가(강릉 3곳)", "src": "세계일보 2026-12-10(강릉시)"},
 "1145227": {"title": "Ganjeolgot Sunrise Festival", "date": D, "result": "맞음 12/31 18시~1/1 8시 (12/9 기록 유지)", "src": "세계일보 2026-12-03"},
 "892611": {"title": "Taebaeksan Mountain Snow Festival", "date": D, "result": "미확인 - 2027 일정 발표 못 찾음(검색 결과는 2026 회차뿐)", "src": "검색 2026-12-23"},
 "2513248": {"title": "E-World Illumination", "date": D, "result": "미확인 - 12/2 기록 유지(라이츠업 11/21~12/31), 2027 연장 근거 없음", "src": "검색 2026-12-23"},
 "293277": {"title": "Homigot Sunrise Festival", "date": D, "result": "미확인 - 2027(29회) 공식 발표 검색에 안 잡힘", "src": "검색 2026-12-23"},
}
for k2, v2 in add.items(): c.setv(k2, v2)
c.save()
print("ok", n0, len(f.data), len(c.data))