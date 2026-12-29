"""Run: . .engines/env.sh; .engines/demucs/venv/bin/python -m unittest tests/test_remake.py
No song here: small signals whose answer is known."""
import json, sys, tempfile, unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import remake, vowel

RATE, BAR = remake.RATE, 2.0
STEP = BAR / 16


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def tone(notes, seconds, level=0.2, over=(1, 0.5, 0.25)):
    """[(start, end, note, note at the end)] in seconds. A slide is a straight line."""
    x = np.zeros(int(seconds * RATE))
    for a, b, first, last in notes:
        t = np.arange(int((b - a) * RATE)) / RATE
        turn = 2 * np.pi * np.cumsum(hz(first + (last - first) * t / (b - a))) / RATE
        edge = np.minimum(1, np.minimum(t, t[::-1]) / 0.008)
        x[int(a * RATE): int(a * RATE) + len(t)] += level * edge * sum(f * np.sin(k * turn) for k, f in enumerate(over, 1))
    return np.stack([x, x], 1).astype("float32")


def clicks(steps, bars, low=True):
    """A drum on the given sixteenths of every bar."""
    x, t = np.zeros(int(bars * BAR * RATE)), np.arange(int(0.07 * RATE)) / RATE
    hit = 0.5 * np.sin(2 * np.pi * 60 * t) * np.exp(-t / 0.02) if low else 0.5 * np.random.default_rng(1).standard_normal(len(t)) * np.exp(-t / 0.01)
    for b in range(bars):
        for s in steps:
            i = int((b * BAR + s * STEP) * RATE) + 40
            x[i: i + len(hit)] += hit[: len(x) - i]
    return np.stack([x, x], 1).astype("float32")


def song(rest=None, drums=None, bass=None, voice=None, bars=6):
    empty = np.zeros((int(bars * BAR * RATE), 2), "float32")
    groups = {"drums": drums, "bass": bass, "rest": rest, "voice": voice}
    groups = {k: empty if v is None else v for k, v in groups.items()}
    return remake.Song(groups, {"tune": groups["rest"]}, sum(groups.values()), 0.0, BAR, bars)


LINE = [(b * BAR + 0.25, b * BAR + 1.75, 69, 69) for b in range(6)]


class Bars(unittest.TestCase):
    def test_bars_are_written_and_read_from_one(self):
        self.assertEqual(remake.spans([3, 1, 2, 7]), "1-3, 7")
        self.assertEqual(remake.bars_of("10-11,36"), [10, 11, 36])

    def test_the_name_of_a_place_counts_steps_from_one(self):
        self.assertEqual(remake.place(remake.FINE * 9 + 2), "10.2")


class Checks(unittest.TestCase):
    """The faults that the owner found by ear on 2026-12-28, one by one, each in a signal where nothing else is wrong."""
    def test_the_same_song_has_no_faults(self):
        a = song(rest=tone(LINE, 12), drums=clicks((0, 4, 8, 12), 6))
        made = remake.compare(a, a, {"sections": [{"name": "full", "from": 0, "to": 12}], "first": 0, "bar": BAR})
        self.assertEqual({k: len(v) for k, v in made["faults"].items()}, dict.fromkeys(remake.CHECKS, 0))
        self.assertTrue(all(v == 1 for v in made["alike"]["covered"]))

    def test_a_slide_that_ours_does_not_have(self):
        a = song(rest=tone(LINE + [(6.2, 7.6, 84, 91)], 12))
        found, _ = remake.sounds(a, song(rest=tone(LINE, 12)), 0)
        self.assertEqual(found[0]["kind"], "missing")
        self.assertIn(4, found[0]["bars"])
        self.assertIn("slides to", found[0]["text"])

    def test_a_note_once_too_often_is_one_fault_with_all_its_bars(self):
        extra = [(b * BAR + 1.0, b * BAR + 1.6, 80, 80) for b in (1, 3)]
        found, _ = remake.sounds(song(rest=tone(LINE, 12)), song(rest=tone(LINE + extra, 12)), 0)
        self.assertEqual((found[0]["kind"], sorted(found[0]["bars"])), ("extra", [2, 4]))
        self.assertIn("2, 4", found[0]["text"])

    def test_a_tail_that_was_cut(self):
        a, b = tone([(0, 8, 69, 69)], 12), tone([(0, 6, 69, 69)], 12)
        found = remake.holes(song(rest=a), song(rest=b), 0)
        self.assertEqual((found[0]["bars"], "ours is silent" in found[0]["text"]), ([4], True))

    def test_the_bass_comes_in_before_the_others(self):
        bass = tone([(4, 12, 40, 40)], 12)
        late, together = tone([(4 + STEP, 12, 69, 69)], 12), tone([(4, 12, 69, 69)], 12)
        found = remake.entries(song(rest=late, bass=bass), song(rest=together, bass=bass))
        self.assertEqual([f["bars"] for f in found], [[3]])
        self.assertIn("rest comes in on step 2, ours on step 1", found[0]["text"])

    def test_an_engine_and_not_a_kick_on_each_beat(self):
        found = remake.beats(song(drums=clicks(range(0, 16, 2), 6)), song(drums=clicks((0, 4, 8, 12), 6)))
        self.assertEqual(found[0]["text"], "low drums, bars 1-6: the song x.x.x.x.x.x.x.x., ours x...x...x...x...")

    def test_a_line_too_loud(self):
        found = remake.levels(song(rest=tone(LINE, 12)), song(rest=tone(LINE, 12, 0.4)), 0)
        self.assertIn("6 dB louder", found[0]["text"])

    def test_a_row_with_nothing_is_said_once(self):
        found = remake.levels(song(rest=tone(LINE, 12)), song(), 0)
        self.assertEqual([f["text"] for f in found], ["tune, bars 1-6: ours is silent"])


    def test_an_empty_row_is_told_with_the_row_where_the_sound_may_be(self):
        x = tone([(a, b, 69, 69) for a, b, *_ in LINE], 12)
        a, b = song(rest=x), song(rest=x)
        empty = np.zeros_like(x)
        a.rows, b.rows = {"tune": x, "back": empty + 1e-6}, {"tune": empty, "back": x}
        told = remake.to_tell(remake.levels(a, b, 0))
        self.assertEqual(len(told), 1)
        self.assertIn("tune, bars 1-6; only ours sounds in back (1-6)", told[0])


class Before(unittest.TestCase):
    def test_the_same_recording_is_found_cut_moved_and_softer(self):
        phrase = tone([(0.1, 0.9, 71, 67), (0.9, 1.9, 63, 66)], 2, over=(1, 0.8, 0.6, 0.4))
        x = np.zeros((int(12 * RATE), 2), "float32")
        half = int(8 * STEP * RATE)
        x[: len(phrase)] += phrase
        x[int(4 * RATE): int(4 * RATE) + half] += phrase[:half] * 0.5
        i = int((8 + 4 * STEP) * RATE)
        x[i: i + half] += phrase[:half]
        x += tone([(6, 7.8, 71, 71)], 12)  # one of its notes held by another sound is not the recording
        found = remake.returns(remake.comes_back(x, 0, BAR, 6, 1))
        whole = {r["bar"]: r for r in found if r["long"] >= 5}
        self.assertEqual(sorted(whole), [1, 3, 5])
        self.assertAlmostEqual(whole[3]["db"], -6, delta=0.5)
        self.assertEqual(whole[5]["step"] - whole[5]["piece"], 4)

    def test_where_a_sound_plays_alone(self):
        a = song(rest=tone(LINE, 12), drums=np.concatenate([np.zeros((int(2 * BAR * RATE), 2), "float32"), clicks(range(16), 4, low=False)]))
        self.assertEqual(remake.alone(a)["rest"], [1, 2])

    def test_a_slide_is_seen_and_a_scale_is_not(self):
        image = lambda notes: remake.picture(tone(notes, 4), 0, BAR, 2)
        self.assertEqual(len(remake.slides(image([(0.5, 1.2, 60, 67)]))), 1)
        self.assertEqual(remake.slides(image([(0.5 + k * 0.25, 0.75 + k * 0.25, 60 + 4 * k, 60 + 4 * k) for k in range(5)])), [])


class Under(unittest.TestCase):
    """A line of short notes with a rhythm of its own, over a held chord."""
    RHYTHM = (0, 3, 4, 7, 9, 10, 13)

    def line(self, bars, levels, rhythm=RHYTHM):
        x = np.zeros((int(bars * BAR * RATE), 2), "float32")
        for b, level in levels.items():
            x += tone([((b - 1) * BAR + s * STEP, (b - 1) * BAR + (s + 0.6) * STEP, 72, 72) for s in rhythm], bars * BAR, level, (1, 0.8, 0.6, 0.5, 0.5, 0.4, 0.4))
        return x

    def look(self, x):
        rng = np.random.default_rng(2)
        chord = tone([(0, 24, n, n) for n in (57, 60, 64)], 24, 0.02) + 0.002 * rng.standard_normal((len(x), 2)).astype("float32")
        return remake.under(x + chord, 0.0, BAR, 12, [9, 10, 11, 12])

    def test_a_line_18_db_softer_is_found_before_it_comes_in(self):
        clear = {b: 0.1 for b in range(9, 13)}
        found = remake.sure(self.look(self.line(12, {**{b: 0.0126 for b in range(5, 9)}, **clear})))
        self.assertEqual([f["bar"] for f in found], [5, 6, 7, 8])
        for f in found:
            self.assertAlmostEqual(f["db"], -18, delta=2)

    def test_nothing_is_found_where_there_is_no_line_or_another_rhythm(self):
        clear = self.line(12, {b: 0.1 for b in range(9, 13)})
        self.assertEqual(remake.sure(self.look(clear)), [])
        self.assertEqual(remake.sure(self.look(clear + self.line(12, {b: 0.05 for b in range(1, 9)}, (0, 4, 8, 12)))), [])


class Put(unittest.TestCase):
    def test_the_mix_changes_only_where_the_part_changed(self):
        held, old = tone([(0, 8, 45, 45)], 8, 0.2), tone([(0, 8, 69, 69)], 8, 0.1)
        new = old.copy()
        i, j = 4 * RATE, 6 * RATE
        new[i:j] = tone([(0, 2, 76, 76)], 2, 0.1)
        mix = 0.7 * (held + old)  # what a compressor left
        out = remake.again_mixed(mix, held + old, held + new)
        far = np.r_[0: i - RATE // 5, j + RATE // 5: len(mix)]
        self.assertTrue(np.array_equal(out[far], mix[far]))
        self.assertLess(np.abs(out[i + RATE // 5: j - RATE // 5] - 0.7 * (held + new)[i + RATE // 5: j - RATE // 5]).max(), 0.02)

    def test_a_peak_does_not_pass_the_top(self):
        held, loud = tone([(0, 4, 45, 45)], 4, 0.3), tone([(1, 2, 69, 69)], 4, 0.9)
        self.assertLessEqual(float(np.abs(remake.again_mixed(held, held, held + loud)).max()), 0.96)


class Kept(unittest.TestCase):
    def test_what_is_approved_did_not_move(self):
        a = tone(LINE, 12)
        b = a.copy()
        b[int(4 * RATE): int(6 * RATE)] *= 0.5
        words = [r["verdict"] for r in remake.kept(a, b, BAR, range(1, 7))]
        self.assertEqual(words, ["same", "same", "CHANGED", "same", "same", "same"])

    def test_other_samples_at_the_same_level_are_told_apart_from_a_change(self):
        one, two = (np.random.default_rng(seed).standard_normal((int(4 * RATE), 1)).astype("float32") * 0.1 for seed in (1, 2))
        self.assertEqual({r["verdict"] for r in remake.kept(one, two, BAR, [1, 2])}, {"same level, other samples"})


class Voices(unittest.TestCase):
    def test_a_second_voice_at_the_sides_gets_its_bars(self):
        middle = tone([(b * BAR + 0.1, b * BAR + 1.9, 64, 64) for b in range(6)], 12)
        side = tone([(b * BAR + 0.1, b * BAR + 1.9, 69, 69) for b in (2, 3)], 12)
        side[:, 1] *= -1
        main, second, bars = remake.two_voices(middle + side, 0, BAR)
        self.assertEqual(bars, [(3, 4)])
        self.assertLess(np.abs(main + second - middle - side).max(), 1e-4)
        self.assertEqual({n["note"] for n in remake.sung(second[:, 0], [(4, 8)])}, {69})


def take(note=60, seconds=1.0):
    """A vowel with a known colour: harmonics that fall, with one mouth resonance."""
    t = np.arange(int(seconds * RATE)) / RATE
    return sum(np.exp(-((hz(note) * k - 900) / 700) ** 2) * np.sin(2 * np.pi * hz(note) * k * t) for k in range(1, 20)).astype("float32") * 0.2, RATE


class Sings(unittest.TestCase):
    def test_it_follows_the_curve(self):
        pitch = vowel.curve([[0, 67], [4, 67], [8, 62], [12, 62]], 0.1)
        found, _ = remake.tune(vowel.Vowel(take(), 0, 1, 60).sing(pitch).astype("float32"))
        want = pitch[np.arange(len(found)) * 441]
        self.assertLess(np.nanmax(np.abs(found - want)[8:-8]), 0.5)
        self.assertLess(np.isnan(found[8:-8]).mean(), 0.05)

    def test_a_note_can_be_longer_than_the_take_and_is_always_the_same(self):
        make = lambda: vowel.Vowel(take(), 0, 1, 60).sing(np.full(3 * RATE, 64.0))
        x = make()
        self.assertTrue(np.array_equal(x, make()))
        level = np.sqrt((x[: 3 * RATE // 4410 * 4410].reshape(-1, 4410) ** 2).mean(1))[1:-1]
        self.assertLess(20 * np.log10(level.max() / level.min()), 2)

    def test_noise_is_not_a_vowel(self):
        with self.assertRaises(ValueError):
            vowel.Vowel((np.random.default_rng(2).standard_normal(RATE).astype("float32"), RATE), 0, 1, 60)

    def test_it_learns_how_strong_each_harmonic_is(self):
        flat = tone([(0, 2, 60, 60)], 2, over=[1] * 12)
        goal = tone([(0, 2, 60, 60)], 2, over=[1, 0.5, 1.5, 0.3, 0.6, 0.3, 0.5, 0.4, 0.3, 0.3, 0.3, 0.3])
        filters = vowel.learn(lambda f: vowel.speak(flat, f), goal, [(0, 2, 60, 0.5, 1.5)])
        far = lambda x: vowel.mouth(goal, 60, 0.5, 1.5)[:8, 1] - vowel.mouth(x, 60, 0.5, 1.5)[:8, 1]
        spread = lambda v: np.abs(v - np.median(v)).max()
        self.assertGreater(spread(far(flat)), 6)
        self.assertLess(spread(far(vowel.speak(flat, filters))), 1.5)


if __name__ == "__main__":
    unittest.main()
