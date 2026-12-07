// Every form's heading wears an icon (owner, 7 Dec, 17th round: "better icons
// options for all forms in the app with better headings"). Rather than touch
// ~80 call sites, the sheet reads its own TITLE and picks the icon here — a
// form titled "Log Expense" gets the receipt, "Record Harvest" the wheat — so a
// form written next month is covered for free. A caller can still pass `icon`.
//
// Pure: title in, { key, color } out. The key maps to a lucide icon in
// components/SheetIcon.jsx. First matching rule wins, so specific words lead.

const SAGE = '#8A9A5B', AMBER = '#BA7517', RED = '#E24B4A', BLUE = '#4169E1', TEAL = '#2AB5B5', PURPLE = '#8E6BBF'

export const SHEET_ICON_RULES = [
  [/\b(delete|remove|scrap|off farm|revoke)\b/, 'trash', RED],
  [/\b(sell|sale|receipt|revenue|income|money in)\b/, 'cash-in', SAGE],
  [/\b(pay|payment|salary|settle|mark paid)\b/, 'cash-out', AMBER],
  [/\b(expense|bill|purchase|buy)\b/, 'receipt', AMBER],
  [/\b(advance|recover)\b/, 'hand-coins', AMBER],
  [/\b(move money|transfer)\b/, 'transfer', BLUE],
  [/\b(harvest|parchi|supply|yield)\b/, 'wheat', AMBER],
  [/\b(cycle|sow|crop)\b/, 'sprout', SAGE],
  [/\b(plot|boundary|field)\b/, 'plot', SAGE],
  [/\b(tree|planting|sapling)\b/, 'tree', SAGE],
  [/\b(vet|visit|health|checkup|treatment)\b/, 'stethoscope', RED],
  [/\b(animal|herd|bird|pet|livestock|flock|count)\b/, 'paw', AMBER],
  [/\b(issue|diesel|fuel)\b/, 'fuel', BLUE],
  [/\b(stock|item|inventory)\b/, 'boxes', AMBER],
  [/\b(machine|machinery|asset|tractor|equipment)\b/, 'tractor', BLUE],
  [/\b(attendance|work|labour|activity|task)\b/, 'clipboard', SAGE],
  [/\b(staff|worker|person|people|manpower|member|user|login|invite|role|team)\b/, 'user', BLUE],
  [/\b(vendor)\b/, 'truck', TEAL],
  [/\b(buyer|partner|account|khata|opening)\b/, 'landmark', TEAL],
  [/\b(photo|media|video|camera)\b/, 'camera', PURPLE],
  [/\b(farm)\b/, 'home', SAGE],
  [/\b(weather|rain)\b/, 'cloud', BLUE],
  [/\b(filter|view|sort|period|range|month|date)\b/, 'filter', BLUE],
  [/\b(profile)\b/, 'user', SAGE],
]

/** The icon for a sheet titled `title`, or null when nothing matches. */
export function sheetIconFor(title) {
  if (typeof title !== 'string' || !title.trim()) return null
  const t = title.toLowerCase()
  for (const [re, key, color] of SHEET_ICON_RULES) if (re.test(t)) return { key, color }
  return null
}
