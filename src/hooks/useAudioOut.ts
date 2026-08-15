import { useCallback, useEffect, useRef } from 'react'
import type { NodeDef, EdgeDef } from '../types'
import { createWorkletVoice, resolveStaticGain, type WorkletVoice } from '../lib/audioWorkletEngine'

export function useAudioOut(nodes: NodeDef[], edges: EdgeDef[], playingIds: Set<string>) {
  const voicesRef = useRef<Map<string, WorkletVoice>>(new Map())
  // Mirrors `playingIds` synchronously (a ref, not state) so the async voice
  // creation below can check "is this id still wanted?" once it resolves,
  // instead of trusting a possibly-stale closure over `playingIds`.
  const playingIdsRef = useRef(playingIds)
  playingIdsRef.current = playingIds

  useEffect(() => {
    const voices = voicesRef.current
    for (const id of playingIds) {
      if (voices.has(id)) continue
      const node = nodes.find((n) => n.id === id)
      if (!node) continue
      createWorkletVoice('signal-out-processor', { nodes, edges, nodeId: id }).then((voice) => {
        if (!playingIdsRef.current.has(id)) {
          voice.stop()
          return
        }
        voice.gainNode.gain.value = resolveStaticGain(node, edges)
        voice.port.postMessage({ type: 'graph', nodes, edges, nodeId: id })
        voices.set(id, voice)
      })
    }
    for (const [id, voice] of voices) {
      if (playingIds.has(id)) continue
      voice.stop()
      voices.delete(id)
    }
  }, [playingIds, nodes, edges])

  // Pushes graph updates to already-playing voices — no debounce. The
  // worklet reads its own local copy of nodes/edges via the message port,
  // decoupled from React's render cadence, so there's no "wait for a quiet
  // period" seam like the old buffer-rebuild approach had.
  useEffect(() => {
    for (const [id, voice] of voicesRef.current) {
      voice.port.postMessage({ type: 'graph', nodes, edges, nodeId: id })
    }
  }, [nodes, edges])

  useEffect(() => {
    for (const [id, voice] of voicesRef.current) {
      const node = nodes.find((n) => n.id === id)
      if (!node) continue
      voice.gainNode.gain.value = resolveStaticGain(node, edges)
    }
  }, [nodes, edges])

  useEffect(() => {
    return () => {
      for (const voice of voicesRef.current.values()) voice.stop()
      voicesRef.current.clear()
    }
  }, [])

  // Broadcasts a live MIDI CC value to every currently-playing Audio Out
  // voice, so a 'midi-cc' node wired into a param (e.g. a Sine's frequency)
  // actually modulates sound, not just the chart preview / live readout.
  const cc = useCallback((channel: number, ccNum: number, value: number) => {
    for (const voice of voicesRef.current.values()) {
      voice.port.postMessage({ type: 'cc', channel, cc: ccNum, value })
    }
  }, [])

  return { cc }
}
