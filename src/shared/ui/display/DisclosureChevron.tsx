import { ChevronDown } from 'lucide-react'
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion'

// Arrow of an expandable section; turns over when the section is open.
export default function DisclosureChevron({ open, size = 14, color }: { open: boolean; size?: number; color?: string }) {
  const reduced = usePrefersReducedMotion()
  return (
    <span aria-hidden style={{
      display: 'inline-flex', flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none',
      transition: reduced ? 'none' : 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)',
    }}>
      <ChevronDown size={size} color={color} />
    </span>
  )
}
