import { FlipHorizontal2, Lock, RotateCcw, Unlock } from 'lucide-react';
import {
  clampRigJointAngle,
  createNeutralRigPose,
  HAND_GESTURE_OPTIONS,
  mirrorRigPose,
  RIG_JOINT_LABELS,
  RIG_JOINT_LIMITS,
  RIG_POSE_PRESETS,
  type AvatarRigPose,
  type HandGestureId,
  type RigJointId,
} from '../../../../../../shared/utils/avatarPoseEngine';

interface AvatarPosePanelProps {
  pose: AvatarRigPose;
  selectedJoint: RigJointId | null;
  onSelectJoint: (joint: RigJointId) => void;
  onChangePose: (next: AvatarRigPose) => void;
}

const EDITABLE_JOINTS: RigJointId[] = [
  'pelvis', 'torso', 'neck', 'head',
  'leftUpperArm', 'leftForearm', 'leftHand',
  'rightUpperArm', 'rightForearm', 'rightHand',
  'leftThigh', 'leftShin', 'leftFoot',
  'rightThigh', 'rightShin', 'rightFoot',
  'hairBack',
];

export function AvatarPosePanel({
  pose,
  selectedJoint,
  onSelectJoint,
  onChangePose,
}: AvatarPosePanelProps) {
  const activeJoint: RigJointId = selectedJoint ?? 'torso';
  const [minDeg, maxDeg] = pose.unlockLimits ? [-180, 180] : RIG_JOINT_LIMITS[activeJoint];
  const curDeg = pose.joints[activeJoint] ?? 0;

  const setJoint = (joint: RigJointId, val: number) => {
    onChangePose({
      ...pose,
      presetId: undefined,
      joints: {
        ...pose.joints,
        [joint]: clampRigJointAngle(joint, val, Boolean(pose.unlockLimits)),
      },
    });
  };

  const setGesture = (side: 'left' | 'right', g: HandGestureId) => {
    onChangePose({
      ...pose,
      presetId: undefined,
      handGestures: {
        ...pose.handGestures,
        [side]: g,
      },
    });
  };

  const toggleDepth = (key: keyof AvatarRigPose['limbDepth']) => {
    onChangePose({
      ...pose,
      presetId: undefined,
      limbDepth: {
        ...pose.limbDepth,
        [key]: pose.limbDepth[key] === 'front' ? 'back' : 'front',
      },
    });
  };

  return (
    <div className="space-y-4">
      {/* Quick Actions */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => onChangePose(createNeutralRigPose())}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[#EF4444]/60 transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Resetar Pose</span>
        </button>
        <button
          type="button"
          onClick={() => onChangePose(mirrorRigPose(pose))}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[#EF4444]/60 transition cursor-pointer"
        >
          <FlipHorizontal2 className="w-3.5 h-3.5" />
          <span>Espelhar</span>
        </button>
        <button
          type="button"
          onClick={() => onChangePose({ ...pose, unlockLimits: !pose.unlockLimits })}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
            pose.unlockLimits
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              : 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
          }`}
        >
          {pose.unlockLimits ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
          <span>{pose.unlockLimits ? 'Limites Livres' : 'Limites Anatômicos'}</span>
        </button>
      </div>

      {/* 10 Pose Presets */}
      <section className="space-y-2">
        <h3 className="text-xs font-medium text-[var(--cg-ink-muted)]">Biblioteca de Poses ({RIG_POSE_PRESETS.length})</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {RIG_POSE_PRESETS.map((preset) => {
            const active = pose.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChangePose({
                    ...preset.pose,
                    presetId: preset.id,
                    unlockLimits: pose.unlockLimits,
                  })
                }
                className={`px-2.5 py-2 rounded-lg text-[11px] font-medium text-left border transition cursor-pointer ${
                  active
                    ? 'bg-[#EF4444]/15 border-[#EF4444] text-[var(--cg-ink)]'
                    : 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-ink-muted)]/40'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Hand Gestures (Left & Right) */}
      <section className="space-y-2">
        <h3 className="text-xs font-medium text-[var(--cg-ink-muted)]">Gestos de Mão</h3>
        {(['left', 'right'] as const).map((side) => (
          <div key={side} className="space-y-1">
            <span className="text-[10px] text-[var(--cg-ink-muted)]">
              {side === 'left' ? 'Mão Esquerda' : 'Mão Direita'}
            </span>
            <div className="flex flex-wrap gap-1">
              {HAND_GESTURE_OPTIONS.map((opt) => {
                const isSel = pose.handGestures[side] === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGesture(side, opt.id)}
                    className={`px-2 py-1 rounded-md text-[10px] font-medium border transition cursor-pointer ${
                      isSel
                        ? 'bg-[#EF4444] border-[#EF4444] text-white'
                        : 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      {/* Z-Order / Limb Depth (Front vs Back of Torso) */}
      <section className="space-y-2">
        <h3 className="text-xs font-medium text-[var(--cg-ink-muted)]">Profundidade por Membro (Frente / Trás)</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { key: 'leftArm' as const, label: 'Braço Esq.' },
              { key: 'rightArm' as const, label: 'Braço Dir.' },
              { key: 'leftLeg' as const, label: 'Perna Esq.' },
              { key: 'rightLeg' as const, label: 'Perna Dir.' },
            ]
          ).map((item) => {
            const isBack = pose.limbDepth[item.key] === 'back';
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleDepth(item.key)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border flex items-center justify-between transition cursor-pointer ${
                  isBack
                    ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                    : 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink)]'
                }`}
              >
                <span>{item.label}</span>
                <span className="text-[10px] opacity-80">{isBack ? 'Trás' : 'Frente'}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Fine-tune Joint Slider + Root Position */}
      <section className="space-y-2.5 p-2.5 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-medium text-[var(--cg-ink)]">Ajuste Fino por Junta</h3>
          <select
            aria-label="Selecionar junta do esqueleto"
            value={activeJoint}
            onChange={(e) => onSelectJoint(e.target.value as RigJointId)}
            className="text-[11px] px-2 py-1 rounded-md bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)]"
          >
            {EDITABLE_JOINTS.map((j) => (
              <option key={j} value={j}>
                {RIG_JOINT_LABELS[j]}
              </option>
            ))}
          </select>
        </div>

        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--cg-ink-muted)]">
            <span>Rotação ({RIG_JOINT_LABELS[activeJoint]})</span>
            <span className="font-mono text-[var(--cg-ink)]">{curDeg.toFixed(0)}°</span>
          </div>
          <input
            type="range"
            min={minDeg}
            max={maxDeg}
            step={1}
            value={curDeg}
            onChange={(e) => setJoint(activeJoint, Number(e.target.value))}
            className="w-full accent-[#EF4444]"
          />
        </label>

        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[var(--cg-border)]/50">
          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[10px] text-[var(--cg-ink-muted)]">
              <span>Raiz X</span>
              <span className="font-mono">{Math.round(pose.rootOffset.x)}</span>
            </div>
            <input
              type="range"
              min={-90}
              max={90}
              step={1}
              value={pose.rootOffset.x}
              onChange={(e) =>
                onChangePose({
                  ...pose,
                  presetId: undefined,
                  rootOffset: { ...pose.rootOffset, x: Number(e.target.value) },
                })
              }
              className="w-full accent-amber-500"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[10px] text-[var(--cg-ink-muted)]">
              <span>Altura / Pulo Y</span>
              <span className="font-mono">{Math.round(pose.rootOffset.y)}</span>
            </div>
            <input
              type="range"
              min={-90}
              max={90}
              step={1}
              value={pose.rootOffset.y}
              onChange={(e) =>
                onChangePose({
                  ...pose,
                  presetId: undefined,
                  rootOffset: { ...pose.rootOffset, y: Number(e.target.value) },
                })
              }
              className="w-full accent-amber-500"
            />
          </label>
        </div>
      </section>
    </div>
  );
}
