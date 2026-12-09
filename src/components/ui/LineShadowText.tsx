import React from 'react';

interface LineShadowTextProps extends React.HTMLAttributes<HTMLSpanElement> {
  children: string;
  shadowColor?: string;
}

export function LineShadowText({
  children,
  shadowColor = 'white',
  className = '',
  ...props
}: LineShadowTextProps) {
  return (
    <span
      style={{ '--shadow-color': shadowColor } as React.CSSProperties}
      className={`relative z-0 inline-flex after:pointer-events-none after:absolute after:left-[0.04em] after:top-[0.04em] after:content-[attr(data-text)] after:bg-[linear-gradient(45deg,transparent_45%,var(--shadow-color)_45%,var(--shadow-color)_55%,transparent_0)] after:-z-10 after:bg-[length:0.06em_0.06em] after:bg-clip-text after:text-transparent after:animate-line-shadow ${className}`}
      data-text={children}
      {...props}
    >
      {children}
    </span>
  );
}
