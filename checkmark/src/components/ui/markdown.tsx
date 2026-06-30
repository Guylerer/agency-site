import { cn } from '@/lib/utils'

interface MarkdownProps {
  text: string
  className?: string
}

// Lightweight inline markdown parser: bold, italic, inline-code
function parseInline(raw: string): React.ReactNode[] {
  const parts: React.ReactNode[] = []
  // Pattern: **bold**, *italic*, `code`
  const re = /(\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`)/g
  let last = 0
  let m: RegExpExecArray | null

  while ((m = re.exec(raw)) !== null) {
    if (m.index > last) parts.push(raw.slice(last, m.index))
    if (m[2] !== undefined) parts.push(<strong key={m.index} className="font-semibold text-ink">{m[2]}</strong>)
    else if (m[3] !== undefined) parts.push(<em key={m.index}>{m[3]}</em>)
    else if (m[4] !== undefined) parts.push(<code key={m.index} className="rounded bg-elevated px-1 py-0.5 font-mono text-[11px]">{m[4]}</code>)
    last = m.index + m[0].length
  }
  if (last < raw.length) parts.push(raw.slice(last))
  return parts
}

export function Markdown({ text, className }: MarkdownProps) {
  const lines = text.split('\n')
  const elements: React.ReactNode[] = []
  let listItems: string[] = []
  let listType: 'ul' | 'ol' | null = null
  let key = 0

  const flushList = () => {
    if (!listItems.length) return
    const Tag = listType === 'ol' ? 'ol' : 'ul'
    elements.push(
      <Tag key={key++} className={cn('my-1 space-y-0.5 pl-4', listType === 'ol' ? 'list-decimal' : 'list-disc')}>
        {listItems.map((item, i) => (
          <li key={i} className="text-sm text-ink leading-relaxed">{parseInline(item)}</li>
        ))}
      </Tag>
    )
    listItems = []
    listType = null
  }

  for (const raw of lines) {
    const line = raw.trimEnd()

    // Unordered list: "- " or "• "
    const ulMatch = line.match(/^[-•*]\s+(.+)/)
    if (ulMatch) {
      if (listType === 'ol') flushList()
      listType = 'ul'
      listItems.push(ulMatch[1])
      continue
    }

    // Ordered list: "1. "
    const olMatch = line.match(/^\d+\.\s+(.+)/)
    if (olMatch) {
      if (listType === 'ul') flushList()
      listType = 'ol'
      listItems.push(olMatch[1])
      continue
    }

    flushList()

    if (line === '') {
      elements.push(<div key={key++} className="h-1" />)
      continue
    }

    // Heading: ### or ## or #
    const h3 = line.match(/^###\s+(.+)/)
    const h2 = line.match(/^##\s+(.+)/)
    const h1 = line.match(/^#\s+(.+)/)
    if (h3) { elements.push(<p key={key++} className="text-sm font-semibold text-ink mt-1">{parseInline(h3[1])}</p>); continue }
    if (h2) { elements.push(<p key={key++} className="text-sm font-bold text-ink mt-1">{parseInline(h2[1])}</p>); continue }
    if (h1) { elements.push(<p key={key++} className="text-sm font-bold text-ink mt-1">{parseInline(h1[1])}</p>); continue }

    elements.push(
      <p key={key++} className="text-sm text-ink leading-relaxed">{parseInline(line)}</p>
    )
  }

  flushList()

  return <div className={cn('space-y-0.5', className)}>{elements}</div>
}
