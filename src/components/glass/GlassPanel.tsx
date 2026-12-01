import type { ReactNode } from 'react';

interface GlassPanelProps {
  children: ReactNode;
  className?: string;
  strong?: boolean;
}

export function GlassPanel({ children, className = '', strong = false }: GlassPanelProps) {
  return (
    <div
      className={`${strong ? 'glass-panel-strong' : 'glass-panel'} rounded-[22px] ${className}`}
    >
      {children}
    </div>
  );
}
