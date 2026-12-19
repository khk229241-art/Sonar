import { CalibrationTrial, DspParams, HearingProfile } from '../types/audio';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function shortestAngleDiffDeg(targetDeg: number, userDeg: number): number {
  let diff = ((userDeg - targetDeg) % 360 + 360) % 360;
  if (diff > 180) diff -= 360;
  return diff;
}

export function isFrontBackConfusion(targetDeg: number, userDeg: number): boolean {
  const tRad = (targetDeg * Math.PI) / 180;
  const uRad = (userDeg * Math.PI) / 180;
  const tFront = Math.cos(tRad);
  const uFront = Math.cos(uRad);
  const absErr = Math.abs(shortestAngleDiffDeg(targetDeg, userDeg));
  return tFront * uFront < -0.15 && absErr > 65;
}

/**
 * Analyzes user's turn-to-sound trials and computes a personalized DSP optimization curve
 * tailored to their headphones and ear-canal acoustics.
 */
export function computePersonalizedProfile(
  trials: CalibrationTrial[],
  baseParams: DspParams
): HearingProfile {
  const count = trials.length;
  if (count === 0) {
    return {
      calibratedAt: Date.now(),
      trialCount: 0,
      avgAbsErrorDeg: 0,
      avgReactionMs: 0,
      frontBackConfusionRate: 0,
      leftRightBiasDeg: 0,
      recommendedAdjustments: ['방향 인식 테스트를 1회 이상 진행하면 자동 보정이 계산됩니다.'],
      appliedParams: { ...baseParams, bypass: false },
    };
  }

  const avgAbsErrorDeg = trials.reduce((acc, t) => acc + t.absErrorDeg, 0) / count;
  const avgReactionMs = trials.reduce((acc, t) => acc + t.reactionMs, 0) / count;
  const frontBackConfusedCount = trials.filter((t) => t.frontBackConfused).length;
  const frontBackConfusionRate = frontBackConfusedCount / count;

  const lateralErrors = trials.map((t) => {
    const tLat = Math.sin((t.targetAngleDeg * Math.PI) / 180);
    const uLat = Math.sin((t.userAngleDeg * Math.PI) / 180);
    return (uLat - tLat) * 45;
  });
  const leftRightBiasDeg = lateralErrors.reduce((a, b) => a + b, 0) / count;

  const next: DspParams = { ...baseParams, bypass: false };
  const adjustments: string[] = [];

  // 1. Front-Back Confusion Compensation
  if (frontBackConfusionRate >= 0.25) {
    next.pinnaCueDb = clamp(baseParams.pinnaCueDb + 4.5, -4, 12);
    next.mudScoopDb = clamp(baseParams.mudScoopDb - 2.5, -14, 0);
    adjustments.push(
      `실제 테스트에서 앞/뒤 혼동(${Math.round(frontBackConfusionRate * 100)}%)이 관찰되어 7.8kHz 귓바퀴 단서(+${next.pinnaCueDb.toFixed(1)}dB)와 520Hz 마스킹 컷(${next.mudScoopDb.toFixed(1)}dB)을 강화했습니다.`
    );
  } else {
    next.pinnaCueDb = clamp(baseParams.pinnaCueDb + 1.5, -4, 12);
    adjustments.push(
      `앞/뒤 판별이 안정적이어서 7.8kHz 정면 선명도(+${next.pinnaCueDb.toFixed(1)}dB)를 피로감 없는 수준으로 정밀 조정했습니다.`
    );
  }

  // 2. Angular Precision & Lateral Width Tuning
  if (avgAbsErrorDeg > 18) {
    next.stereoWidth = clamp(Number((baseParams.stereoWidth + 0.22).toFixed(2)), 0.8, 1.9);
    next.crossfeed = clamp(Number((baseParams.crossfeed * 0.5).toFixed(2)), 0, 0.25);
    adjustments.push(
      `평균 각도 오차(${avgAbsErrorDeg.toFixed(1)}°) 개선을 위해 M/S 좌우 분리폭을 ${next.stereoWidth.toFixed(2)}x로 넓히고 크로스피드를 줄였습니다.`
    );
  } else {
    next.stereoWidth = clamp(Number((baseParams.stereoWidth + 0.08).toFixed(2)), 0.8, 1.8);
    adjustments.push(
      `정확한 각도 포착(${avgAbsErrorDeg.toFixed(1)}° 오차)에 맞춰 스테레오 위상 왜곡 없이 ${next.stereoWidth.toFixed(2)}x로 유지했습니다.`
    );
  }

  // 3. L/R Ear Sensitivity / Turn Bias Compensation
  if (Math.abs(leftRightBiasDeg) > 4.5) {
    const balDelta = clamp(-leftRightBiasDeg * 0.12, -3.5, 3.5);
    next.lrBalanceDb = Number(clamp(baseParams.lrBalanceDb + balDelta, -6, 6).toFixed(1));
    const sideLabel = next.lrBalanceDb > 0 ? '우측(R)' : '좌측(L)';
    adjustments.push(
      `시선 회전 편향(${leftRightBiasDeg > 0 ? '+' : ''}${leftRightBiasDeg.toFixed(1)}°)을 보정하기 위해 ${sideLabel} 이어폰 출력 밸런스를 ${Math.abs(next.lrBalanceDb).toFixed(1)}dB 보강했습니다.`
    );
  } else {
    next.lrBalanceDb = 0;
  }

  // 4. Reaction Time -> Footstep Presence & Dynamic Compression
  if (avgReactionMs > 1900) {
    next.footstepCrispDb = clamp(baseParams.footstepCrispDb + 2.5, 0, 14);
    next.footstepThudDb = clamp(baseParams.footstepThudDb + 1.5, 0, 14);
    next.gunshotDucking = clamp(Math.round(baseParams.gunshotDucking + 12), 20, 100);
    adjustments.push(
      `평균 포착 시간(${Math.round(avgReactionMs)}ms) 단축을 위해 3.2kHz 발소리 마찰음(+${next.footstepCrispDb.toFixed(1)}dB) 및 총성 압축(${next.gunshotDucking}%)을 상향했습니다.`
    );
  } else {
    next.footstepCrispDb = clamp(baseParams.footstepCrispDb + 1.0, 0, 14);
    adjustments.push(
      `빠른 반응 속도(${Math.round(avgReactionMs)}ms)에 맞춰 발소리 어택 선명도(+${next.footstepCrispDb.toFixed(1)}dB)를 최적화했습니다.`
    );
  }

  return {
    calibratedAt: Date.now(),
    trialCount: count,
    avgAbsErrorDeg,
    avgReactionMs,
    frontBackConfusionRate,
    leftRightBiasDeg,
    recommendedAdjustments: adjustments,
    appliedParams: next,
  };
}
