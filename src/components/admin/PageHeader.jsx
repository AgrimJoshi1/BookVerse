// Serif title, a muted line of facts under it, actions on the right, then a rule.
export default function PageHeader({ title, meta, children }) {
  return (
    <header className="adm-head">
      <div>
        <h1>{title}</h1>
        {meta && <p className="adm-meta">{meta}</p>}
      </div>
      {children && <div className="adm-actions">{children}</div>}
    </header>
  );
}
