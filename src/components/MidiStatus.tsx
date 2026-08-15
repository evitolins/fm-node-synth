import React, { useEffect, useState } from 'react'
import type { MidiConnectionStatus } from '../hooks/useMidiInput'

interface MidiStatusProps {
  status: MidiConnectionStatus
  deviceNames: string[]
  lastActivity: number | null
  onConnect: () => void
}

const MidiStatus: React.FC<MidiStatusProps> = ({ status, deviceNames, lastActivity, onConnect }) => {
  const [flash, setFlash] = useState(false)

  // Brief highlight on each incoming message, not a persistent indicator —
  // long enough to be visible, short enough not to look stuck on if MIDI
  // traffic stops.
  useEffect(() => {
    if (lastActivity === null) return
    setFlash(true)
    const t = setTimeout(() => setFlash(false), 150)
    return () => clearTimeout(t)
  }, [lastActivity])

  const color = status === 'connected' ? '#facc15' : '#64748b'

  return (
    <div
      style={{
        position: 'absolute',
        top: 16,
        right: 16,
        zIndex: 20,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        background: '#1e293b',
        padding: '8px 12px',
        borderRadius: 10,
        border: '1px solid #334155',
        boxShadow: '0 4px 15px rgba(0,0,0,0.3)',
        fontSize: 12,
      }}
    >
      {status === 'connected' ? (
        <>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: color,
              boxShadow: flash ? `0 0 6px 2px ${color}` : 'none',
              transition: 'box-shadow 0.1s',
              flexShrink: 0,
            }}
          />
          <span style={{ color: '#cbd5e1' }}>
            {deviceNames.length > 0 ? deviceNames.join(', ') : 'No MIDI devices found'}
          </span>
        </>
      ) : status === 'unsupported' ? (
        <span style={{ color: '#64748b' }}>MIDI not supported in this browser</span>
      ) : (
        <button
          onClick={onConnect}
          style={{
            background: 'transparent',
            border: '1px solid #64748b',
            color: '#94a3b8',
            borderRadius: 6,
            padding: '4px 10px',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {status === 'denied' ? 'MIDI access denied — Retry' : 'Connect MIDI'}
        </button>
      )}
    </div>
  )
}

export default MidiStatus
