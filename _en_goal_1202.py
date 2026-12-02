# 12/2: 목표 지표를 «90일 누적»에서 «최근 4주 주평균 클릭»(pace4w)으로 바꿀 수 있게 _en_agenda.py 패치 + en_goals.json 재설정
import io, json
P = r"C:\dev\chukjemoa\_en_agenda.py"
s = io.open(P, encoding="utf-8").read()
old1 = '''if c90 >= g["target"]:
    old = g["target"]; t = max(ceil50(old * 1.5), ceil50(proj * 1.2))'''
new1 = '''PACE_MODE = g.get("metric") == "pace4w"   # 12/2: 90일 누적이 급감으로 창에서 기계적으로 빠지는 동안은 «최근 4주 주평균»을 목표로 쓴다
if PACE_MODE and pace >= g["target"]:
    old = g["target"]; t = int(math.ceil(max(old * 1.5, pace * 1.2)))
    g.update({"target": t, "set_on": str(TODAY), "basis": f"주평균 {old} 달성(4주 {pace:.1f}) → max(×1.5, ×1.2)"})
    GOALS["history"].append({"date": str(TODAY), "event": "자동 상향(pace4w)", "from": old, "target": t, "c90": c90, "pace4w": round(pace, 1)})
    alerts.append(f"🎯 주평균 목표 달성 → 자동 상향 {old} → {t}")
if not PACE_MODE and c90 >= g["target"]:
    old = g["target"]; t = max(ceil50(old * 1.5), ceil50(proj * 1.2))'''
old2 = 'need_week = g["target"] * 7 / 90.0          # 기한에 90일 누적이 목표가 되려면 필요한 주평균'
new2 = 'need_week = g["target"] if PACE_MODE else g["target"] * 7 / 90.0          # 기한에 90일 누적이 목표가 되려면 필요한 주평균'
old3 = '''P(f"\\n90일 누적 클릭 **{c90:.0f}** / 목표 **{g['target']}** ({g['deadline']}까지, {g['set_on']} 설정)'''
new3 = '''P(f"\\n목표: 최근 4주 주평균 클릭 **{g['target']}** ({g['deadline']}까지, {g['set_on']} 설정) · 90일 누적 {c90:.0f}" if PACE_MODE else f"\\n90일 누적 클릭 **{c90:.0f}** / 목표 **{g['target']}** ({g['deadline']}까지, {g['set_on']} 설정)")
P(f"'''
for a, b in [(old1, new1), (old2, new2), (old3, new3)]:
    assert s.count(a) == 1, a[:60]
    s = s.replace(a, b)
io.open(P, "w", encoding="utf-8", newline="").write(s)

G = r"C:\dev\chukjemoa\data\en_goals.json"
d = json.load(io.open(G, encoding="utf-8"))
basis = ("12/2 재설정(12/1 회복안 판정 뒤): 사이트 전체 구글 노출 미회복 — 일 노출 11/15~30 35~97(10/22 이전 약 2,400), "
         "/en/ 하루 0~9·클릭 0, 최근 4주 클릭 0·0·0·0. 90일 누적(119)은 9월 말~10월 초 클릭이 창에서 빠지며 12/31엔 약 20대로 «기계적으로» 내려가 "
         "목표 판단에 쓸모가 없다 → 지표를 «최근 4주 주평균 클릭»으로 바꾸고, 급감 전 주 10~54의 약 1/5인 주 3을 겨울 축제(서울빛초롱·화천산천어) 시즌 끝 2027-01-31까지로 둔다. "
         "달성하면 ×1.5 자동 상향, 90일 누적이 다시 의미 있어지면(4주 평균 15↑) 90일 지표로 되돌린다.")
d["clicks90"] = {"metric": "pace4w", "target": 3, "deadline": "2027-01-31", "set_on": "2026-12-02", "basis": basis}
d["history"].append({"date": "2026-12-02", "event": "재설정(지표 변경 90일 누적 → 4주 주평균)", "target": 3, "metric": "pace4w", "c90": 119, "pace4w": 0.0, "basis": basis})
io.open(G, "w", encoding="utf-8", newline="").write(json.dumps(d, ensure_ascii=False, indent=1))
print("ok")
