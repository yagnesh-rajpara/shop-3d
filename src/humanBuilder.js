import * as THREE from 'three';

function heightToNormalTexture(heightCanvas, strength = 2.2, repeat = [1, 1]) {
  const w = heightCanvas.width, h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const outC = document.createElement('canvas');
  outC.width = w; outC.height = h;
  const outCtx = outC.getContext('2d');
  const dst = outCtx.createImageData(w, h);

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const nx = -dx, ny = -dy, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const i = (y * w + x) * 4;
      dst.data[i] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      dst.data[i + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      dst.data[i + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      dst.data[i + 3] = 255;
    }
  }
  outCtx.putImageData(dst, 0, 0);
  const tex = new THREE.CanvasTexture(outC);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  return tex;
}

function makeRng(seed = 1987) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function makeSkinMaps(isFace = false) {
  const size = isFace ? 512 : 256;
  const colC = document.createElement('canvas'); colC.width = colC.height = size;
  const hgtC = document.createElement('canvas'); hgtC.width = hgtC.height = size;
  const rghC = document.createElement('canvas'); rghC.width = rghC.height = size;
  const col = colC.getContext('2d');
  const hgt = hgtC.getContext('2d');
  const rgh = rghC.getContext('2d');
  const rnd = makeRng(isFace ? 404 : 808);

  if (isFace) {
    const g = col.createRadialGradient(256, 250, 28, 256, 256, 256);
    g.addColorStop(0, '#ebb898');
    g.addColorStop(0.65, '#dfa482');
    g.addColorStop(1, '#c88966');
    col.fillStyle = g;
    col.fillRect(0, 0, 512, 512);
    hgt.fillStyle = '#808080';
    hgt.fillRect(0, 0, 512, 512);
    rgh.fillStyle = '#8f8f8f';
    rgh.fillRect(0, 0, 512, 512);

    // Subtle soft hairline/temple shading on skin map so hair blends naturally without harsh step
    const hairBlend = col.createLinearGradient(0, 90, 0, 185);
    hairBlend.addColorStop(0, 'rgba(43,30,22,0.75)');
    hairBlend.addColorStop(0.6, 'rgba(43,30,22,0.22)');
    hairBlend.addColorStop(1, 'rgba(43,30,22,0)');
    col.fillStyle = hairBlend;
    col.fillRect(0, 90, 512, 95);

    for (let i = 0; i < 4200; i++) {
      const px = rnd() * 512, py = rnd() * 512;
      hgt.fillStyle = rnd() > 0.5 ? 'rgba(110,110,110,0.2)' : 'rgba(145,145,145,0.16)';
      hgt.fillRect(px, py, 1.5, 1.5);
    }

    col.fillStyle = 'rgba(195,104,84,0.16)';
    col.beginPath(); col.ellipse(208, 280, 24, 15, 0, 0, Math.PI * 2); col.fill();
    col.beginPath(); col.ellipse(304, 280, 24, 15, 0, 0, Math.PI * 2); col.fill();

    rgh.fillStyle = 'rgba(92,92,92,0.5)';
    rgh.beginPath(); rgh.ellipse(256, 198, 48, 22, 0, 0, Math.PI * 2); rgh.fill();
    rgh.beginPath(); rgh.ellipse(256, 258, 14, 34, 0, 0, Math.PI * 2); rgh.fill();

    // Subtle beard stubble + sideburn fade
    for (let i = 0; i < 2200; i++) {
      const px = 196 + rnd() * 120;
      const py = 294 + rnd() * 102;
      const nx = (px - 256) / 60, ny = (py - 336) / 60;
      if (nx * nx + ny * ny <= 1 && !(Math.abs(px - 256) < 25 && py > 316 && py < 342)) {
        col.fillStyle = 'rgba(38,26,20,0.32)';
        col.fillRect(px, py, 1.4, 1.8);
        hgt.fillStyle = 'rgba(210,210,210,0.45)';
        hgt.fillRect(px, py, 1.4, 1.8);
        rgh.fillStyle = 'rgba(220,220,220,0.5)';
        rgh.fillRect(px, py, 2, 2);
      }
    }
    for (let i = 0; i < 280; i++) {
      const px = 228 + rnd() * 56, py = 307 + rnd() * 9;
      col.fillStyle = 'rgba(38,26,20,0.38)';
      col.fillRect(px, py, 1.4, 1.4);
    }

    // Natural mouth & smile
    col.fillStyle = '#ae635a';
    col.beginPath(); col.ellipse(256, 330, 18, 5.8, 0, 0, Math.PI); col.fill();
    col.fillStyle = '#f6f1ea';
    col.beginPath(); col.ellipse(256, 328.5, 13, 3.4, 0, 0, Math.PI); col.fill();
    col.fillStyle = '#9a544c';
    col.beginPath(); col.ellipse(256, 326, 18, 2.5, 0, Math.PI, Math.PI * 2); col.fill();

    // Eyebrows
    col.strokeStyle = '#312118';
    col.lineWidth = 4.2; col.lineCap = 'round';
    col.beginPath(); col.moveTo(211, 224); col.quadraticCurveTo(226, 217, 239, 223); col.stroke();
    col.beginPath(); col.moveTo(273, 223); col.quadraticCurveTo(286, 217, 301, 224); col.stroke();

    // Eyes
    for (const ex of [225, 287]) {
      col.fillStyle = '#f8f6f2';
      col.beginPath(); col.ellipse(ex, 242, 10.5, 5.2, 0, 0, Math.PI * 2); col.fill();
      col.fillStyle = '#3d291c';
      col.beginPath(); col.arc(ex, 242, 4.7, 0, Math.PI * 2); col.fill();
      col.fillStyle = '#120c08';
      col.beginPath(); col.arc(ex, 242, 2.3, 0, Math.PI * 2); col.fill();
      col.fillStyle = '#ffffff';
      col.beginPath(); col.arc(ex - 1.4, 240.5, 1.2, 0, Math.PI * 2); col.fill();
      col.strokeStyle = 'rgba(42,26,18,0.68)';
      col.lineWidth = 1.7;
      col.beginPath(); col.ellipse(ex, 242, 10.5, 5.2, 0, Math.PI, Math.PI * 2); col.stroke();
    }
  } else {
    col.fillStyle = '#dda583';
    col.fillRect(0, 0, 256, 256);
    hgt.fillStyle = '#808080';
    hgt.fillRect(0, 0, 256, 256);
    rgh.fillStyle = '#929292';
    rgh.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 2400; i++) {
      const px = rnd() * 256, py = rnd() * 256;
      col.fillStyle = rnd() > 0.5 ? 'rgba(255,220,196,0.08)' : 'rgba(175,112,82,0.08)';
      col.fillRect(px, py, 2, 2);
      hgt.fillStyle = rnd() > 0.5 ? 'rgba(145,145,145,0.22)' : 'rgba(110,110,110,0.22)';
      hgt.fillRect(px, py, 1.5, 1.5);
    }
  }

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = heightToNormalTexture(hgtC, isFace ? 1.5 : 1.1);
  const roughnessMap = new THREE.CanvasTexture(rghC);
  if (!isFace) {
    map.wrapS = map.wrapT = normalMap.wrapS = normalMap.wrapT = roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  }
  return { map, normalMap, roughnessMap };
}

function makeClothMaps(baseHex, fleckHex, isTwill = false) {
  const size = 256;
  const colC = document.createElement('canvas'); colC.width = colC.height = size;
  const hgtC = document.createElement('canvas'); hgtC.width = hgtC.height = size;
  const col = colC.getContext('2d');
  const hgt = hgtC.getContext('2d');
  const rnd = makeRng(isTwill ? 911 : 515);

  col.fillStyle = baseHex;
  col.fillRect(0, 0, size, size);
  hgt.fillStyle = '#808080';
  hgt.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const weave = isTwill ? ((x + y) % 6 < 3) : ((x + (y % 4)) % 4 < 2);
      hgt.fillStyle = weave ? '#9c9c9c' : '#646464';
      hgt.fillRect(x, y, 2, 2);
      if (rnd() > 0.65) {
        col.fillStyle = fleckHex;
        col.globalAlpha = 0.08 + rnd() * 0.1;
        col.fillRect(x, y, 2, 2);
      }
    }
  }
  col.globalAlpha = 1;

  for (let i = 0; i < 6; i++) {
    const fy = 28 + i * 38;
    const grad = hgt.createLinearGradient(0, fy - 12, 0, fy + 12);
    grad.addColorStop(0, 'rgba(128,128,128,0)');
    grad.addColorStop(0.5, 'rgba(72,72,72,0.35)');
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    hgt.fillStyle = grad;
    hgt.fillRect(0, fy - 12, size, 24);
  }

  const map = new THREE.CanvasTexture(colC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = heightToNormalTexture(hgtC, 1.8, [3, 3]);
  return { map, normalMap };
}

function makeHairMaps() {
  const size = 256;
  const colC = document.createElement('canvas'); colC.width = colC.height = size;
  const hgtC = document.createElement('canvas'); hgtC.width = hgtC.height = size;
  const col = colC.getContext('2d');
  const hgt = hgtC.getContext('2d');
  const rnd = makeRng(777);

  col.fillStyle = '#2d2017';
  col.fillRect(0, 0, size, size);
  hgt.fillStyle = '#808080';
  hgt.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const x = rnd() * size;
    col.strokeStyle = rnd() > 0.5 ? 'rgba(68,48,36,0.45)' : 'rgba(22,14,10,0.5)';
    col.lineWidth = 1 + rnd() * 1.5;
    col.beginPath(); col.moveTo(x, 0); col.lineTo(x + (rnd() - 0.5) * 14, size); col.stroke();

    hgt.strokeStyle = rnd() > 0.5 ? 'rgba(180,180,180,0.45)' : 'rgba(75,75,75,0.45)';
    hgt.lineWidth = 1.2;
    hgt.beginPath(); hgt.moveTo(x, 0); hgt.lineTo(x + (rnd() - 0.5) * 14, size); hgt.stroke();
  }

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap: heightToNormalTexture(hgtC, 2.4) };
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function addSkinWeights(weightsArr, idxArr, pairs) {
  const active = pairs.filter(([, w]) => w > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = active.reduce((s, [, w]) => s + w, 0) || 1;
  for (let i = 0; i < 4; i++) {
    if (i < active.length) {
      idxArr.push(active[i][0]);
      weightsArr.push(active[i][1] / sum);
    } else {
      idxArr.push(0);
      weightsArr.push(0);
    }
  }
}

function loftAnatomicalPart({ rings, radialSegs, boneWeightFn, materialIndex = 0, capBottom = false, capTop = false }) {
  const positions = [], uvs = [], skinIndices = [], skinWeights = [], indices = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const vCoord = r / (rings.length - 1);
    for (let s = 0; s <= radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      const pt = ring.eval(a);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(s / radialSegs, vCoord);
      addSkinWeights(skinWeights, skinIndices, boneWeightFn(pt.x, pt.y, pt.z, r, s / radialSegs));
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s, b = a + 1, c = a + stride, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  if (capBottom) {
    const cIdx = positions.length / 3;
    const p0 = rings[0].eval(0), p1 = rings[0].eval(Math.PI);
    const mx = (p0.x + p1.x) * 0.5, my = (p0.y + p1.y) * 0.5, mz = (p0.z + p1.z) * 0.5;
    positions.push(mx, my, mz);
    uvs.push(0.5, 0);
    addSkinWeights(skinWeights, skinIndices, boneWeightFn(mx, my, mz, 0, 0.5));
    for (let s = 0; s < radialSegs; s++) indices.push(cIdx, s, s + 1);
  }
  if (capTop) {
    const last = rings.length - 1;
    const base = last * stride;
    const cIdx = positions.length / 3;
    const p0 = rings[last].eval(0), p1 = rings[last].eval(Math.PI);
    const mx = (p0.x + p1.x) * 0.5, my = (p0.y + p1.y) * 0.5, mz = (p0.z + p1.z) * 0.5;
    positions.push(mx, my, mz);
    uvs.push(0.5, 1);
    addSkinWeights(skinWeights, skinIndices, boneWeightFn(mx, my, mz, last, 0.5));
    for (let s = 0; s < radialSegs; s++) indices.push(cIdx, base + s + 1, base + s);
  }

  return { positions, uvs, skinIndices, skinWeights, indices, materialIndex };
}

function mergeSkinnedParts(parts, materials, skeleton, rootBone) {
  const pos = [], uv = [], sIdx = [], sW = [], idx = [];
  let vertOffset = 0, indexOffset = 0;

  const geo = new THREE.BufferGeometry();
  for (const p of parts) {
    pos.push(...p.positions);
    uv.push(...p.uvs);
    sIdx.push(...p.skinIndices);
    sW.push(...p.skinWeights);
    for (const tri of p.indices) idx.push(tri + vertOffset);
    geo.addGroup(indexOffset, p.indices.length, p.materialIndex);
    vertOffset += p.positions.length / 3;
    indexOffset += p.indices.length;
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sW, 4));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mesh = new THREE.SkinnedMesh(geo, materials);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.add(rootBone);
  mesh.bind(skeleton);
  return mesh;
}

export function buildAnatomicalHuman() {
  const faceMaps = makeSkinMaps(true);
  const bodyMaps = makeSkinMaps(false);
  const teeMaps = makeClothMaps('#2d2f33', '#52565c', false);
  const chinoMaps = makeClothMaps('#a16d40', '#754c28', true);
  const hairMaps = makeHairMaps();

  const skinMat = new THREE.MeshPhysicalMaterial({
    map: bodyMaps.map,
    normalMap: bodyMaps.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: bodyMaps.roughnessMap,
    roughness: 0.55,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xffd2b8),
    sheenRoughness: 0.65,
  });
  const faceMat = new THREE.MeshPhysicalMaterial({
    map: faceMaps.map,
    normalMap: faceMaps.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: faceMaps.roughnessMap,
    roughness: 0.52,
    sheen: 0.32,
    sheenColor: new THREE.Color(0xffd2b8),
    sheenRoughness: 0.65,
  });
  const teeMat = new THREE.MeshPhysicalMaterial({
    map: teeMaps.map,
    normalMap: teeMaps.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.9,
    sheen: 0.45,
    sheenColor: new THREE.Color(0x666a70),
    sheenRoughness: 0.8,
  });
  const chinoMat = new THREE.MeshPhysicalMaterial({
    map: chinoMaps.map,
    normalMap: chinoMaps.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.82,
    sheen: 0.2,
    sheenColor: new THREE.Color(0xd2a378),
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x5c361c, roughness: 0.32, metalness: 0.08 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x362113, roughness: 0.42 });
  const hairMat = new THREE.MeshStandardMaterial({
    map: hairMaps.map,
    normalMap: hairMaps.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.78,
  });

  // —— 26-Bone Expressive Anatomical Skeleton (proportioned 1:7.5 human height) ——
  const boneNames = [
    'hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
    'clavicleL', 'upperArmL', 'foreArmL', 'handL', 'fingersL', 'thumbL',
    'clavicleR', 'upperArmR', 'foreArmR', 'handR', 'fingersR', 'thumbR',
    'thighL', 'shinL', 'footL', 'toeL',
    'thighR', 'shinR', 'footR', 'toeR',
  ];
  const B = Object.fromEntries(boneNames.map((n, i) => {
    const b = new THREE.Bone();
    b.name = n;
    b.userData.idx = i;
    return [n, b];
  }));
  const IDX = Object.fromEntries(boneNames.map((n, i) => [n, i]));

  B.hips.position.set(0, 0.92, 0);
  B.spine.position.set(0, 0.14, 0); B.hips.add(B.spine);
  B.chest.position.set(0, 0.15, 0); B.spine.add(B.chest);
  B.upperChest.position.set(0, 0.14, 0); B.chest.add(B.upperChest);
  B.neck.position.set(0, 0.12, 0); B.upperChest.add(B.neck); // y = 1.47
  B.head.position.set(0, 0.09, 0); B.neck.add(B.head);        // y = 1.56 (natural human neck length!)

  B.clavicleL.position.set(-0.04, 0.075, 0); B.upperChest.add(B.clavicleL);
  B.upperArmL.position.set(-0.144, -0.02, 0); B.clavicleL.add(B.upperArmL);
  B.foreArmL.position.set(-0.02, -0.27, 0.01); B.upperArmL.add(B.foreArmL);
  B.handL.position.set(-0.008, -0.24, 0.012); B.foreArmL.add(B.handL);
  B.fingersL.position.set(0, -0.055, 0.005); B.handL.add(B.fingersL);
  B.thumbL.position.set(0.01, -0.025, 0.022); B.handL.add(B.thumbL);

  B.clavicleR.position.set(0.04, 0.075, 0); B.upperChest.add(B.clavicleR);
  B.upperArmR.position.set(0.144, -0.02, 0); B.clavicleR.add(B.upperArmR);
  B.foreArmR.position.set(0.02, -0.27, 0.01); B.upperArmR.add(B.foreArmR);
  B.handR.position.set(0.008, -0.24, 0.012); B.foreArmR.add(B.handR);
  B.fingersR.position.set(0, -0.055, 0.005); B.handR.add(B.fingersR);
  B.thumbR.position.set(-0.01, -0.025, 0.022); B.handR.add(B.thumbR);

  B.thighL.position.set(-0.088, -0.03, 0); B.hips.add(B.thighL);
  B.shinL.position.set(0, -0.41, 0); B.thighL.add(B.shinL);
  B.footL.position.set(0, -0.41, 0); B.shinL.add(B.footL);
  B.toeL.position.set(0, -0.04, 0.09); B.footL.add(B.toeL);

  B.thighR.position.set(0.088, -0.03, 0); B.hips.add(B.thighR);
  B.shinR.position.set(0, -0.41, 0); B.thighR.add(B.shinR);
  B.footR.position.set(0, -0.41, 0); B.shinR.add(B.footR);
  B.toeR.position.set(0, -0.04, 0.09); B.footR.add(B.toeR);

  B.hips.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(boneNames.map((n) => B[n]));

  // —— Part 1: Anatomical Torso (smooth trapezius into collar) ——
  const torsoSlices = [
    { y: 0.90, rx: 0.146, rz: 0.104, cz: -0.004, pec: 0, spine: 0.006, clav: 0 },
    { y: 0.98, rx: 0.142, rz: 0.102, cz: 0.000, pec: 0, spine: 0.008, clav: 0 },
    { y: 1.07, rx: 0.139, rz: 0.100, cz: 0.005, pec: 0, spine: 0.010, clav: 0 },
    { y: 1.16, rx: 0.152, rz: 0.108, cz: 0.009, pec: 0.004, spine: 0.011, clav: 0 },
    { y: 1.25, rx: 0.170, rz: 0.116, cz: 0.011, pec: 0.014, spine: 0.010, clav: 0 },
    { y: 1.34, rx: 0.181, rz: 0.114, cz: 0.008, pec: 0.015, spine: 0.008, clav: 0 },
    { y: 1.40, rx: 0.182, rz: 0.104, cz: 0.002, pec: 0.006, spine: 0.005, clav: 0.008 },
    { y: 1.45, rx: 0.134, rz: 0.084, cz: -0.004, pec: 0, spine: 0.004, clav: 0.010 },
    { y: 1.48, rx: 0.074, rz: 0.066, cz: -0.002, pec: 0, spine: 0, clav: 0 },
  ];
  const torsoPart = loftAnatomicalPart({
    radialSegs: 36,
    materialIndex: 0,
    rings: torsoSlices.map((sl) => ({
      eval: (a) => {
        const ca = Math.cos(a), sa = Math.sin(a);
        const front = Math.max(0, sa), back = Math.max(0, -sa);
        const pecShape = front * Math.pow(Math.abs(ca), 0.7) * sl.pec;
        const sternumValley = front * Math.exp(-ca * ca * 14) * sl.pec * 0.65;
        const spineFurrow = back * Math.exp(-ca * ca * 18) * sl.spine;
        const clavicleRidge = front * Math.abs(ca) * sl.clav;
        return new THREE.Vector3(ca * sl.rx, sl.y, sl.cz + sa * sl.rz + pecShape - sternumValley + spineFurrow + clavicleRidge);
      },
    })),
    boneWeightFn: (_x, y) => {
      if (y < 1.06) {
        const w = smoothstep(0.92, 1.06, y);
        return [[IDX.hips, 1 - w], [IDX.spine, w]];
      }
      if (y < 1.21) {
        const w = smoothstep(1.06, 1.21, y);
        return [[IDX.spine, 1 - w], [IDX.chest, w]];
      }
      if (y < 1.35) {
        const w = smoothstep(1.21, 1.35, y);
        return [[IDX.chest, 1 - w], [IDX.upperChest, w]];
      }
      const w = smoothstep(1.44, 1.485, y);
      return [[IDX.upperChest, 1 - w], [IDX.neck, w]];
    },
  });

  // —— Part 2: Natural Proportional Neck (shorter, flares smoothly into traps) ——
  const neckSlices = [
    { y: 1.460, rx: 0.075, rz: 0.066, cz: -0.003, scm: 0.007 },
    { y: 1.495, rx: 0.059, rz: 0.058, cz: -0.001, scm: 0.006 },
    { y: 1.530, rx: 0.057, rz: 0.057, cz: 0.001, scm: 0.004 },
    { y: 1.565, rx: 0.060, rz: 0.062, cz: 0.003, scm: 0.002 },
  ];
  const neckPart = loftAnatomicalPart({
    radialSegs: 24,
    materialIndex: 1,
    rings: neckSlices.map((sl) => ({
      eval: (a) => {
        const ca = Math.cos(a), sa = Math.sin(a), front = Math.max(0, sa);
        const scm = front * Math.sin(Math.abs(ca) * Math.PI) * sl.scm;
        const larynx = (sl.y > 1.49 && sl.y < 1.54) ? front * Math.exp(-ca * ca * 22) * 0.004 : 0;
        return new THREE.Vector3(ca * sl.rx, sl.y, sl.cz + sa * sl.rz + scm + larynx);
      },
    })),
    boneWeightFn: (_x, y) => {
      const w = smoothstep(1.47, 1.56, y);
      return [[IDX.neck, 1 - w], [IDX.head, w]];
    },
  });

  // —— Part 3: Smooth Pelvis + Chino Legs ——
  const hipBasePart = loftAnatomicalPart({
    radialSegs: 32,
    materialIndex: 2,
    rings: [
      { y: 0.80, rx: 0.132, rz: 0.098, cz: -0.005 },
      { y: 0.86, rx: 0.148, rz: 0.107, cz: -0.003 },
      { y: 0.91, rx: 0.147, rz: 0.105, cz: -0.002 },
      { y: 0.94, rx: 0.145, rz: 0.103, cz: -0.002 },
    ].map((sl) => ({
      eval: (a) => {
        const ca = Math.cos(a), sa = Math.sin(a);
        const glute = Math.max(0, -sa) * Math.sin(Math.abs(ca) * Math.PI) * 0.011;
        return new THREE.Vector3(ca * sl.rx, sl.y, sl.cz + sa * sl.rz - glute);
      },
    })),
    boneWeightFn: () => [[IDX.hips, 1]],
  });

  function buildLegPart(side) {
    const sign = side;
    const tIdx = sign < 0 ? IDX.thighL : IDX.thighR;
    const sIdx = sign < 0 ? IDX.shinL : IDX.shinR;
    const fIdx = sign < 0 ? IDX.footL : IDX.footR;

    const legSlices = [
      { y: 0.065, cx: sign * 0.088, rx: 0.044, rz: 0.046, cz: 0.000, calf: 0 },
      { y: 0.095, cx: sign * 0.088, rx: 0.052, rz: 0.054, cz: 0.002, calf: 0 },
      { y: 0.160, cx: sign * 0.088, rx: 0.049, rz: 0.051, cz: 0.000, calf: 0.004 },
      { y: 0.280, cx: sign * 0.088, rx: 0.055, rz: 0.058, cz: -0.003, calf: 0.013 },
      { y: 0.390, cx: sign * 0.088, rx: 0.057, rz: 0.059, cz: 0.000, calf: 0.005 },
      { y: 0.480, cx: sign * 0.088, rx: 0.055, rz: 0.058, cz: 0.005, calf: 0 },
      { y: 0.590, cx: sign * 0.088, rx: 0.062, rz: 0.064, cz: 0.004, calf: 0 },
      { y: 0.720, cx: sign * 0.086, rx: 0.068, rz: 0.072, cz: 0.002, calf: 0 },
      { y: 0.820, cx: sign * 0.080, rx: 0.067, rz: 0.073, cz: -0.002, calf: 0 },
      { y: 0.895, cx: sign * 0.074, rx: 0.063, rz: 0.069, cz: -0.003, calf: 0 },
    ];

    return loftAnatomicalPart({
      radialSegs: 24,
      materialIndex: 2,
      rings: legSlices.map((sl) => ({
        eval: (a) => {
          const ca = Math.cos(a), sa = Math.sin(a);
          const calfBulge = Math.max(0, -sa) * sl.calf;
          return new THREE.Vector3(sl.cx + ca * sl.rx, sl.y, sl.cz + sa * sl.rz - calfBulge);
        },
      })),
      boneWeightFn: (_x, y) => {
        if (y > 0.81) {
          const w = smoothstep(0.81, 0.90, y);
          return [[tIdx, 1 - w], [IDX.hips, w]];
        }
        if (y > 0.42) {
          const w = smoothstep(0.42, 0.54, y);
          return [[sIdx, 1 - w], [tIdx, w]];
        }
        if (y > 0.07) {
          const w = smoothstep(0.06, 0.12, y);
          return [[fIdx, 1 - w], [sIdx, w]];
        }
        return [[fIdx, 1]];
      },
    });
  }

  // —— Part 4: Seamless Arm + Palm (single continuous skin mesh from knuckles to sleeve, ZERO wrist seam) ——
  function buildArmAndHandParts(side) {
    const sign = side;
    const cIdx = sign < 0 ? IDX.clavicleL : IDX.clavicleR;
    const uIdx = sign < 0 ? IDX.upperArmL : IDX.upperArmR;
    const fIdx = sign < 0 ? IDX.foreArmL : IDX.foreArmR;
    const hIdx = sign < 0 ? IDX.handL : IDX.handR;
    const fBoneIdx = sign < 0 ? IDX.fingersL : IDX.fingersR;
    const tBoneIdx = sign < 0 ? IDX.thumbL : IDX.thumbR;

    const cxHand = sign * 0.210, czHand = 0.022;

    const skinCurve = [
      { y: 0.818, cx: cxHand, cz: czHand, rx: 0.011, rz: 0.026 }, // palm base (knuckles)
      { y: 0.842, cx: cxHand, cz: czHand, rx: 0.013, rz: 0.029 }, // mid-palm
      { y: 0.868, cx: cxHand, cz: czHand, rx: 0.016, rz: 0.026 }, // upper palm
      { y: 0.890, cx: cxHand, cz: czHand, rx: 0.023, rz: 0.021 }, // wrist
      { y: 0.960, cx: sign * 0.208, cz: 0.018, rx: 0.031, rz: 0.027 },
      { y: 1.050, cx: sign * 0.204, cz: 0.014, rx: 0.039, rz: 0.037 }, // forearm muscle
      { y: 1.135, cx: sign * 0.201, cz: 0.010, rx: 0.035, rz: 0.035 }, // elbow
      { y: 1.210, cx: sign * 0.197, cz: 0.006, rx: 0.041, rz: 0.042 }, // bicep
      { y: 1.270, cx: sign * 0.192, cz: 0.004, rx: 0.042, rz: 0.043 }, // inside sleeve
      { y: 1.320, cx: sign * 0.188, cz: 0.003, rx: 0.040, rz: 0.040 },
    ];

    const sleeveCurve = [
      { y: 1.265, cx: sign * 0.192, cz: 0.004, rx: 0.044, rz: 0.044 }, // sleeve cuff inner lip
      { y: 1.268, cx: sign * 0.192, cz: 0.004, rx: 0.052, rz: 0.052 }, // cuff edge
      { y: 1.335, cx: sign * 0.187, cz: 0.002, rx: 0.056, rz: 0.055 }, // deltoid cap
      { y: 1.388, cx: sign * 0.172, cz: 0.000, rx: 0.056, rz: 0.054 }, // shoulder bridge
      { y: 1.422, cx: sign * 0.132, cz: 0.000, rx: 0.046, rz: 0.048 }, // blends into torso chest/clavicle
    ];

    const weightFn = (_x, y) => {
      // Smooth wide shoulder transition so raising arm doesn't pinch the armpit
      if (y > 1.32) {
        const w = smoothstep(1.32, 1.425, y);
        return [[uIdx, 1 - w * 0.85], [cIdx, w * 0.55], [IDX.upperChest, w * 0.30]];
      }
      if (y > 1.09) {
        const w = smoothstep(1.08, 1.19, y);
        return [[fIdx, 1 - w], [uIdx, w]];
      }
      if (y > 0.86) {
        const w = smoothstep(0.86, 0.92, y);
        return [[hIdx, 1 - w], [fIdx, w]];
      }
      const wf = smoothstep(0.845, 0.818, y);
      return [[hIdx, 1 - wf * 0.35], [fBoneIdx, wf * 0.35]];
    };

    const parts = [
      loftAnatomicalPart({
        radialSegs: 20,
        materialIndex: 1,
        capBottom: true,
        rings: skinCurve.map((sl) => ({
          eval: (a) => new THREE.Vector3(sl.cx + Math.cos(a) * sl.rx, sl.y, sl.cz + Math.sin(a) * sl.rz),
        })),
        boneWeightFn: weightFn,
      }),
      loftAnatomicalPart({
        radialSegs: 20,
        materialIndex: 0,
        rings: sleeveCurve.map((sl) => ({
          eval: (a) => new THREE.Vector3(sl.cx + Math.cos(a) * sl.rx, sl.y, sl.cz + Math.sin(a) * sl.rz),
        })),
        boneWeightFn: weightFn,
      }),
    ];

    // Four sculpted articulated fingers
    const fingerSpecs = [
      { zOff: 0.020, len: 0.055, r: 0.0062 },
      { zOff: 0.007, len: 0.061, r: 0.0065 },
      { zOff: -0.007, len: 0.056, r: 0.0060 },
      { zOff: -0.019, len: 0.044, r: 0.0054 },
    ];
    for (const f of fingerSpecs) {
      parts.push(loftAnatomicalPart({
        radialSegs: 10,
        materialIndex: 1,
        capBottom: true,
        rings: [
          { y: 0.822 - f.len, r: f.r * 0.62 },
          { y: 0.822 - f.len * 0.52, r: f.r * 0.90 },
          { y: 0.822, r: f.r },
        ].map((sl) => ({
          eval: (a) => new THREE.Vector3(cxHand + Math.cos(a) * sl.r, sl.y, czHand + f.zOff + Math.sin(a) * sl.r),
        })),
        boneWeightFn: (_x, y) => {
          const w = smoothstep(0.825, 0.80, y);
          return [[hIdx, 1 - w], [fBoneIdx, w]];
        },
      }));
    }

    // Sculpted thumb
    parts.push(loftAnatomicalPart({
      radialSegs: 10,
      materialIndex: 1,
      capBottom: true,
      rings: [
        { y: 0.812, z: czHand + 0.042, x: cxHand - sign * 0.006, r: 0.0054 },
        { y: 0.836, z: czHand + 0.034, x: cxHand - sign * 0.004, r: 0.0070 },
        { y: 0.862, z: czHand + 0.020, x: cxHand, r: 0.0082 },
      ].map((sl) => ({
        eval: (a) => new THREE.Vector3(sl.x + Math.cos(a) * sl.r, sl.y, sl.z + Math.sin(a) * sl.r),
      })),
      boneWeightFn: (_x, y) => {
        const w = smoothstep(0.865, 0.835, y);
        return [[hIdx, 1 - w], [tBoneIdx, w]];
      },
    }));

    return parts;
  }

  // —— Part 5: Closed, Solid Sculpted Leather Oxford Shoes (NO toe pinhole) ——
  function buildShoePart(side) {
    const cx = side * 0.088;
    const fIdx = side < 0 ? IDX.footL : IDX.footR;
    const toeIdx = side < 0 ? IDX.toeL : IDX.toeR;
    const shoeSlices = [
      { z: -0.064, rx: 0.022, yBot: 0.004, yTop: 0.065 },
      { z: -0.032, rx: 0.041, yBot: 0.000, yTop: 0.078 },
      { z: 0.025, rx: 0.043, yBot: 0.002, yTop: 0.064 },
      { z: 0.085, rx: 0.044, yBot: 0.001, yTop: 0.048 },
      { z: 0.135, rx: 0.036, yBot: 0.003, yTop: 0.032 },
      { z: 0.158, rx: 0.018, yBot: 0.007, yTop: 0.022 },
      { z: 0.165, rx: 0.002, yBot: 0.011, yTop: 0.014 }, // closed rounded toe cap
    ];
    const radialSegs = 18;
    const positions = [], uvs = [], skinIndices = [], skinWeights = [], indices = [];
    for (let r = 0; r < shoeSlices.length; r++) {
      const sl = shoeSlices[r];
      const yMid = (sl.yBot + sl.yTop) * 0.5;
      const ry = (sl.yTop - sl.yBot) * 0.5;
      const wToe = smoothstep(0.06, 0.12, sl.z);
      for (let s = 0; s <= radialSegs; s++) {
        const a = (s / radialSegs) * Math.PI * 2;
        const px = cx + Math.cos(a) * sl.rx;
        let py = yMid + Math.sin(a) * ry;
        if (Math.sin(a) < -0.3) py = sl.yBot;
        positions.push(px, py, sl.z);
        uvs.push(s / radialSegs, r / (shoeSlices.length - 1));
        addSkinWeights(skinWeights, skinIndices, [[fIdx, 1 - wToe], [toeIdx, wToe]]);
      }
    }
    const stride = radialSegs + 1;
    for (let r = 0; r < shoeSlices.length - 1; r++) {
      for (let s = 0; s < radialSegs; s++) {
        const a = r * stride + s, b = a + 1, c = a + stride, d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
    // Cap back heel & front toe
    const heelC = positions.length / 3;
    positions.push(cx, 0.035, -0.065); uvs.push(0.5, 0);
    addSkinWeights(skinWeights, skinIndices, [[fIdx, 1]]);
    for (let s = 0; s < radialSegs; s++) indices.push(heelC, s + 1, s);

    const toeBase = (shoeSlices.length - 1) * stride;
    const toeC = positions.length / 3;
    positions.push(cx, 0.012, 0.166); uvs.push(0.5, 1);
    addSkinWeights(skinWeights, skinIndices, [[toeIdx, 1]]);
    for (let s = 0; s < radialSegs; s++) indices.push(toeC, toeBase + s, toeBase + s + 1);

    return { positions, uvs, skinIndices, skinWeights, indices, materialIndex: 3 };
  }

  const beltPart = loftAnatomicalPart({
    radialSegs: 32,
    materialIndex: 4,
    rings: [0.920, 0.948].map((y) => ({
      eval: (a) => new THREE.Vector3(Math.cos(a) * 0.149, y, -0.002 + Math.sin(a) * 0.107),
    })),
    boneWeightFn: () => [[IDX.hips, 1]],
  });

  // —— Part 6: Proportionally Sized Sculpted Head (sits naturally at y=1.635, chin 1.515) ——
  function buildHeadPart() {
    const latSegs = 32, lonSegs = 40;
    const positions = [], uvs = [], skinIndices = [], skinWeights = [], indices = [];
    const cy = 1.638, cz = 0.008;

    for (let i = 0; i <= latSegs; i++) {
      const v = 1 - i / latSegs;
      const theta = (i / latSegs) * Math.PI;
      const st = Math.sin(theta), ct = Math.cos(theta);

      for (let j = 0; j <= lonSegs; j++) {
        const u = j / lonSegs;
        const phi = (u - 0.5) * Math.PI * 2;
        const sp = Math.sin(phi), cp = Math.cos(phi);

        let x = st * sp * 0.096;
        let y = ct * 0.123;
        let z = st * cp * 0.106;
        const front = Math.max(0, cp);

        if (y < 0.0) {
          const jt = Math.min(1, -y / 0.120);
          x *= 1 - jt * 0.35;
          z = z > 0 ? z * (1 - jt * 0.12) + jt * 0.008 : z * (1 - jt * 0.25);
        }
        if (y > 0.0 && y < 0.068 && Math.abs(sp) > 0.72) x *= 0.94;
        if (front > 0.65 && y > 0.012 && y < 0.038) {
          z += Math.sin(((y - 0.012) / 0.026) * Math.PI) * Math.pow(front, 2) * 0.007;
        }
        const eyeDistL = Math.hypot(sp + 0.34, (y - 0.002) / 0.11);
        const eyeDistR = Math.hypot(sp - 0.34, (y - 0.002) / 0.11);
        z -= Math.max(Math.exp(-eyeDistL * eyeDistL * 18), Math.exp(-eyeDistR * eyeDistR * 18)) * front * 0.008;

        const cheekL = Math.exp(-Math.pow(sp + 0.52, 2) * 14 - Math.pow((y + 0.018) / 0.04, 2));
        const cheekR = Math.exp(-Math.pow(sp - 0.52, 2) * 14 - Math.pow((y + 0.018) / 0.04, 2));
        z += (cheekL + cheekR) * front * 0.008;

        const noseMask = Math.exp(-sp * sp * 60) * front;
        if (y > -0.028 && y < 0.024) {
          const nt = (0.024 - y) / 0.052;
          z += noseMask * Math.sin(Math.min(1, nt) * Math.PI * 0.82) * 0.022;
        }
        if (y > -0.068 && y < -0.038) {
          z += Math.exp(-sp * sp * 28) * front * Math.sin(((y + 0.068) / 0.030) * Math.PI) * 0.008;
        }
        if (y < -0.078 && y > -0.116) {
          z += Math.exp(-sp * sp * 20) * front * Math.sin(((-0.078 - y) / 0.038) * Math.PI) * 0.009;
        }

        const wy = cy + y, wz = cz + z;
        positions.push(x, wy, wz);
        uvs.push(u, v);
        const wHead = smoothstep(1.50, 1.56, wy);
        addSkinWeights(skinWeights, skinIndices, [[IDX.head, wHead], [IDX.neck, 1 - wHead]]);
      }
    }

    const stride = lonSegs + 1;
    for (let i = 0; i < latSegs; i++) {
      for (let j = 0; j < lonSegs; j++) {
        const a = i * stride + j, b = a + 1, c = a + stride, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    return { positions, uvs, skinIndices, skinWeights, indices, materialIndex: 5 };
  }

  // —— Part 7: Full Natural Hair Wrapping Crown, Temples & Back Nape ——
  function buildHairPart() {
    const latSegs = 18, lonSegs = 34;
    const positions = [], uvs = [], skinIndices = [], skinWeights = [], indices = [];
    const cy = 1.639, cz = 0.006;

    for (let i = 0; i <= latSegs; i++) {
      const tLat = i / latSegs;
      const v = 1 - tLat;
      for (let j = 0; j <= lonSegs; j++) {
        const u = j / lonSegs;
        const phi = (u - 0.5) * Math.PI * 2;
        const sp = Math.sin(phi), cp = Math.cos(phi);

        // Hugs temples (0.47*PI) & back nape (0.60*PI), stays above forehead (0.33*PI)
        const frontFactor = Math.max(0, cp);
        const backFactor = Math.max(0, -cp);
        const sideFactor = Math.pow(Math.abs(sp), 1.4);
        const thetaMax = (0.33 * frontFactor + 0.60 * backFactor + 0.47 * sideFactor)
          / Math.max(0.001, frontFactor + backFactor + sideFactor);

        const theta = tLat * Math.PI * thetaMax;
        const st = Math.sin(theta), ct = Math.cos(theta);

        let x = st * sp * 0.100;
        let y = ct * 0.128;
        let z = st * cp * 0.110;

        // Subtle thick styled top volume without pinching
        if (cp > -0.2 && theta < 0.85) {
          y += 0.007 * (0.5 + 0.5 * cp) * Math.sin((theta / 0.85) * Math.PI);
        }

        positions.push(x, cy + y, cz + z);
        uvs.push(u, v);
        addSkinWeights(skinWeights, skinIndices, [[IDX.head, 1]]);
      }
    }
    const stride = lonSegs + 1;
    for (let i = 0; i < latSegs; i++) {
      for (let j = 0; j < lonSegs; j++) {
        const a = i * stride + j, b = a + 1, c = a + stride, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    return { positions, uvs, skinIndices, skinWeights, indices, materialIndex: 6 };
  }

  const parts = [
    torsoPart,
    neckPart,
    hipBasePart,
    buildLegPart(-1),
    buildLegPart(1),
    ...buildArmAndHandParts(-1),
    ...buildArmAndHandParts(1),
    buildShoePart(-1),
    buildShoePart(1),
    beltPart,
    buildHeadPart(),
    buildHairPart(),
  ];

  const materials = [teeMat, skinMat, chinoMat, shoeMat, beltMat, faceMat, hairMat];
  const skinnedMesh = mergeSkinnedParts(parts, materials, skeleton, B.hips);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), skinMat);
    ear.scale.set(0.38, 1.12, 0.65);
    ear.position.set(s * 0.093, 0.072, 0.002);
    B.head.add(ear);
  }

  const group = new THREE.Group();
  group.add(skinnedMesh);
  return { group, bones: B, skeleton };
}
