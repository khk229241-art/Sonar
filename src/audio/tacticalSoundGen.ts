import { CombatScenarioId, TacticalSoundKind } from '../types/audio';
import { dspEngine } from './dspEngine';

/**
 * Synthesizes 360° spatialized tactical game sounds (footsteps, gunshots, reloads)
 * using Web Audio HRTF PannerNode + realistic front/rear pinna acoustic shaping.
 */
export class TacticalSoundGenerator {
  private noiseBuffer: AudioBuffer | null = null;
  private combatTimer: number | null = null;
  private beaconInterval: number | null = null;
  private currentYawDeg = 0;

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  public setListenerYaw(yawDeg: number): void {
    this.currentYawDeg = ((yawDeg % 360) + 360) % 360;
    const ctx = dspEngine.getContext();
    const rad = (this.currentYawDeg * Math.PI) / 180;
    const fx = Math.sin(rad);
    const fz = -Math.cos(rad);
    const listener = ctx.listener;
    const now = ctx.currentTime;

    if (listener.forwardX) {
      listener.forwardX.setValueAtTime(fx, now);
      listener.forwardY.setValueAtTime(0, now);
      listener.forwardZ.setValueAtTime(fz, now);
      listener.upX.setValueAtTime(0, now);
      listener.upY.setValueAtTime(1, now);
      listener.upZ.setValueAtTime(0, now);
      listener.positionX.setValueAtTime(0, now);
      listener.positionY.setValueAtTime(0, now);
      listener.positionZ.setValueAtTime(0, now);
    } else if ((listener as unknown as { setOrientation?: (...n: number[]) => void }).setOrientation) {
      (listener as unknown as { setOrientation: (...n: number[]) => void }).setOrientation(
        fx,
        0,
        fz,
        0,
        1,
        0
      );
    }
  }

  public getListenerYaw(): number {
    return this.currentYawDeg;
  }

  public playSpatialSound(
    kind: TacticalSoundKind,
    worldAngleDeg: number,
    distanceMeters = 6,
    routeThroughDsp = true
  ): void {
    const ctx = dspEngine.getContext();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    this.setListenerYaw(this.currentYawDeg);

    const rad = (worldAngleDeg * Math.PI) / 180;
    const x = Math.sin(rad) * distanceMeters;
    const z = -Math.cos(rad) * distanceMeters;

    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 1.6;
    panner.maxDistance = 40;
    panner.rolloffFactor = 1.15;

    const now = ctx.currentTime;
    if (panner.positionX) {
      panner.positionX.setValueAtTime(x, now);
      panner.positionY.setValueAtTime(0, now);
      panner.positionZ.setValueAtTime(z, now);
    } else {
      panner.setPosition(x, 0, z);
    }

    let relAngle = ((worldAngleDeg - this.currentYawDeg) % 360 + 360) % 360;
    if (relAngle > 180) relAngle -= 360;
    const rearFactor = Math.max(0, (Math.abs(relAngle) - 85) / 95);

    const pinnaLowpass = ctx.createBiquadFilter();
    pinnaLowpass.type = 'lowpass';
    pinnaLowpass.frequency.setValueAtTime(16500 - rearFactor * 11200, now);
    pinnaLowpass.Q.value = 0.72;

    const rearResonance = ctx.createBiquadFilter();
    rearResonance.type = 'peaking';
    rearResonance.frequency.setValueAtTime(1400, now);
    rearResonance.Q.value = 1.6;
    rearResonance.gain.setValueAtTime(rearFactor * 2.8, now);

    const destNode = routeThroughDsp ? dspEngine.getInputBus() : ctx.destination;
    pinnaLowpass.connect(rearResonance);
    rearResonance.connect(panner);
    panner.connect(destNode);

    this.synthesizeCue(ctx, pinnaLowpass, kind, now);

    window.setTimeout(() => {
      try {
        pinnaLowpass.disconnect();
        rearResonance.disconnect();
        panner.disconnect();
      } catch {
        // ignore
      }
    }, 600);
  }

  private synthesizeCue(
    ctx: AudioContext,
    target: AudioNode,
    kind: TacticalSoundKind,
    startTime: number
  ): void {
    const noiseBuf = this.ensureNoiseBuffer(ctx);

    if (kind === 'footstep_concrete' || kind === 'footstep_wood') {
      const isWood = kind === 'footstep_wood';
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isWood ? 195 : 155, startTime);
      osc.frequency.exponentialRampToValueAtTime(isWood ? 82 : 58, startTime + 0.085);

      oscGain.gain.setValueAtTime(0.001, startTime);
      oscGain.gain.linearRampToValueAtTime(isWood ? 0.52 : 0.44, startTime + 0.006);
      oscGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.11);

      osc.connect(oscGain);
      oscGain.connect(target);
      osc.start(startTime);
      osc.stop(startTime + 0.13);

      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isWood ? 2450 : 3400, startTime);
      bp.Q.value = isWood ? 1.8 : 1.4;

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.001, startTime);
      noiseGain.gain.linearRampToValueAtTime(0.38, startTime + 0.008);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.095);

      noise.connect(bp);
      bp.connect(noiseGain);
      noiseGain.connect(target);
      noise.start(startTime);
      noise.stop(startTime + 0.11);
    } else if (kind === 'gunshot_rifle') {
      const punchOsc = ctx.createOscillator();
      const punchGain = ctx.createGain();
      punchOsc.type = 'sawtooth';
      punchOsc.frequency.setValueAtTime(240, startTime);
      punchOsc.frequency.exponentialRampToValueAtTime(42, startTime + 0.12);
      punchGain.gain.setValueAtTime(0.95, startTime);
      punchGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.16);
      punchOsc.connect(punchGain);
      punchGain.connect(target);
      punchOsc.start(startTime);
      punchOsc.stop(startTime + 0.18);

      const crack = ctx.createBufferSource();
      crack.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(1650, startTime);
      hp.Q.value = 0.65;
      const crackGain = ctx.createGain();
      crackGain.gain.setValueAtTime(1.15, startTime);
      crackGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.24);
      crack.connect(hp);
      hp.connect(crackGain);
      crackGain.connect(target);
      crack.start(startTime);
      crack.stop(startTime + 0.26);
    } else if (kind === 'reload_click') {
      [0, 0.075].forEach((offset, idx) => {
        const t = startTime + offset;
        const n = ctx.createBufferSource();
        n.buffer = noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(idx === 0 ? 4100 : 5400, t);
        bp.Q.value = 3.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.45, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
        n.connect(bp);
        bp.connect(g);
        g.connect(target);
        n.start(t);
        n.stop(t + 0.05);
      });
    }
  }

  public startCalibrationBeacon(
    worldAngleDeg: number,
    distanceMeters: number,
    kind: TacticalSoundKind,
    routeThroughDsp: boolean
  ): void {
    this.stopCalibrationBeacon();
    let stepParity = 0;
    const trigger = () => {
      const effectiveKind =
        kind === 'footstep_concrete' && stepParity % 2 === 1 ? 'footstep_wood' : kind;
      this.playSpatialSound(effectiveKind, worldAngleDeg, distanceMeters, routeThroughDsp);
      stepParity++;
    };
    trigger();
    const intervalMs = kind === 'gunshot_rifle' ? 680 : 480;
    this.beaconInterval = window.setInterval(trigger, intervalMs);
  }

  public stopCalibrationBeacon(): void {
    if (this.beaconInterval !== null) {
      clearInterval(this.beaconInterval);
      this.beaconInterval = null;
    }
  }

  public startCombatSimulation(scenarioId: CombatScenarioId = 'delta_armored_flank'): void {
    this.stopCombatSimulation();
    dspEngine.setSourceMode('combat_sim');

    let tick = 0;
    const runTick = () => {
      if (scenarioId === 'delta_armored_flank') {
        // Delta Force: heavy front artillery/gunfire rumble vs lateral enemy infiltrating at 95°/265°
        const side = tick % 6 < 3 ? 95 : 265;
        this.playSpatialSound('footstep_concrete', side, 8.0, true);
        if (tick % 3 === 0) {
          window.setTimeout(() => {
            if (this.combatTimer !== null) {
              this.playSpatialSound('gunshot_rifle', 5, 3.2, true);
            }
          }, 170);
        }
      } else if (scenarioId === 'sudden_ghost_step') {
        // Sudden Attack: crisp ghost steps on wood/concrete + quick weapon swap/reload cue + sniper burst
        const pos = tick % 2 === 0 ? 55 : 305;
        this.playSpatialSound(tick % 4 === 0 ? 'footstep_wood' : 'footstep_concrete', pos, 5.2, true);
        if (tick % 4 === 2) {
          window.setTimeout(() => {
            if (this.combatTimer !== null) {
              this.playSpatialSound('reload_click', 310, 4.5, true);
            }
          }, 120);
        }
        if (tick % 6 === 1) {
          window.setTimeout(() => {
            if (this.combatTimer !== null) {
              this.playSpatialSound('gunshot_rifle', 345, 2.4, true);
            }
          }, 210);
        }
      } else if (scenarioId === 'valorant_flank') {
        const rearSweep = 145 + ((tick * 12) % 70);
        this.playSpatialSound(
          tick % 2 === 0 ? 'footstep_concrete' : 'footstep_wood',
          rearSweep,
          9.2,
          true
        );
        if (tick % 4 === 1) {
          window.setTimeout(() => {
            if (this.combatTimer !== null) {
              this.playSpatialSound('gunshot_rifle', 350, 2.3, true);
            }
          }, 150);
        }
      } else if (scenarioId === 'pubg_building') {
        const buildingAngle = tick % 8 < 4 ? 285 : 300;
        this.playSpatialSound('footstep_wood', buildingAngle, 4.2, true);
        if (tick % 3 === 0) {
          window.setTimeout(() => {
            if (this.combatTimer !== null) {
              this.playSpatialSound('gunshot_rifle', 75, 11.5, true);
            }
          }, 180);
        }
      } else {
        const sideAngle = tick % 6 < 3 ? 42 : 318;
        this.playSpatialSound('footstep_concrete', sideAngle, 6.2, true);
        if (tick % 5 === 2) {
          window.setTimeout(() => {
            if (this.combatTimer !== null) {
              this.playSpatialSound('reload_click', sideAngle, 5.0, true);
            }
          }, 140);
        }
        if (tick % 7 === 0) {
          window.setTimeout(() => {
            if (this.combatTimer !== null) {
              this.playSpatialSound('gunshot_rifle', 10, 3.0, true);
            }
          }, 220);
        }
      }
      tick++;
    };

    runTick();
    this.combatTimer = window.setInterval(runTick, 460);
  }

  public stopCombatSimulation(): void {
    if (this.combatTimer !== null) {
      clearInterval(this.combatTimer);
      this.combatTimer = null;
    }
    if (dspEngine.getSourceMode() === 'combat_sim') {
      dspEngine.setSourceMode('idle');
    }
  }
}

export const tacticalSoundGen = new TacticalSoundGenerator();
