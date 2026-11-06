'use client'

import { Box, Boxes, CircleDot, Database, GitBranch, Layers, PanelsTopLeft, Sparkles, Workflow, Zap } from 'lucide-react'

const logos = [
  { label: 'Workspace', icon: PanelsTopLeft, className: 'logo-one' },
  { label: 'Design', icon: CircleDot, className: 'logo-two' },
  { label: 'Team', icon: Boxes, className: 'logo-three' },
  { label: 'Browser', icon: Layers, className: 'logo-four' },
  { label: 'Projects', icon: Workflow, className: 'logo-five' },
  { label: 'Database', icon: Database, className: 'logo-six' },
  { label: 'Git', icon: GitBranch, className: 'logo-seven' },
  { label: 'Box', icon: Box, className: 'logo-eight' },
  { label: 'Automation', icon: Zap, className: 'logo-nine' },
  { label: 'Ideas', icon: Sparkles, className: 'logo-ten' },
]

export function FloatingAppLogos() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="ambient-glow ambient-glow-one" />
      <div className="ambient-glow ambient-glow-two" />
      <div className="logo-stream logo-stream-left">
        {logos.slice(0, 5).map(({ label, icon: Icon, className }) => (
          <div className={`floating-logo ${className}`} key={label}>
            <Icon aria-hidden="true" />
          </div>
        ))}
      </div>
      <div className="logo-stream logo-stream-right">
        {logos.slice(5).map(({ label, icon: Icon, className }) => (
          <div className={`floating-logo ${className}`} key={label}>
            <Icon aria-hidden="true" />
          </div>
        ))}
      </div>
      <div className="logo-stream logo-stream-bottom">
        {logos.slice(2, 8).map(({ label, icon: Icon, className }) => (
          <div className={`floating-logo ${className}`} key={`${label}-bottom`}>
            <Icon aria-hidden="true" />
          </div>
        ))}
      </div>
    </div>
  )
}
