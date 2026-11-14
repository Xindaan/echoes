// Units: metres, seconds, radians. Positive y points down in this 2D section.
export const SOUND_SPEED = 1500;
export const MAX_RANGE = 2900;
export const WORLD_WIDTH = 3200;
export const WORLD_HEIGHT = 1800;
export const DEG = Math.PI / 180;
const EPS = 1e-8;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
const cross = (a, b) => a.x * b.y - a.y * b.x;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });

export function seededRandom(seed) {
  let hash = 2166136261;
  for (const c of String(seed)) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return () => {
    hash += 0x6D2B79F5;
    let n = Math.imul(hash ^ hash >>> 15, 1 | hash);
    n ^= n + Math.imul(n ^ n >>> 7, 61 | n);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

export function polygon(id, kind, points, strength = 1) {
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  return { id, kind, points, strength,
    // A deliberately simple, dimensionless target-size proxy; not target strength in dB.
    size: Math.max(1, Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))) };
}

export function transformPoints(points, x, y, sx = 1, sy = sx, angle = 0) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return points.map(([px, py]) => ({ x: x + px * sx * c - py * sy * s, y: y + px * sx * s + py * sy * c }));
}

export function createWorld(seed = 'NAUTILUS-07') {
  const random = seededRandom(seed);
  const jitter = n => (random() - 0.5) * n;
  const terrain = polygon('terrain', 'terrain', [
    [0, 1370], [220, 1340], [490, 1360], [800, 1280], [1120, 1340],
    [1420, 1270], [1700, 1300], [1940, 1170], [2080, 1150],
    [2220, 1580], [2460, 1720], [2680, 1550], [2800, 1200],
    [3010, 1160], [3200, 1220], [3200, 1900], [0, 1900]
  ].map(([x, y], i) => ({ x, y: i > 14 ? y : y + jitter(80) })), 0.85);
  const rx = 1470 + jitter(180), ry = 1050 + jitter(60);
  const rockPoints = Array.from({ length: 15 }, (_, i) => {
    const a = i / 15 * Math.PI * 2;
    const radius = 0.88 + random() * 0.17;
    return { x: rx + Math.cos(a) * 230 * radius, y: ry + Math.sin(a) * 245 * radius };
  });
  const rock = polygon('rock', 'rock', rockPoints, 1);
  const fishShape = [[-1, 0], [-1.6, -.7], [-1.35, 0], [-1.6, .7], [-1, .15], [0, .5], [1.3, 0], [0, -.5]];
  const shoalX = 1130 + jitter(180), shoalY = 490 + jitter(150);
  const fish = Array.from({ length: 27 }, (_, i) => polygon(`fish-${i}`, 'fish',
    transformPoints(fishShape, shoalX + jitter(320), shoalY + jitter(175), 9 + random() * 5, 8, -.12), .6));
  const target = polygon('target', 'target', transformPoints([
    [-1.5, 0], [-.7, -.35], [-.35, -.82], [.1, -.38], [.75, -.22],
    [1.65, -.8], [1.08, -.16], [1.9, -.25], [1.2, .07], [1.8, .6],
    [.85, .25], [.2, .4], [-.35, .8], [-.65, .35]
  ], 2350 + jitter(240), 730 + jitter(200), 50, 55, -.3), .9);
  return { seed: String(seed), width: WORLD_WIDTH, height: WORLD_HEIGHT,
    spawn: { x: 480, y: 780, angle: 0 }, objects: [terrain, rock, ...fish, target] };
}

export function raySegment(origin, direction, a, b) {
  const edge = sub(b, a), offset = sub(a, origin);
  const denominator = cross(direction, edge);
  if (Math.abs(denominator) < EPS) return null;
  const distance = cross(offset, edge) / denominator;
  const u = cross(offset, direction) / denominator;
  if (distance <= EPS || u < -EPS || u > 1 + EPS) return null;
  return distance;
}

export function castRay(world, origin, angle, maxRange = MAX_RANGE) {
  const direction = { x: Math.cos(angle), y: Math.sin(angle) };
  let nearest = null;
  for (const object of world.objects) {
    for (let edge = 0; edge < object.points.length; edge++) {
      const a = object.points[edge], b = object.points[(edge + 1) % object.points.length];
      const distance = raySegment(origin, direction, a, b);
      if (distance !== null && distance <= maxRange && (!nearest || distance < nearest.distance)) {
        nearest = { distance, x: origin.x + direction.x * distance,
          y: origin.y + direction.y * distance, object, edge };
      }
    }
  }
  return nearest;
}

export function echoAmplitude(distance, size, strength = 1, angularOffset = 0, halfAperture = 1) {
  const sizeFactor = clamp(Math.sqrt(size / 100), .15, 2);
  const beamFactor = .3 + .7 * Math.cos(clamp(angularOffset / halfAperture, -1, 1) * Math.PI / 2) ** 2;
  return clamp(strength * sizeFactor * beamFactor / (1 + (distance / 550) ** 2), 0, 1);
}

export function createPulse(world, pose, { time = 0, id = 1, bearing = 0, aperture = 52 * DEG, maxRange = MAX_RANGE } = {}) {
  aperture = clamp(aperture, 8 * DEG, 120 * DEG);
  const origin = { x: pose.x, y: pose.y };
  const angle = wrapAngle(pose.angle + bearing);
  // <= 0.5 degree spacing, including the centre ray and both cone boundaries.
  const intervals = Math.ceil(aperture / (.5 * DEG) / 2) * 2;
  const raySpacing = aperture / intervals;
  const echoes = [];
  for (let i = 0; i <= intervals; i++) {
    const offset = -aperture / 2 + i * raySpacing;
    const rayAngle = wrapAngle(angle + offset);
    const hit = castRay(world, origin, rayAngle, maxRange);
    if (!hit) continue;
    const travelTime = 2 * hit.distance / SOUND_SPEED;
    echoes.push({ id: `${id}:${i}`, pulseId: id, origin: { ...origin },
      x: hit.x, y: hit.y, angle: rayAngle, relativeAngle: wrapAngle(rayAngle - pose.angle),
      distance: hit.distance, pathLength: 2 * hit.distance, travelTime,
      hitAt: time + hit.distance / SOUND_SPEED, returnAt: time + travelTime,
      emittedAt: time, raySpacing, amplitude: echoAmplitude(hit.distance, hit.object.size, hit.object.strength, offset, aperture / 2) });
  }
  echoes.sort((a, b) => a.returnAt - b.returnAt);
  return { id, origin, angle, aperture, emittedAt: time, endAt: time + 2 * maxRange / SOUND_SPEED,
    maxRange, echoes, cursor: 0 };
}

export function pointInPolygon(point, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i], b = points[j];
    if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function isNavigable(world, point) {
  return point.x >= 45 && point.x <= world.width - 45 && point.y >= 60 && point.y <= world.height - 35 &&
    !world.objects.some(o => (o.kind === 'rock' || o.kind === 'terrain') && pointInPolygon(point, o.points));
}

export class EchoSimulation {
  constructor(seed = 'NAUTILUS-07') { this.reset(seed); }
  reset(seed = this.world.seed) {
    this.world = createWorld(seed);
    this.pose = { ...this.world.spawn };
    this.time = 0;
    this.paused = false;
    this.timeScale = .5;
    this.bearing = 0;
    this.aperture = 52 * DEG;
    this.pulses = [];
    this.measurements = [];
    this.cells = new Map();
    this.clicks = 0;
    this.lastClickTime = -Infinity;
    this.blocked = false;
    this.lastReturned = null;
  }
  emit() {
    if (this.paused || this.time - this.lastClickTime < .16) return null;
    const pulse = createPulse(this.world, this.pose, { id: ++this.clicks, time: this.time,
      bearing: this.bearing, aperture: this.aperture });
    this.pulses.push(pulse);
    this.lastClickTime = this.time;
    return pulse;
  }
  advance(realDelta, controls = {}) {
    if (this.paused) return [];
    // The caller may step large deltas for tests. Motion is substepped to avoid tunnelling.
    const delta = Math.max(0, realDelta) * this.timeScale;
    const steps = Math.max(1, Math.ceil(delta / .02));
    this.blocked = false;
    if (controls.turn || controls.move) {
      for (let i = 0; i < steps; i++) {
        const dt = delta / steps;
        this.pose.angle = wrapAngle(this.pose.angle + (controls.turn || 0) * .95 * dt);
        const speed = (controls.move || 0) * 230;
        const candidate = { x: this.pose.x + Math.cos(this.pose.angle) * speed * dt,
          y: this.pose.y + Math.sin(this.pose.angle) * speed * dt };
        if (isNavigable(this.world, candidate)) Object.assign(this.pose, candidate);
        else this.blocked = true;
      }
    }
    this.time += delta;
    const returned = [];
    for (const pulse of this.pulses) {
      while (pulse.cursor < pulse.echoes.length && pulse.echoes[pulse.cursor].returnAt <= this.time) {
        const echo = pulse.echoes[pulse.cursor++];
        // Reconstruct from time-of-flight and recorded direction, without passing an object's contour.
        const distance = echo.travelTime * SOUND_SPEED / 2;
        returned.push({ ...echo, distance, x: echo.origin.x + Math.cos(echo.angle) * distance,
          y: echo.origin.y + Math.sin(echo.angle) * distance });
      }
    }
    returned.sort((a, b) => a.returnAt - b.returnAt);
    // This is the ONLY insertion point into observable map state. Across overlapping clicks,
    // acquisition order follows arrival time rather than emission order.
    for (const echo of returned) {
      this.measurements.push(echo);
      const cellKey = `${Math.round(echo.x / 8)},${Math.round(echo.y / 8)}`;
      const previous = this.cells.get(cellKey);
      this.cells.set(cellKey, { ...echo, count: (previous?.count || 0) + 1,
        firstReturnAt: previous?.firstReturnAt ?? echo.returnAt });
    }
    if (returned.length) this.lastReturned = returned.at(-1);
    this.pulses = this.pulses.filter(p => this.time <= p.endAt);
    return returned;
  }
  // Echo rendering receives an explicit projection with no world objects or future hits.
  getMapState() {
    return { width: this.world.width, height: this.world.height, time: this.time,
      pose: { ...this.pose }, bearing: this.bearing, aperture: this.aperture,
      cells: [...this.cells.values()], pulses: this.pulses.map(p => ({ id: p.id, origin: p.origin,
        angle: p.angle, aperture: p.aperture, emittedAt: p.emittedAt, maxRange: p.maxRange })) };
  }
}
