import { Plus } from 'lucide-react'

// The one "add a record" button, and where it goes: FIRST under the page head,
// before any list, note or filter (owner, 7 Dec: "make sure buttons [are]
// usually on top of the pages below the headings").
//
// It was a faint dashed outline (25 Aug) and nine hand-copied variants of it in
// Admin; he was "still not happy with the buttons", so it is now the app's
// solid primary — the same sage, height and glow as a form's Save.
export default function AddButton({ onClick, children, className = '', icon: Icon = Plus, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={`btn-primary w-full ${className}`}>
      <Icon size={17} strokeWidth={2.4} /> {children}
    </button>
  )
}
