# 507 출력만으로 만들기 — 무대(모든 번호가 함께 쓰는 공용 부품): 뒤판, 바닥판, 멈춤 고리, 시험 조각.
# 처음 한 번만 뽑는다. 모양은 사이트 3D 모델의 무대(src/mm507/kit/stand.ts)를 50 mm/단위로 옮긴 것.
import math

from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

import core as K

try:
    import stroke_font as SF
except Exception:  # 글자 모양 파일이 없으면 글자 없이 만든다
    SF = None

ENGRAVE = 0.6     # 글자 깊이


def _text(s, h, x, y, anchor="middle"):
    if SF is None:
        return Polygon()
    return SF.text_shape(s, h, x, y, anchor=anchor)


# ── 뒤판: 앞면을 위로 눕혀 뽑는다(평면 좌표 = 정면에서 본 x, y). 두께 방향이 출력 z ──
def panel_plan():
    x0, x1 = K.BOARD_X
    y0, y1 = K.BOARD_Y
    body = box(x0, y0, x1, y1)
    # 위 모서리만 둥글게(아래는 홈에 들어감)
    r = 6.0
    cut = unary_union([box(x0, y1 - r, x0 + r, y1), box(x1 - r, y1 - r, x1, y1)])
    round_ = unary_union([Point(x0 + r, y1 - r).buffer(r, 32), Point(x1 - r, y1 - r).buffer(r, 32)])
    body = body.difference(cut).union(round_.intersection(cut))
    holes = unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])
    return body.difference(holes)


def panel_labels():
    top = K.Y0 + K.PITCH * (K.ROWS - 1) + 7.5
    marks = [_text(c, 5.0, K.X0 + K.PITCH * i, top - 2.5) for i, c in enumerate(K.COLS)]
    marks += [_text(str(j + 1), 4.5, K.X0 - 6.5, K.Y0 + K.PITCH * j - 2.25, anchor="end") for j in range(K.ROWS)]
    return unary_union(marks)


def panel():
    t = K.BOARD_T
    body = K.prism(panel_plan(), 0, t)
    lab = panel_labels()
    if not lab.is_empty:
        body = body - K.prism(lab, t - ENGRAVE, t + 1)
    return body


# ── 바닥판: 평면 좌표 = 위에서 본 (x, z). z 가 뒤(−)·앞(+). 두께 방향이 출력 z(= 모델의 y) ──
BASE_Z = (-48.0, 48.0)
RIB_X = (-80.0, 80.0)
RIB_W = 6.0
RIB_H = 55.0              # 버팀 높이(바닥판 윗면에서)
SLOT_W = 6.2             # 바닥판 홈 폭(뒤판 6 mm) — 홈 시험 조각으로 고름. 2026-12-11 6.6 은 헐거웠음
SLOT_GAP = (SLOT_W - 6.0) / 2


def base_floor_holes():
    return [(K.X0 + K.PITCH * i, K.PITCH * r) for i in range(len(K.COLS)) for r in range(K.FLOOR_ROWS)]


def base():
    x0, x1 = K.BOARD_X[0] - 5, K.BOARD_X[1] + 5
    z0, z1 = BASE_Z
    t = K.BASE_T
    plate = box(x0, z0, x1, z1)
    plate = plate.difference(unary_union([K.fit_hole(x, z) for x, z in base_floor_holes()]))
    slot = box(K.BOARD_X[0] - SLOT_GAP, K.BOARD_BACK - SLOT_GAP, K.BOARD_X[1] + SLOT_GAP, K.BOARD_FRONT + SLOT_GAP)
    body = K.prism(plate, 0, t) - K.prism(slot, t - K.SLOT_D, t + 1)
    # 버팀: 뒤판 뒷면에 붙는 세모 벽 둘(뒤판이 뒤로 넘어가지 않게). 옆에서 본 세모를 x 방향으로 두께 RIB_W
    zb = K.BOARD_BACK - SLOT_GAP
    tri = Polygon([(zb, t), (z0 + 2, t), (zb, t + RIB_H)])        # (z, 높이)
    import manifold3d as mf
    cs = K.CM.cross_section(tri)
    for xr in RIB_X:
        rib = cs.extrude(RIB_W)                                      # (z, 높이, x)
        rib = rib.transform([[0, 0, 1, xr - RIB_W / 2], [1, 0, 0, 0], [0, 1, 0, 0]])   # → (x, z, 높이)
        body = body + rib
    # 글자: 바닥 구멍 줄 번호(앞쪽 가장자리)
    lab = unary_union([_text(f"{r + 1}", 4.0, x0 + 6, K.PITCH * r - 2.0) for r in range(K.FLOOR_ROWS)])
    if not lab.is_empty:
        body = body - K.prism(lab, t - ENGRAVE, t + 1)
    return body


# ── 멈춤 고리 ──
def ring(t):
    g = Point(0, 0).buffer(K.RING_OD / 2, 64).difference(Point(0, 0).buffer(K.RING_D / 2, 64))
    return K.prism(g, 0, t)


# ── 시험 조각: 위 줄 = 꼬치가 꼭 끼는 구멍 1~3(Ø4.9·5.1·5.3), 아래 줄 = 꼬치 둘레를 도는 구멍 4~6(Ø5.5·5.7·5.9) ──
TEST_FIT = tuple(round(K.FIT_D + d, 3) for d in (-0.05, 0.0, 0.05))
TEST_TURN = tuple(round(K.TURN_D + d, 3) for d in (-0.1, 0.0, 0.1))
TEST_T = 8.0


def test_piece():
    w, h = 64.0, 34.0
    body = box(0, 0, w, h)
    xs = (14.0, 32.0, 50.0)
    holes = [Point(x, 24.0).buffer(d / 2, 64) for x, d in zip(xs, TEST_FIT)]
    holes += [Point(x, 10.0).buffer(d / 2, 64) for x, d in zip(xs, TEST_TURN)]
    m = K.prism(body.difference(unary_union(holes)), 0, TEST_T)
    lab = unary_union([_text(str(k + 1), 4.0, xs[k % 3] - 7.5, (24.0 if k < 3 else 10.0) - 2.0) for k in range(6)])
    if not lab.is_empty:
        m = m - K.prism(lab, TEST_T - ENGRAVE, TEST_T + 1)
    return m


# ── 홈 시험 조각: 뒤판 아래 끝을 끼워 바닥판 홈 폭 고르기(1~3) ──
TEST_SLOT = (6.1, 6.2, 6.3)


def slot_test():
    w, d, t = 96.0, 22.0, K.BASE_T
    xs = (16.0, 48.0, 80.0)
    slots = [box(x - 11.0, 13.0 - s / 2, x + 11.0, 13.0 + s / 2) for x, s in zip(xs, TEST_SLOT)]
    m = K.prism(box(0, 0, w, d), 0, t) - K.prism(unary_union(slots), t - K.SLOT_D, t + 1)
    lab = unary_union([_text(str(k + 1), 4.0, x - 1.5, 2.0) for k, x in enumerate(xs)])
    if not lab.is_empty:
        m = m - K.prism(lab, t - ENGRAVE, t + 1)
    return m


# 무대 부품 목록: (파일, 이름, 개수, 만드는 함수, 설명)
STAGE_PARTS = [
    ("000-test.stl", "시험 조각(구멍 크기 고르기)", 1, test_piece, "꼬치가 꼭 끼는 구멍 1~3, 꼬치 둘레를 도는 구멍 4~6"),
    ("000-slot-test.stl", "홈 시험 조각(바닥판 홈 폭 고르기)", 1, slot_test, f"홈 1~3번(폭 {TEST_SLOT[0]}·{TEST_SLOT[1]}·{TEST_SLOT[2]} mm)에 뒤판 아래 끝을 끼워 봐요"),
    ("000-panel.stl", "뒤판(구멍 315개)", 1, panel, "230×170×6 mm, 앞면을 위로 눕혀 뽑아요"),
    ("000-base.stl", "바닥판(버팀 2개 붙음)", 1, base, "240×96 mm, 버팀이 위로 서게 뽑아요"),
    ("000-ring2.stl", "멈춤 고리(얇은 것, 2 mm)", 20, lambda: ring(2.0), "꼬치에 밀어 넣어 부품이 빠지지 않게 해요"),
    ("000-ring4.stl", "멈춤 고리(두꺼운 것, 4 mm)", 10, lambda: ring(4.0), "부품 사이 간격을 띄울 때 써요"),
]


def check():
    rows = []
    pp = panel_plan()
    xs = [x for x, _ in K.all_holes()]
    rows.append(K.row("뒤판 구멍 수", len(K.all_holes()) == 315, f"{len(K.all_holes())}개"))
    gap_edge = min(min(xs) - K.BOARD_X[0], K.BOARD_X[1] - max(xs)) - K.FIT_D / 2
    rows.append(K.row("뒤판 가장자리 살", gap_edge >= K.MIN_WALL, f"{gap_edge:.1f} mm"))
    rows.append(K.row("구멍 사이 살", K.PITCH - K.FIT_D >= K.MIN_WALL, f"{K.PITCH - K.FIT_D:.1f} mm"))
    w = K.BOARD_X[1] - K.BOARD_X[0]
    hgt = K.BOARD_Y[1] - K.BOARD_Y[0]
    rows.append(K.row("뒤판이 출력판 안", max(w, hgt) <= K.BED - 6, f"{w:.0f}×{hgt:.0f} mm"))
    rows.append(K.row("고리 살 두께", (K.RING_OD - K.RING_D) / 2 >= K.MIN_WALL, f"{(K.RING_OD - K.RING_D) / 2:.2f} mm"))
    rows.append(K.row("글자 모양", SF is not None, "stroke_font 있음" if SF else "글자 없이 만듦"))
    return rows


# ═════════════════ 무대 그림 ═════════════════
def draw():
    """000-stage.svg(정면·옆모습), 000-test.svg(시험 조각)"""
    out = []
    f = K.Fig(1180, 620)
    f.text(20, 30, "무대 한 벌: 뒤판 + 바닥판(버팀 2개 붙음)", "h", anchor="start", px=True)
    # 정면도(왼쪽)
    f.at(330, 530, 2.55)
    zb = BASE_Z
    f.path(box(K.BOARD_X[0] - 5, 0, K.BOARD_X[1] + 5, K.BASE_T), "#d9b98a", "#9a7b4f", 1.2)
    f.board(labels=True)
    f.text(0, -30, "정면에서 본 모습 — 구멍 이름은 가로 글자 + 세로 숫자(예: F8)", "s")
    fx, fy = K.hole("F8")
    f.path(Point(fx, fy).buffer(4.2, 32), "none", K.D.C["blue"], 2.0)
    f.label(fx, fy, fx + 30, fy + 28, "F8", "start", "hn")
    f.dimension(K.BOARD_X[0], -8, K.BOARD_X[1], -8, "230 mm", off=(0, -6))
    # 옆모습(오른쪽): 가로 = z(앞 +), 세로 = 높이
    f.at(930, 530, 2.55)
    f.path(box(zb[0], 0, zb[1], K.BASE_T), "#d9b98a", "#9a7b4f", 1.2)
    f.path(box(K.BOARD_BACK, K.BOARD_Y[0], K.BOARD_FRONT, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.2)
    rib = Polygon([(K.BOARD_BACK - SLOT_GAP, K.BASE_T), (zb[0] + 2, K.BASE_T), (K.BOARD_BACK - SLOT_GAP, K.BASE_T + RIB_H)])
    f.path(rib, "#cfae7c", "#9a7b4f", 1.2)
    f.label(K.BOARD_FRONT, 120, 40, 140, "뒤판(홈에 끼움)", "start", "s")
    f.label(-35, 25, -80, 90, "버팀(바닥판에 붙어 있음)", "end", "s")
    f.label(20, K.BASE_T / 2, 40, -12, "바닥판 앞쪽 구멍(바닥 1~5줄)", "start", "s")
    f.text(0, -30, "옆에서 본 모습", "s")
    f.dimension(zb[0], K.BOARD_Y[1] + 8, zb[1], K.BOARD_Y[1] + 8, "96 mm", off=(0, -8))
    out.append(f.save("000-stage.svg", "무대 한 벌: 뒤판과 바닥판"))

    g = K.Fig(760, 330)
    g.text(20, 30, "시험 조각: 꼬치를 꽂아 맞는 구멍 고르기", "h", anchor="start", px=True)
    g.at(60, 280, 6.0)
    xs = (14.0, 32.0, 50.0)
    body = box(0, 0, 64, 34).difference(unary_union([Point(x, 24).buffer(d / 2, 48) for x, d in zip(xs, TEST_FIT)]
                                                     + [Point(x, 10).buffer(d / 2, 48) for x, d in zip(xs, TEST_TURN)]))
    g.printed(body)
    for k, (x, d) in enumerate(zip(xs, TEST_FIT)):
        g.text(x, 24 + 5.2, f"{k + 1}번 Ø{d}", "s")
    for k, (x, d) in enumerate(zip(xs, TEST_TURN)):
        g.text(x, 10 - 6.8, f"{k + 4}번 Ø{d}", "s")
    g.text(70, 26, "1~3번: 꼬치가 꼭 끼어 돌지 않는 구멍", "t", anchor="start")
    g.text(70, 20, "→ 뒤판·멈춤 고리에 써요", "s", anchor="start")
    g.text(70, 12, "4~6번: 꼬치 둘레를 부드럽게 도는 구멍", "t", anchor="start")
    g.text(70, 6, "→ 도는 부품에 써요", "s", anchor="start")
    out.append(g.save("000-test.svg", "시험 조각"))
    return out
