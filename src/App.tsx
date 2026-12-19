import { useCallback, useEffect, useState } from 'react';
import { dspEngine } from './audio/dspEngine';
import { DEFAULT_DSP_PARAMS, GAME_PRESETS } from './audio/presets';
import { tacticalSoundGen } from './audio/tacticalSoundGen';
import { BackgroundGuidePanel } from './components/BackgroundGuidePanel';
import { CalibrationArena } from './components/CalibrationArena';
import { DspMixerPanel } from './components/DspMixerPanel';
import { ActiveTab, TopBar } from './components/TopBar';
import {
  AudioSourceMode,
  CombatScenarioId,
  DspParams,
  GamePreset,
  GamePresetId,
  HearingProfile,
} from './types/audio';

const STORAGE_PARAMS_KEY = 'sonarplay_dsp_params_v1';
const STORAGE_PRESET_KEY = 'sonarplay_preset_v1';
const STORAGE_CUSTOM_PRESETS_KEY = 'sonarplay_custom_presets_v1';
const STORAGE_PROFILE_KEY = 'sonarplay_hearing_profile_v1';

function loadSavedParams(): DspParams {
  try {
    const raw = localStorage.getItem(STORAGE_PARAMS_KEY);
    if (raw) return { ...DEFAULT_DSP_PARAMS, ...JSON.parse(raw) };
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_DSP_PARAMS };
}

function loadSavedPreset(): GamePresetId {
  try {
    const raw = localStorage.getItem(STORAGE_PRESET_KEY);
    if (raw) return raw as GamePresetId;
  } catch {
    // ignore
  }
  return 'all_games';
}

function loadSavedCustomPresets(): GamePreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_PRESETS_KEY);
    if (raw) return JSON.parse(raw) as GamePreset[];
  } catch {
    // ignore
  }
  return [];
}

function loadSavedProfile(): HearingProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
    if (raw) return JSON.parse(raw) as HearingProfile;
  } catch {
    // ignore
  }
  return null;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('console');
  const [dspParams, setDspParams] = useState<DspParams>(loadSavedParams);
  const [activePresetId, setActivePresetId] = useState<GamePresetId>(loadSavedPreset);
  const [customPresets, setCustomPresets] = useState<GamePreset[]>(loadSavedCustomPresets);
  const [selectedScenarioId, setSelectedScenarioId] =
    useState<CombatScenarioId>('delta_armored_flank');
  const [hearingProfile, setHearingProfile] = useState<HearingProfile | null>(loadSavedProfile);
  const [sourceMode, setSourceMode] = useState<AudioSourceMode>(() => dspEngine.getSourceMode());
  const [captureError, setCaptureError] = useState<string | null>(null);

  useEffect(() => {
    dspEngine.applyParams(dspParams);
    try {
      localStorage.setItem(STORAGE_PARAMS_KEY, JSON.stringify(dspParams));
    } catch {
      // ignore
    }
  }, [dspParams]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PRESET_KEY, activePresetId);
    } catch {
      // ignore
    }
  }, [activePresetId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_PRESETS_KEY, JSON.stringify(customPresets));
    } catch {
      // ignore
    }
  }, [customPresets]);

  useEffect(() => {
    return dspEngine.subscribeSourceMode(setSourceMode);
  }, []);

  const handleSelectPreset = useCallback(
    (id: GamePresetId) => {
      setActivePresetId(id);
      if (id === 'personalized' && hearingProfile) {
        setDspParams({ ...hearingProfile.appliedParams, bypass: false });
        return;
      }
      const found =
        GAME_PRESETS.find((p) => p.id === id) ?? customPresets.find((p) => p.id === id);
      if (found) {
        setDspParams({ ...found.params });
      }
    },
    [customPresets, hearingProfile]
  );

  const handleAddCustomPreset = useCallback(
    (name: string) => {
      const id = `custom:${Date.now()}` as GamePresetId;
      const newPreset: GamePreset = {
        id,
        name,
        subtitle: '사용자 직접 추가 게임 커스텀 프로파일',
        params: { ...dspParams, bypass: false },
        isCustom: true,
      };
      setCustomPresets((prev) => [...prev, newPreset]);
      setActivePresetId(id);
    },
    [dspParams]
  );

  const handleDeleteCustomPreset = useCallback(
    (id: GamePresetId) => {
      setCustomPresets((prev) => prev.filter((p) => p.id !== id));
      if (activePresetId === id) {
        setActivePresetId('all_games');
      }
    },
    [activePresetId]
  );

  const handleApplyPersonalizedParams = useCallback((profile: HearingProfile) => {
    setHearingProfile(profile);
    setDspParams({ ...profile.appliedParams, bypass: false });
    setActivePresetId('personalized');
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }, []);

  const handleResetAllSettings = useCallback(() => {
    tacticalSoundGen.stopCombatSimulation();
    tacticalSoundGen.stopCalibrationBeacon();
    dspEngine.stopExternalCapture();
    setCaptureError(null);
    setDspParams({ ...DEFAULT_DSP_PARAMS });
    setActivePresetId('all_games');
    setCustomPresets([]);
    setHearingProfile(null);
    setSelectedScenarioId('delta_armored_flank');
    try {
      localStorage.removeItem(STORAGE_PARAMS_KEY);
      localStorage.removeItem(STORAGE_PRESET_KEY);
      localStorage.removeItem(STORAGE_CUSTOM_PRESETS_KEY);
      localStorage.removeItem(STORAGE_PROFILE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const handleStartSystemCapture = useCallback(async () => {
    setCaptureError(null);
    tacticalSoundGen.stopCombatSimulation();
    try {
      await dspEngine.startSystemAudioCapture();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : '시스템 오디오 공유 권한이 거부되었거나 지원되지 않는 환경입니다.';
      setCaptureError(msg);
      setActiveTab('background');
    }
  }, []);

  const handleStartLoopbackCapture = useCallback(async () => {
    setCaptureError(null);
    tacticalSoundGen.stopCombatSimulation();
    try {
      await dspEngine.startLoopbackInputCapture();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : '오디오 입력 장치 접근 권한을 확인해주세요.';
      setCaptureError(msg);
      setActiveTab('background');
    }
  }, []);

  const handleStopCapture = useCallback(() => {
    dspEngine.stopExternalCapture();
  }, []);

  const handleToggleLiveCapture = useCallback(() => {
    const mode = dspEngine.getSourceMode();
    if (mode === 'display_audio' || mode === 'mic_loopback') {
      handleStopCapture();
    } else {
      void handleStartSystemCapture();
    }
  }, [handleStartSystemCapture, handleStopCapture]);

  const handleToggleCombatSim = useCallback(() => {
    if (dspEngine.getSourceMode() === 'combat_sim') {
      tacticalSoundGen.stopCombatSimulation();
    } else {
      dspEngine.stopExternalCapture();
      tacticalSoundGen.startCombatSimulation(selectedScenarioId);
    }
  }, [selectedScenarioId]);

  const handleSelectScenario = useCallback((id: CombatScenarioId) => {
    setSelectedScenarioId(id);
    if (dspEngine.getSourceMode() === 'combat_sim') {
      tacticalSoundGen.startCombatSimulation(id);
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        sourceMode={sourceMode}
        onToggleLiveCapture={handleToggleLiveCapture}
      />

      <main className="flex-1 w-full max-w-[1380px] mx-auto px-6 py-6">
        {activeTab === 'console' && (
          <DspMixerPanel
            params={dspParams}
            activePresetId={activePresetId}
            customPresets={customPresets}
            selectedScenarioId={selectedScenarioId}
            sourceMode={sourceMode}
            hearingProfile={hearingProfile}
            onChangeParams={(next) => {
              setDspParams(next);
            }}
            onSelectPreset={handleSelectPreset}
            onAddCustomPreset={handleAddCustomPreset}
            onDeleteCustomPreset={handleDeleteCustomPreset}
            onSelectScenario={handleSelectScenario}
            onToggleCombatSim={handleToggleCombatSim}
            onToggleLiveCapture={handleToggleLiveCapture}
            onResetAllSettings={handleResetAllSettings}
            onOpenCalibration={() => setActiveTab('calibration')}
            onOpenBackgroundGuide={() => setActiveTab('background')}
          />
        )}

        {activeTab === 'calibration' && (
          <CalibrationArena
            dspParams={dspParams}
            hearingProfile={hearingProfile}
            onApplyPersonalizedParams={handleApplyPersonalizedParams}
            onToggleBypass={(bypass) => setDspParams((prev) => ({ ...prev, bypass }))}
          />
        )}

        {activeTab === 'background' && (
          <BackgroundGuidePanel
            params={dspParams}
            sourceMode={sourceMode}
            captureError={captureError}
            onStartSystemCapture={handleStartSystemCapture}
            onStartLoopbackCapture={handleStartLoopbackCapture}
            onStopCapture={handleStopCapture}
          />
        )}
      </main>
    </div>
  );
}
