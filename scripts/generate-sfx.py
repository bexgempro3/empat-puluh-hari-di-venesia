#!/usr/bin/env python3
"""
Bespoke 48 kHz stereo DSP soundscape, medieval foley, and frame-locked chamber score
generator for "Empat Puluh Hari di Venesia" (2826 frames @ 24fps = 117.75s).

Requires: numpy, scipy, ffmpeg (run on GitHub Actions or any Python DSP environment).
100% deterministic via seeded numpy RNG (np.random.default_rng).
"""

import os
import subprocess
import tempfile
import wave
import numpy as np
from scipy import signal

SR = 48000
FPS = 24
TOTAL_FRAMES = 2826
TOTAL_SEC = TOTAL_FRAMES / FPS  # 117.75s
OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "audio", "sfx")


def ensure_dir(path: str) -> None:
    os.makedirs(path, exist_ok=True)


def write_wav_stereo(path: str, stereo: np.ndarray, peak_db: float = -2.0) -> None:
    """Normalize stereo float64/float32 array (N, 2) to peak_db and save 48kHz 16-bit PCM WAV."""
    arr = np.asarray(stereo, dtype=np.float64)
    if arr.ndim == 1:
        arr = np.stack([arr, arr], axis=1)
    peak = float(np.max(np.abs(arr)))
    target_lin = 10.0 ** (peak_db / 20.0)
    if peak > 1e-8:
        arr = arr * (target_lin / peak)
    arr = np.clip(arr, -0.999, 0.999)
    pcm = (arr * 32767.0).astype(np.int16)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def apply_fades(arr: np.ndarray, fade_in_ms: float = 15.0, fade_out_ms: float = 40.0) -> np.ndarray:
    out = arr.copy()
    n = out.shape[0]
    fi = min(n // 2, max(1, int(SR * fade_in_ms / 1000.0)))
    fo = min(n // 2, max(1, int(SR * fade_out_ms / 1000.0)))
    in_env = 0.5 * (1.0 - np.cos(np.linspace(0.0, np.pi, fi)))
    out_env = 0.5 * (1.0 + np.cos(np.linspace(0.0, np.pi, fo)))
    out[:fi] *= in_env[:, None]
    out[-fo:] *= out_env[:, None]
    return out


def pink_noise(n: int, rng: np.random.Generator) -> np.ndarray:
    """Voss-McCartney / FFT 1/f pink noise."""
    white = rng.standard_normal(n)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    spec = np.fft.rfft(white)
    scale = np.ones_like(freqs)
    scale[1:] = 1.0 / np.sqrt(np.maximum(freqs[1:], 12.0))
    spec *= scale
    pink = np.fft.irfft(spec, n=n)
    pink /= max(1e-8, np.std(pink))
    return pink


def sos_filter(x: np.ndarray, btype: str, cutoff, order: int = 4) -> np.ndarray:
    sos = signal.butter(order, cutoff, btype=btype, fs=SR, output="sos")
    return signal.sosfilt(sos, x)


def make_stereo_ir(duration_sec: float, decay_sec: float, dark_hz: float, seed: int) -> np.ndarray:
    """Deterministic stereo stone-hall / Venetian canal reverb impulse response."""
    rng = np.random.default_rng(seed)
    n = int(SR * duration_sec)
    t = np.arange(n) / SR
    env = np.exp(-t / decay_sec)
    ir_l = rng.standard_normal(n) * env
    ir_r = rng.standard_normal(n) * env
    # Early stone reflections
    for delay_ms, gain, pan in [(18, 0.35, -0.4), (31, 0.28, 0.5), (49, 0.22, -0.6), (73, 0.16, 0.4)]:
        idx = int(SR * delay_ms / 1000.0)
        if idx < n:
            ir_l[idx] += gain * (1.0 - max(0.0, pan))
            ir_r[idx] += gain * (1.0 + min(0.0, pan))
    ir_l = sos_filter(ir_l, "lowpass", dark_hz, order=3)
    ir_r = sos_filter(ir_r, "lowpass", dark_hz * 0.96, order=3)
    ir = np.stack([ir_l, ir_r], axis=1)
    ir /= max(1e-8, np.sqrt(np.sum(ir ** 2)) * 0.65)
    return ir


def convolve_reverb(stereo: np.ndarray, ir: np.ndarray, wet: float = 0.35) -> np.ndarray:
    wet_l = signal.fftconvolve(stereo[:, 0], ir[:, 0], mode="full")[: stereo.shape[0]]
    wet_r = signal.fftconvolve(stereo[:, 1], ir[:, 1], mode="full")[: stereo.shape[0]]
    return stereo * (1.0 - wet * 0.5) + np.stack([wet_l, wet_r], axis=1) * wet


def ffmpeg_master(in_wav: str, out_wav: str, af: str) -> None:
    cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-i", in_wav,
        "-af", af,
        "-ar", str(SR),
        "-ac", "2",
        "-c:a", "pcm_s16le",
        out_wav,
    ]
    subprocess.run(cmd, check=True)


# ---------------------------------------------------------------------------
# 1. CONTINUOUS VENETIAN LAGOON AMBIENT BED (119.5s)
# ---------------------------------------------------------------------------
def build_ambient_lagoon(out_path: str) -> None:
    rng = np.random.default_rng(1347)
    dur = TOTAL_SEC + 1.8
    n = int(SR * dur)
    t = np.arange(n) / SR

    # Stereo lagoon mist wind (decorrelated dual-band pink noise with slow LFO breathing)
    wind_l = sos_filter(pink_noise(n, rng), "bandpass", [95.0, 540.0], order=3)
    wind_r = sos_filter(pink_noise(n, rng), "bandpass", [105.0, 510.0], order=3)
    lfo_l = 0.68 + 0.32 * np.sin(2.0 * np.pi * 0.065 * t + 0.4)
    lfo_r = 0.68 + 0.32 * np.sin(2.0 * np.pi * 0.071 * t + 2.1)
    wind = np.stack([wind_l * lfo_l, wind_r * lfo_r], axis=1) * 0.28

    # Gentle dark canal water rumble + soft granular water laps against stone piers
    water_base_l = sos_filter(pink_noise(n, rng), "bandpass", [65.0, 260.0], order=3) * 0.22
    water_base_r = sos_filter(pink_noise(n, rng), "bandpass", [70.0, 275.0], order=3) * 0.22
    laps = np.zeros((n, 2), dtype=np.float64)
    num_laps = int(dur * 2.4)
    for _ in range(num_laps):
        start_s = rng.uniform(0.2, dur - 1.0)
        lap_dur = rng.uniform(0.18, 0.55)
        ln = int(SR * lap_dur)
        idx = int(start_s * SR)
        if idx + ln >= n:
            continue
        grain = pink_noise(ln, rng)
        lo = rng.uniform(220.0, 480.0)
        hi = rng.uniform(750.0, 1450.0)
        grain = sos_filter(grain, "bandpass", [lo, hi], order=3)
        env = np.sin(np.linspace(0.0, np.pi, ln)) ** 1.8
        amp = rng.uniform(0.04, 0.14)
        pan = rng.uniform(-0.75, 0.75)
        laps[idx:idx + ln, 0] += grain * env * amp * (0.5 - 0.5 * pan)
        laps[idx:idx + ln, 1] += grain * env * amp * (0.5 + 0.5 * pan)

    # Subtle drizzle texture during Act 2 silence/miasma (25.5s -> 82.0s)
    drizzle_raw_l = sos_filter(pink_noise(n, rng), "bandpass", [1800.0, 5200.0], order=2)
    drizzle_raw_r = sos_filter(pink_noise(n, rng), "bandpass", [1900.0, 5400.0], order=2)
    drizzle_env = np.clip((t - 24.0) / 3.5, 0.0, 1.0) * np.clip((84.0 - t) / 4.0, 0.0, 1.0)
    drizzle = np.stack([drizzle_raw_l, drizzle_raw_r], axis=1) * drizzle_env[:, None] * 0.045

    # Soft deep lagoon sub-air foundation (centered mono D1=36.7Hz + A1=55Hz whisper)
    sub = (
        np.sin(2.0 * np.pi * 55.0 * t) * 0.04
        + np.sin(2.0 * np.pi * 73.42 * t + 0.3 * np.sin(2.0 * np.pi * 0.09 * t)) * 0.03
    )
    mix = wind + np.stack([water_base_l, water_base_r], axis=1) + laps + drizzle + sub[:, None]
    mix = apply_fades(mix, fade_in_ms=1400.0, fade_out_ms=2200.0)

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        raw_path = tf.name
    try:
        write_wav_stereo(raw_path, mix, peak_db=-5.0)
        ffmpeg_master(
            raw_path,
            out_path,
            "highpass=f=32,equalizer=f=1300:t=q:w=1.1:g=-5.5,lowpass=f=6800,acompressor=threshold=-20dB:ratio=2.2:attack=25:release=250",
        )
    finally:
        if os.path.exists(raw_path):
            os.remove(raw_path)


# ---------------------------------------------------------------------------
# 2. FRAME-LOCKED CHAMBER CELLO, VIOLA & MEDIEVAL LUTE SCORE (119.5s)
# ---------------------------------------------------------------------------
def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def synth_bowed_voice(n: int, freq_hz: float, dur_sec: float, rng: np.random.Generator, brightness: float = 1400.0) -> np.ndarray:
    """Warm 5-voice detuned bowed string section (zero harsh 8-bit sawtooth)."""
    t = np.arange(n) / SR
    out_l = np.zeros(n, dtype=np.float64)
    out_r = np.zeros(n, dtype=np.float64)
    detunes_cents = [-11.5, -5.0, 0.0, 5.5, 12.0]
    pans = [-0.65, -0.3, 0.0, 0.35, 0.65]
    for dc, pan in zip(detunes_cents, pans):
        f = freq_hz * (2.0 ** (dc / 1200.0))
        vib_rate = rng.uniform(4.4, 5.3)
        vib_depth = 0.0038 * np.clip(t / 1.1, 0.0, 1.0)
        phase = 2.0 * np.pi * np.cumsum(f * (1.0 + vib_depth * np.sin(2.0 * np.pi * vib_rate * t + rng.uniform(0, 6.28)))) / SR
        # Band-limited warm string waveform (sum of harmonics 1..8 with 1/k^1.35 rolloff)
        sig = np.zeros(n, dtype=np.float64)
        for h in range(1, 9):
            if f * h < SR * 0.42:
                sig += (1.0 / (h ** 1.35)) * np.sin(h * phase + (h * 0.4))
        out_l += sig * (0.5 - 0.5 * pan)
        out_r += sig * (0.5 + 0.5 * pan)

    # Expressive bow swell envelope
    atk = min(dur_sec * 0.35, 1.15)
    rel = min(dur_sec * 0.38, 1.45)
    env = np.ones(n, dtype=np.float64)
    atk_n = max(1, int(atk * SR))
    rel_n = max(1, int(rel * SR))
    env[:atk_n] = 0.5 * (1.0 - np.cos(np.linspace(0.0, np.pi, atk_n)))
    env[-rel_n:] = 0.5 * (1.0 + np.cos(np.linspace(0.0, np.pi, rel_n)))

    out_l = sos_filter(out_l * env, "lowpass", brightness, order=3)
    out_r = sos_filter(out_r * env, "lowpass", brightness * 0.96, order=3)
    return np.stack([out_l, out_r], axis=1)


def synth_lute_pluck(freq_hz: float, dur_sec: float, rng: np.random.Generator) -> np.ndarray:
    """Karplus-Strong warm medieval lute / felt-harp pluck."""
    n = int(SR * dur_sec)
    period = max(4, int(round(SR / freq_hz)))
    buf = rng.standard_normal(period)
    buf = sos_filter(buf, "lowpass", min(2400.0, freq_hz * 5.0), order=2)
    out = np.zeros(n, dtype=np.float64)
    decay = 0.9962
    for i in range(n):
        idx = i % period
        nxt = (idx + 1) % period
        val = 0.5 * (buf[idx] + buf[nxt]) * decay
        buf[idx] = val
        out[i] = val
    # Soft felt-plucked transient + gentle body resonance
    t = np.arange(n) / SR
    out *= np.exp(-t / max(0.65, dur_sec * 0.48))
    atk = min(n, int(0.008 * SR))
    out[:atk] *= np.linspace(0.0, 1.0, atk)
    out = sos_filter(out, "lowpass", 2200.0, order=2)
    return out


def build_chamber_score(out_path: str) -> None:
    rng = np.random.default_rng(1448)
    dur = TOTAL_SEC + 1.5
    n = int(SR * dur)
    score = np.zeros((n, 2), dtype=np.float64)

    def add_chord(start_sec: float, end_sec: float, midi_notes: list[int], gain: float, bright: float) -> None:
        s_idx = max(0, int(start_sec * SR))
        e_idx = min(n, int(end_sec * SR))
        if e_idx <= s_idx + 100:
            return
        seg_n = e_idx - s_idx
        seg_dur = seg_n / SR
        for m in midi_notes:
            v = synth_bowed_voice(seg_n, midi_to_hz(m), seg_dur, rng, brightness=bright)
            score[s_idx:e_idx] += v * (gain / max(1.0, np.sqrt(len(midi_notes))))

    # --- ACT 1: Arrival in Lagoon Mist (0s -> 25.5s, D Dorian sparse pedal) ---
    add_chord(0.2, 12.0, [38, 45, 50], gain=0.22, bright=900.0)         # D2 A2 D3
    add_chord(10.5, 25.8, [38, 45, 53, 57], gain=0.26, bright=1050.0)  # Dm dark hover

    # --- ACT 2: Silence & Frozen Canals (25.5s -> 43.25s) ---
    add_chord(25.0, 35.0, [34, 46, 53, 57], gain=0.28, bright=1000.0)  # Bbmaj7 somber
    add_chord(34.0, 43.8, [33, 45, 52, 57], gain=0.28, bright=1050.0)  # A5/sus4 hollow dread

    # --- ACT 2B: Miasma & Plague Doctor Reveal (43.25s -> 82.4s) ---
    add_chord(43.2, 54.5, [38, 45, 50, 53], gain=0.31, bright=1150.0)  # Dm brooding
    add_chord(53.5, 62.5, [36, 48, 52, 55], gain=0.32, bright=1250.0)  # C/E drifting mist
    add_chord(61.5, 72.5, [41, 48, 53, 57, 60], gain=0.34, bright=1350.0)  # F reflective warmth on beak close-up
    add_chord(71.5, 82.6, [31, 43, 50, 55, 58], gain=0.33, bright=1250.0)  # Gm7 poignant human empathy

    # --- ACT 3A: Quaranta Giorni Pivot & Escalation (82.4s -> 110.8s) ---
    add_chord(82.4, 91.5, [38, 45, 50, 57, 62], gain=0.34, bright=1400.0)   # D5 resolve
    add_chord(90.5, 100.0, [34, 46, 53, 60, 62], gain=0.38, bright=1550.0)  # Bbadd9 soaring scale
    add_chord(99.0, 110.85, [33, 45, 52, 57, 62, 64], gain=0.44, bright=1750.0)  # Asus4 -> anticipation!

    # --- PRE-CLIMAX MUSICAL DROPOUT: 110.83s -> 112.125s (frames 2660..2691) ---
    # Carve clean dramatic hush right before "karantina." so the dawn bloom hits with goosebumps!
    drop_s = int((2660 / FPS) * SR)
    drop_mid = int((2672 / FPS) * SR)
    drop_e = int((2691 / FPS) * SR)
    score[drop_s:drop_mid] *= np.linspace(1.0, 0.08, drop_mid - drop_s)[:, None]
    score[drop_mid:drop_e] *= 0.08

    # --- CLIMAX GOLDEN DAWN RESOLUTION: EXACTLY AT FRAME 2691 (112.125s = "karantina.") ---
    bloom_t = 2691 / FPS  # 112.125s
    add_chord(bloom_t - 0.08, TOTAL_SEC + 0.6, [38, 45, 50, 54, 57, 62, 66, 69], gain=0.58, bright=2400.0)  # Radiant D Major!

    # --- INTIMATE MEDIEVAL LUTE ARPEGGIO MOTIF ---
    # Sparse echoing notes in Acts 1, 2B, 3A, then a serene final major cadence in Outro
    lute_phrases = [
        # Opening motif (D Dorian)
        (1.8, [62, 65, 69, 64, 62], 0.92, 0.22),
        # Silence alley echoes
        (27.0, [65, 62, 60, 57], 1.15, 0.20),
        # Miasma walking pulse (subtle steady heartbeat-like medieval ostinato)
        (44.5, [50, 57, 62, 57, 50, 57, 60, 57, 50, 57, 62, 57], 0.88, 0.17),
        # Beak close-up poignant melody
        (67.2, [69, 67, 65, 64, 62, 65, 64], 1.05, 0.23),
        # Quaranta Giorni rising pulse
        (84.2, [50, 57, 62, 65, 69, 65, 62, 57, 58, 62, 65, 69, 72, 69], 0.78, 0.22),
        # Final peaceful D Major outro exhale after dawn bloom
        (113.5, [62, 66, 69, 74], 0.95, 0.25),
    ]
    for start_t, notes, step_s, gain in lute_phrases:
        for i, m in enumerate(notes):
            t_note = start_t + i * step_s + rng.uniform(-0.015, 0.015)
            # Never play lute notes during the pre-climax hush!
            if 110.6 < t_note < 112.15:
                continue
            idx = int(t_note * SR)
            pluck = synth_lute_pluck(midi_to_hz(m), 2.4, rng)
            end_idx = min(n, idx + len(pluck))
            if end_idx > idx >= 0:
                seg = pluck[: end_idx - idx]
                pan = -0.28 if (i % 2 == 0) else 0.28
                vel = gain * rng.uniform(0.85, 1.12)
                score[idx:end_idx, 0] += seg * vel * (0.5 - 0.5 * pan)
                score[idx:end_idx, 1] += seg * vel * (0.5 + 0.5 * pan)

    # Lush 2.6s Venetian stone cathedral convolution reverb
    ir = make_stereo_ir(duration_sec=2.7, decay_sec=0.82, dark_hz=2600.0, seed=909)
    score = convolve_reverb(score, ir, wet=0.42)
    score = apply_fades(score, fade_in_ms=600.0, fade_out_ms=2400.0)

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        raw_path = tf.name
    try:
        write_wav_stereo(raw_path, score, peak_db=-3.5)
        ffmpeg_master(
            raw_path,
            out_path,
            "highpass=f=30,equalizer=f=1250:t=q:w=1.1:g=-4.5,acompressor=threshold=-16dB:ratio=2.4:attack=30:release=300",
        )
    finally:
        if os.path.exists(raw_path):
            os.remove(raw_path)


# ---------------------------------------------------------------------------
# 3. BESPOKE DIEGETIC FOLEY & HERO SFX CLIPS
# ---------------------------------------------------------------------------
def build_venice_bell(out_path: str) -> None:
    """Solemn medieval bronze Venetian church/mourning bell (modal synthesis)."""
    rng = np.random.default_rng(77)
    dur = 6.5
    n = int(SR * dur)
    t = np.arange(n) / SR
    f0 = 73.42  # D2 solemn deep bronze bell
    partials = [
        (1.00, 1.00, 2.8),   # hum
        (2.00, 0.85, 2.1),   # prime
        (2.40, 0.72, 1.75),  # minor third tierce (classic Venetian bell!)
        (3.00, 0.52, 1.35),  # fifth
        (4.00, 0.44, 1.05),  # nominal octave
        (5.33, 0.25, 0.70),
        (6.76, 0.16, 0.45),
        (8.18, 0.09, 0.28),
    ]
    bell = np.zeros(n, dtype=np.float64)
    for ratio, amp, decay in partials:
        beat = 1.0 + 0.0022 * np.sin(2.0 * np.pi * (0.9 + ratio * 0.2) * t)
        bell += amp * np.sin(2.0 * np.pi * f0 * ratio * t * beat) * np.exp(-t / decay)
    # Bronze clapper strike transient
    strike_n = int(0.035 * SR)
    strike = sos_filter(rng.standard_normal(strike_n), "bandpass", [650.0, 2400.0], order=3)
    strike *= np.exp(-np.arange(strike_n) / (0.009 * SR)) * 0.65
    bell[:strike_n] += strike
    # Slight stereo canal reflection delay
    stereo = np.stack([bell, np.roll(bell, int(0.011 * SR)) * 0.94], axis=1)
    ir = make_stereo_ir(2.6, 0.78, 2000.0, seed=78)
    stereo = convolve_reverb(stereo, ir, wet=0.48)
    stereo = apply_fades(stereo, fade_in_ms=6.0, fade_out_ms=600.0)
    write_wav_stereo(out_path, stereo, peak_db=-2.0)


def build_ship_creak(out_path: str) -> None:
    """Medieval oak ship timbers groaning & wet sail rope creaking."""
    rng = np.random.default_rng(1348)
    dur = 4.2
    n = int(SR * dur)
    t = np.arange(n) / SR

    # Stick-slip impulse train for wooden timber groan
    sig = np.zeros(n, dtype=np.float64)
    creak_bursts = [(0.35, 1.45, 24.0, 48.0, 0.7), (2.1, 3.6, 36.0, 19.0, 0.55)]
    for s0, s1, f_start, f_end, amp in creak_bursts:
        i0, i1 = int(s0 * SR), int(s1 * SR)
        seg_t = np.linspace(0.0, 1.0, i1 - i0)
        rate = f_start + (f_end - f_start) * seg_t
        phase = np.cumsum(rate / SR)
        pulses = (np.sin(2.0 * np.pi * phase) > 0.88).astype(np.float64) * rng.uniform(0.6, 1.0, i1 - i0)
        env = np.sin(seg_t * np.pi) ** 1.4
        sig[i0:i1] += pulses * env * amp

    # Woody resonant body formants
    body = (
        sos_filter(sig, "bandpass", [180.0, 340.0], order=3) * 0.85
        + sos_filter(sig, "bandpass", [560.0, 880.0], order=3) * 0.55
        + sos_filter(sig, "bandpass", [1250.0, 1850.0], order=3) * 0.25
    )
    # Soft wet canvas sail wind billow underneath
    sail = sos_filter(pink_noise(n, rng), "bandpass", [120.0, 420.0], order=3) * (0.14 * np.sin(np.pi * t / dur))
    stereo = np.stack([body * 0.9 + sail * 0.8, np.roll(body, int(0.007 * SR)) * 0.82 + sail * 1.1], axis=1)
    ir = make_stereo_ir(0.9, 0.24, 1800.0, seed=1349)
    stereo = convolve_reverb(stereo, ir, wet=0.22)
    stereo = apply_fades(stereo, fade_in_ms=40.0, fade_out_ms=250.0)
    write_wav_stereo(out_path, stereo, peak_db=-3.0)


def build_footsteps_cobble(out_path: str) -> None:
    """Plague Doctor heavy leather boots + oak physician cane tapping wet Venetian stone."""
    rng = np.random.default_rng(1350)
    dur = 14.5
    n = int(SR * dur)
    out = np.zeros((n, 2), dtype=np.float64)

    # Walk cadence: 1 boot step every 0.72s (matches 1.18m stride @ 0.82m/s -> 17.3 frames/step)
    step_interval = 0.72
    t_step = 0.25
    idx_step = 0
    while t_step < dur - 0.6:
        s_idx = int(t_step * SR)
        # Heavy leather boot heel thud + wet cobblestone micro-grit
        boot_n = int(0.11 * SR)
        bt = np.arange(boot_n) / SR
        heel = np.sin(2.0 * np.pi * (88.0 * np.exp(-bt / 0.025) + 42.0) * bt) * np.exp(-bt / 0.032) * 0.65
        grit = sos_filter(rng.standard_normal(boot_n), "bandpass", [900.0, 3200.0], order=3) * np.exp(-bt / 0.022) * 0.35
        step_wave = heel + grit
        pan = -0.14 if (idx_step % 2 == 0) else 0.14
        if s_idx + boot_n < n:
            out[s_idx:s_idx + boot_n, 0] += step_wave * (0.5 - 0.5 * pan)
            out[s_idx:s_idx + boot_n, 1] += step_wave * (0.5 + 0.5 * pan)

        # Every second step: sharp wooden oak cane tap on wet stone (+0.18s offset)
        if idx_step % 2 == 0:
            c_idx = int((t_step + 0.19) * SR)
            cane_n = int(0.09 * SR)
            ct = np.arange(cane_n) / SR
            tap = (
                np.sin(2.0 * np.pi * 890.0 * ct) * np.exp(-ct / 0.011) * 0.45
                + np.sin(2.0 * np.pi * 1680.0 * ct) * np.exp(-ct / 0.007) * 0.28
                + sos_filter(rng.standard_normal(cane_n), "bandpass", [1400.0, 4200.0], order=3) * np.exp(-ct / 0.008) * 0.30
            )
            if c_idx + cane_n < n:
                out[c_idx:c_idx + cane_n, 0] += tap * 0.35
                out[c_idx:c_idx + cane_n, 1] += tap * 0.65

        t_step += step_interval + rng.uniform(-0.018, 0.018)
        idx_step += 1

    # Damp stone canal-alley slapback reverb
    ir = make_stereo_ir(1.1, 0.28, 2200.0, seed=1351)
    out = convolve_reverb(out, ir, wet=0.34)
    out = apply_fades(out, fade_in_ms=25.0, fade_out_ms=300.0)
    write_wav_stereo(out_path, out, peak_db=-3.0)


def build_lantern_swing(out_path: str) -> None:
    """Delicate brass oil-lantern metallic hinge ring + warm oil-flame wick flutter."""
    rng = np.random.default_rng(1352)
    dur = 2.6
    n = int(SR * dur)
    t = np.arange(n) / SR
    # Soft brass bail clink at t = 0.45s
    clink = np.zeros(n, dtype=np.float64)
    c0 = int(0.45 * SR)
    cn = int(0.35 * SR)
    ct = np.arange(cn) / SR
    clink[c0:c0 + cn] = (
        0.5 * np.sin(2.0 * np.pi * 1420.0 * ct) * np.exp(-ct / 0.07)
        + 0.32 * np.sin(2.0 * np.pi * 2680.0 * ct) * np.exp(-ct / 0.045)
        + 0.22 * np.sin(2.0 * np.pi * 3920.0 * ct) * np.exp(-ct / 0.03)
    )
    # Warm gentle oil-flame air flutter
    flame = sos_filter(pink_noise(n, rng), "bandpass", [180.0, 720.0], order=3) * 0.22
    flame *= (0.6 + 0.4 * np.sin(2.0 * np.pi * 3.8 * t)) * np.sin(np.pi * t / dur)
    stereo = np.stack([clink * 0.6 + flame * 0.8, clink * 0.9 + flame * 0.7], axis=1)
    ir = make_stereo_ir(0.7, 0.18, 2800.0, seed=1353)
    stereo = convolve_reverb(stereo, ir, wet=0.22)
    stereo = apply_fades(stereo, fade_in_ms=20.0, fade_out_ms=180.0)
    write_wav_stereo(out_path, stereo, peak_db=-4.0)


def build_parchment_seal(out_path: str) -> None:
    """Crisp medieval parchment decree flutter + soft wooden harbor-post knock."""
    rng = np.random.default_rng(1354)
    dur = 1.8
    n = int(SR * dur)
    t = np.arange(n) / SR
    # Paper crisp high-mid flutter
    rustle = sos_filter(rng.standard_normal(n), "bandpass", [1600.0, 5600.0], order=3)
    env = np.exp(-((t - 0.35) / 0.22) ** 2) * (0.7 + 0.3 * np.sin(2.0 * np.pi * 19.0 * t))
    rustle *= env * 0.5
    # Wooden sign knock at t=0.14s
    k0 = int(0.14 * SR)
    kn = int(0.08 * SR)
    kt = np.arange(kn) / SR
    knock = np.sin(2.0 * np.pi * 240.0 * kt) * np.exp(-kt / 0.018) * 0.6
    mono = rustle.copy()
    mono[k0:k0 + kn] += knock
    stereo = np.stack([mono * 0.9, np.roll(mono, int(0.004 * SR)) * 0.85], axis=1)
    stereo = apply_fades(stereo, fade_in_ms=10.0, fade_out_ms=150.0)
    write_wav_stereo(out_path, stereo, peak_db=-3.5)


def build_transition_mist(out_path: str) -> None:
    """Organic low-passed misty air whoosh (stereo panned L->R for editorial cuts)."""
    rng = np.random.default_rng(1355)
    dur = 1.6
    n = int(SR * dur)
    t = np.arange(n) / SR
    noise = pink_noise(n, rng)
    # Time-varying bell-curve warm bandpass via overlapping low/mid bands
    low_band = sos_filter(noise, "bandpass", [110.0, 360.0], order=3)
    mid_band = sos_filter(noise, "bandpass", [360.0, 920.0], order=3)
    bell = np.sin(np.pi * t / dur) ** 2.1
    peak_mid = np.exp(-((t - dur * 0.52) / 0.24) ** 2)
    mono = (low_band * 0.75 + mid_band * 0.65 * peak_mid) * bell
    pan = np.linspace(-0.55, 0.55, n)
    stereo = np.stack([mono * (0.5 - 0.5 * pan), mono * (0.5 + 0.5 * pan)], axis=1)
    stereo = apply_fades(stereo, fade_in_ms=30.0, fade_out_ms=80.0)
    write_wav_stereo(out_path, stereo, peak_db=-3.0)


def build_dawn_swell(out_path: str) -> None:
    """Warm Adriatic sunrise breath + resonant sub-bloom synced to frame 2691 ('karantina.')."""
    rng = np.random.default_rng(1356)
    dur = 3.6
    n = int(SR * dur)
    t = np.arange(n) / SR
    # Warm sub-bass gentle swell peaking at t=0.55s (aligns with sunrise break)
    env = np.clip(t / 0.55, 0.0, 1.0) ** 1.6 * np.exp(-np.maximum(0.0, t - 0.55) / 1.45)
    sub = np.sin(2.0 * np.pi * 73.42 * t) * 0.55 + np.sin(2.0 * np.pi * 110.0 * t) * 0.35
    air_l = sos_filter(pink_noise(n, rng), "bandpass", [400.0, 2200.0], order=3) * 0.25
    air_r = sos_filter(pink_noise(n, rng), "bandpass", [430.0, 2350.0], order=3) * 0.25
    stereo = np.stack([(sub + air_l) * env, (sub + air_r) * env], axis=1)
    ir = make_stereo_ir(1.8, 0.6, 2400.0, seed=1357)
    stereo = convolve_reverb(stereo, ir, wet=0.35)
    stereo = apply_fades(stereo, fade_in_ms=40.0, fade_out_ms=400.0)
    write_wav_stereo(out_path, stereo, peak_db=-2.5)


def main() -> None:
    ensure_dir(OUT_DIR)
    jobs = [
        ("ambient-lagoon.wav", build_ambient_lagoon),
        ("score-venice.wav", build_chamber_score),
        ("bell-venice.wav", build_venice_bell),
        ("ship-creak.wav", build_ship_creak),
        ("footsteps-cobble.wav", build_footsteps_cobble),
        ("lantern-swing.wav", build_lantern_swing),
        ("parchment-seal.wav", build_parchment_seal),
        ("transition-mist.wav", build_transition_mist),
        ("dawn-swell.wav", build_dawn_swell),
    ]
    for filename, fn in jobs:
        out_path = os.path.join(OUT_DIR, filename)
        print(f"[audio-dsp] Generating {filename}...")
        fn(out_path)
        size_kb = os.path.getsize(out_path) / 1024.0
        print(f"  -> {out_path} ({size_kb:.1f} KB)")
    print("[audio-dsp] All 9 bespoke 48kHz stereo WAV files generated cleanly.")


if __name__ == "__main__":
    main()
