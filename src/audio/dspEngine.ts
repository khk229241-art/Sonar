import { AudioSourceMode, AudioTelemetry, DspParams } from '../types/audio';
import { DEFAULT_DSP_PARAMS } from './presets';

function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

function gainToDb(gain: number): number {
  if (gain <= 1e-6) return -96;
  return 20 * Math.log10(gain);
}

export class TacticalDspEngine {
  private ctx: AudioContext | null = null;
  private params: DspParams = { ...DEFAULT_DSP_PARAMS };
  private sourceMode: AudioSourceMode = 'idle';
  private sourceListeners = new Set<(mode: AudioSourceMode) => void>();

  // External stream management
  private activeStream: MediaStream | null = null;
  private streamSourceNode: MediaStreamAudioSourceNode | null = null;

  // Input bus (external sources & tactical synth connect here)
  private inputBus: GainNode | null = null;

  // Bypass vs Wet crossfade buses
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;

  // DSP Chain Nodes
  private hpfNode: BiquadFilterNode | null = null;
  private thudFilter: BiquadFilterNode | null = null;
  private mudFilter: BiquadFilterNode | null = null;
  private crispFilter: BiquadFilterNode | null = null;
  private sibilanceGuard: BiquadFilterNode | null = null;
  private pinnaFilter: BiquadFilterNode | null = null;
  private gunshotComp: DynamicsCompressorNode | null = null;
  private makeupGainNode: GainNode | null = null;

  // M/S Stereo Width & L/R Balance Nodes
  private msSplitter: ChannelSplitterNode | null = null;
  private msMerger: ChannelMergerNode | null = null;
  private lDirectGain: GainNode | null = null;
  private rDirectGain: GainNode | null = null;
  private lCrossGain: GainNode | null = null;
  private rCrossGain: GainNode | null = null;
  private lBalanceGain: GainNode | null = null;
  private rBalanceGain: GainNode | null = null;
  private lrSplitter2: ChannelSplitterNode | null = null;
  private lrMerger2: ChannelMergerNode | null = null;

  private masterGainNode: GainNode | null = null;
  private safetyLimiter: DynamicsCompressorNode | null = null;

  // Analyzers
  private preAnalyser: AnalyserNode | null = null;
  private postAnalyser: AnalyserNode | null = null;
  private postSplitter: ChannelSplitterNode | null = null;
  private leftAnalyser: AnalyserNode | null = null;
  private rightAnalyser: AnalyserNode | null = null;

  private preFreqBuf: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(256));
  private postFreqBuf: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(256));
  private leftTimeBuf: Float32Array<ArrayBuffer> = new Float32Array(new ArrayBuffer(1024));
  private rightTimeBuf: Float32Array<ArrayBuffer> = new Float32Array(new ArrayBuffer(1024));

  public subscribeSourceMode(listener: (mode: AudioSourceMode) => void): () => void {
    this.sourceListeners.add(listener);
    return () => this.sourceListeners.delete(listener);
  }

  private emitSourceMode(mode: AudioSourceMode): void {
    this.sourceMode = mode;
    this.sourceListeners.forEach((fn) => fn(mode));
  }

  public initContext(): AudioContext {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    let ctx: AudioContext;
    try {
      ctx = new AudioCtx({
        latencyHint: 'interactive',
        sampleRate: 48000,
      });
    } catch {
      // Fallback for 44.1kHz-locked USB DACs or Bluetooth headsets
      ctx = new AudioCtx({
        latencyHint: 'interactive',
      });
    }
    this.ctx = ctx;

    // Input bus
    this.inputBus = ctx.createGain();
    this.inputBus.gain.value = 1.0;

    // Pre-DSP analyzer
    this.preAnalyser = ctx.createAnalyser();
    this.preAnalyser.fftSize = 512;
    this.preAnalyser.smoothingTimeConstant = 0.62;
    this.preFreqBuf = new Uint8Array(new ArrayBuffer(this.preAnalyser.frequencyBinCount));

    // Dry / Wet crossfade nodes
    this.dryGain = ctx.createGain();
    this.wetGain = ctx.createGain();

    // 1. Explosion / Redzone Sub-Bass HPF (75Hz cuts rumble without losing 150-220Hz footstep thud)
    this.hpfNode = ctx.createBiquadFilter();
    this.hpfNode.type = 'highpass';
    this.hpfNode.frequency.value = 75;
    this.hpfNode.Q.value = 0.707;

    // 2. Footstep Thud (180Hz)
    this.thudFilter = ctx.createBiquadFilter();
    this.thudFilter.type = 'peaking';
    this.thudFilter.frequency.value = 180;
    this.thudFilter.Q.value = 1.4;

    // 3. Mud & Grenade Reverb Scoop (520Hz)
    this.mudFilter = ctx.createBiquadFilter();
    this.mudFilter.type = 'peaking';
    this.mudFilter.frequency.value = 520;
    this.mudFilter.Q.value = 1.1;

    // 4. Footstep Crispness & Reload Click (3200Hz)
    this.crispFilter = ctx.createBiquadFilter();
    this.crispFilter.type = 'peaking';
    this.crispFilter.frequency.value = 3200;
    this.crispFilter.Q.value = 1.2;

    // 5. Ear-Fatigue Sibilance Guard (subtle -1.8dB notch at 6.2kHz prevents harsh metallic hiss)
    this.sibilanceGuard = ctx.createBiquadFilter();
    this.sibilanceGuard.type = 'peaking';
    this.sibilanceGuard.frequency.value = 6200;
    this.sibilanceGuard.Q.value = 2.4;
    this.sibilanceGuard.gain.value = -1.8;

    // 6. Pinna Front/Rear Spatial Cue (7800Hz)
    this.pinnaFilter = ctx.createBiquadFilter();
    this.pinnaFilter.type = 'highshelf';
    this.pinnaFilter.frequency.value = 7800;

    // 7. Ultra-Fast Gunshot Limiter & Footstep Makeup Compressor
    this.gunshotComp = ctx.createDynamicsCompressor();
    this.gunshotComp.attack.value = 0.001; // 1ms transient catch
    this.gunshotComp.release.value = 0.095; // Fast recovery so footsteps pop right back
    this.gunshotComp.knee.value = 8;

    this.makeupGainNode = ctx.createGain();

    // 8. M/S Stereo Spatial Matrix
    this.msSplitter = ctx.createChannelSplitter(2);
    this.msMerger = ctx.createChannelMerger(2);
    this.lDirectGain = ctx.createGain();
    this.rDirectGain = ctx.createGain();
    this.lCrossGain = ctx.createGain();
    this.rCrossGain = ctx.createGain();

    // 9. L/R Balance trim
    this.lrSplitter2 = ctx.createChannelSplitter(2);
    this.lrMerger2 = ctx.createChannelMerger(2);
    this.lBalanceGain = ctx.createGain();
    this.rBalanceGain = ctx.createGain();

    // 10. Master & Safety Brickwall Limiter
    this.masterGainNode = ctx.createGain();
    this.safetyLimiter = ctx.createDynamicsCompressor();
    this.safetyLimiter.threshold.value = -1.2;
    this.safetyLimiter.knee.value = 1.0;
    this.safetyLimiter.ratio.value = 20;
    this.safetyLimiter.attack.value = 0.0005;
    this.safetyLimiter.release.value = 0.045;

    // Post-DSP Analyzers
    this.postAnalyser = ctx.createAnalyser();
    this.postAnalyser.fftSize = 512;
    this.postAnalyser.smoothingTimeConstant = 0.62;
    this.postFreqBuf = new Uint8Array(new ArrayBuffer(this.postAnalyser.frequencyBinCount));

    this.postSplitter = ctx.createChannelSplitter(2);
    this.leftAnalyser = ctx.createAnalyser();
    this.rightAnalyser = ctx.createAnalyser();
    this.leftAnalyser.fftSize = 256;
    this.rightAnalyser.fftSize = 256;
    this.leftTimeBuf = new Float32Array(new ArrayBuffer(this.leftAnalyser.fftSize * 4));
    this.rightTimeBuf = new Float32Array(new ArrayBuffer(this.rightAnalyser.fftSize * 4));

    // Wire graph
    this.inputBus.connect(this.preAnalyser);

    // Dry path
    this.inputBus.connect(this.dryGain);
    this.dryGain.connect(this.safetyLimiter);

    // Wet path
    this.inputBus.connect(this.hpfNode);
    this.hpfNode.connect(this.thudFilter);
    this.thudFilter.connect(this.mudFilter);
    this.mudFilter.connect(this.crispFilter);
    this.crispFilter.connect(this.sibilanceGuard);
    this.sibilanceGuard.connect(this.pinnaFilter);
    this.pinnaFilter.connect(this.gunshotComp);
    this.gunshotComp.connect(this.makeupGainNode);

    // Stereo M/S Width Matrix
    this.makeupGainNode.connect(this.msSplitter);
    this.msSplitter.connect(this.lDirectGain, 0);
    this.msSplitter.connect(this.lCrossGain, 1);
    this.msSplitter.connect(this.rDirectGain, 1);
    this.msSplitter.connect(this.rCrossGain, 0);

    this.lDirectGain.connect(this.msMerger, 0, 0);
    this.lCrossGain.connect(this.msMerger, 0, 0);
    this.rDirectGain.connect(this.msMerger, 0, 1);
    this.rCrossGain.connect(this.msMerger, 0, 1);

    // L/R Balance
    this.msMerger.connect(this.lrSplitter2);
    this.lrSplitter2.connect(this.lBalanceGain, 0);
    this.lrSplitter2.connect(this.rBalanceGain, 1);
    this.lBalanceGain.connect(this.lrMerger2, 0, 0);
    this.rBalanceGain.connect(this.lrMerger2, 0, 1);

    this.lrMerger2.connect(this.masterGainNode);
    this.masterGainNode.connect(this.wetGain);
    this.wetGain.connect(this.safetyLimiter);

    // Output & Telemetry taps
    this.safetyLimiter.connect(this.postAnalyser);
    this.safetyLimiter.connect(this.postSplitter);
    this.postSplitter.connect(this.leftAnalyser, 0);
    this.postSplitter.connect(this.rightAnalyser, 1);
    this.safetyLimiter.connect(ctx.destination);

    this.applyParams(this.params);
    return ctx;
  }

  public getInputBus(): AudioNode {
    const ctx = this.initContext();
    if (!this.inputBus) {
      throw new Error('Input bus failed to initialize');
    }
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return this.inputBus;
  }

  public getContext(): AudioContext {
    return this.initContext();
  }

  public applyParams(next: DspParams): void {
    this.params = { ...next };
    if (
      !this.ctx ||
      !this.thudFilter ||
      !this.mudFilter ||
      !this.crispFilter ||
      !this.pinnaFilter ||
      !this.gunshotComp ||
      !this.makeupGainNode ||
      !this.dryGain ||
      !this.wetGain ||
      !this.masterGainNode ||
      !this.lDirectGain ||
      !this.rDirectGain ||
      !this.lCrossGain ||
      !this.rCrossGain ||
      !this.lBalanceGain ||
      !this.rBalanceGain
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const tau = 0.015;

    // Bypass toggle
    this.dryGain.gain.setTargetAtTime(next.bypass ? 1.0 : 0.0, now, tau);
    this.wetGain.gain.setTargetAtTime(next.bypass ? 0.0 : 1.0, now, tau);

    // Tactical EQ
    this.thudFilter.gain.setTargetAtTime(next.footstepThudDb, now, tau);
    this.mudFilter.gain.setTargetAtTime(next.mudScoopDb, now, tau);
    this.crispFilter.gain.setTargetAtTime(next.footstepCrispDb, now, tau);
    this.pinnaFilter.gain.setTargetAtTime(next.pinnaCueDb, now, tau);

    // Gunshot Ducking Compressor (0..100%)
    const duckNorm = Math.max(0, Math.min(1, next.gunshotDucking / 100));
    const threshold = -6 - duckNorm * 28; // -6dB down to -34dB
    const ratio = 1.2 + duckNorm * 11.8; // 1.2:1 up to 13:1
    const makeupDb = duckNorm * 7.2;
    this.gunshotComp.threshold.setTargetAtTime(threshold, now, tau);
    this.gunshotComp.ratio.setTargetAtTime(ratio, now, tau);
    this.makeupGainNode.gain.setTargetAtTime(dbToGain(makeupDb), now, tau);

    // M/S Stereo Width & Crossfeed with mild energy normalization on extreme width
    const w = Math.max(0.7, Math.min(2.0, next.stereoWidth));
    const cf = Math.max(0, Math.min(0.4, next.crossfeed));
    const widthNorm = 1 / (1 + Math.max(0, w - 1) * 0.14);
    const directCoef = 0.5 * (1 + w) * (1 - cf) * widthNorm;
    const crossCoef = (0.5 * (1 - w) + cf * 0.5 * (1 + w)) * widthNorm;
    this.lDirectGain.gain.setTargetAtTime(directCoef, now, tau);
    this.rDirectGain.gain.setTargetAtTime(directCoef, now, tau);
    this.lCrossGain.gain.setTargetAtTime(crossCoef, now, tau);
    this.rCrossGain.gain.setTargetAtTime(crossCoef, now, tau);

    // L/R Individual Ear Balance
    const bal = next.lrBalanceDb;
    const leftGain = bal < 0 ? dbToGain(Math.abs(bal) * 0.5) : dbToGain(-bal * 0.5);
    const rightGain = bal > 0 ? dbToGain(Math.abs(bal) * 0.5) : dbToGain(bal * 0.5);
    this.lBalanceGain.gain.setTargetAtTime(leftGain, now, tau);
    this.rBalanceGain.gain.setTargetAtTime(rightGain, now, tau);

    // Master Gain
    this.masterGainNode.gain.setTargetAtTime(dbToGain(next.masterGainDb), now, tau);
  }

  public getParams(): DspParams {
    return { ...this.params };
  }

  public getSourceMode(): AudioSourceMode {
    return this.sourceMode;
  }

  public setSourceMode(mode: AudioSourceMode): void {
    this.emitSourceMode(mode);
  }

  public async startSystemAudioCapture(): Promise<void> {
    this.stopExternalCapture();
    const ctx = this.initContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      throw new Error('IFRAME_DISPLAY_CAPTURE_BLOCKED');
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 2,
        } as MediaTrackConstraints,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (
        msg.includes('permissions policy') ||
        msg.includes('display-capture') ||
        (window.self !== window.top && err instanceof Error && err.name === 'NotAllowedError')
      ) {
        throw new Error('IFRAME_DISPLAY_CAPTURE_BLOCKED');
      }
      throw err;
    }

    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) {
      stream.getTracks().forEach((t) => t.stop());
      throw new Error('공유 창에서 "시스템 오디오 공유" 또는 "탭 오디오 공유" 체크박스가 선택되지 않았습니다.');
    }

    // Stop video track immediately so GPU/CPU overhead stays near zero
    stream.getVideoTracks().forEach((vt) => vt.stop());

    this.activeStream = stream;
    this.streamSourceNode = ctx.createMediaStreamSource(stream);
    this.streamSourceNode.connect(this.getInputBus());
    this.emitSourceMode('display_audio');

    audioTracks[0].addEventListener('ended', () => {
      this.stopExternalCapture();
    });
  }

  public async startLoopbackInputCapture(): Promise<void> {
    this.stopExternalCapture();
    const ctx = this.initContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 2,
      },
    });

    const audioTracks = stream.getAudioTracks();
    this.activeStream = stream;
    this.streamSourceNode = ctx.createMediaStreamSource(stream);
    this.streamSourceNode.connect(this.getInputBus());
    this.emitSourceMode('mic_loopback');

    if (audioTracks[0]) {
      audioTracks[0].addEventListener('ended', () => {
        this.stopExternalCapture();
      });
    }
  }

  public stopExternalCapture(): void {
    if (this.streamSourceNode) {
      try {
        this.streamSourceNode.disconnect();
      } catch {
        // ignore disconnect errors
      }
      this.streamSourceNode = null;
    }
    if (this.activeStream) {
      this.activeStream.getTracks().forEach((t) => t.stop());
      this.activeStream = null;
    }
    if (this.sourceMode === 'display_audio' || this.sourceMode === 'mic_loopback') {
      this.emitSourceMode('idle');
    }
  }

  public getSpectrumData(): { pre: Uint8Array; post: Uint8Array } {
    if (this.preAnalyser && this.postAnalyser) {
      this.preAnalyser.getByteFrequencyData(this.preFreqBuf);
      this.postAnalyser.getByteFrequencyData(this.postFreqBuf);
    }
    return { pre: this.preFreqBuf, post: this.postFreqBuf };
  }

  public getTelemetry(): AudioTelemetry {
    if (!this.ctx || !this.leftAnalyser || !this.rightAnalyser || !this.gunshotComp || !this.safetyLimiter) {
      return {
        sampleRate: 48000,
        baseLatencyMs: 0,
        outputLatencyMs: 0,
        totalLatencyMs: 0,
        gainReductionDb: 0,
        leftRmsDb: -96,
        rightRmsDb: -96,
        isClipping: false,
        isBluetoothHandsFreeWarning: false,
      };
    }

    this.leftAnalyser.getFloatTimeDomainData(this.leftTimeBuf);
    this.rightAnalyser.getFloatTimeDomainData(this.rightTimeBuf);

    let sumL = 0;
    let sumR = 0;
    let peak = 0;
    for (let i = 0; i < this.leftTimeBuf.length; i++) {
      const l = this.leftTimeBuf[i];
      const r = this.rightTimeBuf[i];
      sumL += l * l;
      sumR += r * r;
      const absMax = Math.max(Math.abs(l), Math.abs(r));
      if (absMax > peak) peak = absMax;
    }

    const rmsL = Math.sqrt(sumL / this.leftTimeBuf.length);
    const rmsR = Math.sqrt(sumR / this.rightTimeBuf.length);

    const baseMs = (this.ctx.baseLatency || 0) * 1000;
    const outMs = (this.ctx.outputLatency || 0) * 1000;

    return {
      sampleRate: this.ctx.sampleRate,
      baseLatencyMs: baseMs,
      outputLatencyMs: outMs,
      totalLatencyMs: baseMs + outMs,
      gainReductionDb: this.params.bypass ? 0 : this.gunshotComp.reduction,
      leftRmsDb: gainToDb(rmsL),
      rightRmsDb: gainToDb(rmsR),
      isClipping: peak > 0.98 || this.safetyLimiter.reduction < -2.5,
      isBluetoothHandsFreeWarning: this.ctx.sampleRate <= 16000,
    };
  }
}

export const dspEngine = new TacticalDspEngine();
