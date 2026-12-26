// Human brain viewer. Model space is in mm: x towards the patient's left, y up, z towards the front. The model holds the left half; the right half is its mirror image.
{
const $ = id => document.getElementById(id), words = t => t ? t.split(' ') : [];
addEventListener('error', () => { const w = $('wait'); if (w) w.textContent = 'The 3D brain could not start on this device. Please try another browser.'; });
const { PARTS, LAYERS, LOBES, SWITCHES, COLOURS, JOURNEY, BRAIN } = window, INDEX = BRAIN.index, NAMES = Object.keys(INDEX);
for (const p of Object.values(PARTS)) { p.list = words(p.m); if (p.half) p.halfView = p.view || [1.42, .08]; }
for (const l of LAYERS) for (const k of ['show', 'glass', 'parts', 'inside']) l[k] = words(l[k]);
const LOBEOF = {}; for (const [id, [colour, m]] of Object.entries(LOBES)) for (const k of words(m)) LOBEOF[k] = [id, colour];
const GROUP = {}; for (const [g, , m] of SWITCHES) for (const k of words(m)) GROUP[k] = g;
const CORTEX = PARTS.cerebrum.list, isCortex = k => k in LOBEOF, FLUID = ['latv', 'third', 'aqueduct', 'fourth'], VESSELS = NAMES.filter(k => GROUP[k] === 'arteries' || GROUP[k] === 'veins'), INSIDE = NAMES.filter(k => !VESSELS.includes(k) && GROUP[k] !== 'dura');
const ZONES = k => GROUP[k] === 'cerebellum' || k === 'pons' || k === 'medulla' ? '#E58BA0' : k === 'midbrain' || k === 'tectum' ? '#F0A04B' : FLUID.includes(k) ? '#4DB3E6' : '#8FB4EA';
const canvas = $('view'), stage = $('stage'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, RAD = Math.PI / 180, FOV = 24;

// ---------- unpacking: small differences between neighbours, zipped ----------
const bytes = [];
function unzip(w) { const raw = atob(BRAIN.pack[w]), b = new Uint8Array(raw.length); for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i); bytes[w] = THREE.gunzipSync(b); BRAIN.pack[w] = null; }
unzip(0);
const ready = k => !!bytes[INDEX[k][0]], shapes = {};
function shape(name) {
  if (shapes[name]) return shapes[name];
  const [w, n, m, start, ...low] = INDEX[name], b = bytes[w]; let at = start;
  const plane = (count, width) => { const o = new Uint32Array(count); for (let k = 0; k < width; k++) { for (let i = 0; i < count; i++) o[i] |= b[at + i] << (8 * k); at += count; } return o; };
  const undo = d => { let v = 0; return i => v += (d[i] >>> 1) ^ -(d[i] & 1); };
  const position = new Float32Array(n * 3), shade = new Uint8Array(n);
  for (let c = 0; c < 3; c++) { const next = undo(plane(n, 2)); for (let i = 0; i < n; i++) position[i * 3 + c] = low[c] + next(i) * .01; }
  { const next = undo(plane(n, 2)); for (let i = 0; i < n; i++) shade[i] = next(i); }
  const tag = b.slice(at, at + n); at += n;
  const code = plane(m, 3), idx = n > 65535 ? new Uint32Array(m) : new Uint16Array(m); let top = 0; for (let i = 0; i < m; i++) { idx[i] = top - code[i]; if (idx[i] === top) top++; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  const normal = g.attributes.normal.array, mid = [0, 0, 0];
  for (let i = 0; i < n; i++) { // points on the midline: the cut face looks to the side, the rim has no sideways tilt, so the halves join without a seam
    if (tag[i] === 255) { normal[i * 3] = -1; normal[i * 3 + 1] = normal[i * 3 + 2] = 0; }
    else if (position[i * 3] < .02 && position[i * 3] > -.02) { normal[i * 3] = 0; const l = Math.hypot(normal[i * 3 + 1], normal[i * 3 + 2]) || 1; normal[i * 3 + 1] /= l; normal[i * 3 + 2] /= l; }
    for (let c = 0; c < 3; c++) mid[c] += position[i * 3 + c] / n;
  }
  g.setAttribute('shade', new THREE.BufferAttribute(shade, 1, true)); g.setAttribute('tag', new THREE.BufferAttribute(tag, 1)); g.computeBoundingSphere();
  return shapes[name] = { g, mid, position, normal, shade, tag, n };
}

// ---------- scene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
const scene = new THREE.Scene(), idScene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 60, 1600), model = new THREE.Group(), idModel = new THREE.Group(); scene.add(model); idScene.add(idModel);
{ // studio softboxes in a dark blue room, as in the molar module
  const room = new THREE.Scene(); room.background = new THREE.Color('#5d7288');
  for (const [w, h, x, y, z, power, tint] of [[6, 5, -7, 7, 7, 15, '#fff6ea'], [1.6, 11, 10, 2, 5, 13, '#eaf5ff'], [9, 5, 0, 11, -2, 6, '#ffffff'], [14, 8, 0, 0, 13, 1.5, '#fff8ee'], [5, 10, -10, 1, -7, 5, '#b4e4ff'], [5, 10, 10, 1, -7, 5, '#b4e4ff']]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); room.add(p); }
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, .02).texture; scene.environmentIntensity = .55;
}
for (const [c, power, x, y, z] of [['#fff3e2', 2.2, -30, 46, 52], ['#cfe6ff', .55, 46, 8, 30]]) { const l = new THREE.DirectionalLight(c, power); l.position.set(x, y, z); scene.add(l); }

// ---------- materials ----------
const shared = { uPlane: { value: new THREE.Vector4(0, 0, 0, 0) }, uFlow: { value: -99 }, uGrooves: { value: 0 } };
const GLSL = `
varying vec3 vO; varying float vShade, vHot, vGroove, vCap, vAlong; uniform vec4 uPlane; uniform vec3 uTint, uCapTint, uC, uR; uniform float uHot, uShow, uFlow, uGlass, uBump, uVary, uBlood, uGrooves, uFolia;
uniform mat3 normalMatrix;
float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y), mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ return n3(p) * .6 + n3(p * 2.7 + 7.) * .4; }`;
const VERT = s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
  attribute float shade, tag; uniform float uSulcus, uSide; varying vec3 vO; varying float vShade, vHot, vGroove, vCap, vAlong;`)
  .replace('#include <begin_vertex>', `#include <begin_vertex>
  vO = vec3(position.x * uSide, position.yz); vShade = shade; vCap = step(254.5, tag); vAlong = tag; vGroove = tag > .5 && tag < 30. ? tag : 0.; vHot = uSulcus < .5 ? 1. : 1. - step(.5, abs(tag - uSulcus));`); };
const LOOK = k => isCortex(k) ? [.42, .5, .07, .1] : k === 'cbl' ? [.45, .4, .05, .08] : k === 'wm' ? [.5, .25, .08, .08] : VESSELS.includes(k) ? [.3, .7, 0, .03] : FLUID.includes(k) ? [.18, .9, 0, .03] : GROUP[k] === 'dura' ? [.55, .2, .05, .08] : [.42, .4, .05, .07];
function paintKit(k, side) {
  const [rough, coat, bump, vary] = LOOK(k), u = { ...shared, uTint: { value: new THREE.Color(natural(k)) }, uCapTint: { value: new THREE.Color(isCortex(k) ? '#B98A80' : k === 'cbl' ? '#C09A8E' : natural(k)) }, uC: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3(1, 1, 1) }, uHot: { value: 0 }, uShow: { value: 0 }, uSulcus: { value: 0 }, uSide: { value: side }, uBump: { value: bump }, uVary: { value: vary }, uBlood: { value: VESSELS.includes(k) ? 1 : 0 }, uFolia: { value: k === 'cbl' ? 1 : 0 } };
  return { rough, coat, u };
}
const natural = k => COLOURS[k] || COLOURS.cortex;
const HOT = `float reg = 1. - smoothstep(.8, 1., length((vec3(abs(vO.x), vO.yz) - uC) / uR)); float hot = uHot * reg * smoothstep(.35, .65, vHot);`;
const FADE = `if (dot(vO, uPlane.xyz) > uPlane.w && dot(uPlane.xyz, uPlane.xyz) > .1) discard; if (uShow < .999 && h3(vec3(gl_FragCoord.xy, 3.)) >= uShow) discard;`;
function solid(k, kit) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: kit.rough, clearcoat: kit.coat, clearcoatRoughness: .28 }), u = { ...kit.u, uGlass: { value: 0 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); VERT(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + GLSL).replace('#include <clipping_planes_fragment>', FADE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${HOT}
        float px = length(fwidth(vO)), near = smoothstep(1.6, .3, px), cap = step(.5, vCap), folded = 1. - cap;
        vec3 base = uTint; base *= 1. + (n3(vO * .07) * .6 + n3(vO * .3) * .4 - .5) * uVary * 2.4; base *= 1. + (fb(vO * 1.7) - .5) * uVary * near * 1.6;
        float open = mix(1., smoothstep(-.06, .78, vShade), folded); base *= mix(vec3(.36, .17, .17), vec3(1.), open);
        if (uFolia > .5 && cap > .5) base = mix(uTint * .82, vec3(.95, .89, .8), smoothstep(.09, .2, vShade));
        if (uGrooves > 0. && vGroove > .5) { float id = floor(vGroove + .5); if (abs(vGroove - id) < .02) { vec3 hue = .5 + .5 * cos(6.2832 * (id * .381 + vec3(0., .33, .67))); if (abs(id - ${BRAIN.sulci.its}.) < .5) hue = vec3(1., .5, .08); base = mix(base, hue * .75, uGrooves * .62); } }
        diffuseColor.rgb = mix(base, vec3(.01, .52, .45) * (.62 + .6 * dot(base, vec3(.333))) * mix(.72, 1., open), hot * .86);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (uBump > 0. && near > 0. && cap < .5) { vec3 q = vO * 1.7; float e = max(.14, px), f0 = fb(q); vec3 g = vec3(fb(q + vec3(e,0,0)), fb(q + vec3(0,e,0)), fb(q + vec3(0,0,e))) - f0; g = normalMatrix * (g / e); g -= normal * dot(g, normal); normal = normalize(normal - g * uBump * 2. * near); }`)
      .replace('#include <opaque_fragment>', `outgoingLight += vec3(0., .14, .12) * hot;
        if (uBlood > .5 && uFlow > -9.) { float w = mod(vAlong - uFlow, 62.) - 31.; outgoingLight += (uTint * .8 + .25) * exp(-w * w * .016) * .8; }
        if (!gl_FrontFacing && dot(uPlane.xyz, uPlane.xyz) > .1) outgoingLight = mix(uCapTint * (.86 + .14 * n3(vO * 1.3)), vec3(.03, .62, .54), hot * .75);
        #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'brain'; m.userData.u = u; return m;
}
// see-through pieces: first their depth, then only the front surface, so inner folds do not pile up
function glassPair(k, kit) {
  const u = { ...kit.u, uShow: { value: 0 }, uGlass: { value: 1 } }, make = (key, props, frag) => { const m = new THREE.MeshBasicMaterial({ transparent: true, ...props }); m.onBeforeCompile = s => { Object.assign(s.uniforms, u); VERT(s); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvN = normalize(normalMatrix * normal); vP = -mvPosition.xyz;').replace('void main() {', 'varying vec3 vN, vP; void main() {'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vP;' + GLSL).replace('#include <clipping_planes_fragment>', FADE.split('if (uShow')[0]).replace('#include <opaque_fragment>', frag + '\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => key; return m; };
  return { u, pre: make('pre', { colorWrite: false }, ''), skin: make('skin', { depthWrite: false, depthFunc: THREE.LessEqualDepth }, `${HOT}
    float fr = 1. - abs(dot(normalize(vN), normalize(vP))), thick = uGlass; vec3 tint = thick > 1.5 ? uTint * 1.05 : mix(uTint, vec3(.62, .82, 1.), .62);
    outgoingLight = mix(tint * (.75 + .5 * fr), vec3(.08, .85, .75), hot * .8); if (uBlood < .5 && thick < 1.5) outgoingLight *= .55 + .45 * vShade; diffuseColor.a = uShow * (thick > 1.5 ? mix(.34, .85, fr) + hot * .3 : mix(.045, .5, fr * fr) + hot * .25);`) };
}
const idMaterial = (n, u) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...shared, uShow: u.uShow, uSide: u.uSide, uId: { value: n }, uMode: idMode, uFar: idFar }, vertexShader: 'attribute float tag; uniform float uSide; varying vec3 vO; varying float vT, vD; void main(){ vO = vec3(position.x * uSide, position.yz); vT = tag; vec4 e = modelViewMatrix * vec4(position, 1.); vD = -e.z; gl_Position = projectionMatrix * e; }',
  fragmentShader: 'uniform float uId, uMode, uSide, uShow; uniform vec4 uPlane; uniform float uFar; varying vec3 vO; varying float vT, vD; void main(){ if (dot(vO, uPlane.xyz) > uPlane.w && dot(uPlane.xyz, uPlane.xyz) > .1 || uShow < .5) discard; gl_FragColor = uMode > .5 ? vec4((vO + 128.) / 255., 1.) : vec4(uId / 255., floor(vT + .5) / 255., clamp((vD - uFar + 128.) / 255., 0., 1.), 1.); }' });
const idMode = { value: 0 }, idFar = { value: 500 };

// ---------- cut faces: a slice is filled in, one structure at a time, wherever the slice passes through the inside of a piece ----------
const CAPS = ['cbl', ...CORTEX, 'wm', 'pons', 'medulla', 'midbrain', 'tectum', 'cc', 'ic', 'fornix', 'thal', 'hypo', 'mamm', 'pineal', 'caud', 'put', 'gp', 'hippo', 'amyg', 'genic', 'optic', 'latv', 'third', 'aqueduct', 'fourth', 'choroid'];
const capScene = new THREE.Scene(), capModel = new THREE.Group(), counters = {}, faces = []; capScene.add(capModel);
const counter = (k, side) => counters[k + side] ||= [[THREE.BackSide, THREE.IncrementWrapStencilOp], [THREE.FrontSide, THREE.DecrementWrapStencilOp]].map(([face, op]) => { const m = new THREE.Mesh(shape(k).g, new THREE.ShaderMaterial({ side: face, colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: op, uniforms: { uPlane: shared.uPlane, uSide: { value: side } }, vertexShader: 'uniform float uSide; varying vec3 vO; void main(){ vO = vec3(position.x * uSide, position.yz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec4 uPlane; varying vec3 vO; void main(){ if (dot(vO, uPlane.xyz) > uPlane.w) discard; gl_FragColor = vec4(1.); }' })); m.scale.x = side; m.frustumCulled = false; capModel.add(m); return m; });
function face(i) { return faces[i] ||= (() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.ShaderMaterial({ side: THREE.DoubleSide, stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.ZeroStencilOp, stencilZFail: THREE.ZeroStencilOp, stencilZPass: THREE.ZeroStencilOp, uniforms: { uCol: { value: new THREE.Color() }, uId: { value: 0 }, uMode: { value: 0 } }, vertexShader: 'varying vec3 vO; void main(){ vO = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 uCol; uniform float uId, uMode; varying vec3 vO; float h(vec2 p){ return fract(sin(dot(floor(p), vec2(12.98, 78.23))) * 43758.5); } void main(){ if (uMode > .5) { gl_FragColor = vec4(uId / 255., 254. / 255., 0., 1.); return; } gl_FragColor = vec4(uCol * (.96 + .06 * h(vO.xy * 2.2)), 1.);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; capModel.add(m); return m; })(); }
const grey = new THREE.Color('#B4877C'), glowing = new THREE.Color('#12B3A0'), mixed = new THREE.Color();
function capped(ids) {
  const groups = []; for (const k of CAPS) { const p = byKey[k + 1]; if (!p || p.goal < 1) continue; const hot = p.u.uHot.value > 0 && !PARTS[s.part]?.box, L = layer().lobes && LOBEOF[k], col = isCortex(k) ? L ? mixed.copy(grey).lerp(p.tint, .55) : mixed.copy(grey) : mixed.copy(p.tint); if (hot) col.lerp(glowing, .78); const key = ids ? k : isCortex(k) ? 'c' + col.getHexString() : k, last = groups.find(g => g.key === key); if (last) last.list.push(k); else groups.push({ key, list: [k], col: col.clone(), id: NAMES.indexOf(k) + 1 }); }
  for (const m of capModel.children) m.visible = false; const [n] = PLANES[s.slice], w = shared.uPlane.value.w;
  groups.forEach((g, i) => { for (const k of g.list) for (const side of [1, -1]) counter(k, side).forEach((m, j) => { m.visible = true; m.renderOrder = i * 3 + j; }); const q = face(i); q.visible = true; q.renderOrder = i * 3 + 2; q.rotation.set(n[1] ? -Math.PI / 2 : 0, n[0] ? Math.PI / 2 : 0, 0); q.position.set(n[0] * w, n[1] * w, n[2] * w); const u = q.material.uniforms; u.uCol.value.copy(g.col); u.uId.value = g.id; u.uMode.value = ids ? 1 : 0; });
  capModel.rotation.copy(model.rotation); capModel.position.copy(model.position); const auto = renderer.autoClear; renderer.autoClear = false; renderer.render(capScene, camera); renderer.autoClear = auto;
}
// labels on a slice sit in the middle of each cut structure
const SLICED = ['cortex', 'wm', 'cc', 'ic', 'insula', 'caud', 'put', 'gp', 'thal', 'hypo', 'hippo', 'amyg', 'fornix', 'latv', 'third', 'fourth', 'cerebellum', 'midbrain', 'pons', 'medulla'], sliceSpots = {};
function sliceLabels() {
  const { b, w, h } = seen, plane = shared.uPlane.value, [n] = PLANES[s.slice], sum = {}, t = Math.tan(camera.fov / 2 * RAD), nn = turned(n);
  const point = (i, j) => { const d = [((i + .5) / w * 2 - 1) * t * camera.aspect, ((j + .5) / h * 2 - 1) * t, -1], o = [s.px, s.py, far], q = (plane.w - (o[0] * nn[0] + o[1] * nn[1] + o[2] * nn[2])) / (d[0] * nn[0] + d[1] * nn[1] + d[2] * nn[2]), x = o[0] + d[0] * q, y = o[1] + d[1] * q, z = o[2] + d[2] * q, c = Math.cos(s.turn), e = Math.sin(s.turn), f = Math.cos(s.tilt), g = Math.sin(s.tilt), y1 = y * f + z * g, z1 = -y * g + z * f; return [x * c - z1 * e, y1, x * e + z1 * c]; };
  for (const id of SLICED) { const set = new Set(PARTS[id].list.map(k => NAMES.indexOf(k) + 1)), px = [[], []]; for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) { const q = (j * w + i) * 4; if (b[q + 1] === 254 && set.has(b[q])) px[i * 2 < w ? 0 : 1].push([i, j, b[q]]); }
    sliceSpots[id] = px.flatMap(l => { if (l.length < 4) return []; const m = l.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]).map(v => v / l.length); let best = l[0], d0 = 1e9; for (const p of l) { const d = Math.hypot(p[0] - m[0], p[1] - m[1]); if (d < d0) { d0 = d; best = p; } } return [{ p: point(best[0], best[1]), n, side: 0, k: NAMES[best[2] - 1], flat: true, size: l.length }]; }); }
  for (const t of tags) if (sliceSpots[t.id] && !t.asked) t.spots = sliceSpots[t.id];
}

// ---------- the pieces ----------
const pieces = [], byKey = {};
function piece(k, side) {
  const key = k + side; if (byKey[key]) return byKey[key];
  const sh = shape(k), kit = paintKit(k, side), mat = solid(k, kit), mesh = new THREE.Mesh(sh.g, mat), id = new THREE.Mesh(sh.g, idMaterial(NAMES.indexOf(k) + 1, mat.userData.u));
  mesh.scale.x = id.scale.x = side; mesh.visible = id.visible = false; model.add(mesh); idModel.add(id);
  const p = { k, side, mesh, id, mat, kit, u: mat.userData.u, show: 0, goal: 0, gshow: 0, ggoal: 0, glass: null, want: null, mid: sh.mid, tint: new THREE.Color(natural(k)), off: [0, 0, 0] }; pieces.push(p); return byKey[key] = p;
}
function glassOf(p) {
  if (p.glass) return p.glass; const g = glassPair(p.k, p.kit), sh = shapes[p.k]; g.meshes = [g.pre, g.skin].map((m, i) => { const o = new THREE.Mesh(sh.g, m); o.scale.x = p.side; o.renderOrder = 4 + i; o.visible = false; model.add(o); return o; });
  return p.glass = g;
}

// ---------- state ----------
const s = { layer: 0, half: false, autoHalf: false, slice: null, at: .5, hide: new Set(), add: new Set(), clear: [], extra: [], only: null, quiz: null, last: {}, names: true, spin: false, part: 'cerebrum', apart: 0, apartTo: 0, flow: false, lit: false, turn: 0, tilt: .2, zoom: 1, px: 0, py: 0, go: null, tour: -1, zones: false, mark: null };
let tags = [], W = 1, H = 1, far = 500, frame = 0, last = 0, slow = 0, ratio = Math.min(devicePixelRatio, 2), fine = Math.min(3, Math.max(2, devicePixelRatio)), rest = 0, sharp = false, low = false;
const layer = () => LAYERS[s.layer], RIVER = { show: ['cbl', 'pons', 'medulla', 'midbrain', 'tectum', ...CORTEX, 'cc', 'fornix', 'thal', 'hypo', 'haben', 'mamm', 'pineal', 'comm', 'optic', 'pit', ...FLUID], glass: [] };
const open = () => s.apart > .001 || s.apartTo > 0;

// how every piece should be drawn now: solid, glass or fluid
function plan() {
  const L = s.tour >= 0 && !JOURNEY[s.tour].whole ? RIVER : layer(), out = {}; for (const k of L.glass) out[k] = 'glass'; for (const k of L.show) out[k] = 'solid';
  if ((s.half || open()) && L.inside) for (const k of L.inside) out[k] = 'solid';
  if (s.slice) for (const k of INSIDE) out[k] = 'solid';
  if (s.slice && L.show.some(k => VESSELS.includes(k))) for (const k of L.show) out[k] = 'solid';
  for (const k of s.extra) out[k] = 'solid';
  if (!s.slice) for (const g of s.clear) for (const k of NAMES) if (GROUP[k] === g && out[k]) out[k] = 'glass';
  for (const k of NAMES) { if (s.add.has(GROUP[k])) out[k] = 'solid'; if (s.hide.has(GROUP[k])) delete out[k]; }
  if (s.only) { const own = PARTS[s.only].list, cort = own.some(isCortex); for (const k of NAMES) delete out[k]; if (!cort) for (const k of CORTEX) out[k] = 'glass'; for (const k of own) out[k] = 'solid'; }
  if (s.flow && !s.slice) for (const k of FLUID) if (out[k] === 'solid') out[k] = 'fluid';
  return out;
}
function tintOf(k) { const L = layer(); if (s.zones) return ZONES(k); if (s.tour >= 0 && !JOURNEY[s.tour].whole) return { pons: '#C79BE0', medulla: '#EE8F86', midbrain: '#F0B65A', tectum: '#F6CF86', cbl: '#E39AA8', thal: '#F2C14B', hypo: '#EF7F55', third: '#4DA6F0', aqueduct: '#4DA6F0', fourth: '#4DA6F0', latv: '#4DA6F0' }[k] || natural(k); return L.lobes && LOBEOF[k] ? LOBEOF[k][1] : L.tint?.[k] || natural(k); }
let now = {};
function show(instant) {
  now = plan(); s.part = s.part || '';
  for (const k in now) if (ready(k)) for (const side of [1, -1]) piece(k, side);
  for (const p of pieces) {
    const want = s.half && p.side < 0 ? null : now[p.k]; p.want = want; p.goal = want === 'solid' ? 1 : 0; p.ggoal = want === 'glass' || want === 'fluid' ? 1 : 0; if (p.ggoal) glassOf(p).u.uGlass.value = want === 'fluid' ? 2 : 1;
    p.tint.set(tintOf(p.k)); if (instant || calm) { p.show = p.goal; p.gshow = p.ggoal; p.u.uTint.value.copy(p.tint); }
    p.mat.side = s.slice ? THREE.DoubleSide : THREE.FrontSide;
  }
  shared.uGrooves.value = layer().name === 'Sulci' && s.tour < 0 && !s.quiz ? 1 : 0;
  label(); bars(); seen = null; wake();
}

// ---------- labels: a few points on the surface of each part; the best one that is really in view is used ----------
const spotStore = {};
function spotsOf(id) {
  if (spotStore[id]) return spotStore[id];
  const P = PARTS[id], out = [];
  if (P.at) return spotStore[id] = P.at.map(a => ({ p: a.slice(0, 3), n: a.slice(3), side: 0, k: null }));
  for (const k of P.tip ? words(P.tip) : P.list) { if (!ready(k)) return out; const sh = shape(k), sul = P.sulcus ? BRAIN.sulci[P.sulcus] : 0, pick = [], c = isCortex(k);
    for (let i = 0; i < sh.n; i += c || sh.n > 9000 ? 3 : 1) { const j = i * 3, x = sh.position[j], y = sh.position[j + 1], z = sh.position[j + 2];
      if (sul ? sh.tag[i] !== sul || sh.shade[i] < 45 : c && sh.shade[i] < 150) continue;
      if (P.from && x < P.from) continue; if (P.box) { const [a, b, d, e, f, g] = P.box; if (((x - a) / e) ** 2 + ((y - b) / f) ** 2 + ((z - d) / g) ** 2 > .7) continue; }
      pick.push(i); }
    if (!pick.length) continue; const want = Math.min(pick.length, sul ? 24 : P.list.length > 4 ? 9 : 26), far2 = new Float32Array(pick.length).fill(1e9); let best = 0;
    // start from the point nearest the middle, then keep taking the point farthest from those already chosen
    { let d0 = 1e9; pick.forEach((i, q) => { const d = Math.hypot(sh.position[i * 3] - sh.mid[0] * 1.3, sh.position[i * 3 + 1] - sh.mid[1], sh.position[i * 3 + 2] - sh.mid[2]); if (d < d0) { d0 = d; best = q; } }); }
    for (let t = 0; t < want; t++) { const i = pick[best], o = [0, 1, 2].map(c => sh.position[i * 3 + c]); out.push({ p: o, n: [0, 1, 2].map(c => sh.normal[i * 3 + c]), side: 1, k, cap: sh.tag[i] === 255 && !VESSELS.includes(k), first: t === 0 });
      let m = -1; pick.forEach((q, r) => { const d = (sh.position[q * 3] - o[0]) ** 2 + (sh.position[q * 3 + 1] - o[1]) ** 2 + (sh.position[q * 3 + 2] - o[2]) ** 2; if (d < far2[r]) far2[r] = d; if (far2[r] > m) { m = far2[r]; best = r; } }); } }
  return spotStore[id] = [...out, ...out.map(o => ({ ...o, p: [-o.p[0], o.p[1], o.p[2]], n: [-o.n[0], o.n[1], o.n[2]], side: -1 }))];
}
const drawn = (k, side = 1) => { const p = byKey[k + side]; return p && (p.want === 'solid' || p.want === 'fluid'); };
function label() {
  let ids = s.mark ? [s.mark] : s.quiz ? [] : s.tour >= 0 ? [JOURNEY[s.tour].p].filter(Boolean) : s.only ? [s.only] : s.slice ? SLICED : [...new Set([...layer().parts, s.part])].filter(id => id && PARTS[id]);
  ids = ids.filter(id => id !== 'csf' && (PARTS[id].at || PARTS[id].list.some(k => drawn(k)))); if (!s.mark && ids.includes('cortex')) ids = ids.filter(id => id !== 'cortex' || s.slice);
  const old = Object.fromEntries(tags.map(t => [t.id, t])); $('labels').replaceChildren(); $('lines').replaceChildren();
  tags = ids.map(id => {
    const b = document.createElement('button'), g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), ask = !!s.mark; b.type = 'button'; b.textContent = ask ? '?' : W < 520 && PARTS[id].s || PARTS[id].n; if (ask) { b.className = 'ask'; b.tabIndex = -1; } else b.onclick = () => { if (s.tour < 0) pick(id); };
    g.innerHTML = ask ? '<path fill="none" stroke="#04101F" stroke-width="4.5" opacity=".45"/><path fill="none" stroke="#fff" stroke-width="2"/><circle r="7" fill="#FFD84D" stroke="#0B2545" stroke-width="2.5"/>' : '<path fill="none" stroke="#04101F" stroke-width="3.5" opacity=".45"/><path fill="none" stroke="#fff" stroke-width="1.4"/><circle r="4.5" fill="#fff" stroke="#0B2545" stroke-width="2"/>';
    $('labels').append(b); $('lines').append(g); b.classList.toggle('on', id === s.part && !ask); const o = old[id]; return { id, spots: spotsOf(id), b, g, w: b.offsetWidth, side: o?.side || 0, y: o?.y ?? null, on: false, spot: null, asked: ask };
  });
}

// ---------- side panels ----------
function bars() {
  const L = layer(); document.querySelectorAll('#ladder button').forEach((b, i) => { b.toggleAttribute('aria-current', i === s.layer); b.classList.toggle('gone', i < s.layer); }); [...$('steps').children].forEach((e, i) => e.classList.toggle('on', i <= s.layer));
  $('back').disabled = s.layer === 0; $('next').disabled = s.layer === LAYERS.length - 1;
  if ($('within').dataset.l !== String(s.layer)) { $('within').dataset.l = s.layer; $('within').innerHTML = L.parts.map(id => `<button type="button" data-p="${id}">${PARTS[id].n}</button>`).join(''); $('within').querySelectorAll('button').forEach(b => b.onclick = () => { stop(); pick(b.dataset.p, true); }); }
  $('within').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === s.part));
  document.querySelectorAll('#switches button').forEach(b => b.setAttribute('aria-pressed', NAMES.some(k => GROUP[k] === b.dataset.g && (now[k] === 'solid' || now[k] === 'fluid'))));
  $('half').setAttribute('aria-pressed', s.half); $('half').textContent = s.half ? 'Whole brain' : 'Open in half'; $('only').setAttribute('aria-pressed', !!s.only); $('only').textContent = s.only ? 'Show all' : 'Isolate';
  $('cut').setAttribute('aria-pressed', !!s.slice); $('slicer').hidden = !s.slice; document.querySelectorAll('#slicer button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cut === s.slice));
  $('flow').hidden = !L.flow; $('flow').textContent = s.flow ? 'Stop flow' : L.flow || ''; $('flow').setAttribute('aria-pressed', s.flow);
  $('split').setAttribute('aria-pressed', s.apartTo > 0); $('split').textContent = s.apartTo > 0 ? 'Put together' : 'Take apart';
}
$('ladder').innerHTML = LAYERS.map((l, i) => `<li><button type="button"><em>${i + 1}</em>${l.name}</button></li>`).join(''); $('steps').innerHTML = '<i></i>'.repeat(LAYERS.length);
document.querySelectorAll('#ladder button').forEach((b, i) => b.onclick = () => { stop(); toLayer(i); });
$('switches').innerHTML = SWITCHES.map(g => `<button type="button" data-g="${g[0]}">${g[1]}</button>`).join(''); document.querySelectorAll('#switches button').forEach(b => b.onclick = () => flip(b.dataset.g));
function flip(g) { stop(); s.only = null; const on = NAMES.some(k => GROUP[k] === g && (now[k] === 'solid' || now[k] === 'fluid')); s.clear = s.clear.filter(x => x !== g); if (on) { s.hide.add(g); s.add.delete(g); s.extra = s.extra.filter(k => GROUP[k] !== g); } else { s.hide.delete(g); s.add.add(g); } show(); }

function clean() { s.hide.clear(); s.add.clear(); s.clear = []; s.extra = []; s.only = null; s.slice = null; shared.uPlane.value.set(0, 0, 0, 0); s.half = s.autoHalf = false; s.mark = null; s.zones = false; }
function toLayer(i) { clean(); s.apartTo = 0; s.layer = Math.max(0, Math.min(LAYERS.length - 1, i)); s.flow = false; flowing(!!layer().flow && !calm); s.part = layer().start; show(); card(); s.lit = s.layer > 0; glow(); home(); }
const home = () => { const [turn, tilt, zoom = 1, py = 0] = layer().view; go({ turn, tilt, zoom, py }); };
function card() {
  const p = PARTS[s.part], c = $('card'); if (!p) return;
  c.innerHTML = `<p class="l">${s.tour >= 0 ? 'Guided journey' : s.only ? 'On its own' : `Layer ${s.layer + 1} of ${LAYERS.length}: ${layer().name}`}</p><h2>${p.n}</h2>` + [['Location and relations', p.w], ['Function', p.f], ['Important details', p.d], ['Clinical importance', p.c]].map(([h, t]) => `<h3>${h}</h3><p>${t}</p>`).join('')
    + (s.part === 'csf' ? '<h3>Follow the fluid</h3><ol class="path"><li>Lateral ventricles</li><li>Interventricular foramina</li><li>Third ventricle</li><li>Cerebral aqueduct</li><li>Fourth ventricle</li><li>Median and lateral apertures</li><li>Subarachnoid space</li><li>Superior sagittal sinus</li></ol>' : '')
    + (s.tour >= 0 ? '' : `${p.at ? '' : '<button id="look">Zoom to this part</button> '}${canSpeak ? '<button id="read">Read aloud</button>' : ''}`);
  c.scrollTop = 0; if ($('look')) $('look').onclick = lookAt; if ($('read')) $('read').onclick = () => { if (speechSynthesis.speaking) { speechSynthesis.cancel(); $('read').textContent = 'Read aloud'; } else { $('read').textContent = 'Stop reading'; speak([p.n, p.w, p.f, p.d, p.c].join('. '), () => { if ($('read')) $('read').textContent = 'Read aloud'; }); } };
}
const glow = () => heat(s.lit ? s.part : null);
function heat(id) { // teal on one part
  const P = PARTS[id], sul = P?.sulcus ? BRAIN.sulci[P.sulcus] : 0, big = P && P.list.length > 6 && !P.box;
  for (const p of pieces) { const on = P && P.list.includes(p.k); p.u.uHot.value = on ? big ? .5 : FLUID.includes(p.k) ? .75 : .9 : 0; p.u.uSulcus.value = on ? sul : 0; if (on && P.box) { p.u.uC.value.set(...P.box.slice(0, 3)); p.u.uR.value.set(...P.box.slice(3)); } else { p.u.uC.value.set(0, 0, 0); p.u.uR.value.set(999, 999, 999); } }
  tags.forEach(t => t.b.classList.toggle('on', t.id === id && !t.asked)); wake();
}
// choosing a part. fly: from a list, so the model also turns and opens to show it
function pick(id, fly) {
  const P = PARTS[id]; hush(); s.part = id; s.lit = true; let redo = false;
  if (s.only) { s.only = id; redo = true; }
  if (fly || s.clear.length) { const c = P.clear ? words(P.clear) : []; if (c.join() !== s.clear.join()) { s.clear = c; redo = true; } }
  if (fly) {
    if (s.apartTo > 0) { s.apartTo = 0; redo = true; }
    if (P.slice) { setSlice(P.slice[0], P.slice[1]); redo = true; } else if (s.slice) { setSlice(null); redo = true; }
    if (P.half && !s.half) { s.half = s.autoHalf = true; redo = true; } else if (!P.half && s.autoHalf) { s.half = s.autoHalf = false; redo = true; }
    for (const k of P.list) if (s.hide.has(GROUP[k])) { s.hide.delete(GROUP[k]); redo = true; }
    const L = plan(), missing = P.list.filter(k => L[k] !== 'solid' && L[k] !== 'fluid'); s.extra = s.extra.filter(k => P.list.includes(k)); if (missing.length && !P.box) { s.extra = [...new Set([...s.extra, ...missing])]; } redo = true;
    if (P.flow) flowing(true);
  }
  if (redo) show(); card(); glow(); bars();
  if (fly) { const v = P.half ? P.halfView : P.view, z = P.zoom || P.view?.[2]; if (v) go({ turn: v[0], tilt: v[1], zoom: z || Math.min(2.4, frameFor(id)), ...(z || P.half || P.box ? aim(id, v[0], v[1]) : {}) }); else { const b = faceOf(id); go({ turn: b[0], tilt: b[1], zoom: Math.max(1, Math.min(1.7, frameFor(id) * .7)) }); } }
}
function box(id) { const P = PARTS[id]; if (P.box) return { c: P.box.slice(0, 3), r: Math.max(...P.box.slice(3)) }; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const o of spotsOf(id)) for (let c = 0; c < 3; c++) if (o.side >= 0) { lo[c] = Math.min(lo[c], o.p[c]); hi[c] = Math.max(hi[c], o.p[c]); } return { c: lo.map((a, i) => (a + hi[i]) / 2), r: Math.max(6, Math.hypot(...lo.map((a, i) => hi[i] - a)) / 2) }; }
const frameFor = id => Math.max(1, Math.min(5, 62 / box(id).r));
const aim = (id, turn, tilt) => { const c = box(id).c; if (!s.half && Math.abs(tilt) > 1.2) c[0] = 0; const [x, y] = turned(c, turn, tilt); return { px: x, py: y }; };
function faceOf(id) { const sp = spotsOf(id).filter(o => o.side >= 0), n = [0, 0, 0]; for (const o of sp) for (let c = 0; c < 3; c++) n[c] += o.n[c] + o.p[c] * .02; const l = Math.hypot(...n) || 1; return Math.hypot(n[0], n[2]) / l < .35 ? [s.turn, Math.asin(n[1] / l) * .8] : [Math.atan2(-n[0], n[2]) + .15, Math.max(-1.2, Math.min(1.2, Math.asin(n[1] / l) * .8 + .1))]; }
function lookAt() { const id = s.part, P = PARTS[id], v = P.half && s.half ? P.halfView : P.view || (tags.find(t => t.id === id)?.on ? [s.turn, s.tilt] : s.layer > 3 ? [s.turn, s.tilt] : faceOf(id)); go({ turn: v[0], tilt: v[1], zoom: frameFor(id) * 1.25, ...aim(id, v[0], v[1]) }); }

// ---------- turning ----------
const turned = ([x, y, z], turn = s.turn, tilt = s.tilt) => { const c = Math.cos(turn), d = Math.sin(turn), e = Math.cos(tilt), f = Math.sin(tilt), a = x * c + z * d, b = -x * d + z * c; return [a, y * e - b * f, y * f + b * e]; };
function go(g) { $('hint').hidden = true; g = { turn: s.turn, tilt: s.tilt, zoom: 1, px: 0, py: 0, ...g }; g.turn += Math.round((s.turn - g.turn) / (2 * Math.PI)) * 2 * Math.PI; spin(false); if (calm) { Object.assign(s, g); } else s.go = g; wake(); }
function spin(on) { s.spin = on; $('spin').setAttribute('aria-pressed', on); $('spin').textContent = on ? 'Stop' : 'Spin'; if (on) s.go = null; wake(); }
function setZoom(z) { $('hint').hidden = true; s.go = null; s.zoom = Math.max(.6, Math.min(9, z)); if (s.zoom <= 1) s.px = s.py = 0; wake(); }

// ---------- slicing, taking apart, flow ----------
const PLANES = { side: [[1, 0, 0], -66, 66], front: [[0, 0, 1], -92, 80], flat: [[0, 1, 0], -56, 80] };
function setSlice(kind, at = .5) { if (kind && s.apartTo > 0) { s.apartTo = 0; } s.slice = kind; if (kind) { s.at = at; $('slide').value = at * 100; const [n, a, b] = PLANES[kind]; shared.uPlane.value.set(...n, a + (b - a) * at); } else shared.uPlane.value.set(0, 0, 0, 0); seen = null; }
const SLICEVIEW = { side: [-1.2, .1], front: [.32, .12], flat: [Math.PI - .25, 1.05] };
$('cut').onclick = () => { stop(); s.half = s.autoHalf = false; s.only = null; s.clear = []; setSlice(s.slice ? null : 'front', .53); show(); glow(); const v = s.slice && SLICEVIEW[s.slice]; v ? go({ turn: v[0], tilt: v[1], zoom: 1.12, py: -14 }) : home(); };
document.querySelectorAll('#slicer button').forEach(b => b.onclick = () => { setSlice(b.dataset.cut, { front: .53, side: .55, flat: .53 }[b.dataset.cut]); show(); glow(); const v = SLICEVIEW[s.slice]; go({ turn: v[0], tilt: v[1], zoom: 1.12, py: -14 }); });
$('slide').oninput = e => { setSlice(s.slice, e.target.value / 100); label(); wake(); };
const AWAY = { cbl: [.35, -26, -34], pons: [0, -26, 6], medulla: [0, -44, 0], midbrain: [0, -10, 4], tectum: [0, -10, -10], wm: [.5, 0, 0], cc: [0, 24, 0], fornix: [0, 13, 0], septum: [0, 18, 0], latv: [.5, 8, 0], choroid: [.5, 8, 0], pit: [0, -26, 16], optic: [.3, -20, 18], thal: [.6, 0, 0], hypo: [0, -8, 8], pineal: [0, 0, -12], caud: [.9, 8, 4], put: [1.1, 0, 0], gp: [.8, 0, 0], ic: [.7, 4, 0], hippo: [.9, -12, 0], amyg: [.9, -14, 6], falx: [0, 30, 0], tent: [.3, -4, -16] };
function away(p) { const a = AWAY[p.k], [x, y, z] = p.mid, q = s.apart; if (!q) return [0, 0, 0]; if (a) return [(x * a[0] + (a[0] ? 4 : 0)) * p.side * q, a[1] * q, a[2] * q]; const m = isCortex(p.k) ? .62 : GROUP[p.k] === 'veins' ? .5 : .3; return [(x * m + (isCortex(p.k) ? 15 : 0)) * p.side * q, y * m * q, z * m * q]; }
function apart(to) { stop(); const first = !open() && to > 0; s.apartTo = to; if (first) { setSlice(null); s.only = null; s.clear = []; s.half = s.autoHalf = false; go({ turn: s.turn, tilt: Math.max(-.2, Math.min(.35, s.tilt)), zoom: .74 }); } if (!to) go({ turn: s.turn, tilt: s.tilt, zoom: 1 }); show(); glow(); }
$('split').onclick = () => apart(s.apartTo > 0 ? 0 : 1);
$('apart').oninput = e => { const to = e.target.value / 100; if (!open() && to > 0) apart(to); s.apart = s.apartTo = to; $('hint').hidden = true; if (!to) { show(); glow(); } else bars(); wake(); };

// bubbles in the fluid: down through the ventricles, then up around the outside of the brain to the superior sagittal sinus
const curve = pts => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), LENGTH = 300;
const START_ = [[[27, -7, -31], [30, -8, -24], [32, -12, -8], [30, -15.5, 8], [25.5, -18, 15], [30, -14.5, 6], [31.5, -10, -16], [25, -3, -30], [18, 5, -24], [9, 16, -9], [6, 17, 3], [5, 11, 13]], [[12, 9, 39], [7, 11, 32], [6, 13, 24], [5, 8, 16]], [[22, 0, -52], [23, -.5, -40], [21, 3, -31], [12, 11, -16], [6, 17, 2], [5, 10, 13]]];
const CENTRE = [[1.6, 3, 14], [.6, -2, 9], [.5, -5, 0], [.5, -8, -6], [.5, -15, -8], [.5, -22, -9.5], [.6, -30, -13], [1.5, -40, -17], [1, -52, -20]], ROUND = [[.6, -62, -27], [2, -66, -42], [4, -54, -66], [5, -36, -84], [4, -8, -97], [4, 22, -93], [4, 52, -76], [4, 72, -45], [3, 80, -14]];
const PATHS = START_.flatMap(a => [1, -1].map(m => curve([...a.map(p => [p[0] * m, p[1], p[2]]), ...CENTRE.map(p => [p[0] * m, p[1], p[2]]), ...ROUND.map(p => [p[0] * m, p[1], p[2]])]))).map(c => c.getSpacedPoints(LENGTH));
const COUNT = 330, seeds = Array.from({ length: COUNT }, (_, i) => ({ path: PATHS[i % PATHS.length], u: Math.random(), v: .7 + Math.random() * .6, j: [0, 1, 2].map(() => (Math.random() - .5) * 2), r: Math.random() })), foam = new THREE.BufferGeometry(); foam.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3)); foam.setAttribute('size', new THREE.BufferAttribute(new Float32Array(seeds.map(o => .75 + o.r * .9)), 1));
const bubbles = new THREE.Points(foam, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uK: { value: 1 }, uHalf: { value: 0 } }, vertexShader: 'attribute float size; uniform float uK, uHalf; varying float vA; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vA = uHalf > .5 && position.x < -.8 ? 0. : 1.; gl_PointSize = size * uK / -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1. || vA < .5) discard; float ring = smoothstep(.55, .9, d) * (1. - smoothstep(.9, 1., d)); float glint = smoothstep(.34, .1, length(gl_PointCoord - vec2(.36, .34))); gl_FragColor = vec4(mix(vec3(.45, .85, 1.), vec3(1.), ring + glint), .22 + ring * .7 + glint * .7); }' })); bubbles.renderOrder = 9; bubbles.frustumCulled = false; bubbles.visible = false; model.add(bubbles);
function drift(dt) { const a = foam.attributes.position; seeds.forEach((o, i) => { o.u = (o.u + dt * .028 * o.v) % 1; const p = o.path[Math.min(LENGTH, Math.floor(o.u * LENGTH))], q = o.path[Math.min(LENGTH, Math.floor(o.u * LENGTH) + 1)], f = o.u * LENGTH % 1, w = p.y < -7 && p.y > -23 && Math.abs(p.x) < 2 ? .5 : p.x * p.x > 9 ? 1.6 : 1; a.setXYZ(i, p.x + (q.x - p.x) * f + o.j[0] * w, p.y + (q.y - p.y) * f + o.j[1] * w, p.z + (q.z - p.z) * f + o.j[2] * w); }); a.needsUpdate = true; }
drift(0);
function flowing(on) { s.flow = on; shared.uFlow.value = on ? 0 : -99; bars(); wake(); }
$('flow').onclick = () => { stop(); flowing(!s.flow); show(); glow(); };

// ---------- what is under a point: a tiny hidden picture where each piece has its own colour ----------
const probe = new THREE.WebGLRenderTarget(11, 11, { stencilBuffer: true }), map = new THREE.WebGLRenderTarget(8, 8, { stencilBuffer: true }); let seen = null, seenAt = 0;
function idRender(target) { for (const p of pieces) { p.id.visible = (p.goal > 0 || p.want === 'fluid') && !(s.tour >= 0 && s.part === 'thal' && p.k === 'third'); p.id.material.uniforms.uShow = p.want === 'fluid' ? ONE : p.u.uShow; p.id.position.copy(p.mesh.position); } idModel.rotation.copy(model.rotation); idModel.position.copy(model.position); renderer.setRenderTarget(target); renderer.clear(); renderer.render(idScene, camera); if (s.slice && idMode.value < .5) capped(true); renderer.setRenderTarget(null); }
const ONE = { value: 1 };
function look(e) {
  const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, buf = [0, 1].map(m => { camera.setViewOffset(W, H, x - 5.5, y - 5.5, 11, 11); idMode.value = m; idRender(probe); const b = new Uint8Array(484); renderer.readRenderTargetPixels(probe, 0, 0, 11, 11, b); return b; }); camera.clearViewOffset(); idMode.value = 0;
  let best = null, d0 = 99; for (let j = 0; j < 11; j++) for (let i = 0; i < 11; i++) { const q = (j * 11 + i) * 4, id = buf[0][q]; if (!id) continue; const thin = VESSELS.includes(NAMES[id - 1]) ? -2.5 : 0, d = Math.hypot(i - 5, j - 5) + thin; if (d < d0) { d0 = d; best = { k: NAMES[id - 1], tag: buf[0][q + 1], p: [0, 1, 2].map(c => buf[1][q + c] - 128) }; } }
  return best;
}
const inside = (P, p) => { const [a, b, c, d, e, f] = P.box; return ((Math.abs(p[0]) - a) / d) ** 2 + ((p[1] - b) / e) ** 2 + ((p[2] - c) / f) ** 2 < 1; };
function partAt(hit) {
  const L = layer(), has = id => PARTS[id].list.includes(hit.k); if (L.name === 'Sulci' && isCortex(hit.k)) { const id = L.parts.find(id => PARTS[id].sulcus && BRAIN.sulci[PARTS[id].sulcus] === hit.tag); if (id) return id; return LAYERS[2].parts.find(has); }
  const boxed = L.parts.find(id => PARTS[id].box && id !== 'willis' && has(id) && inside(PARTS[id], hit.p)); if (boxed) return boxed;
  const own = L.parts.filter(id => has(id) && !PARTS[id].box && !['cortex', 'csf', 'basal'].includes(id)).sort((a, b) => PARTS[a].list.length - PARTS[b].list.length)[0]; if (own) return own;
  if (hit.k === 'septum' || hit.k === 'comm') return 'cc'; if (hit.k === 'optic') return 'hypo'; if (hit.k === 'perf') return 'basilar'; if (hit.k === 'genic') return 'thal';
  return Object.keys(PARTS).filter(id => has(id) && !PARTS[id].box && !PARTS[id].sulcus).sort((a, b) => PARTS[a].list.length - PARTS[b].list.length)[0];
}
function survey() { // which piece is in front, across the whole view, at low resolution
  const w = Math.min(360, Math.round(W / 2.5)), h = Math.round(w * H / W); if (map.width !== w || map.height !== h) map.setSize(w, h); idRender(map); const b = seen?.b?.length === w * h * 4 ? seen.b : new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(map, 0, 0, w, h, b); seen = { b, w, h }; seenAt = performance.now(); if (s.slice) sliceLabels();
}

// ---------- drawing ----------
const v = new THREE.Vector3();
function spotNow(o) { const p = o.k && byKey[o.k + (o.side || 1)], q = p ? p.off : [0, 0, 0]; return [o.p[0] + q[0], o.p[1] + q[1], o.p[2] + q[2]]; }
const TUBE = new Set(['sss', 'conf', 'straight', 'trans', 'sigm', 'jug', 'cav', 'ica']), THIN = new Set([...VESSELS, 'aqueduct', 'fornix', 'haben', 'comm', 'septum', 'choroid', 'optic', 'genic', 'mamm', 'pineal', 'caud', 'gp']);
function choose(t) { // the best visible point of this part
  let best = null, top = -9; const plane = shared.uPlane.value, cut = !!s.slice, sul = PARTS[t.id].sulcus ? BRAIN.sulci[PARTS[t.id].sulcus] : 0;
  for (const o of t.spots) {
    if (o.k ? !drawn(o.k, o.side || 1) || o.cap && !s.half : s.half) continue; if (cut && o.p[0] * plane.x + o.p[1] * plane.y + o.p[2] * plane.z > plane.w + .05) continue;
    const w = turned(spotNow(o)), n = turned(o.n), x = w[0] - s.px, y = w[1] - s.py, z = w[2], f = (-x * n[0] - y * n[1] + (far - z) * n[2]) / Math.hypot(x, y, far - z); v.set(x, y, z).project(camera); const X = (v.x + 1) * W / 2, Y = (1 - v.y) * H / 2; if (X < 4 || X > W - 4 || Y < 36 || Y > H - 6) continue;
    let room = 0;
    if (o.k && seen) {
      const i = Math.floor((v.x + 1) / 2 * seen.w), j = Math.floor((v.y + 1) / 2 * seen.h), deep = far - z - far + 128, slim = THIN.has(o.k), at = (a, b) => { const q = ((j + a) * seen.w + i + b) * 4; return seen.b[q] && NAMES[seen.b[q] - 1] === o.k && (!o.flat || seen.b[q + 1] === 254) ? q : -1; };
      let ok = false; const reach = slim && !TUBE.has(o.k) || sul ? 1 : 0;
      for (let a = -reach; a <= reach && !ok; a++) for (let b = -reach; b <= reach; b++) { const q = at(a, b); if (q >= 0 && (cut || Math.abs(seen.b[q + 2] - deep) < (sul ? 6 : 4)) && (!sul || seen.b[q + 1] === sul)) { ok = true; break; } }
      if (!ok) continue; for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) if (at(a, b) >= 0) room += .04; if (slim && at(0, 0) < 0) room -= .7; if (!slim && !o.flat && room < .6) continue;
    } else if (f < (o.k ? .06 : .45) && !cut) continue;
    if (PARTS[t.id].cleft && Math.abs(turned([1, 0, 0])[2]) > .15 || PARTS[t.id].outer && s.half) continue;
    const edge = Math.min(X, W - X), score = f + room * .6 - (edge < t.w + 14 ? .7 : 0) + (o === t.spot ? .3 : 0) + (o.cap ? .5 : 0) + (o.first ? .12 : 0) + (!o.side ? 0 : o.side > 0 ? .05 : 0); if (score > top) { top = score; best = { o, X, Y, score }; } }
  return best;
}
function place(dt) {
  const mid = W / 2, k = 1 - Math.exp(-dt * 14), max = Math.max(2, Math.floor((H - (s.tour >= 0 ? 250 : 120)) / 31)), cols = [[], []]; let moving = false;
  for (const t of tags) {
    const c = s.names || t.asked || s.tour >= 0 ? choose(t) : null; t.on = !!c; if (!c) { t.y = null; t.spot = null; continue; }
    t.spot = c.o; t.x = c.X; t.py = c.Y; if (!t.side || Math.abs(t.x - mid) > 14) t.side = t.x < mid ? -1 : 1; if (t.id !== s.part && !t.asked && (t.side < 0 ? t.x < t.w * .8 : t.x > W - t.w * .8)) { t.on = false; t.y = null; continue; } t.rank = c.score + (t.id === s.part ? 9 : 0); cols[t.side < 0 ? 0 : 1].push(t);
  }
  for (const [a, b] of [[0, 1], [1, 0]]) while (cols[a].length > cols[b].length + 2) { cols[a].sort((p, q) => Math.abs(q.x - mid) - Math.abs(p.x - mid)); const t = cols[a].pop(); t.side = b ? 1 : -1; cols[b].push(t); }
  cols.forEach((c, i) => { c.sort((a, b) => b.rank - a.rank); c.splice(max).forEach(t => { t.on = false; t.y = null; }); c.sort((a, b) => a.py - b.py); const lowest = s.tour >= 0 ? H - $('tour').offsetHeight - 40 : i ? H - 128 : H - (s.slice ? 150 : 92); let y = 0; for (const t of c) y = t.want = Math.max(t.py, 50, y + 31); for (let j = c.length - 1, lim = lowest; j >= 0; j--, lim -= 31) c[j].want = Math.min(c[j].want, lim); });
  for (const t of tags) {
    t.b.style.visibility = t.on ? '' : 'hidden'; t.g.style.display = t.on ? '' : 'none'; if (!t.on) continue;
    t.y = t.y === null || calm ? t.want : t.y + (t.want - t.y) * k; if (Math.abs(t.want - t.y) > .4) moving = true;
    const left = t.side < 0, bx = left ? 8 : W - 8 - t.w, ex = left ? bx + t.w : bx, hot = t.b.classList.contains('on'), d = `M${ex} ${t.y}L${t.x} ${t.py}`, [p, q, c] = t.g.children; t.b.style.transform = `translate(${bx}px,${t.y - 13}px)`;
    p.setAttribute('d', d); q.setAttribute('d', d); q.setAttribute('stroke', hot ? '#2DE0CB' : '#fff'); q.setAttribute('stroke-width', hot ? 2.2 : 1.4); c.setAttribute('cx', t.x); c.setAttribute('cy', t.py); c.setAttribute('fill', t.asked ? '#FFD84D' : hot ? '#14B8A6' : '#fff');
  }
  return moving;
}
const ends = [$('endA'), $('endB')];
function sides() { // which side of the patient is at each edge of the picture
  const c = Math.cos(s.turn), d = Math.sin(s.turn), [a, b] = Math.abs(c) >= Math.abs(d) ? c > 0 ? ['R', 'L'] : ['L', 'R'] : d > 0 ? ['Back', 'Front'] : ['Front', 'Back'];
  const full = { R: 'Right side of the patient', L: 'Left side of the patient' }; [a, b].forEach((t, i) => { if (ends[i].textContent !== t) { ends[i].textContent = t; ends[i].title = full[t] || ''; } });
}
function draw(dt, still) {
  for (const p of pieces) { p.off = away(p); p.mesh.position.set(...p.off); p.glass?.meshes.forEach(m => m.position.set(...p.off)); }
  model.rotation.set(s.tilt, s.turn, 0, 'XYZ'); sides(); model.position.set(-s.px, -s.py, 0); camera.position.set(0, 0, far); idFar.value = far; camera.fov = 2 * Math.atan(Math.tan(FOV / 2 * RAD) / s.zoom) / RAD; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  bubbles.visible = s.flow && FLUID.some(k => now[k] === 'fluid') && !open(); bubbles.material.uniforms.uK.value = renderer.getPixelRatio() * H / 2 / Math.tan(camera.fov / 2 * RAD) * 1.5; bubbles.material.uniforms.uHalf.value = s.half ? 1 : 0;
  if (!seen || still || performance.now() - seenAt > (slow > 6 || s.slice ? 420 : 140)) survey();
  renderer.render(scene, camera); if (s.slice) capped(false); return place(dt);
}
function tick(at) {
  if (sharp) { sharp = false; renderer.setPixelRatio(ratio); }
  frame = 0; const gap = at - last, dt = Math.min(.05, gap / 1000 || .016); last = at; let busy = false;
  if (s.go) { const g = s.go, k = 1 - Math.exp(-dt * (s.tour >= 0 ? 2.6 : 6)); let left = 0; for (const p of ['turn', 'tilt', 'zoom', 'px', 'py']) { s[p] += (g[p] - s[p]) * k; left += Math.abs(g[p] - s[p]); } if (left < .01) s.go = null; else busy = true; }
  if (s.spin && !fingers.size) { s.turn += dt * .5; busy = true; }
  if (s.apart !== s.apartTo) { const d = s.apartTo - s.apart; s.apart = calm || Math.abs(d) < .002 ? s.apartTo : s.apart + d * (1 - Math.exp(-dt * 4)); $('apart').value = s.apart * 100; busy = true; if (s.apart === 0) { show(); glow(); } }
  if (s.flow) { shared.uFlow.value = (shared.uFlow.value + dt * 34) % 62; if (bubbles.visible) drift(dt); busy = !document.hidden; }
  for (const p of pieces) {
    const step = dt * 2.8; for (const [a, b] of [['show', 'goal'], ['gshow', 'ggoal']]) if (p[a] !== p[b]) { p[a] += Math.sign(p[b] - p[a]) * Math.min(Math.abs(p[b] - p[a]), step); busy = true; }
    const c = p.u.uTint.value; if (Math.abs(c.r - p.tint.r) + Math.abs(c.g - p.tint.g) + Math.abs(c.b - p.tint.b) > .004) { c.lerp(p.tint, 1 - Math.exp(-dt * 7)); busy = true; } else c.copy(p.tint);
  }
  sync();
  if (busy || fingers.size) slow = gap > 45 && gap < 400 ? slow + 1 : Math.max(0, slow - .3);
  const want = slow > 6 && (busy || fingers.size); if (want !== low) { low = want; renderer.setPixelRatio(low ? Math.min(1, ratio) : ratio); }
  if (draw(dt)) busy = true;
  if (busy) wake(); else { if (low) { low = false; renderer.setPixelRatio(ratio); } draw(0, true); clearTimeout(rest); if (!sharp && !fingers.size) rest = setTimeout(sharpen, 180); }
}
function sync() { for (const p of pieces) { p.mesh.visible = p.show > 0; p.u.uShow.value = p.show; if (p.glass) { p.glass.u.uShow.value = p.gshow; p.glass.meshes.forEach(m => m.visible = p.gshow > 0); } } }
function sharpen() { if (frame || fingers.size || document.hidden) return; sharp = true; renderer.setPixelRatio(fine); draw(0, true); }
function wake() { if (!frame && !document.hidden) { if (performance.now() - last > 200) last = performance.now(); frame = requestAnimationFrame(tick); } }

// ---------- touch, mouse and keys ----------
const fingers = new Map(); let moved = 0, spread = 0, cx = 0, cy = 0;
const pinch = () => { const [a, b] = [...fingers.values()]; return [Math.hypot(a.x - b.x, a.y - b.y), (a.x + b.x) / 2, (a.y + b.y) / 2]; }, slide = (dx, dy) => { const k = 2 * far * Math.tan(FOV / 2 * RAD) / s.zoom / H, c = (x, m) => Math.max(-m, Math.min(m, x)); s.px = c(s.px - dx * k, 95); s.py = c(s.py + dy * k, 105); };
canvas.onpointerdown = e => { hold(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {} if (fingers.size === 1) moved = 0; if (fingers.size === 2) { [spread, cx, cy] = pinch(); moved = 99; } s.go = null; $('hint').hidden = true; };
canvas.onpointermove = e => { const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY;
  if (fingers.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (e.buttons === 2 || e.shiftKey) slide(dx, dy); else { const k = .009 / Math.sqrt(Math.max(1, s.zoom)); s.turn += dx * k; s.tilt = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, s.tilt + dy * k)); } } else if (fingers.size === 2) { const [d, x, y] = pinch(); setZoom(s.zoom * d / (spread || d)); slide(x - cx, y - cy); [spread, cx, cy] = [d, x, y]; } wake(); };
canvas.onpointerup = canvas.onpointercancel = e => { const one = fingers.size === 1; fingers.delete(e.pointerId); if (e.type === 'pointerup' && one && moved < 7) { const hit = look(e); if (hit && s.tour < 0) { const id = partAt(hit); if (s.quiz) s.quiz(id); else if (id) pick(id); } } wake(); };
canvas.oncontextmenu = e => e.preventDefault(); canvas.addEventListener('wheel', e => { e.preventDefault(); hold(); setZoom(s.zoom * Math.exp(-e.deltaY * .0014)); }, { passive: false });
canvas.onkeydown = e => { const a = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] }[e.key]; if (a) { hold(); s.go = null; s.turn += a[0]; s.tilt = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, s.tilt + a[1])); } else if (e.key === '+' || e.key === '=') setZoom(s.zoom * 1.25); else if (e.key === '-') setZoom(s.zoom / 1.25); else return; e.preventDefault(); wake(); };
$('in').onclick = () => setZoom(s.zoom * 1.35); $('out').onclick = () => setZoom(s.zoom / 1.35);
$('next').onclick = () => { stop(); toLayer(s.layer + 1); }; $('back').onclick = () => { stop(); toLayer(s.layer - 1); };
$('half').onclick = () => { stop(); s.half = !s.half; s.autoHalf = false; setSlice(null); s.apartTo = 0; show(); glow(); s.half ? go({ turn: 1.3, tilt: .1, zoom: 1.08 }) : home(); };
$('only').onclick = () => { stop(); s.only = s.only ? null : PARTS[s.part].list.length ? s.part : null; setSlice(null); s.apartTo = 0; show(); card(); glow(); if (s.only && s.layer > 3 && !PARTS[s.part].half) go({ turn: s.turn, tilt: s.tilt, zoom: Math.min(2.6, frameFor(s.part)), ...aim(s.part, s.turn, s.tilt) }); };
$('spin').onclick = () => { stop(); spin(!s.spin); }; $('names').onclick = () => { s.names = !s.names; $('names').setAttribute('aria-pressed', s.names); wake(); };
$('reset').onclick = () => { stop(); if (s.quiz) { go({ ...s.lastView }); return; } clean(); s.apartTo = 0; show(); card(); glow(); home(); };
$('big').onclick = () => { const on = document.body.classList.toggle('big'); $('big').setAttribute('aria-pressed', on); $('big').textContent = on ? 'Close full screen' : 'Full screen'; }; addEventListener('keydown', e => { if (e.key === 'Escape') { if (s.tour >= 0) stop(true); else if (document.body.classList.contains('big')) $('big').click(); } });
const VIEWS = { left: [-Math.PI / 2, .06], right: [Math.PI / 2, .06], front: [0, .06], behind: [Math.PI, .06], top: [Math.PI, Math.PI / 2], under: [0, -Math.PI / 2] };
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { stop(); const [turn, tilt] = VIEWS[b.dataset.view]; go({ turn, tilt, zoom: layer().view[2] ? Math.min(1.5, layer().view[2]) : 1 }); });

// ---------- the guided journey, with an optional voice from the device itself ----------
const canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window; let clock = 0, voice = false, paused = false;
function speak(text, done) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-GB'; u.rate = .95; u.onend = () => done?.(); u.onerror = e => { if (e.error !== 'canceled' && e.error !== 'interrupted') done?.(); }; speechSynthesis.speak(u); }
const hush = () => { if (canSpeak && speechSynthesis.speaking) speechSynthesis.cancel(); };
function step(i) {
  clearTimeout(clock); hush(); const j = JOURNEY[i]; if (!j) return stop(true); s.tour = i; clean(); s.zones = !!j.zones; s.half = !j.whole && !j.slice; s.layer = j.whole && j.p === 'central' ? 3 : j.whole ? 2 : 0; s.flow = !j.whole && !j.slice && !j.zones; shared.uFlow.value = s.flow ? 0 : -99; if (j.slice) setSlice(...j.slice); s.part = j.p || ''; show(); heat(j.p); card(); $('card').classList.toggle('gone', !PARTS[s.part]);
  const a = j.p && j.view[2] > 1.5 ? aim(j.p, j.view[0], j.view[1]) : { px: 0, py: 0 }, k = 100 / j.view[2] * (W < 520 ? .36 : .4); go({ turn: j.view[0], tilt: j.view[1], zoom: j.view[2], px: a.px * .8, py: a.py - k });
  $('tour').hidden = false; document.body.classList.add('touring'); $('tourAt').textContent = `Step ${i + 1} of ${JOURNEY.length}`; $('tourT').textContent = j.t; $('tourX').textContent = j.x; $('tourBar').style.width = (i + 1) / JOURNEY.length * 100 + '%'; $('tourBack').disabled = i === 0; $('tourNext').textContent = i === JOURNEY.length - 1 ? 'Explore' : 'Next'; onward();
}
function onward() { clearTimeout(clock); $('tourHold').textContent = paused ? 'Play' : 'Pause'; const j = JOURNEY[s.tour]; if (!j) return; const next = () => { if (!paused && s.tour < JOURNEY.length - 1) step(s.tour + 1); }; if (voice && !paused) { const at = s.tour; speak(j.t + '. ' + j.x, () => { if (at === s.tour) clock = setTimeout(next, 900); }); } else if (!paused) clock = setTimeout(next, 3200 + j.x.split(' ').length * 330); }
function hold() { if (s.tour >= 0 && !paused) { paused = true; onward(); hush(); } }
function stop(settle) { if (s.tour < 0) return; clearTimeout(clock); hush(); s.tour = -1; $('tour').hidden = true; document.body.classList.remove('touring'); $('card').classList.remove('gone'); clean(); s.flow = false; shared.uFlow.value = -99; if (settle) { s.part = 'cerebrum'; toLayer(0); } else { if (!PARTS[s.part]) s.part = layer().start; card(); } }
$('journey').onclick = () => { paused = false; s.apart = s.apartTo = 0; $('apart').value = 0; step(0); if (innerWidth <= 760) stage.scrollIntoView({ block: 'start' }); };
$('tourBack').onclick = () => step(s.tour - 1); $('tourNext').onclick = () => step(s.tour + 1); $('tourEnd').onclick = () => stop(true); $('tourHold').onclick = () => { paused = !paused; if (paused) { hush(); } onward(); };
if (canSpeak) $('tourVoice').onclick = () => { voice = !voice; $('tourVoice').setAttribute('aria-pressed', voice); if (!voice) hush(); onward(); }; else $('tourVoice').hidden = true; addEventListener('pagehide', hush);

// ---------- the quiz: sets a scene, colours one part or none, and can place a marker ----------
function setScene(spec) {
  s.last = spec; stop(); spin(false); clean(); s.apart = s.apartTo = 0; $('apart').value = 0; s.layer = spec.layer || 0; s.part = ''; s.names = true; for (const g of spec.hide || []) s.hide.add(g); s.half = !!spec.half; s.clear = spec.clear || []; if (spec.slice) setSlice(...spec.slice); s.flow = !!spec.flow; shared.uFlow.value = s.flow ? 0 : -99; s.mark = spec.mark || null; show(); heat(null);
  const [turn, tilt, zoom = 1, py = 0] = spec.view || (s.half ? [1.3, .1, 1.08] : layer().view); s.lastView = { turn, tilt, zoom, py }; go(s.lastView);
}
function paint(id) { heat(id && PARTS[id] ? id : null); }
function again() { s.quiz = null; s.mark = null; s.names = $('names').getAttribute('aria-pressed') === 'true'; toLayer(0); }
window.lab = { s, scene: setScene, paint, flip, again, pick, toLayer, go, draw, step, apart, setSlice, show, look, partAt, tags: () => tags.filter(t => t.on).map(t => t.id), now: () => now, info: renderer.info, finish: () => { if (s.go) { Object.assign(s, s.go); s.go = null; } s.apart = s.apartTo; for (const p of pieces) { p.show = p.goal; p.gshow = p.ggoal; p.u.uTint.value.copy(p.tint); } cancelAnimationFrame(frame); frame = 0; clearTimeout(rest); sync(); draw(1, true); draw(1, true); } };

// ---------- start ----------
let narrow = null;
function resize() { W = stage.clientWidth; H = stage.clientHeight; if (!W || !H) return; camera.aspect = W / H; far = 108 / Math.tan(FOV / 2 * RAD) * Math.max(1, .95 / (W / H)); sharp = false; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); seen = null; if (narrow !== W < 520) { narrow = W < 520; label(); } draw(0); wake(); }
W = stage.clientWidth; H = stage.clientHeight; show(); for (const p of pieces) p.show = p.goal; sync(); card(); { const [t, i] = LAYERS[0].view; Object.assign(s, { turn: calm ? t : t + .9, tilt: i }); if (!calm) go({ turn: t, tilt: i }); $('hint').hidden = false; }
$('wait').remove(); new ResizeObserver(resize).observe(stage); document.addEventListener('visibilitychange', wake);
{ const j = document.createElement('script'); j.src = document.currentScript.dataset.more; j.onload = () => { unzip(1); if (s.quiz) setScene(s.last); else { show(); glow(); } }; j.onerror = () => { $('hint').hidden = false; $('hint').textContent = 'The inner parts did not load. Please refresh the page.'; };
  if (document.readyState === 'complete') document.body.append(j); else addEventListener('load', () => document.body.append(j)); }
}
