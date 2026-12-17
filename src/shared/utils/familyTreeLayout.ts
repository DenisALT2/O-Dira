import type { GenealogyMember, GenealogyRelation } from '../../core/types/vault';

export interface FamilyTreeNodeLayout {
  member: GenealogyMember;
  generation: number;
  x: number;
  y: number;
  width: number;
  height: number;
  partnerIds: string[];
  parentIds: string[];
  childIds: string[];
}

export interface FamilyTreeEdgeLayout {
  id: string;
  fromId: string;
  toId: string;
  kind: GenealogyRelation['kind'];
  label?: string;
  pathD: string;
  midX: number;
  midY: number;
}

export interface FamilyTreeGenerationBand {
  generation: number;
  label: string;
  y: number;
  height: number;
  count: number;
}

export interface FamilyTreeLayoutResult {
  nodes: FamilyTreeNodeLayout[];
  edges: FamilyTreeEdgeLayout[];
  generations: FamilyTreeGenerationBand[];
  width: number;
  height: number;
}

const NODE_W = 188;
const NODE_H = 82;
const PARTNER_GAP = 34;
const SIBLING_GAP = 42;
const ROW_STEP = 166;
const PAD_X = 96;
const PAD_Y = 72;

/**
 * Automatically computes a clean generational genealogy tree layout from
 * people and kinship relations (parent-child, adoption, unions, alliances),
 * styled like a structured timeline/cronologia with generation bands.
 */
export function computeAutoFamilyTreeLayout(
  people: GenealogyMember[],
  relations: GenealogyRelation[]
): FamilyTreeLayoutResult {
  if (people.length === 0) {
    return { nodes: [], edges: [], generations: [], width: 920, height: 480 };
  }

  const byId = new Map<string, GenealogyMember>();
  for (const p of people) byId.set(p.id, p);

  const parentsOf = new Map<string, Set<string>>();
  const childrenOf = new Map<string, Set<string>>();
  const partnersOf = new Map<string, Set<string>>();

  for (const p of people) {
    parentsOf.set(p.id, new Set());
    childrenOf.set(p.id, new Set());
    partnersOf.set(p.id, new Set());
  }

  const validRelations = relations.filter((r) => byId.has(r.fromId) && byId.has(r.toId) && r.fromId !== r.toId);

  for (const r of validRelations) {
    if (r.kind === 'filiacao' || r.kind === 'adocao') {
      childrenOf.get(r.fromId)?.add(r.toId);
      parentsOf.get(r.toId)?.add(r.fromId);
    } else if (r.kind === 'uniao') {
      partnersOf.get(r.fromId)?.add(r.toId);
      partnersOf.get(r.toId)?.add(r.fromId);
    }
  }

  // Compute automatic generation levels using topological propagation + union alignment
  const gen = new Map<string, number>();
  for (const p of people) {
    gen.set(p.id, 0);
  }

  // Relax parent -> child constraints and union equality up to N times (safe against cycles)
  const maxIters = Math.min(people.length + 4, 24);
  for (let iter = 0; iter < maxIters; iter++) {
    let changed = false;
    for (const r of validRelations) {
      if (r.kind === 'filiacao' || r.kind === 'adocao') {
        const gParent = gen.get(r.fromId) ?? 0;
        const gChild = gen.get(r.toId) ?? 0;
        if (gChild <= gParent) {
          gen.set(r.toId, gParent + 1);
          changed = true;
        }
      } else if (r.kind === 'uniao') {
        const gA = gen.get(r.fromId) ?? 0;
        const gB = gen.get(r.toId) ?? 0;
        if (gA !== gB) {
          const target = Math.max(gA, gB);
          gen.set(r.fromId, target);
          gen.set(r.toId, target);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  // Pull root parents down close to their children if they have no parents of their own
  for (const p of people) {
    const pParents = parentsOf.get(p.id)!;
    const pChildren = childrenOf.get(p.id)!;
    if (pParents.size === 0 && pChildren.size > 0) {
      const minChildGen = Math.min(...Array.from(pChildren).map((cid) => gen.get(cid) ?? 1));
      const ideal = Math.max(0, minChildGen - 1);
      if ((gen.get(p.id) ?? 0) < ideal) {
        gen.set(p.id, ideal);
        // Keep partners aligned
        for (const pid of partnersOf.get(p.id) || []) {
          if ((parentsOf.get(pid)?.size ?? 0) === 0) {
            gen.set(pid, ideal);
          }
        }
      }
    }
  }

  // Normalize min generation to 0
  const minGen = Math.min(...Array.from(gen.values()));
  if (minGen !== 0) {
    for (const [id, g] of gen.entries()) {
      gen.set(id, g - minGen);
    }
  }

  // Group people by generation
  const rows = new Map<number, GenealogyMember[]>();
  for (const p of people) {
    const g = gen.get(p.id) ?? 0;
    const list = rows.get(g) || [];
    list.push(p);
    rows.set(g, list);
  }

  const sortedGens = Array.from(rows.keys()).sort((a, b) => a - b);
  const posX = new Map<string, number>();
  const posY = new Map<string, number>();

  // Helper to group members in a row into union units so partners sit directly next to each other
  const buildRowUnits = (members: GenealogyMember[]): GenealogyMember[][] => {
    const placed = new Set<string>();
    const rowIdSet = new Set(members.map((m) => m.id));
    const units: GenealogyMember[][] = [];

    // Sort deterministically by average parent X (if known), then house, then name
    const sortScore = (m: GenealogyMember): number => {
      const pIds = Array.from(parentsOf.get(m.id) || []).filter((pid) => posX.has(pid));
      if (pIds.length > 0) {
        return pIds.reduce((acc, pid) => acc + (posX.get(pid) ?? 0), 0) / pIds.length;
      }
      return Number.MAX_SAFE_INTEGER;
    };

    const sorted = [...members].sort((a, b) => {
      const sa = sortScore(a);
      const sb = sortScore(b);
      if (sa !== sb) return sa - sb;
      const ha = (a.house || '').localeCompare(b.house || '');
      if (ha !== 0) return ha;
      return a.name.localeCompare(b.name);
    });

    for (const m of sorted) {
      if (placed.has(m.id)) continue;
      const unit: GenealogyMember[] = [m];
      placed.add(m.id);
      for (const pid of partnersOf.get(m.id) || []) {
        if (rowIdSet.has(pid) && !placed.has(pid)) {
          const partner = byId.get(pid);
          if (partner) {
            unit.push(partner);
            placed.add(pid);
          }
        }
      }
      units.push(unit);
    }

    // Re-sort units by minimum parent anchor X so children cluster beneath parents
    units.sort((ua, ub) => {
      const scoreUnit = (u: GenealogyMember[]) => {
        const xs = u.flatMap((m) =>
          Array.from(parentsOf.get(m.id) || [])
            .filter((pid) => posX.has(pid))
            .map((pid) => posX.get(pid)!)
        );
        return xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : Number.MAX_SAFE_INTEGER;
      };
      const sa = scoreUnit(ua);
      const sb = scoreUnit(ub);
      if (sa !== sb) return sa - sb;
      return ua[0].name.localeCompare(ub[0].name);
    });

    return units;
  };

  // First pass: lay out each generation row left-to-right and measure widths
  const rowWidths = new Map<number, number>();
  const rowUnitLists = new Map<number, GenealogyMember[][]>();

  for (const g of sortedGens) {
    const units = buildRowUnits(rows.get(g) || []);
    rowUnitLists.set(g, units);
    let cursor = 0;
    const y = PAD_Y + g * ROW_STEP;
    for (let ui = 0; ui < units.length; ui++) {
      const unit = units[ui];
      for (let mi = 0; mi < unit.length; mi++) {
        const m = unit[mi];
        posX.set(m.id, cursor);
        posY.set(m.id, y);
        cursor += NODE_W + (mi < unit.length - 1 ? PARTNER_GAP : 0);
      }
      if (ui < units.length - 1) cursor += SIBLING_GAP;
    }
    rowWidths.set(g, cursor);
  }

  // Center every row horizontally against the widest row
  const maxRowW = Math.max(560, ...Array.from(rowWidths.values()));
  const totalWidth = Math.max(920, maxRowW + PAD_X * 2);

  for (const g of sortedGens) {
    const rw = rowWidths.get(g) ?? 0;
    const offset = Math.round((totalWidth - rw) / 2);
    for (const unit of rowUnitLists.get(g) || []) {
      for (const m of unit) {
        posX.set(m.id, (posX.get(m.id) ?? 0) + offset);
      }
    }
  }

  // Build node layouts
  const nodes: FamilyTreeNodeLayout[] = people.map((member) => ({
    member,
    generation: gen.get(member.id) ?? 0,
    x: posX.get(member.id) ?? PAD_X,
    y: posY.get(member.id) ?? PAD_Y,
    width: NODE_W,
    height: NODE_H,
    partnerIds: Array.from(partnersOf.get(member.id) || []),
    parentIds: Array.from(parentsOf.get(member.id) || []),
    childIds: Array.from(childrenOf.get(member.id) || []),
  }));

  const nodeMap = new Map(nodes.map((n) => [n.member.id, n]));

  // Build crisp SVG connection paths
  const edges: FamilyTreeEdgeLayout[] = validRelations
    .map((rel): FamilyTreeEdgeLayout | null => {
      const from = nodeMap.get(rel.fromId);
      const to = nodeMap.get(rel.toId);
      if (!from || !to) return null;

      if (rel.kind === 'uniao') {
        const left = from.x <= to.x ? from : to;
        const right = from.x <= to.x ? to : from;
        const x1 = left.x + left.width;
        const y1 = left.y + left.height / 2;
        const x2 = right.x;
        const y2 = right.y + right.height / 2;
        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;
        const pathD =
          Math.abs(y1 - y2) < 4
            ? `M ${x1} ${y1} L ${x2} ${y2}`
            : `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
        return {
          id: rel.id,
          fromId: rel.fromId,
          toId: rel.toId,
          kind: rel.kind,
          label: rel.label,
          pathD,
          midX,
          midY: midY - 10,
        };
      }

      if (rel.kind === 'alianca') {
        const x1 = from.x + from.width / 2;
        const y1 = from.y + from.height / 2;
        const x2 = to.x + to.width / 2;
        const y2 = to.y + to.height / 2;
        const midX = (x1 + x2) / 2;
        const arcLift = Math.abs(y1 - y2) < 20 ? -44 : 0;
        const midY = (y1 + y2) / 2 + arcLift;
        return {
          id: rel.id,
          fromId: rel.fromId,
          toId: rel.toId,
          kind: rel.kind,
          label: rel.label,
          pathD: `M ${x1} ${y1} Q ${midX} ${midY} ${x2} ${y2}`,
          midX,
          midY: midY - 6,
        };
      }

      // Parent -> child (filiacao / adocao): clean orthogonal/bezier stem
      const x1 = from.x + from.width / 2;
      const y1 = from.y + from.height;
      const x2 = to.x + to.width / 2;
      const y2 = to.y;
      const midY = y1 + (y2 - y1) * 0.5;
      const pathD = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
      return {
        id: rel.id,
        fromId: rel.fromId,
        toId: rel.toId,
        kind: rel.kind,
        label: rel.label,
        pathD,
        midX: (x1 + x2) / 2,
        midY,
      };
    })
    .filter((e): e is FamilyTreeEdgeLayout => e !== null);

  const generations: FamilyTreeGenerationBand[] = sortedGens.map((g, idx) => ({
    generation: g,
    label: `Geração ${idx + 1}`,
    y: PAD_Y + g * ROW_STEP - 22,
    height: NODE_H + 44,
    count: (rows.get(g) || []).length,
  }));

  const totalHeight = Math.max(
    460,
    PAD_Y * 2 + (sortedGens.length > 0 ? (sortedGens[sortedGens.length - 1] + 1) * ROW_STEP : ROW_STEP)
  );

  return {
    nodes,
    edges,
    generations,
    width: totalWidth,
    height: totalHeight,
  };
}
