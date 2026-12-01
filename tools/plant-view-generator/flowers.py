"""Generate two botanical illustrations from shared, repeatable 3D geometry."""

import math
import random
from pathlib import Path

from meshkit import Mesh


TAU = math.tau
UP = (0, 0, 1)
ORIGIN = (0, 0, 0)
MODELS = Path(__file__).resolve().parents[2] / 'public' / 'plant-view' / 'models'


def plus(a, b):
    return tuple(x + y for x, y in zip(a, b))


def times(v, factor):
    return tuple(x * factor for x in v)


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def unit(v):
    return times(v, 1 / math.sqrt(sum(x * x for x in v)))


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0])


def frame(direction):
    axis = unit(direction)
    reference = (0, 1, 0) if abs(axis[2]) > .93 else UP
    right = unit(cross(reference, axis))
    return axis, right, cross(axis, right)


def local(origin, axes, height, radius=0, angle=0):
    along, right, across = axes
    x, y = radius * math.cos(angle), radius * math.sin(angle)
    return tuple(p + h * height + r * x + a * y for p, h, r, a in zip(origin, along, right, across))


def polar(angle, radius, z):
    return (radius * math.cos(angle), radius * math.sin(angle), z)


def ring_faces(count, bands):
    return [(i * count + j, i * count + (j + 1) % count,
             (i + 1) * count + (j + 1) % count, (i + 1) * count + j)
            for i in range(bands) for j in range(count)]


def profiles(m, base, axes, rings, count):
    vertices, colors = [], []
    for z, radius, color in rings:
        vertices.extend(local(base, axes, z, radius, TAU * j / count) for j in range(count))
        colors.extend([color] * count)
    m.surface(vertices, ring_faces(count, len(rings) - 1), colors)


def caudex(m):
    # Each root flare is part of the same smooth caudex, disappearing gradually into the bark.
    heights = [0, .025, .055, .095, .15, .22, .30, .39, .47, .55, .63, .70, .75]
    widths = [.207, .211, .221, .231, .247, .252, .233, .202, .169, .137, .101, .071, .031]
    root_peaks = [(-.12, .175, .32), (.86, .132, .31), (2.05, .146, .35),
                  (3.10, .109, .34), (4.13, .165, .29), (5.13, .11, .37)]
    vertices, colors = [], []
    count = 54
    for z, radius in zip(heights, widths):
        for j in range(count):
            a = TAU * j / count
            ridges = 0
            for az, length, spread in root_peaks:
                delta = math.atan2(math.sin(a - az - z * .4), math.cos(a - az - z * .4))
                ridges += length * math.exp(-.5 * (delta / spread) ** 2 - z / .115)
            scallops = .044 * math.cos(5 * a + .6 + z) + .049 * math.sin(3 * a - .7)
            r = radius * (1 + scallops) + ridges
            vertices.append((-.061 * math.sin(z * 4.3) + r * math.cos(a),
                             .046 * math.sin(3.1 * z) + .94 * r * math.sin(a), z))
            grain = 3.2 * math.sin(7 * a + 1.5 * z) + 2.5 * math.cos(3 * a - 2 * z)
            shade = grain - 14 * math.exp(-z / .10)
            colors.append((169 + shade, 165 + shade, 142 + .9 * shade))
    m.surface(vertices, ring_faces(count, len(heights) - 1), colors)
    m.surface([ORIGIN] + vertices[:count], [(0, 1 + (j + 1) % count, 1 + j) for j in range(count)], '#938a77')
    cap = tuple(sum(v[k] for v in vertices[-count:]) / count for k in range(3))
    m.surface([cap] + vertices[-count:], [(0, 1 + j, 1 + (j + 1) % count) for j in range(count)], '#a9a58d')


def curved_branch(m, points, radii, color, sides=11):
    path, widths = [], []
    for i in range(len(points) - 1):
        a, b, c, d = points[max(i - 1, 0)], points[i], points[i + 1], points[min(i + 2, len(points) - 1)]
        for t in (0, 1 / 3, 2 / 3):
            path.append(tuple(.5 * (2 * q + (-p + r) * t + (2 * p - 5 * q + 4 * r - s) * t ** 2
                                    + (-p + 3 * q - 3 * r + s) * t ** 3)
                              for p, q, r, s in zip(a, b, c, d)))
            widths.append(radii[i] * (1 - t) + radii[i + 1] * t)
    m.tube(path + [points[-1]], widths + [radii[-1]], color, sides=sides)


def adenium_leaf(m, base, angle, length, width, tilt, rng):
    # Oblanceolate blade, glossy raised midrib and recurved, rounded shoulders.
    direction = unit((math.cos(angle), math.sin(angle), tilt))
    sideways = (-math.sin(angle), math.cos(angle), rng.uniform(-.65, .65))
    side = unit(sideways)
    normal = unit(cross(direction, side))
    rows = [(0, .018), (.19, .22), (.42, .60), (.64, .94), (.78, 1), (.90, .73), (1, .065)]
    vertices, faces, vein, vein_faces = [], [], [], []
    roll = rng.uniform(-.13, .13)
    arch = length * rng.uniform(.085, .16)
    for i, (t, spread) in enumerate(rows):
        p = plus(plus(base, times(direction, length * t)), times(normal, math.sin(t * math.pi) * arch))
        mid = plus(p, times(normal, .09 * width * spread))
        for x in [-1, 0, 1]:
            v = plus(p, times(side, spread * width * x * .5))
            vertices.append(mid if x == 0 else plus(v, times(normal, roll * width * x * spread)))
        rib_half = width * (.018 + .016 * (1 - t)) * math.sin(t * math.pi) + .0002
        vein.extend([plus(mid, plus(times(side, -rib_half), times(normal, .0007))),
                     plus(mid, plus(times(side, rib_half), times(normal, .0007)))])
        if i:
            k = (i - 1) * 3
            faces.extend([(k, k + 3, k + 4, k + 1), (k + 1, k + 4, k + 5, k + 2)])
            v = (i - 1) * 2
            vein_faces.append((v, v + 2, v + 3, v + 1))
    m.surface(vertices, faces, rng.choice(['#437951', '#396e49', '#4b8152', '#568951', '#47784a', '#668e51']))
    m.surface(vein, vein_faces, '#87a566')


def desert_rose(m, base, direction, radius, rng):
    axes = frame(direction)
    r = radius
    colors = rng.choice([
        ('#f8d7bd', '#f4b9b8', '#ed859d', '#d9597e', '#c9436c'),
        ('#f7d8bd', '#f8c2c6', '#ed8eac', '#de638f', '#d14c79'),
        ('#f9dbbd', '#f8c6c0', '#f197a5', '#df627e', '#cd4b6a'),
    ])
    phase = rng.uniform(0, TAU)
    rings = [(0, .052, '#c6a191'), (.18, .11, '#cda38c'), (.39, .14, '#bd8e7f'),
             (.62, .155, '#b48273'), (.74, .22, '#f0c19a'), (.82, .32, colors[0])]
    profiles(m, base, axes, [(h * r, w * r, c) for h, w, c in rings], 20)
    # A visible eye deep inside the open, five-lobed fused corolla.
    center = local(base, axes, .405 * r)
    eye = [local(base, axes, .415 * r, .137 * r, TAU * j / 15) for j in range(15)]
    m.surface([center] + eye, [(0, j + 1, (j + 1) % 15 + 1) for j in range(15)], '#ad7951')

    for petal in range(5):
        angle = phase + TAU * petal / 5
        twist = rng.uniform(.10, .23)
        length = rng.uniform(.97, 1.04)
        tip_lift = rng.uniform(-.06, .08)
        # The first ring forms an unbroken lip; the outer lobes partially overlap and curl back.
        rings = [(0, .315, .632, .816, .00), (.19, .50, .665, .94, .014),
                 (.48, .76, .67, 1.08, .06), (.74, .94, .59, 1.11, .145),
                 (.92, 1.03, .37, 1.06, .115), (1, 1.055, .11, 1.015, .030)]
        vertices, shades, faces = [], [], []
        for j, (t, dist, half_angle, level, retreat) in enumerate(rings):
            for f in (-1, -.5, 0, .5, 1):
                a = angle + twist * t + half_angle * f
                d = r * (dist * (1 + (length - 1) * t) - retreat * f * f)
                h = r * (level + tip_lift * t + .055 * math.sin(math.pi * t) * (1 - abs(f))
                         - .070 * t * f * f + .040 * f * t)
                vertices.append(local(base, axes, h, d, a))
                shades.append(colors[min(j, len(colors) - 1)])
            if j:
                offset = (j - 1) * 5
                faces.extend((offset + c, offset + 5 + c, offset + 6 + c, offset + c + 1) for c in range(4))
        m.surface(vertices, faces, shades)
        # A thin nectar guide follows the centre of each lobe, fading into the pink limb.
        centerline = [mix(vertices[2], vertices[7], .10), vertices[7], mix(vertices[7], vertices[12], .35)]
        lateral = unit(tuple(x - y for x, y in zip(vertices[8], vertices[6])))
        guide = []
        for p, width in zip(centerline, (.005, .014, .001)):
            p = plus(p, times(axes[0], .0025 * r))
            guide.extend((plus(p, times(lateral, -r * width)), plus(p, times(lateral, r * width))))
        m.surface(guide, [(0, 2, 3, 1), (2, 4, 5, 3)], '#e59a96')


def rose_bud(m, base, direction, length, rng):
    axes = frame(direction)
    rings = [(0, .06, '#8f9a72'), (.22, .13, '#b4a486'), (.45, .18, '#d3a29a'),
             (.68, .23, '#d98698'), (.84, .17, '#d77390'), (1, .012, '#d06280')]
    profiles(m, base, axes, [(z * length, w * length, c) for z, w, c in rings], 7)


def rose_cluster(m, tip, a, rng, flower_count):
    n = rng.choice((8, 9, 10))
    start = rng.uniform(0, TAU)
    for j in range(n):
        angle = start + j * 2.40 + rng.uniform(-.22, .22)
        leaf_base = plus(tip, polar(angle, .007, -.035 + .007 * j))
        adenium_leaf(m, leaf_base, angle, rng.uniform(.151, .230), rng.uniform(.055, .082),
                     rng.uniform(-.50, .93), rng)
    for j in range(flower_count):
        heading = a + (j - (flower_count - 1) / 2) * 1.84 + rng.uniform(-.20, .20)
        spread = rng.uniform(.065, .105)
        end = plus(tip, polar(heading, spread, rng.uniform(.055, .10)))
        m.tube([tip, mix(tip, end, .52), end], [.010, .008, .005], '#a5a47e', sides=5)
        axis = (*polar(heading, 1, 0)[:2], rng.uniform(.52, 1.04))
        desert_rose(m, end, axis, rng.uniform(.098, .129), rng)
    if flower_count < 2 or rng.random() < .48:
        heading = a + rng.choice((1, -1)) * rng.uniform(.95, 1.9)
        end = plus(tip, polar(heading, .055, .066))
        m.tube([tip, end], [.007, .004], '#a8a680', sides=5)
        rose_bud(m, end, polar(heading, .56, .93), rng.uniform(.073, .094), rng)


def adenium():
    rng = random.Random(30412)
    m = Mesh()
    caudex(m)
    branch_specs = [(-154, .52, .40, .96), (-87, .50, .49, 1.10), (-18, .60, .43, .99),
                    (54, .57, .47, 1.11), (134, .54, .45, 1.03), (17, .25, .59, 1.28)]
    for i, (degrees, reach, start_z, height) in enumerate(branch_specs):
        a = math.radians(degrees)
        rise = height - start_z
        p0 = polar(a, .035, start_z)
        wind = [1, -1, -.7, 1, -.8, 1.2][i]
        p1 = polar(a - .18 * wind, reach * .29, start_z + .29 * rise)
        p2 = polar(a + .06 * wind, reach * .61, start_z + .45 * rise)
        p3 = polar(a + .13 * wind, reach * .85, start_z + .63 * rise)
        neck = polar(a + .06 * wind, reach * .95, start_z + .78 * rise)
        tip = polar(a, reach, height)
        curved_branch(m, [p0, p1, p2, p3, neck, tip], [.086, .078, .056, .035, .026, .013],
                      ['#aaa78f', '#a9a58e', '#a6a48c'][i % 3], 13)
        rose_cluster(m, tip, a, rng, (2, 2, 2, 1, 2, 2)[i])
        turn = (1 if i % 2 == 0 else -1) * rng.uniform(.85, 1.36)
        fork = plus(p2, polar(a + turn * .80, .13, .10))
        side_tip = plus(p2, polar(a + turn + .10, rng.uniform(.22, .32), rng.uniform(.24, .32)))
        near_tip = plus(mix(fork, side_tip, .57), polar(a + turn + .5, .015, -.022))
        curved_branch(m, [p2, fork, near_tip, side_tip], [.041, .031, .021, .011], '#a7a78c', 10)
        rose_cluster(m, side_tip, a + turn, rng, (1, 0, 2, 1, 1, 1)[i])
        if i in (0, 2, 4):
            sub_tip = plus(neck, polar(a - turn * 1.4, .12, rng.uniform(.065, .115)))
            curved_branch(m, [neck, mix(neck, sub_tip, .58), sub_tip], [.021, .015, .008], '#a7a58b', 8)
            rose_cluster(m, sub_tip, a - turn, rng, 0)
    return m


def lavender_leaf(m, base, angle, length, width, slope, rng):
    direction = unit((math.cos(angle), math.sin(angle), slope))
    side = unit((-math.sin(angle), math.cos(angle), rng.uniform(-.35, .35)))
    normal = unit(cross(direction, side))
    vertices, faces = [], []
    tooth_count = rng.choice((5, 6))
    n = 2 * tooth_count + 3
    curl = length * rng.uniform(.04, .15)
    for i in range(n):
        t = i / (n - 1)
        p = plus(plus(base, times(direction, t * length)), times(normal, curl * math.sin(math.pi * t)))
        fullness = math.sin(math.pi * t) ** .55
        tooth = .67 if i % 2 else 1
        half = width * .5 * (.025 + .975 * fullness) * tooth
        rise = .085 * width * fullness
        for f in [-1, 0, 1]:
            q = plus(p, times(side, f * half))
            if f and i % 2 == 0:
                q = plus(q, times(direction, -.014 * length * fullness))
            vertices.append(plus(q, times(normal, rise * (1 - abs(f)))))
        if i:
            k = (i - 1) * 3
            faces.extend([(k, k + 3, k + 4, k + 1), (k + 1, k + 4, k + 5, k + 2)])
    m.surface(vertices, faces, rng.choice(['#819783', '#8a9e88', '#849d87', '#92a68c',
                                         '#77927f', '#789381', '#8aa18b']))


def foliage(m, start, end, outward, rng, pairs):
    phase = outward + rng.uniform(-.7, .7)
    for i in range(pairs):
        t = (i + .48) / pairs
        node = mix(start, end, t)
        length = rng.uniform(.081, .124) * (1.1 - .22 * t)
        width = length * rng.uniform(.147, .198)
        angle = phase + i * math.pi / 2 + rng.uniform(-.13, .13)
        for heading in [angle, angle + math.pi]:
            lavender_leaf(m, node, heading, length, width, rng.uniform(-.05, 1.0), rng)


def lavender_spike(m, base, direction, length, radius, rng):
    axes = frame(direction)
    phase = rng.uniform(0, TAU)
    def at(h, rad, angle):
        return local(base, axes, h * length, rad * radius, angle)

    levels = [(0, .22, '#778775'), (.095, .64, '#7d817e'), (.23, .91, '#76758c'),
              (.43, .98, '#74758c'), (.66, .86, '#797393'), (.84, .67, '#807a9a'),
              (1, .24, '#8880a1')]
    profiles(m, base, axes, [(h * length, w * radius, color) for h, w, color in levels], 8)
    for j in range(6):
        h = .045 + .127 * j
        width = .45 + .52 * math.sin(math.pi * (.09 + h)) ** .65
        for k in range(4):
            a = phase + TAU * k / 4 + (j % 2) * math.pi / 4 + .14 * j
            top = h + rng.uniform(.16, .23)
            bract = [at(h, width * .73, a), at(h + .09, width * 1.10, a - .48),
                     at(h + .105, width * 1.26, a), at(h + .09, width * 1.10, a + .48),
                     at(top, width * 1.05, a + .03)]
            m.surface(bract, [(0, 1, 2), (0, 2, 3), (1, 4, 2), (2, 4, 3)],
                      rng.choice(['#7d78a6', '#857eac', '#9286b4', '#948bb8', '#7e769f']))
            if (k + j) % 3 == 0 and 0 < j < 5:
                # Small paler, lipped flowers emerge between the papery bracts.
                lip = [at(h + .095, width * 1.11, a), at(h + .126, width * 1.46, a - .19),
                       at(h + .145, width * 1.57, a - .075), at(h + .129, width * 1.43, a),
                       at(h + .155, width * 1.53, a + .105), at(h + .127, width * 1.43, a + .22)]
                m.surface(lip, [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5)],
                          rng.choice(['#b4a2e6', '#c4b2ec', '#b1a3de', '#c7b3e7']))
    for k in range(3):
        a = phase + TAU * k / 3 + rng.uniform(-.26, .26)
        height = rng.uniform(1.16, 1.30)
        width = rng.uniform(.84, 1.05)
        tuft = [at(.86, .42, a), at(.996, .84, a - width * .46), at(1.04, 1.04, a),
                at(.996, .84, a + width * .46), at(height, rng.uniform(.68, 1.05), a + .16)]
        m.surface(tuft, [(0, 1, 2), (0, 2, 3), (1, 4, 2), (2, 4, 3)],
                  rng.choice(['#a49ac4', '#aba1cc', '#9b94bc', '#a59bc6']))


def lavender():
    rng = random.Random(92842)
    m = Mesh()
    m.tube([ORIGIN, (0, 0, .049), (.006, -.009, .084), (-.004, .012, .142)],
           [.049, .046, .039, .025], '#8d806c', sides=10)
    for i in range(12):
        a = i * TAU / 12 + rng.uniform(-.16, .14)
        reach = rng.uniform(.24, .42)
        start = polar(a, rng.uniform(.011, .041), rng.uniform(.018, .059))
        p1 = polar(a - .12, reach * .38, rng.uniform(.085, .16))
        p2 = polar(a - .02, reach * .67, rng.uniform(.24, .34))
        p3 = polar(a + .06, reach * .82, p2[2] + rng.uniform(.10, .17))
        m.tube([start, p1, p2, p3], [.022, .015, .009, .006], '#8e8e78', sides=6)
        foliage(m, p1, p2, a, rng, 3)
        foliage(m, p2, p3, a + .8, rng, 3)
        for k in range(2):
            node = mix(p1, p2, rng.uniform(.02, .46))
            heading = a + (.75 if k else -.85) + rng.uniform(-.45, .45)
            lower_tip = plus(node, polar(heading, rng.uniform(.12, .22), rng.uniform(.05, .14)))
            elbow = plus(mix(node, lower_tip, .54), polar(heading, .014, -.025))
            m.tube([node, elbow, lower_tip], [.008, .006, .003], '#8a947f', sides=5)
            foliage(m, mix(node, elbow, .26), lower_tip, heading, rng, 5)
        # Two shoots per branch, one sometimes remains leafy and below the flower stems.
        for fork in range(2):
            turn = rng.uniform(.12, .48) * (1 if fork == 0 else -1)
            node = p3 if fork == 0 else mix(p1, p2, rng.uniform(.54, .9))
            step = rng.uniform(.055, .105)
            tip = plus(node, polar(a + turn * 2, step, rng.uniform(.095, .17)))
            m.tube([node, tip], [.008, .0047], '#8b9b87', sides=5)
            foliage(m, node, tip, a + turn, rng, 3)
            if fork == 1 and i % 3 == 2:
                continue
            stalk_length = rng.uniform(.155, .305) * (1.04 if fork == 0 else .83)
            lean = rng.uniform(.09, .39)
            step2 = stalk_length * lean
            head = plus(tip, polar(a + turn, step2, stalk_length))
            mid = plus(tip, polar(a + turn - .14, step2 * .46, stalk_length * .52))
            m.tube([tip, mid, head], [.0048, .0041, .0035], '#97a28c', sides=5)
            spike_length = rng.uniform(.115, .154)
            lavender_spike(m, head, polar(a + turn + .15, lean + .10, .98), spike_length,
                           spike_length * rng.uniform(.125, .154), rng)
    # A few central uprights turn the flowering silhouette into a rounded shrub.
    for i in range(4):
        a = i * TAU / 4 + .45
        lower = polar(a, .038, .13)
        leafy_top = polar(a + .33, rng.uniform(.105, .155), rng.uniform(.47, .56))
        m.tube([lower, leafy_top], [.013, .0048], '#8b9783', sides=6)
        foliage(m, mix(lower, leafy_top, .25), leafy_top, a, rng, 5)
        head = plus(leafy_top, polar(a + .10, rng.uniform(.01, .05), rng.uniform(.25, .32)))
        m.tube([leafy_top, head], [.005, .0038], '#97a38e', sides=5)
        lavender_spike(m, head, polar(a, .13, 1), rng.uniform(.116, .15), rng.uniform(.018, .022), rng)
    for i in range(8):
        a = i * TAU / 8 + rng.uniform(-.15, .20)
        start = polar(a, .045, .052)
        elbow = polar(a - .10, rng.uniform(.11, .17), rng.uniform(.086, .13))
        tip = polar(a + .16, rng.uniform(.27, .35), rng.uniform(.17, .24))
        m.tube([start, elbow, tip], [.012, .007, .003], '#8a937e', sides=5)
        foliage(m, elbow, tip, a + .3, rng, 4)
    return m


if __name__ == '__main__':
    MODELS.mkdir(parents=True, exist_ok=True)
    adenium().save(MODELS / 'adenium.glb', 'Adenium obesum')
    lavender().save(MODELS / 'lavender.glb', 'Lavandula dentata')
