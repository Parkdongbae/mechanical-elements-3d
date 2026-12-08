# 296 레버 탈진기 — 균형 바퀴 축의 작은 핀(충격 핀)이 흔들림 한가운데에서만 레버 끝 홈 E 에 들어가 레버를 툭 젖힌다.
# 레버 가운데 닻의 두 팔레트(입구·출구)가 번갈아 탈진 바퀴 이 사이로 들어가고 나오며, 한 번 젖힐 때마다 바퀴가 반 칸(12°)씩 시계 방향으로 간다.
# 핀이 홈을 떠난 동안 레버는 멈춤 핀(뱅킹)에 기대 있고, 바퀴는 팔레트 잠금면에 걸려 멈춰 있다. 바퀴는 끈에 매단 50 g 추가 돌린다.
# 설계표: docs/mm507-sheets/296.md (균형 바퀴 각만 시간표, 레버 각은 핀과 홈의 기하, 바퀴 각은 이와 팔레트가 닿는 데서)
# 팔레트 모양은 「뜻한 움직임(잠김 → 충격 → 드롭)」 동안 이가 지나가는 자리를 덩어리에서 깎아 내어 만든다(n211 과 같은 방법).
# 좌표(mm): 11×15 틀을 세운 앞모습, 왼쪽 아래 구멍이 (0,0). z 는 틀 앞면이 0, 앞으로 +.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403
from shapely.geometry import MultiPolygon

NO = 296
NAME = "레버 탈진기"

WC = (40.0, 40.0)          # 탈진 바퀴 축: 가로 빔(왼변·오른변 6번 높이) 6번 구멍
BV = (40.0, 80.0)          # 레버 축: 가로 빔(11번 높이) 6번 구멍
DV = (40.0, 112.0)         # 균형 바퀴 축: 윗변 6번 구멍
BANK_Y = 88.0              # 멈춤 핀 빔(12번 높이) — 5번·7번 구멍에 핀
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


def bank_hw():
    """멈춤 핀(빔 5·7번)에 레버 각 ±LB 에서 닿는 레버 줄기 반폭"""
    q = rot(Point(DV[0] - 8.0, BANK_Y), -LB, *BV)
    return abs(q.x - BV[0]) - PINR


@lru_cache(None)
def lever_body():
    """레버(앞모습, 각 0): 허브 + 두 팔레트로 가는 팔 + 위로 뻗은 줄기(멈춤 핀 자리 좁음) + 갈래 홈 머리"""
    en, ex = pallets()
    hw = bank_hw()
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
    body = unary_union([body, en, ex])
    g = max(polys(body), key=lambda p: p.area)
    return Polygon(g.exterior, [r for r in g.interiors])


@lru_cache(None)
def pin_sweep():
    """레버 좌표로 옮긴 충격 핀 자리(균형 바퀴 −180~180°)와 균형 바퀴 축 자리(틈 0.3·0.6)"""
    pins = [rot(imp_pin(b), -lever_of(b), *BV) for b in np.arange(-180, 180.1, 0.5)]
    ax = [rot(Point(*DV).buffer(2.56, 32), -lam, *BV) for lam in np.arange(-LB, LB + 0.01, 0.5)]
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
    lego=[("frame11x15", 1, "세움"), ("beam11", 6, "가로 받침 앞·뒤 2쌍, 멈춤 핀 빔, 윗변 앞"), ("pin", 8, "빔 4, 멈춤 핀 2, 충격 핀 1, 남는 것 1"),
          ("pin3", 4, "가로 받침 앞·틀·뒤 꿰기"), ("axle6", 1, "바퀴 축"), ("axle5", 1, "레버 축"), ("axle7", 1, "균형 바퀴 축"),
          ("beam2", 1, "충격 핀 받침(십자 구멍이 축에)"), ("wheel_big", 1, "균형 바퀴"), ("bush", 4, "막이·띄우개")],
    buy=[("끈", "40 cm"), ("고리 추 50 g", "1개")],
    steps=[
        "11×15 틀(하늘색)을 세워요(긴 변이 세로). 왼변 구멍을 아래부터 1~15번, 가로 빔 구멍을 왼쪽부터 1~11번이라고 해요. 11칸 빔(자홍) 두 쌍을 틀 앞·뒤에 대고 3칸 핀(파랑)으로 "
        "왼변·오른변 6번(바퀴 받침)과 11번(레버 받침)에 꿰어요. 11칸 빔 하나는 12번 높이 앞에(멈춤 핀 빔), 하나는 윗변 앞에 대고 양 끝을 핀(검정)으로 꽂아요.",
        "멈춤 핀 빔의 5번·7번 구멍에 핀(검정)을 앞으로 나오게 꽂아요(멈춤 핀). 6칸 축(빨강)을 뒤에서 6번 높이 빔들의 6번 구멍으로 꽂고(뒤 끝에 부시), 앞에 탈진 바퀴를 북이 앞을 보게 끼워요.",
        "5칸 축(연회색)을 뒤에서 11번 높이 빔들의 6번 구멍으로 꽂고, 앞에 팔레트 레버를 끼운 뒤 부시로 막아요. 레버 줄기가 두 멈춤 핀 사이에 들어가는지 봐요.",
        "7칸 축(검정)을 뒤에서 윗변 6번 → 윗빔 6번으로 꽂고, 부시 → 2칸 빔(하늘색, 십자 구멍이 축에) → 큰 바퀴(균형 바퀴)를 끼워요. 2칸 빔의 둥근 구멍에 핀(검정)을 뒤로 나오게 꽂으면 충격 핀이에요(레버 갈래 홈 높이).",
        "북에 끈을 묶어 앞에서 볼 때 반시계로 감고(끈이 북 오른쪽으로 내려오게) 50 g 추를 걸어요. 틀을 책상 모서리에 세우고, 균형 바퀴를 손으로 좌우로 반 바퀴쯤씩 흔들어요.",
    ],
    ask=["균형 바퀴를 한 번 오른쪽으로, 한 번 왼쪽으로 돌릴 때 바퀴는 몇 도씩 갈까요? 균형 바퀴를 조금만(30° 쯤) 흔들면 어떻게 될까요?",
         "충격 핀이 갈래 홈에서 나와 있는 동안 레버는 왜 움직이지 않을까요? 멈춤 핀을 빼면 무슨 일이 생길까요?"],
    note="탈진 바퀴는 이 난 판(뒷면)을 프린터 바닥에 대고 뽑아요(북이 위로, 끝 테는 45° 비탈). 레버는 한 장짜리 판이라 눕혀서 뽑아요. "
         "팔레트 모서리와 이끝이 닿는 곳이니 가장자리 다듬기(엘리펀트 풋)를 줄이고, 뽑은 뒤 팔레트 면을 사포로 매끈하게 해 주세요.",
    common=[],
    simplify=["실제 시계는 균형 바퀴에 가는 머리카락 태엽(헤어스프링)이 있어 저절로 되돌아와요. 여기서는 큰 바퀴(균형 바퀴)를 손으로 좌우로 흔들어요(태엽 없음).",
              "책의 탈진 바퀴는 앞으로 기운 뾰족한 톱날 이 20개예요. 뾰족한 이끝은 출력하면 부러지기 쉬워서, 굵은 살 끝에 둥근 이끝(폭 3.2 mm)을 단 이 15개로 했어요(이 간격 14 mm).",
              "책의 원판 D 대신 상자의 2칸 빔(한쪽 십자 구멍)을 균형 바퀴 축에 끼우고, 둥근 구멍에 꽂은 레고 핀을 충격 핀으로 써요(축에서 8 mm).",
              "책의 물고기 꼬리 C 자리에 따로 균형추를 달지 않았어요. 레버가 멈추는 자리는 12번 높이 빔에 꽂은 멈춤 핀 두 개가 정해요. 안전 장치(가드 핀)는 없어서, 균형 바퀴를 너무 작게 흔들면 핀이 갈래 홈 바깥을 칠 수 있어요.",
              "탈진 바퀴, 레버 축, 균형 바퀴 축을 한 줄(세로 6번 구멍 줄)에 두었어요(곧은 줄 레버 탈진기). 책 그림과 같은 짜임이에요.",
              "태엽통 대신 끈과 50 g 추가 바퀴를 돌려요."],
)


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
    # 멈춤 핀 ↔ 레버
    bank = [Point(DV[0] - 8, BANK_Y).buffer(PINR, 24), Point(DV[0] + 8, BANK_Y).buffer(PINR, 24)]
    gb = [min(rot(lever_body(), s * LB, *BV).distance(bp) for bp in bank) for s in (1, -1)]
    ovb = max(rot(lever_body(), lam, *BV).intersection(unary_union(bank)).area for lam in np.arange(-LB, LB + 0.01, 0.5))
    axle_d = min(rot(lever_body(), lam, *BV).distance(Point(*DV)) for lam in np.arange(-LB, LB + 0.01, 0.5)) - 2.56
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
        ("멈춤 핀에 레버가 ±12° 에서 닿고 그 안에서는 겹치지 않음", max(gb) < 0.05 and ovb < 0.05, f"틈 {gb[0]:.2f} / {gb[1]:.2f} mm, 겹침 {ovb:.3f} mm²"),
        ("갈래 홈 머리 ↔ 균형 바퀴 축", axle_d >= 0.4, f"{axle_d:.2f} mm"),
        ("레버 ↔ 바퀴 원판", hub_gap >= 1.0, f"{hub_gap:.1f} mm"),
        ("이끝 사이 빈칸(이 간격 6 mm 이상)", tip_gap >= 6, f"{tip_gap:.1f} mm(이끝 폭 {2 * RHO:.1f})"),
        ("살 두께: 레버에 2 mm 보다 얇은 곳", thin < 0.8, f"넓이 {thin:.2f} mm²"),
    ]


# ── 그림 ─────────────────────────────────────────────
def scene(f, beta, phi, full=True):
    lam = lever_of(beta)
    if full:
        fr, bot, left, right, top = frame(11, 15, 0, 0)
        f.lego(fr, "frame11x15", 0.9)
        for y in (40, 80, BANK_Y, 112):
            g, pts = beam(11, 0, y)
            f.lego(g, "beam11", 0.95)
            for x in (0, 80):
                if y in (40, 80):
                    f.lego(Point(x, y).buffer(2.4, 24), "pin3", 1.0, 0.9)
                else:
                    f.pin(x, y)
        for x in (32, 48):
            f.pin(x, BANK_Y)
    f.path(Point(*WC).buffer(DRUM_R, 64), "none", C["part_s"], 0.8, dash="3 2")
    f.printed(rot(mv(wheel_plan(), *WC), phi, *WC), 0.85)
    f.axle(*WC, phi, key="axle6")
    f.printed(rot(lever_plan(), lam, *BV), 0.9, "hp2", 1.2)
    f.axle(*BV, lam, key="axle5")
    if full:
        f.lego(Point(*DV).buffer(44, 96).difference(Point(*DV).buffer(30, 96)), "wheel_big", 0.35, 0.9)
    g2, _ = beam(2, DV[0], DV[1], -90 + beta)
    f.lego(g2, "beam2", 0.8, 1.0)
    f.lego(imp_pin(beta), "pin", 1.0, 0.9)
    f.axle(*DV, beta, key="axle7")


def zoom(f, px, py, beta, phi, title, s=3.3):
    """(px, py) 왼쪽 위 픽셀. 바퀴 윗부분 ~ 갈래 홈까지"""
    x0, y0, x1, y1 = 8, 52, 72, 116
    f.at(px - x0 * s, py + y1 * s, s)
    win = box(x0, y0, x1, y1)
    f.raw(f'<rect x="{px:.0f}" y="{py:.0f}" width="{(x1 - x0) * s:.0f}" height="{(y1 - y0) * s:.0f}" fill="#f8fafc" stroke="#cbd5e1"/>')
    f.printed(rot(mv(wheel_plan(), *WC), phi, *WC).intersection(win), 0.85)
    f.printed(rot(lever_plan(), lever_of(beta), *BV).intersection(win), 0.95, "hp2", 1.1)
    for x in (32, 48):
        f.pin(x, BANK_Y)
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
    f.label(bank_hw(), BANK_Y - BV[1], 18, 18, "멈춤 핀이 닿는 줄기", "start")
    f.label(1, 1, -20, 8, "십자 구멍(레버 축)", "end")
    f.text(0, -36, "레버(두께 7, 눕혀 뽑기)", "s")
    notes(f, 455, ["팔레트 모양은 계산으로 깎았어요: 「잠김 → 충격 → 드롭」 동안 이가 지나가는 자리를 덩어리에서 덜어 낸 나머지예요.",
                   "그래서 잠금면은 레버 축을 중심으로 한 원호에 가깝고(잠긴 동안 바퀴가 되밀리지 않음), 끝의 비탈이 충격면이에요."])
    out.append(f.save("296-parts.svg", "296 레버 탈진기 부품 그림"))

    # ── 조립 그림 ──
    rows, run, jam = simulate()
    hs = halves(rows, -1, move=0.1)[1:]
    f = Fig(900, 1000)
    f.text(20, 32, "296 조립 — 앞에서 본 모습(균형 바퀴는 비쳐 보이게). 세 축이 세로 6번 구멍 줄에 한 줄", "h", "start", px=True)
    f.at(150, 590, 3.4)
    i0 = len(rows) // 2 + 40
    t, b, phi = rows[i0]
    scene(f, b, phi)
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    hole_numbers(f, left, dx=-6.5, dy=-1.2)
    g, pts = beam(11, 0, 40)
    hole_numbers(f, pts, dy=-6.2)
    f.label(80, 40, 96, 30, "11칸 빔 앞·뒤(6번 높이, 3칸 핀)", "start")
    f.label(80, 80, 96, 72, "11칸 빔 앞·뒤(11번 높이, 3칸 핀)", "start")
    f.label(48, BANK_Y, 96, 92, "멈춤 핀 빔(12번 높이), 5·7번 핀", "start")
    f.label(80, 112, 96, 118, "11칸 빔(윗변 앞)", "start")
    f.label(DV[0] + 30, DV[1] + 30, 96, 150, "큰 바퀴(균형 바퀴, 7칸 축)", "start")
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
        "층(뒤 → 앞): 뒤 빔 → 틀 → 앞 빔 → 레버·바퀴 이(같은 높이) → 바퀴 북 / 2칸 빔(충격 핀이 뒤로 나와 홈에 듦) → 큰 바퀴.",
    ])
    f.table(20, y + 12, lego_rows(GUIDE["lego"]) + [("buy", "끈", "40 cm"), ("buy", "고리 추 50 g", "1개"),
                                                    ("print", "탈진 바퀴", "1개", wheel_plan()), ("print", "팔레트 레버", "1개", mv(lever_plan(), -BV[0], -BV[1]))])
    out.append(f.save("296-assembly.svg", "296 레버 탈진기 조립 그림"))
    return out
