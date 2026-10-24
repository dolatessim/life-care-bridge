import { useEffect, useRef, useState } from "react";
import { AudioWaveform, Volume2, VolumeX } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const FREQ = 639;
const FADE = 1.5; // seconds
const MAX_GAIN = 0.15; // comfortable ceiling

const AmbientSound = () => {
  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState<number>(() => {
    const v = Number(localStorage.getItem("ambient-volume"));
    return Number.isFinite(v) && v > 0 ? v : 40;
  });

  const target = (v: number) => (v / 100) * MAX_GAIN;

  const start = () => {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx: AudioContext = ctxRef.current ?? new Ctx();
    ctxRef.current = ctx;
    ctx.resume();
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = FREQ;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 800;
    filter.Q.value = 0.5;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(target(volume), now + FADE);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
    oscRef.current = osc;
    gainRef.current = gain;
    setPlaying(true);
  };

  const stop = () => {
    const ctx = ctxRef.current, gain = gainRef.current, osc = oscRef.current;
    if (!ctx || !gain || !osc) return;
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + FADE);
    osc.stop(now + FADE + 0.05);
    oscRef.current = null;
    gainRef.current = null;
    setPlaying(false);
  };

  useEffect(() => {
    localStorage.setItem("ambient-volume", String(volume));
    const ctx = ctxRef.current, gain = gainRef.current;
    if (ctx && gain) {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(target(volume), now + 0.2);
    }
  }, [volume]);

  useEffect(() => () => { ctxRef.current?.close(); }, []);

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2">
      <Popover>
        <PopoverTrigger asChild>
          <button
            aria-label="Volume"
            className="flex h-10 w-10 items-center justify-center rounded-full border bg-background/80 text-muted-foreground shadow-card backdrop-blur-xl hover:text-foreground"
          >
            {volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" align="end" className="w-56">
          <p className="mb-3 text-sm font-medium">Volume · {volume}%</p>
          <Slider value={[volume]} min={0} max={100} step={1} onValueChange={(v) => setVolume(v[0])} />
          <p className="mt-3 text-xs text-muted-foreground">Tom de {FREQ} Hz com filtro suave</p>
        </PopoverContent>
      </Popover>
      <button
        onClick={() => (playing ? stop() : start())}
        aria-pressed={playing}
        className={cn(
          "flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold shadow-elevated backdrop-blur-xl transition-colors",
          playing ? "gradient-hero text-primary-foreground border-transparent" : "bg-background/80 text-foreground"
        )}
      >
        <AudioWaveform className={cn("h-4 w-4", playing && "animate-pulse")} />
        Som Ambiente
      </button>
    </div>
  );
};

export default AmbientSound;
