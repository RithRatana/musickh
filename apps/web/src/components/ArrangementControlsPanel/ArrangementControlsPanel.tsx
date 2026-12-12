"use client";

import React from "react";
import { Music2, ShieldAlert, Sliders } from "lucide-react";
import styles from "./ArrangementControlsPanel.module.css";

export type RecreationMode = "authorized_melody_recreation" | "original_composition";

export interface ArrangementState {
  drums_style: string;
  bass_style: string;
  chord_progression: string;
  harmony_texture: string;
  structure: string;
  dynamics: string;
}

interface ArrangementControlsPanelProps {
  isKm: boolean;
  recreationMode: RecreationMode;
  onRecreationModeChange: (mode: RecreationMode) => void;
  genre: string;
  onGenreChange: (v: string) => void;
  mood: string;
  onMoodChange: (v: string) => void;
  bpm: number;
  onBpmChange: (v: number) => void;
  instruments: string[];
  onToggleInstrument: (inst: string) => void;
  arrangement: ArrangementState;
  onArrangementChange: (next: ArrangementState) => void;
  melodyRightsConfirmed: boolean;
  onMelodyRightsConfirmedChange: (v: boolean) => void;
  commercialUseRequested: boolean;
  onCommercialUseRequestedChange: (v: boolean) => void;
}

const GENRES = ["Khmer Pop", "Modern Ballad", "R&B / Soul", "Synthwave", "Acoustic Folk", "Lo-Fi Chill", "EDM / Dance"];
const MOODS = ["Uplifting", "Emotional", "Romantic", "Energetic", "Melancholic", "Cinematic"];
const INSTRUMENT_OPTIONS = [
  "Piano",
  "Acoustic Guitar",
  "Electric Guitar",
  "Synth Pad",
  "Strings",
  "Bass Guitar",
  "Khmer Traditional",
  "Studio Drums",
];

export function ArrangementControlsPanel({
  isKm,
  recreationMode,
  onRecreationModeChange,
  genre,
  onGenreChange,
  mood,
  onMoodChange,
  bpm,
  onBpmChange,
  instruments,
  onToggleInstrument,
  arrangement,
  onArrangementChange,
  melodyRightsConfirmed,
  onMelodyRightsConfirmedChange,
  commercialUseRequested,
  onCommercialUseRequestedChange,
}: ArrangementControlsPanelProps) {
  const updateArr = (key: keyof ArrangementState, value: string) => {
    onArrangementChange({ ...arrangement, [key]: value });
  };

  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <div className={styles.title}>
          <Music2 className="h-4 w-4 text-[#FF2BD6]" />
          <span>
            {isKm
              ? "របៀបបង្កើតភ្លេងថ្មី និងការគ្រប់គ្រង Arrangement"
              : "Instrumental Recreation Mode & Arrangement"}
          </span>
        </div>
        <span className={styles.badge}>ACE-Step Text-Only</span>
      </div>

      {/* Mode Selection */}
      <div className={styles.modeGrid}>
        <button
          type="button"
          onClick={() => onRecreationModeChange("authorized_melody_recreation")}
          className={`${styles.modeCard} ${
            recreationMode === "authorized_melody_recreation" ? styles.modeCardActive : ""
          }`}
        >
          <div className={styles.modeTitle}>
            {isKm ? "A. បង្កើតភ្លេងថ្មីដោយរក្សា Melody មានសិទ្ធិ" : "A. Authorized Melody Recreation"}
          </div>
          <div className={styles.modeDesc}>
            {isKm
              ? "រក្សា Melody ដើម (ត្រូវមានសិទ្ធិអនុញ្ញាត) និងបង្កើតភ្លេង + Arrangement ថ្មីទាំងស្រុង ដោយមិនយកភ្លេងដើមធ្វើ Conditioning។"
              : "Preserves authorized melody while generating a brand-new instrumental & arrangement (never conditions on original instrumental)."}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onRecreationModeChange("original_composition")}
          className={`${styles.modeCard} ${
            recreationMode === "original_composition" ? styles.modeCardActive : ""
          }`}
        >
          <div className={styles.modeTitle}>
            {isKm ? "B. ស្នាដៃ Original Composition ថ្មី" : "B. Original Composition"}
          </div>
          <div className={styles.modeDesc}>
            {isKm
              ? "បង្កើត Melody ថ្មី Chord ថ្មី និង Instrumental ថ្មីទាំងស្រុង ដោយមិនចម្លង Melody ឬ Arrangement របស់អ្នកដទៃ។"
              : "Creates an original melody, chord progression, and new instrumental without copying third-party recordings or arrangements."}
          </div>
        </button>
      </div>

      {/* Genre, Mood, Tempo */}
      <div className={styles.grid3}>
        <div>
          <label className={styles.fieldLabel}>{isKm ? "ប្រភេទភ្លេង (Genre)" : "Music Genre"}</label>
          <select
            className={styles.selectInput}
            value={genre}
            onChange={(e) => onGenreChange(e.target.value)}
          >
            {GENRES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={styles.fieldLabel}>{isKm ? "អារម្មណ៍ (Mood)" : "Mood"}</label>
          <select
            className={styles.selectInput}
            value={mood}
            onChange={(e) => onMoodChange(e.target.value)}
          >
            {MOODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={styles.fieldLabel}>{isKm ? "ល្បឿន (Tempo BPM)" : "Tempo (BPM)"}</label>
          <input
            type="number"
            min={50}
            max={200}
            className={styles.numberInput}
            value={bpm}
            onChange={(e) => onBpmChange(Math.max(50, Math.min(200, Number(e.target.value) || 105)))}
          />
        </div>
      </div>

      {/* Instruments */}
      <div>
        <label className={styles.fieldLabel}>{isKm ? "ឧបករណ៍ភ្លេង (Instruments)" : "Select Instruments"}</label>
        <div className={styles.chipGroup}>
          {INSTRUMENT_OPTIONS.map((inst) => {
            const active = instruments.includes(inst);
            return (
              <button
                key={inst}
                type="button"
                onClick={() => onToggleInstrument(inst)}
                className={`${styles.chip} ${active ? styles.chipActive : ""}`}
              >
                {inst}
              </button>
            );
          })}
        </div>
      </div>

      {/* Arrangement Controls */}
      <div className={styles.grid3}>
        <div>
          <label className={styles.fieldLabel}>
            <Sliders className="inline h-3 w-3 mr-1 text-[#B026FF]" />
            {isKm ? "ស្គរ (Drums)" : "Drums & Percussion"}
          </label>
          <select
            className={styles.selectInput}
            value={arrangement.drums_style}
            onChange={(e) => updateArr("drums_style", e.target.value)}
          >
            <option value="modern_kit">Modern Studio Kit</option>
            <option value="acoustic_live">Acoustic Live Drums</option>
            <option value="electronic_808">Electronic / 808 Groove</option>
            <option value="minimal_percussion">Minimal Percussion</option>
          </select>
        </div>

        <div>
          <label className={styles.fieldLabel}>{isKm ? "បាស (Bass Line)" : "Bass Line"}</label>
          <select
            className={styles.selectInput}
            value={arrangement.bass_style}
            onChange={(e) => updateArr("bass_style", e.target.value)}
          >
            <option value="warm_sub">Warm Sub Bass</option>
            <option value="fingerstyle_electric">Fingerstyle Electric Bass</option>
            <option value="synth_arp_bass">Synth Pulse Bass</option>
          </select>
        </div>

        <div>
          <label className={styles.fieldLabel}>{isKm ? "លំដាប់ Chord" : "Chord Progression"}</label>
          <select
            className={styles.selectInput}
            value={arrangement.chord_progression}
            onChange={(e) => updateArr("chord_progression", e.target.value)}
          >
            <option value="auto_original">Auto Original Progression</option>
            <option value="pop_uplift_I_V_vi_IV">I - V - vi - IV (Uplifting)</option>
            <option value="ballad_vi_IV_I_V">vi - IV - I - V (Emotional)</option>
            <option value="khmer_pentatonic_mode">Pentatonic Harmonic Mode</option>
          </select>
        </div>

        <div>
          <label className={styles.fieldLabel}>{isKm ? "Harmony & Texture" : "Harmony & Texture"}</label>
          <select
            className={styles.selectInput}
            value={arrangement.harmony_texture}
            onChange={(e) => updateArr("harmony_texture", e.target.value)}
          >
            <option value="layered_pads">Layered Pads & Strings</option>
            <option value="intimate_acoustic">Intimate Acoustic Texture</option>
            <option value="wide_synth_stack">Wide Stereo Synth Stack</option>
          </select>
        </div>

        <div>
          <label className={styles.fieldLabel}>{isKm ? "រចនាសម្ព័ន្ធបទ" : "Song Structure"}</label>
          <select
            className={styles.selectInput}
            value={arrangement.structure}
            onChange={(e) => updateArr("structure", e.target.value)}
          >
            <option value="intro_verse_chorus_outro">Intro - Verse - Chorus - Outro</option>
            <option value="verse_chorus_bridge_outro">Verse - Chorus - Bridge - Outro</option>
            <option value="minimal_radio_edit">Radio Edit Build</option>
          </select>
        </div>

        <div>
          <label className={styles.fieldLabel}>{isKm ? "ថាមពលភ្លេង (Dynamics)" : "Musical Dynamics"}</label>
          <select
            className={styles.selectInput}
            value={arrangement.dynamics}
            onChange={(e) => updateArr("dynamics", e.target.value)}
          >
            <option value="dynamic_build">Dynamic Verse-to-Chorus Build</option>
            <option value="steady_groove">Steady Groove</option>
            <option value="cinematic_crescendo">Cinematic Crescendo</option>
          </select>
        </div>
      </div>

      {/* Copyright & Commercial Rights Controls */}
      <div className={styles.copyrightBox}>
        {recreationMode === "authorized_melody_recreation" && (
          <label className={styles.checkRow}>
            <input
              type="checkbox"
              checked={melodyRightsConfirmed}
              onChange={(e) => onMelodyRightsConfirmedChange(e.target.checked)}
              className="mt-0.5 accent-[#FF2BD6]"
            />
            <span>
              {isKm
                ? "ខ្ញុំបញ្ជាក់ថាខ្ញុំមានសិទ្ធិ ឬការអនុញ្ញាតត្រឹមត្រូវលើ Melody ដើមសម្រាប់ Mode នេះ។"
                : "I confirm I hold valid rights or license to use the original melody in this mode."}
            </span>
          </label>
        )}

        <label className={styles.checkRow}>
          <input
            type="checkbox"
            checked={commercialUseRequested}
            onChange={(e) => onCommercialUseRequestedChange(e.target.checked)}
            className="mt-0.5 accent-[#B026FF]"
          />
          <span>
            {isKm
              ? "ស្នើសុំពិនិត្យសិទ្ធិប្រើប្រាស់ពាណិជ្ជកម្ម (Commercial Export Review)"
              : "Request commercial distribution review (enforces model license & rights check)"}
          </span>
        </label>

        <div className={styles.legalNote}>
          <ShieldAlert className="inline h-3.5 w-3.5 mr-1 text-[#FF2BD6]" />
          {isKm
            ? "ចំណាំច្បាប់៖ ការផ្លាស់ប្តូរ Arrangement ឬកាត់បន្ថយភាពស្រដៀងគ្នា មិនមែនជាការធានាថាផុត Copyright ដោយស្វ័យប្រវត្តិទេ។ ស្នាដៃពាណិជ្ជកម្មត្រូវមានសិទ្ធិច្បាស់លាស់។"
            : "Legal Notice: Changing an arrangement or lowering audio similarity does not automatically clear copyright. Commercial release requires valid rights."}
        </div>
      </div>
    </section>
  );
}
