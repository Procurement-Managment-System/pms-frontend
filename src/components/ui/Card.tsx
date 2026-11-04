import type { ReactNode } from 'react';

interface CardProps {
  title: string;
  titleId?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

// Composition lets each feature supply content without changing the shared container.
export function Card({ title, titleId, action, children, className = '' }: CardProps) {
  return (
    <section className={`card ${className}`} aria-labelledby={titleId}>
      <div className="card-heading">
        <h2 id={titleId}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
