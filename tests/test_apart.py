"""Run: . .engines/env.sh; .engines/demucs/venv/bin/python -m unittest tests/test_apart.py
No separation here: small signals whose answer is known."""
import sys, unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import apart, taste
from apart_test import shares

RATE = taste.RATE
NOISE = np.random.default_rng(4).standard_normal(RATE * 9).astype("float32")


def at(times, sound, seconds=8):
    out = np.zeros(seconds * RATE, "float32")
    for t in times:
        i = int(t * RATE)
        out[i: i + len(sound)] += sound[: len(out) - i]
    return out


def fade(seconds, half):
    t = np.arange(int(seconds * RATE)) / RATE
    return t, 0.5 ** (t / half)


def kit():
    """A kick on every beat, a snare on 2 and 4 on top of it, a hat between the beats and a tom that nobody lists."""
    t, f = fade(0.25, 0.04)
    kick = at(np.arange(0.1, 7.6, 0.5), 0.7 * np.sin(2 * np.pi * 55 * t) * f)
    t, f = fade(0.2, 0.03)
    snare = at(np.arange(0.6, 7.6, 1), taste.sosfiltfilt(taste.butter(2, [400, 8000], "bandpass", fs=RATE, output="sos"), NOISE[: len(t)]) * f * 0.5)
    t, f = fade(0.06, 0.01)
    hats = at(np.arange(0.35, 7.6, 0.5), taste.sosfiltfilt(taste.butter(4, 8000, "highpass", fs=RATE, output="sos"), NOISE[: len(t)]) * f * 0.3)
    t, f = fade(0.3, 0.06)
    tom = at([1.2, 3.2, 5.2], 0.4 * np.sin(2 * np.pi * 180 * t) * f)
    return {"kick": kick, "snare": snare, "hats": hats, "percussion": tom}


class Drums(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.truth = kit()
        cls.whole = sum(cls.truth.values())
        cls.hits = {"kick": list(np.arange(0.1, 7.6, 0.5)), "snare": list(np.arange(0.6, 7.6, 1)), "hats": list(np.arange(0.35, 7.6, 0.5))}
        cls.made = apart.split_drums(cls.whole, cls.hits)

    def test_the_rows_add_up_to_the_drums(self):
        self.assertLess(np.abs(sum(self.made.values()) - self.whole).max(), 1e-5)

    def test_each_drum_goes_to_its_row_and_the_tom_to_the_rest(self):
        found = shares(self.made, self.truth)
        for name in ("kick", "snare", "hats", "percussion"):
            self.assertGreater(found[name]["right"], 0.9, f"{name}: {found[name]}")

    def test_a_drum_with_no_hits_gets_no_sound(self):
        made = apart.split_drums(self.whole, self.hits | {"snare": []})
        self.assertEqual(np.abs(made["snare"]).max(), 0)

    def test_hats_are_found_between_the_beats_and_not_on_the_click_of_a_snare(self):
        found = apart.ticks(self.whole, self.hits["kick"], self.hits["snare"])
        self.assertEqual(len(found), 15)
        self.assertLess(max(abs(a - b) for a, b in zip(found, self.hits["hats"])), 0.01)


class Start(unittest.TestCase):
    def test_a_low_drum_higher_than_the_kick_is_not_a_kick(self):
        t, f = fade(0.25, 0.05)
        kicks, others = np.arange(0.1, 11.6, 0.5), np.arange(0.35, 11.6, 1)
        beat = at(kicks, 0.7 * np.sin(2 * np.pi * 50 * t) * f, 12)
        both = apart.find_hits(beat + at(others, 0.6 * np.sin(2 * np.pi * 110 * t) * f, 12))
        self.assertEqual([len(both["kick"]), len(both["low"])], [len(kicks), len(others)])
        self.assertLess(max(abs(a - b) for a, b in zip(both["low"], others)), 0.02)
        self.assertEqual(apart.find_hits(beat)["low"], [])

    def test_a_kick_on_the_first_sample_is_not_before_the_song(self):
        drums = kit()["kick"][int(0.1 * RATE):]
        self.assertEqual(min(apart.find_hits(drums)["kick"]), 0)


class Notes(unittest.TestCase):
    def test_the_notes_of_a_bass_with_one_that_repeats(self):
        want = [(0.5, 36), (1.0, 36), (1.5, 43), (2.0, 41), (3.0, 34)]
        x = np.zeros(4 * RATE)
        for t, note in want:
            s, _ = fade(0.42, 1)
            x[int(t * RATE): int(t * RATE) + len(s)] = 0.4 * sum(np.sin(2 * np.pi * 440 * 2 ** ((note - 69) / 12) * k * s) / k for k in (1, 2, 3)) * np.minimum(1, np.minimum(s, s[::-1]) / 0.01)
        found = apart.bass_notes(x)
        self.assertEqual([n["note"] for n in found], [n for _, n in want])
        self.assertLess(max(abs(n["t"] - t) for n, (t, _) in zip(found, want)), 0.03)

    def test_silence_gives_nothing(self):
        self.assertEqual(apart.bass_notes(np.zeros(RATE * 2)), [])


class Voice(unittest.TestCase):
    def test_the_parts_come_back_from_their_files_also_when_one_goes_over_1(self):
        import json, tempfile
        import soundfile as sf
        x = 1.4 * np.sin(np.arange(RATE) / 20)
        with tempfile.TemporaryDirectory() as folder:
            apart.keep(Path(folder), {"bass": np.stack([x, x / 2]).astype("float32")}, "abc")
            scale = json.loads((Path(folder) / "separated.json").read_text())["scale"]
            back = sf.read(Path(folder) / "bass.flac", always_2d=True)[0].T * scale
        self.assertLess(np.abs(back - np.stack([x, x / 2])).max(), 1e-5)

    def test_a_list_of_parts_that_are_gone_is_not_a_separated_song(self):
        import tempfile
        with tempfile.TemporaryDirectory() as name:
            folder, saved = Path(name), {"sha256": "x", "parts": ["drums", "bass"]}
            for part in saved["parts"]:
                self.assertFalse(apart.whole(folder, saved, "x"))
                (folder / f"{part}.flac").touch()
            self.assertTrue(apart.whole(folder, saved, "x"))
            self.assertFalse(apart.whole(folder, saved, "another song"))
            self.assertFalse(apart.whole(folder, {}, "x"))

    def test_a_part_at_another_rate_stays_in_its_place(self):
        x = np.zeros((2, RATE), "float32")
        x[:, RATE // 2] = 1
        y = apart.fitted(x, 48000, 48100)
        self.assertEqual(y.shape, (2, 48100))
        self.assertEqual(int(np.abs(y[0]).argmax()), 24000)

    def test_the_worst_seconds_are_those_where_somebody_sings(self):
        errors, sings = np.array([9, 1, 5, 6, 2, 0.5]), np.array([False, True, True, True, True, True])
        self.assertEqual(apart.worst(errors, sings, 2), [[2, 4]])
        self.assertEqual(apart.worst(errors, sings & False, 2), [])


class Tune(unittest.TestCase):
    def test_the_tune_leaves_the_chords_and_its_notes_are_written(self):
        tone = lambda note, seconds: sum(np.sin(2 * np.pi * 440 * 2 ** ((note - 69) / 12) * k * np.arange(int(seconds * RATE)) / RATE) / k for k in range(1, 9))
        want = [72, 76, 79, 77, 74, 71, 72, 79]
        tune = np.concatenate([0.3 * tone(n, 0.5) for n in want]).astype("float32")
        back = sum(0.05 * tone(n, 4) for n in (55, 60, 64)).astype("float32")
        found, _, rest, notes, _ = apart.split_tune(tune + back)
        self.assertLess(np.abs(found + rest - tune - back).max(), 1e-5)
        long = [n["note"] % 12 for n in notes if n["d"] > 0.2]
        self.assertEqual(long, [n % 12 for n in want])
        alike = lambda a, b: float(a @ b / np.sqrt((a @ a) * (b @ b)))
        self.assertGreater(alike(found, tune), 0.97)
        self.assertGreater(alike(rest, back), 0.6)


class Rest(unittest.TestCase):
    tone = staticmethod(lambda note, seconds: sum(np.sin(2 * np.pi * 440 * 2 ** ((note - 69) / 12) * k * np.arange(int(seconds * RATE)) / RATE) / k for k in range(1, 9)))

    def quick(self, times):
        fade = np.exp(-np.arange(int(0.25 * RATE)) / RATE / 0.12)
        return np.concatenate([self.tone(n, 0.25) * fade for n in [74, 79, 82, 79] * times])

    def test_a_soft_passage_gets_the_notes_that_it_gets_when_it_is_loud(self):
        x = np.concatenate([self.quick(8) * 0.02, self.quick(8) * 0.2]).astype("float32")
        notes = [n["note"] for n in apart.split_tune(x)[3]]
        self.assertGreater(sum(n in (74, 79, 82) for n in notes[:30]), 27)
        self.assertGreater(len([n for n in apart.split_tune(x)[3] if n["t"] < 8]), 27)

    def test_a_note_that_is_played_again_and_again_is_not_one_long_note(self):
        x = self.tone(68, 8) * (0.2 + 0.15 * np.sin(2 * np.pi * np.arange(8 * RATE) / RATE))
        notes = apart.split_tune(x.astype("float32"))[3]
        self.assertEqual({n["note"] for n in notes}, {68})
        self.assertGreaterEqual(len(notes), 7)

    def test_the_tail_of_a_chord_is_no_tune(self):
        t = np.arange(6 * RATE) / RATE
        noise = np.random.default_rng(1).normal(size=len(t)) * 0.3
        x = np.concatenate([self.quick(4) * 0.3, (sum(self.tone(n, 6) for n in (56, 59, 63)) * 0.05 + noise * 0.3) * np.exp(-t / 0.8)]).astype("float32")
        self.assertEqual([n for n in apart.split_tune(x)[3] if n["t"] > 6], [])

    def test_the_rows_of_the_rest_add_up_to_it_and_the_noise_goes_to_the_background(self):
        chord = sum(self.tone(n, 8) for n in (57, 60, 64)) * 0.05
        noise = np.random.default_rng(1).normal(size=len(chord)) * 0.02
        x = (chord + noise).astype("float32")
        tune, _, rest, line, _ = apart.split_tune(x)
        chords, air, shine = apart.split_back(rest, apart.chord_notes(x, line), line)
        self.assertLess(np.abs(tune + chords + air + shine - x).max(), 1e-4)
        share = lambda row, part: float(row @ part / (part @ part))
        self.assertGreater(share(tune + chords + shine, chord), 0.9)
        self.assertGreater(share(air, noise), 0.6)


class TwoTunes(unittest.TestCase):
    tone = staticmethod(Rest.tone)

    def played(self, notes, seconds):
        fade = np.minimum(1, np.arange(int(seconds * RATE))[::-1] / RATE / 0.05)
        return np.concatenate([self.tone(n, seconds) * fade for n in notes])

    def test_two_tunes_at_once_get_a_row_each_and_do_not_change_places(self):
        high, low = [83, 82, 80, 78] * 6, [54, 56, 58, 56] * 6
        swell = 0.6 + 0.4 * np.sin(2 * np.pi * np.arange(int(12 * RATE)) / RATE / 0.5)  # now one is louder, now the other
        x = (0.1 * self.played(high, 0.5) * swell + 0.1 * self.played(low, 0.5) * (1.2 - swell)).astype("float32")
        tune, second, rest, notes, others = apart.split_tune(x)
        self.assertLess(np.abs(tune + second + rest - x).max(), 1e-5)
        self.assertGreater(len(others), 10)
        middle = lambda found: [n["note"] for n in found if 2 < n["t"] < 10]
        self.assertGreater(np.mean([n >= 78 for n in middle(notes)]), 0.9)
        self.assertGreater(np.mean([n <= 58 for n in middle(others)]), 0.9)

    def test_only_a_note_that_is_heard_over_the_rest_leads(self):
        line, seen = np.repeat([54, 71, 68, 66], 40), np.zeros((apart.NOTE_COUNT, 160))
        seen[line - apart.LOWEST, np.arange(160)] = 1
        seen[57 - apart.LOWEST, :40] = 0.6  # the low root leads over the others, and is far under the tune
        seen[61 - apart.LOWEST, 120:] = 0.9  # and here another note is nearly as clear
        self.assertEqual([bool(v) for v in apart.leads(seen, line)[[20, 60, 100, 140]]], [False, True, True, False])

    def test_one_tune_has_no_second(self):
        self.assertEqual(apart.split_tune((0.1 * self.played([72, 76, 79, 77, 74, 71] * 4, 0.5)).astype("float32"))[4], [])


class HeldAndQuick(unittest.TestCase):
    def sound(self, long, quick):
        t = np.arange(int(2 * RATE)) / RATE
        fade = np.exp(-np.arange(int(0.25 * RATE)) / RATE / 0.1)
        horns = np.concatenate([sum(Rest.tone(n, 2) for n in notes) * np.minimum(1, np.minimum(t / 0.2, (2 - t) / 0.2)) for notes in long])
        return (0.1 * horns + 0.09 * np.tile(np.concatenate([Rest.tone(n, 0.25) * fade for n in quick]), 2 * len(long))[: len(horns)]).astype("float32")

    def test_a_long_note_over_an_arpeggio_gets_the_row_of_the_tune_and_the_arpeggio_the_second(self):
        x = self.sound([[57], [60], [53], [57]], [50, 55, 58, 62])
        tune, second, rest, notes, others = apart.split_tune(x)
        self.assertLess(np.abs(tune + second + rest - x).max(), 1e-5)
        self.assertEqual([n["note"] for n in notes if n["d"] > 1], [57, 60, 53, 57])
        self.assertGreater(np.mean([n["note"] in (50, 55, 58, 62) for n in others]), 0.9)
        self.assertGreater(len(others), 15)

    def test_a_chord_under_an_arpeggio_is_no_tune(self):
        x = self.sound([[57, 60, 64], [53, 57, 60]] * 2, [69, 72, 76, 81])
        size = np.abs(apart.stft(x, RATE, nperseg=apart.WIDE, noverlap=apart.WIDE - apart.HOP_WIDE)[2]).astype("float32")
        self.assertFalse(apart.where_held(x, size)[0].any())


class NobodySings(unittest.TestCase):
    def test_what_the_model_leaves_under_everything_else_is_no_voice(self):
        song = np.sin(np.arange(12 * RATE) / 20)
        voice = np.zeros(len(song))
        voice[2 * RATE: 4 * RATE], voice[8 * RATE: 10 * RATE] = 0.3 * song[: 2 * RATE], 0.03 * song[: 2 * RATE]
        found = apart.phrases(voice.astype("float32"), song.astype("float32"))
        self.assertEqual([round(p["t"]) for p in found], [2])

    def test_the_voice_of_the_bars_where_nobody_sings_goes_to_the_rest(self):
        stems = {k: np.ones((2, 12 * RATE), "float32") * v for k, v in {"vocals": 1, "other": 2, "bass": 3}.items()}
        out = apart.no_voice(stems, 0, 120, apart.bars_of("2-3,5"))
        self.assertEqual([round(float(out["vocals"][0, int(s * RATE)]), 3) for s in (1, 3, 5, 7, 9)], [1, 0, 0, 1, 0])
        self.assertLess(np.abs(out["vocals"] + out["other"] - 3).max(), 1e-5)
        self.assertEqual(apart.bars_of("none"), [])
        with self.assertRaises(SystemExit):
            apart.bars_of("two")


class BarLine(unittest.TestCase):
    def song(self):
        """24 bars at 120 with a kick on every beat, louder from bar 9, and one sound in the silence after the end, on the third beat."""
        beat, frames = 50, 24 * 200 + 1000
        kicks = np.arange(24 * 4) * beat + 10
        kick, loud = np.full(frames, 0.01), np.full(frames, 1e-9)
        kick[kicks] = 1
        loud[10: 10 + 8 * 200], loud[10 + 8 * 200: 10 + 24 * 200] = 0.01, 0.04
        loud[10 + 25 * 200 + 100: 10 + 25 * 200 + 300] = 2e-4  # 23 dB under the loud part
        return kick, kick, loud, kicks * taste.HOP / RATE, [], 120

    def test_a_sound_after_the_end_does_not_move_the_bar_line(self):
        line, bar = taste.grid(*self.song())
        self.assertAlmostEqual(bar, 200, delta=0.5)
        self.assertAlmostEqual(line, 10, delta=2)

    def test_a_second_given_by_hand_is_read_or_refused(self):
        self.assertEqual([apart.second_of("68.07"), apart.second_of("none")], [68.07, None])
        with self.assertRaises(SystemExit):
            apart.second_of("bar 3")


class ChordNotes(unittest.TestCase):
    def test_the_attack_of_a_sound_is_no_chord(self):
        note = lambda t, d, n, force: {"t": t, "d": d, "note": n, "force": force}
        chord, fast = [note(1, 0.5, n, 0.3) for n in (57, 60, 64)], [note(2 + i / 4, 0.12, 72, 0.6) for i in range(3)]
        click, speck = [note(1.02, 0.09, n, 0.6) for n in (48, 50, 53, 56)], [note(3, 0.09, 62, 0.28)]
        self.assertEqual(apart.without_dots(chord + click + fast + speck), chord + fast)

    def test_the_notes_of_a_chord_and_of_an_arpeggio_are_written_with_their_lengths(self):
        tone = lambda note, seconds: sum(np.sin(2 * np.pi * 440 * 2 ** ((note - 69) / 12) * k * np.arange(int(seconds * RATE)) / RATE) / k for k in range(1, 9))
        chord = sum(0.1 * tone(n, 4) for n in (57, 60, 64))
        quick = np.concatenate([0.15 * tone(n, 0.25) for n in [81, 84, 88, 84] * 4])
        notes = apart.chord_notes((chord + quick).astype("float32"), [])
        self.assertEqual({n["note"] for n in notes if n["d"] > 3}, {57, 60, 64})
        self.assertEqual([n["note"] for n in notes if n["d"] < 0.4 and n["note"] > 80][:4], [81, 84, 88, 84])
        self.assertEqual([n for n in apart.chord_notes((chord + quick).astype("float32"), [{"t": 0, "d": 4, "note": 57}]) if n["note"] == 57], [])


class Chords(unittest.TestCase):
    def test_the_chords_of_a_clean_part(self):
        tones, bass = np.zeros((800, 12)), np.zeros((800, 12))
        for k, notes in enumerate([(0, 3, 7), (8, 0, 3), (3, 7, 10), (10, 2, 5)]):
            tones[k * 200: (k + 1) * 200, list(notes)] = 1 / 3
            bass[k * 200: (k + 1) * 200, notes[0]] = 1
        self.assertEqual(apart.chords(tones, bass, np.arange(0, 801, 100)), ["Cm", "Cm", "Ab", "Ab", "Eb", "Eb", "Bb", "Bb"])

    def test_a_key_is_not_sure_when_the_chord_of_its_relative_lasts_as_long(self):
        key, long, short = {"key": "E major", "sure": True, "runner_up": "B major"}, {"from": 0, "to": 5}, {"from": 5, "to": 6}
        self.assertEqual(apart.settled(key, [long | {"name": "C#m"}, short | {"name": "E"}]), {"key": "E major", "sure": False, "runner_up": "C# minor"})
        self.assertFalse(apart.settled(key, [long | {"name": "E"}, {"name": "C#m", "from": 5, "to": 9}])["sure"])
        self.assertTrue(apart.settled(key, [long | {"name": "E"}, short | {"name": "C#m"}])["sure"])


if __name__ == "__main__":
    unittest.main()
