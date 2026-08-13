import React from 'react'
import type { NodeType } from '../types'

const NODE_TEMPLATES: Record<NodeType, { label: string; color: string }> = {
  sine: { label: 'Sine', color: '#3b82f6' },
  square: { label: 'Square', color: '#ef4444' },
  'ease-in-out': { label: 'Ease In-Out', color: '#10b981' },
  sum: { label: 'Sum', color: '#8b5cf6' },
  multiply: { label: 'Multiply', color: '#f59e0b' },
  constant: { label: 'Constant', color: '#64748b' },
  output: { label: 'Output', color: '#ec4899' },
  'audio-out': { label: 'Audio Out', color: '#06b6d4' },
}

interface ToolbarProps {
  onAddNode: (type: NodeType) => void
}

const Toolbar: React.FC<ToolbarProps> = ({ onAddNode }) => {
  return (
    <div
      style={{
        position: 'absolute',
        top: 16,
        left: 16,
        zIndex: 20,
        display: 'flex',
        gap: 8,
        background: '#1e293b',
        padding: '8px 12px',
        borderRadius: 10,
        border: '1px solid #334155',
        boxShadow: '0 4px 15px rgba(0,0,0,0.3)',
        flexWrap: 'wrap',
      }}
    >
      {(Object.keys(NODE_TEMPLATES) as NodeType[]).map((t) => (
        <button
          key={t}
          onClick={() => onAddNode(t)}
          style={{
            background: NODE_TEMPLATES[t].color + '22',
            border: `1px solid ${NODE_TEMPLATES[t].color}`,
            color: NODE_TEMPLATES[t].color,
            borderRadius: 6,
            padding: '5px 10px',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'filter 0.15s',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.filter = 'brightness(1.3)')}
          onMouseLeave={(e) => (e.currentTarget.style.filter = 'brightness(1)')}
        >
          + {NODE_TEMPLATES[t].label}
        </button>
      ))}
    </div>
  )
}

export default Toolbar
