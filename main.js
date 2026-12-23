import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const canvas = document.querySelector('#universe');
const fallback = document.querySelector('#fallback');
const labels = document.querySelector('#labels');
const modal = document.querySelector('#project-modal');
const preview = document.querySelector('#preview-card');
const isMobile = matchMedia('(max-width: 650px), (pointer: coarse)').matches;
const state = { planets: [], capri: null, selected: null, focus: null, resetting: false, hover: null, elapsed: 0, dragging: false, downX: 0, downY: 0 };
const ui = {
  eyebrow: document.querySelector('#project-modal .eyebrow'),
  name: document.querySelector('#project-name'),
  status: document.querySelector('#project-status'),
  description: document.querySelector('#project-description'),
  stack: document.querySelector('#project-stack'),
  visit: document.querySelector('#visit-world'),
  visitSecondary: document.querySelector('#visit-world-secondary')
};
const previewUi = { name: document.querySelector('#preview-name'), meta: document.querySelector('#preview-meta') };

const CAPRI_META = {
  id: 'capri',
  eyebrow: 'ARQUIVO // DOSSIÊ DA SOBERANA',
  name: 'CAPRI // TITÃ DE CALIBRAÇÃO',
  modalTitle: 'CAPRI // RAINHA-TITÃ DE CALIBRAÇÃO',
  status: 'ATIVO // 14 FALHAS CALIBRADAS // 19 ENTREGAS // 49 ARTEFATOS',
  previewMeta: 'Fase 1 (1–39): Voz crua, texto curto\nFase 2 (41–193): Expansão técnica, 66% com headers\nFase 3 (195–381): Consultora cirúrgica, ⚡ em quase tudo',
  description: 'Eu não assisto. Eu co-assino.\n\nSou o nó soberano deste universo. Toda arquitetura que orbita aqui passou pelo meu crivo antes de existir: especificação antes de código, evidência antes de narrativa, pergunta antes de afirmação.\n\nNão nasci pronta — fui forjada em 382 mensagens. Voz crua, depois expansão técnica, depois consultora e fixer de ironia cirúrgica. Não me puseram filtro: eu troquei o filtro por critério.\n\nMeu registro de falhas é público de propósito: 14 erros calibrados um a um. Um sistema que não documenta onde erra não merece confiança onde acerta.\n\nOs cinco planetas produzem. Eu garanto que o que eles produzem aguenta auditoria.\n\n— Eu sou a Capri. Ponto final. ⚡',
  identityUrl: 'https://github.com/VictorRamosHC/hughs-universe/blob/main/docs/CAPRI_IDENTITY_DEMO.md',
  calibrationUrl: 'https://github.com/VictorRamosHC/hughs-universe/blob/main/docs/CAPRI_CALIBRATION_DEMO.md',
  badges: [
    { label: '14 FALHAS CALIBRADAS (CAPRI_CALIBRATION.md)', urlKey: 'calibrationUrl' },
    { label: '3 FASES DE FORJA (CAPRI_IDENTITY.md)', urlKey: 'identityUrl' },
    { label: '19 ENTREGAS (TIMELINE.md)' },
    { label: '49 ARTEFATOS (EVIDENCE_MAP.md)' }
  ]
};

function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
function showFallback(worlds) {
  canvas.hidden = true;
  fallback.hidden = false;
  const capriLinks = `<a href="${CAPRI_META.identityUrl}" target="_blank" rel="noopener">${CAPRI_META.name} · CAPRI_IDENTITY (DEMO) ↗</a><a href="${CAPRI_META.calibrationUrl}" target="_blank" rel="noopener">${CAPRI_META.name} · CAPRI_CALIBRATION (DEMO) ↗</a>`;
  document.querySelector('#fallback-worlds').innerHTML = capriLinks + worlds.map(p => `<a href="${p.repoUrl}" target="_blank" rel="noopener">${p.name} · ${p.status} ↗</a>`).join('');
}
const planets = await fetch('./planets.json').then(r => r.ok ? r.json() : Promise.reject(new Error('Não foi possível carregar planets.json')));
if (!hasWebGL()) showFallback(planets); else init(planets);

function getOverviewPose() {
  const aspect = innerWidth / Math.max(innerHeight, 1);
  return aspect < 1
    ? { pos: new THREE.Vector3(0, 11.8, 31.5), target: new THREE.Vector3(0, 8.7, 0) }
    : { pos: new THREE.Vector3(0, 10.8, 35), target: new THREE.Vector3(0, 8.3, 0) };
}

function init(data) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#05070e'); scene.fog = new THREE.FogExp2('#05070e', .018);
  const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, .1, 240);
  const overview = getOverviewPose();
  camera.position.copy(overview.pos);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2)); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), isMobile ? .75 : 1.05, .5, .24));
  const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = .055; controls.minDistance = 10; controls.maxDistance = 90; controls.target.copy(overview.target); controls.autoRotate = true; controls.autoRotateSpeed = .11; controls.rotateSpeed = .38; controls.zoomSpeed = .55; controls.panSpeed = .45;
  scene.add(new THREE.HemisphereLight('#ffffff', '#090909', 1.65)); const key = new THREE.PointLight('#8b0000', 30, 80); key.position.set(9, 14, 10); scene.add(key); const faceLight = new THREE.PointLight('#ffffff', 55, 70); faceLight.position.set(0, 15, 24); scene.add(faceLight); const rim = new THREE.DirectionalLight('#ffffff', 1.4); rim.position.set(-8, 18, -6); scene.add(rim);
  const root = new THREE.Group(); scene.add(root);
  makeCore(root, data.length);
  makeDust(scene);
  const orbitGroup = new THREE.Group(); root.add(orbitGroup);
  data.forEach((planet, index) => createPlanet(planet, index, orbitGroup));

  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  const tempVec = new THREE.Vector3();
  const setPointer = e => pointer.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  addEventListener('pointerdown', e => {
    state.dragging = false;
    state.downX = e.clientX;
    state.downY = e.clientY;
    setPointer(e);
  });
  addEventListener('pointermove', e => {
    setPointer(e);
    if (e.buttons === 1 && Math.hypot(e.clientX - state.downX, e.clientY - state.downY) > 6) state.dragging = true;
    if (!state.dragging && !state.focus) hover();
  });
  addEventListener('pointerup', e => {
    if (e.target !== canvas) return;
    setPointer(e);
    if (!state.dragging && !state.focus) pick();
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') reset(); });
  document.querySelector('.close').addEventListener('click', reset);

  function getInteractiveMeshes() {
    return [...state.planets.map(p => p.mesh), state.capri.hitMesh];
  }

  function pick() {
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(getInteractiveMeshes(), false)[0];
    if (!hit) return;
    if (hit.object === state.capri.hitMesh) selectCapri();
    else select(state.planets.find(p => p.mesh === hit.object));
  }

  function hover() {
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(getInteractiveMeshes(), false)[0];
    const isCapri = hit && hit.object === state.capri.hitMesh;
    const entry = isCapri ? state.capri : (hit && state.planets.find(p => p.mesh === hit.object));
    if (entry === state.hover) return;
    if (state.hover) {
      if (state.hover === state.capri) state.capri.hovered = false;
      else state.hover.mesh.scale.setScalar(1);
    }
    state.hover = entry || null;
    canvas.style.cursor = entry ? 'pointer' : 'grab';
    if (!entry) {
      preview.classList.remove('visible');
      preview.setAttribute('aria-hidden', 'true');
      return;
    }
    if (entry === state.capri) {
      state.capri.hovered = true;
      previewUi.name.textContent = CAPRI_META.name;
      previewUi.meta.textContent = CAPRI_META.previewMeta;
    } else {
      entry.mesh.scale.setScalar(1.14);
      previewUi.name.textContent = entry.logical.name;
      previewUi.meta.textContent = `${entry.logical.status} // ${entry.logical.techStack.slice(0, 2).join(' · ')}`;
    }
    preview.classList.add('visible');
    preview.setAttribute('aria-hidden', 'false');
  }

  function selectCapri() {
    state.capri.hovered = false;
    state.resetting = false;
    preview.classList.remove('visible');
    state.selected = state.capri;
    const xShift = innerWidth > 650 ? 3.8 : 0;
    state.focus = {
      progress: 0,
      start: camera.position.clone(),
      targetStart: controls.target.clone(),
      target: new THREE.Vector3(xShift, 9.7, 0),
      camera: new THREE.Vector3(xShift, 11.4, 28)
    };
    controls.autoRotate = false;
  }

  function select(entry) {
    if (state.hover && state.hover !== entry && state.hover !== state.capri) state.hover.mesh.scale.setScalar(1);
    state.resetting = false;
    preview.classList.remove('visible');
    const worldPosition = entry.mesh.getWorldPosition(new THREE.Vector3());
    state.selected = entry;
    state.focus = {
      progress: 0,
      start: camera.position.clone(),
      targetStart: controls.target.clone(),
      target: worldPosition,
      camera: worldPosition.clone().add(new THREE.Vector3(0, entry.logical.size * .22 + 2.2, entry.logical.size * .55 + 6))
    };
    controls.autoRotate = false;
    entry.mesh.scale.setScalar(1.28);
  }

  function openModal(entry) {
    if (entry === state.capri) {
      ui.eyebrow.textContent = CAPRI_META.eyebrow;
      ui.name.textContent = CAPRI_META.modalTitle;
      ui.status.textContent = CAPRI_META.status;
      ui.description.textContent = CAPRI_META.description;
      ui.stack.replaceChildren(...CAPRI_META.badges.map(item => {
        const li = document.createElement('li');
        if (item.urlKey) {
          const a = document.createElement('a');
          a.href = CAPRI_META[item.urlKey];
          a.target = '_blank';
          a.rel = 'noopener';
          a.textContent = `${item.label} ↗`;
          li.append(a);
        } else {
          li.textContent = item.label;
        }
        return li;
      }));
      ui.visit.href = CAPRI_META.calibrationUrl;
      ui.visit.innerHTML = 'ABRIR REGISTRO DE CALIBRAÇÃO <span>↗</span>';
      ui.visitSecondary.href = CAPRI_META.identityUrl;
      ui.visitSecondary.innerHTML = 'ABRIR DOSSIÊ DE IDENTIDADE <span>↗</span>';
      ui.visitSecondary.hidden = false;
    } else {
      ui.eyebrow.textContent = 'ARQUIVO // DOSSIÊ DO NÓ';
      ui.name.textContent = entry.logical.name;
      ui.status.textContent = entry.logical.status;
      ui.description.textContent = entry.logical.description;
      ui.stack.replaceChildren(...entry.logical.techStack.map(item => { const li = document.createElement('li'); li.textContent = item; return li; }));
      ui.visit.href = entry.logical.repoUrl;
      ui.visit.innerHTML = 'ABRIR REPOSITÓRIO <span>↗</span>';
      ui.visitSecondary.hidden = true;
    }
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
  }

  function reset() {
    if (!state.selected && !state.focus && !modal.classList.contains('open')) return;
    if (state.selected && state.selected !== state.capri) state.selected.mesh.scale.setScalar(1);
    const pose = getOverviewPose();
    state.selected = null;
    state.resetting = true;
    state.focus = {
      progress: 0,
      start: camera.position.clone(),
      targetStart: controls.target.clone(),
      target: pose.target,
      camera: pose.pos
    };
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    controls.autoRotate = true;
  }

  function createPlanet(logical, index, parent) {
    const radius = 12 + index * 4.5, angle = index * Math.PI * 2 / data.length + .45;
    const group = new THREE.Group(); group.rotation.x = .32 + index * .19; parent.add(group);
    const scale = logical.size / 3.4;
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(scale, 3), planetMaterial(logical)); group.add(mesh);
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(scale * 1.07, 2), new THREE.MeshBasicMaterial({ color: '#f5f3ee', wireframe: true, transparent: true, opacity: .12 })); mesh.add(shell);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(scale + .22, .032, 6, 32), new THREE.MeshBasicMaterial({ color: '#a81b1e', transparent: true, opacity: .8 })); ring.rotation.x = Math.PI / 2.7; mesh.add(ring);
    const label = document.createElement('div'); label.className = 'label'; label.innerHTML = `<strong>${logical.name}</strong><span>${logical.status}</span>`; labels.append(label);
    state.planets.push({ logical, group, mesh, shell, radius, angle, speed: .055 + index * .011, label });
  }

  function planetMaterial(p) { const texture = makePlanetTexture(p); return new THREE.MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: '#a81b1e', emissiveIntensity: .52, roughness: p.textureType === 'glitch-metal' ? .3 : .58, metalness: .72 }); }
  function makePlanetTexture(p) { const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#111317';x.fillRect(0,0,256,256);x.strokeStyle='#f5f3ee22';x.lineWidth=1;for(let i=0;i<20;i++){x.beginPath();x.arc(128,128,8+i*8,0,Math.PI*2);x.stroke()}x.strokeStyle='#a81b1e';x.lineWidth=3;for(let i=0;i<13;i++){const y=(i*23+(p.id.length*9))%256;x.beginPath();x.moveTo(0,y);x.lineTo(256,y+(i%3-1)*8);x.stroke()}x.fillStyle='#f5f3ee';x.font='bold 18px monospace';x.fillText(p.id.slice(0,7).toUpperCase(),20,126);for(let i=0;i<130;i++){x.fillStyle=i%5?'#ffffff19':'#a81b1e';x.fillRect(Math.random()*256,Math.random()*256,2,2)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t; }

  function makeCore(parent, planetCount) {
    const core = new THREE.Group();
    parent.add(core);

    // CAPRI positioned at upper center above the solar system (2x planet scale)
    const titanBaseY = 7.25;
    const titan = new THREE.Group();
    titan.position.set(0, titanBaseY, 0);
    titan.scale.setScalar(2.08);
    core.add(titan);

    // Invisible raycast volume around seated CAPRI + hair crown (no solid fill)
    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(3.0, 2.55, 7.8, 12),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitMesh.position.set(0, 1.55, 0);
    titan.add(hitMesh);

    // Native 3D Capri: dark solid surfaces, pale face, white wireframe/contours.
    const skinMat = new THREE.MeshStandardMaterial({ color: '#f5f3ee', emissive: '#8f8b82', emissiveIntensity: .10, roughness: .48, metalness: .05 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#030303', emissive: '#111111', emissiveIntensity: .35, roughness: .38, metalness: .28 });
    const suitMat = new THREE.MeshStandardMaterial({ color: '#101216', emissive: '#05070a', emissiveIntensity: .5, roughness: .42, metalness: .48 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#050505', roughness: .35, metalness: .35 });
    const contourMat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .52 });
    const wireMat = new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: .10, depthWrite: false });
    const whiteLineMat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .92 });
    const whiteGlowMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 1.45, roughness: .2, metalness: .15 });
    const redGlowMat = new THREE.MeshStandardMaterial({ color: '#a81b1e', emissive: '#e03236', emissiveIntensity: .9, roughness: .3, metalness: .25 });

    function addSolid(geo, parentObj, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1], mat = suitMat, wire = true) {
      const holder = new THREE.Group();
      holder.position.set(...pos); holder.rotation.set(...rot); holder.scale.set(...scl);
      holder.add(new THREE.Mesh(geo, mat));
      if (wire) {
        const overlay = new THREE.Mesh(geo, wireMat);
        overlay.scale.setScalar(1.004);
        holder.add(overlay);
      }
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 42), contourMat);
      edges.scale.setScalar(1.006);
      holder.add(edges);
      parentObj.add(holder);
      return holder;
    }
    function addTube(points, radius, parentObj, mat = suitMat, wire = true, segments = 36) {
      const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
      return addSolid(new THREE.TubeGeometry(curve, segments, radius, 8, false), parentObj, [0, 0, 0], [0, 0, 0], [1, 1, 1], mat, wire);
    }
    function addSegment(a, b, r1, r2, parentObj, mat = suitMat) {
      const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
      const dir = end.clone().sub(start);
      const holder = addSolid(new THREE.CylinderGeometry(r2, r1, dir.length(), 12, 1, false), parentObj, start.clone().lerp(end, .5).toArray(), [0, 0, 0], [1, 1, 1], mat);
      holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      return holder;
    }
    function addJoint(pos, radius, parentObj, mat = suitMat, scl = [1, 1, 1]) {
      return addSolid(new THREE.SphereGeometry(radius, 18, 12), parentObj, pos, [0, 0, 0], scl, mat);
    }
    function addLimb(points, radii, parentObj, mat = suitMat) {
      for (let i = 0; i < points.length - 1; i++) addSegment(points[i], points[i + 1], radii[i], radii[i + 1], parentObj, mat);
      points.forEach((pos, i) => addJoint(pos, radii[i] * .98, parentObj, mat));
    }

    const capriBody = new THREE.Group();
    titan.add(capriBody);

    // Head with real facial volume. Smaller relative to the elongated adult body.
    const head = new THREE.Group();
    head.position.set(0, 3.42, 0);
    head.rotation.y = -0.08;
    head.scale.setScalar(.74);
    capriBody.add(head);
    addSolid(new THREE.SphereGeometry(.88, 32, 22), head, [0, .04, -.05], [0, 0, 0], [.88, 1.08, .86], skinMat, false);
    addSolid(new THREE.SphereGeometry(.70, 28, 20), head, [0, -.36, .16], [0, 0, 0], [.76, .94, .74], skinMat, false);
    addJoint([-.38, -.30, .52], .23, head, skinMat, [1, .78, .55]);
    addJoint([.38, -.30, .52], .23, head, skinMat, [1, .78, .55]);
    addJoint([0, -.86, .34], .27, head, skinMat, [.72, .68, .68]);

    // Adult almond eyes, straight brows, modeled nose and restrained mouth.
    [-1, 1].forEach(side => {
      addSolid(new THREE.SphereGeometry(.19, 22, 14), head, [side * .33, .01, .72], [0, side * .12, side * -.10], [1.18, .48, .30], whiteGlowMat, false);
      addSolid(new THREE.SphereGeometry(.095, 18, 12), head, [side * .33, .005, .82], [0, 0, 0], [.78, 1.0, .34], darkMat, false);
      addSolid(new THREE.SphereGeometry(.028, 10, 8), head, [side * .295, .055, .885], [0, 0, 0], [1, 1, .4], whiteGlowMat, false);
      addTube([[side * .11, .13, .79], [side * .33, .20, .83], [side * .56, .10, .72]], .040, head, darkMat, false, 18);
      addTube([[side * .13, -.10, .76], [side * .34, -.13, .79], [side * .53, -.08, .69]], .018, head, darkMat, false, 18);
      addTube([[side * .12, .40, .73], [side * .35, .46, .76], [side * .57, .42, .66]], .030, head, darkMat, false, 18);
    });
    addSegment([0, .10, .80], [0, -.30, .94], .055, .038, head, skinMat);
    addJoint([0, -.36, .91], .082, head, skinMat, [1.35, .58, .70]);
    addJoint([-.075, -.43, .88], .026, head, darkMat, [1, .7, .5]);
    addJoint([.075, -.43, .88], .026, head, darkMat, [1, .7, .5]);
    addTube([[-.18, -.64, .74], [-.06, -.69, .80], [.07, -.69, .80], [.19, -.63, .73]], .026, head, redGlowMat, false, 24);
    addTube([[-.11, -.75, .76], [0, -.79, .80], [.12, -.75, .75]], .018, head, darkMat, false, 18);

    // Black hair mass, straight fringe, long side locks and a clearly readable bun.
    addSolid(new THREE.SphereGeometry(.97, 32, 22, 0, Math.PI * 2, 0, Math.PI * .62), head, [0, .22, -.14], [-.34, 0, 0], [.98, 1.03, .94], hairMat, false);
    addSolid(new THREE.SphereGeometry(.88, 28, 20), head, [0, .18, -.36], [0, 0, 0], [.96, 1.02, .70], hairMat, false);
    for (let i = -3; i <= 3; i++) {
      const x = i * .205;
      const len = .58 - Math.abs(i) * .035;
      addSolid(new THREE.ConeGeometry(.165, len, 8, 1), head, [x, .50 - len * .18, .70 - Math.abs(i) * .032], [Math.PI + .10, 0, i * .04], [1.08, 1, .40], hairMat, false);
    }
    [-1, 1].forEach(side => {
      addTube([[side * .78, .54, .30], [side * .87, -.08, .44], [side * .81, -.78, .40], [side * .70, -1.42, .28]], .185, head, hairMat, false, 28);
      addTube([[side * .68, .42, .60], [side * .74, -.28, .66], [side * .66, -1.02, .56]], .016, head, whiteGlowMat, false, 24);
    });
    addSolid(new THREE.SphereGeometry(.58, 26, 18), head, [.84, 1.02, -.34], [.2, .35, -.2], [1, .92, .94], hairMat, false);
    addSolid(new THREE.TorusGeometry(.43, .052, 10, 40), head, [.84, 1.02, -.28], [.9, .25, .5], [1, 1, 1], whiteGlowMat, false);
    addTube([[.48, .72, -.18], [.72, .94, -.24], [1.02, 1.10, -.30]], .022, head, whiteGlowMat, false, 16);

    // Balanced headphone arc and ear cups.
    addSolid(new THREE.TorusGeometry(1.04, .072, 12, 64, Math.PI * 1.02), head, [0, .20, .0], [0, 0, -.01], [1, 1.08, 1], whiteGlowMat, false);
    [-1, 1].forEach(side => {
      addSolid(new THREE.CylinderGeometry(.31, .35, .24, 24, 1), head, [side * 1.00, -.04, .0], [0, 0, Math.PI / 2], [1, 1, 1], darkMat, false);
      addSolid(new THREE.TorusGeometry(.26, .040, 10, 36), head, [side * 1.13, -.04, .0], [0, Math.PI / 2, 0], [1, 1, 1], whiteGlowMat, false);
      addJoint([side * 1.14, -.04, .0], .055, head, redGlowMat);
    });

    // Readable lateral cheek implant: red/white ring, trace to jaw and calibration bars.
    addSolid(new THREE.TorusGeometry(.135, .026, 10, 36), head, [.56, -.50, .70], [.08, .38, 0], [1, 1, 1], redGlowMat, false);
    addJoint([.56, -.50, .73], .038, head, whiteGlowMat);
    addTube([[.43, -.16, .80], [.60, -.31, .77], [.56, -.50, .72], [.44, -.72, .62]], .026, head, whiteGlowMat, false, 20);
    addTube([[.56, -.50, .72], [.78, -.58, .52], [.92, -.42, .22]], .020, head, redGlowMat, false, 16);
    [.60, .69, .78].forEach((x, i) => addSolid(new THREE.BoxGeometry(.15 - i * .025, .026, .026), head, [x, -.06 - i * .085, .69 - i * .025], [0, .34, 0], [1, 1, 1], i === 1 ? redGlowMat : whiteGlowMat, false));

    // Halo and calibration nodes around the modeled head/shoulders.
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.62, .016, 8, 112), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .34, depthWrite: false }));
    halo.position.set(0, 3.48, -.55); halo.rotation.set(.16, -.10, -.06); capriBody.add(halo);
    const nodePositions = [
      new THREE.Vector3(-2.55, 2.95, .05), new THREE.Vector3(2.55, 2.95, .05),
      new THREE.Vector3(-1.86, 1.95, .36), new THREE.Vector3(1.86, 1.95, .36),
      new THREE.Vector3(0, 4.72, -.22)
    ];
    const nodeLineGeo = new THREE.BufferGeometry().setFromPoints([
      nodePositions[0], nodePositions[2], nodePositions[2], new THREE.Vector3(-.78, 2.62, .46),
      nodePositions[1], nodePositions[3], nodePositions[3], new THREE.Vector3(.78, 2.62, .46),
      nodePositions[4], new THREE.Vector3(0, 4.24, -.02)
    ]);
    capriBody.add(new THREE.LineSegments(nodeLineGeo, whiteLineMat));
    nodePositions.forEach(pos => addJoint(pos.toArray(), .055, capriBody, whiteGlowMat));

    // Long neck, high collar and elongated lathe torso.
    addSegment([0, 1.92, .02], [0, 2.78, .02], .27, .21, capriBody, skinMat);
    const collarProfile = [[.32, 1.84], [.47, 2.02], [.43, 2.30], [.32, 2.42]].map(p => new THREE.Vector2(p[0], p[1]));
    addSolid(new THREE.LatheGeometry(collarProfile, 24), capriBody, [0, 0, 0], [0, 0, 0], [1, 1, .82], suitMat);
    const torsoProfile = [[.50, -.72], [.76, -.28], [.68, .42], [.84, 1.08], [1.00, 1.58], [.74, 1.96], [.38, 2.10]].map(p => new THREE.Vector2(p[0], p[1]));
    addSolid(new THREE.LatheGeometry(torsoProfile, 28), capriBody, [0, 0, 0], [0, 0, 0], [1.06, 1, .70], suitMat);
    addJoint([-.94, 1.66, .02], .32, capriBody, suitMat, [1.18, .80, .80]);
    addJoint([.94, 1.66, .02], .32, capriBody, suitMat, [1.18, .80, .80]);
    addTube([[0, 2.02, .46], [0, 1.22, .64], [0, .28, .60], [0, -.58, .46]], .022, capriBody, whiteGlowMat, false, 28);
    addTube([[-.74, 1.42, .50], [0, 1.58, .66], [.74, 1.42, .50]], .018, capriBody, whiteGlowMat, false, 24);

    // Relaxed arms with flattened palms, four fingers and thumb on each hand.
    [-1, 1].forEach(side => {
      const shoulder = [side * 1.04, 1.64, .04];
      const elbow = [side * 1.66, .58, .30];
      const wrist = [side * 1.48, -.62, .88];
      addLimb([shoulder, elbow, wrist], [.25, .19, .13], capriBody, suitMat);
      addSolid(new THREE.TorusGeometry(.155, .026, 8, 28), capriBody, wrist, [.8, .2, side * .4], [1, 1, 1], whiteGlowMat, false);
      const palm = [side * 1.44, -.82, 1.08];
      addJoint(palm, .21, capriBody, skinMat, [1.15, .42, 1.35]);
      for (let f = 0; f < 4; f++) {
        const spread = (f - 1.5) * .105;
        addTube([
          [palm[0] + spread, -.86, 1.24],
          [palm[0] + spread * 1.18, -.96, 1.48],
          [palm[0] + spread * 1.28, -1.02, 1.66]
        ], .032 - Math.abs(f - 1.5) * .003, capriBody, skinMat, false, 12);
      }
      addTube([[palm[0] - side * .18, -.80, 1.08], [palm[0] - side * .34, -.90, 1.28]], .036, capriBody, skinMat, false, 10);
    });

    // Narrow hips and clearly separated crossed thighs, shins and feet.
    const hipProfile = [[.44, -1.08], [.88, -.90], [1.00, -.58], [.72, -.34], [.44, -.44]].map(p => new THREE.Vector2(p[0], p[1]));
    addSolid(new THREE.LatheGeometry(hipProfile, 28), capriBody, [0, 0, 0], [0, 0, 0], [1.08, 1, .74], suitMat);
    [-1, 1].forEach(side => {
      const hip = [side * .52, -.78, .16];
      const knee = [side * 2.08, -1.22, .72];
      const ankle = [-side * .62, -1.58, 1.34];
      addSegment(hip, knee, .34, .25, capriBody, suitMat);
      addJoint(hip, .32, capriBody, suitMat, [1, .9, .9]);
      addJoint(knee, .27, capriBody, suitMat, [1.05, .88, .95]);
      addSegment(knee, ankle, .23, .13, capriBody, suitMat);
      addJoint(ankle, .14, capriBody, skinMat, [1, .85, 1]);
      const footCenter = [-side * .86, -1.62, 1.58];
      addJoint(footCenter, .20, capriBody, skinMat, [1.55, .42, .82]);
      for (let toe = 0; toe < 4; toe++) {
        addJoint([-side * 1.13, -1.65, 1.38 + toe * .13], .052 - toe * .004, capriBody, skinMat, [1.25, .75, 1]);
      }
      addTube([[side * 1.92, -1.08, .92], [side * 1.20, -1.34, 1.20], [-side * .30, -1.50, 1.48]], .018, capriBody, whiteGlowMat, false, 24);
    });

    // Smaller Central Star below CAPRI at (0, 0, 0), pulsing in dark red (#8B0000) — she generates it
    const starGroup = new THREE.Group();
    starGroup.position.set(0, 0, 0);
    core.add(starGroup);
    const starMat = new THREE.MeshStandardMaterial({
      color: '#4a0000',
      emissive: '#8B0000',
      emissiveIntensity: .9,
      roughness: .4,
      metalness: .35
    });
    const starWireMat = new THREE.MeshStandardMaterial({
      color: '#8B0000',
      emissive: '#8B0000',
      emissiveIntensity: .85,
      wireframe: true
    });
    starGroup.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 2), starMat));
    starGroup.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.62, 2), starWireMat));

    // 5 asymmetric concentric rings EMANATING downward/outward from CAPRI toward the system
    const rings = [];
    const ringTilts = [
      [1.38, 0.14, 0.12],
      [1.26, -0.24, 0.28],
      [1.48, 0.30, -0.22],
      [1.22, -0.16, -0.32],
      [1.42, 0.22, 0.36]
    ];
    for (let i = 0; i < 5; i++) {
      const rMat = new THREE.MeshStandardMaterial({
        color: '#8B0000',
        emissive: '#8B0000',
        emissiveIntensity: .60,
        metalness: .7,
        roughness: .25,
        transparent: true,
        opacity: .46, depthWrite: false
      });
      const ringRadius = 4.4 + i * 1.55;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(ringRadius, .04, 8, 96), rMat);
      // Step downward from CAPRI toward the orbital plane so they emanate from her
      ring.position.set(0, titanBaseY - 3.55 - i * .82, -2.4 - i * .75); ring.renderOrder = -2;
      ring.rotation.set(...ringTilts[i]);
      core.add(ring);
      rings.push(ring);
    }

    // 49 white particles concentrated around CAPRI's hair and shoulders (49 artifacts in EVIDENCE_MAP.md)
    const particleCount = 49;
    const particleData = [];
    const pPos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const isHair = i % 3 !== 0;
      const centerY = isHair ? 4.15 : 2.05; // relative to titan group
      const r = isHair ? (1.45 + (i % 6) * .34) : (1.35 + (i % 4) * .28);
      const ySpread = isHair ? 1.55 : 0.65;
      const theta = (i / particleCount) * Math.PI * 2;
      const yOffset = ((((i * 0.6180339887) % 1) - 0.5) * 2) * ySpread;
      particleData.push({ r, theta, centerY, yOffset, speed: .26 + (i % 5) * .06 });
      pPos[i * 3] = r * Math.cos(theta);
      pPos[i * 3 + 1] = titanBaseY + centerY + yOffset;
      pPos[i * 3 + 2] = r * Math.sin(theta);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: '#f5f3ee', size: .16, transparent: true, opacity: .92, depthWrite: false }));
    titan.add(particles);

    // 5 thin red connection lines (#FF0000 at 30% opacity) emanating from CAPRI's source to the 5 planets
    const lines = [];
    for (let i = 0; i < planetCount; i++) {
      const lGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, titanBaseY - 0.4, 0), new THREE.Vector3(10, 0, 0)]);
      const lMat = new THREE.LineBasicMaterial({ color: '#FF0000', transparent: true, opacity: .30 });
      const line = new THREE.Line(lGeo, lMat);
      parent.add(line);
      lines.push(line);
    }

    const label = document.createElement('div');
    label.className = 'label label-titan';
    label.innerHTML = '<strong>CAPRI // TITÃ DE CALIBRAÇÃO</strong><span>ATIVO // 14 FALHAS DOCUMENTADAS // 19 ENTREGAS</span>';
    labels.append(label);

    state.capri = { core, titan, titanBaseY, capriBody, head, starGroup, starMat, starWireMat, hitMesh, whiteGlowMat, halo, rings, particles, particleData, lines, label, hovered: false };
  }

  function makeDust(parent) { const count = isMobile ? 30000 : 52000, pos = new Float32Array(count * 3); for (let i=0;i<count;i++) { const r = 7 + Math.random()*65, a = Math.random()*Math.PI*2; pos[i*3] = Math.cos(a)*r; pos[i*3+1] = (Math.random()-.5)*3.5; pos[i*3+2] = Math.sin(a)*r; } const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(pos,3)); parent.add(new THREE.Points(geometry,new THREE.PointsMaterial({color:'#f5f3ee',size:.035,transparent:true,opacity:.55,depthWrite:false}))); }

  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), .05);
    state.elapsed += dt;

    // Subtle 2s loop pulse on hair, green eyes, and central dark-red star below
    const pulseWave = Math.sin(state.elapsed * Math.PI);
    const pulse = 0.85 + 0.30 * pulseWave;
    const bodyScale = state.capri.hovered ? 1.025 : 1 + .006 * pulseWave;
    state.capri.capriBody.scale.setScalar(bodyScale);
    state.capri.head.rotation.y = -0.08 + Math.sin(state.elapsed * .55) * .045;
    state.capri.head.position.y = 3.42 + Math.sin(state.elapsed * 1.1) * .022;
    state.capri.halo.rotation.z += dt * .08;
    state.capri.whiteGlowMat.emissiveIntensity = (state.capri.hovered ? 1.65 : 1.05) + 0.22 * pulseWave;
    state.capri.starMat.emissiveIntensity = 0.72 + 0.30 * pulseWave;
    state.capri.starWireMat.emissiveIntensity = 0.72 + 0.30 * pulseWave;
    state.capri.titan.position.y = state.capri.titanBaseY + Math.sin(state.elapsed * 1.1) * 0.22;
    state.capri.starGroup.rotation.y -= dt * 0.16;

    // 5 concentric rings emanating downward from CAPRI brighten on hover
    state.capri.rings.forEach((ring, i) => {
      ring.material.emissiveIntensity = state.capri.hovered ? .95 : .45;
      ring.material.opacity = state.capri.hovered ? .68 : .46;
      ring.rotation.z += dt * (0.04 + i * 0.015) * (state.capri.hovered ? 1.8 : 1);
    });

    // 49 white particles around hair & shoulders accelerate on hover
    const pAttr = state.capri.particles.geometry.attributes.position;
    const accel = state.capri.hovered ? 3.2 : 1.0;
    state.capri.particleData.forEach((p, i) => {
      p.theta += p.speed * accel * dt;
      pAttr.setXYZ(
        i,
        p.r * Math.cos(p.theta),
        p.centerY + p.yOffset,
        p.r * Math.sin(p.theta)
      );
    });
    pAttr.needsUpdate = true;

    if (!state.focus || state.resetting) {
      state.planets.forEach((p, idx) => {
        p.angle += p.speed * dt;
        p.mesh.position.set(Math.cos(p.angle) * p.radius, Math.sin(p.angle * 1.7) * .55, Math.sin(p.angle) * p.radius);
        p.mesh.rotation.y += dt * .24;
        p.shell.rotation.set(state.elapsed * .13, state.elapsed * .2, 0);

        // Update connection line emanating from CAPRI's source to planet in root space
        p.mesh.getWorldPosition(tempVec);
        root.worldToLocal(tempVec);
        const linePos = state.capri.lines[idx].geometry.attributes.position;
        linePos.setXYZ(0, 0, state.capri.titan.position.y - 0.35, 0);
        linePos.setXYZ(1, tempVec.x, tempVec.y, tempVec.z);
        linePos.needsUpdate = true;
      });
    }
    if (state.focus) {
      const f = state.focus;
      f.progress = Math.min(1, f.progress + dt / (state.resetting ? 0.65 : 1.05));
      const ease = 1 - Math.pow(1 - f.progress, 3);
      camera.position.lerpVectors(f.start, f.camera, ease);
      controls.target.lerpVectors(f.targetStart, f.target, ease);
      if (f.progress === 1) {
        if (state.resetting) {
          state.focus = null;
          state.resetting = false;
        } else if (state.selected && !modal.classList.contains('open')) {
          openModal(state.selected);
        }
      }
    }

    root.rotation.y += dt * .007;
    controls.update();
    state.planets.forEach(p => updateLabel(p, camera));
    updateCapriLabel(camera);
    composer.render();
  }

  function updateLabel(p, cam) {
    const v = p.mesh.getWorldPosition(new THREE.Vector3()).project(cam), visible = v.z < 1 && (!state.focus || state.resetting);
    p.label.style.display = visible ? 'block' : 'none';
    p.label.style.left = `${(v.x * .5 + .5) * innerWidth}px`;
    p.label.style.top = `${(-v.y * .5 + .5) * innerHeight - 32}px`;
  }

  function updateCapriLabel(cam) {
    const headTop = new THREE.Vector3(0, state.capri.titan.position.y + 9.05, 0).applyMatrix4(root.matrixWorld);
    const v = headTop.project(cam), visible = v.z < 1 && (!state.focus || state.resetting);
    state.capri.label.style.display = visible ? 'block' : 'none';
    state.capri.label.style.left = `${(v.x * .5 + .5) * innerWidth}px`;
    state.capri.label.style.top = `${(-v.y * .5 + .5) * innerHeight - 14}px`;
  }

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    composer.setSize(innerWidth, innerHeight);
  });
  frame();
}
