// Cifrão dourado em 3D (Three.js) girando dentro do painel.
// Um único renderizador WebGL desenha todos os lugares marcados com
// data-coin3d e copia a imagem para o <canvas> de cada um. Se o WebGL
// falhar, a imagem PNG que já está no lugar continua aparecendo.
import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { Font } from './vendor/FontLoader.js';
import { TextGeometry } from './vendor/TextGeometry.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
const FONT_URL = './vendor/dollar.json';
const fixedAngle = params.has('angulo') ? Number(params.get('angulo')) : null; // usado para gerar o ícone

function knurlTexture(size = 256) {
  // Relevo de diamantes (lapidado), igual ao do ícone original, usado como bumpMap.
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const cells = 8;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * cells, v = (y / size) * cells;
      const a = (u + v) % 1, b = ((u - v) % 1 + 1) % 1;
      const h = 1 - Math.max(Math.abs(a - 0.5), Math.abs(b - 0.5)) * 2; // pirâmide
      const n = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1; // granulado
      const val = Math.max(0, Math.min(255, 255 * (0.15 + 0.8 * Math.pow(h, 0.7)) + n * 18));
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = val;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3.2, 3.2);
  t.anisotropy = 4;
  return t;
}

async function start() {
  const targets = [...document.querySelectorAll('[data-coin3d]')];
  if (!targets.length) return;

  const glCanvas = document.createElement('canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: true, premultipliedAlpha: false, powerPreference: 'low-power' });
  } catch { return; }
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 1.15;

  const key = new THREE.DirectionalLight(0xfff1d6, 2.4); key.position.set(2.5, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9db8ff, 1.6); rim.position.set(-3, 1.5, -3); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffd59a, 0.7); fill.position.set(-2, -2, 3); scene.add(fill);

  const font = new Font(await (await fetch(FONT_URL)).json());
  const geo = new TextGeometry('$', {
    font, size: 1, depth: 0.26, curveSegments: 28,
    bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.04, bevelOffset: 0, bevelSegments: 6,
  });
  geo.computeBoundingBox();
  geo.center();
  geo.computeVertexNormals();

  const gold = new THREE.Color().setRGB(1.0, 0.74, 0.32, THREE.SRGBColorSpace);
  const bump = knurlTexture();
  const faceMat = new THREE.MeshPhysicalMaterial({ color: gold, metalness: 1, roughness: 0.34, bumpMap: bump, bumpScale: 1.6, clearcoat: 0.25, clearcoatRoughness: 0.3 });
  const sideMat = new THREE.MeshPhysicalMaterial({ color: gold, metalness: 1, roughness: 0.16, clearcoat: 0.5, clearcoatRoughness: 0.12 });
  const mesh = new THREE.Mesh(geo, [faceMat, sideMat]);
  const pivot = new THREE.Group();
  pivot.add(mesh);
  scene.add(pivot);

  const bb = geo.boundingBox;
  const h = bb.max.y - bb.min.y;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 0.1, h * 3.05);
  camera.lookAt(0, 0, 0);

  const slots = targets.map(el => {
    const canvas = el.querySelector('canvas') || el.appendChild(document.createElement('canvas'));
    return { el, canvas, ctx: canvas.getContext('2d'), visible: true, speed: Number(el.dataset.speed || 1), zoom: Number(el.dataset.zoom || 1), phase: Math.random() * 6 };
  });

  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
    for (const e of es) { const s = slots.find(x => x.el === e.target); if (s) s.visible = e.isIntersecting; }
  }) : null;
  slots.forEach(s => io && io.observe(s.el));

  const dprMax = Math.min(window.devicePixelRatio || 1, 2);
  let last = performance.now(), clock = 0, rendered = false;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!document.hidden) clock += dt;
    for (const s of slots) {
      if (!s.visible || !s.el.offsetParent) continue;
      const w = Math.round(s.el.clientWidth * dprMax), hh = Math.round(s.el.clientHeight * dprMax);
      if (!w || !hh) continue;
      if (s.canvas.width !== w || s.canvas.height !== hh) { s.canvas.width = w; s.canvas.height = hh; }
      if (glCanvas.width !== w || glCanvas.height !== hh) renderer.setSize(w, hh, false);
      camera.aspect = w / hh; camera.position.z = h * 3.05 / s.zoom; camera.updateProjectionMatrix();

      const t = clock * s.speed + s.phase;
      if (fixedAngle !== null) { pivot.rotation.set(0.05, fixedAngle * Math.PI / 180, 0); pivot.position.y = 0; }
      else if (reduceMotion) { pivot.rotation.set(0.06, -0.45, 0); pivot.position.y = 0; }
      else {
        pivot.rotation.y = t * 0.9;                    // giro contínuo
        pivot.rotation.x = Math.sin(t * 0.7) * 0.08;   // leve balanço
        pivot.position.y = Math.sin(t * 1.3) * 0.04;   // flutuando
      }
      renderer.render(scene, camera);
      s.ctx.clearRect(0, 0, w, hh);
      s.ctx.drawImage(glCanvas, 0, 0);
      if (!s.el.classList.contains('ready')) s.el.classList.add('ready');
    }
    if (!rendered) { rendered = true; document.documentElement.classList.add('coin3d-ok'); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

start().catch(err => console.warn('Cifrão 3D desativado:', err));
