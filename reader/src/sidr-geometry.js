// Educational Ziziphus spina-christi geometry. The four Siwar images inform the
// habit, shoots, leaves and axillary flowers. Exposed internal organs are diagrams.
import {
  TAU, UP, FRONT, Part, add, sub, scale, dot, cross, unit, offset, mix, horizontal,
  rgb, tint, seeded, tube, taper, curve, ellipsoid, blade, shell
} from './sidr-shapes.js'

const GOLDEN = Math.PI * (3 - Math.sqrt(5))
const WOOD = rgb(0x67513b), TWIG = rgb(0x9c865c), ROOT = rgb(0x99724d)
const GREEN = rgb(0x5f8242), NEW_GREEN = rgb(0x98a951), VEIN = rgb(0xb2be70)
const IVORY = rgb(0xefdf9c), POLLEN = rgb(0xd4a744), THORN = rgb(0xb49771)
const lin = (n) => Array.from({length:n}, (_,i)=>i/(n-1))

function groups(names) {
  return Object.fromEntries(names.split(' ').map(id=>[id,new Part(id)]))
}

// The lower canopy in Siwar photo 3 admits light; individually folded leaves
// grow on alternating nodes on fine, angled shoots. No opaque crown volumes.
function smallLeaf(part, base, tip, width, facing, color, simple=false) {
  const direction=sub(tip,base), axis=unit(direction)
  const side=unit(cross(Math.abs(dot(axis,facing))>.97?FRONT:facing,axis))
  const face=unit(cross(axis,side))
  if(simple){
    const shoulder=offset(mix(base,tip,.29),face,width*.15)
    const upper=offset(mix(base,tip,.68),face,width*.13)
    const ridge=part.vertex(offset(mix(base,tip,.48),face,width*.34),tint(color,1.11))
    const outline=[base,offset(shoulder,side,-width*.89),offset(upper,side,-width*.76),tip,
      offset(upper,side,width*.76),offset(shoulder,side,width*.89)]
    const rim=outline.map((p,i)=>part.vertex(p,tint(color,[.89,.91,.97,1.04,1.04,1.01][i])))
    for(let j=0;j<rim.length;j++)part.tri(rim[j],rim[(j+1)%rim.length],ridge)
    return
  }
  const at=(t,u)=>add(mix(base,tip,t),add(scale(side,width*u*Math.sin(Math.PI*t)**.73*(1.14-.28*t)),
    scale(face,width*(.36-.24*Math.abs(u))*Math.sin(t*Math.PI))))
  blade(part,at,[.22,.49,.76],[-1,0,1],(t,u)=>tint(color,1.06-.12*Math.abs(u)+.04*t))
}

function tree(){
  const g=groups('roots trunk branches leaves thorns flowers fruits'), rng=seeded(424737)
  const origin=[0,-.40,0]
  const trunk=[[0,-.49,.012],[-.035,-.34,.035],[.022,-.15,.018],[-.04,.012,-.002],[-.012,.24,-.04]]
  const trunkPath=curve(trunk,3)
  tube(g.trunk,trunkPath,lin(trunkPath.length).map(t=>.042+.091*(1-t)**1.5),WOOD,16,.075)
  // Continuous ribbons follow the twisting longitudinal cracks of the lower bark.
  for(let i=0;i<11;i++){
    const a=TAU*i/11, points=[]
    for(let j=1;j<9;j++){
      const t=j/(trunkPath.length-1)
      points.push(offset(trunkPath[j],horizontal(a+.12*Math.sin(4*t+i)),(.042+.091*(1-t)**1.5)*.99))
    }
    taper(g.trunk,points,.0040,.0020,tint(WOOD,i%3===0?1.24:.66),3,1)
  }
  taper(g.roots,[[0,-.42,0],[-.006,-.56,0],[.03,-.75,-.03],[.015,-.91,-.02],[.06,-1,-.04]],.078,.0044,ROOT,9,2,.035)
  for(let i=0;i<7;i++){
    const a=i*GOLDEN+.18, main=[origin, add(origin,[.13*Math.cos(a),-.08,.13*Math.sin(a)]),
      add(origin,[.30*Math.cos(a+.15),-.15,.30*Math.sin(a+.15)]),
      add(origin,[.48*Math.cos(a-.09),-.21-rng()*.16,.48*Math.sin(a-.09)])]
    taper(g.roots,main,.049,.0038,tint(ROOT,.82+.26*rng()),7,2,.035)
    for(let j=1;j<3;j++){
      const end=add(main[j],[.14*Math.cos(a+j*.63),-.12-rng()*.08,.14*Math.sin(a+j*.63)])
      taper(g.roots,[main[j],mix(main[j],end,.42),end],.014,.0026,ROOT,5,1)
    }
  }
  for(let i=0;i<9;i++){
    const a=i*GOLDEN+.37, radius=.5+rng()*.30, height=.41+rng()*.32
    const start=trunk[2+i%3], outward=horizontal(a), sideways=horizontal(a+Math.PI/2)
    const bend=offset(offset(start,outward,radius*.43),UP,.15+rng()*.13)
    const elbow=offset(offset(bend,sideways,(rng()-.5)*.21),UP,.10+rng()*.11)
    const end=offset(scale(outward,radius),UP,height)
    taper(g.branches,[start,bend,elbow,end],.052-.012*(i%3),.012,tint(WOOD,.94+.21*rng()),7,2,.045)
    for(let j=0;j<3;j++){
      const branchStart=mix(elbow,end,.18+.32*j)
      const az=a+(j-1)*(.74+rng()*.37)
      const reach=horizontal(az)
      const outerDistance=.23+.12*rng()
      const endY=.23+.62*(1-Math.hypot(branchStart[0],branchStart[2])*.55)+rng()*.13-(i%3===1&&j<2?.16:0)
      const boughEnd=offset(branchStart,reach,outerDistance); boughEnd[1]=endY
      const fork=mix(branchStart,boughEnd,.49);fork[1]+=.05
      taper(g.branches,[branchStart,offset(fork,sideways,(rng()-.5)*.08),boughEnd],.019,.0045,TWIG,5,2)
      for(let k=0;k<4;k++){
        const base=mix(fork,boughEnd,k/4), sprayA=az+(k-1.5)*.63+(rng()-.5)*.5
        const spread=horizontal(sprayA)
        const twigEnd=offset(base,spread,.13+rng()*.19)
        twigEnd[1]+=(k%3===0?.17:k===2?-.17:-.10)+rng()*.085
        const mid=mix(base,twigEnd,.47); mid[1]+=.048
        tube(g.branches,[base,mid,twigEnd],[.0061,.0043,.0014],tint(TWIG,.91+.25*rng()),4)
        for(let l=0;l<8;l++){
          const t=(l+.35)/8, p=t<.47?mix(base,mid,t/.47):mix(mid,twigEnd,(t-.47)/.53)
          const leafA=sprayA+(l%2?1:-1)*(.64+rng()*.85), direction=horizontal(leafA)
          const len=.072+.045*rng(), top=offset(p,direction,len)
          top[1]+=len*(.58-rng()*1.14)
          const color=mix(GREEN,NEW_GREEN,.04+.70*rng())
          smallLeaf(g.leaves,p,top,len*(.245+.065*rng()),unit([rng()-.48,.58,.32+rng()]),color,true)
        }
        if(k===0){
          const spur=offset(mid,UP,.044), hook=offset(mid,spread,-.031)
          tube(g.thorns,[mid,spur],[.0046,.00055],THORN,3)
          tube(g.thorns,[mid,offset(hook,UP,.014),offset(hook,UP,-.013)],[.004,.0028,.00055],THORN,3)
        }
        if(k===1 && j===1){
          const cluster=offset(mid,UP,-.035)
          tube(g.fruits,[mid,cluster],[.0035,.0027],TWIG,4)
          for(let z=0;z<2;z++){
            const p=offset(cluster,sideways,(z-.5)*.041)
            p[1]-=z*.021
            ellipsoid(g.fruits,p,[.024,.024,.022],rgb(z?0xb86f38:0xd8a748),7,4)
          }
        }
        if(k===2 && (i+j)%2===0){
          for(let z=0;z<3;z++){
            const pp=offset(mid,horizontal(z*GOLDEN),.019);pp[1]+=.013
            tube(g.flowers,[mid,pp],[.0028,.0015],NEW_GREEN,3)
            const center=g.flowers.vertex(pp,IVORY), rim=[]
            for(let h=0;h<10;h++){
              const q=offset(pp,horizontal(h*TAU/10),h%2?.010:.018);q[1]+=.004
              rim.push(g.flowers.vertex(q,tint(h%2?IVORY:NEW_GREEN,1.06)))
            }
            for(let h=0;h<10;h++)g.flowers.tri(center,rim[h],rim[(h+1)%10])
          }
        }
      }
    }
  }
  return g
}

function root(){
  const g=groups('main-root lateral-roots rootlets root-tip root-hairs'), rng=seeded(9128)
  const spine=[[-.04,.91,-.04],[-.09,.64,-.01],[-.025,.36,.035],[.042,.10,.018],
    [-.035,-.16,-.02],[.04,-.43,.02],[.02,-.65,.06],[.088,-.81,.08]]
  const path=curve(spine,3)
  tube(g['main-root'],path,lin(path.length).map(t=>.115*(1-t)**1.25+.018),rgb(0xa37a4e),18,.045)
  const tip=[.105,-.965,.11], cap=[.096,-.896,.097]
  tube(g['root-tip'],[spine.at(-1),cap,tip],[.019,.016,.0024],rgb(0xdbc69a),9)
  for(let i=0;i<9;i++){
    const t=.12+i*.076, base=path[Math.round((path.length-1)*t)], a=i*GOLDEN+.23
    const reach=.76-.30*t, side=horizontal(a)
    const end=offset(base,side,reach);end[1]-=.17+.27*rng()
    const bend=offset(mix(base,end,.39),horizontal(a+.9),.078)
    const knee=mix(bend,end,.52);knee[1]-=.065
    taper(g['lateral-roots'],[base,bend,knee,end],.059*(1-.69*t),.0052,tint(ROOT,1.07+.20*rng()),8,2,.03)
    for(let j=0;j<4;j++){
      const b=mix(j<2?base:bend,j<2?bend:end,.31+(j%2)*.37)
      const lateral=horizontal(a+(j%2?1:-1)*(.4+.53*rng()))
      const v=offset(b,lateral,.13+rng()*.11);v[1]-=.085+.17*rng()
      const middle=offset(mix(b,v,.50),horizontal(a+.4),.042)
      taper(g.rootlets,[b,middle,v],.011,.0019,rgb(0xb79769),5,2)
      for(let h=0;h<2;h++){
        const start=mix(middle,v,.16+.24*h), dest=offset(start,horizontal(a+.73*h),.038+.04*rng())
        dest[1]-=.04+rng()*.04
        tube(g.rootlets,[start,dest],[.0036,.0008],rgb(0xc3ac80),4)
      }
    }
  }
  for(let i=0;i<72;i++){
    const t=i/71, a=i*GOLDEN
    const base=offset(mix(spine.at(-2),spine.at(-1),.30+.70*t),horizontal(a),.023-.005*t)
    const end=offset(base,horizontal(a),.022+.048*rng());end[1]+=.014-.037*rng()
    tube(g['root-hairs'],[base,end],[.0025,.0006],rgb(0xdcd0aa),3)
  }
  return g
}

function stem(){
  const g=groups('bark phloem cambium xylem pith')
  const first=Math.PI*.85, last=Math.PI*2.12, slices=34
  function layer(id, inner, outer, top, surface, cut, rings, uneven=0){
    const part=g[id], sectors=lin(slices+1), y0=-.78
    const cylinder=(r,h,a)=>{
      const varied=r*(1+uneven*(.043*Math.cos(a*11+.59*h)+.023*Math.sin(7*a-h*1.2)))
      return [varied*Math.cos(a)+.045*h,h,varied*Math.sin(a)-.035*h]
    }
    for(const radius of [inner,outer]){
      let previous
      for(let l=0;l<5;l++){
        const h=y0+(top-y0)*l/4
        const row=sectors.map(t=>{
          const a=first+(last-first)*t
          return part.vertex(cylinder(radius,h,a),tint(surface,1+uneven*(.19*Math.cos(a*11+.59*h)+.10*Math.sin(7*a-h*1.2))))
        })
        if(previous)for(let j=0;j<slices;j++){
          if(radius===outer)part.quad(previous[j],row[j],row[j+1],previous[j+1])
          else part.quad(previous[j+1],row[j+1],row[j],previous[j])
        }
        previous=row
      }
    }
    for(const h of [y0,top]){
      let previous
      for(let k=0;k<=rings;k++){
        const r=inner+(outer-inner)*k/rings
        const row=sectors.map(t=>{
          const a=first+(last-first)*t
          const ring=id==='xylem' ? .91+.13*Math.sin(k*1.12)+.044*Math.cos(17*a) : 1.
          return part.vertex(cylinder(r,h,a),tint(cut,ring))
        })
        if(previous)for(let j=0;j<slices;j++){
          if(h===y0)part.quad(previous[j],row[j],row[j+1],previous[j+1])
          else part.quad(previous[j+1],row[j+1],row[j],previous[j])
        }
        previous=row
      }
    }
    for(const a of [first,last]){
      let previous
      for(let j=0;j<=rings;j++){
        const r=inner+(outer-inner)*j/rings
        const row=[y0,top].map(h=>part.vertex(cylinder(r,h,a),tint(cut,.92+(id==='xylem'?.07*Math.sin(j*1.12):0))))
        if(previous){
          if(a===last)part.quad(previous[0],row[0],row[1],previous[1])
          else part.quad(previous[1],row[1],row[0],previous[0])
        }
        previous=row
      }
    }
  }
  layer('bark',.51,.63,.53,rgb(0x785b47),rgb(0x976d51),2,1)
  layer('phloem',.458,.51,.59,rgb(0xae8a63),rgb(0xc99870),2,.13)
  layer('cambium',.443,.458,.63,rgb(0x9ea34d),rgb(0xc8c267),1)
  layer('xylem',.083,.443,.68,rgb(0xc99f63),rgb(0xd5b47c),15,.035)
  tube(g.pith,[[.0,-.78,.0],[.002,.15,-.007],[.034,.72,-.026]],[.080,.082,.080],
       rgb(0xe6ce9d),24,0)
  return g
}

function twig(){
  const g=groups('shoot node internode bud straight-spine curved-spine')
  const path=[[-.72,-.76,-.047],[-.49,-.39,.047],[-.46,-.21,.04],[-.12,.015,-.055],
    [.075,.24,.015],[.39,.42,.018],[.64,.71,-.035],[.77,.91,-.025]]
  for(let i=0;i<path.length-1;i++){
    const part=i===3?g.internode:g.shoot, r=.068-.0055*i
    tube(part,[path[i],path[i+1]],[r,r-.0055],i===3?rgb(0xb59560):TWIG,12,.036)
  }
  for(let i=1;i<path.length-1;i++){
    const p=path[i], axis=unit(sub(path[i+1],path[i-1])), above=offset(p,axis,.035)
    tube(g.node,[offset(p,axis,-.027),p,above],[.061-i*.0038,.067-i*.0038,.059-i*.0038],rgb(0x98744d),11,.03)
    const dir=unit([i%2?.83:-.96,.60, .21*Math.cos(i*1.8)+.39]), rev=unit([-dir[0]*.70,.33,.66])
    const r=.020+.004*(i%2)
    taper(g['straight-spine'],[p,offset(p,dir,.14),offset(p,dir,.25+.079*(i%3))],r,.0009,THORN,7,2)
    const shoulder=offset(p,rev,.085), bend=add(shoulder,[rev[0]*.078,-.036,.026])
    taper(g['curved-spine'],[p,shoulder,bend,add(bend,[-rev[0]*.025,-.112,.006])],r*.88,.0010,
      rgb(0xa58863),6,3)
    const center=add(above,[dir[0]*.047,.034,.044])
    ellipsoid(g.bud,center,[.036,.057,.027],rgb(0x9da258),8,5)
    smallLeaf(g.bud,offset(center,UP,-.038),offset(center,unit([dir[0]*.29,1,.22]),.071),.025,FRONT,
      rgb(0xacac68))
  }
  return g
}

function leaf(){
  const g=groups('petiole blade veins margin')
  const base=[-.24,-.56,.02], tip=[.28,.87,-.01], direction=unit(sub(tip,base))
  const side=unit(cross(FRONT,direction)), normal=unit(cross(direction,side))
  const at=(t,u)=>{
    const wave=Math.sin(Math.PI*t)
    const width=.406*wave**.77*(1.18-.29*t)
    const tooth=1+.030*Math.abs(u)**5*(2*Math.abs(2*((t*18+.12*(u>0))%1)-1)-1)
    const asym=1+.048*Math.sin(4.8*t+1.7*u)
    return add(mix(base,tip,t),add(scale(side,u*width*asym*tooth+.043*wave),
      scale(normal,wave*(.096-.105*u*u)+.025*u*Math.sin(7*t)*wave)))
  }
  taper(g.petiole,[[-.53,-.93,.04],[-.42,-.80,.068],base],.035,.025,rgb(0xac9c64),10,4)
  const ts=lin(73).slice(1,-1), us=[-1,-.68,-.34,0,.34,.68,1]
  blade(g.blade,at,ts,us,(t,u)=>tint(mix(rgb(0x52743b),rgb(0x719044),t*.68),1+.045*Math.sin(18*t+5*u)-.035*u))
  const lifted=(t,u,height)=>offset(at(t,u),normal,height)
  const vein=(positions,r0,r1,color,sides=6)=>tube(g.veins,positions,
    lin(positions.length).map(t=>r0+(r1-r0)*t),color,sides)
  const path=lin(32)
  vein(path.map(t=>lifted(t,0,.009)),.015,.0022,VEIN,7)
  for(const sign of [-1,1]){
    vein(path.map(t=>lifted(.025+.92*t,sign*(.17+.57*Math.sin(t*Math.PI)**.60),.008)),.012,.0020,VEIN)
    for(let i=1;i<=7;i++){
      const start=.08+i*.091
      vein(lin(6).map(t=>lifted(start+.099*t,sign*(.075+t*.58),.005)),.0035,.0014,tint(VEIN,.85),4)
    }
    const rim=lin(73).map(t=>lifted(t,sign,.001))
    tube(g.margin,rim,.0047,rgb(0x758841),5)
  }
  return g
}

// The petals are separate organs with a narrow claw and a cupped blade. Both
// the complete flower and the selectable corolla use this same surface.
function addPetal(part, index) {
  const angle = .18 + (index + .5) * TAU / 5
  const radial = horizontal(angle), side = horizontal(angle + Math.PI / 2)
  const lift = .014 * Math.cos(index * 2.1)
  const length = .355 + .018 * Math.sin(index * 4)
  const profile = (t, u) => {
    const arch = Math.sin(Math.PI * t)
    const spread = Math.max(0, Math.min(1, (t - .17) / .49))
    const bowl = spread * spread * (3 - 2 * spread)
    const width = (.016 + .120 * bowl) * arch ** .63
    const reach = .32 + t * length - .026 * t ** 4
    const point = offset([0, -.12, 0], radial, reach)
    const rimHeight = bowl * arch ** .60 * (.113 * u * u + .009 * u * Math.sin(index + t))
    point[1] += (.176 + lift) * t + .049 * arch + .056 * bowl * t * t + rimHeight
    return offset(point, side, width * u + .009 * Math.sin(index * 2) * t * t)
  }
  blade(part, profile, lin(16).slice(1,-1), [-1,-.70,-.33,0,.33,.70,1], (t,u) => {
    const color = mix(rgb(0xb8bb76), rgb(0xede1a4), t ** .8)
    const sheen = .97 + .065 * Math.abs(u) + .032 * Math.exp(-26 * u * u)
    return tint(color, sheen)
  })
}

function inclineBlossom(parts, angle, size, lift) {
  const c = Math.cos(angle), s = Math.sin(angle)
  for (const part of Object.values(parts)) {
    const points = part.positions
    for (let i = 0; i < points.length; i += 3) {
      const y = points[i+1], z = points[i+2]
      points[i] *= size
      points[i+1] = size * (y*c - z*s) + lift
      points[i+2] = size * (y*s + z*c)
    }
  }
  return parts
}

function corolla() {
  const petals = groups('petal-1 petal-2 petal-3 petal-4 petal-5')
  for (const [index, petal] of Object.values(petals).entries()) addPetal(petal, index)
  return inclineBlossom(petals, 1.02, 1.48, 0)
}

function flower(){
  const g=groups('pedicel sepals petals filaments anthers nectary ovary style stigma ovules')
  taper(g.pedicel,[[-.135,-.93,.01],[-.095,-.68,.014],[.015,-.51,-.015],[0,-.34,0]],
    .032,.046,rgb(0x7a8b4f),10,4)
  tube(g.pedicel,[[0,-.49,0],[0,-.37,0],[0,-.30,0],[0,-.20,0]],
    [.035,.078,.175,.27],rgb(0x99a95f),20)
  for(let j=0;j<5;j++){
    const a=j*TAU/5+.18, radial=horizontal(a), side=horizontal(a+Math.PI/2)
    const origin=offset([0,-.20,0],radial,.19)
    const sepal=(t,u)=>{
      const w=Math.sin(Math.PI*t)**.78*(.275-.19*t)
      const p=offset(origin,radial,t*(.715+.035*Math.sin(j)) + .04*Math.sin(Math.PI*t))
      p[1]+=.071*t+.15*Math.sin(t*Math.PI)-.105*Math.abs(u)*Math.sin(Math.PI*t)
      return offset(p,side,w*u+.023*t*t*Math.cos(3*j))
    }
    blade(g.sepals,sepal,lin(13).slice(1,-1),[-1,-.56,0,.56,1],
      (t,u)=>tint(mix(rgb(0xa3ac61),rgb(0xb6be79),t),1+.035*Math.abs(u)-.08*(1-Math.abs(u))))
    taper(g.sepals,lin(8).map(t=>add(sepal(t,0),[0,.004,0])),.009,.001,rgb(0xc0c88a),4,1)

    addPetal(g.petals, j)
    const b=a+Math.PI/5, out=horizontal(b), wing=horizontal(b+Math.PI/2)
    const start=offset([0,-.116,0],out,.335), bend=offset([0,.020,0],out,.444)
    const top=offset([0,.21+.025*Math.cos(2*j),0],out,.515)
    taper(g.filaments,[start,bend,top],.018,.014,rgb(0xf0e2a5),7,4)
    for(const sign of [-1,1]){
      const lobed=offset(top,wing,sign*.016)
      ellipsoid(g.anthers,lobed,[.022,.048,.029],POLLEN,8,5,[wing,UP,out])
    }
  }
  // The notched, ten-lobed nectar disc fills the floral cup. The front window
  // runs through the disc and ovary and exposes one ovule in each chamber.
  const first=Math.PI*.82,last=Math.PI*2.12
  const bands=[[.145,-.15],[.19,-.006],[.29,.030],[.376,-.036],[.383,-.097],[.26,-.20],[.145,-.15]]
  let previous
  const edgeA=[],edgeB=[]
  for(let i=0;i<bands.length;i++){
    const [r,h]=bands[i], row=[]
    for(let k=0;k<=55;k++){
      const a=first+(last-first)*k/55, lobe=Math.cos(10*a-.3)
      const reach=r*(1+.036*lobe), hh=h+.012*lobe*(r/.38)
      row.push(g.nectary.vertex([reach*Math.cos(a),hh,reach*Math.sin(a)],
        tint(rgb(0xbeb455),1+.09*lobe+.025*Math.sin(a))))
    }
    edgeA.push(row[0]); edgeB.push(row.at(-1))
    if(previous)for(let k=0;k<55;k++)g.nectary.quad(previous[k],row[k],row[k+1],previous[k+1])
    previous=row
  }
  for(const edge of [edgeA,edgeB])for(let i=1;i<edge.length-2;i++)g.nectary.tri(edge[0],edge[i],edge[i+1])
  shell(g.ovary,[0,-.115,.005],[.193,.216,.155],.76,1,.965*Math.PI,2.026*Math.PI,
    rgb(0x819b4d),rgb(0xb4c176),{sides:19,rings:10})
  ellipsoid(g.ovary,[0,-.095,-.015],[.012,.152,.111],rgb(0xb4be76),7,8)
  for(const sign of [-1,1]){
    const p=[sign*.076,-.099,.050]
    taper(g.ovules,[[sign*.040,-.193,.004],p],.011,.010,rgb(0xc5ca8a),5,1)
    ellipsoid(g.ovules,p,[.046,.069,.037],rgb(0xe1d8a0),10,7)
  }
  taper(g.style,[[0,.069,0],[-.006,.154,0],[.007,.238,.01]],.043,.023,rgb(0xadb569),9,3)
  for(const sign of [-1,1]){
    const p=[.011+sign*.045,.292,.01+sign*.009]
    taper(g.style,[[.004,.222,.009],[sign*.019,.266,.011],p],.019,.013,rgb(0xb6b976),7,3)
    ellipsoid(g.stigma,p,[.025,.021,.025],rgb(0xc6bc69),9,6)
  }
  // Incline the plane of the blossom toward the viewer while retaining the
  // pedicel below it and the exposed locules toward the lower foreground.
  return inclineBlossom(g, .76, 1, .17)
}

function fruit(){
  const g=groups('skin pulp stone seeds')
  const center=[0,-.015,0], dimensions=[.79,.78,.72]
  // Common centre makes the boundaries of skin and flesh meet on the fruit.
  // Each layer is cut back at a slightly different angle for a readable edge.
  shell(g.skin,center,dimensions,.955,1,.87*Math.PI,2.135*Math.PI,rgb(0xc87838),rgb(0xca924b),{
    sides:34,rings:15,ripple:.012,
    colorAt:(h,a)=>mix(rgb(0xd5aa4c),rgb(0xb55f32),Math.min(1,Math.max(0,.49+.30*Math.sin(a+.19)+.21*h+
      .05*Math.cos(7*a-2*h))))
  })
  shell(g.pulp,center,dimensions,.45,.957,.94*Math.PI,2.09*Math.PI,rgb(0xe2ca87),rgb(0xf0d99e),
    {sides:26,rings:12,ripple:.005})
  shell(g.stone,center,[.349,.424,.297],.72,1,.981*Math.PI,2.037*Math.PI,
    rgb(0x886136),rgb(0xb58c52),{sides:22,rings:13,ripple:.053})
  // A single hard stone, here with two seed chambers separated by a woody wall.
  ellipsoid(g.stone,[0,-.019,-.040],[.018,.335,.191],rgb(0xac844c),8,12)
  for(const sign of [-1,1]){
    const p=[sign*.110,-.034,.003]
    ellipsoid(g.seeds,p,[.085,.227,.060],rgb(0x8b603a),13,10)
    taper(g.seeds,[add(p,[-.023,-.132,.050]),add(p,[-.010,0,.060]),add(p,[.015,.162,.040])],
      .0045,.0026,rgb(0xb5925e),5,3)
  }
  // Short attachment scar at the top is part of the fruit's outer skin.
  ellipsoid(g.skin,[0,.751,-.015],[.059,.018,.053],rgb(0x926d40),10,4)
  return g
}

function seed(){
  const g=groups('coat cotyledons plumule radicle')
  const center=[0,.015,0]
  shell(g.coat,center,[.56,.86,.36],.939,1,.85*Math.PI,2.08*Math.PI,
    rgb(0x8a5635),rgb(0xb68c59),{sides:34,rings:17,ripple:.015})
  // Two storage cotyledons with a medial cleft; the near side of the larger one
  // is sectioned to reveal the embryo axis between them.
  const warm=rgb(0xe9d39b), light=rgb(0xf0dfae)
  ellipsoid(g.cotyledons,[-.17,.075,-.036],[.267,.620,.205],warm,21,13)
  shell(g.cotyledons,[.161,.09,-.025],[.249,.604,.228],.77,1,.86*Math.PI,2.02*Math.PI,
    light,rgb(0xe6cf93),{sides:23,rings:12})
  const axis=[[.014,-.54,.109],[.038,-.36,.155],[.026,-.19,.151],[-.003,-.102,.135]]
  taper(g.radicle,[[.054,-.731,.034],[.015,-.599,.082],...axis],.015,.055,rgb(0xd5b77e),12,3)
  for(const [sign,h] of [[-1,.20],[1,.15]]){
    const b=[.0,-.143,.153], tip=[sign*.110,h,.147]
    smallLeaf(g.plumule,b,tip,.047,[.09,.26,1],rgb(sign>0?0xb6bc75:0xa5b274))
  }
  return g
}

const builders = {tree, root, stem, twig, leaf, flower, corolla, fruit, seed}

export function buildSidrScene(sceneId) {
  const build=Object.hasOwn(builders,sceneId) && builders[sceneId]
  if(!build)throw new RangeError('Unknown Sidr anatomy scene: '+String(sceneId))
  return Object.values(build()).map(part=>part.finish())
}
