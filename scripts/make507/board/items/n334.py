# 334 랙과 부채꼴 톱니 평행 운동 — 출력만으로 만들기
# 빔 끝의 부채꼴 톱니(빔 중심 F 를 중심으로 한 원호)가 곧은 랙(피스톤 막대)과 맞물려, 빔이 흔들려도 랙은 곧게만 오르내린다. 랙 뒤는 롤러 A 가 받친다.
# 원본(src/mm507/models/m334.ts, kit/k334.ts, docs/mm507-sheets/334.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 빔 각 phi 는 도, 반시계가 +(손잡이 쪽이 올라가고 랙이 내려감).
# 앞뒤(z): 뒤 고리 0~2 · 빔과 랙 2.3~10.3 · 앞 고리 10.5~12.5 · 롤러 앞 테 10.6~12.6(그 앞 고리 12.8~14.8) · 손잡이 끝 37.3.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 334
NAME = "랙과 부채꼴 톱니 평행 운동"
MODEL = "m334"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_F, H_A = "O10", "E10"                               # 빔 중심 F, 롤러 A
H_G = ("F4", "H4")                                    # 랙 아래 토막을 양옆에서 잡는 안내 꼬치
H_S = ("T12", "T8")                                   # 빔이 더 못 가게 막는 멈춤 꼬치(위, 아래)
F, A = K.hole(H_F), K.hole(H_A)
G = [K.hole(h) for h in H_G]
S_ = [K.hole(h) for h in H_S]

# ═════════════════ 톱니 ═════════════════
MOD, Z_FULL = 3.0, 50                                 # 모듈 3, 온 바퀴라면 이 50(부채꼴은 그중 6)
RS = MOD * Z_FULL / 2                                 # 피치 반지름 75 = 원본 1.50
PIT = math.pi * MOD
BL = 0.25                                             # 부채꼴과 랙 저마다 이 두께에서 뺀 틈
TA = math.tan(20 * DEG)
R_TIP, R_ROOT = RS + MOD, RS - 1.25 * MOD
HALF_SPAN = 21.6                                      # 부채꼴의 반 각(이 6)
R_IN = 60.0                                           # 부채꼴 테의 안쪽
RX = F[0] - RS                                        # 랙의 피치선 x
MY = F[1]                                             # 맞물림 점 높이

# ═════════════════ 빔 ═════════════════
PHI_MAX = 13.0                                        # 멈춤 꼬치에 닿는 각(원본은 12도까지 흔듦)
HR = 50.0                                             # 손잡이 꼬치의 반지름(크면 손잡이 힘이 톱니 틈에서 손가락을 더 세게 누름)
ARM_END = 57.0                                        # 팔의 끝(멈춤 꼬치에 곧은 옆면이 닿게 손잡이보다 더 나감)
STOP_X = S_[0][0] - F[0]                              # 50(가까우면 멈춤 꼬치에 큰 힘이 걸림)
STOP_DY = S_[0][1] - F[1]                             # 20
AW = 2 * (STOP_DY * math.cos(PHI_MAX * DEG) - STOP_X * math.sin(PHI_MAX * DEG) - K.SKEWER_D / 2)   # 팔 폭: 13도에서 멈춤 꼬치에 닿음
HUB = 10.0

# ═════════════════ 롤러와 랙 ═════════════════
RR, RF = 11.0, 13.5                                   # 롤러의 굴림 면, 앞 테
RGAP = 0.25                                           # 롤러와 랙 뒷면 틈
XB = A[0] + RR + RGAP - RX                            # 랙 뒷면(피치선에서, 음수)
GGAP = 0.4                                            # 안내 꼬치와 랙 토막의 한쪽 틈
STEM0 = G[0][0] + K.SKEWER_D / 2 + GGAP - RX          # 랙 아래 토막의 왼쪽, 오른쪽(피치선에서)
STEM1 = G[1][0] - K.SKEWER_D / 2 - GGAP - RX
NJ = 3                                                # 랙 이 -3 부터 3 까지 7개
TH = 33.0                                             # 이가 있는 곳의 반 높이
Y_BOT = 28.0                                          # 빔이 수평일 때 랙 아래 끝 높이

# ═════════════════ 앞뒤 ═════════════════
Z0, Z1 = 2.3, 10.3                                    # 빔, 랙, 롤러 몸
ZF0, ZF1 = 10.6, 12.6                                 # 롤러 앞 테
ZR0 = 10.5                                            # 빔, 안내의 앞 고리
ZRA = 12.8                                            # 롤러 앞 고리
SK_F, SK_A, SK_G, SK_S, SK_H = 20, 25, 20, 15, 35
Z_HAND = Z0 + SK_H                                    # 손잡이 끝


# ═════════════════ 움직임 ═════════════════
def rack_dy(phi):
    """랙이 올라간 길이: 부채꼴 피치원이 랙 피치선에 굴러감"""
    return -RS * phi * DEG


def roll_deg(phi):
    """롤러가 돈 각(반시계 +): 랙 뒷면과 미끄러지지 않고 구름"""
    return rack_dy(phi) / RR / DEG


def handle_xy(phi):
    return (F[0] + HR * math.cos(phi * DEG), F[1] + HR * math.sin(phi * DEG))


# ═════════════════ 평면 윤곽 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def wedge(a0, a1, r=100.0):
    return Polygon([(0, 0)] + [(r * math.cos(a * DEG), r * math.sin(a * DEG)) for a in np.linspace(a0, a1, 24)])


@lru_cache(None)
def teeth_plan():
    """부채꼴 이(빔 중심 원점). 180도는 이골 가운데: 빔이 수평일 때 랙의 이 가운데가 들어옴"""
    g = K.gear(Z_FULL, MOD, deg=180.0 / Z_FULL, bl=BL)
    return g.difference(circ(R_ROOT - 0.6, n=256)).intersection(wedge(180 - HALF_SPAN, 180 + HALF_SPAN))


@lru_cache(None)
def beam_plan():
    """빔 + 부채꼴(빔 중심 원점, 수평일 때)"""
    ring_ = circ(R_ROOT, n=256).difference(circ(R_IN, n=256)).intersection(wedge(180 - HALF_SPAN, 180 + HALF_SPAN))
    struts = [K.stadium((0, 0), ((R_IN + 3) * math.cos(a * DEG), (R_IN + 3) * math.sin(a * DEG)), 8.0) for a in (161.5, 180.0, 198.5)]
    arm = unary_union([box(0, -AW / 2, ARM_END, AW / 2), circ(AW / 2, (ARM_END, 0))])
    g = unary_union([ring_, teeth_plan(), *struts, arm, circ(HUB)])
    g = g.difference(unary_union([K.turn_hole(), K.fit_hole(HR, 0)]))
    return max(getattr(g, "geoms", [g]), key=lambda p: p.area)


def rack_tooth(y):
    hw = lambda h: (PIT / 2 - BL) / 2 - h * TA                   # noqa: E731  h: 피치선에서 이끝 쪽
    r, t = -1.25 * MOD, MOD
    return Polygon([(r - 0.5, y - hw(r)), (r, y - hw(r)), (t, y - hw(t)), (t, y + hw(t)), (r, y + hw(r)), (r - 0.5, y + hw(r))])


@lru_cache(None)
def rack_plan():
    """랙(원점 = 빔이 수평일 때의 맞물림 점, 피치선 위)"""
    spine = box(XB, -TH, -1.25 * MOD, TH)
    stem = box(STEM0, Y_BOT - MY, STEM1, -TH + 0.01)
    return unary_union([spine, stem, *[rack_tooth(j * PIT) for j in range(-NJ, NJ + 1)]])


def roller_plan():
    """롤러를 앞에서 본 것(앞 테, 구르는 것이 보이게 파인 자리 하나)"""
    return circ(RF).difference(box(RR + 0.2, -1.5, RF + 1.0, 1.5)).difference(K.turn_hole())


# ═════════════════ 입체 ═════════════════
def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return X.cyl(r, z0, z1, c[0], c[1], n)


def ring(c, z, t=2.0):
    return K.prism(circ(K.RING_OD / 2, c).difference(circ(K.RING_D / 2, c)), z, z + t)


def sk(c, z0, z1):
    return K.prism(circ(K.SKEWER_D / 2, c, 16), z0, z1)


@lru_cache(None)
def beam_local():
    return K.prism(beam_plan(), 0, Z1 - Z0)


@lru_cache(None)
def rack_local():
    return K.prism(rack_plan(), 0, Z1 - Z0)


@lru_cache(None)
def roller_local():
    """z = 0 이 몸의 뒤(조립 z = Z0)"""
    body = circ(RR, n=160).difference(K.turn_hole())
    return K.layers([(body, 0, ZF0 - Z0), (roller_plan(), ZF0 - Z0, ZF1 - Z0)])


def roller_print():
    return roller_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, ZF1 - Z0))


def beam_print():
    b = beam_local().bounding_box()
    return beam_local().translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0.0))


def rack_print():
    """긴 쪽이 출력판 가로가 되게 눕혀 돌림"""
    m = rack_local().rotate((0.0, 0.0, 90.0))
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0.0))


def sk_len(c, n):
    return sk(c, -K.BOARD_T, -K.BOARD_T + n)


@lru_cache(None)
def statics():
    d = {"축 꼬치": sk_len(F, SK_F), "축 뒤 고리": ring(F, 0.0), "축 앞 고리": ring(F, ZR0),
         "롤러 꼬치": sk_len(A, SK_A), "롤러 뒤 고리": ring(A, 0.0), "롤러 앞 고리": ring(A, ZRA)}
    for h, c in zip(H_G, G):
        d[f"안내 꼬치 {h}"] = sk_len(c, SK_G)
        d[f"안내 뒤 고리 {h}"] = ring(c, 0.0)
        d[f"안내 앞 고리 {h}"] = ring(c, ZR0)
    for h, c in zip(H_S, S_):
        d[f"멈춤 꼬치 {h}"] = sk_len(c, SK_S)
    return d


def movers(phi):
    return {"빔": beam_local().rotate((0, 0, phi)).translate((F[0], F[1], Z0)),
            "손잡이 꼬치": sk(handle_xy(phi), Z0, Z_HAND),
            "랙": rack_local().translate((RX, MY + rack_dy(phi), Z0)),
            "롤러": roller_local().rotate((0, 0, roll_deg(phi))).translate((A[0], A[1], Z0))}


POSES = tuple(float(a) for a in range(-int(PHI_MAX), int(PHI_MAX) + 1))


# ═════════════════ 부품, 꼬치 표 ═════════════════
PARTS = [
    dict(file="334-beam.stl", label="빔 + 부채꼴 톱니(한 몸)", count=1, make=beam_print, pose="납작하게 눕혀 뽑아요(서포트 없이)"),
    dict(file="334-rack.stl", label="곧은 랙(피스톤 막대)", count=1, make=rack_print, pose="납작하게 눕혀 뽑아요(서포트 없이)"),
    dict(file="334-roller.stl", label="롤러 A(앞 테가 있는 바퀴)", count=1, make=roller_print, pose="넓은 앞 테를 바닥에 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_F, count=1, use="빔 중심 F 축", at=[H_F]),
    dict(len=SK_G, count=2, use="랙 아래 토막 안내", at=list(H_G)),
    dict(len=SK_S, count=2, use="빔 멈춤", at=list(H_S)),
    dict(len=SK_A, count=1, use="롤러 A 축", at=[H_A]),
    dict(len=SK_H, count=1, use="손잡이(빔에 꽂음)", at=["빔"]),
]
RINGS = {2: 8, 4: 0}
BUY = []


def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{n} mm {c}개" for n, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
STROKE = 2 * RS * PHI_MAX * DEG

GUIDE = dict(
    principle="부채꼴 톱니의 이는 빔 중심 F를 중심으로 한 원 위에 있어요. 그래서 빔이 흔들려도 이가 랙에 닿는 곳은 옆으로 밀려나지 않고, "
              "랙(피스톤 막대)은 곧게만 오르내려요. 뒤의 롤러 A는 랙이 톱니에서 밀려나지 않게 받쳐 줘요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"{SK_F} mm 꼬치 1개를 {H_F}, {SK_A} mm 꼬치 1개를 {H_A} 구멍에 뒤판 뒷면과 나란하게 꽂아요. 두 꼬치에 2 mm 멈춤 고리를 1개씩 끼워 뒤판까지 밀어요.",
        f"{SK_G} mm 꼬치 2개를 {H_G[0]}, {H_G[1]} 구멍에 꽂고 2 mm 고리를 1개씩 뒤판까지 끼워요. 랙의 좁은 아래 토막을 두 꼬치 사이에 넣은 뒤 꼬치마다 2 mm 고리를 1개씩 앞에서 막아요.",
        f"{SK_S} mm 꼬치 2개를 {H_S[0]}, {H_S[1]} 구멍에 꽂아요. 빔이 너무 많이 돌지 않게 막는 꼬치예요.",
        f"롤러 A를 앞 테가 앞으로 오게 {H_A} 꼬치에 끼워 랙 뒷면에 대고, 2 mm 고리를 1개 끼워요.",
        f"{SK_H} mm 꼬치 1개를 빔의 손잡이 구멍에 앞에서 끝까지 꽂아요. 빔을 수평으로 잡고 랙 아래 끝을 2번 줄 구멍 높이쯤에 둔 채, 톱니를 맞물려 {H_F} 꼬치에 끼워요. 2 mm 고리를 1개 끼워요.",
        "손잡이를 잡고 천천히 위아래로 움직여요. 랙이 옆으로 흔들리지 않고 곧게 오르내리는지, 롤러가 함께 구르는지 살펴봐요.",
    ],
    ask=["빔의 손잡이는 원을 그리며 움직이는데 랙은 왜 곧게 움직일까요? 부채꼴 톱니의 이가 어떤 모양 위에 있는지 보고 생각해 봐요.",
         "롤러 A를 빼고 손잡이를 움직이면 랙은 어느 쪽으로 밀려날까요? 왜 그럴까요?"],
    simplify=[
        "김(증기)과 실린더는 넣지 않았어요. 진짜 기관에서는 김이 랙을 밀어 빔을 흔들지만 여기서는 거꾸로 빔의 손잡이를 움직여요.",
        "빔 아래의 활꼴 머리, 사슬, 펌프 막대는 뺐어요. 랙이 곧게 움직이는 원리와는 따로 도는 부분이에요.",
        f"부채꼴의 반지름은 모델과 같은 {RS:g} mm로 하고, 뽑아도 튼튼하게 이를 두 배로 키웠어요. 이의 수는 12개에서 6개가 됐어요.",
        f"빔 중심을 {H_F} 구멍에 맞춰 모델보다 높이를 올리고 왼쪽으로 옮겼어요. 빔 오른쪽은 손잡이가 달린 짧은 팔로 바꿨어요.",
        f"빔은 모델(12도)보다 조금 큰 {PHI_MAX:g}도까지 흔들 수 있고, 멈춤 꼬치 2개를 더했어요. 랙은 {STROKE:.0f} mm쯤 오르내려요.",
        "바닥 아래의 네모 안내 대신 꼬치 2개가 랙 아래 토막을 양옆에서 잡아요. 앞뒤는 멈춤 고리와 롤러의 앞 테가 잡아요.",
        f"롤러는 잘 보이고 앞 테가 랙을 덮게 모델(지름 13.5 mm)보다 큰 지름 {2 * RR:g} mm로 했어요. 바닥의 나무 들보와 빔 받침은 뒤판이 대신해요.",
    ],
    note="세 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 20퍼센트를 권해요. "
         "첫 층이 옆으로 퍼졌으면 톱니 둘레를 꼭 깎아요. 톱니가 뻑뻑하면 사포로 살살 다듬어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 손 힘 ═════════════════
RHO = 1.24e-6 * 1000                                    # g/mm3(속이 찬 것으로)
G_ACC = 9.81e-3


def rack_weight():
    return rack_local().volume() * RHO * G_ACC


def rack_contacts():
    """랙: 롤러, 아래 안내 꼬치 두 곳과 닿으며 곧게 올라감"""
    z = (Z0 + Z1) / 2
    pts = [((RX + XB, MY, z), (1.0, 0.0, 0.0), RGAP + 0.2),
           ((RX + STEM0, G[0][1], z), (1.0, 0.0, 0.0), GGAP), ((RX + STEM1, G[1][1], z), (-1.0, 0.0, 0.0), GGAP)]
    return X.Contacts(pts, ((0.0, -1.0, 0.0), (RX - 6.0, MY - 40.0, z)), slide=(0.0, 1.0, 0.0))


def tooth_push(slant=0.0):
    """부채꼴 이가 랙을 올려 미는 힘의 자리와 방향(압력각 20도: 랙을 롤러 쪽으로도 밈)"""
    a = (20.0 + slant) * DEG
    return (np.array((RX, MY, (Z0 + Z1) / 2)), np.array((-math.sin(a), math.cos(a), 0.0)))


def tooth_need(mu):
    """1 뉴턴 짐과 랙 무게를 올리는 이의 힘 N"""
    z = (Z0 + Z1) / 2
    load = [((0.0, -(1.0 + rack_weight()), 0.0), (RX - 6.0, MY - 40.0, z))]
    return rack_contacts().need(mu, {"이": tooth_push()}, load)["이"]


def beam_journal():
    r = K.TURN_D / 2
    return X.Journal((Z0, Z0 + 2.0), (Z1 - 2.0, Z1), (r, r), 5.0, 5.0)


def hand_pushes():
    return X.pushes((HR, 0.0, (Z1 + Z_HAND) / 2), (HR, 0.0, Z_HAND - 3.0), (0.0, -1.0, 0.0))


@lru_cache(None)
def hand_need(mu):
    T = tooth_need(mu)
    p, f = tooth_push()
    react = (-T * f, (RX - F[0], 0.0, (Z0 + Z1) / 2))                   # 랙이 부채꼴을 되미는 힘
    b = beam_plan().centroid
    wb = beam_local().volume() * RHO * G_ACC
    weight = (np.array((0.0, -wb, 0.0)), (b.x, b.y, (Z0 + Z1) / 2))
    # 올릴 때는 손잡이를 내린다: 빔 무게는 부채꼴 쪽이 무거워 랙을 내리는 쪽이라 짐에 더해짐
    return X.turn_need(beam_journal(), mu, hand_pushes(), loads=[react, weight])


def locks():
    return {"랙": rack_contacts().lock({"이가 밀 때": tooth_push(), "이가 비스듬히 밀 때": tooth_push(5.0)}),
            "빔": X.turn_lock(beam_journal(), hand_pushes())}


# ═════════════════ 손가락 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                # noqa: E731
    b = {"빔과 부채꼴": ("B", fat(beam_plan()), Z1),
         "손잡이 꼬치": ("B", fat(circ(K.SKEWER_D / 2, (HR, 0.0))), Z_HAND),
         "랙": ("R", fat(rack_plan()), Z1),
         "롤러": ("W", fat(circ(RF)), ZF1),
         "축 고리": ("fix", fat(circ(K.RING_OD / 2, F)), ZR0 + 2.0),
         "롤러 고리": ("fix", fat(circ(K.RING_OD / 2, A)), ZRA + 2.0),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}
    for h, c in zip(H_G, G):
        b[f"안내 고리 {h}"] = ("fix", fat(circ(K.RING_OD / 2, c)), ZR0 + 2.0)
    for h, c in zip(H_S, S_):
        b[f"멈춤 꼬치 {h}"] = ("fix", fat(circ(K.SKEWER_D / 2, c)), SK_S - K.BOARD_T)
    return b


def nip_pose(phi, e):
    return {"B": (phi, F), "R": (0.0, (RX, MY + rack_dy(phi))), "W": (roll_deg(phi), A)}


@lru_cache(None)
def nip():
    path = X.Path("손잡이를 끝에서 끝까지 움직임", nip_pose, -PHI_MAX, PHI_MAX, "swing", hand=[("B", (HR, 0.0))],
                  same="부채꼴 반지름과 롤러 반지름으로 정해지고 뽑기 오차에 안 바뀜")
    why = "구멍 놀음은 0.2 mm라 윤곽 오차 0.3 mm 안에 듦"
    return X.Pinch(pinch_bodies, [path], plays={"R": [(0.0, GGAP, 0.0), (0.0, -RGAP, 0.0)]}, no_play={"B": why, "W": why})


# ═════════════════ 셈 ═════════════════
def mesh_play():
    """빔 각마다 랙이 위아래로 헐거운 폭(mm)의 최소와 최대, 겹친 넓이 최대(랙을 안내 틈만큼 옆으로 민 것까지)"""
    sec = beam_plan()
    lo, hi, area = 99.0, 0.0, 0.0
    for phi in np.arange(-PHI_MAX, PHI_MAX + 0.01, 0.5):
        g = affinity.translate(affinity.rotate(sec, phi, origin=(0, 0)), RS, 0.0)
        r = affinity.translate(rack_plan(), 0.0, rack_dy(phi))
        for dx in (0.0, GGAP, -RGAP):
            area = max(area, g.intersection(affinity.translate(r, dx, 0.0)).area)
        side = []
        for s in (1, -1):
            a, b = 0.0, PIT / 2
            for _ in range(14):
                m = (a + b) / 2
                a, b = (a, m) if g.intersection(affinity.translate(r, 0.0, s * m)).area > 1e-4 else (m, b)
            side.append(a)
        lo, hi = min(lo, sum(side)), max(hi, sum(side))
    return lo, hi, area


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    zm = (Z0 + Z1) / 2
    root = 2 * ((PIT / 2 - BL) / 2 + 1.25 * MOD * TA)
    tooth = 1.5 * 6 * H * (2.25 * MOD) / ((Z1 - Z0) * root ** 2)
    stop = H * HR / STOP_X
    arm = 6 * H * (HR - STOP_X) / ((Z1 - Z0) * AW ** 2) * 1.5
    strut = 6 * 10.0 * RS / (8.0 * (Z1 - Z0) ** 2) / 2
    return [("빔 중심 축 꼬치(빔을 50 뉴턴으로 잡고 당길 때)", X.skewer(H, zm, d, "외팔"), X.LIM_SK),
            ("롤러 축 꼬치(랙을 50 뉴턴으로 롤러 쪽에 밀 때)", X.skewer(H, zm, d, "외팔"), X.LIM_SK),
            ("안내 꼬치(랙 아래를 옆으로 50 뉴턴으로 밀 때, 한 꼬치가 다 받음)", X.skewer(H, zm, d, "외팔"), X.LIM_SK),
            (f"멈춤 꼬치(손잡이를 50 뉴턴으로 눌러 {stop:.0f} 뉴턴이 걸림)", X.skewer(stop, zm, d, "외팔"), X.LIM_SK),
            ("손잡이 꼬치(10 뉴턴으로 밀 때)", X.skewer(10.0, (Z_HAND + Z1) / 2 - Z1 + 3.0, d, "외팔"), X.LIM_SK),
            ("톱니 이 뿌리(랙이 붙들린 채 이 하나에 50 뉴턴)", tooth, X.LIM_P),
            ("빔 팔(멈춤 꼬치에 닿은 채 손잡이를 50 뉴턴으로 누를 때)", arm, X.LIM_P),
            ("부채꼴 살(톱니 쪽을 앞에서 손가락 10 뉴턴으로 누를 때, 살 둘 이상이 나눠 받음)", strut, X.LIM_P)]


def seen():
    def mesh_(phi):
        return [np.array([RX + x, MY + y, Z1 + 0.05]) for x in (-2.0, 0.0, 2.0) for y in np.arange(-22.0, 23.0, 2.0)]

    def rack_(phi):
        dy = rack_dy(phi)
        return [np.array([RX - 6.0, MY + y + dy, Z1 + 0.05]) for y in np.arange(Y_BOT - MY + 4, TH - 2, 5.0)]

    def roller_(phi):
        return [np.array([A[0] + r * math.cos(a * DEG), A[1] + r * math.sin(a * DEG), ZF1 + 0.05]) for r in (8.0, 11.5) for a in range(0, 360, 30)]

    def solids(phi):
        return list({**statics(), **movers(phi)}.values())
    eye = X.model_eye((0.3, 1.6, 6.0), (0.3, 1.6, 0.0), (10.0, 112.5, 6.0), 50.0)
    return X.seen({"맞물린 톱니": mesh_, "곧은 랙": rack_, "롤러 A": roller_}, solids, [-13.0, -6.0, 0.0, 6.0, 13.0], eye)


# ═════════════════ 검사 ═════════════════
def check():
    rows, T = X.Rows(), GUIDE["steps"]
    holes = [H_F, H_A, *H_G, *H_S]
    rows.add("자리: 꼬치가 뒤판 구멍에, 빔이 수평일 때 맞물림 점과 롤러가 한 가로선", all(K.name_of(*K.hole(h)) == h for h in holes) and abs(A[1] - F[1]) < 1e-9,
             f"빔 중심 {H_F}, 롤러 {H_A}, 안내 {', '.join(H_G)}, 멈춤 {', '.join(H_S)}. 랙 피치선은 빔 중심에서 {RS:g} mm")

    ys = [rack_dy(p) for p in np.arange(-12.0, 12.01, 0.5)]
    rows.add("원본과 맞음: 랙 오르내림이 부채꼴 반지름 75 곱하기 빔 각", abs((max(ys) - min(ys)) - 75.0 * 24.0 * DEG) < 1e-6 and RS == 1.5 * K.UNIT,
             f"빔 12도씩 흔들면 {max(ys) - min(ys):.1f} mm(원본 31.4), 13도까지 {STROKE:.1f} mm. 롤러는 {STROKE / RR / DEG:.0f}도 구름")

    lo, hi, area = mesh_play()
    rows.add("맞물림: 모든 빔 각에서 겹치지 않고 늘 이가 걸려 있음(랙을 안내 틈만큼 옆으로 민 것까지)", area < 0.01 and 0.1 <= lo and hi < PIT / 2,
             f"위아래 헐거움 {lo:.2f}에서 {hi:.2f} mm(이 사이 {PIT:.1f}), 겹친 넓이 {area:.4f} 제곱 mm")

    hold_dx = (RGAP + (K.TURN_D - K.SKEWER_D) / 2 + GGAP) / (A[1] - G[0][1])
    g_ok = all(Y_BOT + rack_dy(p) <= G[0][1] - K.SKEWER_D / 2 and MY - TH + rack_dy(p) >= G[0][1] + K.SKEWER_D / 2 for p in (-PHI_MAX, PHI_MAX))
    rows.add("곧게 움직임: 랙 아래 토막이 늘 두 안내 꼬치 사이에 있고 위는 롤러와 이가 잡음, 기울어 봐야 1도 아래", g_ok and math.atan(hold_dx) / DEG < 1.0,
             f"토막 폭 {STEM1 - STEM0:.1f}, 한쪽 틈 {GGAP:g} mm, 안내와 롤러 높이 차 {A[1] - G[0][1]:g} mm, 기울기 {math.atan(hold_dx) / DEG:.2f}도까지")

    low, high = Y_BOT + rack_dy(PHI_MAX), Y_BOT + rack_dy(-PHI_MAX)
    rows.add("랙 아래 끝이 바닥판에 안 닿음", low - K.BASE_TOP >= 2.0, f"아래 끝 {low:.1f}에서 {high:.1f}(바닥판 윗면 {K.BASE_TOP:g})")

    pins = [statics()[f"멈춤 꼬치 {h}"] for h in H_S]
    hit_at = lambda p: sum(X.hit(movers(p)["빔"], q) for q in pins)           # noqa: E731
    rows.add("멈춤: 빔이 13도에서 멈춤 꼬치에 닿고 그 전에는 안 닿음", hit_at(PHI_MAX - 0.3) <= X.TOL_V and hit_at(-PHI_MAX + 0.3) <= X.TOL_V and hit_at(PHI_MAX + 0.6) > 0.05 and hit_at(-PHI_MAX - 0.6) > 0.05,
             f"팔 폭 {AW:.1f} mm, 12.7도에서 겹침 0, 13.6도에서 위 {hit_at(PHI_MAX + 0.6):.1f} 아래 {hit_at(-PHI_MAX - 0.6):.1f} 세제곱 mm")

    worst, who, n = X.overlap(statics(), movers, POSES)
    rows.add("부품끼리 겹침 없음(빔 각 1도마다, 꼬치와 고리 포함)", worst <= X.TOL_V, f"{n}자세에서 가장 큰 겹침 {worst:.4f} 세제곱 mm {who}")

    st = statics()
    stop, st_ok = {}, True
    for phi in (-PHI_MAX, 0.0, PHI_MAX):
        m = movers(phi)
        for nm, q, block, d in (("랙이 앞으로", m["랙"], [m["롤러"], *(st[f"안내 앞 고리 {h}"] for h in H_G)], (0, 0, 1)),
                                ("랙이 뒤로", m["랙"], [st[f"안내 뒤 고리 {h}"] for h in H_G], (0, 0, -1)),
                                ("빔이 앞으로", m["빔"], [st["축 앞 고리"]], (0, 0, 1)), ("빔이 뒤로", m["빔"], [st["축 뒤 고리"]], (0, 0, -1)),
                                ("롤러가 앞으로", m["롤러"], [st["롤러 앞 고리"]], (0, 0, 1)), ("롤러가 뒤로", m["롤러"], [st["롤러 뒤 고리"]], (0, 0, -1))):
            t, w = X.first_stop(q, block, d, top=4.0)
            st_ok &= w > 0.02 and t < 3.0
            stop[nm] = max(stop.get(nm, 0.0), t)
    ov_g = min(G[0][0] + K.RING_OD / 2 - (RX + STEM0), RX + STEM1 - (G[1][0] - K.RING_OD / 2))
    ov_r = A[0] + RF - (RX + XB)
    rows.add("안 빠짐: 앞뒤를 고리와 롤러 앞 테가 막음, 랙을 덮는 폭 1.5 mm 이상", st_ok and ov_g >= 1.5 and ov_r >= 1.5,
             ", ".join(f"{k} {v:.2f} mm 에서 막힘" for k, v in stop.items()) + f". 고리가 토막을 {ov_g:.2f}, 롤러 앞 테가 랙 뒤를 {ov_r:.2f} mm 덮음")

    stick = {"빔 축": SK_F - K.BOARD_T, "롤러 축": SK_A - K.BOARD_T, "안내": SK_G - K.BOARD_T, "멈춤": SK_S - K.BOARD_T, "손잡이(빔 앞으로)": Z_HAND - Z1}
    rows.add("꼬치 길이 5 mm 단위, 앞으로 40 mm 이내, 끝이 앞 고리를 다 지남",
             all(s_["len"] % 5 == 0 for s_ in SKEWERS) and max(stick.values()) <= 40 and SK_F - K.BOARD_T >= ZR0 + 2 and SK_A - K.BOARD_T >= ZRA + 2 and SK_G - K.BOARD_T >= ZR0 + 2 and SK_S - K.BOARD_T >= Z1 - 2.0,
             ", ".join(f"{k} {v:.1f}" for k, v in stick.items()) + " mm")

    near = min((X.finger_gap(handle_xy(p), K.SKEWER_D / 2, Z_HAND, {k: v for k, v in {**st, **movers(p)}.items() if k not in ("손잡이 꼬치", "빔")}) for p in POSES[::2]), key=lambda r: r[0])
    rows.add("손잡이가 맨 앞이고 쥔 손가락(지름 16)이 다른 것과 떨어짐, 반지름 18 mm 이상", near[0] >= X.FING_NEED and HR >= 18 and Z_HAND - Z1 >= 25,
             f"가장 가까운 거리 {near[0]:.1f} mm(40 이면 그 안에 아무것도 없음), 반지름 {HR:g}, 빔 앞으로 {Z_HAND - Z1:g} mm")

    z = (0, 0, 1)
    m0 = movers(0.0)
    todo = [(k, st[k], z, 30) for k in st if "꼬치" in k] + [(k, st[k], z, 30) for k in st if "뒤 고리" in k]
    todo += [("랙", m0["랙"], z, 30)] + [(k, st[k], z, 30) for k in st if "안내 앞 고리" in k]
    todo += [("롤러", m0["롤러"], z, 30), ("롤러 앞 고리", st["롤러 앞 고리"], z, 30), ("빔과 손잡이 꼬치", m0["빔"] + m0["손잡이 꼬치"], z, 30), ("축 앞 고리", st["축 앞 고리"], z, 45)]
    board = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*K.hole(h)) for h in holes])), -K.BOARD_T, 0)
    od = X.assembly([board], todo)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")

    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)

    need = {m: hand_need(m) for m in X.MUS}
    rows.add(*X.hand_row({"손잡이(랙 끝에 1 뉴턴 짐, 랙과 빔 무게)": need}))
    rows.add(*X.lock_row(locks()))

    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4)])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 톱니 맞물림 자리, 롤러와 랙, 빔과 멈춤 꼬치, 랙과 고리와 바닥판")
    rows.stress(stress_rows(), note="손으로 돌리는 힘은 10 뉴턴, 잡고 누르는 힘은 50 뉴턴")

    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = [(int(a), int(b)) for t_ in T[1:] for a, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((n_, sum(c_ for p, c_ in used if p == n_)) for n_ in {p for p, _ in used})
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and named == set(holes)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {named} ")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"빔": ("#fdba74", "#9a3412"), "랙": ("#cbd5e1", "#475569"), "롤러": ("#5eead4", "#115e59"), "고리": ("#14a89a", "#0f766e")}


def front(phi):
    """앞에서 본 모양(뒤판 좌표)"""
    mv = lambda g, a, c: affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)     # noqa: E731
    return {"빔": mv(beam_plan(), phi, F), "랙": affinity.translate(rack_plan(), RX, MY + rack_dy(phi)), "롤러": mv(roller_plan(), roll_deg(phi), A)}


def rings_plan():
    return [circ(K.RING_OD / 2, c).difference(circ(K.SKEWER_D / 2, c)) for c in (F, A, *G)]


def draw_assembly():
    phi = 8.0
    g = front(phi)
    f = K.Fig(1150, 880)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "손잡이를 위아래로 움직이면 부채꼴 톱니가 랙을 곧게 올렸다 내려요", "s", "start", px=True)
    f.at(560, 800, 4.3)
    f.board(cols=("D", "T"), rows=(1, 15))
    f.path(box(-95, 0, 105, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    for k in ("랙", "빔", "롤러"):
        f.path(g[k], *COL[k], 1.0, 0.95)
    for r in rings_plan():
        f.path(r, *COL["고리"], 0.8, 1.0)
    for h in (H_F, H_A, *H_G, *H_S):
        f.skewer_end(*K.hole(h), name=h, dy=6.5)
    f.skewer_end(*handle_xy(phi), name="")
    f.arc_arrow(F[0], F[1], HR + 9, -10, 14)
    f.line(RX - 24, MY - 56, RX - 24, MY - 24, "arr", True, True)
    f.label(*handle_xy(phi), 80, 150, "손잡이", "start")
    f.label(F[0] + 18, F[1] + 3, 58, 66, "빔", "start")
    f.label(F[0] - 58, F[1] - 12, -2, 62, "부채꼴 톱니", "start")
    f.label(F[0] + 1, F[1] - 4, 36, 80, "빔 중심 F", "start")
    f.label(RX - 8, MY + 24 + rack_dy(phi), -66, 160, "곧은 랙(피스톤 막대)", "end")
    f.label(A[0] - 10, A[1], -92, 134, "롤러 A", "end")
    f.label(G[1][0], G[1][1], -2, 34, "랙 안내 꼬치", "start")
    f.label(S_[1][0], S_[1][1], 66, 44, "멈춤 꼬치 둘", "start")
    f.text(20, 862, "파란 글자 = 꼬치를 꽂는 구멍. 청록 = 멈춤 고리. 랙은 옆으로 흔들리지 않고 위아래로만 움직여요.", "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1100, 660)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    g.text(330, 70, "빔 + 부채꼴 톱니", "t", "middle", px=True)
    s = 3.6
    g.at(350, 190, s)
    g.printed(beam_plan())
    g.dimension(-R_TIP, -34, 0, -34, f"부채꼴 반지름 {RS:g}", off=(0, 14))
    g.dimension(0, -34, HR, -34, f"손잡이 구멍까지 {HR:g}", off=(0, 14))
    g.text(330, 370, "곧은 랙(피스톤 막대)", "t", "middle", px=True)
    rk = affinity.rotate(rack_plan(), 90, origin=(0, 0))
    b = rk.bounds
    g.at(330 - (b[0] + b[2]) / 2 * 4.0, 440 + (b[1] + b[3]) / 2 * 4.0, 4.0)
    g.printed(rk)
    g.dimension(b[0], b[1] - 4, b[2], b[1] - 4, f"{b[2] - b[0]:.0f}", off=(0, 14))
    g.text(870, 370, "롤러 A", "t", "middle", px=True)
    g.at(870, 440, 4.6)
    g.printed(roller_plan())
    g.path(circ(RR), "none", "#334155", 1.0, dash="3 2")
    g.dimension(-RF, -RF - 4, RF, -RF - 4, f"앞 테 지름 {2 * RF:g}", off=(0, 14))
    g.text(870, 558, f"점선 = 랙이 닿는 면(지름 {2 * RR:g})", "s", "middle", px=True)
    K.notes(g, 590, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm {RINGS[2]}개.", "더 살 것은 없어요. 부품은 하나씩 뽑아요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(0.0)
    rg = lambda *cs: [circ(K.RING_OD / 2, c).difference(circ(K.SKEWER_D / 2, c)) for c in cs]     # noqa: E731
    ax = [H_F, H_A]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], sk=ax, new=rg(F, A)),
        dict(cap=T[2], sk_old=ax, sk=list(H_G), new=[q["랙"], *rg(*G)]),
        dict(cap=T[3], old=[q["랙"]], sk_old=ax + list(H_G), sk=list(H_S)),
        dict(cap=T[4], old=[q["랙"]], new=[q["롤러"]], sk_old=ax + list(H_G) + list(H_S)),
        dict(cap=T[5], old=[q["랙"], q["롤러"]], new=[q["빔"]], sk_old=ax + list(H_G) + list(H_S)),
        dict(cap=T[6], old=[q["랙"], q["롤러"], q["빔"]], sk_old=ax + list(H_G) + list(H_S), arrows=[(F[0] + HR + 8, MY - 14, F[0] + HR + 8, MY + 14), (RX - 24, MY - 24, RX - 24, MY - 56)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("D", "T"), rows=(1, 15), per_row=4, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(0.0)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda solid: dict(kind="ring", t=2, solid=solid)                             # noqa: E731
    return dict(turn=0, view=dict(az=-28, el=16), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[sk_(SK_F, H_F, S["축 꼬치"]), sk_(SK_A, H_A, S["롤러 꼬치"]), rg(S["축 뒤 고리"]), rg(S["롤러 뒤 고리"])]),
        dict(text=T[2], add=[*(sk_(SK_G, h, S[f"안내 꼬치 {h}"]) for h in H_G), *(rg(S[f"안내 뒤 고리 {h}"]) for h in H_G), pr("rack", m["랙"]), *(rg(S[f"안내 앞 고리 {h}"]) for h in H_G)]),
        dict(text=T[3], add=[sk_(SK_S, h, S[f"멈춤 꼬치 {h}"]) for h in H_S]),
        dict(text=T[4], add=[pr("roller", m["롤러"]), rg(S["롤러 앞 고리"])]),
        dict(text=T[5], add=[pr("beam", m["빔"]), sk_(SK_H, "손잡이", m["손잡이 꼬치"]), rg(S["축 앞 고리"])]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
