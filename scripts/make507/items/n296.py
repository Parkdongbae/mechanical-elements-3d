# 296 레버 탈진기 — 균형 바퀴 축의 작은 핀(충격 핀)이 흔들림 한가운데에서만 레버 끝 홈 E 에 들어가 레버를 툭 젖힌다.
# 레버 가운데 닻의 두 팔레트(입구·출구)가 번갈아 탈진 바퀴 이 사이로 들어가고 나오며, 한 번 젖힐 때마다 바퀴가 반 칸(12°)씩 시계 방향으로 간다.
# 핀이 홈을 떠난 동안 레버는 멈춤 핀(뱅킹)에 기대 있고, 바퀴는 팔레트 잠금면에 걸려 멈춰 있다. 바퀴는 끈에 매단 50 g 추가 돌린다.
# 설계표: docs/mm507-sheets/296.md (균형 바퀴 각만 시간표, 레버 각은 핀과 홈의 기하, 바퀴 각은 이와 팔레트가 닿는 데서)
# 팔레트 모양은 「뜻한 움직임(잠김 → 충격 → 드롭)」 동안 이가 지나가는 자리를 덩어리에서 깎아 내어 만든다(n211 과 같은 방법).
# 좌표(mm): 11×15 틀을 세운 앞모습, 왼쪽 아래 구멍이 (0,0). z 는 틀 앞면이 0, 앞으로 +.
# 받침(2026-12-10 고침): 11×15 틀의 왼변·오른변 짝수 번(6번·12번)과 윗변 6번은 옆으로 뚫린 구멍이라 가로 빔을 3칸 핀으로 꿰거나 축을 꽂을 수 없다.
#   그래서 15칸 빔 두 개를 틀 앞·뒤에 세로로 대어(아래 끝 = 아랫변 7번에 3칸 핀, 위 끝 = 윗변 7번을 지나는 균형 바퀴 축) 세 축을 세로 빔의
#   6번·11번·15번 구멍에 꽂는다(세 축 사이 거리 그대로, 장치 전체를 한 칸 오른쪽 x 48 로 옮김).
#   멈춤 핀 두 개(빔 5·7번)를 달 가로 빔도 세로 빔과 겹쳐 둘 수 없어, 멈춤 핀 하나를 세로 빔 12번 구멍에 꽂고 레버 줄기에 그 핀이 드나드는
#   부채꼴 창을 냈다(창 양 끝이 레버 각 ±12° 에서 핀에 닿음 = 멈춤). 레버의 팔레트·갈래 홈·축 자리는 그대로다.
#   세운 틀이 두께 8 mm 모서리로만 서면 넘어지므로 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 둘을 앞뒤로 눕혀 발로 쓴다.
#   3D 검사(구멍 방향·겹침)는 틀 좌표(x 오른쪽, y 뒤, z 위, 틀 앞면 y 0)로 한다: 앞모습 (x, y, 앞 z) → (x, −z, y).
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
import solids as SD
from draw import *  # noqa: F401,F403
from shapely.geometry import MultiPolygon

NO = 296
NAME = "레버 탈진기"

BEAM_X, BEAM_N = 48.0, 7   # 세로 15칸 빔: 아랫변·윗변 7번(x 48)
WC = (BEAM_X, 40.0)        # 탈진 바퀴 축: 세로 빔 6번 구멍
BV = (BEAM_X, 80.0)        # 레버 축: 세로 빔 11번 구멍
DV = (BEAM_X, 112.0)       # 균형 바퀴 축: 세로 빔 15번 구멍 = 윗변 7번
BANK_Y = 88.0              # 멈춤 핀: 세로 빔 12번 구멍(레버 줄기의 창 속)
STEM_HW = 6.5              # 레버 줄기 반폭(창 둘레 살 2 mm 넘게)
BUSH_R = 3.6               # 부시 반지름
NT = 15
PITCH = 360.0 / NT         # 24°
RT = 34.64                 # 이끝 반지름(레버 축과 접선 자리: 40·cos30°)
RHO = 1.6                  # 이끝 둥근 반지름(이끝 폭 3.2)
R_HUB = RT - 10.0          # 바퀴 원판 반지름
RP = 8.0                   # 충격 핀 반지름(2칸 빔의 둥근 구멍 = 축에서 8 mm)
PINR = 2.4
LB = 12.0                  # 멈춤 핀에 닿는 레버 각(±)
U, LR, IMP = -2.0, 10.0, 8.0  # 뜻한 움직임: 잠금이 풀리는 레버 각, 놓는 레버 각, 충격 동안 바퀴가 가는 각
CLR, CLR_FAR = 0.12, 0.5   # 깎을 때 틈(닿는 이 / 그 밖의 이)
PHI_E = 6.0                # 입구 팔레트에 잠긴 바퀴 각(이 하나가 바퀴 120° 자리)
BAMP = 120.0               # 손으로 흔드는 균형 바퀴 흔들림(±도)
Z_LAYER = (T + 0.5, T + 0.5 + 7.0)    # 레버·바퀴 이 층 8.3~15.3
SLOT_W = 2 * PINR + 0.6    # 홈 폭 5.4


def polar(c, r, a):
    return (c[0] + r * math.cos(math.radians(a)), c[1] + r * math.sin(math.radians(a)))


def sector(c, r0, r1, a0, a1, n=30):
    return Polygon([polar(c, r1, a0 + (a1 - a0) * i / n) for i in range(n + 1)] + [polar(c, r0, a1 - (a1 - a0) * i / n) for i in range(n + 1)])


@lru_cache(None)
def tooth0():
    """이 하나(바퀴 중심 원점, 0° 쪽): 원판에서 나온 굵은 살 + 둥근 이끝"""
    tip = Point(RT - RHO, 0).buffer(RHO, 24)
    sp = Polygon([polar((0, 0), R_HUB - 1, -PITCH * 0.22), polar((0, 0), RT - RHO, -2.0), polar((0, 0), RT - RHO, 2.0), polar((0, 0), R_HUB - 1, PITCH * 0.22)])
    return unary_union([tip, sp])


def tooth_at(a):
    return mv(rot(tooth0(), a), *WC)


def wheel_at(phi, window=True):
    out = []
    for k in range(NT):
        a = phi + 90 + PITCH * k
        if not window or 15 < (a % 360) < 165:
            out.append(tooth_at(a))
    return MultiPolygon(out) if out else Polygon()


def lever_of(beta):
    """균형 바퀴 각 β(반시계 +)일 때 레버 각(반시계 +). 핀이 홈 안이면 홈 가운데 선이 핀을 지나고, 아니면 멈춤 핀(±LB)"""
    p = (DV[0] + RP * math.sin(math.radians(beta)), DV[1] - RP * math.cos(math.radians(beta)))
    lam = -math.degrees(math.atan2(p[0] - BV[0], p[1] - BV[1]))
    return max(-LB, min(LB, lam))


def imp_pin(beta):
    return Point(DV[0] + RP * math.sin(math.radians(beta)), DV[1] - RP * math.cos(math.radians(beta))).buffer(PINR, 24)


def beta_engage():
    lo, hi = 0.0, 90.0
    for _ in range(40):
        m = (lo + hi) / 2
        if abs(lever_of(m)) < LB - 1e-9:
            lo = m
        else:
            hi = m
    return hi


def intended():
    """[(레버 각, 바퀴 각, 닿는 이 자리들)] — 한 번 오감 + 두 드롭"""
    out, n = [], 200
    for i in range(n + 1):
        lam = LB - 2 * LB * i / n
        if lam >= U:
            phi = PHI_E
        elif lam >= -LR:
            phi = PHI_E - IMP * (U - lam) / (U + LR)
        else:
            phi = PHI_E - PITCH / 2
        out.append((lam, phi, (120.0,) if lam > -LR else (60.0,)))
    for j in range(41):
        out.append((-LR, PHI_E - IMP - (PITCH / 2 - IMP) * j / 40, (120.0, 60.0)))
    for i in range(n + 1):
        lam = -LB + 2 * LB * i / n
        if lam <= -U:
            phi = PHI_E - PITCH / 2
        elif lam <= LR:
            phi = PHI_E - PITCH / 2 - IMP * (lam + U) / (U + LR)
        else:
            phi = PHI_E - PITCH
        out.append((lam, phi, (60.0,) if lam < LR else (120.0,)))
    for j in range(41):
        out.append((LR, PHI_E - PITCH / 2 - IMP - (PITCH / 2 - IMP) * j / 40, (120.0, 60.0)))
    return out


@lru_cache(None)
def sweeps():
    """레버 좌표로 옮긴 이 자리들: (닿는 이 — 틈 CLR, 그 밖의 이 — 틈 CLR_FAR)"""
    near, far = [], []
    for lam, phi, act in intended():
        for k in range(NT):
            a = (phi + 90 + PITCH * k) % 360
            if not 15 < a < 165:
                continue
            t = rot(tooth_at(a), -lam, *BV)
            (near if any(abs(a - c) < 14 for c in act) else far).append(t)
    return unary_union(near).buffer(CLR, 16), unary_union(far).buffer(CLR_FAR, 16)


@lru_cache(None)
def pallets():
    """(입구 팔레트, 출구 팔레트) — 레버 각 0 일 때"""
    sw = unary_union(sweeps())
    pick = lambda g: max(polys(g), key=lambda p: p.area)
    op = lambda g: pick(g.buffer(-1.0, 16).buffer(1.0, 16))     # 2 mm 보다 얇은 조각은 덜어 낸다
    en = op(pick(sector(BV, 11.0, 19.5, 195, 230).difference(sw)))
    ex = op(pick(sector(BV, 20.5, 30.0, 310, 345).difference(sw)))
    return en, ex


def bank_pin():
    return Point(BV[0], BANK_Y).buffer(PINR, 32)


@lru_cache(None)
def bank_window():
    """레버 좌표(각 0)에서 멈춤 핀이 지나는 자리: 레버 각 −LB~+LB 동안 핀 자리를 모은 부채꼴 창(양 끝에서 핀에 닿음)"""
    return unary_union([rot(bank_pin(), -lam, *BV) for lam in np.linspace(-LB, LB, 97)])


@lru_cache(None)
def lever_body():
    """레버(앞모습, 각 0): 허브 + 두 팔레트로 가는 팔 + 위로 뻗은 줄기(멈춤 핀 자리 좁음) + 갈래 홈 머리"""
    en, ex = pallets()
    hw = STEM_HW
    hub = Point(*BV).buffer(7.0, 64)
    arms = unary_union([unary_union([hub, en.buffer(0.01)]).convex_hull, unary_union([hub, ex.buffer(0.01)]).convex_hull])
    stem = box(BV[0] - hw, BV[1], BV[0] + hw, 97.0)
    head = Polygon([(BV[0] + x, y) for x, y in [(-6.0, 95.0), (6.0, 95.0), (10.0, 99.0), (10.0, DV[1] - 2.0), (-10.0, DV[1] - 2.0), (-10.0, 99.0)]])
    slot_bottom = DV[1] - RP - PINR - 0.6
    slot = unary_union([box(BV[0] - SLOT_W / 2, slot_bottom + SLOT_W / 2, BV[0] + SLOT_W / 2, DV[1]),
                        Point(BV[0], slot_bottom + SLOT_W / 2).buffer(SLOT_W / 2, 32)])
    body = unary_union([arms, stem, head]).difference(slot)
    body = body.difference(sweeps()[1]).difference(sweeps()[0]).difference(pin_sweep())
    body = body.buffer(-1.0, 16).buffer(1.0, 16)
    body = unary_union([body, en, ex]).difference(bank_window())
    g = max(polys(body), key=lambda p: p.area)
    return Polygon(g.exterior, [r for r in g.interiors])


@lru_cache(None)
def pin_sweep():
    """레버 좌표로 옮긴 충격 핀 자리(균형 바퀴 −180~180°)와 균형 바퀴 축의 부시 자리(반지름 3.6, 틈 0.3·0.6) —
    부시(앞 빔과 2칸 빔 사이 띄우개)가 레버와 같은 층에 있어 갈래 홈 머리 꼭대기를 부시 둘레만큼 덜어 낸다"""
    pins = [rot(imp_pin(b), -lever_of(b), *BV) for b in np.arange(-180, 180.1, 0.5)]
    ax = [rot(Point(*DV).buffer(BUSH_R, 32), -lam, *BV) for lam in np.arange(-LB, LB + 0.01, 0.5)]
    return unary_union([unary_union(pins).buffer(0.3, 16), unary_union(ax).buffer(0.6, 16)])


def lever_plan():
    return lever_body().difference(P.cross_hole(*BV))


def pal_at(beta):
    return rot(unary_union(pallets()), lever_of(beta), *BV)


def psi_of(t):
    """균형 바퀴 각(t = 0 에서 −BAMP)"""
    return -BAMP * math.cos(math.pi * t)


# ── 탈진기 계산(번호마다 같은 도구) ─────────────────────────────
EPS = 1e-3


def _over(a, b):
    return a.intersects(b) and a.intersection(b).area > EPS


def escape_sim(wheel_at_, pal_at_, psi_of_t, phi0, s, max_adv, n_per=240, periods=3, step=0.5, it=13):
    """진자 각은 시간표 ψ(t), 바퀴 각 φ 는 닿음에서. s: 추가 바퀴를 미는 쪽(+1 반시계).
    매 자세: 팔레트가 핀을 파고들면 겹치지 않을 만큼 되밀고(되튐), 아니면 닿을 때까지 나아간다. 닿지 않고 max_adv 를 넘으면 헛돎."""
    rows, phi, run, jam = [], phi0, False, False
    for i in range(n_per * periods + 1):
        t = 2.0 * i / n_per
        psi = psi_of_t(t)
        pal = pal_at_(psi)
        if _over(wheel_at_(phi), pal):
            lo, hi = 0.0, 0.25
            while _over(wheel_at_(phi - s * hi), pal):
                lo, hi = hi, hi * 2
                if hi > 40:
                    jam = True
                    break
            for _ in range(it):
                m = (lo + hi) / 2
                if _over(wheel_at_(phi - s * m), pal):
                    lo = m
                else:
                    hi = m
            phi -= s * hi
        else:
            m, hit = 0.0, False
            while m < max_adv:
                m2 = m + step
                if _over(wheel_at_(phi + s * m2), pal):
                    lo, hi = m, m2
                    for _ in range(it):
                        mm = (lo + hi) / 2
                        if _over(wheel_at_(phi + s * mm), pal):
                            hi = mm
                        else:
                            lo = mm
                    phi += s * lo
                    hit = True
                    break
                m = m2
            if not hit:
                run = True
                phi += s * max_adv
        rows.append((t, psi, phi))
    return rows, run, jam


def halves(rows, s, drop_thr=1.2, move=0.02):
    """흔들림(반 번 오감)마다: 나아간 각, 드롭 각과 그때 ψ, 잠김이 풀리는(나아가기 시작하는) ψ, 되튐"""
    ps = [r[1] for r in rows]
    amp = max(abs(p) for p in ps)
    ext = [i for i in range(1, len(rows) - 1) if (ps[i] - ps[i - 1]) * (ps[i + 1] - ps[i]) <= 0 and abs(ps[i]) > 0.99 * amp]
    ext = [0] + [i for j, i in enumerate(ext) if j == 0 or i - ext[j - 1] > 3]
    out = []
    for a, b in zip(ext, ext[1:]):
        seg = rows[a:b + 1]
        d = [s * (q[2] - p[2]) for p, q in zip(seg, seg[1:])]
        k = max(range(len(d)), key=lambda j: d[j])
        start = next((j for j in range(k) if d[j] > move), k)
        out.append(dict(adv=s * (seg[-1][2] - seg[0][2]), drop=d[k], psi_rel=seg[k + 1][1], psi_unl=seg[start][1],
                        impulse=sum(x for x in d[:k] if x > 0), recoil=-sum(x for x in d if x < 0), to=seg[-1][1]))
    return out



@lru_cache(None)
def simulate():
    return escape_sim(wheel_at, pal_at, psi_of, PHI_E + 3.0, -1, 30.0, n_per=480)


# ── 출력 부품 ─────────────────────────────────────────
DRUM_R, DRUM_L, FL_R = 6.0, 5.0, 8.0


@lru_cache(None)
def wheel_plan():
    teeth = [rot(tooth0(), 90 + PITCH * k) for k in range(NT)]
    return unary_union([Point(0, 0).buffer(R_HUB, 180)] + teeth).difference(P.cross_hole())


def _wheel_make():
    """이 난 판(뒷면이 프린터 바닥) 위에 끈 감는 북과 45° 끝 테"""
    import manifold3d as mf
    t = Z_LAYER[1] - Z_LAYER[0]
    disc = CM.prism(wheel_plan(), 0, t)
    drum = mf.Manifold.cylinder(DRUM_L + 0.01, DRUM_R, DRUM_R, 96).translate((0, 0, t - 0.01))
    fl = mf.Manifold.cylinder(2.0, DRUM_R, FL_R, 96).translate((0, 0, t + DRUM_L))
    return disc + drum + fl - CM.prism(P.cross_hole(), -1, t + DRUM_L + 3)


def _lever_make():
    return CM.prism(mv(lever_plan(), -BV[0], -BV[1]), 0, Z_LAYER[1] - Z_LAYER[0])


PARTS = [
    dict(file="296-escape-wheel.stl", label="탈진 바퀴(이 15개 + 끈 감는 북)", count=1, make=_wheel_make, probe=None),
    dict(file="296-pallet-lever.stl", label="팔레트 레버(닻 + 갈래 홈)", count=1, make=_lever_make, probe=None),
]

GUIDE = dict(
    principle="균형 바퀴가 크게 좌우로 돌 때, 축에 달린 2칸 빔의 충격 핀이 한가운데에서만 레버 끝 갈래 홈에 들어가 레버를 반대쪽으로 툭 젖혀요. "
              "레버 아래 닻의 두 팔레트가 번갈아 바퀴 이 사이로 들어갔다 나오며, 한 번 젖힐 때마다 바퀴가 반 칸(12°)씩 가요. "
              "이가 팔레트 끝 비탈을 밀고 나가면서 레버를 통해 균형 바퀴를 살짝 밀어 줘요. 핀이 홈을 떠난 동안 레버는 멈춤 핀에 기대 있고 바퀴도 멈춰 있어요.",
    lego=[("frame11x15", 1, "세움"), ("beam15", 2, "세로 받침 앞·뒤"), ("pin3", 1, "세로 받침 아래 끝(앞·틀·뒤 꿰기)"),
          ("pin", 4, "멈춤 핀 1, 충격 핀 1, 발 2"), ("axle6", 1, "바퀴 축"), ("axle5", 1, "레버 축"), ("axle7", 1, "균형 바퀴 축"),
          ("beam2", 1, "충격 핀 받침(십자 구멍이 축에)"), ("wheel_big", 1, "균형 바퀴"), ("bush", 3, "막이 2, 띄우개 1"),
          ("beam7", 2, "발(틀 밑에 앞뒤로)")],
    buy=[("끈", "40 cm"), ("고리 추 50 g", "1개")],
    steps=[
        "11×15 틀(하늘색)을 세워요(긴 변이 세로). 아랫변·윗변 구멍은 왼쪽부터 1~11번이고 홀수 번만 앞뒤로 뚫려 있어요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 둘을 앞뒤로 눕혀 발로 끼워요.",
        "아랫변 7번에 3칸 핀(파랑)을 꽂고 15칸 빔(검정) 둘을 틀 뒤와 앞에 세로로 대어 1번 구멍을 핀에 끼워요(세로 빔 구멍은 아래부터 1~15번). 7칸 축(노랑)을 뒤에서 뒤 빔 15번 → 윗변 7번 → 앞 빔 15번으로 꽂아 위 끝도 잡아요.",
        "앞 빔 12번 구멍에 핀(검정)을 앞으로 반 나오게 꽂아요(멈춤 핀). 6칸 축(빨강)에 부시를 끼워 뒤에서 세로 빔들의 6번 구멍으로 꽂고, 앞에 탈진 바퀴를 북이 앞을 보게 끼워요.",
        "5칸 축(연회색)을 뒤에서 세로 빔들의 11번 구멍으로 꽂고, 팔레트 레버를 줄기의 창에 멈춤 핀이 들어가게 끼운 뒤 부시로 막아요. 레버를 좌우로 밀면 창 끝이 멈춤 핀에 닿아 멈춰요.",
        "앞으로 나온 7칸 축에 부시 → 2칸 빔(하늘색, 십자 구멍이 축에) → 큰 바퀴(균형 바퀴)를 끼워요. 2칸 빔의 둥근 구멍에 핀(검정)을 뒤로 나오게 꽂으면 충격 핀이에요(레버 갈래 홈 높이).",
        "북에 끈을 묶어 앞에서 볼 때 반시계로 감고(끈이 북 오른쪽으로 내려오게) 50 g 추를 걸어요. 앞 발을 책상 모서리 밖으로 2 cm 쯤 내밀어 끈이 책상 밖으로 늘어지게 하고 발 뒤쪽을 책으로 눌러 둔 뒤, 균형 바퀴를 손으로 좌우로 반 바퀴쯤씩 흔들어요.",
    ],
    ask=["균형 바퀴를 한 번 오른쪽으로, 한 번 왼쪽으로 돌릴 때 바퀴는 몇 도씩 갈까요? 균형 바퀴를 조금만(30° 쯤) 흔들면 어떻게 될까요?",
         "충격 핀이 갈래 홈에서 나와 있는 동안 레버는 왜 움직이지 않을까요? 멈춤 핀을 빼면 무슨 일이 생길까요?"],
    note="탈진 바퀴는 이 난 판(뒷면)을 프린터 바닥에 대고 뽑아요(북이 위로, 끝 테는 45° 비탈). 레버는 한 장짜리 판이라 눕혀서 뽑아요. "
         "팔레트 모서리와 이끝이 닿는 곳이니 가장자리 다듬기(엘리펀트 풋)를 줄이고, 뽑은 뒤 팔레트 면을 사포로 매끈하게 해 주세요.",
    common=[],
    simplify=["실제 시계는 균형 바퀴에 가는 머리카락 태엽(헤어스프링)이 있어 저절로 되돌아와요. 여기서는 큰 바퀴(균형 바퀴)를 손으로 좌우로 흔들어요(태엽 없음).",
              "책의 탈진 바퀴는 앞으로 기운 뾰족한 톱날 이 20개예요. 뾰족한 이끝은 출력하면 부러지기 쉬워서, 굵은 살 끝에 둥근 이끝(폭 3.2 mm)을 단 이 15개로 했어요(이 간격 14 mm).",
              "책의 원판 D 대신 상자의 2칸 빔(한쪽 십자 구멍)을 균형 바퀴 축에 끼우고, 둥근 구멍에 꽂은 레고 핀을 충격 핀으로 써요(축에서 8 mm).",
              "책의 물고기 꼬리 C 자리에 따로 균형추를 달지 않았어요. 레버가 멈추는 자리는 세로 빔 12번 구멍에 꽂은 멈춤 핀 하나가 레버 줄기의 부채꼴 창 양 끝에 닿아 정해요(책은 핀 두 개가 줄기 바깥에 있어요). 안전 장치(가드 핀)는 없어서, 균형 바퀴를 너무 작게 흔들면 핀이 갈래 홈 바깥을 칠 수 있어요.",
              "탈진 바퀴, 레버 축, 균형 바퀴 축을 세로 15칸 빔 한 줄에 두었어요(곧은 줄 레버 탈진기). 책 그림과 같은 짜임이에요.",
              "11×15 틀의 옆 변·윗변 짝수 번 구멍은 옆으로 뚫려 있어 가로 빔을 꿸 수 없어요. 그래서 15칸 빔을 세로로 대어 세 축을 받치고, 틀 밑에 7칸 빔 두 개를 발로 달았어요. "
              "추가 앞에 매달려 앞으로 넘어지려 하니 발 뒤쪽을 책으로 눌러 주세요.",
              "태엽통 대신 끈과 50 g 추가 바퀴를 돌려요."],
)


# ── 3D 자리(틀 좌표: x 오른쪽, y 뒤, z 위, 틀 앞면 y 0) — 구멍 방향·겹침 검사와 단계 그림(steps/m296.py)이 함께 쓴다 ──
# 앞뒤 층(앞모습 z, 틀 앞면 0): 뒤 세로 빔 −16~−8 · 틀 −8~0 · 앞 세로 빔 0~8 → 바퀴 이·레버 8.3~15.3 → 바퀴 북 ~20.3(끝 테 ~22.3)
#   레버 축: 레버 앞 부시 15.5~23.5. 균형 바퀴 축: 부시 8~16(레버 층, 갈래 홈 머리를 그만큼 덜어 냄) → 2칸 빔 16~24 → 큰 바퀴 25~39(반지름 44, 아래 끝 높이 68 — 앞층이 비어 있어 아무것에도 안 닿음).
FR_T = HOL.THICK
FRAME = HOL.Frame("frame11x15", at=(0.0, FR_T / 2, 0.0), i="+x", j="+z")   # 세운 11×15 틀(긴 변이 세로, 구멍 축 y)
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FR_T / 2
FOOT_Y = (FOOT_YC - 3 * STUD, FOOT_YC + 3 * STUD)  # 7칸 빔 끝 구멍(가운데 구멍이 핀)
FOOT_TOP = -FR_T / 2
FOOT_Z = FOOT_TOP - FR_T / 2
FOOT_PIN = (FOOT_TOP - FR_T, FOOT_TOP + FR_T)
FLOOR = FOOT_TOP - FR_T
BEAM_FRONT, BEAM_BACK = (-FR_T, 0.0), (FR_T, 2 * FR_T)
BEAM_Z = (0.0, 14 * STUD)
AX_WC = ("axle6", -3 * FR_T, 3 * FR_T)            # 바퀴 축: 뒤 부시 ~ 북 앞(끝 테 앞 1.7 mm 나옴)
WC_BACK = ("bush", -3 * FR_T, -2 * FR_T)
AX_BV = ("axle5", -2 * FR_T, 3 * FR_T)            # 레버 축: 뒤 빔 뒤 ~ 앞 부시
BV_BUSH = ("bush", Z_LAYER[1] + 0.2, Z_LAYER[1] + 0.2 + STUD)
AX_DV = ("axle7", -2 * FR_T, 5 * FR_T)            # 균형 바퀴 축: 뒤 빔 뒤 ~ 큰 바퀴 앞
DV_BUSH = ("bush", FR_T, 2 * FR_T)
Z_B2 = (2 * FR_T, 3 * FR_T)                       # 2칸 빔
Z_BIG = (3 * FR_T + 1.0, 3 * FR_T + 15.0)         # 큰 바퀴(균형 바퀴 Ø88, 폭 14)
BAL_R = 44.0                                      # 큰 바퀴 반지름(49295, 43.9)
Z_IMP = (FR_T, 3 * FR_T)                          # 충격 핀(2칸): 2칸 빔 + 뒤로 한 칸(갈래 홈 층)
Z_BANK = (0.0, 2 * FR_T)                          # 멈춤 핀(2칸): 앞 빔 + 앞으로 한 칸(레버 창 층)
STRING_Z = Z_LAYER[1] + DRUM_L / 2


def W(x, y, z=0.0):
    """앞모습 (x, y, 앞으로 z) → 틀 좌표 (x, y 뒤, z 위)"""
    return (float(x), float(-z), float(y))


def _to_world(m, c, z0):
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (c[0], -z0, c[1])))


def wheel_world(phi):
    return _to_world(_wheel_make().rotate((0, 0, phi)), WC, Z_LAYER[0])


def lever_world(beta):
    return _to_world(_lever_make().rotate((0, 0, lever_of(beta))), BV, Z_LAYER[0])


def imp_center(beta):
    return (DV[0] + RP * math.sin(math.radians(beta)), DV[1] - RP * math.cos(math.radians(beta)))


def pose():
    """단계 그림 자세(균형 바퀴 각, 바퀴 각): 균형 바퀴가 왼쪽 끝 쪽에 있어 레버가 멈춤 핀에 기댄 때"""
    rows = simulate()[0]
    sub = rows[len(rows) // 3: len(rows) // 3 + 121]
    t, b, phi = min(sub, key=lambda r: r[1])
    return b, phi


def inserts():
    out = [("세로 빔 3칸 핀(아래)", ("아랫변", BEAM_N), "y"), ("균형 바퀴 축(윗변)", ("윗변", BEAM_N), "y")]
    out += [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]
    return out


def _beam_solid(x, ys, z0, n):
    b = SD.box((x - 3.6, ys[0], z0 - 3.6), (x + 3.6, ys[1], z0 + (n - 1) * STUD + 3.6))
    for k in range(n):
        b = b - SD.cylinder((x, ys[0] - 1, z0 + k * STUD), (x, ys[1] + 1, z0 + k * STUD), 2.45)
    return b


def _foot_solid(x):
    b = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_Z - FR_T / 2), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
    for k in range(7):
        y = FOOT_Y[0] + STUD * k
        b = b - SD.cylinder((x, y, FOOT_Z - 5), (x, y, FOOT_Z + 5), 2.45)
    return b


def _beam2_solid(beta):
    """2칸 빔(십자 구멍이 축, 둥근 구멍이 충격 핀): 납작한 상자를 두 구멍 둘레만큼"""
    c0, c1 = DV, imp_center(beta)
    g = LineString([c0, c1]).buffer(3.6, 16).difference(Point(*c1).buffer(2.45, 24)).difference(Point(*c0).buffer(2.45, 24))
    return _to_world(CM.prism(g, 0, STUD), (0.0, 0.0), Z_B2[0])


def solids3d():
    """[(이름, 입체, 꿴 축 이름 또는 None)]"""
    beta, phi = pose()
    s = [("틀", SD.frame(FRAME), None)]
    s += [("앞 세로 빔", _beam_solid(BEAM_X, BEAM_FRONT, 0.0, 15), None), ("뒤 세로 빔", _beam_solid(BEAM_X, BEAM_BACK, 0.0, 15), None)]
    s.append(("3칸 핀(아래)", SD.cylinder((BEAM_X, BEAM_FRONT[0], 0.0), (BEAM_X, BEAM_BACK[1], 0.0), 2.4), None))
    for x in FOOT_X:
        s += [(f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4), None),
              (f"발 빔 x{x:.0f}", _foot_solid(x), None)]
    for name, c, ax, tag in (("바퀴 축", WC, AX_WC, "wc"), ("레버 축", BV, AX_BV, "bv"), ("균형 바퀴 축", DV, AX_DV, "dv")):
        s.append((name, SD.axle(W(*c, ax[1]), W(*c, ax[2])), tag))
    for c, (k, z0, z1), tag in ((WC, WC_BACK, "wc"), (BV, BV_BUSH, "bv"), (DV, DV_BUSH, "dv")):
        s.append((f"부시 {tag}", SD.tube(W(*c, z0), W(*c, z1), BUSH_R), tag))
    s.append(("멈춤 핀", SD.cylinder(W(BV[0], BANK_Y, Z_BANK[0]), W(BV[0], BANK_Y, Z_BANK[1]), 2.4), None))
    s.append(("충격 핀", SD.cylinder(W(*imp_center(beta), Z_IMP[0]), W(*imp_center(beta), Z_IMP[1]), 2.4), "imp"))
    s.append(("2칸 빔", _beam2_solid(beta), "dv"))
    s.append(("큰 바퀴", SD.tube(W(*DV, Z_BIG[0]), W(*DV, Z_BIG[1]), BAL_R), "dv"))
    s.append(("탈진 바퀴", wheel_world(phi), "wc"))
    s.append(("팔레트 레버", lever_world(beta), "bv"))
    return s


def check3d():
    sol = solids3d()
    axles = {"바퀴 축", "레버 축", "균형 바퀴 축"}
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, b = sol[i], sol[j]
            names = {a[0], b[0]}
            if names == {"탈진 바퀴", "팔레트 레버"}:
                continue        # 이 × 팔레트는 위 2D 움직임 계산에서 봄
            if a[2] and a[2] == b[2] and names & axles:
                continue        # 축 ↔ 그 축에 꿴 부품(십자 구멍)
            if names in ({"충격 핀", "2칸 빔"},):
                continue        # 충격 핀은 2칸 빔 둥근 구멍에 꽂힘(구멍 뚫어 둠 — 어림 모서리)
            v, hit = SD.overlap(a[1], b[1])
            worst = max(worst, v)
            if hit:
                bad.append(f"{a[0]}↔{b[0]} {v:.2f}")
    f0 = -(FOOT_Y[0] - 3.6)
    ax_ok = (AX_WC[1] <= WC_BACK[1] + 0.01 and AX_WC[2] >= Z_LAYER[1] + DRUM_L and AX_BV[1] <= -2 * FR_T and AX_BV[2] >= BV_BUSH[2] - 1
             and AX_BV[2] < Z_BIG[0] and AX_DV[1] <= -2 * FR_T and AX_DV[2] >= Z_BIG[1] - 1)
    return [
        FRAME.check_row(inserts(), "틀 면에 수직으로 꽂는 3칸 핀·축은 앞뒤로 뚫린 구멍에, 발 핀은 위아래로 뚫린 옆 구멍에"),
        ("겹침 0(입체): 틀·세로 빔·핀·발·축·부시·2칸 빔·큰 바퀴·출력 부품", not bad,
         "; ".join(bad) if bad else f"입체 {len(sol)}개 짝마다 겹친 부피 최대 {worst:.3f} mm³"),
        ("축 길이: 바퀴 축 6칸 / 레버 축 5칸(앞 끝이 큰 바퀴에 안 닿음) / 균형 바퀴 축 7칸", ax_ok,
         f"z {AX_WC[1]:.0f}~{AX_WC[2]:.0f} / {AX_BV[1]:.0f}~{AX_BV[2]:.0f}(큰 바퀴 뒷면 {Z_BIG[0]:.0f}) / {AX_DV[1]:.0f}~{AX_DV[2]:.0f}"),
        ("핀 길이: 세로 빔 3칸 핀 = 뒤 빔 + 틀 + 앞 빔 / 멈춤·충격 핀 2칸 = 빔 + 레버 층", BEAM_BACK[1] - BEAM_FRONT[0] == 3 * STUD
         and Z_BANK[1] - Z_BANK[0] == 2 * STUD and Z_IMP[1] - Z_IMP[0] == 2 * STUD and Z_IMP[0] <= Z_LAYER[0] and Z_BANK[1] >= Z_LAYER[1],
         f"{BEAM_BACK[1] - BEAM_FRONT[0]:.0f} / 멈춤 핀 z {Z_BANK[0]:.0f}~{Z_BANK[1]:.0f}, 충격 핀 z {Z_IMP[0]:.0f}~{Z_IMP[1]:.0f}(레버 층 {Z_LAYER[0]}~{Z_LAYER[1]})"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음 / 균형 바퀴가 바닥에 안 닿음", f0 >= Z_LAYER[1] and FOOT_X[1] - FOOT_X[0] >= 6 * STUD and DV[1] - BAL_R > FLOOR + 1,
         f"발 앞 끝 z {f0:.1f}(끈 z {STRING_Z:.1f}: 앞 발을 책상 밖으로 내밀어 끈이 늘어지게), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm, 큰 바퀴 아래 끝 높이 {DV[1] - BAL_R:.0f}"),
    ]


# ── 검사 ─────────────────────────────────────────────
def check():
    rows, run, jam = simulate()
    hs = halves(rows, -1, move=0.1)[1:]
    adv = [h["adv"] for h in hs]
    to_r = [h for h in hs if h["to"] > 0]     # 균형 바퀴가 반시계로 감 → 레버가 시계로(입구가 놓음)
    to_l = [h for h in hs if h["to"] < 0]
    rel_en = lever_of(to_r[0]["psi_rel"])
    rel_ex = lever_of(to_l[0]["psi_rel"])
    unl_en = lever_of(to_r[0]["psi_unl"])
    unl_ex = lever_of(to_l[0]["psi_unl"])
    lock_ex = -rel_en - (-unl_ex)            # 출구에 내려앉은 레버 각 ~ 출구가 풀리는 레버 각
    lock_en = rel_ex - unl_en
    ov = max(wheel_at(phi, False).intersection(pal_at(b)).area for t, b, phi in rows[::4])
    # 레버 몸통(팔레트 빼고) ↔ 이: 모든 자세
    en, ex = pallets()
    body_only = lever_body().difference(unary_union([en, ex]).buffer(0.3))
    ov_body = max(wheel_at(phi, False).intersection(rot(body_only, lever_of(b), *BV)).area for t, b, phi in rows[::4])
    # 충격 핀 ↔ 레버: 모든 균형 바퀴 각(−180~180)
    ov_pin = max(imp_pin(b).intersection(rot(lever_plan(), lever_of(b), *BV)).area for b in np.arange(-180, 180.1, 0.5))
    # 핀이 홈에 든 동안 홈 벽에 닿아 있음(틈 0.3 안)
    be = beta_engage()
    hold = max(imp_pin(b).distance(rot(lever_plan(), lever_of(b), *BV)) for b in np.arange(-be + 3, be - 3 + 0.01, 1.0))
    # 멈춤 핀(창 속) ↔ 레버
    bank = bank_pin()
    gb = [rot(lever_body(), s * LB, *BV).distance(bank) for s in (1, -1)]
    ovb = max(rot(lever_body(), lam, *BV).intersection(bank).area for lam in np.arange(-LB, LB + 0.01, 0.5))
    win_wall = lever_body().exterior.distance(bank_window())
    axle_d = min(rot(lever_body(), lam, *BV).distance(Point(*DV)) for lam in np.arange(-LB, LB + 0.01, 0.5)) - BUSH_R
    hole_wall = P.cross_hole(*BV).distance(bank_window())
    hub_gap = min(rot(lever_body(), lam, *BV).distance(Point(*WC).buffer(R_HUB)) for lam in (-LB, 0, LB))
    tip_gap = 2 * RT * math.sin(math.radians(PITCH / 2)) - 2 * RHO
    thin = thin_area(lever_body())
    return [
        ("한 번 흔들릴 때 바퀴가 반 칸(12°)씩 감", all(abs(a - PITCH / 2) < 0.05 for a in adv) and not run and not jam,
         " / ".join(f"{a:.2f}°" for a in adv[:4]) + (" (헛돎)" if run else "") + (" (걸림)" if jam else "")),
        ("균형 바퀴 한 번 오감에 이 하나(24°)", abs(adv[0] + adv[1] - PITCH) < 0.1, f"{adv[0] + adv[1]:.2f}°"),
        ("핀이 홈에 든 균형 바퀴 각(그 밖에서는 레버가 멈춤 핀에)", 20 < be < 60, f"±{be:.1f}° (레버 ±{LB:.0f}°)"),
        ("풀림 레버 각(입구 / 출구)", True, f"입구 {unl_en:+.2f}°, 출구 {unl_ex:+.2f}° (멈춤 핀 ±{LB:.0f}°)"),
        ("놓는 레버 각(입구 / 출구)", True, f"입구 {rel_en:+.2f}°, 출구 {rel_ex:+.2f}°"),
        ("잠김 각(이가 잠금면에 내려앉고 ~ 풀릴 때까지 레버 각)", lock_en > 1.5 and lock_ex > 1.5, f"입구 {lock_en:.2f}°, 출구 {lock_ex:.2f}° (팔레트 자리에서 약 {math.radians(min(lock_en, lock_ex)) * 20:.1f} mm)"),
        ("드롭(놓인 뒤 툭 가는 바퀴 각)", all(h["drop"] < 8 for h in hs), f"입구가 놓을 때 {to_r[0]['drop']:.2f}°, 출구가 놓을 때 {to_l[0]['drop']:.2f}°"),
        ("충격(팔레트 비탈에서 가는 바퀴 각)", all(h["impulse"] > 4 for h in hs), f"입구 {to_r[0]['impulse']:.2f}°, 출구 {to_l[0]['impulse']:.2f}°"),
        ("잠긴 동안 되튐(거의 없음)", max(h["recoil"] for h in hs) < 0.5, f"최대 {max(h['recoil'] for h in hs):.3f}°"),
        ("겹침 0: 이 × 팔레트 / 이 × 레버 몸통", ov < 1e-2 and ov_body < 1e-2, f"{ov:.4f} / {ov_body:.4f} mm²"),
        ("겹침 0: 충격 핀 × 레버(균형 바퀴 −180~180°)", ov_pin < 0.05, f"{ov_pin:.4f} mm²"),
        ("핀이 홈에 든 동안 홈 벽이 핀을 잡음(틈 0.4 mm 안)", hold <= 0.4, f"가장 먼 때 {hold:.2f} mm"),
        ("멈춤 핀(줄기 창 속)에 레버가 ±12° 에서 닿고 그 안에서는 겹치지 않음", max(gb) < 0.05 and ovb < 0.05, f"틈 {gb[0]:.2f} / {gb[1]:.2f} mm, 겹침 {ovb:.3f} mm²"),
        ("창 둘레 살 두께(창 ~ 레버 바깥)", win_wall >= 2.0, f"{win_wall:.2f} mm"),
        ("갈래 홈 머리 ↔ 균형 바퀴 축의 부시(같은 층)", axle_d >= 0.4, f"{axle_d:.2f} mm"),
        ("살 두께: 레버 축 십자 구멍 ~ 멈춤 핀 창", hole_wall >= 2.0, f"{hole_wall:.2f} mm"),
        ("레버 ↔ 바퀴 원판", hub_gap >= 1.0, f"{hub_gap:.1f} mm"),
        ("이끝 사이 빈칸(이 간격 6 mm 이상)", tip_gap >= 6, f"{tip_gap:.1f} mm(이끝 폭 {2 * RHO:.1f})"),
        ("살 두께: 레버에 2 mm 보다 얇은 곳", thin < 0.8, f"넓이 {thin:.2f} mm²"),
    ] + check3d()


# ── 그림 ─────────────────────────────────────────────
def scene(f, beta, phi, full=True):
    lam = lever_of(beta)
    if full:
        fr, bot, left, right, top = frame(11, 15, 0, 0)
        f.lego(fr, "frame11x15", 0.9)
        g, pts = beam(15, BEAM_X, 0, 90)
        f.lego(g, "beam15", 0.95)
        f.lego(Point(BEAM_X, 0).buffer(2.4, 24), "pin3", 1.0, 0.9)
        for x in FOOT_X:
            f.lego(box(x - 3.6, -12, x + 3.6, -4), "beam7", 0.9)
    f.pin(BV[0], BANK_Y)
    f.path(Point(*WC).buffer(DRUM_R, 64), "none", C["part_s"], 0.8, dash="3 2")
    f.printed(rot(mv(wheel_plan(), *WC), phi, *WC), 0.85)
    f.axle(*WC, phi, key="axle6")
    f.printed(rot(lever_plan(), lam, *BV), 0.9, "hp2", 1.2)
    f.axle(*BV, lam, key="axle5")
    if full:
        f.lego(Point(*DV).buffer(BAL_R, 96).difference(Point(*DV).buffer(30, 96)), "wheel_big", 0.35, 0.9)
    g2, _ = beam(2, DV[0], DV[1], -90 + beta)
    f.lego(g2, "beam2", 0.8, 1.0)
    f.lego(imp_pin(beta), "pin", 1.0, 0.9)
    f.axle(*DV, beta, key="axle7")


def zoom(f, px, py, beta, phi, title, s=3.3):
    """(px, py) 왼쪽 위 픽셀. 바퀴 윗부분 ~ 갈래 홈까지"""
    x0, y0, x1, y1 = BV[0] - 32, 52, BV[0] + 32, 116
    f.at(px - x0 * s, py + y1 * s, s)
    win = box(x0, y0, x1, y1)
    f.raw(f'<rect x="{px:.0f}" y="{py:.0f}" width="{(x1 - x0) * s:.0f}" height="{(y1 - y0) * s:.0f}" fill="#f8fafc" stroke="#cbd5e1"/>')
    f.printed(rot(mv(wheel_plan(), *WC), phi, *WC).intersection(win), 0.85)
    f.printed(rot(lever_plan(), lever_of(beta), *BV).intersection(win), 0.95, "hp2", 1.1)
    f.pin(BV[0], BANK_Y)
    g2, _ = beam(2, DV[0], DV[1], -90 + beta)
    f.lego(g2.intersection(win), "beam2", 0.6, 0.8)
    f.lego(imp_pin(beta).intersection(win), "pin", 1.0, 0.9)
    f.text(px + (x1 - x0) * s / 2, py + (y1 - y0) * s + 16, title, "s", px=True)


def draw():
    out = []
    en, ex = pallets()
    # ── 부품 그림 ──
    f = Fig(860, 520)
    f.text(20, 32, "296 레버 탈진기 — 탈진 바퀴 1개, 팔레트 레버 1개 뽑기(충격 핀 받침은 상자의 2칸 빔)", "h", "start", px=True)
    f.at(210, 250, 4.0)
    f.printed(wheel_plan())
    f.path(Point(0, 0).buffer(DRUM_R, 64), "none", C["part_s"], 0.9, dash="3 2")
    f.path(Point(0, 0).buffer(FL_R, 64), "none", C["part_s"], 0.9, dash="3 2")
    cross_mark(f, 0, 0)
    a = 90 + PITCH
    f.label(*polar((0, 0), RT - RHO, a), -44, 44, f"둥근 이끝(폭 {2 * RHO:.1f}) × {NT}", "start")
    f.dimension(0, 0, *polar((0, 0), RT, 90 - PITCH * 2), "", (0, 0))
    f.text(*polar((0, 0), RT / 2 + 3, 90 - PITCH * 2 + 8), f"{RT:.1f}", "s")
    f.label(DRUM_R * 0.7, -DRUM_R * 0.7, 26, -42, f"앞: 끈 감는 북 Ø{2 * DRUM_R:.0f}(점선)", "start")
    f.text(0, -RT - 8, f"앞에서 본 바퀴(이 층 두께 7, 이 간격 {2 * RT * math.sin(math.radians(PITCH / 2)):.1f})", "s")
    f.at(650, 250, 4.0)
    f.printed(mv(lever_plan(), -BV[0], -BV[1]), 0.95, "hp2", 1.1)
    cross_mark(f, 0, 0)
    ce, cx = en.representative_point(), ex.representative_point()
    f.label(ce.x - BV[0], ce.y - BV[1], -24, -26, "입구 팔레트", "end")
    f.label(cx.x - BV[0], cx.y - BV[1], 26, -26, "출구 팔레트", "start")
    f.label(0, DV[1] - RP - BV[1] + 2, 16, 40, "갈래 홈(폭 5.4)", "start")
    f.label(STEM_HW - 2.0, BANK_Y - BV[1], 18, 18, "멈춤 핀이 드나드는 창(양 끝 = 멈춤)", "start")
    f.label(1, 1, -20, 8, "십자 구멍(레버 축)", "end")
    f.text(0, -36, "레버(두께 7, 눕혀 뽑기)", "s")
    notes(f, 455, ["팔레트 모양은 계산으로 깎았어요: 「잠김 → 충격 → 드롭」 동안 이가 지나가는 자리를 덩어리에서 덜어 낸 나머지예요.",
                   "그래서 잠금면은 레버 축을 중심으로 한 원호에 가깝고(잠긴 동안 바퀴가 되밀리지 않음), 끝의 비탈이 충격면이에요."])
    out.append(f.save("296-parts.svg", "296 레버 탈진기 부품 그림"))

    # ── 조립 그림 ──
    rows, run, jam = simulate()
    hs = halves(rows, -1, move=0.1)[1:]
    f = Fig(900, 1000)
    f.text(20, 32, "296 조립 — 앞에서 본 모습(균형 바퀴는 비쳐 보이게). 세 축이 세로 15칸 빔 한 줄에", "h", "start", px=True)
    f.at(150, 590, 3.4)
    i0 = len(rows) // 2 + 40
    t, b, phi = rows[i0]
    scene(f, b, phi)
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    hole_numbers(f, bot, dy=-7.0)
    f.label(BEAM_X + 3.6, 20, 96, 26, "15칸 빔 앞·뒤(세로): 6번 바퀴 축, 11번 레버 축, 15번 균형 바퀴 축", "start")
    f.label(BEAM_X, 0, 96, -2, "아랫변 7번 3칸 핀(위 끝은 윗변 7번을 지나는 균형 바퀴 축)", "start")
    f.label(BV[0], BANK_Y, 96, 92, "멈춤 핀(세로 빔 12번, 레버 창 속)", "start")
    f.label(FOOT_X[1], -8, 96, -14, "발: 7칸 빔 둘(아랫변 2번·10번 핀)", "start")
    f.label(DV[0] + 20, DV[1] + 20, 96, 140, "큰 바퀴(균형 바퀴, 7칸 축)", "start")
    f.label(WC[0] + DRUM_R, WC[1], 96, 10, "끈 → 50 g 추(북 오른쪽으로 내려옴)", "start")
    f.line(WC[0] + DRUM_R, WC[1] - 2, WC[0] + DRUM_R, -12, "arr", False, True)
    f.arc_arrow(WC[0], WC[1], RT + 4, 60, 20)
    sub = rows[len(rows) // 3: len(rows) // 3 + 121]
    def pick(fn):
        return min(sub, key=fn)
    be = beta_engage()
    h_r = next(h for h in hs if h["to"] > 0)
    stages = [(pick(lambda r: r[1]), "① 왼쪽 끝: 레버가 멈춤 핀에, 입구가 잠금"),
              (pick(lambda r: abs(r[1] - (h_r["psi_rel"] - 6)) + (1e3 if r[1] < -170 else 0)), "② 핀이 홈에서 레버를 젖힘(충격)"),
              (pick(lambda r: -r[1]), "③ 오른쪽 끝: 반 칸 가서 출구가 잠금")]
    for j, (r, title) in enumerate(stages):
        zoom(f, 30 + j * 290, 660, r[1], r[2], title)
    y = notes(f, 912, [
        f"계산(균형 바퀴를 ±{BAMP:.0f}° 흔들 때): 한 번 흔들릴 때마다 바퀴가 " + " / ".join(f"{h['adv']:.2f}°" for h in hs[:2]) + " 가요(반 칸 = 12°).",
        f"충격 핀은 균형 바퀴가 가운데 ±{be:.0f}° 안일 때만 홈에 들어 있어요. 그 밖에서는 레버가 멈춤 핀(±{LB:.0f}°)에 기대고 바퀴는 잠겨 있어요.",
        "층(뒤 → 앞): 뒤 세로 빔 → 틀 → 앞 세로 빔 → 레버·바퀴 이(같은 높이, 멈춤 핀이 레버 창에 듦) → 바퀴 북 / 부시 → 2칸 빔(충격 핀이 뒤로 나와 홈에 듦) → 큰 바퀴.",
    ])
    f.table(20, y + 12, lego_rows(GUIDE["lego"]) + [("buy", "끈", "40 cm"), ("buy", "고리 추 50 g", "1개"),
                                                    ("print", "탈진 바퀴", "1개", wheel_plan()), ("print", "팔레트 레버", "1개", mv(lever_plan(), -BV[0], -BV[1]))])
    out.append(f.save("296-assembly.svg", "296 레버 탈진기 조립 그림"))
    return out
