(function () {
'use strict';
const T = THREE;

// ---------- детерминированный случай: зерно из строки ----------
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }

// ---------- ФУНКЦИЯ А: оформление сайта -> измерение ----------
function parseColor(s) {
  if (!s) return [255, 255, 255];
  if (s[0] === '#') { const n = parseInt(s.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  return s.match(/[\d.]+/g).slice(0, 3).map(Number);
}
function hsl(c) {
  const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d > 0) { s = d / (1 - Math.abs(2 * l - 1)); if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h = (h * 60 + 360) % 360; }
  return [h, s, l];
}
const ORDER = ['shibuya', 'italy', 'nyc', 'paris', 'moscow', 'provence'];
function dimension(domain, css) {
  if (!css) return { style: ORDER[hash(domain) % ORDER.length], why: 'оформление сайта недоступно → мир выбран по адресу' };
  const bg = parseColor(css.bg), ac = parseColor(css.accent), B = hsl(bg), A = hsl(ac);
  if (B[2] < 0.3) return { style: 'shibuya', why: 'тёмный фон → ночь и неон' };
  if (A[1] < 0.15) return { style: 'shibuya', why: 'чёрно-белое оформление без цвета → ночь и неон' };
  if (A[0] < 20 || A[0] > 340) return { style: 'moscow', why: 'красный акцент на белом → красный кирпич и снег' };
  if (A[0] > 190 && A[0] < 250) {
    if (bg[0] - bg[2] > 3) return { style: 'paris', why: 'синий акцент на тёплом бежевом фоне → кремовый камень' };
    if (bg[2] - bg[0] > 2) return { style: 'nyc', why: 'синий акцент на холодном сером фоне → кирпич и сталь' };
    return { style: 'italy', why: 'синий акцент на чисто белом фоне → солнце и штукатурка' };
  }
  return { style: ORDER[hash(domain) % ORDER.length], why: 'правила не сработали → мир выбран по адресу' };
}

const STY = {
  shibuya: { name: 'Сибуя, Токио', sky: 0x0a0b1e, amb: 0.55, sun: 0.2, night: 1, road: 'asphalt', walk: 'slabDark', h: [14, 24], tint: 0xffffff },
  italy: { name: 'Итальянский дворик', sky: 0x8fc7ee, amb: 0.95, sun: 1.0, night: 0, road: 'cobbleWarm', walk: 'terracotta', h: [8, 11], tint: 0xffffff },
  nyc: { name: 'Нью-Йорк', sky: 0x9db4c9, amb: 0.85, sun: 0.8, night: 0, road: 'asphalt', walk: 'slabGrey', h: [12, 22], tint: 0xffffff },
  paris: { name: 'Париж', sky: 0xbcd3e6, amb: 0.9, sun: 0.85, night: 0, road: 'cobbleGrey', walk: 'slabCream', h: [11, 14], tint: 0xffffff },
  moscow: { name: 'Центр Москвы, зима', sky: 0x2a3350, amb: 0.75, sun: 0.3, night: 0.6, road: 'snowRoad', walk: 'snow', h: [9, 14], tint: 0xc8cce0 },
  provence: { name: 'Прованс', sky: 0x9fd0f0, amb: 0.95, sun: 1.0, night: 0, road: 'cobbleTan', walk: 'cobbleTan', h: [6, 8], tint: 0xffffff }
};
const KIND = { video: 'КИНОЗАЛ', image: 'ГАЛЕРЕЯ', text: 'КАФЕ-ЧИТАЛЬНЯ', page: 'СТРАНИЦА' };

// ---------- сцена ----------
const canvas = document.getElementById('gl');
const renderer = new T.WebGLRenderer({ canvas: canvas, antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
const scene = new T.Scene();
scene.background = new T.Color(STY.shibuya.sky);
scene.fog = new T.Fog(STY.shibuya.sky, 35, 150);
const camera = new T.PerspectiveCamera(62, 1, 0.1, 500);
camera.rotation.order = 'YXZ';
scene.add(camera);
const hemi = new T.HemisphereLight(0xffffff, 0x555566, 0.9); scene.add(hemi);
const sun = new T.DirectionalLight(0xfff2d8, 0.8); sun.position.set(-30, 60, 25); scene.add(sun);
const css = new T.CSS3DRenderer();
css.domElement.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;z-index:10';
document.body.appendChild(css.domElement);
function resize() { const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; css.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
window.addEventListener('resize', resize); resize();

// ---------- пиксельные текстуры земли ----------
function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function speck(g, W, H, r, n, a) { for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,' + a + ')' : 'rgba(255,255,255,' + a + ')'; g.fillRect(r() * W | 0, r() * H | 0, 1 + (r() * 2 | 0), 1); } }
const GROUND = {};
function defGround(name, draw) { const c = cnv(32, 32), g = c.getContext('2d'); draw(g, rng(hash(name))); GROUND[name] = c; }
function slab(col, line) { return function (g, r) { g.fillStyle = col; g.fillRect(0, 0, 32, 32); speck(g, 32, 32, r, 120, 0.06); g.fillStyle = line; g.fillRect(0, 0, 32, 1); g.fillRect(0, 16, 32, 1); g.fillRect(0, 0, 1, 16); g.fillRect(16, 16, 1, 16); }; }
function cobble(cols, mortar) { return function (g, r) { g.fillStyle = mortar; g.fillRect(0, 0, 32, 32); for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) { g.fillStyle = pick(r, cols); g.fillRect(x * 8 + (y % 2 ? 4 : 0) + 1, y * 8 + 1, 7, 7); } speck(g, 32, 32, r, 80, 0.07); }; }
defGround('asphalt', function (g, r) { g.fillStyle = '#33353c'; g.fillRect(0, 0, 32, 32); speck(g, 32, 32, r, 260, 0.08); });
defGround('slabDark', slab('#4a4c58', '#2e3038'));
defGround('slabGrey', slab('#9a9da3', '#6f7278'));
defGround('slabCream', slab('#d9cfb8', '#a99f88'));
defGround('terracotta', function (g, r) { g.fillStyle = '#7d4a35'; g.fillRect(0, 0, 32, 32); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = pick(r, ['#c9744f', '#bd6a48', '#d38460', '#c57a52']); g.fillRect(x * 8 + 1, y * 8 + 1, 7, 7); } });
defGround('cobbleWarm', cobble(['#b9a58a', '#a8957c', '#c7b497', '#9c8a72'], '#6b5d4c'));
defGround('cobbleGrey', cobble(['#8e9094', '#7d7f84', '#9c9ea2', '#6f7176'], '#4c4e52'));
defGround('cobbleTan', cobble(['#d7c5a0', '#c9b58e', '#e0d0ae', '#bba67f'], '#8c7a5a'));
defGround('snow', function (g, r) { g.fillStyle = '#e9eef6'; g.fillRect(0, 0, 32, 32); speck(g, 32, 32, r, 160, 0.05); });
defGround('snowRoad', function (g, r) { g.fillStyle = '#8f96a3'; g.fillRect(0, 0, 32, 32); for (let i = 0; i < 26; i++) { g.fillStyle = pick(r, ['#dfe5ee', '#c9d0db', '#eef2f8']); g.fillRect(r() * 32 | 0, r() * 32 | 0, 2 + (r() * 5 | 0), 1 + (r() * 2 | 0)); } g.fillStyle = '#6c7380'; g.fillRect(0, 9, 32, 3); g.fillRect(0, 21, 32, 3); });
function groundPlane(name, w, d, x, z, y) {
  const t = new T.CanvasTexture(GROUND[name]); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.NearestFilter; t.colorSpace = T.SRGBColorSpace; t.repeat.set(w / 4, d / 4);
  const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ map: t })); m.rotation.x = -Math.PI / 2; m.position.set(x, y || 0, z); scene.add(m); return m;
}

// ---------- воксели: два пакета кубиков (обычные и светящиеся) ----------
const VMAX = 14000, cube = new T.BoxGeometry(1, 1, 1);
function pack(mat) { const m = new T.InstancedMesh(cube, mat, VMAX); m.count = 0; m.frustumCulled = false; scene.add(m); return m; }
const voxLit = pack(new T.MeshLambertMaterial()), voxGlow = pack(new T.MeshBasicMaterial({ fog: false }));
const _m = new T.Matrix4(), _c = new T.Color(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3();
// x,z — центр; y — низ кубика
function v(x, y, z, w, h, d, col, glow) {
  const m = glow ? voxGlow : voxLit; if (m.count >= VMAX) return;
  _p.set(x, y + h / 2, z); _s.set(w, h, d); _m.compose(_p, _q, _s); m.setMatrixAt(m.count, _m); m.setColorAt(m.count, _c.set(col)); m.count++;
}
function flushVox() { [voxLit, voxGlow].forEach(function (m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }); }

// ---------- фасады: пиксельная роспись по стилю ----------
const PPU = 16;
function facade(style, w, h, r) {
  const W = Math.round(w * PPU), H = Math.round(h * PPU), c = cnv(W, H), g = c.getContext('2d');
  const R = function (x, y, ww, hh, col) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(ww), Math.round(hh)); };
  const cols = Math.max(1, Math.floor(w / 2)), cw = W / cols, gf = 52, fl = 46, floors = Math.max(1, Math.floor((H - gf - 8) / fl));
  let base = '#888';
  if (style === 'shibuya') {
    base = '#14151f'; R(0, 0, W, H, base); speck(g, W, H, r, W * H / 40, 0.05);
    for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) { const lit = r() < 0.55; R(i * cw + 5, H - gf - (f + 1) * fl + 8, cw - 10, fl - 18, lit ? pick(r, ['#ffe9a8', '#9fe8ff', '#ff9ad5', '#ffffff', '#b7ffb0']) : '#23263a'); }
    R(0, H - gf, W, gf, '#f6f0d8'); R(0, H - gf, W, 10, pick(r, ['#ff3d7f', '#00d0ff', '#ffd400'])); R(cw * 0.3, H - 34, cw * 0.5, 34, '#2a2d3a');
    const words = ['カラオケ', 'ラーメン', '渋谷', 'ドラッグ', 'ゲーム', '居酒屋', 'ホテル', 'カメラ'];
    for (let k = 0; k < Math.max(1, Math.round(w / 5)); k++) {
      const word = pick(r, words), sx = 6 + r() * (W - 26), sh = word.length * 16 + 10, sy = 14 + r() * Math.max(1, H - gf - sh - 30), bgc = pick(r, ['#ff2d6f', '#00c8ff', '#ffd400', '#ff5a1f', '#7dff5a', '#ffffff']);
      R(sx, sy, 18, sh, bgc); g.fillStyle = bgc === '#ffffff' || bgc === '#ffd400' || bgc === '#7dff5a' ? '#c0102a' : '#ffffff'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top';
      for (let i = 0; i < word.length; i++) g.fillText(word[i], sx + 9, sy + 5 + i * 16);
    }
  } else if (style === 'italy') {
    base = pick(r, ['#e6b877', '#d98e5f', '#eccf8f', '#d7a06a', '#e3c9a0', '#c98562']); R(0, 0, W, H, base); speck(g, W, H, r, W * H / 25, 0.05);
    R(0, H - 18, W, 18, '#b9a58a'); R(0, 0, W, 5, '#f0e4c8');
    const sh = pick(r, ['#4d6b4a', '#5b4a3a', '#3f5d6b']);
    for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) { const x = i * cw + cw / 2, y = H - gf - (f + 1) * fl + 10; R(x - 5, y, 10, 3, '#3b3a36'); R(x - 7, y + 3, 14, 23, '#3b3a36'); R(x - 13, y + 2, 6, 24, sh); R(x + 7, y + 2, 6, 24, sh); R(x - 9, y + 26, 18, 2, '#f0e4c8'); if (r() < 0.4) { R(x - 8, y + 28, 16, 4, '#8a4b32'); for (let k = 0; k < 5; k++) R(x - 8 + k * 3, y + 25 + (k % 2), 2, 3, pick(r, ['#e0405a', '#ff7aa0', '#3f8a3a'])); } }
    const dx = (Math.floor(cols / 2) + 0.5) * cw; R(dx - 9, H - 36, 18, 36, '#5a3a25'); R(dx - 6, H - 41, 12, 5, '#5a3a25'); R(dx + 4, H - 18, 2, 2, '#e0c060');
  } else if (style === 'nyc') {
    base = pick(r, ['#8a3f2e', '#7a4a3a', '#9a5540', '#5d3a33', '#a0674a']); R(0, 0, W, H, base);
    for (let y = 0; y < H; y += 4) { R(0, y, W, 1, 'rgba(0,0,0,.2)'); for (let x = (y / 4 % 2) * 4; x < W; x += 8) R(x, y, 1, 4, 'rgba(0,0,0,.14)'); }
    R(0, 0, W, 8, '#3a2a25'); R(0, 8, W, 2, '#cdbfae');
    for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) { const x = i * cw + cw / 2, y = H - gf - (f + 1) * fl + 9; R(x - 8, y - 2, 16, 3, '#cdbfae'); R(x - 7, y + 1, 14, 26, r() < 0.3 ? '#f3d98b' : '#2a3440'); R(x - 7, y + 13, 14, 1, '#1a1f26'); R(x - 9, y + 27, 18, 2, '#cdbfae'); }
    const ec = Math.floor(cols / 2); g.strokeStyle = '#15171a'; g.lineWidth = 2;
    for (let f = 0; f < floors; f++) { const y = H - gf - f * fl - 14, x0 = ec * cw - 2, x1 = (ec + 1) * cw + 2; R(x0, y, x1 - x0, 3, '#15171a'); for (let k = x0; k < x1; k += 4) R(k, y - 9, 1, 9, '#15171a'); R(x0, y - 10, x1 - x0, 1, '#15171a'); g.beginPath(); g.moveTo(x0 + 4, y); g.lineTo(x1 - 4, y + fl); g.stroke(); }
    R(0, H - gf, W, gf, '#22252b'); const aw = pick(r, ['#b02a2a', '#1f6b4a', '#1d4f8a', '#d9a520']);
    for (let i = 0; i < cols; i++) { R(i * cw + 4, H - 38, cw - 8, 28, '#5d7d8c'); R(i * cw + 2, H - gf + 2, cw - 4, 9, i % 2 ? aw : '#f1ece0'); }
  } else if (style === 'paris') {
    base = '#e8dcc0'; R(0, 0, W, H, base); for (let y = 0; y < H; y += 8) R(0, y, W, 1, 'rgba(120,100,70,.22)');
    const mh = 38; R(0, 0, W, mh, '#5f6b78'); for (let y = 4; y < mh; y += 5) R(0, y, W, 1, 'rgba(0,0,0,.15)'); R(0, mh, W, 4, '#f4ecd8');
    for (let i = 0; i < cols; i++) { const x = i * cw + cw / 2; R(x - 7, 10, 14, 24, '#f4ecd8'); R(x - 5, 13, 10, 21, '#3a4450'); }
    const fl2 = Math.max(1, Math.floor((H - gf - mh - 6) / fl));
    for (let f = 0; f < fl2; f++) for (let i = 0; i < cols; i++) { const x = i * cw + cw / 2, y = H - gf - (f + 1) * fl + 6; R(x - 8, y - 2, 16, 34, '#f8f2e2'); R(x - 6, y, 12, 30, r() < 0.2 ? '#f0d48a' : '#3a4450'); R(x - 1, y, 1, 30, '#f8f2e2'); R(x - 10, y + 24, 20, 2, '#15171a'); for (let k = -9; k <= 9; k += 3) R(x + k, y + 24, 1, 8, '#15171a'); R(x - 10, y + 32, 20, 2, '#15171a'); }
    R(0, H - gf, W, gf, '#2f3b33'); const aw = pick(r, ['#a8262b', '#1f5a3d', '#22355e']); R(0, H - gf, W, 12, aw); for (let x = 0; x < W; x += 8) R(x, H - gf + 12, 4, 3, aw);
    for (let i = 0; i < cols; i++) R(i * cw + 4, H - 34, cw - 8, 28, '#c9a85a');
    R(W / 2 - 6, H - 34, 12, 34, '#1d2a24');
  } else if (style === 'moscow') {
    base = pick(r, ['#e9c86b', '#e7a9a0', '#a9d3b8', '#9c3a30', '#f0dfae', '#a8402f', '#a9c4e2']); R(0, 0, W, H, base); speck(g, W, H, r, W * H / 40, 0.04);
    R(0, 0, W, 8, '#ffffff'); R(0, 8, W, 3, '#f4f6fa');
    for (let i = 0; i <= cols; i += 2) R(Math.min(W - 5, i * cw), 0, 5, H - gf, '#fbfbf6');
    for (let f = 0; f < floors; f++) { const yb = H - gf - f * fl; R(0, yb - 3, W, 3, '#fbfbf6'); R(0, yb - 5, W, 2, '#ffffff');
      for (let i = 0; i < cols; i++) { const x = i * cw + cw / 2, y = yb - fl + 9; R(x - 8, y - 2, 16, 29, '#fbfbf6'); R(x - 6, y, 12, 25, r() < 0.5 ? '#ffd98a' : '#3a4560'); R(x - 1, y, 1, 25, '#fbfbf6'); R(x - 6, y + 10, 12, 1, '#fbfbf6'); R(x - 9, y + 27, 18, 2, '#ffffff'); } }
    R(0, H - gf, W, gf, '#b9b2a2'); for (let y = H - gf; y < H; y += 9) R(0, y, W, 1, 'rgba(0,0,0,.18)');
    const gc = ['#ff4040', '#ffd84a', '#4ad0ff', '#6aff7a']; for (let x = 3; x < W; x += 6) R(x, H - gf + 3 + ((x / 6 | 0) % 2) * 2, 2, 2, gc[(x / 6 | 0) % 4]);
    R(W / 2 - 8, H - 36, 16, 36, '#5a3325'); R(W / 2 - 6, H - 40, 12, 4, '#5a3325'); R(0, H - 3, W, 3, '#ffffff');
  } else {
    base = '#d9c7a3'; R(0, 0, W, H, base);
    for (let i = 0; i < W * H / 60; i++) R(r() * W, r() * H, 5 + r() * 7, 3 + r() * 4, pick(r, ['#cdb88f', '#e3d3b0', '#c2ab80', '#d4c19a', '#b9a27a']));
    const sh = pick(r, ['#8f86c9', '#6f9fc4', '#8fae8a', '#a58fc9']);
    for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) { const x = i * cw + cw / 2, y = H - gf - (f + 1) * fl + 12; R(x - 6, y, 12, 20, '#3d3a34'); R(x - 12, y - 1, 6, 22, sh); R(x + 6, y - 1, 6, 22, sh); R(x - 8, y + 20, 16, 2, '#a8946c'); }
    R(W / 2 - 8, H - 34, 16, 34, sh); R(W / 2 - 10, H - 37, 20, 3, '#a8946c');
    const ix = r() < 0.5 ? 2 : W - 22; for (let i = 0; i < 160; i++) R(ix + r() * 20, H - r() * H * 0.75, 2 + r() * 3, 2, pick(r, ['#4f7d3a', '#3f6a30', '#6a9a4a']));
    for (let x = 4; x < W; x += 14) if (Math.abs(x - W / 2) > 14) { R(x, H - 7, 8, 7, '#9a5a3a'); R(x - 1, H - 13, 10, 6, '#8f7fd0'); }
  }
  return { canvas: c, base: base };
}
function building(style, cx, cz, w, h, d, r) {
  const f = facade(style, w, h, r), t = new T.CanvasTexture(f.canvas); t.magFilter = T.NearestFilter; t.colorSpace = T.SRGBColorSpace;
  const fm = new T.MeshBasicMaterial({ map: t, color: STY[style].tint }), roofCol = { shibuya: '#1c1d28', italy: '#b5533c', nyc: '#3a3532', paris: '#56616d', moscow: '#eef2f8', provence: '#c46a48' }[style];
  const top = new T.MeshLambertMaterial({ color: roofCol }), mesh = new T.Mesh(new T.BoxGeometry(w, h, d), [fm, fm, top, top, fm, fm]);
  mesh.position.set(cx, h / 2, cz); scene.add(mesh);
  if (style === 'italy' || style === 'provence') { v(cx, h, cz, w + 0.6, 0.35, d + 0.6, roofCol); v(cx, h + 0.35, cz, w - 1, 0.35, d - 1.4, roofCol); v(cx, h + 0.7, cz, w - 2.4, 0.3, d - 3, '#a24a34'); v(cx + w / 4, h + 0.7, cz, 0.6, 1.1, 0.6, '#c9b08a'); }
  if (style === 'moscow') { v(cx, h, cz, w + 0.3, 0.3, d + 0.3, '#f6f8fc'); v(cx - w / 4, h + 0.3, cz, 0.7, 1.2, 0.7, '#8a5a4a'); v(cx - w / 4, h + 1.5, cz, 0.9, 0.2, 0.9, '#f6f8fc'); if (r() < 0.45) { const ox = cx + w / 5; v(ox, h + 0.3, cz, 1.3, 1.6, 1.3, '#fbfbf6'); v(ox, h + 1.9, cz, 1.8, 0.6, 1.8, '#e0b23a'); v(ox, h + 2.5, cz, 1.5, 0.5, 1.5, '#e8bf4a'); v(ox, h + 3.0, cz, 1.0, 0.5, 1.0, '#e0b23a'); v(ox, h + 3.5, cz, 0.4, 0.6, 0.4, '#e8bf4a'); v(ox, h + 4.1, cz, 0.1, 0.8, 0.1, '#ffd84a', true); v(ox, h + 4.5, cz, 0.5, 0.1, 0.1, '#ffd84a', true); } }
  if (style === 'paris') { for (let k = -1; k <= 1; k += 2) { v(cx + k * w / 3, h, cz, 0.8, 1.4, 0.8, '#b0603f'); v(cx + k * w / 3, h + 1.4, cz, 0.3, 0.5, 0.3, '#c9744f'); } }
  if (style === 'nyc' && r() < 0.6) { const tx = cx + (r() - 0.5) * (w - 3), tz = cz; for (let a = -1; a <= 1; a += 2) for (let b = -1; b <= 1; b += 2) v(tx + a * 0.7, h, tz + b * 0.7, 0.15, 1.6, 0.15, '#2a2a2a'); v(tx, h + 1.6, tz, 2, 2, 2, '#7a5a3f'); v(tx, h + 3.6, tz, 1.4, 0.5, 1.4, '#5d4530'); }
  if (style === 'shibuya') { if (r() < 0.7) { v(cx, h, cz, w * 0.6, 2.4, 0.4, pick(r, ['#ff2d6f', '#00c8ff', '#ffd400', '#7dff5a']), true); v(cx, h, cz, 0.3, 3.4, 0.3, '#333'); } v(cx + w / 3, h, cz, 0.15, 4, 0.15, '#444'); v(cx + w / 3, h + 4, cz, 0.3, 0.3, 0.3, '#ff2020', true); }
  return f.base;
}

// ---------- вывески и афиши ----------
function wrap(g, text, x, y, maxW, lh, maxLines) {
  const words = String(text).split(/\s+/); let line = '', n = 0;
  for (let i = 0; i < words.length; i++) { const t = line ? line + ' ' + words[i] : words[i]; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y + n * lh); n++; line = words[i]; if (n >= maxLines) return n; } else line = t; }
  if (line && n < maxLines) { g.fillText(line, x, y + n * lh); n++; } return n;
}
function sign(text, w, h, bg, fg) {
  const c = cnv(Math.round(w * 64), Math.round(h * 64)), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  let fs = c.height * 0.56; g.font = 'bold ' + fs + 'px Arial, sans-serif'; const mw = g.measureText(text).width; if (mw > c.width * 0.92) { fs *= c.width * 0.92 / mw; g.font = 'bold ' + fs + 'px Arial, sans-serif'; }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, c.height / 2 + fs * 0.05);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, fog: false }));
}
function themeOf(site, cssv) {
  if (cssv) return { bg: cssv.bg, text: cssv.text, accent: cssv.accent };
  return { bg: '#ffffff', text: '#1a1a1a', accent: 'hsl(' + (hash(site) % 360) + ',65%,42%)' };
}
function poster(post, site, th) {
  const c = cnv(500, 600), g = c.getContext('2d'); g.fillStyle = th.bg; g.fillRect(0, 0, 500, 600); g.fillStyle = th.accent; g.fillRect(0, 0, 500, 70);
  g.fillStyle = '#fff'; g.font = 'bold 30px Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText(site.label.toUpperCase(), 24, 36);
  g.textAlign = 'right'; g.font = 'bold 20px Arial, sans-serif'; g.fillText(KIND[post.kind] || '', 476, 36); g.textAlign = 'left';
  g.fillStyle = th.text; g.textBaseline = 'top'; g.font = 'bold 34px Arial, sans-serif'; const n = wrap(g, post.author, 24, 100, 452, 40, 2);
  g.font = '28px Arial, sans-serif'; wrap(g, post.text, 24, 120 + n * 40, 452, 38, 9);
  g.fillStyle = th.accent; g.fillRect(24, 548, 452, 4); g.font = '20px Arial, sans-serif'; g.fillStyle = th.text; g.fillText('подойди ближе — пост оживёт', 24, 562);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.Mesh(new T.PlaneGeometry(5, 6), new T.MeshBasicMaterial({ map: t, fog: false }));
}

// ---------- ФУНКЦИЯ Б: содержимое -> живая стена ----------
function embedOf(siteName, post) {
  if (post.img) return { img: post.img };
  if (siteName === 'x.com' && post.id) return { src: 'https://platform.twitter.com/embed/Tweet.html?id=' + post.id + '&theme=light' };
  if (siteName === 'instagram.com' && post.path) return { src: 'https://www.instagram.com' + post.path + 'embed/' };
  if (siteName === 'facebook.com' && post.path) { const u = encodeURIComponent('https://www.facebook.com' + post.path); return { src: 'https://www.facebook.com/plugins/' + (/\/(reel|videos)\//.test(post.path) ? 'video' : 'post') + '.php?href=' + u + '&show_text=true&width=480' }; }
  if (siteName === 'pinterest.com' && post.id) return { src: 'https://assets.pinterest.com/ext/embed.html?id=' + post.id };
  if (post.embed) return { src: post.embed };
  return {};
}
function originalOf(siteName, post) {
  if (post.url) return post.url;
  if (siteName === 'x.com') return 'https://x.com' + post.path;
  if (siteName === 'pinterest.com') return 'https://www.pinterest.com/pin/' + post.id + '/';
  if (post.path) return 'https://www.' + siteName + post.path;
  return 'https://www.' + siteName + '/';
}
function authorUrl(siteName, post) {
  if (post.handle && siteName === 'x.com') return 'https://x.com/' + post.handle;
  if (post.handle && siteName === 'instagram.com') return 'https://www.instagram.com/' + post.handle + '/';
  if (siteName === 'facebook.com' && post.path) return 'https://www.facebook.com/' + post.path.split('/')[1];
  return '';
}
function wallDom(post, site, th) {
  const el = document.createElement('div'); el.className = 'wall'; el.style.background = th.bg; el.style.color = th.text;
  const head = document.createElement('div'); head.className = 'head';
  const pill = document.createElement('span'); pill.className = 'pill'; pill.style.background = th.accent; pill.textContent = site.label + ' · ' + (KIND[post.kind] || '');
  const au = document.createElement('div'); au.className = 'au'; au.textContent = post.author;
  head.appendChild(pill); head.appendChild(au);
  const body = document.createElement('div'); body.className = 'body'; const e = embedOf(site.site, post);
  if (e.img) { const im = document.createElement('img'); im.src = e.img; im.alt = post.text; body.appendChild(im); const tx = document.createElement('div'); tx.className = 'tx'; tx.textContent = post.text; head.appendChild(tx); }
  else if (e.src) { const tx = document.createElement('div'); tx.className = 'tx'; tx.textContent = post.text; head.appendChild(tx); const fr = document.createElement('iframe'); fr.setAttribute('data-src', e.src); fr.setAttribute('allow', 'autoplay; encrypted-media; fullscreen'); fr.setAttribute('loading', 'lazy'); body.appendChild(fr); }
  else { const big = document.createElement('div'); big.className = 'big'; big.textContent = post.text + ' — Живой пост встроить нельзя: у него нет открытой ссылки. Оригинал откроется по клавише E.'; body.appendChild(big); }
  el.appendChild(head); el.appendChild(body); return el;
}

// ---------- тема поста: простые правила по словам, без нейросети ----------
const TOPICS = [
  { re: /christmas|xmas|new year|рождеств|новый год|новым годом|snow|снег|winter|зима|зимн/i, xmas: true, name: 'зима и праздник' },
  { re: /paris|france|french|париж|франци/i, style: 'paris', name: 'Франция' },
  { re: /moscow|russia|slavic|москв|росси/i, style: 'moscow', name: 'Россия' },
  { re: /tokyo|japan|shibuya|токио|япони/i, style: 'shibuya', name: 'Япония' },
  { re: /new york|nyc|manhattan|america|trump|нью-йорк|сша|трамп/i, style: 'nyc', name: 'США' },
  { re: /italy|italia|rome|итали|рим\b/i, style: 'italy', name: 'Италия' },
  { re: /provence|lavender|прованс|лаванд/i, style: 'provence', name: 'Прованс' }
];
function topicOf(text) { const t = { names: [] }; TOPICS.forEach(function (q) { if (q.re.test(text)) { if (q.style && !t.style) t.style = q.style; if (q.xmas) t.xmas = true; t.names.push(q.name); } }); return t; }

// ---------- человечки ----------
const matCache = {};
function lam(col) { return matCache[col] || (matCache[col] = new T.MeshLambertMaterial({ color: col })); }
function bx(w, h, d, col, x, y, z) { const m = new T.Mesh(cube, lam(col)); m.scale.set(w, h, d); m.position.set(x, y, z); return m; }
const people = [];
function person(x, z, rot, r, walk) {
  const g = new T.Group(), skin = pick(r, ['#f1c9a5', '#d9a07a', '#8d5a3b', '#f6d7b8']), shirt = pick(r, ['#e04a4a', '#3d7be0', '#f0c53a', '#49b36b', '#b05ad0', '#f08a3a', '#e8e8ee', '#22262e']), pants = pick(r, ['#2a3350', '#3a3a3a', '#6b4a35', '#7a8aa0']);
  const l1 = bx(0.2, 0.75, 0.25, pants, -0.13, 0.375, 0), l2 = bx(0.2, 0.75, 0.25, pants, 0.13, 0.375, 0);
  g.add(l1, l2, bx(0.5, 0.7, 0.3, shirt, 0, 1.1, 0), bx(0.15, 0.65, 0.2, shirt, -0.33, 1.12, 0), bx(0.15, 0.65, 0.2, shirt, 0.33, 1.12, 0), bx(0.4, 0.4, 0.4, skin, 0, 1.65, 0), bx(0.44, 0.14, 0.44, pick(r, ['#2a1c14', '#5a3a22', '#d9b25a', '#111', '#8a8a8a']), 0, 1.9, 0));
  g.position.set(x, 0, z); g.rotation.y = rot; g.userData = { l1: l1, l2: l2, walk: walk || null, ph: r() * 6 }; scene.add(g); people.push(g); return g;
}

// ---------- реквизит ----------
function tree(x, z, type) {
  if (type === 'cypress') { v(x, 0, z, 0.3, 0.8, 0.3, '#5a4030'); for (let i = 0; i < 6; i++) v(x, 0.8 + i * 0.9, z, 1.1 - i * 0.15, 0.9, 1.1 - i * 0.15, i % 2 ? '#2f5a35' : '#27502f'); return; }
  if (type === 'fir') { v(x, 0, z, 0.35, 0.9, 0.35, '#4a3526'); for (let i = 0; i < 4; i++) { const s = 2.2 - i * 0.5; v(x, 0.9 + i * 0.85, z, s, 0.6, s, '#2f6a45'); v(x, 1.5 + i * 0.85, z, s * 0.85, 0.18, s * 0.85, '#f4f7fb'); } v(x, 4.3, z, 0.25, 0.25, 0.25, '#ffd84a', true); return; }
  const leaf = { sakura: ['#ffb7d5', '#ff9ac4'], plane: ['#9ab85a', '#b7c95f'], olive: ['#8fa888', '#a3b89a'], round: ['#4f9a4a', '#5fae55'] }[type] || ['#4f9a4a', '#5fae55'], th = type === 'plane' ? 3.2 : 2.2;
  v(x, 0, z, 0.4, th, 0.4, type === 'plane' ? '#b8ad98' : '#6a4a32'); v(x, th, z, 2.2, 1.5, 2.2, leaf[0]); v(x + 0.3, th + 1.5, z - 0.2, 1.4, 0.9, 1.4, leaf[1]); v(x - 0.7, th + 0.4, z + 0.6, 1.1, 0.9, 1.1, leaf[1]);
}
function lamp(x, z, style) {
  const pole = style === 'paris' || style === 'moscow' ? '#1f2a26' : style === 'shibuya' ? '#8a8f99' : '#2a2a2a', glow = STY[style].night ? '#ffe9a8' : '#fff6d8';
  v(x, 0, z, 0.18, 4, 0.18, pole); v(x, 4, z, 0.5, 0.12, 0.5, pole); v(x, 3.55, z, 0.36, 0.45, 0.36, glow, true); if (style === 'moscow') v(x, 4.12, z, 0.56, 0.1, 0.56, '#f6f8fc');
}
function bench(x, z, col) { v(x, 0.4, z, 1.6, 0.12, 0.5, col); v(x - 0.7, 0, z, 0.12, 0.4, 0.45, '#333'); v(x + 0.7, 0, z, 0.12, 0.4, 0.45, '#333'); }
function table(x, z, top, chair) { v(x, 0, z, 0.12, 0.75, 0.12, '#333'); v(x, 0.75, z, 0.9, 0.08, 0.9, top); for (let k = -1; k <= 1; k += 2) { v(x + k * 0.85, 0, z, 0.4, 0.45, 0.4, chair); v(x + k * 1.02, 0.45, z, 0.08, 0.5, 0.4, chair); } }
function car(x, z, body, roof, opt) {
  v(x, 0.3, z, 3.6, 0.7, 1.6, body); v(x - 0.2, 1.0, z, 2.0, 0.6, 1.45, roof || '#cfe2ea');
  for (let a = -1; a <= 1; a += 2) for (let b = -1; b <= 1; b += 2) v(x + a * 1.15, 0, z + b * 0.72, 0.7, 0.6, 0.25, '#151515');
  v(x + 1.8, 0.55, z - 0.5, 0.06, 0.2, 0.3, '#fff6c8', true); v(x + 1.8, 0.55, z + 0.5, 0.06, 0.2, 0.3, '#fff6c8', true); v(x - 1.8, 0.55, z - 0.5, 0.06, 0.2, 0.3, '#ff3030', true); v(x - 1.8, 0.55, z + 0.5, 0.06, 0.2, 0.3, '#ff3030', true);
  if (opt === 'taxi') v(x - 0.2, 1.6, z, 0.6, 0.2, 0.3, '#fff', true); if (opt === 'snow') v(x - 0.2, 1.6, z, 2.0, 0.18, 1.45, '#f6f8fc');
}
function scooter(x, z, col) { v(x, 0.25, z, 1.3, 0.35, 0.4, col); v(x + 0.5, 0.6, z, 0.15, 0.6, 0.4, col); v(x - 0.3, 0.6, z, 0.6, 0.15, 0.4, '#3a2a20'); v(x + 0.55, 0, z, 0.4, 0.4, 0.15, '#151515'); v(x - 0.5, 0, z, 0.4, 0.4, 0.15, '#151515'); }
function decorate(style, x0, len, r) {
  for (let x = x0 + 5; x < x0 + len - 2; x += 6) for (let s = -1; s <= 1; s += 2) {
    const z = s * 4.5, k = Math.round((x - x0) / 6) + (s > 0 ? 1 : 0);
    if (style === 'shibuya') { if (k % 3 === 0) lamp(x, z, style); else if (k % 3 === 1) { v(x, 0, z + s * 1.8, 0.9, 1.9, 0.6, pick(r, ['#e02a3a', '#2a6ae0', '#f4f4f4'])); v(x, 0.9, z + s * 1.48, 0.7, 0.8, 0.05, '#bfefff', true); } else tree(x, z, 'sakura'); }
    if (style === 'italy') { if (k % 3 === 0) tree(x, z, 'cypress'); else if (k % 3 === 1) { v(x, 0, z, 0.7, 0.6, 0.7, '#b5653f'); v(x, 0.6, z, 0.9, 0.5, 0.9, '#3f8a3a'); v(x, 1.1, z, 0.5, 0.3, 0.5, '#e0405a'); } else lamp(x, z, style); }
    if (style === 'nyc') { if (k % 3 === 0) lamp(x, z, style); else if (k % 3 === 1) { v(x, 0, z, 0.3, 0.7, 0.3, '#c8202a'); v(x, 0.7, z, 0.4, 0.15, 0.4, '#c8202a'); } else { tree(x, z, 'round'); v(x, 0, z, 1.2, 0.25, 1.2, '#3a3a3a'); } }
    if (style === 'paris') { if (k % 3 === 0) tree(x, z, 'plane'); else if (k % 3 === 1) lamp(x, z, style); else { v(x, 0, z, 1, 2.6, 1, '#1f4a3a'); v(x, 2.6, z, 1.25, 0.25, 1.25, '#163a2c'); v(x, 2.85, z, 0.6, 0.4, 0.6, '#1f4a3a'); v(x, 1.0, z - s * 0.52, 0.7, 1.1, 0.05, pick(r, ['#e04a4a', '#f0c53a', '#3d7be0'])); } }
    if (style === 'moscow') { if (k % 3 === 0) tree(x, z, 'fir'); else if (k % 3 === 1) lamp(x, z, style); else v(x, 0, z + s * 1.6, 1.6, 0.5 + r() * 0.4, 1.2, '#f2f5fa'); }
    if (style === 'provence') { if (k % 3 === 0) tree(x, z, 'olive'); else if (k % 3 === 1) { for (let i = -1; i <= 1; i++) { v(x + i * 0.8, 0, z, 0.6, 0.35, 0.6, '#5f7d3a'); v(x + i * 0.8, 0.35, z, 0.5, 0.45, 0.5, '#8f7fd0'); } } else bench(x, z, '#6f9fc4'); }
  }
  for (let x = x0 + 9; x < x0 + len - 6; x += 17) {
    const z = (Math.round(x) % 2 ? 1 : -1) * 2.9;
    if (style === 'shibuya') car(x, z, pick(r, ['#f4f4f4', '#d0d4dc', '#2a2a2a']), '#9fd0e0');
    if (style === 'nyc') car(x, z, '#f2c200', '#2a2a2a', 'taxi');
    if (style === 'paris') car(x, z, pick(r, ['#6a8aa8', '#a83a3a', '#e8e0c8']), '#cfe2ea');
    if (style === 'moscow') car(x, z, pick(r, ['#3a4a6a', '#8a8f99', '#7a2a2a']), '#cfe2ea', 'snow');
    if (style === 'italy') scooter(x, z, pick(r, ['#7fd0c0', '#e04a4a', '#f0e6c8']));
    if (style === 'provence') scooter(x, z, '#8f86c9');
  }
  if (style === 'shibuya') for (let k = 0; k < 2; k++) { const cx = x0 + 10 + k * 18; for (let i = -3; i <= 3; i++) v(cx + i * 1.1, 0.02, 0, 0.6, 0.03, 7.6, '#e8e8e8'); }
  if (style === 'nyc') for (let x = x0 + 2; x < x0 + len; x += 5) v(x, 0.02, 0, 2.2, 0.03, 0.18, '#f2c200');
  if (style === 'paris' || style === 'shibuya') for (let x = x0 + 2; x < x0 + len; x += 5) if (style === 'paris') v(x, 0.02, 0, 2, 0.03, 0.14, '#e8e8e8');
}
function gate(style, x, label) {
  const sg = function (y, bg, fg, w) { const m = sign(label, w || 9, 1.3, bg, fg); m.position.set(x - 1.05, y, 0); m.rotation.y = -Math.PI / 2; scene.add(m); };
  if (style === 'shibuya') { for (let s = -1; s <= 1; s += 2) { v(x, 0, s * 6.4, 0.5, 9.5, 0.5, '#8a8f99'); v(x, 6.2, s * 6.4, 0.7, 2.6, 1.6, s > 0 ? '#ff2d6f' : '#00c8ff', true); } v(x, 8, 0, 0.5, 1.7, 13.3, '#20222e'); v(x - 0.3, 7.9, 0, 0.1, 0.12, 13.3, '#ff2d6f', true); v(x - 0.3, 9.7, 0, 0.1, 0.12, 13.3, '#00c8ff', true); sg(8.85, '#101018', '#ffffff'); }
  if (style === 'italy') { for (let s = -1; s <= 1; s += 2) { v(x, 0, s * 5.6, 2, 7, 2.2, '#d8c3a0'); v(x, 7, s * 5.6, 2.3, 0.4, 2.5, '#efe2c4'); v(x, 1, s * 5.6, 2.2, 0.3, 2.4, '#c4ad88'); } v(x, 7.4, 0, 2, 2.6, 13.4, '#d8c3a0'); v(x, 10, 0, 2.4, 0.4, 13.8, '#efe2c4'); v(x, 6.6, 0, 1.8, 0.8, 5, '#d8c3a0'); sg(8.7, '#d8c3a0', '#6a3a22'); }
  if (style === 'nyc') { for (let s = -1; s <= 1; s += 2) { v(x, 0, s * 5.8, 2.4, 13, 2.4, '#7b6f66'); v(x, 13, s * 5.8, 2.8, 0.6, 2.8, '#8c8077'); v(x, 9, s * 5.8, 2.6, 0.3, 2.6, '#8c8077'); } v(x, 9.3, 0, 2.2, 1.4, 9.2, '#7b6f66'); v(x, 6.6, 0, 0.25, 0.25, 9.2, '#2a2a2a'); for (let k = -1; k <= 1; k += 2) { v(x - 0.2, 5.5, k * 2, 0.4, 1.1, 0.4, '#f2c200'); v(x - 0.42, 6.2, k * 2, 0.05, 0.25, 0.25, '#ff3030', true); v(x - 0.42, 5.6, k * 2, 0.05, 0.25, 0.25, '#30ff60', true); } sg(10, '#1d6a3a', '#ffffff', 8); }
  if (style === 'paris') { const N = 12, cxm = x + 2; for (let k = 0; k < N; k++) { const t = k / N, o = 0.5 + 5.4 * Math.pow(1 - t, 1.7), sz = 1.5 - t * 1.0; for (let a = -1; a <= 1; a += 2) for (let b = -1; b <= 1; b += 2) v(cxm + a * o, k * 2.2, b * o, sz, 2.25, sz, '#5b4a3a'); } v(cxm, 6.4, 0, 9.4, 0.5, 9.4, '#4a3c2f'); v(cxm, 13, 0, 5.4, 0.5, 5.4, '#4a3c2f'); v(cxm, 26.4, 0, 1.4, 5, 1.4, '#5b4a3a'); v(cxm, 31.4, 0, 0.5, 4, 0.5, '#5b4a3a'); v(cxm, 35.4, 0, 0.3, 0.3, 0.3, '#ffd84a', true); const m = sign(label, 8, 1.2, '#22355e', '#f4ecd8'); m.position.set(cxm - 4.75, 7.6, 0); m.rotation.y = -Math.PI / 2; scene.add(m); }
  if (style === 'moscow') { for (let s = -1; s <= 1; s += 2) { v(x, 0, s * 5.7, 3, 8, 2.6, '#9c2f2a'); v(x, 8, s * 5.7, 3.2, 0.3, 2.8, '#f6f8fc'); } v(x, 6.4, 0, 3, 3.4, 8.8, '#9c2f2a'); v(x, 9.8, 0, 3.3, 0.4, 14.2, '#f4f1ea'); v(x, 10.2, 0, 3.3, 0.25, 14.2, '#f6f8fc'); for (let z = -6.5; z <= 6.5; z += 1.3) v(x, 10.4, z, 3.2, 0.8, 0.6, '#9c2f2a'); v(x, 10.2, 0, 3.6, 7, 3.6, '#9c2f2a'); v(x, 13.2, 0, 3.8, 0.35, 3.8, '#f4f1ea'); v(x - 1.85, 14.2, 0, 0.1, 2, 2, '#f4d35a', true); v(x, 17.2, 0, 4, 0.4, 4, '#f6f8fc'); for (let i = 0; i < 6; i++) v(x, 17.6 + i * 1.1, 0, 3 - i * 0.5, 1.1, 3 - i * 0.5, '#2f6a55'); v(x, 24.2, 0, 0.2, 1.2, 0.2, '#d9b25a'); v(x, 25.4, 0, 0.2, 0.9, 0.9, '#ff2a2a', true); v(x, 25.75, 0, 0.2, 0.25, 1.5, '#ff2a2a', true); sg(8.9, '#f4f1ea', '#9c2f2a', 7.5); }
  if (style === 'provence') { for (let s = -1; s <= 1; s += 2) { v(x, 0, s * 5.4, 1.6, 5, 1.8, '#d9c7a3'); v(x, 0, s * 6.8, 1.2, 0.5, 1, '#5f7d3a'); v(x, 0.5, s * 6.8, 1, 0.6, 0.8, '#8f7fd0'); } v(x, 5, 0, 1.6, 1.8, 12.6, '#d9c7a3'); v(x, 6.8, 0, 2, 0.3, 13, '#c46a48'); v(x, 4.4, 0, 1.5, 0.6, 5, '#cdb88f'); sg(5.9, '#d9c7a3', '#5a4a8a', 9); }
}

// ---------- сборка улицы ----------
const SLOT = 18, districts = [], venues = [], doors = [];
function addVenue(d, k, post) {
  const s = k % 2 === 0 ? 1 : -1, j = Math.floor(k / 2), cx = d.x0 + 15 + j * SLOT, r = rng(hash(d.site.site + '#' + k)), tp = post ? topicOf(post.author + ' ' + post.text) : { names: [] }, st = tp.style || d.style, th = themeOf(post && post.host ? post.host : d.site.site, d.site.css);
  const h = Math.max(9.5, STY[st].h[0] + r() * (STY[st].h[1] - STY[st].h[0]));
  building(st, cx, s * 16, 12, h, 6, r);
  groundPlane(STY[d.style].walk, 12, 6, cx, s * 10, 0.02);
  const ven = { d: d, s: s, cx: cx, post: post, st: st, tp: tp, wz: s * 12.9, obj: null, kind: post ? post.kind : 'page' };
  for (let a = -1; a <= 1; a += 2) { v(cx + a * 2.62, 0.6, s * 12.92, 0.14, 6.3, 0.14, '#15161c'); } v(cx, 6.8, s * 12.92, 5.4, 0.14, 0.14, '#15161c'); v(cx, 0.55, s * 12.92, 5.4, 0.14, 0.14, '#15161c');
  if (!post) { const m = sign('СВОБОДНО — ВСТАВЬ ССЫЛКУ', 5, 0.8, '#fbfaf6', '#8c8674'); m.position.set(cx, 3.7, s * 12.95); m.rotation.y = s > 0 ? Math.PI : 0; scene.add(m); ven.free = m; venues.push(ven); return ven; }
  fillVenue(ven, post, th, r); venues.push(ven); return ven;
}
function fillVenue(ven, post, th, r) {
  const d = ven.d, s = ven.s, cx = ven.cx, rotY = s > 0 ? Math.PI : 0, site = post.host ? { site: post.host, label: post.host } : d.site;
  ven.post = post; ven.kind = post.kind; ven.site = site; if (ven.free) { scene.remove(ven.free); ven.free = null; }
  const p = poster(post, site, th); p.position.set(cx, 3.7, s * 12.95); p.rotation.y = rotY; scene.add(p);
  const o = new T.CSS3DObject(wallDom(post, site, th)); o.position.set(cx, 3.7, s * 12.9); o.rotation.y = rotY; o.scale.set(0.01, 0.01, 0.01); o.visible = false; scene.add(o); ven.obj = o;
  const sg = sign((KIND[post.kind] || '') + ' · ' + post.author, 7, 0.9, th.accent, '#ffffff'); sg.position.set(cx, 7.6, s * 12.95); sg.rotation.y = rotY; scene.add(sg);
  for (let i = -3; i <= 3; i++) v(cx + i * 1.1, 8.15, s * 12.9, 0.2, 0.2, 0.2, i % 2 ? '#ffd84a' : '#ffffff', true);
  // двери: оригинал и автор
  const dd = [{ label: 'ОРИГИНАЛ', url: originalOf(site.site, post), dx: -4.4 }]; const au = authorUrl(site.site, post); if (au) dd.push({ label: 'АВТОР', url: au, dx: 4.4 });
  dd.forEach(function (q) { const x = cx + q.dx * (s > 0 ? -1 : 1); v(x, 0, s * 12.9, 1.5, 2.7, 0.15, '#2a1c14'); v(x, 0, s * 12.82, 1.2, 2.5, 0.1, th.accent); v(x + 0.4, 1.2, s * 12.75, 0.12, 0.12, 0.08, '#ffd84a', true); const m = sign(q.label, 1.5, 0.4, '#15161c', '#ffffff'); m.position.set(x, 3.0, s * 12.8); m.rotation.y = rotY; scene.add(m); doors.push({ x: x, z: s * 12.2, url: q.url, label: q.label + ': ' + q.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 44) }); });
  // обстановка по типу содержимого
  if (post.kind === 'video') { for (let row = 0; row < 2; row++) for (let i = -2; i <= 2; i++) { if (i === 0) continue; const x = cx + i * 1.1, z = s * (9.6 - row * 1.3); v(x, 0, z, 0.8, 0.5, 0.8, '#9c2330'); v(x, 0.5, z - s * 0.35, 0.8, 0.6, 0.12, '#7d1a26'); } }
  else if (post.kind === 'image') { for (let a = -1; a <= 1; a += 2) { v(cx + a * 4.6, 0, s * 9.5, 0.8, 1.1, 0.8, '#f4f1ea'); v(cx + a * 4.6, 1.1, s * 9.5, 0.5, 0.7, 0.5, pick(r, ['#e04a4a', '#3d7be0', '#f0c53a', '#49b36b'])); v(cx + a * 3.2, 6.9, s * 12.6, 0.3, 0.2, 0.3, '#fff6d8', true); } }
  else { table(cx - 3.6, s * 9.4, '#f4f1ea', th.accent); table(cx + 3.6, s * 8.6, '#f4f1ea', th.accent); }
  if (ven.tp && ven.tp.xmas) { const fxx = cx + (s > 0 ? -5 : 5); tree(fxx, s * 7.8, 'fir'); v(fxx + 1.2, 0, s * 7.6, 1.4, 0.5, 1.2, '#f2f5fa'); for (let i = -5; i <= 5; i++) v(cx + i * 1.05, 8.5 - Math.abs(i % 2) * 0.2, s * 12.85, 0.18, 0.18, 0.18, ['#ff4040', '#ffd84a', '#4ad0ff', '#6aff7a'][(i + 5) % 4], true); }
  // автомат-пересказчик
  v(cx + (s > 0 ? 5.1 : -5.1), 0, s * 8, 0.8, 1.9, 0.7, '#3a3f55'); v(cx + (s > 0 ? 5.1 : -5.1), 1.1, s * 8 - s * 0.36, 0.55, 0.55, 0.04, '#7dffd0', true); v(cx + (s > 0 ? 5.1 : -5.1), 1.9, s * 8, 0.3, 0.3, 0.3, '#ff6b4a', true);
  const n = 2 + (r() * 2 | 0); for (let i = 0; i < n; i++) person(cx + (r() < 0.5 ? -1 : 1) * (3.2 + r() * 1.8), s * (8 + r() * 3), (s > 0 ? 0 : Math.PI) + (r() - 0.5) * 0.8, r);
}
function build() {
  const all = []; let x = 0;
  const FIRST = ['moscow', 'shibuya', 'paris', 'nyc', 'italy', 'provence'];
  if (USER.demo) window.FEED.map(function (f, i) { return { f: f, i: i, k: FIRST.indexOf(dimension(f.site, f.css).style) }; }).sort(function (p, q) { return p.k - q.k || p.i - q.i; }).forEach(function (q) { all.push({ site: q.f, posts: q.f.posts }); });
  const groups = {}, orderG = [];
  USER.links.forEach(function (l) { const p = postFromUrl(l); if (!p) return; if (!groups[p.host]) { groups[p.host] = []; orderG.push(p.host); } groups[p.host].push(p); });
  orderG.forEach(function (h) { all.push({ site: { site: h, label: h, css: knownCss(h) }, posts: groups[h], user: true }); });
  if (!orderG.length) all.push({ site: { site: 'examples', label: 'Примеры ссылок', css: null }, posts: window.PASTED_DEFAULT.map(postFromUrl), free: 2, forced: 'provence' });
  all.forEach(buildDistrict);
  const base = new T.Mesh(new T.PlaneGeometry(6000, 500), new T.MeshLambertMaterial({ color: 0x2c2f36 })); base.rotation.x = -Math.PI / 2; base.position.set(2900, -0.06, 0); scene.add(base);
  const er = rng(7), s0 = districts[0].style;
  for (let s = -1; s <= 1; s += 2) building(s0, -9, s * 10, 12, 16, 6, er);
  building(s0, -18, 0, 6, 20, 26, er);
  endCap = new T.Group(); scene.add(endCap);
  [[6, 10, 12, 12, 6], [6, -10, 12, 12, 6], [15, 0, 6, 14, 26]].forEach(function (q) { const f = facade('nyc', q[2], q[3], er), t = new T.CanvasTexture(f.canvas); t.magFilter = T.NearestFilter; t.colorSpace = T.SRGBColorSpace; const fm = new T.MeshBasicMaterial({ map: t }), top = new T.MeshLambertMaterial({ color: '#3a3532' }), m = new T.Mesh(new T.BoxGeometry(q[2], q[3], q[4]), [fm, fm, top, top, fm, fm]); m.position.set(q[0], q[3] / 2, q[1]); endCap.add(m); });
  endSign = sign('УЛИЦА СТРОИТСЯ ДАЛЬШЕ · ДОБАВЬ ССЫЛКИ', 7.6, 1.2, '#f2c200', '#15161c'); endSign.rotation.y = -Math.PI / 2; scene.add(endSign); placeEnd();
}
function placeEnd() { endSign.position.set(TOTAL + 5.9, 3, 0); endCap.position.x = TOTAL - 3; }
function buildDistrict(d) {
    const i = districts.length, x = TOTAL;
    const dim = d.forced ? { style: d.forced, why: 'здесь появятся твои ссылки: нажми «Моя улица»' } : dimension(d.site.site, d.site.css);
    d.style = dim.style; d.why = dim.why; d.idx = i; d.x0 = x; d.free = d.free || 0; d.nSlots = Math.ceil((d.posts.length + d.free) / 2); d.len = 12 + d.nSlots * SLOT; TOTAL += d.len; districts.push(d);
    const S = STY[d.style], r = rng(hash(d.site.site));
    groundPlane(S.road, d.len, 8, d.x0 + d.len / 2, 0, 0); groundPlane(S.walk, d.len, 3, d.x0 + d.len / 2, 5.5, 0.01); groundPlane(S.walk, d.len, 3, d.x0 + d.len / 2, -5.5, 0.01);
    for (let s = -1; s <= 1; s += 2) v(d.x0 + d.len / 2, 0, s * 4.05, d.len, 0.12, 0.14, d.style === 'moscow' ? '#f6f8fc' : '#8a8a8a');
    gate(d.style, d.x0 + 1.5, d.site.label + ' · ' + S.name);
    for (let s = -1; s <= 1; s += 2) {
      building(d.style, d.x0, s * 10, 6, S.h[0] + r() * (S.h[1] - S.h[0]), 6, r);
      building(d.style, d.x0 + 6, s * 10, 6, S.h[0] + r() * (S.h[1] - S.h[0]), 6, r);
      for (let j = 0; j < d.nSlots; j++) { const cx = d.x0 + 15 + j * SLOT, k = j * 2 + (s > 0 ? 0 : 1); building(d.style, cx + 9, s * 10, 6, S.h[0] + r() * (S.h[1] - S.h[0]), 6, r); if (k >= d.posts.length + d.free) building(d.style, cx, s * 10, 12, S.h[0] + r() * (S.h[1] - S.h[0]), 6, r); }
    }
    const total = d.posts.length + d.free; d.venues = [];
    for (let k = 0; k < total; k++) d.venues.push(addVenue(d, k, d.posts[k] || null));
    decorate(d.style, d.x0, d.len, r);
    for (let i2 = 0; i2 < 3; i2++) { const s = r() < 0.5 ? 1 : -1; person(d.x0 + 4 + r() * (d.len - 8), s * (5 + r() * 1.4), 0, r, { x0: d.x0 + 3, x1: d.x0 + d.len - 3, dir: r() < 0.5 ? 1 : -1, sp: 0.9 + r() * 0.7 }); }
}
let TOTAL = 0, endSign = null, endCap = null;
const USER = loadUser();
build();
flushVox();

// ---------- свои ссылки: хранятся в браузере или приходят в адресе страницы ----------
function hostKey(u) { let h = u.hostname.replace(/^(www|m|mobile)\./, ''); if (h === 'twitter.com') h = 'x.com'; if (h === 'youtu.be') h = 'youtube.com'; if (h === 'fb.com' || h === 'fb.watch') h = 'facebook.com'; return h; }
function knownCss(h) { const f = window.FEED.filter(function (q) { return q.site === h; })[0]; return f ? f.css : null; }
function b64e(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function b64d(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); }
function cleanLinks(arr) { const seen = {}, out = []; (arr || []).forEach(function (l) { l = String(l).trim(); if (!l) return; if (!/^https?:\/\//i.test(l)) l = 'https://' + l; try { new URL(l); } catch (e) { return; } if (seen[l] || out.length >= 60) return; seen[l] = 1; out.push(l); }); return out; }
function loadUser() {
  const u = { links: [], demo: true, shared: false };
  try { if (location.hash.indexOf('#s=') === 0) { const o = JSON.parse(b64d(location.hash.slice(3))); u.links = cleanLinks(o.l); u.demo = !!o.d; u.shared = true; return u; } } catch (e) {}
  try { u.links = cleanLinks(JSON.parse(localStorage.getItem('feedstreet.links') || '[]')); u.demo = localStorage.getItem('feedstreet.demo') !== '0'; } catch (e) {}
  return u;
}
function saveUser(links, demo, gotoHost) {
  try { localStorage.setItem('feedstreet.links', JSON.stringify(cleanLinks(links))); localStorage.setItem('feedstreet.demo', demo ? '1' : '0'); if (gotoHost) sessionStorage.setItem('feedstreet.goto', gotoHost); } catch (e) {}
  history.replaceState(null, '', location.pathname); location.reload();
}
function postFromUrl(url) {
  let u; try { u = new URL(url); } catch (e) { return null; } if (!/^https?:$/.test(u.protocol)) return null;
  const host = hostKey(u), p = { url: u.href, host: host, author: host, text: decodeURIComponent(u.pathname).replace(/[\/_-]+/g, ' ').trim() || 'Главная страница', kind: 'page', embed: u.href };
  let m;
  if (/(^|\.)(x|twitter)\.com$/.test(host) && (m = u.pathname.match(/status\/(\d+)/))) { p.embed = 'https://platform.twitter.com/embed/Tweet.html?id=' + m[1] + '&theme=light'; p.kind = 'text'; }
  else if (/youtube\.com$/.test(host) && u.searchParams.get('v')) { p.embed = 'https://www.youtube.com/embed/' + u.searchParams.get('v'); p.kind = 'video'; }
  else if (host === 'youtu.be') { p.embed = 'https://www.youtube.com/embed' + u.pathname; p.kind = 'video'; }
  else if (/instagram\.com$/.test(host) && (m = u.pathname.match(/^\/(p|reel)\/[\w-]+/))) { p.embed = 'https://www.instagram.com' + m[0] + '/embed/'; p.kind = 'image'; }
  else if (/facebook\.com$/.test(host)) { p.embed = 'https://www.facebook.com/plugins/post.php?href=' + encodeURIComponent(u.href) + '&show_text=true&width=480'; p.kind = 'text'; }
  else if (/pinterest\.[a-z.]+$/.test(host) && (m = u.pathname.match(/pin\/(\d+)/))) { p.embed = 'https://assets.pinterest.com/ext/embed.html?id=' + m[1]; p.kind = 'image'; }
  else if (/\.(png|jpe?g|gif|webp)$/i.test(u.pathname)) { p.kind = 'image'; }
  return p;
}
// ---------- лента из расширения: кварталы достраиваются на ходу ----------
const LABELS = { 'x.com': 'X', 'instagram.com': 'Instagram', 'facebook.com': 'Facebook', 'linkedin.com': 'LinkedIn', 'pinterest.com': 'Pinterest' };
function toast(t) { const el = document.getElementById('toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(function () { el.style.display = 'none'; }, 6000); }
function appendScan(site, cssv, posts) {
  const have = {}; venues.forEach(function (q) { if (q.post) have[(q.site ? q.site.site : '') + '|' + (q.post.path || q.post.id || q.post.text)] = 1; });
  const clean = (posts || []).filter(function (p) { return p && typeof p.text === 'string' && (p.text || p.path || p.id); }).slice(0, 12).map(function (p) {
    return { author: String(p.author || site).slice(0, 60), handle: p.handle ? String(p.handle).replace(/[^\w.]/g, '') : '', kind: /^(video|image|text)$/.test(p.kind) ? p.kind : 'text', id: p.id ? String(p.id).replace(/\D/g, '') : '', path: p.path && /^\/[\w\-./]*$/.test(p.path) ? p.path : '', text: String(p.text).slice(0, 300) };
  }).filter(function (p) { return !have[site + '|' + (p.path || p.id || p.text)]; });
  if (!clean.length) { toast((LABELS[site] || site) + ': новых постов нет'); return; }
  const known = knownCss(site), c = cssv && /^rgb/.test(cssv.bg || '') && !/,\s*0\)$/.test(cssv.bg) ? { bg: cssv.bg, text: cssv.text || 'rgb(20,20,20)', accent: (cssv.accent && /^(rgb|#)/.test(cssv.accent) ? cssv.accent : (known ? known.accent : '#444')), sampled: !!cssv.accent } : known;
  buildDistrict({ site: { site: site, label: (LABELS[site] || site) + ' · твоя лента', css: c }, posts: clean, user: true }); placeEnd(); flushVox();
  toast('Добавлен квартал «' + (LABELS[site] || site) + ' · твоя лента»: мест — ' + clean.length + '. Клавиша ' + districts.length + ' перенесёт туда.');
}
window.addEventListener('message', function (e) {
  if (e.source !== window || !e.data || typeof e.data !== 'object') return;
  if (e.data.type === 'feedstreet-ext') { document.body.setAttribute('data-ext', '1'); const b = document.getElementById('scan'); b.disabled = false; b.textContent = 'Сканировать мои ленты'; document.getElementById('scanhint').textContent = 'Расширение найдено. Оно откроет твои соцсети в фоновых вкладках, возьмёт верхние посты и закроет вкладки.'; let auto = false; try { auto = localStorage.getItem('feedstreet.autoscan') === '1'; } catch (er) {} document.getElementById('autoscan').checked = auto; if (auto && !appendScan.started) { appendScan.started = 1; window.postMessage({ type: 'feedstreet-scan' }, location.origin); toast('Сканирую твои ленты…'); } }
  if (e.data.type === 'feedstreet-posts' && LABELS[e.data.site]) appendScan(e.data.site, e.data.css, e.data.posts);
  if (e.data.type === 'feedstreet-note') toast(String(e.data.text).slice(0, 200));
});

// ---------- небо: звёзды и снег ----------
function points(n, spread, size, col) { const a = new Float32Array(n * 3), r = rng(n); for (let i = 0; i < n; i++) { a[i * 3] = (r() - 0.5) * spread[0]; a[i * 3 + 1] = r() * spread[1]; a[i * 3 + 2] = (r() - 0.5) * spread[2]; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); const p = new T.Points(g, new T.PointsMaterial({ color: col, size: size, transparent: true, fog: false, depthWrite: false })); p.frustumCulled = false; scene.add(p); return p; }
const stars = points(500, [600, 160, 600], 1.6, 0xffffff); stars.position.y = 60;
const snow = points(900, [50, 22, 50], 0.16, 0xffffff);

// ---------- игрок ----------
const MODES = [{ name: 'Пешком', sp: 5, eye: 1.7 }, { name: 'Велосипед', sp: 11, eye: 1.85 }, { name: 'Мотоцикл', sp: 20, eye: 1.6 }];
let mode = 0, yaw = -Math.PI / 2, pitch = 0; const pos = new T.Vector3(-5, 0, 1.5), keys = {};
const rig = new T.Group(); camera.add(rig);
function setMode(m) {
  mode = m; while (rig.children.length) rig.remove(rig.children[0]);
  if (m > 0) { const c = m === 1 ? '#c8ccd4' : '#22242c'; rig.add(bx(m === 1 ? 0.8 : 1.0, 0.05, 0.05, c, 0, -0.55, -0.9), bx(0.05, 0.4, 0.05, c, 0, -0.75, -0.95), bx(0.12, 0.06, 0.06, '#111', -0.42, -0.55, -0.9), bx(0.12, 0.06, 0.06, '#111', 0.42, -0.55, -0.9)); if (m === 2) rig.add(bx(0.5, 0.3, 0.3, '#b02a2a', 0, -0.85, -1.0), bx(0.2, 0.12, 0.05, '#7dffd0', 0, -0.6, -1.0)); }
  document.querySelectorAll('#mode button').forEach(function (b) { b.classList.toggle('on', +b.dataset.m === m); });
}
document.querySelectorAll('#mode button').forEach(function (b) { b.addEventListener('click', function () { setMode(+b.dataset.m); b.blur(); }); });
setMode(0);
function allowed(x, z) {
  if (x < -8 || x > TOTAL + 7) return false; if (Math.abs(z) <= 6.6) return true;
  for (let i = 0; i < venues.length; i++) { const q = venues[i]; if (q.s * z > 0 && Math.abs(x - q.cx) <= 5.6 && Math.abs(z) <= 12.1) return true; } return false;
}
let nearVen = null, nearDoor = null;
window.addEventListener('keydown', function (e) {
  if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; keys[e.code] = true;
  if (/^Digit[1-9]$/.test(e.code)) { const d = districts[+e.code.slice(5) - 1]; if (d) { pos.set(d.x0 - 4, 0, 1.5); yaw = -Math.PI / 2; pitch = 0; } }
  if (e.code === 'KeyE' && nearVen && nearVen.post) window.open(originalOf(nearVen.site.site, nearVen.post), '_blank', 'noopener');
  if (e.code === 'KeyF' && nearDoor) window.open(nearDoor.url, '_blank', 'noopener');
  if ((e.code === 'KeyR' || e.code === 'KeyT') && nearVen && nearVen.post && window.speechSynthesis) {
    let t = nearVen.post.author + '. ' + nearVen.post.text; if (e.code === 'KeyT') t = nearVen.post.author + '. ' + (nearVen.post.text.split(/(?<=[.!?…])\s/)[0] || nearVen.post.text);
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = /[а-яё]/i.test(nearVen.post.text) ? 'ru-RU' : 'en-US'; speechSynthesis.speak(u);
  }
  if (e.code.indexOf('Arrow') === 0 || e.code === 'Space') e.preventDefault();
});
window.addEventListener('keyup', function (e) { keys[e.code] = false; });
window.addEventListener('blur', function () { for (const k in keys) keys[k] = false; });
let drag = false, lx = 0, ly = 0;
canvas.addEventListener('mousedown', function (e) { drag = true; lx = e.clientX; ly = e.clientY; window.focus(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
window.addEventListener('mouseup', function () { drag = false; });
window.addEventListener('mousemove', function (e) { if (!drag) return; yaw -= (e.clientX - lx) * 0.004; pitch = Math.max(-1.1, Math.min(1.1, pitch - (e.clientY - ly) * 0.004)); lx = e.clientX; ly = e.clientY; });
const elUrl = document.getElementById('url'), elMine = document.getElementById('mine'), elLinks = document.getElementById('links'), elDemo = document.getElementById('demo'), elMsg = document.getElementById('minemsg');
function hostOf(l) { try { return hostKey(new URL(cleanLinks([l])[0])); } catch (e) { return ''; } }
document.getElementById('add').addEventListener('click', function () {
  const l = cleanLinks([elUrl.value]); if (!l.length) { elUrl.value = ''; elUrl.placeholder = 'Нужна ссылка вида https://…'; return; }
  saveUser(USER.links.concat(l), USER.demo, hostOf(l[0]));
});
elUrl.addEventListener('keydown', function (e) { if (e.key === 'Enter') document.getElementById('add').click(); });
document.getElementById('openmine').addEventListener('click', function () { const on = elMine.style.display !== 'block'; elMine.style.display = on ? 'block' : 'none'; if (on) { elLinks.value = USER.links.join('\n'); elDemo.checked = USER.demo; elMsg.textContent = USER.shared ? 'Эта улица открыта по чужой ссылке. «Построить» сохранит её в твоём браузере.' : ''; } });
document.getElementById('buildmine').addEventListener('click', function () { const l = cleanLinks(elLinks.value.split(/[\s,]+/)); saveUser(l, elDemo.checked || !l.length, l.length ? hostOf(l[0]) : ''); });
document.getElementById('scan').addEventListener('click', function () { appendScan.started = 1; window.postMessage({ type: 'feedstreet-scan' }, location.origin); toast('Сканирую твои ленты…'); });
document.getElementById('autoscan').addEventListener('change', function (e) { try { localStorage.setItem('feedstreet.autoscan', e.target.checked ? '1' : '0'); } catch (er) {} });
document.getElementById('clearmine').addEventListener('click', function () { saveUser([], true, ''); });
document.getElementById('sharemine').addEventListener('click', function () {
  const l = cleanLinks(elLinks.value.split(/[\s,]+/)); if (!l.length) { elMsg.textContent = 'Сначала вставь хотя бы одну ссылку.'; return; }
  const link = location.origin + location.pathname + '#s=' + b64e(JSON.stringify({ l: l, d: elDemo.checked ? 1 : 0 }));
  const done = function () { elMsg.textContent = 'Ссылка на твою улицу скопирована. Кто её откроет, увидит те же места.'; };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, function () { elMsg.textContent = link; }); else elMsg.textContent = link;
});

// ---------- кадр ----------
const elHelp = document.getElementById('help'), elWhere = document.getElementById('where'), elPost = document.getElementById('post'), skyC = new T.Color(), tmpC = new T.Color();
let lastD = -1, lastVen = null, lastDoor = null, clock = new T.Clock(), tAll = 0;
function envAt(x) {
  let i = 0; for (let k = 0; k < districts.length; k++) if (x >= districts[k].x0) i = k; const d = districts[i], a = STY[d.style]; let b = a, t = 0;
  if (i + 1 < districts.length && x > d.x0 + d.len - 10) { b = STY[districts[i + 1].style]; t = (x - (d.x0 + d.len - 10)) / 10; }
  skyC.set(a.sky).lerp(tmpC.set(b.sky), t); scene.background.copy(skyC); scene.fog.color.copy(skyC);
  hemi.intensity = a.amb + (b.amb - a.amb) * t; sun.intensity = a.sun + (b.sun - a.sun) * t;
  const night = a.night + (b.night - a.night) * t; stars.material.opacity = night; stars.visible = night > 0.02;
  const sn = (d.style === 'moscow' ? 1 - t : 0) + (b !== a && districts[i + 1].style === 'moscow' ? t : 0); snow.visible = sn > 0.02; snow.material.opacity = Math.min(1, sn);
  return d;
}
function frame() {
  const dt = Math.min(0.05, clock.getDelta()); tAll += dt;
  if (keys.ArrowLeft) yaw += 1.9 * dt; if (keys.ArrowRight) yaw -= 1.9 * dt;
  const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), st = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), sp = MODES[mode].sp * (keys.ShiftLeft ? 1.8 : 1) * dt;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), nrm = f !== 0 && st !== 0 ? Math.SQRT1_2 : 1, nx = pos.x + (fx * f - fz * st) * sp * nrm, nz = pos.z + (fz * f + fx * st) * sp * nrm;
  if (allowed(nx, pos.z)) pos.x = nx; if (allowed(pos.x, nz)) pos.z = nz;
  const moving = f !== 0 || st !== 0, bob = moving ? Math.sin(tAll * (mode ? 5 : 9)) * (mode ? 0.015 : 0.04) : 0;
  camera.position.set(pos.x, MODES[mode].eye + bob, pos.z); camera.rotation.set(pitch, yaw, 0);
  const d = envAt(pos.x);
  if (d.idx !== lastD) { lastD = d.idx; elWhere.innerHTML = ''; const b = document.createElement('b'); b.textContent = d.site.label + ' → ' + STY[d.style].name; const w = document.createElement('div'); w.className = 'why'; w.textContent = 'Функция А: ' + d.why + (d.site.css && d.site.css.sampled === false ? ' (акцентный цвет подставлен, не снят со страницы)' : ''); elWhere.appendChild(b); elWhere.appendChild(w); }
  // ближайшее место и живая стена
  nearVen = null; let best = 1e9;
  for (let i = 0; i < venues.length; i++) {
    const q = venues[i]; if (!q.obj) continue; const dx = pos.x - q.cx, dz = q.wz - pos.z, front = q.s * dz, dist = Math.hypot(dx, dz);
    const facing = (-dx * fx + dz * fz) / (dist || 1);
    const show = front > 1.2 && front < 17 && Math.abs(dx) < 7 && facing > 0.25;
    if (show !== q.obj.visible) { q.obj.visible = show; if (show) { const fr = q.obj.element.querySelector('iframe[data-src]'); if (fr) { fr.src = fr.getAttribute('data-src'); fr.removeAttribute('data-src'); } } }
    if (show && dist < best) { best = dist; nearVen = q; }
  }
  nearDoor = null; for (let i = 0; i < doors.length; i++) { const q = doors[i]; if (Math.hypot(pos.x - q.x, pos.z - q.z) < 1.8) nearDoor = q; }
  if (nearVen !== lastVen || nearDoor !== lastDoor) {
    lastVen = nearVen; lastDoor = nearDoor;
    elHelp.style.display = nearVen ? 'none' : 'block';
    if (nearVen) { elPost.style.display = 'block'; elPost.querySelector('.site').textContent = nearVen.site.label + ' · ' + (KIND[nearVen.kind] || '') + ' · мир: ' + STY[nearVen.st].name + (nearVen.tp && nearVen.tp.names.length ? ' · тема: ' + nearVen.tp.names.join(', ') : ''); elPost.querySelector('.author').textContent = nearVen.post.author; elPost.querySelector('.text').textContent = nearVen.post.text; const dr = elPost.querySelector('.door'); dr.style.display = nearDoor ? 'block' : 'none'; dr.textContent = nearDoor ? 'F — войти в дверь · ' + nearDoor.label : ''; }
    else elPost.style.display = 'none';
  }
  if (nearVen && nearVen.tp && nearVen.tp.xmas) { snow.visible = true; snow.material.opacity = 1; }
  // человечки
  for (let i = 0; i < people.length; i++) { const g = people[i], u = g.userData; if (u.walk) { g.position.x += u.walk.dir * u.walk.sp * dt; if (g.position.x > u.walk.x1) u.walk.dir = -1; if (g.position.x < u.walk.x0) u.walk.dir = 1; g.rotation.y = u.walk.dir > 0 ? Math.PI / 2 : -Math.PI / 2; const a = Math.sin(tAll * 7 + u.ph) * 0.5; u.l1.rotation.x = a; u.l2.rotation.x = -a; } else g.position.y = Math.abs(Math.sin(tAll * 1.3 + u.ph)) * 0.03; }
  // звёзды и снег идут за игроком
  stars.position.x = pos.x; stars.position.z = pos.z;
  if (snow.visible) { const a = snow.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * (1.2 + (i % 5) * 0.25); if (y < 0) y += 22; a.setY(i, y); } a.needsUpdate = true; snow.position.set(pos.x, 0, pos.z); }
  renderer.render(scene, camera); css.render(scene, camera);
  requestAnimationFrame(frame);
}
window.__stats = { districts: districts.map(function (d) { return d.site.label + '→' + d.style; }), venues: venues.length, walls: venues.filter(function (q) { return q.obj; }).length, vox: voxLit.count + voxGlow.count, people: people.length, total: TOTAL };
window.__d = function () { return districts.map(function (d) { return d.site.label + '→' + d.style + ':' + d.venues.length + '@' + d.x0; }).concat(['total ' + TOTAL, 'venues ' + venues.length]); };
window.__tp = function (i, k) { const q = districts[i].venues[k]; pos.set(q.cx, 0, q.s * 2); yaw = q.s > 0 ? Math.PI : 0; pitch = 0.15; };
window.__at = function (x, z, y) { pos.set(x, 0, z); yaw = y; pitch = 0.05; };
(function () { const h = location.hash.slice(1).split('='), a = (h[1] || '').split(',').map(Number); if (h[0] === 'tp' && districts[a[0]] && districts[a[0]].venues[a[1]]) window.__tp(a[0], a[1]); if (h[0] === 'at' && a.length >= 3) { window.__at(a[0], a[1], a[2]); if (a[3] != null) pitch = a[3]; } })();
(function () { let g = ''; try { g = sessionStorage.getItem('feedstreet.goto') || ''; sessionStorage.removeItem('feedstreet.goto'); } catch (e) {} const d = districts.filter(function (q) { return q.user && q.site.site === g; })[0]; if (d) { const q = d.venues[d.venues.length - 1]; pos.set(q.cx, 0, q.s * 2); yaw = q.s > 0 ? Math.PI : 0; pitch = 0.15; } else if (USER.shared && !USER.demo) pos.set(-5, 0, 1.5); })();
frame();
document.body.setAttribute('data-ready', '1'); document.body.setAttribute('data-stats', JSON.stringify(window.__stats));
})();
