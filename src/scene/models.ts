import * as T from "three";

// Extrude the complete gable profile so the two slopes share a single ridge.
// Snow starts at the top of the timber and projects beyond the fascia.
function roofLayer(halfWidth: number, depth: number, thickness: number) {
  const shape = new T.Shape();
  shape.moveTo(-halfWidth, -halfWidth);
  shape.lineTo(0, 0);
  shape.lineTo(halfWidth, -halfWidth);
  shape.lineTo(halfWidth, thickness - halfWidth);
  shape.lineTo(0, thickness);
  shape.lineTo(-halfWidth, thickness - halfWidth);
  shape.closePath();
  return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(
    0,
    0,
    -depth / 2,
  );
}
const roofBase = 3.07,
  fascia = 0.22;
// Alternate branch tips and shallow notches on one shared low-poly tier.
function pineTier() {
  const geo = new T.ConeGeometry(1, 1, 12, 1, false).toNonIndexed();
  const vertices = geo.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      z = vertices.getZ(i);
    if (x * x + z * z < 0.9) continue;
    const notch = Math.round((Math.atan2(x, z) * 6) / Math.PI) % 2 !== 0;
    if (notch) vertices.setXYZ(i, x * 0.86, -0.39, z * 0.86);
  }
  geo.computeVertexNormals();
  return geo;
}
// Point an actual mesh vertex at the branch so the contact isn't just
// between the ornament's bounding sphere and the tree.
function ornamentGeometry() {
  const geo = new T.DodecahedronGeometry(1);
  const rear = new T.Vector3()
    .fromBufferAttribute(geo.attributes.position, 0)
    .normalize();
  return geo.applyQuaternion(
    new T.Quaternion().setFromUnitVectors(rear, new T.Vector3(0, 0, -1)),
  );
}
const geometries = {
  ornament: ornamentGeometry(),
  pine: pineTier(),
  roof: roofLayer(1.7, 3.16, fascia),
  roofSnow: roofLayer(1.76, 3.26, 0.19),
  box: new T.BoxGeometry(),
  ball: new T.DodecahedronGeometry(1),
  rock: new T.IcosahedronGeometry(1),
  cone: new T.ConeGeometry(1, 1, 9),
  log: new T.CylinderGeometry(1, 1, 1, 9),
  plane: new T.PlaneGeometry(),
};
type Shape = keyof typeof geometries;
type Point = [number, number, number];
const matte = new T.MeshLambertMaterial({ flatShading: true });
const lit = new T.MeshBasicMaterial();
function gradient() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!,
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "white");
  g.addColorStop(0.26, "#ffffff88");
  g.addColorStop(1, "#ffffff00");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(canvas);
}
export const glow = gradient();
const shade = new T.MeshBasicMaterial({
  map: glow,
  transparent: true,
  depthWrite: false,
  opacity: 0.67,
});
const halo = new T.SpriteMaterial({
  map: glow,
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  color: 0xff952f,
  opacity: 0.66,
});
export function builder() {
  const group = new T.Group();
  const batches = new Map<
    string,
    { shape: Shape; material: T.Material; entries: [T.Matrix4, T.Color][] }
  >();
  let frame = new T.Matrix4();
  function add(
    shape: Shape,
    color: string,
    p: Point,
    size: Point,
    r: Point = [0, 0, 0],
    material: T.Material = matte,
  ) {
    const key = shape + material.id;
    if (!batches.has(key)) batches.set(key, { shape, material, entries: [] });
    const m = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(...r))
      .scale(new T.Vector3(...size))
      .setPosition(...p);
    batches.get(key)!.entries.push([m.premultiply(frame), new T.Color(color)]);
  }
  function origin(x = 0, z = 0, a = 0, y = 0, pitch = 0, roll = 0) {
    frame = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(pitch, a, roll, "YXZ"))
      .setPosition(x, y, z);
  }
  function shadow(
    x: number,
    z: number,
    w: number,
    d: number,
    color = "#334677",
  ) {
    add("plane", color, [x, 0.014, z], [w, d, 1], [-Math.PI / 2, 0, 0], shade);
  }
  function light(x: number, y: number, z: number, s: number) {
    const sprite = new T.Sprite(halo);
    sprite.position.set(x, y, z).applyMatrix4(frame);
    sprite.scale.setScalar(s);
    group.add(sprite);
  }
  function finish() {
    for (const { shape, material, entries } of batches.values()) {
      const mesh = new T.InstancedMesh(
        geometries[shape],
        material,
        entries.length,
      );
      entries.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, c);
      });
      group.add(mesh);
    }
    return group;
  }
  return { add, origin, shadow, light, finish };
}
export function random(seed: number) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
export function village() {
  const { add, origin, shadow, light, finish } = builder(),
    rand = random(36);
  const ice = "#d6ecff",
    wood = "#743f33",
    gold = "#ffda7a";
  add("log", "#bdd7fa", [0, -0.25, 0], [42, 0.5, 42]);
  for (let i = 0; i < 42; i++) {
    const a = i * 2.4,
      x = Math.sin(a) * 33,
      z = Math.cos(a) * 33,
      h = 3 + rand() * 4;
    add("cone", "#516baf", [x, h / 2, z], [9, h, 9]);
    add("cone", "#c3dcff", [x, h * 0.8, z], [3.7, h * 0.42, 3.7]);
  }
  const variety = random(81);
  const needles = ["#134757", "#14574f", "#1e505c", "#156054"];
  function pine(x: number, z: number, h: number) {
    const width = 0.92 + variety() * 0.17,
      spin = variety() * Math.PI,
      lean = (variety() - 0.5) * 0.055;
    const green = needles[Math.floor(variety() * needles.length)];
    add("log", wood, [x, 0.2, z], [0.09, 0.6, 0.09]);
    for (let j = 0; j < 3; j++) {
      const y = h * (0.36 + 0.205 * j),
        w = h * (0.265 - 0.047 * j) * width;
      const center = x + lean * y;
      const rotation: Point = [0, spin + j * 0.57, 0];
      add("pine", green, [center, y, z], [w, h * 0.52, w], rotation);
      add(
        "pine",
        ice,
        [center, y + h * (0.068 + variety() * 0.016), z],
        [w * 0.925, h * 0.45, w * 0.925],
        rotation,
      );
    }
    shadow(x, z, h * 0.86, h * 0.45);
  }
  for (let i = 0; i < 135; i++) {
    const a = i * 2.4,
      r = 11 + rand() * 18;
    pine(Math.sin(a) * r, Math.cos(a) * r, 1.55 + rand() * 3.1);
  }
  for (const side of [-1, 1]) {
    for (const [x, z, h] of [
      [6, -2, 4.1],
      [7, 1, 5],
      [5, 2, 2.6],
      [2.6, -7, 3.6],
      [7, -6, 5.2],
      [1.45, -9, 2.5],
      [8, -9, 4],
    ])
      pine(side * x, z, h);
    origin(side * 4.55, side === 1 ? -5.9 : -4.8, -side * 0.38);
    shadow(0, 0, 6, 5);
    add(
      "box",
      side === 1 ? "#914b3c" : "#b25b3c",
      [0, 0.86, 0],
      [2.85, 1.72, 2.45],
    );
    for (let i = 0; i < 8; i++)
      add("box", wood, [0, 0.08 + i * 0.21, 0], [2.94, 0.045, 2.53]);
    add("box", wood, [0, 1.68, 0], [1.98, 1.98, 2.42], [0, 0, Math.PI / 4]);
    add("roof", "#602e31", [0, roofBase, 0], [1, 1, 1]);
    add("roofSnow", ice, [0, roofBase + fascia, 0], [1, 1, 1]);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 6; j++)
        add(
          "ball",
          j % 2 ? "#ff8047" : gold,
          [
            s * (0.16 + j * 0.28),
            roofBase + fascia / 2 - (0.16 + j * 0.28),
            1.612,
          ],
          [0.055, 0.066, 0.055],
          undefined,
          lit,
        );
    }
    add("box", wood, [0.85, 2.87, -0.6], [0.43, 1.3, 0.52]);
    add("box", ice, [0.85, 3.54, -0.6], [0.55, 0.14, 0.61]);
    add("box", "#512f32", [0, 0.66, 1.27], [0.6, 1.32, 0.11]);
    for (const [x, y] of [
      [-0.89, 0.89],
      [0.89, 0.89],
      [0, 2.12],
    ]) {
      add("box", gold, [x, y, 1.31], [0.49, 0.57, 0.07], undefined, lit);
      add("box", wood, [x, y, 1.36], [0.05, 0.62, 0.05]);
      add("box", wood, [x, y, 1.36], [0.56, 0.05, 0.05]);
      light(x, y, 1.49, 1.52);
    }
    origin();
    for (let i = 0; i < 6; i++) {
      origin(side * (2.35 + i * 0.94), -1.35 + i * 0.48, -side * 0.47);
      add("box", wood, [0, 0.39, 0], [0.16, 0.78, 0.16]);
      add("ball", ice, [0, 0.8, 0], [0.15, 0.084, 0.15]);
      for (const y of [0.26, 0.57])
        add("box", "#9c5f42", [side * 0.53, y, 0], [1.08, 0.105, 0.09]);
      add("box", ice, [side * 0.53, 0.64, 0], [1.09, 0.045, 0.11]);
    }
    origin(side * 3.45, 1.48);
    shadow(0, 0, 1.6, 0.8);
    add("log", "#402e38", [0, 0.82, 0], [0.064, 1.64, 0.064]);
    add("log", "#31273b", [0, 0.18, 0], [0.14, 0.36, 0.14]);
    add("box", gold, [0, 1.68, 0], [0.28, 0.43, 0.28], undefined, lit);
    for (const x of [-0.15, 0.15])
      for (const z of [-0.15, 0.15])
        add("box", "#362338", [x, 1.68, z], [0.035, 0.45, 0.035]);
    add("cone", "#35283e", [0, 2, 0], [0.36, 0.27, 0.36]);
    add("cone", ice, [0, 2.06, 0], [0.32, 0.21, 0.32]);
    light(0, 1.68, 0.23, 1.7);
    shadow(0, 0, 3, 3, "#ffcc81");
    origin();
  }
  for (let i = 0; i < 110; i++) {
    const x = (rand() - 0.5) * 18,
      z = rand() * 13 - 8,
      s = 0.1 + rand() * 0.48;
    if (Math.hypot(x, z) < 2.2) continue;
    if (i % 4 === 0)
      add("rock", "#657299", [x, 0.04, z], [s, s * 0.64, s * 0.86]);
    add(
      "ball",
      ice,
      [x, i % 4 === 0 ? s * 0.39 : 0, z],
      [s * 1.14, s * 0.31, s],
    );
  }
  shadow(0, 0, 5, 3);
  return finish();
}
