// The one page heading for every page the profile drawer opens (owner, 7 Dec:
// "all left panel pages to have same heading and sub heading design").
//
//   eyebrow   — optional small caps above the title ("Masters", "Livestock")
//   title     — the page's name, 20px bold
//   (no subtitle — owner, 7 Dec: "remove subheadings from all pages". Counts and
//    totals belong in the page's own summary box, under the head.)
//   actions   — optional icon buttons on the right
//   children  — tabs or a filter strip that belong to the head, drawn beneath
//
// It never scrolls away with the content: put it as the page's first,
// shrink-0 child. Colours are theme vars, so it reads right in both themes.
export default function PageHeader({ eyebrow, title, actions, children, border = true }) {
  return (
    <div className="shrink-0 px-4 pt-4 pb-3"
      style={{ borderBottom: border ? '1px solid var(--c-border)' : 'none' }}>
      <div className="flex items-center justify-between gap-3 min-h-[40px]">
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[11px] font-semibold uppercase tracking-wider mb-0.5" style={{ color: '#8A9A5B' }}>
              {eyebrow}
            </p>
          )}
          <h1 className="text-[20px] font-bold leading-tight truncate" style={{ color: 'var(--c-text)' }}>{title}</h1>
        </div>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </div>
  )
}
