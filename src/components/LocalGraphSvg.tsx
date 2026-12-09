import { useMemo } from 'react';
import type { EntityType, VaultNote } from '../types/vault';
import { computeLocalGraph } from '../utils/vaultLogic';

const TYPE_COLORS: Record<EntityType, string> = {
  mundo: '#1D4ED8',
  personagem: '#0F766E',
  historia: '#B45309',
  lugar: '#4338CA',
  faccao: '#9F1239',
  artefato: '#6D28D9',
  diario: '#475569',
  nota: '#64748B',
};

interface LocalGraphSvgProps {
  centerId: string;
  notes: VaultNote[];
  depth: number;
  onSelectNote: (noteId: string) => void;
}

export function LocalGraphSvg({ centerId, notes, depth, onSelectNote }: LocalGraphSvgProps) {
  const { nodes, edges } = useMemo(
    () => computeLocalGraph(centerId, notes, depth),
    [centerId, notes, depth]
  );

  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const cx = 160;
    const cy = 124;
    const hop1 = nodes.filter((n) => n.hop === 1);
    const hop2 = nodes.filter((n) => n.hop === 2);
    const hop3 = nodes.filter((n) => n.hop === 3);

    map.set(centerId, { x: cx, y: cy });

    const placeRing = (items: typeof nodes, radiusX: number, radiusY: number, phase: number) => {
      items.forEach((item, idx) => {
        const angle = phase + (idx / Math.max(1, items.length)) * Math.PI * 2;
        map.set(item.id, {
          x: cx + Math.cos(angle) * radiusX,
          y: cy + Math.sin(angle) * radiusY,
        });
      });
    };

    placeRing(hop1, 102, 80, -Math.PI / 2);
    placeRing(hop2, 134, 102, -Math.PI / 3);
    placeRing(hop3, 148, 112, 0);
    return map;
  }, [nodes, centerId]);

  if (nodes.length <= 1) {
    return (
      <div
        title="Use [[Nome]] para conectar notas"
        className="py-6 px-3 text-center text-xs text-[#6B7280] dark:text-[#94A3B8] border border-dashed border-[#DDE1E7] dark:border-[#2A313D] rounded-lg"
      >
        —
      </div>
    );
  }

  return (
    <div className="bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#E2E5EA] dark:border-[#242A35] rounded-lg overflow-hidden">
      <svg
        viewBox="0 0 320 248"
        className="w-full h-[212px] block"
        role="img"
        aria-label={`Grafo local com ${nodes.length} notas conectadas`}
      >
        {edges.map((e) => {
          const s = positions.get(e.source);
          const t = positions.get(e.target);
          if (!s || !t) return null;
          const touchesCenter = e.source === centerId || e.target === centerId;
          return (
            <line
              key={`${e.source}-${e.target}`}
              x1={s.x}
              y1={s.y}
              x2={t.x}
              y2={t.y}
              stroke="currentColor"
              className={
                touchesCenter
                  ? 'text-[#1D4ED8]/45 dark:text-[#60A5FA]/50'
                  : 'text-[#94A3B8]/35 dark:text-[#475569]/50'
              }
              strokeWidth={touchesCenter ? 1.4 : 1}
            />
          );
        })}

        {nodes.map((node) => {
          const p = positions.get(node.id);
          if (!p) return null;
          const isCenter = node.id === centerId;
          const r = isCenter ? 7 : node.hop === 1 ? 4.8 : 3.6;
          const color = TYPE_COLORS[node.type] || '#64748B';
          const shortLabel =
            node.title.length > 13 ? `${node.title.slice(0, 12)}…` : node.title;
          const labelY = p.y < 60 ? p.y - r - 5 : p.y + r + 11;
          return (
            <g
              key={node.id}
              className="cursor-pointer group"
              onClick={() => onSelectNote(node.id)}
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={r + 5}
                fill="transparent"
              />
              <circle
                cx={p.x}
                cy={p.y}
                r={r}
                fill={color}
                stroke={isCenter ? '#FFFFFF' : 'none'}
                strokeWidth={isCenter ? 2 : 0}
              />
              <text
                x={p.x}
                y={labelY}
                textAnchor="middle"
                style={{ paintOrder: 'stroke' }}
                strokeWidth={3.5}
                strokeLinejoin="round"
                className={`text-[8.5px] select-none transition-opacity stroke-[#F8F9FA] dark:stroke-[#0E1116] ${
                  isCenter
                    ? 'fill-[#111827] dark:fill-[#F8FAFC] font-semibold text-[9.5px]'
                    : 'fill-[#4B5563] dark:fill-[#CBD5E1] group-hover:fill-[#1D4ED8] dark:group-hover:fill-[#93C5FD]'
                }`}
              >
                {shortLabel}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
