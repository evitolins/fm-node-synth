import React, { useRef } from 'react'
import type { NodeDef, EdgeDef } from '../types'
import CurvePreview from './CurvePreview'
import { resolveWiredParam } from '../lib/evaluator'
import { channelColor, getMultiInputSlots } from '../lib/nodeInputs'
import { NODE_TEMPLATES, getNodeColor } from '../lib/nodeTemplates'

interface NodeCardProps {
  node: NodeDef
  nodes: NodeDef[]
  edges: EdgeDef[]
  isSelected: boolean
  isPlaying: boolean
  isSynthPlaying: boolean
  isLearning: boolean
  ccValues: ReadonlyMap<string, number>
  registerPort: (key: string, el: HTMLElement | null) => void
  onSelect: (id: string) => void
  onDrag: (id: string, x: number, y: number) => void
  onUpdateParam: (id: string, key: string, val: number) => void
  onPortMouseDown: (nodeId: string, port: string, isInput: boolean, e: React.MouseEvent) => void
  onPortMouseUp: (nodeId: string, port: string, isInput: boolean) => void
  onDelete: (id: string) => void
  onDuplicate: (id: string) => void
  onToggleAudio: (id: string) => void
  onToggleSynth: (id: string) => void
  onStartLearning: (id: string) => void
}

const NodeCard: React.FC<NodeCardProps> = ({
  node,
  nodes,
  edges,
  isSelected,
  isPlaying,
  isSynthPlaying,
  isLearning,
  ccValues,
  registerPort,
  onSelect,
  onDrag,
  onUpdateParam,
  onPortMouseDown,
  onPortMouseUp,
  onDelete,
  onDuplicate,
  onToggleAudio,
  onToggleSynth,
  onStartLearning,
}) => {
  const tmpl = NODE_TEMPLATES[node.type]
  const nodeColor = getNodeColor(node.type)
  const isMultiInput = node.type === 'output' || node.type === 'sum'
  const inputKeys = isMultiInput ? getMultiInputSlots(node.id, edges) : tmpl.inputs
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null)

  const portDotStyle = (color: string, connected: boolean): React.CSSProperties => ({
    width: 10,
    height: 10,
    borderRadius: '50%',
    background: connected ? color : 'transparent',
    border: `2px solid ${color}`,
    cursor: 'crosshair',
  })

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('input, button, .port, .chart-interactive')) return
    onSelect(node.id)
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: node.x, origY: node.y }
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
  }

  const handleMouseMove = (e: MouseEvent) => {
    if (!dragRef.current) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    onDrag(node.id, dragRef.current.origX + dx, dragRef.current.origY + dy)
  }

  const handleMouseUp = () => {
    dragRef.current = null
    window.removeEventListener('mousemove', handleMouseMove)
    window.removeEventListener('mouseup', handleMouseUp)
  }

  return (
    <div
      onMouseDown={handleMouseDown}
      style={{
        position: 'absolute',
        left: node.x,
        top: node.y,
        width: node.type === 'output' ? 'auto' : 180,
        background: '#1e293b',
        border: `2px solid ${isSelected ? '#38bdf8' : nodeColor}`,
        borderRadius: 10,
        padding: '10px 12px',
        boxShadow: '0 10px 25px rgba(0,0,0,0.4)',
        cursor: 'grab',
        userSelect: 'none',
        zIndex: isSelected ? 10 : 1,
        transition: 'border-color 0.15s',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontWeight: 700, fontSize: 13, color: nodeColor }}>{tmpl.label}</span>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            onClick={(e) => { e.stopPropagation(); onDuplicate(node.id); }}
            style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 12 }}
          >
            ⧉
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(node.id); }}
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
                <div
                  className="port"
                  ref={(el) => registerPort(`${node.id}:in:${inp}`, el)}
                  onMouseUp={() => onPortMouseUp(node.id, inp, true)}
                  style={portDotStyle(color, connected)}
                />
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
          onClick={(e) => {
            e.stopPropagation()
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
          onClick={(e) => { e.stopPropagation(); onStartLearning(node.id); }}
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
        const channel = node.params.channel ?? 0
        const cc = node.params.cc ?? 1
        const min = node.params.min ?? 0
        const max = node.params.max ?? 1
        const norm = ccValues.get(`${channel}:${cc}`) ?? node.params.lastValue ?? 0
        const liveValue = min + norm * (max - min)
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
              <div
                className="port"
                ref={(el) => registerPort(`${node.id}:in:${p}`, el)}
                onMouseUp={() => onPortMouseUp(node.id, p, true)}
                style={portDotStyle('#38bdf8', wired)}
              />
              <label style={{ fontSize: 10, color: '#94a3b8', textTransform: 'capitalize' }}>{p}</label>
            </div>
            <input
              type="number"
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
              <div
                className="port"
                ref={(el) => registerPort(`${node.id}:out:${out}`, el)}
                onMouseDown={(e) => onPortMouseDown(node.id, out, false, e)}
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: '#f472b6',
                  border: '2px solid #1e293b',
                  cursor: 'crosshair',
                }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default NodeCard
