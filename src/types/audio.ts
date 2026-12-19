export type BuiltinGamePresetId =
  | 'all_games'
  | 'pcbang_footstep'
  | 'delta_force'
  | 'sudden_attack'
  | 'valorant'
  | 'pubg'
  | 'cs2'
  | 'apex'
  | 'tarkov'
  | 'personalized';

export type GamePresetId = BuiltinGamePresetId | `custom:${string}`;

export type CombatScenarioId =
  | 'valorant_flank'
  | 'delta_armored_flank'
  | 'sudden_ghost_step'
  | 'pubg_building'
  | 'cs2_fake_reload';

export interface CombatScenario {
  id: CombatScenarioId;
  title: string;
  description: string;
}

export interface DspParams {
  /** Master bypass: false = DSP active, true = raw unprocessed audio */
  bypass: boolean;
  /** Output master gain in dB (-12 to +10) */
  masterGainDb: number;
  /** 180Hz low-mid footstep heel/thud boost in dB (-6 to +14) */
  footstepThudDb: number;
  /** 520Hz muddy/explosion scoop in dB (-14 to +4) */
  mudScoopDb: number;
  /** 3.2kHz footstep grit/reload crispness boost in dB (-6 to +14) */
  footstepCrispDb: number;
  /** 7.8kHz front/pinna high-shelf directionality cue in dB (-6 to +12) */
  pinnaCueDb: number;
  /** Gunshot dynamic compression intensity (0 = off, 100 = aggressive PC-bang limiter) */
  gunshotDucking: number;
  /** Stereo M/S spatial width (0.7 = narrow, 1.0 = natural, 2.0 = ultra-wide) */
  stereoWidth: number;
  /** Left/Right ear balance (-6 dB left to +6 dB right) */
  lrBalanceDb: number;
  /** Subtle binaural crossfeed (0 to 0.4) to reduce extreme headphone fatigue while preserving ITD */
  crossfeed: number;
}

export interface GamePreset {
  id: GamePresetId;
  name: string;
  subtitle: string;
  params: DspParams;
  isCustom?: boolean;
}

export type AudioSourceMode = 'idle' | 'display_audio' | 'mic_loopback' | 'combat_sim';

export interface AudioTelemetry {
  sampleRate: number;
  baseLatencyMs: number;
  outputLatencyMs: number;
  totalLatencyMs: number;
  gainReductionDb: number;
  leftRmsDb: number;
  rightRmsDb: number;
  isClipping: boolean;
  isBluetoothHandsFreeWarning: boolean;
}

export type TacticalSoundKind = 'footstep_concrete' | 'footstep_wood' | 'gunshot_rifle' | 'reload_click';

export interface CalibrationTrial {
  id: string;
  soundKind: TacticalSoundKind;
  targetAngleDeg: number; // 0 = Front, 90 = Right, 180 = Back, 270 = Left
  distanceMeters: number;
  userAngleDeg: number;
  errorDeg: number; // signed shortest angular diff
  absErrorDeg: number;
  frontBackConfused: boolean;
  reactionMs: number;
  timestamp: number;
}

export interface HearingProfile {
  calibratedAt: number;
  trialCount: number;
  avgAbsErrorDeg: number;
  avgReactionMs: number;
  frontBackConfusionRate: number; // 0..1
  leftRightBiasDeg: number; // negative = tends to aim left, positive = tends to aim right
  recommendedAdjustments: string[];
  appliedParams: DspParams;
}

export interface SonarApoStatus {
  installed: boolean;
  hasBackup: boolean;
  hasConfigurator?: boolean;
  isAdmin?: boolean;
  hasVbCable?: boolean;
  configPath: string;
}

export interface SonarActionResult {
  ok: boolean;
  error?: string;
  configPath?: string;
}

export interface SonarDesktopBridge {
  isDesktop: boolean;
  checkApoStatus: () => Promise<SonarApoStatus>;
  applyApoDirectly: (configText: string) => Promise<SonarActionResult>;
  restoreApoBackup: () => Promise<SonarActionResult>;
  openSoundSettings: () => Promise<SonarActionResult>;
  openAppVolume: () => Promise<SonarActionResult>;
  openVolumeMixer: () => Promise<SonarActionResult>;
  openApoConfigurator: () => Promise<SonarActionResult>;
  openExternalUrl: (url: string) => Promise<SonarActionResult>;
  elevateAudioPriority: () => Promise<SonarActionResult>;
}

declare global {
  interface Window {
    sonarDesktop?: SonarDesktopBridge;
  }
}
