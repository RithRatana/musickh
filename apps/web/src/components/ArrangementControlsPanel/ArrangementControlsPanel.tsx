"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Music2, Sliders, Sparkles, Wand2 } from "lucide-react";
import { StudioAccordion, StudioSelect } from "@/components/StudioSelect";
import styles from "./ArrangementControlsPanel.module.css";

export type RecreationMode = "original_composition" | "authorized_melody_recreation";
export type ArrangementMode = "auto" | "custom";

export interface ArrangementState {
  drum_mode: "auto" | "off" | "on";
  drums_style: string;
  bass_style: string;
  chord_progression: string;
  harmony_texture: string;
  structure: string;
  dynamics: string;
}

interface ArrangementControlsPanelProps {
  isKm: boolean;
  arrangementMode: ArrangementMode;
  onArrangementModeChange: (mode: ArrangementMode) => void;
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
}

const GENRES = [
  "Khmer Pop",
  "Modern Ballad",
  "R&B / Soul",
  "Synthwave",
  "Acoustic Folk",
  "Lo-Fi Chill",
  "EDM / Dance",
];
const MOODS = ["Emotional", "Uplifting", "Romantic", "Energetic", "Melancholic", "Cinematic"];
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

const DRUM_OPTIONS = [
  { value: "modern_kit", label: "Modern Studio Kit" },
  { value: "acoustic_live", label: "Acoustic Live Drums" },
  { value: "electronic_808", label: "Electronic / 808 Groove" },
  { value: "minimal_percussion", label: "Minimal Percussion" },
];

const BASS_OPTIONS = [
  { value: "warm_sub", label: "Warm Sub Bass" },
  { value: "fingerstyle_electric", label: "Fingerstyle Electric Bass" },
  { value: "synth_arp_bass", label: "Synth Pulse Bass" },
];

const CHORD_OPTIONS = [
  { value: "auto_original", label: "Auto Original" },
  { value: "pop_uplift_I_V_vi_IV", label: "I - V - vi - IV (Uplifting)" },
  { value: "ballad_vi_IV_I_V", label: "vi - IV - I - V (Emotional)" },
  { value: "khmer_pentatonic_mode", label: "Pentatonic Mode" },
];

const HARMONY_OPTIONS = [
  { value: "layered_pads", label: "Layered Pads & Strings" },
  { value: "intimate_acoustic", label: "Intimate Acoustic" },
  { value: "wide_synth_stack", label: "Wide Stereo Synth" },
];

const STRUCTURE_OPTIONS = [
  { value: "intro_verse_chorus_outro", label: "Intro · Verse · Chorus · Outro" },
  { value: "verse_chorus_bridge_outro", label: "Verse · Chorus · Bridge · Outro" },
  { value: "minimal_radio_edit", label: "Radio Edit Build" },
];

const DYNAMICS_OPTIONS = [
  { value: "dynamic_build", label: "Dynamic Build" },
  { value: "steady_groove", label: "Steady Groove" },
  { value: "cinematic_crescendo", label: "Cinematic Crescendo" },
];

export function ArrangementControlsPanel({
  isKm,
  arrangementMode,
  onArrangementModeChange,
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
}: ArrangementControlsPanelProps) {
  const updateArr = (key: keyof ArrangementState, value: string) => {
    onArrangementChange({ ...arrangement, [key]: value });
  };

  const isAuto = arrangementMode === "auto";
  const drumLabel = DRUM_OPTIONS.find((d) => d.value === arrangement.drums_style)?.label || "Modern Kit";
  const [instOpen, setInstOpen] = useState(false);
  const instRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!instOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (instRef.current && !instRef.current.contains(e.target as Node)) {
        setInstOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [instOpen]);

  const instrumentSummary = instruments.length
    ? instruments.length <= 2
      ? instruments.join(", ")
      : `${instruments.slice(0, 2).join(", ")} +${instruments.length - 2}`
    : isKm
    ? "ជ្រើសរើសឧបករណ៍"
    : "Select instruments...";

  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <div className={styles.title}>
          <Music2 className="h-3.5 w-3.5 text-[#EC4899]" />
          <span>
            {isKm ? "ភ្លេងថ្មី & Auto-Master" : "New Instrumental & Auto-Master"}
          </span>
        </div>

        {/* Clean Segmented Toggle: Auto vs Custom */}
        <div className={styles.modeToggle}>
          <button
            type="button"
            onClick={() => onArrangementModeChange("auto")}
            className={`${styles.toggleBtn} ${isAuto ? styles.toggleBtnActive : ""}`}
          >
            <Wand2 className="h-3 w-3" />
            <span>Auto</span>
          </button>
          <button
            type="button"
            onClick={() => onArrangementModeChange("custom")}
            className={`${styles.toggleBtn} ${!isAuto ? styles.toggleBtnActive : ""}`}
          >
            <Sliders className="h-3 w-3" />
            <span>{isKm ? "កំណត់ខ្លួនឯង" : "Custom"}</span>
          </button>
        </div>
      </div>

      {isAuto ? (
        <div className={styles.autoSummary}>
          <div className={styles.autoTop}>
            <div className={styles.autoIcon}>
              <Sparkles className="h-3.5 w-3.5 text-[#F472B6]" />
            </div>
            <div className={styles.autoText}>
              <div className={styles.autoHeading}>
                {isKm
                  ? "AI បង្កើតភ្លេងថ្មី 100% Original + Auto Mix & Master"
                  : "AI Auto-Generates 100% Original Instrumental + Auto-Master"}
              </div>
              <p className={styles.autoDesc}>
                {isKm
                  ? "រក្សាសំឡេង Model ឱ្យច្បាស់ និងបង្កើតភ្លេងថ្មីទាំងស្រុងដាច់ Copyright ដោយស្វ័យប្រវត្តិ។"
                  : "Keeps singer timbre & belting highs while composing a copyright-free studio master automatically."}
              </p>
            </div>
          </div>

          <div className={styles.autoPills}>
            <span>{isKm ? "ភ្លេងថ្មី 100%" : "100% Original Music"}</span>
            <span>{isKm ? "Auto BPM & Key" : "Auto BPM & Key"}</span>
            <span>{isKm ? "សំឡេងស្រែកខ្លាំង" : "Strong Belting Vocals"}</span>
            <span>{isKm ? "Master -13.5 LUFS" : "Auto-Master -13.5 LUFS"}</span>
          </div>
        </div>
      ) : (
        <div className={styles.customBody}>
          {/* Slim 1-Row Recreation Mode Switcher */}
          <div className={styles.modeGrid}>
            <button
              type="button"
              onClick={() => onRecreationModeChange("original_composition")}
              className={`${styles.modeCard} ${
                recreationMode === "original_composition" ? styles.modeCardActive : ""
              }`}
            >
              <div className={styles.modeTitle}>
                {isKm ? "ភ្លេង & Melody ថ្មី 100%" : "100% Original Composition"}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onRecreationModeChange("authorized_melody_recreation")}
              className={`${styles.modeCard} ${
                recreationMode === "authorized_melody_recreation" ? styles.modeCardActive : ""
              }`}
            >
              <div className={styles.modeTitle}>
                {isKm ? "រក្សា Melody មានសិទ្ធិ" : "Authorized Melody"}
              </div>
            </button>
          </div>

          {/* Core Controls: Genre, Mood, Tempo */}
          <div className={styles.grid3}>
            <div>
              <label className={styles.fieldLabel}>{isKm ? "ប្រភេទភ្លេង" : "Genre"}</label>
              <StudioSelect
                value={genre === "auto" ? "Khmer Pop" : genre}
                ariaLabel={isKm ? "ប្រភេទភ្លេង" : "Genre"}
                onChange={onGenreChange}
                triggerClassName="h-8 rounded-lg text-xs"
                minMenuWidth={170}
                options={GENRES.map((g) => ({ value: g, label: g }))}
              />
            </div>

            <div>
              <label className={styles.fieldLabel}>{isKm ? "អារម្មណ៍" : "Mood"}</label>
              <StudioSelect
                value={mood === "auto" ? "Emotional" : mood}
                ariaLabel={isKm ? "អារម្មណ៍" : "Mood"}
                onChange={onMoodChange}
                triggerClassName="h-8 rounded-lg text-xs"
                minMenuWidth={160}
                options={MOODS.map((m) => ({ value: m, label: m }))}
              />
            </div>

            <div>
              <label className={styles.fieldLabel}>{isKm ? "BPM" : "Tempo (BPM)"}</label>
              <input
                type="number"
                min={50}
                max={200}
                className={styles.numberInput}
                value={bpm}
                onChange={(e) => onBpmChange(Math.max(50, Math.min(200, Number(e.target.value) || 96)))}
              />
            </div>
          </div>

          {/* Clean Multi-Select Dropdown for Instruments */}
          <div ref={instRef} className="relative">
            <label className={styles.fieldLabel}>{isKm ? "ឧបករណ៍ភ្លេង" : "Instruments"}</label>
            <button
              type="button"
              onClick={() => setInstOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-2 h-8 rounded-lg border border-[#A855F7]/25 bg-[#090D1F] px-3 text-xs font-medium text-[#F5F3FF] hover:border-[#A855F7]/55 hover:bg-[#111735] transition"
            >
              <span className="truncate text-left">{instrumentSummary}</span>
              <span className="flex items-center gap-1.5 shrink-0">
                {instruments.length > 0 && (
                  <span className="rounded-md bg-[#9333EA]/20 border border-[#A855F7]/30 px-1.5 py-0.5 text-[10px] font-semibold text-[#E9D5FF]">
                    {instruments.length}
                  </span>
                )}
                <ChevronDown className={`h-3.5 w-3.5 text-[#9D97BC] transition-transform ${instOpen ? "rotate-180 text-[#EC4899]" : ""}`} />
              </span>
            </button>

            {instOpen && (
              <div className="absolute left-0 right-0 mt-1.5 z-50 rounded-lg border border-[#A855F7]/35 bg-[#0D1228] p-1.5 shadow-2xl grid grid-cols-2 gap-1">
                {INSTRUMENT_OPTIONS.map((inst) => {
                  const active = instruments.includes(inst);
                  return (
                    <button
                      key={inst}
                      type="button"
                      onClick={() => onToggleInstrument(inst)}
                      className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-[11px] font-medium transition ${
                        active
                          ? "bg-[#9333EA]/25 text-white border border-[#A855F7]/40"
                          : "text-[#CBD5E1] hover:bg-white/[0.06] hover:text-white border border-transparent"
                      }`}
                    >
                      <span className="truncate">{inst}</span>
                      {active && <Check className="h-3 w-3 shrink-0 text-[#EC4899]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Fine-Grained Arrangement Details tucked cleanly into Accordion */}
          <StudioAccordion
            title={isKm ? "លម្អិតភ្លេងបន្ថែម" : "Arrangement Details"}
            summary={drumLabel}
            icon={<Sliders className="h-3.5 w-3.5" />}
            defaultOpen={false}
          >
            <div className={`${styles.grid2} pt-2.5`}>
              <div>
                <label className={styles.fieldLabel}>{isKm ? "ស្គរ (Auto / បិទ / បើក)" : "Drums (Auto / Off / On)"}</label>
                <div className="grid grid-cols-3 gap-1">
                  {(["auto", "off", "on"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateArr("drum_mode", mode)}
                      className={`h-8 rounded-lg border text-[11px] font-semibold transition ${
                        arrangement.drum_mode === mode
                          ? "border-[#A855F7]/50 bg-[#9333EA]/25 text-white"
                          : "border-white/10 bg-[#090D1F] text-[#CBD5E1] hover:border-[#A855F7]/35"
                      }`}
                    >
                      {mode === "auto" ? (isKm ? "ស្វ័យប្រវត្តិ" : "Auto") : mode === "off" ? (isKm ? "បិទ" : "Off") : (isKm ? "បើក" : "On")}
                    </button>
                  ))}
                </div>
                {arrangement.drum_mode !== "off" && (
                  <StudioSelect
                    value={arrangement.drums_style}
                    ariaLabel={isKm ? "ស្គរ (Drums)" : "Drums"}
                    onChange={(val) => updateArr("drums_style", val)}
                    triggerClassName="mt-1.5 h-8 rounded-lg text-xs"
                    minMenuWidth={190}
                    options={DRUM_OPTIONS}
                  />
                )}
              </div>

              <div>
                <label className={styles.fieldLabel}>{isKm ? "បាស (Bass)" : "Bass Line"}</label>
                <StudioSelect
                  value={arrangement.bass_style}
                  ariaLabel={isKm ? "បាស (Bass)" : "Bass Line"}
                  onChange={(val) => updateArr("bass_style", val)}
                  triggerClassName="h-8 rounded-lg text-xs"
                  minMenuWidth={190}
                  options={BASS_OPTIONS}
                />
              </div>

              <div>
                <label className={styles.fieldLabel}>{isKm ? "លំដាប់ Chord" : "Chord Progression"}</label>
                <StudioSelect
                  value={arrangement.chord_progression}
                  ariaLabel={isKm ? "លំដាប់ Chord" : "Chord Progression"}
                  onChange={(val) => updateArr("chord_progression", val)}
                  triggerClassName="h-8 rounded-lg text-xs"
                  minMenuWidth={200}
                  options={CHORD_OPTIONS}
                />
              </div>

              <div>
                <label className={styles.fieldLabel}>{isKm ? "Harmony" : "Harmony & Texture"}</label>
                <StudioSelect
                  value={arrangement.harmony_texture}
                  ariaLabel={isKm ? "Harmony" : "Harmony & Texture"}
                  onChange={(val) => updateArr("harmony_texture", val)}
                  triggerClassName="h-8 rounded-lg text-xs"
                  minMenuWidth={200}
                  options={HARMONY_OPTIONS}
                />
              </div>

              <div>
                <label className={styles.fieldLabel}>{isKm ? "រចនាសម្ព័ន្ធបទ" : "Song Structure"}</label>
                <StudioSelect
                  value={arrangement.structure}
                  ariaLabel={isKm ? "រចនាសម្ព័ន្ធបទ" : "Song Structure"}
                  onChange={(val) => updateArr("structure", val)}
                  triggerClassName="h-8 rounded-lg text-xs"
                  minMenuWidth={210}
                  options={STRUCTURE_OPTIONS}
                />
              </div>

              <div>
                <label className={styles.fieldLabel}>{isKm ? "ថាមពលភ្លេង" : "Dynamics"}</label>
                <StudioSelect
                  value={arrangement.dynamics}
                  ariaLabel={isKm ? "ថាមពលភ្លេង" : "Dynamics"}
                  onChange={(val) => updateArr("dynamics", val)}
                  triggerClassName="h-8 rounded-lg text-xs"
                  minMenuWidth={200}
                  options={DYNAMICS_OPTIONS}
                />
              </div>
            </div>
          </StudioAccordion>
        </div>
      )}
    </section>
  );
}
