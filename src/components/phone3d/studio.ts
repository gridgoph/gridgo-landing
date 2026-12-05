import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PMREMGenerator, PlaneGeometry, Scene, type Texture, type WebGLRenderer } from 'three';

/**
 * The light the phone is shot in, built here instead of downloaded: a dark
 * room with a few bright panels, baked once into an environment map on the
 * visitor's own GPU. There is no HDR file to host and nothing to fetch.
 *
 * The panels are placed for a phone seen from the front: a broad key above, a
 * tall strip either side that runs a highlight down the metal band, and one
 * small warm panel in GRIDGO yellow, low on the left.
 */
export function bakeStudio(renderer: WebGLRenderer): { texture: Texture; dispose(): void } {
  const room = new Scene();
  const geometries: (BoxGeometry | PlaneGeometry)[] = [];
  const materials: MeshBasicMaterial[] = [];
  let generator: PMREMGenerator | null = null;

  // The room and the generator are only needed for the bake. They are let go
  // when it is done, and equally if any step of it throws.
  try {
    const walls = new BoxGeometry(24, 16, 24);
    geometries.push(walls);
    const wallMaterial = new MeshBasicMaterial({ color: 0x0b0b0d, side: BackSide });
    materials.push(wallMaterial);
    room.add(new Mesh(walls, wallMaterial));

    /** A lit panel facing the middle of the room. `power` above 1 is what makes it a light. */
    const panel = (width: number, height: number, power: number, colour: number, x: number, y: number, z: number) => {
      const geometry = new PlaneGeometry(width, height);
      geometries.push(geometry);
      const material = new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(power) });
      materials.push(material);
      const mesh = new Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.lookAt(0, 0, 0);
      room.add(mesh);
    };

    // Key: wide and high, in front of the phone and above it.
    panel(13, 5.5, 9, 0xffffff, 0, 6.6, 6);
    // Fill: a big dim wall behind the camera, so the glass has something soft to mirror.
    panel(16, 9, 0.9, 0xf3f4f8, 0, 0.5, 11);
    // Strips: tall, narrow, either side. These draw the line of light down the band.
    panel(1.6, 11, 16, 0xffffff, -9.5, 1, 2.5);
    panel(1.3, 10, 9, 0xeef2ff, 9.5, 1.5, 1.5);
    // Rim from behind, so the edges separate from a dark page.
    panel(9, 3, 6, 0xffffff, 0, 5.5, -9);
    panel(1.2, 9, 7, 0xffffff, 8.5, 0, -7);
    // GRIDGO yellow, low and to the left.
    panel(4.5, 2.6, 7, 0xffde58, -7.5, -4.2, 5);
    // Floor bounce.
    panel(14, 8, 0.7, 0xffffff, 0, -7.5, 2);

    generator = new PMREMGenerator(renderer);
    const target = generator.fromScene(room, 0.035, 0.1, 60);
    return { texture: target.texture, dispose: () => target.dispose() };
  } finally {
    generator?.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }
}
