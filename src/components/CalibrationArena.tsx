import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Crosshair, Radio, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import { dspEngine } from '../audio/dspEngine';
import {
  computePersonalizedProfile,
  isFrontBackConfusion,
  shortestAngleDiffDeg,
} from '../audio/profileOptimizer';
import { tacticalSoundGen } from '../audio/tacticalSoundGen';
import { CalibrationTrial, DspParams, HearingProfile, TacticalSoundKind } from '../types/audio';

const SONAR_EMBLEM_IMG = '/src/assets/images/sonar_app_emblem_1797688404831.jpg';

interface CalibrationArenaProps {
  dspParams: DspParams;
  hearingProfile: HearingProfile | null;
  onApplyPersonalizedParams: (profile: HearingProfile) => void;
  onToggleBypass: (bypass: boolean) => void;
}

const SOUND_LABELS: Record<TacticalSoundKind, string> = {
  footstep_concrete: '콘크리트 발소리',
  footstep_wood: '나무 바닥 발소리',
  gunshot_rifle: '소총 격발음',
  reload_click: '장전 금속음',
};

const COMPASS_LABELS: { deg: number; label: string }[] = [
  { deg: 0, label: 'N · 정면' },
  { deg: 45, label: 'NE' },
  { deg: 90, label: 'E · 우측' },
  { deg: 135, label: 'SE' },
  { deg: 180, label: 'S · 후방' },
  { deg: 225, label: 'SW' },
  { deg: 270, label: 'W · 좌측' },
  { deg: 315, label: 'NW' },
];

const ROUND_ANGLES = [42, 152, 275, 205, 315, 110];
const ROUND_KINDS: TacticalSoundKind[] = [
  'footstep_concrete',
  'footstep_wood',
  'reload_click',
  'footstep_concrete',
  'gunshot_rifle',
  'footstep_wood',
];

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export const CalibrationArena: React.FC<CalibrationArenaProps> = ({
  dspParams,
  hearingProfile,
  onApplyPersonalizedParams,
  onToggleBypass,
}) => {
  const [yawDeg, setYawDeg] = useState<number>(0);
  const [isRoundActive, setIsRoundActive] = useState<boolean>(false);
  const [isPointerLocked, setIsPointerLocked] = useState<boolean>(false);
  const [practiceReveal, setPracticeReveal] = useState<boolean>(false);
  const [soundKind, setSoundKind] = useState<TacticalSoundKind>('footstep_concrete');
  const [targetAngleDeg, setTargetAngleDeg] = useState<number>(45);
  const [targetDistance, setTargetDistance] = useState<number>(6.5);
  const [trials, setTrials] = useState<CalibrationTrial[]>([]);
  const [lastTrial, setLastTrial] = useState<CalibrationTrial | null>(null);
  const [autoSequenceIndex, setAutoSequenceIndex] = useState<number | null>(null);
  const [emblemImgFailed, setEmblemImgFailed] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const roundStartRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const lastDragXRef = useRef<number>(0);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const yawRef = useRef<number>(0);
  const nextRoundTimeoutRef = useRef<number | null>(null);
  const isConfirmingRef = useRef<boolean>(false);

  useEffect(() => {
    yawRef.current = yawDeg;
    tacticalSoundGen.setListenerYaw(yawDeg);
  }, [yawDeg]);

  const clearScheduledRound = useCallback(() => {
    if (nextRoundTimeoutRef.current !== null) {
      clearTimeout(nextRoundTimeoutRef.current);
      nextRoundTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearScheduledRound();
      tacticalSoundGen.stopCalibrationBeacon();
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    };
  }, [clearScheduledRound]);

  useEffect(() => {
    const onLockChange = () => {
      setIsPointerLocked(document.pointerLockElement === viewportRef.current);
    };
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement === viewportRef.current) {
        setYawDeg((prev) => normalizeDeg(prev + e.movementX * 0.22));
      }
    };
    document.addEventListener('pointerlockchange', onLockChange);
    document.addEventListener('mousemove', onMouseMove);
    return () => {
      document.removeEventListener('pointerlockchange', onLockChange);
      document.removeEventListener('mousemove', onMouseMove);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const keys = keysPressedRef.current;
      let delta = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) delta -= 155 * dt;
      if (keys.has('ArrowRight') || keys.has('KeyD')) delta += 155 * dt;
      if (delta !== 0) {
        setYawDeg((prev) => normalizeDeg(prev + delta));
      }
      rafId = requestAnimationFrame(step);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD') {
        keysPressedRef.current.add(e.code);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    rafId = requestAnimationFrame(step);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      cancelAnimationFrame(rafId);
    };
  }, []);

  const startSingleRound = useCallback(
    (forcedAngle?: number, forcedKind?: TacticalSoundKind) => {
      clearScheduledRound();
      isConfirmingRef.current = false;
      dspEngine.initContext();
      const angle =
        forcedAngle !== undefined
          ? normalizeDeg(forcedAngle)
          : normalizeDeg(Math.floor(Math.random() * 360));
      const kind = forcedKind ?? soundKind;
      const dist = Number((4.5 + Math.random() * 5.0).toFixed(1));

      setTargetAngleDeg(angle);
      setTargetDistance(dist);
      setSoundKind(kind);
      setIsRoundActive(true);
      roundStartRef.current = performance.now();

      tacticalSoundGen.startCalibrationBeacon(angle, dist, kind, true);
    },
    [clearScheduledRound, soundKind]
  );

  const lockAnswer = useCallback(() => {
    if (!isRoundActive || isConfirmingRef.current) return;
    isConfirmingRef.current = true;
    tacticalSoundGen.stopCalibrationBeacon();
    setIsRoundActive(false);

    const userAngle = normalizeDeg(yawRef.current);
    const err = shortestAngleDiffDeg(targetAngleDeg, userAngle);
    const absErr = Math.abs(err);
    const reactionMs = Math.max(120, Math.round(performance.now() - roundStartRef.current));
    const fbConfused = isFrontBackConfusion(targetAngleDeg, userAngle);

    const trial: CalibrationTrial = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      soundKind,
      targetAngleDeg,
      distanceMeters: targetDistance,
      userAngleDeg: Math.round(userAngle),
      errorDeg: Math.round(err),
      absErrorDeg: Math.round(absErr),
      frontBackConfused: fbConfused,
      reactionMs,
      timestamp: Date.now(),
    };

    const nextTrials = [trial, ...trials].slice(0, 24);
    setTrials(nextTrials);
    setLastTrial(trial);

    if (autoSequenceIndex !== null) {
      const nextIdx = autoSequenceIndex + 1;
      if (nextIdx < ROUND_ANGLES.length) {
        setAutoSequenceIndex(nextIdx);
        nextRoundTimeoutRef.current = window.setTimeout(() => {
          const offset = Math.round(yawRef.current);
          startSingleRound(offset + ROUND_ANGLES[nextIdx], ROUND_KINDS[nextIdx]);
        }, 650);
      } else {
        setAutoSequenceIndex(null);
        const profile = computePersonalizedProfile(nextTrials, dspParams);
        onApplyPersonalizedParams(profile);
      }
    }
  }, [
    autoSequenceIndex,
    dspParams,
    isRoundActive,
    onApplyPersonalizedParams,
    soundKind,
    startSingleRound,
    targetAngleDeg,
    targetDistance,
    trials,
  ]);

  useEffect(() => {
    const onSpace = (e: KeyboardEvent) => {
      if (e.code === 'Space' && isRoundActive) {
        e.preventDefault();
        lockAnswer();
      }
    };
    window.addEventListener('keydown', onSpace);
    return () => window.removeEventListener('keydown', onSpace);
  }, [isRoundActive, lockAnswer]);

  const startFull6RoundCalibration = () => {
    clearScheduledRound();
    tacticalSoundGen.stopCalibrationBeacon();
    setTrials([]);
    setLastTrial(null);
    setAutoSequenceIndex(0);
    const baseYaw = Math.round(yawRef.current);
    startSingleRound(baseYaw + ROUND_ANGLES[0], ROUND_KINDS[0]);
  };

  const handleApplyCurrentProfile = () => {
    if (trials.length === 0) return;
    const profile = computePersonalizedProfile(trials, dspParams);
    onApplyPersonalizedParams(profile);
  };

  const handleReset = () => {
    clearScheduledRound();
    tacticalSoundGen.stopCalibrationBeacon();
    setIsRoundActive(false);
    setAutoSequenceIndex(null);
    setTrials([]);
    setLastTrial(null);
  };

  const handleViewportMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (isPointerLocked && isRoundActive) {
      lockAnswer();
      return;
    }
    isDraggingRef.current = true;
    lastDragXRef.current = e.clientX;
  };

  const handleViewportMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || isPointerLocked) return;
    const dx = e.clientX - lastDragXRef.current;
    lastDragXRef.current = e.clientX;
    setYawDeg((prev) => normalizeDeg(prev + dx * 0.45));
  };

  const handleViewportMouseUp = () => {
    isDraggingRef.current = false;
  };

  const requestFpsPointerLock = () => {
    if (viewportRef.current?.requestPointerLock) {
      try {
        viewportRef.current.requestPointerLock();
      } catch {
        // Fallback smoothly to drag & keyboard turning
      }
    }
  };

  const relPracticeDiff = Math.round(shortestAngleDiffDeg(yawDeg, targetAngleDeg));
  const avgErr =
    trials.length > 0
      ? Math.round(trials.reduce((a, t) => a + t.absErrorDeg, 0) / trials.length)
      : null;
  const fbRate =
    trials.length > 0
      ? Math.round((trials.filter((t) => t.frontBackConfused).length / trials.length) * 100)
      : null;

  return (
    <div className="space-y-6">
      {/* Top Hero Instruction & Sonar Emblem */}
      <div className="bg-[#131722] border border-slate-800/90 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-lg overflow-hidden border border-slate-700/80 bg-[#0B0E14] shrink-0 flex items-center justify-center">
            {!emblemImgFailed ? (
              <img
                src={SONAR_EMBLEM_IMG}
                alt="360도 사운드 인식 소나 엠블럼"
                referrerPolicy="no-referrer"
                onError={() => setEmblemImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Radio className="w-6 h-6 text-cyan-400" />
            )}
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-semibold text-slate-50 tracking-tight">
              360° 방향 인식 테스트 &amp; 맞춤 사운드 자동 보정
            </h1>
            <p className="text-sm text-slate-400">
              헤드셋 착용 후 소리가 들리는 쪽으로 화면을 돌리고 Space(또는 확정 버튼)를 누르면 내 귀에 맞게 컴퓨터 소리를 자동 보정합니다.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onToggleBypass(!dspParams.bypass)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              dspParams.bypass
                ? 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                : 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
            }`}
          >
            {dspParams.bypass ? '현재: 원본 사운드 (Bypass)' : '현재: 사운드플레이 증폭 활성'}
          </button>

          <button
            type="button"
            onClick={startFull6RoundCalibration}
            className="px-4 py-2 text-sm font-semibold rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            6라운드 자동 보정 시작
          </button>

          {trials.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-2 text-xs font-medium rounded-md border border-slate-700 text-slate-300 hover:text-white hover:border-slate-600 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              기록 초기화
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Arena */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-[#131722] border border-slate-800/90 rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
            <div className="flex items-center gap-2">
              <label htmlFor="cal-sound-kind" className="text-xs text-slate-400 whitespace-nowrap">
                테스트 음원
              </label>
              <select
                id="cal-sound-kind"
                value={soundKind}
                onChange={(e) => setSoundKind(e.target.value as TacticalSoundKind)}
                className="bg-[#0B0E14] border border-slate-700 rounded-md px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                <option value="footstep_concrete">콘크리트 발소리</option>
                <option value="footstep_wood">나무 바닥 발소리</option>
                <option value="gunshot_rifle">소총 격발음</option>
                <option value="reload_click">장전 금속음</option>
              </select>

              <button
                type="button"
                onClick={() => setPracticeReveal((v) => !v)}
                className={`px-2.5 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap ${
                  practiceReveal
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                    : 'border-slate-700 bg-[#0B0E14] text-slate-400 hover:text-slate-200'
                }`}
              >
                {practiceReveal ? '연습 모드 (정답 표시)' : '블라인드 테스트'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={requestFpsPointerLock}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 bg-[#0B0E14] text-slate-200 hover:border-cyan-500/60 transition-colors whitespace-nowrap"
              >
                {isPointerLocked ? 'FPS 마우스 잠금 활성 (ESC 해제)' : 'FPS 마우스 시점 잠금'}
              </button>

              {!isRoundActive ? (
                <button
                  type="button"
                  onClick={() => startSingleRound()}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors whitespace-nowrap flex items-center gap-1.5"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  단일 소리 듣기
                </button>
              ) : (
                <button
                  type="button"
                  onClick={lockAnswer}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors whitespace-nowrap flex items-center gap-1.5"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  이 방향 확정 (Space)
                </button>
              )}
            </div>
          </div>

          <div
            ref={viewportRef}
            onMouseDown={handleViewportMouseDown}
            onMouseMove={handleViewportMouseMove}
            onMouseUp={handleViewportMouseUp}
            onMouseLeave={handleViewportMouseUp}
            className="relative h-[340px] rounded-md bg-[#080B10] border border-slate-800 overflow-hidden select-none cursor-grab active:cursor-grabbing flex flex-col justify-between"
          >
            <div className="relative h-11 border-b border-slate-800/80 bg-[#0B0E14]/90 overflow-hidden flex items-center justify-center">
              <div className="relative w-full h-full">
                {COMPASS_LABELS.map((mark) => {
                  const diff = shortestAngleDiffDeg(yawDeg, mark.deg);
                  if (Math.abs(diff) > 105) return null;
                  const leftPct = 50 + (diff / 95) * 48;
                  return (
                    <div
                      key={mark.deg}
                      style={{ left: `${leftPct}%` }}
                      className="absolute top-1.5 -translate-x-1/2 flex flex-col items-center pointer-events-none"
                    >
                      <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                        {mark.label}
                      </span>
                      <span className="w-px h-2 bg-slate-600 mt-0.5" />
                    </div>
                  );
                })}
                <div className="absolute left-1/2 bottom-0 -translate-x-1/2 px-2 py-0.5 bg-cyan-500 text-slate-950 font-mono text-xs font-semibold rounded-t">
                  {Math.round(yawDeg).toString().padStart(3, '0')}°
                </div>
              </div>
            </div>

            <div className="relative flex-1 flex items-center justify-center">
              {Array.from({ length: 24 }).map((_, idx) => {
                const worldDeg = idx * 15;
                const diff = shortestAngleDiffDeg(yawDeg, worldDeg);
                if (Math.abs(diff) > 75) return null;
                const xPct = 50 + (diff / 70) * 50;
                return (
                  <div
                    key={worldDeg}
                    style={{ left: `${xPct}%` }}
                    className="absolute top-0 bottom-0 w-px bg-slate-800/60 pointer-events-none"
                  />
                );
              })}

              <div className="absolute left-0 right-0 top-1/2 h-px bg-slate-700/70 pointer-events-none" />

              {(practiceReveal || (!isRoundActive && lastTrial)) &&
                (() => {
                  const shownTarget = isRoundActive
                    ? targetAngleDeg
                    : lastTrial?.targetAngleDeg ?? targetAngleDeg;
                  const diff = shortestAngleDiffDeg(yawDeg, shownTarget);
                  const clamped = Math.max(-68, Math.min(68, diff));
                  const xPct = 50 + (clamped / 70) * 48;
                  const outOfFov = Math.abs(diff) > 65;
                  return (
                    <div
                      style={{ left: `${xPct}%` }}
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none"
                    >
                      <div className="w-7 h-7 rounded-full border-2 border-amber-400 bg-amber-400/20 flex items-center justify-center text-amber-300 text-xs font-mono font-bold">
                        !
                      </div>
                      <span className="mt-1 text-[11px] font-mono text-amber-300 bg-[#0B0E14]/90 px-1.5 py-0.5 rounded whitespace-nowrap">
                        {outOfFov
                          ? `음원 ${diff > 0 ? '우측' : '좌측'} (${Math.round(diff)}°)`
                          : `음원 ${Math.round(shownTarget)}°`}
                      </span>
                    </div>
                  );
                })()}

              <div className="relative z-10 pointer-events-none flex items-center justify-center">
                <div className="w-10 h-10 rounded-full border border-cyan-400/60 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                </div>
              </div>

              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-slate-400 pointer-events-none">
                <span>조작: 화면 드래그 · 마우스 잠금 · A/D 또는 ←/→ 회전</span>
                <span className="font-mono text-slate-300">
                  {autoSequenceIndex !== null
                    ? `자동 보정 진행 ${autoSequenceIndex + 1} / ${ROUND_ANGLES.length}`
                    : isRoundActive
                    ? practiceReveal
                      ? `연습 상대각: ${relPracticeDiff > 0 ? `+${relPracticeDiff}` : relPracticeDiff}°`
                      : '소리가 들리는 쪽으로 돌린 뒤 Space 확정'
                    : '대기 중'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-xs text-slate-400 whitespace-nowrap flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-cyan-400" />
              시선 각도 미세 회전
            </span>
            <input
              type="range"
              min={0}
              max={359}
              value={Math.round(yawDeg)}
              onChange={(e) => setYawDeg(Number(e.target.value))}
              aria-label="시선 각도 회전"
              className="acoustic-slider flex-1"
            />
            <span className="text-xs font-mono text-cyan-300 w-12 text-right">
              {Math.round(yawDeg)}°
            </span>
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#131722] border border-slate-800/90 rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">방향 오차 분석 &amp; 자동 최적화</h2>
            <span className="text-xs font-mono text-slate-400">{trials.length}회 측정</span>
          </div>

          <div className="flex justify-center py-1">
            <svg viewBox="0 0 220 220" className="w-44 h-44">
              <circle cx="110" cy="110" r="95" fill="#080B10" stroke="#1E293B" strokeWidth="1" />
              <circle cx="110" cy="110" r="64" fill="none" stroke="#1E293B" strokeDasharray="3 3" />
              <circle cx="110" cy="110" r="32" fill="none" stroke="#1E293B" strokeDasharray="3 3" />
              <line x1="110" y1="15" x2="110" y2="205" stroke="#1E293B" />
              <line x1="15" y1="110" x2="205" y2="110" stroke="#1E293B" />

              {(() => {
                const a1 = ((yawDeg - 32 - 90) * Math.PI) / 180;
                const a2 = ((yawDeg + 32 - 90) * Math.PI) / 180;
                const x1 = 110 + Math.cos(a1) * 90;
                const y1 = 110 + Math.sin(a1) * 90;
                const x2 = 110 + Math.cos(a2) * 90;
                const y2 = 110 + Math.sin(a2) * 90;
                return (
                  <path
                    d={`M 110 110 L ${x1} ${y1} A 90 90 0 0 1 ${x2} ${y2} Z`}
                    fill="rgba(6, 182, 212, 0.14)"
                    stroke="rgba(6, 182, 212, 0.45)"
                    strokeWidth="1"
                  />
                );
              })()}

              {lastTrial &&
                (() => {
                  const tRad = ((lastTrial.targetAngleDeg - 90) * Math.PI) / 180;
                  const tx = 110 + Math.cos(tRad) * 86;
                  const ty = 110 + Math.sin(tRad) * 86;
                  const uRad = ((lastTrial.userAngleDeg - 90) * Math.PI) / 180;
                  const ux = 110 + Math.cos(uRad) * 86;
                  const uy = 110 + Math.sin(uRad) * 86;
                  return (
                    <>
                      <line x1="110" y1="110" x2={tx} y2={ty} stroke="#F59E0B" strokeWidth="2" />
                      <circle cx={tx} cy={ty} r="4.5" fill="#F59E0B" />
                      <line
                        x1="110"
                        y1="110"
                        x2={ux}
                        y2={uy}
                        stroke="#22D3EE"
                        strokeWidth="2"
                        strokeDasharray="3 2"
                      />
                      <circle cx={ux} cy={uy} r="4" fill="#22D3EE" />
                    </>
                  );
                })()}

              <circle cx="110" cy="110" r="5" fill="#F8FAFC" />
              <text x="110" y="12" textAnchor="middle" fill="#64748B" fontSize="9" fontFamily="monospace">
                0°
              </text>
              <text x="210" y="113" textAnchor="end" fill="#64748B" fontSize="9" fontFamily="monospace">
                90°
              </text>
              <text x="110" y="216" textAnchor="middle" fill="#64748B" fontSize="9" fontFamily="monospace">
                180°
              </text>
              <text x="10" y="113" textAnchor="start" fill="#64748B" fontSize="9" fontFamily="monospace">
                270°
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs border-t border-slate-800 pt-3">
            <div>
              <div className="text-slate-400">평균 각도 오차</div>
              <div className="text-lg font-mono font-semibold text-slate-50 mt-0.5">
                {avgErr !== null ? `${avgErr}°` : '--'}
              </div>
            </div>
            <div>
              <div className="text-slate-400">앞/뒤 혼동률</div>
              <div className="text-lg font-mono font-semibold text-slate-50 mt-0.5">
                {fbRate !== null ? `${fbRate}%` : '--'}
              </div>
            </div>
          </div>

          {lastTrial && (
            <div className="text-xs bg-[#0B0E14] border border-slate-800 rounded-md p-3 space-y-1">
              <div className="flex items-center justify-between text-slate-300">
                <span>직전 · {SOUND_LABELS[lastTrial.soundKind]}</span>
                <span className="font-mono text-cyan-300">{lastTrial.reactionMs} ms</span>
              </div>
              <div className="flex items-center justify-between text-slate-400 font-mono">
                <span>실제 {lastTrial.targetAngleDeg}° / 시선 {lastTrial.userAngleDeg}°</span>
                <span
                  className={
                    lastTrial.absErrorDeg <= 15
                      ? 'text-emerald-400'
                      : lastTrial.frontBackConfused
                      ? 'text-rose-400'
                      : 'text-amber-400'
                  }
                >
                  오차 {lastTrial.errorDeg > 0 ? `+${lastTrial.errorDeg}` : lastTrial.errorDeg}°
                  {lastTrial.frontBackConfused ? ' (앞뒤 혼동)' : ''}
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={trials.length === 0}
            onClick={handleApplyCurrentProfile}
            className="w-full py-2.5 px-4 text-xs font-semibold rounded-md bg-slate-100 text-slate-950 hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            측정 결과로 내 PC 사운드 자동 보정 적용
          </button>
        </div>
      </div>

      {trials.length > 0 && (
        <div className="bg-[#131722] border border-slate-800/90 rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-100">최근 회전 측정 기록</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-4 font-medium">음원</th>
                  <th className="py-2 pr-4 font-medium text-right">실제 각도</th>
                  <th className="py-2 pr-4 font-medium text-right">내 시선 각도</th>
                  <th className="py-2 pr-4 font-medium text-right">오차</th>
                  <th className="py-2 pr-4 font-medium text-right">반응 속도</th>
                  <th className="py-2 font-medium text-right">판정</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {trials.slice(0, 6).map((t) => (
                  <tr key={t.id} className="text-slate-300">
                    <td className="py-2 pr-4 font-sans">{SOUND_LABELS[t.soundKind]}</td>
                    <td className="py-2 pr-4 text-right">{t.targetAngleDeg}°</td>
                    <td className="py-2 pr-4 text-right">{t.userAngleDeg}°</td>
                    <td className="py-2 pr-4 text-right">
                      {t.errorDeg > 0 ? `+${t.errorDeg}` : t.errorDeg}°
                    </td>
                    <td className="py-2 pr-4 text-right">{t.reactionMs} ms</td>
                    <td
                      className={`py-2 text-right font-sans ${
                        t.absErrorDeg <= 15
                          ? 'text-emerald-400'
                          : t.frontBackConfused
                          ? 'text-rose-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {t.absErrorDeg <= 15
                        ? '정밀 포착'
                        : t.frontBackConfused
                        ? '앞/뒤 혼동'
                        : '각도 편차'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {hearingProfile && (
        <div className="bg-[#131722] border border-cyan-500/40 rounded-lg p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-cyan-200">
              맞춤 사운드플레이 보정 프로파일 적용됨
            </h3>
            <span className="text-xs font-mono text-slate-400">
              평균 오차 {hearingProfile.avgAbsErrorDeg.toFixed(1)}° · 평균 반응{' '}
              {Math.round(hearingProfile.avgReactionMs)}ms · 앞뒤 혼동{' '}
              {Math.round(hearingProfile.frontBackConfusionRate * 100)}%
            </span>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {hearingProfile.recommendedAdjustments.map((line, i) => (
              <li key={i} className="leading-relaxed">
                · {line}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
