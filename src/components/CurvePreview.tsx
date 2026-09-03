import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import * as d3 from 'd3'
import type { NodeDef, EdgeDef } from '../types'
import { evaluateNode } from '../lib/evaluator'
import { channelColor, getMultiInputSlots, resolveMidiCc } from '../lib/nodeInputs'

interface CurvePreviewProps {
  node: NodeDef
  nodes: NodeDef[]
  edges: EdgeDef[]
  ccValues: ReadonlyMap<string, number>
}

type Domain = [number, number]
type Channel = { key: string; color: string; source: NodeDef; sourceOutput: string }
type HoverValue = { key: string; color: string; value: number }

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

function sampleT(xDomain: Domain, i: number): number {
  return xDomain[0] + (i / (SAMPLES - 1)) * (xDomain[1] - xDomain[0])
}

const CurvePreview: React.FC<CurvePreviewProps> = ({ node, nodes, edges, ccValues }) => {
  const [size, setSize] = useState({ width: 280, height: 140 })
  const [xDomain, setXDomain] = useState<Domain>([0, 1])
  const [yDomain, setYDomain] = useState<Domain>([-1.2, 1.2])
  const [hover, setHover] = useState<{ screenX: number; t: number; values: HoverValue[] } | null>(null)
  const [hiddenChannels, setHiddenChannels] = useState<Set<string>>(new Set())
  const [fullscreen, setFullscreen] = useState(false)
  const [viewportSize, setViewportSize] = useState({ width: window.innerWidth, height: window.innerHeight })

  const svgRef = useRef<SVGSVGElement>(null)
  const panRef = useRef<{ startX: number; startY: number; startXDomain: Domain; startYDomain: Domain } | null>(null)
  const resizeRef = useRef<{ startX: number; startY: number; startW: number; startH: number } | null>(null)

  // Fullscreen takes over the full viewport instead of the resizable `size`
  // state -- every existing pan/zoom/hover/legend calc below is already a
  // pure function of this one width/height pair, so swapping it is the only
  // change needed to make the whole chart size-agnostic.
  const chartSize = fullscreen ? viewportSize : size

  useEffect(() => {
    if (!fullscreen) return
    const handleResize = () => setViewportSize({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [fullscreen])

  useEffect(() => {
    if (!fullscreen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [fullscreen])

  const xScale = useMemo(() => d3.scaleLinear().domain(xDomain).range([0, chartSize.width]), [xDomain, chartSize.width])
  const yScale = useMemo(() => d3.scaleLinear().domain(yDomain).range([chartSize.height, 0]), [yDomain, chartSize.height])

  // One channel per connected input slot (the trailing empty auto-extend
  // slot has no edge, so it's naturally excluded); color is keyed off each
  // slot's fixed index so it stays stable even if an earlier slot is unwired.
  const channels = useMemo<Channel[]>(() => {
    return getMultiInputSlots(node.id, edges)
      .map((key, i) => {
        const edge = edges.find((e) => e.to === node.id && e.toInput === key)
        const source = edge ? nodes.find((n) => n.id === edge.from) : undefined
        return source ? { key, color: channelColor(i), source, sourceOutput: edge!.fromOutput ?? 'out' } : null
      })
      .filter((c): c is Channel => c !== null)
  }, [node.id, nodes, edges])

  const paths = useMemo(() => {
    return channels.map((ch) => {
      const pts: [number, number][] = []
      for (let i = 0; i < SAMPLES; i++) {
        const t = sampleT(xDomain, i)
        const value = evaluateNode(ch.source, nodes, edges, t, undefined, { ccValues }, ch.sourceOutput)
        pts.push([xScale(t), yScale(value)])
      }
      return { key: ch.key, color: ch.color, d: d3.line()(pts) || '' }
    })
  }, [channels, nodes, edges, xDomain, xScale, yScale, ccValues])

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
    const xDelta = (dx / chartSize.width) * xSpan
    const yDelta = (dy / chartSize.height) * ySpan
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
    const mouseX = clamp(e.clientX - rect.left, 0, chartSize.width)
    const t = xScale.invert(mouseX)
    const values = channels
      .filter((ch) => !hiddenChannels.has(ch.key))
      .map((ch) => ({ key: ch.key, color: ch.color, value: evaluateNode(ch.source, nodes, edges, t, undefined, { ccValues }, ch.sourceOutput) }))
    setHover({ screenX: mouseX, t, values })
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

  const handleReset = (e: React.MouseEvent) => {
    e.stopPropagation()
    setXDomain([0, 1])
    setYDomain([-1.2, 1.2])
  }

  const toggleChannel = (e: React.MouseEvent, key: string) => {
    e.stopPropagation()
    setHiddenChannels((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const toggleFullscreen = (e: React.MouseEvent) => {
    e.stopPropagation()
    setFullscreen((f) => !f)
  }

  const handleFit = (e: React.MouseEvent) => {
    e.stopPropagation()
    let min = Infinity
    let max = -Infinity
    for (const ch of channels) {
      for (let i = 0; i < SAMPLES; i++) {
        const value = evaluateNode(ch.source, nodes, edges, sampleT(xDomain, i), undefined, { ccValues }, ch.sourceOutput)
        if (value < min) min = value
        if (value > max) max = value
      }
    }
    if (!isFinite(min) || !isFinite(max)) return
    const pad = (max - min) * 0.1 || 0.1
    setYDomain([min - pad, max + pad])
  }

  const midiCcNodes = useMemo(() => nodes.filter((n) => n.type === 'midi-cc'), [nodes])

  const chart = (
    <div
      className="chart-interactive nodrag nowheel"
      style={{
        position: fullscreen ? 'fixed' : 'relative',
        inset: fullscreen ? 0 : undefined,
        width: chartSize.width,
        height: chartSize.height,
        background: '#0f172a',
        borderRadius: fullscreen ? 0 : 8,
        border: fullscreen ? 'none' : '1px solid #334155',
        userSelect: 'none',
        marginTop: fullscreen ? 0 : 4,
        zIndex: fullscreen ? 50 : undefined,
      }}
    >
      {channels.length > 0 && (
        <div style={{ position: 'absolute', top: 4, left: 4, zIndex: 2, display: 'flex', gap: 4 }}>
          {channels.map((ch) => {
            const isHidden = hiddenChannels.has(ch.key)
            return (
              <button
                key={ch.key}
                onClick={(e) => toggleChannel(e, ch.key)}
                title={isHidden ? 'Show channel' : 'Hide channel'}
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  background: isHidden ? 'transparent' : ch.color,
                  border: `2px solid ${ch.color}`,
                  opacity: isHidden ? 0.5 : 1,
                  cursor: 'pointer',
                  padding: 0,
                }}
              />
            )
          })}
        </div>
      )}

      <div style={{ position: 'absolute', top: 4, right: 4, zIndex: 2, display: 'flex', gap: 4 }}>
        <button
          onClick={handleReset}
          style={{
            background: '#1e293b',
            border: '1px solid #334155',
            color: '#94a3b8',
            borderRadius: 4,
            fontSize: 9,
            padding: '2px 5px',
            cursor: 'pointer',
          }}
        >
          Reset
        </button>
        <button
          onClick={handleFit}
          style={{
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
        <button
          onClick={toggleFullscreen}
          title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          style={{
            background: '#1e293b',
            border: '1px solid #334155',
            color: '#94a3b8',
            borderRadius: 4,
            fontSize: 9,
            padding: '2px 5px',
            cursor: 'pointer',
          }}
        >
          {fullscreen ? '✕ Exit' : '⛶'}
        </button>
      </div>

      <svg
        ref={svgRef}
        width={chartSize.width}
        height={chartSize.height}
        style={{ display: 'block', cursor: 'grab' }}
        onMouseDown={handlePanDown}
        onMouseMove={handleHoverMove}
        onMouseLeave={() => setHover(null)}
      >
        <line x1={0} y1={yScale(0)} x2={chartSize.width} y2={yScale(0)} stroke="#1e293b" strokeWidth={1} />
        <line x1={xScale(0)} y1={0} x2={xScale(0)} y2={chartSize.height} stroke="#1e293b" strokeWidth={1} />
        <text
          x={clamp(xScale(0) + 3, 2, chartSize.width - 12)}
          y={clamp(yScale(0) - 3, 10, chartSize.height - 3)}
          fill="#475569"
          fontSize={9}
        >
          0
        </text>
        {paths
          .filter((p) => !hiddenChannels.has(p.key))
          .map((p) => p.d && <path key={p.key} d={p.d} fill="none" stroke={p.color} strokeWidth={2} strokeLinecap="round" />)}
        {hover && (
          <>
            <line x1={hover.screenX} y1={0} x2={hover.screenX} y2={chartSize.height} stroke="#475569" strokeWidth={1} strokeDasharray="3,3" />
            {hover.values.map((v) => (
              <circle key={v.key} cx={hover.screenX} cy={yScale(v.value)} r={3} fill={v.color} />
            ))}
          </>
        )}
      </svg>

      {hover && (
        <div
          style={{
            position: 'absolute',
            left: clamp(hover.screenX + 8, 0, chartSize.width - 90),
            top: 4,
            fontSize: 10,
            color: '#e2e8f0',
            background: '#1e293bcc',
            borderRadius: 4,
            padding: '2px 5px',
            pointerEvents: 'none',
          }}
        >
          <div>x: {hover.t.toFixed(2)}s</div>
          {hover.values.map((v) => (
            <div key={v.key} style={{ color: v.color }}>
              {v.value.toFixed(2)}
            </div>
          ))}
        </div>
      )}

      {!fullscreen && (
        <div
          className="resize-handle nodrag"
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
      )}

      {fullscreen && midiCcNodes.length > 0 && (
        <div
          style={{
            position: 'absolute',
            bottom: 16,
            right: 16,
            zIndex: 2,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            background: '#1e293bcc',
            border: '1px solid #334155',
            borderRadius: 8,
            padding: 10,
            minWidth: 180,
          }}
        >
          {midiCcNodes.map((ccNode) => {
            const { norm, value } = resolveMidiCc(ccNode, ccValues)
            const channel = ccNode.params.channel ?? 0
            const cc = ccNode.params.cc ?? 1
            return (
              <div key={ccNode.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#94a3b8', marginBottom: 2 }}>
                  <span>CH{channel} CC{cc}</span>
                  <span style={{ color: '#facc15', fontWeight: 700 }}>{value.toFixed(3)}</span>
                </div>
                <div style={{ position: 'relative', height: 5, background: '#0f172a', border: '1px solid #334155', borderRadius: 3 }}>
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: `${norm * 100}%`,
                      background: '#facc15',
                      borderRadius: 3,
                    }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )

  return fullscreen ? createPortal(chart, document.body) : chart
}

export default CurvePreview
