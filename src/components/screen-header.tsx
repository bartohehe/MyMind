import type { ReactNode } from 'react';

/** Nagłówek sekcji z makiet: przekrzywiony kolorowy kafelek, tytuł, podtytuł, akcja. */
export function ScreenHeader({
  title,
  sub,
  tile,
  icon,
  action,
}: {
  title: string;
  sub?: ReactNode;
  tile: string;
  icon: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div className="page-head-main">
        <span aria-hidden="true" className="page-tile" style={{ background: tile }}>
          {icon}
        </span>
        <div>
          <h1 className="page-title">{title}</h1>
          {sub ? <p className="page-sub">{sub}</p> : null}
        </div>
      </div>
      {action}
    </header>
  );
}
