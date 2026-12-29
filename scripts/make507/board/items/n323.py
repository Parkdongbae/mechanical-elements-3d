# 323 바퀴 달린 평행자 — 출력만으로 만들기
# 자 B 의 가운데 손잡이를 쥐고 종이 위에서 굴리면, 네모 축 C 에 함께 물린 같은 크기의 두 바퀴 A 가 같은 만큼만 굴러 자가 처음과 나란하게만 옮겨 간다. 멈출 때마다 먼 쪽 가장자리를 따라 선을 긋는다.
# 구멍판 무대는 쓰지 않는다: 자는 책상에 깐 종이 위에서 굴리는 손 도구라 세운 뒤판에는 올릴 수 없다.
# 원본(src/mm507/models/m323.ts, docs/mm507-sheets/323.md)과 다르게 한 것은 GUIDE["simplify"].
# 좌표(mm): x 가 자의 길이 쪽, y 위(책상 종이가 0), z 앞(학생 쪽)이 +. 조립 단계 그림에서는 자를 무대 앞 z = ZC 에 놓는다.
import math
import re
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

import core as K  # noqa: E402
import checks as X  # noqa: E402
import stroke_font as SF  # noqa: E402

NO = 323
NAME = "바퀴 달린 평행자"
MODEL = "m323"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k323.ts, 모델 단위) ═════════════════
OR_L, OR_W, OR_R, OR_STEP, OR_WX = 2.2, 0.5, 0.07, 0.11, 0.82

# ═════════════════ 치수 ═════════════════
RN, ND, NT = 20.0, 0.8, 48                            # 바퀴 테의 홈 낸 반지름, 잔 홈의 깊이와 수
RG, TB = 19.0, 1.3                                    # 고무줄 홈의 바닥 반지름, 늘인 고무줄의 두께
RT = RG + TB                                          # 구르는 반지름
WW = 9.0                                              # 바퀴 두께
RH, HL = 9.5, 7.0                                     # 바퀴의 목(자의 끝 기둥에서 도는 곳) 반지름과 길이
AX, SOCK = 10.0, 10.2                                 # 네모 축의 한 변, 바퀴의 네모 구멍
ACH = 0.4                                             # 축 모서리 깎기
PL, PW, PT = 200.0, 60.0, 4.0                         # 자의 길이, 폭, 두께
HA = 18.0                                             # 자의 아랫면에서 축까지
RB, RO = 10.0, 13.0                                   # 끝 기둥의 구멍과 바깥 반지름
RM = 8.2                                              # 가운데 손잡이 기둥의 축 구멍 반지름
PX0, PX1 = 58.9, 64.9                                 # 끝 기둥(가운데에서 옆으로)
GAP_W = 0.8                                           # 바퀴 옆면과 끝 기둥의 틈
WX0 = PX1 + GAP_W                                     # 바퀴의 안쪽 면
WX1 = WX0 + WW
WXC = (WX0 + WX1) / 2
WIN_X1, WIN_Z = 82.5, 16.0                            # 바퀴 창: 바깥 끝, 앞뒤 반 폭(안쪽 끝은 끝 기둥의 바깥 면)
SHIFT = 7.0                                           # 바퀴를 창에 내려놓을 때 바깥으로 비켜 두는 거리
GX, GZ, GTOP = 6.0, 13.0, 56.0                        # 가운데 손잡이 기둥: 반 두께, 앞뒤 반 폭, 윗면(아랫면에서)
GRIP_Y = 47.0                                         # 손가락을 대는 높이
XP = WX1 + 0.4 + K.SKEWER_D / 2                       # 빠짐 막이 꼬치의 자리
AXL = math.ceil(XP + K.SKEWER_D / 2 + 2.4)            # 축의 반 길이
SKL = 15                                              # 꼬치 길이

YU = RT - HA                                          # 종이에서 자의 아랫면까지
ZC = 560.0                                            # 조립 그림에서 자를 놓는 자리(무대 앞 책상)
QUARTER = math.pi / 2 * RT                            # 4분의 1 바퀴에 가는 거리
TOTAL = 4 * QUARTER
MU_T, MU_B = 0.5, 0.3                                 # 고무줄과 종이, 플라스틱끼리의 마찰
RHO = 1.24e-3                                         # g/mm3


def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def tear(r, c=(0.0, 0.0)):
    """+y 쪽이 45도로 뾰족한 둥근 모양(눕힌 구멍이 받침 없이 뽑히게)"""
    h = r / math.sqrt(2)
    return unary_union([circ(r, c), Polygon([(c[0] - h, c[1] + h), (c[0], c[1] + 2 * h), (c[0] + h, c[1] + h), c])])


def along_x(g, x0, x1):
    """(y, z) 윤곽을 x0 에서 x1 까지 밀어낸 입체(윤곽의 가로가 y, 세로가 z)"""
    return K.prism(g, 0.0, x1 - x0).rotate((90.0, 0.0, 90.0)).translate((x0, 0.0, 0.0))


def clean(m):
    """한 평면의 자잘한 세모를 합쳐 STL 로 적어도 물샐틈없게"""
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


# ═════════════════ 자 B ═════════════════
def plate_plan():
    body = box(-PL / 2, -PW / 2, PL / 2, PW / 2).buffer(-5.0).buffer(5.0, 16)
    return body.difference(unary_union([box(s * PX1, -WIN_Z, s * WIN_X1, WIN_Z) if s > 0 else box(-WIN_X1, -WIN_Z, -PX1, WIN_Z) for s in (1, -1)]))


def post_prof():
    """끝 기둥을 옆(x 쪽)에서 본 모양: (앞뒤, 아랫면에서 높이)"""
    return unary_union([tear(RO, (0.0, HA)), box(-RO, PT - 0.5, RO, HA)]).difference(tear(RB, (0.0, HA)))


def grip_prof():
    return box(-GZ, PT - 0.5, GZ, GTOP).buffer(-4.0).buffer(4.0, 16).union(box(-GZ, PT - 0.5, GZ, HA)).difference(tear(RM, (0.0, HA)))


def marks():
    """자 윗면에 새기는 글자 B 와 굴리는 쪽 화살표"""
    a = unary_union([box(29.2, -22.0, 30.8, -14.0), Polygon([(26.0, -15.0), (34.0, -15.0), (30.0, -9.0)]), Polygon([(26.0, -21.0), (34.0, -21.0), (30.0, -26.5)])])      # 축에 안 가리게 내 쪽에
    return unary_union([SF.text_shape("B", 14.0, -32.0, -24.0, stroke=1.8, anchor="middle"), a])


@lru_cache(None)
def ruler_local():
    """뽑는 자세: 아랫면이 z = 0, x 가 길이 쪽"""
    m = K.prism(plate_plan(), 0.0, PT) - K.prism(marks(), PT - 0.6, PT + 1.0)
    for s in (1, -1):
        m = m + along_x(post_prof(), *sorted((s * PX0, s * PX1)))
    return m + along_x(grip_prof(), -GX, GX)


# ═════════════════ 바퀴 A ═════════════════
def wheel_rim():
    """홈 낸 테를 옆에서 본 모양"""
    return Polygon([((RN if i % 2 == 0 else RN - ND) * math.cos(i * math.pi / NT), (RN if i % 2 == 0 else RN - ND) * math.sin(i * math.pi / NT)) for i in range(2 * NT)])


def sock():
    return box(-SOCK / 2, -SOCK / 2, SOCK / 2, SOCK / 2)


def wheel_holes():
    """돈 만큼이 보이게 뚫은 것: 긴 구멍 하나(위)와 둥근 구멍 셋"""
    return unary_union([box(-1.6, 11.0, 1.6, 16.5), *(circ(2.0, (14.0 * math.cos(a * DEG), 14.0 * math.sin(a * DEG)), 48) for a in (180, 270, 0))])


@lru_cache(None)
def wheel_local():
    """뽑는 자세: 바깥 면이 z = 0, 목이 위. 긴 구멍이 +y"""
    m = K.prism(wheel_rim(), 0.0, WW)
    c = WW / 2
    groove = Polygon([(RG, c - 1.2), (RG + 2.0, c - 3.2), (RG + 2.0, c + 3.2), (RG, c + 1.2)])
    m = m - K.CM.cross_section(groove).revolve(192)
    m = m + K.prism(circ(RH), WW - 0.01, WW + HL)
    return clean(m - K.prism(unary_union([sock(), wheel_holes()]), -1.0, WW + HL + 1.0))


def band_local():
    c = WW / 2
    return K.CM.cross_section(Polygon([(RG, c - 1.2), (RT, c - 1.2), (RT, c + 1.2), (RG, c + 1.2)])).revolve(192)


# ═════════════════ 축 C ═════════════════
def ax_prof():
    a = AX / 2
    return box(-a, -a, a, a).buffer(-ACH, join_style=2).buffer(ACH, join_style=3)


@lru_cache(None)
def axle_local():
    """뽑는 자세: 눕혀서. 꼬치 구멍이 위아래"""
    m = along_x(affinity.translate(ax_prof(), 0.0, AX / 2), -AXL, AXL)
    return m - K.prism(unary_union([K.fit_hole(s * XP, 0.0) for s in (1, -1)]), -1.0, AX + 1.0)


# ═════════════════ 자리 ═════════════════
def at_axis(m, phi, d=0.0):
    """축이 원점인 입체를 phi 도 굴려(앞으로 굴리면 +) 책상 위 자리로"""
    return m.rotate((phi, 0.0, 0.0)).translate((0.0, RT, ZC + d))


def ruler_at(d=0.0, tilt=0.0, dy=0.0, dx=0.0):
    m = ruler_local().rotate((-90.0, 0.0, 0.0)).translate((0.0, -HA, 0.0))
    return m.translate((0.0, dy, 0.0)).rotate((tilt, 0.0, 0.0)).translate((dx, RT, ZC + d))       # 처진 것까지 함께 기욺(뾰족한 구멍이 기울어 앉음)


def wheel_axis(side, m=None, shift=0.0):
    """side 1 오른쪽, 빼기 1 왼쪽. 축이 원점"""
    m = wheel_local() if m is None else m
    q = m.rotate((0.0, -90.0 * side, 0.0))            # 뽑는 자세의 위(목)가 가운데를 보게
    return q.translate((side * (WX1 + shift), 0.0, 0.0))


def wheel_at(side, phi=0.0, d=0.0, shift=0.0):
    return at_axis(wheel_axis(side, shift=shift), phi, d)


def band_at(side, phi=0.0, d=0.0):
    return at_axis(wheel_axis(side, band_local()), phi, d)


def axle_at(phi=0.0, d=0.0):
    return at_axis(axle_local().rotate((-90.0, 0.0, 0.0)).translate((0.0, -AX / 2, 0.0)), phi, d)


def pin_axis(side):
    q = mf.Manifold.cylinder(SKL, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((0.0, 0.0, -SKL / 2))
    return q.rotate((-90.0, 0.0, 0.0)).translate((side * XP, 0.0, 0.0))


def pin_at(side, phi=0.0, d=0.0):
    return at_axis(pin_axis(side), phi, d)


def movers(q):
    """q = (굴린 각, 자의 처짐 dy, 기울기, 옆으로 밀림)"""
    phi, dy, tilt, dx = q
    d = phi * DEG * RT
    m = {"자": ruler_at(d, tilt, dy, dx), "축": axle_at(phi, d)}
    for s, n in ((1, "오른"), (-1, "왼")):
        m[f"{n}바퀴"], m[f"{n}고무줄"], m[f"{n}꼬치"] = wheel_at(s, phi, d), band_at(s, phi, d), pin_at(s, phi, d)
    return m


DROP = (RB - RH) * math.sqrt(2)                       # 끝 기둥의 뾰족한 구멍에서 자가 내려앉는 거리


# ═════════════════ 셈 ═════════════════
def masses():
    """속까지 찬 것으로 본 무게 g 와 자의 무게 중심(축에서 위로 mm)"""
    r = ruler_local()
    c = K.to_mesh(r).center_mass
    w = 2 * wheel_local().volume() + axle_local().volume()
    return dict(ruler=r.volume() * RHO, rest=w * RHO, cm=float(c[2]) - HA, cz=float(c[1]))


def grip():
    """(마찰 몫, 선을 그을 때 손이 눌러야 하는 힘 N)"""
    ms = masses()
    Wr, Wt = ms["ruler"] * 9.81e-3, (ms["ruler"] + ms["rest"]) * 9.81e-3
    out = []
    for f in (1.0, 0.4):                              # 속을 덜 채워 가벼워도
        for mb in (MU_B, 0.5):
            out.append((MU_T * Wt * f * RT / (mb * math.sqrt(2) * Wr * f * RH), mb))
    pencil, arm, track = 0.5, PL / 2, 2 * WXC
    press = max(2 * (pencil * arm / (MU_T * track) - Wt * 0.4 / 2), 0.0)
    return out, press, Wt


def angle_err(sock_side=SOCK, ax=AX, dr=0.1):
    """(고무줄 두께가 dr 다를 때 4분의 1 바퀴 네 번 뒤 자의 기운 각, 네모 구멍의 헐거움으로 두 바퀴가 어긋나는 각, 그때 자의 기운 각)"""
    a, A = ax / 2, sock_side / 2
    lo, hi = 0.0, 45 * DEG
    for _ in range(40):
        t = (lo + hi) / 2
        lo, hi = (t, hi) if a * (math.cos(t) + math.sin(t)) <= A else (lo, t)
    rel = 2 * lo
    return math.atan(TOTAL * dr / RT / (2 * WXC)) / DEG, rel / DEG, math.atan(rel * RT / (2 * WXC)) / DEG


def pinch():
    def bodies(e):
        sq = ax_prof()
        flat = box(-PW / 2, -HA, PW / 2, -HA + PT)
        win = unary_union([box(-PW / 2, -HA, -WIN_Z, -HA + PT), box(WIN_Z, -HA, PW / 2, -HA + PT)])
        post = affinity.translate(grip_prof(), 0.0, -HA)
        B = {"바퀴 테": ("r", wheel_rim(), WX1), "네모 축": ("r", sq, AXL), "빠짐 막이 꼬치": ("r", box(-K.SKEWER_D / 2, -SKL / 2, K.SKEWER_D / 2, SKL / 2), XP),
             "가운데 판과 손잡이": ("fix", unary_union([flat, post]), GX), "창 둘레의 판": ("fix", win, WIN_X1)}
        return {k: (g, q.buffer(e) if e else q, z) for k, (g, q, z) in B.items()}
    path = X.Path("앞뒤로 굴리기", lambda t, e: {"r": (t, (0.0, 0.0))}, 0.0, 360.0, "loop", hand=[("r", (0.0, RT))],
                  same="바퀴와 축이 제 축 둘레로 돌기만 해서 자리가 치수에 안 매임")
    plays = {"r": [(0.0, 0.5, 0.0), (0.0, -0.5, 0.0), (0.0, 0.0, DROP), (0.0, 0.0, -0.1)]}
    skip = {frozenset(("바퀴 테", "가운데 판과 손잡이")): "바퀴는 끝 기둥 바깥의 창에 있어 만나지 않음", frozenset(("빠짐 막이 꼬치", "가운데 판과 손잡이")): "꼬치는 창 위에 있음",
            frozenset(("네모 축", "창 둘레의 판")): "가운데 판과 같은 높이라 거기서 봄"}
    return X.Pinch(bodies, [path], plays=plays, skip=skip)


def finger_room():
    """손잡이 기둥의 양옆을 쥔 손가락(지름 16)과 다른 것의 가장 가까운 거리"""
    others = [axle_at(a) for a in (0.0, 45.0)] + [wheel_at(s) for s in (1, -1)] + [band_at(s) for s in (1, -1)] + [pin_at(s) for s in (1, -1)]
    best = 99.0
    for s in (1, -1):
        f = mf.Manifold.cylinder(30.0, 8.0, 8.0, 48).rotate((0.0, 90.0 * s, 0.0)).translate((s * GX, YU + GRIP_Y, ZC))
        best = min(best, *(X.gap_of(f, o, 40.0) for o in others))
    return best


def stresses():
    H = X.HOLD
    out = []
    # 가운데 손잡이를 옆으로 세게: 축 구멍 높이의 두 살
    for nm, ax_ in (("손잡이 기둥(길이 쪽으로 밀 때)", "x"), ("손잡이 기둥(앞뒤로 밀 때)", "z")):
        sec = unary_union([box(-GX, s * RM, GX, s * GZ) if s > 0 else box(-GX, -GZ, GX, -RM) for s in (1, -1)])
        sh = X.shell(sec)
        Z = X.zmod_axis(sh, 90.0 if ax_ == "x" else 0.0)
        out.append((nm, H * (GRIP_Y - HA) / Z, X.LIM_X))
    sh = X.shell(box(-RO, -(PX1 - PX0) / 2, RO, (PX1 - PX0) / 2))
    out.append(("끝 기둥 뿌리(옆으로 밀 때)", H * (HA - PT) / X.zmod_axis(sh), X.LIM_X))
    out.append(("자 판(손잡이를 누를 때)", H * (2 * (PX0 + PX1) / 2) / 4 / X.slab(PW, PT), X.LIM_P))
    out.append(("빠짐 막이 꼬치", H * (GAP_W + K.SKEWER_D / 2) / X.wmod(K.SKEWER_D), X.LIM_SK))
    return out


def assembly_fit():
    r = ruler_at()
    todo = []
    for s, n in ((1, "오른바퀴"), (-1, "왼바퀴")):
        w = wheel_at(s) + band_at(s)
        todo.append((n, w, (float(s), 0.0, 0.0), SHIFT, (0.0, 1.0, 0.0), 45.0))
    todo.append(("축", axle_at(), (1.0, 0.0, 0.0), 2 * AXL + 20.0))
    todo += [(f"꼬치 {n}", pin_at(s), (0.0, 1.0, 0.0), 30.0) for s, n in ((1, "오른"), (-1, "왼"))]
    return X.assembly([r], todo)


def keep():
    """바퀴가 안 빠짐: 오른바퀴를 바깥·안쪽으로, 자를 위로 움직여 막히는 거리"""
    w = wheel_at(1)
    out = {"바퀴가 바깥으로(꼬치)": X.first_stop(w, [pin_at(1)], (1.0, 0.0, 0.0)),
           "바퀴가 가운데 쪽으로(끝 기둥)": X.first_stop(w, [ruler_at()], (-1.0, 0.0, 0.0)),
           "자를 들어 올려도 목에 걸림": X.first_stop(ruler_at(), [wheel_at(1), wheel_at(-1)], (0.0, 1.0, 0.0))}
    return out


def wrong_way():
    """바퀴를 뒤집어(목이 바깥) 끼우면 꼬치 자리가 목에 막힘"""
    w = wheel_local().rotate((0.0, 90.0, 0.0)).translate((WX0, 0.0, 0.0))
    return X.hit(at_axis(w, 0.0), pin_at(1))


def seen():
    """원본 모델을 처음 볼 때의 눈 자리(앞 위에서 내려다봄)에서 두 바퀴의 타이어, 축, 자의 먼 가장자리가 보이는 몫"""
    scale = PL / OR_L
    eye = X.model_eye((0.0, 3.717, 2.413), (0.0, 0.24, 0.24), (0.0, RT, ZC + TOTAL / 2), scale)
    z = lambda phi: ZC + phi * DEG * RT                                        # noqa: E731
    tyre = lambda side: lambda phi: [(side * WXC, RT + (RT + 0.1) * math.cos(a * DEG), z(phi) + (RT + 0.1) * math.sin(a * DEG)) for a in range(-30, 91, 10)]
    a_ = AX / 2 + 0.1

    def axle(phi):
        c, sn = math.cos(phi * DEG), math.sin(phi * DEG)
        return [(x, RT + y * c - w * sn, z(phi) + y * sn + w * c) for x in np.linspace(-55.0, 55.0, 23) if abs(x) > GX + 1 for u in (-3.0, 0.0, 3.0) for y, w in ((a_, u), (u, a_), (-a_, u), (u, -a_)) if y * c - w * sn > 4.0]
    edge = lambda phi: [(x, YU + PT + 0.1, z(phi) - PW / 2 + 1.0) for x in np.linspace(-90.0, 90.0, 31)]      # noqa: E731
    return X.seen({"왼바퀴": tyre(-1), "오른바퀴": tyre(1), "축 C": axle, "먼 가장자리": edge}, lambda phi: list(movers((phi, 0.0, 0.0, 0.0)).values()), [i * 30.0 for i in range(12)], eye)


# ═════════════════ 부품 ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="323-ruler.stl", label="자 B(받침 기둥 둘과 가운데 손잡이가 한 몸)", count=1, make=lambda: _flat(ruler_local()), pose="넓은 아랫면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="323-wheel.stl", label="바퀴 A(테에 잔 홈과 고무줄 홈)", count=2, make=lambda: _flat(wheel_local()), pose="넓은 바깥 면을 바닥에 놓고 목이 위로 서게 뽑아요(서포트 없이). 두 개를 같은 설정으로 한 번에 뽑아요"),
    dict(file="323-axle.stl", label="축 C(네모 막대)", count=1, make=lambda: _flat(axle_local()), pose="눕혀서 작은 구멍 두 개가 위를 보게 뽑아요(서포트 없이)"),
]
SKEWERS = [dict(len=SKL, count=2, use="빠짐 막이(바퀴가 축에서 안 빠지게 해요)", at=["축 C 의 오른쪽 끝 구멍", "축 C 의 왼쪽 끝 구멍"])]
RINGS = {2: 0, 4: 0}
BUY = [("고무줄(지름 3 cm 안팎의 가는 것, 두 개가 똑같은 것)", "2개"), ("종이(A4)와 연필(학용품)", "1장, 1자루")]

GUIDE = dict(
    principle="두 바퀴의 크기가 같고 네모 축에 함께 끼워져 있어서 늘 같은 만큼만 돌아요. 그래서 자의 왼쪽 끝과 오른쪽 끝이 똑같은 거리를 가고, 자는 비스듬해지지 않고 처음과 나란하게만 옮겨 가요. 멈출 때마다 가장자리를 따라 선을 그으면 나란한 선이 생겨요.",
    steps=[
        f"구멍판은 쓰지 않아요. {SKL} mm 꼬치 2개를 자르고, 책상에 A4 종이를 가로로 놓고 네 귀퉁이를 붙여요. 자 B를 손잡이가 위로 가게 놓아요.",
        "바퀴 A 두 개의 테 홈에 똑같은 고무줄을 한 개씩, 꼬이지 않게 한 바퀴 둘러요. 바퀴의 목이 가운데를 보게 네모 창의 바깥쪽에 내려놓고, 가운데 쪽으로 밀어 목을 끝 기둥 구멍에 넣어요.",
        "두 바퀴의 긴 구멍이 모두 위를 보게 맞춰요. 축 C를 한쪽 끝에서 바퀴, 가운데 손잡이 구멍, 반대쪽 바퀴 차례로 꿰어요. 축의 작은 구멍이 위아래를 보게 해요.",
        f"{SKL} mm 꼬치 2개를 축 C의 양 끝 구멍에 하나씩 꽂아요. 꼬치가 가운데까지 들어가게 눌러요. 바퀴를 들고 살살 굴려 잘 도는지 봐요.",
        "자를 종이의 먼 쪽에 놓고, 손잡이 양옆을 쥐어 살짝 누른 채 먼 쪽 가장자리를 따라 첫 선을 그어요. 가장자리가 종이에 닿게 살짝 기울여도 돼요.",
        "바퀴의 긴 구멍이 4분의 1 바퀴 돌 때까지 자를 내 쪽으로 똑바로 굴리고 멈춰 선을 그어요. 네 번 되풀이한 뒤 선 사이를 왼쪽 끝과 오른쪽 끝에서 재어 견줘요.",
    ],
    ask=["두 선 사이를 왼쪽 끝과 오른쪽 끝에서 재면 왜 같을까요? 한쪽 바퀴에만 고무줄을 하나 더 겹쳐 끼우면 선은 어떻게 될까요?",
         "바퀴가 4분의 1 바퀴 돌 때 자는 몇 mm 갈까요? 바퀴의 지름을 재어 셈해 보고 선 사이와 견줘 봐요."],
    simplify=[
        "책과 화면의 모형은 그림이 움직이지만, 여기서는 구멍판 위가 아니라 책상에 깐 종이 위에서 손으로 굴려요.",
        f"크기를 키웠어요: 자 길이 {PL:.0f} mm, 폭 {PW:.0f} mm, 바퀴 지름 약 {2 * RT:.0f} mm. 화면 모형의 비율보다 바퀴가 크고, 바퀴 사이도 자 길이에 비해 조금 좁아요.",
        "책은 바퀴 테에 홈을 내어 종이를 붙잡아요. 플라스틱 홈만으로는 잘 미끄러져서 고무줄 타이어를 더했어요. 잔 홈은 그대로 새겨 두었어요.",
        "바퀴와 축은 네모로 맞물려 함께 돌아요. 축 끝의 마개 대신 짧은 꼬치를 꽂고, 가운데 축받이는 크게 만들어 손잡이를 겸해요.",
    ],
    note="두 바퀴는 꼭 같은 파일을 같은 설정으로 뽑아요. 지름이 0.2 mm 만 달라도 선이 조금씩 벌어져요. 바퀴의 네모 구멍이 빡빡하면 구멍 안쪽을 살짝 다듬어요. 헐거워지면 선이 흔들려요.",
)


# ═════════════════ 검사 ═════════════════
def check():
    rows = X.Rows()
    dr, rel, rela = angle_err()
    ms = masses()
    g, press, Wt = grip()
    rows.add("요점: 같은 바퀴 둘이 네모 축에 함께 물려 같은 각만 돌고, 자는 나란하게만 옮겨 감", PARTS[1]["count"] == 2 and SOCK - AX <= 0.25 and dr < 0.5 and rela < 0.5,
             f"바퀴는 한 파일 2개, 구르는 반지름 {RT:.1f} mm. 고무줄 두께가 0.1 mm 다를 때 4번 옮긴 뒤 {dr:.2f}도, 네모 구멍 {SOCK:g} 과 축 {AX:g} 의 헐거움으로 두 바퀴가 가장 많이 어긋나면 {rel:.1f}도(자는 {rela:.2f}도, 굴리는 방향이 같으면 쌓이지 않음). 선 사이 {TOTAL / 4:.1f} mm 에 비해 양 끝 차이 {2 * WXC * math.tan(rela * DEG):.1f} mm")
    qt = max(abs((i * 90.0) * DEG * RT - i * QUARTER) for i in range(5))
    rows.add("움직임: 4분의 1 바퀴씩 네 번, 한 바퀴에 원본처럼 선 넷", qt < 1e-6 and TOTAL + PW <= 210 and PL <= 297 and abs(TOTAL / (2 * math.pi * RT) - 4 * OR_STEP / (2 * math.pi * OR_R)) < 0.01,
             f"선 사이 {QUARTER:.1f} mm, 모두 {TOTAL:.1f} mm(원본 {OR_STEP:g}씩 네 번, 바퀴 반지름 {OR_R:g} 로 {4 * OR_STEP / OR_R / DEG:.0f}도). 자 폭까지 {TOTAL + PW:.0f} mm 로 A4 가로 종이의 210 mm 안")
    rows.add("미끄러지지 않고 구름: 끝 기둥의 비빔을 이기고 바퀴를 돌릴 만큼 종이를 붙잡음(1.4배 이상)", min(v for v, _ in g) >= 1.4,
             f"고무줄과 종이 마찰 {MU_T:g}, 플라스틱끼리 {MU_B:g} 에서 {min(v for v, mb in g if mb == MU_B):.1f}배, 0.5 에서 {min(v for v, mb in g if mb != MU_B):.1f}배. 손이 더 눌러도 몫은 같음. 무게 {Wt / 9.81e-3:.0f} g 은 속까지 찬 것으로 본 값")
    rows.add("선을 긋는 동안 안 비틀림: 연필이 끝에서 0.5 뉴턴으로 밀 때 손잡이를 2 뉴턴 아래로 누르면 두 바퀴가 버팀", press <= 2.0, f"필요한 누름 {press:.1f} 뉴턴(무게를 0.4배로 가볍게 봄)")
    under = YU - DROP
    rows.add("책처럼 바퀴가 자 아랫면보다 조금만 튀어나옴", 1.0 <= under and YU <= 3.0, f"고무줄까지 {YU:.1f} mm, 자가 기둥 구멍에서 {DROP:.1f} mm 내려앉으면 {under:.1f} mm. 고무줄 없이 잔 홈만이면 {RN - HA - DROP:.1f} mm")
    rows.add("손을 놓으면 자가 수평으로 돌아옴: 자의 무게 중심이 축보다 아래", ms["cm"] < -3.0 and abs(ms["cz"]) < 0.3, f"무게 중심이 축보다 {-ms['cm']:.1f} mm 아래, 앞뒤로 {abs(ms['cz']):.2f} mm. 기둥 비빔 때문에 굴리는 동안에는 {math.atan(under / (PW / 2)) / DEG:.1f}도까지 기울어 한 가장자리가 종이에 가볍게 닿을 수 있고, 바퀴의 구름에는 상관없음")

    poses = [(a, -DROP, t, dx) for a in (0.0, 22.5, 45.0, 90.0, 135.0, 225.0, 315.0) for t in (0.0,) for dx in (0.0,)]
    tl = math.degrees(math.asin((under) / (PW / 2))) * 0.95
    poses += [(a, -DROP, t, 0.0) for a in (0.0, 45.0) for t in (tl, -tl)] + [(a, -DROP, 0.0, dx) for a in (0.0, 45.0) for dx in (0.6, -0.6)] + [(a, 0.0, 0.0, 0.0) for a in (0.0, 45.0, 180.0)]
    worst, who, n = X.overlap({}, movers, poses)
    paper = box(-160.0, ZC - 120.0, 160.0, ZC + 200.0)
    desk = mf.Manifold.cube((320.0, 2.0, 320.0)).translate((-160.0, -2.0, ZC - 100.0))
    worst2 = max(X.hit(m, desk) for q in poses for m in movers(q).values())
    del paper
    rows.add("실제 입체끼리 겹침 0(종이까지)", max(worst, worst2) <= X.TOL_V, f"굴린 각·처짐·기울기 {tl:.1f}도·옆 밀림 {n}자세, 최대 {max(worst, worst2):.4f} 세제곱 mm {who}")
    kp = keep()
    rows.add("안 빠짐: 끝 기둥과 꼬치가 막음", all(v[0] < 1.6 and v[1] > 0.3 for v in kp.values()), ", ".join(f"{k} {a:.2f} mm 에서 닿음(더 가면 {b:.0f} 세제곱 mm 막힘)" for k, (a, b) in kp.items()))
    ww = wrong_way()
    rows.add("바퀴를 뒤집어 끼우면 꼬치가 안 들어가 알 수 있음", ww > 1.0, f"목이 바깥이면 꼬치 자리가 {ww:.0f} 세제곱 mm 막힘")
    fit = assembly_fit()
    w = max(v for _, v in fit)
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음(바퀴는 내려놓고 밀기, 축, 꼬치)", w <= X.TOL_V, f"{len(fit)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    rad = math.hypot(WIN_Z, HA - PT) - RT
    gaps = {"바퀴 옆면과 끝 기둥·창 끝": GAP_W, "바퀴와 창의 앞뒤 모서리": rad, "축 모서리와 손잡이 구멍(자가 처진 만큼 빼고)": RM - math.hypot(AX / 2, AX / 2 - ACH) - DROP, "꼬치와 창 끝": WIN_X1 - XP - K.SKEWER_D / 2}
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(gaps.values()) > 0.6, ", ".join(f"{k} {v:.2f}" for k, v in gaps.items()) + f" mm. 바퀴의 목과 끝 기둥 구멍은 돌아가는 받침이라 한쪽 {RB - RH:g} mm")
    walls_ = {"바퀴 목의 네모 구멍": RH - SOCK / math.sqrt(2), "고무줄 홈 옆 테": WW / 2 - 2.2, "축의 꼬치 구멍": (AX - K.FIT_D) / 2}
    rows.add("구멍 둘레의 살 2 mm 이상", min(walls_.values()) >= K.MIN_WALL - 1e-6, ", ".join(f"{k} {v:.2f}" for k, v in walls_.items()) + " mm")
    p = pinch()
    rows.pinch(p.merge([p.run()]))
    rows.add("바퀴와 종이 사이에는 손가락이 못 들어감: 자가 위를 덮음", YU < 5.0 and WIN_X1 < PL / 2 and WIN_Z < PW / 2, f"자 아랫면이 종이에서 {under:.1f}~{YU:.1f} mm, 창은 자의 가장자리에서 {PW / 2 - WIN_Z:.0f} mm 와 {PL / 2 - WIN_X1:.1f} mm 안쪽")
    fr = finger_room()
    rows.add("손잡이를 쥠: 양옆을 쥔 손가락이 도는 것과 13.2 mm 이상", fr >= X.FING_NEED, f"아랫면에서 {GRIP_Y:g} mm 높이를 지름 16 손가락으로 쥘 때 축·바퀴·꼬치까지 {fr:.1f} mm")
    X.seen_row(rows, seen())
    rows.stress(stresses())
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 길이 세 가지 아래", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SKL > AX + 2 and RINGS == {2: 0, 4: 0},
             f"{SKL} mm 2개(축 {AX:g} mm 양쪽으로 {(SKL - AX) / 2:.1f} mm 씩 나옴). 멈춤 고리는 쓰지 않음")
    T = GUIDE["steps"]
    cut = re.findall(r"(\d+) mm 꼬치 (\d+)개", T[0])
    used = [q for t_ in T[1:] for q in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    wrong_ = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위", "마찰") if any(c_ in t_ for t_ in texts)]
    ok = not wrong_ and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == used == [(str(SKL), "2")] and 5 <= len(T) <= 9
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수가 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {wrong_} {cut} {used}")
    return rows.rows


# ═════════════════ 그림 ═════════════════
PAL = {"ruler": ("#fde3c4", "#b45309"), "wheel": ("#bfdbfe", "#1d4ed8"), "axle": ("#cbd5e1", "#334155"), "sk": ("#c8a165", "#6b4f2a"), "band": ("#fecaca", "#b91c1c"), "paper": ("#fbf8ee", "#a8a29e")}


def top_view(f, d=0.0, ruler=True, wheels=True, axle=True, pins=True, bands=True, new=()):
    """위에서 본 모습(아래쪽이 내 쪽). d: 앞으로 굴린 거리. new: 주황 빗금으로 그릴 것"""
    def put(key, g, pal):
        g = affinity.translate(g, 0.0, -d)
        f.printed(g, 1.0) if key in new else f.path(g, *PAL[pal], 1.0)
    if ruler:
        put("ruler", plate_plan(), "ruler")
        for s in (1, -1):
            put("ruler", box(min(s * PX0, s * PX1), -RO, max(s * PX0, s * PX1), RO), "ruler")
        put("ruler", box(-GX, -GZ, GX, GZ), "ruler")
        f.path(affinity.translate(marks(), 0.0, -d), "#92400e", "#92400e", 0.3)
    for s in (1, -1):
        x = lambda a, b: (min(s * a, s * b), max(s * a, s * b))                    # noqa: E731
        if axle and s == 1:
            put("axle", box(-AXL, -AX / 2, -GX, AX / 2), "axle")
            put("axle", box(GX, -AX / 2, AXL, AX / 2), "axle")
        if wheels:
            a, b = x(WX0, WX1)
            put("wheel", box(a, -RN, b, RN), "wheel")
            a, b = x(PX1, WX0)
            put("wheel", box(a, -RH, b, RH), "wheel")
        if bands:
            a, b = x(WXC - 1.2, WXC + 1.2)
            put("band", box(a, -RT, b, RT), "band")
        if pins:
            put("sk", box(s * XP - K.SKEWER_D / 2, -AX / 2, s * XP + K.SKEWER_D / 2, AX / 2), "sk")
            f.path(Point(s * XP, -d).buffer(K.SKEWER_D / 2, 24), "#6b4f2a", "#6b4f2a", 0.5)


def lines(f, n, x=PL / 2 - 4):
    """먼 쪽 가장자리를 따라 그은 선 n 개(0 번이 첫 선)"""
    for k in range(n):
        y = PW / 2 - k * QUARTER + 0.8
        f.path(box(-x, y - 0.4, x, y + 0.4), "#2563eb" if k == 0 else "#111827", "none", 0)


def side_view(f):
    """길이 쪽 끝에서 본 바퀴와 자(가로가 앞뒤, 세로가 높이)"""
    f.path(box(-42, -3, 42, 0), *PAL["paper"], 1.0)
    f.path(circ(RT, (0.0, RT)), *PAL["band"], 1.0)
    f.path(affinity.translate(wheel_rim(), 0.0, RT).difference(affinity.translate(wheel_holes(), 0.0, RT)), *PAL["wheel"], 1.0)
    f.path(box(-PW / 2, YU, -WIN_Z, YU + PT), *PAL["ruler"], 1.0)
    f.path(box(WIN_Z, YU, PW / 2, YU + PT), *PAL["ruler"], 1.0)
    f.path(box(-WIN_Z, YU, WIN_Z, YU + PT), "none", "#b45309", 1.0, 1.0, "4 3")
    f.path(affinity.translate(ax_prof(), 0.0, RT), *PAL["axle"], 1.0)


def draw_assembly():
    f = K.Fig(1300, 860)
    f.text(20, 28, f"{NO:03d} {NAME} — 종이 위에서 내려다본 모습(아래쪽이 내 쪽)", "h", "start", px=True)
    f.text(20, 48, "두 바퀴가 같은 만큼 굴러 자가 처음 선과 나란하게 옮겨 가요. 파란 선이 첫 선, 검은 선이 뒤에 그은 선이에요", "s", "start", px=True)
    f.at(420, 270, 2.9)
    f.path(box(-128, -(TOTAL + PW / 2 + 14), 128, PW / 2 + 14), *PAL["paper"], 1.0)
    lines(f, 4)
    top_view(f, 3 * QUARTER)
    lines(f, 4)
    f.line(-115.0, 0.0, -115.0, -TOTAL * 0.75, "arr", False, True)
    f.label(-45.0, -3 * QUARTER + 20, -118, -3 * QUARTER + 52, "자 B", "start")
    f.label(-WXC, -3 * QUARTER - 14, -112, -3 * QUARTER - 56, "바퀴 A", "start")
    f.label(34.0, -3 * QUARTER, 30, -3 * QUARTER - 56, "축 C", "start")
    f.label(0.0, -3 * QUARTER - 10, -25, -3 * QUARTER - 56, "손잡이", "start")
    f.label(XP, -3 * QUARTER, 92, -3 * QUARTER - 56, f"{SKL} mm 꼬치", "start")
    f.dimension(108.0, PW / 2 - QUARTER, 108.0, PW / 2, f"{QUARTER:.0f}", (16, 0))
    f.text(1040, 110, "옆에서 본 바퀴", "t", "middle", px=True)
    f.at(1040, 330, 4.2)
    side_view(f)
    f.dimension(36.0, 0.0, 36.0, YU, f"{YU:.1f}", (18, 0))
    f.dimension(-2 * RT, 0.0, -2 * RT, 2 * RT, f"{2 * RT:.0f}", (-14, 0))
    for i, s in enumerate(["바퀴는 자 아랫면보다 조금만", "나와 있어요. 고무줄이 종이를 붙잡아요."]):
        f.text(1040, 370 + 18 * i, s, "s", "middle", px=True)
    K.notes(f, 810, ["● 손잡이 양옆을 쥐고 살짝 누른 채 굴리고, 선을 그을 때도 잡고 있어요.", "● 구멍판 무대는 쓰지 않아요. 책상에 붙인 A4 종이 위에서 써요."], x=40)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1100, 700)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 3가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"ruler": (330, 180, 2.4), "wheel": (840, 190, 4.0), "axle": (420, 450, 3.4)}
    more = {"ruler": [f"길이 {PL:.0f}, 폭 {PW:.0f}, 판 두께 {PT:g}, 손잡이 높이 {GTOP:g}"], "wheel": [f"2개. 테 지름 {2 * RN:g}, 두께 {WW:g}, 목 지름 {2 * RH:g} 길이 {HL:g}", f"네모 구멍 한 변 {SOCK:g}"],
            "axle": [f"길이 {2 * AXL:g}, 단면 {AX:g} 곱하기 {AX:g}, 구멍 지름 {K.FIT_D:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        cx, cy, s = at[k]
        m = p["make"]()
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 12, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] * 0.45, b[5] - 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 3, hw, -hh - 3, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"가로 {2 * hw:.0f}, 세로 {2 * hh:.0f}, 높이 {b[5]:.0f}", *more[k]]):
            g.text(cx, cy + hh * s + 46 + 16 * i, tx, "s", "middle", px=True)
    K.notes(g, 600, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SKL} mm 2개.   멈춤 고리는 쓰지 않아요.", "살 것: 가는 고무줄 2개(지름 3 cm 안팎, 두 개가 똑같은 것).", "뽑을 부품: 자 B 1개, 바퀴 A 2개, 축 C 1개."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    pw, ph, per = 430, 400, 3
    f = K.Fig(per * pw + (per + 1) * 12, 70 + 2 * (ph + 12))
    f.text(16, 28, f"{NO:03d} {NAME} — 만드는 순서", "h", "start", px=True)
    f.text(16, 48, "책상에 놓고 위에서 본 모습이에요(아래쪽이 내 쪽). 주황 빗금 = 이번에 하는 것", "s", "start", px=True)
    for k, cap in enumerate(T):
        px, py = 12 + (k % per) * (pw + 12), 62 + (k // per) * (ph + 12)
        f.raw(f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" rx="10" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.raw(f'<circle cx="{px + 18}" cy="{py + 17}" r="11" fill="#2563eb"/><text x="{px + 18}" y="{py + 21.5}" text-anchor="middle" font-size="13" font-weight="bold" fill="#fff">{k + 1}</text>')
        sc = 1.75
        if k < 4:
            f.at(px + pw / 2, py + 130, sc)
            top_view(f, wheels=k >= 1, bands=k >= 1, axle=k >= 2, pins=k >= 3, new={0: ("ruler",), 1: ("wheel",), 2: ("axle",), 3: ("sk",)}[k])
            if k == 1:
                for s in (1, -1):
                    f.line(s * 96.0, 25.0, s * 82.0, 25.0, "arr", False, True)
            if k == 2:
                f.line(110.0, 0.0, 88.0, 0.0, "arr", False, True)
        else:
            f.at(px + pw / 2, py + 75, 1.3)
            f.path(box(-128, -(TOTAL + PW / 2 + 6), 128, PW / 2 + 8), *PAL["paper"], 1.0)
            if k == 4:
                lines(f, 1)
                top_view(f, 0.0)
                lines(f, 1)
                f.text(0.0, PW / 2 + 12, "첫 선", "s")
            else:
                top_view(f, TOTAL)
                lines(f, 5)
                f.line(-115.0, 0.0, -115.0, -TOTAL, "arr", False, True)
        for n, line in enumerate(K._wrap(cap, 34)):
            f.text(px + 12, py + ph - 92 + 16 * n, line, "s", "start", px=True)
    return f.save(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} 만드는 순서")


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    return dict(turn=0, view=dict(az=-6, el=46), steps=[
        dict(text=T[0], add=[pr("ruler", ruler_at())]),
        dict(text=T[1], add=[pr("wheel", wheel_at(1)), pr("wheel", wheel_at(-1)), *(dict(kind="buy", label="고무줄", solid=band_at(s)) for s in (1, -1))]),
        dict(text=T[2], add=[pr("axle", axle_at())]),
        dict(text=T[3], add=[dict(kind="skewer", len=SKL, at=n, solid=pin_at(s)) for s, n in ((1, "오른쪽 끝"), (-1, "왼쪽 끝"))]),
        dict(text=T[4], add=[]),
        dict(text=T[5], add=[]),
    ])


assert XP + K.SKEWER_D / 2 < WIN_X1
