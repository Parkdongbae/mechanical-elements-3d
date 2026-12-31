# 422 진동 피스톤 기관 — 출력만으로 만들기
# 부채꼴 실린더 A(뒤에 대는 본에 새긴 금) 앞에서 판 피스톤 B 가 아래의 축 C 둘레로 좌우로 흔들려요.
# B 는 축 아래의 넓은 팔과 한 몸이고, 팔의 긴 홈에 크랭크 핀이 들어 있어 크랭크를 돌리면 B 가 흔들려요. 증기와 밸브는 뺐음.
# 원본의 연결 막대 대신 홈을 쓴 까닭: 크랭크를 손으로 돌리면 흔들이 팔과 연결 막대 사이 구석에 손가락이 120 뉴턴 넘게 끼었음(피스톤 팔·둥근 판 여러 가지로 셈).
# 원본: src/mm507/models/m422.ts, 설계표 docs/mm507-sheets/422.md.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 모든 자세는 크랭크 각 phi(도, 반시계가 +) 하나로 정해짐.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import stroke_font as SF  # noqa: E402

NO = 422
NAME = "진동 피스톤 기관"
MODEL = "m422"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_C, H_F = "H10", "H5"                                  # 흔들이 축 C, 크랭크 축
H_PEG = ["A1", "B1", "C1", "N1", "O1", "P1", "A10", "P10", "A15", "B15", "O15", "P15"]          # 본을 붙드는 꼬치
C0, F0 = K.hole(H_C), K.hole(H_F)                       # (-30, 110), (-30, 60)
DIST = C0[1] - F0[1]                                    # 두 축 사이 50
CR = 14.0                                               # 크랭크 반지름

# ═════════════════ 앞뒤 ═════════════════
PAN_T, BOSS_Z = 2.0, 9.0                                # 본 두께, 꼬치 자리 높이
Z0 = PAN_T + 0.4                                        # 흔들이 2.4
Z1 = Z0 + 11.0                                          # 흔들이 앞면 13.4
ZD0, ZD1 = Z1 + 0.4, Z1 + 12.0                          # 크랭크 13.8 ~ 25.4
ZCR = (Z1 + 0.2, Z1 + 2.2)                              # 축 C 고리
ZFR = (17.0, 19.0)                                      # 크랭크 축 고리(크랭크 앞면의 오목한 곳 속)
SK_C, SK_F, SK_P, SK_PEG = 25, 25, 15, 15
Z_C = (-K.BOARD_T, -K.BOARD_T + SK_C)                   # -6 ~ 19
Z_F = (-K.BOARD_T, -K.BOARD_T + SK_F)                   # -6 ~ 19
Z_PP = (9.4, 9.4 + SK_P)                                # 크랭크 핀 9.4 ~ 24.4
Z_PEG = (-K.BOARD_T, -K.BOARD_T + SK_PEG)               # -6 ~ 9

# ═════════════════ 모양 ═════════════════
VANE_R, VANE_HW, HUB_R = 53.0, 9.0, 13.0                # 피스톤 끝 반지름, 반폭, 허브
NECK_HW, PAD_R = 12.0, 31.0                             # 축 아래 목 반폭, 넓은 팔(홈이 다니는 자리 둘레)
BAR_HW, BAR_END, RECESS_D = 8.0, 14.0, 11.0             # 크랭크 반폭, 양 끝 둥근 곳의 가운데, 고리 자리
HAND_R = 20.0                                           # 크랭크를 잡고 미는 반지름
WIN_D = K.SKEWER_D + 1.2                                # 크랭크 축이 지나는 굽은 창의 폭
PANEL = (-107.0, K.BASE_TOP, 57.0, 173.0)
GROOVE = 0.8


# ═════════════════ 움직임(닫힌 식) ═════════════════
def state(phi):
    """크랭크 각 → 크랭크 핀 P, 흔들이 각 psi(도), 축 C 에서 핀까지"""
    P = (F0[0] + CR * math.cos(phi * DEG), F0[1] + CR * math.sin(phi * DEG))
    dx, dy = P[0] - C0[0], P[1] - C0[1]
    return dict(P=P, psi=math.atan2(dx, -dy) / DEG, r=math.hypot(dx, dy), phi=phi)


PSI_MAX = math.asin(CR / DIST) / DEG
POSES = [float(v) for v in np.arange(0, 360, 15)] + [float(PSI_MAX), float(180 - PSI_MAX)]
ASM = 270.0


# ═════════════════ 평면 윤곽 ═════════════════
def disc(c, r, n=64):
    return Point(*c).buffer(r, n // 4)


def mv(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


@lru_cache(None)
def vane_outline():
    """흔들이(축 C 가 원점, psi = 0 이면 피스톤은 곧게 위, 넓은 팔은 곧게 아래)"""
    vane = unary_union([box(-VANE_HW, 0, VANE_HW, VANE_R - 4.0), box(-VANE_HW + 4.0, 0, VANE_HW - 4.0, VANE_R), disc((-VANE_HW + 4.0, VANE_R - 4.0), 4.0), disc((VANE_HW - 4.0, VANE_R - 4.0), 4.0)])
    arc = LineString([(DIST * math.sin(t * DEG), -DIST * math.cos(t * DEG)) for t in np.linspace(-PSI_MAX, PSI_MAX, 25)])
    return unary_union([vane, disc((0, 0), HUB_R), box(-NECK_HW, -DIST, NECK_HW, 0), arc.buffer(PAD_R, 64)])


def slot_plan():
    """크랭크 핀이 미끄러지는 긴 홈(팔의 가운데 줄)"""
    return LineString([(0, -DIST - CR - 0.3), (0, -DIST + CR + 0.3)]).buffer(K.TURN_D / 2, 32)


def window_plan():
    """고정된 크랭크 축이 지나는 굽은 창(팔이 흔들려도 축에 안 닿음)"""
    a = PSI_MAX + 0.8
    return LineString([(DIST * math.sin(t * DEG), -DIST * math.cos(t * DEG)) for t in np.linspace(-a, a, 25)]).buffer(WIN_D / 2, 32)


@lru_cache(None)
def vane_plan():
    return vane_outline().difference(unary_union([K.turn_hole(0, 0), slot_plan(), window_plan()]))


def bar_outline():
    return LineString([(-BAR_END, 0), (BAR_END, 0)]).buffer(BAR_HW, 32)


def bar_plan():
    return bar_outline().difference(unary_union([K.turn_hole(0, 0), K.fit_hole(CR, 0)]))


def peg_xy():
    return [K.hole(h) for h in H_PEG]


@lru_cache(None)
def panel_outline():
    return box(*PANEL).buffer(-4.0).buffer(4.0, 8)


def panel_plan():
    return panel_outline().difference(unary_union([K.fit_hole(*c) for c in [C0, F0, *peg_xy()]]))


def wall_lines():
    """실린더 A 의 벽(새긴 금): 안벽과 바깥벽 두 줄. 축 C 둘레의 부채꼴"""
    half = PSI_MAX
    out = []
    for off, r in ((VANE_HW + 2.2, VANE_R + 2.2), (VANE_HW + 7.0, VANE_R + 6.8)):
        side = []
        for sg in (-1, 1):                              # -1 왼쪽, +1 오른쪽
            a = (90 - sg * half) * DEG
            u = (math.cos(a), math.sin(a))
            n = (sg * u[1], -sg * u[0])                 # 부채꼴 바깥쪽
            L = math.sqrt(r * r - off * off)
            p0 = (C0[0] + 16.0 * u[0] + off * n[0], C0[1] + 20.0 * u[1] + off * n[1])
            p1 = (C0[0] + L * u[0] + off * n[0], C0[1] + L * u[1] + off * n[1])
            side.append((p0, p1))
        al, ar = (math.atan2(side[k][1][1] - C0[1], side[k][1][0] - C0[0]) for k in (0, 1))
        arc = [(C0[0] + r * math.cos(t), C0[1] + r * math.sin(t)) for t in np.linspace(al, ar, 24)]
        out.append(LineString([side[0][0], *arc, side[1][0]]))
    return out


@lru_cache(None)
def engraving():
    g = unary_union([ln.buffer(0.8, 8) for ln in wall_lines()])
    marks = [SF.text_shape("A", 9.0, C0[0] - 36.0, C0[1] + 36.0, anchor="middle", stroke=1.5),
             SF.text_shape("C", 9.0, C0[0] - 24.0, C0[1] + 2.0, anchor="middle", stroke=1.5)]
    return unary_union([g, *marks]).intersection(panel_outline().buffer(-1.0))


def boss_disc(c):
    return disc(c, 6.0, 48)


# ═════════════════ 입체 ═════════════════
def cyl(d, z0, z1, x=0.0, y=0.0):
    return mf.Manifold.cylinder(float(z1 - z0), d / 2, d / 2, 48).translate((x, y, z0))


def stick(p, z):
    return cyl(K.SKEWER_D, z[0], z[1], *p)


def ring_at(p, z):
    return cyl(K.RING_OD, z[0], z[1], *p) - cyl(K.RING_D, z[0] - 1, z[1] + 1, *p)


@lru_cache(None)
def panel_local():
    m = K.prism(panel_plan(), 0.0, PAN_T) - K.prism(engraving(), PAN_T - GROOVE, PAN_T + 1.0)
    for c in peg_xy():
        m += cyl(12.0, PAN_T - 0.01, BOSS_Z, *c) - cyl(K.FIT_D, -1.0, BOSS_Z + 1.0, *c)
    return m


@lru_cache(None)
def vane_local():
    m = K.prism(vane_plan(), Z0, Z1)
    mark = SF.text_shape("B", 10.0, 0.0, 28.0, anchor="middle", stroke=1.6)
    return m - K.prism(mark, Z1 - GROOVE, Z1 + 1.0)


@lru_cache(None)
def bar_local():
    """크랭크: 가운데가 축 F, 한쪽 뚫린 구멍에 핀(뒤에서 꽂음), 앞면 가운데는 고리 자리"""
    m = K.prism(bar_outline(), ZD0, ZD1) - K.prism(K.turn_hole(0, 0), 0.0, ZD1 + 1.0)
    m -= cyl(RECESS_D, ZFR[0], ZD1 + 1.0)
    return m - K.prism(K.fit_hole(CR, 0), ZD0 - 1.0, ZD1 + 1.0)        # 핀 구멍은 뚫림(뜬 면 없음). 앞에서 핀 끝이 보임


def place(m, a, c):
    return m.rotate((0, 0, a)).translate((c[0], c[1], 0))


@lru_cache(None)
def board_solid():
    plate = K.prism(box(K.BOARD_X[0], K.BASE_TOP, K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    return plate - K.prism(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()]), -10.0, 1.0)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


@lru_cache(None)
def statics():
    return {"뒤판": board_solid(), "바닥판": base_solid(), "본": panel_local(),
            "축 C 꼬치": stick(C0, Z_C), "크랭크 축 꼬치": stick(F0, Z_F),
            **{f"본 꼬치 {h}": stick(K.hole(h), Z_PEG) for h in H_PEG},
            "축 C 고리": ring_at(C0, ZCR), "크랭크 축 고리": ring_at(F0, ZFR)}


def movers(phi):
    s = state(phi)
    return {"흔들이": place(vane_local(), s["psi"], C0), "크랭크": place(bar_local(), phi, F0), "크랭크 핀": stick(s["P"], Z_PP)}


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    d = lambda c, dia: fat(Point(*c).buffer(dia / 2, 24))                        # noqa: E731
    out = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
           "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
           "본": ("fix", fat(panel_outline()), PAN_T),
           "축 C 꼬치": ("fix", d(C0, K.SKEWER_D), Z_C[1]), "축 C 고리": ("fix", d(C0, K.RING_OD), ZCR[1]),
           "크랭크 축 꼬치": ("fix", d(F0, K.SKEWER_D), Z_F[1]), "크랭크 축 고리": ("fix", d(F0, K.RING_OD), ZFR[1]),
           **{f"본 꼬치 자리 {h}": ("fix", d(K.hole(h), 12.0), BOSS_Z) for h in H_PEG},
           "흔들이": ("v", fat(vane_plan()), Z1),
           "크랭크": ("k", fat(bar_outline()), ZD1), "크랭크 핀": ("k", d((CR, 0), K.SKEWER_D), Z_PP[1])}
    return out


def turn_path():
    def fn(p, e):
        return {"v": (state(p)["psi"], C0), "k": (p, F0)}
    return X.Path("크랭크나 피스톤을 밀어 한 바퀴", fn, 0.0, 360.0, "loop", same="두 축과 핀 자리는 꼬치 사이라 윤곽 오차에 안 바뀜")


def pinch_plays():
    ends = lambda g: [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]       # noqa: E731
    return {"v": ends(0.3), "k": ends(0.2)}


def pinch_skip():
    own = "제 축에 끼운 꼬치와 고리"
    return {frozenset(p): own for p in (("흔들이", "축 C 꼬치"), ("흔들이", "축 C 고리"), ("크랭크", "크랭크 축 꼬치"), ("크랭크", "크랭크 축 고리"))}


def pinch_solids(path, t, e):
    return [*statics().values(), *movers(t % 360.0).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [turn_path()], plays=pinch_plays(), skip=pinch_skip(), rules=True, confirm=X.no_finger(pinch_solids))


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = f"25 mm 2개, 15 mm {len(H_PEG) + 1}개"
GUIDE = dict(
    principle="크랭크를 빙글빙글 돌리면 크랭크 뒤의 핀이 넓은 팔의 긴 홈 속을 미끄러지면서 홈의 옆벽을 밀어요. 그래서 팔과 한 몸인 판 피스톤 B 가 축 C 둘레로 와이퍼처럼 좌우로 흔들려요. "
              "도는 움직임과 흔들리는 움직임이 서로 이어진 거예요. 진짜 기관에서는 거꾸로 증기가 부채꼴 실린더 A 속의 B 를 양쪽에서 번갈아 밀어 크랭크를 돌려요. B 가 가는 길을 정하는 것은 축 C 이고 실린더 벽이 아니에요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 실린더를 그린 본을 뒤판에 대고 15 mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 뒤판 뒷면과 나란하게 꽂아요.",
        f"25 mm 꼬치 2개를 {H_C}, {H_F} 구멍에 뒤판 뒷면과 나란하게 꽂아요. {H_C} 는 흔들이 축 C, {H_F} 는 크랭크 축이에요.",
        f"피스톤 B 를 {H_C} 꼬치에 끼워요. 넓은 팔의 굽은 창으로 {H_F} 꼬치가 지나가게 해요. {H_C} 꼬치에 2 mm 고리를 1개 눌러요.",
        "크랭크의 작은 구멍에 뒤에서 15 mm 꼬치 1개를 꼭 끼워, 앞 끝이 크랭크 앞면에서 1 mm 안쪽에 오게 해요. 이것이 크랭크 핀이에요.",
        f"크랭크 핀을 넓은 팔의 곧은 홈에 넣으면서 크랭크를 {H_F} 꼬치에 끼워요. 앞면 가운데 오목한 곳에 2 mm 고리를 1개 눌러 넣어요.",
        "크랭크의 양 끝을 손끝으로 잡고 천천히 돌려요. B 가 왼쪽, 오른쪽으로 흔들리는지, 핀이 홈 속을 오르내리는지 봐요.",
    ],
    ask=["크랭크를 한 바퀴 돌리면 B 는 몇 번 갔다 올까요? 핀이 축 C 에 가까울 때와 멀 때 B 의 빠르기는 어떻게 다를까요?",
         "거꾸로 B 를 잡고 흔들면 크랭크가 계속 돌까요? 진짜 기관에 무거운 바퀴가 있는 까닭은 무엇일까요?"],
    simplify=[
        "증기, 꼭대기의 미끄럼 밸브 D, 편심, 배기관은 뺐어요. 그래서 손으로 크랭크를 돌려 움직임만 봐요.",
        "원본은 흔들이 팔과 연결 막대로 크랭크를 잇지만 여기서는 팔의 긴 홈에 크랭크 핀을 넣었어요. 막대를 쓰면 팔과 막대 사이에 손가락이 세게 끼기 때문이에요. 그래서 B 가 오른쪽으로 갈 때와 왼쪽으로 갈 때의 빠르기가 원본과 조금 달라요.",
        "실린더 A 의 벽은 뒤의 본에 새긴 금으로만 그렸어요. 진짜 벽을 세우면 피스톤과 벽 사이에 손가락이 낄 수 있기 때문이에요. 그래서 증기가 갇히는 방은 만들어지지 않아요.",
        "원본의 흔들이 팔은 실린더 뒤에 따로 있지만 여기서는 피스톤과 한 몸인 넓은 팔로 만들어 축 아래에 두었어요.",
        f"B 는 양쪽으로 {PSI_MAX:.0f}도쯤 흔들려요(원본은 14도와 18도쯤).",
        "B 를 잡고 흔들면 크랭크는 끝자리를 혼자 넘기 어려워 왔다 갔다 할 수 있어요. 크랭크를 잡고 돌려요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "홈이나 구멍이 뻑뻑하면 사포나 꼬치로 살짝 다듬고, 홈 속에 연필심 가루를 문지르면 핀이 잘 미끄러져요.",
)


# ═════════════════ 부품 ═════════════════
def flat_print(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="422-panel.stl", label="실린더 본(부채꼴 A 를 새긴 판)", count=1, make=lambda: flat_print(panel_local()), pose="평평한 뒷면을 바닥에 놓고 새긴 면이 위로 가게 뽑아요(서포트 없이)"),
    dict(file="422-piston.stl", label="피스톤 B(홈이 있는 넓은 팔과 한 몸)", count=1, make=lambda: flat_print(vane_local()), pose="눕힌 채 글자가 위로 가게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="422-crank.stl", label="크랭크", count=1, make=lambda: flat_print(bar_local()), pose="눕힌 채 앞면이 위로 가게 뽑아요(서포트 없이). 벽 4겹"),
]
SKEWERS = [dict(len=SK_C, count=2, use="흔들이 축 C, 크랭크 축", at=[H_C, H_F]),
           dict(len=SK_PEG, count=len(H_PEG) + 1, use=f"본 붙들기 {len(H_PEG)}개, 크랭크 핀 1개", at=[*H_PEG, "크랭크"])]
RINGS = {2: 2}
BUY = []


# ═════════════════ 손 힘과 잠김 ═════════════════
RHO, G9 = 1.24e-3, 9.81e-3


@lru_cache(None)
def weights():
    """흔들이의 (무게 N, 제 좌표의 무게중심), 크랭크의 (무게 N, 자리). 속이 꽉 찬 것으로 봄(실제보다 무거운 쪽)"""
    c = vane_plan().centroid
    return {"v": (vane_local().volume() * RHO * G9, (c.x, c.y)), "k": (1.0 * G9, (CR, 0.0))}


def height(phi):
    """무게의 자리 에너지 N mm"""
    s, W = state(phi), weights()
    a = s["psi"] * DEG
    return W["v"][0] * (W["v"][1][0] * math.sin(a) + W["v"][1][1] * math.cos(a)) + W["k"][0] * W["k"][1][0] * math.sin(phi * DEG)


def push_model(phi, mu, way, dev, load=1.0):
    """크랭크 끝을 way(+1 반시계) 쪽으로, dev 도 비스듬히 미는 힘 N. 피스톤 끝의 1 뉴턴 짐, 무게, 홈과 세 관절의 마찰(3배)까지 가상 일로 셈"""
    h = 0.02
    s0, s1, s = state(phi - h), state(phi + h), state(phi)
    dpsi = abs(s1["psi"] - s0["psi"]) / (2 * h)                       # 흔들이 각 / 크랭크 각
    slide = abs(s1["r"] - s0["r"]) / (2 * h * DEG)                    # 홈 속에서 미끄러지는 거리 / 크랭크 각
    W = weights()
    grav = max(0.0, way * (height(phi + h) - height(phi - h)) / (2 * h * DEG))
    Mc = load * VANE_R + W["v"][0] * abs(W["v"][1][0] * math.cos(s["psi"] * DEG) - W["v"][1][1] * math.sin(s["psi"] * DEG))
    N = Mc / s["r"] / max(1.0 - 3.0 * mu * (K.SKEWER_D / 2) / s["r"], 0.5)      # 홈 벽이 핀을 미는 힘
    rj = K.SKEWER_D / 2
    F = 1.0
    for _ in range(40):
        fr = mu * N * slide + 3.0 * mu * (rj * (N + W["v"][0]) * dpsi + rj * N * abs(1.0 - dpsi) + rj * (N + F + W["k"][0]))
        F = (load * VANE_R * dpsi + grav + fr) / (HAND_R * math.cos(dev * DEG))
    return F


def hand_table():
    out = {}
    for mu in (0.2, 0.3, 0.5):
        out[mu] = {f"{'반시계' if s > 0 else '시계'} 쪽 {d:g}도": max(push_model(float(p), mu, s, d) for p in np.arange(0, 360, 10)) for s in (-1, 1) for d in (-15.0, 0.0, 15.0)}
    return {"크랭크 끝": out}


def lock_table():
    """크랭크로 돌릴 때: 홈 벽의 힘이 흔들이를 못 돌리게 되는 마찰 계수(축 C 에서 핀까지 / 관절 마찰 팔)"""
    return {"흔들이": {f"크랭크 {p}도": min(4.0, state(p)["r"] / (3.0 * 1.5 * K.SKEWER_D)) for p in range(0, 360, 45)}}


# ═════════════════ 검사 ═════════════════
def check():
    rows = X.Rows()
    Tx = GUIDE["steps"]
    hole_names = [H_C, H_F, *H_PEG]
    on = all(K.name_of(*K.hole(h)) == h for h in hole_names)
    ths = [float(v) for v in np.linspace(0, 360, 73)] + [float(PSI_MAX), float(180 - PSI_MAX)]
    allb = []
    for p in ths:
        allb += [mv(vane_outline(), state(p)["psi"], C0).bounds, disc(F0, BAR_END + BAR_HW).bounds]
    ext = (min(q[0] for q in allb), min(q[1] for q in allb), max(q[2] for q in allb), max(q[3] for q in allb))
    margin = min(ext[0] - PANEL[0], PANEL[2] - ext[2], PANEL[3] - ext[3])
    boss_wall = (12.0 - K.FIT_D) / 2
    holes_in = all(panel_outline().buffer(-boss_wall).contains(Point(*c)) for c in peg_xy())
    rows.add("자리: 꼬치가 뒤판 구멍 위, 움직이는 것이 본의 왼쪽 오른쪽 위 가장자리에서 9 mm 이상 안쪽, 바닥판 윗면에서 16 mm 이상 위", on and margin >= 9.0 and ext[1] - K.BASE_TOP >= 16.0 and holes_in,
             f"구멍 {', '.join(hole_names)}. 가로 {ext[0]:.1f}에서 {ext[2]:.1f}, 세로 {ext[1]:.1f}에서 {ext[3]:.1f} mm, 본 가장자리까지 {margin:.1f}, 바닥판까지 {ext[1] - K.BASE_TOP:.1f} mm")
    psis = [state(p)["psi"] for p in ths]
    # 핀이 홈 가운데 줄에, 고정된 크랭크 축이 굽은 창 안에
    off = max(abs(math.dist(state(p)["P"], C0) * math.sin((math.atan2(state(p)["P"][0] - C0[0], C0[1] - state(p)["P"][1]) / DEG - state(p)["psi"]) * DEG)) for p in ths)
    local = [affinity.rotate(Point(F0[0] - C0[0], F0[1] - C0[1]), -state(p)["psi"], origin=(0, 0)) for p in ths]
    win = min(window_plan().exterior.distance(q) for q in local) - K.SKEWER_D / 2
    inw = all(window_plan().contains(q) for q in local)
    rows.add("요점: 크랭크가 한 바퀴 돌면 핀이 홈을 밀어 피스톤이 한 번 갔다 옴(끊김 없음)", off < 1e-9 and max(psis) - min(psis) >= 30.0,
             f"피스톤 왼쪽과 오른쪽 {PSI_MAX:.1f}도씩, 핀이 홈 가운데 줄에서 벗어남 {off:.2g} mm, 홈 벽과 핀 틈 한쪽 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm")
    rows.add("고정된 크랭크 축이 굽은 창 벽에 안 닿음", inw and win >= 0.3, f"가장 가까울 때 {win:.2f} mm")
    walls_g = unary_union([ln_ for ln_ in wall_lines()[:1]])
    gapw = min(mv(vane_outline().difference(box(-200, -200, 200, 16.0)), state(p)["psi"], C0).distance(walls_g) for p in ths)
    rows.add("피스톤이 새긴 안벽 금을 넘지 않음", gapw >= 0.8, f"피스톤 옆과 끝에서 안벽 금 가운데까지 가장 가까울 때 {gapw:.1f} mm")
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("입체 겹침 0(피스톤, 크랭크, 핀, 본, 꼬치, 고리)", v <= X.TOL_V, f"{n}자세 겹침 최대 {v:.4f} 세제곱 mm{(' (' + who + ')') if v > 1e-6 else ''}")
    rows.add("스치는 짝의 틈: 피스톤은 본에서, 크랭크는 그 앞에서, 도는 구멍", Z0 - PAN_T >= 0.3 and ZD0 - Z1 >= 0.3 and ZCR[0] - Z1 >= 0.19 and (K.TURN_D - K.SKEWER_D) / 2 >= 0.2 - 1e-9,
             f"본과 {Z0 - PAN_T:g}, 크랭크와 {ZD0 - Z1:.1f}, 고리와 {ZCR[0] - Z1:.1f}, 구멍 한쪽 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 뒤판, 바닥판, 본과 꼬치 자리, 피스톤, 크랭크와 핀, 꼬치와 고리")
    rows.add(*X.hand_row(hand_table(), "손 힘(관절 마찰, 무게, 피스톤 끝 1 뉴턴 짐)"))
    rows.add(*X.lock_row(lock_table()))

    sk_w = math.pi * K.SKEWER_D ** 3 / 32

    def shell_in(w, t):
        return (t * w ** 3 - max(t - 2 * X.SKIN, 0) * max(w - 2 * X.WALL, 0) ** 3) / (6 * w)

    def shell_out(w, t):
        return (w * t ** 3 - max(w - 2 * X.WALL, 0) * max(t - 2 * X.SKIN, 0) ** 3) / (6 * t)

    T = Z1 - Z0
    f_pin = max(X.HOLD * VANE_R / (DIST - CR), X.HOLD * (BAR_END + BAR_HW) / CR)        # 한쪽을 붙잡고 다른 쪽을 50 뉴턴으로 밀 때 핀
    z_axis10 = 10.0 * ZD1 / sk_w
    z_pin = f_pin * (ZD0 - (Z_PP[0] + Z1) / 2) / sk_w
    M_vane = X.HOLD * (VANE_R - HUB_R)
    M_neck = X.HOLD * (DIST + PAD_R - HUB_R)
    rows.stress([("흔들이 축, 크랭크 축 꼬치(크랭크 앞면 높이에서 10 뉴턴)", z_axis10, X.LIM_SK), (f"크랭크 핀 꼬치({f_pin:.0f} 뉴턴)", z_pin, X.LIM_SK),
                 ("피스톤을 옆으로 밀 때", M_vane / shell_in(2 * VANE_HW, T), X.LIM_P), ("피스톤을 앞뒤로 밀 때", M_vane / shell_out(2 * VANE_HW, T), X.LIM_P),
                 ("넓은 팔 끝을 옆으로 밀 때 목", M_neck / shell_in(2 * NECK_HW, T), X.LIM_P), ("넓은 팔 끝을 앞뒤로 밀 때 목", M_neck / shell_out(2 * NECK_HW, T), X.LIM_P),
                 ("홈 옆벽 눌림", f_pin / (K.SKEWER_D * (Z1 - Z_PP[0])), X.LIM_P)], note=f"한쪽을 붙잡고 밀 때 핀에 {f_pin:.0f} 뉴턴")

    foot = panel_outline()
    pts = {"본의 네 모서리": [(x, y, PAN_T) for x in (PANEL[0] + 2, PANEL[2] - 2) for y in (PANEL[1] + 2, PANEL[3] - 2)],
           "본 가장자리 가운데": [((PANEL[0] + PANEL[2]) / 2, PANEL[3] - 1, PAN_T), (PANEL[0] + 1, 90.0, PAN_T), (PANEL[2] - 1, 90.0, PAN_T)]}
    rows.pegs(X.anchor_pull(foot, peg_xy(), pts), len(H_PEG))

    m0, S = movers(ASM), statics()
    up = (0.0, 0.0, 1.0)
    todo = [("본", S["본"], up, 20.0), *[(f"본 꼬치 {h}", S[f"본 꼬치 {h}"], up, 20.0) for h in H_PEG],
            ("축 C 꼬치", S["축 C 꼬치"], up, 30.0), ("크랭크 축 꼬치", S["크랭크 축 꼬치"], up, 30.0),
            ("피스톤", m0["흔들이"], up, 30.0), ("축 C 고리", S["축 C 고리"], up, 15.0), ("크랭크와 핀", m0["크랭크"] + m0["크랭크 핀"], up, 30.0), ("크랭크 축 고리", S["크랭크 축 고리"], up, 20.0)]
    path = X.assembly([S["뒤판"], S["바닥판"]], todo)
    bad = max(path, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad[1] <= X.TOL_V, f"{len(path)}가지, 겹침 최대 {bad[1]:.4f} 세제곱 mm({bad[0]})")

    ctr = np.array([-20.0, 90.0, Z1])
    eye = tuple(ctr + 50.0 * (np.array([0.35, 1.70, 6.3]) - np.array([0.35, 1.65, 0.0])))
    loc = lambda o, a, x, y: (o[0] + x * math.cos(a * DEG) - y * math.sin(a * DEG), o[1] + x * math.sin(a * DEG) + y * math.cos(a * DEG))   # noqa: E731
    items = {
        "피스톤 B": lambda p: [(*loc(C0, state(p)["psi"], x, y), Z1 + 0.05) for x in (-6.0, 0.0, 6.0) for y in (18, 24, 40, 46)],
        "크랭크": lambda p: [(*loc(F0, p, x, y), ZD1 + 0.05) for x in (-14.0, -8.0, 8.0, 18.0) for y in (-4.0, 4.0)],
        "팔의 창과 홈 둘레": lambda p: [(*loc(C0, state(p)["psi"], x, y), Z1 + 0.05) for x in (-30.0, -24.0, 24.0, 30.0) for y in (-DIST - 10.0, -DIST, -DIST + 8.0)],
    }
    got = X.seen(items, lambda p: [*movers(p).values(), S["본"]], [float(v) for v in range(0, 360, 45)], eye)
    X.seen_row(rows, got)
    X.print_rows(rows, PARTS)
    lens_ok = all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 꼬치가 고리까지 닿음, 핀이 홈 속 4 mm 이상, 고리 개수", lens_ok and Z_C[1] >= ZCR[1] and Z_F[1] >= ZFR[1] and Z1 - Z_PP[0] >= 4.0 - 1e-9 and Z_PP[1] - ZD0 >= 8.0 and RINGS == {2: 2},
             f"{CUT_TXT}. 앞 끝 높이 두 축 {Z_F[1]:g}, 핀 {Z_PP[0]:g}에서 {Z_PP[1]:g} mm(홈 속 {Z1 - Z_PP[0]:.1f}, 크랭크 속 {Z_PP[1] - ZD0:.1f}). 고리 2 mm 2개")
    used = {}
    for t_ in Tx[1:] + Tx[:1]:
        for len_, cnt in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(len_)] = used.get(int(len_), 0) + int(cnt)
    want = {}
    for s_ in SKEWERS:
        want[s_["len"]] = want.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *Tx, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in X.Rows.BAD + ("뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    hset = set(re.findall(r"\b[A-U]\d+\b", " ".join(Tx)))
    ok = not wrong and used == want and 4 <= len(Tx) <= 7 and hset == set(hole_names)
    rows.add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 4~7개", ok, "맞음" if ok else f"틀림 {wrong} {used} {want} {hset}")
    X.Rows.build(rows, cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
def pin_fig(f, p):
    f.path(Point(*p).buffer(K.RING_OD / 2, 32), "#99d6cc", "#0f766e", 1.0)
    f.skewer_end(*p, name="")


def panel_fig(f):
    f.path(panel_plan(), "#f1f5f9", "#64748b", 1.0)
    f.path(engraving(), "#475569", "none", 0)
    for c in peg_xy():
        f.path(boss_disc(c), "#dbe3ec", "#64748b", 0.9)
        f.skewer_end(*c, name="")


def draw_assembly():
    s = state(ASM + 60.0)
    ph = ASM + 60.0
    f = K.Fig(1180, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 정면에서 본 모습", "h", "start", px=True)
    f.at(690, 900, 4.3)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    panel_fig(f)
    for psi in (-PSI_MAX, PSI_MAX):
        f.path(mv(vane_outline(), psi, C0), "none", "#64748b", 1.0)
    f.printed(mv(vane_plan(), s["psi"], C0), 0.95)
    f.printed(mv(bar_plan(), ph, F0), 0.95)
    pin_fig(f, C0)
    pin_fig(f, F0)
    f.path(Point(*s["P"]).buffer(K.SKEWER_D / 2, 24), "none", "#92400e", 1.4)
    f.text(C0[0] + 17, C0[1] + 2, H_C, "hn")
    f.text(F0[0] - 10, F0[1] - 9, H_F, "hn")
    f.label(C0[0] - 3, C0[1] + 40, -130, 165, "B 피스톤", "end", "s")
    f.label(C0[0] - 24, C0[1] + 40, -130, 145, "A 실린더(새긴 금)", "end", "s")
    f.label(C0[0] - 3, C0[1] - 2, -130, 115, "C 흔들이 축", "end", "s")
    f.label(C0[0] - 26, F0[1] + 8, -130, 75, "홈이 있는 넓은 팔", "end", "s")
    f.label(s["P"][0] + 2, s["P"][1] + 2, 55, 95, "크랭크 핀(뒤)", "start", "s")
    f.label(F0[0] + 6, F0[1] - 6, 55, 40, "크랭크(끝을 잡고 돌려요)", "start", "s")
    f.text(-30, -10, "회색 선 = 피스톤이 양 끝까지 간 자리. 크랭크를 돌리면 B 가 그 사이를 흔들려요.", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1180, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품(위에서 본 모습)과 치수(mm)", "h", "start", px=True)

    def holes(pts, d):
        for x, y in pts:
            f.path(Point(x, y).buffer(d / 2, 24), "#ffffff", "#334155", 0.8)

    f.at(400, 700, 3.4)
    f.text(300, 70, f"실린더 본(두께 {PAN_T:g}, 꼬치 자리 높이 {BOSS_Z:g})", "t", "middle", px=True)
    panel_fig(f)
    holes([C0, F0], K.FIT_D)
    f.dimension(PANEL[0], PANEL[1] - 6, PANEL[2], PANEL[1] - 6, f"{PANEL[2] - PANEL[0]:g}", (0, 14))
    f.dimension(PANEL[2] + 6, PANEL[1], PANEL[2] + 6, PANEL[3], f"{PANEL[3] - PANEL[1]:g}", (18, 0))
    f.at(850, 370, 3.6)
    f.text(850, 70, f"피스톤 B 와 넓은 팔(두께 {Z1 - Z0:g})", "t", "middle", px=True)
    f.printed(vane_plan(), 1.0)
    f.dimension(52, -DIST, 52, 0, f"{DIST:g}(축에서 축)", (36, 0))
    f.dimension(52, 0, 52, VANE_R, f"{VANE_R:g}", (16, 0))
    f.at(850, 760, 4.0)
    f.text(850, 700, f"크랭크(두께 {ZD1 - ZD0:.1f})", "t", "middle", px=True)
    f.printed(bar_plan(), 1.0)
    f.dimension(0, -13, CR, -13, f"{CR:g}(축에서 핀)", (0, 12))
    K.notes(f, 840, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 2개.",
                     "뽑을 부품: " + ", ".join(f"{q['label'].split('(')[0]} {q['count']}개" for q in PARTS)])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    s = state(ASM)
    pan = panel_plan()
    vane = mv(vane_plan(), s["psi"], C0)
    bar = mv(bar_plan(), ASM, F0)
    pins = lambda ps: unary_union([Point(*p).buffer(K.RING_OD / 2, 24) for p in ps])        # noqa: E731
    pegs = list(H_PEG)
    ax = [H_C, H_F]
    steps = [
        dict(cap=Tx[0], new=[pan], sk=pegs, text=[(-30, 90, f"15 mm 꼬치 {len(H_PEG)}개")]),
        dict(cap=Tx[1], old=[pan], sk_old=pegs, sk=ax, text=[(-30, 85, "25 mm 꼬치 2개")]),
        dict(cap=Tx[2], old=[pan], sk_old=[*pegs, *ax], new=[vane, pins((C0,))], text=[(10, 120, "2 mm 고리 1개")]),
        dict(cap=Tx[3], old=[pan, vane], sk_old=[*pegs, *ax], new=[mv(bar_plan(), ASM, F0)], text=[(10, 45, "핀 꼬치 1개(뒤)")]),
        dict(cap=Tx[4], old=[pan, vane], sk_old=[*pegs, *ax], new=[bar, pins((F0,))], text=[(10, 45, "2 mm 고리 1개")]),
        dict(cap=Tx[5], old=[pan, vane, bar], sk_old=[*pegs, *ax], spin=[(F0[0], F0[1], 28.0, 20, 140)], arrows=[(-55, 150, -68, 145), (-5, 150, 8, 145)],
             text=[(16, 155, "B 가 흔들려요")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "Q"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 정면에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    S, m = statics(), movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda solid: dict(kind="ring", t=2, solid=solid)                             # noqa: E731
    return dict(turn=0, view=dict(az=20, el=14), steps=[
        dict(text=Tx[0], add=[pr("panel", S["본"]), *[sk(SK_PEG, h, S[f"본 꼬치 {h}"]) for h in H_PEG]]),
        dict(text=Tx[1], add=[sk(SK_C, H_C, S["축 C 꼬치"]), sk(SK_F, H_F, S["크랭크 축 꼬치"])]),
        dict(text=Tx[2], add=[pr("piston", m["흔들이"]), rg(S["축 C 고리"])]),
        dict(text=Tx[3], add=[sk(SK_P, "크랭크 핀", m["크랭크 핀"])]),
        dict(text=Tx[4], add=[pr("crank", m["크랭크"]), rg(S["크랭크 축 고리"])]),
        dict(text=Tx[5], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
