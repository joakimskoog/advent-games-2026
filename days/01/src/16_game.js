// Camera, controls, atmosphere and the game loop.
const step = 1 / 60;
const revealTimeScale = .75, revealSpin = .60, revealFlight = .55;
const weatherWhite = '#fff0ec';

class Snowfall {
  rng = RNG(46);
  flakes = Array.from({ length: 140 }, () => Array.from({ length: 4 }, this.rng));
  flakesMesh;
  bits = Array.from({ length: 360 }, () => ({ age: 10 }));
  debris = Array.from({ length: 96 }, () => ({ age: 10 }));
  powderMesh;
  next = 0;
  nextDebris = 0;
  credit = 0;

  constructor(scene) {
    const points = (count, size, opacity) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const mesh = new THREE.Points(geometry, new THREE.PointsMaterial({
        size, color: weatherWhite, opacity, transparent: true, depthWrite: false, sizeAttenuation: false
      }));
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    };
    this.flakesMesh = points(this.flakes.length, 1.62, .64);
    this.powderMesh = points(this.bits.length, 3.3, .90);
    this.debrisMesh = points(this.debris.length, 5.2, .96);
    this.debrisMesh.material.color.set('#ffffff');
    this.debrisMesh.material.vertexColors = true;
    this.debrisMesh.geometry.setAttribute('color',
      new THREE.BufferAttribute(new Float32Array(this.debris.length * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.debrisMesh.geometry.setDrawRange(0, 0);
  }

  spray(p, cut, half) {
    this.credit += Math.min(7, cut * 7);
    const rng = this.rng, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    while (this.credit >= 1) {
      this.credit -= 1;
      const b = this.bits[this.next++ % this.bits.length];
      const side = rng() < .5 ? 1 : -1, edge = side * (.15 + rng() * .87) * half;
      const nose = bladeNose - edge * bladeAngle + rng() * .23;
      const kick = side * (1.1 + rng() * 2.45);
      b.x = p.x + fx * nose + fz * edge;
      b.z = p.z + fz * nose - fx * edge;
      b.y = p.bed + .20 + rng() * .29;
      b.vx = fx * p.speed * .63 + fz * kick;
      b.vz = fz * p.speed * .63 - fx * kick;
      b.vy = 1.08 + rng() * 1.64;
      b.life = .29 + rng() * .24;
      b.age = 0;
    }
  }

  smash(prop, vx, vz) {
    const rng = this.rng, y = groundY(prop.x, prop.z);
    const count = Math.max(12, Math.ceil(prop.height * 5));
    for (let i = 0; i < count; i++) {
      const b = this.debris[this.nextDebris++ % this.debris.length];
      Object.assign(b, { x: prop.x + (rng() - .5) * prop.r, z: prop.z + (rng() - .5) * prop.r,
        y: y + prop.height * (.31 + .52 * rng()), color: prop.color,
        vx: vx * .39 + (rng() - .5) * 4.2, vz: vz * .39 + (rng() - .5) * 4.2,
        vy: .9 + rng() * 2.35, life: .40 + rng() * .34, age: 0 });
    }
  }

  draw(p, time, dt, snow) {
    const flakes = this.flakesMesh.geometry.attributes.position;
    for (let i = 0; i < this.flakes.length; i++) {
      const [a, b, c, d] = this.flakes[i];
      flakes.setXYZ(i, p.x + ((a + time * .018) % 1 - .5) * 42,
        11 * (1 - (b + time * (.079 + d * .057)) % 1) - .9,
        p.z + (c - .5) * 38 + Math.sin(time + d * 6.3) * .28);
    }
    flakes.needsUpdate = true;
    this.drawBits(this.bits, this.powderMesh, dt, snow);
    this.drawBits(this.debris, this.debrisMesh, dt, snow);
  }

  drawBits(bits, mesh, dt, snow) {
    const { position, color } = mesh.geometry.attributes;
    let count = 0;
    for (const b of bits) {
      if (b.age >= b.life || b.life === undefined) continue;
      const t = b.age += dt;
      const x = b.x + b.vx * t, y = b.y + b.vy * t - 3.7 * t * t, z = b.z + b.vz * t;
      if (t > .14 && y < groundY(x, z) + snow.height(x, z)) { b.age = b.life; continue; }
      if (color) color.setXYZ(count, b.color.r, b.color.g, b.color.b);
      position.setXYZ(count++, x, y, z);
    }
    position.needsUpdate = true;
    if (color) color.needsUpdate = true;
    mesh.geometry.setDrawRange(0, count);
  }

  clear() {
    for (const bit of this.bits) bit.age = 10;
    for (const bit of this.debris) bit.age = 10;
    this.credit = 0;
  }
}

class Exhaust {
  puffs = Array.from({ length: 24 }, () => ({ age: 1, life: 0 }));
  rng = RNG(715);
  cursor = 0;
  credit = 0;
  origin = new THREE.Vector3();
  geometry = new THREE.BufferGeometry();

  constructor(scene) {
    const { geometry, puffs } = this;
    geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(puffs.length * 3),3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('puff',new THREE.BufferAttribute(new Float32Array(puffs.length * 2),2).setUsage(THREE.DynamicDrawUsage));
    geometry.setDrawRange(0,0);
    const smoke = new THREE.Points(geometry,new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `attribute vec2 puff; varying vec2 fog;
        void main() { fog = puff; gl_PointSize = 4.5 + puff.x * 7.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `varying vec2 fog;
        void main() {
          float haze = 1. - smoothstep(.13,.50,length(gl_PointCoord - .5));
          vec3 tint = mix(vec3(.85,.56,.48),vec3(.68,.75,.84),smoothstep(0.,.44,fog.x));
          gl_FragColor = vec4(tint,haze * fog.y);
        }`
    }));
    smoke.frustumCulled = false;
    scene.add(smoke);
  }

  draw(dt, shell, yaw, throttle, speed) {
    const { geometry, rng } = this, { position, puff } = geometry.attributes;
    const load = .77 * Math.abs(throttle) + .23 * smooth(speed / 8);
    this.credit += dt * (1.05 + load * 13);
    if (this.credit >= 1) {
      this.credit %= 1;
      const p = this.puffs[this.cursor++ % this.puffs.length];
      const { x,y,z } = shell.localToWorld(this.origin.set(-.50,.36,-1.29));
      const drift = .56 + load * .75, gust = (rng() - .5) * .36;
      Object.assign(p,{ x,y,z, vx: -Math.sin(yaw) * drift + gust, vz: -Math.cos(yaw) * drift - gust,
        vy: .64 + rng() * .34, opacity: .24 + load * .15, life: .53 + rng() * .30, age: 0 });
    }
    let count = 0;
    for (const p of this.puffs) {
      p.age += dt;
      if (p.age >= p.life) continue;
      const t = p.age / p.life;
      position.setXYZ(count,p.x + p.vx * p.age,p.y + p.vy * p.age,p.z + p.vz * p.age);
      puff.setXY(count++,t,p.opacity * (1 - t) * (1 - t));
    }
    position.needsUpdate = puff.needsUpdate = true;
    geometry.setDrawRange(0,count);
  }

  clear() {
    for (const p of this.puffs) p.age = 1;
    this.credit = 0;
  }
}

function playbackRoute() {
  if (navigator.audioSession) {
    try {
      navigator.audioSession.type = 'playback';
      return null;
    } catch {}
  }
  if (!(/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) return null;

  // One second of silent 8-bit PCM keeps older iOS versions on the media route.
  const header = atob('UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA=');
  const output = new Audio('data:audio/wav;base64,' + btoa(header + '\x80'.repeat(8000)));
  output.loop = true;
  return output;
}

function motorSound(onRunning) {
  const Context = window.AudioContext || window.webkitAudioContext;
  let audio, route, master, gain, scrape, low, pulse, player, texture;
  function notifyRunning() {
    if (audio.state === 'running') onRunning();
  }
  function resume() {
    if (!audio || document.hidden) return;
    if (route?.paused) route.play().catch(() => {});
    if (audio.state === 'suspended' || audio.state === 'interrupted') audio.resume().catch(() => {});
  }
  return {
    supported: Boolean(Context),
    start() {
      if (!Context || document.hidden) return;
      const unlock = audio?.state !== 'running';
      if (!audio) {
        route = playbackRoute();
        audio = new Context();
        audio.addEventListener('statechange', notifyRunning);
        master = audio.createDynamicsCompressor();
        master.threshold.value = -8;
        master.ratio.value = 12;
        master.connect(audio.destination);
        gain = audio.createGain();
        gain.gain.value = 0;
        gain.connect(master);
        low = audio.createOscillator();
        low.type = 'triangle';
        pulse = audio.createOscillator();
        pulse.type = 'sine';
        const engine = audio.createGain();
        engine.gain.value = .36;
        low.connect(engine); pulse.connect(engine); engine.connect(gain);
        low.start(); pulse.start();

        texture = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
        const rng = RNG(71), samples = texture.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = rng() * 2 - 1;
        player = carolPlayer(audio, texture, master);
        const noise = audio.createBufferSource(), filter = audio.createBiquadFilter();
        noise.buffer = texture; noise.loop = true; filter.type = 'lowpass'; filter.frequency.value = 670;
        scrape = audio.createGain(); scrape.gain.value = 0;
        noise.connect(filter); filter.connect(scrape); scrape.connect(gain); noise.start();
      }
      resume();
      if (unlock) {
        const silent = audio.createBufferSource();
        silent.buffer = audio.createBuffer(1, 1, audio.sampleRate);
        silent.connect(audio.destination);
        silent.start();
      }
      notifyRunning();
    },
    visibility() {
      if (document.hidden) route?.pause();
      else resume();
    },
    music(audible, festive) { return player?.tick(audible && !document.hidden,festive); },
    get musicState() { return player?.state; },
    gull(distance) {
      if (audio?.state !== 'running' || document.hidden) return false;
      const loudness = .019 * (1 - smooth((distance - 6) / 13));
      if (loudness < .002) return false;
      for (const [delay, hz, length] of [[0,1220,.32],[.38,1060,.28]]) {
        const start = audio.currentTime + delay;
        const voice = audio.createOscillator(), level = audio.createGain();
        voice.type = 'triangle';
        voice.frequency.setValueAtTime(hz * .83, start);
        voice.frequency.exponentialRampToValueAtTime(hz, start + .09);
        voice.frequency.exponentialRampToValueAtTime(hz * .63, start + length);
        level.gain.setValueAtTime(.0001,start);
        level.gain.linearRampToValueAtTime(loudness,start + .065);
        level.gain.exponentialRampToValueAtTime(.0001,start + length);
        voice.connect(level); level.connect(master);
        voice.start(start); voice.stop(start + length);
      }
      return true;
    },
    tick(p, throttle, enabled) {
      if (!audio) return;
      const t = audio.currentTime;
      const rev = 28 + p.speed * 4 + Math.abs(throttle) * 16 - p.load * 5;
      low.frequency.setTargetAtTime(rev, t, .07);
      pulse.frequency.setTargetAtTime(rev * 1.54, t, .09);
      scrape.gain.setTargetAtTime(p.load * .38 + p.speed * .015, t, .04);
      gain.gain.setTargetAtTime(enabled && !document.hidden ? .12 : 0, t, .07);
    },
    cue(kind, pitch = 1) {
      if (audio?.state !== 'running' || document.hidden) return;
      const thump = kind === 'land', now = audio.currentTime;
      if (kind === 'smash') {
        const noise = audio.createBufferSource(), filter = audio.createBiquadFilter(), level = audio.createGain();
        noise.buffer = texture;
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1050 / pitch, now);
        filter.frequency.exponentialRampToValueAtTime(180, now + .16);
        level.gain.setValueAtTime(.001, now);
        level.gain.linearRampToValueAtTime(.27, now + .012);
        level.gain.exponentialRampToValueAtTime(.001, now + .19);
        noise.connect(filter); filter.connect(level); level.connect(master);
        noise.start(now, .32);
        noise.stop(now + .2);
        return;
      }
      const notes = thump ? [92] : kind === 'chime' ? [830, 1244] : [523, 659, 784, 1047];
      notes.forEach((hz, i) => {
        const t = now + i * .052, length = .135;
        const voice = audio.createOscillator(), volume = audio.createGain();
        voice.type = 'sine';
        voice.frequency.setValueAtTime(hz * pitch, t);
        if (thump) voice.frequency.exponentialRampToValueAtTime(hz * .39, t + length);
        volume.gain.setValueAtTime(.001, t);
        volume.gain.linearRampToValueAtTime(.068, t + .015);
        volume.gain.exponentialRampToValueAtTime(.001, t + length);
        voice.connect(volume); volume.connect(master);
        voice.start(t); voice.stop(t + length + .01);
      });
    }
  };
}

function startGame() {
  const canvas = get('yard');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 230);
  scene.background = new THREE.Color('#21294b');
  scene.fog = new THREE.Fog('#21294b', 96, 142);
  scene.add(new THREE.HemisphereLight('#afc4ff', '#594877', 1.23));
  const sun = new THREE.DirectionalLight('#b1c4ff', 1.18);
  sun.position.set(-17, 19, -13);
  scene.add(sun);
  const sea = nightSea(scene);

  const snow = new Snowfield(scene), obstacles = village(scene), model = rig(scene);
  const drawFestival = squareFestival(scene), jule = get('festival'), returnHint = get('festival-return');
  const solids = obstacles.filter(o => !o.ghost && !o.kind).concat(treeSpot);
  const breakables = obstacles.filter(o => o.kind);
  const layout = solids.concat(breakables);
  const loot = new BaubleCollection(scene, snow, layout);
  const weather = new Snowfall(scene), exhaust = new Exhaust(scene), audio = motorSound(enableStick);
  const focus = new THREE.Vector3(), aim = new THREE.Vector3(), mark = new THREE.Vector3();
  const nowPlaying = get('now-playing'), rampHint = get('ramp-hint');
  const fx = get('reward-fx'), gauges = get('gauges'), banner = get('bauble-banner');
  const slots = baubles.map(([, color]) => {
    const slot = document.createElement('i');
    slot.className = 'bauble';
    slot.style.setProperty('--bauble', color);
    get('bauble-slots').append(slot);
    return slot;
  });
  const filled = new Set(), mount = new THREE.Vector3();
  const titleCard = document.querySelector('header'), compass = get('last-bauble');
  const compassDirection = compass.querySelector('.direction');
  const compassObstacles = [titleCard, gauges, nowPlaying, rampHint, get('stick')];
  const compassDelay = 45;
  let p = truck(), previous = { ...p }, snap = true;
  let reveal = null, delivery = null, mounted = 0, festivalSince = Infinity;
  let lastBaubleWait = 0;
  let width = 0, height = 0, view = 16, last = 0, debt = 0, time = 0;
  let nextAudio = 0, nextGull = 3, gullCalls = 0, depth = 0;
  const intervals = new Float32Array(600);
  const errors = new Set();
  let frames = 0, simMs = 0, cpuRenderMs = 0, manual = false, scripted;
  const keys = new Set(), input = { throttle: 0, steer: 0 };
  const touch = { x: 0, y: 0 };
  const controls = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);

  function renderCollection() {
    gauges.querySelector('b').textContent = `${filled.size}/${slots.length}`;
    slots.forEach((slot, i) => slot.toggleAttribute('data-filled', filled.has(i) && !Number.isFinite(festivalSince) && (!delivery || i > mounted)));
  }

  function receive(token) {
    reveal = { start: time, token, from: token.mesh.position.clone(),
      above: new THREE.Vector3(p.x, p.bed + 3.05, p.z) };
    banner.querySelector('small').textContent = `Bauble ${loot.collected.size} of ${baubles.length}`;
    banner.querySelector('strong').textContent = baubles[token.id][0];
    banner.hidden = false;
    banner.animate([{ opacity: 0, scale: .82 }, { opacity: 1, scale: 1 }], 180 * revealTimeScale);
    audio.cue('reward');
  }

  function screenPoint(x, y, z) {
    mark.set(x, y, z).project(camera);
    return [(mark.x + 1) * width / 2, (1 - mark.y) * height / 2];
  }

  function drawCompass() {
    const target = lastBaubleWait >= compassDelay - 1e-6 && loot.tokens.find(t => !loot.collected.has(t.id));
    compass.hidden = !target || !!reveal;
    if (compass.hidden) return;
    const [tx, ty] = screenPoint(target.x, target.y ?? groundY(target.x, target.z) + .39, target.z);
    const visible = tx > 0 && tx < width && ty > 0 && ty < height;
    if (visible && (target.guide || target.mode)) {
      compass.hidden = true;
      return;
    }
    const radius = compass.offsetWidth / 2, inset = radius + 8;
    const cx = width / 2, cy = height / 2;
    const dx = tx - cx, dy = ty - cy;
    const scale = Math.min(1, (cx - inset) / Math.abs(dx), (cy - inset) / Math.abs(dy));
    let left = cx + dx * scale, top = cy + dy * scale;
    const gap = radius + 6;
    const avoid = compassObstacles.filter(e => getComputedStyle(e).visibility !== 'hidden')
      .map(e => e.getBoundingClientRect()).filter(box => box.width && box.height)
      .map(box => [box.left - gap, box.top - gap, box.right + gap, box.bottom + gap]);
    const clear = (x, y) => avoid.every(([l, t, r, b]) => x <= l || x >= r || y <= t || y >= b);
    if (!clear(left, top)) {
      const xs = [left, inset, width - inset, ...avoid.flatMap(([l, , r]) => [l, r])];
      const ys = [top, inset, height - inset, ...avoid.flatMap(([, t, , b]) => [t, b])];
      let nearest = Infinity, best;
      for (const x of xs) for (const y of ys) {
        if (x < inset || x > width - inset || y < inset || y > height - inset || !clear(x, y)) continue;
        const offEdge = scale < 1 && x !== inset && x !== width - inset && y !== inset && y !== height - inset;
        const distance = Math.hypot(x - left, y - top) + (offEdge ? gap : 0);
        if (distance < nearest) { nearest = distance; best = [x, y]; }
      }
      if (!best) {
        compass.hidden = true;
        return;
      }
      [left, top] = best;
    }
    compass.style.left = `${left}px`;
    compass.style.top = `${top}px`;
    const angle = tx === left && ty === top ? Math.atan2(dy, dx) : Math.atan2(ty - top, tx - left);
    compassDirection.style.transform = `rotate(${angle}rad)`;
  }

  function center(element) {
    const box = element.getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2];
  }

  function flight(index) {
    const node = document.createElement('i');
    node.className = 'bauble flying-bauble';
    node.style.setProperty('--bauble', baubles[index][1]);
    fx.append(node);
    return node;
  }

  function fly(node, from, to, u) {
    const x = mix(from[0], to[0], u), y = mix(from[1], to[1], u) - Math.sin(u * Math.PI) * 46;
    node.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${1 + .55 * Math.sin(u * Math.PI)})`;
  }

  function updateReveal() {
    if (!reveal) return;
    const { start, token, from, above } = reveal, age = (time - start) / revealTimeScale;
    const mesh = token.mesh;
    if (age < revealSpin) {
      mesh.position.lerpVectors(from, above, smooth(age / .24));
      mesh.rotation.y = .74 + age * 11;
      mesh.scale.setScalar(mix(1, 3.1, smooth(age / .24)));
      return;
    }
    mesh.visible = false;
    reveal.node ??= flight(token.id);
    fly(reveal.node, screenPoint(above.x, above.y, above.z), center(slots[token.id]), smooth((age - revealSpin) / revealFlight));
    if (age < revealSpin + revealFlight) return;
    reveal.node.remove();
    reveal = null;
    banner.hidden = true;
    filled.add(token.id);
    renderCollection();
    audio.cue('chime', 1.35);
  }

  function awaitingFestival() {
    return filled.size === slots.length && !delivery && !Number.isFinite(festivalSince);
  }

  function checkFestival() {
    if (awaitingFestival() && !p.air && plazaDistance(p.x, p.z) <= plazaRadius) {
      delivery = { start: time, node: flight(0) };
      renderCollection();
    }
    returnHint.hidden = !awaitingFestival();
    if (!delivery) return;
    const age = time - delivery.start;
    if (age >= .28) {
      delivery.node.remove();
      loot.tree.decorate(mounted++, true);
      audio.cue('chime', .78 + (mounted - 1) % 8 * .055);
      if (mounted === slots.length) {
        delivery = null;
        festivalSince = time;
        renderCollection();
        jule.hidden = false;
        jule.animate([{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.82},{opacity:0}],
          6500).onfinish = () => { jule.hidden = true; };
        audio.cue('reward');
        return;
      }
      delivery = { start: time, node: flight(mounted) };
      renderCollection();
    }
  }

  function drawDelivery() {
    if (!delivery) return;
    loot.tree.mount(mounted, mount);
    fly(delivery.node, center(slots[mounted]), screenPoint(mount.x, mount.y, mount.z),
      smooth((time - delivery.start) / .28));
  }

  const onCut = cell => loot.cut(cell);

  p.bed = groundY(p.x, p.z) + Math.min(.20, snow.height(p.x, p.z) * .24);
  previous = { ...p };
  renderCollection();

  function restartScenario() {
    p = truck();
    p.bed = groundY(p.x, p.z) + snow.base[Math.round(snow.axis(p.z)) * grid + Math.round(snow.axis(p.x))] * .24;
    previous = { ...p };
    snap = true;
    weather.clear();
    for (const prop of breakables) if (prop.smashed) prop.setSmashed(false);
    exhaust.clear();
    if (reveal) {
      reveal.token.mesh.visible = false;
      reveal = null;
      banner.hidden = true;
    }
    fx.replaceChildren();
    snow.reset();
    loot.reset();
    lastBaubleWait = 0;
    filled.clear();
    mounted = 0;
    delivery = null;
    festivalSince = Infinity;
    jule.hidden = true;
    returnHint.hidden = !awaitingFestival();
    renderCollection();
  }

  addEventListener('keydown', event => {
    if (!controls.has(event.code)) return;
    event.preventDefault();
    audio.start();
    keys.add(event.code);
  });
  addEventListener('keyup', event => keys.delete(event.code));
  addEventListener('blur', () => { keys.clear(); releaseTouch(); });
  document.addEventListener('visibilitychange', () => {
    keys.clear();
    releaseTouch();
    audio.tick(p, 0, false);
    audio.music(false);
    audio.visibility();
  });
  const hasTouch = navigator.maxTouchPoints || matchMedia('(pointer: coarse)').matches;
  const startScreen = get('start-screen'), tapPrompt = get('tap-to-start');
  const stick = get('stick');
  let awaitingTap = Boolean(hasTouch && audio.supported);
  let stickPointer, tap = true;
  const tapEvents = new AbortController();
  function enableStick() {
    if (!awaitingTap) return;
    awaitingTap = false;
    startScreen.classList.add('leaving');
    tapPrompt.disabled = true;
    tapEvents.abort();
  }
  if (hasTouch) document.body.classList.add('touch');
  if (awaitingTap) {
    startScreen.classList.add('touch-intro');
    tapPrompt.hidden = false;
    let press;
    const options = { capture: true, signal: tapEvents.signal };
    document.addEventListener('pointerdown', event => {
      if (!event.isPrimary) { press = undefined; return; }
      tap = event.pointerType === 'mouse';
      press = tap ? undefined : event;
    }, options);
    function checkTap(event) {
      if (event.pointerId === press?.pointerId &&
        Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) > 12) press = undefined;
    }
    document.addEventListener('pointermove', checkTap, options);
    document.addEventListener('pointerup', event => {
      checkTap(event);
      if (event.pointerId !== press?.pointerId) return;
      tap = event.timeStamp - press.timeStamp < 500;
      press = undefined;
    }, options);
    document.addEventListener('pointercancel', () => { press = undefined; }, options);
  }
  document.addEventListener('click', event => {
    if (awaitingTap && !tap && event.detail !== 0) return;
    tap = false;
    audio.start();
  }, true);
  document.addEventListener('touchend', () => { if (!awaitingTap || tap) audio.start(); }, true);
  function releaseTouch() {
    stickPointer = undefined;
    touch.x = touch.y = 0;
    stick.style.removeProperty('--stick-x');
    stick.style.removeProperty('--stick-y');
  }
  function moveStick(event) {
    if (event.pointerId !== stickPointer) return;
    const rect = stick.getBoundingClientRect(), radius = rect.width * .38;
    const x = event.clientX - rect.left - rect.width / 2, y = event.clientY - rect.top - rect.height / 2;
    const scale = Math.max(radius,Math.hypot(x,y));
    touch.x = x / scale;
    touch.y = y / scale;
    stick.style.setProperty('--stick-x',`${x / scale * radius}px`);
    stick.style.setProperty('--stick-y',`${y / scale * radius}px`);
  }
  stick.addEventListener('touchstart', () => { if (!awaitingTap) audio.start(); }, { passive: true });
  stick.addEventListener('pointerdown',event => {
    if (awaitingTap || stickPointer !== undefined) return;
    stickPointer = event.pointerId;
    stick.setPointerCapture(stickPointer);
    moveStick(event);
  });
  stick.addEventListener('pointermove',moveStick);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    stick.addEventListener(type,event => {
      if (event.pointerId !== stickPointer) return;
      if (type === 'pointerup') audio.start();
      releaseTouch();
    });
  }

  function readInput() {
    input.throttle = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    input.steer = Number(keys.has('KeyA') || keys.has('ArrowLeft')) - Number(keys.has('KeyD') || keys.has('ArrowRight'));
    input.directional = false;
    const power = Math.hypot(touch.x, touch.y);
    const deadzone = .12;
    if (keys.size || power <= deadzone) return;
    const towardCamera = touch.y / isoEye.y;
    const heading = Math.atan2(touch.x * isoEye.z + towardCamera * isoEye.x,
      -touch.x * isoEye.x + towardCamera * isoEye.z);
    const delta = turn(p.yaw, heading);
    input.directional = true;
    input.steer = clamp(delta * 2.4, -1, 1);
    input.throttle = (power - deadzone) / (1 - deadzone) * mix(.28, 1, Math.max(0, Math.cos(delta)));
  }

  function cameraFollow(x, z, dt) {
    if (width !== canvas.clientWidth || height !== canvas.clientHeight) {
      width = canvas.clientWidth; height = canvas.clientHeight;
      if (width && height) {
        const scale = Math.min(.67, 510 / width, 320 / height);
        renderer.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), false);
      }
    }
    const square = 1 - smooth((plazaDistance(x, z) - 8) / 9);
    const span = Math.max(15.5 + square * 6.5, (13.5 + square * 8) * height / width);
    if (view !== span || camera.right !== span * width / height / 2) {
      view = span;
      camera.top = view / 2; camera.bottom = -camera.top;
      camera.right = view * width / height / 2; camera.left = -camera.right;
      camera.updateProjectionMatrix();
    }
    aim.set(mix(x + p.vx * .30, treeSpot.x, square * .22),
      groundY(x, z) + 1.14 + square * 3.38, mix(z + p.vz * .30, treeSpot.z, square * .22));
    focus.lerp(aim, snap ? 1 : 1 - Math.exp(-5 * dt));
    snap = false;
    camera.position.copy(focus).addScaledVector(isoEye, 90);
    camera.lookAt(focus);
  }

  function advance(dt) {
    const began = PLOW_DEV ? performance.now() : 0;
    time += dt;
    if (!delivery) debt += dt;
    if (debt < step) readInput();
    while (debt >= step) {
      readInput();
      if (PLOW_DEV) {
        window.__dev.bot?.tick();
        if (scripted) Object.assign(input, scripted);
      }
      previous.x = p.x; previous.z = p.z; previous.yaw = p.yaw;
      previous.bed = p.bed; previous.angle = p.angle;
      const move = drive(p, input, snow, solids, weather, step, onCut);
      if (p.speed > .25 && !titleCard.classList.contains('dismissed')) titleCard.classList.add('dismissed');
      if (filled.size === slots.length - 1 && !reveal) lastBaubleWait = Math.min(compassDelay, lastBaubleWait + step);
      else lastBaubleWait = 0;
      let biggestImpact = 0;
      if (p.speed > .25) contactAt(p.x, p.z, p.yaw, breakables, bladeHalf, prop => {
        if (p.bed > groundY(prop.x, prop.z) + prop.height) return;
        prop.setSmashed(true);
        weather.smash(prop, p.vx, p.vz);
        biggestImpact = Math.max(biggestImpact, prop.height);
      });
      if (biggestImpact) audio.cue('smash', clamp(biggestImpact, 1, 3));
      depth = move.depth;
      if (move.landed) audio.cue('land');
      if (!reveal) loot.tick(p, step, receive);
      debt -= step;
    }
    if (delivery && PLOW_DEV) window.__dev.bot?.tick();
    checkFestival();
    if (PLOW_DEV) simMs = performance.now() - began;
  }

  function paint(dt, draw = true) {
    const alpha = debt / step, x = mix(previous.x, p.x, alpha), z = mix(previous.z, p.z, alpha);
    const y = mix(previous.bed, p.bed, alpha), yaw = mix(previous.yaw, p.yaw, alpha);
    model.root.position.set(x, y, z);
    model.root.rotation.y = yaw;
    model.shell.rotation.set(p.pitch, 0, p.roll);
    model.shell.position.y = -p.squash;
    model.blade.rotation.x = p.load * .038 * Math.sin(time * 53);
    for (const { pivot, wheel, front } of model.wheels) {
      if (front) pivot.rotation.y = p.steer * .42;
      wheel.rotation.x = previous.angle + turn(previous.angle, p.angle) * alpha;
    }
    model.shadow.position.set(x, (p.air ? groundY(x, z) + snow.height(x, z) : y) + .029, z);
    model.shadow.rotation.set(-Math.PI / 2, yaw, 0, 'YXZ');
    snow.update();
    cameraFollow(x, z, dt);
    camera.updateMatrixWorld();
    drawDelivery();
    loot.drawGlints(time);
    const target = !reveal && !p.air && loot.tokens.find(t => t.guide && t.guide.visible &&
      Math.hypot(x - t.x, z - t.z) < 10);
    const [left = 0, top = 0] = target ? screenPoint(target.x, target.y + .72, target.z) : [];
    rampHint.hidden = !(left > 60 && left < width - 60 && top > 38 && top < height);
    if (!rampHint.hidden) {
      rampHint.style.left = `${left}px`;
      rampHint.style.top = `${top}px`;
    }
    updateReveal();
    weather.draw(focus, time, dt, snow);
    exhaust.draw(dt,model.shell,yaw,input.throttle,p.speed);
    snow.light(p);
    sea.draw(time);
    const festive = Number.isFinite(festivalSince);
    loot.tree.festival(festive);
    drawFestival(festive ? time - festivalSince : 0,festive);
    const began = PLOW_DEV ? performance.now() : 0;
    if (draw) {
      renderer.render(scene, camera);
      if (PLOW_DEV) cpuRenderMs = performance.now() - began;
    }
    if (time >= nextAudio) {
      nextAudio = time + .05;
      audio.tick(p, input.throttle, !document.hidden);
      const title = audio.music(!document.hidden,festive);
      nowPlaying.hidden = !title;
      if (title && nowPlaying.textContent !== title) nowPlaying.textContent = title;
      if (!document.hidden && time >= nextGull && audio.gull(sea.gullDistance(p.x,p.z))) {
        nextGull = time + 17 + 4 * Math.sin(time);
        gullCalls++;
      }
    }
    drawCompass();
  }

  function recordError(error) {
    const message = String(error?.stack || error);
    if (!errors.has(message)) { errors.add(message); console.error(error); }
    return message;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (manual) return;
    if (last && PLOW_DEV) intervals[frames++ % intervals.length] = now - last;
    const dt = last ? clamp((now - last) / 1000, 0, .10) : 0;
    last = now;
    try {
      advance(dt);
      paint(dt);
    } catch (error) { recordError(error); }
  }

  window.__dev = {
    bot: null,
    get errors() { return [...errors]; },
    stats() {
      const perf = this.perf;
      return {
        state: 'ready', levelNo: 1, simTime: time,
        goal: reveal && this.bot?.goal ? 'bauble-reveal' : this.bot?.goal ?? null, complete: this.bot?.complete ?? false,
        errors: [...errors], truck: this.state, baubles: filled.size, mounted, festival: this.festival.active,
        perf: { ...perf, cpuRenderMs, simMs, drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures }
      };
    },
    fast(n, { draw = true } = {}) {
      if (!Number.isSafeInteger(n) || n < 0 || n > 3600) throw new RangeError('Expected 0–3600 ticks');
      manual = true;
      try {
        for (let i = 0; i < n; i++) {
          advance(step);
          if (draw) updateReveal();
          else paint(step, false);
        }
        if (draw || n === 0) paint(draw ? step : 0, draw);
        return null;
      } catch (error) { return recordError(error); }
    },
    draw() { renderer.render(scene, camera); },
    resume() { manual = false; last = 0; },
    async go(levelNo, { policy = {} } = {}) {
      if (levelNo !== 1) throw new RangeError("It's Snow Problem has one island");
      manual = true;
      debt = 0;
      restartScenario();
      this.bot.start(policy);
      this.fast(0);
      return this.stats();
    },
    script(intent) {
      scripted = intent && { throttle: clamp(intent.throttle ?? 0, -1, 1),
        steer: clamp(intent.steer ?? 0, -1, 1) };
    },
    stage(pose, { collected } = {}) {
      const next = { ...truck(), ...(pose.x === undefined ? { x: p.x, z: p.z, yaw: p.yaw } : pose) };
      if (blocked(next.x, next.z, next.yaw, layout, bladeHalf)) throw new Error('Blocked test fixture');
      if (collected !== undefined) {
        loot.reset();
        lastBaubleWait = 0;
        filled.clear();
        reveal = delivery = null;
        mounted = 0;
        festivalSince = Infinity;
        banner.hidden = jule.hidden = true;
        fx.replaceChildren();
        for (const id of collected) if (loot.tokens[id]) {
          loot.collected.add(id);
          filled.add(id);
        }
        renderCollection();
      }
      p = next;
      p.bed = groundY(p.x, p.z) + Math.min(.20, snow.height(p.x, p.z) * .24);
      previous = { ...p };
      snap = true;
    },
    loseContext() {
      const ext = renderer.getContext().getExtension('WEBGL_lose_context');
      if (!ext) throw new Error('WEBGL_lose_context is unavailable');
      return new Promise(resolve => {
        canvas.addEventListener('webglcontextrestored', resolve, { once: true });
        canvas.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 500), { once: true });
        ext.loseContext();
      });
    },
    get state() {
      return { ...p, depth, removed: snow.removed,
        direction: camera.getWorldDirection(new THREE.Vector3()).toArray(),
        camera: camera.isOrthographicCamera, spray: weather.powderMesh.geometry.drawRange.count,
        exhaust: exhaust.geometry.drawRange.count };
    },
    height: (x, z) => snow.height(x, z),
    surface(x, z) {
      const col = Math.round(snow.axis(x)), row = Math.round(snow.axis(z));
      return snow.position.getY(row * grid + col) - groundY(snow.world(col), snow.world(row));
    },
    blocked: (x, z, yaw) => blocked(x, z, yaw, layout, bladeHalf),
    get breakables() { return breakables.map(({ x, z, kind, height, smashed }) => ({ x, z, kind, height, smashed })); },
    treeSpot,
    shoreEdge,
    yardSize,
    jumpRamps,
    get coastLife() { return { ...sea.snapshot(), gullCalls }; },
    get festival() { return { active: Number.isFinite(festivalSince), pending: awaitingFestival(),
      delivering: !!delivery, mounted, card: !jule.hidden, treeLit: loot.tree.lit }; },
    get music() { return audio.musicState; },
    get arcade() {
      return { collected: [...loot.collected], baubles: filled.size, revealing: !!reveal,
        active: Array.from(loot.active, t => ({ id: t.id, y: t.mesh.position.y })),
        tokens: loot.tokens.map(({ id, x, y, z, ramp }) => ({ id, x, y, z, ramp })) };
    },
    get perf() {
      const samples = Array.from(intervals.slice(0, Math.min(frames, intervals.length))).sort((a, b) => a - b);
      return { frames: samples.length, fps: samples.length ? 1000 * samples.length / samples.reduce((a, b) => a + b, 0) : 0,
        p95: samples[Math.max(0, Math.ceil(samples.length * .95) - 1)] ?? 0 };
    },
    resetPerf() { frames = 0; }
  };
  window.__snowplow = window.__dev;
  const at = new URLSearchParams(location.search).get('at');
  if (at === '23' || at === '24') {
    const pose = at === '23' ? { x: -25, z: -25, yaw: 0 }
      : { x: startX, z: startZ, yaw: Math.atan2(treeSpot.x - startX, treeSpot.z - startZ) };
    window.__dev.stage(pose, { collected: loot.tokens.filter(t => at === '24' || t.id !== 4).map(t => t.id) });
    titleCard.hidden = !awaitingTap;
  }
  // __dev end
  requestAnimationFrame(frame);
}

try {
  startGame();
} catch (error) {
  console.error(error);
  get('fatal').textContent = 'Snowplow needs a browser with WebGL 2 enabled.';
}
