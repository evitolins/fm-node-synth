import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { NodeDef, EdgeDef } from '../types'

export interface PortPoint {
  x: number
  y: number
}

// Measures real rendered port-dot positions instead of predicting them from
// hand-calibrated pixel constants — the prior approach silently drifted
// twice as NodeCard content changed (a missing constants-table entry each
// time). Ports register themselves via a ref callback; positions are
// recomputed synchronously (before paint) after every render triggered by
// `nodes`/`edges` changing — every way a port can currently move (drag,
// add/remove node or edge) already flows through that state, so wires never
// lag behind what's actually on screen.
export function usePortPositions(containerRef: React.RefObject<HTMLElement>, nodes: NodeDef[], edges: EdgeDef[]) {
  const elementsRef = useRef(new Map<string, HTMLElement>())
  const [positions, setPositions] = useState(new Map<string, PortPoint>())

  const registerPort = useCallback((key: string, el: HTMLElement | null) => {
    if (el) elementsRef.current.set(key, el)
    else elementsRef.current.delete(key)
  }, [])

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    const containerRect = container.getBoundingClientRect()
    const next = new Map<string, PortPoint>()
    for (const [key, el] of elementsRef.current) {
      const rect = el.getBoundingClientRect()
      next.set(key, {
        x: rect.left + rect.width / 2 - containerRect.left,
        y: rect.top + rect.height / 2 - containerRect.top,
      })
    }
    setPositions(next)
  }, [nodes, edges])

  return { positions, registerPort }
}
