import React, { useEffect, useMemo, useRef, useState } from 'react'
import * as d3 from 'd3'
import type { NodeDef, EdgeDef } from '../types'
import { evaluateNode } from '../hooks/useEvaluator'

interface CurvePreviewProps {
  node: NodeDef
  nodes: NodeDef[]
  edges: EdgeDef[]
}

type Domain = [number, number]

const SAMPLES = 300
const MIN_SIZE = { width: 160, height: 100 }
const MAX_SIZE = { width: 640, height: 480 }

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function zoomDomain(domain: Domain, anchor: number, factor: number, minSpan: number, maxSpan: number): Domain {
  const span = clamp((domain[1] - domain[0]) * factor, minSpan, maxSpan)
  const fraction = (anchor - domain[0]) / (domain[1] - domain[0])
  const min = anchor - fraction * span
  return [min, min + span]
}

const CurvePreview: React.FC<CurvePreviewProps> = ({ node, nodes, edges }) => {
  const [size, setSize] = useState({ width: 280, height: 140 })
  const [xDomain, setXDomain] = useState<Domain>([0, 1])
  const [yDomain, setYDomain] = useState<Domain>([-1.2, 1.2])
  const [hover, setHover] = useState<{ screenX: number; screenY: number; t: number; value: number } | null>(null)

  const svgRef = useRef<SVGSVGElement>(null)
  const panRef = useRef<{ startX: number; startY: number; startXDomain: Domain; startYDomain: Domain } | null>(null)
  const resizeRef = useRef<{ startX: number; startY: number; startW: number; startH: number } | null>(null)

  const xScale = useMemo(() => d3.scaleLinear().domain(xDomain).range([0, size.width]), [xDomain, size.width])
  const yScale = useMemo(() => d3.scaleLinear().domain(yDomain).range([size.height, 0]), [yDomain, size.height])

  const path = useMemo(() => {
    const pts: [number, number][] = []
    for (let i = 0; i < SAMPLES; i++) {
      const t = xDomain[0] + (i / (SAMPLES - 1)) * (xDomain[1] - xDomain[0])
      const value = evaluateNode(node, nodes, edges, t)
      pts.push([xScale(t), yScale(value)])
    }
    return d3.line()(pts) || ''
  }, [node, nodes, edges, xDomain, xScale, yScale])

  // React's onWheel is attached passively, so preventDefault there is unreliable —
  // use a native listener to reliably stop the page from scrolling while zooming.
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const handler = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      // Shift+wheel is the conventional "scroll horizontally" gesture, so browsers
      // often remap the scroll onto deltaX and zero out deltaY when shiftKey is held.
      const delta = e.deltaY !== 0 ? e.deltaY : e.deltaX
      const factor = delta > 0 ? 1.1 : 1 / 1.1
      if (e.shiftKey) {
        const anchor = yScale.invert(e.clientY - rect.top)
        setYDomain((d) => zoomDomain(d, anchor, factor, 0.01, 100))
      } else {
        const anchor = xScale.invert(e.clientX - rect.left)
        setXDomain((d) => zoomDomain(d, anchor, factor, 0.001, 1000))
      }
    }
    el.addEventListener('wheel', handler, { passive: false })
    return () => el.removeEventListener('wheel', handler)
  }, [xScale, yScale])

  const handlePanMove = (e: MouseEvent) => {
    const pan = panRef.current
    if (!pan) return
    const dx = e.clientX - pan.startX
    const dy = e.clientY - pan.startY
    const xSpan = pan.startXDomain[1] - pan.startXDomain[0]
    const ySpan = pan.startYDomain[1] - pan.startYDomain[0]
    const xDelta = (dx / size.width) * xSpan
    const yDelta = (dy / size.height) * ySpan
    setXDomain([pan.startXDomain[0] - xDelta, pan.startXDomain[1] - xDelta])
    setYDomain([pan.startYDomain[0] + yDelta, pan.startYDomain[1] + yDelta])
  }

  const handlePanUp = () => {
    panRef.current = null
    window.removeEventListener('mousemove', handlePanMove)
    window.removeEventListener('mouseup', handlePanUp)
  }

  const handlePanDown = (e: React.MouseEvent) => {
    panRef.current = { startX: e.clientX, startY: e.clientY, startXDomain: xDomain, startYDomain: yDomain }
    setHover(null)
    window.addEventListener('mousemove', handlePanMove)
    window.addEventListener('mouseup', handlePanUp)
  }

  const handleHoverMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (panRef.current) return
    const rect = e.currentTarget.getBoundingClientRect()
    const mouseX = clamp(e.clientX - rect.left, 0, size.width)
    const t = xScale.invert(mouseX)
    const value = evaluateNode(node, nodes, edges, t)
    setHover({ screenX: mouseX, screenY: yScale(value), t, value })
  }

  const handleResizeMove = (e: MouseEvent) => {
    const start = resizeRef.current
    if (!start) return
    setSize({
      width: clamp(start.startW + (e.clientX - start.startX), MIN_SIZE.width, MAX_SIZE.width),
      height: clamp(start.startH + (e.clientY - start.startY), MIN_SIZE.height, MAX_SIZE.height),
    })
  }

  const handleResizeUp = () => {
    resizeRef.current = null
    window.removeEventListener('mousemove', handleResizeMove)
    window.removeEventListener('mouseup', handleResizeUp)
  }

  const handleResizeDown = (e: React.MouseEvent) => {
    e.stopPropagation()
    resizeRef.current = { startX: e.clientX, startY: e.clientY, startW: size.width, startH: size.height }
    window.addEventListener('mousemove', handleResizeMove)
    window.addEventListener('mouseup', handleResizeUp)
  }

  const handleFit = (e: React.MouseEvent) => {
    e.stopPropagation()
    let min = Infinity
    let max = -Infinity
    for (let i = 0; i < SAMPLES; i++) {
      const t = xDomain[0] + (i / (SAMPLES - 1)) * (xDomain[1] - xDomain[0])
      const value = evaluateNode(node, nodes, edges, t)
      if (value < min) min = value
      if (value > max) max = value
    }
    if (!isFinite(min) || !isFinite(max)) return
    const pad = (max - min) * 0.1 || 0.1
    setYDomain([min - pad, max + pad])
  }

  return (
    <div
      className="chart-interactive"
      style={{
        position: 'relative',
        width: size.width,
        height: size.height,
        background: '#0f172a',
        borderRadius: 8,
        border: '1px solid #334155',
        userSelect: 'none',
        marginTop: 4,
      }}
    >
      <button
        onClick={handleFit}
        style={{
          position: 'absolute',
          top: 4,
          right: 4,
          zIndex: 2,
          background: '#1e293b',
          border: '1px solid #334155',
          color: '#94a3b8',
          borderRadius: 4,
          fontSize: 9,
          padding: '2px 5px',
          cursor: 'pointer',
        }}
      >
        Fit
      </button>

      <svg
        ref={svgRef}
        width={size.width}
        height={size.height}
        style={{ display: 'block', cursor: 'grab' }}
        onMouseDown={handlePanDown}
        onMouseMove={handleHoverMove}
        onMouseLeave={() => setHover(null)}
      >
        <line x1={0} y1={yScale(0)} x2={size.width} y2={yScale(0)} stroke="#1e293b" strokeWidth={1} />
        {path && <path d={path} fill="none" stroke="#38bdf8" strokeWidth={2} strokeLinecap="round" />}
        {hover && (
          <>
            <line x1={hover.screenX} y1={0} x2={hover.screenX} y2={size.height} stroke="#475569" strokeWidth={1} strokeDasharray="3,3" />
            <circle cx={hover.screenX} cy={hover.screenY} r={3} fill="#38bdf8" />
          </>
        )}
      </svg>

      {hover && (
        <div
          style={{
            position: 'absolute',
            left: clamp(hover.screenX + 8, 0, size.width - 90),
            top: 4,
            fontSize: 10,
            color: '#e2e8f0',
            background: '#1e293bcc',
            borderRadius: 4,
            padding: '2px 5px',
            pointerEvents: 'none',
          }}
        >
          x: {hover.t.toFixed(2)}s y: {hover.value.toFixed(2)}
        </div>
      )}

      <div
        className="resize-handle"
        onMouseDown={handleResizeDown}
        style={{
          position: 'absolute',
          right: 0,
          bottom: 0,
          width: 16,
          height: 16,
          cursor: 'nwse-resize',
          background: 'linear-gradient(135deg, transparent 50%, #475569 50%)',
        }}
      />
    </div>
  )
}

export default CurvePreview
