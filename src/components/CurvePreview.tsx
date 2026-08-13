import React, { useMemo } from 'react'
import * as d3 from 'd3'
import type { NodeDef, EdgeDef } from '../types'

interface CurvePreviewProps {
  nodes: NodeDef[]
  edges: EdgeDef[]
  outputId: string | null
  width: number
  height: number
}

function evaluateNode(
  node: NodeDef,
  nodes: NodeDef[],
  edges: EdgeDef[],
  t: number,
  visited = new Set<string>()
): number {
  if (visited.has(node.id)) return 0
  visited.add(node.id)

  const getInput = (inputName: string): number => {
    const edge = edges.find((e) => e.to === node.id && e.toInput === inputName)
    if (!edge) return 0
    const src = nodes.find((n) => n.id === edge.from)
    if (!src) return 0
    return evaluateNode(src, nodes, edges, t, new Set(visited))
  }

  switch (node.type) {
    case 'constant':
      return node.params.value ?? 0
    case 'sine': {
      const freq = node.params.frequency ?? 1
      const amp = node.params.amplitude ?? 1
      const phase = node.params.phase ?? 0
      return amp * Math.sin(2 * Math.PI * freq * t + phase)
    }
    case 'square': {
      const freq = node.params.frequency ?? 1
      const amp = node.params.amplitude ?? 1
      const duty = node.params.duty ?? 0.5
      return ((t * freq + 0.25) % 1 < duty ? 1 : -1) * amp
    }
    case 'ease-in-out': {
      const x = (t + (node.params.phase ?? 0)) % 1
      const y = x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
      return (y - 0.5) * 2 * (node.params.amplitude ?? 1)
    }
    case 'sum':
      return getInput('a') + getInput('b')
    case 'multiply':
      return getInput('a') * getInput('b')
    case 'output':
      return getInput('in')
    default:
      return 0
  }
}

const CurvePreview: React.FC<CurvePreviewProps> = ({ nodes, edges, outputId, width, height }) => {
  const path = useMemo(() => {
    if (!outputId) return ''
    const outNode = nodes.find((n) => n.id === outputId)
    if (!outNode) return ''

    const samples = 300
    const pts: [number, number][] = []
    for (let i = 0; i <= samples; i++) {
      const t = i / samples
      const val = evaluateNode(outNode, nodes, edges, t)
      const x = t * width
      const y = height / 2 - val * (height / 2.5)
      pts.push([x, y])
    }
    return d3.line()(pts) || ''
  }, [nodes, edges, outputId, width, height])

  return (
    <div
      style={{
        position: 'absolute',
        top: 16,
        right: 16,
        width,
        height,
        background: '#0f172a',
        borderRadius: 12,
        border: '1px solid #334155',
        overflow: 'hidden',
        boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 8,
          left: 12,
          fontSize: 11,
          color: '#94a3b8',
          fontWeight: 600,
        }}
      >
        OUTPUT PREVIEW
      </div>
      <svg width={width} height={height} style={{ display: 'block' }}>
        <line x1={0} y1={height / 2} x2={width} y2={height / 2} stroke="#1e293b" strokeWidth={1} />
        <line x1={width / 2} y1={0} x2={width / 2} y2={height} stroke="#1e293b" strokeWidth={1} />
        {path && <path d={path} fill="none" stroke="#38bdf8" strokeWidth={2} strokeLinecap="round" />}
      </svg>
    </div>
  )
}

export default CurvePreview
