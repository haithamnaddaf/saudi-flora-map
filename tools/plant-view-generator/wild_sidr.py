"""Build the free-orbit illustration of Siwar's wild sidr (Ziziphus nummularia).

Siwar entry 21a57361-c893-4cc6-b292-78648ca6840d. The fourth photograph
shows low tangled grey wood with a few tall bare leaders. The first three show
fissured old bark, short spur shoots and scattered leaves on pale new growth.
The unseen structure is reconstructed. Authoring axes are Z-up.
"""
import argparse
import math
import random
from pathlib import Path

import numpy as np

from meshkit import Mesh, unit
from trees import bark, radial, sample, taper, tone


OUTPUT = Path(__file__).resolve().parents[2] / "public/plant-view/models/wild-sidr.glb"
UP = np.array((0., 0., 1.))
TWIG = ((126, 117, 109), (150, 145, 139), (156, 155, 151), (137, 129, 124))
WOOD = ((131, 128, 122), (152, 147, 141), (137, 135, 136), (158, 155, 148))
LEAF = ((103, 122, 73), (116, 130, 80), (112, 124, 75), (132, 143, 88), (121, 135, 86))
LEAF_ROWS = (.035, .11, .25, .43, .63, .80, .918, .973)
TAU = math.tau


def crooked(rng, base, heading, reach, rise, bend, arch, count, kink):
    """A woody axis with broad curvature and slight changes of direction at its nodes."""
    side = radial(heading + math.pi / 2)
    wobble = rng.uniform(-.9, .9)
    path = []
    for i in range(count):
        t = i / (count - 1)
        envelope = math.sin(math.pi * t)
        sideways = bend * envelope + kink * (wobble * math.sin(TAU*t) + (-1)**i * rng.uniform(.30, 1.))
        z = rise*t + arch*envelope + envelope*kink*rng.uniform(-.72, .72)
        p = base + radial(heading, reach*t, z) + side*(sideways if 0 < i < count-1 else 0)
        p[2] = max(.022, p[2])
        path.append(p)
    return path


def weathered_bark(mesh, rng, path, radii):
    """Deep grey longitudinal furrows break into uneven strips on older wood."""
    rings = []
    for i in range(len(path) - 1):
        for t in (0., .33, .67):
            rings.append((path[i]*(1-t)+path[i+1]*t, radii[i]*(1-t)+radii[i+1]*t))
    rings.append((path[-1], radii[-1]))
    base = np.array(rng.choice(WOOD), dtype=float)
    vertices, colors, faces = [], [], []
    grooves = 7 if radii[0] > .035 else 5
    sectors = 4 * grooves
    longitude = [TAU*j/sectors + rng.uniform(-.025, .025) for j in range(sectors)]
    reference = None
    for i, (center, radius) in enumerate(rings):
        along = unit(rings[min(i+1, len(rings)-1)][0] - rings[max(i-1, 0)][0])
        if reference is None:
            reference = np.eye(3)[np.argmin(np.abs(along))]
        reference = unit(reference - along*np.dot(reference, along))
        across = np.cross(along, reference)
        for j, theta in enumerate(longitude):
            seam = .5 + .5*math.cos(grooves*theta + .27*math.sin(i*.53 + j*.12))
            grain = math.sin(3*theta+i*.15) + .4*math.sin(11*theta-i*.18)
            fissure = seam**4 * (.72 + .28*math.sin(.59*i+.8*j))
            r = radius*(1. + .07*grain - .22*fissure)
            angle = theta + .024*math.sin(.46*i+.27*j)
            vertices.append(center + r*(reference*math.cos(angle) + across*math.sin(angle)))
            colors.append(base + 10*grain - 59*fissure + rng.uniform(-5, 5))
            if i:
                a, b = (i-1)*sectors+j, (i-1)*sectors+(j+1)%sectors
                faces.append((a, b, b+sectors, a+sectors))
    faces.extend((tuple(reversed(range(sectors))), tuple(range(len(vertices)-sectors, len(vertices)))))
    mesh.surface(vertices, faces, colors)


def leaf(mesh, rng, joint, bearing, length, shade):
    """An alternate, blunt leaf with three arcuate basal veins and a pale, soft margin."""
    along = unit(radial(bearing, 1., rng.uniform(-.92, .72)))
    flat = unit(np.cross(UP, along))
    roll = rng.uniform(-1.02, 1.02)
    side = flat*math.cos(roll) + np.cross(along, flat)*math.sin(roll)
    normal = np.cross(along, side)
    base = joint + length*(.15*along + .024*UP)
    mesh.tube([joint, base], [length*.022, length*.015], (144, 143, 96), 4)

    half = length * rng.uniform(.30, .415)
    sweep = length * rng.uniform(-.064, .05)
    camber = rng.uniform(.026, .062)
    color = np.array(tone(rng.choice(LEAF), shade), dtype=float)
    vein = np.array((161., 161., 104.))
    back = .38*color + .62*np.array((155., 155., 124.))
    vertices = [base]
    colors = [color + 9]
    faces, rims = [], []
    for row, t in enumerate(LEAF_ROWS):
        width = half * math.sqrt(1 - (2*t-1)**2) * (.87+.22*t)
        center = base + along*length*t + side*sweep*t*t + normal*length*camber*math.sin(math.pi*t)
        lateral = .38 + .17*math.sin(math.pi*t)
        bands = (0., .085, lateral-.084, lateral, lateral+.084, .935, 1.)
        offsets = [-u for u in bands[:0:-1]] + list(bands)
        row_base = len(vertices)
        for col, u in enumerate(offsets):
            rib = 1. if col == 6 else (.78 if col in (3, 9) else 0.)
            relief = .065*(1-u*u) + .015*rib
            vertices.append(center + side*width*u + normal*width*relief)
            mix = rib*(.35 if col == 6 else .27)*(1-.62*t)
            edge = 11 if col in (0, 12) else 0
            colors.append(color*(1-mix) + vein*mix + edge + 3*u + 2.5*math.sin(5*t+u))
            if col:
                a = row_base+col-1
                faces.append((a-13, a, a+1, a+1-13) if row else (0, a, a+1))
        rims.append((row_base, row_base+12, center-normal*width*.020))
    tip = len(vertices)
    vertices.append(base+along*length+side*sweep)
    colors.append(color+7)
    faces.extend((rims[-1][0]+c, tip, rims[-1][0]+c+1) for c in range(12))

    # Distinct underside vertices preserve the pale lower surface when viewed from below.
    bottom_base = len(vertices)
    vertices.append(base)
    colors.append(back+3)
    for row, (left, right, center) in enumerate(rims):
        i = len(vertices)
        vertices.extend((vertices[left], center, vertices[right]))
        colors.extend((back+3, back+7, back+3))
        if row:
            faces.extend(((i-3, i-2, i+1, i), (i-2, i-1, i+2, i+1)))
        else:
            faces.extend(((bottom_base, i+1, i), (bottom_base, i+2, i+1)))
    bottom_tip = len(vertices)
    vertices.append(vertices[tip])
    colors.append(back+4)
    faces.extend(((bottom_tip-3, bottom_tip-2, bottom_tip), (bottom_tip-2, bottom_tip-1, bottom_tip)))
    mesh.surface(vertices, faces, colors)


def spine(mesh, base, tangent, outward, length, hooked, color):
    if hooked:
        path = [base, base+length*(.54*outward+.12*tangent),
                base+length*(.78*outward-.17*tangent), base+length*(.59*outward-.63*tangent)]
        radii = [.15*length, .12*length, .074*length]
    else:
        path = [base, base+length*(.38*outward+.18*tangent), base+length*(.87*outward+.46*tangent)]
        radii = [.095*length, .058*length]
    # The stipule grows directly from a node. A pointed tip and an open,
    # embedded base keep each small prickle down to a handful of triangles.
    crosswise = unit(np.cross(tangent, outward))
    vertices, colors, faces = [], [], []
    for i, (center, radius) in enumerate(zip(path, radii)):
        along = unit(path[i+1] - path[max(0, i-1)])
        thickness = np.cross(along, crosswise)
        for j in range(3):
            az = TAU*j/3
            vertices.append(center + radius*(crosswise*math.cos(az) + thickness*math.sin(az)))
            colors.append(tone(color, .91+.09*i))
            if i:
                a, b = (i-1)*3+j, (i-1)*3+(j+1)%3
                faces.append((a, b, b+3, a+3))
    end = len(vertices)
    vertices.append(path[-1])
    colors.append(tone(color, 1.04))
    faces.extend((end-3+j, end-3+(j+1)%3, end) for j in range(3))
    mesh.surface(vertices, faces, colors)


def spine_pair(mesh, rng, base, tangent, bearing, length):
    first = unit(radial(bearing-.48, 1., rng.uniform(-.32, .46)))
    second = unit(radial(bearing+.64, 1., rng.uniform(-.32, .22)))
    color = rng.choice(((110, 96, 82), (128, 117, 98), (143, 131, 110)))
    spine(mesh, base, tangent, first, length, False, color)
    spine(mesh, base, tangent, second, length*rng.uniform(.50, .71), True, tone(color, .90))


def shoot(mesh, rng, base, heading, reach, rise, leaf_count=0):
    """Short green shoots and old bare shoots occupy separate patches on the specimen."""
    count = leaf_count + 2 if leaf_count else rng.randint(4, 7)
    path = crooked(rng, base, heading, reach, rise, rng.uniform(-.035,.035),
                   rng.uniform(-.019,.025), count, min(.011, (reach+abs(rise))*.036))
    green = rng.choice(((134, 136, 93), (142, 143, 100), (125, 131, 90)))
    color = green if leaf_count else rng.choice(TWIG)
    mesh.tube(path, taper(path, .0039 if leaf_count else .0047, .00085), color, 4)
    side = rng.choice((-1, 1))
    shade = rng.uniform(.88, 1.08)
    for i in range(1, count-1):
        tangent = unit(path[i+1]-path[i-1])
        bearing = heading + side*(-1)**i*rng.uniform(.92, 1.59)
        if leaf_count:
            length = rng.uniform(.058, .090) * (1. - .24*(i/(count-1))**2)
            leaf(mesh, rng, path[i], bearing, length, shade)
        if rng.random() < (.65 if leaf_count else .36):
            spine_pair(mesh, rng, path[i], tangent, bearing, rng.uniform(.020, .047))


def spurs(mesh, rng, path, count, branch_radius):
    """Short hardened spur bases and occasional broken ends on bare, mature branches."""
    for i in range(count):
        t = (i+rng.uniform(.30, .79))/count
        joint = sample(path, t)
        tangent = unit(sample(path, min(1, t+.035)) - sample(path, max(0, t-.035)))
        across = radial(rng.uniform(0, TAU), rng.uniform(.39, 1.), rng.uniform(-.42, .85))
        direction = unit(across - tangent*rng.uniform(.12, .63))
        length = rng.uniform(.025, .056) * min(1., .42+21*branch_radius) * (1-.23*t)
        tip = joint + direction*length
        knuckle = joint + direction*length*.75 + tangent*length*.15
        radius = min(rng.uniform(.0053, .0098), .84*branch_radius*(1-.78*t))
        mesh.tube([joint, knuckle, tip], [radius, radius*.76, radius*.52], rng.choice(TWIG), 4)
        if rng.random() < .60:
            fork = knuckle + length*(.50*direction + .49*tangent)
            mesh.tube([knuckle, fork], [radius*.53, radius*.23], rng.choice(TWIG), 4)


def bare_leader(mesh, rng, joint, heading, reach, rise):
    path = crooked(rng, joint, heading, reach, rise, rng.uniform(-.10,.10),
                   rng.uniform(-.08,.06), 11, .023)
    bark(mesh, path, taper(path, .018, .0017), rng.choice(WOOD), 7, rng.random()*TAU, fluting=.095)
    spurs(mesh, rng, path, 7, .018)
    for i, t in enumerate((.20, .38, .57, .72, .88)):
        az = heading + (-1)**i*rng.uniform(.62, 1.65)
        reach = rng.uniform(.045, .19)*(1.22-.70*t)
        shoot(mesh, rng, sample(path, t), az, reach, rng.uniform(.03, .15))


def low_branches(mesh, rng, stools):
    """Prostrate laterals interlace near the root crown before sending up short spurs."""
    branches = ((0,.55,2.89,.80,.035), (2,.60,.95,.74,.06), (1,.75,-.89,.70,-.04),
                (3,.67,-2.18,.68,.07), (1,.90,.31,.57,-.08), (0,.85,1.89,.43,-.10))
    for i, (stool, t, bearing, span, rise) in enumerate(branches):
        path = crooked(rng, sample(stools[stool],t), bearing, span, rise,
                       rng.uniform(-.13,.13), rng.uniform(-.096,-.030), 7, .021)
        radius = rng.uniform(.014,.022)
        bark(mesh, path, taper(path, radius, .0021),
             rng.choice(WOOD), 6, rng.random()*TAU, fluting=.10)
        spurs(mesh, rng, path, 5, radius)
        for j in range(3):
            q = .27*j + rng.uniform(.17,.29)
            heading = bearing + (-1)**(i+j)*rng.uniform(.75,1.65)
            fork = crooked(rng, sample(path,q), heading, rng.uniform(.10,.26),
                           rng.uniform(.028,.14), .035, -.019, 5, .012)
            mesh.tube(fork, taper(fork, .0065, .0018), rng.choice(TWIG), 4)
            spurs(mesh, rng, fork, 2, .0065)


def build():
    mesh, rng = Mesh(), random.Random(21057361)
    # Several old limbs leave one low stool in different directions. The
    # partly prostrate wood and emerging leaders give the shrub its uneven outline.
    stools = [
        ((-.012,-.018,.017),(-.062,.040,.106),(-.158,.073,.156),(-.196,.147,.249)),
        ((.026,.010,.018),(.109,-.056,.088),(.221,-.038,.099),(.378,-.116,.165)),
        ((.002,.030,.016),(.054,.108,.080),(.087,.186,.107),(.192,.252,.196)),
        ((-.030,-.016,.017),(-.084,-.091,.091),(-.195,-.161,.105),(-.303,-.193,.183)),
    ]
    stools = [[np.array(p) for p in path] for path in stools]
    for i, path in enumerate(stools):
        radius = (.063, .056, .044, .049)[i]
        weathered_bark(mesh, rng, path, [radius, radius*.81, radius*.64, radius*.48])

    # (older limb, attachment point, bearing, horizontal extension, vertical extension)
    scaffold = (
        (0, 1., 2.68, .75, .31), (1, 1., -.29, .84, .32),
        (3, 1., -2.08, .74, .22), (2, 1., .87, .79, .34),
        (0, .63, 1.92, .66, .40), (1, .62, -1.32, .75, .28),
        (2, .72, .27, .63, .46), (3, .61, -2.87, .86, .14),
        (0, .34, -1.65, .49, .45), (2, .40, 1.42, .56, .22),
    )
    leaders = {0:(.45, 2.54, .41, .94), 1:(.60, .04, .48, .80),
               3:(.34, 1.35, .19, .76), 4:(.55, 2.61, .61, .59),
               5:(.36, -.90, .47, .59), 8:(.60, -2.03, .20, .86)}
    for index, (stool, location, heading, reach, rise) in enumerate(scaffold):
        base = sample(stools[stool], location)
        path = crooked(rng, base, heading, reach, rise, rng.uniform(-.17,.17),
                       rng.uniform(-.11,.16), 8, .025)
        radius = rng.uniform(.021, .031)
        weathered_bark(mesh, rng, path, taper(path, radius, .0035))
        spurs(mesh, rng, path, 6, radius)
        if index in leaders:
            t, angle, extension, lift = leaders[index]
            bare_leader(mesh, rng, sample(path, t), angle, extension, lift)
        # Leaves remain clustered on a minority of growing tips, with long stretches of bare wood.
        for j in range(5):
            t = .14+j*.174+rng.uniform(-.032,.032)
            az = heading + (-1)**(index+j)*rng.uniform(.62, 1.66)
            span = rng.uniform(.23, .57)*(1.12-.26*t)
            height = rng.uniform(-.14, .23) + (.13 if (j+index)%5 == 1 else 0.)
            branch = crooked(rng, sample(path,t), az, span, height, rng.uniform(-.07,.10),
                             rng.uniform(-.052,.097), 6, .019)
            branch_radius = rng.uniform(.0091,.017)
            bark(mesh, branch, taper(branch, branch_radius, .0022),
                 rng.choice(WOOD), 6, rng.random()*TAU, fluting=.11)
            spurs(mesh, rng, branch, rng.randint(2, 5), branch_radius)
            active = (index*3+j*2)%8 in (1, 4)
            for k in range(rng.choice((3, 3, 4))):
                s = .16+k*.232+rng.uniform(-.045, .055)
                side = az + (-1)**(k+j)*rng.uniform(.57, 1.73)
                young = active and rng.random() < .48
                twig = crooked(rng, sample(branch, s), side, rng.uniform(.082, .31),
                               rng.uniform(-.07,.18), rng.uniform(-.028,.038), .012, 5, .009)
                twig_radius = rng.uniform(.0045,.0078)
                mesh.tube(twig, taper(twig, twig_radius, .0011), rng.choice(TWIG), 5)
                if young:
                    n = 2 if rng.random() < .48 else 1
                    for h in range(n):
                        direction = side + (-1)**h*rng.uniform(.36, 1.22)
                        shoot(mesh, rng, sample(twig,.53+h*.32), direction, rng.uniform(.060,.139),
                              rng.uniform(.079,.171), rng.randint(4, 7))
                else:
                    shoot(mesh, rng, sample(twig, rng.uniform(.44,.71)), side+rng.uniform(-1.5,1.5),
                          rng.uniform(.060,.18), rng.uniform(-.048,.119))
                spurs(mesh, rng, twig, rng.randint(1,3), twig_radius)
    low_branches(mesh, rng, stools)
    return mesh


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    model = build()
    path = model.save(args.output, "Ziziphus nummularia")
    print(f"{path.name}: {len(model.positions):,} vertices, {len(model.triangles):,} triangles, "
          f"{path.stat().st_size:,} bytes")
