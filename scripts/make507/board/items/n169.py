# 169 링크로 이은 크랭크 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m169.ts, 키트 kit/k169.ts·k168.ts(K169·pose169·coupler), 설계표 docs/mm507-sheets/169.md.
# 원문: 168(홈 크랭크)의 변형. 피트먼(긴 연결 막대)과 주축 크랭크를 짧은 링크로 이어 크랭크의 홈을 없앴다.
#
# 원본(모델) 값에 모두 같은 배율 SC(= 1 단위 59.26 mm, 다른 번호의 1.185배)를 곱해 씀: 주축과 흔들이 막대 위 축이 가로로 꼭 160 mm(구멍 열여섯 칸)가 되는 배율.
#   둘째 크랭크 0.33, 피트먼 1.15 + 1.50, 흔들이 막대 1.45, 주축 크랭크 0.55, 링크 0.5 비율 그대로. 위 축 높이만 0.6 mm 낮춤(구멍에 맞춤). 반시계.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 앞뒤 차례(원본은 링크·흔들이 막대가 피트먼 앞. 그러면 주축 크랭크 핀이 피트먼 판을 뚫고 지나가야 해서, 피트먼을 맨 앞으로),
#   손잡이는 둘째 크랭크 핀 위에 한 몸(피트먼이 주축 앞을 쓸고 지나가 주축에는 손잡이를 달 수 없음), 주축 크랭크는 링크 뒤를 받치는 부채꼴 판, 피트먼 오른끝은 주축 둘레를 덮는 큰 원판.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 0~5.4(굴대 둘레 6.0) · 두 크랭크·흔들이 막대 6.3~ · 링크 11.3~15.8(귀 ~19.1) · 굴대 빗장 13.6~15.9 · 피트먼 21.5~26.9 · 고리 28.0~30.0 · 손잡이 끝 55.2
# 안 빠지게: 주축 크랭크는 굴대 빗장(가운데를 지나는 꼬치가 막음), 링크·흔들이 막대는 귀(끼우는 각에서만 열쇠 홈을 지남), 피트먼은 양 끝 고리, 둘째 크랭크는 앞의 피트먼.
# 손잡이는 피트먼 바로 앞을 쥐는 것이 좋음(끝만 옆으로 밀면 잠기는 마찰이 0.92 에서 0.77 로 줆). 굵은 핀 안에서 손잡이를 바깥으로 비켜 세워 팔 길이를 25.9 로 키움(힘·잠김).
# 책처럼 흔들이 막대로만 밀면 손잡이 0.5도·181도가 죽은 점(책의 엔진도 같음. 책 그림에 기세로 넘기는 바퀴는 없음).
import io
import itertools
import math
import os
import re
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 169
NAME = "링크로 이은 크랭크"
MODEL = "m169"
DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 원본 값(kit/k169.ts K169) ═════════════════
M_S2, M_R2, M_L23, M_H, M_LR, M_L12, M_O, M_R1, M_LK = (0.1, 1.55), 0.33, 1.5, (-1.45, 2.95), 1.45, 1.15, (1.25, 1.59), 0.55, 0.5
SC = 160.0 / (M_O[0] - M_H[0])                     # 59.26 mm / 단위
H_O, H_H = "R7", "B15"
O, H = K.hole(H_O), K.hole(H_H)                    # 주축, 흔들이 막대 위 축
S = (O[0] + (M_S2[0] - M_O[0]) * SC, O[1] + (M_S2[1] - M_O[1]) * SC)      # 둘째 크랭크 축
R2, L23, LR, L12, R1, LK = (v * SC for v in (M_R2, M_L23, M_LR, M_L12, M_R1, M_LK))
L13 = L12 + L23
H_ANCH = ("K1",)                                    # 받침판만 붙잡는 꼬치

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE, Z_PAD = 5.4, 6.0                           # 받침판, 굴대 둘레 낮은 턱
W0, W1 = 6.3, 10.9                                 # 두 크랭크 판 뒷면, 주축 크랭크 판 앞면
RW1 = 12.8                                         # 흔들이 막대 윗면
TUBE_TOP = 13.4                                    # 주축 크랭크 허브 윗면
SLOT0, SLOT1 = 13.5, 15.8                          # 굴대 통 빗장 홈
CAP0, CAP_T = 13.6, 2.3                            # 굴대 빗장
HEAD_TOP = 17.7                                    # 굴대 통 끝
Z_K = (11.3, 15.8)                                 # 링크
Z_EAR_Q = 16.2
SH = 21.2                                          # 피트먼이 얹히는 어깨 셋
Z_P = (21.5, 26.9)                                 # 피트먼
LIP_R = K.SKEWER_D / 2 + 0.3
LIP = 1.6                                          # 피트먼 양 끝 구멍 앞쪽의 턱(핀보다 좁은 구멍이라 얇은 고리가 걸림)
PIN_LT = Z_P[1] - LIP - 0.6                        # 링크·흔들이 막대의 핀 끝
PIN_TOP = 26.5
S_TOP = 20.4                                       # 둘째 크랭크 굴대 끝
HUB_TOP = 21.1                                     # 둘째 크랭크 몸 윗면
RHUB_TOP = 18.0                                    # 흔들이 막대 가운데 통 윗면
Z_EAR_H = RHUB_TOP + 0.4
RING_Z = Z_P[1] + 1.1
SK_BACK = -8.0
PB0 = 13.4                                         # 마개 꼬치 구멍 바닥
SK_AX, SK_PEG, SK_CAP = 25, 15, 20
TIP_Z, TIP = 55.2, 60.0                            # 손잡이 기둥 끝, 한계

# ═════════════════ 치수 ═════════════════
CLR = 0.15                                         # 도는 구멍 한쪽 틈(n144·n158 과 같은 가장 작은 값. 헛도는 양을 줄임)
SR_B, SR_F, S_STEP = 6.6, 5.0, 14.4                # 둘째 크랭크 굴대: 뒤쪽·앞쪽 반지름, 굵기가 바뀌는 높이
PIN_C, PIN_L, PIN_T, PIN_Q, SHAFT_H, TUBE_R = 12.0, 5.0, 5.0, 4.2, 6.0, 8.4
HAN_R, HAN_E = 5.7, 6.3                            # 손잡이 기둥 반지름, 핀 가운데에서 바깥쪽으로 비켜난 거리(손잡이 팔이 길수록 힘이 덜 들고 덜 잠김. 굵은 핀 안에 들어 피트먼 구멍이 손잡이를 지나감)
BOSS_L = 6.6                                       # 링크 앞 끝 핀 아래 어깨
BOSS_R = 7.2                                       # 핀 아래 어깨 돋을
C2_HUB, C2_END = 8.9, 14.4                         # 둘째 크랭크 몸: 축 쪽, 핀 쪽 반지름
C1_FAR = 20.0                                      # 주축 크랭크 허브
RK_HUB = 10.6                                      # 흔들이 막대 가운데 통
EYE_K = (9.8, 7.5)                                 # 링크 눈(주축 크랭크 쪽, 피트먼 쪽)
EYE_P = (20.0, 16.4, 7.6)                           # 피트먼 눈(링크, 둘째 크랭크, 흔들이 막대)
RK_W, LK_W = 15.0, 15.0
CAP_R = 10.2
CAP_HW = K.FIT_D / 2 + 2.15
SLOT_HW = CAP_HW + 0.25
CONE = 50.0
EAR_OUT, EAR_W, EAR_WQ, KEY_ALLOW = 1.6, 5.0, 6.5, 0.35
PAD_O, PAD_S, PAD_H = 20.0, 17.0, 12.8             # 굴대 둘레 턱 반지름

MID, MID_R = (H[0] + 2.0, S[1] - 1.0), 13.0         # 받침판이 꺾이는 자리와 반지름

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
MUS = (0.0, 0.2, 0.3, 0.5)
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1                  # 0.847
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
TOL_V = 0.01


# ═════════════════ 기구(k168.ts coupler · k169.ts pose169 와 같은 풀이) ═════════════════
def _circ_int(c1, r1, c2, r2, sgn):
    dx, dy = c2[0] - c1[0], c2[1] - c1[1]
    d = math.hypot(dx, dy)
    a = (r1 * r1 - r2 * r2 + d * d) / (2 * d)
    h = math.sqrt(max(0.0, r1 * r1 - a * a))
    return (c1[0] + (a * dx + sgn * h * dy) / d, c1[1] + (a * dy - sgn * h * dx) / d)


def _wrap(a):
    return (a + math.pi) % TAU - math.pi


def kin(phi, off=None, o=None, h=None, s=None):
    """둘째 크랭크(손잡이) 각 phi. off = {마디: (dx, dy)} 구멍 쪽 몸이 핀에서 비켜난 양.
    마디 S 둘째 크랭크 굴대, C 손잡이 핀, T 흔들이 막대 핀, H 위 축, L 링크와 피트먼, Q 주축 크랭크 핀, O 주축"""
    g = (lambda k: off.get(k, (0.0, 0.0))) if off else (lambda k: (0.0, 0.0))
    add = lambda p, q: (p[0] + q[0], p[1] + q[1])   # noqa: E731
    sub = lambda p, q: (p[0] - q[0], p[1] - q[1])   # noqa: E731
    s_, h_, o_ = add(s or S, g("S")), add(h or H, g("H")), add(o or O, g("O"))
    c = (s_[0] + R2 * math.cos(phi), s_[1] + R2 * math.sin(phi))
    ch = add(c, g("C"))
    c0 = add(h_, g("T"))
    a, b = _circ_int(ch, L23, c0, LR, 1), _circ_int(ch, L23, c0, LR, -1)
    th = a if a[1] < b[1] else b
    t = sub(th, g("T"))
    ux, uy = (ch[0] - th[0]) / L23, (ch[1] - th[1]) / L23
    lh = (ch[0] + L12 * ux, ch[1] + L12 * uy)
    l_ = sub(lh, g("L"))
    q = _circ_int(o_, R1, sub(l_, g("Q")), LK, 1)
    qh = add(q, g("Q"))
    return dict(phi=phi, S=s_, H=h_, O=o_, C=c, Ch=ch, T=t, Th=th, L=l_, Lh=lh, Q=q, Qh=qh, pit=math.atan2(uy, ux),
                rock=math.atan2(t[1] - h_[1], t[0] - h_[0]), link=math.atan2(l_[1] - qh[1], l_[0] - qh[0]), psi=math.atan2(q[1] - o_[1], q[0] - o_[0]))


BODIES = ("c2", "pit", "link", "c1", "rock")
ANG = dict(c2="phi", pit="pit", link="link", c1="psi", rock="rock")


@lru_cache(None)
def rates(phi):
    """손잡이가 1 rad/s 로 돌 때 각 몸의 각속도"""
    a, b = kin(phi - 1e-5), kin(phi + 1e-5)
    return {k: _wrap(b[v] - a[v]) / 2e-5 for k, v in ANG.items()}


@lru_cache(None)
def sweep(n=720):
    return tuple(kin(TAU * i / n) for i in range(n))


@lru_cache(None)
def kin_stats():
    s = sweep()
    hang = [t["rock"] / DEG + 90.0 for t in s]
    r = [rates(t["phi"])["c1"] for t in s]
    dl = [_wrap(t["link"] - t["psi"]) / DEG for t in s]
    pr = [_wrap(t["pit"] - (t["rock"] + math.pi)) / DEG for t in s]
    ex = [_wrap(s[i]["psi"] - s[i - 1]["psi"]) for i in range(len(s))]
    lx, ly = [t["L"][0] - O[0] for t in s], [t["L"][1] - O[1] for t in s]
    return dict(rock=(min(hang), max(hang)), rate=(min(r), max(r)), link=(min(dl), max(dl)), pr=(min(pr), max(pr)), turns=sum(ex) / TAU, oval=(max(lx) - min(lx), max(ly) - min(ly)),
                oval_r=(min(math.hypot(a, b) for a, b in zip(lx, ly)), max(math.hypot(a, b) for a, b in zip(lx, ly))), rock_w=max(abs(rates(t["phi"])["rock"]) for t in s))


@lru_cache(None)
def rock_dead():
    """흔들이 막대가 멈칫하는 두 손잡이 각(도)"""
    out = []
    for i in range(720):
        a, b = rates(TAU * i / 720)["rock"], rates(TAU * ((i + 1) % 720) / 720)["rock"]
        if a * b <= 0:
            out.append((i + a / (a - b)) / 2)
    return out



# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def _place(m, deg, x, y):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def ear_top(z0):
    return z0 + EAR_OUT * math.tan(CONE * DEG) + 1.0


def ear(r_pin, ang, z0, x=0.0, y=0.0, w=EAR_W):
    """돌려 거는 귀(n145 와 같은 모양): 핀 끝에서 ang 방향으로 EAR_OUT 나온 혀, 밑면은 50도 비탈"""
    top = ear_top(z0)
    tn = math.tan(CONE * DEG)
    zb = z0 - 0.5 * tn
    cone = _cone(r_pin - 0.5, r_pin - 0.5 + (top - zb) / tn, zb, top, 0, 0, 96)
    tab = mf.Manifold.cube((r_pin + EAR_OUT, w, top - z0 + 2.0)).translate((0.0, -w / 2, z0 - 1.0))
    return (tab ^ cone).rotate((0.0, 0.0, ang)).translate((x, y, 0.0))


def ear_plan(r_pin, ang, c=(0.0, 0.0), w=EAR_W):
    g = box(r_pin - 0.3, -w / 2, r_pin + EAR_OUT, w / 2)
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0)), *c)


def key_hole(r_pin, ang, c=(0.0, 0.0), w=EAR_W):
    """핀이 도는 구멍 + 귀가 지나는 열쇠 홈(ang 방향)"""
    g = box(0.0, -(w / 2 + KEY_ALLOW), r_pin + EAR_OUT + KEY_ALLOW, w / 2 + KEY_ALLOW)
    g = unary_union([circ(r_pin + CLR), affinity.rotate(g, ang, origin=(0, 0))])
    return affinity.translate(g, *c)


def slot_plan():
    """굴대 통 빗장 홈의 단면(위아래, 앞뒤): 바닥에서 곧게, 그 위는 50도 비탈로 좁아져 빗장이 앞으로 못 나옴"""
    dy = (HEAD_TOP + 1.0 - SLOT1) / math.tan(CONE * DEG)
    return Polygon([(-SLOT_HW, SLOT0), (SLOT_HW, SLOT0), (SLOT_HW, SLOT1), (SLOT_HW - dy, HEAD_TOP + 1.0), (-SLOT_HW + dy, HEAD_TOP + 1.0), (-SLOT_HW, SLOT1)])


def bar_slot():
    return K.prism(slot_plan(), -15.0, 15.0).rotate((90.0, 0.0, 90.0))


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 입체(부품마다 자기 원점) ═════════════════
KEY_Q, NOTCH_Q = -52.0, 180.0                      # 링크를 주축 크랭크 핀에 끼우는 각(크랭크에서 잰 링크 각), 링크 구멍의 열쇠 홈 방향
EAR_Q = (KEY_Q + NOTCH_Q) % 360                    # 주축 크랭크 핀 귀(크랭크에서)
KEY_H, NOTCH_H = -90.0 + 62.0, 180.0               # 흔들이 막대를 위 축에 끼우는 각(오른쪽으로 든 자세), 열쇠 홈 방향
EAR_H = (KEY_H + NOTCH_H) % 360


@lru_cache(None)
def c2_plan():
    return unary_union([circ(C2_HUB), circ(C2_END, (R2, 0.0))]).convex_hull


@lru_cache(None)
def c2_local():
    """둘째 크랭크: 원점 = 축, 핀이 +x. 두꺼운 몸, 피트먼이 얹히는 어깨와 굵은 핀, 그 위에 바깥쪽으로 조금 비켜 선 손잡이 기둥까지 한 몸. 굴대 구멍은 뒤가 굵고 앞이 가늚"""
    m = K.prism(c2_plan(), W0, HUB_TOP) + _cyl(C2_END - 0.04, HUB_TOP - 0.5, SH, R2, 0.0, 96) + _cyl(PIN_C, SH - 0.01, PIN_TOP, R2, 0.0, 96)
    x = R2 + HAN_E
    m = m + _cyl(HAN_R, PIN_TOP - 0.5, TIP_Z - 0.8, x, 0.0, 96) + _cone(HAN_R, HAN_R - 0.8, TIP_Z - 0.81, TIP_Z, x, 0.0, 96)
    z, dz = S_STEP + 0.5, (SR_B - SR_F) * math.tan(CONE * DEG)
    bore = mf.CrossSection([[(0.0, W0 - 1), (SR_B + CLR, W0 - 1), (SR_B + CLR, z), (SR_F + CLR, z + dz), (SR_F + CLR, HUB_TOP + 1), (0.0, HUB_TOP + 1)]])
    return m - mf.Manifold.revolve(bore, 96)


@lru_cache(None)
def rel_l():
    """주축 크랭크에서 본 링크 앞 끝(피트먼 핀)의 자리들"""
    out = []
    for t in sweep()[::6]:
        d, a = math.dist(t["L"], O), math.atan2(t["L"][1] - O[1], t["L"][0] - O[0]) - t["psi"]
        out.append((d * math.cos(a), d * math.sin(a)))
    return out


@lru_cache(None)
def c1_plan():
    """주축 크랭크: 축, 핀, 링크 끝이 다니는 자리를 모두 덮는 부채꼴 판"""
    g = unary_union([circ(C1_FAR), circ(BOSS_R, (R1, 0.0))] + [circ(EYE_K[1] + 0.6, p, 48) for p in rel_l()])
    return g.convex_hull.simplify(0.01)


@lru_cache(None)
def link_sweep():
    """주축 크랭크에서 본, 링크가 끼울 때부터 일할 때까지 쓸고 지나는 자리(틈 0.6 더함)"""
    g = link_outline().buffer(0.6)
    hi = kin_stats()["link"][1] + 1.0
    return unary_union([affinity.translate(affinity.rotate(g, a, origin=(0, 0)), R1, 0.0) for a in np.linspace(KEY_Q - 6.0, hi, 100)]).buffer(0)


@lru_cache(None)
def c1_wall():
    """부채꼴 판의 돋은 자리(앞모습): 가운데 통에 이어 링크가 지나지 않는 나머지를 메워, 통과 링크 사이에 손가락이 낄 틈을 없앰"""
    g = c1_plan().difference(link_sweep())
    g = g.buffer(-1.0).buffer(1.0)
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


@lru_cache(None)
def c1_local():
    m = K.prism(c1_plan(), W0, W1) + K.prism(c1_wall().buffer(-0.03), W1 - 0.5, TUBE_TOP)
    m = m + _cyl(PIN_Q, W1 - 0.01, ear_top(Z_EAR_Q), R1, 0.0, 96) + ear(PIN_Q, EAR_Q, Z_EAR_Q, R1, 0.0, EAR_WQ)
    return m - _cyl(TUBE_R + CLR, W0 - 1, TUBE_TOP + 1, 0, 0, 96)


@lru_cache(None)
def link_outline():
    return unary_union([circ(EYE_K[0]), circ(EYE_K[1], (LK, 0.0)), K.stadium((0, 0), (LK, 0), LK_W)]).buffer(3.0).buffer(-3.0)


@lru_cache(None)
def link_plan():
    return link_outline().difference(key_hole(PIN_Q, NOTCH_Q, (0.0, 0.0), EAR_WQ))


@lru_cache(None)
def link_local():
    """짧은 링크: 원점 = 주축 크랭크 핀 구멍(열쇠 홈), +x 끝에 피트먼 핀(속에 마개 꼬치 구멍)"""
    m = K.prism(link_plan(), *Z_K) + _cyl(BOSS_L - 0.03, Z_K[1] - 0.5, SH, LK, 0.0, 96) + _cyl(PIN_L, SH - 0.01, PIN_LT, LK, 0.0, 96)
    return m - _cyl(K.FIT_D / 2, PB0, PIN_LT + 1, LK, 0.0, 32)


@lru_cache(None)
def pit_plan():
    """피트먼(긴 연결 막대): 원점 = 흔들이 막대 구멍, +x 쪽으로 둘째 크랭크 구멍, 링크 구멍. 오른끝은 큰 원판(주축 둘레를 늘 덮어 손가락이 끼지 않게)"""
    c = circ(EYE_P[1], (L23, 0.0))
    g = unary_union([unary_union([circ(EYE_P[2]), c]).convex_hull, unary_union([c, circ(EYE_P[0], (L13, 0.0))]).convex_hull]).buffer(2.0).buffer(-2.0)
    return g


@lru_cache(None)
def pit_local():
    m = K.prism(pit_plan().difference(circ(PIN_C + CLR, (L23, 0.0))), *Z_P)
    for x, r in ((0.0, PIN_T), (L13, PIN_L)):
        m = m - _cyl(r + CLR, Z_P[0] - 1, Z_P[1] - LIP, x, 0.0, 96) - _cyl(LIP_R, Z_P[0], Z_P[1] + 1, x, 0.0, 48)
    return m


@lru_cache(None)
def rock_plan():
    g = unary_union([circ(RK_HUB), circ(BOSS_R, (LR, 0.0)), K.stadium((0, 0), (LR, 0), RK_W)]).buffer(2.0).buffer(-2.0)
    return g.difference(key_hole(SHAFT_H, NOTCH_H))


@lru_cache(None)
def rock_local():
    """흔들이 막대: 원점 = 위 축 구멍(열쇠 홈), +x 끝에 피트먼 핀(속에 마개 꼬치 구멍)"""
    m = K.prism(rock_plan(), W0, RW1) + K.prism(circ(RK_HUB - 0.03).difference(key_hole(SHAFT_H, NOTCH_H)), RW1 - 0.5, RHUB_TOP)
    m = m + _cyl(BOSS_R, RW1 - 0.01, SH, LR, 0.0, 96) + _cyl(PIN_T, SH - 0.01, PIN_LT, LR, 0.0, 96)
    return m - _cyl(K.FIT_D / 2, PB0, PIN_LT + 1, LR, 0.0, 32)


@lru_cache(None)
def cap_local():
    """굴대 빗장(n157 과 같음): 가운데에 꼬치 구멍. 굴대 통 홈에 왼쪽에서 밀어 넣음"""
    g = circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW))
    return K.prism(g, CAP0, CAP0 + CAP_T) - _cyl(K.FIT_D / 2, CAP0 - 1, CAP0 + CAP_T + 1, 0, 0, 48)


@lru_cache(None)
def base_plan():
    hull = lambda *q: unary_union([circ(r, p) for p, r in q]).convex_hull   # noqa: E731
    mid = MID                   # 흔들이 막대와 피트먼이 늘 덮고 지나는 줄을 따라감(손가락이 낄 가장자리를 만들지 않음)
    g = [hull((H, PAD_H), (mid, MID_R)), hull((mid, MID_R), (S, PAD_S)), hull((S, PAD_S), (O, PAD_O)), hull((S, PAD_S), (K.hole(H_ANCH[0]), 9.0))]
    return unary_union(g).buffer(5.0).buffer(-5.0).simplify(0.01)


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판 + 둘째 크랭크 굴대(속이 참) + 주축 굴대 통(빗장 홈) + 흔들이 막대 위 축(귀). 꼬치 구멍 넷"""
    m = K.prism(base_plan(), 0.0, Z_BASE)
    for c, r in ((O, PAD_O), (S, PAD_S), (H, PAD_H - 0.05)):
        m = m + _cyl(r, Z_BASE - 0.01, Z_PAD, *c, 96)
    m = m + _cyl(SR_B, Z_PAD - 0.01, S_STEP, *S, 96) + _cyl(SR_F, S_STEP - 0.01, S_TOP, *S, 96)
    m = m + (_cyl(TUBE_R, Z_PAD - 0.01, HEAD_TOP, 0, 0, 96) - bar_slot()).translate((*O, 0.0))
    m = m + _cyl(SHAFT_H, Z_PAD - 0.01, ear_top(Z_EAR_H), *H, 96) + ear(SHAFT_H, EAR_H, Z_EAR_H, *H)
    for h in (H_O, H_H) + H_ANCH:
        m = m - _cyl(K.FIT_D / 2, -1.0, 40.0, *K.hole(h), 32)
    return m


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_O, H_H) + H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


BAR_UP = SLOT1 + (SLOT_HW - CAP_HW) * math.tan(CONE * DEG) - (CAP0 + CAP_T)      # 빗장이 홈 비탈에 닿을 때까지 앞으로 노는 거리
DISC_FWD = CAP0 + BAR_UP - TUBE_TOP                                              # 주축 크랭크가 앞으로 노는 거리


# ═════════════════ 조립(자세마다) ═════════════════
STATIC = ("받침판", "주축 꼬치", "위 축 꼬치", "굴대 빗장", "뒤판", "바닥판", "받침 꼬치")


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "주축 꼬치": _sk(*O, SK_BACK, SK_BACK + SK_AX), "위 축 꼬치": _sk(*H, SK_BACK, SK_BACK + SK_AX)}
    for h in H_ANCH:
        d["받침 꼬치"] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_PEG)
    d["굴대 빗장"] = cap_local().translate((O[0], O[1], 0.0))
    d["뒤판"] = board_solid()
    d["바닥판"] = base_floor()
    return d


def movers(t):
    """kin 의 자세(놀음 포함)대로 놓은 움직이는 부품"""
    return {
        "둘째 크랭크": _place(c2_local(), t["phi"] / DEG, *t["S"]),
        "주축 크랭크": _place(c1_local(), t["psi"] / DEG, *t["O"]),
        "링크": _place(link_local(), t["link"] / DEG, *t["Qh"]),
        "흔들이 막대": _place(rock_local(), t["rock"] / DEG, *t["H"]),
        "피트먼": _place(pit_local(), t["pit"] / DEG, *t["Th"]),
        "링크 마개": _sk(*t["L"], PB0, PB0 + SK_CAP),
        "링크 고리": _ring(*t["L"], RING_Z),
        "막대 마개": _sk(*t["T"], PB0, PB0 + SK_CAP),
        "막대 고리": _ring(*t["T"], RING_Z),
    }


def all_solids(t):
    d = movers(t)
    d.update(statics())
    return d



@lru_cache(None)
def _static_overlap():
    """안 움직이는 부품끼리의 겹침(자세와 상관없어 한 번만 잼)"""
    return overlaps(statics())


def overlaps(d, skip_static=False):
    keys = list(d)
    worst, who = _static_overlap() if skip_static else (0.0, "")
    for i in range(len(keys)):
        for j in range(i + 1, len(keys)):
            if keys[i] == "뒤판" and keys[j] == "바닥판":      # 무대끼리(뒤판이 바닥판 홈에 꽂힘)
                continue
            if skip_static and keys[i] in STATIC and keys[j] in STATIC:
                continue
            v = hit(d[keys[i]], d[keys[j]])
            if v > worst:
                worst, who = v, f"{keys[i]}~{keys[j]}"
    return worst, who


@lru_cache(None)
def bar_stress():
    """(굴대 통 끝 두 뿔 뿌리, 빗장 휨). 뿔은 한쪽이 힘을 다 받고, 비탈이 바깥으로 벌리는 몫까지 더함"""
    seg = circ(TUBE_R).intersection(box(-20.0, SLOT_HW, 20.0, 20.0))
    ar, cy, _, wl, _ = section_props(seg)
    n1 = bar_force(CAP_HW)
    horn = n1 / ar + n1 * (math.tan(CONE * DEG) * (CAP0 + CAP_T + BAR_UP - SLOT0) + cy - CAP_HW) / wl
    n2 = bar_force(CAP_R)
    xe = math.sqrt(TUBE_R ** 2 - SLOT_HW ** 2)             # 뿔이 빗장을 누르는 끝
    m = n2 * (CAP_R - xe)
    solid, holed = 2 * CAP_HW * CAP_T ** 2 / 6, (2 * CAP_HW - K.FIT_D) * CAP_T ** 2 / 6
    return horn, max(m / solid, m * TUBE_R / (xe + TUBE_R) / holed), n1


def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(라디안)만큼 기울임"""
    t = th / DEG
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((t, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


def section_props(poly):
    """단면의 (넓이, 가운데 높이, 관성 모멘트, 아래쪽·위쪽 단면 계수). GLM 이 짠 함수(네모·원으로 대조해 씀)"""
    c = np.asarray(orient(poly).exterior.coords, dtype=float)
    x, y = c[:-1, 0], c[:-1, 1]
    xn, yn = c[1:, 0], c[1:, 1]
    cr = x * yn - xn * y
    area = cr.sum() / 2.0
    cy = ((y + yn) * cr).sum() / 6.0 / area
    ixx = ((y * y + y * yn + yn * yn) * cr).sum() / 12.0 - area * cy * cy
    return area, cy, ixx, ixx / (cy - y.min()), ixx / (y.max() - cy)


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def section_width(plan, c, r_off, ang_deg):
    """판 위 점 c 에서 ang_deg 쪽으로 r_off 떨어진 곳을 직각으로 자른 폭. GLM 이 짠 함수(검토해 줄여 씀)"""
    a = math.radians(ang_deg)
    p = Point(c[0] + r_off * math.cos(a), c[1] + r_off * math.sin(a))
    ux, uy = -math.sin(a) * 400.0, math.cos(a) * 400.0
    cut = LineString([(p.x - ux, p.y - uy), (p.x + ux, p.y + uy)]).intersection(plan)
    return next((g.length for g in getattr(cut, "geoms", (cut,)) if g.distance(p) < 1e-6), 0.0)


def peg_pull_multi(poly, pegs, loads):
    """판은 뒤판에 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때
    판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값과 그 변"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        ex, ey, ax, ay = float(e[0]), float(e[1]), float(a[0]), float(a[1])
        M = sum(ex * ((p[1] - ay) * F[2] - p[2] * F[1]) + ey * (p[2] * F[0] - (p[0] - ax) * F[2]) for p, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(x * x for x in ds)
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}")
    return best


def _hits(m, others):
    return max([hit(m, o) for o in others] or [0.0])


def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = m.bounding_box()[5], 99.0, 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, K.min_wall(sl) or 99.0)
            z += 0.5
        out[p["file"]] = w
    return out


def front_proj(m):
    """앞에서 본 모양"""
    return K.D.man_project(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


def _rings(g):
    for p in getattr(g, "geoms", [g]):
        if not p.is_empty:
            p = orient(p)
            yield from [p.exterior] + list(p.interiors)


def _edge(g, step):
    """윤곽 위 점들과 바깥쪽 법선"""
    P_, N_ = [], []
    for r in _rings(g):
        n = max(8, int(r.length / step))
        for k in range(n):
            a, p, b = (r.interpolate((r.length * k / n + e) % r.length) for e in (-0.05, 0.0, 0.05))
            h = math.hypot(b.x - a.x, b.y - a.y) or 1.0
            P_.append((p.x, p.y))
            N_.append(((b.y - a.y) / h, -(b.x - a.x) / h))
    return np.array(P_), np.array(N_)


# ═════════════════ 힘(여러 자세를 한꺼번에 푸는 평형, 모든 접촉 같은 마찰) ═════════════════
# 마디: (뒤 몸, 앞 몸). 마디 힘 = 앞 몸이 받는 힘. 몸마다 힘 둘 + 돌림힘 하나 = 식 15, 모르는 값 = 마디 힘 14 + 손(또는 붙잡은 손)의 힘 1
JOINT = dict(S=(None, "c2"), C=("c2", "pit"), L=("link", "pit"), Q=("c1", "link"), O=(None, "c1"), T=("rock", "pit"), H=(None, "rock"))
JN = tuple(JOINT)
REF = dict(c2="S", pit="C", link="Q", c1="O", rock="H")
R_J = dict(C=PIN_C + CLR, L=PIN_L + CLR, Q=PIN_Q + CLR, T=PIN_T + CLR)
ZP_, ZK_ = sum(Z_P) / 2, sum(Z_K) / 2
Z_LOW = Z_P[1] + 0.5                                   # 손가락(지름 16)을 피트먼 앞 0.5 mm 에 대고 밀 때의 가운데는 여기 + 8
Z_NEAR = Z_LOW + FING_D / 2
Z_HAND = TIP_Z - FING_L / 2                        # 손잡이 끝 15 mm 의 가운데
CR_H = R2 + HAN_E                                  # 축에서 손잡이 기둥 가운데까지
# 굴대마다 (뒤 반지름, 앞 반지름, 뒤끝 높이, 앞끝 높이): 기울어 뒤 모서리와 앞 모서리에서만 닿는다고 봄
SHAFT = dict(S=(SR_B + CLR, SR_F + CLR, W0, S_TOP), O=(TUBE_R + CLR, TUBE_R + CLR, W0, TUBE_TOP), H=(SHAFT_H + CLR, SHAFT_H + CLR, W0, RHUB_TOP))


class Batch:
    """자세 여러 개의 평형식"""

    def __init__(self, phis):
        self.phis = [float(p) for p in phis]
        ts = [kin(p) for p in self.phis]
        self.X = {j: np.array([t[j] for t in ts]) for j in JN}
        self.W = {b: np.array([rates(p)[b] for p in self.phis]) for b in BODIES}
        self.n = n = len(ts)
        self.W[None] = np.zeros(n)
        a = np.zeros((n, 15, 15))
        for ji, (j, (bk, fr)) in enumerate(JOINT.items()):
            for sg, bd in ((-1.0, bk), (1.0, fr)):
                if bd is None:
                    continue
                i, r = BODIES.index(bd) * 3, self.X[j] - self.X[REF[bd]]
                a[:, i, 2 * ji] += sg
                a[:, i + 1, 2 * ji + 1] += sg
                a[:, i + 2, 2 * ji] -= sg * r[:, 1]
                a[:, i + 2, 2 * ji + 1] += sg * r[:, 0]
        self.A = a
        self.rel = {j: np.where(np.abs(self.W[f] - self.W[b]) < 1e-9, 0.0, np.sign(self.W[f] - self.W[b])) for j, (b, f) in JOINT.items()}

    def wrench(self, body, p, f):
        """몸 body 의 점 p 에 힘 f(n×2×m)가 걸릴 때 식 오른쪽(음수로 옮긴 값)"""
        i, r = BODIES.index(body) * 3, p - self.X[REF[body]]
        b = np.zeros((self.n, 15, f.shape[2]))
        b[:, i] -= f[:, 0]
        b[:, i + 1] -= f[:, 1]
        b[:, i + 2] -= r[:, :1] * f[:, 1] - r[:, 1:] * f[:, 0]
        return b

    def solve(self, mu, dirn, unk, loads, iters=60, ax=0.0):
        """unk = (몸, 점, 높이, 방향 n×2): 크기를 모르는 힘. loads = [(몸, 점, 높이, 힘 n×2×m)].
        돌려줌 (마디 힘 {j: n×2×m}, 모르는 힘의 크기 n×m, 풀렸는가, 굴대마다 뒤·앞 모서리 힘)"""
        ub, up, uz, ud = unk
        m = loads[0][3].shape[2]
        a = self.A.copy()
        a[:, :, 14] = -self.wrench(ub, up, ud[:, :, None])[:, :, 0]
        good = np.abs(np.linalg.det(a)) > 1e-3
        inv = np.linalg.inv(np.where(good[:, None, None], a, np.eye(15)))
        b0 = sum(self.wrench(q[0], q[1], q[3]) for q in loads)
        x = inv @ b0
        nrm = lambda f: np.hypot(f[:, 0], f[:, 1])   # noqa: E731
        ur = ((self.X["C"] - self.X["S"]) / R2)[:, :, None]
        big, d, edge = 1e7, np.zeros((self.n, m)), {}
        for _ in range(iters):
            F = {j: x[:, 2 * i:2 * i + 2] for i, j in enumerate(JN)}
            un = ud[:, :, None] * x[:, 14:15]
            on = {"S": [(-F["C"], ZP_)], "O": [(-F["Q"], ZK_)], "H": [(-F["T"], ZP_)]}         # 굴대가 받쳐야 할 바깥 힘(높이와 함께)
            for bd, _, z, f in list(loads) + [(ub, up, uz, un)]:
                for j, bb in (("S", "c2"), ("O", "c1"), ("H", "rock")):
                    if bd == bb:
                        on[j].append((f, z))
            mom = {}
            for j, (rb, rf, z0, z1) in SHAFT.items():
                ff = sum(f * ((z - z0) / (z1 - z0)) for f, z in on[j])
                fb = sum(f * ((z1 - z) / (z1 - z0)) for f, z in on[j])
                if j == "S" and ax:                                                          # 앞뒤로 비스듬한 몫이 크랭크 팔 길이만큼 더 젖힘
                    ff, fb = ff + ur * x[:, 14:15] * ax * CR_H / (z1 - z0), fb - ur * x[:, 14:15] * ax * CR_H / (z1 - z0)
                edge[j] = (nrm(fb), nrm(ff))
                mom[j] = mu * (rb * edge[j][0] + rf * edge[j][1])
            for j, r in R_J.items():
                mom[j] = mu * r * nrm(F[j])
            mom["Q"] = mom["Q"] + mu * (ZP_ - ZK_) * nrm(F["L"]) * FACE_K                     # 링크가 앞 끝 핀의 높이 차이로 젖혀져 부채꼴 판·귀에 눌리는 마찰
            mom["S"] = mom["S"] + mu * abs(ax) * np.abs(x[:, 14]) * (AX_F if ax > 0 else AX_B)                            # 손이 앞뒤로 비스듬할 때 뒷면(뒤로)이나 어깨와 고리들(앞으로)이 눌리는 마찰
            b = b0.copy()
            for j, (bk, fr) in JOINT.items():
                t = mom[j] * (dirn * self.rel[j])[:, None]
                b[:, BODIES.index(fr) * 3 + 2] += t
                if bk:
                    b[:, BODIES.index(bk) * 3 + 2] -= t
            xn = np.clip(inv @ b, -big, big)
            d = np.abs(xn - x).max(axis=1) / (1.0 + np.abs(xn).max(axis=1))
            x = xn
            if float(d.max()) < 1e-9:
                break
        ok = (d < 1e-5) & (np.abs(x).max(axis=1) < big / 2) & good[:, None]
        return {j: x[:, 2 * i:2 * i + 2] for i, j in enumerate(JN)}, x[:, 14], ok, edge


AX_B = C2_HUB                                      # 뒤로 밀리면 통 뒷면이 받침판 턱에 눌림
AX_F = C2_END + (L23 * K.RING_OD / 2 * max(abs(rates(t["phi"])["link"] - rates(t["phi"])["pit"]) for t in sweep()[::4])
                 + L12 * K.RING_OD / 2 * max(abs(rates(t["phi"])["rock"] - rates(t["phi"])["pit"]) for t in sweep()[::4])) / L13   # 앞으로 당기면 손잡이 핀 어깨 + 두 고리(나눠 받는 몫 곱하기 도는 빠르기)
FACE_K = (LK + EYE_K[1]) / (LK + PIN_Q + EAR_OUT)  # 젖혀진 링크: 누르는 두 자리의 (마찰 팔의 합)/(사이 거리)의 큰 값
N_F = 360


@lru_cache(None)
def batch():
    """한 바퀴 1도마다 + 흔들이 막대가 멈칫하는 두 각 둘레 2도 안은 0.1도마다"""
    return Batch(sorted([TAU * i / N_F for i in range(N_F)] + [(c + 0.1 * k) * DEG for c in rock_dead() for k in range(-20, 21)]))


def drive(mu, dirn, load, z=None, tilt=0.0, ax=0.0, assist=1.0, bt=None):
    """손잡이를 높이 z 에서 도는 쪽으로(접선에서 tilt 도 비스듬히) 밀고, load("c1" 주축 크랭크 핀 / "rock" 흔들이 막대 아래 끝)에 1 뉴턴이 움직임을 막을 때의 (손 힘, 풀렸는가)"""
    bt = bt or batch()
    u = (bt.X["C"] - bt.X["S"]) / R2
    tn = np.stack([-u[:, 1], u[:, 0]], 1) * dirn
    hd = tn * math.cos(tilt * DEG) + u * math.sin(tilt * DEG)
    j = {"c1": "Q", "rock": "T"}[load]
    r = bt.X[j] - bt.X[REF[load]]
    v = np.stack([-r[:, 1], r[:, 0]], 1) * (np.sign(bt.W[load]) * dirn)[:, None]
    v /= np.linalg.norm(r, axis=1)[:, None]
    _, h, ok, _ = bt.solve(mu, dirn, ("c2", bt.X["S"] + u * CR_H, z or Z_NEAR, hd), [(load, bt.X[j], ZK_ if load == "c1" else (W0 + RW1) / 2, (-assist * v)[:, :, None])], ax=ax)
    return h[:, 0], ok[:, 0]


def lock_mu(load, z=None, tilt=0.0, ax=0.0, top=3.0):
    """잠기기 시작하는 마찰 계수(두 방향, batch 의 모든 자세)와 자리"""
    best = (top, None, 0)
    for dirn in (1, -1):
        lo, hi, at = 0.0, top, None
        while hi - lo > 0.005:
            m = (lo + hi) / 2
            h, ok = drive(m, dirn, load, z, tilt, ax)
            bad = np.where(~ok | (h <= 0))[0]
            if len(bad):
                hi, at = m, round(batch().phis[int(bad[0])] / DEG, 1)
            else:
                lo = m
        if lo < best[0]:
            best = (lo, at, dirn)
    return best


@lru_cache(None)
def hand_need():
    """n157 의 셈: 일을 받는 부품(주축 크랭크의 핀)이나 흔들이 막대 끝에 1 뉴턴 짐을 걸고 천천히 돌릴 때 드는 가장 큰 손 힘. {(짐, 마찰): 힘}"""
    top = lambda mu, ld: max(float(np.where(ok & (h >= 0), h, 1e9).max()) for dr in (1, -1) for h, ok in [drive(mu, dr, ld)])   # noqa: E731
    return {(ld, mu): top(mu, ld) for ld in ("c1", "rock") for mu in MUS}


# ═════════════════ 억지로 밀 때의 힘 ═════════════════
def grip_points(bt):
    """손이 닿을 수 있는 자리: 이름 (몸, 점, 높이)"""
    X = bt.X
    mid = lambda a, b, k: X[a] * (1 - k) + X[b] * k   # noqa: E731
    han = X["S"] + (X["C"] - X["S"]) * CR_H / R2
    d = X["L"] - X["O"]
    far = X["L"] + d / np.linalg.norm(d, axis=1)[:, None] * EYE_K[1]
    zr = (W0 + RW1) / 2
    return {"손잡이 끝": ("c2", han, Z_HAND), "손잡이 뿌리": ("c2", han, Z_NEAR), "주축 크랭크 핀": ("c1", X["Q"], ZK_), "주축 크랭크 부채 끝": ("c1", far, (W0 + W1) / 2),
            "주축 크랭크 가운데": ("c1", mid("O", "Q", 0.6), (W0 + W1) / 2), "링크 가운데": ("link", mid("Q", "L", 0.5), ZK_), "피트먼 오른끝": ("pit", X["L"], ZP_), "피트먼 왼끝": ("pit", X["T"], ZP_),
            "피트먼 오른쪽 가운데": ("pit", mid("L", "C", 0.5), ZP_), "피트먼 왼쪽 가운데": ("pit", mid("C", "T", 0.5), ZP_), "흔들이 막대 끝": ("rock", X["T"], zr), "흔들이 막대 가운데": ("rock", mid("H", "T", 0.5), zr)}


def hold_angles():
    """한 바퀴 6도마다 + 흔들이 막대가 멈칫하는 두 각 둘레 2도 안은 0.1도마다"""
    a = [float(x) for x in range(0, 360, 6)]
    for c in rock_dead():
        a += [c + 0.1 * k for k in range(-20, 21)]
    return sorted(a)


@lru_cache(None)
def hold_sweep():
    """한 손이 어느 자리든 10 뉴턴(12 방향, 사이 방향까지 덮게 조금 크게)으로 밀고, 다른 손이 다른 자리를 붙잡음(그 자리가 움직이는 쪽으로 버팀, HOLD 를 넘으면 미끄러지므로 그만큼 줄임).
    마찰 네 가지, 두 방향. 부품 단면마다 가장 큰 응력을 모음: {이름: (응력, 붙잡은 곳, 민 곳, 마찰, 각)}"""
    bt = Batch([a * DEG for a in hold_angles()])
    G_, e = grip_points(bt), 1e-5
    ga, gb = grip_points(Batch([p - e for p in bt.phis])), grip_points(Batch([p + e for p in bt.phis]))
    th = np.arange(12) * TAU / 12
    D = np.broadcast_to(np.stack([np.cos(th), np.sin(th)], 0)[None] * HAND / math.cos(TAU / 24), (bt.n, 2, 12))
    best = {}
    for hn, (hb, hp, hz) in G_.items():
        v = (gb[hn][1] - ga[hn][1]) / (2 * e)
        sp = np.linalg.norm(v, axis=1)
        ud = v / np.maximum(sp, 1e-9)[:, None]
        for pn, (pb, pp, pz) in G_.items():
            if pn == hn or (pb == hb == "c2"):
                continue
            for mu in MUS:
                for dirn in ((1, -1) if mu else (1,)):
                    F, h, ok, edge = bt.solve(mu, dirn, (hb, hp, hz, ud), [(pb, pp, pz, D)], iters=25)
                    k = np.minimum(1.0, HOLD / np.maximum(np.abs(h), 1e-9)) * ok * (sp > 1e-3)[:, None]
                    F = {j: f * k[:, None, :] for j, f in F.items()}
                    ext = [(pb, pp, pz, D * k[:, None, :]), (hb, hp, hz, ud[:, :, None] * (h * k)[:, None, :])]
                    for nm, s in stresses(bt, F, ext, {j: (a * k, b * k) for j, (a, b) in edge.items()}).items():
                        s = np.atleast_2d(s)
                        if s.shape[0] != bt.n:
                            continue
                        i = np.unravel_index(int(np.argmax(s)), s.shape)
                        if s[i] > best.get(nm, (0.0,))[0]:
                            best[nm] = (float(s[i]), hn, pn, mu, bt.phis[i[0]] / DEG)
    return best


def _nrm(f):
    return np.hypot(f[:, 0], f[:, 1]) if np.ndim(f) else 0.0


@lru_cache(None)
def sections():
    """단면 계수와 판 폭(입체·평면에서 잼)"""
    fit = K.FIT_D
    wmin = lambda pl, c, r: min(w for w in (section_width(pl, c, r, a) for a in range(0, 360, 10)) if w > 0)   # noqa: E731
    bp = base_plan()
    rp, kp = rock_plan(), link_plan()
    arms = dict(S=(180.0, 0.0, 270.0), O=(180.0,), H=(270.0,))                                       # 받침판이 뻗은 쪽
    ce, rd, pr = dict(S=S, O=O, H=H), dict(S=PAD_S, O=PAD_O, H=PAD_H), dict(S=SR_B, O=TUBE_R, H=SHAFT_H)
    d = {"p" + k: min(section_width(bp, ce[k], rd[k], a) for a in v) for k, v in arms.items()}
    d.update({"r" + k: wmin(bp, ce[k], pr[k]) for k in arms})
    return dict(S0=_w(2 * SR_B), S1=_w(2 * SR_F), O=_w(2 * TUBE_R, fit), H=_w(2 * SHAFT_H, fit), C=_w(2 * PIN_L, fit), CB=_w(2 * BOSS_R, fit), Q=_w(2 * PIN_Q),
                rock=section_width(rp, (0.0, 0.0), LR / 2, 0.0), linkQ=2 * (EYE_K[0] - PIN_Q - CLR), linkm=section_width(kp, (0.0, 0.0), LK / 2, 0.0), **d)


PIT_CUT = (("피트먼 왼쪽 가운데", L23 / 2, 0.0), ("피트먼 가운데 구멍 왼쪽 옆", L23 - EYE_P[1], 0.0), ("피트먼 가운데 구멍 단면", L23, 2 * (PIN_C + CLR)),
           ("피트먼 가운데 구멍 오른쪽 옆", L23 + EYE_P[1], 0.0), ("피트먼 오른쪽 가운데", L23 + L12 / 2, 0.0))


def stresses(bt, F, ext, edge):
    """자세·방향마다 단면 응력(MPa). 굴대 뿌리는 그 단면보다 앞에 걸린 힘 모두의 굽힘(벡터 합)"""
    q = sections()
    of = lambda b: [(f, z) for bb, _, z, f in ext if bb == b]   # noqa: E731
    bend = lambda fs, z0: _nrm(sum(f * max(z - z0, 0.0) for f, z in fs))   # noqa: E731
    c2 = [(-F["C"], ZP_)] + of("c2")
    c1 = [(-F["Q"], ZK_)] + of("c1")
    rk = [(-F["T"], ZP_)] + of("rock")
    o = {}
    mS, mO, mH = bend(c2, 0.0), bend(c1, 0.0), bend(rk, 0.0)
    o["둘째 크랭크 굴대 뿌리"] = bend(c2, Z_PAD) / q["S0"]
    o["둘째 크랭크 굴대 가는 곳"] = edge["S"][1] * (S_TOP - S_STEP) / q["S1"]
    o["주축 굴대 통 뿌리"] = bend(c1, Z_PAD) / q["O"]
    o["위 축 뿌리"] = bend(rk, Z_PAD) / q["H"]
    hd = [(f, z) for f, z in c2 if z > PIN_TOP]
    o["손잡이 기둥 뿌리"] = bend(hd, PIN_TOP) / _w(2 * HAN_R)
    o["손잡이 핀 뿌리"] = bend(c2, SH) / _w(2 * PIN_C)
    for nm, j in (("링크 핀", "L"), ("흔들이 막대 핀", "T")):
        o[nm + " 뿌리"] = _nrm(F[j]) * (ZP_ - SH) / q["C"]
        o[nm + " 밑 돋을 뿌리"] = _nrm(F[j]) * (ZP_ - (Z_K[1] if j == "L" else RW1)) / _w(2 * (BOSS_L if j == "L" else BOSS_R), K.FIT_D)
    o["주축 크랭크 핀 뿌리"] = _nrm(F["Q"]) * (ZK_ - W1) / q["Q"]
    # 링크: 앞 끝 핀의 높이 차이가 만드는 굽힘을 앞 끝 밑(온 폭)과 크랭크 핀 구멍 둘레(귀와 눈 가장자리가 버팀)가 받음 + 당김 + 손이 가운데를 밀 때 판 안 굽힘
    t = Z_K[1] - Z_K[0]
    mk = _nrm(F["L"]) * (ZP_ - ZK_)
    mid = sum((_nrm(f) for f, _ in of("link")), np.zeros_like(mk)) * LK / 4
    o["링크 판"] = mk / (q["linkm"] * t * t / 6) + _nrm(F["L"]) / (q["linkm"] * t) + mid / (t * q["linkm"] ** 2 / 6)
    ear_n = mk / (EYE_K[0] + PIN_Q)
    o["링크 구멍 둘레"] = ear_n * EYE_K[0] / (q["linkQ"] * t * t / 6) + _nrm(F["Q"]) / (q["linkQ"] * t)
    he = EAR_OUT * math.tan(CONE * DEG) + 1.0
    o["주축 크랭크 핀의 귀"] = ear_n * EAR_OUT / (EAR_WQ * he * he / 6)
    # 피트먼: 세 구멍과 손의 힘을 막대에 직각인 쪽으로 나눠 판 안 굽힘(구멍 단면은 구멍 몫을 뺌)
    pl, tp = pit_plan(), Z_P[1] - Z_P[0]
    ux = (bt.X["L"] - bt.X["T"]) / L13
    fs = [(bt.X["L"], F["L"]), (bt.X["C"], F["C"]), (bt.X["T"], F["T"])] + [(p, f) for bb, p, _, f in ext if bb == "pit"]
    for nm, x, hole in PIT_CUT:                            # 단면 오른쪽에 걸린 힘 모두의 돌림힘
        c = bt.X["T"] + ux * x
        mm = sum((r[:, :1] * f[:, 1] - r[:, 1:] * f[:, 0]) * (np.mean(np.einsum("ni,ni->n", r, ux)) > 1e-6) for r, f in ((p - c, f) for p, f in fs))
        w = section_width(pl, (0.0, 0.0), x, 0.0)
        o[nm] = np.abs(mm) / (tp * (w ** 3 - hole ** 3) / 6 / w) + (_nrm(F["T"]) + _nrm(F["L"])) / 2 / ((w - hole) * tp)
    tr = RW1 - W0                                          # 흔들이 막대: 손이 가운데를 밀 때 판 안 굽힘 + 핀이 앞에 있어 생기는 앞뒤 굽힘 + 당김
    mr = sum((_nrm(f) for bb, p, _, f in ext if bb == "rock" and np.linalg.norm(p[0] - bt.X["T"][0]) > 1.0), np.zeros_like(mk)) * LR / 4
    o["흔들이 막대 판"] = mr / (tr * q["rock"] ** 2 / 6) + _nrm(F["T"]) * (ZP_ - (W0 + RW1) / 2) / (q["rock"] * tr * tr / 6) + _nrm(F["T"]) / (q["rock"] * tr)
    ta = HUB_TOP - W0
    o["둘째 크랭크 팔"] = bend(c2, (W0 + HUB_TOP) / 2) / (2 * C2_HUB * ta * ta / 6) + sum(_nrm(f) for f, _ in c2) * CR_H / (ta * ((2 * C2_HUB) ** 3 - (2 * SR_B + 2 * CLR) ** 3) / 6 / (2 * C2_HUB))
    t1 = W1 - W0
    o["주축 크랭크 판"] = _nrm(F["Q"]) * (R1 - C1_FAR + 6.0) / (t1 * (2 * BOSS_R) ** 2 / 6) + _nrm(F["Q"]) * (ZK_ - (W0 + W1) / 2) / (2 * BOSS_R * t1 * t1 / 6)
    for nm, mm, k in (("둘째 크랭크 굴대", mS, "S"), ("주축", mO, "O"), ("위 축", mH, "H")):
        o[f"받침판 판({nm} 바로 둘레)"] = mm / (q["r" + k] * Z_PAD ** 2 / 6)
        o[f"받침판 판({nm} 턱 바깥)"] = mm / (q["p" + k] * Z_BASE ** 2 / 6)
    return o


# ═════════════════ 끼임(앞모습) ═════════════════
FING_TRAP = 53.0                                   # 손가락 양쪽 면이 이보다 크게 벌어지면(두 면 마찰 0.5 의 각 두 배) 손가락이 밀려 나와 안 끼임(n158 과 같음)
ONE_BODY = ({"둘째 크랭크", "손잡이"}, {"주축 크랭크", "주축 크랭크 돋은 자리"})


def nip_bodies():
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (무엇과 함께 움직이나, 앞에서 본 윤곽, 앞면 높이)"""
    fill = lambda g: Polygon(g.exterior)   # noqa: E731
    d = {"둘째 크랭크": ("c2", fill(c2_plan()), HUB_TOP), "손잡이": ("c2", circ(HAN_R, (CR_H, 0.0)), TIP_Z), "주축 크랭크": ("c1", fill(c1_plan()), W1), "주축 크랭크 돋은 자리": ("c1", fill(c1_wall()), TUBE_TOP),
         "링크": ("link", fill(link_plan().buffer(1.5).buffer(-1.5)), Z_K[1]), "피트먼": ("pit", fill(pit_plan()), Z_P[1]), "흔들이 막대": ("rock", fill(rock_plan().buffer(1.5).buffer(-1.5)), RW1),
         "받침판": ("fix", fill(base_plan()), Z_BASE), "주축 굴대 통과 빗장": ("fix", circ(CAP_R, O), HEAD_TOP), "위 축과 귀": ("fix", circ(SHAFT_H + EAR_OUT, H), ear_top(Z_EAR_H)),
         "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 60.0)}
    for h in H_ANCH:
        d["받침 꼬치"] = ("fix", circ(K.SKEWER_D / 2, K.hole(h)), SK_BACK + SK_PEG)
    return d


@lru_cache(None)
def pinch(n=720, step=2.0):
    """손가락 끼임을 점마다(n130 의 기준, n158 의 셈): 부품 윤곽의 점마다(2 mm) 거기 옆면을 댄 손가락(뒤판 쪽으로 세운 원기둥)이 맞은편 부품에 닿을 때까지의 틈을 한 바퀴 두 방향으로 따라감.
    지름 16 손가락이 다른 것에 안 걸리고 들어간 뒤 그 점의 틈이 12 로 닫히면, 누르는 힘 = 손 돌림힘(10 뉴턴) 나누기 틈이 줄어드는 빠르기(마찰이 하나도 안 막는 센 쪽 셈).
    손가락 끝은 두 부품 가운데 낮은 쪽 앞면까지 들어간다고 보고, 그보다 앞으로 나온 것은 모두 길을 막는 것으로 셈. 돌려줌 {(가, 나): (끼이는 자리 수, 가장 센 힘, 크랭크 각, 점)}"""
    bod = nip_bodies()
    ts = [kin(2 * math.pi * k / n) for k in range(n)]
    where = lambda kd, t: {"c2": (t["phi"], t["S"]), "c1": (t["psi"], t["O"]), "link": (t["link"], t["Qh"]), "pit": (t["pit"], t["Th"]), "rock": (t["rock"], t["H"]), "fix": (0.0, (0.0, 0.0))}[kd]   # noqa: E731
    G, E = {}, {}
    for nm, (kd, g, _) in bod.items():
        g = g.simplify(0.02)
        E[nm], G[nm] = _edge(g, step), []
        for t in (ts if kd != "fix" else ts[:1]):
            a, c = where(kd, t)
            h = affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c)
            shapely.prepare(h)
            G[nm].append(h)
        G[nm] = G[nm] * (n if kd == "fix" else 1)
    GA = {k: np.array(v) for k, v in G.items()}
    out, NEAR = {}, {}
    for a in bod:
        for b in bod:
            if a == b or (bod[a][0] == bod[b][0] and bod[a][0] == "fix") or {a, b} in ONE_BODY:
                continue
            P0, N0 = E[a]
            tip = min(bod[a][2], bod[b][2])
            obs = [o for o in bod if bod[o][2] >= tip]
            pk = tuple(sorted((a, b)))
            if pk not in NEAR:
                NEAR[pk] = shapely.distance(GA[a], GA[b])
            near = NEAR[pk]
            if near.min() >= 12.0:
                continue
            f12, Pa, Na = np.full((n, len(P0)), 50.0), [], []
            for k, t in enumerate(ts):
                an, c = where(bod[a][0], t)
                rot = np.array([[math.cos(an), math.sin(an)], [-math.sin(an), math.cos(an)]])
                p, nn = P0 @ rot + np.array(c), N0 @ rot
                Pa.append(p)
                Na.append(nn)
                if near[k] < 14.0:
                    f12[k] = shapely.distance(shapely.points(p + nn * 6.0), G[b][k]) - 6.0
            P16 = np.array(Pa) + np.array(Na) * FING_D / 2
            for dr in (1, -1):
                nx = np.roll(f12, -dr, axis=0)
                for k, j in zip(*np.where((f12 > 0) & (nx <= 0))):
                    c = Pa[k][j] + Na[k][j] * 6.0
                    qq = np.array(shapely.shortest_line(Point(*c), G[b][k]).coords[1])
                    u = (qq - c) / max(np.linalg.norm(qq - c), 1e-9)
                    if math.degrees(math.acos(max(-1.0, min(1.0, float(u @ Na[k][j]))))) > FING_TRAP or any(G[o][k].distance(Point(*c)) < 5.7 for o in obs if o not in (a, b)):
                        continue                                  # 벌어진 쐐기라 손가락이 밀려 나오거나, 다른 것에 먼저 닿음(그 짝에서 따로 잼)
                    ks = (k - dr * np.arange(n)) % n                 # 거슬러 올라가며 틈이 열려 있던 동안, 지름 16 손가락이 안 걸리고 놓일 수 있던 자세가 있는가
                    shut = np.where(f12[ks, j] <= 0)[0]
                    ks = ks[:shut[0]] if len(shut) else ks
                    for o, need in [(b, FING_D / 2)] + [(o, FING_D / 2 - 0.3) for o in obs]:
                        if len(ks):
                            ks = ks[shapely.distance(shapely.points(P16[ks, j]), GA[o][ks]) >= need]
                    if not len(ks):
                        continue
                    v = HAND * CR_H * (2 * math.pi / n) / max(f12[k, j] - nx[k, j], 1e-9)
                    key = tuple(sorted((a, b)))
                    m, w, at, pt = out.get(key, (0, 0.0, 0, None))
                    out[key] = (m + 1, max(w, v), k * 360 // n if v > w else at, tuple(np.round(c, 1)) if v > w else pt)
    return out


# ═════════════════ 원본 대조(실제 입체) ═════════════════
@lru_cache(None)
def solid_kin_error():
    """실제 부품 입체의 핀·구멍 가운데 대조: 12자세에서 핀 높이로 잘라, 핀 단면 가운데와 짝 구멍 단면 가운데(또는 틈)의 어긋남 최댓값"""
    worst = 0.0
    for a in range(0, 360, 30):
        t = kin(a * DEG)
        d = movers(t)
        for pin, k, r in (("둘째 크랭크", "C", PIN_C), ("링크", "L", PIN_L), ("흔들이 막대", "T", PIN_T)):
            c1 = K.D.man_slice(d[pin], ZP_).intersection(circ(r + 1.0, t[k])).centroid.coords[0]
            hole = circ(r + 1.0, t[k]).difference(K.D.man_slice(d["피트먼"], ZP_))
            x0, y0, x1, y1 = hole.bounds
            worst = max(worst, math.dist(c1, ((x0 + x1) / 2, (y0 + y1) / 2)))
        gap = K.D.man_slice(d["주축 크랭크"], ZK_).intersection(circ(PIN_Q + 0.5, t["Q"])).distance(K.D.man_slice(d["링크"], ZK_))      # 열쇠 홈이 있는 구멍은 틈으로
        worst = max(worst, abs(gap - CLR))
    return worst


@lru_cache(None)
def nominal_overlaps():
    worst, who, n = 0.0, "", 0
    for a in range(0, 360, 5):
        v, w = overlaps(all_solids(kin(a * DEG)), True)
        n += 1
        if v > worst:
            worst, who = v, f"{w}(손잡이 {a}도)"
    return worst, who, n


# ═════════════════ 놀음 ═════════════════
@lru_cache(None)
def _notch_deg(which, ang):
    """열쇠 홈이 있는 구멍에서 핀이 ang(도, 구멍 부품에서 잰 각) 쪽으로 갈 수 있는 거리(구멍 모양에서 잼)"""
    r, notch, w = {"Q": (PIN_Q, NOTCH_Q, EAR_WQ), "H": (SHAFT_H, NOTCH_H, EAR_W)}[which]
    solid = circ(r + 6.0).difference(key_hole(r, notch, (0.0, 0.0), w))
    lo, hi = 0.0, 2.0
    for _ in range(14):
        m = (lo + hi) / 2
        if solid.intersection(circ(r, (m * math.cos(ang * DEG), m * math.sin(ang * DEG)))).area > 1e-3:
            hi = m
        else:
            lo = m
    return lo


def _notch_slack(which, ang):
    """각을 1도로 맞춰 한 번 잰 값을 다시 씀"""
    return _notch_deg(which, int(round(ang)) % 360)


def _worst_off(ph, sgn, out="psi"):
    """주축 크랭크(또는 흔들이 막대) 각이 sgn 쪽으로 가장 많이 가게 마디마다 틈을 준 어긋남"""
    h, off = 1e-4, {}
    t0 = kin(ph)
    for j in JN:
        g = [_wrap(kin(ph, {j: u})[out] - kin(ph, {j: (-u[0], -u[1])})[out]) / (2 * h) for u in ((h, 0.0), (0.0, h))]
        n = math.hypot(*g)
        if n < 1e-9:
            off[j] = (0.0, 0.0)
            continue
        c = CLR
        if j in ("Q", "H"):                                # 구멍 부품이 u 쪽으로 가면 핀은 구멍 안에서 반대쪽
            d = math.degrees(math.atan2(-sgn * g[1], -sgn * g[0]) - t0["link" if j == "Q" else "rock"])
            c = min(_notch_slack(j, d + k) for k in (-4.0, 0.0, 4.0))
        off[j] = (sgn * c * g[0] / n, sgn * c * g[1] / n)
    return off


@lru_cache(None)
def backlash():
    """[(손잡이 각, 손잡이를 붙잡았을 때 주축이 노는 각, 주축을 붙잡았을 때 손잡이가 헛도는 각, 손잡이를 붙잡았을 때 흔들이 막대가 노는 각)] 모두 도"""
    rows = []
    for a in range(0, 360, 5):
        p = a * DEG
        s = [_wrap(kin(p, _worst_off(p, k))["psi"] - kin(p)["psi"]) for k in (1, -1)]
        q = [_wrap(kin(p, _worst_off(p, k, "rock"))["rock"] - kin(p)["rock"]) for k in (1, -1)]
        rows.append((a, (s[0] - s[1]) / DEG, (s[0] - s[1]) / DEG / rates(p)["c1"], (q[0] - q[1]) / DEG))
    return rows


JPAIR = (("S", "받침판", "둘째 크랭크"), ("C", "둘째 크랭크", "피트먼"), ("L", "링크", "피트먼"), ("Q", "주축 크랭크", "링크"), ("O", "받침판", "주축 크랭크"), ("T", "흔들이 막대", "피트먼"), ("H", "받침판", "흔들이 막대"))


@lru_cache(None)
def play_solid():
    """놀음 셈을 실제 입체로 확인: 틈을 거의 다 쓴 자세(0.95배)에서는 겹침 0, 틈보다 더 간 자세(1.4배)에서는 마디 일곱이 모두 파고듦. (겹침 최대, 어디, 1.4배에서 파고든 부피 최솟값)"""
    st = statics()
    worst, who, bite = 0.0, "", 1e9
    names = ("둘째 크랭크", "주축 크랭크", "링크", "흔들이 막대", "피트먼", "받침판", "굴대 빗장", "주축 꼬치", "위 축 꼬치")
    for a in range(0, 360, 30):
        for sg in (1, -1):
            off = _worst_off(a * DEG, sg)
            d = {**movers(kin(a * DEG, {k: (0.95 * v[0], 0.95 * v[1]) for k, v in off.items()})), **st}
            for p, q in itertools.combinations(names, 2):
                v = hit(d[p], d[q])
                if v > worst:
                    worst, who = v, f"{p}~{q}(손잡이 {a}도)"
            d = {**movers(kin(a * DEG, {k: (1.4 * v[0], 1.4 * v[1]) for k, v in off.items()})), **st}
            bite = min([bite] + [hit(d[p], d[q]) for j, p, q in JPAIR if math.hypot(*off[j]) > 0.1])
    return worst, who, bite


# 맞닿아 움직이거나 끼워진 짝(링크 마개는 링크 속 막힌 구멍에 있어 링크가 먼저 닿음): 놀음 여유 셈에서만 뺌(겹침 검사에는 모두 넣음)
JOINTS = {frozenset(p) for p in [(a, b) for _, a, b in JPAIR] + [("굴대 빗장", "주축 크랭크"), ("주축 꼬치", "주축 크랭크"), ("위 축 꼬치", "흔들이 막대"), ("주축 크랭크", "링크 마개")]
          + list(itertools.combinations(("링크", "링크 마개", "링크 고리", "피트먼"), 2)) + list(itertools.combinations(("흔들이 막대", "막대 마개", "막대 고리", "피트먼"), 2))}
TW_S = 2 * CLR / (S_TOP - W0)                          # 둘째 크랭크가 기우는 각(구멍 틈 나누기 구멍 길이)
TW_O = min(2 * CLR / (TUBE_TOP - W0), (W0 - Z_PAD + DISC_FWD) / (C1_FAR + CAP_HW))      # 주축 크랭크: 구멍 틈과, 뒤는 받침판·앞은 빗장에 닿을 때까지 가운데 작은 값
TW_H = 2 * CLR / (RHUB_TOP - W0)
PF = RING_Z - Z_P[1]                                   # 피트먼과 고리 사이


def _deltas():
    """부품마다 놀음으로 움직일 수 있는 가장 큰 거리(mm): (옆, 앞, 뒤). 받치는 부품이 움직인 만큼 더함"""
    d = {k: (0.1, 0.1, 0.1) for k in STATIC}
    d["뒤판"] = d["바닥판"] = (0.0, 0.0, 0.0)
    b = W0 - Z_PAD
    d["굴대 빗장"] = (0.3, BAR_UP, 0.1)
    d["둘째 크랭크"] = (CLR + TW_S * (Z_P[0] - W0), (Z_P[0] - SH) + PF + TW_S * (R2 + C2_END), b + TW_S * (R2 + C2_END))
    d["주축 크랭크"] = (CLR + TW_O * (HEAD_TOP - W0), DISC_FWD + TW_O * (R1 + PIN_Q - CAP_HW), b + TW_O * (R1 + BOSS_R))
    d["흔들이 막대"] = (CLR + TW_H * (RW1 - W0), 0.4 + TW_H * RK_HUB, b + TW_H * RK_HUB)
    d["링크"] = (_notch_slack("Q", NOTCH_Q) + d["주축 크랭크"][0], 0.4 + d["주축 크랭크"][1], 0.4 + d["주축 크랭크"][2])
    d["링크 마개"] = d["링크 고리"] = d["링크"]
    d["막대 마개"] = d["막대 고리"] = (CLR + TW_H * (PB0 + SK_CAP - W0), d["흔들이 막대"][1] + TW_H * LR * 0.2, d["흔들이 막대"][2])
    d["피트먼"] = (CLR + d["둘째 크랭크"][0], PF + 0.4 + b, (Z_P[0] - SH) + b + 0.1 + 2 * CLR / (Z_P[1] - Z_P[0]) * EYE_P[1] * 0.2)
    return d


@lru_cache(None)
def play_margins():
    """맞닿아 움직이는 짝 밖의 모든 쌍, 한 바퀴 10도마다(n145 와 같은 셈). 가장 빠듯한 넷"""
    dl, best = _deltas(), {}
    for a in range(0, 360, 10):
        d = all_solids(kin(a * DEG))
        names = list(d)
        for i, p in enumerate(names):
            for q in names[i + 1:]:
                if frozenset((p, q)) in JOINTS or (p in STATIC and q in STATIC) or not _bb_hit(d[p], d[q], 8.0):
                    continue
                g = float(d[p].min_gap(d[q], 8.0))
                if g >= 8.0:
                    continue
                bp, bq = d[p].bounding_box(), d[q].bounding_box()
                if front_proj(d[p]).intersection(front_proj(d[q])).area > 0.5:
                    lo, hi = (p, q) if bp[2] + bp[5] < bq[2] + bq[5] else (q, p)
                    need = dl[lo][1] + dl[hi][2]
                else:
                    need = dl[p][0] + dl[q][0]
                if g - need < best.get((p, q), (1e9,))[0]:
                    best[(p, q)] = (g - need, g, need, a)
    return sorted(best.items(), key=lambda kv: kv[1][0])[:4], dl


@lru_cache(None)
def wall_gap():
    """링크와, 주축 크랭크의 돋은 자리 사이(앞모습) 가장 좁은 틈(한 바퀴 2도마다)과, 놀음·기울기로 다가갈 수 있는 거리"""
    g = min(affinity.translate(affinity.rotate(link_outline(), (t["link"] - t["psi"]) / DEG, origin=(0, 0)), R1, 0.0).distance(c1_wall()) for t in sweep()[::4])
    lash, tl = 0.0, 2 * 0.4 / (EYE_K[0] + PIN_Q + EAR_OUT)
    for a in range(0, 360, 15):
        p, near = a * DEG, None
        for sg in (1, -1):
            for out in ("psi", "link"):
                q = kin(p, _worst_off(p, sg, out))
                near = affinity.translate(affinity.rotate(link_outline(), (q["link"] - q["psi"]) / DEG, origin=(0, 0)), R1, 0.0).distance(c1_wall())
                lash = max(lash, g0(p) - near)
    return g, CLR + lash + tl * (TUBE_TOP - Z_K[0]), lash


def g0(p):
    t = kin(p)
    return affinity.translate(affinity.rotate(link_outline(), (t["link"] - t["psi"]) / DEG, origin=(0, 0)), R1, 0.0).distance(c1_wall())


@lru_cache(None)
def tilt_gaps():
    """세 몸을 구멍 틈만큼 여덟 방향으로 실제로 기울여, 맞닿아 움직이는 짝 밖의 부품까지 가장 가까운 거리. [(거리, 무엇, 각, 기운 각)]"""
    st = statics()
    groups = ((("둘째 크랭크",), TW_S, "S", (W0 + HUB_TOP) / 2), (("주축 크랭크",), TW_O, "O", (W0 + TUBE_TOP) / 2), (("흔들이 막대", "막대 마개", "막대 고리"), TW_H, "H", (W0 + RHUB_TOP) / 2))
    out = []
    for names, th, c, z in groups:
        best = (1e9, "", 0)
        for a in range(0, 360, 20):
            t = kin(a * DEG)
            d = movers(t)
            oth = {k: m for k, m in {**d, **st}.items() if k not in names}
            for az in range(0, 360, 45):
                for n in names:
                    m = tilt_solid(d[n], th, az, (*t[c], z))
                    for k, q in oth.items():
                        if frozenset((n, k)) in JOINTS or not _bb_hit(m, q, 3.0):
                            continue
                        g = float(m.min_gap(q, 3.0))
                        if g < best[0]:
                            best = (g, f"{n}~{k}", a)
        out.append((*best, th / DEG))
    return out


# ═════════════════ 안 빠짐(입체를 실제로 당겨 봄) ═════════════════
BLOCK = {"주축 크랭크": ("굴대 빗장",), "링크": ("주축 크랭크",), "흔들이 막대": ("받침판",), "피트먼": ("링크 고리", "막대 고리"), "둘째 크랭크": ("피트먼",), "굴대 빗장": ("받침판",)}


@lru_cache(None)
def pull_out():
    """부품마다 앞으로 0.05 씩 옮겨 막는 부품에 처음 닿는 거리와, 거기서 0.5·1·2·3 더 갔을 때 걸리는 부피의 최솟값(한 바퀴 36자세). 두 부품이 만날 수 있는 둘레만 잘라 잼(겹침은 그대로). 빗장은 옆으로도 밀어 꼬치에 걸리는지. {이름: (노는 거리 최대, 걸리는 부피 최소)}"""
    st, out = statics(), {}

    def crop(m, o, back, front):
        b = o.bounding_box()
        q = m ^ mf.Manifold.cube((b[3] - b[0] + 1.0, b[4] - b[1] + 1.0, b[5] - b[2] + back + front)).translate((b[0] - 0.5, b[1] - 0.5, b[2] - back))
        q.num_tri()                                  # 잘라 낸 모양을 한 번만 셈
        return q
    for a in range(0, 360, 10):
        d = {**movers(kin(a * DEG)), **st}
        for nm, bl in BLOCK.items():
            if nm == "굴대 빗장" and a:                  # 둘 다 안 움직임
                continue
            pq = [(crop(d[nm], d[b], 8.0, 1.0), crop(d[b], d[nm], 1.0, 8.0)) for b in bl]
            f = lambda z: [hit(x.translate((0.0, 0.0, float(z))), y) for x, y in pq]   # noqa: E731,B023
            z = 0.0
            while z < 4.0 and max(f(z + 0.05)) <= TOL_V:
                z += 0.05
            v = min(min(f(z + s)) for s in (0.5, 1.0, 2.0, 3.0) if nm != "굴대 빗장" or s < 1.5)
            p = out.get(nm, (0.0, 1e9))
            out[nm] = (max(p[0], z), min(p[1], v))
    bar, sk = st["굴대 빗장"], st["주축 꼬치"]
    out["빗장을 옆으로"] = (K.FIT_D / 2 - K.SKEWER_D / 2, min(hit(bar.translate((s * x, 0.0, 0.0)), sk) for s in (1, -1) for x in (0.4, 1.0, 2.0, 3.0)))
    return out


@lru_cache(None)
def ring_force():
    """앞으로 10 뉴턴 당길 때 고리 하나가 받는 가장 큰 힘. 피트먼이 기울어 고리의 안쪽 가장자리(핀에서 5 mm)만 닿고, 반대쪽은 핀 밑 어깨의 바깥 가장자리에 기댄다고 봄.
    손잡이를 당길 때: 둘째 크랭크가 기울며 앞으로 가는 거리가 고리까지의 틈보다 작으면 긴 구멍이 굴대에 먼저 걸려 비트는 몫을 받고 피트먼에는 당기는 힘만 감. 아니면 통 뒤 가장자리를 짚은 지렛대로 더 세게 밂"""
    e = K.RING_OD / 2
    near = R2 - C2_END + C2_HUB
    lift = HAND if TW_S * near < Z_P[0] - SH + PF else HAND * (CR_H + C2_HUB) / near
    return dict(손잡이=lift * (max(L23, L12) + C2_END + BOSS_R) / (L13 - e + BOSS_L), 피트먼_오른끝=HAND * (L13 + EYE_P[0] + BOSS_R) / (L13 - e + BOSS_R), 피트먼_왼끝=HAND * (L13 + EYE_P[2] + BOSS_L) / (L13 - e + BOSS_L))


@lru_cache(None)
def pit_roll():
    """피트먼의 큰 원판 위아래 가장자리를 당기면 긴 쪽을 축으로 구름. 고리에 닿을 만큼 구르기 전에 가운데 구멍이 굵은 핀에 걸려 비트는 몫을 받는지 실제 입체로: (고리에 닿는 각(도), 그 각에서 핀을 파고드는 부피의 최솟값)"""
    th, v = (PF + Z_P[0] - SH) / (K.RING_OD / 2 + C2_END), 1e9
    for a in range(0, 360, 30):
        t = kin(a * DEG)
        d = movers(t)
        for sg in (1, -1):
            v = min(v, hit(tilt_solid(d["피트먼"].translate((0.0, 0.0, PF / 2)), sg * th, t["pit"] / DEG, (*t["C"], ZP_ + PF / 2)), d["둘째 크랭크"]))
    return th / DEG, v


@lru_cache(None)
def bar_force(r_front):
    """손 10 뉴턴이 주축 크랭크를 가장 나쁘게 기울일 때 빗장이 받는 힘(뒤는 판 뒷면 가장자리, 앞은 빗장의 r_front 자리). 앞으로 당기는 몫과 옆으로 미는 몫이 가장 나쁘게 섞인 방향"""
    arm = max(math.hypot(*p) for p in c1_plan().exterior.coords)
    pull = HAND * (arm + C1_FAR) / (C1_FAR + r_front)
    push = HAND * (ear_top(Z_EAR_Q) - (W0 + TUBE_TOP) / 2) / (C1_FAR + r_front)
    return math.hypot(pull, push)


@lru_cache(None)
def ear_stress():
    """앞으로 10 뉴턴 당길 때 귀 둘의 뿌리 응력(링크는 지렛대 몫까지 귀가 다 받음, 흔들이 막대는 긴 구멍이 비트는 몫을 받으면 곧게 당기는 몫만)"""
    he = EAR_OUT * math.tan(CONE * DEG) + 1.0
    f = lambda n, w: n * EAR_OUT / (w * he * he / 6)   # noqa: E731
    lever = lambda arm, hub, r: HAND * (arm + hub) / (hub + r)   # noqa: E731
    bore = TW_H < (0.4 + W0 - Z_PAD) / (RK_HUB + SHAFT_H + EAR_OUT)          # 귀와 뒷면이 닿기 전에 긴 구멍이 먼저 굴대에 걸려 비트는 몫을 받는가
    return f(lever(LK + EYE_K[1], EYE_K[0], PIN_Q), EAR_WQ), f(HAND if bore else lever(LR + BOSS_R, RK_HUB, SHAFT_H), EAR_W), bore


@lru_cache(None)
def ear_report():
    """귀 둘: 끼우는 각에서 상대 판에 걸리는 넓이(0 이어야 함), 일하는 한 바퀴 내내 덮는 넓이의 최솟값(제곱 mm)"""
    s = sweep()[::4]
    f = lambda e, pl, a: e.intersection(affinity.rotate(pl, a, origin=(0, 0))).area   # noqa: E731
    eq, eh = ear_plan(PIN_Q, EAR_Q, (0.0, 0.0), EAR_WQ), ear_plan(SHAFT_H, EAR_H)
    hub = circ(RK_HUB).difference(key_hole(SHAFT_H, NOTCH_H))
    return {"링크": (f(eq, link_plan(), KEY_Q), min(f(eq, link_plan(), (t["link"] - t["psi"]) / DEG) for t in s)),
            "흔들이 막대": (f(eh, hub, KEY_H), min(f(eh, hub, t["rock"] / DEG) for t in s))}


# ═════════════════ 꼬치 뽑힘·손가락 ═════════════════
@lru_cache(None)
def anchor_pull():
    """받침판 꼬치 셋. 손 10 뉴턴은 비스듬한 쪽까지 26 방향, 12 자세. 다른 곳을 붙잡는 경우는 붙잡은 손이 HOLD 까지 버팀(그 자리가 움직이는 두 쪽)"""
    plan, pegs = base_plan().simplify(0.2), [K.hole(h) for h in (H_O, H_H) + H_ANCH]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    bt = Batch([TAU * k / 12 for k in range(12)])
    D = np.broadcast_to(HAND * np.array(dirs)[:, :2].T[None], (12, 2, len(dirs)))
    u = (bt.X["C"] - bt.X["S"]) / R2
    held = []                                          # 다른 곳을 붙잡은 손이 실제로 버티는 힘(HOLD 까지)
    for j, b, z in (("Q", "c1", Z_K[1]), ("L", "pit", Z_P[1]), ("T", "pit", Z_P[1])):
        v = np.array([np.subtract(kin(p + 1e-4)[j], kin(p - 1e-4)[j]) for p in bt.phis])
        v /= np.maximum(np.linalg.norm(v, axis=1), 1e-12)[:, None]
        for mu in (0.0, 0.5):
            for dr in ((1, -1) if mu else (1,)):
                _, h, ok, _ = bt.solve(mu, dr, (b, bt.X[j], z, v), [("c2", bt.X["S"] + u * CR_H, TIP_Z - FING_L / 2, D)])
                held.append((j, z, v[:, :, None] * (np.clip(h, -HOLD, HOLD) * ok)[:, None, :]))
    out = {"손잡이만": 0.0, "다른 곳을 붙잡고 손잡이를 밂": 0.0, "움직이는 부품을 앞으로 당김": 0.0}
    for k in range(12):
        t = kin(TAU * k / 12)
        han = (t["S"][0] + CR_H * math.cos(t["phi"]), t["S"][1] + CR_H * math.sin(t["phi"]), TIP_Z - FING_L / 2)
        for i, dv in enumerate(dirs):
            hand = (han, tuple(HAND * x for x in dv))
            out["손잡이만"] = max(out["손잡이만"], peg_pull_multi(plan, pegs, [hand])[0])
            for j, z, f in held:
                out["다른 곳을 붙잡고 손잡이를 밂"] = max(out["다른 곳을 붙잡고 손잡이를 밂"], peg_pull_multi(plan, pegs, [hand, ((*t[j], z), (float(f[k, 0, i]), float(f[k, 1, i]), 0.0))])[0])
        for p in (t["Q"], t["L"], t["T"], t["C"], (t["L"][0] + EYE_P[0], t["L"][1])):
            out["움직이는 부품을 앞으로 당김"] = max(out["움직이는 부품을 앞으로 당김"], peg_pull_multi(plan, pegs, [((*p, Z_P[1]), (0.0, 0.0, HAND))])[0])
    return out


@lru_cache(None)
def finger_scan():
    """손잡이 끝을 쥔 손가락(지름 16, 끝 15 mm)과 다른 것의 가장 가까운 거리. 손잡이 기둥은 둘째 크랭크와 한 몸이라, 그 몸은 기둥을 뺀 나머지로 잼"""
    best, who = 1e9, ""
    for a in range(0, 360, 10):
        t = kin(a * DEG)
        h = (t["S"][0] + CR_H * math.cos(t["phi"]), t["S"][1] + CR_H * math.sin(t["phi"]))
        fz = _cyl(FING_D / 2, TIP_Z - FING_L, TIP_Z, *h, 48)
        for k, m in all_solids(t).items():
            if k == "둘째 크랭크":
                m = m ^ mf.Manifold.cube((400.0, 400.0, PIN_TOP + 20.0)).translate((-200.0, -200.0, -20.0))
            g = float(fz.min_gap(m, 20.0))
            if g < best:
                best, who = g, k
    return best, who


# ═════════════════ 빨리 돌리기 ═════════════════
@lru_cache(None)
def fast_run():
    """1초에 두 바퀴(고르게)로 돌릴 때: 부품마다 꽉 찬 무게를 앞모습 격자점에 나눠 싣고, 점마다 무게와 빨라짐의 힘을 평형식에 넣어 손잡이(피트먼 바로 앞)에 드는 힘. {마찰: 손 힘 최댓값}, 마디 힘 최대, 무게(그램)"""
    w, e, rho = 2 * TAU, 1e-3, 1.24e-3
    bt = batch()
    k0 = {"c2": ("둘째 크랭크", "S", "phi"), "pit": ("피트먼", "Th", "pit"), "link": ("링크", "Qh", "link"), "c1": ("주축 크랭크", "O", "psi"), "rock": ("흔들이 막대", "H", "rock")}
    plan = {"c2": c2_plan(), "pit": pit_plan(), "link": link_plan(), "c1": c1_plan(), "rock": rock_plan()}
    vol = {"c2": c2_local(), "pit": pit_local(), "link": link_local(), "c1": c1_local(), "rock": rock_local()}
    zc = {"c2": (W0 + HUB_TOP) / 2, "pit": ZP_, "link": ZK_, "c1": (W0 + W1) / 2, "rock": (W0 + RW1) / 2}
    ts = [[kin(p + d) for p in bt.phis] for d in (-e, 0.0, e)]
    loads, grams = [], 0.0
    for b, (_, org, an) in k0.items():
        x0, y0, x1, y1 = plan[b].bounds
        pts = [(x, y) for x in np.linspace(x0, x1, 9)[1:-1] for y in np.linspace(y0, y1, 5)[1:-1] if plan[b].contains(Point(x, y))]
        m = (float(vol[b].volume()) + (2 * float(_sk(0, 0, 0, SK_CAP).volume()) if b in ("link", "rock") else 0.0)) * rho
        grams += m
        for x, y in pts:
            P_ = [np.array([(t[org][0] + x * math.cos(t[an]) - y * math.sin(t[an]), t[org][1] + x * math.sin(t[an]) + y * math.cos(t[an])) for t in tt]) for tt in ts]
            acc = (P_[0] - 2 * P_[1] + P_[2]) / e ** 2 * w * w / 1000.0
            f = (np.array([[0.0, -9.81]]) - acc) * m / len(pts) / 1000.0
            loads.append((b, P_[1], zc[b], f[:, :, None]))
    u = (bt.X["C"] - bt.X["S"]) / R2
    out, big = {}, 0.0
    for mu in (0.0, 0.2, 0.3, 0.5, 0.77):
        h = 0.0
        for dirn in ((1, -1) if mu else (1,)):
            F, H_, ok, _ = bt.solve(mu, dirn, ("c2", bt.X["S"] + u * CR_H, Z_NEAR, np.stack([-u[:, 1], u[:, 0]], 1) * dirn), loads)
            h = max(h, float(np.abs(H_).max()) if ok.all() else 1e9)
            big = max(big, max(float(_nrm(v).max()) for v in F.values())) if mu <= 0.5 else big
        out[mu] = h
    return out, big, grams


@lru_cache(None)
def power_error():
    """마찰 0 일 때 손이 한 일과 짐이 받은 일의 어긋남(비율)"""
    bt, w = batch(), 0.0
    for ld in ("c1", "rock"):
        h, ok = drive(0.0, 1, ld)
        r = R1 if ld == "c1" else LR
        w = max(w, float(np.abs(h * CR_H - np.abs(bt.W[ld]) * r).max()) / CR_H)
    return w


# ═════════════════ 조립 길 ═════════════════
PHI_ASM = 60 * DEG                                 # 조립 그림의 자세
PSI_BAR = 90 * DEG                                    # 빗장을 밀어 넣을 때 주축 크랭크 각


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, t = statics(), kin(PHI_ASM)
    mv, out = movers(t), []
    down = lambda m, oth, z0, step=1.0: max(_hits(m.translate((0.0, 0.0, float(z))), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    for k, z in (("받침판", 30.0), ("받침 꼬치", 30.0), ("위 축 꼬치", 40.0)):
        out.append((k, down(st[k], cur, z, 2.0)))
        cur.append(st[k])
    c1 = _place(c1_local(), PSI_BAR / DEG, *O)
    out.append(("주축 크랭크", down(c1, cur, 20.0)))
    out.append(("굴대 빗장을 왼쪽에서 옆으로", max(_hits(st["굴대 빗장"].translate((-x, 0.0, 0.0)), cur + [c1]) for x in np.arange(0.0, 45.1, 0.5))))
    cur.append(st["굴대 빗장"])
    out.append(("주축 꼬치", down(st["주축 꼬치"], cur + [c1], 40.0, 2.0)))
    cur.append(st["주축 꼬치"])
    q = (O[0], O[1] + R1)
    out.append(("링크를 크랭크 핀에", down(_place(link_local(), PSI_BAR / DEG + KEY_Q, *q), cur + [c1], 15.0, 0.5)))
    rel = kin_stats()["link"]
    out.append(("링크를 반시계로 돌리기", max(_hits(_place(link_local(), PSI_BAR / DEG + KEY_Q + (rel[1] - KEY_Q) * k / 60, *q), cur + [c1]) for k in range(61))))
    cr = list(cur)
    out.append(("흔들이 막대를 위 축에", down(_place(rock_local(), KEY_H, *H), cr + [mv["주축 크랭크"], mv["링크"]], 18.0, 0.5)))
    lo, hi = min(x["rock"] / DEG for x in sweep()), KEY_H
    out.append(("흔들이 막대를 아래로 내리기", max(_hits(_place(rock_local(), lo + (hi - lo) * k / 60, *H), cr) for k in range(61))))
    cur += [mv["주축 크랭크"], mv["링크"], mv["흔들이 막대"]]
    for k, z in (("둘째 크랭크", 20.0), ("피트먼", 36.0), ("링크 마개", 20.0), ("링크 고리", 12.0), ("막대 마개", 20.0), ("막대 고리", 12.0)):
        out.append((k, down(mv[k], cur, z)))
        cur.append(mv[k])
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_asm()))
c1_make = lru_cache(None)(lambda: _flat(c1_local()))
cap_make = lru_cache(None)(lambda: _flat(cap_local()))
link_make = lru_cache(None)(lambda: _flat(link_local()))
rock_make = lru_cache(None)(lambda: _flat(rock_local()))
c2_make = lru_cache(None)(lambda: _flat(c2_local()))
pit_make = lru_cache(None)(lambda: _flat(pit_local().rotate((180.0, 0.0, 0.0))))

PARTS = [
    dict(file="169-base.stl", label="받침판(주축 굴대 통, 둘째 크랭크 굴대, 위 축과 귀 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 넓은 면을 바닥에 놓고 굴대 셋이 위로 서게 뽑아요"),
    dict(file="169-crank1.stl", label="주축 크랭크(부채꼴 판, 귀가 달린 핀)", count=1, make=c1_make, pose="넓은 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
    dict(file="169-bar.stl", label="굴대 빗장(문빗장처럼 가로질러 주축 크랭크를 막는 작은 막대)", count=1, make=cap_make, pose="납작하게 놓고 뽑아요"),
    dict(file="169-link.stl", label="링크(짧은 막대, 한쪽은 열쇠 홈 구멍, 한쪽은 핀)", count=1, make=link_make, pose="납작한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
    dict(file="169-rocker.stl", label="흔들이 막대(한쪽은 열쇠 홈 구멍, 한쪽은 핀)", count=1, make=rock_make, pose="납작한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
    dict(file="169-crank2.stl", label="둘째 크랭크(긴 손잡이 한 몸)", count=1, make=c2_make, pose="뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요"),
    dict(file="169-pitman.stl", label="연결 막대(구멍 셋, 한쪽 끝이 큰 원판)", count=1, make=pit_make, pose="턱이 있는 앞면을 바닥에 놓고 뽑아요. 양 끝 구멍의 좁은 쪽이 아래로 가요"),
]
SKEWERS = [
    dict(len=SK_AX, count=2, use="주축 크랭크 굴대 통 속과 흔들이 막대 위 축 속을 지나 뒤판에", at=[H_O, H_H]),
    dict(len=SK_CAP, count=2, use="마개(연결 막대 양 끝 구멍을 지나 링크와 흔들이 막대의 핀 속 끝까지)", at=[]),
    dict(len=SK_PEG, count=len(H_ANCH), use="받침판 꼬치(받침판 아래쪽 구멍을 지나 뒤판에)", at=list(H_ANCH)),
]
RINGS = {2: 2, 4: 0}
BUY = []

# ═════════════════ 학생에게 ═════════════════
_KS = kin_stats()
CUT_TXT = _cut_text()
_BL = backlash()
LASH_C1 = (min(b[1] for b in _BL), max(b[1] for b in _BL))     # 손잡이를 붙잡았을 때 주축 크랭크가 노는 각
LASH_H = (min(b[2] for b in _BL), max(b[2] for b in _BL))      # 주축 크랭크를 붙잡았을 때 손잡이가 헛도는 각
LASH_R = max(b[3] for b in _BL)
SWING = _KS["rock"][1] - _KS["rock"][0]

GUIDE = dict(
    principle="크랭크는 축에서 비껴난 곳에 핀이 달린 회전 팔이에요. 여기에는 크랭크가 둘 있어요. 긴 연결 막대가 가운데의 둘째 크랭크 핀에 걸려 있어요. "
              "연결 막대의 왼쪽 끝은 위에 매달린 흔들이 막대가 잡아요. 그래서 왼쪽 끝은 좌우로만 흔들리고, 오른쪽 끝은 길쭉한 타원을 그려요. "
              "오른쪽 끝이 그리는 길은 원이 아니에요. 그래서 주축(기계의 힘이 나가는 큰 축) 크랭크의 핀에 바로 끼울 수가 없어요. 그 사이를 짧은 막대인 링크가 이어요. "
              "링크가 꺾였다 펴졌다 하면서 타원과 원의 차이를 메워요. 둘째 크랭크가 한 바퀴 돌면 주축 크랭크도 같은 쪽으로 한 바퀴 돌아요. "
              "바로 앞 번호 168은 크랭크에 긴 홈을 파서 핀이 홈 속을 미끄러지게 해요. 169는 홈 대신 링크를 써요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 얇은 고리(2 mm) {RINGS[2]}개도 준비해요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 굵은 굴대 통(부품이 끼워져 도는 빈 기둥)이 오른쪽에 오게 해요. {SK_PEG} mm 꼬치 1개를 받침판 아래쪽 구멍을 지나 {H_ANCH[0]} 구멍에 꽂아요. "
        f"{SK_AX} mm 꼬치 1개를 왼쪽 위 기둥 속으로 넣어 {H_H} 구멍에 꽂아요. 두 꼬치 모두 뒤판 뒤로 2 mm 나오게 밀어요. 오른쪽 굴대 통은 아직 비워 둬요.",
        "주축 크랭크를 오른쪽 굴대 통에 끼워요. 핀이 맨 위에 오게 돌려 둬요. 굴대 빗장(문빗장처럼 가로질러 막는 막대)을 굴대 통 끝의 홈에 왼쪽에서 밀어 넣어요. "
        f"빗장 구멍이 가운데에 오면 {SK_AX} mm 꼬치를 빗장과 굴대 통 속으로 넣어 {H_O} 구멍에 꽂아요. 이제 빗장도 크랭크도 빠지지 않아요. 크랭크가 술술 도는지 돌려 봐요. 입체 그림은 크랭크를 조금 돌려 놓은 모습이에요.",
        "주축 크랭크 핀 끝에는 귀(작은 혀)가 있어요. 링크 구멍에는 열쇠 홈(귀가 지나는 좁은 홈)이 있어요. 크랭크 핀이 맨 위에 있을 때 링크의 다른 끝을 오른쪽 위로 뻗어요. 그러면 귀와 홈이 맞아요. "
        "링크를 끝까지 누르고 반시계 방향으로 반 바퀴쯤 돌려 왼쪽 아래로 접어요. 이제 링크는 빠지지 않아요.",
        "흔들이 막대를 왼쪽 위 기둥에 끼워요. 막대의 아래 끝을 오른쪽으로 크게 들어 올리면 구멍의 홈이 기둥의 귀와 맞아요. 끝까지 누른 다음 막대를 아래로 내려요. 이제 막대는 빠지지 않아요.",
        "무대를 뒤로 눕혀요. 둘째 크랭크를 가운데 굴대에 끼워요. 손잡이가 앞을 보게 해요. 술술 도는지 돌려 보고, 손잡이가 굴대의 오른쪽 위에 오게 두어요.",
        "연결 막대는 큰 원판이 오른쪽에, 끝 구멍의 좁은 쪽이 앞에 오게 해요. 가운데 큰 구멍을 손잡이에 씌워 내려요. "
        "왼쪽 구멍을 흔들이 막대 핀에 맞춰요. 주축 크랭크와 링크를 움직여 링크 핀을 오른쪽 구멍에 맞춰요. 셋이 다 맞으면 끝까지 눌러요.",
        f"{SK_CAP} mm 꼬치 2개를 연결 막대의 양 끝 구멍으로 끝까지 밀어 넣어요. 얇은 고리를 하나씩 끼워요. 고리와 연결 막대 사이는 종이 열 장 두께만큼 띄워요. "
        "고리가 연결 막대를 막고, 연결 막대가 둘째 크랭크를 막아요.",
        f"무대를 다시 세워요. 손잡이를 연결 막대 바로 앞에서 두 손가락으로 쥐고 천천히 돌려요. 손잡이 끝만 밀면 크랭크가 기울어서 더 뻑뻑해요. 어느 쪽으로 돌려도 돼요. 핀마다 틈이 있어서 방향을 바꿀 때 손잡이가 {LASH_H[0]:.0f}도에서 {LASH_H[1]:.0f}도쯤 헛돌아요. "
        "움직이는 막대와 크랭크 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["손잡이를 고르게 돌리면서 주축 크랭크를 봐요. 빨리 도는 때와 천천히 도는 때가 있나요? 그때 링크와 주축 크랭크 사이의 각은 어떻게 다른가요?",
         "손잡이를 놓고 흔들이 막대를 좌우로 밀어서 돌려 보세요. 어느 자리에서 안 돌아가나요(죽은 점)? 그때 둘째 크랭크 핀은 어디에 있나요?",
         "링크를 빼고 연결 막대의 오른쪽 끝을 주축 크랭크 핀에 바로 끼우면 왜 돌지 못할까요?"],
    simplify=[
        f"길이의 비율은 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 크기는 이 사이트의 다른 번호보다 {SC / 50:.2f}배쯤 키웠어요. 둘째 크랭크 팔은 {R2:.0f} mm, 주축 크랭크 팔은 {R1:.0f} mm, 링크는 {LK:.0f} mm, 연결 막대는 {L13:.0f} mm예요. "
        "흔들이 막대의 위 축만 뒤판 구멍에 맞추려고 1 mm보다 조금 덜 내렸어요.",
        "3D 설계에서는 링크와 흔들이 막대가 연결 막대 앞에 있어요. 그대로 만들면 주축 크랭크의 핀이 연결 막대를 뚫고 지나가야 해요. 그래서 여기서는 연결 막대를 맨 앞에 두었어요. 앞에서 본 움직임은 같아요.",
        "책의 기계는 엔진이에요. 연결 막대의 왼쪽 끝이 좌우로 밀리면서 힘이 들어와요. 그런데 둘째 크랭크 핀이 맨 오른쪽이나 맨 왼쪽에 오면, 왼쪽 끝을 아무리 밀어도 크랭크가 돌지 않아요. 이런 자리를 죽은 점이라고 해요. "
        "진짜 엔진은 돌던 기세로 죽은 점을 넘어가요. 보통은 무거운 바퀴를 주축에 달아 기세를 키우는데, 책 그림에는 그 바퀴가 없어요. 이 모형은 가벼워서 기세로 넘기 어려워요. "
        "3D 설계는 주축 크랭크를 돌려요. 여기서는 둘째 크랭크에 손잡이를 달았어요. 연결 막대가 주축 앞을 쓸고 지나가서 주축에는 손잡이를 달 자리가 없어요. "
        "그래도 연결 막대가 링크를 밀고, 링크가 주축 크랭크를 돌리는 순서는 책과 같아요.",
        "주축 크랭크는 가는 팔 대신 부채꼴 판으로 만들고, 연결 막대의 오른쪽 끝은 큰 원판으로 만들었어요. 링크 둘레에 손가락이 낄 틈을 없애려고 그랬어요.",
        f"도는 자리 일곱 곳에 틈이 조금씩 있어요. 이 틈이 모여서 손잡이를 꽉 잡아도 주축 크랭크는 {LASH_C1[0]:.0f}도에서 {LASH_C1[1]:.0f}도쯤 놀아요. 움직이는 순서와 모양은 그대로예요.",
    ],
    note="일곱 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 손잡이와 핀에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. "
         "무게에 맡기는 곳은 없어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for a in range(0, 360, 5) for m in movers(kin(a * DEG)).values()] + [base_asm().bounding_box()]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


FLAT_BEND = ("링크 판", "링크 구멍 둘레", "피트먼", "흔들이 막대 판", "둘째 크랭크 팔", "주축 크랭크 판", "받침판 판")      # 층과 나란한 굽힘


def check():
    rows = []
    ks = _KS
    lo_x, hi_x, lo_y, hi_y = extent()
    holes = (H_O, H_H) + H_ANCH
    ok = all(K.name_of(*K.hole(q)) == q for q in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 안", ok,
                      f"주축 {H_O}, 흔들이 막대 위 축 {H_H}, 받침판 꼬치 {'·'.join(H_ANCH)}, 둘째 크랭크 축은 받침판 굴대(가로 {S[0]:.2f}, 세로 {S[1]:.2f}). 배율 {SC / 50:.3f}. "
                      f"한 바퀴 동안 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})"))
    he = (O[0] + (M_H[0] - M_O[0]) * SC, O[1] + (M_H[1] - M_O[1]) * SC)
    m0, m1 = [kin(TAU * i / 180, h=he) for i in range(180)], [kin(TAU * i / 180) for i in range(180)]
    dif = max(abs(_wrap(p[k] - q[k])) / DEG for p, q in zip(m0, m1) for k in ("psi", "rock", "link", "pit"))
    orb = [((max(t["L"][i] for t in m0) - min(t["L"][i] for t in m0)) / SC) for i in (0, 1)]
    psi108 = kin(108 * DEG, h=he)["psi"]
    ref = max(abs(min(t["rock"] for t in m0) / DEG + 90 + 11.13), abs(max(t["rock"] for t in m0) / DEG + 90 - 15.19), abs(psi108 - (1.6 - 0.713)) / DEG)
    err = solid_kin_error()
    rows.append(K.row("원본과 같은 움직임: 둘째 크랭크 한 바퀴에 주축 크랭크 한 바퀴(같은 쪽), 흔들이 막대 한 번 왕복, 링크가 이음", ref < 0.2 and dif < 2.0 and abs(ks["turns"] - 1) < 1e-6 and ks["rate"][0] > 0 and err < 0.03,
                      f"원본 상수(K169)로 푼 값: 흔들이 막대 -11.13~15.19도, 둘째 크랭크 108도일 때 주축 {psi108 / DEG:.1f}도(설계표 1.6 빼기 0.713 라디안 = {(1.6 - 0.713) / DEG:.1f}도), 피트먼 끝 타원 {orb[0]:.3f}, {orb[1]:.3f} 단위. "
                      f"위 축을 {he[1] - H[1]:.2f} mm 내린 이 판은 흔들이 막대 {ks['rock'][0]:.2f}~{ks['rock'][1]:.2f}도, 모든 부품의 각이 원본과 {dif:.2f}도 안. 주축은 손잡이 빠르기의 {ks['rate'][0]:.2f}~{ks['rate'][1]:.2f}배로 돌고 되돌지 않음. "
                      f"링크와 크랭크 팔 사이 각 {180 - ks['link'][1]:.0f}~{180 - ks['link'][0]:.0f}도. 실제 입체를 핀 높이에서 잘라 핀과 구멍 자리를 대조한 어긋남 최대 {err:.4f} mm(12자세, 핀 넷). "
                      f"책의 동력은 왕복하는 왼끝, 모델은 주축, 여기는 둘째 크랭크 손잡이. 왼끝으로만 밀면 손잡이 {rock_dead()[0]:.1f}도와 {rock_dead()[1]:.1f}도가 죽은 점(책의 기계도 같음)이고 학생 글에 적음"))
    v1, w1, n1 = nominal_overlaps()
    rows.append(K.row("실제 입체끼리 겹침 0(한 바퀴)", v1 <= TOL_V, f"{n1}자세(5도마다) 모든 부품·꼬치·고리·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {('(' + w1 + ')') if v1 > 1e-6 else ''}"))
    pm, dl = play_margins()
    wg, wn, _ = wall_gap()
    rows.append(K.row("놀음: 부품마다 따로 가장 나쁜 쪽으로 움직이고 기울어도 이웃과 맞닿지 않음", all(m >= 0 for _, (m, *_) in pm) and wg >= wn,
                      "움직일 수 있는 거리(옆·앞·뒤 mm): " + ", ".join(f"{k} {v[0]:.1f}·{v[1]:.1f}·{v[2]:.1f}" for k, v in dl.items() if max(v) > 0.15) + ". 가장 빠듯한 쌍: "
                      + "; ".join(f"{a}~{b} 거리 {g:.2f}, 놀음 합 {nd:.2f}, 남는 {m:.2f}(손잡이 {at}도)" for (a, b), (m, g, nd, at) in pm) + f". 링크와 주축 크랭크의 돋은 자리 틈 {wg:.2f}(다가갈 수 있는 거리 {wn:.2f})"))
    pv, pw, pb = play_solid()
    rows.append(K.row("헛도는 양을 입체로 확인하고 학생 글에 적음", f"{LASH_H[0]:.0f}도에서 {LASH_H[1]:.0f}도" in GUIDE["steps"][8] and f"{LASH_C1[0]:.0f}도에서 {LASH_C1[1]:.0f}도" in GUIDE["simplify"][4] and pv <= TOL_V and pb > TOL_V,
                      f"도는 자리 일곱(틈 한쪽 {CLR:g} mm)을 모두 주축이 가장 많이 가는 쪽으로 옮긴 자세: 손잡이를 붙잡으면 주축 크랭크가 {LASH_C1[0]:.1f}~{LASH_C1[1]:.1f}도, 흔들이 막대가 {LASH_R:.1f}도까지 놀고, 주축을 붙잡으면 손잡이가 {LASH_H[0]:.1f}~{LASH_H[1]:.1f}도 헛돎. "
                      f"그 자세의 실제 입체: 틈의 0.95배에서 겹침 {pv:.4f} {pw if pv > 1e-6 else ''}, 1.4배에서는 모든 마디가 {pb:.2f} 세제곱 mm 넘게 파고듦(12자세, 두 쪽)"))
    tg = tilt_gaps()
    rows.append(K.row("실제 입체를 기울여도 이웃에 안 닿음(여덟 방향, 20도마다)", all(g[0] >= 0.3 for g in tg),
                      "; ".join(f"{nm} {th:.2f}도 기울 때 " + (f"가장 가까운 것 {w} {g:.2f} mm(손잡이 {a}도)" if g < 1e6 else "3 mm 안에 아무것도 없음") for nm, (g, w, a, th) in zip(("둘째 크랭크", "주축 크랭크", "흔들이 막대와 마개"), tg)) + ". 3 mm 넘게 먼 것은 3 으로 적음"))
    po, rf, es, bs, (ra, rv) = pull_out(), ring_force(), ear_stress(), bar_stress(), pit_roll()
    rows.append(K.row("손으로 앞으로 당겨도 안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 0.05 mm 씩 옮겨 봄)", all(p < 2.0 and v > 0.3 for p, v in po.values()) and max(rf.values()) <= PEG_PULL / 1.1 and K.RING_OD / 2 > LIP_R + 1.0 and rv > 0.3,
                      "; ".join(f"{k}: {p:.2f} mm 놀고 {'·'.join(BLOCK.get(k, ('주축 꼬치',)))}에 {v:.1f} 세제곱 mm 넘게 걸림" for k, (p, v) in po.items())
                      + f". 고리 바깥 반지름 {K.RING_OD / 2:g}, 걸리는 피트먼 턱 구멍 반지름 {LIP_R:.1f}. 10 뉴턴으로 당길 때 고리 하나가 받는 힘: " + ", ".join(f"{k.replace('_', ' ')} {v:.1f}" for k, v in rf.items()) + f" 뉴턴(한계 {PEG_PULL / 1.1:.1f}, 피트먼과 둘째 크랭크가 기울어 가장자리만 닿는 것 포함). "
                      f"큰 원판의 위아래를 당기면 고리에 닿는 {ra:.1f}도까지 구르기 전에 가운데 굵은 핀에 걸림(그 각에서 {rv:.1f} 세제곱 mm 파고듦, 12자세 두 쪽). 한 바퀴 10도마다. "
                      f"막는 것의 막음: 피트먼은 두 고리, 빗장은 비탈 홈과 주축 꼬치, 귀는 받침판·주축 크랭크와 한 몸"))
    er = ear_report()
    rows.append(K.row("귀: 끼우는 각에서만 열쇠 홈을 지나고, 일하는 동안 늘 5 제곱 mm 넘게 덮음", all(a < 0.01 and b >= 5.0 for a, b in er.values()),
                      "; ".join(f"{k} 끼우는 각에서 걸림 {a:.2f}, 일할 때 덮음 {b:.1f}" for k, (a, b) in er.items()) + f". 링크를 끼우는 각은 크랭크 팔에서 {KEY_Q:g}도(일하는 각 {ks['link'][0]:.0f}~{ks['link'][1]:.0f}도), 흔들이 막대는 늘어진 자리에서 오른쪽으로 {KEY_H + 90:.0f}도 든 각"))
    lk = {(ld, nm): lock_mu(ld, Z_NEAR, tl, ax) for ld in ("c1", "rock") for nm, tl, ax in (("옆", 0.0, 0.0), ("바깥 15도", 15.0, 0.0), ("안쪽 15도", -15.0, 0.0), ("앞으로 15도", 0.0, math.tan(15 * DEG)), ("뒤로 15도", 0.0, -math.tan(15 * DEG)))}
    end = min(lock_mu(ld, Z_HAND)[0] for ld in ("c1", "rock"))
    side = min(v[0] for k, v in lk.items() if k[1] == "옆")
    lm = min(v[0] for v in lk.values())
    rows.append(K.row(f"어느 자리에서도 안 끼임: 손가락 하나로 연결 막대 바로 앞을 밀 때 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상, 15도 비스듬하거나 손잡이 끝만 밀어도 0.77 이상", side >= LOCK_NEED and lm >= 0.77 and end >= 0.77 and "연결 막대 바로 앞" in GUIDE["steps"][8],
                      f"모든 접촉(마디 일곱의 옆면, 굴대는 기울어 뒤·앞 모서리만 닿음, 링크가 젖혀져 눌리는 면, 앞뒤로 비스듬할 때 눌리는 어깨와 고리)에 같은 마찰, 두 방향, 한 바퀴 1도마다와 멈칫하는 두 각 둘레 2도는 0.1도마다(모두 {batch().n}자세). 짐은 주축 크랭크 핀 또는 흔들이 막대 끝. "
                      + ", ".join(f"{'주축' if k[0] == 'c1' else '흔들이 막대'} 짐 {k[1]} {v[0]:.3f}" for k, v in lk.items()) + f". 손잡이 끝({Z_HAND:.1f} mm)만 옆으로 밀면 {end:.3f}. 학생 글에는 더 잘 도는 막대 바로 앞을 쥐라고 적음"))
    fr, big, gm = fast_run()
    e0, hn = power_error(), hand_need()
    rows.append(K.row("손 10 뉴턴으로 넉넉히 돌아감(마찰 0.5 에서 1.5배 이상)", HAND / max(v for (_, mu), v in hn.items() if mu == 0.5) >= 1.5 and e0 < 1e-6,
                      "n157 처럼 일을 받는 부품에 1 뉴턴 짐(움직이는 부품 무게보다 큼)을 걺. 드는 손 힘: " + "; ".join(f"{nm} " + ", ".join(f"마찰 {mu:g} 에서 {hn[(ld, mu)]:.2f}" for mu in MUS) for ld, nm in (("c1", "주축 크랭크 핀의 짐"), ("rock", "흔들이 막대 끝의 짐")))
                      + f" 뉴턴. 마찰 0.5 에서 여유 {HAND / hn[('c1', 0.5)]:.2f}배. 주축이 손잡이보다 {ks['rate'][1]:.2f}배까지 빨리 돌아 힘이 더 듦"))
    rows.append(K.row("손 힘이 넉넉함: 부품 무게를 얹고 1초에 두 바퀴로 돌려도 10 뉴턴 안(마찰 0.77 까지)", fr[0.77] <= HAND / 1.1 and e0 < 1e-6,
                      f"움직이는 부품 {gm:.0f} 그램을 점마다 나눠 싣고 무게와 빨라짐을 함께 푼 손 힘: " + ", ".join(f"마찰 {m:g} 에서 {v:.1f}" for m, v in fr.items()) + f" 뉴턴, 마디 힘 최대 {big:.1f} 뉴턴. 마찰 0 일 때 풀이가 일의 양과 어긋나는 비율 {e0:.1e}".replace("e-", " 곱하기 10의 -")))
    hs = dict(hold_sweep())
    st = [(k, v[0], LIM_P if k.startswith(FLAT_BEND) else LIM_X, v) for k, v in hs.items()]
    st += [("링크를 앞으로 당길 때 귀", es[0], LIM_X, None), ("흔들이 막대를 앞으로 당길 때 귀", es[1], LIM_X, None), ("굴대 통 끝의 두 뿔", bs[0], LIM_X, None), ("굴대 빗장 휨", bs[1], LIM_P, None)]
    top = sorted(st, key=lambda q: -q[1] / q[2])
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_, _ in st),
                      f"경우: 열두 자리 가운데 한 자리를 손으로 {HOLD:g} 뉴턴까지 붙잡고 다른 자리를 10 뉴턴으로 열두 방향으로 밂(모든 짝, 두 회전 방향, 6도마다, 흔들이 막대가 멈칫하는 {rock_dead()[0]:.1f}도·{rock_dead()[1]:.1f}도 둘레 2도는 0.1도마다). "
                      + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f}" + (f", {v[1]} 붙잡고 {v[2]} 밂, {v[4]:.0f}도" if v else "") + ")" for nm, s, l_, v in top[:12]) + "; 나머지 " + ", ".join(f"{nm} {s:.1f}" for nm, s, _, _ in top[12:])))
    ap_ = anchor_pull()
    rows.append(K.row(f"받침판 꼬치({'·'.join(holes)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
                      "받침판 둘레의 변마다 들리려 할 때 가장 많이 받는 꼬치: " + ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + f". 손 10 뉴턴은 비스듬한 쪽까지 26방향·12자세, 손잡이 높이 {Z_HAND:.1f} mm, 붙잡은 손은 평형을 푼 힘({HOLD:g} 뉴턴까지)"))
    fd, fw = finger_scan()
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 앞 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", CR_H - HAN_R >= 8 and CR_H >= 18 and TIP_Z <= TIP and fd >= FING_NEED,
                      f"축에서 {CR_H:.1f}, 앞 끝 {TIP_Z:.1f}, 한 바퀴(10도마다) 가장 가까운 것 {fw} {fd:.1f} mm. 손잡이는 둘째 크랭크와 한 몸(지름 {2 * HAN_R:g})이라 물림이 없음"))
    pn = pinch()
    rows.append(K.row(f"손가락 끼임(n130 기준, 점마다): 손가락(지름 16)이 들어갔다가 틈이 12 mm 로 닫힐 때 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래", all(v[1] <= PINCH_LIM for v in pn.values()),
                      f"움직이는 다섯과 고정된 모든 것(받침판 둘레·굴대·꼬치·바닥판)의 모든 짝, 둘레 2 mm 마다, 한 바퀴 0.5도마다 두 방향. " + ("; ".join(f"{a}~{b} {v[0]}곳 {v[1]:.0f} 뉴턴" for (a, b), v in pn.items()) if pn else "들어갔다가 닫혀서 물리는 자리가 하나도 없음")
                      + f". 양쪽 면이 {FING_TRAP:g}도 넘게 벌어진 쐐기는 손가락이 밀려 나오는 것으로 봄(n158 과 같음)"))
    ap = assembly_path()
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼우고 돌릴 때 걸리는 데 없음", w <= TOL_V, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90) + f". 피트먼 구멍 턱 두께 {LIP:g} 은 고리만 받침"))
    tips = {"마개": (PB0 + SK_CAP, RING_Z + 2.0), "주축": (SK_BACK + SK_AX, CAP0 + CAP_T), "위 축": (SK_BACK + SK_AX, Z_BASE)}
    n_rings = len([k for k in all_solids(kin(0.0)) if "고리" in k])
    ok = all(a <= TIP and a - b >= 1.0 for a, b in tips.values()) and n_rings == RINGS[2] and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and PIN_LT - PB0 >= 8.0
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 고리와 빗장 앞으로 1 mm 넘게 나옴, 고리 수", ok,
                      f"{CUT_TXT}; " + ", ".join(f"{k} 꼬치 끝 {a:.1f}(고리·빗장·판 앞으로 {a - b:.1f})" for k, (a, b) in tips.items()) + f"; 마개 물림 {PIN_LT - PB0:.1f}; 얇은 고리 {n_rings}개"))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt = _watertight(m)
        ok = ok and wt and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs)))
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    used = {}
    for t_ in GUIDE["steps"][1:]:
        for a, _, b in re.findall(r"(\d+) mm 꼬치( (\d+)개)?", t_):
            used[int(a)] = used.get(int(a), 0) + int(b or 1)
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위", "피트먼") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and sorted(used.items()) == cut and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][1] + GUIDE["steps"][2] for h in holes)
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def horn_fronts():
    """앞에서 본 굴대 통 끝의 두 뿔"""
    y = SLOT_HW - (HEAD_TOP - SLOT1) / math.tan(CONE * DEG)
    return [circ(TUBE_R, O).intersection(box(O[0] - 20, O[1] + a, O[0] + 20, O[1] + b)) for a, b in ((y, 20.0), (-20.0, -y))]


SKC, RGC = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#64748b")
COL = {"받침판": ("#fde3c4", "#b45309"), "주축 크랭크": ("#fbbf24", "#92400e"), "링크": ("#86efac", "#166534"), "흔들이 막대": ("#c4b5fd", "#5b21b6"),
       "둘째 크랭크": ("#93c5fd", "#1e40af"), "피트먼": ("#fca5a5", "#991b1b"), "굴대 빗장": RGC, "링크 고리": RGC, "막대 고리": RGC}


def han_front(t):
    return circ(HAN_R, (t["S"][0] + CR_H * math.cos(t["phi"]), t["S"][1] + CR_H * math.sin(t["phi"])))


def _paint(f, d, proj, t=None, op=0.95):
    for k in ("받침판", "받침 꼬치", "위 축 꼬치", "주축 크랭크", "굴대 빗장", "주축 꼬치", "흔들이 막대", "링크", "둘째 크랭크", "피트먼", "링크 고리", "막대 고리", "링크 마개", "막대 마개"):
        f.path(proj(d[k]), *COL.get(k, SKC), 0.9, 0.5 if k == "피트먼" and t else op)
        if k == "굴대 빗장" and t:                             # 굴대 통 끝의 두 뿔이 빗장 옆을 앞에서 덮음
            for g in horn_fronts():
                f.path(g, "#fdba74", "#b45309", 0.9, op)
        if k == "흔들이 막대" and t:                           # 위 축과 귀가 막대 앞으로 나옴
            f.path(circ(SHAFT_H, H).union(ear_plan(SHAFT_H, EAR_H, H)), "#fdba74", "#b45309", 0.9, op)
            f.path(circ(K.FIT_D / 2, H), *SKC, 0.9, op)
    if t:
        f.path(han_front(t), "#93c5fd", "#1e40af", 1.0, 1.0)


def draw_assembly():
    f = K.Fig(1200, 740)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 연결 막대는 뒤가 비쳐 보이게 그렸어요. 파란 이름 = 꼬치 구멍. 빨간 점선 = 연결 막대 오른쪽 끝이 그리는 타원", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = kin(PHI_ASM)
    d = all_solids(t)
    _paint(f, d, front_proj, t)
    f.path(Polygon([q["L"] for q in sweep()[::6]]), "none", "#dc2626", 1.4, 1.0, dash="5 4")
    f.path(circ(R1, O), "none", "#92400e", 1.0, 0.9, dash="2 4")
    for h in H_ANCH:
        f.skewer_end(*K.hole(h), h, dy=-6.5)
    mid = lambda a, b, k: (t[a][0] * (1 - k) + t[b][0] * k, t[a][1] * (1 - k) + t[b][1] * k)   # noqa: E731
    han = han_front(t).centroid
    f.label(H[0], H[1], -60, 166, f"위 축({H_H} 꼬치)", "start")
    f.label(*mid("H", "T", 0.45), -58, 140, "흔들이 막대", "start")
    f.label(*mid("T", "C", 0.55), -44, 122, "연결 막대", "start")
    f.label(han.x, han.y, 0, 142, "손잡이", "start")
    f.label(S[0] - 6, S[1] - 6, -56, 44, "둘째 크랭크", "end")
    f.label(*mid("Q", "L", 0.4), 74, 146, "링크", "start")
    f.label(O[0] + 14, O[1] - 12, 62, 38, "주축 크랭크", "start")
    f.label(O[0] - 5, O[1] - 2, 20, 26, f"굴대 빗장과 꼬치({H_O})", "start")

    f.arc_arrow(S[0], S[1], R2 + 14, 100, 170)
    f.text(800, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(850, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, side_proj, None, 0.8)
    f.label(48, han.y, 62, 128, "손잡이", "start")
    f.label(24, t["L"][1] + 12, 44, 150, "연결 막대", "start")
    f.label(13.5, t["L"][1] + 3, 66, 104, "링크", "start")
    f.label(8.6, O[1] - 14, 44, 48, "주축 크랭크", "start")
    f.label(9, 150, 44, 168, "흔들이 막대", "start")
    K.notes(f, 680, [f"● 손잡이를 한 바퀴 돌리면 주축 크랭크도 같은 쪽으로 한 바퀴 돌아요. 흔들이 막대는 좌우로 모두 {SWING:.0f}도쯤 흔들려요. 연결 막대 끝은 타원을, 크랭크 핀은 원(갈색 점선)을 그려요.",
                     "● 뒤에서 앞으로: 받침판, 두 크랭크와 흔들이 막대, 링크, 연결 막대, 손잡이."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 860)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    sc = 2.2

    def put(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, sc)
        g.text(cx, cy - hh * sc - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * sc + 42 + 15 * i, tx, "s", "middle", px=True)

    put(base_make(), 240, 250, "받침판", [f"굴대 통 지름 {2 * TUBE_R:g}, 둘째 크랭크 굴대 지름 {2 * SR_B:g}과 {2 * SR_F:g}", f"왼쪽 위 기둥 지름 {2 * SHAFT_H:g}(끝에 귀), 꼬치 구멍 셋"])
    put(c1_make(), 610, 160, "주축 크랭크", [f"축에서 핀까지 {R1:.1f}, 핀 지름 {2 * PIN_Q:g}(끝에 귀)"])
    put(link_make(), 830, 160, "링크", [f"구멍에서 핀까지 {LK:.1f}", "구멍에 열쇠 홈"])
    put(cap_make(), 1030, 160, "굴대 빗장", [f"길이 {2 * CAP_R:.1f}, 폭 {2 * CAP_HW:.1f}, 두께 {CAP_T:g}"])
    put(rock_make(), 680, 380, "흔들이 막대", [f"구멍에서 핀까지 {LR:.1f}, 폭 {RK_W:g}. 구멍에 열쇠 홈"])
    put(c2_make(), 990, 380, "둘째 크랭크", [f"축에서 핀까지 {R2:.1f}, 핀 지름 {2 * PIN_C:g}", f"손잡이 지름 {2 * HAN_R:g}, 전체 높이 {TIP_Z - W0:.1f}"])
    put(pit_make(), 640, 610, "연결 막대", [f"구멍 사이 {L23:.1f}와 {L12:.1f}, 두께 {Z_P[1] - Z_P[0]:.1f}, 큰 원판 지름 {2 * EYE_P[0]:g}", "양 끝 구멍은 앞쪽이 좁아서 고리가 걸려요"])
    K.notes(g, 800, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def _fix_labels(fname):
    """단계 그림: 받침판 위 끝이 구멍 글자(A~U) 줄까지 올라오므로 글자 줄을 9 픽셀 올리고, 그 줄에 걸치는 위 축 구멍 이름은 구멍 아래로 내림"""
    path = os.path.join(K.FIG_DIR, fname)
    with open(path, encoding="utf-8") as fh:
        s = fh.read()
    up = lambda d: lambda m: f"{m.group(1)}{float(m.group(2)) + d:.1f}{m.group(3)}"   # noqa: E731
    s, n1 = re.subn(r'(<text [^>]*?\by=")([-\d.]+)("[^>]*>[A-U]</text>)', up(-9.0), s)
    s, n2 = re.subn(r'(<text [^>]*?\by=")([-\d.]+)("[^>]*>' + H_H + r"</text>)", up(25.0), s)
    assert n1 == 21 * 9 and n2 == 1, (n1, n2)
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(s)
    return fname


def draw_steps():
    t = kin(PHI_ASM)
    d = {k: front_proj(m) for k, m in all_solids(t).items()}
    q0 = (O[0], O[1] + R1)
    c10, k0 = front_proj(_place(c1_local(), 90.0, *O)), front_proj(_place(link_local(), 90.0 + KEY_Q, *q0))
    rk = front_proj(_place(rock_local(), KEY_H, *H))
    T = GUIDE["steps"]
    posts = [circ(TUBE_R, O), circ(SR_B, S), circ(SHAFT_H, H)]
    o2 = [d["받침판"]] + posts
    bar = [d["굴대 빗장"]] + horn_fronts()
    eye = circ(SHAFT_H, H).union(ear_plan(SHAFT_H, EAR_H, H))
    o5 = o2 + [d["주축 크랭크"]] + bar + [d["링크"], d["흔들이 막대"], eye]
    o6 = o5 + [d["둘째 크랭크"], d["피트먼"], han_front(t)]
    o7 = o6 + [d["링크 고리"], d["막대 고리"], d["링크 마개"], d["막대 마개"]]
    a1, a2 = [H_ANCH[0], H_H], [H_ANCH[0], H_H, H_O]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=o2, sk=a1),
        dict(cap=T[2], new=[c10, circ(PIN_Q, q0)] + bar, old=o2, sk=[H_O], sk_old=a1, arrows=[(O[0] - 42, O[1], O[0] - 14, O[1])],
             stack=[("뒤판", 6.0, "board"), ("받침판", Z_PAD, "old"), ("틈", W0 - Z_PAD, "gap"), ("크랭크", TUBE_TOP - W0, "new"), ("틈", CAP0 - TUBE_TOP, "gap"), ("빗장", CAP_T, "new")], stack_title="주축 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[3], new=[k0, circ(PIN_Q, q0)], old=o2 + [c10] + bar, sk_old=a2, spin=[(q0[0], q0[1], 24, 75, 200)]),
        dict(cap=T[4], new=[rk, eye], old=o2 + [d["주축 크랭크"]] + bar + [d["링크"]], sk_old=a2, spin=[(H[0], H[1], 62, -42, -74)]),
        dict(cap=T[5], new=[d["둘째 크랭크"], circ(PIN_C, t["C"]), han_front(t)], old=o5, sk_old=a2),
        dict(cap=T[6], new=[d["피트먼"], circ(PIN_L, t["L"]), circ(PIN_T, t["T"])], old=o5 + [d["둘째 크랭크"], han_front(t)], sk_old=a2),
        dict(cap=T[7], new=[d["링크 고리"], d["막대 고리"], d["링크 마개"], d["막대 마개"]], old=o6, sk_old=a2,
             stack=[("링크 핀", PIN_LT - PB0, "old"), ("턱", Z_P[1] - PIN_LT, "old"), ("틈", RING_Z - Z_P[1], "gap"), ("고리", 2.0, "ring"), ("꼬치", PB0 + SK_CAP - RING_Z - 2.0, "gap")], stack_title="마개 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[8], old=o7, sk_old=a2, spin=[(S[0], S[1], R2 + 13, 100, 170), (O[0], O[1], R1 + 10, 225, 285)]),
    ]
    return _fix_labels(K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."]))


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    mv, st = movers(kin(PHI_ASM)), statics()
    pr = lambda f_, m: dict(kind="print", file=f"169-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda L, at, m: dict(kind="skewer", len=L, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), sk(SK_PEG, H_ANCH[0], st["받침 꼬치"]), sk(SK_AX, H_H, st["위 축 꼬치"])]),
        dict(text=T[2], add=[pr("crank1", mv["주축 크랭크"]), pr("bar", st["굴대 빗장"]), sk(SK_AX, H_O, st["주축 꼬치"])]),
        dict(text=T[3], add=[pr("link", mv["링크"])]),
        dict(text=T[4], add=[pr("rocker", mv["흔들이 막대"])]),
        dict(text=T[5], add=[pr("crank2", mv["둘째 크랭크"])]),
        dict(text=T[6], add=[pr("pitman", mv["피트먼"])]),
        dict(text=T[7], add=[sk(SK_CAP, "연결 막대 오른쪽 끝", mv["링크 마개"]), dict(kind="ring", t=2, solid=mv["링크 고리"]), sk(SK_CAP, "연결 막대 왼쪽 끝", mv["막대 마개"]), dict(kind="ring", t=2, solid=mv["막대 고리"])]),
        dict(text=T[8], add=[]),
    ])
