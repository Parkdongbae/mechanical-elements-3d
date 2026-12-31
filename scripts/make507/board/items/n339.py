# 339 직동 기관 평행 운동 — 출력만으로 만들기
# 반지름 막대 F·A 의 손잡이를 올렸다 내리면, 막대 B·C 의 B 끝 핀은 고정 홈 D 속을 옆으로 미끄러지고, 가운데 A 는 F 둘레를 돈다.
# F 에서 A, A 에서 B, A 에서 C 가 모두 48 mm 라서 C(피스톤 막대 머리)는 F 를 지나는 세로선 위를 곧게 간다(스콧 러셀 꼴).
# 원본의 크랭크와 연결 막대는 뺐다: 크랭크의 죽은 점 둘레에서 손 10 N 이 손가락을 누르는 힘이 한도 31.8 N 을 크게 넘었다(핀 관절 짝 91~190 N).
# 원본(src/mm507/models/m339.ts, kit/k339.ts, docs/mm507-sheets/339.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 모든 자세는 막대 B·C 의 기울기 t(도, 반지름 막대의 기울기와 같음) 하나로 정해진다.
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

NO = 339
NAME = "직동 기관 평행 운동"
MODEL = "m339"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_F = "M9"                                             # 반지름 막대 고정점 F
H_RU = ["L1", "L3", "L5", "N1", "N3", "N5"]            # 곧은 자: 피스톤 양옆에 세로 두 줄로 꽂는 꼬치(실린더 벽 몫)
H_SL = ["A3", "C3", "D3", "F3", "A4", "F4", "A13", "F13", "A14", "C14", "D14", "F14"]      # 홈 받침 D 의 다리(한 손 50 N 에 안 뽑히게 열두 개)
FF = K.hole(H_F)
A = 48.0                                               # F에서 A, A에서 B, A에서 C (모두 같음)
T0, T1 = 15.0, 37.0                                    # 기울기의 두 끝(홈 끝이 멈춤)
HR = 42.0                                              # F에서 손잡이까지
XC = FF[0]                                             # C 가 지나는 곧은 선

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z10, Z11 = 2.2, 7.2                                    # 첫째 층: 반지름 막대, 피스톤
Z20, Z21 = 9.35, 13.75                                 # 둘째 층: 막대 B·C
Z30, Z31 = 16.1, 21.1                                  # 셋째 층: 홈 받침 D
Z_HUB = 11.0                                           # F 통의 앞
Z_HEND = 34.5                                          # 손잡이 기둥의 앞 끝
Z_A0 = 1.6                                             # A 핀 꼬치의 뒤 끝
Z_C0 = 0.2                                             # C 핀 꼬치의 뒤 끝
SK_F, SK_A, SK_C, SK_HA, SK_RU, SK_SL = 25, 15, 20, 25, 15, 30

# ═════════════════ 모양 치수 ═════════════════
W_RB, R_RB = 8.0, 6.0                                  # 반지름 막대 폭, 눈 반지름
W_BC, R_BC, R_B = 11.0, 6.5, 7.0                       # 막대 B·C 폭, A 눈, B 끝
R_C = 12.0                                             # C 눈: 핀에서 벌어지는 모서리를 둥근 판 밖으로 내보내 손가락이 덜 눌리게
PIN_D = 8.0                                            # B 핀(막대와 한 몸)
SLOT_W = PIN_D + 0.4                                   # 홈 폭(한쪽 0.2)
Z_HA = 6.2                                             # 손잡이 쪽 팔의 앞면(낮추어 쥔 손가락이 팔에서 13.2 mm 넘게 뜸)
W_HA = 12.0                                            # 손잡이 쪽 팔의 폭(얇은 대신 넓혀 앞뒤 굽힘을 견딤)
HUB_R = 7.3                                            # F 둘레 통
H_POST = 12.0                                          # 손잡이 기둥 지름
GAP = 1.5                                              # 피스톤과 곧은 자 꼬치 사이
RU_X = 10.0                                            # C 의 곧은 선에서 곧은 자 꼬치까지
PIS_HW = RU_X - GAP - K.SKEWER_D / 2                   # 피스톤 반폭(꼬치 굵기에 따라)
ROD_W = 7.0                                            # 피스톤 막대 폭
PIS_Y0, PIS_Y1 = -28.0, -18.0                          # 피스톤 아래, 위(C 에서)
POST_R = 5.5
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def ang(p, q):
    return math.atan2(q[1] - p[1], q[0] - p[0]) / DEG


def mv(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


# ═════════════════ 움직임(닫힌 식) ═════════════════
def state(t):
    """기울기 t(도) → C, B, A, 손잡이 H"""
    c, sn = math.cos(t * DEG), math.sin(t * DEG)
    C = (XC, FF[1] - 2 * A * sn)
    B = (FF[0] - 2 * A * c, FF[1])
    Am = (FF[0] - A * c, FF[1] - A * sn)
    H = (FF[0] + HR * c, FF[1] + HR * sn)
    return dict(C=C, B=B, A=Am, H=H, th=t)


FINE = [state(float(t)) for t in np.linspace(T0, T1, 261)]
CY_LO, CY_HI = state(T1)["C"][1], state(T0)["C"][1]
BX0, BX1 = state(T0)["B"][0], state(T1)["B"][0]
STROKE, SLIDE = CY_HI - CY_LO, BX1 - BX0
POSES = [float(t) for t in np.linspace(T0, T1, 14)]
ASM = 30.0


# ═════════════════ 평면 윤곽(저마다의 좌표) ═════════════════
def rbar_outline():
    """반지름 막대(F 가 원점, +x 가 A, 반대쪽이 손잡이)"""
    return unary_union([K.stadium((0, 0), (A, 0), W_RB), K.stadium((-HR, 0), (0, 0), W_HA), circ(HUB_R), circ(R_RB, (A, 0)), circ(H_POST / 2, (-HR, 0))])


def rbar_plan():
    return rbar_outline().difference(unary_union([K.turn_hole(0, 0), K.fit_hole(A, 0), K.fit_hole(-HR, 0)]))


def bc_outline():
    """막대 B·C(B 가 원점, +x 가 C)"""
    return unary_union([K.stadium((0, 0), (2 * A, 0), W_BC), circ(R_B), circ(R_BC, (A, 0)), circ(R_C, (2 * A, 0))])


def bc_plan():
    return bc_outline().difference(unary_union([K.turn_hole(A, 0), K.fit_hole(2 * A, 0)]))


def piston_outline():
    """피스톤 막대와 피스톤(C 가 원점)"""
    return unary_union([circ(PIS_HW), box(-ROD_W / 2, PIS_Y1 - 0.5, ROD_W / 2, 0), box(-PIS_HW + 1, PIS_Y0 + 1, PIS_HW - 1, PIS_Y1 - 1).buffer(1.0, 8)])


def piston_plan():
    return piston_outline().difference(K.turn_hole(0, 0))


def ru_xy():
    return [K.hole(h) for h in H_RU]


def post_xy():
    return [K.hole(h) for h in H_SL]


def slot_line():
    return LineString([(BX0, FF[1]), (BX1, FF[1])])


def plate_outline():
    """홈 받침 D(뒤판 좌표): 다리 열두 개를 잇는 네모 틀과 가운데 홈 띠. 반지름 막대를 덮지 않게 왼쪽에 둠"""
    xs, ys = sorted({x for x, _ in post_xy()}), sorted({y for _, y in post_xy()})
    xl, xr, y0, y1 = xs[0], xs[-1], ys[0], ys[-1]
    frame = box(xl - 6, y0 - 6, xr + 6, y1 + 6).difference(box(xl + 6, y0 + 6, xr - 6, y1 - 16))
    return unary_union([frame, box(xl - 6, FF[1] - 10, xr + 6, FF[1] + 10), *[circ(POST_R, c) for c in post_xy()]])


def plate_plan():
    return plate_outline().difference(unary_union([slot_line().buffer(SLOT_W / 2, 32), *[K.fit_hole(*c) for c in post_xy()]]))


def posts_plan():
    return unary_union([circ(POST_R, c) for c in post_xy()])


# ═════════════════ 입체 ═════════════════
def rbar_body():
    """반지름 막대에서 손잡이 기둥과 구멍을 뺀 몸: 손잡이 쪽 팔은 앞면이 낮음"""
    low = K.prism(box(-HR - 20.0, -20.0, -HUB_R - 0.5, 20.0), Z_HA, Z11 + 1.0)
    return K.prism(rbar_outline(), Z10, Z11) - low + cyl(HUB_R, Z11 - 0.01, Z_HUB)


@lru_cache(None)
def rbar_local():
    m = rbar_body() + cyl(H_POST / 2, Z_HA - 0.01, Z_HEND, (-HR, 0), 128)
    m -= cyl(K.TURN_D / 2, 0, Z_HUB + 1) + cyl(K.FIT_D / 2, Z10 - 1, Z11 + 1, (A, 0))
    return m - cyl(K.FIT_D / 2, Z_HEND - SK_HA, Z_HEND + 1, (-HR, 0))


@lru_cache(None)
def bc_local():
    return K.prism(bc_plan(), Z20, Z21) + cyl(PIN_D / 2, Z21 - 0.01, Z31, n=96)


@lru_cache(None)
def piston_local():
    return K.prism(piston_plan(), Z10, Z11)


@lru_cache(None)
def plate_asm():
    m = K.prism(plate_plan(), Z30, Z31) + K.prism(posts_plan(), 0.0, Z30 + 0.01)
    return m - K.prism(unary_union([K.fit_hole(*c) for c in post_xy()]), -1.0, Z31 + 1.0)


def ring(c, z, t=2.0):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def board_sk(c, length):
    return sk(c, -K.BOARD_T, -K.BOARD_T + length)


def place(m, a, c):
    return m.rotate((0, 0, a)).translate((c[0], c[1], 0))


@lru_cache(None)
def statics():
    holes = [FF, *ru_xy(), *post_xy()]
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in holes])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "홈 받침 D": plate_asm(),
         "F 꼬치": board_sk(FF, SK_F), "F 뒤 고리": ring(FF, 0.0), "F 앞 고리": ring(FF, Z_HUB + 0.05)}
    for h, c in zip(H_RU, ru_xy()):
        d[f"곧은 자 꼬치 {h}"] = board_sk(c, SK_RU)
    for h, c in zip(H_SL, post_xy()):
        d[f"홈 받침 꼬치 {h}"] = board_sk(c, SK_SL)
    return d


def movers(t):
    s = state(t)
    C, B, Am = s["C"], s["B"], s["A"]
    return {"반지름 막대": place(rbar_local(), 180.0 + t, FF), "손잡이 속심": sk(s["H"], Z_HEND - SK_HA, Z_HEND),
            "막대 B·C": place(bc_local(), -t, B), "피스톤": place(piston_local(), 0, C),
            "A 핀 꼬치": sk(Am, Z_A0, Z_A0 + SK_A), "A 사이 고리": ring(Am, Z11 + 0.1), "A 앞 고리": ring(Am, Z21 + 0.05),
            "C 핀 꼬치": sk(C, Z_C0, Z_C0 + SK_C), "C 뒤 고리": ring(C, 0.1), "C 사이 고리": ring(C, Z11 + 0.1), "C 앞 고리": ring(C, Z21 + 0.05)}


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


FLAT = "눕혀서 뽑아요(서포트 없이)"
PARTS = [
    dict(file="339-bc.stl", label="막대 B·C(B 끝에 굵은 핀이 한 몸)", count=1, make=lambda: flat_make(bc_local()), pose="평평한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="339-rbar.stl", label="반지름 막대 F·A(손잡이 기둥이 한 몸)", count=1, make=lambda: flat_make(rbar_local()), pose="평평한 뒷면을 바닥에 놓고 손잡이 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="339-piston.stl", label="피스톤 막대(피스톤이 한 몸)", count=1, make=lambda: flat_make(piston_local()), pose=FLAT),
    dict(file="339-slot.stl", label="홈 받침 D(긴 홈과 다리 열두 개가 한 몸)", count=1, make=lambda: flat_make(plate_asm().rotate((180, 0, 0))), pose="평평한 앞면을 바닥에 놓고 다리가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_SL, count=len(H_SL), use="홈 받침 D 의 꼬치", at=list(H_SL)),
    dict(len=SK_F, count=1, use="F 고정 핀", at=[H_F]),
    dict(len=SK_HA, count=1, use="손잡이 속심", at=["손잡이 기둥"]),
    dict(len=SK_C, count=1, use="C 핀", at=["C"]),
    dict(len=SK_A, count=1 + len(H_RU), use="A 핀과 곧은 자", at=["A", *H_RU]),
]
RINGS = {2: 7, 4: 0}
BUY = []


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="F에서 A까지, A에서 B까지, A에서 C까지 길이가 모두 같아요. 그래서 B 끝 핀이 긴 홈을 따라 옆으로 미끄러지면, C와 거기 매달린 피스톤은 F 바로 아래의 곧은 선을 따라 위아래로만 움직여요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 곧은 자로 쓸 15 mm 꼬치 6개를 {', '.join(H_RU)} 구멍에 뒤판 뒷면과 나란하게 꽂아요.",
        f"{H_F} 구멍에 25 mm 꼬치 1개를 뒤판 뒷면과 나란하게 꽂고 2 mm 멈춤 고리를 1개 끼워 뒤판에 닿게 밀어요.",
        "책상에서 이어요. 15 mm 꼬치 1개를 반지름 막대의 손잡이 반대쪽 끝 구멍(A)에 뒤에서 조금 나오게 꽂고, 2 mm 멈춤 고리, 막대 B·C의 가운데 구멍, 2 mm 멈춤 고리를 차례로 끼워요. 굵은 핀이 앞을 보게 해요. 25 mm 꼬치 1개는 손잡이 기둥에 끝까지 꽂아요.",
        "20 mm 꼬치 1개를 막대 B·C의 끝 구멍(C)에 꼭 끼워요. 뒤쪽은 2 mm 멈춤 고리, 피스톤 막대, 2 mm 멈춤 고리 순서가 되게 끼우고, 막대 B·C 앞에 2 mm 멈춤 고리를 1개 끼워요.",
        f"반지름 막대의 통을 {H_F} 꼬치에 끼워요. 피스톤은 곧은 자 꼬치 두 줄 사이에 넣어요. {H_F} 꼬치 앞에 2 mm 멈춤 고리를 1개 끼워요.",
        f"홈 받침 D를 앞에서 대어 B 핀이 긴 홈에 들어가게 하고, 아래쪽 30 mm 꼬치 6개를 {', '.join(H_SL[:6])} 구멍에 앞에서 꽂아요.",
        f"위쪽 30 mm 꼬치 6개를 {', '.join(H_SL[6:])} 구멍에 앞에서 꽂아 홈 받침을 뒤판에 단단히 붙여요.",
        "오른쪽 손잡이 기둥을 잡고 천천히 올렸다 내렸다 해요. B 핀은 홈 속에서 옆으로 미끄러지고, 피스톤은 양쪽 꼬치 줄과 같은 틈을 지키며 곧게 오르내려요.",
    ],
    ask=["손잡이를 움직일 때 B 핀은 옆으로, C는 위아래로 움직여요. 반지름 막대의 끝 A는 어떤 길을 갈까요?",
         "F에서 A까지의 길이가 A에서 C까지와 다르면 피스톤은 어떻게 될까요? 꼬치 줄과의 틈을 생각해 봐요."],
    simplify=[
        "김(증기)과 위쪽의 크랭크, 연결 막대는 뺐어요. 크랭크로 돌리면 어떤 자리에서는 손가락이 세게 눌릴 수 있어서, 반지름 막대를 늘려 만든 손잡이를 올렸다 내려요.",
        f"구멍 격자에 맞춰 F는 {H_F}로 정했어요. F에서 A, A에서 B, A에서 C는 {A:g} mm(모델 32 mm)예요.",
        f"홈에서 미끄러지는 것이 잘 보이게 막대를 더 많이 기울여요. 기울기는 {T0:g}도에서 {T1:g}도(모델은 F 높이를 4도 넘어선 자리에서 21도까지)이고, B 핀은 {SLIDE:.0f} mm, 피스톤은 {STROKE:.0f} mm 움직여요. 그래서 C가 F 높이를 지나가지는 않아요. 홈의 두 끝이 멈춤이에요.",
        "판화에서는 홈 D가 막대 뒤의 받침이지만, 여기서는 B 핀의 앞 끝이 보이게 홈 받침을 막대 앞에 두었어요. 미끄럼쇠(홈 속 네모 조각) 대신 막대와 한 몸인 둥근 핀이 미끄러져요.",
        "판화의 둥근 큰 틀은 빼고 뒤판을 틀로 써요. 실린더와 누르개는 빼고, 피스톤 양옆에 꼬치를 세로 두 줄로 꽂아 곧은 자로 써요. 꼬치는 피스톤에 닿지 않아요(한쪽 틈 1.5 mm).",
        "피스톤 막대는 C 핀에 매달려 늘어져요. 곧게 움직이게 하는 것은 꼬치 줄이 아니라 막대들이에요.",
        "핀 구멍에는 조금씩 놀이가 있어 피스톤이 옆으로 1 mm 안쪽에서 흔들릴 수 있어요.",
        "손을 놓으면 피스톤 무게 때문에 아래로 내려가 멈춰요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "긴 홈과 B 핀이 뻑뻑하면 홈 안쪽의 첫 층 테두리를 깎아요. 막대가 뻑뻑하면 구멍 안을 꼬치로 몇 번 돌려 다듬어요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 무게와 힘 ═════════════════
def mass_g(m):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 무게 g"""
    b, out = m.bounding_box(), 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            out += (g.area - (0.0 if min(z - b[2], b[5] - z) < 1.0 else 0.85 * g.buffer(-X.WALL).area)) * 0.5
    return out * RHO


@lru_cache(None)
def weights():
    """몸마다 (무게 N, 제 좌표의 무게중심)"""
    out = {}
    for nm, m, pl in (("bc", bc_local(), bc_plan()), ("rbar", rbar_local(), rbar_plan()), ("piston", piston_local(), piston_plan())):
        out[nm] = (mass_g(m) * G9, (pl.centroid.x, pl.centroid.y))
    return out


BODIES = ["bc", "rbar"]
JOINT_K = 3.0                                          # 핀이 앞뒤로 어긋난 비틀림까지 쳐서 관절 마찰을 3배로 봄
R_J = K.TURN_D / 2


def solve(t, mu, way, extra=1.0, weigh=True):
    """평면 평형(마찰 되풀이). way: +1 손잡이를 올림(기울기가 커지고 C 는 내려감), -1 내림. extra: C 가 가는 쪽을 막는 짐 N.
    F 의 마찰은 빼고 셈(따로). 돌려줌 (F 둘레에 way 쪽으로 드는 돌림힘 N mm, A 핀이 반지름 막대에 주는 힘). 안 풀리면(잠김) (inf, None)"""
    s, W = state(t), weights()
    at = {"bc": s["B"], "rbar": FF}
    ang_ = {"bc": -t, "rbar": 180.0 + t}
    w = {"bc": -way, "rbar": way}
    vB = way * math.sin(t * DEG)
    vC = -way * math.cos(t * DEG)
    hang = (-W["piston"][0] if weigh else 0.0) - math.copysign(extra, vC)
    frA, fb = 0.0, 0.0
    for it in range(400):
        M, q = np.zeros((6, 6)), np.zeros(6)

        def add(body, col, F, p):
            i = 3 * BODIES.index(body)
            M[i:i + 3, col] += (F[0], F[1], (p[0] * F[1] - p[1] * F[0]) / 50.0)

        def load(body, F, p):
            i = 3 * BODIES.index(body)
            q[i:i + 3] -= (F[0], F[1], (p[0] * F[1] - p[1] * F[0]) / 50.0)
        add("bc", 0, (1, 0), s["A"])
        add("bc", 1, (0, 1), s["A"])
        add("rbar", 0, (-1, 0), s["A"])
        add("rbar", 1, (0, -1), s["A"])
        add("rbar", 2, (1, 0), FF)
        add("rbar", 3, (0, 1), FF)
        add("bc", 4, (0, 1), s["B"])                   # 홈의 위아래 면이 B 핀을 미는 힘
        M[5, 5] = 1.0 / 50.0                           # 반지름 막대에 거는 돌림힘
        for body in BODIES:
            if weigh:
                c, r = W[body][1], ang_[body] * DEG
                load(body, (0, -W[body][0]), (at[body][0] + c[0] * math.cos(r) - c[1] * math.sin(r), at[body][1] + c[0] * math.sin(r) + c[1] * math.cos(r)))
        load("bc", (0, hang), s["C"])
        load("bc", (fb, 0.0), s["B"])
        mA = -math.copysign(frA, w["bc"] - w["rbar"])  # A 핀의 마찰(막대 B·C 에)
        q[2] -= mA / 50.0
        q[5] += mA / 50.0
        q[2] -= -math.copysign(mu * JOINT_K * abs(hang) * R_J, w["bc"]) / 50.0      # 피스톤은 안 돌고 막대 B·C 만 돎
        x = np.linalg.solve(M, q)
        nA = mu * JOINT_K * math.hypot(x[0], x[1]) * R_J
        nfb = -math.copysign(mu * abs(x[4]), vB)
        diff = abs(nfb - fb) + abs(nA - frA) / 10
        frA, fb = (frA + nA) / 2, (fb + nfb) / 2
        if not np.isfinite(x).all() or abs(x[5]) > 1e5:
            return math.inf, None
        if it > 5 and diff < 1e-7:
            return way * float(x[5]), (-float(x[0]), -float(x[1]))
    return math.inf, None


def linkage_lock():
    """손잡이를 움직이는 힘이 끝없이 커지기 시작하는 마찰 계수(가장 나쁜 자세, 손 짐 1 N 만 보고 무게는 뺌): (값, 기울기)"""
    worst = (4.0, 0.0)
    for t in np.linspace(T0, T1, 27):
        for way in (1.0, -1.0):
            base = solve(float(t), 0.0, way, weigh=False)[0]
            lo, hi = 0.0, 4.0
            for _ in range(10):
                m = (lo + hi) / 2
                T = solve(float(t), m, way, weigh=False)[0]
                ok = math.isfinite(T) and 0 < T < 20 * max(abs(base), HR)
                lo, hi = (m, hi) if ok else (lo, m)
            if lo < worst[0]:
                worst = (lo, float(t))
    return worst


J_F = X.Journal((Z10, Z10 + 2.0), (Z_HUB - 2.0, Z_HUB), (K.TURN_D / 2, K.TURN_D / 2), 5.0, 5.0)


def hands(way=1.0):
    return X.pushes((HR, 0.0, Z_HEND - 7.5), (HR, 0.0, Z_HEND), (0.0, way, 0.0))


@lru_cache(None)
def hand_table():
    """마찰마다 {경우: 손 힘}(기울기 14자세, 두 방향 가운데 가장 큰 값)"""
    out = {}
    for mu in X.MUS:
        worst = {}
        for t in POSES:
            for way in (1.0, -1.0):
                T, F = solve(t, mu, way)
                if F is None:
                    return {m: {"잠김": math.inf} for m in X.MUS}
                c, sn = math.cos(-t * DEG), math.sin(-t * DEG)
                f = (c * F[0] - sn * F[1], sn * F[0] + c * F[1], 0.0)          # 손잡이를 +x 로 놓은 좌표로
                got = X.turn_need(J_F, mu, hands(way), loads=[(f, (0.0, 0.0, (Z10 + Z11) / 2))], torque=max(T, 0.0))
                for k, v in got.items():
                    worst[k] = max(worst.get(k, 0.0), v)
        out[mu] = worst
    return out


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    mid1, mid2, mid3 = (Z10 + Z11) / 2, (Z20 + Z21) / 2, (Z30 + Z31) / 2
    sk_w = math.pi * d ** 3 / 32
    push = 10.0
    stop = push * HR / (2 * A * math.sin(T0 * DEG))     # 손잡이를 밀어 홈 끝에 닿았을 때 B 핀에 걸리는 힘
    tube = lambda D, di: math.pi * (D ** 4 - di ** 4) / (32 * D)                # noqa: E731
    out = [("손잡이 기둥 밑동(10 뉴턴으로 끝에서 밀 때, 속 꼬치는 안 셈)", push * (Z_HEND - Z_HA) / tube(H_POST, K.FIT_D), X.LIM_X),
           ("손잡이 팔 앞뒤 굽힘(손잡이를 10 뉴턴으로 뒤로 누를 때)", push * HR / (W_HA * (Z_HA - Z10) ** 2 / 6), X.LIM_P),
           ("F 꼬치(손잡이를 10 뉴턴으로 끝에서 밀 때)", push * (Z_HEND) / sk_w, X.LIM_SK),
           ("F 꼬치(반지름 막대를 50 뉴턴으로 누를 때)", X.skewer(H, mid1, d, "외팔"), X.LIM_SK),
           ("A 핀(두 층 사이 50 뉴턴)", X.skewer(H, mid2 - mid1, d, "외팔"), X.LIM_SK),
           ("C 핀(두 층 사이 50 뉴턴)", X.skewer(H, mid2 - mid1, d, "외팔"), X.LIM_SK),
           ("B 핀 밑동(막대 B 끝을 50 뉴턴으로 누를 때, 홈 가운데까지)", X.post_stress(H * (mid3 - Z21), PIN_D / 2), X.LIM_X),
           ("B 핀 밑동(손잡이를 밀어 홈 끝에 닿았을 때)", X.post_stress(stop * (mid3 - Z21), PIN_D / 2), X.LIM_X),
           ("홈 받침 다리(홈 받침을 50 뉴턴으로 옆으로 밀 때, 다리 둘이 나눔)", X.post_stress(H / 2 * Z30, POST_R, K.FIT_D / 2), X.LIM_X)]
    for nm, ln, w, t in (("반지름 막대", A, W_RB, Z11 - Z10), ("막대 B·C", 2 * A, W_BC, Z21 - Z20)):
        out.append((f"{nm} 앞뒤 굽힘(가운데를 10 뉴턴으로 누를 때)", 10.0 * ln / 4 / (w * t ** 2 / 6), X.LIM_P))
    for nm, w, t in (("반지름 막대 A 눈", 2 * R_RB - K.FIT_D, Z11 - Z10), ("막대 B·C", 2 * R_BC - K.TURN_D, Z21 - Z20), ("피스톤 막대 눈", 2 * PIS_HW - K.TURN_D, Z11 - Z10)):
        out.append((f"{nm} 핀 구멍 둘레(50 뉴턴으로 당길 때)", X.KT_HOLE * H / (w * t), X.LIM_P))
    out.append(("피스톤 막대 당김(50 뉴턴)", H / (ROD_W * (Z11 - Z10)), X.LIM_P))
    out.append(("홈 띠 앞뒤 굽힘(홈 가운데를 10 뉴턴으로 누를 때, 홈 위아래 살만)", 10.0 * (max(x for x, _ in post_xy()) - min(x for x, _ in post_xy())) / 4 / ((20.0 - SLOT_W) * (Z31 - Z30) ** 2 / 6), X.LIM_P))
    return out


def pulls():
    pl = plate_outline()
    x0, y0, x1, y1 = pl.bounds
    pts = [(x, y, Z31) for x in (x0, x1) for y in (y0, y1)] + [(BX0, FF[1], Z31), (BX1, FF[1], Z31)]
    return X.anchor_pull(posts_plan(), post_xy(), {"홈 받침 D": pts})


# ═════════════════ 끼임 ═════════════════
PIN_R = 11.0                                           # 핀으로 이어진 짝은 핀 가운데에서 이 반지름 안만 뺌


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    r_ = circ(K.RING_OD / 2)
    return {"반지름 막대": ("F", fat(rbar_outline()), Z11),
            "F 통": ("F", fat(circ(HUB_R)), Z_HUB),
            "손잡이 기둥": ("F", fat(circ(H_POST / 2, (-HR, 0))), Z_HEND),
            "막대 B·C": ("Q", fat(bc_outline()), Z21),
            "B 핀": ("Q", fat(circ(PIN_D / 2)), Z31),
            "A 앞 고리": ("Q", fat(affinity.translate(r_, A, 0.0)), Z21 + 2.05),
            "C 앞 고리": ("Q", fat(affinity.translate(r_, 2 * A, 0.0)), Z21 + 2.05),
            "피스톤": ("H", fat(piston_outline()), Z11),
            "곧은 자": ("fix", fat(unary_union([circ(K.SKEWER_D / 2, c) for c in ru_xy()])), -K.BOARD_T + SK_RU),
            "홈 받침 D": ("fix", fat(plate_outline().difference(slot_line().buffer(SLOT_W / 2, 32))), Z31),
            "F 앞 고리": ("fix", fat(circ(K.RING_OD / 2, FF)), Z_HUB + 2.05),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


# 핀으로 이어진 짝: (몸, 그 좌표의 핀 자리) 둘. 핀 둘레 반지름 PIN_R 안을 두 몸에서 도려내고 따로 셈
PINNED = [("A 핀", ("반지름 막대", (A, 0.0)), ("막대 B·C", (A, 0.0))),
          ("C 핀", ("막대 B·C", (2 * A, 0.0)), ("피스톤", (0.0, 0.0)))]


def pinch_skip():
    out = {frozenset(q[1:][i][0] for i in (0, 1)): "핀으로 이어진 짝: 따로 셈(핀 둘레 반지름 11 만 뺌)" for q in PINNED}
    own = "제 축에 끼운 고리와 통"
    for q in (("A 앞 고리", "반지름 막대"), ("C 앞 고리", "피스톤"), ("F 앞 고리", "F 통"), ("F 앞 고리", "반지름 막대")):
        out[frozenset(q)] = own
    out[frozenset(("B 핀", "홈 받침 D"))] = "홈 속을 한쪽 0.2 mm 틈으로 미끄러지는 핀이라 손가락이 못 들어감"
    out[frozenset(("막대 B·C", "홈 받침 D"))] = f"받침 뒷면(z {Z30:g})이 막대 앞면(z {Z21:g})보다 {Z30 - Z21:.1f} mm 앞이라 앞뒤로 어긋나고 손가락(지름 10·16)이 사이에 못 들어감(받침 다리와 막대는 따로 셈)"
    return out


def loop_path():
    def fn(t, e):
        s = state(t)
        return {"F": (180.0 + t, FF), "Q": (-t, s["B"]), "H": (0.0, s["C"])}
    return X.Path("손잡이를 끝에서 끝까지 올렸다 내림", fn, T0, T1, "swing", hand=[("F", (-HR, 0.0))], same="핀 사이 길이로만 정해지고 뽑기 오차에 안 바뀜")


WHY_PLAY = "핀 구멍 놀음 0.2 mm 는 윤곽 오차 0.3 mm 안"


def pinch_bodies_main(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    out = pinch_bodies(e)
    out["홈 받침 다리"] = ("fix", fat(posts_plan()), Z30)        # 막대 B·C 와 같은 높이의 다리는 받침 판과 따로 셈
    return out


@lru_cache(None)
def nip():
    skip = pinch_skip()
    return X.Pinch(pinch_bodies_main, [loop_path()], skip=skip, no_play={g: WHY_PLAY for g in "FQH"}, rules=True, confirm=X.no_finger(solids_for_finger))


@lru_cache(None)
def pin_pinch(i):
    _, (a, pa), (b, pb) = PINNED[i]

    def bodies(e):
        all_ = pinch_bodies(e)
        return {n: (all_[n][0], all_[n][1].difference(circ(PIN_R, p)), all_[n][2]) for n, p in ((a, pa), (b, pb))}
    return X.Pinch(bodies, [loop_path()], no_play={g: WHY_PLAY for g in "FQH"}, rules=True, confirm=X.no_finger(solids_for_finger))


def solids_for_finger(path, t, e):
    return [*statics().values(), *movers(min(max(t, T0), T1)).values()]


# ═════════════════ 검사 ═════════════════
def seen():
    def along(kind, xs, ys):
        def f(t):
            s = state(t)
            c, a, z = {"bc": (s["B"], -t, Z21), "rbar": (FF, 180 + t, Z11)}[kind]
            return [np.array([*mv(Point(x, y), a, c).coords[0], z + 0.05]) for x in xs for y in ys]
        return f

    def pin(t):
        B = state(t)["B"]
        return [np.array([B[0] + r * math.cos(a * DEG), B[1] + r * math.sin(a * DEG), Z31 + 0.05]) for r in (1.5, 3.2) for a in range(0, 360, 45)]

    def pis(t):
        C = state(t)["C"]
        return [np.array([C[0] + x, C[1] + y, Z11 + 0.05]) for x in (-4.5, -2.5, 0.0, 2.5, 4.5) for y in np.arange(PIS_Y0 + 1.5, -6.0, 3.5)]

    def rulers(t):
        return [np.array([c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG), -K.BOARD_T + SK_RU + 0.05]) for c in ru_xy() for r in (0.8, 1.8) for a in range(0, 360, 45)]

    def solids(t):
        return [m for k, m in {**statics(), **movers(t)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.0, 1.72, 5.4), (-0.05, 1.72, 0.05), (0.0, 80.0, 12.0), 50.0)
    items = {"홈 속 B 핀": pin, "피스톤": pis, "곧은 자 꼬치": rulers, "반지름 막대": along("rbar", np.arange(8.0, A - 6, 5.0), (-3.0, 3.0)),
             "막대 B·C": along("bc", np.arange(8.0, 2 * A - 8, 7.0), (-4.5, 4.5))}
    return X.seen(items, solids, [float(t) for t in np.linspace(T0, T1, 5)], eye)


def play_dev():
    """핀과 홈의 놀음만큼 길이와 홈 높이가 달라질 때 C 가 곧은 선에서 벗어나는 가장 큰 값 mm"""
    p, q, worst = (K.TURN_D - K.SKEWER_D) / 2, (SLOT_W - PIN_D) / 2, 0.0
    for t in POSES:
        cy = state(t)["C"][1]
        for df in (-p, p):
            for da in (-p, p):
                for db in (-q, q):
                    fa, ab, by = A + df, A + da, FF[1] + db

                    def c_of(bx):
                        dx, dy = FF[0] - bx, FF[1] - by
                        d = math.hypot(dx, dy)
                        u = (ab * ab - fa * fa + d * d) / (2 * d)
                        h = math.sqrt(max(ab * ab - u * u, 0.0))
                        cand = [(bx + u * dx / d - sg * h * dy / d, by + u * dy / d + sg * h * dx / d) for sg in (-1, 1)]
                        Am = min(cand, key=lambda r: r[1])
                        k = (ab + A) / ab
                        return (bx + (Am[0] - bx) * k, by + (Am[1] - by) * k)
                    b0 = state(t)["B"][0]
                    lo, hi = b0 - 3.0, b0 + 3.0                      # B 가 오른쪽일수록 C 가 내려감
                    for _ in range(40):
                        m = (lo + hi) / 2
                        lo, hi = (m, hi) if c_of(m)[1] > cy else (lo, m)
                    worst = max(worst, abs(c_of((lo + hi) / 2)[0] - XC))
    return worst


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    used = [H_F, *H_RU, *H_SL]
    S0 = statics()
    rows.add("자리: 꼬치가 뒤판 구멍에(겹치는 구멍 없음), 홈 받침이 바닥판 위이고 뒤판 위 끝 안", all(K.name_of(*K.hole(h)) == h for h in used) and len(set(used)) == len(used)
             and plate_outline().bounds[1] >= K.BASE_TOP and plate_outline().bounds[3] <= K.BOARD_Y[1]
             and all(plate_outline().contains(K.fit_hole(*c).buffer(K.MIN_WALL - 0.01)) for c in post_xy()),
             f"F {H_F}, 곧은 자 {', '.join(H_RU)}, 홈 받침 {', '.join(H_SL)}. 홈 받침 높이 {plate_outline().bounds[1]:g}에서 {plate_outline().bounds[3]:g}")
    dev = max(abs(s["C"][0] - XC) for s in FINE)
    lens = max(max(abs(math.dist(FF, s["A"]) - A), abs(math.dist(s["A"], s["B"]) - A), abs(math.dist(s["A"], s["C"]) - A)) for s in FINE)
    ax = np.ptp([s["A"][0] for s in FINE])
    rows.add("요점: F에서 A, A에서 B, A에서 C가 모두 같고 C는 F를 지나는 세로선 위, A는 F 둘레의 둥근 길", lens < 1e-9 and dev < 1e-9 and ax > 8,
             f"길이 어긋남 {lens:.1e} mm({len(FINE)}자세), 곧은 선에서 벗어남 {dev:.1e} mm. 세 길이 {A:g} mm, A 는 좌우로 {ax:.1f} mm 둥글게 감. 모델의 0.64 단위(32 mm)를 40 mm 로")
    rows.add("요점: B 핀이 홈 속을 옆으로 눈에 띄게 미끄러지고 피스톤이 곧게 오르내림", SLIDE >= 15 and STROKE >= 30,
             f"B 핀 {SLIDE:.1f} mm(x {BX0:.1f}에서 {BX1:.1f}), C {STROKE:.1f} mm(높이 {CY_LO:.1f}에서 {CY_HI:.1f}), 막대 기울기 {T0:g}에서 {T1:g}도")
    sl = slot_line().buffer(SLOT_W / 2, 32)
    ok_slot = all(sl.buffer(1e-6).contains(circ(PIN_D / 2, s["B"])) for s in FINE)
    pin_at = lambda x: cyl(PIN_D / 2, Z30, Z31, (x, FF[1]))                    # noqa: E731
    e0, e1 = X.hit(pin_at(BX0 - 0.6), S0["홈 받침 D"]), X.hit(pin_at(BX1 + 0.6), S0["홈 받침 D"])
    rows.add("B 핀이 홈 안에 있고(한쪽 틈 0.2 mm) 홈의 두 끝이 멈춤", ok_slot and abs((SLOT_W - PIN_D) / 2 - 0.2) < 1e-9 and min(e0, e1) > 0.05,
             f"홈 폭 {SLOT_W:g}, 핀 지름 {PIN_D:g}, 홈 길이 {SLIDE + SLOT_W:.1f}. 두 끝에서 0.6 mm 더 가면 {e0:.2f}, {e1:.2f} 세제곱 mm 겹침(막힘)")
    pd = play_dev()
    rows.add("놀음을 넣어도 피스톤이 곧은 자 꼬치에 안 닿음", pd + 0.3 < GAP, f"핀 구멍 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm, 홈 0.2 mm 놀음이면 옆으로 최대 {pd:.2f} mm, 꼬치 틈 {GAP:g}(뽑기 오차 몫 0.3 을 남김)")
    pb = [CY_LO + PIS_Y0, CY_HI + PIS_Y1]
    ys = [c[1] for c in ru_xy()]
    rows.add("피스톤은 바닥판에 안 닿고 곧은 자 꼬치가 왕복 전체를 덮음", pb[0] - K.BASE_TOP >= 5.0 and min(ys) <= pb[0] + 10 and max(ys) >= pb[1] - 10,
             f"피스톤 아래 끝 가장 낮을 때 {pb[0]:.1f}(바닥판 윗면 {K.BASE_TOP:g}), 위 끝 가장 높을 때 {pb[1]:.1f}, 꼬치 높이 {min(ys):g}에서 {max(ys):g}. 피스톤 폭 {2 * PIS_HW:.1f}")
    worst = (99.0, "")
    for t in POSES:
        others = {k: v for k, v in {**S0, **movers(t)}.items() if k not in ("손잡이 속심", "반지름 막대")}
        others["반지름 막대 몸"] = place(rbar_body(), 180 + t, FF)
        g = X.finger_gap(state(t)["H"], H_POST / 2, Z_HEND, others)
        worst = min(worst, g)
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞, 쥔 손가락이 다른 것과 떨어짐", HR >= 18 and Z_HEND >= Z31 + 10 and worst[0] >= X.FING_NEED,
             f"반지름 {HR:g} mm, 앞 끝 {Z_HEND:g}(다른 것의 가장 앞 {Z31:g}), 손가락 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    tl = {**{f"올림 {k}": v for k, v in X.turn_lock(J_F, hands(1.0)).items()}, **{f"내림 {k}": v for k, v in X.turn_lock(J_F, hands(-1.0)).items()}}
    lk = linkage_lock()
    rows.add(*X.lock_row({"F 축(손 힘의 비틀림)": tl, "링크와 홈(관절 마찰 3배)": {f"기울기 {lk[1]:g}도": lk[0]}}))
    rows.add(*X.hand_row({"손잡이 올리고 내리기(1 뉴턴 짐은 피스톤에)": hand_table()}))
    pj = [f"pin_pinch({i}).run(0, 1)" for i in range(len(PINNED))]
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), *pj])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 막대, 홈 받침과 다리, 곧은 자, 고리, 바닥판")
    for i, (pin_, (a_, _), (b2, _)) in enumerate(PINNED):
        rows.pinch(pin_pinch(i).merge([J[pj[i]]]), f"손가락 끼임, {pin_}으로 이어진 {a_}과 {b2}(핀 둘레 반지름 {PIN_R:g} 만 뺌)")
    rows.stress(stress_rows(), note="손잡이를 움직이는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴, 가는 막대를 손가락으로 누르는 힘은 10 뉴턴")
    rows.pegs(pulls(), len(H_SL))
    v, who, n = X.overlap(statics(), movers, [float(t) for t in np.linspace(T0, T1, 27)])
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세, 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    S, m = statics(), movers(ASM)
    f, b_ = (0, 0, 1), (0, 0, -1)
    stop = {"반지름 막대 앞": X.first_stop(m["반지름 막대"], [S["F 앞 고리"]], f), "반지름 막대 뒤": X.first_stop(m["반지름 막대"], [S["F 뒤 고리"]], b_),
            "막대 B·C 앞": X.first_stop(m["막대 B·C"], [m["A 앞 고리"], m["C 앞 고리"]], f), "막대 B·C 뒤": X.first_stop(m["막대 B·C"], [m["A 사이 고리"], m["C 사이 고리"]], b_),
            "피스톤 앞": X.first_stop(m["피스톤"], [m["C 사이 고리"]], f), "피스톤 뒤": X.first_stop(m["피스톤"], [m["C 뒤 고리"]], b_)}
    rows.add("안 빠짐: 고리와 턱이 앞뒤를 모두 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.02 and t < 0.8 for t, w in stop.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()))
    # 조립
    z, back = (0, 0, 1), (0, 0, -1)
    hand1 = X.assembly([m["반지름 막대"]], [("손잡이 속심", m["손잡이 속심"], z, 30), ("A 꼬치", m["A 핀 꼬치"], back, 20), ("A 사이 고리", m["A 사이 고리"], z, 25),
                                       ("막대 B·C", m["막대 B·C"], z, 25), ("A 앞 고리", m["A 앞 고리"], z, 25)])
    hand2 = X.assembly([m["막대 B·C"]], [("C 꼬치", m["C 핀 꼬치"], z, 30), ("C 사이 고리", m["C 사이 고리"], back, 25), ("피스톤", m["피스톤"], back, 25),
                                       ("C 뒤 고리", m["C 뒤 고리"], back, 25), ("C 앞 고리", m["C 앞 고리"], z, 25)])
    unit = m["반지름 막대"]
    for k in ("손잡이 속심", "A 핀 꼬치", "A 사이 고리", "막대 B·C", "A 앞 고리", "C 핀 꼬치", "C 사이 고리", "피스톤", "C 뒤 고리", "C 앞 고리"):
        unit += m[k]
    todo = [*((f"곧은 자 꼬치 {h}", S[f"곧은 자 꼬치 {h}"], z, 30) for h in H_RU),
            ("F 꼬치", S["F 꼬치"], z, 30), ("F 뒤 고리", S["F 뒤 고리"], z, 30), ("이어 놓은 링크", unit, z, 45), ("F 앞 고리", S["F 앞 고리"], z, 30),
            ("홈 받침 D", S["홈 받침 D"], z, 40), *((f"홈 받침 꼬치 {h}", S[f"홈 받침 꼬치 {h}"], z, 40) for h in H_SL)]
    od = hand1 + hand2 + X.assembly([S["뒤판"], S["바닥판"]], todo)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(손에 들고 잇는 순서와 뒤판에 거는 순서)", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    proud = {"손잡이": Z_HEND, "C 핀": Z_C0 + SK_C, "F": SK_F - K.BOARD_T, "곧은 자": SK_RU - K.BOARD_T, "홈 받침": SK_SL - K.BOARD_T}
    cover = {"F": SK_F - K.BOARD_T >= Z_HUB + 2.05, "A": Z_A0 <= Z10 + 0.01 and Z_A0 + SK_A >= Z21 + 2.05, "C": Z_C0 <= 0.5 and Z_C0 + SK_C >= Z21 + 2.05,
             "손잡이": Z_HEND - SK_HA >= Z10 and Z_HEND - SK_HA <= Z_HUB, "곧은 자": Z11 + 1 <= SK_RU - K.BOARD_T <= Z20 - 0.3, "홈 받침": Z31 <= SK_SL - K.BOARD_T <= Z31 + 4}
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 뒤판 앞 60 mm 이내, 고리와 부품에 끝까지 걸리고 지나가는 막대에 안 닿음",
             all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and max(proud.values()) <= 60 and all(cover.values()),
             f"{CUT_TXT}. 뒤판 앞으로 " + ", ".join(f"{k} {v:g} mm" for k, v in proud.items()) + (". 틀림 " + ",".join(k for k, v in cover.items() if not v) if not all(cover.values()) else ""))
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_ = [(int(a_), int(b)) for t_ in [T[0].split("다듬어요.")[1], *T[1:]] for a_, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((n_, sum(c_ for p_, c_ in used_ if p_ == n_)) for n_ in {p_ for p_, _ in used_})
    rings_text = sum(t_.count("2 mm 멈춤 고리") for t_ in T)
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts if "모델" not in t_)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == set(used)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5에서 9개", ok,
             "맞음" if ok else f"틀림 {bad} {cut} {tally} {named ^ set(used)} 고리 말 {rings_text}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"반지름": ("#93c5fd", "#1e3a8a"), "피스톤": ("#e5e7eb", "#111827"), "BC": ("#fde68a", "#92400e"), "홈": ("#bbf7d0", "#166534")}
ORDER = ("반지름", "피스톤", "BC", "홈")


def front(t):
    """앞에서 본 모양"""
    s = state(t)
    return {"반지름": mv(rbar_plan(), 180 + t, FF), "피스톤": mv(piston_plan(), 0, s["C"]), "BC": mv(bc_plan(), -t, s["B"]), "홈": plate_plan()}


def draw_assembly():
    f = K.Fig(1300, 1020)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "오른쪽 손잡이를 올렸다 내리면 B 핀은 초록 홈 속에서 옆으로, C와 피스톤은 곧게 위아래로 움직여요. 흐린 모양은 두 끝 자세예요", "s", "start", px=True)
    s_ = 4.6
    f.at(590, 945, s_)
    f.board(cols=("A", "R"), rows=(1, 15))
    f.path(box(-108, 0, 80, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    for t in (T0, T1):
        g = front(t)
        for k in ("반지름", "피스톤", "BC"):
            f.path(g[k], *COL[k], 1.0, 0.22)
    g = front(ASM)
    for k in ORDER:
        f.path(g[k], *COL[k], 1.0, 0.6 if k == "홈" else 0.95)
    st = state(ASM)
    f.path(circ(PIN_D / 2, st["B"]), "#fde68a", "#92400e", 1.6)
    f.path(circ(H_POST / 2, st["H"]).difference(circ(K.SKEWER_D / 2, st["H"])), "#93c5fd", "#1e3a8a", 1.6)
    for name, (x, y) in [(H_F, FF), *zip(H_RU, ru_xy()), *zip(H_SL, post_xy())]:
        f.skewer_end(x, y, name="")
        dx = -7 if name in H_RU[:3] else (7 if name in H_RU else 0)
        f.text(x + dx, y - 1.2 if dx else y + 5.5, name, "hn")
    for k in ("A", "C", "H"):
        f.skewer_end(*st[k], name="")
    B, Am, C, H = st["B"], st["A"], st["C"], st["H"]
    f.text(B[0], B[1] + 10, "B", "t")
    f.text(Am[0] - 3, Am[1] - 9, "A", "t")
    f.text(C[0] + 9, C[1] + 3, "C", "t")
    f.text(FF[0] - 2, FF[1] + 11, "F", "t")
    f.line(BX0, FF[1] + 16, BX1, FF[1] + 16, "arr", True, True)
    f.line(XC + 22, CY_LO, XC + 22, CY_HI, "arr", True, True)
    f.arc_arrow(FF[0], FF[1], HR + 10, T0, T1)
    f.label(H[0] + 3, H[1] + 2, 68, 152, "손잡이 기둥", "start")
    f.label((FF[0] + H[0]) / 2, (FF[1] + H[1]) / 2, 68, 134, "반지름 막대 F·A", "start")
    f.label(C[0] + 3, C[1] - 18, 68, 50, "피스톤 막대와 피스톤", "start")
    f.label(ru_xy()[-2][0], ru_xy()[-2][1], 68, 30, "곧은 자(꼬치 두 줄)", "start")
    f.label((Am[0] + C[0]) / 2, (Am[1] + C[1]) / 2, -20, 18, "막대 B·C", "end")
    f.label(-75, 152, -40, 184, "홈 받침 D(긴 홈)", "start")
    for i, t in enumerate((f"F에서 A = A에서 B = A에서 C = {A:g} mm", f"B 핀이 홈 속에서 {SLIDE:.0f} mm 미끄러짐", f"피스톤이 {STROKE:.0f} mm 오르내림",
                           f"꼬치: {CUT_TXT}", "멈춤 고리: 2 mm 7개")):
        f.text(20, 70 + 16 * i, t, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 940)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"bc": (330, 180, 4.2), "rbar": (880, 180, 4.2), "piston": (200, 470, 4.5), "slot": (750, 560, 3.6)}
    more = {"bc": [f"B에서 A {A:g}, A에서 C {A:g}", f"B 핀 지름 {PIN_D:g}"], "rbar": [f"F에서 A {A:g}, F에서 손잡이 {HR:g}", f"손잡이 지름 {H_POST:g}"],
            "piston": [f"피스톤 폭 {2 * PIS_HW:.1f}"], "slot": [f"홈 폭 {SLOT_W:g}, 길이 {SLIDE + SLOT_W:.1f}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 3, hw, -hh - 3, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5] - b[2]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 46 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 890, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 7개.",
                     "더 살 것은 없어요. 뽑을 부품은 하나씩 네 가지예요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    s = state(ASM)
    link = [q["반지름"], q["피스톤"], q["BC"]]
    a1 = [*H_RU, H_F]
    steps = [
        dict(cap=T[0], sk=H_RU),
        dict(cap=T[1], sk=[H_F], sk_old=H_RU),
        dict(cap=T[2], new=[q["반지름"], q["BC"]], sk_old=a1),
        dict(cap=T[3], new=[q["피스톤"]], old=[q["반지름"], q["BC"]], sk_old=a1),
        dict(cap=T[4], old=link, sk_old=a1),
        dict(cap=T[5], new=[q["홈"]], old=link, sk=H_SL[:6], sk_old=a1),
        dict(cap=T[6], old=[q["홈"], *link], sk=H_SL[6:], sk_old=[*a1, *H_SL[:6]]),
        dict(cap=T[7], old=[q["홈"], *link], sk_old=[*a1, *H_SL],
             arrows=[(BX0, FF[1] + 16, BX1, FF[1] + 16), (XC + 22, CY_LO, XC + 22, CY_HI), (s["H"][0] + 14, s["H"][1] - 14, s["H"][0] + 6, s["H"][1] + 16)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "R"), rows=(1, 15), per_row=4, pw=400,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda solid: dict(kind="ring", t=2, solid=solid)                             # noqa: E731
    return dict(turn=0, view=dict(az=28, el=18), steps=[
        dict(text=T[0], add=[sk_(SK_RU, h, S[f"곧은 자 꼬치 {h}"]) for h in H_RU]),
        dict(text=T[1], add=[sk_(SK_F, H_F, S["F 꼬치"]), rg(S["F 뒤 고리"])]),
        dict(text=T[2], add=[pr("rbar", m["반지름 막대"]), sk_(SK_A, "A 핀", m["A 핀 꼬치"]), rg(m["A 사이 고리"]), pr("bc", m["막대 B·C"]), rg(m["A 앞 고리"]),
                             sk_(SK_HA, "손잡이", m["손잡이 속심"])]),
        dict(text=T[3], add=[sk_(SK_C, "C 핀", m["C 핀 꼬치"]), rg(m["C 뒤 고리"]), pr("piston", m["피스톤"]), rg(m["C 사이 고리"]), rg(m["C 앞 고리"])]),
        dict(text=T[4], add=[rg(S["F 앞 고리"])]),
        dict(text=T[5], add=[pr("slot", S["홈 받침 D"]), *[sk_(SK_SL, h, S[f"홈 받침 꼬치 {h}"]) for h in H_SL[:6]]]),
        dict(text=T[6], add=[sk_(SK_SL, h, S[f"홈 받침 꼬치 {h}"]) for h in H_SL[6:]]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
