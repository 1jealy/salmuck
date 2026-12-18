/* Authors the deck's 3D models and exports them as binary glTF (.glb).
   Runs in a browser page (see build-models.mjs). Units: 1 = 10 cm.
   Texture sources, all public domain / CC0:
     brushed_concrete_04  Poly Haven (CC0)            -> monolith slate
     earth_*              NASA Blue Marble / Black Marble via three.js examples */
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI, TAU = PI * 2;
const TL = new THREE.TextureLoader();
async function tex(url, srgb, mime = 'image/jpeg') {
  const t = await TL.loadAsync(url);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData.mimeType = mime; t.flipY = false;
  return t;
}
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.userData.mimeType = 'image/jpeg'; t.flipY = false; return t;
}
const mesh = (name, geo, mat, p = [0, 0, 0], r = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.position.set(...p); m.rotation.set(...r); return m; };
const rbox = (w, h, d, r, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, r);
/* planar box projection so a tiling texture keeps its real-world scale on any face */
function boxUV(geo, size) {
  const P = geo.attributes.position, N = geo.attributes.normal, uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i));
    let u, v; if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; }
    uv[i * 2] = u / size; uv[i * 2 + 1] = v / size;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}
const place = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
const merge = gs => mergeGeometries(gs.map(g => g.index ? g.toNonIndexed() : g).map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }));

const steelM = () => Object.assign(new THREE.MeshStandardMaterial({ color: 0x9ba1aa, roughness: .26, metalness: 1 }), { name: 'Steel' });
const blackM = () => Object.assign(new THREE.MeshBasicMaterial({ color: 0x010102 }), { name: 'Void' });

/* ---------------------------------------------------------------- monolith */
async function monolith() {
  const root = new THREE.Group(); root.name = 'Monolith';
  const W = 6, H = 160, D = 3.2, F = D / 2, SLITY = 4.4, KEYY = 12.4, KH = 4.2;
  const slate = new THREE.MeshStandardMaterial({
    name: 'Slate', color: 0x1c1f27, roughness: 1, metalness: .18,
    map: await tex('tex/bc4_diff.jpg', true), roughnessMap: await tex('tex/bc4_rough.jpg', false), normalMap: await tex('tex/bc4_nor_gl.jpg', false), normalScale: new THREE.Vector2(.55, .55)
  });
  const slab = boxUV(place(rbox(W, H, D, .06, 4), 0, H / 2, 0), 4.2);
  root.add(mesh('Slab', slab, slate));
  root.add(mesh('Plinth', boxUV(place(rbox(W + .5, .16, D + .5, .04, 3), 0, .08, 0), 4.2), slate));
  const steel = steelM(), black = blackM();
  /* receipt slit: machined plate, hairline gap, four countersunk screws */
  root.add(mesh('SlitPlate', rbox(3.3, .26, .05, .014), steel, [0, SLITY, F + .025]));
  root.add(mesh('SlitGap', new THREE.BoxGeometry(3.04, .05, .012), black, [0, SLITY, F + .046]));
  const screws = merge([-1.55, 1.55].flatMap(x => [-.075, .075].map(y => place(new THREE.CylinderGeometry(.018, .012, .012, 16), x, SLITY + y, F + .052, PI / 2))));
  root.add(mesh('SlitScrews', screws, Object.assign(new THREE.MeshStandardMaterial({ color: 0x5d636c, roughness: .4, metalness: 1 }), { name: 'Screw' })));
  root.add(mesh('StatusStrip', new THREE.BoxGeometry(2.2, .022, .012), Object.assign(new THREE.MeshBasicMaterial({ color: 0x35d07f }), { name: 'Status' }), [0, SLITY - .44, F + .006]));
  /* key chamber: deep glass slit, gold light core, gyro rings */
  root.add(mesh('KeyBack', new THREE.PlaneGeometry(.5, KH), black, [0, KEYY, F + .003]));
  const fr = [];
  for (const sx of [-1, 1]) fr.push(place(rbox(.04, KH + .08, .34, .012), sx * .27, KEYY, F + .17));
  for (const sy of [-1, 1]) fr.push(place(rbox(.58, .04, .34, .012), 0, KEYY + sy * (KH / 2 + .02), F + .17));
  root.add(mesh('KeyFrame', merge(fr), steel));
  root.add(mesh('KeyGlass', new THREE.PlaneGeometry(.5, KH), Object.assign(new THREE.MeshStandardMaterial({ color: 0xdde6f0, transparent: true, opacity: .1, roughness: .03, metalness: .1 }), { name: 'Glass' }), [0, KEYY, F + .33]));
  root.add(mesh('KeyCore', new THREE.CylinderGeometry(.016, .016, KH - .5, 12), Object.assign(new THREE.MeshBasicMaterial({ color: 0xffc766 }), { name: 'Core' }), [0, KEYY, F + .16]));
  const gold = Object.assign(new THREE.MeshStandardMaterial({ color: 0xd9ac55, metalness: 1, roughness: .22, emissive: 0x8a5200, emissiveIntensity: .3 }), { name: 'Gold' });
  [.21, .17, .13].forEach((r, i) => root.add(mesh('Ring' + i, new THREE.TorusGeometry(r, .008, 10, 96), gold, [0, KEYY, F + .16])));
  return root;
}

/* ---------------------------------------------------------------- AA battery (50.5 mm x 14.5 mm) */
function battery() {
  const root = new THREE.Group(); root.name = 'Battery';
  const SEG = 72, R = .0725, Y0 = -.2525, Y1 = .2445;
  const lathe = (pts) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), SEG);
  /* shrink wrap: straight body, rolled over both shoulders */
  const wrapPts = [[.064, Y0 + .007], [.069, Y0 + .0045], [.0718, Y0 + .0075], [R, Y0 + .012], [R, Y1 - .011], [.0718, Y1 - .006], [.069, Y1 - .0025], [.063, Y1]];
  const wrap = lathe(wrapPts);
  { /* v follows height so the label is not stretched */
    const P = wrap.attributes.position, U = wrap.attributes.uv;
    for (let i = 0; i < P.count; i++) U.setY(i, (P.getY(i) - Y0) / (Y1 - Y0));
  }
  const label = canvasTex(1024, 512, (g, w, h) => {
    /* u runs around the can, v runs bottom (0) to top (1); canvas y = 0 is v = 0 because flipY is off */
    g.fillStyle = '#e6e8ec'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d2026'; g.fillRect(0, h * .74, w, h * .26);
    g.fillStyle = '#c6cad1'; g.fillRect(0, h * .735, w, 3);
    g.save(); g.scale(1, -1); g.translate(0, -h);
    g.fillStyle = '#1d2026'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [u, t, f] of [[.16, '1.5V', '700 64px "Noto Sans KR", sans-serif'], [.5, 'AA', '600 70px "Noto Sans KR", sans-serif'], [.84, 'LR6', '600 46px "IBM Plex Mono", monospace']]) {
      g.save(); g.translate(u * w, h * .55); g.rotate(-PI / 2); g.font = f; g.fillText(t, 0, 0); g.restore();
    }
    g.fillStyle = '#e6e8ec'; g.font = '700 70px "Noto Sans KR", sans-serif';
    for (const u of [.16, .5, .84]) { g.save(); g.translate(u * w, h * .13); g.fillText('+', 0, 0); g.restore(); }
    g.restore();
  });
  root.add(mesh('Wrap', wrap, Object.assign(new THREE.MeshStandardMaterial({ map: label, roughness: .32, metalness: .15 }), { name: 'Label' })));
  const nickel = Object.assign(new THREE.MeshStandardMaterial({ color: 0xd3d6db, roughness: .2, metalness: 1 }), { name: 'Nickel' });
  /* positive end: shoulder cap and the terminal nub */
  root.add(mesh('TopCap', lathe([[0, Y1 - .004], [.062, Y1 - .004], [.064, Y1 - .002], [.064, Y1 + .001], [.031, Y1 + .002], [.0295, Y1 + .004]]), nickel));
  root.add(mesh('Nub', lathe([[.0295, Y1 + .003], [.0285, Y1 + .014], [.026, Y1 + .0165], [.012, Y1 + .0172], [0, Y1 + .0172]]), nickel));
  /* negative end: flat can bottom with a pressed ring */
  root.add(mesh('Bottom', lathe([[0, Y0 + .0005], [.03, Y0 + .0005], [.033, Y0 + .0015], [.036, Y0 + .0005], [.062, Y0 + .0005], [.0655, Y0 + .003], [.066, Y0 + .008]]), nickel));
  return root;
}

/* ---------------------------------------------------------------- one-bit chamber with piston */
function chamber() {
  const root = new THREE.Group(); root.name = 'Chamber';
  const hx = 1.8, hy = 1.1, hz = 1.1, e = .05;
  root.add(mesh('Glass', rbox(hx * 2, hy * 2, hz * 2, .035, 3), Object.assign(new THREE.MeshStandardMaterial({ color: 0xe3ecf7, transparent: true, opacity: .13, roughness: .04, metalness: 0, side: THREE.DoubleSide }), { name: 'ChamberGlass' })));
  const bars = [];
  for (const [sx, sy, sz, px, py, pz] of [
    [hx * 2, e, e, 0, hy, hz], [hx * 2, e, e, 0, -hy, hz], [hx * 2, e, e, 0, hy, -hz], [hx * 2, e, e, 0, -hy, -hz],
    [e, hy * 2, e, -hx, 0, hz], [e, hy * 2, e, hx, 0, hz], [e, hy * 2, e, -hx, 0, -hz], [e, hy * 2, e, hx, 0, -hz],
    [e, e, hz * 2, -hx, hy, 0], [e, e, hz * 2, hx, hy, 0], [e, e, hz * 2, -hx, -hy, 0], [e, e, hz * 2, hx, -hy, 0]]) bars.push(place(rbox(sx, sy, sz, .012, 2), px, py, pz));
  for (const x of [-hx, hx]) for (const y of [-hy, hy]) for (const z of [-hz, hz]) bars.push(place(rbox(.11, .11, .11, .02, 2), x, y, z));
  root.add(mesh('Frame', merge(bars), Object.assign(new THREE.MeshStandardMaterial({ color: 0x2b2d32, roughness: .4, metalness: .6, emissive: 0xff5a1a, emissiveIntensity: 0 }), { name: 'Frame' })));
  const metal = Object.assign(new THREE.MeshStandardMaterial({ color: 0xc9cdd3, roughness: .22, metalness: 1 }), { name: 'PistonMetal' });
  const dark = Object.assign(new THREE.MeshStandardMaterial({ color: 0x2a2c31, roughness: .35, metalness: .7 }), { name: 'PistonDark' });
  const pist = new THREE.Group(); pist.name = 'Piston'; root.add(pist);
  pist.add(mesh('Plate', rbox(.08, hy * 2 - .06, hz * 2 - .06, .025), metal));
  pist.add(mesh('Rim', rbox(.05, hy * 2 - .22, hz * 2 - .22, .015), dark, [.06, 0, 0]));
  /* hex bolts with washers */
  const bolts = []; for (const [y, z] of [[.62, .62], [.62, -.62], [-.62, .62], [-.62, -.62]]) { bolts.push(place(new THREE.CylinderGeometry(.04, .04, .008, 24), .089, y, z, 0, 0, PI / 2)); bolts.push(place(new THREE.CylinderGeometry(.03, .03, .035, 6), .11, y, z, 0, 0, PI / 2)); }
  pist.add(mesh('Bolts', merge(bolts), metal));
  pist.add(mesh('Rod', new THREE.CylinderGeometry(.055, .055, 1, 32), metal, [0, 0, 0], [0, 0, PI / 2]));
  const knob = new THREE.Group(); knob.name = 'Knob'; pist.add(knob);
  /* knurled grip: fine diamond ridges as a lathe with a ridged profile */
  const grip = []; const NK = 40;
  for (let i = 0; i <= NK; i++) { const x = -.17 + .34 * i / NK; grip.push(new THREE.Vector2(i % 2 ? .108 : .114, x)); }
  const gripGeo = new THREE.LatheGeometry([new THREE.Vector2(.07, -.18), new THREE.Vector2(.105, -.178), ...grip, new THREE.Vector2(.105, .178), new THREE.Vector2(.07, .18)], 64);
  knob.add(mesh('Grip', gripGeo, dark, [0, 0, 0], [0, 0, PI / 2]));
  knob.add(mesh('EndCap', new THREE.LatheGeometry([new THREE.Vector2(0, .05), new THREE.Vector2(.07, .048), new THREE.Vector2(.095, .03), new THREE.Vector2(.11, 0)].reverse(), 48), metal, [.18, 0, 0], [0, 0, -PI / 2]));
  root.add(mesh('Collar', new THREE.CylinderGeometry(.12, .12, .14, 40), dark, [hx + .07, 0, 0], [0, 0, PI / 2]));
  return root;
}

/* ---------------------------------------------------------------- key tile and the doubling cube */
function parts() {
  const root = new THREE.Group(); root.name = 'Parts';
  root.add(mesh('Tile', rbox(.36, .36, .1, .02, 3), Object.assign(new THREE.MeshStandardMaterial({ roughness: .42 }), { name: 'Tile' })));
  root.add(mesh('Cube', rbox(.29, .29, .29, .035, 3), Object.assign(new THREE.MeshStandardMaterial({ color: 0xeef2f8, roughness: .25, transparent: true, opacity: .8 }), { name: 'CubeGlass' }), [1, 0, 0]));
  root.add(mesh('Ball', new THREE.SphereGeometry(.05, 16, 10), Object.assign(new THREE.MeshStandardMaterial({ color: 0x2f6fde, roughness: .35 }), { name: 'Ball' }), [2, 0, 0]));
  return root;
}

/* ---------------------------------------------------------------- Earth: day, night lights, ocean gloss, clouds */
async function earth() {
  const root = new THREE.Group(); root.name = 'EarthModel';
  const day = await tex('tex/earth_atmos_2048.jpg', true), night = await tex('tex/earth_lights_2048.png', true), spec = await tex('tex/earth_specular_2048.jpg', false), clouds = await tex('tex/earth_clouds_1024.png', false);
  /* ocean is shiny: roughness = 1 - specular */
  const rough = canvasTex(spec.image.width, spec.image.height, (g, w, h) => { g.filter = 'invert(1)'; g.drawImage(spec.image, 0, 0); }, false);
  const cl = canvasTex(clouds.image.width, clouds.image.height, (g) => { g.drawImage(clouds.image, 0, 0); }, false);
  const sph = new THREE.SphereGeometry(1, 192, 112);
  /* SphereGeometry v runs north (1) to south (0); with flipY off the image row 0 (north) must sit at v = 0 */
  { const U = sph.attributes.uv; for (let i = 0; i < U.count; i++) U.setY(i, 1 - U.getY(i)); }
  root.add(mesh('Earth', sph, Object.assign(new THREE.MeshStandardMaterial({ map: day, emissiveMap: night, emissive: 0xffffff, roughnessMap: rough, roughness: 1, metalness: 0 }), { name: 'EarthSurface' })));
  root.add(mesh('Clouds', sph.clone().scale(1.008, 1.008, 1.008), Object.assign(new THREE.MeshStandardMaterial({ map: cl, transparent: true, opacity: 1 }), { name: 'EarthClouds' })));
  return root;
}

const EX = new GLTFExporter();
async function glb(obj) {
  const ab = await EX.parseAsync(obj, { binary: true, maxTextureSize: 2048 });
  let s = ''; const u = new Uint8Array(ab); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
window.build = async () => {
  await document.fonts.ready;
  const out = {};
  for (const [n, f] of [['monolith', monolith], ['battery', battery], ['chamber', chamber], ['parts', parts], ['earth', earth]]) out[n] = await glb(await f());
  return out;
};
window.ready = true;
