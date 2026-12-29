"""The lines that the vowels of the library sing. The audio of the vowels is not in git, so a buzz made here stands in for one."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
try:
    import numpy as np
    from sung import breaths, sing
    from vowel import RATE, Vowel, hz
except ModuleNotFoundError as error:
    raise unittest.SkipTest(f"{error.name} is not in this Python")


def buzz(note, seconds=0.8):
    t = np.arange(int(seconds * RATE)) / RATE
    return sum(np.sin(2 * np.pi * hz(note) * k * t) / k for k in range(1, 9)) * 0.2


def heard(x):
    """The note of a piece, by how long its wave takes to repeat."""
    power = np.fft.irfft(np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 16)) ** 2)
    low, high = int(RATE / 700), int(RATE / 250)
    return 69 + 12 * np.log2(RATE / (low + int(np.argmax(power[low:high]))) / 440)


class Sung(unittest.TestCase):
    def test_notes_that_touch_are_one_breath(self):
        self.assertEqual([len(b) for b in breaths([[0, 1, 60, 1], [1, 2, 62, 1], [2.5, 3, 64, 1]])], [2, 1])

    def test_a_chord_is_a_strand_for_each_note(self):
        found = [[note[2] for note in b] for b in breaths([[0, 1, 60, 1], [0, 1, 64, 1], [1, 2, 62, 1], [1, 2, 65, 1]])]
        self.assertEqual(sorted(found), [[60, 62], [64, 65]])

    def test_it_slides_from_note_to_note_and_ends_in_silence(self):
        voice = Vowel((buzz(64), RATE), 0, 0.8, 64)
        x = sing(voice, [[0, 0.5, 64, 1], [0.5, 1, 69, 1]], 0)
        part = lambda a, b: heard(x[int(a * RATE): int(b * RATE)])
        self.assertAlmostEqual(part(0.2, 0.4), 64, delta=0.3)
        self.assertAlmostEqual(part(0.6, 0.8), 69, delta=0.3)
        self.assertLess(abs(x[0]) + abs(x[-1]), 1e-3)


if __name__ == "__main__":
    unittest.main()
