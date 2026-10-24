import { useEffect, useRef, useState } from "react";
import { AudioWaveform, Volume2, VolumeX } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const FREQ = 639;
const FADE = 1.5; // seconds
const MAX_GAIN = 0.35;

// Pentatonic ratios around 639 Hz (root) — always consonant
const RATIOS = [0.5, 0.5625, 0.6667, 0.75, 0.8333, 1, 1.125, 1.3333, 1.5];
// Different melodic passages (indexes into RATIOS)
const PHRASES = [
  [5, 4, 2, 5, 6, 5],
  [2, 3, 5, 3, 2, 0],
  [5, 7, 6, 5, 4, 5],
  [0, 2, 4, 5, 4, 2],
  [5, 6, 8, 7, 5, 3],
  [3, 4, 5, 2, 1, 2],
];

const AmbientSound = () => {
  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const busRef = useRef<AudioNode | null>(null);
  const timerRef = useRef<number | null>(null);
  const padRef = useRef<OscillatorNode[]>([]);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState<number>(() => {
    const v = Number(localStorage.getItem("ambient-volume"));
    return Number.isFinite(v) && v > 0 ? v : 40;
  });

  const target = (v: number) => (v / 100) * MAX_GAIN;

  const playNote = (ctx: AudioContext, bus: AudioNode, freq: number, t: number, dur: number, vel: number) => {
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.type = "sine";
    o2.type = "triangle";
    o1.frequency.value = freq;
    o2.frequency.value = freq * 1.002;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    o1.connect(g);
    o2.connect(g2).connect(g);
    g.connect(bus);
    o1.start(t); o2.start(t);
    o1.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
  };

  const scheduleLoop = () => {
    const ctx = ctxRef.current, bus = busRef.current;
    if (!ctx || !bus) return;
    const phrase = PHRASES[Math.floor(Math.random() * PHRASES.length)];
    const step = 1.1 + Math.random() * 0.6;
    let t = ctx.currentTime + 0.1;
    phrase.forEach((idx) => {
      if (Math.random() < 0.15) { t += step; return; } // breathing rests
      playNote(ctx, bus, FREQ * RATIOS[idx], t, step * 3, 0.22 + Math.random() * 0.1);
      t += step * (Math.random() < 0.3 ? 1.5 : 1);
    });
    const total = (t - ctx.currentTime + 1.5) * 1000;
    timerRef.current = window.setTimeout(scheduleLoop, total);
  };

  const start = () => {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx: AudioContext = ctxRef.current ?? new Ctx();
    ctxRef.current = ctx;
    ctx.resume();
    const master = ctx.createGain();
    const now = ctx.currentTime;
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(target(volume), now + FADE);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1800;
    filter.Q.value = 0.5;
    // soft echo for spaciousness
    const delay = ctx.createDelay(2);
    delay.delayTime.value = 0.45;
    const fb = ctx.createGain();
    fb.gain.value = 0.35;
    delay.connect(fb).connect(delay);
    const bus = ctx.createGain();
    bus.connect(filter);
    bus.connect(delay);
    delay.connect(filter);
    filter.connect(master).connect(ctx.destination);
    // very quiet drone pad at the root octave below
    const pads = [FREQ / 2, (FREQ / 2) * 1.5].map((f) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      const pg = ctx.createGain();
      pg.gain.value = 0.04;
      o.connect(pg).connect(filter);
      o.start();
      return o;
    });
    padRef.current = pads;
    gainRef.current = master;
    busRef.current = bus;
    scheduleLoop();
    setPlaying(true);
  };

  const stop = () => {
    const ctx = ctxRef.current, gain = gainRef.current;
    if (!ctx || !gain) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + FADE);
    padRef.current.forEach((o) => o.stop(now + FADE + 0.05));
    padRef.current = [];
    const old = gain;
    setTimeout(() => old.disconnect(), (FADE + 0.2) * 1000);
    gainRef.current = null;
    busRef.current = null;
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
