# 297 랜턴 바퀴 탈진기 — 바퀴 앞면 둘레에 꽂은 레고 핀 8개(랜턴 바퀴)를, 진자에 달린 팔의 두 팔레트가 번갈아 막았다 놓는다.
# 바깥 팔레트 B 는 핀 원 바깥에서, 안쪽 팔레트 C 는 핀 원 안쪽에서 핀 길로 들어간다. 진자가 한 번 오갈 때 바퀴는 핀 하나(45°)만큼,
# 한 번 흔들릴 때(반 번 오감) 반 칸(22.5°)씩 반시계로 간다. 바퀴는 끈에 매단 50 g 추가 돌린다.
# 설계표: docs/mm507-sheets/297.md (진자 각만 시간표, 바퀴 각은 핀과 팔레트가 닿는 데서 구한다)
# 좌표(mm): 11×15 틀을 세운 앞모습, 왼쪽 아래 구멍이 (0,0), 위가 +y. z 는 틀 앞면이 0, 앞으로 +.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403
from shapely.geometry import MultiPolygon

NO = 297
NAME = "랜턴 바퀴 탈진기"

PV = (40.0, 112.0)        # 진자 축: 틀 윗변 6번 구멍(+ 앞 11칸 빔 6번)
WC = (8.0, 56.0)          # 바퀴 축: 가로 11칸 빔(왼변·오른변 8번 높이) 2번 구멍
R, PR = 32.0, 2.4         # 핀 원 반지름, 레고 핀 반지름(나온 쪽 지름 4.8)
NPIN = 8
PITCH = 360.0 / NPIN      # 45°
AMP = 8.0                 # 설계 진자 흔들림(±도)
TB, TC = -11.25, 11.25    # 핀이 안쪽 팔레트 C(아래)·바깥 팔레트 B(위)에 걸리는 바퀴 각(3시 방향 기준)
H = 7.0                   # 팔레트 높이(잠금면 ~ 끝 모서리)
UB, LB = -1.0, 5.0        # 바깥 B: 잠금이 풀리는 진자 각, 끝이 핀을 지나는 진자 각(어림)
UC, LC_ = 1.0, -2.5       # 안쪽 C
R_DISC = R + PR + 3.6     # 바퀴 원판 반지름 38
DRUM_R, DRUM_L, FL_R = 6.0, 5.0, 8.0   # 끈 감는 북: 반지름, 곧은 길이, 끝 테(45° 비탈)
DISC_T = T                # 원판 두께 = 레고 핀 반 길이
Z_BEAM = T                # 앞 빔 앞면
Z_DISC = Z_BEAM + 0.5 + DRUM_L + 2.0   # 원판 뒷면 15.3
Z_PIN1 = Z_DISC + DISC_T + 8.0         # 핀 끝 31.1
Z_ARM = Z_BEAM + 3 * STUD              # 팔 뒷면(부시 3개 앞) 31.8
Z_PAL0 = Z_DISC + DISC_T + 0.7         # 팔레트 뒤끝 23.8
ARM_T = T
HUB_R = 6.5
ARM_HOLES = [(PV[0], PV[1] - 16.0), (PV[0], PV[1] - 32.0)]   # 진자 빔 3·5번 구멍과 핀으로


def pin_c(th):
    return (WC[0] + R * math.cos(math.radians(th)), WC[1] + R * math.sin(math.radians(th)))


def pq(r, a):
    """진자 축 둘레 극좌표(a: 바로 아래에서 오른쪽으로 도)"""
    return (PV[0] + r * math.sin(math.radians(a)), PV[1] - r * math.cos(math.radians(a)))


def _arc(r, a0, a1, n=10):
    return [pq(r, a0 + (a1 - a0) * i / n) for i in range(n + 1)]


@lru_cache(None)
def pallets():
    """(바깥 B, 안쪽 C) — 진자가 똑바로 섰을 때(ψ = 0). 잠금면은 진자 축 둘레 원호(잠긴 동안 되튐 없음)"""
    xb, yb = pin_c(TC)
    rB = PV[1] - (yb + PR)
    aB = math.degrees(math.asin((xb - PV[0]) / rB))
    a_top = math.degrees(math.asin((xb - PV[0]) / (rB - H))) - LB
    pB = Polygon(_arc(rB, aB - UB, aB + AMP + 5) + _arc(rB - H, aB + AMP + 5, a_top))
    xc, yc = pin_c(TB)
    rC = PV[1] - (yc + PR)
    aC = math.degrees(math.asin((xc - PV[0]) / rC))
    a_ct = math.degrees(math.asin((xc - PV[0]) / (rC - H))) - LC_
    pC = Polygon(_arc(rC, aC - AMP - 5, aC - UC) + _arc(rC - H, a_ct, aC - AMP - 5))
    return pB, pC


@lru_cache(None)
def pal_union():
    return unary_union(pallets())


def pal_at(psi):
    return rot(pal_union(), psi, *PV)


PIN0 = Point(0, 0).buffer(PR, 24)


def wheel_at(phi, window=True):
    cs = [pin_c(phi + PITCH * k) for k in range(NPIN)]
    if window:
        cs = [(x, y) for x, y in cs if 20 < x < 60 and 30 < y < 90]
    return MultiPolygon([mv(PIN0, x, y) for x, y in cs]) if cs else Polygon()


def psi_of(t):
    """진자 각(도, 반시계 + = 아래끝이 오른쪽으로). t = 0 에서 왼쪽 끝"""
    return -AMP * math.cos(math.pi * t)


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
    return escape_sim(wheel_at, pal_at, psi_of, TB - 3.0, +1, 50.0)


# ── 출력 부품 ─────────────────────────────────────────
def wheel_plan():
    holes = [P.round_hole(*mv(Point(*pin_c(PITCH * k)), -WC[0], -WC[1]).coords[0]) for k in range(NPIN)]
    return Point(0, 0).buffer(R_DISC, 180).difference(unary_union(holes + [P.cross_hole()]))


def _wheel_make():
    """원판(앞면이 프린터 바닥) 위에 끈 감는 북과 45° 끝 테"""
    import manifold3d as mf
    disc = CM.prism(wheel_plan(), 0, DISC_T)
    drum = mf.Manifold.cylinder(DRUM_L + 0.01, DRUM_R, DRUM_R, 96).translate((0, 0, DISC_T - 0.01))
    fl = mf.Manifold.cylinder(2.0, DRUM_R, FL_R, 96).translate((0, 0, DISC_T + DRUM_L))
    return disc + drum + fl - CM.prism(P.cross_hole(), -1, DISC_T + DRUM_L + 3)


@lru_cache(None)
def arm_body():
    """팔 판(앞 층): 축 둘레 허브 + 아래로 내려온 띠 + 두 팔레트를 덮는 판"""
    pB, pC = pallets()
    strip = LineString([PV, (PV[0], 64.0)]).buffer(6.0, 32)
    cover = unary_union([pB, pC]).convex_hull.buffer(1.0)
    return unary_union([Point(*PV).buffer(HUB_R + 1.5, 64), strip, cover])


def arm_plan():
    return arm_body().difference(unary_union([P.cross_hole(*PV)] + [P.round_hole(x, y) for x, y in ARM_HOLES]))


def _arm_make():
    """팔 판의 앞면이 프린터 바닥, 그 위에 팔레트 둘이 솟는다(지지대 없음)"""
    pB, pC = pallets()
    m = CM.layers([(arm_plan(), 0, ARM_T), (unary_union([pB, pC]), ARM_T - 0.01, ARM_T + (Z_ARM - Z_PAL0))])
    return m.translate((-PV[0], -PV[1], 0))


PARTS = [
    dict(file="297-pin-wheel.stl", label="핀 바퀴 원판(핀 구멍 8 + 끈 감는 북)", count=1, make=_wheel_make, probe=None),
    dict(file="297-pallet-arm.stl", label="팔레트 팔(바깥 B·안쪽 C)", count=1, make=_arm_make, probe=None),
]

GUIDE = dict(
    principle="바퀴 앞면 둘레에 꽂은 핀 8개가 랜턴 바퀴예요. 진자에 달린 팔에는 팔레트가 둘 있어요: B 는 핀 원 바깥에서, C 는 안쪽에서 핀 길로 들어가요. "
              "진자가 오른쪽으로 가면 B 가 빠지며 핀을 놓고, 핀은 반 칸 가서 C 에 걸려요. 왼쪽으로 가면 C 가 빠지고 B 가 다음 핀을 막아요. "
              "그래서 진자가 한 번 흔들릴 때마다 바퀴는 반 칸(22.5°)씩만 가요. 핀이 팔레트 끝의 비탈을 밀고 나가면서 진자를 살짝 밀어 주어 진자가 멈추지 않아요.",
    lego=[("frame11x15", 1, "세움"), ("beam11", 4, "가로 받침 앞·뒤, 윗변 앞, 진자"), ("pin", 12, "핀 바퀴 8, 윗빔 2, 진자 2"),
          ("pin3", 2, "가로 받침 앞·틀·뒤 꿰기"), ("axle6", 1, "바퀴 축"), ("axle7", 1, "진자 축"), ("axle4", 1, "추 바퀴 축"),
          ("bush", 5, "띄우개 3, 막이 2"), ("wheel_small", 1, "진자 추")],
    buy=[("끈", "40 cm"), ("고리 추 50 g", "1개")],
    steps=[
        "11×15 틀(하늘색)을 세워요(긴 변이 세로). 왼변 구멍을 아래부터 1~15번, 윗변 구멍을 왼쪽부터 1~11번이라고 해요. 11칸 빔(자홍)을 틀 앞에 가로로 대고 1번·11번 구멍을 왼변·오른변 8번 구멍에 맞춘 뒤, "
        "틀 뒤에도 11칸 빔을 대고 3칸 핀(파랑)으로 앞 빔 → 틀 → 뒤 빔을 꿰어요. 다른 11칸 빔은 윗변 앞에 겹쳐 대고 양 끝을 핀(검정)으로 꽂아요.",
        "핀 바퀴 원판의 둥근 구멍 8개에 핀(검정)을 앞면(평평한 쪽)에서 꽂아요(반쯤 앞으로 나와요). 6칸 축(빨강)을 뒤에서 뒤 빔 → 틀 → 앞 빔 2번 구멍으로 꽂고 뒤 끝에 부시를 끼운 뒤, "
        "앞에 원판을 북이 빔 쪽을 보게 끼워요. 북에 끈을 묶어 앞에서 볼 때 시계 방향으로 감아(끈이 북 왼쪽으로 내려오게) 끝에 50 g 고리 추를 걸어요.",
        "7칸 축(검정)을 뒤에서 윗변 6번 구멍 → 윗빔 6번으로 꽂고, 앞에 부시 3개 → 팔레트 팔(팔레트가 뒤를 보게)을 끼워요. 팔레트 B(바깥)와 C(안쪽)가 3시 쪽 핀 사이로 들어가요.",
        "11칸 빔(진자)을 팔 앞에 대고 1번 구멍을 7칸 축에 끼운 뒤, 3번·5번 구멍을 팔의 둥근 구멍 둘에 핀(검정)으로 꽂아요. 11번 구멍에 4칸 축을 꽂고 앞에 작은 바퀴(추) → 부시를 끼워요.",
        "틀을 책상 모서리에 세워 추가 책상 밖으로 늘어지게 하고, 진자를 옆으로 조금 당겼다 놓아요. 진자가 한 번 흔들릴 때마다 바퀴가 핀 반 칸씩 툭툭 가는지 봐요.",
    ],
    ask=["진자가 한 번 오갈 때 바퀴는 몇 도 갈까요? 그러면 바퀴가 한 바퀴 도는 동안 진자는 몇 번 오갈까요?",
         "팔레트가 하나뿐이라면 어떻게 될까요? B 와 C 가 핀 원의 바깥과 안쪽에 나뉘어 있는 까닭을 생각해 봐요."],
    note="핀 바퀴는 원판 앞면(평평한 쪽)을 프린터 바닥에 대고 뽑아요(북이 위로, 끝 테는 45° 비탈이라 지지대 필요 없음). "
         "팔레트 팔은 팔 판의 앞면을 바닥에 대고 뽑아요(팔레트 둘이 위로 솟음). 팔레트 끝 모서리가 핀에 닿는 곳이니 가장자리 다듬기(엘리펀트 풋)를 줄여 주세요.",
    common=[],
    simplify=["책의 핀 바퀴는 원판 둘레 안쪽에 굵은 핀이 박혀 있어요. 여기서는 출력 원판에 상자의 레고 핀 8개를 꽂아 핀으로 써요(핀 원 반지름 32 mm).",
              "책은 팔 A 가 바퀴 밖 오른쪽 위에 매달려 비스듬히 내려와요. 여기서는 진자 축을 바퀴 3시 쪽 바로 위(틀 윗변)에 두어 팔레트가 핀 원을 똑바로 드나들게 했어요.",
              "책의 팔레트 B·C 는 비스듬한 판이지만, 여기서는 아랫면을 진자 축 둘레 원호로 깎은 잠금면 + 끝의 비탈(충격면)로 만들었어요. 핀이 잠금면에 걸린 동안 바퀴가 되밀리지 않고, 비탈에서만 진자를 밀어 줘요.",
              "책에서 B 는 핀 원 바깥, C 는 안쪽인 것은 같아요. 다만 핀 길이 3시 위쪽에서는 안으로, 아래쪽에서는 밖으로 휘므로, 안쪽 C 를 아래(핀이 C 에서 멀어지는 쪽), 바깥 B 를 위에 두었어요.",
              "태엽통 대신 끈과 50 g 추가 바퀴를 돌려요. 진자는 11칸 빔 + 작은 바퀴(추)예요."],
)


# ── 검사 ─────────────────────────────────────────────
def check():
    rows, run, jam = simulate()
    hs = halves(rows, +1)[1:]          # 첫 흔들림은 처음 자리 맞추기라 뺀다
    adv = [h["adv"] for h in hs]
    rB = [h for h in hs if h["to"] > 0]    # 오른쪽으로 갈 때 = B 가 놓음
    rC = [h for h in hs if h["to"] < 0]
    pB, pC = pallets()
    # 잠김 각: 놓인 핀이 다른 팔레트 잠금면에 내려앉는 진자 각 ~ 그 팔레트가 풀리는 진자 각
    lockC = rB[0]["psi_rel"] - rC[0]["psi_unl"]
    lockB = rB[0]["psi_unl"] - rC[0]["psi_rel"]
    # 겹침: 모든 자세에서 핀 8개 전부와 팔레트
    ov = max(wheel_at(phi, False).intersection(pal_at(psi)).area for t, psi, phi in rows[::4])
    gap_pin_gap = 2 * R * math.sin(math.radians(PITCH / 2)) - 2 * PR
    wall_hole = R_DISC - R - P.PIN_D / 2
    thin = thin_area(pB) + thin_area(pC) + thin_area(arm_body())
    # 팔 판 ↔ 핀 끝 / 팔레트 ↔ 원판 앞면 (z 틈)
    zgap = (Z_ARM - Z_PIN1, Z_PAL0 - (Z_DISC + DISC_T))
    # 바퀴 축 ↔ 팔 판(앞 층에서 축 끝이 팔과 겹치지 않음)
    axle_gap = min(arm_body().distance(Point(*WC)) - 2.56, 99)
    bob_gap = 32.0 - 28.0 + 3.6
    return [
        ("한 번 흔들릴 때 바퀴가 반 칸(22.5°)씩 감", all(abs(a - PITCH / 2) < 0.05 for a in adv) and not run and not jam,
         " / ".join(f"{a:.2f}°" for a in adv[:4]) + (" (헛돎)" if run else "") + (" (걸림)" if jam else "")),
        ("진자 한 번 오감에 핀 하나(45°)", abs(adv[0] + adv[1] - PITCH) < 0.1, f"{adv[0] + adv[1]:.2f}°"),
        ("놓는 진자 각(B 오른쪽 / C 왼쪽) — 흔들림 ±8° 안", abs(rB[0]["psi_rel"]) < AMP - 2 and abs(rC[0]["psi_rel"]) < AMP - 2,
         f"B {rB[0]['psi_rel']:+.2f}°, C {rC[0]['psi_rel']:+.2f}° (진자가 ±{max(abs(rB[0]['psi_rel']), abs(rC[0]['psi_rel'])):.1f}° 넘게 흔들려야 감)"),
        ("풀림 각(잠금면 끝을 지나 충격 시작)", True, f"B {rB[0]['psi_unl']:+.2f}°, C {rC[0]['psi_unl']:+.2f}°"),
        ("잠김 각(핀이 잠금면에 내려앉고 ~ 풀릴 때까지 진자 각, 0 보다 커야 비탈에 떨어지지 않음)", lockB > 1.0 and lockC > 1.0,
         f"B {lockB:.2f}°, C {lockC:.2f}°"),
        ("드롭(놓인 뒤 다음 팔레트까지 툭 가는 바퀴 각)", all(h["drop"] < 12 for h in hs), f"B 를 놓을 때 {rB[0]['drop']:.2f}°, C 를 놓을 때 {rC[0]['drop']:.2f}°"),
        ("충격(비탈에서 핀이 진자를 밀며 가는 바퀴 각)", all(h["impulse"] > 5 for h in hs), f"B {rB[0]['impulse']:.2f}°, C {rC[0]['impulse']:.2f}°"),
        ("잠긴 동안 되튐 없음(잠금면 = 진자 축 둘레 원호)", max(h["recoil"] for h in hs) < 0.5, f"최대 {max(h['recoil'] for h in hs):.3f}°"),
        ("겹침 0(핀 8개 × 팔레트, 모든 자세)", ov < 1e-2, f"{ov:.4f} mm²"),
        ("핀 사이 빈칸(이 간격 6 mm 이상)", gap_pin_gap >= 6, f"{gap_pin_gap:.1f} mm(핀 지름 4.8)"),
        ("살 두께: 핀 구멍 ~ 원판 가장자리", wall_hole >= 2.0, f"{wall_hole:.2f} mm"),
        ("살 두께: 팔레트·팔에 2 mm 보다 얇은 곳", thin < 0.5, f"넓이 {thin:.2f} mm²"),
        ("앞뒤 틈: 핀 끝 ~ 팔 판 / 원판 ~ 팔레트 뒤끝", min(zgap) >= 0.5, f"{zgap[0]:.1f} / {zgap[1]:.1f} mm"),
        ("바퀴 축 끝 ↔ 팔 판", axle_gap >= 1.0, f"{axle_gap:.1f} mm"),
        ("진자 추(작은 바퀴 Ø56) ↔ 책상", bob_gap > 0, f"{bob_gap:.1f} mm"),
    ]


# ── 그림 ─────────────────────────────────────────────
def scene(f, psi, phi, full=True):
    """앞모습. full 이면 틀·빔·진자까지"""
    if full:
        fr, bot, left, right, top = frame(11, 15, 0, 0)
        f.lego(fr, "frame11x15", 0.9)
        g, pts = beam(11, 0, 56)
        f.lego(g, "beam11", 0.95)
        g2, pts2 = beam(11, 0, 112)
        f.lego(g2, "beam11", 0.95)
        for x in (0, 80):
            f.lego(Point(x, 56).buffer(2.4, 24), "pin3", 1.0, 0.9)
            f.pin(x, 112)
    f.path(Point(*WC).buffer(DRUM_R, 64), "none", C["part_s"], 0.8, dash="3 2")
    f.printed(rot(mv(wheel_plan(), *WC), phi, *WC), 0.55)
    f.axle(*WC, phi, key="axle6")
    f.lego(wheel_at(phi, False), "pin", 1.0, 0.9)
    f.lego(Point(*PV).buffer(3.6, 32), "bush", 1.0, 0.8)
    f.printed(rot(arm_plan(), psi, *PV), 0.35, "hp2", 0.8)
    pB, pC = pallets()
    f.printed(rot(pB, psi, *PV), 0.95, "hp", 1.3)
    f.printed(rot(pC, psi, *PV), 0.95, "hp", 1.3)
    if full:
        bm, _ = beam(11, PV[0], PV[1], -90)
        f.lego(rot(bm, psi, *PV), "beam11", 0.55, 1.0)
        for x, y in ARM_HOLES:
            q = rot(Point(x, y), psi, *PV)
            f.pin(q.x, q.y)
        b = rot(Point(PV[0], 32.0), psi, *PV)
        f.lego(Point(b.x, b.y).buffer(28, 64).difference(Point(b.x, b.y).buffer(13, 48)), "wheel_small", 0.5, 0.9)
        f.axle(b.x, b.y, 0, key="axle4")
    f.axle(*PV, psi, key="axle7")


def zoom_panel(f, px, py, psi, phi, title, s=4.2):
    """(px, py) 픽셀이 왼쪽 위인 확대 칸(핀 원 3시 쪽)"""
    f.at(px - 22 * s, py + 76 * s, s)
    win = box(22, 38, 58, 76)
    f.raw(f'<rect x="{f.xy(22, 76)[0]:.0f}" y="{f.xy(22, 76)[1]:.0f}" width="{36 * s:.0f}" height="{38 * s:.0f}" fill="#f8fafc" stroke="#cbd5e1"/>')
    f.path(Point(*WC).buffer(R + PR, 128).difference(Point(*WC).buffer(R - PR, 128)).intersection(win), "#e2e8f0", "none", 0)
    f.lego(wheel_at(phi, False).intersection(win), "pin", 1.0, 0.9)
    pB, pC = pallets()
    f.printed(rot(pB, psi, *PV).intersection(win), 0.95, "hp", 1.2)
    f.printed(rot(pC, psi, *PV).intersection(win), 0.95, "hp", 1.2)
    X, Y = f.xy(40, 38)
    f.text(X, Y + 16, title, "s", px=True)


def draw():
    out = []
    pB, pC = pallets()
    # ── 부품 그림 ──
    f = Fig(860, 540)
    f.text(20, 32, "297 랜턴 바퀴 탈진기 — 핀 바퀴 원판 1개, 팔레트 팔 1개 뽑기(핀 8개는 상자의 레고 핀)", "h", "start", px=True)
    f.at(210, 230, 3.4)
    f.printed(wheel_plan())
    f.path(Point(0, 0).buffer(DRUM_R, 64), "none", C["part_s"], 0.9, dash="3 2")
    f.path(Point(0, 0).buffer(FL_R, 64), "none", C["part_s"], 0.9, dash="3 2")
    cross_mark(f, 0, 0)
    for k in range(NPIN):
        round_mark(f, R * math.cos(math.radians(PITCH * k)), R * math.sin(math.radians(PITCH * k)))
    f.dimension(0, 0, R, 0, f"{R:.0f}", (0, -8))
    f.label(R * math.cos(math.radians(45)), R * math.sin(math.radians(45)), 30, 46, "핀 구멍 Ø5.1 × 8(45° 간격)", "start")
    f.label(-DRUM_R * 0.7, DRUM_R * 0.7, -50, 46, f"뒤: 끈 감는 북 Ø{2 * DRUM_R:.0f}(점선)", "start")
    f.text(0, -R_DISC - 8, f"앞에서 본 원판(지름 {2 * R_DISC:.0f}, 두께 {DISC_T})", "s")
    # 옆 자른 모습
    f.at(210, 470, 4.0)
    f.text(0, -6, "옆에서 가운데를 자른 모습", "s")
    sec = unary_union([box(-R_DISC, 0, R_DISC, DISC_T), box(-DRUM_R, DISC_T, DRUM_R, DISC_T + DRUM_L),
                       Polygon([(-DRUM_R, DISC_T + DRUM_L), (DRUM_R, DISC_T + DRUM_L), (FL_R, DISC_T + DRUM_L + 2), (-FL_R, DISC_T + DRUM_L + 2)])])
    sec = sec.difference(box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, 30)).difference(box(R - 2.55, -1, R + 2.55, DISC_T + 1)).difference(box(-R - 2.55, -1, -R + 2.55, DISC_T + 1))
    f.printed(sec)
    f.text(R_DISC + 3, 2, "← 프린터 바닥(앞면)", "s", "start")
    f.text(FL_R + 3, DISC_T + DRUM_L, "북 + 45° 끝 테", "s", "start")
    # 팔
    f.at(610, 110, 3.6)
    f.printed(mv(arm_plan(), -PV[0], -PV[1]), 0.45, "hp2", 0.9)
    f.printed(mv(pB, -PV[0], -PV[1]), 1.0, "hp", 1.4)
    f.printed(mv(pC, -PV[0], -PV[1]), 1.0, "hp", 1.4)
    cross_mark(f, 0, 0)
    for x, y in ARM_HOLES:
        round_mark(f, x - PV[0], y - PV[1])
    cb = pB.centroid
    cc = pC.centroid
    f.label(cb.x - PV[0], cb.y - PV[1], 24, -40, "바깥 팔레트 B", "start")
    f.label(cc.x - PV[0], cc.y - PV[1], -20, -60, "안쪽 팔레트 C", "end")
    f.label(1, 1, 12, 8, "십자 구멍(진자 축)", "start")
    f.label(ARM_HOLES[1][0] - PV[0] - 2, ARM_HOLES[1][1] - PV[1], -14, -24, "핀 구멍(진자 빔 3·5번)", "end")
    f.text(0, -76, f"팔 판(두께 {ARM_T}) 앞면이 프린터 바닥, 팔레트(높이 {Z_ARM - Z_PAL0:.0f})가 위로", "s")
    notes(f, 430, [f"팔레트 높이(핀 길 방향) {H:.0f} mm: 아랫면은 진자 축을 중심으로 한 원호(잠금면),",
                      "끝 모서리 쪽 비스듬한 면이 충격면이에요(핀이 이 면을 밀며 나가요)."], x=430)
    out.append(f.save("297-parts.svg", "297 랜턴 바퀴 탈진기 부품 그림"))

    # ── 조립 그림 ──
    rows, run, jam = simulate()
    hs = halves(rows, +1)[1:]
    f = Fig(900, 820)
    f.text(20, 32, "297 조립 — 앞에서 본 모습(팔 판·진자는 비쳐 보이게). 진자 축은 윗변 6번, 바퀴 축은 가로 빔 2번 구멍", "h", "start", px=True)
    f.at(170, 485, 3.6)
    i0 = len(rows) // 3 * 2
    t, psi, phi = rows[i0]
    scene(f, psi, phi)
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    hole_numbers(f, left, dx=-6.5, dy=-1.2)
    hole_numbers(f, top, dy=6.0)
    hole_tag(f, PV[0], PV[1], "6번", dy=10.5)
    hole_tag(f, 8, 56, "2번", dx=-2, dy=-9.5)
    f.label(70, 56, 92, 50, "11칸 빔(앞·뒤, 3칸 핀으로 꿰기)", "start")
    f.label(76, 112, 92, 104, "11칸 빔(윗변 앞)", "start")
    f.label(WC[0] - DRUM_R, WC[1], -10, 22, "끈 → 50 g 추", "end")
    f.line(WC[0] - DRUM_R, WC[1], WC[0] - DRUM_R, -10, "arr", False, True)
    f.label(PV[0] + 2, 80, 92, 80, "진자(11칸 빔, 3·5번 핀)", "start")
    f.label(PV[0] + 20, 32, 92, 20, "작은 바퀴(추), 4칸 축", "start")
    f.arc_arrow(WC[0], WC[1], R_DISC + 4, 120, 160)
    # 확대 네 장
    picks = []
    for want in (lambda h: h["to"] > 0, lambda h: h["to"] < 0):
        h = next(x for x in hs if want(x))
        picks.append(h)
    ts = []
    a = next(i for i in range(len(rows)) if rows[i][0] >= 2.0)
    sub = rows[a:a + 241]
    def at_psi(target, rising):
        cand = [r for p, r in zip(sub, sub[1:]) if (r[1] - p[1] > 0) == rising]
        return min(cand, key=lambda r: abs(r[1] - target))
    stages = [(at_psi(-AMP + 0.2, True), "① 왼쪽 끝: B 가 핀을 막음"),
              (at_psi(picks[0]["psi_rel"] - 1.5, True), "② B 비탈을 밀며 나감"),
              (at_psi(AMP - 0.2, False), "③ 오른쪽 끝: C 가 막음"),
              (at_psi(picks[1]["psi_rel"] + 1.5, False), "④ C 비탈을 밀며 나감")]
    for j, (r, title) in enumerate(stages):
        zoom_panel(f, 40 + j * 215, 540, r[1], r[2], title)
    f.text(20, 528, "3시 쪽 확대(계산한 자세 그대로)", "t", "start", px=True)
    y = notes(f, 740, [
        "층(뒤 → 앞): 뒤 빔 → 틀 → 앞 빔 → 북·원판(핀 8개가 앞으로 나옴) → 팔레트(핀 높이) → 팔 판 → 진자 빔 → 추.",
        f"계산(진자 ±{AMP:.0f}°): 한 번 흔들릴 때마다 바퀴가 " + " / ".join(f"{h['adv']:.2f}°" for h in hs[:2]) + " 가요(반 칸 = 22.5°).",
        f"B 는 진자 {picks[0]['psi_unl']:+.1f}° 에서 풀려 {picks[0]['psi_rel']:+.1f}° 에서 놓고(드롭 {picks[0]['drop']:.1f}°), "
        f"C 는 {picks[1]['psi_unl']:+.1f}° 에서 풀려 {picks[1]['psi_rel']:+.1f}° 에서 놓아요(드롭 {picks[1]['drop']:.1f}°).",
        "진자가 끝에 가 있는 동안 핀은 잠금면(원호)에 얹혀 멈춰 있어요. 진자가 가운데를 지날 때만 바퀴가 가요.",
    ])
    f.table(20, y + 12, lego_rows(GUIDE["lego"]) + [("buy", "끈", "40 cm"), ("buy", "고리 추 50 g", "1개"),
                                                    ("print", "핀 바퀴 원판", "1개", wheel_plan()), ("print", "팔레트 팔", "1개", mv(arm_plan(), -PV[0], -PV[1]))])
    out.append(f.save("297-assembly.svg", "297 랜턴 바퀴 탈진기 조립 그림"))
    return out
