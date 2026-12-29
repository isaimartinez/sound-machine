"""Run: . .engines/env.sh; .engines/demucs/venv/bin/python -m unittest tests/test_study.py
No separation and no reference here: small signals whose answer is known."""
import json, subprocess, sys, tempfile, unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import grade, similar, study, style, taste
from study_test import encode, write

RATE, BPM = taste.RATE, 120
BAR = 2 * RATE  # samples in a bar at 120


def noise(seconds, seed=1):
    return np.random.default_rng(seed).standard_normal((2, int(seconds * RATE))).astype("float32") * 0.1


def tone(notes, bars=8, share=1.0, gain=0.3, each=16):
    """One note for each entry, in turn, every `each` sixteenths; it sounds for `share` of its time."""
    size = BAR * each // 16
    out = np.zeros(bars * BAR, "float32")
    for i in range(bars * 16 // each):
        n = int(size * share)
        t = np.arange(n) / RATE
        out[i * size: i * size + n] = gain * np.sin(2 * np.pi * 440 * 2 ** ((notes[i % len(notes)] - 69) / 12) * t) * np.minimum(1, np.minimum(t, t[::-1]) / 0.005)
    return np.stack([out, out])


def song(**parts):
    empty = np.zeros((2, 8 * BAR), "float32")
    stems = {k: parts.get(k, empty) for k in ("drums", "bass", "other", "vocals")}
    drums = np.zeros(8 * BAR, "float32")
    for i in range(32):
        t = np.arange(int(0.15 * RATE)) / RATE
        drums[i * BAR // 4: i * BAR // 4 + len(t)] += 0.6 * np.sin(2 * np.pi * 55 * t) * np.exp(-t / 0.05)
    stems["drums"] = np.stack([drums, drums])
    profile = {"tempo": {"bpm": BPM}, "first_bar_at": 0.0, "bars": 8, "form": {"parts": [{"kind": "light", "from_bar": 0, "to_bar": 4}, {"kind": "full", "from_bar": 4, "to_bar": 8}]}}
    return style.read(sum(stems.values()), stems, profile), stems, profile


class Grade(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = tempfile.TemporaryDirectory()
        cls.at = Path(cls.folder.name)
        audio = noise(65)
        write(cls.at / "good.wav", audio)
        encode(cls.at / "good.wav", cls.at / "low.mp3", 64)
        encode(cls.at / "good.wav", cls.at / "middle.mp3", 128)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(cls.at / "low.mp3"), str(cls.at / "converted.wav")], check=True)
        write(cls.at / "clipped.wav", np.clip(audio * 6, -0.9, 0.9))
        write(cls.at / "mono.wav", np.stack([audio[0], audio[0]]))
        write(cls.at / "short.wav", audio[:, : 20 * RATE])

    @classmethod
    def tearDownClass(cls):
        cls.folder.cleanup()

    def faults(self, name):
        return set(grade.faults(grade.measure(self.at / name)))

    def test_each_fault_is_found_and_only_that_one(self):
        for name, want in {"good.wav": set(), "low.mp3": {"mp3_64"}, "middle.mp3": {"mp3_128"}, "clipped.wav": {"clipped"}, "mono.wav": {"mono"}, "short.wav": {"short"}}.items():
            with self.subTest(name):
                self.assertEqual(self.faults(name), want)

    def test_a_wav_made_from_a_poor_mp3_does_not_pass_as_good(self):
        self.assertEqual(self.faults("converted.wav"), {"mp3_64"})

    def test_only_traits_that_the_table_shows_are_distrusted(self):
        table = {"traits": {"A": {"kept": {"mono": 0.0, "clipped": 1.0}}, "B": {"kept": {"mono": 1.0}}}}
        self.assertEqual(grade.spoiled(["mono", "clipped"], table), {"A": "mono"})

    def test_no_sentence_is_a_weaker_input(self):
        table = {"traits": {}}
        self.assertEqual(grade.grade(self.at / "good.wav", "the dark air", table=table)["input"], "strong")
        self.assertIn("without your sentence", grade.grade(self.at / "good.wav", "", table=table)["input"])


class Style(unittest.TestCase):
    def test_a_sung_bass_and_a_stabbed_one(self):
        sung, stabs = song(bass=tone([36, 40]))[0]["bass"], song(bass=tone([36, 40], share=0.25, each=4))[0]["bass"]
        self.assertGreater(sung["note_beats"], 3)
        self.assertLess(stabs["note_beats"], 0.8)
        self.assertGreater(sung["sounds"], 0.95)
        self.assertLess(stabs["sounds"], 0.55)

    def test_who_plays_in_each_bar(self):
        bass = tone([36])
        bass[:, : 4 * BAR] = 0
        found = song(bass=bass, other=tone([60]))[0]
        self.assertEqual(found["plays"]["bass"], "....####")
        self.assertIn({"bar": 4, "part": "bass", "enters": True}, found["changes"])

    def test_a_song_that_opens(self):
        """The same chord, with overtones that arrive little by little."""
        t = np.arange(8 * BAR) / RATE
        climb = np.clip(t / 8, 0, 1)
        x = sum(np.sin(2 * np.pi * 220 * k * t) / k * (climb > np.log2(k) / 5) for k in range(1, 30)) * 0.1
        opens = song(other=np.stack([x, x]).astype("float32"))[0]["light"]["opens_octaves"]
        self.assertGreater(opens, 1.5)
        self.assertLess(abs(song(other=tone([57]))[0]["light"]["opens_octaves"]), 0.2)

    def test_no_notes_are_written_down(self):
        self.assertNotIn("notes", json.dumps(song(bass=tone([36, 40]))[0]))


class Similar(unittest.TestCase):
    tune = [36, 39, 43, 41, 36, 46, 44, 39, 41, 36, 48, 43, 44, 36, 39, 38]

    def found(self, notes):
        _, a, p = song(bass=tone(notes, each=8))
        _, b, q = song(bass=tone(self.tune, each=8))
        return similar.compare((a, p), (b, q))["bass"]

    def test_a_copy_in_another_key_is_caught(self):
        copy = self.found([n + 3 for n in self.tune])
        self.assertGreater(copy["match"], 0.9)
        self.assertGreater(copy["match"], copy["chance"] + similar.NEAR)

    def test_another_tune_is_not(self):
        other = self.found([36, 36, 41, 48, 47, 40, 38, 45, 36, 47, 40, 41, 45, 38, 43, 36])
        self.assertFalse("TOO CLOSE" in similar.told({"bass": other}))


class FirstBar(unittest.TestCase):
    def test_a_bar_that_starts_before_the_audio_is_read_from_its_start(self):
        values = np.arange(400.0)[:, None]
        out = taste.by_bar(values, [-17, 72, 161])
        self.assertEqual(out[:, 0].tolist(), [values[:72].mean(), values[72:161].mean()])

    def test_the_other_bars_do_not_change_and_the_last_one_can_be_past_the_end(self):
        values = np.arange(100.0)[:, None]
        self.assertEqual(taste.by_bar(values, [0.0, 40.7, 99.2, 140.0])[:, 0].tolist(), [values[:40].mean(), values[40:99].mean(), 99.0])

    def test_what_could_not_be_measured_is_null_and_never_nan(self):
        out = taste.rounded({"a": float("nan"), "b": [np.float32("inf"), 1.23456], "c": None, "d": np.array([np.nan])}, 3)
        self.assertEqual(json.loads(json.dumps(out, allow_nan=False)), {"a": None, "b": [None, 1.235], "c": None, "d": [None]})


class Commit(unittest.TestCase):
    def test_bold_goes_past_the_references_and_spoiled_traits_stay_out(self):
        normal = study.usual
        study.usual = lambda: {"texture.bands_db.high": -10, "texture.width_db": -8}
        try:
            songs = [{"texture": {"bands_db": {"high": v}, "width_db": -20}} for v in (-18, -20)]
            found = study.rate(songs, [{"do_not_trust": {"Stereo width (dB, higher is wider)": "mono"}}] * 2)
        finally:
            study.usual = normal
        self.assertEqual([r["path"] for r in found], ["texture.bands_db.high"])
        self.assertEqual((found[0]["safe"], found[0]["bold"]), (-19, -25))
        self.assertIn("dark", found[0]["is"])
        self.assertIn("bright", found[0]["never"])


class Family(unittest.TestCase):
    """Two songs that share a dark top, which is rare outside, and a speed that everybody has; their width differs."""
    outside = {"texture.bands_db.high": [-10, -11, -9, -12, -10], "tempo.bpm": [120, 120, 121, 90, 120], "texture.width_db": [-8, -9, -20, -8, -7]}
    pair = [{"texture": {"bands_db": {"high": h}, "width_db": w}, "tempo": {"bpm": 120}} for h, w in ((-24, -20), (-24.5, -8))]

    def kinds(self, distrust={}):
        return {r["path"]: r["kind"] for r in study.sort_family(self.pair, [{"do_not_trust": distrust}] * 2, self.outside)}

    def test_signature_genre_and_free(self):
        self.assertEqual(self.kinds(), {"texture.bands_db.high": "signature", "tempo.bpm": "genre", "texture.width_db": "free"})

    def test_a_spoiled_trait_is_no_signature(self):
        self.assertNotIn("texture.bands_db.high", self.kinds({"Highs, 3-8 kHz": "phone"}))

    def test_every_pair_outside_is_counted_and_a_missing_value_does_not_break_it(self):
        outside = {k: v + [None] for k, v in self.outside.items()}
        self.assertEqual(len(study.by_chance(outside)), 15)


if __name__ == "__main__":
    unittest.main()
