import React, { useMemo } from 'react'
import type { EdgeDef } from '../types'
import type { PortPoint } from '../hooks/usePortPositions'

interface EdgeLayerProps {
  edges: EdgeDef[]
  positions: ReadonlyMap<string, PortPoint>
  dragEdge: { from: string; fromOutput: string; toX: number; toY: number } | null
}

const EdgeLayer: React.FC<EdgeLayerProps> = ({ edges, positions, dragEdge }) => {
  const edgePaths = useMemo(() => {
    return edges
      .map((e) => {
        const p1 = positions.get(`${e.from}:out:${e.fromOutput ?? 'out'}`)
        const p2 = positions.get(`${e.to}:in:${e.toInput}`)
        if (!p1 || !p2) return null
        const c1x = p1.x + 60
        const c2x = p2.x - 60
        return {
          id: `${e.from}-${e.fromOutput ?? 'out'}-${e.to}-${e.toInput}`,
          d: `M${p1.x},${p1.y} C${c1x},${p1.y} ${c2x},${p2.y} ${p2.x},${p2.y}`,
        }
      })
      .filter(Boolean)
  }, [edges, positions])

  const dragPath = useMemo(() => {
    if (!dragEdge) return null
    const p1 = positions.get(`${dragEdge.from}:out:${dragEdge.fromOutput}`)
    if (!p1) return null
    const c1x = p1.x + 60
    const c2x = dragEdge.toX - 60
    return `M${p1.x},${p1.y} C${c1x},${p1.y} ${c2x},${dragEdge.toY} ${dragEdge.toX},${dragEdge.toY}`
  }, [dragEdge, positions])

  return (
    <svg
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 0,
      }}
    >
      {edgePaths.map((ep) => (
        <path key={ep!.id} d={ep!.d} fill="none" stroke="#475569" strokeWidth={2} />
      ))}
      {dragPath && (
        <path d={dragPath} fill="none" stroke="#38bdf8" strokeWidth={2} strokeDasharray="5,5" />
      )}
    </svg>
  )
}

export default EdgeLayer
