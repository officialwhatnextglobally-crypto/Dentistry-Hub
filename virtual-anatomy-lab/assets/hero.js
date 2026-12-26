// The opening picture: a real 3D molar that turns by itself while a line opens it to show the inside.
// It starts as two still pictures, so the page opens at once, and changes to 3D when the model has loaded.
{
const box = document.getElementById('reveal'), slide = box.querySelector('input'), button = document.getElementById('move'), FRONT = -.3, LOOP = 15;
let x = 50, clock = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, turn = FRONT, tooth = null, frame = 0, last = 0, seen = true, goal = null;
const label = () => { button.textContent = playing ? 'Pause' : 'Play'; };
const setX = v => { x = v; box.style.setProperty('--x', v + '%'); if (goal === null) slide.value = v; };
const ease = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
function step(now) {
  frame = 0; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  if (playing) {
    clock += dt; const u = clock / LOOP * 2 * Math.PI;
    if (tooth) { // one full turn, slower at the front, where the line opens the tooth and closes it again
      const to = FRONT + u - .62 * Math.sin(u); turn += (to - turn) * (1 - Math.exp(-dt * 5)); setX(x + (100 * ease((Math.cos(u - .12) + .15) / .95) - x) * (1 - Math.exp(-dt * 5)));
    } else setX(50 - 46 * Math.cos(clock * 1.1 + Math.PI / 2));
  } else if (goal !== null) { // the student has the line: bring the cut side to the front and follow the finger
    setX(goal); const to = FRONT + Math.round((turn - FRONT) / (2 * Math.PI)) * 2 * Math.PI; turn += (to - turn) * (1 - Math.exp(-dt * 7)); if (Math.abs(to - turn) < .002) turn = to;
    if (tooth && turn !== to) wake();
  }
  tooth?.draw(turn, x / 100); if (playing) wake();
}
function wake() { if (!frame && seen) frame = requestAnimationFrame(step); }
slide.oninput = () => { playing = false; goal = +slide.value; label(); wake(); };
button.onclick = () => { playing = !playing; if (playing) { goal = null; clock = Math.round((turn - FRONT) / (2 * Math.PI)) * LOOP + (goalPhase()); } else goal = null; label(); wake(); };
const goalPhase = () => { const part = ((turn - FRONT) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI; let u = part; for (let i = 0; i < 20; i++) u = part + .62 * Math.sin(u); return u / (2 * Math.PI) * LOOP; };
new IntersectionObserver(e => { seen = e[0].isIntersecting; last = 0; wake(); }).observe(box); // rests while it is off the screen
label(); setX(50); wake();

const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
const begin = () => Promise.all([load('./assets/three-lab.min.js'), load('./assets/hero-tooth.js')]).then(build).catch(() => {}); // on any problem the still pictures stay
document.readyState === 'complete' ? begin() : addEventListener('load', begin);

async function build() {
  const raw = atob(HERO.data), zip = new Uint8Array(raw.length); for (let i = 0; i < zip.length; i++) zip[i] = raw.charCodeAt(i); const bytes = THREE.gunzipSync(zip); HERO.data = null;
  function unpack(name) { // small differences between neighbours, as in lab.js
    const [n, m, start] = HERO.index[name]; let at = start;
    const plane = (count, width) => { const o = new Uint32Array(count); for (let k = 0; k < width; k++) { for (let i = 0; i < count; i++) o[i] |= bytes[at + i] << (8 * k); at += count; } return o; };
    const values = (type, width, scale) => { const o = new type(n * 3); for (let c = 0; c < 3; c++) { const d = plane(n, width); let v = 0; for (let i = 0; i < n; i++) { v += (d[i] >>> 1) ^ -(d[i] & 1); o[i * 3 + c] = scale ? scale(v) : v; } } return o; };
    const g = new THREE.BufferGeometry(), add = (k, a) => g.setAttribute(k, new THREE.BufferAttribute(a, 3, true));
    add('position', values(Int16Array, 3)); add('normal', values(Int16Array, 2, v => v * 64)); add('color', values(Uint16Array, 2, v => Math.pow(v / 255, 2.2) * 65535));
    const code = plane(m, 3), idx = new Uint32Array(m); let top = 0; for (let i = 0; i < m; i++) { idx[i] = top - code[i]; if (idx[i] === top) top++; }
    g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
  }
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }), scene = new THREE.Scene(), model = new THREE.Group(), camera = new THREE.PerspectiveCamera(24, 1, 5, 400);
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = .98; r.autoClear = false; scene.add(model);
  const studio = (back, blur, lights) => { const room = new THREE.Scene(); room.background = new THREE.Color(back);
    for (const [w, h, a, b, c, tint, power] of lights) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide })); p.position.set(a, b, c); p.lookAt(0, 0, 0); room.add(p); }
    return new THREE.PMREMGenerator(r).fromScene(room, blur).texture; };
  scene.environment = studio('#5d7288', .02, [[6, 5, -7, 7, 7, '#fff6ea', 15], [1.6, 11, 10, 2, 5, '#eaf5ff', 13], [9, 5, 0, 11, -2, '#ffffff', 6], [14, 8, 0, 0, 13, '#fff8ee', 1.5], [5, 10, -10, 1, -7, '#b4e4ff', 5], [5, 10, 10, 1, -7, '#b4e4ff', 5]]); scene.environmentIntensity = .62;
  const pastel = studio('#b9c6d4', .05, [[6, 9, -10, 4, 4, '#ffe9b0', 4.2], [2.5, 12, 9, 1, 5, '#a8f0f4', 4.6], [9, 5, 0, 11, 1, '#ffffff', 4], [8, 5, -2, -9, 7, '#ffc9dc', 2.2], [5, 10, 8, 2, -8, '#b9c4ff', 3.4], [5, 10, -8, 1, -8, '#a5ecec', 3]]);
  const key = new THREE.DirectionalLight('#fff3e2', 1.9), fill = new THREE.DirectionalLight('#cfe6ff', .5); key.position.set(-26, 40, 48); fill.position.set(40, 8, 30); scene.add(key, fill);
  const im = new Image(); im.src = HERO.face; await im.decode(); const face = new THREE.Texture(im); face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 4; face.needsUpdate = true;
  const LOOK = { crown: [.26, 1], enamel: [.26, 1], root: [.4, .35], cementum: [.55, 0], cdentin: [.4, .25], rdentin: [.4, .25], pulp: [.34, .25], artery: [.3, .5], vein: [.3, .5], nerve: [.34, .4] };
  const outside = [], inside = [];
  for (const name of Object.keys(HERO.index)) {
    const kind = name.replace('_c', ''), cut = name !== kind, pearl = kind === 'crown' || kind === 'enamel', m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: LOOK[kind][0], clearcoat: LOOK[kind][1], clearcoatRoughness: .06 });
    if (pearl) Object.assign(m, { envMap: pastel, envMapIntensity: .8, ior: 1.9, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [100, 330] });
    if (cut && !/artery|vein|nerve/.test(kind)) { // the painted cut surface
      m.onBeforeCompile = s => { s.uniforms.uFace = { value: face };
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position * 20.;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uFace; varying vec3 vO;')
          .replace('#include <color_fragment>', `#include <color_fragment>
            float dep = vO.z + .9 - .55 * abs(vO.x), face = ${kind === 'pulp' ? 'smoothstep(-.86, -.8, dep)' : 'smoothstep(-.05, -.015, dep)'};
            if (face > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uFace, vec2((vO.x + 9.) / 18., 1. - (12.7 - vO.y) / 28.2)).rgb, face);`)
          .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
            #ifdef USE_CLEARCOAT
              material.clearcoat *= 1. - face;
            #endif
            #ifdef USE_IRIDESCENCE
              material.iridescence *= 1. - face; material.iridescenceThickness *= 1. - face; material.roughness = mix(material.roughness, .5, face); material.specularColor = mix(material.specularColor, vec3(.04), face);
            #endif`); };
      m.customProgramCacheKey = () => kind === 'pulp' ? 'heroPulp' : 'heroCut';
    }
    const mesh = new THREE.Mesh(unpack(name), m); mesh.scale.setScalar(20); mesh.position.y = 2.4; model.add(mesh); (cut ? inside : outside).push(mesh);
  }
  // the canvas is wider than the still pictures, because the tooth needs room to turn
  const WIDE = 1.5; let w = 0, h = 0, dpr = Math.min(devicePixelRatio, 2), slow = 0, before = 0;
  function size() { const a = Math.round(box.clientWidth * WIDE), b = box.clientHeight; if (a !== w || b !== h) { w = a; h = b; r.setPixelRatio(dpr); r.setSize(w, h, false); } }
  camera.position.z = 100;
  const SPAN = 22.2, LIFTY = -3.6; // matches the framing of the still pictures
  camera.fov = 2 * Math.atan(SPAN / 200) * 180 / Math.PI;
  const show = (list, on) => list.forEach(m => { m.visible = on; });
  const draw = (a, part) => {
    size(); camera.aspect = w / h; camera.updateProjectionMatrix(); model.rotation.set(.2, a, 0, 'XYZ'); model.position.set(.25, LIFTY, 0);
    const line = Math.round(w * (.5 + (part - .5) / WIDE)), l = part <= .004 ? 0 : part >= .996 ? w : line;
    r.setScissorTest(false); r.clear(); r.setScissorTest(true);
    if (l > 0) { show(inside, true); show(outside, false); r.setScissor(0, 0, l, h); r.render(scene, camera); }
    if (l < w) { show(inside, false); show(outside, true); r.setScissor(l, 0, w - l, h); r.render(scene, camera); }
    const t = performance.now(), gap = t - before; before = t; if (playing && gap < 400) { slow = gap > 40 ? slow + 1 : Math.max(0, slow - .5); if (slow > 12 && dpr > 1) { dpr = 1; w = 0; slow = 0; } } // fewer pixels on slower phones
  };
  canvas.addEventListener('webglcontextlost', () => { tooth = null; box.classList.remove('live'); turn = FRONT; });
  draw(turn, x / 100); box.prepend(canvas); box.classList.add('live'); clock = 0; tooth = { draw }; wake();
  window.heroTest = { draw, set(a, p) { playing = false; goal = null; turn = a; setX(p); label(); draw(a, p / 100); }, state: () => ({ turn, x, playing, dpr }) };
}
}
