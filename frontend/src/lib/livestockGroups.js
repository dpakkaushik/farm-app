// The one Livestock page (owner, 7 Dec: "pets birds and animals combined into
// one page … imagine like resources"). Two small rules the page head needs, kept
// here so they are tested rather than buried in the component.

// What sits under each group's name in the switch: a herd and the pets are
// counted by head, a flock by the birds in it (a flock of 120 is not "1").
// `groupOf` is passed in so this stays free of the page's UI module.
export function groupHeadlines(active = [], groupOf) {
  const out = { animals: { value: 0, unit: 'head' }, birds: { value: 0, unit: 'birds' }, pets: { value: 0, unit: 'pets' } }
  for (const l of active) {
    const g = groupOf(l)
    if (!out[g]) continue
    out[g].value += g === 'birds' ? (Number(l.currentCount) || 0) : 1
  }
  for (const g of Object.keys(out)) {
    if (g === 'pets' && out[g].value === 1) out[g].unit = 'pet'
    if (g === 'birds' && out[g].value === 1) out[g].unit = 'bird'
  }
  return out
}

// Quick-filter chips for a money list, one per kind ([key, emoji, label] rows,
// as livestock/ui's EXPENSE_CATS and REVENUE_TYPES are written). A row whose
// kind is not in the list falls under 'other', so no entry escapes every chip.
// The "(closes animal)" note on Sale belongs on the form, not a chip.
export function kindQuick(kinds = [], field) {
  const known = new Set(kinds.map(([k]) => k))
  return kinds.map(([key, emoji, label]) => ({
    key, emoji, label: String(label).replace(/\s*\(.*\)\s*$/, ''),
    test: key === 'other'
      ? r => r[field] === 'other' || !known.has(r[field])
      : r => r[field] === key,
  }))
}

// Which sub-tab a URL's ?tab= lands on, given the group's tab keys. The list tab
// is 'animals' whatever it is called on screen. 'finance' is a pre-split link
// and resolves to the money half the group has; anything unknown → the list.
// Switching group keeps the tab when the new group has it (Pets has no Revenue).
export function resolveTab(keys = [], want) {
  if (keys.includes(want)) return want
  if (want === 'finance') return keys.includes('revenue') ? 'revenue' : 'expenses'
  return 'animals'
}
