'use client'

import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Lock } from 'lucide-react'

export function PinModal({
  mode, onSubmit, onClose,
}: {
  mode: 'set' | 'enter'
  onSubmit: (pin: string, setError: (e: string) => void) => void
  onClose: () => void
}) {
  const [digits, setDigits] = useState(['', '', '', ''])
  const [error, setError]   = useState('')
  const refs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ]

  useEffect(() => { refs[0].current?.focus() }, [])

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose])

  const handleDigit = (i: number, raw: string) => {
    const val = raw.replace(/●/g, '').slice(-1)
    if (!/^\d?$/.test(val)) return
    const next = [...digits]
    next[i] = val
    setDigits(next)
    setError('')
    if (val && i < 3) refs[i + 1].current?.focus()
    if (val && i === 3) {
      const pin = next.join('')
      if (pin.length === 4) onSubmit(pin, (msg) => { setError(msg); setDigits(['','','','']); setTimeout(() => refs[0].current?.focus(), 50) })
    }
  }

  const handleKeyDown = (i: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) refs[i - 1].current?.focus()
  }

  return createPortal(
    <div className="fixed inset-0 z-[400] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-surface rounded-3xl shadow-2xl p-8 flex flex-col items-center gap-6 w-full max-w-xs">
        <div className="h-14 w-14 rounded-2xl bg-accent/15 flex items-center justify-center">
          <Lock className="h-6 w-6 text-accent" />
        </div>
        <div className="text-center">
          <p className="text-base font-bold text-ink">
            {mode === 'set' ? 'Set a PIN' : 'Enter PIN'}
          </p>
          <p className="text-xs text-faint mt-1">
            {mode === 'set' ? 'Choose a 4-digit PIN to lock this note' : 'Enter your 4-digit PIN to open this note'}
          </p>
        </div>

        <div className="flex gap-3">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={refs[i]}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={d ? '●' : ''}
              onChange={e => handleDigit(i, e.target.value.replace('●', ''))}
              onKeyDown={e => handleKeyDown(i, e)}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="h-14 w-12 text-center text-xl font-bold text-ink bg-elevated border-2 rounded-xl outline-none transition-all border-line focus:border-accent focus:ring-2 focus:ring-accent/30"
            />
          ))}
        </div>

        {error && <p className="text-xs text-danger -mt-2">{error}</p>}

        <button onClick={onClose} className="text-xs text-faint hover:text-ink transition-colors">Cancel</button>
      </div>
    </div>,
    document.body
  )
}
