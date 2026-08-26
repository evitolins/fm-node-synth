import React from 'react'
import type { NodeType } from '../types'
import { NODE_TEMPLATES, CATEGORY_ORDER, CATEGORY_LABELS, getNodeColor } from '../lib/nodeTemplates'

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
  onAddNode: (type: NodeType) => void
}

const WIDTH = 240

const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggle, onAddNode }) => {
  return (
    // No overflow:hidden here (unlike the panel below) so the toggle tab,
    // positioned via `left`, stays visible even when the panel collapses to
    // width 0 -- it isn't clipped by its own container.
    <div style={{ position: 'relative', display: 'flex', height: '100%', flexShrink: 0 }}>
      <div
        style={{
          width: collapsed ? 0 : WIDTH,
          height: '100%',
          overflow: 'hidden',
          background: '#1e293b',
          borderRight: collapsed ? 'none' : '1px solid #334155',
          transition: 'width 0.2s ease',
        }}
      >
        <div style={{ width: WIDTH, height: '100%', overflowY: 'auto', padding: '12px 10px' }}>
          {CATEGORY_ORDER.map((cat) => {
            const typesInCategory = (Object.keys(NODE_TEMPLATES) as NodeType[]).filter(
              (t) => NODE_TEMPLATES[t].category === cat
            )
            return (
              <div key={cat} style={{ marginBottom: 14 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: 0.5,
                    textTransform: 'uppercase',
                    color: '#94a3b8',
                    marginBottom: 6,
                    padding: '0 2px',
                  }}
                >
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: getNodeColor(typesInCategory[0]) }} />
                  {CATEGORY_LABELS[cat]}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {typesInCategory.map((t) => (
                    <button
                      key={t}
                      onClick={() => onAddNode(t)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        background: getNodeColor(t) + '22',
                        border: `1px solid ${getNodeColor(t)}`,
                        color: getNodeColor(t),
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
              </div>
            )
          })}
        </div>
      </div>

      <button
        onClick={onToggle}
        title={collapsed ? 'Show node palette' : 'Hide node palette'}
        style={{
          position: 'absolute',
          top: 12,
          left: collapsed ? 0 : WIDTH,
          width: 20,
          height: 32,
          background: '#1e293b',
          border: '1px solid #334155',
          borderLeft: collapsed ? '1px solid #334155' : 'none',
          borderRadius: '0 6px 6px 0',
          color: '#94a3b8',
          cursor: 'pointer',
          fontSize: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 21,
        }}
      >
        {collapsed ? '▶' : '◀'}
      </button>
    </div>
  )
}

export default Sidebar
