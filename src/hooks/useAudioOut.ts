import { useEffect, useMemo, useRef } from 'react'
import type { NodeDef, EdgeDef } from '../types'
import { evaluateNode } from './useEvaluator'

// 'gain' only affects the GainNode, not the sampled waveform, so it's excluded
// here to keep gain-only edits from triggering a full (audible) buffer rebuild.
function waveformKey(nodes: NodeDef[], edges: EdgeDef[]): string {
  const shape = nodes.map((n) => {
    const { gain: _gain, ...rest } = n.params
    return { id: n.id, type: n.type, params: rest }
  })
  return JSON.stringify(shape) + '|' + JSON.stringify(edges)
}

interface AudioVoice {
  ctx: AudioContext
  source: AudioBufferSourceNode
  gainNode: GainNode
}

function findEdgeSource(node: NodeDef, nodes: NodeDef[], edges: EdgeDef[], key: string): NodeDef | undefined {
  const edge = edges.find((e) => e.to === node.id && e.toInput === key)
  return edge ? nodes.find((n) => n.id === edge.from) : undefined
}

// When 'gain' is wired, it's baked per-sample into the buffer (true
// modulation, reusing the same t as the waveform) instead of GainNode.gain,
// since a signal can't be expressed as a single AudioParam value.
function buildBuffer(ctx: AudioContext, node: NodeDef, nodes: NodeDef[], edges: EdgeDef[]): AudioBuffer {
  const n = ctx.sampleRate
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  const gainSource = findEdgeSource(node, nodes, edges, 'gain')
  for (let i = 0; i < n; i++) {
    const t = i / n
    const value = evaluateNode(node, nodes, edges, t)
    const gain = gainSource ? evaluateNode(gainSource, nodes, edges, t) : 1
    data[i] = Math.max(-1, Math.min(1, value * gain))
  }
  return buffer
}

function resolveStaticGain(node: NodeDef, edges: EdgeDef[]): number {
  const wired = edges.some((e) => e.to === node.id && e.toInput === 'gain')
  return wired ? 1 : node.params.gain ?? 0.3
}

function startVoice(node: NodeDef, nodes: NodeDef[], edges: EdgeDef[]): AudioVoice {
  const ctx = new AudioContext()
  const gainNode = ctx.createGain()
  gainNode.gain.value = resolveStaticGain(node, edges)
  gainNode.connect(ctx.destination)

  const source = ctx.createBufferSource()
  source.buffer = buildBuffer(ctx, node, nodes, edges)
  source.loop = true
  source.connect(gainNode)
  source.start()

  return { ctx, source, gainNode }
}

function rebuildVoice(voice: AudioVoice, node: NodeDef, nodes: NodeDef[], edges: EdgeDef[]): AudioVoice {
  voice.source.stop()
  voice.source.disconnect()

  const source = voice.ctx.createBufferSource()
  source.buffer = buildBuffer(voice.ctx, node, nodes, edges)
  source.loop = true
  source.connect(voice.gainNode)
  source.start()

  return { ...voice, source }
}

function stopVoice(voice: AudioVoice) {
  voice.source.stop()
  voice.source.disconnect()
  voice.gainNode.disconnect()
  voice.ctx.close()
}

export function useAudioOut(nodes: NodeDef[], edges: EdgeDef[], playingIds: Set<string>) {
  const voicesRef = useRef<Map<string, AudioVoice>>(new Map())

  useEffect(() => {
    const voices = voicesRef.current
    for (const id of playingIds) {
      if (voices.has(id)) continue
      const node = nodes.find((n) => n.id === id)
      if (!node) continue
      voices.set(id, startVoice(node, nodes, edges))
    }
    for (const [id, voice] of voices) {
      if (playingIds.has(id)) continue
      stopVoice(voice)
      voices.delete(id)
    }
  }, [playingIds, nodes, edges])

  const key = useMemo(() => waveformKey(nodes, edges), [nodes, edges])

  useEffect(() => {
    if (voicesRef.current.size === 0) return
    const timer = setTimeout(() => {
      for (const [id, voice] of voicesRef.current) {
        const node = nodes.find((n) => n.id === id)
        if (!node) continue
        voicesRef.current.set(id, rebuildVoice(voice, node, nodes, edges))
      }
    }, 120)
    return () => clearTimeout(timer)
    // Keyed on `key`, not `nodes`/`edges` directly, so gain-only or position-only
    // edits (which don't change `key`) don't trigger an audible rebuild.
  }, [key])

  useEffect(() => {
    for (const [id, voice] of voicesRef.current) {
      const node = nodes.find((n) => n.id === id)
      if (!node) continue
      // Wired gain is baked into the buffer by the rebuild effect instead.
      if (edges.some((e) => e.to === node.id && e.toInput === 'gain')) continue
      voice.gainNode.gain.value = node.params.gain ?? 0.3
    }
  }, [nodes, edges])

  useEffect(() => {
    return () => {
      for (const voice of voicesRef.current.values()) stopVoice(voice)
      voicesRef.current.clear()
    }
  }, [])
}
