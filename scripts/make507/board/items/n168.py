# 168 홈 크랭크와 타원 궤도 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m168.ts, 키트 kit/k168.ts(K168), 설계표 docs/mm507-sheets/168.md.
# 원문: 둘째 크랭크(반지름이 일정)와 홈 크랭크(기관의 주축)가 같은 피트먼(연결 막대)에 물려요. 홈 크랭크는 원을 돌고, 피트먼 끝의 핀은 타원 궤도를 그려요.
#
# 피트먼 왼끝은 지름 40, 오른끝은 지름 34 원판, 받침판은 움직이는 부품이 모두 쓸고 가는 곳을 모두 덮는 넓은 판(손가락 끼임을 없앰).
#
# 원본 값(모델 1 단위 = 50 mm 자리)에 모두 같은 배율 SC(56 mm)를 곱해 씀. 길이 비율과 세 축의 자리 관계는 하나도 바꾸지 않음(세 축이 받침판 한 몸이라 구멍에 맞출 까닭이 없음).
# 원본과 다르게 한 것: 둘째 크랭크 핀 속에 꼬치 손잡이(원본은 흔들이 막대가 동력, 구멍은 핀 가운데에서 2 mm 바깥), 홈 크랭크 끝을 조금 길게 하고 홈 끝에 둥근 열쇠 구멍(핀 머리가 지나는 곳).
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 0~5.4 · 핀 머리 8~11 · 홈 크랭크 11.4~16.4(통은 6.2 부터) · 빗장 16.5~20.1 · 굴대 통 끝 21.9 | 둘째 크랭크 6.4~19(축 둘레만 24.2 까지)
#   · 피트먼 24.7~30.2(오른쪽 두 구멍의 통은 19.5 부터) · 흔들이 막대 30.6~36.6(통은 11.4 부터) · 빗장 36.7~40.3 · 통 끝 42.1 · 손잡이 꼬치 끝 58.8.
# 안 빠지게: 홈 크랭크·흔들이 막대는 빗장(가운데를 지나는 꼬치가 막음)이, 피트먼 왼끝은 핀 머리가 홈 뒤에 걸려서, 오른끝은 앞을 지나는 흔들이 막대가, 둘째 크랭크는 앞을 지나는 피트먼이 막음. 끼움의 뻑뻑함에 기대지 않음.
import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402

NO = 168
NAME = "홈 크랭크와 타원 궤도"
MODEL = "m168"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k168.ts K168) ═════════════════
M_S2, M_R2, M_L23, M_H, M_LR, M_L12, M_O1 = (-0.1, 1.55), 0.33, 1.5, (1.45, 2.95), 1.45, 1.15, (-1.25, 1.59)
SC = 56.0                                         # mm / 단위 (50 의 1.12배)
R2, L23, LR, L12 = M_R2 * SC, M_L23 * SC, M_LR * SC, M_L12 * SC
H_O = "E7"
O = K.hole(H_O)                                   # 주축(홈 크랭크)
S = (O[0] + (M_S2[0] - M_O1[0]) * SC, O[1] + (M_S2[1] - M_O1[1]) * SC)
H = (O[0] + (M_H[0] - M_O1[0]) * SC, O[1] + (M_H[1] - M_O1[1]) * SC)

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE = 5.4
BOSS_O, BOSS_S, BOSS_H = 5.5, 6.0, 11.0          # 홈 크랭크·둘째 크랭크·흔들이 막대가 얹히는 둥근 받침
C0, C1, CB0 = 11.4, 16.4, 6.2                     # 홈 크랭크 팔의 뒷면·앞면, 뒤로 긴 통의 뒤끝
CAP_T = 3.6                                       # 빗장 두께
D0, D1, S_TOP = 6.4, 24.2, 22.3                   # 둘째 크랭크(축 둘레 앞면), 그 굴대 끝(앞면보다 낮아 피트먼이 안 스침)
DW, PB0 = 19.0, 19.5                              # 둘째 크랭크의 핀 쪽 앞면, 피트먼 오른쪽 두 구멍 통의 뒤끝(통이 길어 핀 위에서 덜 비틀림)
S_STEP = 16.0                                     # 둘째 크랭크 굴대가 가늘어지기 시작하는 높이
M0, M1 = 24.7, 30.2                               # 피트먼
PIN_TOP = 30.1                                    # 둘째 크랭크 핀 끝
SH1 = 16.8                                        # 피트먼 왼끝 핀의 어깨
HD_TOP = 11.0                                     # 핀 머리의 홈 크랭크 쪽 면
RB0, RP0, R1 = 11.4, 30.6, 36.6                   # 흔들이 막대: 통 뒤끝, 판 뒷면, 앞면
P3_END = 20.0                                     # 흔들이 막대 핀 끝
HB0, SK_HAN = 18.8, 40                            # 손잡이 꼬치 구멍 바닥, 길이
SK_BAR, SK_AN, SK_BACK = 15, 15, -8.0
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.2
TUBE_O = TUBE_R = 8.0                             # 빗장이 있는 굴대 통: 주축, 위 축
SHAFT_B, SHAFT_S = 6.8, 4.2                       # 둘째 크랭크 굴대: 뒤쪽, 앞쪽(손 힘이 세게 눌리는 쪽을 가늘게 해 마찰을 줄임)
PIN2, PIN3, PIN1 = 7.0, 5.0, 4.0                  # 둘째 크랭크 핀, 흔들이 막대 핀, 홈 속 핀
HEAD1, SH_R = 6.0, 5.2                             # 홈 속 핀의 머리, 어깨
HD_FLAT = 0.6                                     # 핀 머리에서 비탈 뒤 곧은 몫(뒤로 놀아도 받침판에 안 닿게 짧음)
HAN_E = 2.0                                       # 손잡이 꼬치가 핀 가운데에서 바깥으로 비켜난 거리
RH = R2 + HAN_E                                   # 축에서 손잡이까지
BOSS_OR, BOSS_SR = 11.0, 8.6
CAP_R = 11.2                                      # 빗장 머리의 끝(머리 쪽만 통 밖으로 나옴)
END3 = 17.0                                       # 피트먼 오른끝 원판: 피트먼과 흔들이 막대가 이루는 구석을 메움(손가락이 끼지 않게)
CAP_HR = 6.0                                      # 빗장 머리 둥글기
CAP_HW = 4.825                                    # 꼬치 굵기와 상관없이 같은 폭(손가락 틈이 꼬치에 따라 달라지지 않게). 구멍 옆 살은 가장 굵은 꼬치에서도 2.1
SLOT_HW = CAP_HW + 0.25
CONE = 50.0
S_HW = PIN1 + CLR                                 # 홈 반폭
S_MORE = 0.8                                      # 핀이 가장 안쪽·바깥쪽일 때보다 홈이 더 긴 양
KEY_R = HEAD1 + 0.35
KEY_S = 38.7
HUB_CR, KEY_W, ROOT_HW = 13.5, 2.7, 9.6
R_TIP = KEY_S + KEY_R + KEY_W                       # 홈 크랭크 끝까지
HUB_CB = 10.7                                     # 홈 크랭크 뒤쪽 통
HUB_DF = 7.7                                      # 둘째 크랭크 축 둘레 앞쪽 통
HUB_DR, BOSS_DR = 9.2, 9.0                        # 둘째 크랭크 허브·핀 자리
EYE1, EYE2, EYE3, PIT_W = 20.0, 12.0, 8.0, 14.0        # 피트먼 왼끝은 큰 원판(주축 통과 빗장을 늘 거의 덮어 손가락이 들어갔다 끼는 틈이 없게)
EYE2B = 9.6                                       # 피트먼 가운데 구멍의 뒤쪽 통
HUB_RR, TIP_RR, ROC_W = 11.0, 7.6, 15.4

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
TOL_V = 0.01
Z_HAND = HB0 + SK_HAN - FING_L / 2                # 손가락이 꼬치 끝을 밀 때의 높이
Z_NEAR = PIN_TOP + 0.5 + FING_L / 2               # 손가락이 막대 바로 앞을 밀 때의 높이


# ═════════════════ 기구(닫힌 식, k168.ts coupler·pose168 과 같은 풀이) ═════════════════
def kin(phi, off=None):
    """둘째 크랭크 각 phi(라디안, 반시계). off = {마디: (dx, dy)}: 안쪽 부품이 틈만큼 비켜난 양(S 크랭크, 2 피트먼 눈, 3 흔들이 핀, H 흔들이 통, O 홈 크랭크)·'N' 홈 속 핀이 홈 가운데 줄에서 비켜난 양(수)"""
    g = (lambda k: off.get(k, (0.0, 0.0))) if off else (lambda k: (0.0, 0.0))
    sx, sy = S[0] + g("S")[0], S[1] + g("S")[1]
    px, py = sx + R2 * math.cos(phi), sy + R2 * math.sin(phi)
    ex, ey = px + g("2")[0], py + g("2")[1]                       # 피트먼 가운데 눈
    hx, hy = H[0] + g("H")[0] - g("3")[0], H[1] + g("H")[1] - g("3")[1]
    dx, dy = hx - ex, hy - ey
    d = math.hypot(dx, dy)
    a = (L23 * L23 - LR * LR + d * d) / (2 * d)
    h = math.sqrt(max(0.0, L23 * L23 - a * a))
    qx, qy = ex + (a * dx + h * dy) / d, ey + (a * dy - h * dx) / d  # 피트먼 오른쪽 눈(아래쪽 교점)
    ux, uy = (ex - qx) / L23, (ey - qy) / L23
    p1 = (ex + L12 * ux, ey + L12 * uy)
    ox, oy = O[0] + g("O")[0], O[1] + g("O")[1]
    s = math.hypot(p1[0] - ox, p1[1] - oy)
    n = off.get("N", 0.0) if off else 0.0
    return dict(phi=phi, S=(sx, sy), P2=(px, py), E2=(ex, ey), P3=(qx, qy), R3=(qx + g("3")[0], qy + g("3")[1]), P1=p1, O=(ox, oy), H=(H[0] + g("H")[0], H[1] + g("H")[1]), s=s,
                al=math.atan2(p1[1] - oy, p1[0] - ox) - math.asin(n / s), be=math.atan2(-uy, -ux), ps=math.atan2(qy - hy, qx - hx))


@lru_cache(None)
def sweep(n=720):
    return tuple(kin(2 * math.pi * i / n) for i in range(n))


def _wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


@lru_cache(None)
def kin_stats():
    s = sweep()
    n = len(s)
    st = 360.0 / n
    dal = [_wrap(s[(i + 1) % n]["al"] - s[i]["al"]) / DEG / st for i in range(n)]
    x1, y1 = [t["P1"][0] - O[0] for t in s], [t["P1"][1] - O[1] for t in s]
    ps = [t["ps"] / DEG for t in s]
    return dict(s=(min(t["s"] for t in s), max(t["s"] for t in s)), turn=sum(dal) * st, dal=(min(dal), max(dal)), wide=max(x1) - min(x1), tall=max(y1) - min(y1), ps=max(ps) - min(ps),
                turns=sum(1 for i in range(n) if (ps[(i + 1) % n] - ps[i]) * (ps[i] - ps[i - 1]) < 0), p3=max(t["P3"][0] for t in s) - min(t["P3"][0] for t in s))


SLOT_IN, SLOT_OUT = kin_stats()["s"][0] - S_MORE, kin_stats()["s"][1] + S_MORE


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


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


# ═════════════════ 입체(부품마다 자기 원점) ═════════════════
def _hull(*cs):
    return unary_union([circ(r, c) for r, c in cs]).convex_hull


@lru_cache(None)
def crank1_plan():
    """홈 크랭크 윤곽: 원점 = 주축, 홈이 +x. GLM 이 짠 slot_crank_plan 을 줄여 씀. 홈 바깥 끝은 핀 머리가 지나는 둥근 열쇠 구멍"""
    out = unary_union([_hull((HUB_CR, (0, 0)), (ROOT_HW, (SLOT_IN, 0))), _hull((ROOT_HW, (SLOT_IN, 0)), (KEY_R + KEY_W, (KEY_S, 0)))]).buffer(2.0).buffer(-2.0)
    return out.difference(unary_union([circ(TUBE_O + CLR), K.stadium((SLOT_IN, 0), (KEY_S, 0), 2 * S_HW), circ(KEY_R, (KEY_S, 0))]))


@lru_cache(None)
def crank1_local():
    """홈 크랭크: 팔 + 뒤로 긴 통(기욺을 줄이고, 앞으로 당겨 젖혀도 빗장이 아니라 굴대 통이 받게)"""
    return K.prism(crank1_plan().union(circ(TUBE_O + 1.0)), C0, C1) + _cyl(HUB_CB, CB0, C0 + 0.01, n=96) - _cyl(TUBE_O + CLR, CB0 - 1, C1 + 1, n=96)


@lru_cache(None)
def crank2_plan():
    return _hull((HUB_DR, (0, 0)), (BOSS_DR, (R2, 0)))


@lru_cache(None)
def crank2_local():
    """둘째 크랭크: 원점 = 축, 핀이 +x. 두꺼운 타원 토막 + 축 둘레 앞쪽 통 + 핀(속에 손잡이 꼬치 구멍, 핀 가운데에서 바깥으로 비켜남)"""
    m = K.prism(crank2_plan(), D0, DW) + _cyl(HUB_DF, DW - 0.01, D1, n=96) + _cyl(PIN2, DW - 0.01, PIN_TOP, R2, 0.0, 96)
    z, dz = S_STEP + 0.8, (SHAFT_B - SHAFT_S) * math.tan(CONE * DEG)       # 구멍도 굴대를 따라 가늘어짐(비탈은 0.8 앞이라 서로 안 닿음)
    m = m - _cyl(SHAFT_B + CLR, D0 - 1, z + 0.01, n=96) - _cone(SHAFT_B + CLR, SHAFT_S + CLR, z, z + dz, n=96) - _cyl(SHAFT_S + CLR, z + dz - 0.01, D1 + 1, n=96)
    return m - _cyl(K.FIT_D / 2, HB0, PIN_TOP + 1, RH, 0.0, 32)


@lru_cache(None)
def pit_plan():
    """피트먼 윤곽(구멍 빼고): 원점 = 왼끝 핀, +x 가 오른끝"""
    L = L12 + L23
    return unary_union([_hull((EYE1, (0, 0)), (EYE2, (L12, 0))), K.stadium((L12, 0), (L, 0), PIT_W), circ(EYE2, (L12, 0)), circ(END3, (L, 0)).intersection(box(0.0, -60.0, L + 3.0, 60.0)), circ(EYE3, (L, 0))]).buffer(3.0).buffer(-3.0)


def pit_holes():
    """왼끝 원판의 들여다보는 구멍 넷(지름 8, 손가락이 안 들어감): 홈 속에서 미끄러지는 핀 둘레가 보임"""
    return unary_union([circ(4.0, (12.2 * math.cos(a * DEG), 12.2 * math.sin(a * DEG))) for a in (90, 150, 210, 270)])


@lru_cache(None)
def pit_local():
    """피트먼: 판 + 오른쪽 두 구멍 뒤로 긴 통 + 왼끝 뒤쪽의 어깨·핀·둥근 머리(머리의 앞쪽 면은 50도 비탈)"""
    m = K.prism(pit_plan().difference(pit_holes()), M0, M1) + _cyl(EYE2B, PB0, M0 + 0.01, L12, 0.0, 96) + _cyl(EYE3, PB0, M0 + 0.01, L12 + L23, 0.0, 96)
    for x, r in ((L12, PIN2), (L12 + L23, PIN3)):
        m = m - _cyl(r + CLR, PB0 - 1, M1 + 1, x, 0.0, 96)
    h = (HEAD1 - PIN1) * math.tan(CONE * DEG)
    m = m + _cyl(SH_R, SH1, M0 + 0.01, n=96) + _cyl(PIN1, HD_TOP - h - 0.5, SH1 + 0.01, n=96)
    return m + _cone(HEAD1, PIN1, HD_TOP - h, HD_TOP, n=96) + _cyl(HEAD1, HD_TOP - h - HD_FLAT, HD_TOP - h + 0.01, n=96)


HEAD_BACK = HD_TOP - (HEAD1 - PIN1) * math.tan(CONE * DEG) - HD_FLAT


@lru_cache(None)
def rock_plan():
    return unary_union([K.stadium((0, 0), (LR, 0), ROC_W), circ(HUB_RR), circ(TIP_RR, (LR, 0))]).buffer(3.0).buffer(-3.0)


@lru_cache(None)
def rock_local():
    """흔들이 막대: 원점 = 위 축, +x 가 아래 끝. 판 + 뒤로 긴 통 + 뒤로 나온 핀"""
    m = K.prism(rock_plan(), RP0, R1) + _cyl(HUB_RR - 0.05, RB0, RP0 + 0.01, n=96) + _cyl(PIN3, P3_END, RP0 + 0.01, LR, 0.0, 96)
    return m - _cyl(TUBE_R + CLR, RB0 - 1, R1 + 1, n=96)


@lru_cache(None)
def bar_plan():
    """빗장 윤곽: 통의 홈을 지나는 납작한 막대 + 통 왼쪽 밖의 넓은 머리. 머리는 통의 둥근 겉과 매끈하게 이어져, 앞에서 본 통과 빗장이 달걀꼴 하나가 됨(손가락이 걸리는 모서리가 없음)"""
    x = math.sqrt(TUBE_R ** 2 - SLOT_HW ** 2) + 0.15
    head = _hull((TUBE_R, (0, 0)), (CAP_HR, (CAP_HR - CAP_R, 0))).intersection(box(-20.0, -20.0, -x, 20.0))
    return head.union(circ(TUBE_R).intersection(box(-x - 0.05, -CAP_HW, 20.0, CAP_HW)))


@lru_cache(None)
def bar_local():
    """빗장(뒷면 z = 0): 한쪽에 넓은 머리가 있는 납작한 막대, 굴대 가운데에 꼬치 구멍"""
    return K.prism(bar_plan(), 0.0, CAP_T) - _cyl(K.FIT_D / 2, -1, CAP_T + 1, 0, 0, 48)


def slot_plan():
    """굴대 통 빗장 홈의 단면(위아래, 앞뒤; 통이 받치는 부품 앞면 = 0): 곧게 선 뒤 50도 비탈로 좁아져 빗장이 앞으로 못 나옴"""
    dy = (HEAD_UP + 1.0 - SLOT1) / math.tan(CONE * DEG)
    return Polygon([(-SLOT_HW, SLOT0), (SLOT_HW, SLOT0), (SLOT_HW, SLOT1), (SLOT_HW - dy, HEAD_UP + 1.0), (-SLOT_HW + dy, HEAD_UP + 1.0), (-SLOT_HW, SLOT1)])


SLOT0, BAR0, SLOT1, HEAD_UP = 0.0, 0.1, CAP_T, CAP_T + 1.9     # 막는 부품 앞면에서 잰 높이: 홈 바닥, 빗장 뒷면, 비탈 시작, 통 끝
BAR_UP = SLOT1 + (SLOT_HW - CAP_HW) * math.tan(CONE * DEG) - (BAR0 + CAP_T)
FWD = BAR0 + BAR_UP                                  # 막힌 부품이 앞으로 노는 양
AX = {"주축": (O, BOSS_O, C1, TUBE_O), "위 축": (H, BOSS_H, R1, TUBE_R)}


def tube(c, z_boss, z_top, tr):
    """받침 + 빗장 홈이 있는 굴대 통"""
    r = BOSS_OR
    m = _cyl(r, Z_BASE - 0.01, z_boss, n=96) + (_cyl(tr, Z_BASE - 0.01, z_top + HEAD_UP, n=96) - K.prism(slot_plan(), -15.0, 15.0).rotate((90.0, 0.0, 90.0)).translate((0.0, 0.0, z_top)))
    return m.translate((*c, 0.0))


H_ANCH = ("B1", "K1", "E14", "K14", "P15")
SWEEP = 1.5                                       # 움직이는 부품이 쓸고 가는 곳보다 받침판이 더 나온 폭


@lru_cache(None)
def base_plan():
    """받침판: 움직이는 부품 넷이 한 바퀴에 쓸고 가는 곳을 모두 뒤에서 덮는 넓은 판(지나가며 닫히는 모서리가 없게) + 꼬치 자리와 아래 발"""
    g = []
    for t in sweep()[::6]:
        for p, a, c in ((Polygon(crank1_plan().exterior), t["al"], O), (crank2_plan(), t["phi"], S), (pit_plan(), t["be"], t["P1"]), (rock_plan(), t["ps"], H)):
            g.append(affinity.translate(affinity.rotate(p.simplify(0.05), a, origin=(0, 0), use_radians=True), *c))
    g, b1, k1 = [unary_union(g).buffer(SWEEP)], K.hole("B1"), K.hole("K1")
    g += [circ(15.0, H), _hull((6.7, b1), (12.0, (b1[0] + 8.0, O[1] - 30.0))), box(k1[0] - 10.0, k1[1] - 6.7, k1[0] + 10.0, S[1]), box(O[0] - 13.0, O[1], H[0], 170.0)]
    return Polygon(unary_union(g).buffer(4.0).buffer(-8.0).buffer(4.0).exterior).intersection(box(-114.9, 0.0, 114.98, 172.0)).simplify(0.01)


@lru_cache(None)
def base_asm():
    m = K.prism(base_plan(), 0.0, Z_BASE) + _cyl(BOSS_SR, Z_BASE - 0.01, BOSS_S, *S, 96) + _cyl(SHAFT_B, Z_BASE - 0.01, S_STEP, *S, 96)
    m = m + _cone(SHAFT_B, SHAFT_S, S_STEP - 0.01, S_STEP + (SHAFT_B - SHAFT_S) * math.tan(CONE * DEG), *S, 96) + _cyl(SHAFT_S, S_STEP, S_TOP, *S, 96)
    for c, zb, zt, tr in AX.values():
        m = m + tube(c, zb, zt, tr) - _cyl(K.FIT_D / 2, zt + HEAD_UP - SK_BAR, zt + HEAD_UP + 1, *c, 32)
    for h in H_ANCH:
        m = m - _cyl(K.FIT_D / 2, -1.0, Z_BASE + 1, *K.hole(h), 32)
    return m


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
PEG_NAMES = {h: f"받침 꼬치 {i + 1}" for i, h in enumerate(H_ANCH)}


@lru_cache(None)
def statics():
    d = {"받침판": base_asm()}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    for nm, (c, _, zt, _) in AX.items():
        d[f"{nm} 빗장"] = bar_local().translate((*c, zt + BAR0))
        d[f"{nm} 꼬치"] = _sk(*c, zt + HEAD_UP - SK_BAR, zt + HEAD_UP)
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


STATIC = ("받침판", "뒤판", "바닥판", "주축 빗장", "주축 꼬치", "위 축 빗장", "위 축 꼬치") + tuple(PEG_NAMES.values())


def han(t):
    """손잡이 꼬치 가운데"""
    return (t["S"][0] + RH * math.cos(t["phi"]), t["S"][1] + RH * math.sin(t["phi"]))


def movers(t):
    return {"둘째 크랭크": _place(crank2_local(), t["phi"] / DEG, *t["S"]), "손잡이 꼬치": _sk(*han(t), HB0, HB0 + SK_HAN), "홈 크랭크": _place(crank1_local(), t["al"] / DEG, *t["O"]),
            "피트먼": _place(pit_local(), t["be"] / DEG, *t["P1"]), "흔들이 막대": _place(rock_local(), t["ps"] / DEG, *t["H"])}


def all_solids(t):
    d = movers(t)
    d.update(statics())
    return d


def overlaps(d):
    worst, who = 0.0, ""
    for p, q in itertools.combinations(d, 2):
        if {p, q} == {"뒤판", "바닥판"}:                  # 무대끼리(뒤판이 바닥판 홈에 꽂힘)
            continue
        v = hit(d[p], d[q])
        if v > worst:
            worst, who = v, f"{p}~{q}"
    return worst, who


@lru_cache(None)
def nominal_overlaps():
    worst, who, n = 0.0, "", 0
    for a in range(0, 360, 5):
        v, w = overlaps(all_solids(kin(a * DEG)))
        n += 1
        if v > worst:
            worst, who = v, f"{w}(크랭크 {a}도)"
    return worst, who, n


# ═════════════════ 손가락 끼임(점마다) ═════════════════
def nip_bodies():
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (무엇과 함께 움직이나, 앞에서 본 윤곽, 앞면 높이)"""
    skr = K.SKEWER_D / 2
    TOP_PL = circ(TUBE_R).union(bar_plan())
    d = {"홈 크랭크": ("al", Polygon(crank1_plan().exterior), C1), "둘째 크랭크": ("phi", crank2_plan(), D1), "피트먼": ("be", pit_plan(), M1), "흔들이 막대": ("ps", rock_plan(), R1),
         "손잡이": ("phi", circ(skr, (RH, 0.0)), HB0 + SK_HAN), "받침판": ("fix", Polygon(base_plan().exterior), Z_BASE),
         "주축 통과 빗장": ("fix", affinity.translate(TOP_PL, *O), C1 + HEAD_UP), "위 축 통과 빗장": ("fix", affinity.translate(TOP_PL, *H), R1 + HEAD_UP), "위 축 받침": ("fix", circ(BOSS_OR, H), BOSS_H), "주축 받침": ("fix", circ(BOSS_OR, O), BOSS_O),
         "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 60.0)}
    for h, nm in PEG_NAMES.items():
        d[nm] = ("fix", circ(skr, K.hole(h)), SK_BACK + SK_AN)
    return d


# 손가락 끼임 공통 셈법(scratch/pinch/pinch_ref.py 를 그대로 옮김): 손가락을 지름 16 에서 12 까지 눌러 넣는 동안의 정역학
#   P * (dn + m*dt) = 손 10 N * ds,  m = max(0.2, tan(벌어진 각 / 2)),  손가락은 눌릴수록 굳음 P = F * x**2, x = (16 - 눌린 지름) / 4
#   F = min_{16 → 12} 손 10 N * ds / (x**2 * (dn + m*dt)).  두 면이 90도 넘게 벌어지면 뺌. 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈
SQUEEZE, MU_MIN, STIFF, OPEN_MAX = 12.0, 0.2, 2.0, 90.0
FINE = 0.1                                   # 좁은 자리를 다시 볼 때의 점 간격


def rim(g, h):
    """둘레 점, 바깥쪽 방향, 고리 번호. 간격 h 는 12 mm 손가락 가운데가 지나는 길로 잼(볼록한 모서리에서는 점은 그대로, 방향만 돎)"""
    P, N, R = [], [], []
    for r in [r for q in getattr(g, "geoms", [g]) if not q.is_empty for q in [orient(q)] for r in (q.exterior, *q.interiors)]:
        c = shapely.get_coordinates(r)
        c = c[:-1][np.linalg.norm(np.diff(c, axis=0), axis=1) > 1e-6]
        t = np.roll(c, -1, axis=0) - c
        ln, an = np.linalg.norm(t, axis=1), np.arctan2(t[:, 1], t[:, 0])
        turn = np.maximum((np.roll(an, -1) - an + math.pi) % (2 * math.pi) - math.pi, 0.0)      # 변 i 끝 꼭짓점에서 도는 각
        e = np.concatenate([[0.0], np.cumsum(np.stack([ln, SQUEEZE / 2 * turn], 1).ravel())])
        s = (np.arange(max(8, int(e[-1] / h))) + 0.5) * e[-1] / max(8, int(e[-1] / h))
        k = np.searchsorted(e, s, side="right") - 1
        i, on, u = k // 2, k % 2 == 0, s - e[k]
        a = an[i] + np.where(on, 0.0, u / (SQUEEZE / 2))
        P.append(np.where(on[:, None], c[i] + t[i] / ln[i][:, None] * u[:, None], np.roll(c, -1, axis=0)[i]))
        N.append(np.stack([np.sin(a), -np.cos(a)], 1))
        R.append(np.full(len(s), len(R)))
    return np.concatenate(P), np.concatenate(N), np.concatenate(R)


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록
    돌려줌 {(가, 나): dict(F 누르는 힘, rate 옛 셈(틈 빠르기), arm 팔 길이 셈, at (자세, 방향), pt 점, ang 벌어진 각, path 길)}"""
    T = {gr: [place(gr, k) for k in range(n)] for gr in {v[0] for v in bodies.values()}}
    A, C = {g: np.array([v[0] for v in t], float) for g, t in T.items()}, {g: np.array([v[1] for v in t], float) for g, t in T.items()}
    G, E, mv = {}, {}, {}
    for nm, (gr, g, _) in bodies.items():
        g = g.simplify(0.01)
        still = np.ptp(A[gr]) == 0 and np.ptp(C[gr], axis=0).max() == 0
        h = [affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c) for a, c in (T[gr][:1] if still else T[gr])]
        shapely.prepare(h)
        G[nm], E[nm] = np.array(h * (n if still else 1), dtype=object), rim(g, fine)
        far = max(math.hypot(*q) for q in shapely.get_coordinates(g)) + 8.0
        mv[nm] = np.abs((np.roll(A[gr], -1) - A[gr] + math.pi) % (2 * math.pi) - math.pi) * far + np.linalg.norm(np.roll(C[gr], -1, axis=0) - C[gr], axis=1)
    dist = lambda q, g: shapely.distance(shapely.points(q), g)   # noqa: E731

    def at(nm, k, j, d):
        """k 자세에서 둘레 점 j 의 바깥쪽 d 만큼 떨어진 자리"""
        a, c = A[bodies[nm][0]][k], C[bodies[nm][0]][k]
        q = E[nm][0][j] + np.asarray(d, float)[..., None] * E[nm][1][j]
        co, si = np.cos(a), np.sin(a)
        return np.stack([co * q[..., 0] - si * q[..., 1] + c[..., 0], si * q[..., 0] + co * q[..., 1] + c[..., 1]], -1)

    def carry(nm, k, k2, q):
        """몸 nm 에 붙은 점 q 가 k → k2 에서 가는 자리"""
        g = bodies[nm][0]
        co, si, r = np.cos(A[g][k2] - A[g][k]), np.sin(A[g][k2] - A[g][k]), q - C[g][k]
        return np.stack([co * r[:, 0] - si * r[:, 1], si * r[:, 0] + co * r[:, 1]], 1) + C[g][k2]

    def closing(a, b, k, k2, j, d):
        """지름 d 로 눌린 채 가 에 붙어 있는 손가락에 k → k2 에서 나 의 면이 (다가온 거리, 스친 거리), 두 면이 벌어진 각의 cos"""
        c = at(a, k, j, d / 2)
        q = shapely.get_coordinates(shapely.shortest_line(shapely.points(c), G[b][k]))[1::2]
        u = (q - c) / np.maximum(np.linalg.norm(q - c, axis=1), 1e-9)[:, None]
        rel = carry(b, k, k2, q) - carry(a, k, k2, q)
        cs = np.clip(((c - at(a, k, j, 0 * d)) * u).sum(1) / (d / 2), -1.0, 1.0)
        return d / 2 - dist(at(a, k2, j, d / 2), G[b][k2]), np.linalg.norm(rel - (rel * u).sum(1)[:, None] * u, axis=1), cs
    fric = lambda cs: np.maximum(mu, np.sqrt((1 - cs) / np.maximum(1 + cs, 1e-9)))   # noqa: E731  tan(벌어진 각 / 2)
    half, S, stride, out = squeeze / 2, 6, max(1, round(step / fine)), {}

    def slack(a, b, J, near, cum):
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈(성기게 훑고, 0 을 지날 수 있는 곳만 촘촘히)"""
        f, kc = np.full((n, len(J)), 50.0), np.arange(0, n, S)
        co = [dist(at(a, k, J, np.full(len(J), half)), G[b][k]) - half for k in kc]
        for i, k in enumerate(kc):
            e = min(k + S, n)
            f[k:e] = co[i]
            c1 = co[(i + 1) % len(kc)] if e < n or cyclic else np.zeros(len(J))
            jj = np.nonzero(np.minimum(np.abs(co[i]), np.abs(c1)) < cum[e] - cum[k] + 1e-6)[0]
            for q in range(k, e) if len(jj) else ():
                f[q, jj] = dist(at(a, q, J[jj], np.full(len(jj), half)), G[b][q]) - half
        return f

    def look(a, b, J, f, rec):
        tip = min(bodies[a][2], bodies[b][2])
        obs = [a] + [o for o in bodies if cover and bodies[o][2] >= tip and o not in (a, b)]
        ds, cand = travel(bodies[a][0], bodies[b][0]), []
        for dr in dirs:
            nx = np.roll(f, -dr, axis=0)
            k, j = np.nonzero((f > 0) & (nx <= 0))
            if not cyclic:
                q = (k + dr >= 0) & (k + dr < n)
                k, j = k[q], j[q]
            if len(k):
                _, vt, cs = closing(a, b, k, (k + dr) % n, J[j], np.full(len(k), squeeze))
                w, vn = HAND * ds[k if dr == 1 else k - 1], np.maximum(f[k, j] - nx[k, j], 1e-9)
                cand += [c for c in zip((w / (vn + fric(cs) * vt)).tolist(), k.tolist(), j.tolist(), [dr] * len(k), (w / vn).tolist(), (w / np.hypot(vn, vt)).tolist(), np.degrees(np.arccos(cs)).tolist()) if c[-1] <= open_max]
        hits = []
        for v, k, j, dr, rate, arm, ang in sorted(cand, reverse=True):
            if v <= rec["F"]:
                break                                             # 길 전체의 최솟값은 12 를 지날 때의 값을 넘지 못함
            c = at(a, np.array(k), J[j], half)
            cov = [o for o in obs if first and o != a and frozenset((a, o)) not in skip and G[o][k].distance(shapely.points(c)) < half - 0.3]
            if cov:                                               # 다른 몸 o 가 먼저 그 손가락을 누름: (가, o) 짝을 세는 때만 뺌
                if audit is not None:
                    audit.append((a, b, cov, k, J[j], dr, v, ang))
                continue
            back = k - dr * np.arange(n)
            back = back % n if cyclic else back[(back >= 0) & (back < n)]
            shut = np.nonzero(f[back, j] <= 0)[0]
            back = back[:shut[0]] if len(shut) else back
            p16, got = at(a, back, np.full(len(back), J[j]), np.full(len(back), FING_D / 2)), np.ones(len(back), bool)
            for o in [b] + obs:
                got[got] = dist(p16[got], G[o][back[got]]) >= FING_D / 2 - (0.0 if o == b else 0.3)
            if not got.any():
                continue                                          # 지름 16 손가락이 들어간 적이 없음
            back = back[:int(np.argmax(got)) + 1]                 # 마지막으로 들어갈 수 있던 자세부터
            jj, lo, hi = np.full(len(back), J[j]), np.full(len(back), squeeze), np.full(len(back), FING_D)
            for _ in range(12):                                   # 자세마다 손가락이 눌려 있는 지름
                m = (lo + hi) / 2
                ok = dist(at(a, back, jj, m / 2), G[b][back]) >= m / 2 - 1e-7
                lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
            x, nxt = (FING_D - hi) / (FING_D - squeeze), (back + dr) % n
            vn, vt, cs = closing(a, b, back, nxt, jj, lo)
            w = HAND * ds[back if dr == 1 else (back - 1) % n]
            q = (vn > 1e-6) & (x > 1e-3) & (back != k)
            F = min(v, float((w[q] / (x[q] ** stiff * (vn[q] + fric(cs[q]) * vt[q]))).min()) if q.any() else v)
            rec["rate"], rec["armmax"] = max(rec["rate"], rate), max(rec["armmax"], arm)
            if F > rec["F"]:
                hits.append(j)
                rec.update(F=F, at=(k, dr), pt=tuple(np.round(at(a, np.array(k), J[j], 0.0), 1).tolist()), ang=round(ang, 1), who=(a, b), last=v, r=rate, arm=arm,
                           path=np.stack([back, lo, vn, vt, w], 1)[::-1])
        return hits
    for a, b in itertools.permutations(bodies, 2):
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip or not (mv[a].any() or mv[b].any()):
            continue
        near = shapely.distance(G[a], G[b])
        if near.min() >= squeeze:
            continue
        cum, m, ring = np.concatenate([[0.0], np.cumsum(mv[a] + mv[b])]), len(E[a][0]), E[a][2]
        rec = out.setdefault(tuple(sorted((a, b))), dict(F=0.0, rate=0.0, armmax=0.0))
        J = np.arange(0, m, stride)
        f = slack(a, b, J, near, cum)
        hits = look(a, b, J, f, rec)
        # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레는 0.1 mm 마다 다시
        shut = (f <= 0).any(axis=0)
        edge = np.nonzero(shut != np.roll(shut, -1))[0]
        J2 = {(J[i] + t) % m for i in edge for t in range(stride + 1)} | {(J[i] + t) % m for i in hits[-3:] for t in range(-stride, stride + 1)}
        if len(J2) and stride > 1:
            J2 = np.array(sorted(J2))
            look(a, b, J2, slack(a, b, J2, near, cum), rec)
    return {k: v for k, v in out.items() if v["F"] > 0}


def pinch(n=720, step=1.0, grow=0.0):
    """모든 짝의 끼임. grow: 윤곽을 그만큼 부풀림(출력이 크거나 작게 나올 때). 돌려줌 (pinch_ref 의 답, 이미 덮여 뺀 자리 수, 그 가운데 12 를 지날 때 가장 큰 힘과 짝)"""
    ts, au = [kin(2 * math.pi * k / n) for k in range(n)], []
    where = lambda kd, k: {"al": (ts[k]["al"], O), "phi": (ts[k]["phi"], S), "be": (ts[k]["be"], ts[k]["P1"]), "ps": (ts[k]["ps"], H), "fix": (0.0, (0.0, 0.0))}[kd]   # noqa: E731
    bod = {k: (g, p.buffer(grow) if grow else p, z) for k, (g, p, z) in nip_bodies().items()}
    out = pinch_ref(bod, where, n, lambda a, b: np.full(n, RH * 2 * math.pi / n), step=step, audit=au)
    top = max(au, key=lambda q: q[6], default=None)
    return {k: {q: v[q] for q in ("F", "at", "pt", "ang")} for k, v in out.items()}, len(au), (float(top[6]), f"{top[0]}~{top[1]}, 덮은 것 {'·'.join(top[2])}") if top else (0.0, "")


# ═════════════════ 힘(평면 힘 평형 + 앞뒤로 비틀리는 몫, 모든 접촉 같은 마찰) ═════════════════
Z2, Z3, ZN = (PB0 + PIN_TOP) / 2, (P3_END + M1) / 2, (C0 + C1) / 2     # 힘이 오가는 높이: 둘째 크랭크 핀, 흔들이 핀, 홈
RJ = dict(SB=SHAFT_B + CLR, SF=SHAFT_S + CLR, P2=PIN2 + CLR, P3=PIN3 + CLR, H=TUBE_R + CLR, O=TUBE_O + CLR)
BODY = dict(phi=0, be=1, ps=2, al=3)                # 둘째 크랭크, 피트먼, 흔들이 막대, 홈 크랭크
M_RC = 0.46                                       # 원본이 그린 주축 둘레 원의 반지름(m168.ts ghostPaths)
GRIP = 40.0                                       # 홈 크랭크를 손으로 잡는 자리(주축에서)


def _x(a, b):
    return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]


def _nrm(a):
    return np.linalg.norm(a, axis=-1)


def _perp(p, c):
    """c 둘레로 반시계로 돌 때 p 가 가는 쪽(단위 벡터)"""
    q = np.asarray(p) - np.asarray(c)
    return np.stack([-q[..., 1], q[..., 0]], -1) / _nrm(q)[..., None]


@lru_cache(None)
def frame(key):
    """자세 묶음(도의 튜플) → 점과 빠르기(크랭크 1 라디안마다)"""
    e = 1e-5
    ph = np.array(key) * DEG
    t, a, b = ([kin(float(p + d)) for p in ph] for d in (0.0, -e, e))
    arr = lambda T, k: np.array([q[k] for q in T], float)   # noqa: E731
    f = {k: arr(t, k) for k in ("P1", "P2", "P3", "al", "be", "ps", "s", "phi")}
    w = {k: _wrap(arr(b, k) - arr(a, k)) / (2 * e) for k in ("al", "be", "ps", "phi")}
    w["s"] = (arr(b, "s") - arr(a, "s")) / (2 * e)
    f["v1"] = (arr(b, "P1") - arr(a, "P1")) / (2 * e)
    f["G"] = f["phi"] * 0.0 + 1.0
    f["w"] = w
    return f


def _ends(fz, z0, z1):
    """구멍 앞끝과 뒤끝이 따로 받는 힘: fz = [(힘 n×2, 높이)]"""
    a = sum(f * (z - z0) for f, z in fz) / (z1 - z0)
    b = sum(f * (z1 - z) for f, z in fz) / (z1 - z0)
    return _nrm(a), _nrm(b)


def solve(key, mu, dr, loads, drive, zs=ZN, fz=0.0, couple=None, iters=300, stop=False):
    """자세 묶음을 한꺼번에 풂. dr = 도는 방향. loads = [(몸, 점, 힘, 높이)], drive = (몸, 점, 방향, 높이)의 크기 X 를 구함. couple = {몸: 돌림힘}. zs = 홈이 핀을 미는 높이, fz = 손 힘 가운데 앞뒤 몫의 비.
    마찰: 축마다 마찰 원, 구멍 두 끝이 따로 눌리는 몫(기욺)까지. 피트먼은 홈 쪽 힘이 뒤에 있어 비틀리는데, 그 비틀림을 두 눈이 저마다 다 받는다고 봄(나쁜 쪽). 홈 옆면은 닿는 점의 미끄러짐 반대쪽.
    돌려줌 X(잠기면 nan), F2(둘째 크랭크→피트먼), F3(피트먼→흔들이), fc(핀→홈), FS·FH·FO(받침→굴대마다), mt(피트먼 비틀림), M2(피트먼 가운데 눈의 휨)"""
    t = frame(key)
    n = len(key)
    w = {k: dr * v for k, v in t["w"].items()}
    al = t["al"]
    e, nn = np.stack([np.cos(al), np.sin(al)], -1), np.stack([-np.sin(al), np.cos(al)], -1)
    P1, P2, P3 = t["P1"], t["P2"], t["P3"]
    ref = [np.tile(S, (n, 1)), P2, np.tile(H, (n, 1)), np.tile(O, (n, 1))]
    A0, b0 = np.zeros((n, 12, 12)), np.zeros((n, 12))

    def joint(body, c, pt, sg):
        q = pt - ref[body]
        A0[:, 3 * body, c] += sg
        A0[:, 3 * body + 1, c + 1] += sg
        A0[:, 3 * body + 2, c] -= sg * q[:, 1]
        A0[:, 3 * body + 2, c + 1] += sg * q[:, 0]

    def col(A, body, c, pt, v):
        A[:, 3 * body:3 * body + 2, c] += v
        A[:, 3 * body + 2, c] += _x(pt - ref[body], v)
    for body, c, pt, sg in ((0, 0, ref[0], 1), (0, 2, P2, -1), (1, 2, P2, 1), (1, 4, P3, -1), (2, 4, P3, 1), (2, 6, ref[2], 1), (3, 8, ref[3], 1)):
        joint(body, c, pt, sg)
    db, dp, dv, dz = drive
    col(A0, BODY[db], 11, dp, dv)
    for bd, p, f, _ in loads:
        k = BODY[bd]
        b0[:, 3 * k:3 * k + 2] -= f
        b0[:, 3 * k + 2] -= _x(p - ref[k], f)
    for bd, q in (couple or {}).items():
        b0[:, 3 * BODY[bd] + 2] -= q
    sg = np.sign
    ux = (P3 - P1) / _nrm(P3 - P1)[:, None]
    sS = s2 = s3 = sH = sO = np.zeros(n)
    sN, prev, ok, last, Ai = np.ones(n), np.zeros((n, 12)), np.zeros(n, bool), None, None
    for _ in range(iters):
        slip = w["s"] - sN * PIN1 * (w["be"] - w["al"])
        fr = mu * sg(slip) * sN
        cp = P1 + (sN * PIN1)[:, None] * nn
        b = b0.copy()
        if last is None or (fr != last[0]).any() or (sN != last[1]).any():      # 미끄러지는 쪽이 바뀔 때만 다시 뒤집음
            A = A0.copy()
            for body, q in ((3, 1.0), (1, -1.0)):
                col(A, body, 10, P1, q * nn)
                col(A, body, 10, cp, q * fr[:, None] * e)
            Ai, last = np.linalg.inv(A), (fr, sN)
        tS, tH, tO = mu * sS * sg(w["phi"]), mu * RJ["H"] * sH * sg(w["ps"]), mu * RJ["O"] * sO * sg(w["al"])
        t2, t3 = mu * RJ["P2"] * s2 * sg(w["phi"] - w["be"]), mu * RJ["P3"] * s3 * sg(w["be"] - w["ps"])
        b[:, 2] += tS + t2
        b[:, 5] += t3 - t2
        b[:, 8] += tH - t3
        b[:, 11] += tO
        x = np.einsum("nij,nj->ni", Ai, b)
        big = np.abs(x).max(-1)
        bad = ~np.isfinite(big) | (big > 1e7)
        if stop and bad.any():
            return None
        x[bad] = 0.0
        F2, F3, X = x[:, 2:4], x[:, 4:6], x[:, 11]
        fc = x[:, 10:11] * (nn + fr[:, None] * e)
        on = lambda k: [(f, z) for q, _, f, z in loads if q == k] + ([(dv * X[:, None], dz)] if db == k else [])   # noqa: E731
        sf, sb = _ends([(-F2, Z2)] + on("phi"), D0, S_TOP)
        if fz:                                        # 앞뒤 몫: 핀 자리에서 젖히고, 얹히는 면(반지름 BOSS_SR)을 누름
            q = np.abs(X) * fz * RH / (S_TOP - D0)
            sf, sb = np.hypot(sf, q), np.hypot(sb, q)
        sS = RJ["SF"] * sf + RJ["SB"] * sb + np.abs(X) * fz * BOSS_SR      # 여기는 마찰 돌림힘의 팔까지 곱한 값
        sH, sO = sum(_ends([(F3, Z3)] + on("ps"), RB0, R1)), sum(_ends([(fc, zs)] + on("al"), CB0, C1))
        mv = sum((z - Z2) * np.stack([-f[:, 1], f[:, 0]], -1) for f, z in [(-F3, Z3), (-fc, zs)] + on("be"))
        mt, mp = np.abs((mv * ux).sum(-1)), np.abs(_x(ux, mv))
        ex = mp / L12 * EYE2 / RJ["P2"]
        s2, s3 = _nrm(F2) + ex + 2 * mt / (PIN_TOP - PB0), _nrm(F3) + ex + 2 * mt / (M1 - P3_END)
        sN = np.where(x[:, 10] >= 0, 1.0, -1.0)
        ok = np.abs(x - prev).max(-1) < 1e-7 * (1 + big)
        if (ok | bad).all():
            break
        prev = x
        for q in (sS, s2, s3, sH, sO):
            q[bad] = 0.0
    M2 = _x(P1 - P2, -fc) + sum(_x(p - P2, f) for bd, p, f, _ in loads if bd == "be")
    good = ok & ~bad
    return dict(X=np.where(good, X, np.nan), good=good, F2=F2, F3=F3, fc=fc, FS=x[:, 0:2], FH=x[:, 6:8], FO=x[:, 8:10], mt=mt, M2=np.abs(M2), Sf=sf, w=w, fr=fr, slip=slip, tq=(tS, t2, t3, tH, tO))


KEY1, KEY2 = tuple(range(360)), tuple(range(0, 360, 3))
KEYF = tuple(sorted(set(float(a) for a in range(0, 360, 2)) | {round((c + 0.1 * k) % 360, 1) for c in (0, 180) for k in range(-60, 61)}))    # 흔들이 막대가 되돌아서는 두 곳 둘레는 0.1도마다


def points(key):
    """손이 잡거나 미는 자리: 이름 → (몸, 점, 도는 쪽, 높이)"""
    t = frame(key)
    c = np.array(O) + GRIP * np.stack([np.cos(t["al"]), np.sin(t["al"])], -1)
    return {"홈 크랭크": ("al", c, _perp(c, O) * np.sign(t["w"]["al"])[:, None], ZN), "흔들이 막대": ("ps", t["P3"], _perp(t["P3"], H) * np.where(t["w"]["ps"] >= 0, 1.0, -1.0)[:, None], (RP0 + R1) / 2),
            "피트먼 왼끝": ("be", t["P1"], t["v1"] / _nrm(t["v1"])[:, None], (M0 + M1) / 2)}


def crank_load(key, r=None):
    """홈 크랭크에 거는 짐: 주축에서 r mm 자리(없으면 홈 속 핀이 닿는 자리)"""
    t = frame(key)
    c = t["P1"] if r is None else np.array(O) + r * np.stack([np.cos(t["al"]), np.sin(t["al"])], -1)
    return {"홈 크랭크": ("al", c, _perp(c, O) * np.sign(t["w"]["al"])[:, None], ZN)}


def out_loads(key):
    return {**points(key), **crank_load(key)}


def hand(key, dr, deg=0.0, z=Z_NEAR):
    t = frame(key)
    p = np.array(S) + RH * np.stack([np.cos(t["phi"]), np.sin(t["phi"])], -1)
    d = dr * _perp(p, S)
    c, s_ = math.cos(deg * DEG), math.sin(deg * DEG)
    return ("phi", p, np.stack([c * d[:, 0] - s_ * d[:, 1], s_ * d[:, 0] + c * d[:, 1]], -1), z)


def locked(mu, deg=0.0, fz=0.0, z=Z_NEAR, zs=ZN, key=None):
    key = key or KEY2
    for dr in (1, -1):
        for nm, (bd, p, v, zz) in points(key).items():
            r = solve(key, mu, dr, [(bd, p, -dr * v, zz)], hand(key, dr, deg, z), zs=zs, fz=fz, stop=True)
            if r is None or (np.nan_to_num(r["X"], nan=-1.0) <= 0).any():
                return nm
    return None


def lock_mu(**kw):
    lo, hi, at = 0.0, 3.0, None
    while hi - lo > 0.008:
        m = (lo + hi) / 2
        a = locked(m, **kw)
        if a:
            hi, at = m, a
        else:
            lo = m
    return lo


C15 = math.tan(15 * DEG)
PUSHES = {"곧게": [{}], "안팎으로 15도": [dict(deg=15.0), dict(deg=-15.0)], "앞뒤로 15도": [dict(fz=C15)], "안팎과 앞뒤로 함께 15도": [dict(deg=d, fz=C15 * math.sqrt(0.5)) for d in (10.6, -10.6)],
          "핀이 홈의 앞이나 뒤 모서리만 닿을 때": [dict(zs=C0), dict(zs=C1)]}


@lru_cache(None)
def locks():
    """잠기기 시작하는 마찰 계수(3도마다 찾고, 0.77 에서는 1도마다 모두 도는지 따로 확인): 짐이 홈 크랭크·흔들이 막대·피트먼 왼끝 가운데 어디 걸려도, 두 방향. 손가락은 손잡이의 막대 바로 앞을 옆으로만 밂.
    돌려줌 ({미는 쪽: 값}, 꼬치 끝을 밀 때의 값, 0.77 에서 잠긴 자리)"""
    return ({k: min(lock_mu(**q) for q in v) for k, v in PUSHES.items()}, lock_mu(z=Z_HAND), [(k, a) for k, v in PUSHES.items() for q in v for a in [locked(LOCK_NEED, key=KEY1, **q)] if a])


DIR8 = [(math.cos(k * math.pi / 4), math.sin(k * math.pi / 4)) for k in range(8)]


@lru_cache(None)
def cases():
    """손 10 N 과 붙잡는 힘 HOLD 까지의 모든 경우: [(이름, 풀이, 곱하는 수, 붙잡거나 미는 힘 목록(점, 힘, 높이))].
    가) 손잡이를 10 N 으로 돌리고 다른 부품을 HOLD 까지 붙잡음, 나) 다른 부품을 10 N 으로 밀고(움직이는 쪽과 여덟 방향) 손잡이를 HOLD 까지 붙잡음. 마찰 0·0.2·0.3·0.5, 두 방향"""
    out = []
    n = len(KEYF)
    for mu in (0.0, 0.2, 0.3, 0.5):
        for dr in (1, -1):
            for nm, (bd, p, v, z) in points(KEYF).items():
                h = hand(KEYF, dr, z=Z_HAND)
                r = solve(KEYF, mu, dr, [(bd, p, -dr * v, z)], h)
                k = np.where(r["good"], np.minimum(HOLD, HAND / np.maximum(np.abs(r["X"]), 1e-9)), 0.0)
                out.append((f"손잡이를 돌리고 {nm} 붙잡음", mu, r, k, [(p, -dr * v * k[:, None], z), (h[1], h[2] * (r["X"] * k)[:, None], Z_HAND)]))
                for u in [dr * v] + [np.tile(d, (n, 1)) for d in DIR8]:
                    h = hand(KEYF, -dr, z=Z_NEAR)
                    r = solve(KEYF, mu, dr, [(bd, p, u, z)], h)
                    k = np.where(r["good"], np.minimum(HAND, HOLD / np.maximum(np.abs(r["X"]), 1e-9)), 0.0)
                    out.append((f"{nm} 밀고 손잡이를 붙잡음", mu, r, k, [(p, u * k[:, None], z), (h[1], h[2] * (r["X"] * k)[:, None], Z_NEAR)]))
    return out


@lru_cache(None)
def peaks():
    v, at = {}, {}
    for nm, mu, r, k, ld in cases():
        q = {j: _nrm(r[j]) * k for j in ("F2", "F3", "fc", "FS", "FH", "FO")}
        q["mt"], q["M2"], q["Sf"] = r["mt"] * k, r["M2"] * k, r["Sf"] * k
        q["mS"] = _nrm(sum(f * (z - BOSS_S) for f, z in [(-r["F2"] * k[:, None], PIN_TOP), (ld[1][1], ld[1][2])]))        # 둘째 크랭크 굴대 뿌리의 휨(같은 자세의 힘을 방향대로)
        for j, x in q.items():
            x = np.where(r["good"], x, 0.0)
            i = int(np.argmax(x))
            if x[i] > v.get(j, -1.0):
                v[j], at[j] = float(x[i]), (nm, mu, KEYF[i])
    return v, at


# ═════════════════ 응력 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def section_props(poly):
    """단면의 (넓이, 가운데 높이, 관성 모멘트, 아래쪽·위쪽 단면 계수) — n157 과 같은 셈"""
    c = np.asarray(orient(poly).exterior.coords, dtype=float)
    x, y, xn, yn = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
    cr = x * yn - xn * y
    area = cr.sum() / 2.0
    cy = ((y + yn) * cr).sum() / 6.0 / area
    ixx = ((y * y + y * yn + yn * yn) * cr).sum() / 12.0 - area * cy * cy
    return area, cy, ixx, ixx / (cy - y.min()), ixx / (y.max() - cy)


def cut(plan, x, th):
    """+x 로 뻗은 판을 x 에서 자른 단면의 (앞뒤로 휠 때, 판 안에서 휠 때) 단면 계수"""
    g = LineString([(x, -60.0), (x, 60.0)]).intersection(plan)
    seg = sorted((q.bounds[1], q.bounds[3]) for q in getattr(g, "geoms", [g]) if q.length > 1e-6)
    y = max(abs(v) for q in seg for v in q)
    return sum(b - a for a, b in seg) * th ** 2 / 6, sum(b ** 3 - a ** 3 for a, b in seg) * th / 3 / y


def section_width(plan, c, ang_deg, lim=22.0):
    """판 위 점 c 를 지나 ang_deg 쪽으로 자른 폭(축에서 lim 까지만 함께 버틴다고 봄)"""
    u = (lim * math.cos(ang_deg * DEG), lim * math.sin(ang_deg * DEG))
    return LineString([(c[0] - u[0], c[1] - u[1]), (c[0] + u[0], c[1] + u[1])]).intersection(plan).length


# 막힌 부품이 기울 때 무엇에 먼저 걸리나: 구멍 틈 ÷ 통 길이, 앞뒤 틈 ÷ (받침 반지름 + 빗장 반길이)
TILT = {"둘째 크랭크": 2 * CLR / (S_TOP - D0), "홈 크랭크": min(2 * CLR / (C1 - CB0), (CB0 - BOSS_O + FWD) / (HUB_CB + CAP_HW)), "흔들이 막대": min(2 * CLR / (R1 - RB0), (RB0 - BOSS_H + FWD) / (BOSS_OR + CAP_HW))}


def bar_load(part):
    """손이 부품 끝을 앞으로 10 N 당길 때 빗장이 받는 힘. 구멍 두 끝이 먼저 굴대 통에 걸리면(TILT 에서 구멍 쪽이 작으면) 젖힘은 통이 받고 빗장은 곧은 당김만, 아니면 받침 가장자리와 빗장이 짝으로 받음"""
    arm, bore, face = {"홈 크랭크": (R_TIP, 2 * CLR / (C1 - CB0), (CB0 - BOSS_O + FWD) / (HUB_CB + CAP_R)), "흔들이 막대": (LR + TIP_RR, 2 * CLR / (R1 - RB0), (RB0 - BOSS_H + FWD) / (BOSS_OR + CAP_R))}[part]
    return HAND if bore < face else HAND * (arm + BOSS_OR) / (BOSS_OR + CAP_HW)


def bar_stress(n1, tr):
    """(굴대 통 끝 두 뿔 뿌리, 빗장 휨): 뿔은 한쪽이 힘을 다 받고, 비탈이 바깥으로 벌리는 몫까지(n157). 빗장은 머리 쪽만 밀리므로 그쪽 뿔 끝이 지렛대만큼 더 받음"""
    ar, cy, _, wl, _ = section_props(circ(tr).intersection(box(-20.0, SLOT_HW, 20.0, 20.0)))
    xe = math.sqrt(tr ** 2 - SLOT_HW ** 2)
    n2, n1 = n1, n1 * (CAP_R + xe) / (2 * xe)
    horn = n1 / ar + n1 * (math.tan(CONE * DEG) * (BAR0 + CAP_T + BAR_UP - SLOT0) + cy - CAP_HW) / wl
    m = n2 * (CAP_R - xe)
    return horn, max(m / (2 * CAP_HW * CAP_T ** 2 / 6), m * tr / (xe + tr) / ((2 * CAP_HW - K.FIT_D) * CAP_T ** 2 / 6))


@lru_cache(None)
def stress_rows():
    v, _ = peaks()
    fit = K.FIT_D
    h = lambda z: HAND * (Z_HAND - z)   # noqa: E731
    L = L12 + L23
    pull_h = HAND * (LR + TIP_RR)                          # 흔들이 막대 끝을 앞으로 당길 때
    mS = max(v["mS"], h(BOSS_S))
    # 피트먼 판: 판 안 휨(가운데 눈에서 가장 큼, 두 끝으로 줄어듦)과 앞으로 10 N 당길 때의 휨을 자리마다
    net = pit_plan().difference(unary_union([pit_holes(), circ(PIN2 + CLR, (L12, 0)), circ(PIN3 + CLR, (L, 0))]))      # 구멍 둘레에서 뒤쪽 통이 함께 버티는 몫은 안 셈(나쁜 쪽)
    pit = 0.0
    for x in np.arange(-10.0, L - 1.0, 2.0):
        wo, wi = cut(net, x, M1 - M0)
        mi = v["M2"] * (max(x, 0.0) / L12 if x < L12 else (L - x) / L23)
        pit = max(pit, math.hypot(mi / wi, HAND * (x + EYE1) * (L - x) / L / wo) + 3 * v["mt"] / (PIT_W * (M1 - M0) ** 2))
    roc = max(math.hypot(HAND * (LR - x) / cut(rock_plan(), x, R1 - RP0)[1], HAND * (LR + TIP_RR - x) / cut(rock_plan(), x, R1 - RP0)[0]) + v["FH"] * ((RP0 + R1) / 2 - P3_END) / cut(rock_plan(), x, R1 - RP0)[0] for x in np.arange(HUB_RR, LR - 4, 3.0))
    cr = max(math.hypot(HAND * (R_TIP - x) / cut(crank1_plan(), x, C1 - C0)[0], HAND * (R_TIP - x) / cut(crank1_plan(), x, C1 - C0)[1]) for x in np.arange(TUBE_O + CLR + 0.5, R_TIP - 3, 1.0))
    rail = min(cut(crank1_plan(), x, 1.0)[0] * 6 / 2 for x in np.arange(SLOT_IN, KEY_S, 0.5))      # 홈 옆 살의 가장 좁은 폭
    bo, bh = bar_load("홈 크랭크"), bar_load("흔들이 막대")
    head = (HEAD1 - PIN1) * math.tan(CONE * DEG) + HD_FLAT
    n_head = HAND * (L + EYE1) / L23 + v["mt"] / (2 * PIN1)                                         # 왼끝을 앞으로 당기는 몫과 비틀림을 머리가 다 받는 몫
    bp = base_plan()
    wd = lambda c: min(section_width(bp, c, a) for a in (0, 45, 90, 135)) * Z_BASE ** 2 / 6   # noqa: E731
    ax_o, ax_h = v["FO"] * (C1 - Z_BASE) + HAND * R_TIP, v["FH"] * (R1 - Z_BASE) + pull_h
    return [
        ("둘째 크랭크 굴대 뿌리", mS / _w(2 * SHAFT_B), LIM_X),
        ("둘째 크랭크 굴대가 가늘어지는 곳", v["Sf"] * (S_TOP - S_STEP - 1.0) / _w(2 * SHAFT_S), LIM_X),
        ("둘째 크랭크 핀 뿌리", (v["F2"] * (PIN_TOP - DW) + h(DW)) / _w(2 * PIN2, fit), LIM_X),
        ("주축 굴대 통 뿌리", ax_o / _w(2 * TUBE_O, fit), LIM_X),
        ("위 축 굴대 통 뿌리", ax_h / _w(2 * TUBE_R, fit), LIM_X),
        ("홈 속 핀 뿌리", v["fc"] * (SH1 - C0) / _w(2 * PIN1), LIM_X),
        ("홈 속 핀 어깨 뿌리", v["fc"] * (M0 - C0) / _w(2 * SH_R), LIM_X),
        ("홈 속 핀 머리", n_head * (HEAD1 - PIN1) / (2 * math.pi * PIN1 / 2 * head ** 2 / 6), LIM_X),
        ("흔들이 막대 핀 뿌리", v["F3"] * (RP0 - P3_END) / _w(2 * PIN3), LIM_X),
        ("굴대 통 끝 뿔(주축)", bar_stress(bo, TUBE_O)[0], LIM_X),
        ("굴대 통 끝 뿔(위 축)", bar_stress(bh, TUBE_R)[0], LIM_X),
        ("빗장 휨", max(bar_stress(bo, TUBE_O)[1], bar_stress(bh, TUBE_R)[1]), LIM_P),
        ("피트먼 판", pit, LIM_P),
        ("흔들이 막대 판", roc, LIM_P),
        ("홈 크랭크 판", cr, LIM_P),
        ("홈 옆 살", v["fc"] * (KEY_S - SLOT_IN) / 8 / ((C1 - C0) * rail ** 2 / 6), LIM_P),
        ("피트먼 눈 벽(당김, 굽은 벽이라 2.5배)", 2.5 * max(v["F2"] / (EYE2 - PIN2 - CLR), v["F3"] / (EYE3 - PIN3 - CLR)) / (2 * (M1 - M0)), LIM_P),
        ("받침판 판(둘째 크랭크 굴대 둘레)", mS / wd(S), LIM_P),
        ("받침판 판(주축 둘레)", ax_o / wd(O), LIM_P),
        ("받침판 판(위 축 둘레)", ax_h / wd(H), LIM_P),
        ("손잡이 꼬치 휨", h(PIN_TOP) / _w(K.SKEWER_D), LIM_SK),
    ]


# ═════════════════ 받침판 꼬치 뽑힘(n134 의 peg_pull_multi 그대로) ═════════════════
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
        M = sum(float(np.dot(e, np.cross(np.array(p, float) - a, np.array(F, float)))) for p, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(x * x for x in ds)
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}")
    return best


def peg_pull_all(poly, pegs, P_, F_):
    """peg_pull_multi 를 많은 경우에 한꺼번에: P_·F_ = (경우, 함께 걸리는 힘, 3). 돌려줌 가장 큰 뽑는 힘"""
    q = np.array(orient(poly.convex_hull).exterior.coords)
    a, d = q[:-1], np.diff(q, axis=0)
    ln = np.hypot(*d.T)
    a, d = a[ln > 1e-6], (d / ln[:, None])[ln > 1e-6]
    nrm = np.stack([-d[:, 1], d[:, 0]], -1)
    ds = np.maximum(((np.array(pegs)[None] - a[:, None]) * nrm[:, None]).sum(-1), 0.0)
    kf = ds.max(1) / (ds ** 2).sum(1)
    best = max(0.0, float(F_[..., 2].sum(1).max()) / len(pegs))
    for (ax, ay), (ex, ey), g in zip(a, d, kf):
        x, y, z = P_[..., 0] - ax, P_[..., 1] - ay, P_[..., 2]
        m = (ex * (y * F_[..., 2] - z * F_[..., 1]) + ey * (z * F_[..., 0] - x * F_[..., 2])).sum(1)
        best = max(best, float(m.max()) * float(g))
    return best


@lru_cache(None)
def anchor_pull():
    """손 10 N(비스듬한 쪽까지 26 방향, 12 자세)이 손잡이 끝이나 다른 부품 끝에 / 두 손이 버티는 모든 경우(cases 의 힘 그대로, 마찰 0·0.5, 모든 자세)"""
    plan, pegs = base_plan().simplify(0.2), [K.hole(h) for h in H_ANCH]
    dirs = np.array([v for v in itertools.product((-1.0, 0.0, 1.0), repeat=3) if any(v)])
    dirs = HAND * dirs / _nrm(dirs)[:, None]
    one = lambda ps: peg_pull_all(plan, pegs, np.repeat(np.array(ps), len(dirs), 0)[:, None], np.tile(dirs, (len(ps), 1))[:, None])   # noqa: E731
    ts = [kin(2 * math.pi * k / 12) for k in range(12)]
    ends = [q for t in ts for q in ((t["O"][0] + R_TIP * math.cos(t["al"]), t["O"][1] + R_TIP * math.sin(t["al"]), C1), (*t["P1"], M1), (t["P1"][0] - EYE1 * math.cos(t["be"]), t["P1"][1] - EYE1 * math.sin(t["be"]), M1), (*t["P3"], R1))]
    out = {"손잡이": one([(*han(t), Z_HAND) for t in ts]), "다른 부품 끝": one(ends), "한 손은 붙잡고 한 손은 돌림": 0.0}
    for nm, mu, r, kk, ld in cases():
        if mu in (0.0, 0.5):
            pp = np.stack([np.column_stack([p, np.full(len(p), z)]) for p, f, z in ld], 1)
            ff = np.stack([np.column_stack([f, np.zeros(len(f))]) for p, f, z in ld], 1)
            out["한 손은 붙잡고 한 손은 돌림"] = max(out["한 손은 붙잡고 한 손은 돌림"], peg_pull_all(plan, pegs, pp, ff))
    return out


# ═════════════════ 빨리 돌리기 ═════════════════
@lru_cache(None)
def inertia():
    """부품마다 (무게 g, 무게중심(부품 자리), 무게중심 둘레 관성 g·mm²). 꽉 찬 무게(1.24)"""
    out = {}
    for k, m in (("phi", crank2_local()), ("be", pit_local()), ("ps", rock_local()), ("al", crank1_local())):
        q = K.to_mesh(m)
        out[k] = (q.volume * 1.24e-3, np.array(q.center_mass[:2]), float(q.moment_inertia[2][2]) * 1.24e-3)
    return out


@lru_cache(None)
def fast(rps, mu, zh=None):
    """1초에 rps 바퀴로 고르게 돌릴 때(무게와 빨라짐을 부품마다 실제로 걸어) 손이 내야 하는 가장 큰 힘(N)과 마디 힘 최대. 빨라짐은 크랭크 각으로 두 번 미분"""
    om, e = 2 * math.pi * rps, 1e-3
    ph = np.array(KEY1) * DEG
    c = {}
    for sh in (-1, 0, 1):
        T = [kin(float(p + sh * e)) for p in ph]
        for k, org in (("phi", "S"), ("be", "P1"), ("ps", "H"), ("al", "O")):
            a, o, g = np.array([t[k] for t in T]), np.array([t[org] for t in T]), inertia()[k][1]
            c[(k, sh)] = (a, o + np.stack([np.cos(a) * g[0] - np.sin(a) * g[1], np.sin(a) * g[0] + np.cos(a) * g[1]], -1))
    zc = dict(phi=(D0 + D1) / 2, be=(M0 + M1) / 2, ps=(RP0 + R1) / 2, al=ZN)
    ld, cp = [], {}
    for k in ("phi", "be", "ps", "al"):
        m, _, J = inertia()[k]
        acc = (c[(k, 1)][1] - 2 * c[(k, 0)][1] + c[(k, -1)][1]) / e ** 2 * om ** 2          # mm/s²
        aa = (_wrap(c[(k, 1)][0] - c[(k, 0)][0]) - _wrap(c[(k, 0)][0] - c[(k, -1)][0])) / e ** 2 * om ** 2
        ld.append((k, c[(k, 0)][1], -m * 1e-6 * (acc + np.array([0.0, 9810.0])), zc[k]))
        cp[k] = -J * 1e-6 * aa
    X = F = 0.0
    for dr in (1, -1):
        r = solve(KEY1, mu, dr, ld, hand(KEY1, dr, z=zh or Z_NEAR), couple=cp)
        if not r["good"].all():
            return 1e9, 1e9
        X, F = max(X, float(np.abs(r["X"]).max())), max(F, *(float(_nrm(r[k]).max()) for k in ("F2", "F3", "fc", "FS", "FH", "FO")))
    return X, F


# ═════════════════ 놀음 ═════════════════
CLR_J = {"S": CLR, "2": CLR, "3": CLR, "H": CLR, "O": CLR}


def _grad(ph):
    """마디마다 틈 1 mm 가 홈 크랭크 각을 얼마나 돌리나: {마디: (d/dx, d/dy)}, 홈은 수"""
    h = 1e-4
    al = lambda off: kin(ph, off)["al"]   # noqa: E731
    g = {j: tuple(_wrap(al({j: u}) - al({j: (-u[0], -u[1])})) / (2 * h) for u in ((h, 0.0), (0.0, h))) for j in CLR_J}
    g["N"] = _wrap(al({"N": h}) - al({"N": -h})) / (2 * h)
    return g


def worst_off(ph, sg, k=1.0):
    g = _grad(ph)
    o = {j: tuple(sg * k * CLR_J[j] * x / (math.hypot(*g[j]) or 1.0) for x in g[j]) for j in CLR_J}
    o["N"] = sg * k * (S_HW - PIN1) * math.copysign(1.0, g["N"])
    return o


@lru_cache(None)
def backlash():
    """[(크랭크 각, 손잡이를 붙잡았을 때 홈 크랭크가 노는 각, 홈 크랭크를 붙잡았을 때 손잡이가 헛도는 각)] 도"""
    out = []
    for a in range(0, 360, 5):
        w = _wrap(kin(a * DEG, worst_off(a * DEG, 1))["al"] - kin(a * DEG, worst_off(a * DEG, -1))["al"]) / DEG
        r = _wrap(kin(a * DEG + 1e-4)["al"] - kin(a * DEG - 1e-4)["al"]) / 2e-4
        out.append((a, w, w / r))
    return out


PAIRS = (("받침판", "둘째 크랭크"), ("둘째 크랭크", "피트먼"), ("피트먼", "흔들이 막대"), ("받침판", "흔들이 막대"), ("받침판", "홈 크랭크"), ("피트먼", "홈 크랭크"))


@lru_cache(None)
def play_solid():
    """놀음 셈을 실제 입체로 확인: 틈의 0.95배를 쓴 자세에서 겹침이 0, 1.3배에서는 여섯 마디가 모두 파고듦. 또 0.95배 자세의 입체에서 홈 크랭크를 손으로 더 돌려 실제로 노는 각을 잼.
    돌려줌 (0.95배 겹침 최대, 어디, 1.3배에서 파고든 부피의 최솟값, [(크랭크 각, 입체에서 잰 노는 각, 셈)])"""
    st = statics()
    worst, who, bite, meas = 0.0, "", 1e9, []
    for a in range(0, 360, 30):
        ends = []
        for sg in (1, -1):
            t = kin(a * DEG, worst_off(a * DEG, sg, 0.95))
            d = {**movers(t), "받침판": st["받침판"], "주축 빗장": st["주축 빗장"], "위 축 빗장": st["위 축 빗장"]}
            for p, q in itertools.combinations(d, 2):
                v = hit(d[p], d[q])
                if v > worst:
                    worst, who = v, f"{p}~{q}(크랭크 {a}도)"
            lo, hi = 0.0, 4.0                         # 여기서 홈 크랭크만 더 돌려 핀에 닿을 때까지
            for _ in range(10):
                m = (lo + hi) / 2
                if hit(_place(crank1_local(), t["al"] / DEG + sg * m, *t["O"]), d["피트먼"]) > 1e-3:
                    hi = m
                else:
                    lo = m
            ends.append(t["al"] + sg * lo * DEG)
            d = {**movers(kin(a * DEG, worst_off(a * DEG, sg, 1.3))), "받침판": st["받침판"]}
            bite = min([bite] + [hit(d[p], d[q]) for p, q in PAIRS])
        meas.append((a, _wrap(ends[0] - ends[1]) / DEG, backlash()[a // 5][1]))
    return worst, who, bite, meas


# ═════════════════ 안 빠짐 ═════════════════
def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(라디안)만큼 기울임"""
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th / DEG, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


def up(m, z):
    return m.translate((0.0, 0.0, float(z)))


@lru_cache(None)
def hold_bars():
    """빗장 둘: (놀음만큼 갔을 때 겹침, 부품이 더 앞으로 갈 때 빗장과, 빗장이 앞으로 갈 때 굴대 통의 비탈 홈과, 빗장이 옆으로 갈 때 꼬치와 겹치는 부피의 최솟값)"""
    st, out = statics(), []
    for ax, part in (("주축", "홈 크랭크"), ("위 축", "흔들이 막대")):
        bar, sk, base = st[ax + " 빗장"], st[ax + " 꼬치"], st["받침판"]
        free, d1 = hit(up(bar, BAR_UP - 0.02), base), 1e9
        for a in range(0, 360, 30):
            m = movers(kin(a * DEG))[part]
            free = max(free, hit(up(m, FWD - 0.02), up(bar, BAR_UP)), hit(up(m, FWD - 0.02), base))
            d1 = min([d1] + [hit(up(m, FWD + z), up(bar, BAR_UP)) for z in (0.3, 1.0, 2.0, 3.0)])
        d2 = min(hit(up(bar, BAR_UP + z), base) for z in (0.2, 0.6, 1.2, 1.8))
        d3 = min(hit(bar.translate((sg * x, 0.0, 0.0)), sk) for sg in (1, -1) for x in (0.4, 1.0, 2.0, 3.0))
        out.append((free, d1, d2, d3))
    return out


@lru_cache(None)
def pit_parts():
    """피트먼을 길이로 셋(왼끝 원판, 가운데 구멍, 오른끝), 앞뒤로 둘(판, 뒤쪽 핀과 통)로 자른 조각: 겹친 부피는 조각의 합과 같고, 먼 조각은 상자만 보고 건너뛰어 빠름"""
    m, cuts = pit_local(), (-99.0, 13.0, L12 + 14.0, L12 + L23 + 99.0)
    out = [m ^ K.prism(box(a, -60.0, b, 60.0), z0, z1) for a, b in zip(cuts, cuts[1:]) for z0, z1 in ((-5.0, M0 - 0.5), (M0 - 0.5, 60.0))]
    return [q for q in out if not q.is_empty()]


def most(fs, cap):
    """셈 여럿 가운데 가장 큰 값. cap 을 넘는 것이 나오면 거기서 멈춤(더 봐도 「cap 을 넘는다」는 답이 그대로라 빠름)"""
    best = 0.0
    for f in fs:
        best = max(best, f())
        if best > cap:
            break
    return best


@lru_cache(None)
def hold_links(part=0, of=1):
    """피트먼과 둘째 크랭크를 손으로 앞으로 당겨 봄(10도마다, 0.25 mm 씩 처음 닿는 곳을 찾고 거기서 1·2·4·6 mm 더): 피트먼을 곧게 / 오른끝을 붙박이로 왼끝만 / 왼끝을 붙박이로 오른끝만, 둘째 크랭크를 곧게 / 핀 쪽을 붙박이로 축 쪽만.
    피트먼 왼끝은 제자리와, 틈을 다 써서 핀이 홈 바깥쪽(둥근 구멍 쪽)·안쪽으로 가장 멀리 간 자리에서 모두 봄. 막는 부품(홈 크랭크·흔들이 막대)은 빗장까지 앞으로 나온 자리에 둠.
    돌려줌 ({이름: (처음 닿을 때까지 간 거리의 최댓값, 처음 닿은 데서 1 mm 더 간 뒤로 걸리는 부피의 최솟값)}, 머리가 홈 크랭크 뒷면을 덮는 넓이의 최솟값, 흔들이 핀이 물린 길이, 핀이 홈에서 가장 바깥으로 갈 때의 자리)"""
    out, area, far = {}, 1e9, 0.0
    base = statics()["받침판"]
    for a in range(10 * part, 360, 10 * of):
        t = kin(a * DEG)
        d = movers(t)
        stop = (up(d["홈 크랭크"], FWD), up(d["흔들이 막대"], FWD))
        be, dr = t["be"] / DEG, (math.cos(t["al"]), math.sin(t["al"]))
        rp = slot_play(a)
        far = max(far, t["s"] + rp)
        for e in (0.0, rp, -rp):
            p = [_place(m, be, t["P1"][0] + e * dr[0], t["P1"][1] + e * dr[1]) for m in pit_parts()]
            pairs = []                                # 조각이 이 검사에서 갈 수 있는 상자(옆 3 mm, 앞 12 mm) 안의 막는 부품만 잘라 둠: 겹침은 그대로, 셈만 빨라짐
            for q in stop:
                near = []
                for m in p:
                    b = m.bounding_box()
                    c = q ^ K.prism(box(b[0] - 3.0, b[1] - 3.0, b[3] + 3.0, b[4] + 3.0), b[2] - 3.0, b[5] + 12.0)
                    if not c.is_empty():
                        near.append((m, c))
                pairs.append(near)
            hp = lambda go, cap, pairs=pairs: most((lambda near=near: sum(hit(go(m), c) for m, c in near) for near in pairs), cap)   # noqa: E731
            tests = [("피트먼 왼끝", lambda z, cap, hp=hp: hp(lambda m: tilt_solid(m, -z / (L12 + L23), be - 90.0, (*t["P3"], M1)), cap))]
            if e == 0.0:
                b, k2 = d["둘째 크랭크"].bounding_box(), up(d["둘째 크랭크"], M0 - D1)
                near = K.prism(box(b[0] - 20.0, b[1] - 20.0, b[3] + 20.0, b[4] + 20.0), -1.0, 80.0)      # 둘째 크랭크가 이 검사에서 갈 수 있는 곳
                pf, bs = up(d["피트먼"], 1.0) ^ near, base ^ near
                tests += [("피트먼 곧게", lambda z, cap: hp(lambda m: up(m, z), cap)),
                          ("피트먼 오른끝", lambda z, cap: hp(lambda m: tilt_solid(m, z / (L12 + L23), be - 90.0, (*t["P1"], HD_TOP)), cap)),
                          ("둘째 크랭크 곧게", lambda z, cap: hit(up(d["둘째 크랭크"], z), pf)),
                          ("둘째 크랭크 축 쪽", lambda z, cap: most((lambda q=q: hit(tilt_solid(k2, -z / R2, a + 90.0, (*t["P2"], M0)), q) for q in (bs, pf)), cap))]
            for k, f in tests:
                z0 = next((float(z) for z in np.arange(0.0, 5.01, 0.25) if f(z, TOL_V) > TOL_V), 99.0)
                far_, vol = out.get(k, (0.0, 1e9))
                for z in (1.0, 2.0, 4.0, 6.0):
                    vol = min(vol, f(z0 + z, vol) if z0 < 90 else 0.0)
                out[k] = (max(far_, z0), vol)
        area = min(area, circ(HEAD1, (t["s"] + rp, 0.0)).intersection(crank1_plan()).area, circ(HEAD1, (t["s"] - rp, 0.0)).intersection(crank1_plan()).area)
    return out, area, (M1 - P3_END) - (RP0 - M1) - (FWD + TILT["흔들이 막대"] * (LR + TIP_RR + CAP_R)), far


def slot_play(a):
    """크랭크 a 도에서 마디 다섯의 틈을 모두 나쁜 쪽으로 쓸 때 핀이 홈을 따라 비켜나는 거리(mm)"""
    h, f = 1e-4, lambda off: kin(a * DEG, off)["s"]   # noqa: E731
    return sum(c * math.hypot(*((f({j: u}) - f({j: (-u[0], -u[1])})) / (2 * h) for u in ((h, 0.0), (0.0, h)))) for j, c in CLR_J.items())


@lru_cache(None)
def bore_first():
    """부품을 젖힐 때 굴대 통이 먼저 받나(입체로, 여덟 방향): 구멍 두 끝이 통에 닿기 직전(0.98배)까지 기울여도 앞뒤 어딘가에서는 빗장·받침 어디에도 안 닿고, 1.15배로는 앞뒤 어디서도 통에 걸림.
    돌려줌 {부품: (직전 자세에서 가장 적게 겹친 부피의 최댓값, 더 기울였을 때 통과 겹친 부피의 최솟값)}"""
    st, t, out = statics(), kin(0.0), {}
    for nm, c, ax, z0, z1, gap in (("홈 크랭크", O, "주축", CB0, C1, CB0 - BOSS_O), ("흔들이 막대", H, "위 축", RB0, R1, RB0 - BOSS_H)):
        m, bar, th = movers(t)[nm], up(st[ax + " 빗장"], BAR_UP), 2 * CLR / (z1 - z0)
        free, stuck = 0.0, 1e9
        for az in range(0, 360, 45):
            sh = np.linspace(-gap, FWD, 21)
            m1, m2 = tilt_solid(m, 0.98 * th, az, (*c, (z0 + z1) / 2)), tilt_solid(m, 1.15 * th, az, (*c, (z0 + z1) / 2))
            free = max(free, min(hit(up(m1, z), bar) + hit(up(m1, z), st["받침판"]) for z in sh))
            stuck = min(stuck, min(hit(up(m2, z), st["받침판"]) for z in sh))
        out[nm] = (free, stuck)
    return out


# ═════════════════ 놀음으로 이웃과 닿나 ═════════════════
JOINTS = {frozenset(p) for p in PAIRS} - {frozenset(("받침판", "피트먼"))} | {frozenset(p) for p in (("둘째 크랭크", "손잡이 꼬치"), ("피트먼", "손잡이 꼬치"), ("홈 크랭크", "주축 빗장"), ("흔들이 막대", "위 축 빗장"))}


@lru_cache(None)
def deltas():
    """부품마다 놀음으로 움직일 수 있는 가장 큰 거리(mm): (옆, 앞, 뒤). 기우는 몫은 부품의 먼 끝에서"""
    d = {k: (0.1, 0.1, 0.1) for k in STATIC}
    d["뒤판"] = d["바닥판"] = d["받침판"] = (0.0, 0.0, 0.0)
    for n_ in ("주축", "위 축"):
        d[n_ + " 빗장"] = (0.3, BAR_UP, 0.1)
    c2, c1, ro = TILT["둘째 크랭크"], TILT["홈 크랭크"], TILT["흔들이 막대"]
    r2, s1 = R2 + BOSS_DR, kin_stats()["s"][1]
    d["홈 크랭크"] = (CLR + c1 * (C1 - CB0), FWD + c1 * (R_TIP + CAP_R), CB0 - BOSS_O + c1 * R_TIP)
    d["흔들이 막대"] = (CLR + ro * (R1 - RB0), FWD + ro * (LR + TIP_RR + CAP_R), RB0 - BOSS_H + ro * (LR + TIP_RR))
    f = max(C0 - HD_TOP + FWD + c1 * (s1 + CAP_R), RP0 - M1 + d["흔들이 막대"][1])
    d["둘째 크랭크"] = (CLR + c2 * (PIN_TOP - D0), M0 - D1 + f, D0 - BOSS_S + c2 * r2)
    d["손잡이 꼬치"] = (CLR + c2 * (TIP - D0), d["둘째 크랭크"][1], d["둘째 크랭크"][2])
    roll = 2 * CLR / (PIN_TOP - PB0)
    d["피트먼"] = (2 * CLR + c2 * (PIN_TOP - D0) + roll * 2.0, f + roll * 5.0, SH1 - C1 + CB0 - BOSS_O + c1 * s1)
    return d


@lru_cache(None)
def play_hits():
    """맞닿아 움직이는 짝 밖의 모든 쌍, 한 바퀴 10도마다: 두 부품이 저마다 나쁜 쪽으로 움직인 몫을 한 부품에 몰아 실제 입체를 옮겨 봄(옆으로 여덟 방향, 앞뒤로 0·절반·끝까지). 돌려줌 (겹친 부피의 최댓값, 어디, 살펴본 쌍)"""
    dl, worst, who, seen = deltas(), 0.0, "", set()
    for a in range(0, 360, 10):
        d = all_solids(kin(a * DEG))
        for p, q in itertools.combinations(d, 2):
            if frozenset((p, q)) in JOINTS or (p in STATIC and q in STATIC) or not _bb_hit(d[p], d[q], 6.0) or (g := d[p].min_gap(d[q], 6.0)) >= 6.0:
                continue
            seen.add((p, q))
            side = dl[p][0] + dl[q][0]
            for fz in (dl[p][1] + dl[q][2], -(dl[p][2] + dl[q][1])):
                for k, z in itertools.product(range(8), (0.0, 0.5, 1.0)):
                    if math.hypot(side, z * fz) < g - 1e-6:       # 두 부품의 틈보다 짧게 옮기면 닿을 수 없음
                        continue
                    v = hit(d[p].translate((side * math.cos(k * math.pi / 4), side * math.sin(k * math.pi / 4), z * fz)), d[q])
                    if v > worst:
                        worst, who = v, f"{p}~{q}(크랭크 {a}도)"
    return worst, who, sorted(seen)


@lru_cache(None)
def tilt_gaps():
    """부품 셋을 놀음만큼 여덟 방향으로 실제로 기울여(20도마다), 맞닿아 움직이는 짝 밖의 부품과 받침판까지 가장 가까운 거리: [(부품, 거리, 무엇, 크랭크 각, 기운 각)]"""
    st, out = statics(), []
    for nm, (z0, z1), own in (("둘째 크랭크", (D0, D1), ("손잡이 꼬치",)), ("홈 크랭크", (CB0, C1), ()), ("흔들이 막대", (RB0, R1), ())):
        best = (3.0, "모두 3 mm 넘게 멂", 0)
        for a in range(0, 360, 20):
            t = kin(a * DEG)
            d = movers(t)
            c = dict(zip(("둘째 크랭크", "홈 크랭크", "흔들이 막대"), (S, O, H)))[nm]
            oth = {k: m for k, m in {**d, **st}.items() if k not in (nm,) + own}
            for az in range(0, 360, 45):
                for n_ in (nm,) + own:
                    m = tilt_solid(d[n_], TILT[nm], az, (*c, (z0 + z1) / 2))
                    for k, q in oth.items():
                        if frozenset((n_, k)) in JOINTS or not _bb_hit(m, q, 3.0):
                            continue
                        g = float(m.min_gap(q, 3.0))
                        if g < best[0]:
                            best = (g, f"{n_}~{k}", a)
        out.append((nm, *best, TILT[nm] / DEG))
    return out


# ═════════════════ 손가락 자리 ═════════════════
@lru_cache(None)
def finger_scan():
    best, who = 20.0, "(20 mm 넘게 멂)"
    tip = HB0 + SK_HAN
    for a in range(0, 360, 5):
        t = kin(a * DEG)
        fz = _cyl(FING_D / 2, tip - FING_L, tip, *han(t), 48)
        for k, m in all_solids(t).items():
            if k == "손잡이 꼬치" or not _bb_hit(fz, m, 20.0):
                continue
            g = float(fz.min_gap(m, 20.0))
            if g < best:
                best, who = g, k
    return best, who, tip


# ═════════════════ 조립 길 ═════════════════
PHI_ASM = 90.0 * DEG                              # 둘째 크랭크 핀이 위쪽: 피트먼 왼끝 원판이 주축에서 가장 멀어 빗장 꼬치 자리가 드러남


@lru_cache(None)
def desk_pose():
    """책상에서: 홈 크랭크(홈이 +x)와 피트먼(같은 쪽으로 뻗음). 핀이 홈의 x 자리에 올 때의 피트먼"""
    return lambda x, z=0.0: pit_local().translate((x, 0.0, z))


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, t = statics(), kin(PHI_ASM)
    mv, out = movers(t), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step=1.0: max(most(up(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    out.append(("받침판", down(st["받침판"], cur, 30.0, 2.0)))
    cur.append(st["받침판"])
    for n_ in PEG_NAMES.values():
        out.append(("받침 꼬치", down(st[n_], cur, 40.0, 4.0)))
        cur.append(st[n_])
    out.append(("둘째 크랭크", down(mv["둘째 크랭크"], cur, 30.0)))
    cur.append(mv["둘째 크랭크"])
    c1, pose = crank1_local(), desk_pose()
    s0, s1 = kin_stats()["s"]
    out.append(("핀 머리를 둥근 구멍으로(책상)", max(hit(pose(KEY_S, z), c1) for z in np.arange(0.0, 14.1, 0.5))))
    out.append(("핀을 홈 안쪽으로(책상)", max(hit(pose(x), c1) for x in np.arange(s0, KEY_S + 0.01, 0.5))))
    unit = [mv["홈 크랭크"], mv["피트먼"]]
    out.append(("홈 크랭크와 피트먼을 함께", max(down(m, cur, 30.0) for m in unit)))
    cur += unit
    out.append(("주축 빗장을 왼쪽에서", max(most(st["주축 빗장"].translate((-x, 0.0, 0.0)), cur) for x in np.arange(0.0, 32.1, 0.5))))
    cur.append(st["주축 빗장"])
    out.append(("주축 꼬치", down(st["주축 꼬치"], cur, 40.0, 2.0)))
    cur.append(st["주축 꼬치"])
    out.append(("흔들이 막대", down(mv["흔들이 막대"], cur, 34.0)))
    cur.append(mv["흔들이 막대"])
    out.append(("위 축 빗장을 왼쪽에서", max(most(st["위 축 빗장"].translate((-x, 0.0, 0.0)), cur) for x in np.arange(0.0, 32.1, 0.5))))
    cur.append(st["위 축 빗장"])
    out.append(("위 축 꼬치", down(st["위 축 꼬치"], cur, 30.0, 2.0)))
    cur.append(st["위 축 꼬치"])
    out.append(("손잡이 꼬치", down(mv["손잡이 꼬치"], cur, 45.0, 2.0)))
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
crank1_make = lru_cache(None)(lambda: _flat(crank1_local().rotate((180.0, 0.0, 0.0))))
crank2_make = lru_cache(None)(lambda: _flat(crank2_local()))
pit_make = lru_cache(None)(lambda: _flat(pit_local().rotate((180.0, 0.0, 0.0))))
rock_make = lru_cache(None)(lambda: _flat(rock_local().rotate((180.0, 0.0, 0.0))))
bar_make = lru_cache(None)(lambda: _flat(bar_local()))

PARTS = [
    dict(file="168-base.stl", label="받침판(굴대 통 둘과 가는 굴대가 붙은 판)", count=1, make=base_make,
         pose="뒤판에 닿는 면을 바닥에 놓고 굴대가 위로 서게 뽑아요. 통 끝의 홈은 비탈이라 서포트 없이 뽑혀요"),
    dict(file="168-crank.stl", label="홈 크랭크(긴 홈이 뚫린 팔)", count=1, make=crank1_make, pose="납작한 앞면을 바닥에 놓고 둥근 통이 위로 서게 뽑아요"),
    dict(file="168-drive.stl", label="둘째 크랭크(핀이 달린 두꺼운 토막)", count=1, make=crank2_make, pose="넓은 면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
    dict(file="168-pitman.stl", label="피트먼(머리 달린 핀과 짧은 통 둘이 있는 긴 연결 막대)", count=1, make=pit_make,
         pose="납작한 앞면을 바닥에 놓고 핀과 통이 위로 서게 뽑아요. 핀 머리 밑이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="168-rocker.stl", label="흔들이 막대(긴 통과 핀이 달린 막대)", count=1, make=rock_make, pose="납작한 앞면을 바닥에 놓고 통과 핀이 위로 서게 뽑아요"),
    dict(file="168-bar.stl", label="빗장(문빗장처럼 가로질러 막는, 한쪽 머리가 넓은 작은 막대)", count=2, make=bar_make, pose="납작하게 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_HAN, count=1, use="손잡이(둘째 크랭크 핀 속 끝까지)", at=[]),
    dict(len=SK_BAR, count=2, use="빗장 꼬치(빗장을 지나 굴대 통 속으로)", at=[]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
]
RINGS = {2: 0, 4: 0}
BUY = []


def _cut_text():
    by = {}
    for q in SKEWERS:
        by[q["len"]] = by.get(q["len"], 0) + q["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


_KS, _BL, CUT_TXT = kin_stats(), backlash(), _cut_text()
LASH_C1, LASH_H = max(b for _, b, _ in _BL), max(c for _, _, c in _BL)     # 홈 크랭크가 노는 각, 손잡이가 헛도는 각(가장 클 때)

GUIDE = dict(
    principle="크랭크는 축에서 비껴난 곳을 돌리는 팔이에요. 여기에는 크랭크가 둘 있어요. 둘째 크랭크는 핀(짧은 기둥)이 팔에 붙박여 있고, 홈 크랭크는 팔에 긴 홈이 뚫려 있어요. "
              "피트먼(긴 연결 막대)이 두 크랭크를 이어요. 피트먼 왼쪽 끝의 핀은 홈 속에서 미끄러져요. "
              f"둘째 크랭크의 핀은 동그라미를 그리는데, 피트먼 왼쪽 끝의 핀은 위아래로 길쭉한 타원(눌린 동그라미)을 그려요. 타원의 폭은 {_KS['wide']:.0f} mm, 높이는 {_KS['tall']:.0f} mm예요. "
              f"홈 크랭크는 그 핀에 밀려 돌아요. 핀이 축에서 멀어졌다 가까워졌다 해도({_KS['s'][0]:.0f}~{_KS['s'][1]:.0f} mm) 홈이 길어서 괜찮아요. 둘째 크랭크가 한 바퀴 돌면 홈 크랭크도 꼭 한 바퀴 돌아요. "
              "하지만 빨라졌다 느려졌다 해요. 책의 기계에서는 홈 크랭크가 주축(기관의 힘을 내보내는 중심 축)에 붙어 있어요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 멈춤 고리는 쓰지 않아요.",
        f"받침판을 뒤판 앞에 대요. 굵은 통이 앞을 보고, 짧은 통이 왼쪽 아래에, 긴 통이 오른쪽 위에 오게 해요. 이 통들이 굴대(부품이 끼워져 도는 기둥)예요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침판 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. "
        "꼬치가 뒤판 뒤로 2 mm 나오게 밀어요.",
        "둘째 크랭크를 가운데 가는 굴대에 끼워요. 핀이 앞을 보게 해요. 술술 도는지 돌려 보고, 핀이 굴대의 위쪽에 오게 두어요.",
        "책상에서 해요. 홈 크랭크 끝에는 둥근 구멍이 있어요. 피트먼 왼쪽 끝 원판(둥근 판) 뒤에 핀이 있어요. 핀의 둥근 머리를 이 구멍에 넣어요. 그대로 홈을 따라 굵은 쪽으로 밀어요. 이제 머리가 홈 뒤에 걸려서 앞뒤로는 안 빠져요. 입체 그림은 받침판 앞에 놓일 자리에 그린 모습이에요.",
        "피트먼과 홈 크랭크를 겹친 채로 들고, 홈 크랭크 끝이 위를 보게 돌려요. 홈 크랭크의 큰 구멍은 왼쪽 굴대 통에, 피트먼의 가운데 구멍은 둘째 크랭크 핀에 함께 끼워요. "
        f"빗장(문빗장처럼 가로질러 막는 막대)을 좁은 쪽부터 굴대 통 끝의 홈에 왼쪽에서 밀어 넣어요. 넓은 머리가 통에 닿으면 멈춰요. {SK_BAR} mm 꼬치를 빗장 구멍에 넣고 통 끝과 나란해질 때까지 밀어요. 이제 홈 크랭크가 안 빠져요.",
        "흔들이 막대의 통을 오른쪽 위 굴대 통에 끼워요. 이때 아래 끝의 핀이 피트먼 오른쪽 구멍에 들어가게 해요. "
        f"남은 빗장도 좁은 쪽부터 왼쪽에서 밀어 넣고, {SK_BAR} mm 꼬치를 똑같이 끝까지 밀어요. 이제 피트먼도 둘째 크랭크도 앞으로 안 빠져요.",
        f"{SK_HAN} mm 꼬치를 둘째 크랭크 핀의 구멍에 끝까지 밀어 넣어요. 이 꼬치가 손잡이예요.",
        f"손잡이를 피트먼 가까이에서 두 손가락으로 쥐고 천천히 돌려요. 꼬치 끝만 밀면 둘째 크랭크가 기울어 조금 뻑뻑해져요. 어느 쪽으로 돌려도 돼요. 구멍마다 틈이 있어서 손잡이는 {LASH_H:.0f}도쯤 헛돌고 나서 홈 크랭크를 움직여요. "
        "피트먼 왼쪽 끝이 그리는 길쭉한 길을 눈으로 따라가 봐요. 도는 동안 막대와 받침판 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["손잡이를 똑같은 빠르기로 돌려 보세요. 홈 크랭크는 어디에서 가장 빨리 도나요? 그때 핀은 축에서 가까운가요, 먼가요?",
         "손잡이를 놓고 흔들이 막대를 좌우로 밀어 돌려 보세요. 어느 자리에서 안 돌아가나요? 그때 둘째 크랭크와 피트먼은 어떤 모양으로 놓여 있나요?"],
    simplify=[
        f"길이의 비율과 세 축의 자리는 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 크기만 이 사이트의 다른 번호보다 {SC / 50:.2f}배로 키웠어요. 손잡이 구멍은 핀 한가운데보다 {HAN_E:.0f} mm 바깥에 있어요. 손잡이가 축에서 {RH:.0f} mm 떨어져 돌리기 쉬워요.",
        "책의 기계는 오른쪽 막대가 왔다 갔다 하며 힘을 줘요. 여기서는 둘째 크랭크의 핀 속에 꼬치를 꽂아 손잡이로 돌려요. 막대를 밀어 돌리면 막대가 되돌아서는 두 자리에서 멈춰 서기 때문이에요. 책의 기계는 무거운 바퀴처럼 계속 돌려는 힘으로 그 자리를 넘어가요.",
        "책의 그림에는 오른쪽 막대의 위쪽이 잘려 있어요. 3D 설계가 위쪽에 축을 더해 흔들이 막대로 만들었고, 여기서도 그대로 따랐어요.",
        "홈의 바깥쪽 끝을 조금 늘이고 둥근 구멍을 뚫었어요. 핀 머리를 넣는 문이에요. 돌아가는 동안 핀은 여기까지 가지 않아요.",
        f"구멍마다 틈이 조금씩 있어요. 틈이 모여서 손잡이를 꽉 잡아도 홈 크랭크는 많게는 {LASH_C1:.0f}도쯤 놀아요. 도는 순서와 타원의 모양은 그대로예요.",
        "피트먼의 두 끝을 큰 원판으로 만들고 받침판도 넓게 만들었어요. 손가락이 세게 끼는 틈을 없애려고 그랬어요. 왼쪽 원판의 작은 구멍 넷으로 뒤에서 움직이는 홈 크랭크를 들여다봐요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "굴대와 핀에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. "
         "움직임은 모두 막대와 핀이 직접 전해요. 무게에 맡기는 곳은 없어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for a in range(0, 360, 5) for m in movers(kin(a * DEG)).values()] + [base_asm().bounding_box()]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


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


@lru_cache(None)
def solid_kin_error():
    """실제 부품 입체를 핀 높이에서 잘라, 핀과 구멍 벽 사이의 틈이 설계한 틈과 어긋나는 최댓값(mm): 핀 셋(둘째 크랭크, 흔들이 막대, 홈 속)과 굴대 셋. 12자세"""
    worst = 0.0
    st = statics()["받침판"]
    for a in range(0, 360, 30):
        t = kin(a * DEG)
        d = movers(t)
        for pin, hole, z, c, r in ((d["둘째 크랭크"], d["피트먼"], Z2, t["P2"], PIN2), (d["흔들이 막대"], d["피트먼"], Z3, t["P3"], PIN3), (d["피트먼"], d["홈 크랭크"], ZN, t["P1"], PIN1),
                                   (st, d["둘째 크랭크"], 10.0, S, SHAFT_B), (st, d["둘째 크랭크"], 21.0, S, SHAFT_S), (st, d["홈 크랭크"], ZN, O, TUBE_O), (st, d["흔들이 막대"], 25.0, H, TUBE_R)):
            p, h = K.D.man_slice(pin, z).intersection(circ(r + 0.1, c)), K.D.man_slice(hole, z)
            full = Polygon(max(getattr(p, "geoms", [p]), key=lambda q: q.area).exterior).area      # 핀 속 꼬치 구멍은 메워서 셈
            worst = max(worst, abs(p.distance(h) - CLR), abs(full / (math.pi * r * r) - 1.0))
    return worst


JOBS = tuple(f"hold_links({g}, 3)" for g in range(3)) + tuple(f"pinch(grow={g})" for g in (0.0, 0.3, -0.3)) + ("locks()", "bore_first()", "nominal_overlaps()", "play_hits()", "play_solid()", "finger_scan()", "anchor_pull()", "stress_rows()")


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n171 처럼). 「안 빠짐」은 자세를 셋으로 나눠 보고 가장 나쁜 값을 모음"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    procs = [subprocess.Popen([sys.executable, os.path.abspath(__file__), "--job", j], stdout=subprocess.PIPE, env=env) for j in JOBS]
    raw = [q.communicate()[0] for q in procs]
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    out = {j: pickle.loads(b) for j, b in zip(JOBS, raw)}
    h = [out[j] for j in JOBS[:3]]
    out["hold_links()"] = ({k: (max(q[0][k][0] for q in h), min(q[0][k][1] for q in h)) for k in h[0][0]}, min(q[1] for q in h), h[0][2], max(q[3] for q in h))
    return out


def check():
    rows = []
    job = run_jobs()
    ks = _KS
    lo_x, hi_x, lo_y, hi_y = extent()
    ok = all(K.name_of(*K.hole(n)) == n for n in H_ANCH) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 안", ok,
                      f"받침판 꼬치 {'·'.join(H_ANCH)}. 주축은 {H_O} 구멍 자리, 둘째 크랭크 축 ({S[0]:.1f}, {S[1]:.1f}), 위 축 ({H[0]:.1f}, {H[1]:.1f})은 받침판에 한 몸(모델 비율 그대로, 배율 {SC / 50:.2f}). "
                      f"한 바퀴 동안 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})"))
    err = solid_kin_error()
    ok = abs(ks["s"][0] / SC - 0.33) < 0.005 and abs(ks["s"][1] / SC - 0.59) < 0.005 and abs(ks["turn"] - 360.0) < 1e-6 and ks["dal"][0] > 0 and ks["turns"] == 2
    rows.append(K.row("원본과 같은 움직임(설계표 값): 홈 크랭크가 한 바퀴에 꼭 한 바퀴, 핀은 타원, 흔들이 막대는 한 번 갔다 옴", ok and err < 0.03,
                      f"홈 속 핀이 주축에서 떨어진 거리 {ks['s'][0]:.2f}~{ks['s'][1]:.2f} mm, 배율로 나누면 {ks['s'][0] / SC:.3f}~{ks['s'][1] / SC:.3f}(설계표 0.33~0.59). 둘째 크랭크 한 바퀴에 홈 크랭크 {ks['turn']:.3f}도, 빠르기 비 {ks['dal'][0]:.2f}~{ks['dal'][1]:.2f}배(거꾸로 도는 곳 없음). "
                      f"핀 궤도 폭 {ks['wide']:.1f}·높이 {ks['tall']:.1f} mm, 흔들이 막대 {ks['ps']:.1f}도, 되돌아서는 곳 {ks['turns']}. 실제 부품 입체를 핀 높이에서 잘라 핀·굴대의 틈 일곱 곳을 잰 어긋남 최대 {err:.3f} mm(12자세)"))
    v1, w1, n1 = job["nominal_overlaps()"]
    rows.append(K.row("실제 입체끼리 겹침 0(한 바퀴)", v1 <= TOL_V, f"{n1}자세(5도마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {('(' + w1 + ')') if v1 > 1e-6 else ''}"))
    dl = deltas()
    hv, hw, hs = job["play_hits()"]
    rows.append(K.row("놀음: 두 부품이 저마다 가장 나쁜 쪽으로 움직이고 기울어도 이웃과 맞닿지 않음", hv <= TOL_V,
                      "움직일 수 있는 거리(옆·앞·뒤 mm): " + ", ".join(f"{k} {v[0]:.1f}·{v[1]:.1f}·{v[2]:.1f}" for k, v in dl.items() if max(v) > 0.15) + f". 두 부품 몫을 더해 입체를 옆 여덟 방향·앞뒤로 옮긴 겹침 최대 {hv:.4f} {hw}. 6 mm 안에 드는 쌍: "
                      + ", ".join(f"{a}~{b}" for a, b in hs)))
    tg = tilt_gaps()
    rows.append(K.row("실제 입체를 기울여도 이웃에 안 닿음(여덟 방향, 20도마다)", all(g >= 0.3 for _, g, *_ in tg),
                      "; ".join(f"{nm} {th:.2f}도 기울 때 {w} {g:.2f} mm(크랭크 {a}도)" for nm, g, w, a, th in tg)))
    pv, pw, pb, pm = job["play_solid()"]
    pd = max(abs(m - 0.95 * c) for _, m, c in pm)
    rows.append(K.row("헛도는 양을 입체로 재고 학생 글에 적음", f"{LASH_H:.0f}도" in GUIDE["steps"][7] and f"{LASH_C1:.0f}도" in GUIDE["simplify"][4] and pv <= TOL_V and pb > TOL_V and pd < 0.5,
                      f"핀·굴대·홈 여섯 곳의 틈(한쪽 {CLR:g} mm)을 모두 나쁜 쪽으로 옮긴 자세: 손잡이를 붙잡으면 홈 크랭크가 {min(b for _, b, _ in _BL):.1f}~{LASH_C1:.1f}도 놀고, 홈 크랭크를 붙잡으면 손잡이가 {min(c for _, _, c in _BL):.1f}~{LASH_H:.1f}도 헛돎. "
                      f"틈의 0.95배를 쓴 실제 입체에서 홈 크랭크를 닿을 때까지 돌려 잰 각 {min(m for _, m, _ in pm):.1f}~{max(m for _, m, _ in pm):.1f}도(셈의 0.95배와 어긋남 {pd:.2f}도), 그때 겹침 {pv:.4f} {pw}. 1.3배에서는 여섯 마디가 모두 {pb:.2f} 세제곱 mm 넘게 파고듦"))
    hb, (hl, harea, hpin, hfar), bf = hold_bars(), job["hold_links()"], job["bore_first()"]
    rows.append(K.row("앞으로 안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 움직여 봄)", all(f <= TOL_V and min(a, b, c) > 0.3 for f, a, b, c in hb) and all(z < 3.0 and v > 0.3 for z, v in hl.values()) and harea > 5.0 and hpin > 1.0 and hfar + 2.0 < KEY_S - (KEY_R - HEAD1),
                      "; ".join(f"{nm}: 앞으로 {FWD:.2f} mm 만 놀고(그때 겹침 {f:.4f}) 더 가면 빗장에 {a:.1f}, 빗장은 통의 비탈 홈에 {b:.1f}, 옆으로 가면 빗장 꼬치에 {c:.1f} 세제곱 mm 넘게 걸림" for nm, (f, a, b, c) in zip(("홈 크랭크", "흔들이 막대"), hb))
                      + ". 손으로 당길 때(10도마다) 늦어도 여기서 닿고, 1 mm 더 가면 걸리는 부피: " + ", ".join(f"{k} {z:.2f} mm·{v:.2f}" for k, (z, v) in hl.items())
                      + f". 핀 머리가 홈 크랭크 뒷면을 덮는 넓이는 틈을 다 써도 늘 {harea:.1f} 제곱 mm 이상. 핀은 틈을 다 써도 주축에서 {hfar:.1f} mm 까지만 가고, 머리가 둥근 구멍으로 빠지려면 {KEY_S - (KEY_R - HEAD1):.1f} mm 까지 가야 함. 흔들이 막대가 놀음만큼 앞으로 들려도 핀이 {hpin:.1f} mm 물려 있음. 빗장 꼬치를 앞으로 당기는 부품은 없고, 통 끝과 나란해 손에도 안 잡힘"))
    rows.append(K.row("부품 끝을 당겨 젖힐 때 빗장이 아니라 굴대 통이 받음(입체를 여덟 방향으로 기울여 봄)", all(f <= TOL_V and v > TOL_V for f, v in bf.values()),
                      "; ".join(f"{nm}: 구멍이 통에 닿기 직전까지 기울여도 빗장·받침에 안 닿는 자리가 있음(겹침 {f:.4f}), 1.15배로 기울이면 앞뒤 어디서나 통에 {v:.2f} 세제곱 mm 넘게 걸림" for nm, (f, v) in bf.items())))
    lk, ltip, l77 = job["locks()"]
    rows.append(K.row(f"어느 자리에서도 안 끼임: 손잡이의 피트먼 가까이나 꼬치 끝을 한 손가락으로 옆으로만 밀 때 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상", min(*lk.values(), ltip) >= LOCK_NEED and not l77 and "피트먼 가까이" in GUIDE["steps"][7],
                      "모든 접촉에 같은 마찰, 짐은 홈 크랭크·흔들이 막대·피트먼 왼끝 어디에 걸려도, 두 방향: " + ", ".join(f"{k} {v:.3f}" for k, v in lk.items())
                      + f". {LOCK_NEED:g} 에서 1도마다 잠긴 자리 {len(l77)}곳. 꼬치 끝만 밀 때는 {ltip:.3f}. 학생 글에는 더 쉬운 피트먼 가까이를 두 손가락으로 쥐라고 적음"))
    e0 = 0.0
    fk = tuple(range(0, 360, 5))
    for nm, (bd, p, v, z) in points(fk).items():             # 마찰 0: 손이 한 일 = 짐이 받은 일
        r = solve(fk, 0.0, 1, [(bd, p, -v, z)], hand(fk, 1))
        w = frame(fk)["w"]
        sp = {"al": np.abs(w["al"]) * GRIP, "ps": np.abs(w["ps"]) * LR, "be": _nrm(frame(fk)["v1"])}[bd]
        e0 = max(e0, float(np.abs(r["X"] * RH - sp).max()))
    e1 = 0.0
    for nm, (bd, p, v, z) in out_loads(fk).items():          # 마찰 0.5: 손이 한 일 = 짐이 받은 일 + 마찰이 먹은 일
        for dr in (1, -1):
            r = solve(fk, 0.5, dr, [(bd, p, -dr * v, z)], hand(fk, dr))
            w, f = r["w"], frame(fk)
            sp = {"al": np.abs(w["al"]) * _nrm(p - np.array(O)), "ps": np.abs(w["ps"]) * LR, "be": _nrm(f["v1"])}[bd]
            ts, t2, t3, th, to = r["tq"]
            lost = np.abs(ts * w["phi"]) + np.abs(t2 * (w["phi"] - w["be"])) + np.abs(t3 * (w["be"] - w["ps"])) + np.abs(th * w["ps"]) + np.abs(to * w["al"])
            lost = lost + np.abs((r["fc"] * np.stack([np.cos(f["al"]), np.sin(f["al"])], -1)).sum(-1) * r["slip"])
            e1 = max(e1, float(np.abs(r["X"] * RH - sp - lost).max()))
    top = lambda mu, ld: max(float(np.where(np.isfinite(x), x, 1e9).max()) for dr in (1, -1) for bd, p, v, z in ld.values() for x in [solve(KEY1, mu, dr, [(bd, p, -dr * v, z)], hand(KEY1, dr))["X"]])   # noqa: E731
    need = {mu: top(mu, out_loads(KEY1)) for mu in (0.2, 0.3, 0.5)}
    far = {q: top(0.5, crank_load(KEY1, q)) for q in (M_RC * SC, GRIP)}
    rows.append(K.row("손 10 뉴턴으로 넉넉히 돌아감", HAND / need[0.5] >= 1.5 and e0 < 1e-3 and e1 < 1e-2,
                      "n157 처럼 일을 받는 부품(홈 크랭크)이 밀리는 자리, 곧 홈 속 핀이 닿는 자리에 1 뉴턴 짐(움직이는 부품 무게보다 큼)을 걺. 흔들이 막대 끝과 피트먼 왼끝에도 따로 걸어 가장 나쁜 값. 드는 손 힘: " + ", ".join(f"마찰 {mu:g} 에서 {v:.2f}" for mu, v in need.items())
                      + f" 뉴턴. 더 센 짐(1 뉴턴을 주축에서 늘 먼 자리에 걸 때, 마찰 0.5): " + ", ".join(f"{q:.0f} mm 자리 {v:.1f} 뉴턴" for q, v in far.items()) + f"(홈 크랭크가 손잡이보다 {ks['dal'][1]:.2f}배까지 빨라 힘이 더 듦. 여기서는 1.5배 여유가 안 남음). 풀이가 일의 양과 어긋나는 값: 마찰 0 에서 {e0:.6f}, 0.5 에서 {e1:.6f} 뉴턴밀리미터"))
    ff = {(r, mu): fast(r, mu)[0] for r in (1.0, 2.0) for mu in (0.3, 0.5)}
    f77 = fast(2.0, LOCK_NEED)[0]
    rows.append(K.row("1초에 두 바퀴로 돌려도, 손가락 하나가 옆으로만 밀어도 돌아감(부품 무게와 빨라짐을 모두 걸고, 여유는 마찰 0.5 에서 5배·0.77 에서 1.1배 이상)", HAND / ff[(2.0, 0.5)] >= 5.0 and HAND / f77 >= 1.1,
                      ", ".join(f"1초 {r:g}바퀴·마찰 {mu:g} 에서 손 {v:.2f}" for (r, mu), v in ff.items()) + f", 1초 2바퀴·마찰 {LOCK_NEED:g} 에서 {f77:.2f} 뉴턴. 무게에 맡겨 내려가는 부품은 없음(원본도 막대로 이어져 같음)"))
    st, (pk, pa) = job["stress_rows()"], peaks()
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(a <= b for _, a, b in st),
                      f"경우: 손잡이를 10 뉴턴으로 돌리는데 다른 부품을 {HOLD:g} 뉴턴까지 붙잡음 / 다른 부품을 10 뉴턴으로 여덟 방향으로 미는데 손잡이를 {HOLD:g} 뉴턴까지 붙잡음 / 부품 끝을 앞으로 10 뉴턴 당김. 되돌아서는 두 자리 둘레는 0.1도마다. "
                      + "마디 힘 최대: " + ", ".join(f"{nm} {pk[k]:.0f}" for nm, k in (("둘째 크랭크 핀", "F2"), ("흔들이 핀", "F3"), ("홈", "fc"), ("둘째 크랭크 굴대", "FS"), ("위 축", "FH"), ("주축", "FO"))) + " 뉴턴. "
                      + "; ".join(f"{nm} {a:.1f}(한계 {b:.1f})" for nm, a, b in st)))
    ap_ = job["anchor_pull()"]
    rows.append(K.row(f"받침판 꼬치({'·'.join(H_ANCH)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
                      "받침판 둘레의 변마다 들리려 할 때 가장 많이 받는 꼬치: " + ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + f". 손 10 뉴턴은 비스듬한 쪽까지 26방향·12자세, 손잡이 높이 {Z_HAND:.1f} mm"))
    fd, fw, ftip = job["finger_scan()"]
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", RH >= 18 and PIN_TOP - HB0 >= 8 and ftip <= TIP and fd >= FING_NEED,
                      f"축에서 {RH:.1f}, 물림 {PIN_TOP - HB0:.1f}, 꼬치 끝 {ftip:.1f}, 한 바퀴(5도마다) 가장 가까운 것 {fw} {fd:.1f} mm"))
    pns = {g: job[f"pinch(grow={g})"] for g in (0.0, 0.3, -0.3)}
    tell = lambda pn: "; ".join(f"{a}~{b} {v['F']:.1f}(크랭크 {v['at'][0] / 2:g}도, 자리 {v['pt'][0]:g}, {v['pt'][1]:g}, 벌어진 각 {v['ang']:.0f}도)" for (a, b), v in sorted(pn.items(), key=lambda q: -q[1]["F"])) or "닫히는 쌍 없음"   # noqa: E731
    rows.append(K.row(f"손가락 끼임(공통 셈법): 지름 16 손가락이 들어갔다가 12 mm 까지 눌릴 때의 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 0.3 mm 크거나 작게 나와도", all(v["F"] < PINCH_LIM for pn, _, _ in pns.values() for v in pn.values()),
                      "한 바퀴 720자세, 두 방향, 모든 부품·받침판·꼬치·바닥판 윤곽의 1 mm 마다(닫히는 경계와 가장 센 자리는 0.1 mm 마다). " + " / ".join(
                          {0.0: "제 크기", 0.3: "0.3 mm 크게", -0.3: "0.3 mm 작게"}[g] + f": {tell(pn)}. 다른 부품이 먼저 덮어서 뺀 자리 {n_}곳" + (f"(12 를 지날 때 가장 큰 값 {v_:.1f}, {w_})" if n_ else "") for g, (pn, n_, (v_, w_)) in pns.items())))
    ap = assembly_path()
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90)))
    ok = HB0 + SK_HAN <= TIP and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and len([k for k in all_solids(kin(0.0)) if "꼬치" in k]) == sum(q["count"] for q in SKEWERS)
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 수가 표와 같음", ok,
                      f"{CUT_TXT}; 받침판 꼬치 앞 끝 {SK_BACK + SK_AN:.0f}(받침판 앞으로 {SK_BACK + SK_AN - Z_BASE:.0f}), 빗장 꼬치 앞 끝은 통 끝과 나란, 통 속에 {SK_BAR - HEAD_UP:.1f} mm 물림. 멈춤 고리 없음"))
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
    cut_ = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    used = [int(x) for t_ in GUIDE["steps"][1:] for x in re.findall(r"(\d+) mm 꼬치", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and f"{SK_AN} mm 꼬치 {len(H_ANCH)}개" in GUIDE["steps"][1] and cut_ == sorted({L: sum(q["count"] for q in SKEWERS if q["len"] == L) for L in {q["len"] for q in SKEWERS}}.items()) \
        and sorted(used) == sorted([SK_AN, SK_BAR, SK_BAR, SK_HAN]) and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][1] for h in H_ANCH)
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut_} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    """앞에서 본 모양"""
    return K.D.man_project(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


SKC, BARC = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#64748b")
COL = {"받침판": ("#fde3c4", "#b45309"), "홈 크랭크": ("#fbbf24", "#92400e"), "둘째 크랭크": ("#86efac", "#166534"), "피트먼": ("#93c5fd", "#1e40af"), "흔들이 막대": ("#fca5a5", "#991b1b"), "주축 빗장": BARC, "위 축 빗장": BARC}


def horn_fronts(c, tr=TUBE_R):
    """앞에서 본 굴대 통 끝의 두 뿔(빗장 옆을 앞에서 덮음)"""
    y = SLOT_HW - (HEAD_UP - SLOT1) / math.tan(CONE * DEG)
    return [circ(tr, c).intersection(box(c[0] - 20, c[1] + a, c[0] + 20, c[1] + b)) for a, b in ((y, 20.0), (-20.0, -y))]


def _paint(f, d, proj, op=0.95):
    for k in ("받침판", *PEG_NAMES.values(), "둘째 크랭크", "홈 크랭크", "주축 빗장", "주축 꼬치", "피트먼", "흔들이 막대", "위 축 빗장", "위 축 꼬치", "손잡이 꼬치"):
        f.path(proj(d[k]), *COL.get(k, SKC), 0.9, op)
        if k.endswith("빗장") and proj is front_proj:
            for g in (horn_fronts(O, TUBE_O) if k == "주축 빗장" else horn_fronts(H)):
                f.path(g, "#fdba74", "#b45309", 0.9, op)


def draw_assembly():
    f = K.Fig(1200, 790)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 점선 = 핀이 지나가는 길(빨강은 홈 속 핀의 타원, 파랑은 둘째 크랭크 핀의 동그라미)", "s", "start", px=True)
    f.at(400, 690, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = kin(45 * DEG)
    d = all_solids(t)
    _paint(f, d, front_proj, 0.95)
    for nm, col in (("P1", "#dc2626"), ("P2", "#1d4ed8")):
        f.path(Polygon([s[nm] for s in sweep()]), "none", col, 1.4, 1.0, dash="4 3")
    for h in H_ANCH:
        f.skewer_end(*K.hole(h), h, dy=-6.5)
    P1, P2, P3 = t["P1"], t["P2"], t["P3"]
    for (px_, py_), tx, ty, s_ in ((P1, -40, 136, "홈 속 핀(피트먼 왼쪽 끝)"), ((O[0] - 4, O[1] - 11.5), -84, 36, "홈 크랭크"), ((O[0] - 9.5, O[1]), -84, 50, "빗장(주축)"), ((-78.5, 80), -88, 104, "타원"), (han(t), 30, 122, "손잡이 꼬치"),
                                   ((55, (P2[1] + P3[1]) / 2 + 1), 36, 106, "피트먼(긴 연결 막대)"), ((S[0] - 6, S[1] - 6), 42, 50, "둘째 크랭크"), (((H[0] + P3[0]) / 2, 118), 80, 128, "흔들이 막대"), ((-68, 160), -80, 160, "받침판"), ((H[0] - 8, H[1]), 74, 140, "빗장과 꼬치(위 축)")):
        f.label(px_, py_, tx, ty, s_, "end" if tx < -70 or tx > 70 else "start")
    f.arc_arrow(S[0], S[1], R2 + 14, 285, 350)
    f.text(S[0] + 33, S[1] - 16, "돌려요", "s", "start")
    f.text(800, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(860, 690, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, side_proj, 0.8)
    for px_, py_, tx, ty, s_ in ((50, P2[1], 62, 108, "손잡이"), (28, 82, 62, 66, "피트먼"), (34, 125, 62, 128, "흔들이 막대"), (14, 69, 62, 50, "홈 크랭크"), (3, 35, 62, 32, "받침판"), (38, H[1], 62, 156, "빗장")):
        f.label(px_, py_, tx, ty, s_, "start")
    K.notes(f, 730, [f"● 손잡이를 한 바퀴 돌리면 홈 크랭크도 한 바퀴 돌고, 홈 속 핀은 폭 {_KS['wide']:.0f} mm, 높이 {_KS['tall']:.0f} mm 타원을 그려요. 흔들이 막대는 {_KS['ps']:.0f}도 갔다 와요.",
                     "● 뒤에서 앞으로: 받침판, 홈 크랭크와 둘째 크랭크, 피트먼, 흔들이 막대, 손잡이. 멈춤 고리 없이 빗장과 핀 머리가 부품을 붙잡아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    """GLM 이 짠 부품 그림의 자리를 고쳐 씀"""
    g = K.Fig(1140, 640)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S_ = 2.0

    def put(m, cx, cy, title, lines=()):
        b = m.bounding_box(); hw, hh = (b[3]-b[0])/2, (b[4]-b[1])/2
        g.at(cx, cy, S_)
        g.text(cx, cy - hh*S_ - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2]+3.3, b[5]-0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh-4, hw, -hh-4, f"{2*hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh*S_ + 42 + 15*i, tx, "s", "middle", px=True)

    put(base_make(), 234, 270, "받침판", (
        f"굴대 통 둘 지름 {2*TUBE_R:g}, 가는 굴대 지름 {2*SHAFT_B:g}(끝 쪽 {2*SHAFT_S:g})",
        f"왼쪽과 가운데 굴대 사이 {S[0]-O[0]:.1f}, 꼬치 구멍 다섯"))
    put(pit_make(), 640, 140, "피트먼", (
        f"왼끝 핀에서 구멍까지 {L12:.1f}, 구멍 사이 {L23:.1f}",
        f"왼끝 원판 지름 {2*EYE1:g}, 오른끝 원판 지름 {2*END3:g}, 핀 지름 {2*PIN1:g}, 핀 머리 지름 {2*HEAD1:g}"))
    put(crank1_make(), 990, 140, "홈 크랭크",
        (f"홈 폭 {2*S_HW:.1f}, 끝의 둥근 구멍 지름 {2*KEY_R:.1f}",))
    put(crank2_make(), 990, 330, "둘째 크랭크",
        (f"축에서 핀까지 {R2:.1f}, 핀 지름 {2*PIN2:g}", f"손잡이 구멍은 축에서 {RH:.1f}"))
    put(rock_make(), 590, 330, "흔들이 막대",
        (f"구멍에서 핀까지 {LR:.1f}, 핀 지름 {2*PIN3:g}",))
    put(bar_make(), 590, 500, "빗장(2개)",
        (f"길이 {CAP_R + TUBE_R:.1f}, 폭 {2*CAP_HW:.1f}(머리는 더 넓음), 두께 {CAP_T:g}",))
    K.notes(g, 595, [
        f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
        "뽑을 부품: " + ", ".join(
            f"{p['label'].split('(')[0]} {p['count']}개" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    t = kin(PHI_ASM)
    d = {k: front_proj(m) for k, m in all_solids(t).items()}
    pegs, T = list(H_ANCH), GUIDE["steps"]
    pin2 = circ(PIN2, t["P2"])
    o2 = [d["받침판"], circ(TUBE_O, O), circ(TUBE_R, H), circ(SHAFT_S, S)]
    o3 = o2 + [d["둘째 크랭크"], pin2]
    o5 = o3 + [d["홈 크랭크"], d["주축 빗장"]] + horn_fronts(O, TUBE_O) + [d["피트먼"]]
    o6 = o5 + [d["흔들이 막대"], d["위 축 빗장"]] + horn_fronts(H)
    o7 = o6 + [d["손잡이 꼬치"]]
    desk = lambda m, x, y: affinity.translate(front_proj(m), x, y)   # noqa: E731
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=o2, sk=pegs),
        dict(cap=T[2], new=[d["둘째 크랭크"], pin2], old=o2, sk_old=pegs),
        dict(cap=T[3], new=[desk(crank1_local(), -80.0, 95.0), desk(desk_pose()(28.0), -80.0, 95.0)], text=[(0, 135, "책상에서")], arrows=[(-22.0, 118.0, -48.0, 118.0)]),
        dict(cap=T[4], new=[d["홈 크랭크"], d["주축 빗장"]] + horn_fronts(O, TUBE_O) + [d["피트먼"]], old=o3, sk_old=pegs, arrows=[(O[0] - 38, O[1], O[0] - 16, O[1])],
             stack=[("받침", BOSS_O, "old"), ("홈 크랭크", C1 - CB0, "new"), ("빗장", CAP_T, "new"), ("통 끝", HEAD_UP - CAP_T, "old")], stack_title="왼쪽 굴대 통 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[5], new=[d["흔들이 막대"], d["위 축 빗장"]] + horn_fronts(H), old=o5, sk_old=pegs, arrows=[(H[0] - 38, H[1], H[0] - 16, H[1])]),
        dict(cap=T[6], new=[d["손잡이 꼬치"]], old=o6, sk_old=pegs,
             stack=[("핀 속", PIN_TOP - HB0, "old"), ("손잡이", HB0 + SK_HAN - PIN_TOP, "gap")], stack_title="손잡이 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[7], old=o7, sk_old=pegs, spin=[(S[0], S[1], R2 + 13, 20, 110), (O[0], O[1], 60, 120, 190)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.",
                              "4단계는 판 위에 그렸지만 책상에서 해요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    mv, st = movers(kin(PHI_ASM)), statics()
    pr = lambda f_, m: dict(kind="print", file=f"168-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda L, at, m: dict(kind="skewer", len=L, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [sk(SK_AN, h, st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=T[2], add=[pr("drive", mv["둘째 크랭크"])]),
        dict(text=T[3], add=[pr("crank", mv["홈 크랭크"]), pr("pitman", mv["피트먼"])]),
        dict(text=T[4], add=[pr("bar", st["주축 빗장"]), sk(SK_BAR, "왼쪽 굴대 통", st["주축 꼬치"])]),
        dict(text=T[5], add=[pr("rocker", mv["흔들이 막대"]), pr("bar", st["위 축 빗장"]), sk(SK_BAR, "오른쪽 위 굴대 통", st["위 축 꼬치"])]),
        dict(text=T[6], add=[sk(SK_HAN, "손잡이", mv["손잡이 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
