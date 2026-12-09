# 301 쌍바퀴 탈진기(옆모습) — 300 과 같은 장치(같은 부품·같은 조립)를 오른쪽 옆에서 본 그림.
# 옆에서 보면 두 바퀴가 세로 판 둘로 보이고, 그 아래 팔레트 머리가 가로축(끝이 보임)을 중심으로 앞뒤로 기울어 앞 바퀴와 뒤 바퀴 이에 번갈아 닿는다.
# 설계표: docs/mm507-sheets/301.md · 300.md. 번호 파일끼리 불러 쓰지 않는 규칙이라 n300.py 의 치수·계산을 그대로 옮겨 적었다(바꿀 때는 둘 다).
# 틀 구멍·발·바퀴 끼우는 차례·받침 높이·고무줄 구동을 300 과 함께 고쳤다(자세한 까닭은 n300.py 머리말): 바퀴 축 빔 13번·팔레트 빔 7번 높이,
#   아랫변 2번·10번 아래 7칸 빔 발, 앞 바퀴는 뒤집어 북이 앞 + 두 판 사이 부시, 8칸 축, 추는 5칸 빔 4번 구멍, 끈 + 고무줄(아랫변 5번 핀).
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403
from shapely.geometry import MultiPolygon

NO = 301
NAME = "쌍바퀴 탈진기(옆모습)"

WC = (40.0, 96.0)          # 바퀴 축: 가로 빔(왼변·오른변 13번 높이 — 앞뒤로 뚫린 홀수 번) 6번 구멍
NT, PITCH = 12, 30.0
RT, RHO = 36.0, 1.6        # 이끝 반지름, 이끝 둥근 반지름
R_HUB = RT - 11.0
A0 = 7.5                   # 이 자리가 십자 구멍에서 7.5° 비킴 → 하나를 뒤집어 끼우면 두 바퀴가 15°(반 칸) 엇갈림
PLATE_T = 4.0
DRUM_R, DRUM_L = 12.0, 8.0
YP, Z0 = 48.0, 24.3        # 팔레트 축: 가로 빔(7번 높이) 위 받침의 가로 구멍, 앞뒤 자리(바퀴 축과 48 mm — 전과 같음)
LAY = {"f": (T + 0.5 + 2 * DRUM_L + PLATE_T, T + 0.5 + 2 * DRUM_L + 2 * PLATE_T), "b": (T + 0.5 + DRUM_L, T + 0.5 + DRUM_L + PLATE_T)}
AMP = 20.0
U, LR, IMP = 3.0, 8.0, 9.0  # 뜻한 움직임: 잠금이 풀리는 진자 각, 놓는 진자 각, 충격 동안 바퀴 각
PHI_E = -6.0
CLR, CLR_FAR = 0.12, 0.5
SHIFT = 300.0
HEAD_L = 18.0              # 팔레트 조각 길이(축과 직각, 앞뒤 방향)
WEB = (36.0, 44.0)         # 팔레트 몸통 판(x)
PEN_HOLES = (-8.0, -16.0)  # 진자 빔 핀 구멍(y′)
BR_PINS = ((8.0, 16.0), (64.0, 72.0))   # 받침 핀 자리(7번 높이 빔)
BOB_X, BOB_Y = WEB[1] + 16.0, YP + PEN_HOLES[0] - 3 * STUD   # 진자(5칸 빔) 4번 구멍의 추(20이 기어 둘을 빔 오른쪽에 나란히, 가운데 x 60)
BEAM_F = 8.0               # 앞 가로 빔 앞면(받침 밑면) — 받침 가로 구멍은 그 앞 Z0 − 8


def polar(c, r, a):
    return (c[0] + r * math.cos(math.radians(a)), c[1] + r * math.sin(math.radians(a)))


@lru_cache(None)
def tooth0():
    tip = Point(RT - RHO, 0).buffer(RHO, 24)
    sp = Polygon([polar((0, 0), R_HUB - 1, -PITCH * 0.2), polar((0, 0), RT - RHO, -2.2), polar((0, 0), RT - RHO, 2.2), polar((0, 0), R_HUB - 1, PITCH * 0.2)])
    return unary_union([tip, sp])


def teeth(phi, lay, window=True):
    off = 0.0 if lay == "f" else PITCH / 2
    out = []
    for k in range(NT):
        a = (phi + off + 270 + PITCH * k) % 360
        if not window or 200 < a < 340:
            out.append((mv(rot(tooth0(), a), *WC), a))
    return out


def wheel_at(phi):
    return unary_union([g for g, a in teeth(phi, "f")] + [mv(g, SHIFT, 0) for g, a in teeth(phi, "b")])


def to_world(Pl, psi, z):
    """팔레트 단면(x, y′ = 축에서 잰 높이)을 세계 깊이 z 에서 자른 모양(x, y). ψ > 0 이면 뒤쪽이 올라감"""
    c, s = math.cos(math.radians(psi)), math.sin(math.radians(psi))
    return affinity.affine_transform(Pl, [1, 0, 0, 1 / c, 0, YP - (z - Z0) * s / c])


def to_local(G, psi, z):
    c, s = math.cos(math.radians(psi)), math.sin(math.radians(psi))
    return affinity.affine_transform(G, [1, 0, 0, c, 0, -YP * c + (z - Z0) * s])


def intended():
    out, n = [], 160
    for half in range(2):
        e1, e2 = ("f", "b") if half == 0 else ("b", "f")
        st = PHI_E + half * PITCH / 2
        for i in range(n + 1):
            psi = -AMP + 2 * AMP * i / n if half == 0 else AMP - 2 * AMP * i / n
            x = psi if half == 0 else -psi
            if x <= -U:
                p, act = st, (e1,)
            elif x <= LR:
                p, act = st + IMP * (x + U) / (U + LR), (e1,)
            else:
                p, act = st + PITCH / 2, (e2,)
            out.append((psi, p, act))
        pr = LR if half == 0 else -LR
        for j in range(21):
            out.append((pr, st + IMP + (PITCH / 2 - IMP) * j / 20, ("f", "b")))
    return out


@lru_cache(None)
def head():
    """팔레트 머리 단면(x, y′)"""
    near, far = [], []
    for psi, p, act in intended():
        for lay in ("f", "b"):
            for g, a in teeth(p, lay):
                for z in LAY[lay]:
                    (near if lay in act and abs(a - 270) < 22 else far).append(to_local(g, psi, z))
    sw = unary_union([unary_union(near).buffer(CLR, 12), unary_union(far).buffer(CLR_FAR, 12)])
    g = box(WC[0] - 9, 4.0, WC[0] + 9, 16.0).difference(sw)
    return max(polys(g), key=lambda q: q.area)


def pallet_section():
    """팔레트 조각 단면(x, y′): 머리 + 아래로 내려온 몸통 판(축·진자 핀 구멍 자리)"""
    return unary_union([head(), box(WEB[0], -21.0, WEB[1], 5.0)])


def pal_at(psi):
    f = unary_union([to_world(head(), psi, z) for z in LAY["f"]])
    b = unary_union([to_world(head(), psi, z) for z in LAY["b"]])
    return unary_union([f, mv(b, SHIFT, 0)])


def psi_of(t):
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
    p0 = next(PHI_E - 0.5 * k for k in range(60) if not _over(wheel_at(PHI_E - 0.5 * k), pal_at(psi_of(0))))
    return escape_sim(wheel_at, pal_at, psi_of, p0, +1, 40.0, n_per=160, periods=3)


# ── 출력 부품 ─────────────────────────────────────────
@lru_cache(None)
def wheel_plan():
    teeth_ = [rot(tooth0(), A0 + PITCH * k) for k in range(NT)]
    return unary_union([Point(0, 0).buffer(R_HUB, 180)] + teeth_).difference(P.cross_hole())


def _wheel_make():
    """이 난 판(앞면이 프린터 바닥) 위에 끈 감는 북(Ø24, 길이 8 — 앞 바퀴에서는 두 바퀴 사이 띄우개)"""
    import manifold3d as mf
    d = mf.Manifold.cylinder(DRUM_L, DRUM_R, DRUM_R, 128).translate((0, 0, PLATE_T - 0.01))
    return CM.prism(wheel_plan(), 0, PLATE_T) + d - CM.prism(P.cross_hole(), -1, PLATE_T + DRUM_L + 1)


def _pallet_make():
    """단면(x, y′)을 프린터 바닥에 대고 앞뒤 길이 18 만큼 세워 뽑는다. 축(십자)·진자 핀 구멍은 x 방향(가로)이라 45° 돌린 십자"""
    import manifold3d as mf
    sec = mv(pallet_section(), -WC[0], 0)
    body = CM.prism(sec, 0, HEAD_L)
    L = 40.0

    def xbar(w, h):
        return mf.Manifold.cube((L, w, h)).translate((-L / 2, -w / 2, -h / 2))
    cross = (xbar(P.AX_LEN, P.AX_W) + xbar(P.AX_W, P.AX_LEN)).rotate((45, 0, 0)).translate((0, 0, HEAD_L / 2))
    body = body - cross
    for yp in PEN_HOLES:
        body = body - mf.Manifold.cylinder(L, P.PIN_D / 2, P.PIN_D / 2, 48).rotate((0, 90, 0)).translate((-L / 2, yp, HEAD_L / 2))
    return body


BR_W = 7.2


def _bracket_make():
    """팔레트 축 받침: 7번 높이 빔 앞(z 8)에 핀 두 개로 달고, 앞으로 나온 끝에 가로(x) 구멍(빔 앞면에서 Z0 − 8)"""
    return _bracket_block().rotate((90, 0, 0)).translate((0, 0, BR_W / 2))


def _bracket_block():
    """받침(빔에 댄 면이 z 0, 앞으로 z+): 핀 구멍 x 0·8(z 방향), 가로 구멍 x 방향 높이 Z0 − BEAM_F"""
    import manifold3d as mf
    x0, x1 = -4.5, 12.5
    zh = Z0 - BEAM_F
    zt = zh + 2.55 + 3.0
    blk = mf.Manifold.cube((x1 - x0, BR_W, zt)).translate((x0, -BR_W / 2, 0))
    for x in (0.0, 8.0):
        blk = blk - mf.Manifold.cylinder(9.0, P.PIN_D / 2, P.PIN_D / 2, 48).translate((x, 0, -0.5))
    hole = mf.Manifold.cylinder(x1 - x0 + 2, P.PIN_D / 2, P.PIN_D / 2, 48).rotate((0, 90, 0)).translate((x0 - 1, 0, zh))
    return blk - hole


def bracket_side():
    """받침을 앞에서 본 모습(x–y): 핀 두 개 자리"""
    return box(-4.5, -BR_W / 2, 12.5, BR_W / 2).difference(unary_union([Point(0, 0).buffer(P.PIN_D / 2, 32), Point(8, 0).buffer(P.PIN_D / 2, 32)]))


PARTS = [
    dict(file="300-escape-wheel.stl", label="탈진 바퀴(같은 것 2개 — 하나는 뒤집어 끼움)", count=2, make=_wheel_make, probe=None),
    dict(file="300-pallet-head.stl", label="팔레트 머리(가로 십자 구멍 + 진자 핀 구멍 2)", count=1, make=_pallet_make, probe=[]),
    dict(file="300-pallet-bracket.stl", label="팔레트 축 받침(같은 것 2개)", count=2, make=_bracket_make, probe=[]),
]

GUIDE = dict(
    principle="300 과 같은 쌍바퀴 탈진기를 옆에서 보아요. 같은 축에 붙은 두 바퀴가 세로 판 둘로 보이고, 그 아래 팔레트 머리가 가로축을 중심으로 진자와 함께 앞뒤로 기울어요. "
              "앞쪽이 올라가면 앞 바퀴의 이가, 뒤쪽이 올라가면 뒤 바퀴의 이가 머리에 걸려요. 두 바퀴의 이는 반 칸 엇갈려 있어서, 한 번 기울 때마다 바퀴가 반 칸(15°)씩 가요.",
    lego=[("frame11x15", 1, "세움"), ("beam11", 3, "바퀴 축 받침 앞·뒤, 팔레트 받침 빔"), ("pin", 11, "받침 빔 2, 팔레트 받침 4, 진자 2, 고무줄 걸이 1, 발 2"),
          ("pin3", 2, "바퀴 축 받침 앞·틀·뒤 꿰기"), ("axle8", 1, "바퀴 축"), ("axle11", 1, "팔레트 축(가로)"), ("beam5", 1, "진자"),
          ("axle3", 1, "추 축"), ("gear20", 2, "진자 추"), ("bush", 2, "바퀴 축 뒤 막이, 두 바퀴 사이 띄우개"), ("beam7", 2, "발"),
          ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("끈", "40 cm")],
    steps=[
        "300 과 똑같이 만들어요(부품·구멍 번호 모두 같아요). 300 을 만들었다면 그대로 써요.",
        "11×15 틀(하늘색)을 세워 아랫변 2번·10번 아래에 7칸 빔 발 둘을 달아요. 13번 높이 앞·뒤 11칸 빔(자홍)에 8칸 축(검정)을 꽂아 뒤 바퀴(북이 뒤) → 부시 → 앞 바퀴(뒤집어 북이 앞)를 끼워요. "
        "7번 높이 빔에 팔레트 축 받침 둘(2·3번, 9·10번)을 핀으로 달아요.",
        "11칸 축(노랑)에 팔레트 머리를 꿰어 받침에 걸고, 머리 옆 핀 구멍에 5칸 빔(진자)을 달아요. 진자 4번 구멍에 3칸 축과 20이 기어 두 개(추). 뒤 바퀴 북의 끈을 노랑 고무줄로 아랫변 5번 핀에 걸어요.",
        "틀 오른쪽 옆에서 보며 진자를 앞뒤로 흔들어요. 머리가 앞으로 기울면 뒤 바퀴 이가, 뒤로 기울면 앞 바퀴 이가 걸리는지 봐요.",
    ],
    ask=["옆에서 보면 팔레트 머리가 기울 때 앞쪽 끝과 뒤쪽 끝의 높이가 어떻게 달라질까요?",
         "두 바퀴 사이를 더 멀리 떨어뜨리면 진자는 더 작게 흔들려도 될까요?"],
    note="300 과 같은 부품이에요(STL 도 300 것). 바퀴는 이 난 판을 바닥에, 팔레트 머리는 단면을 바닥에 대고 세워서, 받침은 넓은 옆면을 바닥에 대고 뽑아요(빔 앞면에서 가로 구멍까지 16.3).",
    common=[],
    simplify=["책의 301 은 옆모습 판화(세로 판 둘 + 반원 판)예요. 여기서는 300 과 같은 장치를 옆에서 본 그림으로 보여요.",
              "책의 갈고리 이 16개 대신 둥근 이끝을 단 굵은 이 12개, 반원 판 대신 계산으로 깎은 머리, 진자는 5칸 빔과 20이 기어 두 개예요.",
              "앞 바퀴는 같은 바퀴를 뒤집어 끼워 반 칸 엇갈리게 했어요(두 판 사이 부시). 팔레트 축(가로)은 출력 받침 두 개가 받쳐요.",
              "태엽통 대신 북에 감은 끈을 노랑 고무줄이 당겨 바퀴를 돌려요(발을 달아 세워서 추를 책상 밖으로 늘어뜨릴 수 없어서). 추는 5칸 빔 4번 구멍(5번이면 틀 아래 테에 닿음)."],
)


# ── 검사 ─────────────────────────────────────────────
def check():
    rows, run, jam = simulate()
    hs = halves(rows, +1, move=0.1)[1:]
    adv = [h["adv"] for h in hs]
    ov = max(wheel_at(phi).intersection(pal_at(psi)).area for t, psi, phi in rows[::3])
    jam = jam and ov > 1e-2
    web = box(WEB[0], -21.0, WEB[1], 5.0)
    ov_web = max(unary_union([g for g, a in teeth(phi, "f", False)] + [g for g, a in teeth(phi, "b", False)]).intersection(
        unary_union([to_world(web, psi, z) for z in (LAY["b"][0], LAY["f"][1])])).area for t, psi, phi in rows[::6])
    lock = [hs[0]["psi_rel"], hs[1]["psi_unl"], hs[1]["psi_rel"], hs[0]["psi_unl"]]
    tip_gap = 2 * RT * math.sin(math.radians(PITCH / 2)) - 2 * RHO
    hl = HEAD_L / 2
    zspan = (Z0 - hl, Z0 + hl)
    cover = zspan[0] <= LAY["b"][0] - 0.5 and zspan[1] >= LAY["f"][1] + 0.5
    # 진자 추(20이 기어, 반지름 11): 틀 빈칸 안에서 흔들려 틀·책상에 닿지 않음
    bob_r = 10.8
    bob = Point(BOB_X, BOB_Y).buffer(bob_r, 48)
    bob_in = frame_window(11, 15, 0, 0).contains(bob)
    bob_zmin = Z0 - (YP - BOB_Y) * math.sin(math.radians(AMP)) - bob_r
    ext = P.AX_LEN / 2 * math.cos(math.radians(45)) + P.AX_W / 2 * math.sin(math.radians(45))
    wall = min(5.0, HEAD_L / 2) - ext
    thin = thin_area(head())
    ok = all(abs(a - PITCH / 2) < 0.05 for a in adv) and not run and not jam
    return [
        ("한 번 흔들릴 때 바퀴가 반 칸(15°)씩 감", ok, " / ".join(f"{a:.2f}°" for a in adv[:4]) + (" (헛돎)" if run else "") + (" (걸림)" if jam else "")),
        ("진자 한 번 오감에 이 하나(30°)", abs(adv[0] + adv[1] - PITCH) < 0.1, f"{adv[0] + adv[1]:.2f}°"),
        ("놓는 진자 각(이가 머리 위 비탈을 넘어감)", True, " / ".join(f"{h['psi_rel']:+.2f}°" for h in hs[:2]) + f" (흔들림 ±{AMP:.0f}°)"),
        ("풀림 진자 각(잠금면을 벗어나 비탈로)", True, " / ".join(f"{h['psi_unl']:+.2f}°" for h in hs[:2])),
        ("잠김 각(다른 바퀴 이가 내려앉는 진자 각 ~ 그 이가 풀리는 진자 각, 끝까지 갔다 오는 동안 잠김)", abs(lock[0] - lock[1]) > 1.0 and abs(lock[2] - lock[3]) > 1.0,
         f"{abs(lock[0] - lock[1]):.2f}° / {abs(lock[2] - lock[3]):.2f}°"),
        ("충격 / 드롭 / 되튐(바퀴 각)", all(h["drop"] < 12 for h in hs), f"충격 {hs[0]['impulse']:.2f}°, 드롭 {hs[0]['drop']:.2f}°, 되튐 {hs[0]['recoil']:.2f}°"),
        ("겹침 0: 두 바퀴 이 × 머리(앞·뒤 바퀴 두께 안 여러 깊이)", ov < 1e-2, f"{ov:.4f} mm²"),
        ("겹침 0: 이 × 팔레트 몸통 판", ov_web < 1e-2, f"{ov_web:.4f} mm²"),
        ("머리가 두 바퀴 두께를 다 덮음(앞뒤 길이)", cover, f"머리 z {zspan[0]:.1f}~{zspan[1]:.1f}, 바퀴 {LAY['b'][0]:.1f}~{LAY['f'][1]:.1f}"),
        ("이끝 사이 빈칸(이 간격 6 mm 이상)", tip_gap >= 6, f"{tip_gap:.1f} mm"),
        ("진자 추가 틀 빈칸 안에서 흔들림(틀·책상과 안 닿음)", bob_in, f"추 중심 ({BOB_X:.0f}, {BOB_Y:.0f}), 아래 끝 높이 {BOB_Y - bob_r:.1f} mm, 가장 뒤로 기울 때 z {bob_zmin:.1f}"),
        ("살 두께: 가로 십자 구멍 둘레 / 머리에 2 mm 보다 얇은 곳", wall >= 2.0 and thin < 0.5, f"{wall:.2f} mm / {thin:.2f} mm²"),
    ] + stand_rows()


# ═════════════ 조립 자리(입체·단계 그림용) ═════════════
# 틀 좌표 mm: x 오른쪽(= 위 그림 x), y 뒤(앞 = −y, 위 그림의 앞 z 는 y = −z), z 위(= 위 그림 y). 세운 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
# 층(뒤 → 앞, 바퀴 축): 뒤 부시 [16, 24] → 뒤 빔 [8, 16] → 틀 [0, 8] → 앞 빔 [−8, 0] → 뒤 바퀴 북 [−16.3, −8.3] → 뒤 바퀴 판 [−20.3, −16.3]
#   → 띄우개 부시 [−28.3, −20.3] → 앞 바퀴 판 [−32.3, −28.3] → 앞 바퀴 북 [−40.3, −32.3]. 8칸 축 [−40, 24].
# 팔레트: 7번 높이 앞 빔 [−8, 0] 앞에 받침(밑면 y −8), 가로 구멍 y −Z0. 머리는 y −Z0 ± 9, 진자 5칸 빔은 머리 오른쪽(x 44~52).
FRAME = HOL.Frame("frame11x15", at=(0.0, 4.0, 0.0), i="+x", j="+z")   # 세운 11×15 틀(구멍 축 y)
BAND_PIN = (32.0, 0.0)               # 고무줄 핀 = 틀 아랫변 5번(앞뒤로 뚫린 구멍), 앞으로 반
KNOT_Z = 30.0                        # 끈과 고무줄을 묶은 곳 높이
Y_RB = (16.0, 24.0)                  # 바퀴 축 뒤 부시
Y_BK = (8.0, 16.0)                   # 뒤 빔(13번 높이)
Y_BM = (-8.0, 0.0)                   # 앞 빔(13번·7번 높이)
Y_SP = (-LAY["f"][0], -LAY["b"][1])  # 두 바퀴 판 사이 띄우개 부시
AX8_Y = (24.0, -40.0)                # 8칸 축
AX11_X = (WC[0] - 44.0, WC[0] + 44.0)  # 11칸 축(팔레트 축, 가로)
PEN_X = WEB[1] + 4.0                 # 진자 5칸 빔 가운데 x 48 (두께 x 44~52)
AX3_X = (WEB[1], WEB[1] + 3 * STUD)  # 추 3칸 축 x 44 ~ 68
GEAR_X = (BOB_X - 4.0, BOB_X + 4.0)  # 20이 기어 둘 가운데 x
FOOT_N = (2, 10)                     # 발 핀: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)     # 7칸 빔 끝 구멍 y −36 ~ 12 (핀이 앞에서 6번째 구멍)
FOOT_Z = -8.0                        # 발 빔 가운데(틀 아랫면 −4 바로 밑)
DESK = -12.0                         # 책상 = 발 빔 아랫면


def show_pose():
    """그림·겹침 검사 자세: 진자가 가운데(ψ 0)를 지날 때(두 번째 주기) — (ψ, φ)"""
    rows, _, _ = simulate()
    r = min(rows, key=lambda q: abs(q[0] - 2.5))
    return r[1], r[2]


def _rz(deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return [[c, -s, 0], [s, c, 0], [0, 0, 1]]


def _tilt(m, psi):
    """팔레트 축(y −Z0, z YP) 둘레로 ψ 기울임(ψ > 0 이면 뒤쪽이 올라감)"""
    c, s = math.cos(math.radians(psi)), math.sin(math.radians(psi))
    m = m.translate((0.0, Z0, -YP))
    return m.transform([[1, 0, 0, 0], [0, c, -s, -Z0], [0, s, c, YP]])


def wheel3d(phi, lay):
    """탈진 바퀴(판 + 북). 앞 바퀴 'f' 는 북이 앞, 뒤 바퀴 'b' 는 북이 뒤(뒤집힘) — 위 계산(teeth)과 같은 이 자리"""
    if lay == "f":
        m = _wheel_make().transform(CM.mat(_rz(phi - A0)))
        return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (WC[0], -LAY["f"][0], WC[1])))
    m = _wheel_make().transform(CM.mat(_rz(-(phi - A0))))
    return m.transform(CM.mat([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], (WC[0], -LAY["b"][1], WC[1])))


def head_at(psi):
    """팔레트 머리: 단면(x − 40, y′)을 앞뒤 18 로 늘인 것 — 제 (u, v, w) → (40 + u, −Z0 + 9 − w, YP + v), 그다음 ψ 기울임"""
    m = _pallet_make().transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (WC[0], -Z0 + HEAD_L / 2, YP)))
    return _tilt(m, psi)


def bracket_at(k):
    """받침 k(0 왼쪽, 1 오른쪽): 밑면이 빔 앞면(y −8), 앞으로 −y"""
    x0 = BR_PINS[k][0]
    return _bracket_block().transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (x0, -BEAM_F, YP)))


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("바퀴 축 빔 3칸 핀 왼쪽", ("왼변", 13), "y"), ("바퀴 축 빔 3칸 핀 오른쪽", ("오른변", 13), "y"),
            ("팔레트 빔 핀 왼쪽", ("왼변", 7), "y"), ("팔레트 빔 핀 오른쪽", ("오른변", 7), "y"),
            ("고무줄 핀", ("아랫변", 5), "y"), ("발 핀 왼쪽", ("아랫변", FOOT_N[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_N[1]), "z")]


def _beam_solid(p0, p1, hole):
    """곧은 빔(끝 구멍 p0·p1, 두 점은 한 축으로만 다름), 구멍 축 hole('x'|'y'|'z')"""
    import solids as SD
    p0, p1 = [float(v) for v in p0], [float(v) for v in p1]
    k = [i for i in range(3) if abs(p0[i] - p1[i]) > 1e-9][0]
    h = "xyz".index(hole)
    lo, hi = list(p0), list(p0)
    for i in range(3):
        if i == k:
            lo[i], hi[i] = min(p0[k], p1[k]) - 3.6, max(p0[k], p1[k]) + 3.6
        elif i == h:
            lo[i], hi[i] = p0[i] - 4.0, p0[i] + 4.0
        else:
            lo[i], hi[i] = p0[i] - 3.6, p0[i] + 3.6
    m = SD.box(lo, hi)
    n = int(round(abs(p1[k] - p0[k]) / STUD)) + 1
    for j in range(n):
        c = list(p0)
        c[k] = min(p0[k], p1[k]) + STUD * j
        a, b = list(c), list(c)
        a[h], b[h] = c[h] - 5, c[h] + 5
        m = m - SD.cylinder(a, b, 2.45, 24)
    return m


def _axle(p0, p1, deg=0.0):
    """십자 축 어림(팔 4.8 × 1.8 을 r 2.4 로 깎음) — 축 방향 x 또는 y"""
    import solids as SD
    p0, p1 = [float(v) for v in p0], [float(v) for v in p1]
    L = math.dist(p0, p1)
    cr = SD.box((-2.4, -0.9, 0), (2.4, 0.9, L)) + SD.box((-0.9, -2.4, 0), (0.9, 2.4, L))
    cr = (cr ^ SD.cylinder((0, 0, 0), (0, 0, L), 2.4, 32)).transform(CM.mat(_rz(deg)))
    d = [(b - a) / L for a, b in zip(p0, p1)]
    if abs(d[1]) > 0.5:          # y 방향: 제 (u, v, w) → (u, w·sgn, v)
        sg = 1.0 if d[1] > 0 else -1.0
        return cr.transform([[1, 0, 0, p0[0]], [0, 0, sg, p0[1]], [0, sg, 0, p0[2]]]) if sg > 0 else \
            cr.transform([[1, 0, 0, p0[0]], [0, 0, -1, p0[1]], [0, 1, 0, p0[2]]])
    return cr.transform([[0, 0, 1, p0[0]], [1, 0, 0, p0[1]], [0, 1, 0, p0[2]]])      # x 방향


def solids_at(psi, phi):
    """[(이름, 입체)] — 레고는 실제 구멍 방향대로, 출력 부품은 조립 자리"""
    import solids as SD
    wx, wz = WC
    out = [("틀", SD.frame(FRAME)),
           ("바퀴 축 앞 빔", _beam_solid((0, -4, wz), (80, -4, wz), "y")),
           ("바퀴 축 뒤 빔", _beam_solid((0, 12, wz), (80, 12, wz), "y")),
           ("팔레트 빔", _beam_solid((0, -4, YP), (80, -4, YP), "y"))]
    for x in (0.0, 80.0):
        out.append((f"3칸 핀 x{x:.0f}", SD.cylinder((x, 16, wz), (x, -8, wz), 2.4)))
        out.append((f"팔레트 빔 핀 x{x:.0f}", SD.cylinder((x, 8, YP), (x, -8, YP), 2.4)))
    out += [("8칸 축", _axle((wx, AX8_Y[0], wz), (wx, AX8_Y[1], wz), phi - A0)),      # 바퀴 십자 구멍과 같은 각
            ("뒤 부시", SD.tube((wx, Y_RB[0], wz), (wx, Y_RB[1], wz), 3.6)),
            ("띄우개 부시", SD.tube((wx, Y_SP[0], wz), (wx, Y_SP[1], wz), 3.6)),
            ("뒤 바퀴", wheel3d(phi, "b")), ("앞 바퀴", wheel3d(phi, "f"))]
    for k in (0, 1):
        out.append((f"받침 {k + 1}", bracket_at(k)))
        for x in BR_PINS[k]:
            out.append((f"받침 핀 x{x:.0f}", SD.cylinder((x, 0, YP), (x, -16, YP), 2.4)))
    out += [("11칸 축(팔레트 축)", _axle((AX11_X[0], -Z0, YP), (AX11_X[1], -Z0, YP), 45.0 + psi)),      # 머리의 45° 십자 구멍과 함께 기욺
            ("팔레트 머리", head_at(psi)),
            ("진자 5칸 빔", _tilt(_beam_solid((PEN_X, -Z0, YP - 8), (PEN_X, -Z0, YP - 40), "x"), psi))]
    for yp in PEN_HOLES:
        out.append((f"진자 핀 {yp:.0f}", _tilt(SD.cylinder((WEB[0], -Z0, YP + yp), (WEB[1] + 8, -Z0, YP + yp), 2.4), psi)))
    out.append(("추 3칸 축", _tilt(SD.cylinder((AX3_X[0], -Z0, BOB_Y), (AX3_X[1], -Z0, BOB_Y), 2.4), psi)))
    for gx in GEAR_X:
        out.append((f"20이 기어 x{gx:.0f}", _tilt(SD.tube((gx - 4, -Z0, BOB_Y), (gx + 4, -Z0, BOB_Y), 10.8 - 1.25 * 1.0), psi)))
    out.append(("고무줄 핀", SD.cylinder((BAND_PIN[0], 8, BAND_PIN[1]), (BAND_PIN[0], -8, BAND_PIN[1]), 2.4)))
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, 4.0), (x, FOOT_YC, -12.0), 2.4)))
        out.append((f"발 7칸 빔 x{x:.0f}", _beam_solid((x, FOOT_Y[0], FOOT_Z), (x, FOOT_Y[1], FOOT_Z), "z")))
    return out


def overlaps():
    """세 자세(가운데, 앞·뒤 끝)에서 모든 짝의 겹친 부피(바퀴 이 × 머리는 위 단면 계산이 0.01 mm² 까지 봄)"""
    rows, _, _ = simulate()
    sec = [r for r in rows if 1.0 <= r[0] <= 3.0]
    poses = [show_pose(), min(((r[1], r[2]) for r in sec), key=lambda q: q[0]), max(((r[1], r[2]) for r in sec), key=lambda q: q[0])]
    bad, worst, n = [], 0.0, 0
    for k, (psi, phi) in enumerate(poses):
        sol = solids_at(psi, phi)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                v = (sol[i][1] ^ sol[j][1]).volume()
                n += 1
                worst = max(worst, v)
                if v > 0.5:
                    bad.append(f"{sol[i][0]}↔{sol[j][0]}(자세 {k + 1}, ψ {psi:+.0f}°) {v:.2f}")
    return bad, worst, n


def stand_rows():
    """틀 구멍 방향·겹침·축 길이·발 검사 줄"""
    bad, worst, n = overlaps()
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    front = -LAY["f"][1] - DRUM_L       # 가장 앞 부품(앞 바퀴 북 앞면) y
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(세 자세, 입체)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("8칸 축 64 = 뒤 부시 + 뒤 빔 + 틀 + 앞 빔 + 뒤 바퀴(북+판) + 부시 + 앞 바퀴(판+북)", abs(AX8_Y[0] - AX8_Y[1] - 8 * STUD) < 1e-9
         and AX8_Y[0] == Y_RB[1] and abs(AX8_Y[1] - front) < 0.5, f"축 y {AX8_Y[0]:.0f} ~ {AX8_Y[1]:.0f}, 앞 바퀴 북 앞면 {front:.1f}"),
        ("띄우개 부시 8 = 두 바퀴 판 사이(뒤 바퀴 북이 뒤, 앞 바퀴 북이 앞 → 반 칸 엇갈림)", abs(Y_SP[1] - Y_SP[0] - STUD) < 0.05,
         f"y {Y_SP[0]:.1f} ~ {Y_SP[1]:.1f}"),
        ("받침 가로 구멍 = 팔레트 축(빔 앞면 + Z0 − 8)", abs(BEAM_F + (Z0 - BEAM_F) - Z0) < 1e-9 and bracket_at(0).bounding_box()[1] < -BEAM_F + 0.01,
         f"구멍 y {-Z0:.1f}, 받침 밑면 y {-BEAM_F:.0f}"),
        ("11칸 축 88 이 두 받침 구멍을 다 지남", AX11_X[0] <= BR_PINS[0][0] - 4.5 and AX11_X[1] >= BR_PINS[1][1] + 4.5,
         f"축 x {AX11_X[0]:.0f} ~ {AX11_X[1]:.0f}, 받침 x {BR_PINS[0][0] - 4.5:.1f} ~ {BR_PINS[1][1] + 4.5:.1f}"),
        ("추 3칸 축 24 = 진자 빔 + 20이 기어 둘", abs(AX3_X[1] - AX3_X[0] - 3 * STUD) < 1e-9 and abs(GEAR_X[1] + 4 - AX3_X[1]) < 1e-9,
         f"축 x {AX3_X[0]:.0f} ~ {AX3_X[1]:.0f}, 기어 x {GEAR_X[0] - 4:.0f} ~ {GEAR_X[1] + 4:.0f}"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음(앞 끝 ~ 진자·바퀴)", f0 <= -Z0 - 10.0 and f1 >= 12.0 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 0 ~ 8, 진자 y {-Z0:.1f}, 앞 바퀴 북 {front:.1f}), 두 발 x {FOOT_X[0]:.0f}·{FOOT_X[1]:.0f}"),
        ("고무줄 핀 ~ 끈 자리(북 왼쪽 x)", abs(BAND_PIN[0] - (WC[0] - DRUM_R)) <= 8.0, f"핀 x {BAND_PIN[0]:.0f}, 끈 x {WC[0] - DRUM_R:.0f}"),
    ]


# ── 그림 ─────────────────────────────────────────────
def front_panel(f, px, py, psi, phi, title, s=4.0):
    x0, x1, y0, y1 = 18, 62, 50, 80
    f.at(px - x0 * s, py + y1 * s, s)
    f.raw(f'<rect x="{px:.0f}" y="{py:.0f}" width="{(x1 - x0) * s:.0f}" height="{(y1 - y0) * s:.0f}" fill="#f8fafc" stroke="#cbd5e1"/>')
    win = box(x0, y0, x1, y1)
    for g, a in teeth(phi, "b"):
        f.printed(g.intersection(win), 0.45, "hp2", 0.9, dash="3 2")
    f.printed(unary_union([to_world(head(), psi, z) for z in LAY["b"]]).intersection(win), 0.35, "hp", 0.9, dash="3 2")
    f.printed(unary_union([to_world(head(), psi, z) for z in LAY["f"]]).intersection(win), 0.95, "hp", 1.2)
    for g, a in teeth(phi, "f"):
        f.printed(g.intersection(win), 0.95, "hp2", 1.1)
    f.text(px + (x1 - x0) * s / 2, py + (y1 - y0) * s + 15, title, "s", px=True)


def front_scene(f, psi, phi):
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.9)
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, DESK, x + 3.6, -4.0), "beam7", 0.6, 0.9)
    f.polyline([(WC[0] - DRUM_R, WC[1]), (WC[0] - DRUM_R, KNOT_Z)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(WC[0] - DRUM_R, KNOT_Z), (BAND_PIN[0], BAND_PIN[1] + 2)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(*BAND_PIN)
    for y in (WC[1], YP):
        g, pts = beam(11, 0, y)
        f.lego(g, "beam11", 0.95)
        for x in (0, 80):
            if y == WC[1]:
                f.lego(Point(x, y).buffer(2.4, 24), "pin3", 1.0, 0.9)
            else:
                f.pin(x, y)
    f.printed(rot(mv(wheel_plan(), *WC), phi + PITCH / 2 - A0 + 0, *WC), 0.4, "hp2", 0.8, dash="3 2")
    f.printed(rot(mv(rot(wheel_plan(), 0), *WC), phi - A0, *WC), 0.85)
    f.path(Point(*WC).buffer(DRUM_R, 64), "none", C["part_s"], 0.8, dash="3 2")
    f.axle(*WC, phi, key="axle6")
    for xs in BR_PINS:
        f.printed(box(xs[0] - 4.5, YP - 3.6, xs[1] + 4.5, YP + 3.6), 0.95, "hp", 1.2)
        for x in xs:
            f.pin(x, YP)
    f.lego(box(0, YP - 2.4, 88 - 0.2, YP + 2.4), "axle11", 1.0, 0.9)
    f.printed(to_world(pallet_section(), psi, LAY["f"][1]), 0.95, "hp", 1.3)
    g7, _ = beam(5, WEB[1] + 4.0, YP + PEN_HOLES[0], -90)
    f.lego(g7, "beam5", 0.85, 1.0)
    for yp in PEN_HOLES:
        f.pin(WEB[1] + 4.0, YP + yp)
    for gx in (BOB_X - 4.0, BOB_X + 4.0):      # 20이 기어 둘(축이 가로라 앞에서는 옆모습)
        f.lego(box(gx - 4.0, BOB_Y - 10.8, gx + 4.0, BOB_Y + 10.8), "gear20", 0.8, 0.9)
    f.lego(box(WEB[1], BOB_Y - 2.4, WEB[1] + 24.0, BOB_Y + 2.4), "axle3", 1.0, 0.8)


def side_scene(f, psi, phi):
    """오른쪽 옆에서 본 모습: 가로 = z(틀 앞면 0, 앞이 오른쪽), 세로 = y"""
    f.lego(box(-T, -3.6, 0, 115.6), "frame11x15", 0.9)
    f.lego(box(-(FOOT_Y[1] + 3.6), DESK, -(FOOT_Y[0] - 3.6), -4.0), "beam7", 0.6, 0.9)    # 발(옆에서 본 7칸 빔, 앞 = 오른쪽)
    for y in (WC[1], YP):
        f.lego(box(0, y - 3.6, T, y + 3.6), "beam11", 0.95)
    f.lego(box(-2 * T, WC[1] - 3.6, -T, WC[1] + 3.6), "beam11", 0.95)
    zb0, zb1 = LAY["b"]
    zf0, zf1 = LAY["f"]
    f.printed(box(zb0 - DRUM_L, WC[1] - DRUM_R, zb0, WC[1] + DRUM_R), 0.7, "hp", 0.9)
    f.printed(box(zb0, WC[1] - RT, zb1, WC[1] + RT), 0.8, "hp2", 1.0)
    f.lego(box(zb1, WC[1] - 3.6, zf0, WC[1] + 3.6), "bush", 0.8, 0.9)                 # 두 판 사이 띄우개 부시
    f.printed(box(zf1, WC[1] - DRUM_R, zf1 + DRUM_L, WC[1] + DRUM_R), 0.7, "hp", 0.9)  # 앞 바퀴 북(뒤집어 앞을 봄)
    f.printed(box(zf0, WC[1] - RT, zf1, WC[1] + RT), 0.95, "hp2", 1.1)
    f.lego(box(-3 * STUD, WC[1] - 2.4, 5 * STUD, WC[1] + 2.4), "axle8", 1.0, 0.8)
    f.printed(box(BEAM_F, YP - 3.6, Z0 + 5.55, YP + 3.6), 0.4, "hp", 0.8, dash="4 2")
    side = Polygon([(Z0 - HEAD_L / 2, YP - 21), (Z0 + HEAD_L / 2, YP - 21), (Z0 + HEAD_L / 2, YP + head().bounds[3]),
                    (Z0 - HEAD_L / 2, YP + head().bounds[3])])
    side = affinity.scale(side, 1, 1)
    f.printed(rot(side, psi, Z0, YP), 0.95, "hp", 1.3)
    pen = rot(box(Z0 - 3.6, BOB_Y - 3.6, Z0 + 3.6, YP + PEN_HOLES[0] + 3.6), psi, Z0, YP)
    f.lego(pen, "beam5", 0.7, 1.0)
    bc = rot(Point(Z0, BOB_Y), psi, Z0, YP)
    f.lego(Point(bc.x, bc.y).buffer(10.8, 48), "gear20", 0.7, 0.9)        # 20이 기어(축이 가로라 옆에서는 둥글게 보임)
    f.lego(Point(Z0, YP).buffer(2.4, 24), "axle11", 1.0, 0.9)


def draw():
    out = []
    rows, run, jam = simulate()
    hs = halves(rows, +1, move=0.1)[1:]
    # 부품 그림은 300 과 같은 것(이름만 301)
    f = Fig(880, 300)
    f.text(20, 32, "301 — 부품은 300 과 같아요(탈진 바퀴 2개, 팔레트 머리 1개, 받침 2개). 300 부품 그림을 보세요.", "h", "start", px=True)
    f.at(160, 170, 2.4)
    f.printed(wheel_plan())
    f.at(420, 160, 3.2)
    f.printed(mv(pallet_section(), -WC[0], 0))
    f.at(620, 160, 3.2)
    f.printed(bracket_side())
    notes(f, 260, ["왼쪽부터 탈진 바퀴(같은 것 2개, 하나는 뒤집어 끼움), 팔레트 머리 단면, 팔레트 축 받침(같은 것 2개)."])
    out.append(f.save(f"{NO}-parts.svg", f"{NO} 쌍바퀴 탈진기 부품 그림"))
    f = Fig(900, 1000)
    f.text(20, 32, "301 조립 — 오른쪽 옆에서 본 모습(앞이 오른쪽). 300 과 같은 장치예요", "h", "start", px=True)
    a = min(rows[len(rows) // 3:], key=lambda r: r[1])
    c = min(rows[len(rows) // 3:], key=lambda r: -r[1])
    for j, (r, ttl) in enumerate([(a, f"진자 {a[1]:+.0f}°: 앞쪽이 올라감 → 앞 바퀴 이가 걸림"), (c, f"진자 {c[1]:+.0f}°: 뒤쪽이 올라감 → 뒤 바퀴 이가 걸림")]):
        f.at(140 + j * 400, 520, 3.2)
        side_scene(f, -r[1], r[2])
        X, _ = f.xy(15, 0)
        f.text(X, 560, ttl, "t", px=True)
        if j == 0:
            f.label(-T / 2, 20, -18, 10, "틀(옆)", "end")
            f.label(LAY["b"][1], WC[1] + 30, 52, 128, "뒤 바퀴", "start")
            f.label(LAY["f"][1], WC[1] + 20, 52, 118, "앞 바퀴", "start")
            f.label(LAY["b"][0] - 3, WC[1], 52, 96, "뒤 바퀴 북(끈 감기)·띄우개 부시", "start")
            f.label(Z0 + 2, YP + 8, 52, 70, "팔레트 머리(앞뒤로 기욺)", "start")
            f.label(Z0, YP, 52, 52, "11칸 축 끝(가로)", "start")
            f.label(4, YP + 2, -18, 44, "받침(점선)", "end")
    # 깊이에 따른 머리 높이 그래프
    gx, gy, gw, gh = 90, 620, 700, 150
    f.raw(f'<rect x="{gx}" y="{gy}" width="{gw}" height="{gh}" fill="#f8fafc" stroke="#cbd5e1"/>')
    ps = [-AMP + 2 * AMP * i / 80 for i in range(81)]
    ytop = lambda psi, z: to_world(head(), psi, z).bounds[3]
    yf = [ytop(p, (LAY["f"][0] + LAY["f"][1]) / 2) for p in ps]
    yb = [ytop(p, (LAY["b"][0] + LAY["b"][1]) / 2) for p in ps]
    lo, hi = min(yf + yb) - 0.5, max(yf + yb) + 0.5
    X = lambda p: gx + gw * (p + AMP) / (2 * AMP)
    Y = lambda v: gy + gh - gh * (v - lo) / (hi - lo)
    f.raw('<polyline points="' + " ".join(f"{X(p):.1f},{Y(v):.1f}" for p, v in zip(ps, yf)) + f'" fill="none" stroke="{C["red"]}" stroke-width="2"/>')
    f.raw('<polyline points="' + " ".join(f"{X(p):.1f},{Y(v):.1f}" for p, v in zip(ps, yb)) + f'" fill="none" stroke="{C["blue"]}" stroke-width="2" stroke-dasharray="6 3"/>')
    tip = WC[1] - RT
    f.raw(f'<line x1="{gx}" y1="{Y(tip):.1f}" x2="{gx + gw}" y2="{Y(tip):.1f}" stroke="#475569" stroke-dasharray="3 3"/>')
    f.text(gx + gw + 6, Y(tip) + 4, "이끝 가장 낮은 높이", "s", "start", px=True)
    for p in (-AMP, 0, AMP):
        f.text(X(p), gy + gh + 16, f"{p:+.0f}°", "s", px=True)
    f.text(gx, gy - 10, "진자 각에 따른 머리 꼭대기 높이(계산): 빨강 = 앞 바퀴 깊이, 파랑 점선 = 뒤 바퀴 깊이", "t", "start", px=True)
    y = notes(f, gy + gh + 44, [
        f"계산(진자 ±{AMP:.0f}°): 한 번 흔들릴 때마다 바퀴가 " + " / ".join(f"{h['adv']:.2f}°" for h in hs[:2]) + " 가요(반 칸 = 15°).",
        "머리가 기울면 앞쪽 끝과 뒤쪽 끝의 높이가 반대로 바뀌어요: 한쪽 바퀴의 이를 막는 동안 다른 쪽 바퀴의 이는 머리 위로 지나갈 수 있어요.",
        "조립·구멍 번호는 300 조립 그림과 같아요.",
    ])
    f.table(20, y + 10, lego_rows(GUIDE["lego"]) + [("buy", "끈", "40 cm"),
                                                    ("print", "탈진 바퀴", "2개", wheel_plan()), ("print", "팔레트 머리", "1개", mv(pallet_section(), -WC[0], 0)),
                                                    ("print", "팔레트 축 받침", "2개", bracket_side())])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} 쌍바퀴 탈진기 조립 그림(옆모습)"))
    return out
