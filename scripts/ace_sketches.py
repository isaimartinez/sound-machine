"""Phase 0: makes the sketches of scores/ace/sketches.json with ACE Music v1 Flash and measures it.

Each song is made twice with the same seed, the second time after a full restart of the service.
Reports time per song, peak memory of the service and its model processes, and whether the
two takes are the same audio. Run it after `. .engines/env.sh`, with nothing else heavy running.
"""
import hashlib, json, os, re, subprocess, sys, threading, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ACE = Path(os.environ["ACE_HOME"])
OUT = ROOT / "out" / "ace"
FLAG = ROOT / ".engines" / "BENCHMARK_RUNNING"
PORT = "23799"
ENV = {**os.environ, "ACEMUSIC_HOST": f"http://127.0.0.1:{PORT}"}
CLI = str(ACE / "bin" / "acemusic")


class Memory(threading.Thread):
    """Physical memory of our service and its children, GPU buffers included, once a second."""

    def __init__(self):
        super().__init__(daemon=True)
        self.peak, self.swap, self.stop = 0.0, 0.0, threading.Event()

    def run(self):
        while not self.stop.wait(1):
            rows = [r.split(None, 2) for r in subprocess.run(["ps", "-axo", "pid=,ppid=,command="], capture_output=True, text=True).stdout.splitlines()]
            ours = {r[0] for r in rows if len(r) > 2 and str(ACE) in r[2]}
            for _ in range(4):
                ours |= {r[0] for r in rows if r[1] in ours}
            if not ours:
                continue
            top = subprocess.run(["top", "-l", "1", "-stats", "pid,mem"], capture_output=True, text=True).stdout
            total = sum(float(n) * {"K": 1 / 2**20, "M": 1 / 1024, "G": 1}[u] for p, n, u in re.findall(r"^\s*(\d+)\s+([\d.]+)([KMG])", top, re.M) if p in ours)
            self.peak = max(self.peak, total)
            swap = subprocess.run(["sysctl", "-n", "vm.swapusage"], capture_output=True, text=True).stdout
            self.swap = max(self.swap, float(re.search(r"used = ([\d.]+)M", swap)[1]) / 1024)


def cli(*args, **kw):
    return subprocess.run([CLI, *args], env=ENV, text=True, capture_output=True, **kw)


def sound(path):
    """Hash of the decoded samples, so file tags do not count."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "s32le", "-"], capture_output=True, check=True).stdout
    return hashlib.sha256(raw).hexdigest()


songs = json.loads((ROOT / "scores" / "ace" / "sketches.json").read_text())
songs = {k: v for k, v in songs.items() if len(sys.argv) < 2 or k in sys.argv[1:]}
OUT.mkdir(parents=True, exist_ok=True)
report = {name: {"seconds": [], "sha256": []} for name in songs}
FLAG.write_text(str(os.getpid()))
try:
    for take in "ab":
        memory = Memory()
        memory.start()
        began = time.time()
        try:
            up = cli("service", "start", "--port", PORT, "--models", str(ACE / "models"), "--out", str(ACE / "songs"))
            if up.returncode:
                sys.exit(f"service did not start:\n{up.stdout}\n{up.stderr}")
            print(f"take {take}: ready in {time.time() - began:.0f} s", flush=True)
            for name, s in songs.items():
                plan, tags = OUT / f"{name}.plan.yaml", OUT / f"{name}.tags.txt"
                plan.write_text(f"bpm: {s['bpm']}\nduration: 30\nkeyscale: {s['key']}\ntimesignature: 4\n")
                tags.write_text(s["tags"] + "\n")
                target = OUT / f"{name}.{take}.wav"
                began = time.time()
                made = cli("run", s["text"], "--lyrics-file", str(tags), "--plan", str(plan), "--seed", str(s["seed"]), "-o", str(target), "--json", "--quiet")
                if made.returncode:
                    sys.exit(f"{name} failed:\n{made.stdout}\n{made.stderr}")
                report[name]["seconds"].append(round(time.time() - began, 1))
                report[name]["sha256"].append(sound(target))
                (OUT / f"{name}.{take}.json").write_text(made.stdout)
                print(f"take {take}: {name} in {report[name]['seconds'][-1]} s", flush=True)
        finally:
            cli("service", "stop")
            memory.stop.set()
            memory.join()
        report.setdefault("memory", []).append({"peak_gib": round(memory.peak, 1), "swap_gib": round(memory.swap, 1)})
        print("memory", report["memory"][-1], flush=True)
    for name in songs:
        report[name]["identical"] = len(set(report[name]["sha256"])) == 1
    (OUT / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))
finally:
    FLAG.unlink(missing_ok=True)
