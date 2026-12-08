# 000 공차 시험 조각 — 먼저 한 개 뽑아 축·핀이 맞는 구멍 크기를 고른다(만들기 카드는 없음, 「시작하기 전에」에 나온다).
import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 0
NAME = "공차 시험 조각"
GUIDE = None   # 만들기 카드가 없다

PARTS = [
    dict(file="000-test-bar.stl", label="공차 시험 조각", count=1,
         make=lambda: CM.layers([(P.test_bar(), 0, T)]), probe=[(h[0], 0) for h in P.TEST_HOLES]),
]


def draw():
    f = Fig(560, 352)
    f.at(70, 150, 9.0)
    f.text(20, 32, "공차 시험 조각 — 먼저 한 개 뽑아 맞는 구멍을 고른다", "h", "start", px=True)
    f.text(f.xy(8, 0)[0], 66, "1~3: 십자 축 구멍(날개 길이×폭)", "s", px=True)
    f.text(f.xy(32, 0)[0], 66, "4~6: 둥근 핀 구멍(지름)", "s", px=True)
    f.printed(P.test_bar(), sw=1.4)
    for i, (x, k, lab, ln, w) in enumerate(P.TEST_HOLES):
        if k == "cross":
            f.path(P.cross_hole(x, 0, ln, w), "none", C["red"], 1.4)
        f.text(x, 6.6, lab, "s")
        f.text(x, -8.6, f"{i + 1}", "t")
    f.dimension(-5, -11.5, 45, -11.5, "전체 50 mm · 폭 10 mm · 두께 7.8 mm · 구멍 간격 8 mm", (0, 17))
    f.text(20, 305, "축이 손으로 밀어 꼭 끼면서 빠지지 않는 십자 구멍, 핀이 부드럽게 도는 둥근 구멍의 크기를 적어 둔다.", "s", "start", px=True)
    f.text(20, 322, "윗변의 작은 홈 쪽이 1번이다.", "s", "start", px=True)
    f.text(20, 340, "우리 교실 프린터에서는 1번(4.9×1.9)·6번(Ø5.1)이 맞았다 → 모든 STL 이 이 크기다.", "s", "start", px=True, color=C["red"])
    return [f.save("000-parts.svg", "공차 시험 조각 부품 그림")]


def check():
    tb = P.test_bar()
    outer = Polygon(tb.exterior)
    rows = []
    for x, k, lab, ln, wd in P.TEST_HOLES:
        h = P.cross_hole(x, 0, ln, wd) if k == "cross" else P.round_hole(x, 0, ln)
        v = outer.exterior.distance(h)
        rows.append((f"살 두께 {lab}", v >= 2.0, f"{v:.2f} mm"))
    x0, y0, x1, y1 = tb.bounds
    rows.append(("크기", True, f"{x1 - x0:.1f} × {y1 - y0:.1f} mm"))
    return rows
