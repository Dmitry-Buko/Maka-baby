"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type WhiteNoiseSound = "brown" | "pink" | "rain" | "shush";
export type WhiteNoiseTimerMinutes = null | 15 | 30 | 60;

interface WhiteNoiseContextValue {
  playing: boolean;
  sound: WhiteNoiseSound;
  volume: number; // 0.05 .. 0.8
  timerMinutes: WhiteNoiseTimerMinutes;
  remainingSeconds: number | null;
  start: (overrideSound?: WhiteNoiseSound) => void;
  stop: () => void;
  toggle: () => void;
  setSound: (sound: WhiteNoiseSound) => void;
  setVolume: (volume: number) => void;
  setTimerMinutes: (minutes: WhiteNoiseTimerMinutes) => void;
}

const WhiteNoiseContext = createContext<WhiteNoiseContextValue | null>(null);

function createNoiseBuffer(ctx: AudioContext, sound: WhiteNoiseSound): AudioBuffer {
  const seconds = 4;
  const bufferSize = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  if (sound === "brown") {
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.025 * white) / 1.025;
      lastOut = data[i];
      data[i] *= 2.6;
    }
  } else if (sound === "pink" || sound === "rain") {
    // Paul Kellet's pink noise filter
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
  } else {
    // "shush" — white noise base, shaped by bandpass + rhythmic LFO
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.45;
    }
  }

  return buffer;
}

export function WhiteNoiseProvider({ children }: { children: React.ReactNode }) {
  const [playing, setPlaying] = useState(false);
  const [sound, setSoundState] = useState<WhiteNoiseSound>("brown");
  const [volume, setVolumeState] = useState<number>(0.3);
  const [timerMinutes, setTimerMinutesState] = useState<WhiteNoiseTimerMinutes>(null);
  const [endsAtMs, setEndsAtMs] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const lfoRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const playingRef = useRef(false);
  const volumeRef = useRef(volume);
  const soundRef = useRef(sound);
  const timerMinutesRef = useRef(timerMinutes);

  volumeRef.current = volume;
  soundRef.current = sound;
  timerMinutesRef.current = timerMinutes;

  const teardownAudio = useCallback(() => {
    try {
      sourceRef.current?.stop();
      sourceRef.current?.disconnect();
    } catch {
      // ignore
    }
    try {
      lfoRef.current?.stop();
      lfoRef.current?.disconnect();
    } catch {
      // ignore
    }
    try {
      void ctxRef.current?.close();
    } catch {
      // ignore
    }
    sourceRef.current = null;
    lfoRef.current = null;
    gainRef.current = null;
    ctxRef.current = null;
  }, []);

  const stop = useCallback(() => {
    teardownAudio();
    playingRef.current = false;
    setPlaying(false);
    setEndsAtMs(null);
    setRemainingSeconds(null);
  }, [teardownAudio]);

  const start = useCallback(
    (overrideSound?: WhiteNoiseSound) => {
      if (typeof window === "undefined") return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      teardownAudio();

      const activeSound = overrideSound ?? soundRef.current;
      const ctx = new AudioCtx();
      const buffer = createNoiseBuffer(ctx, activeSound);

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      if (activeSound === "brown") {
        filter.type = "lowpass";
        filter.frequency.value = 550;
      } else if (activeSound === "pink") {
        filter.type = "lowpass";
        filter.frequency.value = 1200;
      } else if (activeSound === "rain") {
        filter.type = "bandpass";
        filter.frequency.value = 950;
        filter.Q.value = 0.6;
      } else {
        // shush
        filter.type = "bandpass";
        filter.frequency.value = 1350;
        filter.Q.value = 1.4;
      }

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
      masterGain.gain.exponentialRampToValueAtTime(
        Math.max(0.02, volumeRef.current),
        ctx.currentTime + 0.4
      );

      if (activeSound === "shush" || activeSound === "rain") {
        const modGain = ctx.createGain();
        const lfo = ctx.createOscillator();
        const lfoDepth = ctx.createGain();

        if (activeSound === "shush") {
          modGain.gain.value = 0.55;
          lfo.frequency.value = 0.65; // ритмичное «ш-ш-ш» ~39 раз/мин
          lfoDepth.gain.value = 0.42;
        } else {
          modGain.gain.value = 0.85;
          lfo.frequency.value = 0.14; // плавные «волны» дождя
          lfoDepth.gain.value = 0.15;
        }

        lfo.connect(lfoDepth);
        lfoDepth.connect(modGain.gain);
        noise.connect(filter);
        filter.connect(modGain);
        modGain.connect(masterGain);
        lfo.start();
        lfoRef.current = lfo;
      } else {
        noise.connect(filter);
        filter.connect(masterGain);
      }

      masterGain.connect(ctx.destination);
      noise.start();

      ctxRef.current = ctx;
      sourceRef.current = noise;
      gainRef.current = masterGain;
      playingRef.current = true;
      setPlaying(true);

      if (timerMinutesRef.current) {
        const target = Date.now() + timerMinutesRef.current * 60 * 1000;
        setEndsAtMs(target);
        setRemainingSeconds(timerMinutesRef.current * 60);
      } else {
        setEndsAtMs(null);
        setRemainingSeconds(null);
      }
    },
    [teardownAudio]
  );

  const toggle = useCallback(() => {
    if (playingRef.current) {
      stop();
    } else {
      start();
    }
  }, [start, stop]);

  const setSound = useCallback(
    (next: WhiteNoiseSound) => {
      soundRef.current = next;
      setSoundState(next);
      if (playingRef.current) {
        start(next);
      }
    },
    [start]
  );

  const setVolume = useCallback((next: number) => {
    const clamped = Math.min(0.8, Math.max(0.05, next));
    volumeRef.current = clamped;
    setVolumeState(clamped);
    if (gainRef.current && ctxRef.current) {
      gainRef.current.gain.setTargetAtTime(clamped, ctxRef.current.currentTime, 0.08);
    }
  }, []);

  const setTimerMinutes = useCallback((minutes: WhiteNoiseTimerMinutes) => {
    timerMinutesRef.current = minutes;
    setTimerMinutesState(minutes);
    if (playingRef.current) {
      if (minutes) {
        const target = Date.now() + minutes * 60 * 1000;
        setEndsAtMs(target);
        setRemainingSeconds(minutes * 60);
      } else {
        setEndsAtMs(null);
        setRemainingSeconds(null);
      }
    }
  }, []);

  // Таймер автоотключения с мягким затуханием
  useEffect(() => {
    if (!playing || !endsAtMs) return;

    const id = setInterval(() => {
      const leftMs = endsAtMs - Date.now();
      if (leftMs <= 2000 && gainRef.current && ctxRef.current) {
        gainRef.current.gain.setTargetAtTime(0.0001, ctxRef.current.currentTime, 0.5);
      }
      if (leftMs <= 0) {
        stop();
      } else {
        setRemainingSeconds(Math.ceil(leftMs / 1000));
      }
    }, 1000);

    return () => clearInterval(id);
  }, [playing, endsAtMs, stop]);

  useEffect(() => {
    return () => teardownAudio();
  }, [teardownAudio]);

  const value = useMemo<WhiteNoiseContextValue>(
    () => ({
      playing,
      sound,
      volume,
      timerMinutes,
      remainingSeconds,
      start,
      stop,
      toggle,
      setSound,
      setVolume,
      setTimerMinutes,
    }),
    [
      playing,
      sound,
      volume,
      timerMinutes,
      remainingSeconds,
      start,
      stop,
      toggle,
      setSound,
      setVolume,
      setTimerMinutes,
    ]
  );

  return <WhiteNoiseContext.Provider value={value}>{children}</WhiteNoiseContext.Provider>;
}

export function useWhiteNoise(): WhiteNoiseContextValue {
  const ctx = useContext(WhiteNoiseContext);
  if (!ctx) throw new Error("useWhiteNoise must be used inside WhiteNoiseProvider");
  return ctx;
}
