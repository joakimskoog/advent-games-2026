function fishingBoat(scene, color, type = 'fishing') {
  const boat = new THREE.Group(), fittings = new THREE.Group(), block = hikeBlock;
  const hullPaint = facadePaint(color, .38), wood = yardPaint('#967253');
  const trim = facadePaint('#e0d5ba', .38), roof = yardPaint('#3f4959');
  const amber = new THREE.MeshBasicMaterial({ color: '#ffc579' });
  const plan = [[0,2.15],[-1.02,.68],[-.94,-1.55],[.94,-1.55],[1.02,.68]];
  const sides = [], deck = [];
  for (let i = 0; i < plan.length; i++) {
    const [x,z] = plan[i], [nx,nz] = plan[(i + 1) % plan.length];
    sides.push(x,.50,z, nx*.68,-.24,nz*.84, x*.68,-.24,z*.84,
      x,.50,z, nx,.50,nz, nx*.68,-.24,nz*.84);
    deck.push(0,.49,0, nx,.49,nz, x,.49,z);
    const span = Math.hypot(nx - x,nz - z);
    hikePart(fittings,block,trim,(x + nx)/2,.51,(z + nz)/2,.10,.13,span,0,Math.atan2(nx - x,nz - z));
  }
  for (const [vertices,paint] of [[sides,hullPaint],[deck,wood]]) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.computeVertexNormals();
    boat.add(new THREE.Mesh(geo,paint));
  }
  if (type === 'rowboat') {
    for (const z of [-.85,.36]) hikePart(fittings,block,trim,0,.57,z,1.52,.13,.23);
    boat.scale.set(.65,.63,.68);
  } else {
    hikePart(fittings,block,trim,0,.92,.10,1.29,.82,1.27);
    hikePart(fittings,block,roof,0,1.38,.10,1.46,.17,1.47);
    hikePart(fittings,block,amber,0,1.05,.76,.92,.30,.045);
    hikePart(fittings,block,roof,0,1.05,.791,.075,.33,.044);
    for (const side of [-1,1]) hikePart(fittings,block,amber,side*.663,1.05,.10,.049,.29,.79);
    hikePart(fittings,block,wood,0,1.35,-.95,.08,1.72,.08);
    hikePart(fittings,block,wood,0,1.96,-.95,1.03,.065,.065);
    hikePart(fittings,block,amber,0,2.23,-.95,.12,.13,.12);
    hikePart(fittings,block,hullPaint,0,.61,-1.00,.81,.27,.65);
  }
  if (type === 'ferry') {
    boat.scale.set(1.36,1.24,1.61);
    hikePart(fittings,block,roof,0,1.45,-.58,.34,.86,.32);
    for (const side of [-1,1]) for (const z of [-1.15,-.81,.91])
      hikePart(fittings,block,amber,side*.72,.77,z,.08,.24,.24);
  }
  hikeInstanceTerrain(boat,fittings);
  scene.add(boat);
  return boat;
}

function seaGulls(scene, count) {
  const white = facadePaint('#d9e0e3', .47), tip = yardPaint('#46566b');
  return Array.from({ length: count }, () => {
    const bird = new THREE.Group();
    const wings = [-1,1].map(side => {
      const wing = new THREE.Group();
      hikePart(wing,hikeBlock,white,side*.25,0,.02,.56,.060,.24,0,-side*.13);
      hikePart(wing,hikeBlock,tip,side*.60,-.02,-.067,.29,.047,.14,0,side*.36,side*.07);
      bird.add(wing);
      return wing;
    });
    hikePart(bird,hikeStone,white,0,0,0,.135,.103,.33);
    scene.add(bird);
    return { bird, wings };
  });
}

function nightSea(scene) {
  const clock = { value: 0 };
  const routes = [
    [38,4,2.5,5,'#963f36','fishing'], [42,24,3.6,5,'#305f63','fishing'],
    [-38,-7,2.1,10,'#a44d30','fishing'], [7,39,11,2.6,'#3c5978','ferry'],
    [-7,-38,10,3,'#785f4b','fishing'], [36,14,1.2,1.8,'#936a46','rowboat']
  ];
  const boats = routes.map(([, , , , color, type]) => fishingBoat(scene,color,type));
  const flocks = [[38,5],[9,39],[-38,3],[11,-38]];
  const gulls = seaGulls(scene,flocks.length * 3 + 3);
  const lamps = boats.slice(0,-1).map(() => new THREE.Vector2());
  const nearest = new THREE.Vector3();
  const paint = new THREE.MeshBasicMaterial({ color: '#192e50' });
  paint.onBeforeCompile = shader => {
    shader.uniforms.swell = clock;
    shader.uniforms.boatLamps = { value: lamps };
    shader.vertexShader = `varying vec2 vSea;
      ${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      vSea = position.xz;`);
    shader.fragmentShader = `varying vec2 vSea;
      uniform float swell;
      uniform vec2 boatLamps[${lamps.length}];
      ${shader.fragmentShader}`.replace('#include <opaque_fragment>', `
      float t = swell;
      float shallow = ${yardSize} - 2.45;
      vec2 s = abs(vSea);
      float a = shallow + .39 * sin(vSea.y * .31) + .21 * cos(vSea.y * .59) - 1.35 * smoothstep(25.,33.,s.y);
      float b = shallow + .39 * sin(vSea.x * .31) + .21 * cos(vSea.x * .59) - 1.35 * smoothstep(25.,33.,s.x);
      float coast = max(s.x - a, s.y - b);
      float wash = sin(coast * 4.9 - t * 2. + .24 * sin(vSea.x * 1.8 + vSea.y * 1.45));
      float wave = sin(vSea.y * 2.4 + vSea.x * .33 + .52 * sin(vSea.x * .48) + t * 1.35);
      float ripple = sin(dot(vSea,vec2(1.35, 5.06)) - t * 1.73);
      float path = dot(vSea,vec2(.6,-.4));
      float arc = (dot(vSea,vec2(.4,.6)) + 4.3 * sin(path * .15 + t * .16) + 1.1 * sin(path * .49 - t * .28));
      float curtain = sin(arc * .54 + wave * .19);
      float teal = pow(max(0., curtain), 7.);
      float pink = pow(max(0., sin(arc * .54 - .87 + ripple * .09)), 15.);
      float rays = (.74 + .21 * sin(path * 3.1 + t * .26)) * (.50 + .50 * pow(.5 + .5 * wave, 3.));
      float foam = smoothstep(.78,.99,wash) * (1. - smoothstep(.65,2.7,abs(coast + .25)));
      float lantern = 0.;
      for (int i = 0; i < ${lamps.length}; i++) {
        vec2 delta = vSea - boatLamps[i];
        if (dot(delta,delta) > 45.) continue;
        vec2 streak = vec2((delta.x - delta.y) * 1.35 + wave * .23,(delta.x + delta.y - .85) * .48);
        lantern += exp(-dot(streak,streak)) * (.40 + .60 * pow(.5 + .5 * ripple,3.));
      }
      outgoingLight = vec3(.013,.03,.071) + vec3(.012,.030,.052) * (.5 + .5 * wave) +
        rays * (teal * vec3(.022,.255,.184) + pink * vec3(.31,.066,.17)) +
        foam * vec3(.19,.27,.37) + lantern * vec3(.61,.32,.096);
      #include <opaque_fragment>`);
  };
  const surface = new THREE.PlaneGeometry(450, 450).rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(surface, paint);
  sea.position.y = seaLevel;
  scene.add(sea);
  const ice = yardPaint('#6495af');
  const floes = [[40.8, 22.3,1.85], [45.8,11.6,1.1], [-39.3,-22.4,1.5], [-23.4,39.3,1.4], [12,44.3,2.0]]
    .map(([x,z,s], i) => ({ x,z, mesh: hikePart(scene, hikeStone, ice, x, seaLevel + .06, z, s, .17, s * .69, 0, i) }));
  const coat = facadePaint('#787886',.48), muzzle = facadePaint('#beb7ae',.40);
  const seals = [0,2,4].map(i => {
    const rest = new THREE.Group();
    hikePart(rest,hikeStone,coat,0,0,0,.72,.29,1.07);
    hikePart(rest,hikeStone,muzzle,0,.18,.37,.35,.31,.39);
    hikePart(rest,hikeStone,coat,.17,-.01,-.49,.32,.11,.42,0,-.45);
    scene.add(rest);
    return { rest, floe: floes[i].mesh };
  });
  const light = new THREE.MeshBasicMaterial({ color: '#ffda8c' });
  const red = facadePaint('#ae4d46',.53), white = facadePaint('#e2dfd6',.52), iron = yardPaint('#32394f');
  const tower = new THREE.Group();
  tower.position.set(43,.50,-16);
  const drum = new THREE.CylinderGeometry(.72,.87,1,10);
  for (let i = 0; i < 5; i++) hikePart(tower,drum,i % 2 ? red : white,0,.53 + i * .93,0,1,.96,1);
  hikePart(tower,drum,iron,0,4.84,0,1.28,.37,1.28);
  hikePart(tower,drum,light,0,5.22,0,.89,.55,.89);
  hikePart(tower,hikeCone,red,0,5.78,0,1.15,.58,1.15);
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 5.22;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.04,2.30,20,12).rotateX(Math.PI / 2).translate(0,0,10),
    new THREE.MeshBasicMaterial({color:'#ffdba1',transparent:true,opacity:.13,depthWrite:false,blending:THREE.AdditiveBlending}));
  beamPivot.add(beam); tower.add(beamPivot); scene.add(tower);
  const buoys = [[36,-10],[34.8,18],[-38,19],[17,36],[-10,-37]].map(([x,z]) => {
    const buoy = new THREE.Group();
    hikePart(buoy,hikeStone,red,0,.24,0,.46,.55,.46);
    hikePart(buoy,hikeBlock,iron,0,.56,0,.10,.44,.10);
    const bulb = hikePart(buoy,hikeStone,light,0,.82,0,.16,.19,.16);
    scene.add(buoy);
    return { buoy, bulb, x,z };
  });
  const splashSites = [[37.7,10],[37,-20],[16,37],[-38,-7],[-10,-37]];
  const ripples = splashSites.map(([x,z]) => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(.76,1,18).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({color:'#c2e2ed',transparent:true,depthWrite:false}));
    mesh.position.set(x,seaLevel + .025,z);
    scene.add(mesh);
    return mesh;
  });
  function draw(time) {
    clock.value = time;
    floes.forEach(({ x, z, mesh }, i) => {
      mesh.position.x = x + Math.sin(time * .19 + i) * .9;
      mesh.position.z = z + Math.cos(time * .16 + i) * .38;
      mesh.position.y = seaLevel + .06 + Math.cos(time * 1.1 + i) * .065;
      mesh.rotation.y = i + Math.sin(time * .13 + i) * .16;
    });
    boats.forEach((boat,i) => {
      const [cx,cz,rx,rz] = routes[i], phase = time * .13 + i * 1.93;
      const x = cx + Math.sin(phase) * rx, z = cz + Math.cos(phase) * rz;
      boat.position.set(x, seaLevel - .07 + Math.sin(time * 1.35 + x * .31 + z * 2.4) * .16, z);
      boat.rotation.set(Math.cos(time * 1.15 + i) * .033,Math.atan2(Math.cos(phase) * rx,-Math.sin(phase) * rz),Math.sin(time * .94 + i) * .075,'YXZ');
      lamps[i]?.set(x,z);
    });
    gulls.forEach(({ bird, wings },i) => {
      if (i >= flocks.length * 3) {
        const perch = i - flocks.length * 3, floe = floes[perch].mesh;
        bird.position.set(floe.position.x + .45,floe.position.y + .18,floe.position.z + .25);
        bird.rotation.y = perch + Math.sin(time * 1.9 + perch) * .28;
        wings[0].rotation.y = -.95; wings[1].rotation.y = .95;
        return;
      }
      const [cx,cz] = flocks[Math.floor(i / 3)];
      const phase = time * (.36 + i * .02) + i * 1.64;
      const dive = smooth((Math.sin(time * .38 + i * 2.3) - .91) / .09);
      bird.position.set(cx + Math.cos(phase) * (2.6 + i % 3 * .62),
        3.1 + i % 3 * .38 + Math.sin(phase * 1.7) * .47 - 2.55 * dive,cz + Math.sin(phase) * (4.2 + i % 3 * .59));
      bird.rotation.set(0, Math.atan2(-Math.sin(phase) * 3., Math.cos(phase) * 4.8), .20, 'YXZ');
      const flap = Math.sin(time * 8.6 + i) * .43 * smooth(Math.sin(phase * 2.) + .27);
      wings[0].rotation.z = -.17 - flap;
      wings[1].rotation.z = .17 + flap;
    });
    for (const { rest, floe } of seals) {
      rest.position.set(floe.position.x - .23,floe.position.y + .20,floe.position.z - .12);
      rest.rotation.y = floe.rotation.y + Math.sin(time * .39) * .13;
    }
    beamPivot.rotation.y = time * .47;
    buoys.forEach(({ buoy,bulb,x,z },i) => {
      buoy.position.set(x,seaLevel + Math.sin(time * 2 + i) * .09,z);
      buoy.rotation.z = Math.cos(time * 1.3 + i) * .17;
      bulb.visible = (time + i * .79) % 3 < .68;
    });
    ripples.forEach((mesh,i) => {
      const age = (time + i * 2.69) % 10.8;
      mesh.visible = age < .92;
      mesh.scale.setScalar(.12 + age * 1.15);
      mesh.material.opacity = Math.max(0,.65 * (1 - age / .92));
    });
  }
  return {
    draw,
    gullDistance(x,z) {
      return Math.min(...gulls.map(({ bird }) => nearest.set(x,bird.position.y,z).distanceTo(bird.position)));
    },
    snapshot() {
      return { boats: boats.map(boat => boat.position.toArray()), gulls: gulls.map(({ bird }) => bird.position.toArray()),
        flying: flocks.length * 3, seals: seals.length, buoys: buoys.length, beam: beamPivot.rotation.y };
    }
  };
}

function lightSnow(material) {
  const truck = { value: new THREE.Vector2() }, heading = { value: new THREE.Vector2() };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { plowPosition: truck, plowHeading: heading });
    shader.vertexShader = `attribute float cover;
      varying vec2 vYard;
      varying float vCover;
      ${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      vYard = position.xz;
      vCover = cover;`);
    shader.fragmentShader = `uniform vec2 plowPosition;
      uniform vec2 plowHeading;
      varying vec2 vYard;
      varying float vCover;
      float groundGrain(vec2 p) {
        return fract(31.37 * fract(dot(p,vec2(.1031,.11369))) * fract(dot(p,vec2(.13787,.09987))));
      }
      ${shader.fragmentShader}`.replace('#include <opaque_fragment>', `
      if (vCover < .095) {
        vec2 p = vYard;
        vec2 path = p - vec2(${startX},${startZ});
        float alongRoad = dot(path,vec2(${starterX},${starterZ}));
        float acrossRoad = abs(dot(path,vec2(${starterZ},${-starterX})));
        float plaza = length(p - vec2(${treeSpot.x},${treeSpot.z}));
        float eastRoad = 1.5 + 4.8 * (1. - smoothstep(7.,30.,p.x)) +
          1.5 * sin((p.x - 6.) * .23) * (1. - smoothstep(24.,31.,p.x));
        float southRoad = -6. + 3.4 * sin((p.y - 31.) * .14);
        float gravel = max(step(4.,p.x) * (1. - smoothstep(1.05,1.65,abs(p.y - eastRoad))),
          step(7.,p.y) * (1. - smoothstep(1.05,1.65,abs(p.x - southRoad))));
        float cobbled = max(1. - smoothstep(${plazaRadius - .24},${plazaRadius},plaza),
          step(-2.2,alongRoad) * step(alongRoad,10.6) * (1. - smoothstep(.91,1.18,acrossRoad)));
        float eastDeck = smoothstep(26.,26.55,p.x) * (1. - smoothstep(1.06,1.22,abs(p.y - 1.5)));
        float southDeck = smoothstep(26.,26.55,p.y) * (1. - smoothstep(1.06,1.22,abs(p.x + 6.)));
        vec2 speck = p * 5.1;
        float noise = groundGrain(floor(speck));
        float mottled = .5 + .28 * sin(dot(p,vec2(.57,-.72))) + .22 * sin(dot(p,vec2(.91,.46)));
        float tufts = smoothstep(.60,.91,noise) * (1. - smoothstep(.05,.24,abs(fract(speck.x + .30 * fract(speck.y)) - .5)));
        vec3 pasture = mix(vec3(.062,.121,.096),vec3(.106,.179,.131),mottled) + vec3(.10,.15,.13) * tufts;
        vec3 granite = vec3(.14,.156,.19) * (.86 + .18 * noise + .13 * sin(p.x * 1.65 - p.y * 1.20));
        vec3 bare = mix(pasture,granite,smoothstep(.72,.89,mottled));
        float pebble = (1. - smoothstep(.17,.47,length(fract(speck) - .5))) * (.35 + noise * .65);
        vec3 gravelColor = mix(vec3(.143,.111,.087),vec3(.33,.272,.208),pebble);
        bare = mix(bare,gravelColor,gravel);
        vec2 stone = vec2(p.x * 1.58 + floor(p.y * 1.63) * .5,p.y * 1.63);
        vec2 joints = abs(fract(stone) - .5);
        float tile = 1. - smoothstep(.40,.49,max(joints.x,joints.y) + .14 * min(joints.x,joints.y));
        vec3 cobble = mix(vec3(.068,.082,.111),vec3(.23,.27,.34) * (.72 + .47 * groundGrain(floor(stone))),tile);
        bare = mix(bare,cobble,cobbled);
        vec2 boards = eastDeck > southDeck ? p : p.yx;
        float board = boards.x * 2.95;
        float seam = smoothstep(.02,.13,fract(board)) * (1. - smoothstep(.88,.99,fract(board)));
        float grain = .91 + .09 * sin(boards.y * 23. + sin(boards.y * 7.) + floor(board));
        vec3 wood = vec3(.26,.143,.082) * (.77 + .21 * groundGrain(vec2(floor(board),1.))) * grain * mix(.36,1.,seam);
        bare = mix(bare,wood,max(eastDeck,southDeck));
        outgoingLight = mix(bare,outgoingLight,smoothstep(.030,.095,vCover));
      }
      vec2 delta = vYard - plowPosition;
      float along = dot(delta, plowHeading) - .9;
      float across = abs(dot(delta, vec2(plowHeading.y,-plowHeading.x)));
      float beam = (1. - smoothstep(.08, .52 + max(0., along) * .20, abs(across - (.36 + along * .075))))
        * smoothstep(0., .75, along) * (1. - smoothstep(1.6, 6.8, along));
      outgoingLight += vec3(.40,.29,.13) * beam;
      #include <opaque_fragment>`);
  };
  return p => {
    truck.value.set(p.x, p.z);
    heading.value.set(Math.sin(p.yaw), Math.cos(p.yaw));
  };
}
