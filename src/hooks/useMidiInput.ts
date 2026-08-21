import { useCallback, useEffect, useRef, useState } from 'react'
import { parseMidiMessage } from '../lib/midi'

export type MidiConnectionStatus = 'idle' | 'unsupported' | 'denied' | 'connected'

interface UseMidiInputOptions {
  onUpdateParam: (id: string, key: string, val: number) => void
  onNoteOn?: (channel: number, note: number, velocity: number) => void
  onNoteOff?: (channel: number, note: number) => void
  onCC?: (channel: number, cc: number, value: number) => void
}

// Web MIDI has no "query current value" API, only change notifications — a
// freshly-connected controller's knobs read as whatever `midi-cc` node's
// `min` param until first touched. `ccValues` here is the UI-facing store
// (React state, fine to re-render on every CC message since a human turning
// a knob doesn't exceed React's render budget); the audio-rate store used by
// the synth worklet lives separately inside the worklet itself.
export function useMidiInput({ onUpdateParam, onNoteOn, onNoteOff, onCC }: UseMidiInputOptions) {
  const [status, setStatus] = useState<MidiConnectionStatus>(
    typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator ? 'idle' : 'unsupported'
  )
  const [deviceNames, setDeviceNames] = useState<string[]>([])
  const [lastActivity, setLastActivity] = useState<number | null>(null)
  const [ccValues, setCcValues] = useState<Map<string, number>>(new Map())
  const [learningNodeId, setLearningNodeId] = useState<string | null>(null)

  // Mirrors state/props that the MIDIInput's onmidimessage callback needs —
  // that callback is registered once per device and outlives individual
  // renders, so it must read current values through refs, not closures.
  const learningNodeIdRef = useRef<string | null>(null)
  learningNodeIdRef.current = learningNodeId
  const callbacksRef = useRef({ onUpdateParam, onNoteOn, onNoteOff, onCC })
  callbacksRef.current = { onUpdateParam, onNoteOn, onNoteOff, onCC }

  const accessRef = useRef<MIDIAccess | null>(null)
  const outputsRef = useRef<MIDIOutput[]>([])

  const startLearning = useCallback((nodeId: string) => {
    setLearningNodeId((prev) => (prev === nodeId ? null : nodeId))
  }, [])

  const attachHandlers = useCallback((access: MIDIAccess) => {
    const names: string[] = []
    for (const input of access.inputs.values()) {
      names.push(input.name ?? 'MIDI device')
      input.onmidimessage = (e) => {
        const parsed = parseMidiMessage(e.data)
        if (!parsed) return
        setLastActivity(Date.now())
        const cb = callbacksRef.current

        if (parsed.type === 'cc') {
          const learningId = learningNodeIdRef.current
          if (learningId) {
            cb.onUpdateParam(learningId, 'channel', parsed.channel)
            cb.onUpdateParam(learningId, 'cc', parsed.cc)
            setLearningNodeId(null)
            return
          }
          const key = `${parsed.channel}:${parsed.cc}`
          setCcValues((prev) => {
            const next = new Map(prev)
            next.set(key, parsed.value)
            return next
          })
          cb.onCC?.(parsed.channel, parsed.cc, parsed.value)
        } else if (parsed.type === 'noteon') {
          cb.onNoteOn?.(parsed.channel, parsed.note, parsed.velocity)
        } else {
          cb.onNoteOff?.(parsed.channel, parsed.note)
        }
      }
    }
    setDeviceNames(names)
    outputsRef.current = [...access.outputs.values()]
  }, [])

  // Best-effort push back to hardware — whether it's visible depends on the
  // device (motorized faders move, LED-ring controllers update the ring,
  // plain knobs just ignore it). A try/catch here isn't swallowing a real
  // error, it's tolerating a device that disappeared between enumeration
  // and send; `console.warn` keeps that debuggable instead of silent.
  const sendCC = useCallback((channel: number, cc: number, value: number) => {
    const bytes = [0xb0 | (channel & 0x0f), cc & 0x7f, Math.round(Math.max(0, Math.min(1, value)) * 127) & 0x7f]
    for (const output of outputsRef.current) {
      try {
        output.send(bytes)
      } catch (err) {
        console.warn('MIDI output send failed', err)
      }
    }
  }, [])

  // Gated behind an explicit call (from a click handler) rather than firing
  // on mount, both to avoid an unsolicited permission prompt on load and
  // because it pairs with the same user-gesture expectation AudioContext
  // already has elsewhere in this app.
  const connect = useCallback(async () => {
    if (!navigator.requestMIDIAccess) {
      setStatus('unsupported')
      return
    }
    try {
      const access = await navigator.requestMIDIAccess()
      accessRef.current = access
      attachHandlers(access)
      access.onstatechange = () => attachHandlers(access)
      setStatus('connected')
    } catch {
      setStatus('denied')
    }
  }, [attachHandlers])

  useEffect(() => {
    return () => {
      const access = accessRef.current
      if (!access) return
      access.onstatechange = null
      for (const input of access.inputs.values()) input.onmidimessage = null
    }
  }, [])

  return { status, deviceNames, lastActivity, ccValues, learningNodeId, startLearning, connect, sendCC }
}
