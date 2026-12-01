"""Build lightweight, orbitable interpretations of the three Siwar tree galleries.

The palm gallery shows a close group of palms, the acacia shows thorny juvenile
growth, and the mangrove shows low stems in the intertidal zone. Each model uses
the featured view for the overall habit and the other available views for detail.
The unseen sides and positions of individual leaves are reconstructed.
"""

import math
import random
from pathlib import Path

import numpy as np

from meshkit import Mesh, unit


OUTPUT = Path(__file__).resolve().parents[2] / 'public' / 'plant-view' / 'models'
TAU = math.tau
UP = np.array((0., 0., 1.))


def point(x, y, z):
    return np.array((x, y, z), dtype=float)


def radial(angle, radius=1., height=0.):
    return point(radius * math.cos(angle), radius * math.sin(angle), height)


def between(a, b, t):
    return a + t * (b-a)


def tone(color, exposure):
    return tuple(max(0, min(255, round(c * exposure))) for c in color)


def blend(a, b, t):
    return tuple(round(x + t*(y-x)) for x, y in zip(a, b))


def bark(mesh, knots, radii, base, sides, seed, *, fluting=.065):
    """Continuous rings and low-frequency longitudinal colour variation on the bark."""
    vertices, colors, faces = [], [], []
    reference = None
    for i, (knot, radius) in enumerate(zip(knots, radii)):
        axis = unit(knots[min(i + 1, len(knots)-1)] - knots[max(0, i-1)])
        if reference is None:
            reference = np.eye(3)[np.argmin(np.abs(axis))]
        tangent = unit(reference - axis * np.dot(reference, axis))
        normal = np.cross(axis, tangent)
        reference = tangent
        for j in range(sides):
            angle = TAU * j / sides
            channel = math.cos(3*angle + seed + .18*i)
            ridge = .6*channel + .4*math.cos(5*angle + 1.3*seed - .09*i)
            distance = radius * (1 + fluting*ridge)
            vertices.append(knot + distance*(math.cos(angle)*tangent + math.sin(angle)*normal))
            colors.append(tone(base, 1 + .105*ridge + .024*math.sin(i*2.3+angle)))
            if i:
                a = (i-1)*sides+j
                b = (i-1)*sides+(j+1)%sides
                faces.append((a, b, b+sides, a+sides))
    faces.extend((tuple(reversed(range(sides))), tuple(range(len(vertices)-sides, len(vertices)))))
    mesh.surface(vertices, faces, colors)


def curved_axis(a, b, lateral, lift, n):
    delta = b-a
    side = unit(point(-delta[1], delta[0], 0), (1, 0, 0))
    return [between(a, b, t) + math.sin(math.pi*t)*(lateral*side + lift*UP)
            + side*(.25*lateral*math.sin(TAU*t)) for t in np.linspace(0, 1, n)]


def taper(path, start, end):
    return [start*(1-t) + end*t for t in np.linspace(0, 1, len(path))]


def sample(axis, t):
    t = min(1., max(0., t)) * (len(axis)-1)
    index = min(len(axis)-2, int(t))
    return between(axis[index], axis[index+1], t-index)


def short_lance(mesh, root, end, spread, twist, width, color):
    """Lengthwise folds and tapered leaflet tips stay visible when the crown is enlarged."""
    vector = end-root
    axis = unit(vector)
    side = unit(np.cross(axis, spread))
    back = unit(np.cross(side, axis))
    mid = between(root, end, .46) + twist
    far = between(root, end, .78) + twist*.74
    w = width*.5
    pts = [root, mid-side*w, mid+back*w*.36, mid+side*w, far-side*w*.53,
           far+back*w*.25, far+side*w*.53, end]
    mesh.surface(pts, [(0, 2, 1), (0, 3, 2), (1, 2, 5, 4), (2, 3, 6, 5), (4, 5, 7), (5, 6, 7)],
                 [tone(color, .65), tone(color, .88), tone(color, 1.12), color,
                  tone(color, .93), tone(color, 1.10), color, tone(color, .90)])


def palm_stem(mesh, rng, base, lean, height, radius):
    def center(t):
        return base + lean*(t**1.48) + UP*(height*t)

    def width(t):
        return radius*(1 + .24*math.exp(-12*t) + .19*t**3 + .034*math.sin(11*t))

    levels = np.linspace(0, 1, 20)
    bark(mesh, [center(t) for t in levels], [width(t) for t in levels],
         (70, 56, 44), 16, rng.random()*TAU, fluting=.14)
    # Persistent diamond-shaped frond bases thicken and fray toward each crown.
    rows = int(height/(radius*.70))
    for row in range(rows):
        t = (row+.55)/rows
        for j in range(9):
            az = TAU*(j/9+row*.054)+rng.uniform(-.024, .024)
            across = radial(az+math.pi/2)
            face = radial(az)
            c = center(t)+face*(width(t)*.99)
            w = width(t)*rng.uniform(.27, .38)
            edge = face*width(t)*rng.uniform(.075, .18)*(1.+t)
            low = UP*height/rows
            color = blend((62, 48, 39), (144, 113, 71), .15+.45*t+rng.uniform(-.1, .24))
            mesh.surface([c-low*.52, c-across*w-low*.05, c+edge+low*.05,
                          c+across*w, c+edge*.14+low*.50],
                         [(0, 2, 1), (0, 3, 2), (1, 2, 4), (2, 3, 4)],
                         [tone(color, .62), tone(color, .82), tone(color, 1.18), color, tone(color, .90)])
    return center(1.)


def date_frond(mesh, rng, crown, angle, level, scale, dry):
    reach, arch, end_height = [(1.59, .24, -1.18), (1.97, .58, -.49), (1.77, .79, .72),
                               (1.28, .74, 1.59), (.68, .54, 2.02)][level]
    reach *= scale*rng.uniform(.86, 1.12)
    end_height *= scale*rng.uniform(.83, 1.13)
    arch *= scale*rng.uniform(.82, 1.16)
    sweep = rng.uniform(-.23, .23)
    def rib(t):
        return crown + radial(angle+sweep*t**1.4, .075*scale+reach*t,
                              end_height*t+arch*math.sin(math.pi*t))
    shaft = [rib(t) for t in np.linspace(0, 1, 10)]
    shaft_color = rng.choice([(137, 128, 68), (134, 125, 77), (131, 135, 79)]) if not dry else (149, 119, 76)
    mesh.tube(shaft, [scale*(.028*(1-t)**.85 + .002) for t in np.linspace(0, 1, 10)], shaft_color, 5)
    # Each tier has its own elevation, hue, leaflet spacing and midrib exposure.
    olive = [(98, 111, 62), (102, 116, 65), (108, 119, 73), (92, 111, 73), (126, 127, 70),
             (114, 124, 77), (113, 126, 82)]
    green = rng.choice(olive)
    if dry:
        green = rng.choice([(143, 126, 77), (151, 135, 86), (131, 117, 79)])
    count = max(15, round(24*scale))
    for j in range(count):
        for sign in (-1, 1):
            t = .085+.895*(j+.24*sign+rng.uniform(-.16, .16))/count
            a = angle+sweep*t
            out = radial(a)
            cross = radial(a+math.pi/2)
            origin = rib(t)+cross*(scale*.009*sign)
            forward = unit(rib(min(1, t+.01))-rib(max(0, t-.01)))
            length = (.33+.31*math.sin(math.pi*t))*(1-.82*t**2)*scale*rng.uniform(.83, 1.14)
            length *= 1-.04*level
            direction = unit(cross*sign*(.72+.06*level) + forward*(.54+.26*t)
                           + UP*(.09+.10*level-.26*t+rng.uniform(-.18, .18)))
            end = origin+length*direction
            curvature = UP*length*(rng.uniform(.045, .10)-.11*dry)
            width = scale*(.048-.017*t)*rng.uniform(.91, 1.1)
            side_normal = unit(UP+.45*cross*sign-.12*out)
            color = tone(green, rng.uniform(.80, 1.13))
            short_lance(mesh, origin, end, side_normal, curvature, width, color)


def palm():
    mesh, rng = Mesh(), random.Random(20128)
    # Distinct stems in the prominent landscape view: the tallest in the middle
    # of the group, with a smaller crown on each side and overlapping outer leaves.
    clump = [(point(.23, .25, 0), point(.39, -.04, 0), 2.16, .192, 1.08, [9, 8, 8, 7, 6]),
             (point(-.53, -.03, 0), point(-.39, .10, 0), 1.60, .155, .90, [7, 6, 6, 5, 3]),
             (point(.01, -.13, 0), point(-.18, -.22, 0), 1.47, .147, .84, [6, 6, 6, 5, 3])]
    for base, lean, height, radius, scale, tiers in clump:
        top = palm_stem(mesh, rng, base, lean, height, radius)
        rotation = rng.random()*TAU
        for level, count in enumerate(tiers):
            for j in range(count):
                angle = rotation + TAU*j/count + level*2.399 + rng.uniform(-.095, .095)
                crown = top+UP*scale*(.093*level-.18)
                date_frond(mesh, rng, crown, angle, level, scale,
                           dry=(level == 0 and rng.random() < .53))
    return mesh


def stipular_spine(mesh, start, direction, width, length, gray):
    """A tapering, pale, near-straight spine with its woody base still visible."""
    axis = unit(direction)
    side = unit(np.cross(axis, UP), (1, 0, 0))
    normal = np.cross(axis, side)
    vertices = []
    colors = []
    for pos, r, color in [(0., 1., (139, 120, 92)), (.35, .72, (179, 173, 160))]:
        for j in range(3):
            a = j*TAU/3
            vertices.append(start+axis*(length*pos)+(side*math.cos(a)+normal*math.sin(a))*width*r)
            colors.append(tone(blend(color, gray, .15), .78+.11*(j%3)))
    vertices.append(start+axis*length)
    colors.append(gray)
    faces = [(j, (j+1)%3, 3+(j+1)%3, 3+j) for j in range(3)]
    faces.extend((3+j, 3+(j+1)%3, 6) for j in range(3))
    mesh.surface(vertices, faces, colors)


def pinna(mesh, base, axis, span, top, color, leaflets):
    end = base+axis
    flank = unit(np.cross(unit(axis), top), (1, 0, 0))
    spine_points = [base, end+top*span*.025, between(base, end, .12)+flank*span*.025]
    # The visible compound foliage has pairs of separate, oval little leaflets.
    verts = list(spine_points)
    inds = [(0, 1, 2)]
    cols = [tone(color, .74), tone(color, 1.08), color]
    for j in range(leaflets):
        t = .14+j*.76/max(1, leaflets-1)
        stem = between(base, end, t)
        mass = (1.-.48*t)*span
        anchor = len(verts)
        verts.append(stem)
        cols.append(tone(color, .88))
        for sign in (-1, 1):
            tip = stem+flank*(mass*sign)+axis*.20+top*mass*.14
            blade = tip-stem
            side = unit(np.cross(unit(blade), top))*(mass*.31)
            mid = between(stem, tip, .54)
            i = len(verts)
            verts.extend((mid-side, tip, mid+side))
            inds.extend(((anchor, i+1, i), (anchor, i+2, i+1)))
            cols.extend((tone(color, .93), tone(color, 1.06), color))
    mesh.surface(verts, inds, cols)


def fern_leaf(mesh, rng, base, angle, length, dark):
    direction = radial(angle, .92, rng.uniform(-.31, .27))
    shaft = base+direction*length
    transverse = radial(angle+math.pi/2)
    top = unit(UP+transverse*rng.uniform(-.85, .85))
    col = rng.choice([(84, 111, 81), (80, 103, 73), (101, 127, 94), (106, 131, 96),
                    (85, 116, 87), (105, 128, 99)])
    col = tone(col, .90 if dark else rng.uniform(.98, 1.1))
    mesh.face([base, shaft, between(base, shaft, .22)+transverse*(length*.012)], col)
    for j in range(1 if length < .126 else 2):
        for sign in (-1, 1):
            fork = between(base, shaft, .32+j*.37)
            finger = (transverse*sign*.58+direction*.37+UP*.12)*length*(1.-.25*j)
            pinna(mesh, fork, finger, length*.205, top, col, 4-j)


def acacia():
    mesh, rng = Mesh(), random.Random(8501)
    russet = [(97, 68, 54), (122, 83, 61), (110, 77, 57), (139, 99, 70), (100, 77, 62)]
    fresh = [(143, 117, 84), (151, 129, 92), (132, 114, 84)]
    ash = [(135, 128, 116), (155, 147, 132), (143, 133, 118)]
    ivory = [(217, 216, 199), (230, 225, 208), (211, 209, 195), (218, 219, 206)]

    def nodes(path, count, bearing, dry=False):
        twist = rng.uniform(0, TAU)
        for j in range(count):
            t = .085 + .86*(j+rng.uniform(-.14, .14))/max(1, count-1)
            pivot = sample(path, t)
            axis = unit(sample(path, min(.999, t+.02))-sample(path, max(.001, t-.02)))
            side = unit(np.cross(axis, UP), radial(bearing+math.pi/2))
            across = np.cross(axis, side)
            phi = twist+2.21*j+rng.uniform(-.55, .55)
            opposed = side*math.cos(phi)+across*math.sin(phi)
            length = rng.uniform(.077, .16)*(1.-.22*t)
            if j%5 == 1:
                length *= 1.32
            for s in (-1, 1):
                # At a thorn pad the two spines diverge; the browsed ends and dry
                # lateral twigs retain some spines with no foliage alongside them.
                vector = opposed*s+axis*rng.uniform(-.62, -.10)+UP*rng.uniform(-.17, .20)
                stipular_spine(mesh, pivot, vector, .0061*(1.13-.23*t),
                               length*rng.uniform(.75, 1.18), rng.choice(ivory))
            if not dry and rng.random() < .45:
                direction = bearing+rng.uniform(-1.5, 1.5)
                fern_leaf(mesh, rng, pivot, direction, rng.uniform(.104, .180), t < .36)
                if rng.random() < .10:
                    fern_leaf(mesh, rng, pivot, direction+2.6, rng.uniform(.083, .134), False)

    # Bark visible toward the bottom of the herbarium gallery is russet; the
    # upper leader and its widely divergent laterals are thin and flexible.
    skeleton = [(.28, .75, 1.51), (2.64, .86, 1.98), (4.65, .86, 1.11),
              (1.52, .52, 1.48), (5.77, .84, 1.41)]
    for i, (bearing, reach, height) in enumerate(skeleton):
        base = radial(bearing, .045+rng.random()*.065)
        top = base+radial(bearing, reach, height)
        knots = curved_axis(base, top, (-1)**i*.16, -.12, 9)
        # A low knee changes the initial heading rather than producing a radiating rosette.
        for j in (1, 2, 3):
            knots[j] += radial(bearing+.59, .043*math.sin(j*math.pi/4), -.034)
        radius = .041 if i == 1 else .026+rng.random()*.011
        bark(mesh, knots, taper(knots, radius, .0035), rng.choice(russet), 8, i+.83)
        nodes(knots[4:], 7, bearing)
        for j in range(7):
            t = .14+j*.113+rng.uniform(-.045, .045)
            origin = sample(knots, t)
            heading = bearing+(-1)**(i+j)*rng.uniform(.65, 1.66)
            extension = (.49+.50*math.sin(math.pi*t))*(1.-.41*t)*rng.uniform(.66, 1.29)
            lift = rng.uniform(-.22, .36) + (.33*t if j%4 == 1 else 0)
            end = origin+radial(heading, extension, lift)
            branch = curved_axis(origin, end, rng.uniform(-.15, .16), rng.uniform(-.07, .18), 6)
            dry = (i == 0 and j%2 == 1) or ((i+j)%11 == 0)
            bark(mesh, branch, taper(branch, .012*(1-.20*t), .002), rng.choice(ash if dry else russet), 6,
                 rng.random()*TAU)
            nodes(branch, 8, heading, dry)
            for k in range(3):
                joint = sample(branch, .26+.26*k+rng.uniform(-.07, .06))
                az = heading+(-1)**(i+j+k)*rng.uniform(.46, 1.26)
                span = rng.uniform(.23, .48)*(1.-.27*t)
                twig = curved_axis(joint, joint+radial(az, span, rng.uniform(-.17, .30)),
                                 rng.uniform(-.043, .043), rng.uniform(-.045, .075), 4)
                bark(mesh, twig, taper(twig, .0056, .0012), rng.choice(ash if dry else fresh), 4,
                     rng.random()*TAU)
                nodes(twig, 4, az, dry)
    return mesh


def mangrove_leaf(mesh, root, end, width, color, roll, detailed):
    along = unit(end-root)
    side = unit(np.cross(UP, along), (1, 0, 0))
    initial = unit(np.cross(along, side))
    side = side*math.cos(roll)+initial*math.sin(roll)
    top = unit(np.cross(along, side))
    # The smooth oval lamina has a lighter midrib and a silver-green underside,
    # both apparent in the gallery's close-up of paired leaves.
    rib = blend(color, (165, 164, 78), .48)
    underside = blend(color, (166, 169, 126), .90)
    if not detailed:
        # Small, shaded blades retain a ridge, curved oval edge and contrasting back
        # with nine vertices. The larger exposed leaves retain the narrow double rib.
        p = between(root, end, .30)+top*width*.090
        q = between(root, end, .68)+top*width*.105
        points = [root, p-side*width*.42, p+top*width*.08, p+side*width*.42,
                q-side*width*.47, q+top*width*.065, q+side*width*.47, end,
                between(root, end, .51)-top*width*.075]
        rim = (0, 3, 6, 7, 4, 1)
        faces = [(0, 2, 1), (0, 3, 2), (1, 2, 5, 4), (2, 3, 6, 5), (4, 5, 7), (5, 6, 7)]
        faces.extend((rim[i], 8, rim[(i+1)%len(rim)]) for i in range(len(rim)))
        mesh.surface(points, faces, [tone(color, .84), color, rib, color, color, rib, color, color, underside])
        return
    points = [root]
    colors = [tone(color, .83)]
    for t, fullness in ((.31, .88), (.65, 1.)):
        half = width*.50*fullness
        center = between(root, end, t) + top*(width*.13*math.sin(math.pi*t))
        points.extend((center-side*half, center-side*width*.021+top*width*.071,
                       center+side*width*.021+top*width*.071, center+side*half))
        colors.extend((tone(color, .93), rib, rib, tone(color, 1.02)))
    cap = between(root, end, .87)+top*width*.06
    points.extend((cap-side*width*.33, cap+side*width*.33, end))
    colors.extend((color, color, tone(color, 1.04)))
    faces = [(0, 2, 1), (0, 3, 2), (0, 4, 3), (1, 2, 6, 5), (2, 3, 7, 6), (3, 4, 8, 7),
           (5, 6, 9), (6, 7, 10, 9), (7, 8, 10), (9, 10, 11)]
    # Share the perimeter while keeping a separate ridge for the pale underside.
    # This permits thousands of individually curved leaves in one mobile-size mesh.
    rim = [0, 4, 8, 10, 11, 9, 5, 1]
    points.append(between(root, end, .5)-top*width*.075)
    colors.append(underside)
    faces.extend((rim[i], 12, rim[(i+1)%len(rim)]) for i in range(len(rim)))
    mesh.surface(points, faces, colors)


def mangrove():
    mesh, rng = Mesh(), random.Random(68049)
    bark_colors = [(102, 94, 68), (116, 107, 79), (130, 119, 88), (104, 100, 73), (125, 114, 87)]
    leaf_colors = [(99, 111, 47), (111, 123, 50), (125, 133, 55), (114, 122, 47),
                 (107, 118, 56), (96, 109, 52), (135, 138, 66), (123, 129, 56)]
    pale_tips = (150, 152, 78)

    def shoot(start, heading, length, lift, outer):
        end = start+radial(heading, length, lift)
        mid = between(start, end, .48)+radial(heading+1.30, .018, .008)
        path = [start, mid, end]
        bark(mesh, path, [.0067, .0044, .0015], (128, 132, 79), 4, rng.random()*TAU)
        leaf_pairs = rng.choice((3, 3, 4))
        for j in range(leaf_pairs):
            t = .15+.78*j/(leaf_pairs-1)
            joint = sample(path, t)
            az = heading + (.91 if j%2 == 0 else 1.60) + rng.uniform(-.39, .39)
            for s in (-1, 1):
                bearing = az if s == 1 else az+math.pi
                length_leaf = rng.uniform(.134, .208)*(1.09-.23*t)
                leaf_axis = unit(radial(bearing, .75, rng.uniform(.08, .86)) + radial(heading, .30))
                stem = joint+leaf_axis*.012
                base_color = rng.choice(leaf_colors)
                if j == leaf_pairs-1:
                    base_color = blend(base_color, pale_tips, rng.uniform(.16, .42))
                color = tone(base_color, rng.uniform(.83, .96) if not outer else rng.uniform(.90, 1.11))
                mangrove_leaf(mesh, stem, stem+leaf_axis*length_leaf,
                              length_leaf*rng.uniform(.36, .48), color, rng.uniform(-.90, .90),
                              detailed=outer and length_leaf > .162)

    # Many short, low, outward limbs reach across the mud, with stronger upright
    # leaders at the centre. Several rod-like breathing roots are partly exposed.
    for patch in range(8):
        angle = rng.uniform(0, TAU)
        distance = rng.uniform(.27, 1.33)
        for n in range(rng.randint(3, 6)):
            bearing = angle+rng.uniform(-.16, .16)
            foot = radial(bearing, max(.11, distance+rng.uniform(-.20, .21)))
            h = rng.uniform(.045, .113)
            tip = foot+radial(bearing, rng.uniform(-.023, .026), h)
            mesh.tube([foot, between(foot, tip, .72), tip], [.010, .006, .0025], rng.choice(bark_colors), 4)

    for i in range(17):
        az = i*2.39996+rng.uniform(-.3, .3)
        top_level = i >= 11
        if top_level:
            reach = rng.uniform(.24, .87)
            height = rng.uniform(1.35, 1.70)
        else:
            reach = rng.uniform(1.14, 1.71)
            height = rng.uniform(.49, .96)
        first = radial(az, rng.uniform(.00, .17), .013)
        last = radial(az, reach, height)
        knots = curved_axis(first, last, rng.uniform(-.21, .21), -.27 if not top_level else -.11, 7)
        for j in (1, 2):
            knots[j] += radial(az, .12*math.sin(j*math.pi/3), -.055)
            knots[j][2] = max(knots[j][2], .026)
        stem_radius = rng.uniform(.041, .068) if top_level else rng.uniform(.027, .051)
        bark(mesh, knots, taper(knots, stem_radius, .012), rng.choice(bark_colors), 7, rng.random()*TAU)
        for j, t in enumerate((.21, .47, .70, .95)):
            joint = sample(knots, t)
            heading = az + (-1)**(i+j)*rng.uniform(.37, 1.19)
            span = rng.uniform(.33, .60)*(1.12 if not top_level else .92)
            lift = rng.uniform(.17, .39)*(1.17 if top_level else 1.)
            branch = curved_axis(joint, joint+radial(heading, span, lift),
                               rng.uniform(-.08, .09), -.066, 5)
            bark(mesh, branch, taper(branch, .017, .0048), rng.choice(bark_colors), 5, az)
            for k in range(3):
                h = heading + (k-1)*1.03 + rng.uniform(-.41, .41)
                at = sample(branch, .36+k*.28)
                shoot_tip = at+radial(h, rng.uniform(.18, .34), rng.uniform(.12, .34))
                twig = curved_axis(at, shoot_tip, rng.uniform(-.048, .045), .018, 4)
                bark(mesh, twig, taper(twig, .0078, .0037), (133, 128, 86), 4, rng.random()*TAU)
                for s in range(2):
                    shoot(sample(twig, .60+.40*s), h+(-1)**s*rng.uniform(.55, 1.26),
                          rng.uniform(.13, .29), rng.uniform(.11, .32), k > 0 or top_level)
                # More leaf mass follows the low creeping branches rather than
                # hanging as an isolated crown above a single tree trunk.
                if not top_level and k != 2 and i%2 == 0:
                    shoot(at, h+rng.uniform(-1., 1.), rng.uniform(.12, .22), rng.uniform(.10, .19), False)
    return mesh


if __name__ == '__main__':
    for name, title, build in [('palm', 'Phoenix dactylifera', palm),
                               ('acacia', 'Vachellia tortilis', acacia),
                               ('mangrove', 'Avicennia marina', mangrove)]:
        mesh = build()
        path = mesh.save(OUTPUT/(name+'.glb'), title)
        print(f'{name}: {len(mesh.positions):,} vertices, {len(mesh.triangles):,} triangles, '
              f'{path.stat().st_size:,} bytes, author-space extents {np.ptp(mesh.positions, axis=0).round(2)}')
