import React, { useState, useEffect, useRef, useCallback } from "react";
import { generateSong } from "@flowmusic/sdk";
import { cdSkip, recipe, saveCut } from './disc';
import type { Clip } from "@flowmusic/sdk";
import {
  Radio,
  Play,
  Pause,
  Square,
  SkipForward,
  Volume2,
  VolumeX,
  Disc,
  Waves,
  RefreshCw,
  Check,
  AlertCircle,
  Zap,
  Sliders
} from "lucide-react";
import {
  RadioMode,
  FusionMode,
  ChimeraGene,
  STYLES,
  getAllStyles,
  getAllLyrics,
  getPromptForMode
} from "./prompts";
import { EXPERIMENTAL_STYLES, type ParasiteReport } from "./experimentalPrompts";

interface QueuedTrack {
  clip: Clip;
  mode: RadioMode;
  fusionMode: FusionMode;
  styleLabel: string;
  lyricsLabel: string;
  sonicFeel: string;
  vocalFeel: string;
  overallOutcome: string;
  chimeraMap?: ChimeraGene[];
  parasiteReports?: ParasiteReport[];
}

interface HistoryItem {
  recipeTag: string;
  clip: Clip;
  mode: RadioMode;
  styleLabel: string;
  lyricsLabel: string;
  timestamp: number;
}

function MixMatrixCanvas({
  isPlaying,
  isBuffering,
  playbackTime
}: {
  isPlaying: boolean;
  isBuffering: boolean;
  playbackTime: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const isBufferingRef = useRef(isBuffering);
  isBufferingRef.current = isBuffering;
  const timeRef = useRef(playbackTime);
  timeRef.current = playbackTime;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    let lastTs = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (isPlayingRef.current) {
        phase += dt * 1.4;
      } else if (isBufferingRef.current) {
        phase += dt * 0.6;
      } else {
        phase += dt * 0.1;
      }

      const size = 88;
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const colors = ["#a78bfa", "#22d3ee", "#f59e0b", "#f472b6"];

      for (let i = 0; i < 8; i++) {
        const a1 = phase * (i % 2 === 0 ? 0.65 : -0.48) + (i / 8) * Math.PI * 2 + timeRef.current * 0.03;
        const r1 = 15 + (i % 4) * 6;
        const x1 = cx + Math.cos(a1) * r1;
        const y1 = cy + Math.sin(a1) * r1;

        const a2 = -phase * 0.8 + ((i + 3) / 8) * Math.PI * 2;
        const r2 = 34;
        const x2 = cx + Math.cos(a2) * r2;
        const y2 = cy + Math.sin(a2) * r2;

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = colors[i % colors.length];
        ctx.globalAlpha = isPlayingRef.current ? 0.35 : 0.14;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x1, y1, isPlayingRef.current ? 2.4 : 1.6, 0, Math.PI * 2);
        ctx.fillStyle = colors[i % colors.length];
        ctx.globalAlpha = isPlayingRef.current ? 0.95 : 0.35;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x2, y2, isPlayingRef.current ? 2.0 : 1.4, 0, Math.PI * 2);
        ctx.fillStyle = "#e2e8f0";
        ctx.globalAlpha = isPlayingRef.current ? 0.75 : 0.22;
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = isPlayingRef.current ? "#c084fc" : "#475569";
      ctx.fill();
      ctx.restore();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: 88, height: 88 }}
      className="flex-shrink-0 rounded-xl bg-zinc-950 border border-violet-500/30"
    />
  );
}

function MegaMixTunerDisplay({
  isPlaying,
  isTunedIn,
  isBuffering,
  mode,
  fusionMode,
  trackTitle,
  coverUrl,
  styleLabel,
  lyricsLabel,
  playbackTime
}: {
  isPlaying: boolean;
  isTunedIn: boolean;
  isBuffering: boolean;
  mode: RadioMode;
  fusionMode: FusionMode;
  trackTitle: string | null;
  coverUrl: string | null;
  styleLabel: string | null;
  lyricsLabel: string | null;
  playbackTime: number;
}) {
  return (
    <div className="relative w-full rounded-2xl bg-zinc-950 border border-violet-500/35 p-4 sm:p-5 flex flex-col gap-4 overflow-hidden shadow-[inset_0_0_24px_rgba(167,139,250,0.08)]">
      <div className="relative z-10 flex items-center justify-between text-xs font-mono border-b border-violet-500/20 pb-2.5">
        <div className="flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              isPlaying && isTunedIn
                ? "bg-violet-400 shadow-[0_0_10px_#a78bfa] animate-pulse"
                : isPlaying && !isTunedIn
                ? "bg-amber-400"
                : isBuffering
                ? "bg-amber-400 animate-ping"
                : "bg-zinc-700"
            }`}
          />
          <span className="font-bold tracking-wider text-violet-300">
            {isPlaying && isTunedIn
              ? "TUNED IN // LIVE"
              : isPlaying && !isTunedIn
              ? "TUNED OUT // FINISHING CUT"
              : isBuffering
              ? "SHUFFLING DECKS"
              : "CARRIER STANDBY"}
          </span>
        </div>

        <div className="flex items-center gap-2 text-violet-300/75">
          <span>{fusionMode === "extreme" ? "CHIMERA" : "SHUFFLE"}</span>
          <span>//</span>
          <span className="text-amber-300">MEGA MIX</span>
        </div>
      </div>

      <div className="relative z-10 flex items-center gap-3.5 sm:gap-4">
        <div className="relative w-20 h-20 rounded-xl bg-zinc-900 border border-violet-500/30 flex-shrink-0 overflow-hidden flex items-center justify-center shadow-md">
          {coverUrl ? (
            <img
              src={coverUrl}
              alt={trackTitle || "Mega Mix Track"}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-violet-400/40 gap-1 bg-gradient-to-br from-zinc-950 to-zinc-900">
              <Disc
                className={`w-8 h-8 ${isPlaying ? "animate-spin text-violet-400" : "text-violet-500/40"}`}
                style={{ animationDuration: "4.5s" }}
              />
              <span className="text-[9px] font-mono tracking-widest text-violet-300/70 uppercase">
                {mode}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col flex-1 min-w-0 justify-center">
          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold tracking-wider uppercase bg-violet-500/20 text-violet-200 border border-violet-500/35">
              STYLE: {styleLabel || (fusionMode === "extreme" ? "CHIMERA" : "SHUFFLE")}
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold tracking-wider uppercase bg-cyan-500/15 text-cyan-200 border border-cyan-500/35">
              LYRIC: {lyricsLabel || "SHUFFLE"}
            </span>
          </div>

          <h2 className="text-base sm:text-lg font-bold text-zinc-100 truncate tracking-tight">
            {trackTitle || (isBuffering ? "Shuffling Style × Vocal schemas..." : "MEGA MIX 24/7")}
          </h2>

          <p className="text-xs text-violet-300/80 font-mono flex items-center gap-1.5 mt-0.5 truncate">
            <Waves className="w-3.5 h-3.5 text-violet-400 flex-shrink-0" />
            <span>
              {isPlaying && !isTunedIn
                ? "Auto-gens paused — finishing current cut"
                : isPlaying
                ? fusionMode === "extreme"
                  ? "Independent donors active"
                  : "Fisher-Yates schema cross-breed active"
                : isBuffering
                ? "Rolling independent style & vocal decks..."
                : "Hit 'Tune In' for a fresh schema collision"}
            </span>
          </p>
        </div>

        <MixMatrixCanvas
          isPlaying={isPlaying}
          isBuffering={isBuffering}
          playbackTime={playbackTime}
        />
      </div>
    </div>
  );
}

export default function MegaMixRadio() {
  const [mode, setMode] = useState<RadioMode>("random");
  const [fusionMode, setFusionMode] = useState<FusionMode>("shuffle");
  const [includeExperimental, setIncludeExperimental] = useState<boolean>(false);
  const [lockedIds, setLockedIds] = useState<string[]>([]);
  const [isTunedIn, setIsTunedIn] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [needsPlayTap, setNeedsPlayTap] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [currentTrack, setCurrentTrack] = useState<Clip | null>(null);
  const [currentStyleLabel, setCurrentStyleLabel] = useState<string | null>(null);
  const [currentLyricsLabel, setCurrentLyricsLabel] = useState<string | null>(null);
  const [currentSonicFeel, setCurrentSonicFeel] = useState<string | null>(null);
  const [currentVocalFeel, setCurrentVocalFeel] = useState<string | null>(null);
  const [currentOutcome, setCurrentOutcome] = useState<string | null>(null);
  const [currentChimeraMap, setCurrentChimeraMap] = useState<ChimeraGene[] | null>(null);
  const [currentParasites, setCurrentParasites] = useState<ParasiteReport[] | null>(null);
  const [nextTrack, setNextTrack] = useState<QueuedTrack | null>(null);

  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolume] = useState<number>(0.85);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const [timerHours, setTimerHours] = useState<number>(0);
  const [timerMinutes, setTimerMinutes] = useState<number>(0);
  const [runtimeEndAtMs, setRuntimeEndAtMs] = useState<number | null>(null);
  const [runtimeRemainingMs, setRuntimeRemainingMs] = useState<number | null>(null);
  const [runtimeEnded, setRuntimeEnded] = useState<boolean>(false);

  const [history, setHistory] = useState<HistoryItem[]>([]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const modeRef = useRef<RadioMode>(mode);
  modeRef.current = mode;

  const fusionModeRef = useRef<FusionMode>(fusionMode);
  fusionModeRef.current = fusionMode;

  const includeExperimentalRef = useRef<boolean>(includeExperimental);
  includeExperimentalRef.current = includeExperimental;

  const lockedIdsRef = useRef<string[]>(lockedIds);
  lockedIdsRef.current = lockedIds;

  const isTunedInRef = useRef<boolean>(isTunedIn);
  isTunedInRef.current = isTunedIn;

  const genEpochRef = useRef<number>(0);

  const runtimeEndAtRef = useRef<number | null>(runtimeEndAtMs);
  runtimeEndAtRef.current = runtimeEndAtMs;

  const isGeneratingRef = useRef<boolean>(false);
  isGeneratingRef.current = isGenerating;

  const nextTrackRef = useRef<QueuedTrack | null>(null);
  nextTrackRef.current = nextTrack;

  const fetchTrack = useCallback(
    async (
      targetMode: RadioMode,
      targetFusion: FusionMode,
      targetLockedIds: string[],
      targetExperimental: boolean,
      attempt = 1
    ): Promise<{
      clip: Clip;
      styleLabel: string;
      lyricsLabel: string;
      sonicFeel: string;
      vocalFeel: string;
      overallOutcome: string;
      chimeraMap?: ChimeraGene[];
      parasiteReports?: ParasiteReport[];
    }> => {
      const {
        soundPrompt,
        lyrics,
        styleLabel,
        lyricsLabel,
        sonicFeel,
        vocalFeel,
        overallOutcome,
        chimeraMap,
        parasiteReports
      } = getPromptForMode(targetMode, {
        fusionMode: targetFusion,
        lockedIds: targetLockedIds,
        includeExperimental: targetExperimental
      });

      try {
        const clip = await generateSong({
          soundPrompt,
          ...(lyrics !== undefined ? { lyrics } : {})
        });
        return {
          clip,
          styleLabel,
          lyricsLabel,
          sonicFeel,
          vocalFeel,
          overallOutcome,
          chimeraMap,
          parasiteReports
        };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (attempt < 2 && code !== "moderation" && code !== "rateLimit") {
          return fetchTrack(targetMode, targetFusion, targetLockedIds, targetExperimental, attempt + 1);
        }
        throw err;
      }
    },
    []
  );

  const preloadNext = useCallback(
    async (targetMode: RadioMode, force = false) => {
      if (!force && !isTunedInRef.current) return;
      if (isGeneratingRef.current || nextTrackRef.current) return;
      const epoch = genEpochRef.current;
      const targetFusion = fusionModeRef.current;
      const targetLocked = [...lockedIdsRef.current];
      const targetExp = includeExperimentalRef.current;
      isGeneratingRef.current = true;
      setIsGenerating(true);
      try {
        const result = await fetchTrack(targetMode, targetFusion, targetLocked, targetExp);
        if (epoch !== genEpochRef.current || !isTunedInRef.current || targetExp !== includeExperimentalRef.current || targetMode !== modeRef.current || targetFusion !== fusionModeRef.current || JSON.stringify(targetLocked) !== JSON.stringify(lockedIdsRef.current)) {
          return;
        }
        const queued: QueuedTrack = {
          clip: result.clip,
          mode: targetMode,
          fusionMode: targetFusion,
          styleLabel: result.styleLabel,
          lyricsLabel: result.lyricsLabel,
          sonicFeel: result.sonicFeel,
          vocalFeel: result.vocalFeel,
          overallOutcome: result.overallOutcome,
          chimeraMap: result.chimeraMap,
          parasiteReports: result.parasiteReports
        };
        nextTrackRef.current = queued;
        setNextTrack(queued);
        setErrorMessage(null);
      } catch {
        // silent preload fallback; advance will retry
      } finally {
        isGeneratingRef.current = false;
        setIsGenerating(false);
      }
    },
    [fetchTrack]
  );

  const advanceToNext = useCallback(async () => {
    setErrorMessage(null);
    const selectedMode = modeRef.current;
    const selectedFusion = fusionModeRef.current;
    const selectedLocked = [...lockedIdsRef.current];
    const selectedExp = includeExperimentalRef.current;

    if (nextTrackRef.current) {
      const incoming = nextTrackRef.current;
      nextTrackRef.current = null;
      setNextTrack(null);
      setCurrentTrack(incoming.clip);
      setCurrentStyleLabel(incoming.styleLabel);
      setCurrentLyricsLabel(incoming.lyricsLabel);
      setCurrentSonicFeel(incoming.sonicFeel);
      setCurrentVocalFeel(incoming.vocalFeel);
      setCurrentOutcome(incoming.overallOutcome);
      setCurrentChimeraMap(incoming.chimeraMap ?? null);
      setCurrentParasites(incoming.parasiteReports ?? null);

      setHistory(prev => [
        {
          clip: incoming.clip,
          mode: incoming.mode,
          styleLabel: incoming.styleLabel,
          lyricsLabel: incoming.lyricsLabel,
          recipeTag: recipe(incoming.chimeraMap ?? null,incoming.parasiteReports ?? null),
          timestamp: Date.now()
        },
        ...prev.slice(0, 11)
      ]);

      window.setTimeout(() => {
        if (isTunedInRef.current) {
          preloadNext(modeRef.current);
        }
      }, 1000);
      return;
    }

    const epoch = genEpochRef.current;
    isGeneratingRef.current = true;
    setIsGenerating(true);
    try {
      const result = await fetchTrack(selectedMode, selectedFusion, selectedLocked, selectedExp);
      if (epoch !== genEpochRef.current) {
        return;
      }
      setCurrentTrack(result.clip);
      setCurrentStyleLabel(result.styleLabel);
      setCurrentLyricsLabel(result.lyricsLabel);
      setCurrentSonicFeel(result.sonicFeel);
      setCurrentVocalFeel(result.vocalFeel);
      setCurrentOutcome(result.overallOutcome);
      setCurrentChimeraMap(result.chimeraMap ?? null);
      setCurrentParasites(result.parasiteReports ?? null);

      setHistory(prev => [
        {
          clip: result.clip,
          mode: selectedMode,
          styleLabel: result.styleLabel,
          lyricsLabel: result.lyricsLabel,
          recipeTag: recipe(result.chimeraMap ?? null,result.parasiteReports ?? null),
          timestamp: Date.now()
        },
        ...prev.slice(0, 11)
      ]);

      window.setTimeout(() => {
        if (isTunedInRef.current) {
          preloadNext(modeRef.current);
        }
      }, 1500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to dial frequency. Please retry.";
      setErrorMessage(msg);
      setIsPlaying(false);
    } finally {
      isGeneratingRef.current = false;
      setIsGenerating(false);
    }
  }, [fetchTrack, preloadNext]);

  const handleTogglePlay = async () => {
    if (!currentTrack) {
      setErrorMessage(null);
      setNeedsPlayTap(false);
      isTunedInRef.current = true;
      setIsTunedIn(true);
      setRuntimeEnded(false);
      const totalMins = timerHours * 60 + timerMinutes;
      if (totalMins > 0) {
        const end = Date.now() + totalMins * 60_000;
        runtimeEndAtRef.current = end;
        setRuntimeEndAtMs(end);
        setRuntimeRemainingMs(totalMins * 60_000);
      }
      await advanceToNext();
      return;
    }

    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        setErrorMessage(null);
        setNeedsPlayTap(false);
        try {
          if (!audioRef.current.src && currentTrack.audioUrl) {
            audioRef.current.src = currentTrack.audioUrl;
            audioRef.current.load();
          }
          await audioRef.current.play();
          setIsPlaying(true);
        } catch (err: unknown) {
          setIsPlaying(false);
          const msg = err instanceof Error ? err.message : "Could not start playback.";
          setErrorMessage(`Playback error: ${msg}`);
        }
      }
    }
  };

  const handleTuneToggle = async () => {
    if (isTunedInRef.current) {
      // Tune Out: stop future gens & auto-advance, let current track finish playing
      genEpochRef.current += 1;
      isTunedInRef.current = false;
      setIsTunedIn(false);
      isGeneratingRef.current = false;
      setIsGenerating(false);
      nextTrackRef.current = null;
      setNextTrack(null);
      runtimeEndAtRef.current = null;
      setRuntimeEndAtMs(null);
      setRuntimeRemainingMs(null);
      return;
    }

    // Tune In: enable continuous generation & playback
    isTunedInRef.current = true;
    setIsTunedIn(true);
    setRuntimeEnded(false);
    setErrorMessage(null);
    setNeedsPlayTap(false);

    const totalMins = timerHours * 60 + timerMinutes;
    if (totalMins > 0) {
      const end = Date.now() + totalMins * 60_000;
      runtimeEndAtRef.current = end;
      setRuntimeEndAtMs(end);
      setRuntimeRemainingMs(totalMins * 60_000);
    } else {
      runtimeEndAtRef.current = null;
      setRuntimeEndAtMs(null);
      setRuntimeRemainingMs(null);
    }

    if (!currentTrack) {
      await advanceToNext();
      return;
    }

    if (audioRef.current && !isPlaying) {
      try {
        await audioRef.current.play();
        setIsPlaying(true);
      } catch {
        // leave audio paused if blocked, still tuned in for buffer
      }
    }

    if (!nextTrackRef.current && !isGeneratingRef.current) {
      preloadNext(modeRef.current);
    }
  };

  const handleRetryAudioLoad = async () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack?.audioUrl) return;
    setErrorMessage(null);
    setNeedsPlayTap(false);
    try {
      audio.src = currentTrack.audioUrl;
      audio.load();
      await audio.play();
      setIsPlaying(true);
    } catch (err: unknown) {
      setIsPlaying(false);
      const msg = err instanceof Error ? err.message : "Reload failed.";
      setErrorMessage(`Reload failed: ${msg}`);
    }
  };

  const handleModeChange = (newMode: RadioMode) => {
    modeRef.current = newMode;
    setMode(newMode);
    if (nextTrackRef.current && nextTrackRef.current.mode !== newMode) {
      nextTrackRef.current = null;
      setNextTrack(null);
      if (isTunedInRef.current) {
        preloadNext(newMode);
      }
    }
  };

  const handleFusionModeChange = (newFusion: FusionMode) => {
    fusionModeRef.current = newFusion;
    setFusionMode(newFusion);
    if (nextTrackRef.current && nextTrackRef.current.fusionMode !== newFusion) {
      nextTrackRef.current = null;
      setNextTrack(null);
      if (isTunedInRef.current) {
        preloadNext(modeRef.current);
      }
    }
  };

  useEffect(() => {
    nextTrackRef.current = null;
    setNextTrack(null);
  }, [lockedIds, includeExperimental]);

  const handleToggleLock = (id: string) => {
    const activePool = getAllStyles(includeExperimentalRef.current);
    setLockedIds(prev => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter(x => x !== id) : [...prev, id];
      const normalized = next.length === activePool.length ? [] : next;
      lockedIdsRef.current = normalized;
      return normalized;
    });
  };

  const handleLockAllOrClear = () => {
    const activePool = getAllStyles(includeExperimentalRef.current);
    if (lockedIdsRef.current.length > 0) {
      lockedIdsRef.current = [];
      setLockedIds([]);
    } else {
      const all = activePool.map(s => s.id);
      lockedIdsRef.current = all;
      setLockedIds(all);
    }
  };

  const handleToggleExperimental = () => {
    const nextExp = !includeExperimentalRef.current;
    includeExperimentalRef.current = nextExp;
    setIncludeExperimental(nextExp);
    if (!nextExp) {
      const expSet = new Set(EXPERIMENTAL_STYLES.map(s => s.id));
      const filtered = lockedIdsRef.current.filter(id => !expSet.has(id));
      lockedIdsRef.current = filtered;
      setLockedIds(filtered);
    }
  };

  const handleRerollNext = () => {
    if (isGeneratingRef.current) return;
    isTunedInRef.current = true;
    setIsTunedIn(true);
    nextTrackRef.current = null;
    setNextTrack(null);
    preloadNext(modeRef.current, true);
  };

  const applyRuntimeLimit = (hrs: number, mins: number) => {
    const cleanHrs = Math.max(0, Math.min(24, Math.floor(hrs) || 0));
    const cleanMins = Math.max(0, Math.min(59, Math.floor(mins) || 0));
    setTimerHours(cleanHrs);
    setTimerMinutes(cleanMins);
    setRuntimeEnded(false);

    const totalMins = cleanHrs * 60 + cleanMins;
    if (totalMins <= 0) {
      runtimeEndAtRef.current = null;
      setRuntimeEndAtMs(null);
      setRuntimeRemainingMs(null);
      return;
    }

    if (isTunedInRef.current) {
      const end = Date.now() + totalMins * 60_000;
      runtimeEndAtRef.current = end;
      setRuntimeEndAtMs(end);
      setRuntimeRemainingMs(totalMins * 60_000);
    } else {
      setRuntimeRemainingMs(totalMins * 60_000);
    }
  };

  useEffect(() => {
    if (!isTunedIn || runtimeEndAtMs === null) return;

    const tick = () => {
      const rem = runtimeEndAtMs - Date.now();
      if (rem <= 0) {
        genEpochRef.current += 1;
        isTunedInRef.current = false;
        setIsTunedIn(false);
        isGeneratingRef.current = false;
        setIsGenerating(false);
        nextTrackRef.current = null;
        setNextTrack(null);
        runtimeEndAtRef.current = null;
        setRuntimeEndAtMs(null);
        setRuntimeRemainingMs(0);
        setRuntimeEnded(true);
      } else {
        setRuntimeRemainingMs(rem);
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [isTunedIn, runtimeEndAtMs]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    if (!currentTrack.audioUrl) {
      setIsPlaying(false);
      setErrorMessage("Track rendered without a playable audio URL.");
      return;
    }

    setErrorMessage(null);
    setNeedsPlayTap(false);
    audio.src = currentTrack.audioUrl;
    audio.currentTime = 0;
    audio.load();

    audio.play().then(() => {
      setIsPlaying(true);
      setNeedsPlayTap(false);
    }).catch((err: unknown) => {
      setIsPlaying(false);
      const name = err instanceof Error ? err.name : "";
      const msg = err instanceof Error ? err.message : "Autoplay blocked.";
      if (name === "NotAllowedError") {
        setNeedsPlayTap(true);
        setErrorMessage("Track ready — press Resume to start audio.");
      } else {
        setErrorMessage(`Audio playback failed (${name || "error"}): ${msg}`);
      }
    });
  }, [currentTrack]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  const [skipEnabled,setSkipEnabled]=useState(true);
  const tag=recipe(currentChimeraMap,currentParasites) || [currentStyleLabel,currentLyricsLabel].filter(Boolean).join(' + ');
  useEffect(()=>{
    if(!audioRef.current||!currentTrack||!skipEnabled||!currentParasites?.length)return;
    return cdSkip(audioRef.current,Math.max(...currentParasites.map(r=>r.stage)));
  },[currentTrack,currentParasites,skipEnabled]);
  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    setCurrentTime(audioRef.current.currentTime);

    const rem = audioRef.current.duration - audioRef.current.currentTime;
    if (isTunedInRef.current && rem <= 25 && !nextTrackRef.current && !isGeneratingRef.current) {
      preloadNext(modeRef.current);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration || 0);
    }
  };

  const handleAudioEnded = () => {
    if (isTunedInRef.current || nextTrackRef.current) {
      advanceToNext();
    } else {
      setIsPlaying(false);
    }
  };

  const handleAudioError = () => {
    const mediaErr = audioRef.current?.error;
    setIsPlaying(false);
    const codeMap: Record<number, string> = {
      1: "Playback aborted before loading completed.",
      2: "Network error loading audio stream.",
      3: "Audio decode failed.",
      4: "Audio source format or URL blocked/unsupported."
    };
    const detail = mediaErr
      ? `${codeMap[mediaErr.code] || "Media error"} (code ${mediaErr.code}${mediaErr.message ? `: ${mediaErr.message}` : ""})`
      : "Unknown audio element error.";
    setErrorMessage(detail);
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return "0:00";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const formatCountdown = (ms: number) => {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) {
      return `${h}:${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
    }
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-4 sm:p-6 bg-zinc-950 text-zinc-100 selection:bg-violet-400 selection:text-zinc-950">
      <audio
        ref={audioRef}
        preload="auto"
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleAudioEnded}
        onError={handleAudioError}
      />

      <div className="w-full max-w-xl bg-zinc-900/90 border border-violet-500/30 rounded-3xl shadow-[0_0_50px_rgba(167,139,250,0.12)] p-6 sm:p-8 flex flex-col gap-5 relative overflow-hidden">
        <div className="flex items-center justify-between border-b border-violet-500/20 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-zinc-950 border border-violet-500/40 flex items-center justify-center text-violet-300 shadow-[0_0_12px_rgba(167,139,250,0.22)]">
              <Radio className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black tracking-tight text-zinc-100">
                  MEGA MIX 24/7
                </h1>
                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-amber-500/15 text-amber-300 border border-amber-500/40">
                  YATES
                </span>
              </div>
              <p className="text-xs text-violet-300/75 font-mono tracking-wide">
                {getAllStyles(includeExperimental).length} STYLES × {getAllLyrics(includeExperimental).length} LYRIC ARCHITECTURES
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-950 border border-violet-500/35 text-xs font-mono">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                isTunedIn
                  ? "bg-violet-400 shadow-[0_0_8px_#a78bfa] animate-ping"
                  : isPlaying
                  ? "bg-amber-400"
                  : "bg-zinc-700"
              }`}
            />
            <span className={isTunedIn ? "text-violet-300 font-bold" : isPlaying ? "text-amber-300 font-bold" : "text-zinc-400"}>
              {isTunedIn
                ? runtimeRemainingMs !== null
                  ? `LIVE · ${formatCountdown(runtimeRemainingMs)}`
                  : "TUNED IN"
                : isPlaying && runtimeEnded
                ? "TIMER END · FINAL CUT"
                : isPlaying
                ? "FINISHING"
                : runtimeEnded
                ? "SESSION ENDED"
                : "TUNED OUT"}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2 p-2.5 rounded-2xl bg-zinc-950/80 border border-violet-500/20">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
            <span className="text-violet-300/80 font-bold uppercase tracking-wider">
              Schema Pool · Select donors ({lockedIds.length === 0 ? `All ${getAllStyles(includeExperimental).length} Active` : `${lockedIds.length} Locked`})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleToggleExperimental}
                aria-pressed={includeExperimental}
                className={`px-2 py-0.5 rounded border transition font-bold ${
                  includeExperimental
                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-200 shadow-[0_0_8px_rgba(16,185,129,0.25)]"
                    : "bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-emerald-200 hover:border-emerald-500/50"
                }`}
              >
                {includeExperimental ? "Experimental ON (+15)" : "+15 Experimental"}
              </button>
              <button
                onClick={handleLockAllOrClear}
                className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-white transition"
              >
                {lockedIds.length > 0 ? "Unlock All" : "Lock All"}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
            {STYLES.map((s) => {
              const isLocked = lockedIds.includes(s.id);
              const activeStyle = currentStyleLabel === s.label;
              const activeLyric = currentLyricsLabel === s.label;
              const activeChimera = currentChimeraMap?.some(c => c.sourceId === s.id);
              return (
                <button
                  key={s.id}
                  onClick={() => handleToggleLock(s.id)}
                  aria-pressed={isLocked}
                  className={`px-2 py-1 rounded-lg border transition-all flex items-center gap-1 cursor-pointer ${
                    isLocked
                      ? "bg-amber-500/25 text-amber-200 border-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.2)] font-bold"
                      : activeStyle || activeLyric || activeChimera
                      ? "bg-violet-500/20 text-violet-200 border-violet-400/50"
                      : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-600 hover:text-zinc-200"
                  }`}
                >
                  <span>{s.label}</span>
                  {isLocked && <Check className="w-2.5 h-2.5 text-amber-300" />}
                </button>
              );
            })}
          </div>
          {includeExperimental && (
            <div className="pt-1.5 border-t border-emerald-500/20 flex flex-col gap-1.5">
              <span className="text-[9px] font-mono uppercase tracking-wider text-emerald-300/80 font-bold">
                Experimental Bank · Select Corrupted CD to force skips
              </span>
              <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                {EXPERIMENTAL_STYLES.map((s) => {
                  const isLocked = lockedIds.includes(s.id);
                  const activeStyle = currentStyleLabel === s.label;
                  const activeLyric = currentLyricsLabel === s.label;
                  const activeChimera = currentChimeraMap?.some(c => c.sourceId === s.id);
                  return (
                    <button
                      key={s.id}
                      onClick={() => handleToggleLock(s.id)}
                      aria-pressed={isLocked}
                      className={`px-2 py-1 rounded-lg border transition-all flex items-center gap-1 cursor-pointer ${
                        isLocked
                          ? "bg-emerald-500/25 text-emerald-200 border-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.25)] font-bold"
                          : activeStyle || activeLyric || activeChimera
                          ? "bg-emerald-500/15 text-emerald-200 border-emerald-400/50"
                          : "bg-zinc-900/90 text-emerald-300/65 border-emerald-500/20 hover:border-emerald-400/50 hover:text-emerald-200"
                      }`}
                    >
                      <span>{s.label}</span>
                      {isLocked && <Check className="w-2.5 h-2.5 text-emerald-300" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <MegaMixTunerDisplay
          isPlaying={isPlaying}
          isTunedIn={isTunedIn}
          isBuffering={isGenerating}
          mode={mode}
          fusionMode={fusionMode}
          trackTitle={currentTrack?.title || null}
          coverUrl={currentTrack?.coverImageUrl || null}
          styleLabel={currentStyleLabel}
          lyricsLabel={currentLyricsLabel}
          playbackTime={currentTime}
        />

        <div className="rounded-2xl bg-zinc-950/90 border border-violet-500/25 p-3.5 flex flex-col gap-2.5 text-xs">
          <div className="flex items-center justify-between border-b border-zinc-800/90 pb-1.5">
            <span className="font-mono text-[10px] font-bold tracking-wider uppercase text-amber-300">
              Expected Outcome // Abstract Readout
            </span>
            {currentStyleLabel && currentLyricsLabel && (
              <span className="font-mono text-[10px] text-zinc-400">
                {currentStyleLabel} × {currentLyricsLabel}
              </span>
            )}
          </div>

          {currentTrack?.audioUrl && <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300 break-all">
            <button className="underline" onClick={()=>saveCut(currentTrack.audioUrl!,currentTrack.title||'Mega Mix',tag).catch(()=>setErrorMessage('Audio download unavailable. Try the Flow library.'))}>Download original</button>
            {!!currentParasites?.length && <button aria-pressed={skipEnabled} onClick={()=>setSkipEnabled(v=>!v)}>Playback skips {skipEnabled?'on':'off'} · preview only</button>}
            <span>{tag}</span>
          </div>}
          {currentOutcome ? (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="rounded-xl bg-zinc-900/90 border border-violet-500/25 p-2.5 flex flex-col gap-1">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-violet-300">
                    Sonic Feel · {currentStyleLabel}
                  </span>
                  <p className="text-[11px] leading-relaxed text-zinc-300">
                    {currentSonicFeel}
                  </p>
                </div>

                <div className="rounded-xl bg-zinc-900/90 border border-cyan-500/25 p-2.5 flex flex-col gap-1">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                    Vocalist Feel · {currentLyricsLabel}
                  </span>
                  <p className="text-[11px] leading-relaxed text-zinc-300">
                    {currentVocalFeel}
                  </p>
                </div>
              </div>

              {currentChimeraMap && currentChimeraMap.length > 0 && (
                <div className="rounded-xl bg-zinc-900/70 border border-violet-500/20 p-2 grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10px]">
                  {currentChimeraMap.map((gene) => {
                    const infectedBy = currentParasites?.find(p => p.targetKey === gene.key);
                    const isHost = gene.sourceId === "corruptedCd";
                    return (
                      <div
                        key={gene.key}
                        className={`flex flex-col rounded px-2 py-1 border ${
                          infectedBy || isHost
                            ? "bg-rose-950/60 border-rose-500/50"
                            : "bg-zinc-950/80 border-zinc-800/80"
                        }`}
                      >
                        <span className="text-[9px] uppercase text-zinc-400 truncate">
                          {gene.key}{infectedBy ? ` · INFECTED S${infectedBy.stage}` : ""}
                        </span>
                        <span className={`truncate font-semibold ${isHost || infectedBy ? "text-rose-200" : "text-violet-200"}`}>
                          {gene.sourceLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {currentParasites && currentParasites.length > 0 && (
                <div className="rounded-xl bg-rose-950/40 border border-rose-500/40 px-3 py-2 flex flex-col gap-1 font-mono text-[10px]">
                  <span className="font-bold uppercase tracking-wider text-rose-300">
                    CD Parasite Active (00:10 Disease Timer)
                  </span>
                  {currentParasites.map((p, i) => (
                    <span key={`${p.hostKey}-${p.targetKey}-${i}`} className="text-rose-100/90 leading-snug">
                      {p.hostKey} → {p.targetKey} {p.stage === 2 ? "[STAGE-II RECURSIVE CORRUPTION]" : "[STAGE-I LATCH]"}
                    </span>
                  ))}
                </div>
              )}

              <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 flex flex-col gap-0.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Overall Collision
                </span>
                <p className="text-[11px] leading-relaxed text-amber-100/90">
                  {currentOutcome}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-[11px] font-mono text-zinc-400 leading-relaxed">
              Choose donors or leave all unlocked. Random rolls vocals or instruments per track. Select Corrupted CD in Experimental for skips after 10 seconds. Tune Out pauses new generations.
            </p>
          )}

          {nextTrack && (
            <div className="border-t border-zinc-800/80 pt-2 flex items-start gap-2 text-[11px] text-cyan-200/85">
              <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400 flex-shrink-0 pt-0.5">
                On Deck:
              </span>
              <span className="leading-snug">{nextTrack.overallOutcome}</span>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <div className="relative w-full bg-zinc-950 rounded-full h-2.5 overflow-hidden border border-violet-500/30">
            {isGenerating && (
              <div
                className="absolute inset-y-0 left-0 bg-violet-500/25 w-full animate-pulse transition-all duration-500"
                style={{
                  backgroundImage:
                    "linear-gradient(45deg, rgba(167,139,250,0.25) 25%, transparent 25%, transparent 50%, rgba(167,139,250,0.25) 50%, rgba(167,139,250,0.25) 75%, transparent 75%, transparent)",
                  backgroundSize: "16px 16px"
                }}
              />
            )}
            {nextTrack && (
              <div className="absolute inset-y-0 left-0 bg-cyan-400/35 w-full transition-all duration-500" />
            )}
            <div
              className="relative bg-gradient-to-r from-violet-500 via-fuchsia-400 to-cyan-300 h-full rounded-full transition-all duration-200 z-10"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="flex justify-between items-center text-[11px] font-mono text-violet-300/75">
            <span>{formatTime(currentTime)}</span>

            <div className="flex items-center gap-2">
              {isGenerating ? (
                <span className="flex items-center gap-1 text-[10px] text-violet-300 animate-pulse font-semibold">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  SHUFFLING NEXT COLLISION...
                </span>
              ) : nextTrack ? (
                <div className="flex items-center gap-1.5">
                  <span className="flex items-center gap-1 text-[10px] text-cyan-300 font-semibold">
                    <Check className="w-3.5 h-3.5 text-cyan-300" />
                    NEXT: {nextTrack.styleLabel} × {nextTrack.lyricsLabel}
                  </span>
                  <button
                    onClick={handleRerollNext}
                    title="Re-shuffle queued track"
                    aria-label="Re-shuffle queued track"
                    className="p-1 rounded bg-zinc-950 border border-violet-500/30 text-violet-300 hover:text-white transition"
                  >
                    <Zap className="w-3 h-3" />
                  </button>
                </div>
              ) : !isTunedIn && currentTrack ? (
                <span className="text-[10px] text-amber-300/90 font-semibold">
                  {runtimeEnded ? "RUNTIME COMPLETE · FINISHING FINAL SONG" : "GENS PAUSED · FINISHING TRACK"}
                </span>
              ) : (
                <span className="text-[10px] text-zinc-500">BUFFER IDLE</span>
              )}
            </div>

            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {errorMessage && (
          <div className="p-3 bg-red-950/50 border border-red-800/60 rounded-xl text-red-200 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
              <span className="break-words">{errorMessage}</span>
            </div>
            <div className="flex items-center gap-3 flex-shrink-0">
              {currentTrack?.audioUrl && (
                <button
                  onClick={handleRetryAudioLoad}
                  className="text-xs font-semibold underline hover:text-white"
                >
                  Reload Audio
                </button>
              )}
              <button
                onClick={() => advanceToNext()}
                className="text-xs font-semibold underline hover:text-white"
              >
                Next Track
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-2">
            <label className="text-xs font-mono text-violet-300/90 flex items-center gap-1.5 font-bold">
              <Sliders className="w-3.5 h-3.5 text-violet-400" />
              FUSION ENGINE
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-zinc-950 rounded-2xl border border-violet-500/25">
              <button
                onClick={() => handleFusionModeChange("shuffle")}
                aria-pressed={fusionMode === "shuffle"}
                className={`py-2 px-2.5 rounded-xl font-mono text-xs tracking-wide transition-all duration-150 flex items-center justify-center gap-1.5 ${
                  fusionMode === "shuffle"
                    ? "bg-violet-400 text-zinc-950 shadow-[0_0_12px_rgba(167,139,250,0.35)] font-bold"
                    : "text-violet-300/70 hover:text-violet-100 hover:bg-zinc-900"
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Shuffle</span>
              </button>
              <button
                onClick={() => handleFusionModeChange("extreme")}
                aria-pressed={fusionMode === "extreme"}
                className={`py-2 px-2.5 rounded-xl font-mono text-xs tracking-wide transition-all duration-150 flex items-center justify-center gap-1.5 ${
                  fusionMode === "extreme"
                    ? "bg-amber-400 text-zinc-950 shadow-[0_0_12px_rgba(245,158,11,0.4)] font-bold"
                    : "text-amber-300/75 hover:text-amber-100 hover:bg-zinc-900"
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Extreme Fusion</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-mono text-violet-300/90 flex items-center gap-1.5 font-bold">
              <Radio className="w-3.5 h-3.5 text-violet-400" />
              VOCAL MODE
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-zinc-950 rounded-2xl border border-violet-500/25">
              {(["random", "instrumental", "vocal"] as RadioMode[]).map((m) => {
                const active = mode === m;
                return (
                  <button
                    key={m}
                    onClick={() => handleModeChange(m)}
                    aria-pressed={active}
                    className={`py-2 px-2 rounded-xl font-mono text-xs tracking-wide capitalize transition-all duration-150 flex items-center justify-center ${
                      active
                        ? "bg-cyan-400 text-zinc-950 shadow-[0_0_12px_rgba(34,211,238,0.3)] font-bold"
                        : "text-cyan-300/70 hover:text-cyan-100 hover:bg-zinc-900"
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-zinc-950/80 border border-violet-500/20 font-mono text-[10px]">
          <div className="flex items-center gap-2">
            <span className="text-violet-300/85 font-bold uppercase tracking-wider">
              Runtime Limit
            </span>
            <div className="flex items-center gap-1">
              {[
                { label: "∞", h: 0, m: 0 },
                { label: "15m", h: 0, m: 15 },
                { label: "30m", h: 0, m: 30 },
                { label: "1h", h: 1, m: 0 },
                { label: "2h", h: 2, m: 0 }
              ].map((preset) => {
                const active = timerHours === preset.h && timerMinutes === preset.m;
                return (
                  <button
                    key={preset.label}
                    onClick={() => applyRuntimeLimit(preset.h, preset.m)}
                    aria-pressed={active}
                    className={`px-2 py-1 rounded-lg border transition ${
                      active
                        ? "bg-violet-400 text-zinc-950 border-violet-300 font-bold"
                        : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-violet-500/40"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <label className="flex items-center gap-1 text-zinc-400">
              <input
                type="number"
                min={0}
                max={24}
                aria-label="Runtime hours"
                value={timerHours}
                onChange={(e) => applyRuntimeLimit(Number(e.target.value), timerMinutes)}
                className="w-11 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-700 text-zinc-100 text-center focus:outline-none focus:border-violet-400"
              />
              <span>hr</span>
            </label>
            <label className="flex items-center gap-1 text-zinc-400">
              <input
                type="number"
                min={0}
                max={59}
                aria-label="Runtime minutes"
                value={timerMinutes}
                onChange={(e) => applyRuntimeLimit(timerHours, Number(e.target.value))}
                className="w-11 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-700 text-zinc-100 text-center focus:outline-none focus:border-violet-400"
              />
              <span>min</span>
            </label>
            {runtimeRemainingMs !== null && (timerHours > 0 || timerMinutes > 0) && (
              <span className={`ml-1 px-2 py-0.5 rounded border font-bold ${
                runtimeEnded
                  ? "bg-amber-500/20 border-amber-400 text-amber-200"
                  : "bg-violet-500/15 border-violet-500/40 text-violet-200"
              }`}>
                {runtimeEnded ? "0:00" : formatCountdown(runtimeRemainingMs)}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsMuted(prev => !prev)}
              aria-label={isMuted ? "Unmute audio" : "Mute audio"}
              className="p-2.5 rounded-xl bg-zinc-950 border border-violet-500/30 text-violet-300 hover:text-violet-100 transition"
            >
              {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              aria-label="Volume slider"
              value={isMuted ? 0 : volume}
              onChange={(e) => {
                setVolume(parseFloat(e.target.value));
                if (isMuted) setIsMuted(false);
              }}
              className="w-20 sm:w-24 accent-violet-400 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleTogglePlay}
              disabled={isGenerating && !currentTrack}
              aria-label={isPlaying ? "Pause audio" : currentTrack ? "Play audio" : "Play first track"}
              className={`px-4 py-3 rounded-2xl bg-zinc-950 border border-violet-500/40 hover:border-violet-300 active:scale-95 text-violet-200 font-bold flex items-center gap-2 transition disabled:opacity-50 ${
                needsPlayTap ? "ring-2 ring-amber-300 animate-pulse" : ""
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              onClick={handleTuneToggle}
              aria-label={isTunedIn ? "Tune out (pause future generations)" : "Tune in (continuous broadcast)"}
              className={`px-5 py-3 rounded-2xl font-bold flex items-center gap-2 transition active:scale-95 ${
                isTunedIn
                  ? "bg-amber-400 hover:bg-amber-300 text-zinc-950 shadow-[0_0_20px_rgba(245,158,11,0.35)]"
                  : "bg-violet-400 hover:bg-violet-300 text-zinc-950 shadow-[0_0_20px_rgba(167,139,250,0.35)]"
              }`}
            >
              {isTunedIn ? (
                <>
                  <Square className="w-4 h-4 fill-current" />
                  <span>Tune Out</span>
                </>
              ) : (
                <>
                  <Radio className="w-4 h-4" />
                  <span>Tune In</span>
                </>
              )}
            </button>

            <button
              onClick={() => advanceToNext()}
              disabled={isGenerating && !nextTrack}
              aria-label="Skip to next track"
              className="p-3 rounded-2xl bg-zinc-950 border border-violet-500/30 hover:border-violet-300 active:scale-95 text-violet-300 hover:text-violet-100 transition disabled:opacity-50"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>
        </div>

        {history.length > 1 && (
          <div className="border-t border-violet-500/20 pt-3 flex flex-col gap-2">
            <span className="text-[10px] font-mono text-violet-300/70 uppercase tracking-wider">
              Previous Airplay Log
            </span>
            <div className="flex flex-col gap-1.5 max-h-24 overflow-y-auto pr-1">
              {history.slice(1).map((item, idx) => (
                <div
                  key={`${item.clip.id}-${idx}`}
                  className="flex items-center justify-between text-xs py-1 px-2.5 rounded-lg bg-zinc-950 border border-violet-500/20 text-violet-200/80 font-mono gap-2"
                >
                  <span className="truncate max-w-[200px] font-medium text-zinc-100">
                    {item.clip.title || "Mega Mix Collision"}
                  </span>
                  <span className="text-[10px] text-cyan-300/80 truncate">
                    {item.styleLabel} × {item.lyricsLabel}
                  </span>
                  <span>{item.clip.audioUrl && <button className="underline text-amber-300" title={item.recipeTag} onClick={()=>saveCut(item.clip.audioUrl!,item.clip.title||'Mega Mix',item.recipeTag).catch(()=>setErrorMessage('Download unavailable. Try the Flow library.'))}>Download</button>}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

