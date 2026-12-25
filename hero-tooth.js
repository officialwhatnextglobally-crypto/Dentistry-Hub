// Turns the 3D tooth in the homepage hero. The cards and links work without it.
const stage = document.getElementById('stage'), lines = document.getElementById('lines');
const cards = [...document.querySelectorAll('.label')], toothBox = document.querySelector('.tooth');
function drawLines() {
  const s = stage.getBoundingClientRect(), t = toothBox.getBoundingClientRect();
  lines.innerHTML = cards.map((card, i) => {
    const c = card.getBoundingClientRect(), [px, py] = card.dataset.dot.split(' ').map(Number);
    const x1 = (i < 3 ? c.right : c.left) - s.left, y1 = c.top + c.height / 2 - s.top;
    // The tooth is drawn at one scale whatever the shape of its box, so measure from the box centre.
    const unit = Math.min(t.height, t.width * 1.6), x2 = t.left - s.left + t.width / 2 + (px - 50) / 100 * unit * .75, y2 = t.top - s.top + t.height / 2 + (py - 50) / 100 * unit;
    return `<g class="${card.classList.contains('on') ? 'on' : ''}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><circle cx="${x2}" cy="${y2}" r="5"/></g>`;
  }).join('');
}
let onCard = () => {};
function choose(card) {
  cards.forEach((c, i) => { c.classList.toggle('on', c === card); lines.children[i]?.classList.toggle('on', c === card); });
  onCard(card);
}
cards.forEach(card => {
  card.addEventListener('pointerenter', () => choose(card));
  card.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') choose(null); });
  card.addEventListener('focusin', () => choose(card));
  card.addEventListener('focusout', () => choose(null));
});
const lineObserver = new ResizeObserver(drawLines); lineObserver.observe(stage);

try {
  // Let the page itself finish loading first.
  if (document.readyState !== 'complete') await new Promise(done => addEventListener('load', done, { once: true }));
  const THREE = await import('./three-tooth.min.js'), { GLTFLoader } = THREE;
  const RAD = Math.PI / 180, canvas = document.getElementById('tooth'), pauseButton = document.getElementById('pause');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.84;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 1, 200);

  // A small photo studio, drawn in code: the tooth reflects these soft pastel panels.
  // Each panel is [width, height, x, y, z, colour, brightness].
  const pmrem = new THREE.PMREMGenerator(renderer);
  function studio(background, panels) {
    const room = new THREE.Scene();
    room.background = new THREE.Color(background);
    for (const [w, h, x, y, z, colour, power] of panels) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    }
    return pmrem.fromScene(room, 0.07).texture;
  }
  const pastel = studio('#b9c6d4', [
    [6, 9, -10, 4, 4, '#ffe9b0', 4.2], [2.5, 12, 9, 1, 5, '#a8f0f4', 4.6], [9, 5, 0, 11, 1, '#ffffff', 4.0],
    [8, 5, -2, -9, 7, '#ffc9dc', 2.2], [5, 10, 8, 2, -8, '#b9c4ff', 3.4], [5, 10, -8, 1, -8, '#a5ecec', 3.0]]);
  scene.environment = pastel; scene.environmentIntensity = 0.95;
  const key = new THREE.DirectionalLight('#fff6ea', 0.7);
  key.position.set(-5, 8, 11); scene.add(key);
  const pearl = new THREE.MeshPhysicalMaterial({
      color: '#fbf8fa', vertexColors: true, roughness: 0.26, ior: 1.9, clearcoat: 1, clearcoatRoughness: 0.06,
      iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [100, 330] });
  // Keeps surface directions facing the viewer at the very edge, which avoids a thin dark outline.
  const softenEdge = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      vec3 toEye = normalize( vViewPosition );
      normal = normalize( normal + max( 0.0, 0.12 - dot( normal, toEye ) ) * toEye );
      nonPerturbedNormal = normal;`);
  };
  pearl.onBeforeCompile = softenEdge;

  const { scene: tooth } = await new GLTFLoader().loadAsync('tooth.glb');
  tooth.traverse(o => { if (o.isMesh) o.material = pearl; });
  scene.add(tooth);

  const START = { turn: 28 * RAD, tilt: 14 * RAD };
  let { turn, tilt } = START, goal = null, held = false, spinning = !calm, dragging = false, visible = true, last = 0, frame = 0;
  function draw() {
    tooth.rotation.y = turn;
    const far = camera.userData.far;
    camera.position.set(0, Math.sin(tilt) * far, Math.cos(tilt) * far); camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  function tick(now) {
    frame = 0;
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (goal) {
      const k = 1 - Math.exp(-dt * 5);
      turn += (goal.turn - turn) * k; tilt += (goal.tilt - tilt) * k;
      if (Math.abs(goal.turn - turn) + Math.abs(goal.tilt - tilt) < .002) goal = null;
    } else if (spinning && !dragging && !held) { turn += dt * .32; tilt += (START.tilt - tilt) * (1 - Math.exp(-dt * 1.5)); }
    draw(); wake();
  }
  // Draw only while something moves and the tooth is on screen.
  function wake() {
    if (frame || !visible || document.hidden || !(goal || spinning && !dragging && !held)) return;
    last = performance.now(); frame = requestAnimationFrame(tick);
  }
  onCard = card => {
    held = !!card;
    if (calm) return;
    goal = null;
    if (card) {
      const t = card.dataset.turn * RAD;
      goal = { turn: t + Math.round((turn - t) / (2 * Math.PI)) * 2 * Math.PI, tilt: card.dataset.tilt * RAD };
    }
    wake();
  };
  function setSpin(on) { spinning = on; pauseButton.textContent = on ? 'Pause' : 'Rotate'; wake(); }
  pauseButton.onclick = () => { goal = null; setSpin(!spinning); };
  let px = 0, py = 0;
  const clampTilt = v => Math.max(-1.2, Math.min(1.45, v));
  canvas.onpointerdown = e => { dragging = true; goal = null; px = e.clientX; py = e.clientY; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => {
    if (!dragging) return;
    turn += (e.clientX - px) * .009; tilt = clampTilt(tilt + (e.clientY - py) * .007);
    px = e.clientX; py = e.clientY; draw();
  };
  canvas.onpointerup = canvas.onpointercancel = () => { dragging = false; wake(); };
  canvas.onkeydown = e => {
    const step = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key];
    if (!step) return;
    e.preventDefault(); goal = null; setSpin(false); turn += step[0]; tilt = clampTilt(tilt + step[1]); draw();
  };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.userData.far = 24 / 2 / Math.min(1, w / h * 1.6) / Math.tan(12 * RAD);
    camera.updateProjectionMatrix(); draw();
  }
  const sizeObserver = new ResizeObserver(resize); sizeObserver.observe(canvas);
  const viewObserver = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }); viewObserver.observe(canvas);
  document.addEventListener('visibilitychange', wake);
  resize(); stage.classList.add('ready'); pauseButton.hidden = false; setSpin(spinning);
} catch (err) {
  console.error(err);                                    // the still picture and all links stay in place
}
