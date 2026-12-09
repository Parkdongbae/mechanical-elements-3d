# 358 원뿔 풀리로 이송 속도 바꾸기 — 손잡이로 원뿔(퓨지)을 같은 빠르기로 돌리면, 겉면의 나선 홈에 끈이 감기며 수레를 끌어온다.
# 끈이 굵은 쪽에 감길 때는 한 바퀴에 많이 감겨 수레가 빨리 오고, 가는 쪽으로 올라갈수록 적게 감겨 수레가 느려진다.
# 수레 빠르기 = 원뿔 각속도 × 끈이 감기는 반지름. 설계표: docs/mm507-sheets/358.md (r(φ) 이 감긴 각에 따라 곧게 줄어드는 나선)
# 여기서는 끈 가운데 반지름 14 → 6 mm, 2.5 바퀴, 홈 간격 4.5 mm. 원뿔은 넓은 끝(끈을 묶는 테)을 바닥에 세워 뽑는다(홈 벽 45°).
# 받침은 7×11 틀을 눕힌 것, 원뿔 축은 위아래로 서고 위에 손잡이(2칸 빔 + 3칸 핀). 수레는 5×7 틀을 눕힌 썰매(책상 위를 미끄러짐).
# 틀 구멍(holes.py, Studio 자료): 7×11 틀은 네 변 홀수 번만 위아래 구멍이라, 원뿔 축은 짧은 변 4번(가운데, 옆 구멍)이 아니라
# 짧은 변(아랫변) 3번에 세운다. 5×7 틀은 짧은 변 양 끝(1·5번)만 위아래 구멍이라, 끈 거는 핀은 수레 짧은 변 1번(모서리)에 세운다
# (수레는 책상 위에 놓일 뿐이라 끈 줄에 맞춰 놓으면 된다).
# 조립 좌표(틀 좌표 mm): 받침 틀 윗면 z 0, 책상 z −8, 아랫변 1번 구멍 (0, 0), 앞 = −y. 끈은 원뿔에서 앞(−y)으로 수레까지.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as HOL      # H 는 원뿔 높이라 다른 이름으로
import parts as P
from draw import *  # noqa: F401,F403

NO = 358
NAME = "원뿔 풀리로 이송 속도 바꾸기"

R0, R1 = 14.0, 6.0            # 끈 가운데 반지름: 묶는 곳(아래, 굵음) → 끝(위, 가늘음)
TURNS = 2.5
PITCH = 4.5                   # 홈 간격(한 바퀴에 오르는 높이)
ROPE_R = 0.5                  # 끈 반지름
LAND = 1.2                    # 끈 가운데 → 홈 둑 꼭대기(겉면)
FLAT = 0.6                    # 홈 바닥 폭
FL_H = 2.0                    # 아래 테 두께
FL_R = R0 + 3.0               # 아래 테 반지름
Z_START = FL_H + 2.4          # 첫 바퀴 홈 가운데 높이
THETA = TURNS * 2 * math.pi
Z_END = Z_START + TURNS * PITCH
H = Z_END + 2.6               # 원뿔 높이
TIE_D = 2.0                   # 끈 묶는 구멍 지름(세로)

# ── 조립 자리(단계 그림·겹침 검사용) ──
FT = HOL.THICK                # 레고 틀·빔 두께 8
FRAME = HOL.Frame("frame7x11")            # 눕힌 받침 틀: 짧은 변이 x(아랫변 = 앞), 윗면 z 0
AXIS = tuple(float(v) for v in FRAME.hole("아랫변", 3)[:2])   # 원뿔 축 (16, 0) — 아랫변 3번(위아래 구멍)
HB_Z = (0.0, 4.0)             # 반 부시(틀 위)
CONE_Z0 = HB_Z[1]             # 원뿔 넓은 끝(아래)
B2_Z = (CONE_Z0 + H, CONE_Z0 + H + FT)    # 2칸 빔 손잡이 팔
AX5_Z = (-7.5, 32.5)          # 5칸 축: 책상 위 0.5 mm ~ 2칸 빔 위로 2.25 mm
KNOB = (AXIS[0] + STUD, AXIS[1])          # 2칸 빔 둥근 구멍(3칸 핀 손잡이)
PIN3_Z = (B2_Z[0], B2_Z[0] + 3 * STUD)    # 3칸 핀: 빔 속 한 칸 + 위로 두 칸
SHOW_TURNS = 1.5              # 그림 자세: 끈이 1.5 바퀴 감김
CART_GAP = 60.0               # 그림 자세: 원뿔 축 ~ 수레 핀(앞으로). 실제로는 15 cm 쯤에서 시작
DESK = -FT


def show_wrap():
    """그림 자세에서 끈이 원뿔을 떠나는 점(감긴 각 φ = 1.5 바퀴 → 왼쪽, 앞으로 곧게)"""
    th = SHOW_TURNS * 2 * math.pi
    r = r_line(th)
    return th, (AXIS[0] + r * math.cos(th), AXIS[1] + r * math.sin(th), CONE_Z0 + Z_START + PITCH * SHOW_TURNS)


def cart_frame():
    """수레(눕힌 5×7 틀): 윗변(뒤 짧은 변) 1번 모서리 구멍이 끈이 떠나는 점과 같은 x, 원뿔 축 앞 CART_GAP"""
    _, p = show_wrap()
    x = round(p[0], 3)
    return HOL.Frame("frame5x7", at=(x, AXIS[1] - CART_GAP - 6 * STUD, -FT / 2))


def r_line(theta):
    """감긴 각 θ(묶는 곳 0) → 끈 가운데 반지름"""
    t = min(max(theta / THETA, 0.0), 1.0)
    return R0 - (R0 - R1) * t


def surface_r(phi, z):
    """겉면 반지름(φ, z 배열): 원뿔 겉면에서 나선 홈을 판 모양. φ 는 반시계, 끈은 위에서 보아 반시계로 감김"""
    phi = np.asarray(phi, dtype=float)
    z = np.asarray(z, dtype=float)
    u = (z - Z_START) / PITCH                       # 높이를 바퀴 수로
    th_z = np.clip(u, 0.0, TURNS) * 2 * np.pi       # 그 높이의 겉면 기준 각
    cone = R0 - (R0 - R1) * th_z / THETA + LAND     # 둑 꼭대기를 잇는 원뿔 겉면
    n = np.round(u - phi / (2 * np.pi))
    best = np.full(np.broadcast(phi, z).shape, 1e9)
    for dn in (-1, 0, 1):
        th = phi + 2 * np.pi * (n + dn)
        zg = Z_START + PITCH * th / (2 * np.pi)
        dz = np.abs(z - zg)
        rb = R0 - (R0 - R1) * np.clip(th, 0, THETA) / THETA - ROPE_R
        g = rb + np.maximum(dz - FLAT / 2, 0.0)     # 45° 벽
        g = np.where((th >= -0.3) & (th <= THETA + 0.3), g, 1e9)
        best = np.minimum(best, g)
    r = np.minimum(cone, best)
    r = np.where(z < FL_H, FL_R, r)
    top = R1 + LAND + 0.0
    r = np.where(z > Z_END + PITCH / 2, np.minimum(r, top), r)
    return r


def radial_solid(rfun, z0, z1, nphi=360, nz=None):
    """겉면 r(φ, z) 로 정한 회전체(물 샐 틈 없는 겉면): 옆 그물 + 아래·위 뚜껑"""
    nz = nz or int((z1 - z0) / 0.1) + 1
    zs = np.linspace(z0, z1, nz)
    phis = np.linspace(0, 2 * np.pi, nphi, endpoint=False)
    PH, ZZ = np.meshgrid(phis, zs)
    R = rfun(PH, ZZ)
    V = np.stack([R * np.cos(PH), R * np.sin(PH), ZZ], axis=-1).reshape(-1, 3)
    V = np.vstack([V, [[0, 0, z0], [0, 0, z1]]]).astype(np.float32)
    cb, ct = nz * nphi, nz * nphi + 1
    idx = lambda j, i: j * nphi + (i % nphi)  # noqa: E731
    F = []
    for j in range(nz - 1):
        for i in range(nphi):
            a, b, c, d = idx(j, i), idx(j, i + 1), idx(j + 1, i + 1), idx(j + 1, i)
            F += [(a, b, c), (a, c, d)]
    for i in range(nphi):
        F.append((cb, idx(0, i + 1), idx(0, i)))
        F.append((ct, idx(nz - 1, i), idx(nz - 1, i + 1)))
    return mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=np.asarray(F, dtype=np.uint32)))


@lru_cache(None)
def fusee():
    body = radial_solid(surface_r, 0.0, H, nphi=360)
    # 그물로 만든 몸 − 십자 구멍 − 끈 묶는 세로 구멍(첫 홈 바닥 아래로)
    hole = CM.prism(P.cross_hole(), -1, H + 1)
    tie = CM.prism(Point(R0 - ROPE_R + 0.3, 0).buffer(TIE_D / 2, 24), -1, Z_START)
    return body - hole - tie


PARTS = [
    dict(file="358-fusee-cone.stl", label="나선 홈 원뿔(퓨지)", count=1, make=fusee, probe=None),
]

GUIDE = dict(
    principle="원뿔 겉면에 나선 홈이 파여 있고, 끈은 굵은 쪽(아래)에서부터 홈을 따라 감겨 올라가요. 손잡이를 같은 빠르기로 돌려도 처음에는 굵은 곳에 감겨 "
              "한 바퀴에 끈이 많이 감기니 수레가 빨리 오고, 위로 갈수록 가는 곳에 감겨 수레가 천천히 와요. 수레 빠르기 = 돌리는 빠르기 × 끈이 감기는 반지름이에요.",
    lego=[("frame7x11", 1, "받침(눕힘)"), ("axle5", 1, "원뿔 축(세움)"), ("half_bush", 1), ("beam2", 1, "손잡이 팔"), ("pin3", 1, "손잡이"),
          ("frame5x7", 1, "수레(눕힌 썰매)"), ("pin", 1, "끈 거는 기둥")],
    buy=[("끈(지름 약 1 mm)", "40 cm")],
    steps=[
        "7×11 틀(자홍)을 책상에 눕혀요. 짧은 변(앞쪽, 왼쪽부터 1~7번)의 홀수 번 구멍만 위아래로 뚫려 있어요. 짧은 변 3번 구멍이 원뿔 자리예요.",
        "5칸 축(연회색)을 틀 짧은 변 3번(위아래로 뚫린 구멍) → 반 부시 → 원뿔(넓은 끝이 아래)로 꽂고(축 아래 끝이 책상에 닿을락 말락), 위 끝에 2칸 빔(하늘색)의 십자 구멍을 끼운 뒤 둥근 구멍에 3칸 핀(파랑)을 세워 손잡이로 써요.",
        "끈 한 끝을 원뿔 아래 테의 작은 세로 구멍에 아래에서 꿰어 매듭을 지어요. 끈을 첫 홈에 걸어요.",
        "5×7 틀(검정)을 눕혀 수레로 쓰고, 원뿔 쪽 짧은 변의 1번 구멍(모서리, 위아래로 뚫린 구멍)에 핀(검정)을 세워 끈 다른 끝을 묶어요. 수레를 원뿔에서 15 cm 쯤 앞으로 떨어뜨려 끈을 팽팽하게 해요.",
        "받침 틀을 한 손으로 눌러 잡고, 손잡이를 같은 빠르기로 돌리며 한 바퀴마다 수레가 온 거리를 자로 재어 봐요. 되감을 때는 손잡이를 거꾸로 돌리며 수레를 손으로 뒤로 당겨요.",
    ],
    ask=["손잡이를 첫 바퀴 돌릴 때와 마지막 바퀴 돌릴 때, 수레가 오는 거리는 어떻게 다를까요? 그 비는 무엇과 같을까요?",
         "끈을 위(가는 쪽)에 묶고 아래로 감아 내려가게 하면 수레 빠르기는 어떻게 바뀔까요?"],
    note="원뿔은 넓은 끝(테)을 바닥에 두고 세워 뽑아요. 나선 홈의 윗벽이 45° 라 지지대가 필요 없어요. 끈 묶는 구멍은 세로로 뚫려 있어요.",
    common=[],
    simplify=["판화의 바퀴 넷 달린 수레와 레일 대신, 눕힌 5×7 틀이 책상 위를 미끄러지는 썰매예요. 끈이 늘 원뿔 쪽으로 곧게 당겨요.",
              "수레를 되돌리는 줄·도르래·추(설계표 보충) 대신, 되감을 때 손으로 수레를 뒤로 당겨요.",
              "원뿔 축을 세워(받침을 눕혀) 끈이 책상과 나란히 수레로 가게 했어요.",
              "레고 틀의 위아래 구멍 자리에 맞추려고 원뿔은 받침 짧은 변 3번(가운데에서 한 칸 옆), 끈 핀은 수레 모서리 구멍에 달았어요. 수레는 끈 줄에 맞춰 놓아요."],
)


# ═════════════ 계산 ═════════════
def per_turn():
    """바퀴마다: 감기는 반지름(시작~끝), 한 바퀴에 감기는 끈 길이(= 수레가 오는 거리)"""
    rows = []
    k = 0
    while k < TURNS - 1e-9:
        a, b = 2 * math.pi * k, 2 * math.pi * min(k + 1, TURNS)
        n = 400
        L = sum(math.hypot(r_line(a + (b - a) * (i + 0.5) / n), PITCH / (2 * math.pi)) * (b - a) / n for i in range(n))
        rows.append((k + 1, r_line(a), r_line(b), L, (b - a) / (2 * math.pi)))
        k += 1
    return rows


def max_overhang():
    """겉면에서 위로 갈수록 반지름이 커지는 곳의 가장 큰 기울기(세운 면에서 잰 각)"""
    zs = np.arange(FL_H + 0.05, H, 0.02)
    phis = np.linspace(0, 2 * np.pi, 720, endpoint=False)
    PH, ZZ = np.meshgrid(phis, zs)
    R = surface_r(PH, ZZ)
    dr = np.diff(R, axis=0) / 0.02
    return math.degrees(math.atan(max(0.0, float(dr.max()))))


# ═════════════ 그림 ═════════════
def silhouette(phi=0.0):
    zs = np.linspace(0, H, 1200)
    rr = surface_r(np.full_like(zs, phi), zs)
    rl = surface_r(np.full_like(zs, phi + math.pi), zs)
    return Polygon([(r, z) for r, z in zip(rr, zs)] + [(-r, z) for r, z in zip(rl[::-1], zs[::-1])]).buffer(0)


def draw():
    out = []
    f = Fig(880, 560)
    f.text(20, 32, "358 나선 홈 원뿔(퓨지) 1개 — 넓은 끝(테)이 바닥(뽑는 자세)", "h", "start", px=True)
    f.at(330, 330, 9.0)
    sil = silhouette(0.0)
    f.printed(sil.difference(box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, H + 1)))
    f.text(0, -6.5, "축을 지나게 자른 모습(왼쪽·오른쪽 홈이 반 바퀴씩 엇갈림)", "s")
    f.dimension(FL_R + 2, 0, FL_R + 2, H, f"높이 {H:.1f}", (26, 4))
    f.dimension(-R0 - LAND, Z_START - 3.4, R0 + LAND, Z_START - 3.4, f"묶는 곳 끈 지름 {2 * R0:.0f}", (0, 22))
    f.label(R0 - ROPE_R + 0.5, 1.0, FL_R + 4, -2, "끈 묶는 세로 구멍(테)", "start")
    f.label(-r_line(THETA) - LAND, Z_END, -FL_R - 2, Z_END + 3, f"끝 끈 지름 {2 * R1:.0f}", "end")
    f.label(-R0 + 2, Z_START + PITCH / 2, -FL_R - 2, Z_START + 6, f"홈 간격 {PITCH} · 벽 45°", "end")
    rows = per_turn()
    x0 = 610
    f.text(x0, 90, "손잡이 한 바퀴마다", "t", "start", px=True)
    for j, h in enumerate(("바퀴", "감기는 반지름", "수레가 오는 거리")):
        f.text(x0 + 20 + [0, 90, 200][j], 112, h, "s", "middle", px=True)
    for i, (k, ra, rb, L, frac) in enumerate(rows):
        lab = f"{k}" if frac > 0.99 else f"{k}(½)"
        for j, v in enumerate((lab, f"{ra:.1f} → {rb:.1f}", f"{L:.0f} mm")):
            f.text(x0 + 20 + [0, 90, 200][j], 130 + 18 * i, v, "s", "middle", px=True)
    tot = sum(r[3] for r in rows)
    notes(f, 130 + 18 * len(rows) + 14, [f"모두 {tot:.0f} mm(끈이 감기는 길이).", f"첫 바퀴 : 끝 = 반지름 {R0:.0f} : {R1:.0f}",
                                         f"→ 수레 빠르기 {R0 / R1:.1f} 배 차이."], x=x0)
    notes(f, 480, ["끈 가운데 반지름이 감긴 각만큼 곧게 줄어드는 나선(14 → 6 mm, 2.5 바퀴). 둑 꼭대기는 끈보다 1.2 mm 높아 끈이 홈에서 빠지지 않아요."], x=20)
    out.append(f.save("358-parts.svg", "358 나선 홈 원뿔 부품 그림"))

    # ── 조립 그림: 위에서 본 모습 ──
    f = Fig(900, 760)
    f.text(20, 32, "358 조립 — 위에서 본 모습(받침 틀 눕힘, 수레 두 자리)", "h", "start", px=True)
    f.at(260, 210, 2.4)
    f.lego(mv(rot(frame(7, 11, 0, 0)[0], 90, 0, 0), 0, -16), "frame7x11", 0.9)     # 짧은 변(아랫변)이 오른쪽 세로, 3번 구멍 = (0, 0)
    C0 = (0.0, 0.0)       # 원뿔 축(받침 짧은 변 3번, 위아래 구멍)
    f.printed(Point(*C0).buffer(FL_R, 96), 0.5)
    f.printed(Point(*C0).buffer(R0 + LAND, 96), 0.9)
    f.path(Point(*C0).buffer(R1 + LAND, 64), "none", LC.PRINT_STROKE, 0.9, dash="3 2")
    f.lego(box(-3.6, -3.6, 11.6, 3.6), "beam2", 1.0, 0.9)
    f.pin(8, 0, "pin3")
    f.axle(0, 0, 0, key="axle5")
    for xs, lab, rr in ((150.0, "처음(굵은 쪽에 감김: 빨리 옴)", R0), (60.0, "나중(가는 쪽: 천천히 옴)", R1)):
        f.lego(mv(frame(7, 5, 0, 0)[0], xs, rr), "frame5x7", 0.85)      # 수레 모서리 구멍이 끈 줄 위
        f.pin(xs, rr)
        f.line(0, rr, xs, rr, "dim", extra=' style="stroke:#6b4f2a;stroke-width:1.6"')
        f.text(xs + 24, rr + 40, lab, "s")
    f.line(140, -10, 70, -10, "arr", False, True)
    f.text(105, -16, "수레가 끌려옴", "s")
    f.label(0, -R0 - LAND, 22, -32, "나선 홈 원뿔(받침 짧은 변 3번, 위아래 구멍)", "start")
    f.label(8, 0, -70, 18, "손잡이: 2칸 빔 + 3칸 핀", "start")
    f.label(60, R1, 40, 70, "끈 핀: 수레 짧은 변 1번(모서리, 위아래 구멍)", "start")
    f.text(-40, -26, "받침: 7×11 틀(눕힘)", "s")
    # 옆모습
    f.text(20, 330, "옆에서 본 모습", "t", "start", px=True)
    f.at(300, 480, 3.0)
    z0 = FT                # 그림 세로 = 책상에서 높이
    f.lego(box(-83.6, 0, 3.6, z0), "frame7x11", 0.9, 0.8)
    f.lego(box(-3.6, z0, 3.6, z0 + 4), "half_bush", 1.0, 0.8)
    s2 = mv(silhouette(0.0), 0, z0 + CONE_Z0)
    f.printed(s2, 0.95)
    f.lego(box(-2.4, z0 + AX5_Z[0], 2.4, z0 + AX5_Z[1]), "axle5", 0.4, 0.6, dash="3 2")
    f.lego(box(-3.6, z0 + B2_Z[0], 11.6, z0 + B2_Z[1]), "beam2", 1.0, 0.8)
    f.lego(box(5.6, z0 + B2_Z[1], 10.4, z0 + PIN3_Z[1]), "pin3", 1.0, 0.8)
    zs = z0 + CONE_Z0 + Z_START
    f.line(R0, zs, 150, z0 + 4, "dim", extra=' style="stroke:#6b4f2a;stroke-width:1.6"')
    f.lego(box(146.4, 0, 201.6, FT), "frame5x7", 0.85, 0.8)
    f.lego(box(147.6, FT, 152.4, FT + 8), "pin", 1.0, 0.8)
    f.line(-90, 0, 190, 0, "dim")
    f.text(170, -6, "책상", "s")
    f.label(R0 + LAND, zs + 4, 40, 50, "끈은 아래(굵은 쪽)부터 감겨 올라가요", "start")
    y = notes(f, 560, ["원뿔 축(5칸): 받침 틀 짧은 변 3번(위아래 구멍) → 반 부시 → 원뿔(넓은 끝이 아래) → 2칸 빔 손잡이. 원뿔·반 부시가 틀 위에 얹혀 돌아요(축과 함께).",
                       "끈: 원뿔 아래 테 구멍에 묶고 → 첫 홈 → 수레 모서리 구멍의 핀. 손잡이는 위에서 보아 끈을 감는 쪽으로 돌려요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "나선 홈 원뿔", "1개", Point(0, 0).buffer(FL_R, 64)), ("buy", "끈", "40 cm")])
    out.append(f.save("358-assembly.svg", "358 원뿔 풀리로 이송 속도 바꾸기 조립 그림"))
    return out


def check():
    rows = per_turn()
    Ls = [r[3] / r[4] for r in rows]                # 한 바퀴로 맞춘 거리
    tot = sum(r[3] for r in rows)
    oh = max_overhang()
    land_w = PITCH - (FLAT + 2 * (LAND + ROPE_R))
    dr_turn = (R0 - R1) / TURNS
    wall_top = R1 + LAND - math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    wall_groove = R1 - ROPE_R - math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    m = fusee()
    tie_ok = (R0 - ROPE_R + 0.3) + TIE_D / 2 < FL_R - 1.0 and (R0 - ROPE_R + 0.3) - TIE_D / 2 > math.hypot(P.AX_LEN / 2, P.AX_W / 2) + 2
    tbl = ", ".join(f"{r[0]}바퀴 {r[1]:.1f}→{r[2]:.1f} mm: {r[3]:.0f} mm" for r in rows)
    need = FT + (HB_Z[1] - HB_Z[0]) + H + FT
    bad_ov, worst_ov, n_ov = overlaps()
    _, wrap_p = show_wrap()
    return [
        ("한 바퀴에 수레가 오는 거리(바퀴마다)", Ls[0] > 2 * Ls[-1] * 0.9, tbl),
        ("수레 빠르기 비(처음 / 끝) = 감기는 반지름 비", abs(R0 / R1 - 2.33) < 0.01, f"{R0:.0f} / {R1:.0f} = {R0 / R1:.2f} 배 (같은 손잡이 빠르기에서 끝에 {R0 / R1:.1f} 배 느려짐)"),
        ("모두 감기는 끈 길이(수레가 오는 거리)", 120 < tot < 170, f"{tot:.0f} mm — 수레를 15 cm 떨어뜨려 시작"),
        ("빠르기 = 각속도 × 반지름: 1° 돌릴 때 수레 이동", True, f"처음 {R0 * math.pi / 180:.3f} mm/°, 끝 {R1 * math.pi / 180:.3f} mm/°"),
        ("끈이 홈 바닥에 앉음 / 둑이 끈보다 높음", LAND > ROPE_R + 0.4, f"둑 꼭대기가 끈 가운데보다 {LAND} mm 높음(끈 반지름 {ROPE_R})"),
        ("이웃 홈 사이 둑", land_w >= 0.4, f"둑 폭 {land_w:.2f} mm(홈 간격 {PITCH}), 한 바퀴에 반지름 {dr_turn:.1f} mm 줄어듦"),
        ("지지대 없이 뽑힘: 겉면 가장 큰 처짐 각", oh <= 45.5, f"{oh:.1f}° (홈 윗벽 45°)"),
        ("살 두께: 맨 위 ~ 십자 구멍 / 가장 가는 홈 바닥 ~ 십자 구멍", wall_top >= 2.0 and wall_groove >= 2.0, f"{wall_top:.2f} / {wall_groove:.2f} mm"),
        ("끈 묶는 구멍이 테 안에 있고 첫 홈 바닥으로 이어짐", tie_ok, f"구멍 가운데 반지름 {R0 - ROPE_R + 0.3:.1f}, 지름 {TIE_D}, 테 반지름 {FL_R}"),
        ("원뿔 축 5칸(40)에 다 꿰임", need <= 5 * STUD and AX5_Z[0] - DESK > 0 and AX5_Z[0] <= -FT + 1.0 and AX5_Z[1] >= B2_Z[1]
         and abs(AX5_Z[1] - AX5_Z[0] - 5 * STUD) < 1e-9,
         f"틀 {FT:.0f} + 반 부시 4 + 원뿔 {H:.1f} + 2칸 빔 {FT:.0f} = {need:.1f} mm, 축 z {AX5_Z[0]} ~ {AX5_Z[1]}(책상 위 {AX5_Z[0] - DESK:.1f}, 빔 위로 {AX5_Z[1] - B2_Z[1]:.2f})"),
        ("3칸 핀 손잡이: 2칸 빔 한 칸 + 위로 두 칸", abs(PIN3_Z[1] - PIN3_Z[0] - 3 * STUD) < 1e-9, f"핀 z {PIN3_Z[0]:.2f} ~ {PIN3_Z[1]:.2f}"),
        HOL.Frame.check_row(FRAME, inserts()[:1], "원뿔 축은 받침 틀의 위아래 구멍에"),
        cart_frame().check_row(inserts()[1:], "끈 핀은 수레 틀의 위아래 구멍에"),
        ("레고·원뿔끼리 겹치지 않음(입체)", not bad_ov, "; ".join(bad_ov) if bad_ov else f"입체 {n_ov}개 짝마다 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("끈이 원뿔을 떠나 수레 핀까지 곧게(그림 자세)", abs(wrap_p[0] - cart_frame().hole("윗변", 1)[0]) < 0.01, f"떠나는 점 x {wrap_p[0]:.2f}, 수레 핀 x {cart_frame().hole('윗변', 1)[0]:.2f}, 끈 높이 {wrap_p[2]:.1f} → 핀 4"),
        ("겉면이 물 샐 틈 없는 한 덩어리", len(m.decompose()) == 1, f"부피 {m.volume():.0f} mm³"),
    ]


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향) — 첫째는 받침 틀, 둘째는 수레 틀"""
    return [("원뿔 축(5칸)", ("아랫변", 3), "z"), ("끈 핀", ("윗변", 1), "z")]


def cone_at():
    """조립 자리의 원뿔(넓은 끝 z 4, 축 = 받침 아랫변 3번)"""
    return fusee().translate((AXIS[0], AXIS[1], CONE_Z0))


def solids_all():
    import solids as SD
    ax, ay = AXIS
    b2 = SD.box((ax - 3.6, ay - 3.6, B2_Z[0]), (KNOB[0] + 3.6, ay + 3.6, B2_Z[1]))
    for x in (ax, KNOB[0]):
        b2 = b2 - SD.cylinder((x, ay, B2_Z[0] - 1), (x, ay, B2_Z[1] + 1), 2.45)
    cf = cart_frame()
    cp = cf.hole("윗변", 1)
    return [("받침 틀", SD.frame(FRAME)), ("5칸 축", SD.axle((ax, ay, AX5_Z[0]), (ax, ay, AX5_Z[1]))),
            ("반 부시", SD.tube((ax, ay, HB_Z[0]), (ax, ay, HB_Z[1]), 3.6)), ("원뿔", cone_at()), ("2칸 빔", b2),
            ("3칸 핀", SD.cylinder((KNOB[0], ay, PIN3_Z[0]), (KNOB[0], ay, PIN3_Z[1]), 2.4)),
            ("수레 틀", SD.frame(cf)), ("끈 핀", SD.cylinder((cp[0], cp[1], -FT), (cp[0], cp[1], FT), 2.4))]


ALLOWED = {("5칸 축", "원뿔")}     # 원뿔의 십자 구멍에 축(겹침 입체는 축을 원기둥으로 봄)


def overlaps():
    import solids as SD
    sol = solids_all()
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            if (sol[i][0], sol[j][0]) in ALLOWED or (sol[j][0], sol[i][0]) in ALLOWED:
                continue
            v, hit = SD.overlap(sol[i][1], sol[j][1])
            worst = max(worst, v)
            if hit:
                bad.append(f"{sol[i][0]}↔{sol[j][0]} {v:.2f}")
    return bad, worst, len(sol)
