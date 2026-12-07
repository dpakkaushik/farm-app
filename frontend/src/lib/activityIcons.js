// One icon and one colour per kind of field work (owner, 7 Dec: "better icons
// for activity"). Activity types are rows in `activity_types` — a few built in
// (irrigation, weeding, …) and any number a farm adds ("Land Levelling",
// "Paani", "Ganna Dhulai"). Rather than a lookup by code, which knows nothing
// of a type typed last week, the NAME is read for what the work is, in English
// and the Hindi words a farm actually uses.
//
// Pure: a code or label in, { key, color } out. The key maps to a lucide icon
// in components/ActivityIcon.jsx. First matching rule wins, so the specific
// leads ("Urea spray" is a spray; "seed treatment" too).

export const ACTIVITY_ICON_RULES = [
  ['calendar', '#ec4899', ['events?', 'meeting', 'function', 'puja', 'pooja', 'festival']],
  ['spray',    '#ef4444', ['spray(ing)?', 'pesticides?', 'insecticides?', 'fungicides?', 'herbicides?', 'weedicides?',
                           'dawai', 'dawa', 'dava', 'davai', 'chhidkav', 'chidkav', 'chhidkaav', 'keetnashak', 'seed treatment']],
  ['flask',    '#a855f7', ['fertili[sz]ers?', 'fertili[sz]ing', 'urea', 'dap', 'npk', 'potash', 'mop', 'ssp', 'zinc',
                           'khad', 'khaad', 'manure', 'compost', 'gobar', 'top dressing', 'basal dose']],
  ['water',    '#3b82f6', ['irrigation', 'irrigate', 'water(ing)?', 'pani', 'paani', 'sinchai', 'sichai', 'sinchaai',
                           'tube ?well', 'flood(ing)?', 'drip']],
  ['weed',     '#f97316', ['weed(ing|s)?', 'nirai', 'niraai', 'nidai', 'nidaai', 'gudai', 'gudaai', 'hoeing', 'khurpi']],
  ['harvest',  '#8A9A5B', ['harvest(ing)?', 'katai', 'kataai', 'reaping', 'threshing', 'madai', 'madaai', 'picking', 'tudai', 'todai']],
  ['sow',      '#34d399', ['sow(ing)?', 'seeding', 'plant(ing|ation)?', 'transplant(ing)?', 'ropai', 'ropaai', 'rupai',
                           'buvai', 'buvaai', 'buwai', 'bowai', 'buai', 'nursery', 'beej', 'seeds?', 'sapling']],
  ['tractor',  '#f59e0b', ['plough(ing)?', 'plow(ing)?', 'till(age|ing)', 'jutai', 'jutaai', 'jotai', 'harrow(ing)?',
                           'rotavator', 'cultivator', 'disc(ing)?', 'level(l)?ing', 'puddling', 'leveller', 'tractor']],
  ['prune',    '#14b8a6', ['prun(e|ing)', 'trim(ming)?', 'chhantai', 'chantai', 'chhatai', 'lopping']],
  ['truck',    '#0ea5e9', ['transport', 'load(ing)?', 'unload(ing)?', 'dhulai', 'dhulaai', 'carting', 'trolley', 'delivery']],
  ['feed',     '#a16207', ['feed(ing)?', 'fodder', 'chara', 'chaara', 'graz(e|ing)', 'charai', 'bhusa', 'bhoosa', 'silage']],
  ['clean',    '#64748b', ['clean(ing)?', 'safai', 'safaai', 'clearing', 'sweep(ing)?', 'jhadu']],
  ['repair',   '#64748b', ['repair(s|ing)?', 'maintenance', 'marammat', 'mending', 'fixing', 'fenc(e|ing)', 'service']],
  ['leaf',     '#22c55e', ['intercultur(e|al)', 'crop ops', 'earthing', 'mitti', 'thinning', 'mulch(ing)?']],
].map(([key, color, words]) => [key, color, new RegExp(`\\b(${words.join('|')})\\b`)])

export const OTHER_ACTIVITY = { key: 'other', color: '#6b7280' }

/** 'crop_ops' / 'Land Levelling' / 'Paani' → { key, color }; unknown → 'other'. */
export function activityIconFor(nameOrLabel) {
  const t = String(nameOrLabel ?? '').toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!t) return OTHER_ACTIVITY
  for (const [key, color, re] of ACTIVITY_ICON_RULES) if (re.test(t)) return { key, color }
  return OTHER_ACTIVITY
}

/** An activity_types row → { key, color }: the label is read first, then the code. */
export function activityTypeIcon(type) {
  if (!type) return OTHER_ACTIVITY
  const byLabel = activityIconFor(type.label)
  return byLabel.key !== 'other' ? byLabel : activityIconFor(type.name)
}

/**
 * The emoji a farm chose for its OWN type, or null. Built-in types always wear
 * the mapped icon; a custom type keeps its emoji only if someone picked one —
 * '📋' is the column default (and the add form's), so it means "not chosen".
 */
export function chosenEmoji(type) {
  if (!type || type.isSystem) return null
  const e = String(type.emoji || '').trim()
  return e && e !== '📋' ? e : null
}
