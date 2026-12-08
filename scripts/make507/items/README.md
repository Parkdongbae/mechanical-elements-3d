# 507 직접 만들기 — 번호별 파일 규칙

번호 하나 = 파일 하나: `scripts/make507/items/nNNN.py` (예: `n097.py`).
파일을 넣기만 하면 `build.py`·`check.py`·`build_data.py` 가 저절로 찾아 돌린다. **공통 파일은 고치지 않는다.**

## 돌리는 법

```
python scripts/make507/build.py 097        # 097 번만 STL·그림 (몇 초). 번호 여러 개도 됨: 097 117
python scripts/make507/check.py 097        # 097 번 계산 검사
python scripts/make507/build.py            # 모든 번호 + 공용 부품 901~908 (몇 분)
python scripts/make507/check.py            # 모두 검사
python scripts/make507/build_data.py       # 페이지 자료(data.json) 다시 만들기 — 번호를 더하면 꼭 돌린다
```

## 핵심 다섯 줄

1. `NO`(번호 숫자), `NAME`(이름), `PARTS`(뽑을 부품 목록), `GUIDE`(매뉴얼 글), `draw()`(그림), `check()`(검사) 여섯 가지를 둔다.
2. `PARTS` 한 줄 = STL 파일 하나: `dict(file="097-이름.stl", label="학생이 볼 이름", count=1, make=함수, probe=None)`. `make` 는 manifold3d 입체를 돌려준다(보통 `common.layers([(평면 모양, z0, z1), ...])`). 바닥이 z=0, 눕혀서 지지대 없이 뽑히는 자세.
3. `draw()` 는 `draw.py` 의 도구로 `NNN-parts.svg`(부품과 치수)·`NNN-assembly.svg`(레고에 꽂은 모습, 구멍 번호까지)를 그리고 파일 이름 목록을 돌려준다.
4. `check()` 는 `[(검사 이름, 통과 True/False, "숫자 글"), ...]` 을 돌려준다. 겹침·틈·살 두께(2 mm 이상)·움직임이 설계표 원리와 맞는지를 계산으로 본다.
5. `GUIDE["lego"]` 의 레고 부품은 `lego_colors.py` 의 **키**로 적는다 → 색 이름·사진·그림이 저절로 붙는다. 상자에 없는 것은 쓰지 않는다(살 것은 `GUIDE["buy"]`).

## GUIDE 칸

| 칸 | 내용 |
|---|---|
| `principle` | 원리 한두 줄(학생 말투 「~해요」) |
| `lego` | `[(키, 개수, "메모"), ...]` 메모는 없어도 됨. 예: `("beam9", 1, "뒤 받침")` |
| `buy` | (있으면) `[("끈", "30 cm"), ...]` — 끈·추·스프링·레고 체인만 |
| `steps` | 조립 순서 3~5줄. 구멍 번호까지 적는다 |
| `ask` | 돌려 보고 생각할 물음 2개 |
| `note` | 뽑을 때 주의 |
| `common` | 쓰는 공용 부품 번호 `["903"]` |
| `simplify` | 책 그림과 다르게 만든 곳(어쩔 수 없이 줄인 것) — 숨기지 않고 적는다 |

`GUIDE = None` 이면 만들기 카드를 만들지 않는다(예: `n000.py` 공차 시험 조각).

## 규칙(치수)

- 구멍: 십자 4.9×1.9, 둥근 5.1 (`parts.py` 의 `cross_hole()`, `round_hole()` 을 그대로 쓴다).
- 구멍 간격 8 mm, 두께 7.8 mm(한 층), 살 두께 2 mm 이상.
- 레고 쪽은 `lego_colors.py` 에 있는 상자 부품만. 고무줄(`band_yellow`·`band_red`·`band_white`)은 써도 된다.
- 원리가 다르게 보이는 단순화는 하지 않는다. 줄인 것은 `simplify` 에 적는다.

## 그림 도구(`draw.py`)

- `Fig(가로, 세로)` → `f.at(원점 x, y, 배율)` 뒤 mm 좌표로 그린다(위가 +y).
- 레고: `beam(n, x, y, 각)`, `frame(nx, ny, x, y)`, `f.lego(모양, 키)`, `f.axle(x, y, 각, key=)`, `f.pin(x, y, 키)`, `hole_numbers()`, `hole_tag()`.
- 출력 부품: `f.printed(모양)`(주황 빗금). 이름표 `f.label()`, 치수 `f.dimension()`, 돌림 화살표 `f.arc_arrow()`, 글 `notes()`.
- 준비물 칸: `f.table(x, y, [("lego", 키, "2개"), ("print", "이름", "1개", 평면 모양), ("buy", "끈", "")])` — 레고 부품은 상자 사진(`public/mm507/make/lego/키.png`, 없으면 그린 그림), 옆에 ×개수, 아래 이름(색). 축은 길이 숫자를 크게.
- 계산: `follower_angle()`(캠에 얹힌 지레 각), `push_until_clear()`, `min_wall()`, `thin_area()`, `polar_poly()`, `smooth()`.
- 여러 번호가 함께 쓰는 그림 틀은 `items/_shared.py` 에 둔다(번호 파일끼리 서로 불러 쓰지 않는다).

## 다 만들었으면

1. `build.py NNN` → STL 이 `watertight=True`, `문제 없음`.
2. `check.py NNN` → 모두 `통과`.
3. `build_data.py` → 페이지에 카드가 생긴다. 그림 SVG 를 브라우저로 열어 글자 겹침·잘림을 고친다.
