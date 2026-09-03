import React, { useEffect } from 'react'
import { Handle, Position, useUpdateNodeInternals, type NodeProps } from '@xyflow/react'
import type { PatchFlowNode } from '../lib/reactFlowAdapter'
import { useGraphContext } from '../lib/graphContext'
import CurvePreview from './CurvePreview'
import { resolveWiredParam } from '../lib/evaluator'
import { channelColor, getMultiInputSlots, resolveMidiCc } from '../lib/nodeInputs'
import { NODE_TEMPLATES, getNodeColor } from '../lib/nodeTemplates'

// React Flow's own drag-start filter only checks for a `nodrag` class on the
// event target (or an ancestor) — it does not exclude <input>/<button>
// elements the way the old hand-rolled NodeCard's mousedown check did, and a
// React onClick's stopPropagation() fires too late to stop React Flow's
// natively-attached drag listener (which sees the event during the real DOM
// bubble phase, before React's delegated synthetic dispatch runs). Every
// interactive control below needs the class explicitly.
const NODRAG = 'nodrag'

// Handle positioning overrides needed on every port: React Flow's default
// Handle style pins it absolutely to the node edge, which would collapse
// this app's "inline port dot next to its label" layout.
const handleBaseStyle: React.CSSProperties = {
  position: 'static',
  transform: 'none',
  width: 10,
  height: 10,
  borderRadius: '50%',
  cursor: 'crosshair',
}

const PatchNode: React.FC<NodeProps<PatchFlowNode>> = ({ id, selected }) => {
  const {
    nodes,
    edges,
    ccValues,
    playingAudioIds,
    playingSynthIds,
    learningNodeId,
    onUpdateParam,
    onDelete,
    onDuplicate,
    onToggleAudio,
    onToggleSynth,
    onStartLearning,
  } = useGraphContext()

  // React Flow's internal node store syncs from the `nodes` prop via its own
  // effect, one render behind our context's `nodes` state. Deleting a node
  // updates context synchronously, so there's a transient render where this
  // component is still mounted for an id that's already gone from `nodes`.
  // Hooks below must still run unconditionally on that render (Rules of
  // Hooks), so `node` lookup failure is only handled via the JSX return, not
  // an early return.
  const node = nodes.find((n) => n.id === id)
  const tmpl = node ? NODE_TEMPLATES[node.type] : undefined
  const nodeColor = node ? getNodeColor(node.type) : ''
  const isMultiInput = node?.type === 'output' || node?.type === 'sum'
  const inputKeys = node ? (isMultiInput ? getMultiInputSlots(node.id, edges) : tmpl!.inputs) : []
  const isPlaying = node ? playingAudioIds.has(node.id) : false
  const isSynthPlaying = node ? playingSynthIds.has(node.id) : false
  const isLearning = node ? learningNodeId === node.id : false

  const updateNodeInternals = useUpdateNodeInternals()
  useEffect(() => {
    updateNodeInternals(id)
  }, [id, inputKeys.length, updateNodeInternals])

  if (!node || !tmpl) return null

  const portDotStyle = (color: string, connected: boolean): React.CSSProperties => ({
    ...handleBaseStyle,
    background: connected ? color : 'transparent',
    border: `2px solid ${color}`,
  })

  return (
    <div
      style={{
        width: node.type === 'output' ? 'auto' : 180,
        background: '#1e293b',
        border: `2px solid ${selected ? '#38bdf8' : nodeColor}`,
        borderRadius: 10,
        padding: '10px 12px',
        boxShadow: '0 10px 25px rgba(0,0,0,0.4)',
        userSelect: 'none',
        transition: 'border-color 0.15s',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontWeight: 700, fontSize: 13, color: nodeColor }}>{tmpl.label}</span>
        <div className={NODRAG} style={{ display: 'flex', gap: 4 }}>
          <button
            onClick={() => onDuplicate(node.id)}
            style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 12 }}
          >
            ⧉
          </button>
          <button
            onClick={() => onDelete(node.id)}
            style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 12 }}
          >
            ✕
          </button>
        </div>
      </div>

      {inputKeys.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 8 }}>
          {inputKeys.map((inp, i) => {
            const connected = edges.some((e) => e.to === node.id && e.toInput === inp)
            const color = node.type === 'output' ? channelColor(i) : '#38bdf8'
            return (
              <div key={inp} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Handle type="target" position={Position.Left} id={inp} style={portDotStyle(color, connected)} />
                <span
                  style={{ fontSize: 11, color: '#cbd5e1', textTransform: isMultiInput ? 'none' : 'capitalize' }}
                >
                  {isMultiInput ? `In ${i}` : inp}
                </span>
              </div>
            )
          })}
        </div>
      )}

      {node.type === 'output' && <CurvePreview node={node} nodes={nodes} edges={edges} ccValues={ccValues} />}

      {(node.type === 'audio-out' || node.type === 'synth-out') && (
        <button
          className={NODRAG}
          onClick={() => {
            if (node.type === 'audio-out') onToggleAudio(node.id)
            else onToggleSynth(node.id)
          }}
          style={{
            width: '100%',
            background: (node.type === 'audio-out' ? isPlaying : isSynthPlaying) ? nodeColor + '22' : 'transparent',
            border: `1px solid ${nodeColor}`,
            color: nodeColor,
            borderRadius: 6,
            padding: '4px 0',
            fontSize: 11,
            fontWeight: 600,
            cursor: 'pointer',
            marginBottom: 8,
          }}
        >
          {(node.type === 'audio-out' ? isPlaying : isSynthPlaying) ? '■ Stop' : '▶ Play'}
        </button>
      )}

      {node.type === 'midi-cc' && (
        <button
          className={NODRAG}
          onClick={() => onStartLearning(node.id)}
          style={{
            width: '100%',
            background: isLearning ? '#facc1522' : 'transparent',
            border: `1px solid ${nodeColor}`,
            color: nodeColor,
            borderRadius: 6,
            padding: '4px 0',
            fontSize: 11,
            fontWeight: 600,
            cursor: 'pointer',
            marginBottom: 8,
          }}
        >
          {isLearning ? 'Listening… move a knob' : 'Learn'}
        </button>
      )}

      {node.type === 'midi-cc' && (() => {
        const min = node.params.min ?? 0
        const max = node.params.max ?? 1
        const { norm, value: liveValue } = resolveMidiCc(node, ccValues)
        return (
          <div style={{ marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#94a3b8', marginBottom: 2 }}>
              <span>{min}</span>
              <span style={{ color: nodeColor, fontWeight: 700, fontSize: 12 }}>{liveValue.toFixed(3)}</span>
              <span>{max}</span>
            </div>
            <div style={{ position: 'relative', height: 6, background: '#0f172a', border: '1px solid #334155', borderRadius: 3 }}>
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${norm * 100}%`,
                  background: nodeColor,
                  borderRadius: 3,
                  transition: 'width 0.05s linear',
                }}
              />
            </div>
          </div>
        )
      })()}

      {tmpl.params.map((p) => {
        const fallback = node.params[p] ?? tmpl.paramDefaults[p] ?? 0
        const wired = edges.some((e) => e.to === node.id && e.toInput === p)
        const liveValue = wired ? resolveWiredParam(node, nodes, edges, p, fallback, 0, { ccValues }) : fallback
        const step = tmpl.paramStep?.[p] ?? 0.1
        return (
          <div key={p} style={{ marginBottom: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
              <Handle type="target" position={Position.Left} id={p} style={portDotStyle('#38bdf8', wired)} />
              <label style={{ fontSize: 10, color: '#94a3b8', textTransform: 'capitalize' }}>{p}</label>
            </div>
            <input
              type="number"
              className={NODRAG}
              step={step}
              // readOnly, not disabled — disabled inputs get a browser-controlled
              // text color (via -webkit-text-fill-color) that ignores the custom
              // `color` below, making the live value unreadable in this dark theme.
              readOnly={wired}
              tabIndex={wired ? -1 : undefined}
              value={wired ? Number(liveValue.toFixed(3)) : fallback}
              onChange={(e) => {
                if (wired) return
                const raw = parseFloat(e.target.value) || 0
                onUpdateParam(node.id, p, step >= 1 ? Math.round(raw) : raw)
              }}
              style={{
                width: '100%',
                background: '#0f172a',
                border: '1px solid #334155',
                borderRadius: 4,
                color: wired ? '#64748b' : '#e2e8f0',
                fontSize: 12,
                padding: '3px 6px',
                outline: 'none',
                opacity: wired ? 0.7 : 1,
                cursor: wired ? 'not-allowed' : 'text',
              }}
            />
          </div>
        )
      })}

      {tmpl.outputs.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
          {tmpl.outputs.map((out) => (
            <div key={out} style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
              {tmpl.outputs.length > 1 && (
                <span style={{ fontSize: 11, color: '#cbd5e1', textTransform: 'capitalize' }}>{out}</span>
              )}
              <Handle
                type="source"
                position={Position.Right}
                id={out}
                style={{ ...handleBaseStyle, background: '#f472b6', border: '2px solid #1e293b' }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default PatchNode
