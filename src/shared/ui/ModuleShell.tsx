import type { ReactNode } from 'react';

export interface ModuleShellProps {
  header?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

/**
 * Standard full-height flex container shared across module and mode views.
 */
export function ModuleShell({
  header,
  children,
  className = '',
  bodyClassName = '',
}: ModuleShellProps) {
  return (
    <div className={`h-full flex flex-col overflow-hidden bg-transparent ${className}`}>
      {header}
      <div className={`flex-1 min-h-0 flex flex-col overflow-hidden ${bodyClassName}`}>
        {children}
      </div>
    </div>
  );
}
