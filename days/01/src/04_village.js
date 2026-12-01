// A few warm buildings and pines around an open yard.
const yardPaint = (color, options) => new THREE.MeshLambertMaterial({ color, ...options });
const facadePaint = (color, emissiveIntensity = .55) => yardPaint(color, { emissive: color, emissiveIntensity });

function breakableProp(parent, obstacles, kind, color, x, z, r, height) {
  const parts = new THREE.Group();
  const instances = parts.userData.breakable = [];
  const prop = { x, z, r, height, kind, color, smashed: false, setSmashed(smashed) {
    this.smashed = smashed;
    for (const setVisible of instances) setVisible(!smashed);
  } };
  parent.add(parts);
  obstacles.push(prop);
  return parts;
}

function plaza(scene, obstacles) {
  const parts = new THREE.Group(), stone = yardPaint('#8b929d'), snow = yardPaint('#dbe0ed');
  const bench = yardPaint('#825145'), leg = yardPaint('#4f525e');
  for (const [start, end] of [[.11,.53], [1.76,2.38], [2.81,3.39], [4.30,4.90], [5.29,5.86]]) {
    for (let a = start; a < end; a += .095) {
      const x = treeSpot.x + Math.sin(a) * plazaRadius, z = treeSpot.z + Math.cos(a) * plazaRadius;
      const y = groundY(x, z);
      hikePart(parts, hikeBlock, stone, x, y + .12, z, .63, .24, .46, 0, -a);
      hikePart(parts, hikeBlock, snow, x, y + .25, z, .62, .08, .43, 0, -a);
    }
  }
  for (const a of [2.06, 3.10, 4.61]) {
    const x = treeSpot.x + Math.sin(a) * 6.06, z = treeSpot.z + Math.cos(a) * 6.06;
    const y = groundY(x, z);
    const seat = breakableProp(parts, obstacles, 'bench', bench.color, x, z, .69, .89);
    hikePart(seat, hikeBlock, bench, x, y + .49, z, 1.52, .12, .44, 0, -a);
    hikePart(seat, hikeBlock, bench, x + Math.sin(a) * .19, y + .72, z + Math.cos(a) * .19, 1.52, .34, .09, 0, -a);
    for (const side of [-1, 1]) {
      hikePart(seat, hikeBlock, leg, x + Math.cos(a) * side * .58, y + .28, z - Math.sin(a) * side * .58, .11, .49, .35, 0, -a);
    }
  }
  hikeInstanceTerrain(scene, parts);
}

function rampMarkers(scene) {
  const parts = new THREE.Group();
  const red = facadePaint('#b9342d', .62), cream = facadePaint('#fff1d8', .60);
  const iron = yardPaint('#394051'), glow = new THREE.MeshBasicMaterial({ color: '#ffcc68' });
  const haloPixels = new Uint8Array(32 * 32 * 4);
  for (let i = 0; i < 32 * 32; i++) {
    const r = Math.hypot((i % 32 + .5) / 16 - 1,(Math.floor(i / 32) + .5) / 16 - 1);
    haloPixels.set([255,195,92,Math.round(150 * (1 - smooth(r)) ** 2)],i * 4);
  }
  const haloMap = new THREE.DataTexture(haloPixels,32,32);
  haloMap.colorSpace = THREE.SRGBColorSpace;
  haloMap.magFilter = THREE.LinearFilter;
  haloMap.needsUpdate = true;
  const halo = new THREE.SpriteMaterial({ map: haloMap, depthWrite: false, blending: THREE.AdditiveBlending });
  const faces = [[], []];
  const quad = (paint,a,b,c,d) => faces[paint].push(...a,...b,...c,...a,...c,...d);
  for (const { x, z, half, run, height, drop } of jumpRamps) {
    const outer = half + .36, inner = half - .74;
    const lip = z + .10, tail = z + drop;
    const base = (s,t) => groundY(x + s * outer,t);
    const top = (s,t) => base(s,t) + height * clamp((t - (z - run)) / run,0,1) + .36;
    for (const s of [-1,1]) {
      const plank = t => [x + s * outer,top(s,t),t];
      const sole = t => [x + s * outer,base(s,t) - .12,t];
      const edge = t => [x + s * inner,top(s,t) + .08,t];
      const panels = 8;
      for (let i = 0; i < panels; i++) {
        const a = z - run + (lip - (z - run)) * i / panels;
        const b = z - run + (lip - (z - run)) * (i + 1) / panels;
        quad(0,sole(a),sole(b),plank(b),plank(a));
        quad(i % 2,plank(a),plank(b),edge(b),edge(a));
      }
      quad(0,sole(lip),sole(tail),plank(lip),plank(lip));
      quad(1,plank(lip),sole(tail),[x + s * inner,base(s,tail) - .12,tail],edge(lip));
      for (let i = 0; i < 5; i++)
        hikePart(parts,hikeBlock,i % 2 ? cream : red,x + s * outer,top(s,lip) + (.5 + i) * .22,z,.27,.22,.27);
      const y = top(s,lip) + 1.10;
      hikePart(parts,hikeBlock,iron,x + s * outer,y,z,.53,.16,.53);
      hikePart(parts,hikeBlock,glow,x + s * outer,y + .30,z,.53,.52,.53);
      hikePart(parts,hikeCone,iron,x + s * outer,y + .60,z,.49,.13,.49);
      const light = new THREE.Sprite(halo);
      light.position.set(x + s * outer,y + .59,z);
      light.scale.set(2.1,2.1,1);
      scene.add(light);
    }
    const crest = x => [x,groundY(x,z) + .24,z];
    const belowCrest = x => [x,groundY(x,z) + .01,z + .21];
    for (let i = 0; i < 10; i++) {
      const a = x - inner + inner * i / 5, b = a + inner / 5;
      quad(i % 2,crest(a),crest(b),belowCrest(b),belowCrest(a));
    }
  }
  for (const [i, positions] of faces.entries()) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.computeVertexNormals();
    const paint = (i ? cream : red).clone();
    paint.side = THREE.DoubleSide;
    scene.add(new THREE.Mesh(geo,paint));
  }
  hikeInstanceTerrain(scene, parts);
}

function archipelago(scene) {
  const parts = new THREE.Group(), rng = RNG(918);
  const rocks = ['#5d5d6d','#777788','#77717b'].map(color => yardPaint(color));
  const snow = yardPaint('#dbe5ef'), wood = yardPaint('#80634f'), red = facadePaint('#b33f35');
  const white = facadePaint('#f8ece0', .65), black = yardPaint('#393b51'), amber = new THREE.MeshBasicMaterial({ color: '#fcd198' });
  for (const [x, z, size] of [[40,17,3.8],[49,13,4.1],[43,-16,4.8],[18,43,4.1],[-11,43,5.1],[-42,15,3.7],[-45,-24,5.4],[15,-44,4.4]]) {
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4, r = size * (.25 + rng() * .36), s = size * (.42 + rng() * .52);
      const nx = x + Math.sin(a) * r, nz = z + Math.cos(a) * r, y = .40 + rng() * size * .13;
      hikePart(parts, hikeStone, rocks[i % 3], nx, seaLevel + .19, nz, s, y * 1.7, s * .73, 0, a);
      hikePart(parts, hikeStone, snow, nx, seaLevel + y * .75, nz, s * .76, y * .52, s * .55, 0, a);
    }
  }
  for (const axis of [0, 1]) for (const sign of [-1, 1]) {
    for (let i = -6; i <= 6; i++) {
      const t = i * 4.7 + (rng() - .5) * 2.8, edge = sign * (shoreEdge(t) - .03 - rng() * .48);
      if (!axis && Math.abs(t - 1.5) < 2.5 || axis && Math.abs(t + 6) < 2.5) continue;
      const x = axis ? t : edge, z = axis ? edge : t, y = groundY(x,z), s = .44 + rng() * .94;
      hikePart(parts, hikeStone, rocks[i + 6 < 7 ? 1 : 2], x, y + .06, z, s, s * .54, s * .75, 0, rng() * 3);
      if (i % 3 !== 0) hikePart(parts, hikeStone, snow, x, y + s * .24, z, s * .72, s * .19, s * .54);
    }
  }
  for (const [axis, t] of [[0,1.5], [1,-6]]) {
    const e = shoreEdge(t), point = (across, along) => axis ? [t + across, e + along] : [e + along, t + across];
    const box = (paint, across, y, along, w, h, d, roll = 0) => {
      const [x,z] = point(across, along);
      hikePart(parts, hikeBlock, paint, x, y, z, w, h, d, 0, axis ? 0 : Math.PI / 2, roll);
    };
    for (let i = 0; i < 23; i++) box(i % 4 === 0 ? snow : wood, 0, .10, -.70 + i * .245, 2.25, .15, .232);
    for (const a of [-.88,.88]) for (const d of [.05,1.77,3.43,4.64]) box(wood,a,-.09,d,.19,1.20,.20);
    box(red,2.1,.69,.25,2.35,1.75,2.68);
    box(white,2.1,.86,-1.12,.98,1.32,.13);
    box(red,2.1,.72,-1.18,.72,1.04,.06);
    box(amber,2.1,1.33,-1.2,.26,.19,.13);
    for (const side of [-1,1]) {
      const dx = 2.1 + side * .60, pitch = -side * .56;
      for (const end of [-1,1]) {
        box(white,2.1 + side * 1.12,.72,.25 + end * 1.28,.20,1.76,.21);
        box(white,dx,1.86,.23 + end * 1.48,1.61,.17,.12,pitch);
      }
      box(black,dx,1.86,.23,1.61,.17,2.88,pitch);
      box(snow,dx,1.98,.23,1.61,.14,2.88,pitch);
      box(white,2.1 + side * 1.18,.98,.46,.13,.49,.65);
      box(amber,2.1 + side * 1.26,.98,.46,.05,.31,.45);
      box(white,2.1 + side * 1.29,.98,.46,.035,.33,.068);
    }
    box(white,2.1,1.03,1.60,.72,.52,.13);
    box(amber,2.1,1.03,1.68,.52,.33,.05);
    box(white,2.1,1.03,1.72,.075,.36,.035);
    const [bx,bz] = point(-2.04,3.53);
    hikePart(parts,hikeStone,white,bx,seaLevel+.03,bz,axis ? 1.22 : 2.68,.33,axis ? 2.68 : 1.22);
    hikePart(parts,hikeStone,wood,bx,seaLevel+.22,bz,axis ? .86 : 2.32,.13,axis ? 2.32 : .86);
    box(snow,-2.04,seaLevel+.32,3.57,1.00,.10,.28);
  }
  hikeInstanceTerrain(scene, parts);
}

function village(scene) {
  const props = new THREE.Group(), random = RNG(419), obstacles = [];
  const shape = new THREE.CylinderGeometry(1, 1, 1, 7), plank = hikeBlock;
  const snow = yardPaint('#dbe0ed');
  const firs = ['#3f6764', '#527b70', '#34535a'].map(color => yardPaint(color));
  const bark = yardPaint('#603f44'), dark = yardPaint('#503d4b'), roof = yardPaint('#63576f');
  const lit = yardPaint('#ffd080', { emissive: '#f39441', emissiveIntensity: .8 });
  const red = facadePaint('#b33f35'), ochre = facadePaint('#c5973d'), blue = facadePaint('#639ebf');
  const trim = facadePaint('#f8ece0', .65), sage = facadePaint('#72a67b'), white = facadePaint('#c9c9c6');
  const star = new THREE.MeshBasicMaterial({ color: '#ffedbe' }), fir = yardPaint('#326253');
  const wreathRing = new THREE.TorusGeometry(.22, .067, 5, 10);
  function pine(x, z, h, solid = true, keep = true) {
    const y = groundY(x, z) + .38, turn = random() * 4;
    keep &&= !onRunway(x,z,2,5,8);
    keep &&= plazaDistance(x, z) > 10 && !(x > 0 && x < 13 && z > 0 && z < 13);
    keep &&= inland(x, z) > 1.05;
    if (!keep) return;
    const parts = solid ? breakableProp(props, obstacles, 'pine', firs[0].color, x, z, h * .09, h) : props;
    hikePart(parts, shape, bark, x, y + h * .24, z, h * .05, h * .65, h * .05);
    for (let n = 0; n < 3; n++) {
      const w = h * (.49 - n * .10), cy = y + h * (.36 + n * .23);
      hikePart(parts, hikeCone, firs[n], x, cy, z, w, h * .53, w, 0, turn);
      hikePart(parts, hikeCone, snow, x, cy + h * .095, z, w * .78, h * .395, w * .78, 0, turn);
    }
  }
  const gable = new THREE.CylinderGeometry(.58, .58, 1, 3).rotateY(Math.PI).rotateX(Math.PI / 2);
  function lodge(x, z, s, paint, wreath = false) {
    const house = new THREE.Group();
    house.position.set(x, groundY(x, z), z);
    house.rotation.y = Math.atan2(treeSpot.x - x, treeSpot.z - z);
    house.scale.setScalar(s);
    props.add(house);
    obstacles.push({ x, z, r: 1.51 * s, layoutOnly: true });
    const box = (mat,x,y,z,w,h,d,roll = 0) => hikePart(house, plank, mat,x,y,z,w,h,d,0,0,roll);
    box(dark,0,.30,0,3.02,.63,2.56);
    box(paint,0,1.04,0,2.86,1.65,2.40);
    hikePart(house, gable, paint,0,2.05,0,2.94,2.05,2.43);
    for (const side of [-1,1]) {
      const dx = side * .81, pitch = -side * .65, wx = side * .86;
      box(roof,dx,2.48,0,2.03,.26,2.91,pitch);
      box(snow,dx,2.64,0,2.05,.17,2.93,pitch);
      for (const end of [-1,1]) {
        box(trim,dx,2.46,end * 1.48,2.03,.20,.13,pitch);
        box(trim,side * 1.38,1.19,end * 1.16,.23,1.78,.24);
        box(trim,wx,1.31,end * 1.23,.72,.81,.14);
        box(lit,wx,1.32,end * 1.32,.49,.57,.06);
        box(trim,wx,1.32,end * 1.36,.069,.59,.037);
        box(trim,wx,1.38,end * 1.36,.51,.067,.037);
      }
      box(trim,side * 1.45,1.34,-.25,.14,.83,.82);
      box(lit,side * 1.54,1.34,-.25,.06,.57,.55);
      box(trim,side * 1.58,1.34,-.25,.037,.59,.069);
      box(trim,side * 1.58,1.39,-.25,.037,.067,.57);
      if (side < 0) {
        for (let i = 0; i < 4; i++) box(star,wx,1.50,1.40,.039,.25,.031,i * Math.PI / 4);
      } else {
        for (let i = -2; i <= 2; i++) {
          const h = .23 - Math.abs(i) * .062;
          box(fir,wx + i * .069,1.08 + h / 2,1.39,.035,h,.032);
          box(star,wx + i * .069,1.10 + h,1.40,.039,.058,.030);
        }
      }
    }
    box(trim,0,1.02,1.26,.70,1.45,.15);
    box(dark,0,1.00,1.35,.54,1.29,.10);
    box(snow,0,.32,1.49,.92,.28,.56);
    if (wreath) {
      hikePart(house,wreathRing,fir,0,1.26,1.43,1,1,1);
      box(red,0,1.08,1.48,.16,.07,.047);
    }
    box(dark,-.80,2.86,-.57,.42,1.12,.48);
    box(snow,-.80,3.43,-.57,.51,.14,.55);
  }
  function lamp(x, z, keep, layoutOnly = false) {
    const y = groundY(x, z);
    if (!layoutOnly && plazaDistance(x, z) < 9.5) keep = false;
    if (!keep) return;
    const parts = breakableProp(props, obstacles, 'lamp', lit.color, x, z, .15, 2.17);
    hikePart(parts, shape, dark, x, y + .91, z, .082, 1.83, .082);
    hikePart(parts, plank, lit, x, y + 1.8, z, .25, .33, .25);
    hikePart(parts, hikeCone, roof, x, y + 2.07, z, .49, .26, .49, 0, .36);
    hikePart(parts, hikeRound, snow, x, y + 2.12, z, .15, .085, .15);
  }
  for (const [x, z, s] of [[-7.7,2.8,1.12],[-1.4,-8.8,.99],[7,-7.8,1.02],[12.6,1,.84],[-8.8,-9.8,.88]]) {
    obstacles.push({ x, z, halfX: 1.42 * s, halfZ: 1.21 * s, ghost: true });
  }
  lodge(-10.4, 2.6, 1.12, red, true);
  lodge(-2.9, -12.8, .99, ochre);
  lodge(5.5, -12.0, 1.02, red, true);
  lodge(11.1, -11.7, .87, white);
  lodge(-9.9, -10.6, .88, sage);
  lodge(18.6, -8.7, .86, red);
  lodge(-14.4, 3.0, .91, blue);
  lodge(-14, -11.6, .85, red, true);
  lodge(-10.8, 20.6, .79, red, true);
  lodge(26, 4, .88, ochre);
  for (const a of [1.95, 3.45, 4.65]) lamp(treeSpot.x + Math.sin(a) * 7.14, treeSpot.z + Math.cos(a) * 7.14, true, true);
  for (const [x,z,h] of [[-14.2,-7.6,2.5],[-13.1,-8.7,2.9],[19.6,3.4,2.7],[20.8,4.7,2.4],[-10.5,24.5,2.7]]) {
    const y = groundY(x,z);
    const parts = breakableProp(props, obstacles, 'utility pole', trim.color, x, z, .10, h);
    hikePart(parts,hikePost,trim,x,y+h*.47,z,.11,h,.12,0,0,-.07);
    for (const side of [-1,1]) {
      hikePart(parts,hikePost,trim,x+side*.23,y+h*.64,z,.062,h*.55,.062,.13,0,-side*.52);
      hikePart(parts,hikeBlock,dark,x+side*.025,y+h*(side<0?.41:.70),z+.058,.078,.04,.025);
    }
  }
  for (const [x, z, keep] of [[-4.3, 3.9], [-4.3, -2.2], [2, -6.1], [9.6, -4.8, true],
    [10.7, 6.3], [-5.3, 10.2], [4, 14.3, true], [-11, -5, true]]) lamp(x, z, keep);

  for (const [x, z, h, keep] of [[-10.7,1.3,4.3,true], [-5.6,-5.1,3.3], [1.4,-11,5.2,true], [10.5,-10.1,4.9],
    [13.7,-3.3,4.1,true], [-12,8,4.6,true], [14.4,6.9,3.8], [-15,-3.4,4.2,true], [16,-8,5,true]]) pine(x, z, h, true, keep ?? false);
  for (let i = 0; i < 108; i++) {
    const a = i * 2.39996, r = (i < 62 ? 17 : 25) + random() * 12;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x, z) < 20 && (x + z > 0 || Math.abs(x - z * .51 - 2.5) < 3)) continue;
    const edge = Math.max(Math.abs(x), Math.abs(z));
    pine(x, z, (x + z > 8 ? 1.9 : 2.4) + random() * (x + z > 8 ? 1.2 : 3.2), edge < yardSize, i % 3 === 0);
  }
  for (let i = 0; i < 15; i++) {
    const x = -12 + i * .67, z = 10.1 + Math.sin(i * .33) * .27;
    const y = groundY(x, z) + .35;
    const parts = breakableProp(props, obstacles, 'fence', bark.color, x, z, .32, 1.16);
    if (i !== 14) hikePart(parts, plank, bark, x + .34, y + .50, z, .67, .10, .11);
    hikePart(parts, plank, bark, x, y + .29, z, .13, .85, .15);
    hikePart(parts, plank, snow, x, y + .75, z, .18, .12, .18);
  }
  hikeInstanceTerrain(scene, props);
  plaza(scene, obstacles);
  archipelago(scene);
  rampMarkers(scene);
  return obstacles;
}
