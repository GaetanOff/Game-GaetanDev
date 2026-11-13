"use client";

import { useSyncExternalStore } from "react";

/**
 * Effets sonores synthétisés avec la Web Audio API : aucun fichier audio à
 * charger (ni licence à gérer). Le réglage on/off est mémorisé dans le navigateur.
 */
export type SoundName = "deal" | "flip" | "chip" | "click" | "win" | "blackjack" | "lose" | "push" | "bonus" | "tick" | "ball";

const STORAGE_KEY = "casino:sound";
let enabled = true;
let loaded = false;
let ctx: AudioContext | null = null;
const listeners = new Set<() => void>();

function loadSetting() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    enabled = window.localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    enabled = true;
  }
}

export function setSoundEnabled(value: boolean) {
  enabled = value;
  try {
    window.localStorage.setItem(STORAGE_KEY, value ? "on" : "off");
  } catch {
    /* stockage indisponible (navigation privée) : réglage non mémorisé */
  }
  for (const l of listeners) l();
}

export function useSoundEnabled(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      loadSetting();
      return enabled;
    },
    () => true,
  );
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(ac: AudioContext, freq: number, at: number, duration: number, type: OscillatorType = "sine", volume = 0.18) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start(at);
  osc.stop(at + duration + 0.02);
}

function noise(ac: AudioContext, at: number, duration: number, frequency: number, volume = 0.25) {
  const length = Math.max(1, Math.floor(ac.sampleRate * duration));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = 0.9;
  const gain = ac.createGain();
  gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(at);
}

export function playSound(name: SoundName) {
  loadSetting();
  if (!enabled) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + 0.01;
  switch (name) {
    case "deal":
      noise(ac, t, 0.07, 2600, 0.3);
      break;
    case "flip":
      noise(ac, t, 0.05, 4200, 0.22);
      tone(ac, 660, t + 0.02, 0.06, "triangle", 0.05);
      break;
    case "chip":
      tone(ac, 2300, t, 0.05, "triangle", 0.08);
      tone(ac, 3200, t + 0.035, 0.06, "triangle", 0.06);
      break;
    case "click":
      tone(ac, 1400, t, 0.03, "square", 0.03);
      break;
    case "win":
      [523.25, 659.25, 783.99].forEach((f, i) => tone(ac, f, t + i * 0.1, 0.22, "sine", 0.16));
      break;
    case "blackjack":
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(ac, f, t + i * 0.09, 0.3, "sine", 0.17));
      [1567.98, 2093].forEach((f, i) => tone(ac, f, t + 0.4 + i * 0.07, 0.25, "triangle", 0.06));
      break;
    case "lose":
      tone(ac, 311.13, t, 0.22, "triangle", 0.14);
      tone(ac, 233.08, t + 0.18, 0.38, "triangle", 0.14);
      break;
    case "push":
      tone(ac, 440, t, 0.14, "sine", 0.12);
      tone(ac, 440, t + 0.16, 0.14, "sine", 0.1);
      break;
    case "tick":
      // Bille qui heurte les séparateurs de la roue.
      tone(ac, 2600 + Math.random() * 500, t, 0.018, "square", 0.025);
      break;
    case "ball":
      // Bille qui tombe dans sa case.
      noise(ac, t, 0.09, 1800, 0.25);
      tone(ac, 900, t + 0.02, 0.08, "triangle", 0.07);
      tone(ac, 1300, t + 0.11, 0.05, "triangle", 0.04);
      break;
    case "bonus":
      [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => tone(ac, f, t + i * 0.06, 0.2, "triangle", 0.1));
      break;
  }
}
