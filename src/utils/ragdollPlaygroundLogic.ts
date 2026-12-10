export type PlaygroundToolId =
  | 'grab'
  | 'impulse'
  | 'rope'
  | 'bomb'
  | 'freeze'
  | 'heal';

export type PlaygroundSpawnKind =
  | 'ragdoll'
  | 'crate'
  | 'barrel'
  | 'spring'
  | 'anvil'
  | 'fan';

export interface PlaygroundPoint {
  id: string;
  x: number;
  y: number;
  oldX: number;
  oldY: number;
  radius: number;
  mass: number;
  pinned?: boolean;
  frozen?: boolean;
  entityId: string;
  part:
    | 'head'
    | 'neck'
    | 'chest'
    | 'pelvis'
    | 'handL'
    | 'handR'
    | 'elbowL'
    | 'elbowR'
    | 'kneeL'
    | 'kneeR'
    | 'footL'
    | 'footR'
    | 'prop';
}

export interface PlaygroundStick {
  id: string;
  a: string;
  b: string;
  length: number;
  stiffness: number;
  kind: 'limb' | 'posture' | 'rope' | 'brace';
  entityId?: string;
  broken?: boolean;
}

export interface PlaygroundRagdoll {
  id: string;
  name: string;
  shirtColor: string;
  pantsColor: string;
  health: number;
  maxHealth: number;
  knockedOut: boolean;
  hitFlash: number;
  pointIds: {
    head: string;
    neck: string;
    chest: string;
    pelvis: string;
    elbowL: string;
    handL: string;
    elbowR: string;
    handR: string;
    kneeL: string;
    footL: string;
    kneeR: string;
    footR: string;
  };
}

export interface PlaygroundProp {
  id: string;
  kind: Exclude<PlaygroundSpawnKind, 'ragdoll'>;
  pointId: string;
  width: number;
  height: number;
  angle: number;
  angVel?: number;
  exploded?: boolean;
  fuseTimer?: number;
  active?: boolean;
}

export interface PlaygroundParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface PlaygroundWorld {
  width: number;
  height: number;
  gravity: number;
  gravityEnabled: boolean;
  slowMo: boolean;
  paused: boolean;
  points: PlaygroundPoint[];
  sticks: PlaygroundStick[];
  ragdolls: PlaygroundRagdoll[];
  props: PlaygroundProp[];
  particles: PlaygroundParticle[];
  shake: number;
  hitstop: number;
  nextId: number;
  totalInteractions: number;
}

const SHIRT_PALETTE = ['#2563EB', '#059669', '#D97706', '#DB2777', '#7C3AED', '#0891B2'];
const PANTS_PALETTE = ['#1E293B', '#334155', '#27272A', '#1E3A5F'];

export function createPlaygroundWorld(width = 960, height = 540): PlaygroundWorld {
  const world: PlaygroundWorld = {
    width,
    height,
    gravity: 1180,
    gravityEnabled: true,
    slowMo: false,
    paused: false,
    points: [],
    sticks: [],
    ragdolls: [],
    props: [],
    particles: [],
    shake: 0,
    hitstop: 0,
    nextId: 1,
    totalInteractions: 0,
  };
  spawnRagdoll(world, Math.round(width * 0.36), Math.round(height * 0.45));
  spawnProp(world, 'crate', Math.round(width * 0.62), Math.round(height * 0.65));
  spawnProp(world, 'barrel', Math.round(width * 0.72), Math.round(height * 0.65));
  spawnProp(world, 'spring', Math.round(width * 0.2), Math.round(height * 0.85));
  return world;
}

function uid(world: PlaygroundWorld, prefix: string): string {
  const id = `${prefix}_${world.nextId}`;
  world.nextId += 1;
  return id;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function spawnRagdoll(world: PlaygroundWorld, cx: number, cy: number): PlaygroundRagdoll {
  const entityId = uid(world, 'rag');
  const idx = world.ragdolls.length;
  const makePt = (
    part: PlaygroundPoint['part'],
    dx: number,
    dy: number,
    radius: number,
    mass: number
  ): PlaygroundPoint => {
    const pt: PlaygroundPoint = {
      id: uid(world, 'pt'),
      x: cx + dx,
      y: cy + dy,
      oldX: cx + dx,
      oldY: cy + dy,
      radius,
      mass,
      entityId,
      part,
    };
    world.points.push(pt);
    return pt;
  };

  const head = makePt('head', 0, -56, 15, 1.2);
  const neck = makePt('neck', 0, -35, 8, 1.0);
  const chest = makePt('chest', 0, -15, 13, 2.0);
  const pelvis = makePt('pelvis', 0, 12, 12, 2.2);
  const elbowL = makePt('elbowL', -24, -22, 7, 0.75);
  const handL = makePt('handL', -42, -6, 7, 0.65);
  const elbowR = makePt('elbowR', 24, -22, 7, 0.75);
  const handR = makePt('handR', 42, -6, 7, 0.65);
  const kneeL = makePt('kneeL', -12, 42, 8, 1.0);
  const footL = makePt('footL', -14, 72, 8, 0.9);
  const kneeR = makePt('kneeR', 12, 42, 8, 1.0);
  const footR = makePt('footR', 14, 72, 8, 0.9);

  const link = (
    a: PlaygroundPoint,
    b: PlaygroundPoint,
    kind: PlaygroundStick['kind'] = 'limb',
    stiffness = 0.94
  ) => {
    world.sticks.push({
      id: uid(world, 'st'),
      a: a.id,
      b: b.id,
      length: dist(a.x, a.y, b.x, b.y),
      stiffness,
      kind,
      entityId,
    });
  };

  // Structural skeleton
  link(head, neck, 'limb', 0.97);
  link(neck, chest, 'limb', 0.97);
  link(chest, pelvis, 'limb', 0.97);
  link(neck, elbowL, 'limb', 0.92);
  link(elbowL, handL, 'limb', 0.92);
  link(neck, elbowR, 'limb', 0.92);
  link(elbowR, handR, 'limb', 0.92);
  link(pelvis, kneeL, 'limb', 0.94);
  link(kneeL, footL, 'limb', 0.94);
  link(pelvis, kneeR, 'limb', 0.94);
  link(kneeR, footR, 'limb', 0.94);

  // Articulated posture braces (prevents noodle collapse & preserves realistic torso/hip structure)
  link(head, chest, 'posture', 0.42);
  link(neck, pelvis, 'posture', 0.52);
  link(chest, kneeL, 'posture', 0.16);
  link(chest, kneeR, 'posture', 0.16);
  link(kneeL, kneeR, 'posture', 0.14);
  link(elbowL, elbowR, 'posture', 0.08);

  const ragdoll: PlaygroundRagdoll = {
    id: entityId,
    name: `Boneco #${idx + 1}`,
    shirtColor: SHIRT_PALETTE[idx % SHIRT_PALETTE.length],
    pantsColor: PANTS_PALETTE[idx % PANTS_PALETTE.length],
    health: 100,
    maxHealth: 100,
    knockedOut: false,
    hitFlash: 0,
    pointIds: {
      head: head.id,
      neck: neck.id,
      chest: chest.id,
      pelvis: pelvis.id,
      elbowL: elbowL.id,
      handL: handL.id,
      elbowR: elbowR.id,
      handR: handR.id,
      kneeL: kneeL.id,
      footL: footL.id,
      kneeR: kneeR.id,
      footR: footR.id,
    },
  };
  world.ragdolls.push(ragdoll);
  return ragdoll;
}

export function spawnProp(
  world: PlaygroundWorld,
  kind: Exclude<PlaygroundSpawnKind, 'ragdoll'>,
  x: number,
  y: number
): PlaygroundProp {
  const id = uid(world, 'prop');
  const specs: Record<
    Exclude<PlaygroundSpawnKind, 'ragdoll'>,
    { w: number; h: number; r: number; mass: number; pinned?: boolean }
  > = {
    crate: { w: 46, h: 46, r: 23, mass: 2.8 },
    barrel: { w: 36, h: 52, r: 22, mass: 2.2 },
    spring: { w: 58, h: 22, r: 22, mass: 5.0, pinned: true },
    anvil: { w: 52, h: 36, r: 24, mass: 9.0 },
    fan: { w: 46, h: 46, r: 23, mass: 4.5, pinned: true },
  };
  const spec = specs[kind];
  const pt: PlaygroundPoint = {
    id: uid(world, 'pt'),
    x,
    y,
    oldX: x,
    oldY: y,
    radius: spec.r,
    mass: spec.mass,
    pinned: spec.pinned,
    entityId: id,
    part: 'prop',
  };
  world.points.push(pt);
  const prop: PlaygroundProp = {
    id,
    kind,
    pointId: pt.id,
    width: spec.w,
    height: spec.h,
    angle: 0,
    angVel: 0,
    active: kind === 'fan' || kind === 'spring',
  };
  world.props.push(prop);
  return prop;
}

export function findNearestPoint(
  world: PlaygroundWorld,
  x: number,
  y: number,
  maxDist = 42
): PlaygroundPoint | null {
  let best: PlaygroundPoint | null = null;
  let bestD = maxDist;
  for (const p of world.points) {
    const d = dist(x, y, p.x, p.y);
    if (d <= bestD + p.radius * 0.4) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function addRopeConnection(
  world: PlaygroundWorld,
  pointAId: string,
  pointBId: string
): PlaygroundStick | null {
  if (pointAId === pointBId) return null;
  const a = world.points.find((p) => p.id === pointAId);
  const b = world.points.find((p) => p.id === pointBId);
  if (!a || !b) return null;
  const stick: PlaygroundStick = {
    id: uid(world, 'rope'),
    a: a.id,
    b: b.id,
    length: Math.max(16, dist(a.x, a.y, b.x, b.y)),
    stiffness: 0.85,
    kind: 'rope',
  };
  world.sticks.push(stick);
  world.totalInteractions += 1;
  return stick;
}

export function toggleFreezeAt(world: PlaygroundWorld, x: number, y: number): boolean {
  const nearest = findNearestPoint(world, x, y, 48);
  if (!nearest) return false;
  const targetFrozen = !nearest.frozen;
  for (const p of world.points) {
    if (p.entityId === nearest.entityId) {
      p.frozen = targetFrozen;
      p.oldX = p.x;
      p.oldY = p.y;
    }
  }
  world.totalInteractions += 1;
  return true;
}

export function healRagdollAt(world: PlaygroundWorld, x: number, y: number): boolean {
  const nearest = findNearestPoint(world, x, y, 56);
  if (!nearest) return false;
  const rag = world.ragdolls.find((r) => r.id === nearest.entityId);
  if (!rag) return false;
  rag.health = rag.maxHealth;
  rag.knockedOut = false;
  rag.hitFlash = 0;
  for (const st of world.sticks) {
    if (st.entityId === rag.id) st.broken = false;
  }
  spawnParticles(world, nearest.x, nearest.y, 12, '#34D399', 150);
  world.totalInteractions += 1;
  return true;
}

export function spawnParticles(
  world: PlaygroundWorld,
  x: number,
  y: number,
  count: number,
  color: string,
  speed = 240
) {
  for (let i = 0; i < count; i++) {
    if (world.particles.length >= 180) {
      world.particles.shift();
    }
    const angle = (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.5;
    const mag = speed * (0.35 + Math.random() * 0.85);
    const maxLife = 0.28 + Math.random() * 0.35;
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag - 40,
      life: maxLife,
      maxLife,
      size: 2.5 + Math.random() * 3.5,
      color,
    });
  }
}

export function applyExplosion(
  world: PlaygroundWorld,
  cx: number,
  cy: number,
  radius = 210,
  force = 24
): number {
  let affected = 0;
  const damagedEntities = new Set<string>();

  for (const p of world.points) {
    if (p.pinned || p.frozen) continue;
    const dx = p.x - cx;
    const dy = p.y - cy;
    const d = Math.hypot(dx, dy);
    if (d < radius) {
      const falloff = 1 - d / radius;
      const nx = d > 0.001 ? dx / d : 0;
      const ny = d > 0.001 ? dy / d : -1;
      const imp = (force * falloff) / Math.max(0.6, Math.sqrt(p.mass));
      p.oldX -= nx * imp;
      p.oldY -= (ny * imp - 4 * falloff);
      affected += 1;
      damagedEntities.add(p.entityId);
    }
  }

  for (const prop of world.props) {
    if (damagedEntities.has(prop.id)) {
      prop.angVel = (prop.angVel || 0) + (Math.random() - 0.5) * 14;
    }
  }

  for (const rag of world.ragdolls) {
    if (damagedEntities.has(rag.id)) {
      const chest = world.points.find((p) => p.id === rag.pointIds.chest);
      const d = chest ? dist(cx, cy, chest.x, chest.y) : radius;
      const dmg = Math.round(Math.max(8, (1 - Math.min(1, d / radius)) * 48));
      rag.health = Math.max(0, rag.health - dmg);
      rag.hitFlash = 0.2;
      if (rag.health <= 0) rag.knockedOut = true;
    }
  }

  // Chain-detonate nearby explosive barrels
  for (const prop of world.props) {
    if (prop.kind !== 'barrel' || prop.exploded) continue;
    const pt = world.points.find((p) => p.id === prop.pointId);
    if (pt && dist(cx, cy, pt.x, pt.y) < radius * 0.78) {
      prop.fuseTimer = 0.08;
    }
  }

  world.shake = Math.min(1, world.shake + 0.65);
  world.hitstop = Math.max(world.hitstop, 0.045);
  spawnParticles(world, cx, cy, 22, '#F97316', 320);
  spawnParticles(world, cx, cy, 12, '#FDE047', 220);
  world.totalInteractions += 1;
  return affected;
}

export function applyKineticPulse(
  world: PlaygroundWorld,
  cx: number,
  cy: number,
  dirX = 0,
  dirY = -1
): number {
  let hits = 0;
  for (const p of world.points) {
    if (p.pinned || p.frozen) continue;
    const dx = p.x - cx;
    const dy = p.y - cy;
    const d = Math.hypot(dx, dy);
    if (d < 130) {
      const falloff = 1 - d / 130;
      const nx = d > 1 ? dx / d : dirX;
      const ny = d > 1 ? dy / d : dirY;
      p.oldX -= (nx * 14 + dirX * 8) * falloff;
      p.oldY -= (ny * 14 + dirY * 8) * falloff;
      hits += 1;
    }
  }
  spawnParticles(world, cx, cy, 10, '#38BDF8', 210);
  world.shake = Math.min(1, world.shake + 0.22);
  world.totalInteractions += 1;
  return hits;
}

function resolveCirclePairCollision(
  a: PlaygroundPoint,
  b: PlaygroundPoint,
  restitution: number,
  applyDamageCb?: (impactSpeed: number) => void
) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = a.radius + b.radius;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist) return;

  const d = Math.sqrt(distSq) || 0.0001;
  const nx = dx / d;
  const ny = dy / d;
  const overlap = minDist - d;

  const aFixed = Boolean(a.pinned || a.frozen);
  const bFixed = Boolean(b.pinned || b.frozen);
  if (aFixed && bFixed) return;

  const totalMass = a.mass + b.mass;
  const aShare = aFixed ? 0 : bFixed ? 1 : b.mass / totalMass;
  const bShare = bFixed ? 0 : aFixed ? 1 : a.mass / totalMass;

  // Positional separation (solid non-interpenetration)
  a.x -= nx * overlap * aShare;
  a.y -= ny * overlap * aShare;
  b.x += nx * overlap * bShare;
  b.y += ny * overlap * bShare;

  // Velocity impulse transfer along collision normal
  const vax = a.x - a.oldX;
  const vay = a.y - a.oldY;
  const vbx = b.x - b.oldX;
  const vby = b.y - b.oldY;
  const rvx = vbx - vax;
  const rvy = vby - vay;
  const velAlongNormal = rvx * nx + rvy * ny;

  if (velAlongNormal < 0) {
    const j = -(1 + restitution) * velAlongNormal;
    if (!aFixed) {
      a.oldX += nx * j * aShare * 0.45;
      a.oldY += ny * j * aShare * 0.45;
    }
    if (!bFixed) {
      b.oldX -= nx * j * bShare * 0.45;
      b.oldY -= ny * j * bShare * 0.45;
    }
    if (applyDamageCb && Math.abs(velAlongNormal) > 9.5) {
      applyDamageCb(Math.abs(velAlongNormal));
    }
  }
}

export function stepPlaygroundWorld(world: PlaygroundWorld, rawDt: number): void {
  const dt = Math.min(Math.max(rawDt, 0.001), 0.035);
  world.shake = Math.max(0, world.shake - dt * 2.8);

  // Update visual particles even during hitstop
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 420 * dt;
  }

  for (const rag of world.ragdolls) {
    if (rag.hitFlash > 0) rag.hitFlash = Math.max(0, rag.hitFlash - dt);
  }

  if (world.paused) return;
  if (world.hitstop > 0) {
    world.hitstop = Math.max(0, world.hitstop - dt);
    return;
  }

  const totalSimDt = world.slowMo ? dt * 0.28 : dt;
  const pointMap = new Map<string, PlaygroundPoint>();
  for (const p of world.points) pointMap.set(p.id, p);
  const ragdollMap = new Map<string, PlaygroundRagdoll>();
  for (const r of world.ragdolls) ragdollMap.set(r.id, r);
  const propByEntity = new Map<string, PlaygroundProp>();
  for (const pr of world.props) propByEntity.set(pr.id, pr);

  // Check barrel fuse chain reactions
  const detonations: Array<{ x: number; y: number }> = [];
  for (const prop of world.props) {
    if (prop.kind === 'barrel' && !prop.exploded && prop.fuseTimer !== undefined) {
      prop.fuseTimer -= totalSimDt;
      if (prop.fuseTimer <= 0) {
        prop.exploded = true;
        const pt = pointMap.get(prop.pointId);
        if (pt) detonations.push({ x: pt.x, y: pt.y });
      }
    }
  }
  if (detonations.length > 0) {
    const explodedIds = new Set(world.props.filter((p) => p.exploded).map((p) => p.id));
    world.props = world.props.filter((p) => !p.exploded);
    world.points = world.points.filter((p) => !explodedIds.has(p.entityId));
    const remainingIds = new Set(world.points.map((p) => p.id));
    world.sticks = world.sticks.filter((s) => remainingIds.has(s.a) && remainingIds.has(s.b));
    for (const det of detonations) {
      applyExplosion(world, det.x, det.y, 220, 26);
    }
    return;
  }

  // 2 physics sub-steps per frame for high-speed stability & solid collisions
  const subSteps = 2;
  const simDt = totalSimDt / subSteps;
  const floorY = world.height - 26;
  const wallPad = 18;

  for (let sub = 0; sub < subSteps; sub++) {
    // Fan wind & spring bounce forces
    for (const prop of world.props) {
      const propPt = pointMap.get(prop.pointId);
      if (!propPt) continue;
      if (prop.kind === 'fan') {
        for (const p of world.points) {
          if (p.entityId === prop.id || p.pinned || p.frozen) continue;
          const dx = p.x - propPt.x;
          const dy = Math.abs(p.y - propPt.y);
          if (dx > 0 && dx < 340 && dy < 76) {
            const strength = ((1 - dx / 340) * 1.25) / subSteps;
            p.oldX -= strength;
            p.oldY += (Math.random() - 0.5) * 0.15;
          }
        }
      } else if (prop.kind === 'spring') {
        for (const p of world.points) {
          if (p.entityId === prop.id || p.pinned || p.frozen) continue;
          if (
            Math.abs(p.x - propPt.x) < prop.width * 0.65 &&
            Math.abs(p.y - (propPt.y - prop.height * 0.5)) < p.radius + 14
          ) {
            p.oldY = p.y + 13;
            if (sub === 0) spawnParticles(world, p.x, propPt.y - 10, 5, '#38BDF8', 130);
          }
        }
      }

      // Spin prop smoothly based on horizontal roll + angular damping
      if (!propPt.pinned && !propPt.frozen) {
        const vx = propPt.x - propPt.oldX;
        prop.angVel = (prop.angVel ?? 0) * 0.96 + vx * 0.008;
        prop.angle = (prop.angle + prop.angVel * simDt * 14) % (Math.PI * 2);
      }
    }

    // Verlet integration
    const gravStep = (world.gravityEnabled ? world.gravity : 0) * simDt * simDt;
    const damping = 0.995;
    for (const p of world.points) {
      if (p.pinned || p.frozen) {
        p.oldX = p.x;
        p.oldY = p.y;
        continue;
      }
      const vx = (p.x - p.oldX) * damping;
      const vy = (p.y - p.oldY) * damping;
      p.oldX = p.x;
      p.oldY = p.y;
      p.x += vx;
      p.y += vy + gravStep;
    }

    // Gentle upright balance for conscious ragdolls touching floor
    for (const rag of world.ragdolls) {
      if (rag.knockedOut) continue;
      const head = pointMap.get(rag.pointIds.head);
      const chest = pointMap.get(rag.pointIds.chest);
      const pelvis = pointMap.get(rag.pointIds.pelvis);
      const footL = pointMap.get(rag.pointIds.footL);
      const footR = pointMap.get(rag.pointIds.footR);
      if (head && chest && pelvis && footL && footR && !head.frozen && !pelvis.frozen) {
        const grounded = footL.y >= floorY - 14 || footR.y >= floorY - 14;
        if (grounded) {
          const lift = (world.slowMo ? 0.35 : 0.85) / subSteps;
          head.y -= lift;
          chest.y -= lift * 0.45;
          head.x += (pelvis.x - head.x) * 0.025;
        }
      }
    }

    // Constraint + Full Collision Solver (6 iterations per sub-step)
    for (let iter = 0; iter < 6; iter++) {
      // 1. Distance constraints
      for (const s of world.sticks) {
        if (s.broken) continue;
        const a = pointMap.get(s.a);
        const b = pointMap.get(s.b);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = ((s.length - d) / d) * s.stiffness;
        const aFixed = Boolean(a.pinned || a.frozen);
        const bFixed = Boolean(b.pinned || b.frozen);
        if (aFixed && bFixed) continue;

        const totalMass = a.mass + b.mass;
        const aRatio = aFixed ? 0 : bFixed ? 1 : b.mass / totalMass;
        const bRatio = bFixed ? 0 : aFixed ? 1 : a.mass / totalMass;
        a.x -= dx * diff * aRatio;
        a.y -= dy * diff * aRatio;
        b.x += dx * diff * bRatio;
        b.y += dy * diff * bRatio;
      }

      // 2. Full Entity-to-Entity Collisions (Ragdoll vs Ragdoll, Ragdoll vs Prop, Prop vs Prop, & Self Head-Limb)
      const pts = world.points;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j];
          const sameEntity = a.entityId === b.entityId;
          if (sameEntity) {
            // Only enforce self-collision between head and hands/feet so limbs don't pass through skull
            const isHeadLimb =
              (a.part === 'head' && (b.part === 'footL' || b.part === 'footR' || b.part === 'handL' || b.part === 'handR')) ||
              (b.part === 'head' && (a.part === 'footL' || a.part === 'footR' || a.part === 'handL' || a.part === 'handR'));
            if (!isHeadLimb) continue;
          }

          const restitution = a.part === 'prop' && b.part === 'prop' ? 0.42 : 0.25;
          resolveCirclePairCollision(a, b, restitution, (impactSpeed) => {
            if (iter !== 0 || sub !== 0) return;
            // High-speed slam damage to ragdolls & sparks
            const hitRagA = ragdollMap.get(a.entityId);
            const hitRagB = ragdollMap.get(b.entityId);
            const heavyMultiplier =
              a.mass > 4 || b.mass > 4 ? 2.4 : 1.0;
            const dmg = Math.round((impactSpeed - 8.5) * 1.6 * heavyMultiplier);
            if (dmg > 0) {
              if (hitRagA) {
                hitRagA.health = Math.max(0, hitRagA.health - dmg);
                hitRagA.hitFlash = 0.14;
                if (hitRagA.health <= 0) hitRagA.knockedOut = true;
              }
              if (hitRagB) {
                hitRagB.health = Math.max(0, hitRagB.health - dmg);
                hitRagB.hitFlash = 0.14;
                if (hitRagB.health <= 0) hitRagB.knockedOut = true;
              }
              spawnParticles(world, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5, 5, '#FDE047', 120);
            }

            // Slamming a TNT barrel hard triggers its fuse!
            const propA = propByEntity.get(a.entityId);
            const propB = propByEntity.get(b.entityId);
            if (impactSpeed > 13) {
              if (propA?.kind === 'barrel' && propA.fuseTimer === undefined) propA.fuseTimer = 0.1;
              if (propB?.kind === 'barrel' && propB.fuseTimer === undefined) propB.fuseTimer = 0.1;
            }
          });
        }
      }

      // 3. Wall & floor collision + impact damage
      for (const p of world.points) {
        if (p.pinned || p.frozen) continue;
        const vx = p.x - p.oldX;
        const vy = p.y - p.oldY;
        let impactSpeed = 0;

        if (p.y + p.radius > floorY) {
          p.y = floorY - p.radius;
          if (Math.abs(vy) > 2.5) impactSpeed = Math.max(impactSpeed, Math.abs(vy));
          p.oldY = p.y + vy * 0.26;
          p.oldX = p.x - vx * 0.82;
        } else if (p.y - p.radius < wallPad) {
          p.y = wallPad + p.radius;
          if (Math.abs(vy) > 3.5) impactSpeed = Math.max(impactSpeed, Math.abs(vy));
          p.oldY = p.y + vy * 0.35;
        }

        if (p.x - p.radius < wallPad) {
          p.x = wallPad + p.radius;
          if (Math.abs(vx) > 3.5) impactSpeed = Math.max(impactSpeed, Math.abs(vx));
          p.oldX = p.x + vx * 0.35;
        } else if (p.x + p.radius > world.width - wallPad) {
          p.x = world.width - wallPad - p.radius;
          if (Math.abs(vx) > 3.5) impactSpeed = Math.max(impactSpeed, Math.abs(vx));
          p.oldX = p.x + vx * 0.35;
        }

        if (iter === 0 && sub === 0 && impactSpeed > 10 && p.part !== 'prop') {
          const rag = ragdollMap.get(p.entityId);
          if (rag) {
            const dmg = Math.round((impactSpeed - 9.5) * 1.8);
            if (dmg > 0) {
              rag.health = Math.max(0, rag.health - dmg);
              rag.hitFlash = 0.14;
              if (rag.health <= 0) rag.knockedOut = true;
              spawnParticles(world, p.x, p.y, 4, '#CBD5E1', 95);
            }
          }
        }
      }
    }
  }
}

export function clearPlaygroundWorld(world: PlaygroundWorld): void {
  world.points = [];
  world.sticks = [];
  world.ragdolls = [];
  world.props = [];
  world.particles = [];
  world.shake = 0;
  world.hitstop = 0;
}
