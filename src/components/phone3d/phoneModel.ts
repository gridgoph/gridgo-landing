import {
  AdditiveBlending,
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RingGeometry,
  Shape,
  ShapeGeometry,
  type Material,
  type Texture,
} from 'three';

/**
 * The landing page's phone, modelled here rather than loaded: no file to
 * fetch, nothing licensed from anyone, and every proportion is ours to set.
 *
 * It is a current flagship in outline, not a copy of one: a flat metal band
 * with softened edges, glass front and back, an even 2.2 mm bezel around a
 * 19.5:9 display, a camera island on the back, and no notch. The one piece of
 * GRIDGO on the hardware is the side key, anodised in the brand yellow like the
 * single lit dot of the logo, which is also inlaid on the back.
 *
 * Built in millimetres, then scaled so the device is PHONE_UNITS tall.
 */

/** Outer size in millimetres. */
const W = 71.5;
const H = 149.6;
const D = 8.3;
/** Outer corner radius. */
const R = 11.6;
/** How far the edge of the band is rounded over, front and back. */
const EDGE = 1.15;
/** Outer edge to lit display. */
const BEZEL = 2.2;
/** A hair, to keep stacked faces from fighting over depth. */
const SKIN = 0.04;

/** The model's height in scene units; ./journey frames the camera on it. */
export const PHONE_UNITS = 2;
/** Lit display, in pixels of the screen texture: 390 x 844 pt at 2x. */
export const SCREEN_PX = { width: 780, height: 1688 } as const;

const YELLOW = 0xffde58;

function roundedRect(width: number, height: number, radius: number): Shape {
  const w = width / 2;
  const h = height / 2;
  const r = Math.min(radius, w, h);
  const shape = new Shape();
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(w, h - r);
  shape.absarc(w - r, h - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-w + r, h);
  shape.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-w, -h + r);
  shape.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
  return shape;
}

/** A flat rounded rectangle whose UVs run 0..1 across it, so a texture fills it exactly. */
function panel(width: number, height: number, radius: number, segments = 20): ShapeGeometry {
  const geometry = new ShapeGeometry(roundedRect(width, height, radius), segments);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i) / width + 0.5, position.getY(i) / height + 0.5);
  }
  return geometry;
}

/** A rounded slab standing `depth` proud of z = 0, edges rounded over by `edge`. */
function slab(width: number, height: number, radius: number, depth: number, edge: number, segments = 16): ExtrudeGeometry {
  return new ExtrudeGeometry(roundedRect(width - edge * 2, height - edge * 2, Math.max(radius - edge, 0.01)), {
    depth: Math.max(depth - edge * 2, 0.001),
    bevelEnabled: true,
    bevelThickness: edge,
    bevelSize: edge,
    bevelSegments: 5,
    curveSegments: segments,
  }).translate(0, 0, edge);
}

export type PhoneModel = {
  /** The device, centred on its own middle, screen towards +z. */
  object: Group;
  setScreen(texture: Texture | null): void;
  /** The studio the phone is lit by, handed to the materials that set their own share of it. */
  setStudio(texture: Texture): void;
  dispose(): void;
};

export function createPhone(): PhoneModel {
  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  const keep = <G extends BufferGeometry>(geometry: G): G => {
    geometries.push(geometry);
    return geometry;
  };
  const own = <M extends Material>(material: M): M => {
    materials.push(material);
    return material;
  };

  // Brushed dark titanium: dark enough to sit behind the screen, bright enough
  // in the studio's reflections to hold its outline on a black page.
  const band = own(new MeshStandardMaterial({ color: 0x8b8985, metalness: 1, roughness: 0.28 }));
  const bandDark = own(new MeshStandardMaterial({ color: 0x2c2c2e, metalness: 1, roughness: 0.42 }));
  const frontGlass = own(new MeshStandardMaterial({ color: 0x030304, metalness: 0, roughness: 0.08 }));
  // Satin glass: a clear coat over a soft dark body, so the back takes a broad
  // sheen instead of a mirror image of the studio.
  const backGlass = own(new MeshPhysicalMaterial({ color: 0x1d1d20, metalness: 0.15, roughness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.35 }));
  const lensGlass = own(new MeshPhysicalMaterial({ color: 0x020308, metalness: 0.2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 }));
  const lensIris = own(new MeshStandardMaterial({ color: 0x141a2e, metalness: 0.9, roughness: 0.25 }));
  const hole = own(new MeshBasicMaterial({ color: 0x020202 }));
  const key = own(new MeshStandardMaterial({ color: YELLOW, metalness: 0.75, roughness: 0.38 }));
  const dotLight = own(new MeshStandardMaterial({ color: 0xd9d9dc, metalness: 0.9, roughness: 0.3 }));
  const dotGrey = own(new MeshStandardMaterial({ color: 0x77777b, metalness: 0.9, roughness: 0.35 }));
  const dotYellow = own(new MeshStandardMaterial({ color: YELLOW, metalness: 0.7, roughness: 0.35 }));
  // The display is unlit and untoned, so the app's colours arrive as captured.
  const display = own(new MeshBasicMaterial({ color: 0x0a0a0a, toneMapped: false }));
  // What the glass adds over the picture: reflections only, laid on top, and
  // kept faint. Any more and the studio's key light greys out the app's text.
  const glare = own(
    new MeshStandardMaterial({ color: 0x000000, metalness: 0, roughness: 0.12, transparent: true, blending: AdditiveBlending, depthWrite: false, envMapIntensity: 0.04 }),
  );

  const phone = new Group();
  const add = (geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0) => {
    const mesh = new Mesh(keep(geometry), material);
    mesh.position.set(x, y, z);
    phone.add(mesh);
    return mesh;
  };

  // Body.
  add(slab(W, H, R, D, EDGE, 28), band, 0, 0, -D / 2);

  // Front: glass to the start of the rounded edge, then the display, then its reflections.
  const front = D / 2;
  add(panel(W - EDGE * 1.5, H - EDGE * 1.5, R - EDGE * 0.75, 28), frontGlass, 0, 0, front + SKIN);
  const screenWidth = W - BEZEL * 2;
  const screenHeight = H - BEZEL * 2;
  add(panel(screenWidth, screenHeight, R - BEZEL, 28), display, 0, 0, front + SKIN * 2);
  add(panel(W - EDGE * 1.5, H - EDGE * 1.5, R - EDGE * 0.75, 28), glare, 0, 0, front + SKIN * 3).renderOrder = 2;
  // Earpiece: a slit in the top bezel.
  add(panel(9, 0.42, 0.21, 4), hole, 0, H / 2 - BEZEL * 0.52, front + SKIN * 2);

  // Back.
  const back = -D / 2;
  const backPanel = add(panel(W - EDGE * 1.5, H - EDGE * 1.5, R - EDGE * 0.75, 28), backGlass, 0, 0, back - SKIN);
  backPanel.rotation.y = Math.PI;

  // The logo's nine dots, inlaid: two columns light, the third yellow over grey.
  const dot = keep(new CircleGeometry(1.55, 28));
  const pitch = 5.1;
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 3; column++) {
      const material = column < 2 ? dotLight : row === 0 ? dotYellow : dotGrey;
      const mesh = new Mesh(dot, material);
      // Seen from behind, x runs the other way.
      mesh.position.set(-(column - 1) * pitch, (1 - row) * pitch - 6, back - SKIN * 2);
      mesh.rotation.y = Math.PI;
      phone.add(mesh);
    }
  }

  // Camera island: a raised plate in the top corner (top left from behind), three lenses and a flash.
  const island = new Group();
  const plate = 33;
  island.position.set(W / 2 - 4.6 - plate / 2, H / 2 - 4.6 - plate / 2, back);
  island.rotation.y = Math.PI;
  phone.add(island);
  const rise = 1.5;
  const plateMesh = new Mesh(keep(slab(plate, plate, 9.5, rise, 0.55, 14)), backGlass);
  island.add(plateMesh);
  const ringGeometry = keep(new CylinderGeometry(7.1, 7.1, 1.5, 48).rotateX(Math.PI / 2));
  const glassGeometry = keep(new CylinderGeometry(5.9, 5.9, 1.62, 48).rotateX(Math.PI / 2));
  const irisGeometry = keep(new RingGeometry(1.7, 3.9, 40));
  const pupilGeometry = keep(new CircleGeometry(1.7, 28));
  const lens = (x: number, y: number) => {
    const group = new Group();
    group.position.set(x, y, rise);
    group.add(new Mesh(ringGeometry, band).translateZ(0.75));
    group.add(new Mesh(glassGeometry, lensGlass).translateZ(0.81));
    group.add(new Mesh(irisGeometry, lensIris).translateZ(1.64));
    group.add(new Mesh(pupilGeometry, hole).translateZ(1.64));
    island.add(group);
  };
  // In the island's own frame (seen from behind): two lenses stacked on the left, one on the right.
  lens(-8, 8);
  lens(-8, -8);
  lens(8, 0);
  const flash = new Mesh(keep(new CylinderGeometry(2.3, 2.3, 0.4, 28).rotateX(Math.PI / 2)), own(new MeshStandardMaterial({ color: 0xf2ead2, metalness: 0, roughness: 0.5 })));
  flash.position.set(8.4, 10.6, rise + 0.2);
  island.add(flash);
  const sensor = new Mesh(keep(new CircleGeometry(1.25, 20)), hole);
  sensor.position.set(8.4, -10.8, rise + SKIN);
  island.add(sensor);

  // Side keys stand a little proud of the band. The power key is the yellow one.
  const keyGeometry = (length: number) => keep(slab(length, 3.1, 1.5, 1.3, 0.3, 6));
  const sideKey = (length: number, y: number, side: 1 | -1, material: Material) => {
    const mesh = new Mesh(keyGeometry(length), material);
    // The slab lies in xy standing along z: turn it to stand along x, its length along y.
    mesh.rotation.set(0, (side * Math.PI) / 2, Math.PI / 2, 'YXZ');
    mesh.position.set(side * (W / 2 - 0.75), y, 0);
    phone.add(mesh);
  };
  sideKey(15.5, H * 0.135, 1, key);
  sideKey(6.5, H * 0.3, -1, bandDark);
  sideKey(10.5, H * 0.215, -1, bandDark);
  sideKey(10.5, H * 0.125, -1, bandDark);

  // Bottom edge: the port, and a row of speaker holes either side.
  const bottom = -H / 2 - SKIN;
  const port = add(panel(8.6, 2.7, 1.35, 8), hole, 0, bottom, 0);
  port.rotation.x = Math.PI / 2;
  const grille = keep(new CircleGeometry(0.62, 14));
  for (const x of [-21.5, -19, -16.5, -14, 14, 16.5, 19, 21.5, 24]) {
    const mesh = new Mesh(grille, hole);
    mesh.position.set(x, bottom, 0);
    mesh.rotation.x = Math.PI / 2;
    phone.add(mesh);
  }

  const object = new Group();
  phone.scale.setScalar(PHONE_UNITS / H);
  object.add(phone);

  return {
    object,
    setScreen(texture) {
      if (display.map === texture) return;
      // A material compiled without a map needs recompiling to take one, and the other way round.
      if (!display.map !== !texture) display.needsUpdate = true;
      display.map = texture;
      display.color.set(texture ? 0xffffff : 0x0a0a0a);
    },
    setStudio(texture) {
      // A material only scales the environment it is given itself, not the scene's.
      glare.envMap = texture;
      glare.needsUpdate = true;
    },
    dispose() {
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
