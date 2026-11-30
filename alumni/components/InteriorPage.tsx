import type { ReactNode } from "react";
import "./interior.css";

export function InteriorPage({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <main className="interior">
      <div className="interior-wrap">
        <div className="interior-crumb">
          <a href="/">홈</a>
          <span aria-hidden="true">/</span>
          <span>{title}</span>
        </div>
        <header className="interior-heading">
          <div className="interior-eyebrow">{eyebrow}</div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </header>
        {children}
      </div>
    </main>
  );
}
