// Bauble collection and the village tree.
const baubles = [
  ['Ruby red', '#e93a67', .8, 2.8],
  ['Candle gold', '#f4b943', -6.6, 6.8],
  ['Glacier blue', '#59b8ff', -9.4, -3.2],
  ['Fir green', '#36d7a3', 9.7, -2.4],
  ['Frost silver', '#dce7fa', 7.6, 12.6],
  ['Plum purple', '#c184fb', -4.9, -11.5],
  ['Rose', '#ff82bf', -29, -25], ['Coral', '#ff7769', -22, -16],
  ['Apricot', '#ffa15c', -12, -28], ['Lemon', '#f5e76c', 0, -30],
  ['Lime', '#a4df4e', 11, -26], ['Jade', '#80ed9c', 22, -27],
  ['Aqua', '#4af0e0', 29, -16], ['Cerulean', '#4598e8', 24, -8],
  ['Cobalt', '#5b71ef', 29, 3], ['Indigo', '#7774df', 20, 4],
  ['Lilac', '#e5adff', 29, 22], ['Orchid', '#e76ce4', 20, 27],
  ['Raspberry', '#ed4e9a', 8, 29], ['Peach', '#ffd0ae', -3, 22],
  ['Ivory', '#f8efcc', -9, 29], ['Copper', '#e79952', -20, 23],
  ['Mint', '#b8f2c8', -28, 26], ['Ice blue', '#a7e3fb', -28, 3]
];
const rampBaubles = new Map([[4, 0], [8, 3], [12, 1], [17, 2]]);

function rampBaubleArc(ramp) {
  const { x, z } = ramp, lip = groundY(x, z);
  return u => new THREE.Vector3(x, lip + .31 + 1.45 * u + .72 * u * (1 - u), z + 2.05 * u);
}

function baubleModels() {
  const glass = new THREE.SphereGeometry(.48, 14, 10);
  const cap = new THREE.CylinderGeometry(.12, .14, .14, 9);
  const ring = new THREE.TorusGeometry(.082, .023, 5, 9);
  const brass = new THREE.MeshBasicMaterial({ color: '#ffe0a0' });
  const glint = new THREE.MeshBasicMaterial({ color: '#fff7f6' });
  const paints = baubles.map(([, color]) => new THREE.MeshPhongMaterial({
    color, emissive: color, emissiveIntensity: .30, shininess: 68, specular: '#fff7ff'
  }));
  return (parent, i, scale) => {
    const ball = new THREE.Group();
    hikePart(ball, glass, paints[i], 0, 0, 0, 1, 1, 1);
    hikePart(ball, cap, brass, 0, .48, 0, 1, 1, 1);
    hikePart(ball, ring, brass, 0, .585, 0, 1, 1, 1);
    hikePart(ball, glass, glint, -.15, .19, .405, .18, .32, .06, 0, 0, -.36);
    ball.scale.setScalar(scale);
    parent.add(ball);
  };
}

function buildTree(scene, addBauble) {
  const tree = new THREE.Group(), gifts = new THREE.Group(), { x, z } = treeSpot;
  const y = groundY(x, z) + .34;
  tree.position.set(x, y, z);
  gifts.position.copy(tree.position);
  tree.scale.setScalar(2);
  gifts.scale.setScalar(2);
  const trunk = yardPaint('#6b4745'), bough = yardPaint('#356158'), snow = yardPaint('#dbe5ee');
  const ember = new THREE.MeshBasicMaterial({ color: '#ffd78b' });
  const festivalLights = new THREE.Group();
  hikePart(tree, hikePost, trunk, 0, .37, 0, .36, 1.55, .36);
  for (let tier = 0; tier < 4; tier++) {
    const w = 2.28 - tier * .43, h = 1.30 + tier * .79;
    hikePart(tree, hikeCone, bough, 0, h, 0, w, 1.82, w, 0, tier * .25);
    hikePart(tree, hikeCone, snow, 0, h + .26, 0, w * .76, 1.41, w * .76, 0, tier * .25);
    for (const angle of [-.42, -.1, .22, .54, .86, 1.18, 1.5, 1.82]) {
      const r = w * .85;
      hikePart(festivalLights, hikeStone, ember, Math.sin(angle) * r, h - .65, Math.cos(angle) * r, .075, .075, .075);
    }
  }
  const colors = ['#ffd984','#ff8f8d','#9deccc','#9bd9ff'].map(color => new THREE.MeshBasicMaterial({ color }));
  for (let i = 0; i < 56; i++) {
    const tier = Math.floor(i / 14), angle = i * 2.40, radius = 1.91 - tier * .39;
    hikePart(festivalLights,hikeStone,colors[i % 4],Math.sin(angle) * radius,.75 + tier * .79 + (i % 3) * .12,
      Math.cos(angle) * radius,.095,.095,.095);
  }
  festivalLights.visible = false;
  tree.add(festivalLights);
  hikePart(festivalLights, hikeBlock, ember, 0, 4.72, 0, .20, .64, .20);
  hikePart(festivalLights, hikeBlock, ember, 0, 4.78, 0, .58, .16, .15, 0, .785);
  hikePart(festivalLights, hikeBlock, ember, 0, 4.78, 0, .39, .10, .11, 0, .785, .785);
  hikePart(festivalLights, hikeBlock, ember, 0, 4.78, 0, .39, .10, .11, 0, .785, -.785);
  scene.add(tree, gifts);
  const rows = [[7, 1.95], [7, 1.58], [6, 1.19], [4, .84]];
  const mounts = rows.flatMap(([count, radius], row) => Array.from({ length: count }, (_, col) => {
    const angle = -.25 + 2.07 * (col + (row % 2 ? .45 : 0)) / (count - 1);
    return [Math.sin(angle) * radius, .98 + row * .79 + Math.sin(col * 2.1 + row) * .065, Math.cos(angle) * radius];
  }));
  const hooks = mounts.map(([px, py, pz], i) => {
    const hook = new THREE.Group();
    hook.position.set(px, py, pz); hook.rotation.y = .74;
    addBauble(hook, i, .36);
    gifts.add(hook);
    hook.visible = false;
    return hook;
  });
  return {
    get lit() { return festivalLights.visible; },
    festival(active) { festivalLights.visible = active; },
    decorate(index, visible) { hooks[index].visible = visible; },
    mount(index, out) { return out.copy(hooks[index].position).multiplyScalar(gifts.scale.x).add(gifts.position); }
  };
}

class BaubleCollection {
  tokens = [];
  cells = new Map();
  active = new Set();
  collected = new Set();

  constructor(scene, field, solids) {
    this.addBauble = baubleModels();
    this.tree = buildTree(scene, this.addBauble);
    this.scene = scene;
    this.field = field;
    const glintPaint = new THREE.MeshBasicMaterial({ color: '#fff1a3' });
    const angles = Array.from({ length: 12 }, (_, i) => i * Math.PI / 6);
    const canApproach = (x, z) => angles.some(yaw =>
      [0,.5,1.3,2.2,3.4].every(d => !blocked(x - d * Math.sin(yaw), z - d * Math.cos(yaw), yaw, solids, bladeHalf)));
    baubles.forEach(([, , x, z], id) => {
      const ramp = rampBaubles.get(id);
      const token = { id, mode: 0, ramp };
      if (ramp !== undefined) {
        const jump = jumpRamps[ramp];
        const arc = rampBaubleArc(jump);
        const { x, y, z } = arc(1);
        Object.assign(token, { x, y, z });
        const guide = new THREE.Group();
        const curve = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => arc(i / 8)));
        const line = new THREE.TubeGeometry(curve, 14, .039, 5, false);
        const glow = new THREE.TubeGeometry(curve, 14, .15, 6, false);
        guide.add(new THREE.Mesh(glow, new THREE.MeshBasicMaterial({ color: '#ffc963', transparent: true,
          opacity: .34, blending: THREE.AdditiveBlending, depthWrite: false })));
        guide.add(new THREE.Mesh(line, glintPaint));
        for (const u of [.23, .50, .76]) {
          const point = arc(u);
          hikePart(guide, hikeStone, glintPaint, point.x, point.y, point.z, .11, .11, .11);
        }
        token.preview = new THREE.Group();
        this.addBauble(token.preview, id, .85);
        token.preview.position.copy(arc(1));
        guide.add(token.preview);
        scene.add(guide);
        token.guide = guide;
        this.tokens.push(token);
        return;
      } else {
        const col = Math.round(field.axis(x)), row = Math.round(field.axis(z));
        const positions = [[col,row]];
        for (let d = 1; d <= 18; d++) for (let side = 0; side < 8; side++) {
          const a = side * Math.PI / 4;
          positions.push([col + Math.round(Math.sin(a) * d), row + Math.round(Math.cos(a) * d)]);
        }
        const cell = positions.map(([c,r]) => r * grid + c).find(i => {
          const nx = field.world(i % grid), nz = field.world(Math.floor(i / grid));
          return !this.cells.has(i) && field.base[i] > .09 && !onRunway(nx,nz,.65,.45,2) && canApproach(nx,nz);
        });
        if (cell === undefined) throw new Error('No approach to ' + baubles[id][0]);
        token.x = field.world(cell % grid);
        token.z = field.world(Math.floor(cell / grid));
        this.cells.set(cell, token);
      }
      const glint = new THREE.Group();
      hikePart(glint, hikeBlock, glintPaint, 0, 0, 0, .07, .40, .07, 0, 0, .27);
      hikePart(glint, hikeBlock, glintPaint, 0, 0, 0, .28, .07, .07, 0, 0, .27);
      scene.add(glint);
      token.glint = glint;
      this.tokens.push(token);
    });
  }

  expose(token) {
    token.mode = 1;
    token.age = 0;
    if (!token.mesh) {
      token.mesh = new THREE.Group();
      this.addBauble(token.mesh, token.id, .67);
      this.scene.add(token.mesh);
    }
    token.mesh.visible = true;
    token.mesh.scale.setScalar(1);
    token.mesh.position.set(token.x, groundY(token.x, token.z) + .39, token.z);
    this.active.add(token);
  }

  cut(cell) {
    const token = this.cells.get(cell);
    if (token && !token.mode && !this.collected.has(token.id)) this.expose(token);
  }

  drawGlints(time) {
    for (const t of this.tokens) {
      if (t.guide) {
        t.guide.visible = !this.collected.has(t.id);
        t.preview.rotation.y = time * 1.65;
        continue;
      }
      t.glint.visible = !t.mode && !this.collected.has(t.id);
      if (!t.glint.visible) continue;
      const pulse = .5 + .5 * Math.sin(time * 5 + t.id * 2);
      const y = this.field.height(t.x, t.z);
      t.glint.position.set(t.x, groundY(t.x, t.z) + y + .12 + pulse * .18, t.z);
      t.glint.rotation.y = .74 + time * 1.4;
      t.glint.scale.setScalar(.42 + pulse * .80);
    }
  }

  tick(p, dt, receive) {
    for (const token of this.tokens) {
      if (token.ramp === undefined || token.mode || this.collected.has(token.id) ||
          !p.air || p.launch !== token.ramp ||
          Math.hypot(p.x - token.x, p.z - token.z) > 1.15 || Math.abs(p.bed + 1.05 - token.y) > .88) continue;
      this.expose(token);
      token.mesh.position.y = token.y;
      this.collect(token, receive);
      return;
    }
    for (const t of this.active) {
      t.age += dt;
      if (!p.air && t.age > .22 && Math.hypot(p.x - t.x, p.z - t.z) < 1.16) {
        this.collect(t, receive);
        return;
      }
      const rise = t.age < .60 ? Math.sin(t.age / .60 * Math.PI) * 1.05 : 0;
      t.mesh.position.y = groundY(t.x, t.z) + .39 + rise + Math.sin(t.age * 4.5) * .06;
      t.mesh.rotation.y = t.age * 4.4 + .72;
    }
  }

  collect(token, receive) {
    this.collected.add(token.id);
    this.active.delete(token);
    receive(token);
  }

  reset() {
    for (const t of this.tokens) {
      t.mode = 0;
      if (t.mesh) t.mesh.visible = false;
      this.tree.decorate(t.id, false);
    }
    this.active.clear();
    this.collected.clear();
  }
}

function squareFestival(scene) {
  const crowd = new THREE.Group(), coats = ['#933f43','#426a68','#977449','#4c5482'].map(c => facadePaint(c,.48));
  const skin = facadePaint('#e5ba9a',.42), lantern = new THREE.MeshBasicMaterial({color:'#ffc974'});
  const dark = yardPaint('#373448');
  const people = Array.from({length: 15},(_,i) => {
    const person = new THREE.Group(), color = coats[i % coats.length];
    const a = i * Math.PI * 2 / 15, radius = 3.35 + i % 3 * .43;
    hikePart(person,hikeBlock,color,0,.54,0,.38,.54,.27);
    hikePart(person,hikeStone,skin,0,.95,0,.29,.30,.28);
    hikePart(person,hikeCone,color,0,1.17,0,.37,.34,.37);
    for (const s of [-1,1]) hikePart(person,hikeBlock,dark,s*.10,.17,0,.14,.31,.19);
    hikePart(person,hikeBlock,lantern,.36,.54,.16,.16,.20,.16);
    const x = treeSpot.x + Math.sin(a) * radius, z = treeSpot.z + Math.cos(a) * radius;
    crowd.add(person);
    return { person,a,x,z,y:groundY(x,z) + .10 };
  });
  const lights = Array.from({length: 12},(_,i) =>
    hikePart(crowd,hikeBlock,lantern,0,0,0,.23,.30,.23,0,i));
  crowd.visible = false;
  scene.add(crowd);
  return (time, active) => {
    crowd.visible = active;
    if (!active) return;
    people.forEach(({person,a,x,y,z},i) => {
      const arrival = 1 - smooth((time - i * .11) / 2.7);
      person.position.set(x + Math.sin(a) * arrival * 2.8,y + Math.sin(time * 5 + i) * .047,z + Math.cos(a) * arrival * 2.8);
      person.rotation.y = a + Math.PI + Math.sin(time * 1.5 + i) * .14;
    });
    lights.forEach((light,i) => {
      const lift = (time * .48 + i * .72) % 9.7;
      light.position.set(35 + i % 4 * 1.77 + lift * .15,1 + lift,-8 + i * 2.63);
    });
  };
}
