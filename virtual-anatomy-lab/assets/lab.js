// Virtual Anatomy Lab viewer. Model space is in mm: x towards distal, y up, z towards the cheek.
{
addEventListener('error', () => { const w = document.getElementById('wait'); if (w) w.textContent = 'The 3D molar could not start on this device. Please try another browser.'; });
const $ = id => document.getElementById(id);
const { labels, cutLabels, apart, cutApart } = window.MOLAR, LAYERS = window.LAYERS, PARTS = window.PARTS;
const canvas = $('view'), stage = $('stage'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SIZE = 20;

// ---------- unpacking: the models are stored as small differences between neighbours, then zipped ----------
const packs = [], unzip = p => { const raw = atob(p.data), b = new Uint8Array(raw.length); for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i); packs.push({ index: p.index, bytes: THREE.gunzipSync(b) }); p.data = null; };
unzip(window.MOLAR.pack);
const packed = name => packs.find(p => p.index[name]);
function unpack(name) {
  const { index, bytes } = packed(name), [n, m, start] = index[name]; let at = start;
  const plane = (count, width) => { const o = new Uint32Array(count); for (let k = 0; k < width; k++) { for (let i = 0; i < count; i++) o[i] |= bytes[at + i] << (8 * k); at += count; } return o; };
  const values = (type, width, scale) => { const o = new type(n * 3); for (let c = 0; c < 3; c++) { const d = plane(n, width); let v = 0; for (let i = 0; i < n; i++) { v += (d[i] >>> 1) ^ -(d[i] & 1); o[i * 3 + c] = scale ? scale(v) : v; } } return o; };
  const position = values(Int16Array, 3), normal = values(Int16Array, 2, v => v * 64), color = values(Uint16Array, 2, v => Math.pow(v / 255, 2.2) * 65535);
  const code = plane(m, 3), idx = n > 65535 ? new Uint32Array(m) : new Uint16Array(m); let top = 0; for (let i = 0; i < m; i++) { idx[i] = top - code[i]; if (idx[i] === top) top++; }
  return { position, normal, color, idx };
}

// ---------- which meshes each layer shows; a leading ~ means see-through ----------
const V = ['artery', 'vein', 'nerve'], T = V.map(n => n + 'T'), Vc = V.map(n => n + '_c'), Tc = T.map(n => n + '_c'), D = ['cdentin', 'rdentin'], Dc = D.map(n => n + '_c');
const WHOLE = [
  ['gum', 'bone', 'pdl', 'crown', 'root'], ['bone', 'pdl', 'crown', 'root'], ['crown', 'root'], D,
  ['~crown', '~root', 'pulp'], ['~crown', '~root', '~pulp', ...V, ...T]];
const CUT = [
  ['gum_c', 'bone_c', 'pdl_c', 'enamel_c', 'cementum_c', ...Dc, 'pulp_c', ...Vc, ...Tc],
  ['bone_c', 'pdl_c', 'enamel_c', 'cementum_c', ...Dc, 'pulp_c', ...Vc, ...Tc],
  ['enamel_c', 'cementum_c', ...Dc, 'pulp_c', ...Vc], [...Dc, 'pulp_c', ...Vc],
  ['~enamel_c', '~cdentin_c', '~rdentin_c', 'pulp_c', ...Vc], ['~enamel_c', '~cdentin_c', '~rdentin_c', '~pulp_c', ...Vc, ...Tc]];
const FULL = ['gum', 'bone', 'pdl', 'crown', 'root', ...D, 'pulp', ...T];
// taking the tooth apart: every piece belongs to a group, and each group rises by this many mm
const LIFT = [0, 4.5, 11, 19, 25, 32.5], GROUP = { gum: 0, bone: 0, arteryT: 0, veinT: 0, nerveT: 0, pdl: 1, root: 2, cementum: 2, rdentin: 2, pulp: 3, artery: 3, vein: 3, nerve: 3, cdentin: 4, crown: 5, enamel: 5 };
const lift = g => (LIFT[g] - 15) * s.apart + 2.4;

// ---------- which area turns teal for each part: [meshes, centre, radii]; no centre means all of it ----------
const all = [0, 0, 0, 99, 99, 99];
const AREA = {
  attached: ['gum', ...all], bone: ['bone marrow', ...all], pdl: ['pdl', ...all], enamel: ['enamel crown', ...all], crown: ['enamel crown', ...all],
  cementum: ['cementum root', ...all], dentin: ['cdentin rdentin', ...all], artery: ['artery', ...all], vein: ['vein', ...all], nerve: ['nerve', ...all],
  margin: ['gum', 0, 5.3, 0, 7, 1.1, 7], roots: ['root cementum rdentin', 0, -6, 0, 12, 9.6, 12], crest: ['bone', 0, 2, 0, 6.8, 1.1, 6.8], trunk: ['root cementum', 0, 2.7, 0, 9, 2, 9], cej: ['root crown', 0, 4.4, 0, 12, .7, 12],
  mRoot: ['root', -2.7, -5, 0, 2.7, 6.6, 9], dRoot: ['root', 3.3, -5, 0, 2.7, 6.6, 9], cDentin: ['cdentin rdentin', 0, 8.4, 0, 12, 4.6, 12], rDentin: ['cdentin rdentin', 0, -4.6, 0, 12, 8.4, 12],
  dHorn: ['cdentin', 0, 10, 0, 12, 1.6, 12], chamber: ['pulp', 0, 4.6, 0, 9, 2.1, 9], horn: ['pulp', 0, 7.5, 0, 9, 1.1, 9], canal: ['pulp', 0, -6, 0, 12, 8.6, 12],
  ian: ['nerveT', ...all], iaa: ['arteryT veinT', ...all], mbCanal: ['pulp', -2.6, -5, .6, 2.4, 8.2, 1.3], mlCanal: ['pulp', -2.6, -5, -1.75, 2.4, 8.2, 1], dCanal: ['pulp', 3.1, -5, 0, 2.4, 8.2, 9] };
const THIN = ['pdl', 'cementum', 'artery', 'vein', 'nerve', 'ian', 'iaa'];
const SPOT = { mbCusp: 1.8, dbCusp: 1.8, dCusp: 1.6, mlCusp: 1.8, dlCusp: 1.8, bGroove: 1.1, lGroove: 1.1, cFossa: 1.3, furc: 1.7, foramen: 1 };

// ---------- scene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = .98;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 5, 400), model = new THREE.Group();
scene.add(model);
{ // studio softboxes around a dark blue room, for crisp highlights
  const room = new THREE.Scene(); room.background = new THREE.Color('#5d7288');
  for (const [w, h, x, y, z, power, tint] of [[6, 5, -7, 7, 7, 15, '#fff6ea'], [1.6, 11, 10, 2, 5, 13, '#eaf5ff'], [9, 5, 0, 11, -2, 6, '#ffffff'], [14, 8, 0, 0, 13, 1.5, '#fff8ee'], [5, 10, -10, 1, -7, 5, '#b4e4ff'], [5, 10, 10, 1, -7, 5, '#b4e4ff']]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide }));
    p.position.set(x, y, z); p.lookAt(0, 0, 0); room.add(p);
  }
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, .02).texture; scene.environmentIntensity = .62;
}
let pastel;
{ // the pastel studio that gives the homepage tooth its pearl finish; only the enamel reflects it
  const room = new THREE.Scene(); room.background = new THREE.Color('#b9c6d4');
  for (const [w, h, x, y, z, tint, power] of [[6, 9, -10, 4, 4, '#ffe9b0', 4.2], [2.5, 12, 9, 1, 5, '#a8f0f4', 4.6], [9, 5, 0, 11, 1, '#ffffff', 4], [8, 5, -2, -9, 7, '#ffc9dc', 2.2], [5, 10, 8, 2, -8, '#b9c4ff', 3.4], [5, 10, -8, 1, -8, '#a5ecec', 3]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); room.add(p);
  }
  pastel = new THREE.PMREMGenerator(renderer).fromScene(room, .05).texture;
}
const key = new THREE.DirectionalLight('#fff3e2', 2.1); key.position.set(-26, 40, 48); key.castShadow = true;
key.shadow.mapSize.setScalar(innerWidth < 760 ? 1024 : 4096); key.shadow.bias = -.0004; key.shadow.normalBias = .07; key.shadow.radius = 4;
Object.assign(key.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 130 }); scene.add(key);
const fill = new THREE.DirectionalLight('#cfe6ff', .5); fill.position.set(40, 8, 30); scene.add(fill);

// ---------- materials: fine detail is calculated in the shader, so it stays sharp at any zoom ----------
// [roughness, clearcoat, bump, noise scale xyz, colour variation, pores]
const LOOK = {
  enamel: [.26, 1, .02, 1.1, 5, 1.1, .02, 0], crown: [.26, 1, .02, 1.1, 5, 1.1, .02, 0], root: [.4, .35, .08, 2.6, .9, 2.6, .09, 0], cementum: [.55, 0, .2, 3, 3, 3, .12, 0],
  cdentin: [.4, .25, .1, 3, 1.4, 3, .1, 0], rdentin: [.4, .25, .1, 3, 1.4, 3, .1, 0], pulp: [.34, .25, .2, 2, 2, 2, .2, 0], pdl: [.5, .1, .5, 1.4, 6, 6, .28, 0],
  bone: [.68, 0, .35, 3.4, 3.4, 3.4, .16, 1], gum: [.3, .75, .2, 2.4, 2.4, 2.4, .1, 0], artery: [.3, .5, 0, 1, 1, 1, 0, 0], vein: [.3, .5, 0, 1, 1, 1, 0, 0], nerve: [.34, .4, 0, 1, 1, 1, 0, 0] };
const fit = im => { // phones get a lighter copy of the painted surface, to save memory
  if (innerWidth >= 760 && renderer.capabilities.maxTextureSize >= 4096) return im;
  const k = 1900 / im.width, c = document.createElement('canvas'); c.width = 1900; c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c; };
const picture = (src, colour) => { const t = new THREE.Texture(), im = new Image(); if (colour) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; im.onload = () => { t.image = fit(im); t.needsUpdate = true; wake(); }; im.src = src; return t; };
const FACE = { uFace: { value: picture(window.MOLAR.face, true) }, uRelief: { value: picture(window.MOLAR.relief) }, uPulse: { value: -99 } };
const NOISE = `
uniform sampler2D uFace, uRelief; uniform float uPulse, uCut, uNerve;
varying vec3 vO; uniform mat3 normalMatrix; uniform vec3 uC, uR, uScale; uniform vec4 uLook; uniform float uHot, uGhost;
float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p, float px){ return n3(p)*.55 + n3(p*2.3+7.)*.3*smoothstep(1.,.3,px*2.3) + n3(p*5.3+3.)*.22*smoothstep(1.,.3,px*5.3); }`;
function material(kind, ghost, cut) {
  const [rough, coat, bump, sx, sy, sz, vary, pores] = LOOK[kind.replace('T', '')];
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, clearcoat: ghost ? 1 : coat, clearcoatRoughness: .07, transparent: ghost, depthWrite: !ghost });
  const pearl = !ghost && (kind === 'crown' || kind === 'enamel');
  if (pearl) Object.assign(m, { envMap: pastel, envMapIntensity: .8, ior: 1.9, clearcoatRoughness: .06, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [100, 330] });
  const u = m.userData.u = { ...FACE, uCut: { value: cut && !ghost && !/^(artery|vein|nerve)/.test(kind) ? kind === 'pulp' ? 2 : 1 : 0 }, uNerve: { value: /^nerve/.test(kind) ? 1 : kind === 'pulp' && !ghost ? .22 : 0 }, uC: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3(1, 1, 1) }, uScale: { value: new THREE.Vector3(sx, sy, sz) }, uLook: { value: new THREE.Vector4(ghost ? 0 : bump, vary, pores, 0) }, uHot: { value: 0 }, uGhost: { value: ghost ? 1 : 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvO = position * ${SIZE}.;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 q = vO * uScale; float px = length(fwidth(q)); float near = smoothstep(1.1, .25, px); float nn = fb(q, px);
        diffuseColor.rgb *= 1. + (n3(vO * .55) * .6 + n3(vO * 1.7) * .4 - .5) * uLook.y * 1.6;
        diffuseColor.rgb *= 1. + (nn - .53) * 2. * uLook.y * near;
        if (uLook.z > 0.) { float po = smoothstep(.72, .84, n3(vO * 7.)) * smoothstep(1., .3, length(fwidth(vO * 7.))); diffuseColor.rgb *= 1. - .3 * po; }
        float face = 0.; vec2 fuv = vec2((vO.x + 9.) / 18., 1. - (12.7 - vO.y) / 28.2); float dep = vO.z + .9 - .55 * abs(vO.x);
        if (uCut > .5) { face = uCut > 1.5 ? smoothstep(-.86, -.8, dep) : smoothstep(-.05, -.015, dep); if (face > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uFace, fuv).rgb, face); }
        float reg = 1. - smoothstep(.82, 1., length((vO - uC) / uR));
        if (uLook.w > .5) reg = 1. - smoothstep(.22, .4, abs(vO.y - 3.87 - .061 * vO.x * vO.x + .057 * vO.z)); // the junction follows the curved edge of the enamel
        float hot = uHot * reg;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .46, .40) * (.55 + .9 * dot(diffuseColor.rgb, vec3(.333))), hot * .62);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        if (face < .5) { vec3 eye = normalize(vViewPosition); normal = normalize(normal + max(0., .12 - dot(normal, eye)) * eye); nonPerturbedNormal = normal; }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= 1. - face;
        #endif
        #ifdef USE_IRIDESCENCE
          material.iridescence *= 1. - face; material.iridescenceThickness *= 1. - face; material.roughness = mix(material.roughness, .5, face); material.specularColor = mix(material.specularColor, vec3(.04), face);
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (face > 0.) { vec2 fe = max(1. / vec2(textureSize(uRelief, 0)), fwidth(fuv) * .8); float h0 = texture2D(uRelief, fuv).r;
          vec3 g = vec3((texture2D(uRelief, fuv + vec2(fe.x, 0.)).r - h0) / (fe.x * 18.), (texture2D(uRelief, fuv + vec2(0., fe.y)).r - h0) / (fe.y * 28.2), 0.);
          g = normalMatrix * g; g -= normal * dot(g, normal); normal = normalize(normal - g * .11 * face); }
        else if (uLook.x > 0. && near > 0.) { float e = max(.12, px * .7); vec3 g = vec3(fb(q + vec3(e,0,0), px), fb(q + vec3(0,e,0), px), fb(q + vec3(0,0,e), px)) - nn;
          g = normalMatrix * (g / e); g -= normal * dot(g, normal); normal = normalize(normal - g * uLook.x * near); }`)
      .replace('#include <opaque_fragment>', `if (uGhost > 0.) { float fr = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.a *= mix(.05, .7, fr * fr); }
        outgoingLight += vec3(.0, .15, .13) * hot;
        if (uNerve > 0. && uPulse > -9.) { float along = vO.y > -12. ? 7.8 - vO.y : (vO.x > -1.6 ? 19.8 + vO.x + 1.6 : -50.); float w = along - uPulse;
          outgoingLight += (vec3(1.5, 1.25, .75) * exp(-w * w * .9) + vec3(.35, .6, 1.) * exp(-w * w * .12) * .5) * uNerve; }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'lab';
  return m;
}

// ---------- unpack meshes when first needed ----------
const made = {};
function mesh(id) {
  if (made[id]) return made[id];
  const ghost = id[0] === '~', name = id.replace('~', ''), kind = name.replace('_c', '');
  const twin = made[ghost ? name : '~' + name]; let geo = twin?.geometry;
  if (!geo) {
    const d = unpack(name); geo = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'color']) geo.setAttribute(k, new THREE.BufferAttribute(d[k], 3, true));
    geo.setIndex(new THREE.BufferAttribute(d.idx, 1));
  }
  const m = new THREE.Mesh(geo, material(kind, ghost, name !== kind)); m.scale.setScalar(SIZE); m.visible = false;
  m.castShadow = m.receiveShadow = !ghost; m.renderOrder = ghost ? 5 : 0;
  m.userData = { kind, ghost, group: GROUP[kind], show: 0, goal: 0 }; model.add(m);
  return made[id] = m;
}

// ---------- state ----------
const RAD = Math.PI / 180, START = { turn: -.32, tilt: .3 };
const s = { layer: 0, hide: null, quiz: null, last: {}, cut: true, names: true, spin: false, part: 'attached', apart: 0, apartTo: 0, open: false, pulse: false, turn: START.turn, tilt: START.tilt, zoom: 1, px: 0, py: 0, go: null };
let current = [], tags = [], W = 1, H = 1, far = 100, frame = 0, last = 0, slow = 0, ratio = Math.min(devicePixelRatio, 2), fine = Math.min(3, Math.max(2, devicePixelRatio)), rest = 0, sharp = false, low = false;

// ---------- show and hide: each switch covers these meshes and these parts ----------
const SWITCH = [
  ['gum', 'Gum', ['gum'], ['margin', 'attached']], ['bone', 'Bone', ['bone'], ['bone', 'crest']], ['pdl', 'Ligament', ['pdl'], ['pdl']],
  ['enamel', 'Enamel', ['crown', 'enamel'], ['enamel', 'crown', 'mbCusp', 'dbCusp', 'dCusp', 'mlCusp', 'dlCusp', 'bGroove', 'lGroove', 'cFossa', 'cej']],
  ['cementum', 'Cementum', ['root', 'cementum'], ['cementum', 'trunk', 'furc', 'mRoot', 'dRoot', 'roots']], ['dentin', 'Dentin', ['cdentin', 'rdentin'], ['dentin', 'dHorn', 'cDentin', 'rDentin']],
  ['pulp', 'Pulp', ['pulp'], ['chamber', 'horn', 'canal', 'mbCanal', 'mlCanal', 'dCanal']], ['vessels', 'Nerves and vessels', [...V, ...T], ['artery', 'vein', 'nerve', 'foramen', 'ian', 'iaa']]];
const HIDDEN = [[], ['gum'], ['gum', 'bone', 'pdl'], ['gum', 'bone', 'pdl', 'enamel', 'cementum'], ['gum', 'bone', 'pdl'], ['gum', 'bone', 'pdl']];
const loose = () => s.apart > .001 || s.apartTo > 0, off = () => s.hide || new Set(loose() ? [] : HIDDEN[s.layer]);
const groupOfMesh = k => SWITCH.find(g => g[2].includes(k))[0], groupOfPart = id => SWITCH.find(g => g[3].includes(id))[0];
const plain = id => id.replace('~', '').replace('_c', '');
function choice() { // meshes to draw
  let list = loose() ? s.cut ? CUT[0] : FULL : (s.cut ? CUT : WHOLE)[s.layer];
  if (s.hide) {
    const ghosts = loose() ? [] : list.filter(m => m[0] === '~');
    list = (s.cut ? CUT[0] : [...FULL, ...V]).filter(m => !s.hide.has(groupOfMesh(plain(m)))).map(m => ghosts.includes('~' + m) ? '~' + m : m);
    if (!s.cut && !ghosts.length && !s.hide.has('dentin') && !s.hide.has('cementum')) list = list.filter(m => !['pulp', ...V].includes(m)); // hidden inside anyway
    // the nerve bundle below the roots shows only with the bone around it, or on the last layer
    if (!loose() && s.layer < 5 && (s.hide.has('bone') || !s.cut)) list = list.filter(m => !T.includes(plain(m)));
  }
  return list.filter(m => packed(m.replace('~', '')));
}
function names() { // labels for what is showing; nothing when the layer's own set is right
  const h = g => s.hide.has(g), only = (o, g, test = () => true) => Object.fromEntries(Object.entries(o).filter(([k]) => groupOfPart(k) === g && test(k)));
  if (s.open) { const set = s.cut ? cutApart : apart; return s.hide ? Object.fromEntries(Object.entries(set).filter(([k]) => !h(groupOfPart(k)))) : set; }
  if (!s.hide) return null;
  if (s.cut) { const { ian, ...near } = cutLabels[0]; return Object.fromEntries(Object.entries({ ...near, ...(h('bone') && s.layer < 5 ? { furc: cutLabels[2].furc } : { ian }), ...(h('vessels') || h('enamel') ? { horn: cutLabels[3].horn, rDentin: cutLabels[3].rDentin } : {}) }).filter(([k]) => !h(groupOfPart(k)))); }
  const bare = h('gum') && h('bone') && h('pdl'), out = {};
  if (!h('gum')) Object.assign(out, only(labels[0], 'gum'));
  if (!h('bone')) Object.assign(out, only(labels[1], 'bone', k => k !== 'crest' || h('gum')));
  if (!h('pdl') && h('gum')) Object.assign(out, only(labels[1], 'pdl'));
  if (!h('enamel')) Object.assign(out, bare ? only(labels[2], 'enamel') : { crown: labels[0].crown }); else if (!h('dentin')) Object.assign(out, only(labels[3], 'dentin', k => k !== 'rDentin'));
  if (!h('cementum')) { if (bare) Object.assign(out, only(labels[2], 'cementum')); } else if (bare && !h('dentin')) out.rDentin = labels[3].rDentin;
  if (h('dentin') && !h('pulp')) Object.assign(out, only(labels[4], 'pulp', k => /Canal/.test(k) ? h('cementum') && bare : h('enamel')));
  if (h('dentin') && h('pulp') && !h('vessels') && bare && h('cementum')) { const { ian, ...near } = labels[5]; Object.assign(out, near); }
  return out;
}
function switches() { const hide = off(); document.querySelectorAll('#switches button').forEach(b => b.setAttribute('aria-pressed', !hide.has(b.dataset.g))); }
function flip(g) { stop(); s.hide = new Set(off()); s.hide.has(g) ? s.hide.delete(g) : s.hide.add(g); const keep = s.part; show(); pick(tags.some(t => t.id === keep) ? keep : tags[0]?.id || keep); }
$('switches').innerHTML = SWITCH.map(g => `<button type="button" data-g="${g[0]}">${g[1]}</button>`).join(''); document.querySelectorAll('#switches button').forEach(b => b.onclick = () => flip(b.dataset.g));

function show() {
  const want = choice(); current = want.map(mesh);
  for (const m of Object.values(made)) { m.userData.goal = current.includes(m) ? 1 : 0; if (calm) m.userData.show = m.userData.goal; }
  // on the cut model, the uncut far side keeps the labels of the whole model
  let set = labels[s.layer];
  const own = names(); if (own) set = own;
  else if (s.cut) { set = {}; for (const [k, a] of Object.entries(cutLabels[s.layer])) set[k] = [...a];
    for (const [k, a] of Object.entries(labels[s.layer])) { const back = a.filter(p => p[2] < -.6 && p[5] < .3); if (back.length && s.layer < 4) (set[k] ||= []).push(...back); } }
  $('labels').replaceChildren(); $('lines').replaceChildren();
  tags = Object.entries(set).map(([id, spots], i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = W < 520 && PARTS[id].s || PARTS[id].n; b.onclick = () => pick(id);
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.innerHTML = '<path fill="none" stroke="#04101F" stroke-width="3.5" opacity=".45"/><path fill="none" stroke="#fff" stroke-width="1.4"/><circle r="4.5" fill="#fff" stroke="#0B2545" stroke-width="2"/>';
    b.style.animationDelay = g.style.animationDelay = i * .11 + 's'; $('labels').append(b); $('lines').append(g);
    return { id, spots, b, g, w: b.offsetWidth, side: 0, y: null, on: false };
  });
  document.querySelectorAll('#ladder button').forEach((b, i) => { b.toggleAttribute('aria-current', i === s.layer); b.classList.toggle('gone', i < s.layer); });
  [...$('steps').children].forEach((e, i) => e.classList.toggle('on', i <= s.layer));
  $('back').disabled = s.layer === 0; $('next').disabled = s.layer === LAYERS.length - 1;
  $('cut').setAttribute('aria-pressed', s.cut); switches();
  wake();
}
function toLayer(i) { s.hide = null; s.layer = Math.max(0, Math.min(LAYERS.length - 1, i)); show(); pick(s.open ? tags.some(t => t.id === s.part) : tags.some(t => t.id === LAYERS[s.layer].start) ? (s.open ? s.part : LAYERS[s.layer].start) : tags[0].id); }
function pick(id) {
  s.part = id; const p = PARTS[id], card = $('card');
  card.innerHTML = `<p class="l">${s.open ? 'Taken apart' : s.hide ? 'Your own view' : `Layer ${s.layer + 1} of 6: ${LAYERS[s.layer].name}`}</p><h2>${p.n}</h2>` + [['Location and relations', p.w], ['Structure and function', p.f], ['Important details', p.d], ['Clinical importance', p.c]].map(([h, t]) => `<h3>${h}</h3><p>${t}</p>`).join('') + '<button id="look">Zoom to this part</button>';
  card.scrollTop = 0; $('look').onclick = lookAt; $('look').hidden = !tags.some(t => t.id === id);
  const area = AREA[id], tag = tags.find(t => t.id === id);
  for (const m of Object.values(made)) {
    const u = m.material.userData.u, k = m.userData.kind; let on = 0;
    if (area) { if (area[0].split(' ').includes(k)) { on = 1; u.uLook.value.w = id === 'cej' ? 1 : 0; u.uC.value.set(area[1], area[2], area[3]); u.uR.value.set(area[4], area[5], area[6]); } }
    else if (tag && !m.userData.ghost) { on = 1; const a = best(tag); u.uLook.value.w = id === 'cej' ? 1 : 0; u.uC.value.set(a[0], a[1], a[2]); u.uR.value.setScalar(SPOT[id] || 1.5); }
    u.uHot.value = on * (area && area[4] > 90 && !THIN.includes(id) ? .38 : 1);
  }
  tags.forEach(t => t.b.classList.toggle('on', t.id === id)); document.querySelectorAll('#main5 button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === id)); wake();
}

// ---------- turning ----------
const v = new THREE.Vector3(), n = new THREE.Vector3();
const turnVec = (o, x, y, z) => { // same as Rx(tilt) * Ry(turn)
  const c = Math.cos(s.turn), d = Math.sin(s.turn), e = Math.cos(s.tilt), f = Math.sin(s.tilt), a = x * c + z * d, b = -x * d + z * c; return o.set(a, y * e - b * f, y * f + b * e); };
const facing = a => { turnVec(n, a[3], a[4], a[5]); turnVec(v, a[0], a[1] + lift(a[6]), a[2]); const dx = -v.x, dy = -v.y, dz = far - v.z; return (n.x * dx + n.y * dy + n.z * dz) / Math.hypot(dx, dy, dz); };
// a label waits when the rest of the tooth is in front of its structure: [side it is seen from, how directly]
const axis = (x, y, z) => turnVec(n, x, y, z).z;
const blocked = (id, a) => {
  if (id === 'cFossa') return axis(0, 1, 0) < .55; // only from above
  if (/^(bone|trunk|rDentin)$/.test(id) && (!s.cut || a[5] < 0)) return facing(a) < .3;
  if (/^(bGroove|lGroove|furc|dbCusp|dHorn|pdl|crest|margin)$/.test(id) || s.cut && (Math.abs(Math.abs(a[3]) - .48) < .03 || /^(canal|mbCanal|dCanal|chamber|horn)$/.test(id))) return axis(0, 0, Math.sign(a[5])) < (id === 'furc' ? .65 : s.cut ? .42 : .3);
  return /^m[bl]Canal$/.test(id) && !s.cut && facing(a) < -.2; // the two mesial canals hide each other
};
const best = t => t.spots.reduce((a, b) => facing(b) > facing(a) ? b : a);
function lookAt() {
  const t = tags.find(x => x.id === s.part); if (!t) return;
  const a = best(t), turn = Math.atan2(-a[3], a[5]); let tilt = Math.asin(Math.max(-1, Math.min(1, a[4]))) * .85;
  const flat = Math.hypot(a[3], a[5]) < .25 || s.layer > 3 && !s.cut; go({ turn: flat ? s.turn : turn + .25, tilt: s.layer > 3 ? .15 : tilt + .12, zoom: s.open ? 4 : 2.6, on: a });
}
function go(g) { $('hint').hidden = true;
  g = { turn: s.turn, tilt: s.tilt, zoom: 1, px: 0, py: 0, ...g }; g.turn += Math.round((s.turn - g.turn) / (2 * Math.PI)) * 2 * Math.PI;
  if (g.on) { const [a, b] = [s.turn, s.tilt]; s.turn = g.turn; s.tilt = g.tilt; turnVec(v, g.on[0], g.on[1] + lift(g.on[6]), g.on[2]); g.px = v.x; g.py = v.y; s.turn = a; s.tilt = b; }
  spin(false); if (calm) { Object.assign(s, { turn: g.turn, tilt: g.tilt, zoom: g.zoom, px: g.px, py: g.py }); } else s.go = g; wake();
}
function spin(on) { s.spin = on; $('spin').setAttribute('aria-pressed', on); $('spin').textContent = on ? 'Stop' : 'Spin'; if (on) s.go = null; wake(); }
function setZoom(z) { $('hint').hidden = true; s.go = null; s.zoom = Math.max(.6, Math.min(7, z)); if (s.zoom <= 1) s.px = s.py = 0; wake(); }

// ---------- drawing ----------
function place(dt) {
  const mid = W / 2; let k = 1 - Math.exp(-dt * 14), moving = false; const max = Math.floor((H - 70) / 31), cols = [[], []];
  for (const t of tags) {
    const a = best(t), f = facing(a); turnVec(v, a[0], a[1] + lift(a[6]), a[2]); v.x -= s.px; v.y -= s.py; v.project(camera);
    t.x = (v.x + 1) * mid; t.py = (1 - v.y) * H / 2;
    const free = s.layer > 3 && !s.cut && !s.open; t.on = s.names && (free || f > .06) && !blocked(t.id, a) && t.x > 4 && t.x < W - 4 && t.py > 36 && t.py < H - 6;
    if (!t.on) { t.y = null; continue; }
    if (!t.side || Math.abs(t.x - mid) > 14) t.side = t.x < mid ? -1 : 1; t.rank = f + (t.id === s.part ? 9 : 0); cols[t.side < 0 ? 0 : 1].push(t);
  }
  // even out the two columns, moving the labels nearest the middle
  for (const [a, b] of [[0, 1], [1, 0]]) while (cols[a].length > cols[b].length + 2) { cols[a].sort((p, q) => Math.abs(q.x - mid) - Math.abs(p.x - mid)); const t = cols[a].pop(); t.side = b ? 1 : -1; cols[b].push(t); }
  cols.forEach((c, i) => {
    c.sort((a, b) => b.rank - a.rank); c.splice(max).forEach(t => { t.on = false; t.y = null; });
    c.sort((a, b) => a.py - b.py); const low = i ? H - 128 : H - 92; let y = 0;
    for (const t of c) y = t.want = Math.max(t.py, 50, y + 31);
    for (let j = c.length - 1, lim = low; j >= 0; j--, lim -= 31) c[j].want = Math.min(c[j].want, lim);
  });
  for (const t of tags) {
    t.b.style.visibility = t.on ? '' : 'hidden'; t.g.style.display = t.on ? '' : 'none'; if (!t.on) continue;
    t.y = t.y === null || calm ? t.want : t.y + (t.want - t.y) * k; if (Math.abs(t.want - t.y) > .4) moving = true;
    const left = t.side < 0, bx = left ? 8 : W - 8 - t.w, ex = left ? bx + t.w : bx, hot = t.id === s.part;
    t.b.style.transform = `translate(${bx}px,${t.y - 13}px)`; const d = `M${ex} ${t.y}L${t.x} ${t.py}`, [p, q, c] = t.g.children;
    p.setAttribute('d', d); q.setAttribute('d', d); q.setAttribute('stroke', hot ? '#2DE0CB' : '#fff'); q.setAttribute('stroke-width', hot ? 2.2 : 1.4);
    c.setAttribute('cx', t.x); c.setAttribute('cy', t.py); c.setAttribute('fill', t.asked ? '#FFD84D' : hot ? '#14B8A6' : '#fff');
  }
  return moving;
}
function draw(dt) {
  for (const m of Object.values(made)) m.position.y = lift(m.userData.group);
  model.rotation.set(s.tilt, s.turn, 0, 'XYZ'); model.position.set(-s.px, -s.py, 0);
  camera.position.set(0, 0, far); camera.fov = 2 * Math.atan(Math.tan(12 * RAD) * (1 + 1.02 * s.apart) / s.zoom) / RAD; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  key.target.position.copy(model.position); key.target.updateMatrixWorld(); key.position.set(-26 - s.px, 40 - s.py, 48);
  renderer.render(scene, camera); return place(dt);
}
function tick(now) {
  if (sharp) { sharp = false; renderer.setPixelRatio(ratio); }
  frame = 0; const gap = now - last, dt = Math.min(.05, gap / 1000 || .016); last = now; let busy = false;
  if (s.go) { const g = s.go, k = 1 - Math.exp(-dt * 6); let left = 0; for (const p of ['turn', 'tilt', 'zoom', 'px', 'py']) { s[p] += (g[p] - s[p]) * k; left += Math.abs(g[p] - s[p]); } if (left < .004) s.go = null; else busy = true; }
  if (s.spin && !fingers.size) { s.turn += dt * .5; busy = true; }
  if (s.apart !== s.apartTo) { const d = s.apartTo - s.apart; s.apart = calm || Math.abs(d) < .002 ? s.apartTo : s.apart + d * (1 - Math.exp(-dt * 4)); busy = true; $('apart').value = s.apart * 100; settle(); }
  if (s.pulse) { FACE.uPulse.value += dt * 13; if (FACE.uPulse.value > 36) FACE.uPulse.value = -5; busy = true; }
  for (const m of Object.values(made)) {
    const u = m.userData; if (u.show !== u.goal) { u.show += Math.sign(u.goal - u.show) * Math.min(Math.abs(u.goal - u.show), dt * 3); busy = true; }
    const part = u.show < 1; m.visible = u.show > 0; m.material.opacity = u.show;
    if (!u.ghost && m.material.transparent !== part) { m.material.transparent = part; m.material.needsUpdate = true; } m.renderOrder = u.ghost ? 5 : part ? 3 : 0; m.castShadow = !u.ghost && u.goal > 0;
  }
  // on slower phones, draw fewer pixels while moving and full detail when still
  if (busy || fingers.size) slow = gap > 45 && gap < 400 ? slow + 1 : Math.max(0, slow - .3);
  const want = slow > 6 && (busy || fingers.size); if (want !== low) { low = want; renderer.setPixelRatio(low ? Math.min(1, ratio) : ratio); }
  if (draw(dt)) busy = true;
  if (busy) wake(); else { if (low) { low = false; renderer.setPixelRatio(ratio); draw(0); } clearTimeout(rest); if (!sharp && !fingers.size) rest = setTimeout(sharpen, 180); }
}
// once the model is still, draw it again with extra detail
function sharpen() { if (frame || fingers.size || document.hidden) return; sharp = true; renderer.setPixelRatio(fine); draw(0); }
function wake() { if (!frame && !document.hidden) { if (performance.now() - last > 200) last = performance.now(); frame = requestAnimationFrame(tick); } }

// ---------- touch, mouse and keys ----------
const fingers = new Map(); let moved = 0, spread = 0, cx = 0, cy = 0;
const pinch = () => { const [a, b] = [...fingers.values()]; return [Math.hypot(a.x - b.x, a.y - b.y), (a.x + b.x) / 2, (a.y + b.y) / 2]; };
const mm = () => 2 * far * Math.tan(12 * RAD) * (1 + 1.02 * s.apart) / s.zoom / H;
const slide = (dx, dy) => { const k = mm(), c = (x, m) => Math.max(-m, Math.min(m, x)); s.px = c(s.px - dx * k, 11); s.py = c(s.py + dy * k, 14 + 18 * s.apart); };
canvas.onpointerdown = e => { stop(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {} if (fingers.size === 1) moved = 0; if (fingers.size === 2) { [spread, cx, cy] = pinch(); moved = 99; } s.go = null; $('hint').hidden = true; };
canvas.onpointermove = e => {
  const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY;
  if (fingers.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (e.buttons === 2 || e.shiftKey) slide(dx, dy); else { const k = .009 / Math.sqrt(Math.max(1, s.zoom)); s.turn += dx * k; s.tilt = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, s.tilt + dy * k)); } }
  else if (fingers.size === 2) { const [d, x, y] = pinch(); setZoom(s.zoom * d / (spread || d)); slide(x - cx, y - cy); [spread, cx, cy] = [d, x, y]; }
  wake();
};
const ray = new THREE.Raycaster(), at = new THREE.Vector2();
const FALL = { gum: () => 'attached', bone: () => 'bone', pdl: () => 'pdl', crown: () => 'enamel', enamel: () => 'enamel', root: () => 'cementum', cementum: () => 'cementum', cdentin: () => s.cut || s.open ? 'dentin' : 'cDentin', rdentin: () => s.cut || s.open ? 'dentin' : 'rDentin', arteryT: () => 'iaa', veinT: () => 'iaa', nerveT: () => 'ian',
  pulp: p => p.y > 6.55 ? 'horn' : p.y > 2.9 ? 'chamber' : s.cut ? 'canal' : p.x > 0 ? 'dCanal' : p.z > 0 ? 'mbCanal' : 'mlCanal', artery: () => 'artery', vein: () => 'vein', nerve: () => 'nerve' };
function touch(e) {
  const r = canvas.getBoundingClientRect(); at.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(at, camera);
  const hit = ray.intersectObjects(current.filter(m => !m.userData.ghost), false)[0]; if (!hit) return;
  const p = model.worldToLocal(hit.point.clone()), kind = hit.object.userData.kind; p.y -= lift(hit.object.userData.group); let id = FALL[kind](p), near = 2.1;
  if (!s.open) for (const t of tags) if (SPOT[t.id] && !(t.id === 'foramen' && kind === 'bone')) for (const a of t.spots) { const d = Math.hypot(a[0] - p.x, a[1] - p.y, a[2] - p.z); if (d < Math.min(near, (SPOT[t.id] || 1) * 1.25)) { near = d; id = t.id; } }
  if (s.quiz) { s.quiz(kind === 'pulp' && p.y <= 2.9 ? 'canal' : /^(root|cementum)$/.test(kind) || kind === 'rdentin' && !s.cut ? p.y > .7 ? 'trunk' : p.x < .1 ? 'mRoot' : 'dRoot' : FALL[kind](p)); return; }
  pick(id);
}
canvas.onpointerup = canvas.onpointercancel = e => { const one = fingers.size === 1; fingers.delete(e.pointerId); if (e.type === 'pointerup' && one && moved < 7) touch(e); wake(); };
canvas.oncontextmenu = e => e.preventDefault();
canvas.addEventListener('wheel', e => { e.preventDefault(); setZoom(s.zoom * Math.exp(-e.deltaY * .0014)); }, { passive: false });
canvas.onkeydown = e => { const a = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] }[e.key];
  if (a) { s.go = null; s.turn += a[0]; s.tilt = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, s.tilt + a[1])); } else if (e.key === '+' || e.key === '=') setZoom(s.zoom * 1.25); else if (e.key === '-') setZoom(s.zoom / 1.25); else return; e.preventDefault(); wake(); };
$('in').onclick = () => setZoom(s.zoom * 1.35); $('out').onclick = () => setZoom(s.zoom / 1.35);
$('next').onclick = () => { together(); toLayer(s.layer + 1); }; $('back').onclick = () => { together(); toLayer(s.layer - 1); };
// ---------- taking apart, nerve signal, and the opening show ----------
function settle() { const open = s.apartTo > 0 && s.apart > .3; if (open !== s.open || s.apart === 0 && s.apartTo === 0) { s.open = open; const keep = s.part; show(); pick(tags.some(t => t.id === keep) ? keep : (tags.find(t => t.id === LAYERS[s.layer].start) || tags[0]).id); } $('split').setAttribute('aria-pressed', s.apartTo > 0); $('split').textContent = s.apartTo > 0 ? 'Put together' : 'Take apart'; }
function takeApart(to) { const first = s.apart === 0 && s.apartTo === 0 && to > 0; s.apartTo = to; if (first) { s.hide = null; show(); } if (to === 0 || first) go({ turn: s.turn, tilt: to ? .2 : START.tilt }); settle(); wake(); }
function together() { if (s.apartTo > 0) { s.apartTo = 0; if (calm) { s.apart = 0; $('apart').value = 0; } s.open = false; settle(); } }
$('split').onclick = () => { stop(); takeApart(s.apartTo > 0 ? 0 : 1); };
$('apart').oninput = e => { stop(); const to = e.target.value / 100, first = s.apart === 0; s.go = null; s.apart = s.apartTo = to; if (first) { s.hide = null; show(); } settle(); $('hint').hidden = true; wake(); };
function signal(on) { s.pulse = on; FACE.uPulse.value = on ? -3 : -99; $('pulse').setAttribute('aria-pressed', on);
  if (on && !s.open && !s.cut && s.layer < 5) { s.cut = true; const keep = s.part; show(); pick(tags.some(t => t.id === keep) ? keep : tags[0].id); } wake(); }
$('pulse').onclick = () => { stop(); signal(!s.pulse); };
let cues = [];
function stop() { if (!cues.length) return; cues.forEach(clearTimeout); cues = []; $('beam').classList.remove('run'); $('play').textContent = 'Play'; s.names = $('names').getAttribute('aria-pressed') === 'true'; wake(); }
function play(all) {
  stop(); const at = (t, f) => cues.push(setTimeout(f, t)); $('play').textContent = 'Stop'; $('hint').hidden = true; signal(false); s.apart = s.apartTo = 0; s.open = false; $('apart').value = 0; $('split').textContent = 'Take apart'; $('split').setAttribute('aria-pressed', false);
  s.hide = null; s.cut = false; s.names = false; s.layer = 2; show(); pick('enamel'); for (const m of Object.values(made)) m.userData.show = m.userData.goal; Object.assign(s, { turn: -1.5, tilt: .16, zoom: 1.02, px: 0, py: 0 }); go({ turn: 0, tilt: .16, zoom: 1.02 });
  at(1100, () => $('beam').classList.add('run'));
  at(2300, () => { s.cut = true; s.names = true; show(); pick('enamel'); });
  at(4700, () => { $('beam').classList.remove('run'); s.layer = 0; show(); pick('margin'); go({ ...START }); });
  if (all) { at(7200, () => signal(true)); at(12200, () => { signal(false); takeApart(1); }); at(13200, () => go({ turn: .5, tilt: .2 })); at(18500, () => takeApart(0)); at(19400, () => go({ ...START })); at(20600, stop); } else at(5600, stop);
}
$('play').onclick = () => cues.length ? stop() : play(true);
$('big').onclick = () => { const on = document.body.classList.toggle('big'); $('big').setAttribute('aria-pressed', on); $('big').textContent = on ? 'Close full screen' : 'Full screen'; }; addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('big')) $('big').click(); });
$('cut').onclick = () => { stop(); s.cut = !s.cut; const keep = s.part; show(); pick(tags.some(t => t.id === keep) ? keep : tags[0].id); if (s.cut) go({ turn: START.turn, tilt: START.tilt }); };
$('spin').onclick = () => spin(!s.spin); $('names').onclick = () => { s.names = !s.names; $('names').setAttribute('aria-pressed', s.names); wake(); };
$('reset').onclick = () => { if (s.hide && !s.quiz) { s.hide = null; show(); pick(tags.some(t => t.id === s.part) ? s.part : tags[0].id); } go({ ...START }); };
const VIEWS = { cheek: { turn: 0, tilt: .08 }, tongue: { turn: Math.PI, tilt: .08 }, top: { turn: 0, tilt: Math.PI / 2, zoom: 1.6 }, under: { turn: 0, tilt: -Math.PI / 2 } };
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => go(VIEWS[b.dataset.view]));
$('ladder').innerHTML = LAYERS.map((l, i) => `<li><button type="button"><em>${i + 1}</em>${l.name}</button></li>`).join(''); $('steps').innerHTML = '<i></i>'.repeat(6);
document.querySelectorAll('#ladder button').forEach((b, i) => b.onclick = () => { stop(); together(); toLayer(i); });

// ---------- the five main structures ----------
const MAIN = { enamel: ['Enamel', true], dentin: ['Dentin', true], chamber: ['Pulp chamber', true], roots: ['Roots', false], canal: ['Root canals', true] };
$('main5').innerHTML = Object.entries(MAIN).map(([id, m]) => `<button type="button" data-p="${id}">${m[0]}</button>`).join('');
document.querySelectorAll('#main5 button').forEach(b => b.onclick = () => { stop(); const id = b.dataset.p; together(); s.hide = null; s.layer = 2; s.cut = MAIN[id][1]; show(); pick(id); go({ turn: s.cut ? -.12 : .06, tilt: .14, zoom: 1.04 }); });

// ---------- the remaining whole pieces arrive after the first view ----------
{ const j = document.createElement('script'); j.src = document.currentScript.dataset.more;
  j.onload = () => { unzip(window.MOLAR.more); const keep = s.part; if (s.quiz) scene_(s.last); else { show(); if (tags.length) pick(tags.some(t => t.id === keep) || !s.names ? keep : tags[0].id); } };
  j.onerror = () => { $('hint').hidden = false; $('hint').textContent = 'Some whole pieces did not load. Please refresh the page.'; };
  if (document.readyState === 'complete') document.body.append(j); else addEventListener('load', () => document.body.append(j)); }

let narrow = null;
function resize() {
  W = stage.clientWidth; H = stage.clientHeight; camera.aspect = W / H; far = 34.5 / 2 / Math.tan(12 * RAD) * Math.max(1, .86 / (W / H));
  sharp = false; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); if (narrow !== null && narrow !== W < 520) { narrow = W < 520; if (s.quiz) scene_(s.last); else { show(); pick(s.part); } } narrow = W < 520; draw(0);
}
W = stage.clientWidth; show(); for (const m of current) m.userData.show = 1; pick('margin'); $('wait').remove(); if (!calm && !window.still && location.hash !== '#quiz') play(false);
const watch = new ResizeObserver(resize); watch.observe(stage); document.addEventListener('visibilitychange', wake);
// ---------- the quiz sets a scene, colours one part or none, and can place a marker ----------
function scene_(spec) {
  s.last = spec; const { layer = 2, cut = true, hide = ['gum', 'bone', 'pdl', 'vessels'], view = {}, mark = null } = spec;
  stop(); signal(false); spin(false); s.apart = s.apartTo = 0; s.open = false; $('apart').value = 0; s.layer = layer; s.cut = cut; s.hide = new Set(hide); s.names = true; show();
  const spot = mark && ({ ...labels[layer], ...(cut ? cutLabels[layer] : {}) })[mark]; $('labels').replaceChildren(); $('lines').replaceChildren(); tags = []; s.part = ''; paint(null);
  if (spot) {
    const b = document.createElement('button'), g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); b.type = 'button'; b.textContent = '?'; b.className = 'ask'; b.tabIndex = -1;
    g.innerHTML = '<path fill="none" stroke="#04101F" stroke-width="4.5" opacity=".45"/><path fill="none" stroke="#fff" stroke-width="2"/><circle r="7" fill="#FFD84D" stroke="#0B2545" stroke-width="2.5"/>';
    $('labels').append(b); $('lines').append(g); tags = [{ id: mark, spots: spot, b, g, w: b.offsetWidth, side: 0, y: null, on: false, asked: true }];
  }
  go({ turn: 0, tilt: .16, zoom: 1.15, ...view });
}
function paint(id) {
  const area = AREA[id];
  for (const m of Object.values(made)) {
    const u = m.material.userData.u, on = area && !m.userData.ghost && area[0].split(' ').includes(m.userData.kind);
    if (on) { u.uLook.value.w = id === 'cej' ? 1 : 0; u.uC.value.set(area[1], area[2], area[3]); u.uR.value.set(area[4], area[5], area[6]); } u.uHot.value = on ? area[4] > 90 && !THIN.includes(id) ? .6 : 1 : 0;
  }
  wake();
}
function again() { s.quiz = null; s.hide = null; s.names = $('names').getAttribute('aria-pressed') === 'true'; s.layer = 0; s.cut = true; show(); pick('margin'); go({ ...START }); }
window.lab = { s, scene: scene_, paint, flip, again, tags: () => tags.map(t => t.id), drawn: () => current.map(m => (m.userData.ghost ? '~' : '') + m.userData.kind), together, takeApart, signal, play, FACE, toLayer, pick, go, lookAt, draw, info: renderer.info };
}
