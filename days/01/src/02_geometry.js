const hikeMaterial = (color, options) => new THREE.MeshStandardMaterial({ color, roughness: 1, ...options });
const hikeBlock = new THREE.BoxGeometry(1, 1, 1);
const hikeStone = new THREE.IcosahedronGeometry(1, 0);
const hikeRound = new THREE.IcosahedronGeometry(1, 1);
const hikeCone = new THREE.ConeGeometry(1, 1, 7);
const hikePost = new THREE.CylinderGeometry(.75, 1, 1, 6);
const hikeRoof = new THREE.CylinderGeometry(1, 1, 1, 3);

function hikePart(parent, geo, material, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

function hikeInstanceTerrain(scene, group) {
  const parts = new Map();
  group.updateMatrixWorld(true);
  group.traverse(mesh => {
    if (!mesh.isMesh) return;
    const key = mesh.geometry.id + ':' + mesh.material.id;
    if (!parts.has(key)) parts.set(key, []);
    parts.get(key).push(mesh);
  });
  for (const meshes of parts.values()) {
    const { geometry, material } = meshes[0];
    const fade = meshes.some(mesh => mesh.parent.userData.sight);
    const visibility = fade
      ? new THREE.InstancedBufferAttribute(new Float32Array(meshes.length).fill(1), 1).setUsage(THREE.DynamicDrawUsage)
      : null;
    const batch = new THREE.InstancedMesh(fade ? hikeFadeGeometry(geometry, visibility) : geometry,
      fade ? hikeFadeMaterial(material) : material, meshes.length);
    meshes.forEach((mesh, i) => {
      batch.setMatrixAt(i, mesh.matrixWorld);
      mesh.parent.userData.sight?.instances.push({ visibility, i });
      mesh.parent.userData.breakable?.push(visible => {
        batch.setMatrixAt(i, visible ? mesh.matrixWorld : hikeHiddenMatrix);
        batch.instanceMatrix.needsUpdate = true;
      });
    });
    scene.add(batch);
  }
}

const hikeHiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

function hikeFadeGeometry(source, visibility) {
  const geometry = source.clone();
  geometry.setAttribute('hikeVisibility', visibility);
  return geometry;
}

function hikeFadeMaterial(source) {
  const material = source.clone();
  material.alphaHash = true;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float hikeVisibility; varying float vHikeVisibility;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHikeVisibility = hikeVisibility;');
    shader.fragmentShader = 'varying float vHikeVisibility;\n' +
      shader.fragmentShader.replace('#include <alphahash_fragment>', 'diffuseColor.a *= vHikeVisibility;\n#include <alphahash_fragment>');
  };
  return material;
}


const isoElevation = 42 * Math.PI / 180;
const isoEye = new THREE.Vector3(Math.cos(isoElevation) * Math.SQRT1_2, Math.sin(isoElevation), Math.cos(isoElevation) * Math.SQRT1_2);
