"use client";

import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

/**
 * Оффлайн-генератор мягкого розового/коричневого «белого шума» на Web Audio API
 * для быстрого успокоения малыша без переключения в другие приложения.
 */
export function WhiteNoiseButton() {
  const [playing, setPlaying] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);

  const stopNoise = () => {
    try {
      sourceRef.current?.stop();
      sourceRef.current?.disconnect();
      void ctxRef.current?.close();
    } catch {
      // ignore
    }
    sourceRef.current = null;
    ctxRef.current = null;
    setPlaying(false);
  };

  const startNoise = () => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Мягкий brown/pink-like шум (гораздо приятнее уху малыша, чем резкий белый)
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = data[i];
      data[i] *= 2.2;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 650;

    const gain = ctx.createGain();
    gain.gain.value = 0.25;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    ctxRef.current = ctx;
    sourceRef.current = noise;
    setPlaying(true);
  };

  useEffect(() => {
    return () => stopNoise();
  }, []);

  return (
    <button
      type="button"
      onClick={() => (playing ? stopNoise() : startNoise())}
      className="px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95"
      style={{
        backgroundColor: playing ? "var(--accent-sleep)" : "var(--bg-surface-soft)",
        color: playing ? "#fff" : "var(--text-secondary)",
      }}
      title="Мягкий белый шум для укладывания"
    >
      {playing ? <Volume2 className="w-4 h-4 animate-pulse" /> : <VolumeX className="w-4 h-4" />}
      <span>{playing ? "Шум вкл" : "Шум"}</span>
    </button>
  );
}
