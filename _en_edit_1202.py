# -*- coding: utf-8 -*-
"""12/2 영어 주간 — 끝난/사라진 항목 note 정리(항목 유지)·겨울 보강 5장(+Creatrip 15802)·checked 기록"""
import json, sys
sys.stdout.reconfigure(encoding="utf-8")
exec(open(r"D:\dev\chukjemoa\_en_edit_1104.py", encoding="utf-8-sig").read().split('T = "2026-11-04')[0])
T = "2026-12-02 영어 세션"
f = F(FP)
n0 = len(f.data)
cleaned = []
for k in ("293214", "1385298", "3562124", "3566502", "3562082", "3307792", "3310546"):
    if k not in f.data: continue
    v = dict(f.data[k]); had = [kk for kk in ("note", "noteFoot", "noteUntil", "desc", "descUntil") if kk in v]
    if not had: continue
    for kk in had: v.pop(kk)
    v["src"] = v.get("src", "") + " / 12/2 축제 끝남·TourAPI 영문에서 사라짐 → note·desc 정리. " + T
    f.setv(k, v); cleaned.append(k)

MH = "Seoul Metropolitan Government announcement (Seoul Mediahub, Nov 25, 2026)"
f.setv("1121607", {
    "note": "Seoul has announced the 2026 Seoul Lantern Festival for Dec 11, 2026 – Jan 31, 2027 along about 1.2 km of Cheonggyecheon Stream, from the Cheonggye Plaza fountain to Samilgyo Bridge. This year's theme is \u201cRomance of Seoul: Symphony of Light\u201d, pairing hanji paper lanterns with media art. It is part of Seoul Winter Festival 2026; the joint opening ceremony is at Gwanghwamun Square on Dec 12 from 6 pm. Nightly hours had not been published as of Dec 2 \u2014 check winterfestival.co.kr before you go.",
    "noteUntil": "20270131",
    "noteFoot": "Sources: " + MH + "; Kyunghyang Shinmun (Nov 25, 2026). Checked Dec 2, 2026.",
    "desc": "Dec 11, 2026\u2013Jan 31, 2027 \u00b7 Cheonggyecheon Stream, Seoul. Hanji lanterns and media art along 1.2 km from Cheonggye Plaza to Samilgyo Bridge.",
    "src": "서울시 미디어허브 2026-11-25 archives/2020167(2026 서울윈터페스티벌 12/11~1/31, 서울빛초롱축제 청계천 청계광장 분수대~삼일교 약 1.2km 12/11~1/31, 개막식 12/12 18시) · 경향신문 2026-11-25(주제 「서울의 낭만: 빛의 교향곡」). 운영시간·요금 원문 미기재. " + T,
})
f.setv("3043397", {
    "note": "Seoul has announced Gwanghwamun Market for Dec 11, 2026 \u2013 Jan 10, 2027, themed \u201cSanta Village Where Time Stopped\u201d. This year it is larger, running from the south side of Gwanghwamun Square to the Garden of Gratitude and Sejongno Park, right beside the Seoul Light Gwanghwamun light show (same dates). Opening hours had not been published as of Dec 2.",
    "noteUntil": "20270110",
    "noteFoot": "Sources: " + MH + "; Kyunghyang Shinmun (Nov 25, 2026). Checked Dec 2, 2026.",
    "desc": "Dec 11, 2026\u2013Jan 10, 2027 \u00b7 Gwanghwamun Square, Seoul. Christmas market from the square's south side to Sejongno Park, beside the Seoul Light show.",
    "src": "서울시 미디어허브 2026-11-25 archives/2020167(광화문 마켓 12/11~1/10 광화문광장 남측~감사의 정원·세종로공원) · 경향신문 2026-11-25(주제 「시간이 멈춘 산타마을」). " + T,
})
v = dict(f.data.get("4135897", {}))
v.update({
    "end": "20270110",
    "note": "Seoul Light Gwanghwamun runs Dec 11, 2026 \u2013 Jan 10, 2027 on Gwanghwamun Square, with a media-facade show, light sculptures and interactive installations, next to Gwanghwamun Market (same dates) and the Seoul Lantern Festival on Cheonggyecheon Stream (to Jan 31). The joint Seoul Winter Festival opening ceremony is on the square on Dec 12 from 6 pm, and New Year's Eve countdown events are held at Bosingak, Gwanghwamun Square and DDP on Dec 31.",
    "noteUntil": "20270110",
    "noteFoot": "Sources: " + MH + "; Kyunghyang Shinmun (Nov 25, 2026). Checked Dec 2, 2026.",
    "desc": "Dec 11, 2026\u2013Jan 10, 2027 \u00b7 Gwanghwamun Square, Seoul. Media-facade show and light sculptures; opening night Dec 12, countdown Dec 31.",
    "src": v.get("src", "") + " / 12/2: 서울시 미디어허브 2026-11-25 archives/2020167 — 서울라이트 광화문 12/11~1/10(TourAPI 종료 1/3 → 1/10 교정), 개막식 12/12 18시, 12/31 보신각·광화문광장·DDP 새해맞이. " + T,
})
f.setv("4135897", v)
f.setv("661861", {
    "note": "The 2027 Pyeongchang Trout Festival runs Jan 1\u201331 on the frozen Odaecheon Stream in Jinbu-myeon, Pyeongchang, 9 am\u20135 pm (it closes at 2 pm on Jan 31). Tickets for ice fishing, indoor fishing, bare-hand trout catching and the snow rides are sold on site; only tent fishing can be booked online, from Dec 15 (tents for two, even-numbered groups). You can take home up to two trout per person, and preschool children enter free with a guardian. Bring or buy fishing gear at the venue.",
    "noteUntil": "20270131",
    "noteFoot": "Source: Segye Ilbo (Nov 28, 2026), citing the festival organizers. Checked Dec 2, 2026.",
    "desc": "Jan 1\u201331, 2027 \u00b7 Jinbu, Pyeongchang. Ice fishing and bare-hand trout catching on Odaecheon Stream, 9am\u20135pm; tent fishing booking from Dec 15.",
    "aff": {
        "until": "20270128",
        "url": "https://creatrip.com/en/spot/15802?utm_source=AFF-4ljv46f&aff_id=AFF-4ljv46f",
        "lead": "No car? A day tour from Seoul (pickup at Hongik Univ. Stn, Myeongdong and Dongdaemun History & Culture Park Stn; options with festival admission, Samyang Round Hill or Eobi Valley; fishing rod and chair not included) \u2014 pick a date by Jan 30, as the festival ends Jan 31",
        "text": "See the Pyeongchang Trout Festival day tour from Seoul",
        "checked": "2026-12-02 creatrip spot/15802 열어 확인 — 「Pyeongchang Trout Festival: Ice Fishing & Snow Activities | From Seoul」 Operating period January 9, 2027 – February 9, 2027(축제는 1/31 종료라 lead 에 1/30까지 고르라고 씀), From 42.16 USD, 옵션 A 교통만·B 입장+활동·C 삼양라운드힐·D 어비계곡, 06:30 홍대입구역 4번·06:50 명동 신세계면세점·07:00 동대문역사문화공원역 10번, 낚싯대·의자 불포함, 최소 4명, 2일 전 취소 전액 환불. Reservations closed/Sold Out 없음",
    },
    "src": "세계일보 2026-11-28 newsView/20261128503335(2027 평창송어축제 1/1~31 진부면 오대천, 9~17시·31일 14시 종료, 텐트낚시만 온라인 예약 12/15~, 1인 2마리, 미취학 무료). " + T,
})
f.setv("1876890", {
    "note": "The 2026\u201327 festival runs Dec 5, 2026 \u2013 Mar 7, 2027 at Sumi Village (55-2 Gopdani-gil, Yangpyeong), 10 am\u20135 pm. Programs include smelt and trout fishing in an indoor dome and outdoor pools, bare-hand trout catching (bring spare clothes and a towel), snow sledding and ATV rides. Example package prices (discounted / regular): dome smelt package KRW 10,000 / 19,000, dome trout package KRW 19,000 / 30,000; admission is also charged. Inquiries: +82-31-775-5205.",
    "noteUntil": "20270307",
    "noteFoot": "Source: News-wa (Nov 30, 2026), citing the festival organizers. Checked Dec 2, 2026.",
    "desc": "Dec 5, 2026\u2013Mar 7, 2027 \u00b7 Sumi Village, Yangpyeong. Smelt and trout fishing, bare-hand trout catching and sledding, 10am\u20135pm.",
    "src": "뉴스와 2026-11-30 article/travel/tour-korea/2026/11/30/20261130500039(양평빙송어축제 12/5~3/7, 곱다니길 55-2 봉상2리, 10~17시, 돔빙어 1만/1.9만·돔송어 1.9만/3만, 입장료 유료 금액 미기재, 031-775-5205). TourAPI 20261205~20270307 일치. " + T,
})
f.save()

c = F(CP)
D = "2026-12-02"
add = {
    "1121607": {"title": "Seoul Lantern Festival", "date": D, "result": "맞음 12/11~1/31 — note·desc 추가(운영시간 미발표)", "src": "서울시 미디어허브 2026-11-25 archives/2020167"},
    "3043397": {"title": "Gwanghwamun Market", "date": D, "result": "맞음 12/11~1/10 — note·desc 추가", "src": "서울시 미디어허브 2026-11-25"},
    "4135897": {"title": "Seoul Light Gwanghwamun", "date": D, "result": "틀림 종료 1/3 → 1/10 교정, note·desc 갱신", "src": "서울시 미디어허브 2026-11-25"},
    "661861": {"title": "Pyeongchang Trout Festival", "date": D, "result": "맞음 2027-01-01~31 — note·desc·Creatrip 15802 추가", "src": "세계일보 2026-11-28"},
    "1876890": {"title": "Yangpyeong Icefish Festival", "date": D, "result": "맞음 2026-12-05~2027-03-07 — note·desc 추가", "src": "뉴스와 2026-11-30"},
    "3310502": {"title": "Cheorwon Hantangang River Ice Trekking Festival", "date": D, "result": "미확인 — 2027(15회) 일정 발표 전, TourAPI 1/16~2/14 는 추정", "src": "검색 2026-12-02(2026 14회는 1/17~25)"},
    "4070501": {"title": "Ssokssokdeul-i Festival", "date": D, "result": "미확인 — 주최(국립극장) 2026 일정 원문 못 찾음", "src": "검색 2026-12-02"},
    "293277": {"title": "Homigot Sunrise Festival", "date": D, "result": "미확인 — 2027(29회) 발표 전", "src": "검색 2026-12-02"},
    "1117592": {"title": "Jeongdongjin Sunrise Festival", "date": D, "result": "미확인 — 2027 발표 전(강릉시 12월 추천여행지에 정동진역만)", "src": "검색 2026-12-02"},
}
for k2, v2 in add.items():
    c.setv(k2, v2)
c.save()
print("ok", n0, len(f.data), len(c.data), "cleaned", cleaned)
