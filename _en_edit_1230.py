# -*- coding: utf-8 -*-
"""12/30 영어 주간 — 해맞이(호미곶·향일암)·수성빛예술제 note·desc, 날짜 대조 기록, 한글 원제 오매칭 3건 숨김"""
import json, sys
sys.stdout.reconfigure(encoding="utf-8")
exec(open(r"D:\dev\chukjemoa\_en_edit_1104.py", encoding="utf-8-sig").read().split('T = "2026-11-04')[0])
T = "2026-12-30 영어 주간"
f = F(FP)
n0 = len(f.data)

def upd(k, d):
    v = dict(f.data.get(k, {}))
    v.update(d)
    f.setv(k, v)

upd("293277", {
 "note": "The 29th Homigot Korean Nation Sunrise Festival runs from 2 pm on Dec 31, 2026 to 9 am on Jan 1, 2027 at Homigot Sunrise Square, free to attend, with a pre-event show, New Year performances and the sunrise ceremony. The first sunrise of 2027 is forecast for 7:33 am. After a rainy December, the farm fields normally used for parking are too soft, so Pohang is directing visitors to a temporary lot in Guryongpo (1004 Guryongpo-ri) with 30 shuttle buses to the venue; seats must be reserved in advance (booking opened Dec 29, 2 pm, on the Pohang Cultural Foundation website). Three sections of road around the venue, including Homigot-gil, are closed to cars from 2 pm on Dec 31 to 10 am on Jan 1.",
 "noteUntil": "20270101",
 "noteFoot": "Sources: Pohang City via Newsis (Dec 27, 2026) and Kyongbuk Maeil (Dec 17, 2026); Korea Tourism Organization. Checked Dec 30, 2026.",
 "desc": "Dec 31, 2026\u2013Jan 1, 2027 \u00b7 Homigot, Pohang. Free New Year sunrise festival at Homigot Sunrise Square; first sunrise 7:33 am. Shuttle buses need booking.",
 "src": "12/30: 뉴시스 2026-12-27 NISX20261227_0003924866(포항시: 31일~1/1, 구룡포 임시주차장 구룡포리 1004·셔틀 30대 사전예약 12/29 14시~, 31일 14시~1/1 10시 3개 구간 통제)·경북매일 2026-12-17 article/20261217500472(일출 7:33, 주제 온기를 나누고 내일을 빚다)·KTO(12/31 14:00~1/1 9:00 무료). TourAPI 20261231~20270101 일치. " + T,
})
upd("1490063", {
 "note": "The 31st Yeosu Hyangiram Sunrise Festival takes place at Hyangiram Hermitage in Dolsan, Yeosu, from the evening of Dec 31, 2026 to New Year's morning, free to attend. It starts at 8 pm on Dec 31 with a stage show, an opening ceremony, wish-candle lighting and the bell-ringing countdown, followed by a New Year fireworks show at midnight. Sunrise on Jan 1 is at 7:36 am, with a performance after the sunrise viewing. Hands-on activities include wish lanterns, wish papers and a sunrise photo booth. About 1,600 parking spaces in 6 lots and 12 shuttle buses are provided; when the national park lot fills up, cars are sent to temporary lots (such as Bangjukpo Beach) and visitors take the shuttle.",
 "noteUntil": "20270101",
 "noteFoot": "Sources: Yeosu City via The Fact (Dec 23, 2026) and Newsis (Dec 22, 2026); Korea Tourism Organization. Checked Dec 30, 2026.",
 "desc": "Dec 31, 2026\u2013Jan 1, 2027 \u00b7 Hyangiram, Yeosu. Free New Year sunrise festival with a midnight fireworks show; sunrise at 7:36 am. Shuttle buses run.",
 "src": "12/30: 더팩트 2026-12-23 news.tf.co.kr/read/ogmeta/2404591(여수시: 제31회, 12/31 20시 어울마당·개막·소원촛불·제야의 종, 자정 불꽃쇼, 일출 7:36, 주차 6곳 1600면·셔틀 12대)·뉴시스 2026-12-22 NISX20261222_0003919021·KTO(20:00~10:00 무료). TourAPI 20261231~20270101 일치. " + T,
})
upd("3565768", {
 "note": "The 8th Suseong Light Art Festival lights up Suseongmot Lake in Daegu from Dec 24, 2026 to Jan 3, 2027 (11 days), 5\u201310 pm every day, free to attend with no booking needed. Its theme is \u201cEveryone\u2019s Light Garden\u201d: paper-lantern sculptures made by residents, media art by emerging artists and light artworks by professionals around the lake. The 400-drone show ran on the opening night (Dec 24) and Christmas night (Dec 25). Address: 112 Muhak-ro, Suseong-gu, Daegu.",
 "noteUntil": "20270103",
 "noteFoot": "Sources: Maeil Shinmun (Dec 23, 2026), News1 (Dec 24, 2026); Korea Tourism Organization. Checked Dec 30, 2026.",
 "desc": "Dec 24, 2026\u2013Jan 3, 2027 \u00b7 Suseongmot Lake, Daegu. Free night light-art festival, 5\u201310 pm daily: lantern sculptures, media art and light installations.",
 "src": "12/30: 매일신문 2026-12-23 imaeil.com/page/view/2026122310022649606(제8회, 12/24~1/3 11일, 수성못)·뉴스1 2026-12-24 news1.kr/local/daegu-gyeongbuk/6398564(드론 400대 개막)·KTO(17:00~22:00 무료, 현장 접수·예약 불가). TourAPI 20261224~20270103 일치. " + T,
})
# 한글 원제 오매칭(다른 행사) 숨김
for k in ("3110448", "4189656", "4191229"):
    upd(k, {"ko": None, "src": f.data.get(k, {}).get("src", "") + " / 12/30: 좌표만 매칭된 한글 원제가 다른 행사라 지도 복사 칸 숨김. " + T})
f.save()

c = F(CP)
D = "2026-12-30"
add = {
 "679008": {"title": "Daegwallyeong Snow Festival", "date": D, "result": "맞음 1/29~2/9 (제35회, 공식 사이트 게시본·여행 매체 2곳; 개막일 29/30일 표기 차이 있어 전화 확인 권고)", "src": "yugacrew.com·trvlogue.com 2026-12 (공식 사이트 인용)"},
 "685135": {"title": "Hwacheon Sancheoneo Ice Festival", "date": D, "result": "맞음 1/9~1/31 (화천군 발표, 쿠키·아주경제 12/22·12/27)", "src": "kukinews 20261222·ajunews 20261227"},
 "1490063": {"title": "Yeosu Hyangiram Sunrise Festival", "date": D, "result": "맞음 12/31~1/1 — note·desc 추가", "src": "더팩트 2026-12-23·뉴시스 2026-12-22"},
 "293277": {"title": "Homigot Sunrise Festival", "date": D, "result": "맞음 12/31~1/1 (제29회) — note·desc 추가", "src": "뉴시스 2026-12-27·경북매일 2026-12-17"},
 "3565768": {"title": "Suseong Light Art Festival", "date": D, "result": "맞음 12/24~1/3 (제8회) — note·desc 추가", "src": "매일신문 2026-12-23·뉴스1 2026-12-24"},
}
for k2, v2 in add.items(): c.setv(k2, v2)
c.save()
print("ok", n0, len(f.data), len(c.data))
