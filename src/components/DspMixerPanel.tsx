import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  Headphones,
  PictureInPicture2,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { dspEngine } from '../audio/dspEngine';
import { downloadApoConfig, generateEqualizerApoConfig } from '../audio/epoExporter';
import { COMBAT_SCENARIOS, DEFAULT_DSP_PARAMS, GAME_PRESETS } from '../audio/presets';
import { tacticalSoundGen } from '../audio/tacticalSoundGen';
import {
  AudioSourceMode,
  AudioTelemetry,
  CombatScenarioId,
  DspParams,
  GamePreset,
  GamePresetId,
  HearingProfile,
} from '../types/audio';

const HERO_HEADSET_IMG = '/src/assets/images/hero_tactical_headset_1797688405048.jpg';

interface DspMixerPanelProps {
  params: DspParams;
  activePresetId: GamePresetId;
  customPresets: GamePreset[];
  selectedScenarioId: CombatScenarioId;
  sourceMode: AudioSourceMode;
  hearingProfile: HearingProfile | null;
  onChangeParams: (next: DspParams) => void;
  onSelectPreset: (id: GamePresetId) => void;
  onAddCustomPreset: (name: string) => void;
  onDeleteCustomPreset: (id: GamePresetId) => void;
  onSelectScenario: (id: CombatScenarioId) => void;
  onToggleCombatSim: () => void;
  onToggleLiveCapture: () => void;
  onResetAllSettings: () => void;
  onOpenCalibration: () => void;
  onOpenBackgroundGuide: () => void;
}

interface SliderControlProps {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  formatValue?: (v: number) => string;
  onChange: (val: number) => void;
}

const SliderControl: React.FC<SliderControlProps> = ({
  label,
  hint,
  value,
  min,
  max,
  step,
  unit,
  formatValue,
  onChange,
}) => {
  const display = formatValue ? formatValue(value) : `${value > 0 ? '+' : ''}${value.toFixed(1)}`;
  return (
    <div className="space-y-2 py-2.5 border-b border-slate-800/70 last:border-b-0">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <div className="text-sm font-medium text-slate-100">{label}</div>
          <div className="text-xs text-slate-400">{hint}</div>
        </div>
        <div className="text-sm font-mono font-semibold text-cyan-300 whitespace-nowrap shrink-0">
          {display} <span className="text-xs text-slate-400 font-normal">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        className="acoustic-slider w-full"
      />
    </div>
  );
};

export const DspMixerPanel: React.FC<DspMixerPanelProps> = ({
  params,
  activePresetId,
  customPresets,
  selectedScenarioId,
  sourceMode,
  hearingProfile,
  onChangeParams,
  onSelectPreset,
  onAddCustomPreset,
  onDeleteCustomPreset,
  onSelectScenario,
  onToggleCombatSim,
  onToggleLiveCapture,
  onResetAllSettings,
  onOpenCalibration,
  onOpenBackgroundGuide,
}) => {
  const spectrumCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pipCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);

  const [telemetry, setTelemetry] = useState<AudioTelemetry>(() => dspEngine.getTelemetry());
  const [isPipActive, setIsPipActive] = useState(false);
  const [showProEq, setShowProEq] = useState(false);
  const [isAddingGame, setIsAddingGame] = useState(false);
  const [newGameName, setNewGameName] = useState('');
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [driverNotice, setDriverNotice] = useState<string | null>(null);
  const desktop = typeof window !== 'undefined' ? window.sonarDesktop : undefined;

  const drawPipCanvas = (tel: AudioTelemetry, bypass: boolean) => {
    const pipCanvas = pipCanvasRef.current;
    if (!pipCanvas) return;
    const pctx = pipCanvas.getContext('2d');
    if (!pctx) return;

    const pw = pipCanvas.width;
    const ph = pipCanvas.height;
    pctx.fillStyle = '#0B0E14';
    pctx.fillRect(0, 0, pw, ph);

    pctx.fillStyle = '#94A3B8';
    pctx.font = '600 11px "IBM Plex Mono", monospace';
    pctx.fillText('SONARPLAY BACKGROUND HUD', 12, 22);

    pctx.fillStyle = bypass ? '#F59E0B' : '#22D3EE';
    pctx.font = '600 13px "IBM Plex Mono", monospace';
    pctx.fillText(bypass ? 'MODE: BYPASS (원본)' : 'MODE: FOOTSTEP BOOST ON', 12, 44);

    const lNorm = Math.max(0, Math.min(1, (tel.leftRmsDb + 60) / 60));
    const rNorm = Math.max(0, Math.min(1, (tel.rightRmsDb + 60) / 60));

    pctx.fillStyle = '#CBD5E1';
    pctx.font = '12px "IBM Plex Mono", monospace';
    pctx.fillText(`L ${tel.leftRmsDb > -90 ? tel.leftRmsDb.toFixed(0) : '-∞'}dB`, 12, 74);
    pctx.fillStyle = '#1E293B';
    pctx.fillRect(86, 63, 232, 12);
    pctx.fillStyle = '#06B6D4';
    pctx.fillRect(86, 63, Math.round(232 * lNorm), 12);

    pctx.fillStyle = '#CBD5E1';
    pctx.fillText(`R ${tel.rightRmsDb > -90 ? tel.rightRmsDb.toFixed(0) : '-∞'}dB`, 12, 98);
    pctx.fillStyle = '#1E293B';
    pctx.fillRect(86, 87, 232, 12);
    pctx.fillStyle = '#06B6D4';
    pctx.fillRect(86, 87, Math.round(232 * rNorm), 12);

    pctx.fillStyle = '#94A3B8';
    pctx.fillText(
      `LATENCY: ${tel.totalLatencyMs.toFixed(1)}ms  GR: ${tel.gainReductionDb.toFixed(1)}dB`,
      12,
      126
    );
  };

  useEffect(() => {
    let rafId = 0;
    let lastTelemetryTs = 0;
    let pipFallbackTimer: number | null = null;

    const renderMainSpectrum = (ts: number) => {
      if (document.hidden) return;

      const tel = dspEngine.getTelemetry();
      if (ts - lastTelemetryTs > 75) {
        setTelemetry(tel);
        lastTelemetryTs = ts;
      }

      const { pre, post } = dspEngine.getSpectrumData();
      const canvas = spectrumCanvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssW = canvas.clientWidth || 760;
        const cssH = canvas.clientHeight || 200;
        const targetW = Math.round(cssW * dpr);
        const targetH = Math.round(cssH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx2d = canvas.getContext('2d');
        if (ctx2d) {
          ctx2d.save();
          ctx2d.scale(dpr, dpr);

          ctx2d.fillStyle = '#080B10';
          ctx2d.fillRect(0, 0, cssW, cssH);

          ctx2d.strokeStyle = 'rgba(30, 41, 59, 0.7)';
          ctx2d.lineWidth = 1;
          [0.25, 0.5, 0.75].forEach((ratio) => {
            const y = Math.round(cssH * ratio);
            ctx2d.beginPath();
            ctx2d.moveTo(0, y);
            ctx2d.lineTo(cssW, y);
            ctx2d.stroke();
          });

          const markers = [
            { xRatio: 0.16, label: '180Hz 발소리' },
            { xRatio: 0.34, label: '520Hz 폭음컷' },
            { xRatio: 0.62, label: '3.2kHz 마찰음' },
            { xRatio: 0.82, label: '7.8kHz 앞/뒤' },
          ];
          ctx2d.font = '10px "IBM Plex Mono", monospace';
          markers.forEach((m) => {
            const mx = Math.round(cssW * m.xRatio);
            ctx2d.strokeStyle = 'rgba(148, 163, 184, 0.22)';
            ctx2d.beginPath();
            ctx2d.moveTo(mx, 0);
            ctx2d.lineTo(mx, cssH);
            ctx2d.stroke();
            ctx2d.fillStyle = '#94A3B8';
            ctx2d.fillText(m.label, mx + 4, 14);
          });

          const barCount = 64;
          const binLen = pre.length;

          ctx2d.beginPath();
          for (let i = 0; i < barCount; i++) {
            const logIdx = Math.min(
              binLen - 1,
              Math.floor(Math.pow(i / barCount, 1.75) * (binLen * 0.75))
            );
            const val = pre[logIdx] / 255;
            const x = (i / (barCount - 1)) * cssW;
            const y = cssH - val * (cssH - 24) - 4;
            if (i === 0) ctx2d.moveTo(x, y);
            else ctx2d.lineTo(x, y);
          }
          ctx2d.strokeStyle = 'rgba(148, 163, 184, 0.55)';
          ctx2d.lineWidth = 1.5;
          ctx2d.stroke();

          for (let i = 0; i < barCount; i++) {
            const logIdx = Math.min(
              binLen - 1,
              Math.floor(Math.pow(i / barCount, 1.75) * (binLen * 0.75))
            );
            const val = post[logIdx] / 255;
            const barW = cssW / barCount - 2;
            const barH = Math.max(2, val * (cssH - 24));
            const x = i * (cssW / barCount) + 1;
            const y = cssH - barH;
            ctx2d.fillStyle = params.bypass
              ? 'rgba(148, 163, 184, 0.45)'
              : 'rgba(6, 182, 212, 0.78)';
            ctx2d.fillRect(x, y, barW, barH);
          }

          ctx2d.restore();
        }
      }

      if (isPipActive) {
        drawPipCanvas(tel, params.bypass);
      }

      rafId = requestAnimationFrame(renderMainSpectrum);
    };

    const handleVisibility = () => {
      cancelAnimationFrame(rafId);
      if (pipFallbackTimer !== null) {
        clearInterval(pipFallbackTimer);
        pipFallbackTimer = null;
      }
      if (!document.hidden) {
        rafId = requestAnimationFrame(renderMainSpectrum);
      } else if (isPipActive) {
        pipFallbackTimer = window.setInterval(() => {
          drawPipCanvas(dspEngine.getTelemetry(), params.bypass);
        }, 120);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    if (!document.hidden) {
      rafId = requestAnimationFrame(renderMainSpectrum);
    } else if (isPipActive) {
      pipFallbackTimer = window.setInterval(() => {
        drawPipCanvas(dspEngine.getTelemetry(), params.bypass);
      }, 120);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      cancelAnimationFrame(rafId);
      if (pipFallbackTimer !== null) {
        clearInterval(pipFallbackTimer);
      }
    };
  }, [params.bypass, isPipActive]);

  const togglePictureInPicture = async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        setIsPipActive(false);
        return;
      }
      const canvas = pipCanvasRef.current;
      const video = pipVideoRef.current;
      if (!canvas || !video) return;
      drawPipCanvas(dspEngine.getTelemetry(), params.bypass);
      const stream = canvas.captureStream(15);
      video.srcObject = stream;
      await video.play();
      await video.requestPictureInPicture();
      setIsPipActive(true);
      video.addEventListener(
        'leavepictureinpicture',
        () => {
          setIsPipActive(false);
        },
        { once: true }
      );
    } catch {
      onOpenBackgroundGuide();
    }
  };

  const updateField = <K extends keyof DspParams>(key: K, val: DspParams[K]) => {
    onChangeParams({ ...params, [key]: val });
  };

  const handleSaveCustomGame = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGameName.trim();
    if (!trimmed) return;
    onAddCustomPreset(trimmed);
    setNewGameName('');
    setIsAddingGame(false);
  };

  // Easy 1-click macro level helpers
  const footstepLevel =
    params.footstepCrispDb >= 10 ? 'max' : params.footstepCrispDb >= 7.5 ? 'pcbang' : 'mild';
  const duckingLevel =
    params.gunshotDucking >= 85 ? 'strong' : params.gunshotDucking >= 55 ? 'balanced' : 'off';
  const spatialLevel =
    params.stereoWidth >= 1.48 ? 'wide' : params.stereoWidth >= 1.25 ? 'clear' : 'natural';

  const setFootstepMacro = (tier: 'mild' | 'pcbang' | 'max') => {
    if (tier === 'mild') {
      onChangeParams({ ...params, footstepThudDb: 4.0, footstepCrispDb: 5.5, bypass: false });
    } else if (tier === 'pcbang') {
      onChangeParams({ ...params, footstepThudDb: 7.0, footstepCrispDb: 9.0, bypass: false });
    } else {
      onChangeParams({ ...params, footstepThudDb: 9.5, footstepCrispDb: 12.0, bypass: false });
    }
  };

  const setDuckingMacro = (tier: 'off' | 'balanced' | 'strong') => {
    if (tier === 'off') {
      onChangeParams({ ...params, gunshotDucking: 20, mudScoopDb: -2.0, bypass: false });
    } else if (tier === 'balanced') {
      onChangeParams({ ...params, gunshotDucking: 72, mudScoopDb: -6.0, bypass: false });
    } else {
      onChangeParams({ ...params, gunshotDucking: 92, mudScoopDb: -9.0, bypass: false });
    }
  };

  const setSpatialMacro = (tier: 'natural' | 'clear' | 'wide') => {
    if (tier === 'natural') {
      onChangeParams({ ...params, stereoWidth: 1.05, pinnaCueDb: 2.0, bypass: false });
    } else if (tier === 'clear') {
      onChangeParams({ ...params, stereoWidth: 1.38, pinnaCueDb: 5.0, bypass: false });
    } else {
      onChangeParams({ ...params, stereoWidth: 1.65, pinnaCueDb: 8.0, bypass: false });
    }
  };

  const testCue = (kind: 'footstep_concrete' | 'gunshot_rifle' | 'reload_click', angle: number) => {
    tacticalSoundGen.playSpatialSound(kind, angle, 6.0, true);
  };

  const allPresetsList = [...GAME_PRESETS, ...customPresets];
  const activePresetObj =
    activePresetId === 'personalized'
      ? {
          name: '내 귀 맞춤 보정 프로파일',
          subtitle: '360° 방향 인식 테스트로 최적화된 개인 전용 사운드 커브',
        }
      : allPresetsList.find((p) => p.id === activePresetId) ?? GAME_PRESETS[0];

  const activeScenario =
    COMBAT_SCENARIOS.find((s) => s.id === selectedScenarioId) ?? COMBAT_SCENARIOS[0];
  const leftPct = Math.max(0, Math.min(100, ((telemetry.leftRmsDb + 60) / 60) * 100));
  const rightPct = Math.max(0, Math.min(100, ((telemetry.rightRmsDb + 60) / 60) * 100));
  const reductionPct = Math.max(0, Math.min(100, (Math.abs(telemetry.gainReductionDb) / 24) * 100));

  return (
    <div className="space-y-6">
      {telemetry.isBluetoothHandsFreeWarning && (
        <div className="bg-amber-950/40 border border-amber-500/50 rounded-lg p-4 flex items-start gap-3 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">블루투스 통화 모드(16kHz 이하) 감지됨:</span> Windows 소리 설정에서 헤드셋의 &quot;Hands-Free AG Audio&quot; 마이크를 끄고 &quot;Stereo&quot; 장치로 맞춰야 게임 방향감이 정확해집니다.
          </div>
        </div>
      )}

      {/* Comfortable 2-Column Hero & Quick Start */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-[#131722] border border-slate-800/90 rounded-lg p-6 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <div className="text-xs font-medium text-cyan-400">
              모든 PC 게임 지원 · 델타포스 · 서든어택 · 발로란트 · 배틀그라운드 · 스팀/넥슨/라이엇
            </div>
            <h1 className="text-2xl font-semibold text-slate-50 tracking-tight text-balance">
              피시방 발소리 키우기 &amp; 내 귀 맞춤 사운드플레이
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
              복잡한 설정 없이 게임만 고르고 연결하세요. 미세한 발소리와 장전음은 키우고 총소리·폭음은 순간적으로 눌러 어떤 게임에서도 적 위치를 선명하게 들을 수 있습니다.
            </p>
          </div>

          {/* Easy 3-Step Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onToggleLiveCapture}
              className={`px-4 py-2.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                sourceMode === 'display_audio' || sourceMode === 'mic_loopback'
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
              }`}
            >
              <Volume2 className="w-4 h-4" />
              {sourceMode === 'display_audio' || sourceMode === 'mic_loopback'
                ? '실시간 게임 연결 해제'
                : '1. 실시간 게임 소리 연결'}
            </button>

            <button
              type="button"
              onClick={onToggleCombatSim}
              className={`px-4 py-2.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                sourceMode === 'combat_sim'
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
              }`}
            >
              {sourceMode === 'combat_sim' ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  시나리오 정지
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  2. 사운드 미리 테스트
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCalibration}
              className="px-4 py-2.5 text-sm font-medium rounded-md border border-slate-700 bg-[#0B0E14] text-slate-100 hover:border-cyan-400 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
            >
              <Compass className="w-4 h-4 text-cyan-400" />
              3. 360° 화면 돌려 내 귀 보정
            </button>

            <a
              href="./manual.html"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2.5 text-xs font-medium rounded-md border border-slate-700 bg-[#0B0E14] text-slate-300 hover:text-white hover:border-slate-500 transition-colors whitespace-nowrap shrink-0"
            >
              HTML 설명서
            </a>
          </div>
        </div>

        {/* Right 4 cols: Studio Hardware Showcase Card */}
        <div className="lg:col-span-4 relative rounded-lg overflow-hidden border border-slate-800/90 bg-[#131722] min-h-[200px] flex flex-col justify-end">
          {!heroImgFailed ? (
            <img
              src={HERO_HEADSET_IMG}
              alt="프로 게이밍 사운드플레이 헤드셋"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-[#0B0E14] to-cyan-950/40 flex items-center justify-center">
              <Headphones className="w-16 h-16 text-cyan-500/30" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#080B10] via-[#080B10]/65 to-transparent" />
          <div className="relative z-10 p-5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-cyan-300">현재 적용된 게임 사운드</span>
              <button
                type="button"
                onClick={() => updateField('bypass', !params.bypass)}
                className={`px-2.5 py-1 text-xs font-semibold rounded border transition-colors whitespace-nowrap ${
                  params.bypass
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                }`}
              >
                {params.bypass ? '원본 (Bypass)' : '증폭 ON'}
              </button>
            </div>
            <div className="text-base font-semibold text-white">{activePresetObj.name}</div>
            <div className="text-xs text-slate-300 leading-snug">{activePresetObj.subtitle}</div>
          </div>
        </div>
      </div>

      {/* Universal All-Game Selector + Custom Game Creator */}
      <div className="bg-[#131722] border border-slate-800/90 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">게임별 사운드 프리셋 선택 (모든 게임 호환)</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              목록에 없는 게임은 &quot;모든 게임 공통&quot;을 선택하거나 원하는 게임 이름으로 직접 저장해 쓸 수 있습니다.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePictureInPicture}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 bg-[#0B0E14] text-slate-200 hover:border-cyan-400 transition-colors whitespace-nowrap flex items-center gap-1.5"
            >
              <PictureInPicture2 className="w-3.5 h-3.5 text-cyan-400" />
              {isPipActive ? '미니 HUD 닫기' : '게임 위 미니 HUD'}
            </button>
            <button
              type="button"
              onClick={() => setIsAddingGame((v) => !v)}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 bg-[#0B0E14] text-cyan-300 hover:border-cyan-400 transition-colors whitespace-nowrap flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />내 게임 추가
            </button>
            {!confirmResetAll ? (
              <button
                type="button"
                onClick={() => setConfirmResetAll(true)}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 bg-[#0B0E14] text-slate-300 hover:text-rose-300 hover:border-rose-500/50 transition-colors whitespace-nowrap flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                설정 전체 초기화
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onResetAllSettings();
                    setConfirmResetAll(false);
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-md bg-rose-600 hover:bg-rose-500 text-white transition-colors whitespace-nowrap"
                >
                  초기화 확정
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(false)}
                  className="px-2 py-1.5 text-xs text-slate-400 hover:text-slate-200 whitespace-nowrap"
                >
                  취소
                </button>
              </div>
            )}
          </div>
        </div>

        {isAddingGame && (
          <form
            onSubmit={handleSaveCustomGame}
            className="flex flex-wrap items-center gap-2 bg-[#0B0E14] border border-slate-800 rounded-md p-3"
          >
            <input
              type="text"
              value={newGameName}
              onChange={(e) => setNewGameName(e.target.value)}
              placeholder="게임 이름 입력 (예: 오버워치 2, 레인보우식스, 아레나 브레이크아웃)"
              className="flex-1 min-w-[220px] bg-[#131722] border border-slate-700 rounded px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 text-xs font-semibold rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap"
            >
              현재 세팅으로 저장
            </button>
            <button
              type="button"
              onClick={() => setIsAddingGame(false)}
              className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200"
            >
              취소
            </button>
          </form>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {GAME_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'bg-[#0B0E14] text-slate-300 border border-slate-800 hover:border-slate-600 hover:text-white'
                }`}
              >
                {preset.name}
              </button>
            );
          })}

          {customPresets.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <div key={preset.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`pl-3 pr-2 py-1.5 text-xs font-medium rounded-l-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'bg-[#0B0E14] text-slate-200 border border-r-0 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {preset.name}
                </button>
                <button
                  type="button"
                  aria-label={`${preset.name} 삭제`}
                  onClick={() => onDeleteCustomPreset(preset.id)}
                  className={`px-1.5 py-1.5 rounded-r-md transition-colors ${
                    active
                      ? 'bg-cyan-600 text-slate-950 hover:bg-cyan-700'
                      : 'bg-[#0B0E14] text-slate-400 border border-slate-700 hover:text-rose-400'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}

          {hearingProfile && (
            <button
              type="button"
              onClick={() => onSelectPreset('personalized')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activePresetId === 'personalized'
                  ? 'bg-emerald-400 text-slate-950 font-semibold'
                  : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/20'
              }`}
            >
              내 귀 맞춤 보정 프로파일
            </button>
          )}
        </div>
      </div>

      {/* Easy 3-Card Macro Controls (User-friendly instant tuning) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-[#131722] border border-slate-800/90 rounded-lg p-4 space-y-3">
          <div>
            <div className="text-sm font-semibold text-slate-100">발소리 크기</div>
            <div className="text-xs text-slate-400">미세한 발자국·재장전·부스럭 소리를 키웁니다</div>
          </div>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0B0E14] rounded-md border border-slate-800">
            {[
              { id: 'mild' as const, label: '부드럽게' },
              { id: 'pcbang' as const, label: '피시방 표준' },
              { id: 'max' as const, label: '최대 증폭' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFootstepMacro(item.id)}
                className={`py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  footstepLevel === item.id
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-[#131722] border border-slate-800/90 rounded-lg p-4 space-y-3">
          <div>
            <div className="text-sm font-semibold text-slate-100">총소리·폭음 억제</div>
            <div className="text-xs text-slate-400">총성·포격 소리는 눌러 귀를 보호합니다</div>
          </div>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0B0E14] rounded-md border border-slate-800">
            {[
              { id: 'off' as const, label: '약하게' },
              { id: 'balanced' as const, label: '균형 보호' },
              { id: 'strong' as const, label: '강력 억제' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setDuckingMacro(item.id)}
                className={`py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  duckingLevel === item.id
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-[#131722] border border-slate-800/90 rounded-lg p-4 space-y-3">
          <div>
            <div className="text-sm font-semibold text-slate-100">좌우·앞뒤 구분감</div>
            <div className="text-xs text-slate-400">적 방향 각도와 앞뒤 입체 분리 폭을 조절합니다</div>
          </div>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0B0E14] rounded-md border border-slate-800">
            {[
              { id: 'natural' as const, label: '자연스럽게' },
              { id: 'clear' as const, label: '선명 분리' },
              { id: 'wide' as const, label: '최대 확장' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSpatialMacro(item.id)}
                className={`py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  spatialLevel === item.id
                    ? 'bg-emerald-400 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Spectrum + Scenarios + Meters */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-[#131722] border border-slate-800/90 rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                실시간 사운드 분석 (원본 회색선 vs 증폭 시안)
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => testCue('footstep_concrete', 290)}
                className="px-2.5 py-1 text-xs rounded border border-slate-700 bg-[#0B0E14] text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
              >
                좌측 발소리
              </button>
              <button
                type="button"
                onClick={() => testCue('footstep_concrete', 70)}
                className="px-2.5 py-1 text-xs rounded border border-slate-700 bg-[#0B0E14] text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
              >
                우측 발소리
              </button>
              <button
                type="button"
                onClick={() => testCue('gunshot_rifle', 0)}
                className="px-2.5 py-1 text-xs rounded border border-slate-700 bg-[#0B0E14] text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
              >
                정면 총성
              </button>
            </div>
          </div>

          <canvas
            ref={spectrumCanvasRef}
            className="w-full h-[195px] rounded-md border border-slate-800 block"
          />

          {/* Scenario Selector inside Spectrum Card */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-400 mr-1">상황별 테스트:</span>
              {COMBAT_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScenario(sc.id)}
                  className={`px-2.5 py-1 rounded border transition-colors whitespace-nowrap ${
                    selectedScenarioId === sc.id
                      ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                      : 'border-slate-800 bg-[#0B0E14] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {sc.title}
                </button>
              ))}
            </div>
            <div className="text-slate-400">{activeScenario.description}</div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#131722] border border-slate-800/90 rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">실시간 음량 &amp; 지연시간</h2>
              <span className="text-xs font-mono text-emerald-400">
                {telemetry.totalLatencyMs > 0 ? `${telemetry.totalLatencyMs.toFixed(1)} ms` : 'Interactive'}
              </span>
            </div>

            <div className="space-y-3 text-xs font-mono">
              <div className="space-y-1">
                <div className="flex justify-between text-slate-300">
                  <span>LEFT (좌측)</span>
                  <span>
                    {telemetry.leftRmsDb > -90 ? `${telemetry.leftRmsDb.toFixed(1)} dB` : '-∞ dB'}
                  </span>
                </div>
                <div className="h-2.5 bg-[#080B10] rounded-sm overflow-hidden border border-slate-800">
                  <div
                    style={{ width: `${leftPct}%` }}
                    className="h-full bg-cyan-400 transition-[width] duration-75"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-slate-300">
                  <span>RIGHT (우측)</span>
                  <span>
                    {telemetry.rightRmsDb > -90 ? `${telemetry.rightRmsDb.toFixed(1)} dB` : '-∞ dB'}
                  </span>
                </div>
                <div className="h-2.5 bg-[#080B10] rounded-sm overflow-hidden border border-slate-800">
                  <div
                    style={{ width: `${rightPct}%` }}
                    className="h-full bg-cyan-400 transition-[width] duration-75"
                  />
                </div>
              </div>

              <div className="space-y-1 pt-1">
                <div className="flex justify-between text-slate-300">
                  <span>총성 억제 작동량</span>
                  <span className="text-amber-300">{telemetry.gainReductionDb.toFixed(1)} dB</span>
                </div>
                <div className="h-2.5 bg-[#080B10] rounded-sm overflow-hidden border border-slate-800">
                  <div
                    style={{ width: `${reductionPct}%` }}
                    className="h-full bg-amber-400 transition-[width] duration-75"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-slate-800/80">
            <button
              type="button"
              onClick={() => updateField('bypass', !params.bypass)}
              className={`w-full py-2 px-3 text-xs font-semibold rounded-md border transition-colors ${
                params.bypass
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  : 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
              }`}
            >
              {params.bypass ? '원본 ↔ 증폭 비교: 현재 원본' : '원본 ↔ 증폭 비교: 현재 증폭 ON'}
            </button>

            {desktop ? (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await desktop.applyApoDirectly(generateEqualizerApoConfig(params));
                    if (res.ok) {
                      if (sourceMode === 'display_audio' || sourceMode === 'mic_loopback') {
                        dspEngine.stopExternalCapture();
                      }
                      setDriverNotice('이중 소리 0% 드라이버 적용 완료 (<1ms)');
                    } else {
                      setDriverNotice(res.error ?? 'EqualizerAPO 설치를 먼저 확인하세요.');
                    }
                  }}
                  className="w-full py-2 px-3 text-xs font-semibold rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  관리자 드라이버 직접 적용 (이중 소리 0%)
                </button>
                {driverNotice && (
                  <div className="text-[11px] text-emerald-300 leading-snug">{driverNotice}</div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => downloadApoConfig(params)}
                  className="w-full py-2 px-3 text-xs font-medium rounded-md border border-slate-700 bg-[#0B0E14] text-slate-200 hover:border-slate-500 transition-colors flex items-center justify-center gap-2"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  Windows EqualizerAPO 파일 저장 (.txt)
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href="./downloads/SonarPlay-Pro-1.0.0-Portable.exe"
                    download="SonarPlay-Pro-1.0.0-Portable.exe"
                    className="py-1.5 px-2.5 text-[11px] font-semibold rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-center transition-colors"
                  >
                    관리자 EXE 받기
                  </a>
                  <a
                    href="./downloads/SonarPlay-Pro-Package.zip"
                    download="SonarPlay-Pro-Package.zip"
                    className="py-1.5 px-2.5 text-[11px] font-semibold rounded-md border border-slate-700 bg-[#0B0E14] text-cyan-300 hover:border-cyan-400 text-center transition-colors"
                  >
                    전체 ZIP 받기
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Pro Fine-Tuning EQ */}
      <div className="bg-[#131722] border border-slate-800/90 rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setShowProEq((v) => !v)}
          className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-800/30 transition-colors"
        >
          <div>
            <div className="text-sm font-semibold text-slate-100">
              세부 주파수(Hz) 및 이어폰 밸런스 직접 조절
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              180Hz 타격감 · 3.2kHz 마찰음 · 7.8kHz 앞/뒤 귓바퀴 단서 · 좌/우 청력 균형을 정밀하게 미세 조정합니다
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-cyan-300 font-medium shrink-0">
            <span>{showProEq ? '접기' : '세부 조절 열기'}</span>
            {showProEq ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {showProEq && (
          <div className="p-5 pt-2 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                <h3 className="text-xs font-semibold text-slate-300">01. 발소리 대역 증폭 &amp; 총소리 억제</h3>
                <button
                  type="button"
                  onClick={() => onChangeParams({ ...DEFAULT_DSP_PARAMS })}
                  className="text-xs text-slate-400 hover:text-slate-100 flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  기본값 복원
                </button>
              </div>

              <SliderControl
                label="발소리 저음 타격감 (180Hz)"
                hint="신발 뒤꿈치 울림과 실내 발자국 묵직함을 키웁니다 (75Hz 이하 폭음은 자동 차단)"
                value={params.footstepThudDb}
                min={-6}
                max={14}
                step={0.5}
                unit="dB"
                onChange={(v) => updateField('footstepThudDb', v)}
              />

              <SliderControl
                label="발소리 마찰음 &amp; 장전 선명도 (3.2kHz)"
                hint="모래·나무·철판 스침음과 재장전·고스트스텝을 분리합니다"
                value={params.footstepCrispDb}
                min={-6}
                max={14}
                step={0.5}
                unit="dB"
                onChange={(v) => updateField('footstepCrispDb', v)}
              />

              <SliderControl
                label="폭발·장갑차·전장 웅웅거림 컷 (520Hz)"
                hint="전차/수류탄 잔향이 발소리를 덮지 않도록 탁한 중저역을 비웁니다"
                value={params.mudScoopDb}
                min={-14}
                max={4}
                step={0.5}
                unit="dB"
                onChange={(v) => updateField('mudScoopDb', v)}
              />

              <SliderControl
                label="총성·섬광탄 1ms 순간 억제 (컴프레션)"
                hint="큰 총성은 즉시 눌러 귀를 보호하고 작은 발소리는 자동으로 끌어올립니다"
                value={params.gunshotDucking}
                min={0}
                max={100}
                step={1}
                unit="%"
                formatValue={(v) => `${v}`}
                onChange={(v) => updateField('gunshotDucking', v)}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                <h3 className="text-xs font-semibold text-slate-300">02. 360° 방향 분리 &amp; 개인 귀 밸런스</h3>
                <span className="text-xs font-mono text-slate-400">
                  {hearingProfile ? '맞춤 보정 반영됨' : '수동 조절'}
                </span>
              </div>

              <SliderControl
                label="앞/뒤 구분 귓바퀴 단서 (7.8kHz)"
                hint="정면과 후방 소리가 헷갈릴 때 고역대 음색 대비를 키워 앞뒤를 구분합니다"
                value={params.pinnaCueDb}
                min={-6}
                max={12}
                step={0.5}
                unit="dB"
                onChange={(v) => updateField('pinnaCueDb', v)}
              />

              <SliderControl
                label="좌우 공간 분리 확장 (M/S Stereo Width)"
                hint="Side 성분을 확장해 적이 왼쪽/오른쪽 몇 시 방향인지 각도감을 넓힙니다"
                value={params.stereoWidth}
                min={0.7}
                max={2.0}
                step={0.02}
                unit="x"
                formatValue={(v) => v.toFixed(2)}
                onChange={(v) => updateField('stereoWidth', v)}
              />

              <SliderControl
                label="좌/우 이어폰 청력 밸런스 보정"
                hint="음수는 왼쪽(L) 강조, 양수는 오른쪽(R) 강조로 시선 편향 오차를 교정합니다"
                value={params.lrBalanceDb}
                min={-6}
                max={6}
                step={0.2}
                unit="dB"
                formatValue={(v) =>
                  v === 0 ? '중앙 0.0' : v < 0 ? `L ${Math.abs(v).toFixed(1)}` : `R ${v.toFixed(1)}`
                }
                onChange={(v) => updateField('lrBalanceDb', v)}
              />

              <SliderControl
                label="마스터 출력 게인 (브릭월 리미터 보호)"
                hint="전체 음량 부스트 (-1.2dB 안전 리미터가 찢어짐을 자동 차단합니다)"
                value={params.masterGainDb}
                min={-12}
                max={10}
                step={0.5}
                unit="dB"
                onChange={(v) => updateField('masterGainDb', v)}
              />
            </div>
          </div>
        )}
      </div>

      <canvas ref={pipCanvasRef} width={340} height={144} className="hidden" />
      <video ref={pipVideoRef} muted playsInline className="hidden" />
    </div>
  );
};
