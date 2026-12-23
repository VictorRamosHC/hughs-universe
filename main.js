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
    ? { pos: new THREE.Vector3(0, 15.5, 47), target: new THREE.Vector3(0, 6.7, 0) }
    : { pos: new THREE.Vector3(0, 12.5, 43), target: new THREE.Vector3(0, 6.2, 0) };
}

function init(data) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#05070e'); scene.fog = new THREE.FogExp2('#05070e', .018);
  const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, .1, 240);
  const overview = getOverviewPose();
  camera.position.copy(overview.pos);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2)); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), isMobile ? .75 : 1.05, .5, .24));
  const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = .055; controls.minDistance = 10; controls.maxDistance = 90; controls.target.copy(overview.target); controls.autoRotate = true; controls.autoRotateSpeed = .24;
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
      target: new THREE.Vector3(xShift, 9.2, 0),
      camera: new THREE.Vector3(xShift, 11.2, 25)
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
    const titanBaseY = 7.55;
    const titan = new THREE.Group();
    titan.position.set(0, titanBaseY, 0);
    titan.scale.setScalar(1.92);
    core.add(titan);

    // Invisible raycast volume around seated CAPRI + hair crown (no solid fill)
    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(3.15, 2.65, 7.6, 12),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitMesh.position.set(0, 1.65, 0);
    titan.add(hitMesh);

    // Native 3D Capri: dark solid surfaces, pale face, white wireframe/contours.
    const skinMat = new THREE.MeshStandardMaterial({ color: '#f5f3ee', emissive: '#8f8b82', emissiveIntensity: .22, roughness: .48, metalness: .05 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#030303', emissive: '#111111', emissiveIntensity: .35, roughness: .38, metalness: .28 });
    const suitMat = new THREE.MeshStandardMaterial({ color: '#101216', emissive: '#05070a', emissiveIntensity: .5, roughness: .42, metalness: .48 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#050505', roughness: .35, metalness: .35 });
    const contourMat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: .96 });
    const wireMat = new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: .30 });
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
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 24), contourMat);
      edges.scale.setScalar(1.006);
      holder.add(edges);
      parentObj.add(holder);
      return holder;
    }
    function addTube(points, radius, parentObj, mat = suitMat, wire = true, segments = 36) {
      const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
      return addSolid(new THREE.TubeGeometry(curve, segments, radius, 10, false), parentObj, [0, 0, 0], [0, 0, 0], [1, 1, 1], mat, wire);
    }
    function addSegment(a, b, r1, r2, parentObj, mat = suitMat) {
      const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
      const dir = end.clone().sub(start);
      const holder = addSolid(new THREE.CylinderGeometry(r2, r1, dir.length(), 14, 4, false), parentObj, start.clone().lerp(end, .5).toArray(), [0, 0, 0], [1, 1, 1], mat);
      holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      return holder;
    }
    function addJoint(pos, radius, parentObj, mat = suitMat, scl = [1, 1, 1]) {
      return addSolid(new THREE.SphereGeometry(radius, 20, 14), parentObj, pos, [0, 0, 0], scl, mat);
    }
    function addLimb(points, radii, parentObj, mat = suitMat) {
      for (let i = 0; i < points.length - 1; i++) addSegment(points[i], points[i + 1], radii[i], radii[i + 1], parentObj, mat);
      points.forEach((pos, i) => addJoint(pos, radii[i] * .98, parentObj, mat));
    }

    const capriBody = new THREE.Group();
    titan.add(capriBody);

    // Head with real facial volume.
    const head = new THREE.Group();
    head.position.set(0, 3.08, 0);
    head.rotation.y = -0.08;
    capriBody.add(head);
    addSolid(new THREE.SphereGeometry(.88, 36, 26), head, [0, .02, -.04], [0, 0, 0], [.92, 1.06, .88], skinMat);
    addSolid(new THREE.SphereGeometry(.72, 32, 24), head, [0, -.34, .18], [0, 0, 0], [.82, .92, .76], skinMat);
    addJoint([-.43, -.28, .55], .28, head, skinMat, [1, .82, .62]);
    addJoint([.43, -.28, .55], .28, head, skinMat, [1, .82, .62]);
    addJoint([0, -.82, .38], .30, head, skinMat, [.82, .72, .72]);

    // Eyes, lids, brows, nose and mouth are modeled pieces, not texture.
    [-1, 1].forEach(side => {
      addSolid(new THREE.SphereGeometry(.20, 24, 16), head, [side * .34, .02, .74], [0, side * .10, side * -.06], [1.05, .62, .34], whiteGlowMat, false);
      addSolid(new THREE.SphereGeometry(.105, 20, 14), head, [side * .34, .02, .84], [0, 0, 0], [.82, 1.05, .38], darkMat, false);
      addSolid(new THREE.SphereGeometry(.035, 12, 8), head, [side * .30, .075, .91], [0, 0, 0], [1, 1, .4], whiteGlowMat, false);
      addTube([[side * .13, .17, .80], [side * .34, .23, .84], [side * .55, .15, .76]], .035, head, darkMat, false, 18);
      addTube([[side * .15, .38, .76], [side * .36, .45, .79], [side * .56, .39, .70]], .028, head, darkMat, false, 18);
    });
    addSegment([0, -.08, .82], [0, -.34, .94], .075, .045, head, skinMat);
    addJoint([0, -.38, .90], .085, head, skinMat, [1.25, .62, .72]);
    addTube([[-.20, -.62, .76], [-.07, -.68, .82], [.08, -.68, .82], [.21, -.61, .75]], .032, head, redGlowMat, false, 24);
    addTube([[-.13, -.72, .78], [0, -.76, .82], [.14, -.72, .77]], .022, head, darkMat, false, 18);

    // Hair mass, fringe locks, side locks and bun.
    addSolid(new THREE.SphereGeometry(.96, 36, 26, 0, Math.PI * 2, 0, Math.PI * .62), head, [0, .20, -.13], [-.34, 0, 0], [.98, 1.02, .94], hairMat);
    addSolid(new THREE.SphereGeometry(.88, 32, 24), head, [0, .18, -.34], [0, 0, 0], [.96, 1.02, .72], hairMat);
    for (let i = -3; i <= 3; i++) {
      const x = i * .21;
      const len = .62 - Math.abs(i) * .045;
      addSolid(new THREE.ConeGeometry(.17, len, 10, 3), head, [x, .48 - len * .18, .72 - Math.abs(i) * .035], [Math.PI + .12, 0, i * .045], [1.05, 1, .42], hairMat);
    }
    [-1, 1].forEach(side => {
      addTube([[side * .78, .52, .34], [side * .86, -.05, .48], [side * .80, -.72, .42], [side * .70, -1.28, .30]], .19, head, hairMat, true, 32);
      addTube([[side * .68, .42, .62], [side * .73, -.25, .68], [side * .66, -.92, .58]], .018, head, whiteGlowMat, false, 28);
    });
    addSolid(new THREE.SphereGeometry(.44, 28, 20), head, [.78, .92, -.34], [.2, .35, -.2], [1, .9, .92], hairMat);
    addSolid(new THREE.TorusGeometry(.34, .045, 10, 36), head, [.78, .92, -.30], [.9, .25, .5], [1, 1, 1], whiteGlowMat, false);

    // Headphone arc and ear cups.
    addSolid(new THREE.TorusGeometry(1.00, .065, 12, 64, Math.PI * 1.04), head, [.02, .18, .02], [0, 0, -.04], [1, 1.08, 1], whiteGlowMat, false);
    [-1, 1].forEach(side => {
      addSolid(new THREE.CylinderGeometry(.30, .34, .22, 24, 3), head, [side * .96, -.02, .02], [0, 0, Math.PI / 2], [1, 1, 1], darkMat);
      addSolid(new THREE.TorusGeometry(.25, .035, 10, 36), head, [side * 1.08, -.02, .02], [0, Math.PI / 2, 0], [1, 1, 1], whiteGlowMat, false);
    });

    // Minimal facial implant: ring, trace and calibration bars in 3D.
    addSolid(new THREE.TorusGeometry(.085, .018, 8, 28), head, [.52, -.48, .72], [.1, .35, 0], [1, 1, 1], whiteGlowMat, false);
    addTube([[.46, -.20, .80], [.58, -.34, .78], [.52, -.48, .74]], .018, head, whiteGlowMat, false, 16);
    [.58, .66, .74].forEach((x, i) => addSolid(new THREE.BoxGeometry(.11 - i * .018, .018, .018), head, [x, -.08 - i * .07, .72], [0, .28, 0], [1, 1, 1], whiteGlowMat, false));

    // Halo and calibration nodes around the modeled head/shoulders.
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.78, .018, 8, 112), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .46 }));
    halo.position.set(0, 3.18, -.48); halo.rotation.set(.16, -.10, -.06); capriBody.add(halo);
    const nodePositions = [
      new THREE.Vector3(-2.45, 2.72, .12), new THREE.Vector3(2.45, 2.72, .12),
      new THREE.Vector3(-1.78, 1.78, .42), new THREE.Vector3(1.78, 1.78, .42),
      new THREE.Vector3(0, 4.78, -.18)
    ];
    const nodeLineGeo = new THREE.BufferGeometry().setFromPoints([
      nodePositions[0], nodePositions[2], nodePositions[2], new THREE.Vector3(-.72, 2.48, .52),
      nodePositions[1], nodePositions[3], nodePositions[3], new THREE.Vector3(.72, 2.48, .52),
      nodePositions[4], new THREE.Vector3(0, 4.18, .05)
    ]);
    capriBody.add(new THREE.LineSegments(nodeLineGeo, whiteLineMat));
    nodePositions.forEach(pos => addJoint(pos.toArray(), .06, capriBody, whiteGlowMat));

    // Neck, high collar and lathe torso.
    addSegment([0, 1.72, .02], [0, 2.28, .02], .30, .24, capriBody, skinMat);
    const collarProfile = [[.34, 1.62], [.48, 1.78], [.44, 2.02], [.34, 2.14]].map(p => new THREE.Vector2(p[0], p[1]));
    addSolid(new THREE.LatheGeometry(collarProfile, 28), capriBody, [0, 0, 0], [0, 0, 0], [1, 1, .82], suitMat);
    const torsoProfile = [[.52, -.48], [.78, -.10], [.72, .48], [.88, 1.08], [1.02, 1.48], [.72, 1.78], [.38, 1.90]].map(p => new THREE.Vector2(p[0], p[1]));
    addSolid(new THREE.LatheGeometry(torsoProfile, 36), capriBody, [0, 0, 0], [0, 0, 0], [1.08, 1, .72], suitMat);
    addJoint([-.92, 1.48, .02], .34, capriBody, suitMat, [1.15, .82, .82]);
    addJoint([.92, 1.48, .02], .34, capriBody, suitMat, [1.15, .82, .82]);
    addTube([[0, 1.82, .48], [0, 1.10, .66], [0, .25, .62], [0, -.38, .48]], .025, capriBody, whiteGlowMat, false, 28);
    addTube([[-.72, 1.28, .52], [0, 1.42, .68], [.72, 1.28, .52]], .02, capriBody, whiteGlowMat, false, 24);

    // Arms, hands and fingers resting toward crossed legs.
    [-1, 1].forEach(side => {
      const shoulder = [side * 1.02, 1.46, .04];
      const elbow = [side * 1.58, .58, .30];
      const wrist = [side * 1.38, -.48, .86];
      addLimb([shoulder, elbow, wrist], [.27, .21, .15], capriBody, suitMat);
      addSolid(new THREE.TorusGeometry(.17, .028, 8, 28), capriBody, wrist, [.8, .2, side * .4], [1, 1, 1], whiteGlowMat, false);
      addJoint([side * 1.34, -.62, 1.02], .22, capriBody, skinMat, [1.05, .52, 1.25]);
      for (let f = -1; f <= 1; f++) {
        addTube([[side * 1.34 + f * .11, -.66, 1.16], [side * 1.30 + f * .13, -.78, 1.38]], .035, capriBody, skinMat, false, 10);
      }
    });

    // Hips and crossed legs with feet.
    const hipProfile = [[.48, -.92], [1.02, -.72], [1.16, -.34], [.78, -.08], [.48, -.20]].map(p => new THREE.Vector2(p[0], p[1]));
    addSolid(new THREE.LatheGeometry(hipProfile, 36), capriBody, [0, 0, 0], [0, 0, 0], [1.12, 1, .78], suitMat);
    [-1, 1].forEach(side => {
      const hip = [side * .55, -.58, .18];
      const knee = [side * 1.72, -.88, .78];
      const ankle = [-side * .52, -1.08, 1.28];
      addLimb([hip, knee, ankle], [.34, .27, .16], capriBody, suitMat);
      addJoint([-side * .62, -1.10, 1.48], .20, capriBody, skinMat, [1.35, .48, .78]);
      for (let toe = -1; toe <= 1; toe++) addJoint([-side * .82, -1.13, 1.55 + toe * .11], .055, capriBody, skinMat);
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
        opacity: .78
      });
      const ringRadius = 3.2 + i * 1.45;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(ringRadius, .04, 8, 96), rMat);
      // Step downward from CAPRI toward the orbital plane so they emanate from her
      ring.position.set(0, titanBaseY - 1.1 - i * 1.15, 0);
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
      const centerY = isHair ? 3.85 : 1.85; // relative to titan group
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
    state.capri.head.position.y = 3.08 + Math.sin(state.elapsed * 1.1) * .025;
    state.capri.halo.rotation.z += dt * .08;
    state.capri.whiteGlowMat.emissiveIntensity = (state.capri.hovered ? 1.65 : 1.05) + 0.22 * pulseWave;
    state.capri.starMat.emissiveIntensity = 0.72 + 0.30 * pulseWave;
    state.capri.starWireMat.emissiveIntensity = 0.72 + 0.30 * pulseWave;
    state.capri.titan.position.y = state.capri.titanBaseY + Math.sin(state.elapsed * 1.1) * 0.22;
    state.capri.starGroup.rotation.y -= dt * 0.16;

    // 5 concentric rings emanating downward from CAPRI brighten on hover
    state.capri.rings.forEach((ring, i) => {
      ring.material.emissiveIntensity = state.capri.hovered ? 1.35 : .60;
      ring.material.opacity = state.capri.hovered ? .98 : .78;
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

    root.rotation.y += dt * .018;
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
    const headTop = new THREE.Vector3(0, state.capri.titan.position.y + 9.35, 0).applyMatrix4(root.matrixWorld);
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
