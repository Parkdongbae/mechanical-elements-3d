# 046 퓨지 체인과 태엽통 — 태엽은 많이 감겼을 때 세게, 풀릴수록 약하게 당긴다. 퓨지(나선 홈 원뿔)는 그 힘을 받는 반지름을
# 거꾸로 바꿔, 세게 당길 때는 작은 반지름(위)에서, 약해지면 큰 반지름(아래)에서 받아 「힘 × 반지름」(돌리는 힘)을 늘 같게 한다.
# 설계표: docs/mm507-sheets/046.md (힘 F = 1 − 0.4·풀린 정도, 퓨지 반지름 r = r_min / (1 − 0.4·ℓ/ℓmax) → F × r 일정, 4바퀴)
# 여기서 r_min = 8 mm(다 감김, 맨 위) → 13.3 mm(다 풀림, 맨 아래), 4바퀴, 홈 간격 4.5 mm. 체인 대신 끈, 태엽 대신 빨강 고무줄.
# 태엽통은 상자의 작은 바퀴 Ø56(타이어에 끈을 감음). 태엽통 축에 감기는 다른 끈 끝에 빨강 고무줄을 걸어 「태엽」으로 쓴다.
# 받침은 7×11 틀을 눕힌 것, 두 축은 위아래로 선다(왼변 2번 = 퓨지, 8번 = 태엽통, 사이 48). 퓨지는 테를 바닥에 세워 뽑는다.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 46
NAME = "퓨지 체인과 태엽통"

R_MIN = 8.0                   # 다 감겼을 때 끈이 떠나는 반지름(맨 위)
DROP = 0.4                    # 태엽 힘이 다 풀리면 1 → 0.6
TURNS = 4.0
PITCH = 4.5
ROPE_R = 0.5
LAND, FLAT = 1.2, 0.6
THETA = TURNS * 2 * math.pi
L_ALL = R_MIN * THETA / (1 - DROP / 2)     # 퓨지에 감기는 끈 길이(ℓmax)
R_MAX = R_MIN / (1 - DROP)                 # 다 풀렸을 때(맨 아래) 13.3
FL_H = 2.0
FL_R = R_MAX + 3.0
Z_START = FL_H + 2.4
Z_END = Z_START + TURNS * PITCH
H = Z_END + 2.6
TIE_D = 2.0

# ── 받침(7×11 틀을 눕힘: 왼변 x = 0, y = 0 ~ 80) ──
FUS = (0.0, 8.0)              # 왼변 2번
BAR = (0.0, 56.0)             # 왼변 8번
POST = (48.0, 0.0)            # 오른쪽 아래 모서리 구멍: 고무줄 기둥(5칸 축)
CC = BAR[1] - FUS[1]
BAR_R = 28.0 + ROPE_R         # 작은 바퀴 Ø56 타이어 겉면 + 끈 반지름
SPR_R = 2.4                   # 태엽 끈이 감기는 태엽통 축(십자 축) 어림 반지름
BAND_REST = 75.0 / 2          # 빨강 고무줄 Ø24(둘레 75)를 두 겹으로 편 길이


def r_vec(theta):
    """감긴 각 θ(아래 테의 묶는 곳 0, 위로 올라감) → 끈 가운데 반지름. 위(θ = THETA)가 R_MIN"""
    th = np.clip(np.asarray(theta, dtype=float), 0.0, THETA)
    phi_top = THETA - th                       # 위에서부터 잰 각(시계가 가며 풀리는 차례)
    w = np.sqrt(1 - 2 * DROP * R_MIN * phi_top / L_ALL)
    return R_MIN / w


def unwound_len(theta):
    """맨 위에서 θ 자리까지 풀린 끈 길이 ℓ(위에서부터)"""
    phi_top = THETA - theta
    w = math.sqrt(1 - 2 * DROP * R_MIN * phi_top / L_ALL)
    return L_ALL * (1 - w) / DROP


def surface_r(phi, z):
    phi = np.asarray(phi, dtype=float)
    z = np.asarray(z, dtype=float)
    u = (z - Z_START) / PITCH
    cone = r_vec(np.clip(u, 0.0, TURNS) * 2 * np.pi) + LAND
    n = np.round(u - phi / (2 * np.pi))
    best = np.full(np.broadcast(phi, z).shape, 1e9)
    for dn in (-1, 0, 1):
        th = phi + 2 * np.pi * (n + dn)
        zg = Z_START + PITCH * th / (2 * np.pi)
        dz = np.abs(z - zg)
        g = r_vec(th) - ROPE_R + np.maximum(dz - FLAT / 2, 0.0)
        g = np.where((th >= -0.3) & (th <= THETA + 0.3), g, 1e9)
        best = np.minimum(best, g)
    r = np.minimum(cone, best)
    r = np.where(z < FL_H, FL_R, r)
    r = np.where(z > Z_END + PITCH / 2, np.minimum(r, R_MIN + LAND), r)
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
    hole = CM.prism(P.cross_hole(), -1, H + 1)
    tie = CM.prism(Point(R_MAX - ROPE_R + 0.3, 0).buffer(TIE_D / 2, 24), -1, Z_START)
    return body - hole - tie


PARTS = [
    dict(file="046-fusee.stl", label="퓨지(나선 홈 원뿔, 4바퀴)", count=1, make=fusee, probe=None),
]

GUIDE = dict(
    principle="태엽(여기서는 빨강 고무줄)은 많이 감겼을 때 세게, 풀릴수록 약하게 당겨요. 다 감았을 때 끈은 퓨지의 가는 곳(위)에서 떠나서 센 힘을 짧은 팔(반지름)로 받고, "
              "풀려 갈수록 끈이 굵은 곳(아래)으로 내려와 약해진 힘을 긴 팔로 받아요. 그래서 「힘 × 팔 길이」(퓨지를 돌리는 힘)가 처음부터 끝까지 거의 같아 시계가 고르게 가요.",
    lego=[("frame7x11", 1, "받침(눕힘)"), ("axle6", 2, "퓨지 축·태엽통 축(세움)"), ("axle5", 1, "고무줄 기둥"), ("half_bush", 3), ("bush", 2),
          ("wheel_small", 1, "태엽통(타이어에 끈을 감음)"), ("beam2", 1, "열쇠(손잡이) 팔"), ("pin3", 1, "손잡이"), ("band_red", 1, "태엽 노릇")],
    buy=[("끈(지름 약 1 mm)", "60 cm(체인 대신 45 + 태엽 끈 15)")],
    steps=[
        "7×11 틀(자홍)을 책상에 눕혀요. 긴 변(왼변) 구멍을 아래에서 1~11번이라고 해요. 2번 = 퓨지 축, 8번 = 태엽통 축, 오른쪽 아래 모서리 = 고무줄 기둥이에요.",
        "6칸 축(빨강)을 왼변 2번 → 반 부시 → 퓨지(테가 아래)로 꽂고 위 끝에 2칸 빔(열쇠 팔)과 3칸 핀(손잡이)을 달아요. 다른 6칸 축은 왼변 8번 → 부시 → 반 부시 → 작은 바퀴(태엽통) → (빈칸 6 mm) → 부시로 꽂아요.",
        "체인 끈(45 cm) 한 끝을 퓨지 아래 테의 세로 구멍에 묶고, 다른 끝을 작은 바퀴 테 구멍에 묶은 뒤 바퀴 타이어에 다 감아요(퓨지에는 첫 홈에만 걸림 = 다 풀린 상태).",
        "태엽 끈(15 cm) 한 끝을 태엽통 축의 빈칸(바퀴 위)에 묶고, 다른 끝에 빨강 고무줄을 걸어 5칸 축 기둥(오른쪽 아래 모서리, 위에 반 부시)에 걸어요. 고무줄이 살짝 늘어나게 끈 길이를 맞춰요.",
        "손잡이로 퓨지를 감으면 끈이 태엽통에서 퓨지 홈으로 옮겨 감기고, 태엽통이 돌며 고무줄이 더 늘어나요. 손잡이를 잡은 채 천천히 풀어 주며 손에 오는 힘이 처음과 끝에 얼마나 같은지 느껴 봐요.",
    ],
    ask=["다 감았을 때 끈은 퓨지의 어느 쪽(굵은 쪽·가는 쪽)에서 떠날까요? 왜 그쪽이어야 할까요?",
         "퓨지 대신 같은 굵기의 원통이었다면, 감았을 때와 거의 풀렸을 때 손에 오는 힘은 어떻게 다를까요?"],
    note="퓨지는 아래 테를 바닥에 두고 세워 뽑아요(나선 홈 윗벽 45°, 지지대 없음). 끈 묶는 구멍은 아래 테에 세로로 뚫려 있어요.",
    common=[],
    simplify=["판화의 체인 대신 끈을 써요. 끈은 홈에 감겨 같은 일을 해요.",
              "태엽통 속 태엽 대신, 태엽통 축에 감기는 끈과 빨강 고무줄이 「감을수록 세게 당기는」 태엽 노릇을 해요. 고무줄 힘은 꼭 곧은 줄(늘어난 만큼 비례)은 아니라서 힘 × 반지름이 몇 % 흔들릴 수 있어요.",
              "판화의 퓨지는 계단 4단처럼 보이지만, 실제 퓨지처럼 끈이 단에서 단으로 이어지게 나선 홈 4바퀴로 했어요(설계표와 같음).",
              "태엽통은 상자의 작은 바퀴(Ø56)이고, 시계 톱니바퀴 대신 손잡이를 손으로 잡고 천천히 풀며 힘을 느껴 봐요."],
)


# ═════════════ 계산 ═════════════
def per_turn():
    """끈이 감긴 바퀴마다(아래 = 다 풀린 쪽부터): 반지름, 한 바퀴에 풀리는 끈 길이, 그 자리의 태엽 힘, 힘 × 반지름"""
    rows = []
    for k in range(int(TURNS)):
        a, b = 2 * math.pi * k, 2 * math.pi * (k + 1)
        n = 400
        L = sum(float(r_vec(a + (b - a) * (i + 0.5) / n)) * (b - a) / n for i in range(n))
        mid = (a + b) / 2
        F = 1 - DROP * unwound_len(mid) / L_ALL
        rows.append((k + 1, float(r_vec(a)), float(r_vec(b)), L, F, F * float(r_vec(mid))))
    return rows


def torque_spread():
    ths = np.linspace(0, THETA, 400)
    vals = [(1 - DROP * unwound_len(t) / L_ALL) * float(r_vec(t)) for t in ths]
    return min(vals), max(vals)


def max_overhang():
    zs = np.arange(FL_H + 0.05, H, 0.02)
    phis = np.linspace(0, 2 * np.pi, 720, endpoint=False)
    PH, ZZ = np.meshgrid(phis, zs)
    R = surface_r(PH, ZZ)
    dr = np.diff(R, axis=0) / 0.02
    return math.degrees(math.atan(max(0.0, float(dr.max()))))


def band_lengths():
    """태엽 끈이 감기는 길이 → 고무줄 길이(다 풀림 / 다 감김)"""
    wind = L_ALL / (2 * math.pi * BAR_R) * 2 * math.pi * SPR_R
    lu = BAND_REST / (1 - DROP) * (1 - DROP) + 0.0
    # 힘 비 0.6 이 되도록: (lu − rest) / (lu + wind − rest) = 0.6
    lu = BAND_REST + 0.6 * wind / (1 - 0.6)
    return wind, lu, lu + wind


# ═════════════ 그림 ═════════════
def silhouette(phi=0.0):
    zs = np.linspace(0, H, 1500)
    rr = surface_r(np.full_like(zs, phi), zs)
    rl = surface_r(np.full_like(zs, phi + math.pi), zs)
    return Polygon([(r, z) for r, z in zip(rr, zs)] + [(-r, z) for r, z in zip(rl[::-1], zs[::-1])]).buffer(0)


def draw():
    out = []
    f = Fig(980, 600)
    f.text(20, 32, "046 퓨지(나선 홈 원뿔) 1개 — 아래 테가 바닥(뽑는 자세)", "h", "start", px=True)
    f.at(380, 360, 8.0)
    f.printed(silhouette(0.0).difference(box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, H + 1)))
    f.text(0, -6, "축을 지나게 자른 모습", "s")
    f.dimension(FL_R + 2, 0, FL_R + 2, H, f"높이 {H:.1f}", (26, 4))
    f.label(-R_MIN - LAND, Z_END + 0.5, -FL_R - 3, Z_END + 4, f"다 감김: 끈이 떠나는 곳(반지름 {R_MIN:.0f})", "end")
    f.label(-R_MAX - LAND + 0.5, Z_START + 1, -FL_R - 3, Z_START - 3, f"다 풀림: 반지름 {R_MAX:.1f}", "end")
    f.label(R_MAX - ROPE_R + 0.6, 1.0, FL_R + 4, -3, "끈 묶는 세로 구멍(테)", "start")
    rows = per_turn()
    x0 = 640
    f.text(x0, 90, "끈이 감긴 바퀴마다(아래부터)", "t", "start", px=True)
    heads = ("바퀴", "팔(반지름)", "한 바퀴에 풀림", "태엽 힘", "힘×팔")
    xs = (0, 55, 135, 200, 260)
    for j, h_ in enumerate(heads):
        f.text(x0 + 10 + xs[j], 112, h_, "s", "middle", px=True)
    for i, (k, ra, rb, L, F, tq) in enumerate(rows):
        vals = (f"{k}", f"{ra:.1f}→{rb:.1f}", f"{L:.0f} mm", f"{F * 100:.0f}%", f"{tq / R_MIN:.3f}")
        for j, v in enumerate(vals):
            f.text(x0 + 10 + xs[j], 130 + 18 * i, v, "s", "middle", px=True)
    lo, hi = torque_spread()
    notes(f, 130 + 18 * len(rows) + 16, ["1바퀴 = 가장 아래(다 풀린 쪽), 4바퀴 = 맨 위(다 감긴 쪽).", f"힘 × 팔은 다 감김 = 1 로 잼: {lo / R_MIN:.3f} ~ {hi / R_MIN:.3f}.",
                                         f"퓨지에 감기는 끈 {L_ALL:.0f} mm = 태엽통(Ø56) {L_ALL / (2 * math.pi * BAR_R):.2f} 바퀴."], x=x0)
    notes(f, 520, [f"팔(반지름) = {R_MIN:.0f} ÷ (1 − 0.4 × 풀린 끈 ÷ {L_ALL:.0f}) — 태엽 힘이 100% → 60% 로 줄어드는 만큼 팔이 {R_MIN:.0f} → {R_MAX:.1f} mm 로 길어져요.",
                   "나선 홈: 홈 간격 4.5, 벽 45°, 둑 꼭대기는 끈보다 1.2 mm 높아 끈이 빠지지 않아요."], x=20)
    out.append(f.save("046-parts.svg", "046 퓨지 부품 그림"))

    # ── 조립 그림 ──
    f = Fig(900, 820)
    f.text(20, 32, "046 조립 — 위에서 본 모습(받침 틀 눕힘)과 옆모습", "h", "start", px=True)
    f.at(170, 420, 3.0)
    fr, bot, left, right, top = frame(7, 11, 0, 0)
    f.lego(fr, "frame7x11", 0.9)
    hole_numbers(f, right, dx=6.5, dy=-1.0)
    f.lego(Point(*BAR).buffer(28, 96), "wheel_small", 0.55)
    f.lego(Point(*BAR).buffer(20, 96), "beam3_white", 0.4, 0.6)
    f.printed(Point(*FUS).buffer(FL_R, 96), 0.45)
    f.printed(Point(*FUS).buffer(R_MAX + LAND, 96), 0.9)
    f.path(Point(*FUS).buffer(R_MIN + LAND, 64), "none", LC.PRINT_STROKE, 0.9, dash="3 2")
    # 다 풀린 상태: 끈이 퓨지 큰 반지름에서 태엽통으로(오른쪽 바깥 접선)
    b = math.asin((BAR_R - R_MAX) / CC)
    p1 = (FUS[0] + R_MAX * math.cos(b), FUS[1] - R_MAX * math.sin(b))
    p2 = (BAR[0] + BAR_R * math.cos(b), BAR[1] - BAR_R * math.sin(b))
    f.line(*p1, *p2, "dim", extra=' style="stroke:#6b4f2a;stroke-width:1.8"')
    f.line(*BAR, *POST, "dim", extra=f' style="stroke:{LC.color_of("band_red")[1]};stroke-width:2.2"')
    f.lego(Point(*POST).buffer(3.0, 32), "half_bush", 1.0, 0.8)
    f.axle(*POST, 0, key="axle5")
    f.lego(box(-3.6, FUS[1] - 3.6, 11.6, FUS[1] + 3.6), "beam2", 1.0, 0.9)
    f.pin(8, FUS[1], "pin3")
    f.axle(*FUS, 0, key="axle6")
    f.axle(*BAR, 0, key="axle6")
    f.label(FUS[0] - R_MAX, FUS[1], -40, -14, "왼변 2번: 퓨지(위에 열쇠 손잡이)", "start")
    f.label(BAR[0] + 20, BAR[1] + 19, 26, 100, "왼변 8번: 태엽통(작은 바퀴, 타이어에 끈)", "start")
    f.label((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, 60, 44, "끈(체인 대신)", "start")
    f.label((BAR[0] + POST[0]) / 2 + 2, (BAR[1] + POST[1]) / 2, 60, 28, "태엽 끈 + 빨강 고무줄", "start")
    f.label(*POST, 60, -10, "고무줄 기둥(5칸 축, 오른쪽 아래 구멍)", "start")
    f.text(24, -24, "위에서 본 모습: 다 풀린 상태(끈이 퓨지 맨 아래 홈에만)", "s")
    # 옆모습
    f.at(560, 360, 3.2)
    f.lego(box(-3.6, 0, 83.6, T), "frame7x11", 0.9, 0.8)
    f.line(-10, 0, 90, 0, "dim")
    f.lego(box(FUS[1] - 3, T, FUS[1] + 3, T + 4), "half_bush", 1.0, 0.8)
    f.printed(mv(silhouette(0.0), FUS[1], T + 4), 0.95)
    f.lego(box(FUS[1] - 3.6, T + 4 + H, FUS[1] + 11.6, T + 4 + H + T), "beam2", 1.0, 0.8)
    f.lego(box(FUS[1] + 5.6, T + 4 + H + T, FUS[1] + 10.4, T + 4 + H + T + 16), "pin3", 1.0, 0.8)
    zb0 = T + 12
    f.lego(box(BAR[1] - 3.6, T, BAR[1] + 3.6, T + 8), "bush", 1.0, 0.8)
    f.lego(box(BAR[1] - 3, T + 8, BAR[1] + 3, T + 12), "half_bush", 1.0, 0.8)
    f.lego(box(BAR[1] - 28, zb0, BAR[1] + 28, zb0 + 14), "wheel_small", 0.9, 0.8)
    f.lego(box(BAR[1] - 3.6, zb0 + 20, BAR[1] + 3.6, zb0 + 28), "bush", 1.0, 0.8)
    f.lego(box(BAR[1] - 2.4, 0.2, BAR[1] + 2.4, 48.2), "axle6", 0.35, 0.6, dash="3 2")
    f.lego(box(FUS[1] - 2.4, 0.2, FUS[1] + 2.4, 48.2), "axle6", 0.35, 0.6, dash="3 2")
    f.line(FUS[1] + R_MAX, T + 4 + Z_START, BAR[1] - 28, zb0 + 7, "dim", extra=' style="stroke:#6b4f2a;stroke-width:1.6"')
    f.label(BAR[1], zb0 + 17, 70, 70, "빈칸 6 mm: 태엽 끈이 감기는 곳", "end")
    f.text(30, -10, "옆모습(받침 왼변을 앞에서)", "s")
    wind, lu, lw = band_lengths()
    y = notes(f, 520, ["감기: 손잡이로 퓨지를 돌리면 끈이 태엽통에서 풀려 퓨지 홈으로 아래부터 위로 감기고, 태엽통이 돌며 태엽 끈을 감아 고무줄이 늘어나요.",
                       "풀기(시계가 감): 고무줄이 태엽통을 되돌리며 끈을 퓨지에서 위부터 풀어 가요. 손잡이를 잡고 천천히 풀어 주세요.",
                       f"고무줄: 다 풀렸을 때 {lu:.0f} mm(빨강 고무줄 편 길이 {BAND_REST:.0f}), 다 감으면 {lw:.0f} mm — 늘어난 만큼 힘이 100% : 60% 쯤이 되게 끈 길이를 맞춰요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "퓨지", "1개", Point(0, 0).buffer(FL_R, 64)), ("buy", "끈", "60 cm")])
    out.append(f.save("046-assembly.svg", "046 퓨지 체인과 태엽통 조립 그림"))
    return out


def check():
    rows = per_turn()
    lo, hi = torque_spread()
    oh = max_overhang()
    land_w = PITCH - (FLAT + 2 * (LAND + ROPE_R))
    wall = R_MIN - ROPE_R - math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    wind, lu, lw = band_lengths()
    bar_turns = L_ALL / (2 * math.pi * BAR_R)
    clear = CC - FL_R - 28.0
    plain = (1.0 * R_MIN) / ((1 - DROP) * R_MIN)       # 같은 굵기 원통이었다면 처음/끝 돌리는 힘 비
    m = fusee()
    tbl = " · ".join(f"{k}바퀴 팔 {ra:.1f}→{rb:.1f}, 풀림 {L:.0f} mm, 힘 {F * 100:.0f}%" for k, ra, rb, L, F, tq in rows)
    return [
        ("감긴 자리마다 팔(반지름)과 한 바퀴에 풀리는 길이", rows[0][3] > rows[-1][3], tbl),
        ("힘 × 팔이 늘 같음(설계 식)", hi / lo - 1 < 0.002, f"다 감김 = 1 로 잴 때 {lo / R_MIN:.4f} ~ {hi / R_MIN:.4f}"),
        ("견주기: 같은 굵기 원통이었다면", plain > 1.5, f"처음과 끝의 돌리는 힘 비 {plain:.2f} 배(퓨지는 1.00 배)"),
        ("다 감겼을 때 끈이 가는 쪽(위)에서 떠남", float(r_vec(THETA)) < float(r_vec(0)), f"맨 위 반지름 {float(r_vec(THETA)):.1f} < 맨 아래 {float(r_vec(0)):.1f} mm"),
        ("퓨지에 감기는 끈 길이 / 태엽통(Ø56) 바퀴 수", 0.8 < bar_turns < 2.5, f"{L_ALL:.0f} mm / {bar_turns:.2f} 바퀴"),
        ("태엽 노릇 고무줄 늘어남(빨강 Ø24, 두 겹 편 길이 37.5)", lw / BAND_REST < 3.0, f"태엽 끈 {wind:.0f} mm 감김 → 고무줄 {lu:.0f} → {lw:.0f} mm({lu / BAND_REST:.2f} → {lw / BAND_REST:.2f} 배), 기둥까지 {math.hypot(POST[0] - BAR[0], POST[1] - BAR[1]):.0f} mm"),
        ("이웃 홈 사이 둑 / 둑이 끈보다 높음", land_w >= 0.4 and LAND > ROPE_R + 0.4, f"둑 폭 {land_w:.2f} mm, 둑 높이 {LAND} mm"),
        ("지지대 없이 뽑힘: 겉면 가장 큰 처짐 각", oh <= 45.5, f"{oh:.1f}° (홈 윗벽 45°)"),
        ("살 두께: 가장 가는 홈 바닥 ~ 십자 구멍", wall >= 2.0, f"{wall:.2f} mm"),
        ("퓨지 테와 태엽통 바퀴가 닿지 않음", clear >= 2.0, f"{clear:.1f} mm"),
        ("퓨지 축 6칸(48)에 다 꿰임", T + 4 + H + T <= 48.0, f"틀 7.8 + 반 부시 4 + 퓨지 {H:.1f} + 2칸 빔 7.8 = {T + 4 + H + T:.1f} mm"),
        ("겉면이 물 샐 틈 없는 한 덩어리", len(m.decompose()) == 1, f"부피 {m.volume():.0f} mm³"),
    ]
