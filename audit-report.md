# 축제모아 정밀 점검 — 2027-01-02
`node audit.js` 자동 생성. 숫자는 전부 실측입니다.

## 1. 데이터 위생
| 항목 | 건수 |
|---|---|
| 시도 오분류 (주소와 라벨이 다름) | 0 |
| 「전남광주통합특별시」 표기 잔존 | 0 |
| 국내 범위 밖 좌표 | 0 |
| 문자열 "null"/"undefined" | 0 |
| 종료일 < 시작일 | 0 |
| 짧은 필드에 HTML 태그 | 0 |

✅ 데이터 위생 이상 없음 (build 가 매번 `fix-data.js` 로 고칩니다)

## 2. 데이터 갱신 상태
🟠 21일 넘게 갱신 안 된 파일 59개
- busan_places.json — 41일
- cafes_ko.json — 41일
- jp_holidays.json — 41일
- markets_api.json — 41일
- markets_en.json — 41일
- mountains_en.json — 41일
- mountains_ja.json — 41일
- mountains_ko.json — 41일
- mountains_tw.json — 41일
- mountains_zh.json — 41일
- naver-kwcache.json — 41일
- naver-queue.json — 41일
- places_en.json — 41일
- places_es.json — 41일
- places_tw.json — 41일
- places_zh.json — 41일
- restaurants_en.json — 41일
- restaurants_ja.json — 41일
- restaurants_ko.json — 41일
- restaurants_tw.json — 41일
- restaurants_zh.json — 41일
- spots_en.json — 41일
- spots_es.json — 41일
- spots_ja.json — 41일
- spots_ko.json — 41일
- spots_tw.json — 41일
- spots_zh.json — 41일
- stays_en.json — 41일
- stays_ja.json — 41일
- stays_ko.json — 41일
- stays_tw.json — 41일
- stays_zh.json — 41일
- train_time.json — 41일
- _places_ja.bak.json — 41일
- climate_normals_ja.json — 40일
- coupang_map.json — 40일
- festival_ov_override.json — 40일
- fest_intro_manual.json — 40일
- field_notes.json — 40일
- frozen_notice.json — 40일
- index_age_history.json — 40일
- intl_evidence.json — 40일
- jangteo_gate.json — 40일
- jeju_hub.json — 40일
- prune_noindex.json — 40일
- sea_exp.json — 40일
- sigungu_slug.json — 40일
- tide_stations.json — 40일
- visitjeju.json — 40일
- jangteo_exceptions.json — 32일
- winter_mountains.json — 29일
- winter_mountains_ov.json — 29일
- jangteo_season.json — 25일
- markets_es.json — 25일
- markets_ja.json — 25일
- train_station_geo.json — 25일
- markets_zh.json — 24일
- seoul_events.json — 23일
- fame.json — 21일

## 3. 시·도 커버리지 (0인 곳 = 「전국」과 어긋남)
| 데이터 | 건수 | 비어 있는 시·도 |
|---|---|---|
| 오일장 | 119 | **서울, 광주, 세종** |
| 온천 | 94 | **광주, 세종** |
| 봄꽃 | 211 | 없음 |
| 계곡 | 285 | **광주, 대전, 세종** |
| 단풍 | 567 | **세종** |
| 명산 | 271 | **대구, 광주, 대전, 세종** |
| 카페 | 1756 | 없음 |
| 반려 | 1376 | 없음 |
| 무장애 | 15166 | 없음 |
| 축제 | 891 | 없음 |

## 4. 설명(개요) 채움률 — 낮으면 페이지가 이름 나열이 된다
| 데이터 | 건수 | 개요 있음 | 전화번호 있음 |
|---|---|---|---|
| 온천 | 94 | 100% | 100% |
| 봄꽃 | 211 | 100% | 98% |
| 계곡 | 285 | 100% | 99% |
| 단풍 | 567 | 100% | 99% |
| 명산 | 271 | 100% | 0% |
| 카페 | 1756 | 100% | 0% |
| 반려 | 1376 | 70% | 0% |
| 무장애 | 15166 | **필드 없음** | 0% |
| 오일장 | 119 | 100% | 99% |

## 4-B. 채움률 변화 (지난 점검 대비)
| 데이터 | 필드 | 지난번 | 이번 | 변화 |
|---|---|---|---|---|
| — | — | — | — | ✅ 떨어진 항목 없음 |

## 5. 축제 재고 — 앞으로 몇 개가 남나
| 시점 | 아직 안 끝난 축제 상세 |
|---|---|
| 오늘 | 23 / 753 |
| +30일 (2027-02-01) | 12 / 753 |
| +60일 (2027-03-03) | 5 / 753 |
| +90일 (2027-04-02) | 3 / 753 |
| +120일 (2027-05-02) | 2 / 753 |
| +150일 (2027-06-01) | 1 / 753 |

## 5-B. Override 재확인 후보 (개요 보강분 신선도)
개요를 사람이 직접 써 넣은(override) 127건 중, 아직 안 열렸고 개막이 임박한 것과 끝난 지 얼마 안 된 것을 뽑았습니다. 전자는 취소·연기·변경 위험, 후자는 「정말 열렸는지」 확인이 목적입니다.

(override 7건은 상세 페이지가 없어 제외했습니다 — API 목록에서 빠진 축제라 렌더되는 곳이 없습니다.)

**① 임박 재확인 후보 (D-14 이내, 아직 미개최) — 0건**
없음

**② 지난 축제 표본 점검 후보 (종료 14일 이내) — 0건 중 최대 5건 표본**
없음

**출처 시점 태그 현황** — pre(사전공지) 3 · post(사후보도) 0 · unknown(미태그) 117
(override 항목에 `sourceTiming: "pre"|"post"` 를 남기면 위 ①·② 판정 없이도 「사전공지만 있고 아직 사후 확인이 없는 것」을 바로 걸러낼 수 있습니다. 지금은 날짜 기준으로만 판정합니다.)

## 6. 빌드 산출물 점검 (1959페이지)
_고아는 홈에서 BFS로 잰다. 「끝나서 링크를 뗀」 지난달 달력·종료 축제 732장은 정상이라 제외했다._
| 항목 | 건수 |
|---|---|
| 끊긴 내부 링크 | **2** |
| 홈에서 도달 불가(고아) | 0 |
| 렌더 사고 | 0 |
| 사이트맵 유령 URL | 0 |
| canonical 누락 | 0 |
| 인라인 JS 문법오류 | 0 |
| 개발용 주석 유출 | 0 |

🔴 끊긴 내부 링크 2건
- /blog/chukjemoa-weekly-vol9/ → /festival/pocheonpetseuta/
- /ja/grandsale/ → /ja/closed/new-year/

## 7. 색인 대상 본문 두께 · 판박이 정도
| 섹션 | 개수 | 최소 | 중앙 | 최대 | 2,000자 미만 | 평균 유사도 |
|---|---|---|---|---|---|---|
| 걷기길 | 37 | 2584 | 7907 | 48584 | 0 | 0.042 |
| 블로그 | 80 | 2627 | 5607 | 7477 | 0 | 0.044 |
| 오일장 시도 | 123 | 2763 | 4095 | 20112 | 0 | 0.132 |
| 외국어 | 185 | 1195 | 6421 | 40811 | **6** | 0.060 |
| 월별 | 12 | 4425 | 6548 | 9869 | 0 | 0.101 |
| 축제상세 | 25 | 3994 | 5397 | 6170 | 0 | 0.145 |
| 코스 | 12 | 3012 | 4137 | 5597 | 0 | 0.190 |
| 허브·기타 | 205 | 735 | 8566 | 73157 | **5** | 0.007 |

🟠 본문 2,000자 미만 색인 페이지 9개 (의도적 예외 2개 제외)
- 735자  /contact/  ← 의도적(법적·안내 페이지는 늘리지 않는다)
- 1195자  /zh/chuseok/
- 1197자  /tw/chuseok/
- 1267자  /privacy/  ← 의도적(법적·안내 페이지는 늘리지 않는다)
- 1458자  /tw/search/
- 1474자  /ja/chuseok/
- 1599자  /winter/sunrise/
- 1872자  /holiday/
- 1912자  /tw/calendar/2027-01/
- 1918자  /zh/calendar/2027-01/
- 1924자  /busan/performance/

## 8. 「N곳」이라 말하는데 실제로 보여주는 항목 수
| 페이지 | 본문 | 항목(h2/h3) | 항목당 글자 |
|---|---|---|---|
| /onsen/ | 14924자 | 65 | 230자 |
| /flower/ | 14377자 | 60 | 240자 |
| /pet/ | 11629자 | 60 | 194자 |
| /accessible/ | 9394자 | 60 | 157자 |
| /valley/ | 14305자 | 60 | 238자 |
| /maple/ | 14415자 | 60 | 240자 |
| /mountains/ | 50482자 | 272 | 186자 |
| /cafe/ | 48932자 | 241 | 203자 |
| /jangteo/ | 52010자 | 27 | 1926자 |

---
## 요약
- 🔴 즉시 고칠 것: **1건**
  - 끊긴 내부 링크 2건
- 🟠 보강할 것: **7건**
  - 21일 넘게 갱신 안 된 파일 59개
  - 오일장 — 빈 시도 3개(서울,광주,세종)
  - 계곡 — 빈 시도 3개(광주,대전,세종)
  - 명산 — 빈 시도 4개(대구,광주,대전,세종)
  - 무장애 개요 필드 자체 없음
  - 30일 뒤 축제 재고 12건 (임계 40 미만)
  - 본문 2,000자 미만 색인 페이지 9개 (의도적 예외 2개 제외)