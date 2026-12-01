// Snow depth and the live surface mesh.
const yardSize = 35.1;
const snowStep = .30;
const grid = Math.round(yardSize * 2 / snowStep) + 1;
const cells = grid * grid;
const snowMax = 1.85;
const bladeHalf = 1.21;
const bladeNose = 1.33;
const treeSpot = { x: .6, z: -1.9, r: .59 };
const plazaRadius = 6.85;
const plazaDistance = (x, z) => Math.hypot(x - treeSpot.x, z - treeSpot.z);
const jumpRamps = [
  { x: 10.5, z: 12.4, half: 3.20, run: 4.8, drop: 1.25, height: 2.13 },
  { x: -22, z: -9, half: 3.55, run: 5.4, drop: 1.45, height: 2.48 },
  { x: 19, z: -19, half: 2.70, run: 4.2, drop: 1.12, height: 1.68 },
  { x: -19, z: 22, half: 4.35, run: 6.1, drop: 1.50, height: 2.21 }
];
const onRunway = (x, z, extra, before, after) => jumpRamps.some(ramp =>
  Math.abs(x - ramp.x) < ramp.half + extra && z > ramp.z - ramp.run - before && z < ramp.z + after);
function rampRise(x, z) {
  for (const ramp of jumpRamps) {
    const d = z - ramp.z, side = Math.abs(x - ramp.x);
    if (d < -ramp.run || d >= ramp.drop || side >= ramp.half) continue;
    const up = d <= 0 ? Math.pow(1 + d / ramp.run, 1.6) : 1 - smooth(d / ramp.drop);
    return up * ramp.height * (1 - smooth((side - ramp.half + .7) / .7));
  }
  return 0;
}
const seaLevel = -.48;
const shoreEdge = t => yardSize - 2.45 + .39 * Math.sin(t * .31) + .21 * Math.cos(t * .59) -
  1.35 * smooth((Math.abs(t) - 25) / 8);
const inland = (x, z) => Math.min(shoreEdge(z) - Math.abs(x), shoreEdge(x) - Math.abs(z));
const beachDrop = (x, z) => 1.78 * smooth((.65 - inland(x, z)) / 2.14);
const groundY = (x, z) => .13 * Math.sin(x * .17) * Math.cos(z * .22) +
  .08 * Math.sin((z - x) * .33) - beachDrop(x, z) + rampRise(x, z);
const startX = 5.8, startZ = 6.8, startYaw = -Math.PI * .70;
const bladeAngle = .29;
const edgeHeight = .20;
const starterX = Math.sin(startYaw), starterZ = Math.cos(startYaw);

class Snowfield {
  depths = new Float32Array(cells);
  base = new Float32Array(cells);
  grain = new Float32Array(cells);
  position = new THREE.BufferAttribute(new Float32Array(cells * 3), 3).setUsage(THREE.DynamicDrawUsage);
  color = new THREE.BufferAttribute(new Float32Array(cells * 3), 3).setUsage(THREE.DynamicDrawUsage);
  normal = new THREE.BufferAttribute(new Float32Array(cells * 3), 3).setUsage(THREE.DynamicDrawUsage);
  cover = new THREE.BufferAttribute(new Float32Array(cells), 1).setUsage(THREE.DynamicDrawUsage);
  ice = new THREE.Color('#a9b8d9');
  dirt = new THREE.Color('#675b78');
  drift = new THREE.Color('#d1d9f3');
  tint = new THREE.Color();
  bounds = [0, grid - 1, 0, grid - 1];
  removed = 0;

  constructor(scene) {
    const rng = RNG(107);
    for (let row = 0; row < grid; row++) for (let col = 0; col < grid; col++) {
      const i = row * grid + col, x = this.world(col), z = this.world(row);
      this.grain[i] = rng();
      const hills = .5 + .23 * Math.sin(x * .24 + z * .26) + .16 * Math.sin(z * .60 - x * .17);
      const road = 1 - smooth((Math.abs(x - z * .51 - 2.5) - 1.45) / 2.4);
      const apron = 1 - smooth((Math.hypot(x - 8.5, z - 9.3) - 2.5) / 3.5);
      const patch = smooth((Math.sin((x * .61 + z * .42) * .58) - .05) * 1.25);
      this.base[i] = Math.max(.09, (.28 + hills * .63 + patch * .16) * (1 - .78 * Math.max(road, apron)));
      this.base[i] = mix(this.base[i], .12 + patch * .10,
        1 - smooth((plazaDistance(x, z) - plazaRadius + .3) / .65));
      this.base[i] *= smooth((inland(x, z) + .90) / 1.85);
      this.position.setXYZ(i, x, 0, z);
    }
    const material = new THREE.MeshLambertMaterial({ vertexColors: true }), chunk = 30;
    this.light = lightSnow(material);
    for (let r = 0; r < grid - 1; r += chunk) for (let c = 0; c < grid - 1; c += chunk) {
      const south = Math.min(r + chunk, grid - 1), east = Math.min(c + chunk, grid - 1);
      const indices = [];
      for (let row = r; row < south; row++) for (let col = c; col < east; col++) {
        const i = row * grid + col;
        indices.push(i, i + grid, i + 1, i + 1, i + grid, i + grid + 1);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setIndex(indices);
      geometry.setAttribute('position', this.position);
      geometry.setAttribute('normal', this.normal);
      geometry.setAttribute('color', this.color);
      geometry.setAttribute('cover', this.cover);
      geometry.boundingBox = new THREE.Box3(new THREE.Vector3(this.world(c), -2.1, this.world(r)),
        new THREE.Vector3(this.world(east), snowMax + 1.55, this.world(south)));
      geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
      scene.add(new THREE.Mesh(geometry, material));
    }
    this.reset();
  }

  world(i) { return i * snowStep - yardSize; }
  axis(v) { return clamp((v + yardSize) / snowStep, 0, grid - 1.00001); }

  height(x, z) {
    let a = this.axis(x), b = this.axis(z);
    const col = Math.floor(a), row = Math.floor(b), i = row * grid + col;
    a -= col; b -= row;
    return mix(mix(this.depths[i], this.depths[i + 1], a), mix(this.depths[i + grid], this.depths[i + grid + 1], a), b);
  }

  mark(col, row) {
    const b = this.bounds;
    b[0] = Math.min(col, b[0]); b[1] = Math.max(col, b[1]);
    b[2] = Math.min(row, b[2]); b[3] = Math.max(row, b[3]);
  }

  reset() {
    this.depths.set(this.base);
    this.removed = 0;
    this.bounds = [0, grid - 1, 0, grid - 1];
  }

  clearPass(x, z, yaw, half, onCut) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx;
    const cx = x + fx * bladeNose, cz = z + fz * bladeNose;
    const reach = half + .44;
    const startCol = Math.floor(this.axis(cx - reach)), endCol = Math.ceil(this.axis(cx + reach));
    const startRow = Math.floor(this.axis(cz - reach)), endRow = Math.ceil(this.axis(cz + reach));
    let removed = 0;
    for (let row = startRow; row <= endRow; row++) for (let col = startCol; col <= endCol; col++) {
      const dx = this.world(col) - cx, dz = this.world(row) - cz;
      const across = dx * rx + dz * rz, along = dx * fx + dz * fz;
      const edge = Math.abs(across);
      if (edge > half || Math.abs(along + across * bladeAngle) > .34) continue;
      const i = row * grid + col;
      if (this.depths[i] <= 0) continue;
      removed += this.depths[i];
      this.depths[i] = 0;
      onCut(i);
      this.mark(col, row);
    }
    this.removed += removed;
    return removed;
  }

  update() {
    const b = this.bounds;
    if (b[0] > b[1]) return;
    b[0] = Math.max(0, b[0] - 1); b[1] = Math.min(grid - 1, b[1] + 1);
    b[2] = Math.max(0, b[2] - 1); b[3] = Math.min(grid - 1, b[3] + 1);
    for (let r = b[2]; r <= b[3]; r++) {
      for (let c = b[0]; c <= b[1]; c++) {
        const i = r * grid + c, x = this.world(c), z = this.world(r), h = this.depths[i];
        const edge = h > 0 && (c > 0 && this.depths[i - 1] <= 0 ||
          c < grid - 1 && this.depths[i + 1] <= 0 ||
          r > 0 && this.depths[i - grid] <= 0 || r < grid - 1 && this.depths[i + grid] <= 0);
        this.position.setY(i, groundY(x, z) + (edge ? edgeHeight : h));
        const bare = smooth((h - .014) / .105);
        const snow = smooth((h - .19) / .55);
        this.tint.copy(this.dirt).lerp(this.ice, bare).lerp(this.drift, edge ? .65 : snow)
          .multiplyScalar(.90 + this.grain[i] * .14);
        this.color.setXYZ(i, this.tint.r, this.tint.g, this.tint.b);
        this.cover.setX(i, h);
      }
      const start = (r * grid + b[0]) * 3, count = (b[1] - b[0] + 1) * 3;
      this.position.addUpdateRange(start, count);
      this.color.addUpdateRange(start, count);
      this.cover.addUpdateRange(r * grid + b[0], b[1] - b[0] + 1);
    }
    const left = Math.max(0, b[0] - 1), right = Math.min(grid - 1, b[1] + 1);
    for (let r = Math.max(0, b[2] - 1); r <= Math.min(grid - 1, b[3] + 1); r++) {
      for (let c = left; c <= right; c++) {
        const i = r * grid + c;
        const dx = this.position.getY(r * grid + Math.min(grid - 1, c + 1)) - this.position.getY(r * grid + Math.max(0, c - 1));
        const dz = this.position.getY(Math.min(grid - 1, r + 1) * grid + c) - this.position.getY(Math.max(0, r - 1) * grid + c);
        const n = Math.hypot(dx, dz, 2 * snowStep);
        this.normal.setXYZ(i, -dx / n, 2 * snowStep / n, -dz / n);
      }
      this.normal.addUpdateRange((r * grid + left) * 3, (right - left + 1) * 3);
    }
    this.position.needsUpdate = this.normal.needsUpdate = this.color.needsUpdate = this.cover.needsUpdate = true;
    b[0] = b[2] = grid;
    b[1] = b[3] = -1;
  }

}
