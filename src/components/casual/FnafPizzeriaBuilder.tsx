import React, { useMemo, useState } from 'react';
import {
  Building2,
  DoorOpen,
  Eraser,
  Gamepad2,
  Gift,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  UtensilsCrossed,
  Wind,
} from 'lucide-react';
import {
  calculatePizzeriaStats,
  createDefaultCustomPizzeria,
  CUSTOM_OFFICE_COL,
  CUSTOM_OFFICE_ROW,
  PIZZERIA_THEMES,
  PIZZERIA_TILE_PALETTE,
  type CustomPizzeriaConfig,
  type PizzeriaThemeId,
  type PizzeriaTileType,
} from '../../utils/fnafLogic';

interface FnafPizzeriaBuilderProps {
  config: CustomPizzeriaConfig;
  onChange: (next: CustomPizzeriaConfig) => void;
  onPlayCustomPizzeria: () => void;
}

function getTileIcon(type: PizzeriaTileType) {
  switch (type) {
    case 'stage':
      return <Sparkles className="w-4 h-4" />;
    case 'pirate_cove':
      return <ShieldAlert className="w-4 h-4" />;
    case 'prize_corner':
      return <Gift className="w-4 h-4" />;
    case 'arcade':
      return <Gamepad2 className="w-4 h-4" />;
    case 'kitchen':
      return <UtensilsCrossed className="w-4 h-4" />;
    case 'vent':
      return <Wind className="w-4 h-4" />;
    case 'office':
      return <DoorOpen className="w-4 h-4" />;
    case 'empty':
      return <Eraser className="w-3.5 h-3.5" />;
    default:
      return <Building2 className="w-4 h-4" />;
  }
}

export const FnafPizzeriaBuilder: React.FC<FnafPizzeriaBuilderProps> = ({
  config,
  onChange,
  onPlayCustomPizzeria,
}) => {
  const [selectedBrush, setSelectedBrush] = useState<PizzeriaTileType>('stage');
  const [selectedCellKey, setSelectedCellKey] = useState<string | null>(null);

  const stats = useMemo(() => calculatePizzeriaStats(config), [config]);
  const activeTheme = useMemo(
    () => PIZZERIA_THEMES.find((t) => t.id === config.theme) ?? PIZZERIA_THEMES[0],
    [config.theme]
  );

  const selectedCell = useMemo(() => {
    if (!selectedCellKey) return null;
    return config.cells.find((c) => `${c.col},${c.row}` === selectedCellKey) ?? null;
  }, [config.cells, selectedCellKey]);

  const handleCellClick = (col: number, row: number) => {
    if (col === CUSTOM_OFFICE_COL && row === CUSTOM_OFFICE_ROW) return;
    const key = `${col},${row}`;
    const existing = config.cells.find((c) => c.col === col && c.row === row);
    const nextType: PizzeriaTileType =
      existing && existing.type === selectedBrush ? 'empty' : selectedBrush;

    const nextCells = config.cells.map((cell) =>
      cell.col === col && cell.row === row
        ? { ...cell, type: nextType, label: nextType === 'empty' ? undefined : cell.label }
        : cell
    );

    onChange({ ...config, cells: nextCells });
    setSelectedCellKey(nextType === 'empty' ? null : key);
  };

  const handleRenameSelectedCell = (label: string) => {
    if (!selectedCell) return;
    const nextCells = config.cells.map((cell) =>
      cell.col === selectedCell.col && cell.row === selectedCell.row
        ? { ...cell, label }
        : cell
    );
    onChange({ ...config, cells: nextCells });
  };

  const handleThemeChange = (theme: PizzeriaThemeId) => {
    onChange({ ...config, theme });
  };

  const handleReset = () => {
    onChange(createDefaultCustomPizzeria());
    setSelectedCellKey(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Name, Theme & Interactive Floorplan */}
      <div className="lg:col-span-8 space-y-4">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3 justify-between">
            <div className="flex-1">
              <label
                htmlFor="fnaf-pizzeria-name"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5"
              >
                Nome da Pizzaria
              </label>
              <input
                id="fnaf-pizzeria-name"
                type="text"
                maxLength={36}
                value={config.name}
                onChange={(e) => onChange({ ...config, name: e.target.value })}
                placeholder="Ex: Pizzaria do Caos"
                className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-sm font-semibold text-zinc-100 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-300 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Padrão
              </button>
              <button
                type="button"
                onClick={onPlayCustomPizzeria}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold tracking-wide transition-colors cursor-pointer shadow-lg shadow-amber-500/20"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Jogar na Minha Pizzaria
              </button>
            </div>
          </div>

          {/* Visual Theme Selector */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Estilo da Pizzaria
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PIZZERIA_THEMES.map((theme) => {
                const active = config.theme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handleThemeChange(theme.id)}
                    className={`text-left rounded-xl p-2.5 border transition-all cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-zinc-900 shadow-sm'
                        : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-white/20"
                        style={{ backgroundColor: theme.accent }}
                      />
                      <span className="text-xs font-bold text-zinc-100 truncate">
                        {theme.name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Interactive 6x4 Floorplan Grid */}
        <div
          className="rounded-2xl border border-zinc-800 p-4 space-y-3"
          style={{
            background: `linear-gradient(180deg, ${activeTheme.wallBg} 0%, #09090b 100%)`,
          }}
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-zinc-100">
                Planta das Salas & Câmeras
              </h3>
              <p className="text-xs text-zinc-400">
                Clique em qualquer bloco para construir ou remover salas. Cada sala vira uma câmera no turno.
              </p>
            </div>
            <span className="text-xs font-mono text-zinc-400">
              {stats.roomCount} salas
            </span>
          </div>

          <div className="grid grid-cols-6 gap-2">
            {config.cells.map((cell) => {
              const isOffice = cell.type === 'office';
              const palette = PIZZERIA_TILE_PALETTE.find((p) => p.type === cell.type);
              const cellKey = `${cell.col},${cell.row}`;
              const isSelected = selectedCellKey === cellKey;
              const title = isOffice
                ? 'Escritório'
                : cell.label?.trim() || palette?.short || '';

              return (
                <button
                  key={cellKey}
                  type="button"
                  disabled={isOffice}
                  onClick={() => handleCellClick(cell.col, cell.row)}
                  aria-label={`Bloco ${cell.col + 1}-${cell.row + 1}: ${isOffice ? 'Escritório (fixo)' : title || 'Vazio'}`}
                  className={`relative h-16 sm:h-[72px] rounded-xl border flex flex-col items-center justify-center gap-1 px-1 text-center transition-all ${
                    isOffice
                      ? 'border-emerald-400/70 bg-emerald-950/70 text-emerald-200 cursor-default'
                      : cell.type === 'empty'
                        ? 'border-zinc-800/90 bg-zinc-950/60 hover:border-zinc-600 text-zinc-600 cursor-pointer'
                        : isSelected
                          ? 'border-amber-300 text-white shadow-md cursor-pointer'
                          : 'border-white/15 hover:border-white/40 text-zinc-100 cursor-pointer'
                  }`}
                  style={
                    !isOffice && cell.type !== 'empty'
                      ? { backgroundColor: `${palette?.color ?? '#3f3f46'}33`, borderColor: isSelected ? '#fcd34d' : `${palette?.color ?? '#52525b'}88` }
                      : undefined
                  }
                >
                  <span style={!isOffice && palette ? { color: palette.color } : undefined}>
                    {getTileIcon(cell.type)}
                  </span>
                  <span className="text-[10px] font-bold leading-tight truncate max-w-full">
                    {cell.type === 'empty' ? '+' : title}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedCell && selectedCell.type !== 'empty' && selectedCell.type !== 'office' && (
            <div className="flex items-center gap-3 pt-2 border-t border-zinc-800/80">
              <label htmlFor="fnaf-room-label" className="text-xs text-zinc-400 shrink-0">
                Nome da sala selecionada:
              </label>
              <input
                id="fnaf-room-label"
                type="text"
                maxLength={22}
                value={selectedCell.label ?? ''}
                onChange={(e) => handleRenameSelectedCell(e.target.value)}
                placeholder={
                  PIZZERIA_TILE_PALETTE.find((p) => p.type === selectedCell.type)?.label ?? 'Sala'
                }
                className="flex-1 rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
              />
            </div>
          )}
        </div>
      </div>

      {/* Right: Room Brush Palette & Live Pizzeria Stats */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4 space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Catálogo de Salas
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {PIZZERIA_TILE_PALETTE.map((item) => {
              const active = selectedBrush === item.type;
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => setSelectedBrush(item.type)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-zinc-800 text-white'
                      : 'border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate">{item.short}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Avaliação da Pizzaria
            </span>
            <span className="text-xs font-mono text-emerald-400">
              +{stats.powerBonus}% Energia
            </span>
          </div>

          {[
            { label: 'Diversão', value: stats.funRating, color: 'bg-amber-400' },
            { label: 'Atmosfera', value: stats.atmosphereRating, color: 'bg-indigo-400' },
            { label: 'Risco', value: stats.riskRating, color: 'bg-rose-500' },
          ].map((bar) => (
            <div key={bar.label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">{bar.label}</span>
                <span className="font-mono text-zinc-200">{bar.value}/100</span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${bar.color}`}
                  style={{ width: `${bar.value}%` }}
                />
              </div>
            </div>
          ))}

          <p className="text-[11px] text-zinc-500 pt-1">
            Adicionar Palco e Fliperamas concede até +10% de energia extra no turno.
          </p>
        </div>
      </div>
    </div>
  );
};
