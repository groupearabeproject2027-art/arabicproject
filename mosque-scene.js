import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

/**
 * Creates a soft radial glow texture on an offscreen canvas for stars,
 * light beams, and the luminous entrance pathway.
 */
function createGlowTexture(innerColor, midColor, outerColor = 'rgba(4,9,20,0)') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.35, midColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Creates a vertical alpha-fade gradient texture for the apex light beam
 * and the ground pathway.
 */
function createLinearFadeTexture(stops) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a Moroccan pointed horseshoe arch THREE.Shape centered at x=0, base at y=0.
 */
function createMoroccanArchShape(width, height) {
  const halfW = width / 2;
  const springY = height * 0.56;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(-halfW, springY);
  // Horseshoe pinch and pointed crown
  shape.bezierCurveTo(-halfW * 1.08, height * 0.78, -halfW * 0.45, height * 0.94, 0, height);
  shape.bezierCurveTo(halfW * 0.45, height * 0.94, halfW * 1.08, height * 0.78, halfW, springY);
  shape.lineTo(halfW, 0);
  shape.closePath();
  return shape;
}

/**
 * Builds a glowing Moroccan arched window (cyan pane + golden/cyan frame).
 */
function createArchedWindow(width, height, glowColor = 0x38bdf8, frameColor = 0xf59e0b) {
  const group = new THREE.Group();

  const innerShape = createMoroccanArchShape(width, height);
  const paneGeo = new THREE.ShapeGeometry(innerShape, 18);
  const paneMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 1.55,
    roughness: 0.2,
    metalness: 0.1,
    side: THREE.DoubleSide
  });
  const pane = new THREE.Mesh(paneGeo, paneMat);
  group.add(pane);

  // Outer glowing arch outline
  const points = innerShape.getPoints(24).map((p) => new THREE.Vector3(p.x * 1.12, p.y * 1.05 - 0.02, 0.02));
  points.push(points[0].clone());
  const outlineGeo = new THREE.BufferGeometry().setFromPoints(points);
  const outlineMat = new THREE.LineBasicMaterial({
    color: frameColor,
    transparent: true,
    opacity: 0.92
  });
  const outline = new THREE.Line(outlineGeo, outlineMat);
  group.add(outline);

  // Delicate vertical mullion bar inside window
  const mullionGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0.04, 0.025),
    new THREE.Vector3(0, height * 0.85, 0.025)
  ]);
  const mullion = new THREE.Line(
    mullionGeo,
    new THREE.LineBasicMaterial({ color: 0x040914, transparent: true, opacity: 0.65 })
  );
  group.add(mullion);

  return group;
}

/**
 * Adds a box with dark architectural body + neon wireframe edges.
 */
function createNeonBlock(width, height, depth, bodyColor, edgeColor, edgeOpacity = 0.9) {
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(width, height, depth);
  const mat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.45,
    metalness: 0.55,
    emissive: 0x050e21,
    emissiveIntensity: 0.4
  });
  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);

  const edgesGeo = new THREE.EdgesGeometry(geo);
  const edgesMat = new THREE.LineBasicMaterial({
    color: edgeColor,
    transparent: true,
    opacity: edgeOpacity
  });
  const edges = new THREE.LineSegments(edgesGeo, edgesMat);
  group.add(edges);

  return { group, mesh, edges, edgesMat, mat };
}

/**
 * Builds Moroccan crenellations (merlons / شرفات) along a rectangular perimeter.
 */
function createCrenellations(width, depth, yPos, color = 0xf59e0b) {
  const group = new THREE.Group();
  const merlonMat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.78 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x091630, roughness: 0.5, metalness: 0.5 });

  const step = 0.75;
  const merlonGeo = new THREE.BoxGeometry(0.28, 0.24, 0.14);
  const merlonEdge = new THREE.EdgesGeometry(merlonGeo);

  const placeMerlon = (x, z, rotY = 0) => {
    const m = new THREE.Mesh(merlonGeo, bodyMat);
    m.position.set(x, yPos + 0.12, z);
    m.rotation.y = rotY;
    const e = new THREE.LineSegments(merlonEdge, merlonMat);
    m.add(e);
    group.add(m);
  };

  for (let x = -width / 2 + 0.4; x <= width / 2 - 0.4; x += step) {
    placeMerlon(x, depth / 2 - 0.08, 0);
    placeMerlon(x, -depth / 2 + 0.08, 0);
  }
  for (let z = -depth / 2 + 0.6; z <= depth / 2 - 0.6; z += step) {
    placeMerlon(width / 2 - 0.08, z, Math.PI / 2);
    placeMerlon(-width / 2 + 0.08, z, Math.PI / 2);
  }

  return group;
}

/**
 * Constructs the full 3D environment: floor, particles, Moroccan mosque,
 * minaret, 7-tier interactive pyramid dome, light beam, and CSS2D labels.
 */
export function buildMoroccanMosqueScene(scene, themes, handlers) {
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  // --- 1. Atmosphere & Lighting ---
  const ambientLight = new THREE.AmbientLight(0x1d3557, 1.35);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x040914, 0.75);
  scene.add(hemiLight);

  const rimDirLight = new THREE.DirectionalLight(0xfef08a, 1.15);
  rimDirLight.position.set(12, 22, 14);
  scene.add(rimDirLight);

  const cyanDirLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
  cyanDirLight.position.set(-14, 12, -10);
  scene.add(cyanDirLight);

  // --- 2. Ground Plane & Perspective Grid Floor ---
  const groundGeo = new THREE.CircleGeometry(75, 64);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x040914,
    roughness: 0.82,
    metalness: 0.2
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  rootGroup.add(ground);

  const gridHelper = new THREE.GridHelper(70, 52, 0x38bdf8, 0x0e2444);
  gridHelper.position.y = 0.004;
  if (Array.isArray(gridHelper.material)) {
    gridHelper.material.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.25;
    });
  } else {
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.25;
  }
  rootGroup.add(gridHelper);

  // Sacred glowing ring around the mosque base
  const ringGeo = new THREE.RingGeometry(6.8, 6.95, 72);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide
  });
  const sanctuaryRing = new THREE.Mesh(ringGeo, ringMat);
  sanctuaryRing.rotation.x = -Math.PI / 2;
  sanctuaryRing.position.y = 0.012;
  rootGroup.add(sanctuaryRing);

  // --- 3. Main Rectangular Prayer Hall ---
  const hallW = 8.6;
  const hallH = 3.4;
  const hallD = 6.8;

  // Plinth base
  const plinth = createNeonBlock(hallW + 0.6, 0.26, hallD + 0.6, 0x071126, 0xf59e0b, 0.75);
  plinth.group.position.set(0, 0.13, 0);
  rootGroup.add(plinth.group);

  // Main prayer hall body
  const hall = createNeonBlock(hallW, hallH, hallD, 0x08152e, 0xf59e0b, 0.95);
  hall.group.position.set(0, hallH / 2 + 0.26, 0);
  rootGroup.add(hall.group);

  // Secondary pale-gold cornice trim near roof
  const roofTrim = createNeonBlock(hallW + 0.18, 0.16, hallD + 0.18, 0x0b1c3d, 0xfef08a, 0.85);
  roofTrim.group.position.set(0, hallH + 0.26, 0);
  rootGroup.add(roofTrim.group);

  // Roof crenellations
  rootGroup.add(createCrenellations(hallW + 0.14, hallD + 0.14, hallH + 0.34, 0xf59e0b));

  // --- 4. Glowing Golden Main Entrance & Luminous Pathway ---
  const frontZ = hallD / 2 + 0.02;

  // Outer portal surround
  const portalFrame = createNeonBlock(2.55, 2.75, 0.35, 0x0b1c3c, 0xfef08a, 0.95);
  portalFrame.group.position.set(0, 1.375 + 0.26, frontZ + 0.12);
  rootGroup.add(portalFrame.group);

  // Bright glowing golden arched door
  const doorShape = createMoroccanArchShape(1.65, 2.25);
  const doorGeo = new THREE.ShapeGeometry(doorShape, 24);
  const doorMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
    roughness: 0.15,
    side: THREE.DoubleSide
  });
  const doorMesh = new THREE.Mesh(doorGeo, doorMat);
  doorMesh.position.set(0, 0.28, frontZ + 0.31);
  rootGroup.add(doorMesh);

  // Door arch golden wireframe outline
  const doorPoints = doorShape.getPoints(28).map((p) => new THREE.Vector3(p.x * 1.08, p.y * 1.04, 0.02));
  doorPoints.push(doorPoints[0].clone());
  const doorOutline = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(doorPoints),
    new THREE.LineBasicMaterial({ color: 0xfef08a })
  );
  doorOutline.position.copy(doorMesh.position);
  rootGroup.add(doorOutline);

  // Warm entrance light
  const doorLight = new THREE.PointLight(0xf59e0b, 4.5, 14, 1.5);
  doorLight.position.set(0, 1.6, frontZ + 1.4);
  rootGroup.add(doorLight);

  // Luminous golden pathway extending forward on the ground
  const pathLength = 13.5;
  const pathWidth = 1.9;
  const pathTex = createLinearFadeTexture([
    [0, 'rgba(254, 240, 138, 0.85)'],
    [0.25, 'rgba(245, 158, 11, 0.45)'],
    [0.7, 'rgba(245, 158, 11, 0.14)'],
    [1, 'rgba(4, 9, 20, 0)']
  ]);
  const pathGeo = new THREE.PlaneGeometry(pathWidth, pathLength);
  const pathMat = new THREE.MeshBasicMaterial({
    map: pathTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const pathway = new THREE.Mesh(pathGeo, pathMat);
  pathway.rotation.x = -Math.PI / 2;
  pathway.rotation.z = Math.PI; // Brightest at the mosque entrance
  pathway.position.set(0, 0.018, frontZ + pathLength / 2 + 0.15);
  rootGroup.add(pathway);

  // Crisp glowing side rails along the pathway
  [-pathWidth / 2, pathWidth / 2].forEach((xOffset) => {
    const railGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(xOffset, 0.022, frontZ + 0.15),
      new THREE.Vector3(xOffset, 0.022, frontZ + pathLength)
    ]);
    const rail = new THREE.Line(
      railGeo,
      new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.55 })
    );
    rootGroup.add(rail);
  });

  // --- 5. Illuminated Cyan Moroccan Arched Windows ---
  // Front facade windows
  [-3.25, -2.05, 2.05, 3.25].forEach((xPos) => {
    const win = createArchedWindow(0.72, 1.45, 0x38bdf8, 0xf59e0b);
    win.position.set(xPos, 1.25, frontZ);
    rootGroup.add(win);
  });

  // Back facade windows
  [-3.0, -1.5, 0, 1.5, 3.0].forEach((xPos) => {
    const win = createArchedWindow(0.72, 1.45, 0x38bdf8, 0xf59e0b);
    win.position.set(xPos, 1.25, -frontZ);
    win.rotation.y = Math.PI;
    rootGroup.add(win);
  });

  // Right & Left facade windows
  [-2.0, 0, 2.0].forEach((zPos) => {
    const winRight = createArchedWindow(0.72, 1.45, 0x38bdf8, 0xf59e0b);
    winRight.position.set(hallW / 2 + 0.02, 1.25, zPos);
    winRight.rotation.y = Math.PI / 2;
    rootGroup.add(winRight);

    const winLeft = createArchedWindow(0.72, 1.45, 0x38bdf8, 0xf59e0b);
    winLeft.position.set(-hallW / 2 - 0.02, 1.25, zPos);
    winLeft.rotation.y = -Math.PI / 2;
    rootGroup.add(winLeft);
  });

  // --- 6. Tall 3D Moroccan Minaret (الصومعة) on the Left Side ---
  const minaretGroup = new THREE.Group();
  minaretGroup.position.set(-6.15, 0, -0.5);
  rootGroup.add(minaretGroup);

  const minW = 1.9;
  const minH = 8.4;

  // Minaret plinth
  const minPlinth = createNeonBlock(minW + 0.35, 0.35, minW + 0.35, 0x071126, 0xf59e0b, 0.85);
  minPlinth.group.position.set(0, 0.175, 0);
  minaretGroup.add(minPlinth.group);

  // Minaret main square shaft
  const minShaft = createNeonBlock(minW, minH, minW, 0x08152e, 0xf59e0b, 0.95);
  minShaft.group.position.set(0, minH / 2 + 0.35, 0);
  minaretGroup.add(minShaft.group);

  // Decorative recessed cyan/gold geometric frame lines on shaft
  const sebkaFrame = createNeonBlock(minW + 0.04, minH * 0.62, minW + 0.04, 0x08152e, 0x38bdf8, 0.32);
  sebkaFrame.mesh.visible = false;
  sebkaFrame.group.position.set(0, minH * 0.56, 0);
  minaretGroup.add(sebkaFrame.group);

  // Vertically stacked glowing cyan arched windows on the minaret
  [2.5, 4.7, 6.7].forEach((yWin) => {
    // Front & back
    const wF = createArchedWindow(0.46, 0.95, 0x38bdf8, 0xfef08a);
    wF.position.set(0, yWin, minW / 2 + 0.02);
    minaretGroup.add(wF);

    const wB = createArchedWindow(0.46, 0.95, 0x38bdf8, 0xfef08a);
    wB.position.set(0, yWin, -minW / 2 - 0.02);
    wB.rotation.y = Math.PI;
    minaretGroup.add(wB);

    // Left & right sides
    const wL = createArchedWindow(0.46, 0.95, 0x38bdf8, 0xfef08a);
    wL.position.set(-minW / 2 - 0.02, yWin, 0);
    wL.rotation.y = -Math.PI / 2;
    minaretGroup.add(wL);

    const wR = createArchedWindow(0.46, 0.95, 0x38bdf8, 0xfef08a);
    wR.position.set(minW / 2 + 0.02, yWin, 0);
    wR.rotation.y = Math.PI / 2;
    minaretGroup.add(wR);
  });

  // Minaret balcony & crenellations
  const balconyY = minH + 0.35;
  const balcony = createNeonBlock(minW + 0.45, 0.3, minW + 0.45, 0x0b1c3d, 0xfef08a, 0.95);
  balcony.group.position.set(0, balconyY + 0.15, 0);
  minaretGroup.add(balcony.group);
  minaretGroup.add(createCrenellations(minW + 0.4, minW + 0.4, balconyY + 0.3, 0xfef08a));

  // Upper lantern (Qubba)
  const lanternH = 1.65;
  const lanternW = 1.15;
  const lanternY = balconyY + 0.3;
  const lantern = createNeonBlock(lanternW, lanternH, lanternW, 0x08152e, 0xf59e0b, 0.95);
  lantern.group.position.set(0, lanternY + lanternH / 2, 0);
  minaretGroup.add(lantern.group);

  // Cyan lantern windows
  [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((rotY) => {
    const lw = createArchedWindow(0.42, 0.85, 0x38bdf8, 0xfef08a);
    const offset = lanternW / 2 + 0.02;
    lw.position.set(Math.sin(rotY) * offset, lanternY + 0.35, Math.cos(rotY) * offset);
    lw.rotation.y = rotY;
    minaretGroup.add(lw);
  });

  // Lantern pyramid cap
  const capGeo = new THREE.ConeGeometry(lanternW * 0.72, 0.78, 4);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.8
  });
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.rotation.y = Math.PI / 4;
  capMesh.position.set(0, lanternY + lanternH + 0.39, 0);
  capMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(capGeo), new THREE.LineBasicMaterial({ color: 0xfef08a })));
  minaretGroup.add(capMesh);

  // Golden Spire (الجامور): rod + 3 diminishing golden spheres
  const spireBaseY = lanternY + lanternH + 0.78;
  const rodGeo = new THREE.CylinderGeometry(0.03, 0.045, 1.35, 10);
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.6,
    metalness: 0.85,
    roughness: 0.15
  });
  const rod = new THREE.Mesh(rodGeo, goldMat);
  rod.position.set(0, spireBaseY + 0.65, 0);
  minaretGroup.add(rod);

  [
    { y: spireBaseY + 0.25, r: 0.18 },
    { y: spireBaseY + 0.62, r: 0.13 },
    { y: spireBaseY + 0.92, r: 0.09 }
  ].forEach(({ y, r }) => {
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 16), goldMat);
    sphere.position.set(0, y, 0);
    minaretGroup.add(sphere);
  });

  const minaretLight = new THREE.PointLight(0x38bdf8, 2.8, 13, 1.5);
  minaretLight.position.set(0, lanternY + 0.5, 0);
  minaretGroup.add(minaretLight);

  // --- 7. 3D Stepped Pyramid Dome (7 Interactive Layers) ---
  const pyramidStartY = hallH + 0.34;
  const tierHeight = 0.6;
  const tierGap = 0.045;
  const totalTiers = themes.length; // 7
  const tierObjects = [];
  const interactiveMeshes = [];

  themes.forEach((theme, index) => {
    const progress = index / (totalTiers - 1); // 0 (bottom, largest) -> 1 (top, smallest)
    const width = THREE.MathUtils.lerp(6.8, 1.5, progress);
    const depth = THREE.MathUtils.lerp(5.4, 1.5, progress);
    const centerY = pyramidStartY + index * (tierHeight + tierGap) + tierHeight / 2;

    const isCyan = theme.accent === 'cyan';
    const baseEdgeColor = isCyan ? 0x38bdf8 : 0xf59e0b;
    const hoverEdgeColor = 0xfef08a;
    const baseEmissive = isCyan ? 0x0c4a6e : 0x78350f;

    const tierGroup = new THREE.Group();
    tierGroup.position.set(0, centerY, 0);
    rootGroup.add(tierGroup);

    const geo = new THREE.BoxGeometry(width, tierHeight, depth);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x0a1936,
      emissive: baseEmissive,
      emissiveIntensity: 0.42,
      roughness: 0.3,
      metalness: 0.65,
      transparent: true,
      opacity: 0.92
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData = { tierIndex: index, themeId: theme.id };
    tierGroup.add(mesh);
    interactiveMeshes.push(mesh);

    const edgesGeo = new THREE.EdgesGeometry(geo);
    const edgesMat = new THREE.LineBasicMaterial({
      color: baseEdgeColor,
      transparent: true,
      opacity: 0.95
    });
    const edges = new THREE.LineSegments(edgesGeo, edgesMat);
    tierGroup.add(edges);

    // Subtle glowing top rim strip on each tier
    const rimGeo = new THREE.BoxGeometry(width * 0.96, 0.04, depth * 0.96);
    const rimMat = new THREE.MeshBasicMaterial({
      color: baseEdgeColor,
      transparent: true,
      opacity: 0.35
    });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.y = tierHeight / 2 + 0.01;
    tierGroup.add(rim);

    // CSS2D Floating Badge (staggered left/right to prevent overlapping)
    const badgeEl = document.createElement('button');
    badgeEl.type = 'button';
    badgeEl.className = `tier-badge ${isCyan ? 'is-cyan' : ''}`;
    badgeEl.setAttribute('aria-label', `المحور ${theme.arabicNum}: ${theme.title}`);
    badgeEl.innerHTML = `<span class="tier-num">${theme.arabicNum}</span><span>${theme.title}</span>`;

    badgeEl.addEventListener('pointerenter', () => handlers.onHoverTier(index));
    badgeEl.addEventListener('pointerleave', () => handlers.onHoverTier(-1));
    badgeEl.addEventListener('click', (e) => {
      e.stopPropagation();
      handlers.onSelectTier(index);
    });

    const labelObj = new CSS2DObject(badgeEl);
    const sideSign = index % 2 === 0 ? 1 : -1;
    // Place badges cleanly outside the pyramid silhouette, staggered vertically & horizontally
    const badgeX = index === totalTiers - 1 ? 0 : sideSign * (width / 2 + 0.85);
    const badgeY = index === totalTiers - 1 ? 0.55 : 0;
    const badgeZ = index === totalTiers - 1 ? 0 : (index % 3 === 0 ? 0.45 : -0.2);
    labelObj.position.set(badgeX, badgeY, badgeZ);
    tierGroup.add(labelObj);

    tierObjects.push({
      index,
      theme,
      group: tierGroup,
      mesh,
      mat,
      edgesMat,
      rimMat,
      badgeEl,
      baseEdgeColor: new THREE.Color(baseEdgeColor),
      hoverEdgeColor: new THREE.Color(hoverEdgeColor),
      baseEmissiveIntensity: 0.42,
      targetEmissiveIntensity: 0.42,
      targetScale: 1,
      worldCenter: new THREE.Vector3(0, centerY, 0),
      width,
      depth
    });
  });

  // --- 8. Vertical Light Beam Rising from Top of the Pyramid ---
  const pyramidApexY = pyramidStartY + totalTiers * (tierHeight + tierGap);
  const beamHeight = 26;
  const beamFadeTex = createLinearFadeTexture([
    [0, 'rgba(254, 240, 138, 0.9)'],
    [0.2, 'rgba(245, 158, 11, 0.5)'],
    [0.65, 'rgba(56, 189, 248, 0.16)'],
    [1, 'rgba(4, 9, 20, 0)']
  ]);

  const innerBeamGeo = new THREE.CylinderGeometry(0.06, 0.42, beamHeight, 20, 1, true);
  const innerBeamMat = new THREE.MeshBasicMaterial({
    map: beamFadeTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const innerBeam = new THREE.Mesh(innerBeamGeo, innerBeamMat);
  innerBeam.position.set(0, pyramidApexY + beamHeight / 2 - 0.1, 0);
  rootGroup.add(innerBeam);

  const outerBeamGeo = new THREE.CylinderGeometry(0.22, 1.25, beamHeight, 24, 1, true);
  const outerBeamMat = new THREE.MeshBasicMaterial({
    map: beamFadeTex,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const outerBeam = new THREE.Mesh(outerBeamGeo, outerBeamMat);
  outerBeam.position.set(0, pyramidApexY + beamHeight / 2 - 0.1, 0);
  rootGroup.add(outerBeam);

  const apexLight = new THREE.PointLight(0xfef08a, 3.2, 18, 1.4);
  apexLight.position.set(0, pyramidApexY + 0.4, 0);
  rootGroup.add(apexLight);

  // --- 9. Floating Golden Dust Particles (Stars) ---
  const particleCount = 650;
  const positions = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  const speeds = new Float32Array(particleCount);

  const goldC1 = new THREE.Color(0xfef08a);
  const goldC2 = new THREE.Color(0xf59e0b);
  const cyanC = new THREE.Color(0x38bdf8);

  for (let i = 0; i < particleCount; i++) {
    const radius = 3.5 + Math.random() * 28;
    const angle = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = 0.25 + Math.random() * 23;
    positions[i * 3 + 2] = Math.sin(angle) * radius;

    speeds[i] = 0.12 + Math.random() * 0.32;

    const pick = Math.random();
    const c = pick < 0.55 ? goldC1 : pick < 0.85 ? goldC2 : cyanC;
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const starTex = createGlowTexture('rgba(255,255,255,1)', 'rgba(254,240,138,0.65)');
  const particleMat = new THREE.PointsMaterial({
    size: 0.34,
    map: starTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  rootGroup.add(particles);

  /**
   * Updates animated shaders/particles and smooth tier hover transitions per frame.
   */
  function update(dt, elapsed, animateMotion) {
    // Gentle vertical drift for golden dust particles
    if (animateMotion) {
      const posAttr = particleGeo.getAttribute('position');
      for (let i = 0; i < particleCount; i++) {
        let y = posAttr.getY(i) + speeds[i] * dt;
        if (y > 23.5) y = 0.25;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;

      // Subtle breathing pulse on the apex light beam and entrance light
      const pulse = 0.88 + Math.sin(elapsed * 1.8) * 0.12;
      outerBeamMat.opacity = 0.38 * pulse;
      apexLight.intensity = 3.0 * pulse;
      doorLight.intensity = 4.2 + Math.sin(elapsed * 2.2) * 0.4;
    }

    // Smooth hover/active interpolation on each pyramid tier
    const lerpFactor = Math.min(1, dt * 10);
    for (const t of tierObjects) {
      const currentScale = t.group.scale.x;
      const nextScale = THREE.MathUtils.lerp(currentScale, t.targetScale, lerpFactor);
      t.group.scale.set(nextScale, THREE.MathUtils.lerp(t.group.scale.y, t.targetScale, lerpFactor), nextScale);

      t.mat.emissiveIntensity = THREE.MathUtils.lerp(
        t.mat.emissiveIntensity,
        t.targetEmissiveIntensity,
        lerpFactor
      );
    }
  }

  return {
    rootGroup,
    tierObjects,
    interactiveMeshes,
    update
  };
}
