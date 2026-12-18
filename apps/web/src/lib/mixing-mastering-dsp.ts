import { createImpulseResponse } from "@/lib/audio-wav-export";

export type ReverbSpace = "room" | "hall" | "plate" | "booth";

export interface ChannelSettings {
  volume: number;
  pan: number;
  muted: boolean;
  solo: boolean;
  lowDb: number;
  midDb: number;
  highDb: number;
  highpassHz: number;
  deEsser: number;
  compAmount: number;
  reverbWet: number;
  reverbSpace: ReverbSpace;
  delayWet: number;
  delayMs: number;
  hpfEnabled: boolean;
  eqEnabled: boolean;
  deEsserEnabled: boolean;
  compressorEnabled: boolean;
  reverbEnabled: boolean;
  delayEnabled: boolean;
}

export interface MasterSettings {
  gain: number;
  punch: number;
  warmth: number;
  limiterCeilingDb: number;
  targetLufs: -14 | -11 | -9 | -16;
  vocalPocket: boolean;
}

export const DEFAULT_CHANNEL_SETTINGS: ChannelSettings = {
  volume: 1,
  pan: 0,
  muted: false,
  solo: false,
  lowDb: 0,
  midDb: 0,
  highDb: 0,
  highpassHz: 20,
  deEsser: 0,
  compAmount: 0,
  reverbWet: 0,
  reverbSpace: "room",
  delayWet: 0,
  delayMs: 220,
  hpfEnabled: true,
  eqEnabled: true,
  deEsserEnabled: true,
  compressorEnabled: true,
  reverbEnabled: true,
  delayEnabled: true,
};

export const DEFAULT_VOCAL_SETTINGS: ChannelSettings = {
  ...DEFAULT_CHANNEL_SETTINGS,
  lowDb: -1,
  midDb: 2.5,
  highDb: 3,
  highpassHz: 90,
  deEsser: 0.25,
  compAmount: 0.45,
  reverbWet: 0.18,
  reverbSpace: "hall",
  delayWet: 0.08,
};

export const DEFAULT_BEAT_SETTINGS: ChannelSettings = {
  ...DEFAULT_CHANNEL_SETTINGS,
  volume: 0.92,
  lowDb: 1.5,
  midDb: -1.5,
  highDb: 1,
  highpassHz: 30,
  compAmount: 0.25,
  delayMs: 200,
};

export const REVERB_SPACES: Record<
  ReverbSpace,
  { duration: number; decay: number; labelEn: string; labelKm: string }
> = {
  room: { duration: 1.1, decay: 3, labelEn: "Small Room", labelKm: "បន្ទប់តូច" },
  hall: { duration: 2.1, decay: 2.4, labelEn: "Warm Hall", labelKm: "សាលកក់ក្ដៅ" },
  plate: { duration: 1.6, decay: 1.9, labelEn: "Concert Plate", labelKm: "ស្ទូឌីយោ Plate" },
  booth: { duration: 0.65, decay: 4, labelEn: "Studio Booth", labelKm: "បន្ទប់អាត់សំឡេង" },
};

export interface MixerSourceStart {
  when?: number;
  offset?: number;
  duration?: number;
}

export function connectMasterBus(
  ctx: BaseAudioContext,
  settings: MasterSettings,
  destination: AudioNode,
  bypass: boolean,
  analyser?: AnalyserNode
): GainNode {
  const masterGain = ctx.createGain();
  const lufsBoost =
    settings.targetLufs === -9 ? 1.28 : settings.targetLufs === -11 ? 1.18 : settings.targetLufs === -16 ? 0.92 : 1;
  masterGain.gain.value = bypass ? 1 : settings.gain * lufsBoost;

  const warmthShaper = ctx.createWaveShaper();
  const curve = new Float32Array(256);
  const amount = (bypass ? 0 : settings.warmth) * 6;
  for (let i = 0; i < curve.length; i += 1) {
    const x = (i * 2) / curve.length - 1;
    curve[i] = amount <= 0.01 ? x : ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  warmthShaper.curve = curve;
  warmthShaper.oversample = "2x";

  const masterComp = ctx.createDynamicsCompressor();
  if (bypass) {
    masterComp.threshold.value = 0;
    masterComp.ratio.value = 1;
  } else {
    masterComp.threshold.value = -16 - settings.punch * 10;
    masterComp.knee.value = 8;
    masterComp.ratio.value = 1.5 + settings.punch * 3.5;
    masterComp.attack.value = 0.008;
    masterComp.release.value = 0.14;
  }

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = settings.limiterCeilingDb;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.05;

  masterGain.connect(warmthShaper);
  warmthShaper.connect(masterComp);
  masterComp.connect(limiter);
  if (analyser) {
    limiter.connect(analyser);
    analyser.connect(destination);
  } else {
    limiter.connect(destination);
  }
  return masterGain;
}

export function connectMixerChannel(
  ctx: BaseAudioContext,
  buffer: AudioBuffer,
  settings: ChannelSettings,
  options: {
    destination: AudioNode;
    isVocal?: boolean;
    hasVocal?: boolean;
    vocalPocket?: boolean;
    bypass?: boolean;
    muted?: boolean;
    anySolo?: boolean;
    analyser?: AnalyserNode;
    start?: MixerSourceStart;
  }
): AudioBufferSourceNode {
  const {
    destination,
    isVocal = false,
    hasVocal = false,
    vocalPocket = false,
    bypass = false,
    muted = false,
    anySolo = false,
    analyser,
    start = {},
  } = options;
  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const effectiveMute = muted || settings.muted || (anySolo && !settings.solo);
  const channelGain = ctx.createGain();
  channelGain.gain.value = effectiveMute ? 0 : bypass ? 1 : settings.volume;

  if (bypass) {
    source.connect(channelGain);
    if (analyser) {
      channelGain.connect(analyser);
      analyser.connect(destination);
    } else {
      channelGain.connect(destination);
    }
  } else {
    const highpass = ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = settings.hpfEnabled ? settings.highpassHz : 0;

    const low = ctx.createBiquadFilter();
    low.type = "lowshelf";
    low.frequency.value = 100;
    low.gain.value = settings.eqEnabled ? settings.lowDb : 0;

    const mid = ctx.createBiquadFilter();
    mid.type = "peaking";
    mid.frequency.value = 2500;
    mid.Q.value = 1.1;
    const vocalPocketCut = !isVocal && hasVocal && vocalPocket ? 2.5 : 0;
    mid.gain.value = settings.eqEnabled ? settings.midDb - vocalPocketCut : 0;

    const deEsser = ctx.createBiquadFilter();
    deEsser.type = "peaking";
    deEsser.frequency.value = 6500;
    deEsser.Q.value = 2.4;
    deEsser.gain.value = settings.deEsserEnabled && settings.deEsser > 0 ? -settings.deEsser * 7.5 : 0;

    const high = ctx.createBiquadFilter();
    high.type = "highshelf";
    high.frequency.value = 8000;
    high.gain.value = settings.eqEnabled ? settings.highDb : 0;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = settings.compressorEnabled ? -12 - settings.compAmount * 18 : 0;
    compressor.ratio.value = settings.compressorEnabled ? 1 + settings.compAmount * 5 : 1;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.12;

    const panner = ctx.createStereoPanner();
    panner.pan.value = settings.pan;

    source.connect(highpass);
    highpass.connect(low);
    low.connect(mid);
    mid.connect(deEsser);
    deEsser.connect(high);
    high.connect(compressor);
    compressor.connect(panner);
    panner.connect(channelGain);
    if (analyser) {
      channelGain.connect(analyser);
      analyser.connect(destination);
    } else {
      channelGain.connect(destination);
    }

    if (settings.reverbEnabled && settings.reverbWet > 0.01) {
      const space = REVERB_SPACES[settings.reverbSpace] || REVERB_SPACES.hall;
      const convolver = ctx.createConvolver();
      convolver.buffer = createImpulseResponse(ctx, space.duration, space.decay);
      const wetGain = ctx.createGain();
      wetGain.gain.value = effectiveMute ? 0 : settings.reverbWet * settings.volume;
      compressor.connect(convolver);
      convolver.connect(wetGain);
      wetGain.connect(destination);
    }

    if (settings.delayEnabled && settings.delayWet > 0.01) {
      const delay = ctx.createDelay(1);
      delay.delayTime.value = settings.delayMs / 1000;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.28;
      const wetGain = ctx.createGain();
      wetGain.gain.value = effectiveMute ? 0 : settings.delayWet * settings.volume;
      compressor.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(wetGain);
      wetGain.connect(destination);
    }
  }

  if (start.duration === undefined) {
    source.start(start.when ?? 0, start.offset ?? 0);
  } else {
    source.start(start.when ?? 0, start.offset ?? 0, start.duration);
  }
  return source;
}
