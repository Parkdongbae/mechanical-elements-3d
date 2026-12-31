# 425 편심 회전 기관 — 출력만으로 만들기(움직임만, 증기 없음)
# 가운데 꼬치 축에 끼운 편심 바퀴 C 를 앞 손잡이로 돌리면, 그 위에 제 무게로 얹힌 칸막이 D 가 오르내리며
# 통 벽 금 A 와 바퀴 사이의 초승달 빈 곳을 늘 두 방으로 나눠요.
# 통 벽은 손가락이 끼지 않게 판에 새긴 둥근 금이고, D 는 판에 한 몸으로 선 열장(비둘기 꼬리 꼴) 레일을 뒤 홈으로 타요.
# 원본(src/mm507/models/m425.ts, docs/mm507-sheets/425.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 바퀴 각 a(도)는 반시계가 +(원본의 도는 쪽은 시계 방향이라 a 가 작아짐).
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
import stage as ST  # noqa: E402

NO = 425
NAME = "편심 회전 기관"
MODEL = "m425"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_C = "K6"                                             # 바퀴 축
H_PEG = ["G3", "J3", "L3", "O3", "G9", "O9", "I13", "M13", "I15", "M15"]         # 통 판
B = K.hole(H_C)                                        # (0, 70)

E, RC = 9.0, 30.0                                      # 편심 거리, 바퀴 반지름
RN, GAP = 6.0, 0.15                                    # D 둥근 끝 반지름, 그린 틈
R_WALL = E + RC + 0.3                                  # 새긴 통 벽 금의 안쪽 반지름
R_GROOVE = R_WALL + 1.8
R_PLATE = 55.0
R_KNOB_AT, R_KNOB = 16.0, 6.0
WEB_HW, R_SEAT = 8.0, 5.5                             # 손잡이 살의 반폭, 고리가 앉는 구멍

# D (둥근 끝 가운데가 원점)
D_HW, D_TAPER, D_H = 12.0, 10.0, 56.0                  # 반폭, 넓어지는 높이, 위 끝
S0 = 8.8                                               # 뒤 홈의 막힌 아래 끝(위는 열림)
S_PIN = 51.0                                           # 마개 핀
CL = 0.45                                              # 레일과 홈의 옆 틈

# 레일(판에 한 몸)
RW, RNECK, RFLARE = 4.0, 1.0, 3.0                      # 목 반폭, 목 높이, 벌어지는 높이(45도)
K0, K1 = 125.5, 143.5

# ═════════════════ 앞뒤 ═════════════════
Z_PL = 8.9                                             # 판 앞면
Z0 = 9.2                                               # 바퀴, D 뒷면
Z1 = Z0 + 8.0                                          # 바퀴 앞면 17.2
ZD1 = Z0 + 10.0                                        # D 앞면 19.2
Z_KNOB = Z1 + 13.0                                     # 손잡이 앞 끝 30.2
ZRAIL = Z_PL + RNECK + RFLARE                          # 레일 앞면 12.9
ZGR = ZRAIL + CL                                       # 홈 바닥 13.35
ZR0, ZR1 = Z1 + 0.2, Z1 + 2.2                          # 축 고리(손잡이 살 안에 앉음)
SK_AX, SK_PEG, SK_PIN = 25, 15, 15
Z_PIN0 = Z0 + 0.1
Z_PIN1 = Z_PIN0 + SK_PIN                               # 24.3

RHO, G9 = 1.24e-3, 9.81e-3
MU = 0.5


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def rot(g, a, c=(0.0, 0.0)):
    return affinity.rotate(g, a, origin=c)


def mv(g, x, y):
    return affinity.translate(g, x, y)


# ═════════════════ 운동 ═════════════════
def center(a):
    """바퀴 각 a 에서 바퀴 가운데(각 0 = 두꺼운 쪽이 아래)"""
    u = (270.0 + a) * DEG
    return B[0] + E * math.cos(u), B[1] + E * math.sin(u)


def yd(a, e=0.0):
    """D 둥근 끝 가운데의 높이: 바퀴 위에 얹힌 접촉 식"""
    cx, cy = center(a)
    return cy + math.sqrt((RC + RN + GAP + 2 * e) ** 2 - cx ** 2)


Y_STOP = K0 - S0                                       # 손으로 들어 올리면 홈 끝이 레일 아래에 닿는 높이
Y_REST = K1 + K.SKEWER_D / 2 - S_PIN                   # 바퀴가 없을 때 마개 핀이 레일 위에 얹히는 높이


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def disc_outline():
    """바퀴(축이 원점, 각 0). 축 구멍은 빼고"""
    return circ(RC, (0.0, -E), 384)


@lru_cache(None)
def disc_engrave():
    """가장 두꺼운 곳의 자국(통 벽에 닿는 데), 글자 C"""
    mark = LineString([(0.0, -E - RC + 3.6), (0.0, -E - RC + 9.6)]).buffer(1.2, 8)
    letter = ST.SF.text_shape("C", 9.0, 15.0, -E - 4.5, anchor="middle")
    return unary_union([mark, letter])


def web_outline():
    """바퀴 앞의 손잡이 살(축에서 손잡이까지를 메움). 축 둘레는 고리 자리로 비움"""
    return LineString([(0.0, 0.0), (0.0, -R_KNOB_AT)]).buffer(WEB_HW, 48).difference(circ(R_SEAT, n=128))


def knob_outline():
    return circ(R_KNOB, (0.0, -R_KNOB_AT), 96)


@lru_cache(None)
def d_outline():
    body = Polygon([(-RN, 0), (RN, 0), (D_HW, D_TAPER), (D_HW, D_H), (-D_HW, D_H), (-D_HW, D_TAPER)])
    return unary_union([circ(RN, n=384), body])


def rail_section(c=0.0, z_top=ZRAIL):
    """레일 단면 (x, z). c = 옆으로 불린 틈"""
    zn = Z_PL + RNECK
    w = RW + c
    top = w + (z_top - zn)
    return Polygon([(-w, Z_PL - 0.3), (w, Z_PL - 0.3), (w, zn), (top, z_top), (-top, z_top), (-w, zn)])


def along_y(section, y0, y1):
    """(x, z) 단면을 y 방향 y0 에서 y1 까지"""
    return K.prism(section, 0.0, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


@lru_cache(None)
def plate_outline():
    neck = box(-30.0, B[1], 30.0, 176.0).buffer(-3).buffer(3, 8)
    return unary_union([circ(R_PLATE, B, 384), neck])


def port_lines():
    """통 벽 금에서 위로 난 두 길(오른쪽 들어오는 길, 왼쪽 나가는 길)과 화살표. 판에 새김"""
    out = []
    for s in (-1, 1):
        for x in (14.0, 24.0):
            y = B[1] + math.sqrt((R_WALL + 0.9) ** 2 - x * x)
            out.append(LineString([(s * x, y), (s * x, 122.0)]).buffer(0.8, 4))
    for s, tip, tail in ((1, 108.0, 121.0), (-1, 121.0, 108.0)):
        x = s * 19.0
        d = 1.0 if tip > tail else -1.0
        out.append(LineString([(x, tail), (x, tip - d * 2.0)]).buffer(0.6, 4))
        out.append(Polygon([(x - 2.0, tip - d * 4.0), (x + 2.0, tip - d * 4.0), (x, tip)]))
    return unary_union(out)


def turn_mark():
    """아래쪽의 도는 쪽 화살표(시계 방향: 아래에서는 왼쪽으로)"""
    r = R_PLATE - 6.0
    pts = [(B[0] + r * math.cos(a * DEG), B[1] + r * math.sin(a * DEG)) for a in np.linspace(-68, -108, 21)]
    tip = (B[0] + r * math.cos(-116 * DEG), B[1] + r * math.sin(-116 * DEG))
    u = np.subtract(tip, pts[-1])
    u = u / np.linalg.norm(u)
    n = np.array([-u[1], u[0]])
    p = np.array(pts[-1])
    head = Polygon([tuple(p + 3.0 * n), tuple(p - 3.0 * n), tip])
    return unary_union([LineString(pts).buffer(0.9, 4), head])


@lru_cache(None)
def plate_engrave():
    groove = circ(R_GROOVE, B, 384).difference(circ(R_WALL, B, 384))
    gates = unary_union([box(14.8, B[1] + 28, 23.2, B[1] + 46), box(-23.2, B[1] + 28, -14.8, B[1] + 46)])
    letter = ST.SF.text_shape("A", 8.0, -48.5, B[1] - 4.0, anchor="middle")
    return unary_union([groove.difference(gates), port_lines(), turn_mark(), letter])


def holes_xy():
    return [K.hole(h) for h in H_PEG]


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def plate_asm():
    """통 판 + 레일 한 몸(세계 좌표)"""
    m = K.prism(plate_outline(), 0.0, Z_PL) - K.prism(plate_engrave(), Z_PL - 1.0, Z_PL + 1.0)
    m += along_y(rail_section(), K0, K1)
    for c in [B, *holes_xy()]:
        m -= cyl(K.FIT_D / 2, -1.0, 40.0, c, 64)
    return m


@lru_cache(None)
def disc_local():
    """바퀴 + 손잡이 한 몸(축이 원점)"""
    m = K.prism(disc_outline(), Z0, Z1) + K.prism(web_outline(), Z1 - 0.01, ZR1) + cyl(R_KNOB, Z1 - 0.01, Z_KNOB, (0.0, -R_KNOB_AT))
    return m - K.prism(disc_engrave(), Z1 - 0.8, Z1) - cyl(K.TURN_D / 2, 0.0, 60.0)


@lru_cache(None)
def d_local():
    """칸막이(둥근 끝 가운데가 원점). 뒤 홈은 위가 열림, 앞에서 마개 핀 구멍"""
    m = K.prism(d_outline(), Z0, ZD1)
    m -= along_y(rail_section(CL, ZGR), S0, D_H + 2.0)
    return m - cyl(K.FIT_D / 2, Z0 - 1.0, 60.0, (0.0, S_PIN), 64)


def place_disc(a):
    return disc_local().rotate((0, 0, a)).translate((B[0], B[1], 0))


def place_d(y):
    return d_local().translate((0.0, y, 0))


def pin_solid(y):
    return sk((0.0, y + S_PIN), Z_PIN0, Z_PIN1)


def movers(a):
    y = yd(a)
    return {"바퀴": place_disc(a), "칸막이": place_d(y), "마개 핀": pin_solid(y)}


@lru_cache(None)
def statics():
    holes = unary_union([K.fit_hole(*c) for c in [B, *holes_xy()]])
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "통 판": plate_asm(),
         "축 꼬치": sk(B, -K.BOARD_T, -K.BOARD_T + SK_AX),
         "축 고리": ST.ring(ZR1 - ZR0).translate((B[0], B[1], ZR0))}
    for h in H_PEG:
        d[f"판 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


POSES = [float(v) for v in np.linspace(0.0, -360.0, 73)]
ASM = 0.0                                              # 조립 그림의 자세: 두꺼운 쪽이 아래


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="425-plate.stl", label="통 판(새긴 통 벽 A, 두 길, 칸막이 레일이 한 몸)", count=1, make=lambda: flat_make(plate_asm()),
         pose="뒷면을 바닥에 놓고 레일이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 짙은 색"),
    dict(file="425-wheel.stl", label="편심 바퀴 C(손잡이가 한 몸)", count=1, make=lambda: flat_make(disc_local()),
         pose="뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이). 벽 4겹, 밝은 색"),
    dict(file="425-slide.stl", label="칸막이 D(뒤에 레일 홈)", count=1, make=lambda: flat_make(d_local().rotate((180, 0, 0))),
         pose="매끈한 앞면을 바닥에 놓고 뒤 홈이 위를 보게 뽑아요(서포트 없이). 채움 100퍼센트, 빨간색"),
]
SKEWERS = [
    dict(len=SK_AX, count=1, use="편심 바퀴의 축", at=[H_C]),
    dict(len=SK_PEG, count=len(H_PEG), use="통 판을 뒤판에", at=list(H_PEG)),
    dict(len=SK_PIN, count=1, use="칸막이 D 의 마개 핀(D 가 레일에서 흘러내리지 않게)", at=["칸막이"]),
]
RINGS = {2: 1}
BUY = []

CUT_TXT = f"{SK_AX} mm 1개, {SK_PEG} mm {len(H_PEG) + 1}개"

GUIDE = dict(
    principle="둥근 바퀴의 가운데를 비켜서 축에 끼우면(편심) 바퀴가 돌 때 둘레의 높이가 달라져요. 위에 얹힌 칸막이 D 는 바퀴가 높아지면 밀려 올라가고, "
              "바퀴가 낮아지면 제 무게로 내려와 늘 바퀴에 닿아 있어요. 그래서 통 벽과 바퀴 사이의 초승달 모양 빈 곳이 D 와 닿는 점으로 나뉜 두 방이 되고, 한 방은 커지고 다른 방은 작아져요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"통 판을 뒤판에 대고 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요.",
        f"칸막이 D 의 뒤 홈을 레일 아래쪽에서 맞춰 위로 밀어 올려요. D 를 잡은 채 {SK_PIN} mm 꼬치 1개를 D 위쪽 구멍에 앞에서 끝까지 꽂아 마개로 해요. 손을 놓으면 핀이 레일 위에 걸려요. 그다음 {SK_AX} mm 꼬치 1개를 {H_C} 구멍에 끝까지 꽂아요. 이것이 바퀴의 축이에요.",
        "D 를 손가락으로 살짝 들고, 편심 바퀴를 손잡이가 아래로 가게 축에 끼워요. D 를 바퀴 위에 내려놓아요.",
        "멈춤 고리 2 mm 1개를 축 꼬치에 끼워 손잡이 살의 둥근 자리에 넣어요. 바퀴가 부드럽게 돌도록 아주 조금 틈을 남겨요.",
        "손잡이를 잡고 바퀴를 화살표 쪽(시계 방향)으로 천천히 돌려요. D 가 언제 올라가고 내려오는지, D 양쪽의 빈 곳이 어떻게 커지고 작아지는지 봐요.",
    ],
    ask=["바퀴가 한 바퀴 돌 때 D 는 몇 번 오르내릴까요? D 가 움직인 길이는 바퀴 가운데가 축에서 비켜난 거리의 몇 배일까요?",
         "D 가 없다면 초승달 빈 곳은 몇 개의 방이 될까요?",
         "오른쪽 길로 물이나 김을 넣는다면 바퀴는 어느 쪽으로 돌까요?"],
    simplify=[
        "원래 기계는 김의 힘으로 돌지만 여기서는 김 없이 손잡이를 돌려 움직임만 봐요. 바퀴 앞면의 손잡이는 새로 더한 거예요.",
        "통 벽은 손가락이 끼지 않게 세운 벽 대신 판에 새긴 둥근 금으로 했어요. 그래서 방은 실제로 막혀 있지 않아요.",
        "칸막이 D 는 용수철 없이 제 무게로만 바퀴에 얹혀요. D 는 굴뚝 속 대신 뒤 홈을 레일에 걸고 오르내려요. 레일은 옆으로 흔들리거나 앞으로 빠지지 않게 잡아 줄 뿐이고, D 를 올리는 것은 바퀴, 내리는 것은 무게예요.",
        "원래 그림의 패킹 조각(닿는 데를 막는 조각)은 바퀴에 새긴 자국으로, 들어오고 나가는 관은 새긴 두 길로 나타냈어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 통 판과 바퀴는 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트, "
         "칸막이 D 는 채움 100퍼센트로 뽑아요. D 의 홈과 레일의 거스러미를 깨끗이 다듬고, 첫 층이 옆으로 퍼졌으면 그 테두리를 꼭 깎아요. "
         "D 를 손으로 올렸다 놓았을 때 스스로 내려오지 않으면 레일 옆면을 사포로 살살 갈아요. 마개 핀이 헐거우면 종이테이프를 한 겹 감아요.",
)


# ═════════════════ 무게와 힘 ═════════════════
@lru_cache(None)
def drive():
    """한 바퀴의 셈: D 의 오르내림, 안 걸림 값, 손잡이 힘"""
    md = float(d_local().volume()) * RHO
    mw = float(disc_local().volume()) * RHO
    Wd, Ww = md * G9, mw * G9 * 0.5                     # 바퀴는 속 15퍼센트라 반쯤으로 넉넉히
    A = np.linspace(0.0, -360.0, 721)
    ys = np.array([yd(a) for a in A])
    jam, F = 0.0, 0.0
    rsum = RC + RN + GAP
    for a, y in zip(A, ys):
        cx, _ = center(a)
        tan = abs(cx) / math.sqrt(rsum ** 2 - cx ** 2)
        yc = y - RN * math.sqrt(1 - (cx / rsum) ** 2)
        L = min(K1, y + D_H) - K0
        q = MU * tan * (1 + 2 * max(K0 - yc, 0.0) / L)
        jam = max(jam, q)
        N = Wd / max(1 - q, 0.05)                       # 바퀴가 D 를 밀어 올리는 힘의 위쪽 성분
        dy = abs(yd(a - 0.5) - yd(a + 0.5)) / (1.0 * DEG)
        fr = 0.3 * (N + Ww) * K.SKEWER_D / 2 + MU * N * RC
        F = max(F, (N * dy + Ww * E + fr) / R_KNOB_AT)
    return dict(md=md, mw=mw, stroke=float(ys.max() - ys.min()), ymin=float(ys.min()), ymax=float(ys.max()), jam=jam, F=F)


def section_z(section, along):
    """속이 찬 단면의 단면 계수. section: (x, z) 도형, along: 굽는 축이 x 면 1(앞뒤 굽힘), z 면 0(옆 굽힘)"""
    x0, z0, x1, z1 = section.bounds
    lo, hi = (z0, z1) if along else (x0, x1)
    h = (hi - lo) / 400
    t, w = [], []
    for k in range(400):
        v = lo + h * (k + 0.5)
        ln = LineString([(x0 - 1, v), (x1 + 1, v)] if along else [(v, z0 - 1), (v, z1 + 1)])
        t.append(v)
        w.append(section.intersection(ln).length)
    t, w = np.array(t), np.array(w)
    c = (t * w).sum() / w.sum()
    return float((w * (t - c) ** 2).sum() * h / max(c - lo, hi - c))


def stress_rows():
    H = X.HOLD
    d = drive()
    sec = box(-D_HW, Z0, D_HW, ZD1).difference(rail_section(CL, ZGR))          # 레일 아래 끝 높이의 D 단면
    arm = K0 - (d["ymin"] - RN)                                                 # 레일 아래 끝에서 D 둥근 끝까지
    L = min(K1, d["ymin"] + D_H) - K0
    R = H * (arm + L) / L                                                       # 레일 아래 끝이 받는 힘
    lip = 2 * RFLARE * 8.0                                                      # 레일 턱 두 곳, 길이 8 mm 만 셈
    return [("칸막이 D 앞뒤 굽힘(둥근 끝을 50 뉴턴으로 앞뒤로 당기거나 밀 때, 레일 아래 끝 단면, 채움 100퍼센트)", H * arm / section_z(sec, 1), X.LIM_P),
            ("칸막이 D 옆 굽힘(둥근 끝을 옆으로 50 뉴턴)", H * arm / section_z(sec, 0), X.LIM_P),
            ("레일 턱 밀림(D 둥근 끝을 앞으로 50 뉴턴으로 당길 때)", R / lip, X.LIM_X),
            ("레일 목 당김(같은 때, 목 폭 8, 길이 8 mm 만)", R / (2 * RW * 8.0), X.LIM_X),
            ("레일 뿌리 옆 굽힘(D 를 옆으로 50 뉴턴)", R * (RNECK + RFLARE / 2) / (8.0 * (2 * RW) ** 2 / 6), X.LIM_X),
            ("손잡이 뿌리(손잡이 앞 끝을 50 뉴턴)", X.post_stress(H * (Z_KNOB - ZR1), R_KNOB), X.LIM_X),
            ("축 꼬치(손잡이 앞 끝을 10 뉴턴으로 밀 때, 판 앞면에서)", X.skewer(10.0, Z_KNOB - Z_PL, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("축 꼬치(바퀴 테두리를 잡고 50 뉴턴으로 밀 때)", X.skewer(H, (Z0 + Z1) / 2 - Z_PL, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("마개 핀(D 앞으로 나온 끝을 50 뉴턴)", X.skewer(H, Z_PIN1 - ZD1, K.SKEWER_D, "외팔"), X.LIM_SK)]


def pull():
    d = drive()
    rim = [(B[0] + (E + RC) * math.cos(a * DEG), B[1] + (E + RC) * math.sin(a * DEG), Z1) for a in range(0, 360, 15)]
    knob = [(B[0] + R_KNOB_AT * math.cos(a * DEG), B[1] + R_KNOB_AT * math.sin(a * DEG), Z_KNOB) for a in range(0, 360, 30)]
    slide = [(x, y, ZD1) for x in (-D_HW, 0.0, D_HW) for y in (d["ymin"] - RN, d["ymax"] - RN, d["ymin"] + D_H, d["ymax"] + D_H)]
    pin = [(0.0, y + S_PIN, Z_PIN1) for y in (d["ymin"], d["ymax"])]
    return X.anchor_pull(plate_outline(), [B, *holes_xy()], {"바퀴": rim, "손잡이": knob, "칸막이": slide, "마개 핀": pin})


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """손가락이 만나는 것 모두. 판 꼬치 끝은 판 앞면에서 0.1 mm 밖에 안 나와 통 판과 한 덩어리로 넣음"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    return {"바퀴": ("C", fat(disc_outline().difference(circ(K.TURN_D / 2))), Z1),
            "손잡이": ("C", fat(knob_outline()), Z_KNOB),
            "손잡이 살": ("C", fat(web_outline()), ZR1),
            "칸막이": ("D", fat(d_outline()), ZD1),
            "마개 핀": ("D", fat(circ(K.SKEWER_D / 2, (0.0, S_PIN))), Z_PIN1),
            "통 판": ("fix", fat(unary_union([plate_outline(), *(circ(K.SKEWER_D / 2, K.hole(h)) for h in H_PEG)])), Z_PL),
            "레일": ("fix", fat(box(-(RW + RFLARE), K0, RW + RFLARE, K1)), ZRAIL),
            "축 고리": ("fix", fat(circ(K.RING_OD / 2, B)), ZR1),
            "축 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, B)), -K.BOARD_T + SK_AX),
            "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


def turn_path():
    def fn(t, e):
        return {"C": (-t, B), "D": (0.0, (0.0, yd(-t, e)))}
    return X.Path("손잡이나 테두리로 바퀴를 한 바퀴", fn, 0.0, 360.0, "loop", mates=(("바퀴", "칸막이"),))


def lift_path():
    def fn(t, e, s):
        lo = yd(-s, e)
        return {"C": (-s, B), "D": (0.0, (0.0, lo + t * (Y_STOP - lo)))}
    return X.Path("D 를 손으로 들었다 바퀴 위로 누름", fn, 0.0, 1.0, "swing", hold=(0.0, 360.0, 8, "바퀴 각"))


def plays():
    g = (K.TURN_D - K.SKEWER_D) / 2
    return {"C": [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)],
            "D": [(0.0, 1.0, 0.0), (0.0, -1.0, 0.0)]}


def finger_solids(path, t, e):
    m = re.match(r".*\(바퀴 각 ([\d.]+)\)", path)
    if m:
        s = float(m.group(1))
        lo = yd(-s, e)
        y = lo + t * (Y_STOP - lo)
        mov = [place_disc(-s), place_d(y), pin_solid(y)]
    else:
        mov = list(movers(-t).values())
    return [*statics().values(), *mov]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [turn_path(), lift_path()], plays=plays(), rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 검사 ═════════════════
def seen():
    def wheel(a):
        cx, cy = center(a)
        return [np.array([cx + r * math.cos(t * DEG), cy + r * math.sin(t * DEG), Z1 + 0.05]) for r in (20.0, 27.0) for t in range(0, 360, 20)]

    def slide(a):
        y = yd(a)
        return [np.array([x, y + v, ZD1 + 0.05]) for x in (-8.0, 0.0, 8.0) for v in (2.0, 12.0, 25.0, 40.0, 50.0)]

    def wall(a):
        r = R_WALL + 0.9
        return [np.array([B[0] + r * math.cos(t * DEG), B[1] + r * math.sin(t * DEG), Z_PL - 0.9]) for t in range(125, 416, 10)]

    def solids(a):
        return [m for k, m in {**statics(), **movers(a)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.0, 1.62, 5.4), (0.0, 1.55, 0.0), (0.0, 100.0, 15.0), 50.0)
    return X.seen({"편심 바퀴": wheel, "칸막이 D": slide, "통 벽 금": wall}, solids, [float(v) for v in np.linspace(0.0, -300.0, 6)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S = statics()
    d = drive()
    bottom = B[1] - E - RC - K.BASE_TOP
    top_gap = K0 - (B[1] + E + RC)
    rows.add("자리: 꼬치가 뒤판 구멍에, 판 구멍 둘레 살 2 mm 이상, 바퀴와 바닥판 사이 16 mm 넘게, 바퀴와 레일 사이 16 mm 넘게",
             all(K.name_of(*K.hole(h)) == h for h in (H_C, *H_PEG)) and bottom > 16.0 and top_gap > 16.0 and plate_outline().bounds[1] > K.BASE_TOP
             and all(plate_outline().contains(circ(K.FIT_D / 2 + K.MIN_WALL, c)) for c in holes_xy()),
             f"축 {H_C}, 판 꼬치 {', '.join(H_PEG)}. 바퀴 지름 {2 * RC:g}, 편심 {E:g} mm, 바퀴 아래 끝이 바닥판 위 {bottom:.0f} mm, 바퀴 위 끝이 레일 아래 {top_gap:.0f} mm, 판 아래 끝 {plate_outline().bounds[1]:.0f} mm")
    over = max(yd(a) - RN - (B[1] + R_WALL) for a in np.linspace(0, -360, 361))
    reach = E + RC
    rows.add("요점: 바퀴는 통 벽 금에 한 점으로 닿고, D 는 늘 바퀴에 얹힌 채 벽 안쪽까지 내려와 초승달 빈 곳을 두 방으로 나눔",
             0.0 < R_WALL - reach <= 0.5 and over <= 0.0 and abs(d["stroke"] - 2 * E) < 0.5,
             f"바퀴의 가장 먼 점 {reach:g}, 벽 금 안쪽 {R_WALL:g} mm. D 는 {d['stroke']:.1f} mm 오르내림(편심의 두 배). D 끝은 벽 금보다 {-over:.2f} mm 넘게 안쪽. D 와 바퀴 틈 {GAP:g} mm")
    rows.add("제 무게로 내려오고 안 걸림: 마찰 계수를 0.5 로 보아도 올라갈 때 잠기는 값이 1 아래, 마개 핀과 홈 끝이 운동 범위 밖",
             d["jam"] < 0.9 and Y_REST < d["ymin"] - 1.0 and Y_STOP > d["ymax"] + 1.0,
             f"잠김 값 최대 {d['jam']:.2f}. D {d['md']:.0f} 그램(속이 참), 바퀴 {d['mw']:.0f} 그램. 손잡이를 돌리는 힘 최대 {d['F']:.2f} 뉴턴. "
             f"핀 걸림 높이는 가장 낮은 자세보다 {d['ymin'] - Y_REST:.1f} mm 아래, 홈 끝은 가장 높은 자세보다 {Y_STOP - d['ymax']:.1f} mm 위")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 바퀴, 손잡이, 칸막이 D, 마개 핀, 통 판(판 꼬치 합침), 레일, 축 고리, 축 꼬치, 뒤판, 바닥판. 돌리는 길과 D 를 들었다 누르는 길")
    rows.stress(stress_rows(), note="잡고 누르거나 밀고 당기는 힘은 50 뉴턴, 축 꼬치의 손잡이 휨만 앞 끝 10 뉴턴")
    rows.pegs(pull(), len(holes_xy()) + 1)
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"{n}자세(5도마다), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    m = movers(ASM)
    f_, b_ = (0, 0, 1), (0, 0, -1)
    slide = m["칸막이"] + m["마개 핀"]
    stop = {"바퀴 앞": X.first_stop(m["바퀴"], [S["축 고리"]], f_), "바퀴 뒤": X.first_stop(m["바퀴"], [S["통 판"]], b_),
            "D 앞": X.first_stop(m["칸막이"], [S["통 판"]], f_), "D 뒤": X.first_stop(m["칸막이"], [S["통 판"]], b_),
            "D 왼쪽": X.first_stop(m["칸막이"], [S["통 판"]], (-1, 0, 0)), "D 오른쪽": X.first_stop(m["칸막이"], [S["통 판"]], (1, 0, 0))}
    down = X.first_stop(slide, [S["통 판"]], (0, -1, 0), top=8.0)
    up = X.first_stop(slide, [S["통 판"]], (0, 1, 0), top=30.0)
    rows.add("안 빠짐: 고리와 통 판이 바퀴를, 열장 레일이 D 의 앞뒤 좌우를, 마개 핀이 아래를, 홈 끝이 위를 막음",
             all(w > 0.02 and t < 1.6 for t, w in stop.values()) and down[1] > 0.02 and down[0] < 4.0 and up[1] > 0.02 and up[0] < 25.0,
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()) + f", D 아래 {down[0]:.2f} mm, D 위 {up[0]:.2f} mm. 고리와 마개 핀은 마찰로 버팀")
    z = (0, 0, 1)
    cur = [S["뒤판"], S["바닥판"]]
    order = [("통 판", S["통 판"], z, 30), *((f"판 꼬치 {h}", S[f"판 꼬치 {h}"], z, 30) for h in H_PEG)]
    od = X.assembly(cur, order)
    cur += [o[1] for o in order]
    od.append(("D 를 레일 아래에서 올림", X.slide_in(m["칸막이"], cur, (0, -1, 0), 70.0)))
    od.append(("마개 핀을 앞에서 꽂음", X.slide_in(m["마개 핀"], cur + [m["칸막이"]], z, 20.0)))
    cur += [m["칸막이"], m["마개 핀"]]
    od.append(("축 꼬치를 앞에서 꽂음", X.slide_in(S["축 꼬치"], cur, z, 30.0)))
    cur.append(S["축 꼬치"])
    od.append(("바퀴를 앞에서 끼움", X.slide_in(m["바퀴"], cur, z, 30.0)))
    od.append(("고리를 앞에서 끼움", X.slide_in(S["축 고리"], cur + [m["바퀴"]], z, 20.0)))
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and -K.BOARD_T + SK_PEG >= Z_PL and -K.BOARD_T + SK_AX >= ZR1 - 0.5 and Z_PIN1 <= 40)
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 뒤판 앞으로 나온 꼬치 40 mm 이내", ok_len, f"{CUT_TXT}. 축 앞 끝 {-K.BOARD_T + SK_AX:g}, 마개 핀 앞 끝 {Z_PIN1:g}")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0].split("예요")[0]))
    used_by = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used_by[int(x_)] = used_by.get(int(x_), 0) + int(y_)
    used_ = sorted(used_by.items())
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    by = sorted(by.items())
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h_ for t_ in T for h_ in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == used_ == by and 5 <= len(T) <= 9 and named == {H_C, *H_PEG}
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {bad} {cut} {used_} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"판": ("#64748b", "#334155"), "금": ("#e2e8f0", "#94a3b8"), "레일": ("#94a3b8", "#334155"),
       "바퀴": ("#fbbf24", "#92400e"), "D": ("#ef4444", "#7f1d1d")}


def front(a):
    """앞에서 본 모양(세계 좌표)"""
    y = yd(a)
    plate = plate_outline().difference(unary_union([K.fit_hole(*c) for c in [B, *holes_xy()]]))
    return {"판": plate, "금": plate_engrave().intersection(plate_outline()), "레일": box(-(RW + RFLARE), K0, RW + RFLARE, K1),
            "바퀴": mv(rot(disc_outline().difference(circ(K.TURN_D / 2)), a), *B),
            "표": mv(rot(disc_engrave(), a), *B),
            "살": mv(rot(web_outline(), a), *B),
            "손잡이": mv(rot(knob_outline(), a), *B),
            "D": mv(d_outline().difference(circ(K.FIT_D / 2, (0, S_PIN))), 0, y),
            "핀": circ(K.SKEWER_D / 2, (0, y + S_PIN)),
            "고리": circ(K.RING_OD / 2, B).difference(circ(K.RING_D / 2, B))}


def draw_front(f, g):
    f.path(g["바퀴"], *COL["바퀴"], 1.0, 1.0)
    f.path(g["표"], "#92400e", "#92400e", 0.5, 0.9)
    f.path(g["살"], "#fcd34d", "#92400e", 0.8, 1.0)
    f.path(g["손잡이"], "#fde68a", "#92400e", 1.0, 1.0)
    f.path(g["D"], *COL["D"], 1.0, 1.0)


def draw_assembly():
    f = K.Fig(1820, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "손잡이로 편심 바퀴를 돌리면 칸막이 D 가 바퀴에 얹힌 채 오르내려 빈 곳을 두 방으로 나눠요", "s", "start", px=True)
    s = 4.2
    f.at(710, 900, s)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(box(-112, 0, 112, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g, g1 = front(ASM), front(-180.0)
    f.path(g["판"], *COL["판"], 1.0, 0.9)
    f.path(g["금"], *COL["금"], 0.6, 1.0)
    draw_front(f, g)
    f.path(g1["D"], "none", "#7f1d1d", 1.0, 0.6)
    f.path(g1["바퀴"], "none", "#92400e", 1.0, 0.6)
    f.path(g["핀"], "#c8a165", "#6b4f2a", 1.0)
    f.path(g["고리"], "#dbe3ec", "#475569", 1.0)
    f.path(circ(K.SKEWER_D / 2, B), "#c8a165", "#6b4f2a", 1.0)
    f.arc_arrow(B[0], B[1], R_WALL + 8, -40, -75)
    for h in H_PEG:
        f.text(*K.hole(h), h, "hn", "middle")
    y = yd(ASM)
    f.label(8, y + 30, 122, 160, "칸막이 D(제 무게로 얹힘)", "start")
    f.label(1, y + S_PIN, 122, 178, "마개 핀", "start")
    f.label(19, 118, 122, 132, "새긴 들어오는 길", "start")
    f.label(R_WALL + 0.9, B[1], 122, 92, "새긴 통 벽 A", "start")
    f.label(2, B[1] - R_KNOB_AT, 122, 52, "손잡이", "start")
    f.label(18, B[1] - E - 18, 122, 28, "편심 바퀴 C", "start")
    f.label(-19, 118, -122, 140, "새긴 나가는 길", "end")
    f.label(-1, B[1], -122, 96, f"축 꼬치와 고리({H_C})", "end")
    f.label(-20, yd(-180.0) - 3, -122, 120, "흐린 선: 반 바퀴 뒤", "end")
    f.label(0, B[1] - E - RC + 6, -122, 26, "닿는 자국", "end")
    f.text(1430, 90, "옆에서 본 가운데(왼쪽이 뒤판)", "t", "start", px=True)
    k, x0, yy = 6.0, 1460, 200
    fx = lambda z: x0 + (z + 6) * k                                              # noqa: E731
    for i, (a, b, lab, hh) in enumerate(((-6, 0, "뒤판", 72), (0, Z_PL, "통 판", 80), (Z0, Z1, "바퀴", 40), (Z1, Z_KNOB, "손잡이", 14))):
        f.raw(f'<rect x="{fx(a):.1f}" y="{yy - hh}" width="{(b - a) * k:.1f}" height="{2 * hh}" fill="#e2e8f0" fill-opacity="0.75" stroke="#475569"/>')
        f.raw(f'<text x="{fx((a + b) / 2):.1f}" y="{yy + 100 + 16 * (i % 3)}" text-anchor="middle" font-size="12" fill="#334155">{lab}</text>')
    f.text(1430, 370, "칸막이 D 를 가로로 자른 모습", "t", "start", px=True)
    k, cx, cy = 9.0, 1590, 510
    for geom, fill in ((box(-D_HW, Z0, D_HW, ZD1).difference(rail_section(CL, ZGR)), "#ef4444"), (rail_section().intersection(box(-20, Z_PL, 20, 30)), "#94a3b8"),
                       (box(-18, 3.0, 18, Z_PL), "#64748b")):
        pts = " ".join(f"{cx + x * k:.1f},{cy - (z - Z_PL) * k:.1f}" for x, z in geom.exterior.coords)
        f.raw(f'<polygon points="{pts}" fill="{fill}" stroke="#1f2937"/>')
    f.text(1430, 600, "벌어진 레일(열장)이 D 를 앞으로 빠지지 않게 잡아요", "s", "start", px=True)
    for i, t_ in enumerate((f"D 는 {drive()['stroke']:.0f} mm 오르내려요(편심 {E:g} mm 의 두 배)", f"바퀴 지름 {2 * RC:g}, 벽 금 지름 {2 * R_WALL:g}", f"꼬치: {CUT_TXT}, 고리 1개")):
        f.text(1430, 640 + 24 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"plate": (300, 430, 3.8), "wheel": (760, 400, 5.0), "slide": (1100, 420, 6.0)}
    more = {"plate": [f"판 두께 {Z_PL:g}, 벽 금 지름 {2 * R_WALL:g}, 레일 길이 {K1 - K0:g}"],
            "wheel": [f"지름 {2 * RC:g}, 구멍이 가운데에서 {E:g} 비켜남", f"손잡이 지름 {2 * R_KNOB:g}, 구멍 {K.TURN_D:g}"],
            "slide": [f"폭 {2 * D_HW:g}, 둥근 끝 반지름 {RN:g}", f"홈은 끝에서 {S0:g} 위부터 열림"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 30, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 36 + 16 * i, tx, "s", "middle", px=True)
    K.notes(g, 850, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리 2 mm 1개(공용).", "세 가지를 하나씩 뽑아요. 더 살 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(ASM)
    base = [q["판"].difference(q["금"]), q["레일"]]
    slide = [q["D"], q["핀"]]
    wheel = [q["바퀴"], q["살"], q["손잡이"]]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=base, sk=H_PEG),
        dict(cap=T[2], old=base, new=slide, sk=[H_C], sk_old=H_PEG, arrows=[(20, 75, 20, 110)]),
        dict(cap=T[3], old=base + slide, new=wheel, sk_old=[*H_PEG, H_C]),
        dict(cap=T[4], old=base + slide + wheel, new=[q["고리"]], sk_old=H_PEG),
        dict(cap=T[5], old=base + slide + wheel + [q["고리"]], sk_old=H_PEG, spin=[(B[0], B[1], R_WALL + 6, -40, -90), (B[0], B[1], R_WALL + 6, 190, 140)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("E", "Q"), rows=(1, 15), per_row=3, pw=360,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    return dict(turn=0, view=dict(az=28, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("plate", S["통 판"]), *(sk_(SK_PEG, h, S[f"판 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[2], add=[pr("slide", m["칸막이"]), sk_(SK_PIN, "칸막이", m["마개 핀"]), sk_(SK_AX, H_C, S["축 꼬치"])]),
        dict(text=T[3], add=[pr("wheel", m["바퀴"])]),
        dict(text=T[4], add=[dict(kind="ring", t=2, solid=S["축 고리"])]),
        dict(text=T[5], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
