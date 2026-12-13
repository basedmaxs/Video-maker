"""Small DSP kit for the synthesized soundtrack (numpy + scipy). Loudness and true peak follow ITU-R BS.1770-4."""
import wave
import numpy as np
from scipy import signal

SR = 48000
TAU = 2 * np.pi


def ns(t):
    return int(round(t * SR))


def tt(dur):
    return np.arange(ns(dur)) / SR


def dbg(db):
    return 10.0 ** (db / 20.0)


def rng(seed):
    return np.random.default_rng(seed)


def _filt(x, kind, f, order):
    return signal.sosfilt(signal.butter(order, f, btype=kind, fs=SR, output="sos"), x, axis=-1)


def lp(x, f, order=2):
    return _filt(x, "lowpass", min(f, SR * 0.45), order)


def hp(x, f, order=2):
    return _filt(x, "highpass", f, order)


def bp(x, lo, hi, order=2):
    return _filt(x, "bandpass", [lo, min(hi, SR * 0.45)], order)


def colored(n, r, slope=0.0):
    """noise with power ~ 1/f**slope (0 white, 1 pink, 2 brown), peak 1"""
    spec = np.fft.rfft(r.standard_normal(n))
    f = np.maximum(np.fft.rfftfreq(n, 1 / SR), 20.0)
    y = np.fft.irfft(spec / f ** (slope / 2), n)
    return y / (np.abs(y).max() + 1e-12)


def smooth_noise(n, r, rate, sr=SR):
    """slow random curve in about -1..1 that changes `rate` times per second"""
    k = max(2, int(n / sr * rate) + 3)
    return np.interp(np.linspace(0, k - 1.001, n), np.arange(k), r.uniform(-1, 1, k))


def phase(freq):
    return TAU * np.cumsum(freq) / SR


def modal(dur, partials, r):
    """struck object: sum of decaying sines, partials = [(hz, amp, tau_s), ...]"""
    t = tt(dur)
    y = sum(a * np.sin(TAU * f * t + r.uniform(0, 0.4)) * np.exp(-t / tau) for f, a, tau in partials)
    return y * np.minimum(1, t / 0.001)


def ramp(n, up=True):
    y = 0.5 - 0.5 * np.cos(np.pi * np.arange(n) / max(1, n - 1))
    return y if up else y[::-1]


def fades(x, a, b):
    y = np.array(x, float)
    i, o = min(ns(a), y.shape[-1]), min(ns(b), y.shape[-1])
    if i:
        y[..., :i] *= ramp(i)
    if o:
        y[..., -o:] *= ramp(o, False)
    return y


def st(x):
    return np.vstack([x, x]) if x.ndim == 1 else x


def pan(x, p):
    """equal-power pan, p in -1..1"""
    a = (p + 1) * np.pi / 4
    return np.vstack([x * np.cos(a), x * np.sin(a)]) * np.sqrt(2)


def place(bus, x, t, gain=1.0):
    """add x into the stereo bus at time t (seconds), clipped to the bus"""
    x = st(x) * gain
    a = ns(t)
    if a < 0:
        x, a = x[:, -a:], 0
    n = min(x.shape[1], bus.shape[1] - a)
    if n > 0:
        bus[:, a:a + n] += x[:, :n]


def make_ir(dur, seed):
    """synthetic room: two decorrelated decaying noise tails"""
    r, t = rng(seed), tt(dur)
    ir = r.standard_normal((2, len(t))) * np.exp(-t / (dur / 4.5))
    ir = hp(lp(ir, 6000), 200)
    ir[:, : ns(0.012)] = 0
    return ir / np.sqrt((ir ** 2).sum(1, keepdims=True))


def convolve_st(x, ir):
    return np.vstack([signal.fftconvolve(x[c], ir[c])[: x.shape[1]] for c in (0, 1)])


# ---------------------------------------------------------------- loudness (BS.1770-4, 48 kHz)
def _kweight(x):
    y = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585], st(x), axis=-1)
    return signal.lfilter([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621], y, axis=-1)


def _blocks(x):
    y = _kweight(x) ** 2
    size, hop = ns(0.4), ns(0.1)
    if y.shape[1] < size:
        y = np.pad(y, ((0, 0), (0, size - y.shape[1])))
    c = np.concatenate([[0.0], np.cumsum(y.sum(0))])
    i = np.arange(0, y.shape[1] - size + 1, hop)
    return (c[i + size] - c[i]) / size


def _lufs(p):
    return -0.691 + 10 * np.log10(p + 1e-20)


def integrated(x):
    p = _blocks(x)
    p = p[_lufs(p) > -70]
    if not len(p):
        return -70.0
    return float(_lufs(p[_lufs(p) > _lufs(p.mean()) - 10].mean()))


def momentary_max(x):
    return float(_lufs(_blocks(x)).max())


def true_peak(x):
    return float(20 * np.log10(np.abs(signal.resample_poly(st(x), 4, 1, axis=-1)).max() + 1e-12))


def write_wav(path, x):
    data = (np.clip(st(x), -1, 1).T * 32767).round().astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
