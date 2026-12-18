/* Authors the deck's 3D models and exports them as binary glTF (.glb).
   Runs in a browser page (see build-models.mjs). Units: 1 = 10 cm.
   Texture sources, all public domain / CC0:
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
const place = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
const merge = gs => mergeGeometries(gs.map(g => g.index ? g.toNonIndexed() : g).map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }));


/* ---------------------------------------------------------------- AA battery (50.5 mm x 14.5 mm) */
function battery() {
  const root = new THREE.Group(); root.name = 'Battery';
  const SEG = 96, R = .0725, Y0 = -.2525, Y1 = .2445;
  const lathe = (pts) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), SEG);
  /* shrink wrap: straight body, rolled over both shoulders */
  const wrapPts = [[.064, Y0 + .007], [.069, Y0 + .0045], [.0718, Y0 + .0075], [R, Y0 + .012], [R, Y1 - .011], [.0718, Y1 - .006], [.069, Y1 - .0025], [.063, Y1]];
  const wrap = lathe(wrapPts);
  { /* v follows height so the label is not stretched */
    const P = wrap.attributes.position, U = wrap.attributes.uv;
    for (let i = 0; i < P.count; i++) U.setY(i, (P.getY(i) - Y0) / (Y1 - Y0));
  }
  /* label: midnight-blue print with a brushed-silver band at the + end, text running along the can like a real cell.
     u runs around the can, v runs bottom (0) to top (1); canvas y = 0 is v = 0 because flipY is off */
  const LW = 1880, LH = 2048, BAND = .7;   // aspect of circumference : height, so print is not stretched
  const label = canvasTex(LW, LH, (g, w, h) => {
    const by = h * BAND;
    /* body: deep blue with a faint vertical print gradient */
    let gr = g.createLinearGradient(0, 0, 0, by); gr.addColorStop(0, '#0d1830'); gr.addColorStop(1, '#16274a');
    g.fillStyle = gr; g.fillRect(0, 0, w, by);
    /* band: brushed silver, streaks running around the can */
    gr = g.createLinearGradient(0, by, 0, h); gr.addColorStop(0, '#b9bfc8'); gr.addColorStop(.5, '#dfe3e8'); gr.addColorStop(1, '#c4c9d1');
    g.fillStyle = gr; g.fillRect(0, by, w, h - by);
    for (let i = 0; i < 1400; i++) { const y = by + Math.random() * (h - by); g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '90,96,108'},${(.04 + Math.random() * .08).toFixed(3)})`; g.fillRect(0, y, w, 1); }
    /* pinstripes at the join */
    g.fillStyle = '#d8b56a'; g.fillRect(0, by - 7, w, 5); g.fillStyle = '#0d1830'; g.fillRect(0, by - 2, w, 3);
    g.fillStyle = 'rgba(216,181,106,.8)'; g.fillRect(0, by * .07, w, 3);
    /* text, upright in v (flip so canvas text reads bottom to top on the can) */
    g.save(); g.scale(1, -1); g.translate(0, -h);
    const Y = v => (1 - v) * h;
    const along = (u, v, txt, font, col, align = 'center', ls = 0) => { g.save(); g.translate(u * w, Y(v)); g.rotate(-PI / 2); g.font = font; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = ls + 'px'; g.fillText(txt, 0, 0); g.restore(); };
    for (const u0 of [.25, .75]) {
      along(u0, .37, 'ALKALINE', '700 150px "IBM Plex Mono", monospace', '#f2f4f8', 'center', 18);
      along(u0 + .07, .37, 'LONG LASTING POWER', '600 40px "IBM Plex Mono", monospace', '#9fb2d4', 'center', 10);
      along(u0 - .075, .37, 'AA · LR6', '600 54px "IBM Plex Mono", monospace', '#d8b56a', 'center', 6);
      along(u0, .85, '1.5V', '700 110px "Noto Sans KR", sans-serif', '#1a2440', 'center', 2);
      /* + mark pointing at the nub */
      g.save(); g.translate(u0 * w, Y(.955)); g.fillStyle = '#1a2440'; g.fillRect(-26, -7, 52, 14); g.fillRect(-7, -26, 14, 52); g.restore();
    }
    /* fine print and a barcode-ish block on the back faces */
    for (const u0 of [0, .5]) {
      along(u0 + .018, .36, 'DO NOT RECHARGE · INSERT CORRECTLY · KEEP AWAY FROM FIRE', '500 24px "IBM Plex Mono", monospace', '#7f90b0', 'center', 2);
      along(u0 - .018, .36, 'IEC LR6  ·  1.5 V  ·  Zn/MnO2  ·  0% Hg', '500 24px "IBM Plex Mono", monospace', '#7f90b0', 'center', 2);
    }
    g.restore();
    /* barcode, in canvas space (bars run around the can) */
    g.fillStyle = '#e8ebf0'; g.fillRect(w * .44, h * .1, w * .12, h * .18);
    let x = w * .45; g.fillStyle = '#10182c'; while (x < w * .55) { const bw = 2 + Math.floor(Math.random() * 6); if (Math.random() < .6) g.fillRect(x, h * .12, bw, h * .14); x += bw + 2; }
  });
  label.anisotropy = 8;
  /* metallic band, matte print: one map, roughness in G and metalness in B (glTF layout) */
  const mr = canvasTex(64, 256, (g, w, h) => { g.fillStyle = 'rgb(0,110,40)'; g.fillRect(0, 0, w, h * BAND); g.fillStyle = 'rgb(0,70,235)'; g.fillRect(0, h * BAND, w, h - h * BAND); }, false);
  root.add(mesh('Wrap', wrap, Object.assign(new THREE.MeshPhysicalMaterial({ map: label, roughnessMap: mr, metalnessMap: mr, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: .12 }), { name: 'Label' })));
  /* insulating washer between the can bottom and the wrap */
  root.add(mesh('Washer', lathe([[.0585, Y0 + .0012], [.0628, Y0 + .0012], [.0664, Y0 + .0042], [.0669, Y0 + .0082]]), Object.assign(new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: .55 }), { name: 'Washer' })));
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
  for (const [n, f] of [['battery', battery], ['chamber', chamber], ['parts', parts], ['earth', earth]]) out[n] = await glb(await f());
  return out;
};
window.ready = true;
