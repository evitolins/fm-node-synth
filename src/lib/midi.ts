export type MidiEvent =
  | { type: 'noteon'; channel: number; note: number; velocity: number }
  | { type: 'noteoff'; channel: number; note: number }
  | { type: 'cc'; channel: number; cc: number; value: number }

// Normalizes raw MIDI bytes to typed events with 0..1 velocity/CC values at
// the boundary, so nothing downstream deals with the raw 0-127 byte range.
// Only note on/off and control change are recognized — other message types
// (aftertouch, program change, pitch bend, sysex) are ignored for now.
export function parseMidiMessage(data: Uint8Array | null | undefined): MidiEvent | null {
  if (!data || data.length < 2) return null
  const status = data[0]
  const kind = status & 0xf0
  const channel = status & 0x0f
  const data1 = data[1]
  const data2 = data[2] ?? 0

  switch (kind) {
    case 0x80:
      return { type: 'noteoff', channel, note: data1 }
    case 0x90:
      // A note-on with velocity 0 is a running-status note-off by convention.
      return data2 === 0
        ? { type: 'noteoff', channel, note: data1 }
        : { type: 'noteon', channel, note: data1, velocity: data2 / 127 }
    case 0xb0:
      return { type: 'cc', channel, cc: data1, value: data2 / 127 }
    default:
      return null
  }
}
