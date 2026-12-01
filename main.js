import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { PYRAMID_THEMES } from './themes-data.js';
import { buildMoroccanMosqueScene } from './mosque-scene.js';

// --- Respect user reduced motion preference ---
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let prefersReducedMotion = reducedMotionQuery.matches;

// --- DOM References ---
const container = document.getElementById('scene-container');
const loaderEl = document.getElementById('loader');
const btnToggleRotation = document.getElementById('btn-toggle-rotation');
const rotationIcon = document.getElementById('rotation-icon');
const rotationLabel = document.getElementById('rotation-label');
const btnToggleLabels = document.getElementById('btn-toggle-labels');
const btnResetCamera = document.getElementById('btn-reset-camera');
const btnOpenIndex = document.getElementById('btn-open-index');
const quickPillsEl = document.getElementById('quick-pills');

const analysisDialog = document.getElementById('analysis-dialog');
const modalTierBadge = document.getElementById('modal-tier-badge');
const modalLevelTag = document.getElementById('modal-level-tag');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const btnCloseModalX = document.getElementById('btn-close-modal-x');
const btnReturnMosque = document.getElementById('btn-return-mosque');
const btnPrevTheme = document.getElementById('btn-prev-theme');
const btnNextTheme = document.getElementById('btn-next-theme');

const indexDialog = document.getElementById('index-dialog');
const indexListEl = document.getElementById('index-list');
const btnCloseIndex = document.getElementById('btn-close-index');

// --- Modern Web Guidance: Top-Layer Exit Fallback & Light-Dismiss Fallback ---
let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

async function closeTopLayer(dialogEl) {
  if (!dialogEl.open) return;
  if (!supportsTopLayerExit()) {
    dialogEl.setAttribute('data-closing', '');
    const animations = dialogEl.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 400))
      ]);
    }
    if (!dialogEl.hasAttribute('data-closing')) return;
    dialogEl.removeAttribute('data-closing');
  }
  dialogEl.close();
}

function attachDialogFallbacks(dialogEl, onClosed) {
  // Intercept cancel (Esc) to keep exit animation smooth
  dialogEl.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeTopLayer(dialogEl);
  });

  // Fallback for browsers without <dialog closedby="any"> (e.g. Safari)
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const isOutside = (e) => {
      const r = dialogEl.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    dialogEl.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e);
    });
    dialogEl.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) {
        closeTopLayer(dialogEl);
      }
    });
  }

  dialogEl.addEventListener('close', () => {
    dialogEl.returnValue = '';
    if (onClosed) onClosed();
  });
}

// --- Three.js Core Setup ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040914);
scene.fog = new THREE.FogExp2(0x040914, 0.017);

function getDefaultCameraState() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  if (aspect < 0.85) {
    // Portrait / mobile: pull back slightly so minaret + labels fit cleanly
    return {
      pos: new THREE.Vector3(3.2, 10.2, 26.5),
      target: new THREE.Vector3(-0.6, 4.7, 0)
    };
  }
  return {
    pos: new THREE.Vector3(6.8, 9.4, 18.8),
    target: new THREE.Vector3(-0.5, 4.5, 0)
  };
}

const initialCam = getDefaultCameraState();
const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / Math.max(1, window.innerHeight),
  0.1,
  180
);
camera.position.copy(initialCam.pos);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.domElement.className = 'block w-full h-full outline-none';
container.prepend(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.className = 'css2d-layer';
container.appendChild(labelRenderer.domElement);

// --- OrbitControls ---
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(initialCam.target);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.maxPolarAngle = Math.PI / 2 - 0.04; // Prevent clipping below ground grid
controls.minPolarAngle = 0.16;
controls.minDistance = 7.5;
controls.maxDistance = 40;
controls.enablePan = false;
controls.autoRotateSpeed = 0.45;

// State
let isMotionEnabled = !prefersReducedMotion;
let labelsVisible = true;
let hoveredTierIndex = -1;
let activeTierIndex = -1;
let isDragging = false;
let cameraAnim = null;

function syncRotationButtonUI() {
  const autoRotateNow = isMotionEnabled && hoveredTierIndex === -1 && !analysisDialog.open && !indexDialog.open && !cameraAnim;
  controls.autoRotate = autoRotateNow;
  rotationIcon.textContent = isMotionEnabled ? '⏸' : '▶';
  rotationLabel.textContent = isMotionEnabled ? 'إيقاف الدوران' : 'تشغيل الدوران';
}

syncRotationButtonUI();

reducedMotionQuery.addEventListener('change', (e) => {
  prefersReducedMotion = e.matches;
  isMotionEnabled = !prefersReducedMotion;
  syncRotationButtonUI();
});

// --- Build 3D Mosque & 7-Tier Stepped Pyramid ---
const mosqueWorld = buildMoroccanMosqueScene(scene, PYRAMID_THEMES, {
  onHoverTier: (idx) => setHoveredTier(idx),
  onSelectTier: (idx) => focusAndOpenTier(idx)
});

// --- Hover & Selection Highlighting ---
function setHoveredTier(index) {
  if (analysisDialog.open || indexDialog.open) {
    index = -1;
  }
  if (hoveredTierIndex === index) return;
  hoveredTierIndex = index;

  mosqueWorld.tierObjects.forEach((tier, i) => {
    const isHot = i === hoveredTierIndex || i === activeTierIndex;
    tier.targetScale = i === hoveredTierIndex ? 1.065 : 1.0;
    tier.targetEmissiveIntensity = isHot ? 1.6 : tier.baseEmissiveIntensity;
    tier.edgesMat.color.copy(isHot ? tier.hoverEdgeColor : tier.baseEdgeColor);
    tier.rimMat.opacity = isHot ? 0.85 : 0.35;
    tier.badgeEl.classList.toggle('is-hovered', i === hoveredTierIndex);
  });

  document.body.style.cursor = hoveredTierIndex !== -1 ? 'pointer' : '';
  syncRotationButtonUI();
}

// --- Smooth Camera Zoom Animation ---
function animateCameraTo(targetPos, targetLookAt, durationMs, onComplete) {
  const duration = prefersReducedMotion ? 60 : durationMs;
  cameraAnim = {
    startPos: camera.position.clone(),
    endPos: targetPos.clone(),
    startTarget: controls.target.clone(),
    endTarget: targetLookAt.clone(),
    startTime: performance.now(),
    duration,
    onComplete
  };
  syncRotationButtonUI();
}

function resetCameraToMosque() {
  activeTierIndex = -1;
  setHoveredTier(-1);
  updateQuickPillsActive(-1);
  const def = getDefaultCameraState();
  animateCameraTo(def.pos, def.target, 820, () => {
    syncRotationButtonUI();
  });
}

function focusAndOpenTier(index, immediateModal = false) {
  if (index < 0 || index >= PYRAMID_THEMES.length) return;
  activeTierIndex = index;
  updateQuickPillsActive(index);

  const tier = mosqueWorld.tierObjects[index];
  const center = tier.worldCenter.clone();
  const zoomDist = tier.width * 0.85 + 6.8;

  // Frame the tier from an elevated front-right perspective
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const mobileFactor = aspect < 0.85 ? 1.25 : 1.0;
  const targetCamPos = new THREE.Vector3(
    center.x + zoomDist * 0.42 * mobileFactor,
    center.y + 1.55,
    center.z + zoomDist * 0.92 * mobileFactor
  );

  // Highlight active tier
  setHoveredTier(-1);
  tier.targetEmissiveIntensity = 1.65;
  tier.edgesMat.color.copy(tier.hoverEdgeColor);
  tier.rimMat.opacity = 0.88;

  if (immediateModal) {
    animateCameraTo(targetCamPos, center, 500, null);
    renderThemeModal(index);
    return;
  }

  animateCameraTo(targetCamPos, center, 760, () => {
    renderThemeModal(index);
    syncRotationButtonUI();
  });
}

// --- Render Literary Analysis Modal ---
function renderThemeModal(index) {
  const theme = PYRAMID_THEMES[index];
  if (!theme) return;

  const isCyan = theme.accent === 'cyan';
  modalTierBadge.textContent = `الطبقة ${theme.arabicNum} من ٧`;
  modalTierBadge.className = isCyan
    ? 'inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold bg-sky-500/20 text-sky-200 border border-sky-400/45'
    : 'inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-200 border border-amber-400/45';

  modalLevelTag.textContent = theme.levelTag;
  modalTitle.textContent = theme.title;

  const pointsHtml = theme.analysisPoints
    .map(
      (pt) => `
      <article class="rounded-2xl bg-white/[0.035] border border-white/10 p-4 hover:border-amber-400/30 transition-colors">
        <h3 class="text-sm sm:text-base font-bold text-amber-200 mb-1.5 flex items-center gap-2">
          <span class="text-sky-400 text-xs" aria-hidden="true">◆</span>
          <span>${pt.heading}</span>
        </h3>
        <p class="text-sm text-slate-200/90 leading-relaxed">${pt.body}</p>
      </article>
    `
    )
    .join('');

  const charsHtml = theme.charactersAndPlaces
    .map(
      (item) =>
        `<span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-sky-500/15 text-sky-200 border border-sky-400/30">${item}</span>`
    )
    .join('');

  const stylesHtml = theme.stylisticDevices
    .map(
      (item) =>
        `<li class="flex items-start gap-2 text-xs sm:text-sm text-slate-300"><span class="text-amber-400 mt-0.5" aria-hidden="true">✦</span><span>${item}</span></li>`
    )
    .join('');

  modalBody.innerHTML = `
    <p class="text-sm sm:text-base text-slate-200 leading-relaxed bg-gradient-to-l from-amber-500/10 to-transparent p-4 rounded-2xl border-r-4 border-amber-400">
      ${theme.overview}
    </p>

    <blockquote class="font-amiri text-base sm:text-lg text-amber-100/95 bg-[#040a18]/80 border border-amber-400/25 rounded-2xl px-5 py-4 leading-loose shadow-inner">
      ${theme.quote}
    </blockquote>

    <section aria-label="محاور التحليل التفصيلي" class="grid grid-cols-1 gap-3">
      ${pointsHtml}
    </section>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <section class="rounded-2xl bg-white/[0.03] border border-white/10 p-4">
        <h3 class="text-sm font-bold text-sky-300 mb-2.5">الشخصيات والأمكنة المحورية</h3>
        <div class="flex flex-wrap gap-2">
          ${charsHtml}
        </div>
      </section>

      <section class="rounded-2xl bg-white/[0.03] border border-white/10 p-4">
        <h3 class="text-sm font-bold text-amber-300 mb-2.5">الخصائص الأسلوبية والفنية</h3>
        <ul class="space-y-1.5">
          ${stylesHtml}
        </ul>
      </section>
    </div>

    <section class="rounded-2xl bg-gradient-to-l from-sky-500/15 via-amber-500/10 to-transparent border border-sky-400/30 p-4">
      <h3 class="text-sm font-extrabold text-amber-200 mb-1">خلاصة تركيبية للتلميذ</h3>
      <p class="text-sm text-slate-100 leading-relaxed">${theme.takeaway}</p>
    </section>
  `;

  modalBody.scrollTop = 0;

  btnPrevTheme.disabled = index === 0;
  btnNextTheme.disabled = index === PYRAMID_THEMES.length - 1;

  if (!analysisDialog.open) {
    analysisDialog.showModal();
  }
  syncRotationButtonUI();
}

// --- Populate Quick Pills & Index Drawer ---
function updateQuickPillsActive(activeIdx) {
  const buttons = quickPillsEl.querySelectorAll('button[data-tier]');
  buttons.forEach((btn) => {
    const idx = Number(btn.dataset.tier);
    const isActive = idx === activeIdx;
    btn.classList.toggle('bg-amber-400', isActive);
    btn.classList.toggle('text-[#040914]', isActive);
    btn.classList.toggle('border-amber-200', isActive);
    btn.classList.toggle('bg-white/5', !isActive);
    btn.classList.toggle('text-amber-100', !isActive);
  });
}

PYRAMID_THEMES.forEach((theme, idx) => {
  // Bottom quick pill
  const pill = document.createElement('button');
  pill.type = 'button';
  pill.dataset.tier = String(idx);
  pill.title = theme.title;
  pill.className =
    'shrink-0 px-2.5 py-1 rounded-full text-xs font-bold border border-amber-400/30 bg-white/5 text-amber-100 hover:bg-amber-400/20 transition-colors cursor-pointer';
  pill.textContent = `${theme.arabicNum}. ${theme.title.split('(')[0].trim()}`;
  pill.addEventListener('click', () => focusAndOpenTier(idx));
  quickPillsEl.appendChild(pill);

  // Index modal item
  const itemBtn = document.createElement('button');
  itemBtn.type = 'button';
  itemBtn.className =
    'w-full text-right p-3.5 rounded-2xl bg-white/[0.04] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/45 transition-all flex items-center justify-between gap-3 cursor-pointer group';
  itemBtn.innerHTML = `
    <div class="flex items-center gap-3">
      <span class="h-9 w-9 shrink-0 rounded-xl flex items-center justify-center font-extrabold text-sm ${
        theme.accent === 'cyan'
          ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
          : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
      }">${theme.arabicNum}</span>
      <div>
        <div class="font-bold text-sm sm:text-base text-slate-100 group-hover:text-amber-200 transition-colors">${theme.title}</div>
        <div class="text-xs text-slate-400 mt-0.5">${theme.subtitle}</div>
      </div>
    </div>
    <span class="text-amber-300/70 group-hover:text-amber-300 text-sm" aria-hidden="true">←</span>
  `;
  itemBtn.addEventListener('click', async () => {
    await closeTopLayer(indexDialog);
    focusAndOpenTier(idx);
  });
  indexListEl.appendChild(itemBtn);
});

// --- Raycasting on Canvas ---
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };

function updatePointerNDC(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
}

function pickTierAt(clientX, clientY) {
  updatePointerNDC(clientX, clientY);
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(mosqueWorld.interactiveMeshes, false);
  if (hits.length > 0) {
    return hits[0].object.userData.tierIndex;
  }
  return -1;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  isDragging = true;
  pointerDownPos = { x: e.clientX, y: e.clientY };
  // Cancel active camera tween if user grabs controls
  cameraAnim = null;
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (isDragging || analysisDialog.open || indexDialog.open) return;
  const hitIdx = pickTierAt(e.clientX, e.clientY);
  setHoveredTier(hitIdx);
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  isDragging = false;
  if (dist < 6 && !analysisDialog.open && !indexDialog.open) {
    const hitIdx = pickTierAt(e.clientX, e.clientY);
    if (hitIdx !== -1) {
      focusAndOpenTier(hitIdx);
    }
  }
});

renderer.domElement.addEventListener('pointerleave', () => {
  isDragging = false;
  setHoveredTier(-1);
});

// --- HUD & Modal Event Wiring ---
btnToggleRotation.addEventListener('click', () => {
  isMotionEnabled = !isMotionEnabled;
  syncRotationButtonUI();
});

btnToggleLabels.addEventListener('click', () => {
  labelsVisible = !labelsVisible;
  container.classList.toggle('labels-hidden', !labelsVisible);
  btnToggleLabels.setAttribute('aria-pressed', String(labelsVisible));
});

btnResetCamera.addEventListener('click', () => {
  resetCameraToMosque();
});

btnOpenIndex.addEventListener('click', () => {
  indexDialog.showModal();
  syncRotationButtonUI();
});

btnCloseIndex.addEventListener('click', () => closeTopLayer(indexDialog));

btnCloseModalX.addEventListener('click', () => closeTopLayer(analysisDialog));
btnReturnMosque.addEventListener('click', () => closeTopLayer(analysisDialog));

btnPrevTheme.addEventListener('click', () => {
  if (activeTierIndex > 0) {
    focusAndOpenTier(activeTierIndex - 1, true);
  }
});

btnNextTheme.addEventListener('click', () => {
  if (activeTierIndex < PYRAMID_THEMES.length - 1) {
    focusAndOpenTier(activeTierIndex + 1, true);
  }
});

attachDialogFallbacks(analysisDialog, () => {
  resetCameraToMosque();
});

attachDialogFallbacks(indexDialog, () => {
  syncRotationButtonUI();
});

// --- Resize Handler ---
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  labelRenderer.setSize(w, h);
});

// --- Animation Loop ---
const clock = new THREE.Clock();
let firstFrameRendered = false;

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function animate(now) {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // Handle smooth camera zoom transition
  if (cameraAnim) {
    const progress = Math.min(1, (now - cameraAnim.startTime) / cameraAnim.duration);
    const eased = easeInOutCubic(progress);
    camera.position.lerpVectors(cameraAnim.startPos, cameraAnim.endPos, eased);
    controls.target.lerpVectors(cameraAnim.startTarget, cameraAnim.endTarget, eased);

    if (progress >= 1) {
      const done = cameraAnim.onComplete;
      cameraAnim = null;
      if (done) done();
    }
  }

  controls.update();
  mosqueWorld.update(dt, elapsed, isMotionEnabled);

  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);

  if (!firstFrameRendered) {
    firstFrameRendered = true;
    loaderEl.classList.add('opacity-0', 'pointer-events-none');
    setTimeout(() => {
      loaderEl.remove();
    }, 550);
  }
}

requestAnimationFrame(animate);
