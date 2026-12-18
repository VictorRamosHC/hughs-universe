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
const state = { planets: [], capri: null, selected: null, focus: null, hover: null, elapsed: 0, dragging: false };
const ui = {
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
  name: 'CAPRI // TITÃ DE CALIBRAÇÃO',
  status: 'ATIVO // 14 FALHAS DOCUMENTADAS // 19 ENTREGAS',
  previewMeta: '3 FASES: GÊNESE → CALIBRAÇÃO → SOBERANIA',
  description: 'Nó central de calibração e identidade. Conecta os 5 planetas sob o princípio: evidência antes de narrativa, pergunta antes de afirmação. Fases: (1) Gênese & Estrutura, (2) Calibração Empírica (14 falhas), (3) Soberania Auditável (19 entregas, 49 artefatos).',
  techStack: ['14 Falhas (CAPRI_CALIBRATION.md)', '3 Fases (CAPRI_IDENTITY.md)', '19 Entregas (TIMELINE.md)', '49 Artefatos (EVIDENCE_MAP.md)'],
  identityUrl: 'https://github.com/VictorRamosHC/hughs-universe/blob/main/docs/CAPRI_IDENTITY_DEMO.md',
  calibrationUrl: 'https://github.com/VictorRamosHC/hughs-universe/blob/main/docs/CAPRI_CALIBRATION_DEMO.md'
};

function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
function showFallback(worlds) { canvas.hidden = true; fallback.hidden = false; document.querySelector('#fallback-worlds').innerHTML = worlds.map(p => `<a href="${p.repoUrl}" target="_blank" rel="noopener">${p.name} · ${p.status} ↗</a>`).join(''); }
const planets = await fetch('./planets.json').then(r => r.ok ? r.json() : Promise.reject(new Error('Não foi possível carregar planets.json')));
if (!hasWebGL()) showFallback(planets); else init(planets);

function init(data) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#05070e'); scene.fog = new THREE.FogExp2('#05070e', .022);
  const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, .1, 220); camera.position.set(0, 14, 42);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2)); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), isMobile ? .75 : 1.05, .5, .24));
  const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = .055; controls.minDistance = 11; controls.maxDistance = 75; controls.autoRotate = true; controls.autoRotateSpeed = .24;
  scene.add(new THREE.HemisphereLight('#f5f3ee', '#090909', 1.15)); const key = new THREE.PointLight('#8b0000', 24, 65); key.position.set(8, 11, 8); scene.add(key);
  const root = new THREE.Group(); scene.add(root);
  makeCore(root, data.length);
  makeDust(scene);
  const orbitGroup = new THREE.Group(); root.add(orbitGroup);
  data.forEach((planet, index) => createPlanet(planet, index, orbitGroup));

  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  const tempVec = new THREE.Vector3();
  addEventListener('pointerdown', () => state.dragging = false);
  addEventListener('pointermove', e => {
    pointer.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    state.dragging = state.dragging || e.buttons === 1;
    if (!state.dragging && !state.focus) hover();
  });
  addEventListener('pointerup', () => { if (!state.dragging && !state.focus) pick(); });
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
    preview.classList.remove('visible');
    state.selected = state.capri;
    state.focus = {
      progress: 0,
      start: camera.position.clone(),
      targetStart: controls.target.clone(),
      target: new THREE.Vector3(0, 0, 0),
      camera: new THREE.Vector3(0, 5.5, 19)
    };
    controls.autoRotate = false;
  }

  function select(entry) {
    if (state.hover && state.hover !== entry && state.hover !== state.capri) state.hover.mesh.scale.setScalar(1);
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
      ui.name.textContent = CAPRI_META.name;
      ui.status.textContent = CAPRI_META.status;
      ui.description.textContent = CAPRI_META.description;
      ui.stack.replaceChildren(...CAPRI_META.techStack.map(item => { const li = document.createElement('li'); li.textContent = item; return li; }));
      ui.visit.href = CAPRI_META.identityUrl;
      ui.visit.innerHTML = 'ABRIR CAPRI_IDENTITY.md <span>↗</span>';
      ui.visitSecondary.href = CAPRI_META.calibrationUrl;
      ui.visitSecondary.innerHTML = 'ABRIR CAPRI_CALIBRATION.md <span>↗</span>';
      ui.visitSecondary.hidden = false;
    } else {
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
    if (state.selected && state.selected !== state.capri) state.selected.mesh.scale.setScalar(1);
    state.selected = null;
    state.focus = null;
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

    // 1.8x scale of previous 3.1 central star -> ~5.58 radius
    const hitMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(5.1, 2),
      new THREE.MeshBasicMaterial({ color: '#111317', transparent: true, opacity: .88 })
    );
    core.add(hitMesh);

    const wireMat = new THREE.MeshStandardMaterial({
      color: '#8B0000',
      emissive: '#8B0000',
      emissiveIntensity: .65,
      wireframe: true,
      roughness: .4,
      metalness: .7
    });
    const wireOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(5.58, 3), wireMat);
    core.add(wireOrb);

    // 5 asymmetric concentric orbital rings connecting to the 5 planets
    const rings = [];
    const ringTilts = [
      [0.35, 0.2, 0.1],
      [1.05, -0.45, 0.3],
      [-0.65, 0.85, -0.25],
      [1.45, 0.15, 0.75],
      [-1.15, -0.6, 0.5]
    ];
    for (let i = 0; i < 5; i++) {
      const rMat = new THREE.MeshStandardMaterial({
        color: '#8B0000',
        emissive: '#8B0000',
        emissiveIntensity: .45,
        metalness: .85,
        roughness: .25,
        transparent: true,
        opacity: .75
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(6.4 + i * .58, .038, 8, 96), rMat);
      ring.rotation.set(...ringTilts[i]);
      core.add(ring);
      rings.push(ring);
    }

    // 49 white particles near the core (49 artifacts in EVIDENCE_MAP.md)
    const particleCount = 49;
    const particleData = [];
    const pPos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const r = 6.0 + (i % 7) * .48;
      const theta = (i / particleCount) * Math.PI * 2;
      const phi = Math.acos(2 * ((i * 0.6180339887) % 1) - 1);
      particleData.push({ r, theta, phi, speed: .18 + (i % 5) * .05 });
      pPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pPos[i * 3 + 1] = r * Math.cos(phi);
      pPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: '#f5f3ee', size: .16, transparent: true, opacity: .88, depthWrite: false }));
    core.add(particles);

    // 5 thin red connection lines (#FF0000 at 30% opacity)
    const lines = [];
    for (let i = 0; i < planetCount; i++) {
      const lGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 0, 0)]);
      const lMat = new THREE.LineBasicMaterial({ color: '#FF0000', transparent: true, opacity: .30 });
      const line = new THREE.Line(lGeo, lMat);
      parent.add(line);
      lines.push(line);
    }

    const label = document.createElement('div');
    label.className = 'label label-titan';
    label.innerHTML = '<strong>CAPRI // TITÃ DE CALIBRAÇÃO</strong><span>ATIVO // 14 FALHAS DOCUMENTADAS // 19 ENTREGAS</span>';
    labels.append(label);

    state.capri = { core, hitMesh, wireOrb, wireMat, rings, particles, particleData, lines, label, hovered: false };
  }

  function makeDust(parent) { const count = isMobile ? 30000 : 52000, pos = new Float32Array(count * 3); for (let i=0;i<count;i++) { const r = 7 + Math.random()*65, a = Math.random()*Math.PI*2; pos[i*3] = Math.cos(a)*r; pos[i*3+1] = (Math.random()-.5)*3.5; pos[i*3+2] = Math.sin(a)*r; } const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(pos,3)); parent.add(new THREE.Points(geometry,new THREE.PointsMaterial({color:'#f5f3ee',size:.035,transparent:true,opacity:.55,depthWrite:false}))); }

  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), .05);
    state.elapsed += dt;

    // Subtle 2s loop pulse on CAPRI wireframe
    const pulse = 0.55 + 0.30 * Math.sin(state.elapsed * Math.PI);
    state.capri.wireMat.emissiveIntensity = state.capri.hovered ? pulse + 0.35 : pulse;
    state.capri.wireOrb.rotation.y += dt * 0.08;

    // Rings glow brighter on hover
    state.capri.rings.forEach((ring, i) => {
      ring.material.emissiveIntensity = state.capri.hovered ? 1.25 : .45;
      ring.material.opacity = state.capri.hovered ? .98 : .75;
      ring.rotation.z += dt * (0.04 + i * 0.015) * (state.capri.hovered ? 1.8 : 1);
    });

    // 49 particles accelerate on hover
    const pAttr = state.capri.particles.geometry.attributes.position;
    const accel = state.capri.hovered ? 3.2 : 1.0;
    state.capri.particleData.forEach((p, i) => {
      p.theta += p.speed * accel * dt;
      pAttr.setXYZ(
        i,
        p.r * Math.sin(p.phi) * Math.cos(p.theta),
        p.r * Math.cos(p.phi),
        p.r * Math.sin(p.phi) * Math.sin(p.theta)
      );
    });
    pAttr.needsUpdate = true;

    if (!state.focus) {
      state.planets.forEach((p, idx) => {
        p.angle += p.speed * dt;
        p.mesh.position.set(Math.cos(p.angle) * p.radius, Math.sin(p.angle * 1.7) * .55, Math.sin(p.angle) * p.radius);
        p.mesh.rotation.y += dt * .24;
        p.shell.rotation.set(state.elapsed * .13, state.elapsed * .2, 0);

        // Update connection line from core (0,0,0) to planet in root space
        p.mesh.getWorldPosition(tempVec);
        root.worldToLocal(tempVec);
        const linePos = state.capri.lines[idx].geometry.attributes.position;
        linePos.setXYZ(1, tempVec.x, tempVec.y, tempVec.z);
        linePos.needsUpdate = true;
      });
    } else {
      const f = state.focus;
      f.progress = Math.min(1, f.progress + dt / 1.05);
      const ease = 1 - Math.pow(1 - f.progress, 3);
      camera.position.lerpVectors(f.start, f.camera, ease);
      controls.target.lerpVectors(f.targetStart, f.target, ease);
      if (f.progress === 1 && !modal.classList.contains('open')) openModal(state.selected);
    }

    root.rotation.y += dt * .018;
    controls.update();
    state.planets.forEach(p => updateLabel(p, camera));
    updateCapriLabel(camera);
    composer.render();
  }

  function updateLabel(p, cam) {
    const v = p.mesh.getWorldPosition(new THREE.Vector3()).project(cam), visible = v.z < 1 && !state.focus;
    p.label.style.display = visible ? 'block' : 'none';
    p.label.style.left = `${(v.x * .5 + .5) * innerWidth}px`;
    p.label.style.top = `${(-v.y * .5 + .5) * innerHeight - 32}px`;
  }

  function updateCapriLabel(cam) {
    const v = new THREE.Vector3(0, 0, 0).project(cam), visible = v.z < 1 && !state.focus;
    state.capri.label.style.display = visible ? 'block' : 'none';
    state.capri.label.style.left = `${(v.x * .5 + .5) * innerWidth}px`;
    state.capri.label.style.top = `${(-v.y * .5 + .5) * innerHeight - 48}px`;
  }

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    composer.setSize(innerWidth, innerHeight);
  });
  frame();
}
