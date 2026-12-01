// Truck model and fixed-step driving.
const truck = () => ({ x: startX, z: startZ, yaw: startYaw, vx: 0, vz: 0, steer: 0,
  speed: 0, angle: 0, load: 0, pitch: 0, roll: 0, bed: 0, air: false, lift: 0, squash: 0,
  stall: 0, nudged: 0, slid: 0, escape: null });
const steeringTurn = 1.74;
const tireX = .70, frontAxle = .57, rearAxle = -.64;

function rig(scene) {
  const root = new THREE.Group(), shell = new THREE.Group(), blade = new THREE.Group(), wheels = [];
  const bodywork = new THREE.Group(), bladeHardware = new THREE.Group();
  scene.add(root);
  root.add(shell, blade);
  const cube = (c, x, y, z, w, h, d, rz = 0) => hikePart(bodywork, hikeBlock, c, x, y, z, w, h, d, 0, 0, rz);
  const frame = yardPaint('#313b4a'), trim = yardPaint('#f9d29d'), body = yardPaint('#e6943c');
  const rust = yardPaint('#b65a32'), glass = yardPaint('#415769'), glint = yardPaint('#7999a1');
  const black = yardPaint('#28303e'), tread = yardPaint('#444658'), red = yardPaint('#d34142', { emissive: '#a71b22', emissiveIntensity: .6 });
  const lamp = yardPaint('#fff4b2', { emissive: '#ec9d50', emissiveIntensity: .6 });
  cube(frame, 0, .39, .02, 1.37, .32, 2.06);
  cube(body, 0, .67, .32, 1.26, .42, 1.21);
  cube(rust, 0, .65, -.68, 1.19, .38, .69);
  cube(body, 0, 1.01, -.30, 1.23, .75, .94);
  cube(trim, 0, 1.43, -.30, 1.34, .13, 1.04);
  cube(glass, 0, 1.13, .182, .98, .36, .032);
  cube(glass, 0, 1.14, -.782, .92, .30, .03);
  cube(glint, 0, 1.23, -.800, .92, .055, .014);
  cube(glint, -.37, 1.20, .200, .13, .19, .015, -.23);
  cube(body, 0, 1.13, .205, .039, .39, .024);
  cube(frame, 0, .55, .95, .52, .26, .08);
  for (let i = -2; i <= 2; i++) cube(trim, i * .079, .55, 1, .027, .17, .023);
  cube(trim, 0, .38, 1.00, 1.31, .13, .20);
  cube(frame, 0, .41, -1.02, 1.39, .17, .18);
  cube(glint, -.50, .36, -1.16, .15, .11, .22);
  cube(frame, -.50, .36, -1.276, .09, .067, .02);
  cube(lamp, 0, 1.57, -.40, .27, .16, .23);
  for (const sign of [-1, 1]) {
    cube(glass, sign * .620, 1.14, -.29, .03, .31, .65);
    cube(glint, sign * .638, 1.25, -.29, .022, .09, .62);
    cube(lamp, sign * .46, .63, 1.02, .26, .23, .11);
    cube(red, sign * .48, .58, -1.055, .22, .16, .055);
    cube(frame, sign * .79, 1.10, .14, .22, .057, .06);
    cube(glint, sign * .88, 1.13, .15, .06, .13, .09);
    for (const z of [frontAxle, rearAxle]) {
      const pivot = new THREE.Group(), wheel = new THREE.Group();
      pivot.position.set(sign * tireX, .34, z);
      pivot.add(wheel);
      shell.add(pivot);
      const cylinder = new THREE.CylinderGeometry(.34, .34, .34, 12);
      hikePart(wheel, cylinder, black, 0, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2);
      hikePart(wheel, cylinder, tread, 0, 0, 0, 1.04, .85, 1.04, 0, 0, Math.PI / 2);
      hikePart(wheel, cylinder, trim, sign * .18, 0, 0, .45, .13, .45, 0, 0, Math.PI / 2);
      wheels.push({ pivot, wheel, front: z === frontAxle });
    }
  }
  blade.position.z = .90;
  blade.rotation.y = bladeAngle;
  const paint = yardPaint('#c44840', { side: THREE.DoubleSide, vertexColors: true });
  const bladeGeo = new THREE.BufferGeometry(), vertices = [], colors = [], indices = [];
  for (let col = 0; col <= 8; col++) {
    const x = (col / 4 - 1) * bladeHalf, taper = Math.abs(x) * .18;
    for (let row = 0; row <= 3; row++) {
      vertices.push(x, [.03, .22, .53, .71][row], [.57, .49, .38, .43][row] - taper);
      const color = row === 3 ? 1 : row === 0 ? .56 : .85;
      colors.push(color, color, color);
    }
    if (col > 0) for (let row = 0; row < 3; row++) {
      const i = (col - 1) * 4 + row;
      indices.push(i, i + 4, i + 1, i + 1, i + 4, i + 5);
    }
  }
  bladeGeo.setIndex(indices);
  bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  bladeGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  bladeGeo.computeVertexNormals();
  blade.add(new THREE.Mesh(bladeGeo, paint));
  for (const sign of [-1, 1]) {
    hikePart(bladeHardware, hikeBlock, trim, sign * 1.19, .38, .269, .065, .73, .11, .15);
    hikePart(bladeHardware, hikeBlock, frame, sign * .42, .32, .06, .16, .20, .71);
    hikePart(bladeHardware, hikeBlock, rust, sign * .86, .40, .29, .12, .60, .12, .16);
    hikePart(bladeHardware, hikeBlock, lamp, sign * 1.18, .77, .29, .092, .21, .09);
  }
  hikeInstanceTerrain(shell, bodywork);
  hikeInstanceTerrain(blade, bladeHardware);
  const shadow = hikePart(scene, new THREE.CircleGeometry(1, 22),
    new THREE.MeshBasicMaterial({ color: '#3f425d', opacity: .23, transparent: true, depthWrite: false }),
    0, 0, 0, 1.2, 1.7, 1, -Math.PI / 2);
  return { root, shell, blade, wheels, shadow };
}

function contactAt(x, z, yaw, obstacles, half, onImpact) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  let contact = null;
  const hit = (depth, nx, nz) => {
    if (depth > 0 && (!contact || depth > contact.depth)) contact = { depth, nx, nz };
  };
  function probe(along, across, r) {
    const tx = x + fx * along + fz * across, tz = z + fz * along - fx * across;
    const ridge = t => (shoreEdge(t + .05) - shoreEdge(t - .05)) * 10;
    const xSlope = ridge(tz), zSlope = ridge(tx);
    const xSlopeLength = Math.hypot(1, xSlope), zSlopeLength = Math.hypot(1, zSlope);
    hit((Math.abs(tx) - shoreEdge(tz)) / xSlopeLength + r, -Math.sign(tx) / xSlopeLength, xSlope / xSlopeLength);
    hit((Math.abs(tz) - shoreEdge(tx)) / zSlopeLength + r, zSlope / zSlopeLength, -Math.sign(tz) / zSlopeLength);
    for (const o of obstacles) {
      if (o.smashed) continue;
      const dx = tx - o.x, dz = tz - o.z;
      if (o.r !== undefined) {
        if (Math.abs(dx) >= o.r + r || Math.abs(dz) >= o.r + r) continue;
        const dist = Math.hypot(dx, dz);
        if (dist < o.r + r) onImpact?.(o);
        hit(o.r + r - dist, dist ? dx / dist : -fx, dist ? dz / dist : -fz);
      } else {
        const ox = Math.abs(dx) - o.halfX, oz = Math.abs(dz) - o.halfZ;
        if (ox >= r || oz >= r) continue;
        const sx = Math.sign(dx) || 1, sz = Math.sign(dz) || 1;
        if (ox <= 0 && oz <= 0) {
          if (ox > oz) hit(r - ox, sx, 0);
          else hit(r - oz, 0, sz);
        } else {
          const cx = Math.max(0, ox), cz = Math.max(0, oz), dist = Math.hypot(cx, cz);
          hit(r - dist, cx * sx / dist, cz * sz / dist);
        }
      }
    }
  }
  probe(-.62, 0, .75);
  probe(.53, 0, .74);
  const samples = Math.ceil(half / .22), width = half - .22;
  for (let i = 0; i <= samples; i++) {
    const across = width * (2 * i / samples - 1);
    probe(bladeNose - across * bladeAngle, across, .24);
  }
  return contact;
}

const blocked = (x, z, yaw, obstacles, half = bladeHalf) => !!contactAt(x, z, yaw, obstacles, half);

function plowMotion(p, dx, dz, wantedYaw, half, obstacles, input, dt) {
  let yaw = wantedYaw;
  const current = contactAt(p.x, p.z, p.yaw, obstacles, half);
  if (contactAt(p.x, p.z, yaw, obstacles, half)?.depth > (current?.depth ?? 0) + .006) yaw = p.yaw;
  const attempted = contactAt(p.x + dx, p.z + dz, yaw, obstacles, half);
  if (p.escape && (!input.throttle || Math.sign(input.throttle) !== p.escape.gear)) p.escape = null;
  if (p.escape) {
    const e = p.escape;
    dx = dx * .25 + e.x * dt * 2.3;
    dz = dz * .25 + e.z * dt * 2.3;
    const turning = yaw + clamp(turn(yaw, e.yaw), -dt * 1.5, dt * 1.5);
    if (!contactAt(p.x, p.z, turning, obstacles, half)) yaw = turning;
    if ((e.left -= dt) <= 0) p.escape = null;
  }
  for (let i = 0; i < 4; i++) {
    const h = contactAt(p.x + dx, p.z + dz, yaw, obstacles, half);
    if (!h || h.depth + .001 < (current?.depth ?? 0)) break;
    dx += h.nx * (h.depth + .001);
    dz += h.nz * (h.depth + .001);
  }
  if (contactAt(p.x + dx, p.z + dz, yaw, obstacles, half)?.depth > (current?.depth ?? 0)) {
    dx = dz = 0;
    yaw = p.yaw;
  }
  const travel = Math.hypot(dx, dz);
  if (attempted && travel > dt * .60) p.slid++;
  p.stall = attempted && input.throttle && travel < dt * .60 && !p.escape ? p.stall + dt : 0;
  if (p.stall >= 1) {
    const { nx, nz } = attempted, gear = Math.sign(input.throttle), side = Math.sign(input.steer) || 1;
    for (const s of [side, -side, 0]) {
      const x = nx * .45 + nz * s, z = nz * .45 - nx * s;
      if (contactAt(p.x + x * .35, p.z + z * .35, yaw, obstacles, half)) continue;
      p.escape = { x, z, yaw: s ? Math.atan2(x * gear, z * gear) : yaw, left: .54, gear };
      p.nudged++;
      break;
    }
    p.stall = 0;
  }
  return { dx, dz, yaw };
}

function drive(p, input, snow, obstacles, weather, dt, onCut) {
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  const depth = snow.height(p.x + fx * (bladeNose + .39), p.z + fz * (bladeNose + .39));
  const drag = smooth((depth - .10) / .68);
  const limit = input.throttle < 0 ? 3.25 : mix(7.6, 4.25, drag);
  const speed = p.vx * fx + p.vz * fz;
  const steer = p.steer = damp(p.steer, p.air ? 0 : input.steer, 8, dt);
  const steeringSpeed = input.directional ? clamp(speed / 3.35, .85, 1) : clamp(speed / 3.35, -1, 1);
  const yaw = p.yaw + steer * steeringTurn * steeringSpeed *
    (1 - .29 * smooth((Math.abs(speed) - 3) / 4.5)) * dt;
  const sx = Math.sin(yaw), sz = Math.cos(yaw);
  const target = input.throttle * limit;
  const opposing = Math.abs(speed) > .15 && speed * target < 0;
  const forward = p.air ? p.vx * sx + p.vz * sz : damp(p.vx * sx + p.vz * sz, target,
    opposing ? 5.7 : input.throttle ? mix(2.15, 2.65, drag) : 2.6, dt);
  const lateral = damp(p.vx * sz - p.vz * sx, 0, p.air ? 0 :
    mix(4.25, 7.5, drag), dt);
  const half = bladeHalf;
  const move = plowMotion(p, (sx * forward + sz * lateral) * dt, (sz * forward - sx * lateral) * dt,
    yaw, half, obstacles, input, dt);
  const vx = move.dx / dt, vz = move.dz / dt, nx = p.x + move.dx, nz = p.z + move.dz;
  const launch = !p.air && vz > 3.1 ? jumpRamps.findIndex(ramp =>
    p.z < ramp.z && nz >= ramp.z && Math.abs(nx - ramp.x) < ramp.half - .76) : -1;
  p.yaw = move.yaw;
  const travel = Math.hypot(move.dx, move.dz);
  p.x = nx; p.z = nz; p.vx = vx; p.vz = vz;
  p.speed = Math.hypot(vx, vz);
  p.angle = (p.angle + forward * (travel > .001 ? dt : 0) / .34) % (Math.PI * 2);
  p.pitch = damp(p.pitch, clamp((forward - speed) * .45, -.12, .12), 10, dt);
  p.roll = damp(p.roll, -steer * clamp(Math.abs(speed) * .019, 0, .13), 7, dt);
  const cut = !p.air && vx * Math.sin(p.yaw) + vz * Math.cos(p.yaw) > .04 && travel > .001 ?
    snow.clearPass(nx, nz, p.yaw, half, onCut) : 0;
  p.load = damp(p.load, cut > 0 ? clamp(cut * .8, 0, 1) : 0, 13, dt);
  if (cut > .015) weather.spray(p, cut, half);
  const ride = groundY(nx, nz) + Math.min(.20, snow.height(nx, nz) * .24);
  p.squash = damp(p.squash, 0, 12, dt);
  let landed = false;
  if (launch >= 0) {
    p.air = true;
    p.launch = launch;
    const ramp = jumpRamps[launch];
    const takeoff = Math.min(vz,5.7);
    p.vx *= takeoff / vz;
    p.vz = takeoff;
    p.lift = 1.52 + takeoff * .40 + ramp.height * .27;
    p.bed = Math.max(p.bed,groundY(ramp.x,ramp.z));
    p.bed = Math.max(p.bed, ride);
  }
  if (p.air) {
    p.lift -= 12.8 * dt;
    p.bed += p.lift * dt;
    p.pitch = damp(p.pitch, -.30 * p.lift / 4, 8, dt);
    if (p.lift <= 0 && p.bed <= ride) {
      p.air = false;
      p.bed = ride;
      p.squash = .15;
      weather.spray(p, 1, half);
      landed = true;
    }
  } else {
    p.bed = damp(p.bed, ride, 13, dt);
  }
  return { depth, landed };
}
