/** Stereo Float32 channels as a 24-bit PCM WAV file. */
export function wav24({ left, right, sampleRate }) {
  const bytes = left.length * 6;
  const out = Buffer.alloc(44 + bytes);
  out.write("RIFF", 0);
  out.writeUInt32LE(36 + bytes, 4);
  out.write("WAVEfmt ", 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(2, 22);
  out.writeUInt32LE(sampleRate, 24);
  out.writeUInt32LE(sampleRate * 6, 28);
  out.writeUInt16LE(6, 32);
  out.writeUInt16LE(24, 34);
  out.write("data", 36);
  out.writeUInt32LE(bytes, 40);
  const pcm = (v) => Math.max(-8388608, Math.min(8388607, Math.round(v * 8388608)));
  for (let i = 0; i < left.length; i++) {
    out.writeIntLE(pcm(left[i]), 44 + i * 6, 3);
    out.writeIntLE(pcm(right[i]), 47 + i * 6, 3);
  }
  return out;
}
