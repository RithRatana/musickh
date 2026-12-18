"use client";

import React, { useEffect, useRef } from "react";

interface WaveformCanvasProps {
  buffer?: AudioBuffer;
  color: string;
  trimStartSec: number;
  trimEndSec: number;
  widthPx: number;
  heightPx?: number;
}

export function WaveformCanvas({
  buffer,
  color,
  trimStartSec,
  trimEndSec,
  widthPx,
  heightPx = 34,
}: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const drawW = Math.max(24, Math.floor(widthPx));
    const drawH = Math.max(20, heightPx);
    canvas.width = drawW * dpr;
    canvas.height = drawH * dpr;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, drawW, drawH);

    const midY = drawH / 2;
    ctx.strokeStyle = `${color}44`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(drawW, midY);
    ctx.stroke();

    if (!buffer || buffer.length === 0 || buffer.duration <= 0) return;

    const channel = buffer.getChannelData(0);
    const startSample = Math.max(0, Math.floor((trimStartSec / buffer.duration) * channel.length));
    const endSample = Math.min(
      channel.length,
      Math.max(startSample + 1, Math.floor((trimEndSec / buffer.duration) * channel.length))
    );
    const span = endSample - startSample;
    const barStep = 2;
    const barCount = Math.max(8, Math.floor(drawW / barStep));

    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;

    for (let i = 0; i < barCount; i += 1) {
      const from = startSample + Math.floor((i / barCount) * span);
      const to = Math.max(from + 1, startSample + Math.floor(((i + 1) / barCount) * span));
      const stride = Math.max(1, Math.floor((to - from) / 32));
      let peak = 0;
      for (let s = from; s < to; s += stride) {
        const abs = Math.abs(channel[s] || 0);
        if (abs > peak) peak = abs;
      }
      const barH = Math.max(2, peak * (drawH - 4));
      ctx.fillRect(i * barStep, midY - barH / 2, 1.5, barH);
    }
  }, [buffer, color, heightPx, trimEndSec, trimStartSec, widthPx]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-x-1.5 bottom-1 top-6 h-[34px] w-[calc(100%-12px)]"
      aria-hidden="true"
    />
  );
}
