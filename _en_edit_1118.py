# -*- coding: utf-8 -*-
"""11/18 영어 주간 — 보강 4장(포항·이월드·아침고요·관광기념품) + 제휴 2건(Klook 134856·Creatrip 6097), checked 8건, en_goals 유지 기록 (_en_edit_1104.py class F)"""
import json, sys
sys.stdout.reconfigure(encoding="utf-8")
exec(open(r"C:\dev\chukjemoa\_en_edit_1104.py", encoding="utf-8").read().split('T = "2026-11-04')[0])
T = "2026-11-18 영어 세션"
f = F(FP)
def up(k, new):
    v = dict(f.data.get(k, {}))
    old = v.get("src", "")
    v.update(new)
    if old and not new.get("src", "").startswith(old[:20]):
        v["src"] = new["src"] + " / 이전: " + old[:300]
    f.setv(k, v)

up("1037621", {
    "note": "Pohang's 2026 festival runs Nov 19–21 at Yeongildae Beach and Songdo Pier (Pohang Old Port), and watching is free. Nov 19: a media-facade lighting ceremony and the Light Park opening at Songdo Pier. Nov 20: a light parade and a night walk around Yeongildae. Sat Nov 21: the International Fireworks Show over the sea off Yeongildae Beach, 8–9 pm, with teams from Korea, Japan and France and a Hanwha finale; a countdown starts at 7:50 pm and an EDM after-party follows. From 10 am on Nov 21, 2,000 free reserved-area seats are handed out first come, first served (one per person) at the information center near Yeongildae Sea City Hall; without one you can still watch from the general viewing area. The road between the Clock Tower junction and the Lahan Hotel junction is closed to cars from 10 am Nov 19 until midnight Nov 21, and more time-based closures are planned around Yeongildae junction and Haeoreum Bridge. Parking will be tight, so plan on public transport.",
    "noteUntil": "20261121",
    "noteFoot": "Sources: FT Sports, Nov 16, 2026; Kyongbuk Maeil, Oct 27 and Nov 6, 2026, citing Pohang City. Checked Nov 18, 2026.",
    "desc": "Nov 19–21, 2026 · Pohang. Free. Nov 21 fireworks show 8–9 pm off Yeongildae Beach (Korea, Japan, France); road closures from Nov 19.",
    "src": "FT스포츠 2026-11-16 idxno=41153: 11/19~21 영일대해수욕장·송도 포항구항, 19일 미디어파사드 점등식·라이트파크, 20일 불빛 퍼레이드·나이트워크, 21일(토) 20~21시 영일대 앞바다 한·일·프랑스 불꽃쇼(한화 피날레), 19:50 카운트다운, EDM 애프터파티, 무료 관람석 21일 10시 바다시청 인근 종합안내소 선착순 2,000명 1인1매, 시계탑삼거리~라한호텔 교차로 19일 10시~21일 자정 통제, 영일대 삼거리·해오름대교 시간대별 통제 계획, 셔틀 언급 없음. 경북매일 10/27·11/06(포항시). " + T})

up("2513248", {
    "note": "E-World's 2026 winter festival, \"Lights Up: Winter Wonderland,\" runs Nov 21 – Dec 31, 2026 across the theme park, built around 83 Tower. Highlights are the 83 Tower Winter Wonderland fireworks light show and a lighting ceremony with Santa (\"Wonderland Dream Lights Up\"), now held every week instead of once a season. Show days and times were not given in the announcements as of Nov 18, 2026, so check eworld.kr before you go. The festival is inside the park, so you need an E-World admission ticket.",
    "noteUntil": "20261231",
    "noteFoot": "Sources: Kyongbuk Ilbo and Maeil Shinmun (Nov 15, 2026), Segye Ilbo (Nov 17, 2026). Checked Nov 18, 2026.",
    "desc": "Nov 21 – Dec 31, 2026 · E-World, Daegu. Lights Up: Winter Wonderland — 83 Tower fireworks light show and a weekly lighting ceremony with Santa.",
    "descUntil": "20261231",
    "aff": {"until": "20261231", "url": "https://www.klook.com/en-US/activity/134856-daegu-e-world-ticket/",
            "lead": "Park admission tickets are sold on Klook",
            "text": "See E-World tickets on Klook",
            "checked": "2026-11-18 klook activity 134856 열어 확인 — Daegu E-world Ticket, Check availability(예약 가능, Currently unavailable 없음), From US$17.75(Retail 36.75), 4.4/88 reviews, 3K+ booked. 날짜별 재고는 날짜 선택 전이라 미확인"},
    "src": "경북일보 2026-11-15 idxno=4090874·매일신문 2026-11-15(11/21~12/31), 세계일보 2026-11-17(21일 개막): 라이츠업 윈터 원더랜드, 83타워 윈터 원더랜드 불꽃라이트쇼, 점등식 '원더랜드 드림 라이츠업' 매주. 쇼 요일·시간·요금 기사에 없음. TourAPI 종료 2027-02-28 은 그대로 둠. " + T})

up("1866962", {
    "note": "The 2026–27 Lighting Festival at The Garden of Morning Calm in Gapyeong runs Dec 4, 2026 – Mar 14, 2027. Nightly hours and ticket prices for the new season were not given in the announcement we checked, so confirm them on morningcalm.co.kr before you go.",
    "noteUntil": "20270314",
    "noteFoot": "Source: Korea Agricultural Newspaper (Youngnong), Nov 10, 2026; the same season dates appear on the Creatrip tour page below. Checked Nov 18, 2026.",
    "desc": "Dec 4, 2026 – Mar 14, 2027 · Gapyeong. The winter light festival that fills The Garden of Morning Calm with colored lights after dark.",
    "aff": {"until": "20270314", "url": "https://creatrip.com/en/spot/6097?utm_source=AFF-4ljv46f&aff_id=AFF-4ljv46f",
            "lead": "Without a car, a daily winter day tour from Seoul (Dec 4 – Mar 14) visits Nami Island in the afternoon and the garden's light festival from 18:10 to 20:10, with pickups at Hongik Univ., Namsan and Dongdaemun History & Culture Park stations, from KRW 71,800 for ages 13+. It is sold on Creatrip",
            "text": "See the Nami Island + Light Festival tour",
            "checked": "2026-11-18 creatrip spot 6097 열어 확인 — Nami Island + Garden of Morning Calm Day Tour (Seoul Departure), Winter Option Dec 4, 2026–Mar 14, 2027 daily: 남이섬 13:30–17:30 → 아침고요 빛축제 18:10–20:10, 집합 11:20 홍대입구·12:00 남산예장·12:10 DDP역, 13세+ KRW 71,800 / 3–12세 64,100, From 53.7 USD, Sold Out·Reservations closed 없음"},
    "src": "한국영농신문 2026-11-10 idxno=71730: 오색별빛정원전 2026-12-04~2027-03-14. Creatrip 6097 겨울 옵션 같은 기간. 운영시간·요금 미확인. " + T})

up("3554627", {
    "note": "The 2026 Korea Tourism Souvenir Fair runs Fri Nov 20 – Sun Nov 22 in Art Halls 1 and 2 at Dongdaemun Design Plaza (DDP), Seoul. Entry is free for all ages. Hours: Nov 20–21, 10:00–19:00 (last entry 18:30); Nov 22, 10:00–18:00 (last entry 17:30). Hosted by the Ministry of Culture, Sports and Tourism and organized by the Korea Tourism Organization, it brings together about 140 companies and shows the 25 winners of this year's tourism souvenir contest.",
    "noteUntil": "20261122",
    "noteFoot": "Source: Special Times, Nov 13, 2026 (festival listing). Checked Nov 18, 2026.",
    "desc": "Nov 20–22, 2026 · DDP, Seoul. Free fair of Korean souvenirs and K-goods from about 140 makers, 10:00–19:00 (Sunday until 18:00).",
    "src": "스페셜타임스 2026-11-13 idxno=485100: 11/20(금)~22(일) DDP 아트홀 1·2관, 무료·전 연령, 20~21일 10~19시(입장 18:30)·22일 10~18시(입장 17:30), 주최 문체부·주관 한국관광공사, 약 140개 기업, 수상작 25점. " + T})
f.save()

c = F(CP)
D = "2026-11-18"
add = {
    "1037621": {"title": "Pohang International Fireworks Festival", "date": D, "result": "맞음 11/19~21, 21일 20~21시 불꽃쇼 · 교통통제 발표 → note 갱신", "src": "FT스포츠 2026-11-16 idxno=41153"},
    "2513248": {"title": "E-World Illumination", "date": D, "result": "시작 맞음 11/21 — 라이츠업 윈터 원더랜드 11/21~12/31(TourAPI 종료 2/28 은 둠) → note·desc·Klook", "src": "경북일보 4090874·매일신문 2026-11-15·세계일보 11-17"},
    "1866962": {"title": "Lighting Festival at The Garden of Morning Calm", "date": D, "result": "맞음 12/4~3/14 → note·desc·Creatrip 6097", "src": "한국영농신문 2026-11-10 idxno=71730 + Creatrip 6097"},
    "3554627": {"title": "The Souvenir Fair", "date": D, "result": "맞음 11/20~22 DDP 아트홀 1·2관 무료(문체부 주최) → note·desc", "src": "스페셜타임스 2026-11-13 idxno=485100"},
    "3536904": {"title": "Oh Slow Vintage Christmas Market", "date": D, "result": "미확인 — «12월 인천 상상플랫폼»만 확인, 날짜 없음", "src": "인천in 2026-10-23 idxno=121734"},
    "3507211": {"title": "Jemulpo Wave Market", "date": D, "result": "미확인 — 2026 3회는 10/17~18 상상플랫폼, 11/21~22 회차 근거 없음", "src": "대학저널 2026-10-15·시대 2026-10-12"},
    "3583850": {"title": "Ulsan Christmas Market", "date": D, "result": "미확인 — 2026 발표 못 찾음(2025: 12/5~27 울산대공원 풍차 일원)", "src": "이벤터스 117365(2025)·검색 2026-11-18"},
    "661861": {"title": "Pyeongchang Trout Festival", "date": D, "result": "미확인 — 2027 일정 공식 발표 못 찾음(kv est)", "src": "검색 2026-11-18"},
}
for k2, v2 in add.items():
    c.setv(k2, v2)
c.save()

g = json.load(open(GP, encoding="utf-8"))
basis = "11/18 유지(판정 보류): 4주 평균 0.2, 최근주 노출 20·클릭 0. 사이트 전체 일 노출 34~116(11/3~17), 10/23 급감 뒤 미회복, 영어 대표 URL 색인·크롤 정상. 12/1 회복안 1차 판정 뒤 12/2 재설정"
g["history"].append({"date": "2026-11-18", "event": "유지(판정 보류)", "target": 200, "c90": 128, "basis": basis})
open(GP, "w", encoding="utf-8").write(json.dumps(g, ensure_ascii=False, indent=1) + "\n")
print("ok", len(f.data), len(c.data), [len(f.data[k].get("desc", "")) for k in ("1037621", "2513248", "1866962", "3554627")])
