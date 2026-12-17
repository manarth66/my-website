import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ========== 1) التخصيص: عدّل هنا ========== */
const CONFIG = {
 name: 'my universal',
  musicFile: ''     // مثال: 'music.mp3'. اتركه فارغاً للحن المدمج
};
const recipient = new URLSearchParams(location.search).get('to') || CONFIG.name;

/* ========== 2) المشهد والكاميرا ========== */
const $ = (id) => document.getElementById(id);
const mobile = Math.min(innerWidth, innerHeight) < 700;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = (a, b) => a + Math.random() * (b - a);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2.5, 0);
controls.enableDamping = true;
controls.autoRotate = !calm;
controls.autoRotateSpeed = 0.7;
controls.minDistance = 5;
controls.maxDistance = 22;
controls.maxPolarAngle = Math.PI * 0.56;

/* الإضاءة الناعمة */
scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x1a0d05, 1.1));
const keyLight = new THREE.DirectionalLight(0xffe2b0, 2);
keyLight.position.set(4, 7, 6);
const warm = new THREE.PointLight(0xffa640, 14, 9);
warm.position.set(0, 1.2, 2.2);
scene.add(keyLight, warm);

/* توهج الأضواء (Bloom) */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.6, 0.5, 0.8);
composer.addPass(bloom);
composer.addPass(new OutputPass());

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  // نبعد الكاميرا في الشاشات الطولية حتى تظهر الشجرة كاملة
  const dist = Math.max(10, 7 / camera.aspect);
  camera.position.sub(controls.target).setLength(dist).add(controls.target);
}
camera.position.set(0, 3.4, 10);
addEventListener('resize', resize);
resize();

/* ========== 3) أدوات مساعدة ========== */
const tree = new THREE.Group();
scene.add(tree);
const mat = (color, roughness = 0.6, metalness = 0.1) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
function mesh(geo, material, pos, parent = scene) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos);
  parent.add(m);
  return m;
}
// صورة دائرية ناعمة للجزيئات (تُرسم بالكود)
const dotCanvas = document.createElement('canvas');
dotCanvas.width = dotCanvas.height = 64;
const ctx2d = dotCanvas.getContext('2d');
const grad = ctx2d.createRadialGradient(32, 32, 0, 32, 32, 32);
grad.addColorStop(0, 'rgba(255,255,255,1)');
grad.addColorStop(1, 'rgba(255,255,255,0)');
ctx2d.fillStyle = grad;
ctx2d.fillRect(0, 0, 64, 64);
const dot = new THREE.CanvasTexture(dotCanvas);
const points = (positions, color, size, opacity = 1) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({
    color, size, opacity, map: dot, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
};
// نقطة على سطح الشجرة: t من 0 (أسفل) إلى 1 (القمة)
const radiusAt = (t) => ((1 - t) * 1.9 + 0.08) * (1 - 0.28 * ((t * 7) % 1));
const onTree = (t, a, k = 1) => V(Math.cos(a) * radiusAt(t) * k, 0.7 + t * 4.3, Math.sin(a) * radiusAt(t) * k);

/* ========== 4) أوراق الشجرة (تتجمع من الجزيئات) ========== */
const COUNT = mobile ? 7000 : 11000;
const needles = new THREE.InstancedMesh(new THREE.ConeGeometry(0.035, 0.26, 3), mat(0xffffff, 0.8), COUNT);
needles.frustumCulled = false;
const data = [];
const dummy = new THREE.Object3D();
const up = V(0, 1, 0);
const color = new THREE.Color();
for (let i = 0; i < COUNT; i++) {
  const t = 1 - Math.sqrt(Math.random());          // كثافة أكبر في الأسفل
  const a = rand(0, Math.PI * 2);
  const end = onTree(t, a, 0.35 + 0.65 * Math.sqrt(Math.random()));
  const dir = V(Math.cos(a) + rand(-.5, .5), rand(-.6, .3), Math.sin(a) + rand(-.5, .5)).normalize();
  data.push({
    end,
    start: V(0, 0, 0).randomDirection().multiplyScalar(rand(4, 9)).add(V(0, 3, 0)),
    q: new THREE.Quaternion().setFromUnitVectors(up, dir),
    delay: t * 0.45 + rand(0, 0.15)
  });
  if (Math.random() < 0.05) color.set(0xcfe3e8);   // لمسة ثلج على الأغصان
  else color.setHSL(rand(.36, .42), rand(.5, .7), rand(.09, .22));
  needles.setColorAt(i, color);
}
tree.add(needles);

const ease = (x) => 1 - Math.pow(1 - THREE.MathUtils.clamp(x, 0, 1), 3);
function assemble(progress) {
  data.forEach((d, i) => {
    const p = ease((progress - d.delay) / 0.4);
    dummy.position.lerpVectors(d.start, d.end, p);
    dummy.quaternion.copy(d.q);
    dummy.scale.setScalar(0.35 + 0.65 * p);
    dummy.updateMatrix();
    needles.setMatrixAt(i, dummy.matrix);
  });
  needles.instanceMatrix.needsUpdate = true;
}

/* ========== 5) الجذع والكرات والأضواء والنجمة ========== */
mesh(new THREE.CylinderGeometry(.18, .28, 1.1, 12), mat(0x3b2314, 1), [0, .55, 0], tree);

const ornaments = [];   // عناصر تظهر بتكبير تدريجي: { obj, delay }
const ballColors = [0x9b1230, 0xd9b56d, 0xe8e4dc, 0x6d0f24];
const ballGeo = new THREE.SphereGeometry(.11, 20, 16);
const ballMats = ballColors.map((c) => mat(c, .22, .75));
for (let i = 0; i < 60; i++) {
  const t = (i / 60) * 0.88 + 0.03;
  const b = mesh(ballGeo, ballMats[i % 4], onTree(t, i * 2.4, 1.03).toArray(), tree);
  ornaments.push({ obj: b, delay: 0.55 + t * 0.35 });
}

// سلسلة أضواء حلزونية
const LIGHTS = 170;
const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(.035, 8, 8), new THREE.MeshBasicMaterial(), LIGHTS);
const lightColors = [0xffc766, 0xff5a5a, 0xfff1d0, 0xffb040].map((c) => new THREE.Color(c));
for (let i = 0; i < LIGHTS; i++) {
  const t = i / LIGHTS;
  dummy.position.copy(onTree(t, t * Math.PI * 13, 1.08));
  dummy.quaternion.identity();
  dummy.scale.setScalar(1);
  dummy.updateMatrix();
  lights.setMatrixAt(i, dummy.matrix);
  lights.setColorAt(i, lightColors[i % 4]);
}
tree.add(lights);

// شكل النجمة
const starShape = new THREE.Shape();
for (let i = 0; i < 10; i++) {
  const r = i % 2 ? .16 : .4, a = i * Math.PI / 5 + Math.PI / 2;
  starShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
}
const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: .08, bevelSize: .02, bevelThickness: .02 });
starGeo.center();
const star = mesh(starGeo, new THREE.MeshStandardMaterial({ color: 0xffd36b, emissive: 0xffb52e, emissiveIntensity: 1.6 }), [0, 5.25, 0], tree);
ornaments.push({ obj: star, delay: 0.95 });

/* ========== 6) ورود ثلاثية الأبعاد ========== */
const petalMat = mat(0xa30f2d, .55);
petalMat.side = THREE.DoubleSide;
function makeRose() {
  const rose = new THREE.Group();
  for (let i = 0; i < 15; i++) {
    const r = .035 + i * .009;
    const petal = mesh(new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * .85, Math.PI * .4, Math.PI * .45),
      petalMat, [0, r * .35, 0], rose);
    petal.rotation.y = i * 2.4;
  }
  return rose;
}
for (let i = 0; i < 9; i++) {
  const t = 0.08 + i * 0.09, a = i * 3.9 + 1;
  const rose = makeRose();
  rose.position.copy(onTree(t, a, 1.1));
  rose.lookAt(rose.position.x * 3, rose.position.y + 1, rose.position.z * 3);
  rose.rotateX(Math.PI / 2);   // وجه الوردة للخارج
  tree.add(rose);
  ornaments.push({ obj: rose, delay: 0.65 + t * 0.3 });
}

/* ========== 7) الهدايا ========== */
const ribbon = mat(0xd9b56d, .3, .7);
[[-1.5, .9, .7, 0x7d1128], [1.4, 1, .65, 0x123c32], [-.6, 1.8, .5, 0xe8e4dc],
 [.55, 1.85, .55, 0x8c1c36], [-1.9, -.4, .55, 0x1c2a4a]].forEach(([x, z, s, c], i) => {
  const gift = new THREE.Group();
  mesh(new THREE.BoxGeometry(s, s, s), mat(c, .5), [0, s / 2, 0], gift);
  mesh(new THREE.BoxGeometry(s * 1.03, s * 1.03, s * .14), ribbon, [0, s / 2, 0], gift);
  mesh(new THREE.BoxGeometry(s * .14, s * 1.04, s * 1.04), ribbon, [0, s / 2, 0], gift);
  [-1, 1].forEach((side) => {   // العقدة
    const loop = mesh(new THREE.TorusGeometry(s * .14, s * .035, 8, 20), ribbon, [side * s * .12, s * 1.09, 0], gift);
    loop.rotation.y = side * .4;
  });
  gift.position.set(x, 0, z);
  gift.rotation.y = i * .7;
  scene.add(gift);
  ornaments.push({ obj: gift, delay: 0.6 + i * .07 });
});

/* ========== 8) بابا نويل ========== */
const santa = new THREE.Group();
const red = mat(0xa8132b), white = mat(0xf2eee6, .9), black = mat(0x111111, .4), skin = mat(0xe3ac8c);
const ball = (r, m, p) => mesh(new THREE.SphereGeometry(r, 20, 16), m, p, santa);
const tube = (a, b, h, m, p) => mesh(new THREE.CylinderGeometry(a, b, h, 20), m, p, santa);
[-.14, .14].forEach((x) => { tube(.1, .1, .3, red, [x, .2, 0]); ball(.12, black, [x, .08, .05]); });
ball(.36, red, [0, .62, 0]);
tube(.355, .355, .09, black, [0, .57, 0]);
mesh(new THREE.BoxGeometry(.13, .11, .04), ribbon, [0, .57, .36], santa);
ball(.21, skin, [0, 1.1, 0]);
ball(.18, white, [0, .98, .11]).scale.set(1, 1.1, .7);    // اللحية
[-.07, .07].forEach((x) => ball(.025, black, [x, 1.15, .19]));
ball(.04, red, [0, 1.09, .22]);
tube(.215, .215, .08, white, [0, 1.25, 0]);
tube(.01, .2, .38, red, [0, 1.46, 0]);
ball(.07, white, [0, 1.66, 0]);
const arm = (side) => {
  const g = new THREE.Group();
  g.position.set(side * .28, .82, 0);
  mesh(new THREE.CylinderGeometry(.08, .09, .42, 12), red, [0, -.2, 0], g);
  mesh(new THREE.SphereGeometry(.09, 12, 10), black, [0, -.43, 0], g);
  g.rotation.z = side * .6;
  santa.add(g);
  return g;
};
arm(-1);
const wavingArm = arm(1);
santa.position.set(2.05, 0, .3);
santa.rotation.y = -.25;
scene.add(santa);
ornaments.push({ obj: santa, delay: 0.85 });

/* ========== 9) الأرض والثلج والجزيئات ========== */
const floor = mesh(new THREE.PlaneGeometry(9, 9),
  new THREE.MeshBasicMaterial({ map: dot, color: 0x3a3020, transparent: true, depthWrite: false }), [0, -.01, 0]);
floor.rotation.x = -Math.PI / 2;

const cloud = (n, spread, height) => {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([rand(-spread, spread), rand(0, height), rand(-spread, spread)], i * 3);
  return a;
};
const snow = points(cloud(mobile ? 700 : 1400, 7, 9), 0xdde8ff, .07, .75);
const dust = points(cloud(400, 9, 9), 0xd9b56d, .05, .55);
scene.add(snow, dust);

/* ========== 10) القلوب وبتلات الورد المتطايرة ========== */
const heart = new THREE.Shape();
heart.moveTo(0, -.5);
heart.bezierCurveTo(-.9, .1, -.45, .75, 0, .3);
heart.bezierCurveTo(.45, .75, .9, .1, 0, -.5);
const heartGeo = new THREE.ShapeGeometry(heart);
const petalGeo = new THREE.SphereGeometry(.6, 8, 6, 0, Math.PI * .7, Math.PI * .3, Math.PI * .4);
petalGeo.center();
const heartMat = new THREE.MeshBasicMaterial({ color: 0xd92b55, side: THREE.DoubleSide });
const flyers = [];
for (let i = 0; i < 90; i++) {
  const isHeart = i % 3 === 0;
  const m = mesh(isHeart ? heartGeo : petalGeo, isHeart ? heartMat : petalMat, [rand(-4, 4), rand(0, 8), rand(-3, 3)]);
  m.scale.setScalar(rand(.1, .18));
  m.visible = false;
  flyers.push({ m, isHeart, speed: rand(.3, .8), phase: rand(0, 6) });
}

/* ========== 11) الرسالة ========== */
let typing;
$('openBtn').addEventListener('click', () => {
  $('openBtn').hidden = true;
  $('card').hidden = false;
  $('title').textContent = `إلى ${recipient}`;
  $('signature').textContent = CONFIG.signature;
  flyers.forEach((f) => (f.m.visible = true));
  // تأثير الكتابة حرفاً حرفاً
  let n = 0;
  clearInterval(typing);
  typing = setInterval(() => {
    $('message').textContent = CONFIG.message.slice(0, ++n);
    if (n >= CONFIG.message.length) clearInterval(typing);
  }, 55);
});
$('closeBtn').addEventListener('click', () => {
  clearInterval(typing);
  $('card').hidden = true;
  $('openBtn').hidden = false;
  flyers.forEach((f) => (f.m.visible = false));
});

/* ========== 12) الموسيقى ========== */
// لحن "ليلة صامتة" (ملك عام): [التردد، المدة بالنبضات]
const G = 392, A = 440, B = 493.9, C = 523.3, D = 587.3, E = 659.3, F = 698.5, e = 329.6, g = 392;
const phrase = [[G,1.5],[A,.5],[G,1],[e,3]];
const melody = [...phrase, ...phrase, [D,2],[D,1],[B,3], [C,2],[C,1],[g,3],
  [A,2],[A,1],[C,1.5],[B,.5],[A,1], ...phrase, [A,2],[A,1],[C,1.5],[B,.5],[A,1], ...phrase,
  [D,2],[D,1],[F,1.5],[D,.5],[B,1], [C,3],[E,3], [C,1],[g,1],[e,1],[g,1.5],[349.2,.5],[293.7,1],[261.6,5]];
let audio, player, playing = false;

function startSynth() {
  audio = new (window.AudioContext || window.webkitAudioContext)();
  let i = 0, next = audio.currentTime + .1;
  setInterval(() => {
    if (next > audio.currentTime + .3) return;
    const [freq, beats] = melody[i++ % melody.length];
    [[1, .12], [2, .03]].forEach(([mult, vol]) => {   // صوت يشبه صندوق الموسيقى
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.frequency.value = freq * mult;
      gain.gain.setValueAtTime(0, next);
      gain.gain.linearRampToValueAtTime(vol, next + .02);
      gain.gain.exponentialRampToValueAtTime(.001, next + beats * .55 + .5);
      osc.connect(gain).connect(audio.destination);
      osc.start(next);
      osc.stop(next + beats * .55 + .6);
    });
    next += beats * .55;
  }, 100);
}
$('musicBtn').addEventListener('click', async () => {
  playing = !playing;
  if (CONFIG.musicFile) {
    player ||= Object.assign(new Audio(CONFIG.musicFile), { loop: true });
    if (playing) player.play().catch(() => alert('تعذّر تشغيل ملف الموسيقى'));
    else player.pause();
  } else {
    if (!audio) startSynth();
    await (playing ? audio.resume() : audio.suspend());
  }
  $('musicBtn').textContent = playing ? 'إيقاف الموسيقى' : 'تشغيل الموسيقى';
  $('musicBtn').setAttribute('aria-pressed', playing);
});

/* ========== 13) حلقة الحركة ========== */
const clock = new THREE.Clock();
let time = 0, progress = calm ? 1.2 : 0, built = false;
$('status').hidden = true;

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05);
  time += dt;

  if (!built) {
    progress += dt / 5;          // مدة التجميع نحو 6 ثوانٍ
    assemble(progress);
    ornaments.forEach((o) => o.obj.scale.setScalar(Math.max(.001, ease((progress - o.delay) / .25))));
    lights.count = Math.floor(LIGHTS * THREE.MathUtils.clamp((progress - .5) * 2, 0, 1));
    if (progress >= 1.25) { built = true; $('openBtn').hidden = false; }
  }

  // وميض الأضواء والنجمة
  for (let i = 0; i < LIGHTS; i++) {
    color.copy(lightColors[i % 4]).multiplyScalar(1.3 + Math.sin(time * 3 + i * 1.7));
    lights.setColorAt(i, color);
  }
  lights.instanceColor.needsUpdate = true;
  star.rotation.y = time;
  tree.rotation.z = calm ? 0 : Math.sin(time * .8) * .008;   // تمايل خفيف
  wavingArm.rotation.z = 2.3 + Math.sin(time * 4) * .3;      // تلويح بابا نويل

  // تساقط الثلج
  const p = snow.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let y = p.getY(i) - dt * (.35 + (i % 5) * .06);
    if (y < 0) y = 9;
    p.setY(i, y);
  }
  p.needsUpdate = true;
  dust.rotation.y = time * .03;

  // القلوب تصعد والبتلات تسقط
  flyers.forEach((f) => {
    if (!f.m.visible) return;
    f.m.position.y += dt * f.speed * (f.isHeart ? 1 : -1);
    f.m.position.x += Math.sin(time + f.phase) * dt * .3;
    if (f.m.position.y > 8) f.m.position.y = 0;
    if (f.m.position.y < 0) f.m.position.y = 8;
    f.m.rotation.y += dt * 1.5;
    if (!f.isHeart) f.m.rotation.x += dt;
  });

  controls.update();
  composer.render();
});