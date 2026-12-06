// The icon a tree species wears on its card — matched from its NAME, English or
// local, because a species has no icon column and the owner types names freely
// ("Mango", "आम", "Safeda").
//
// Owner, 7 Dec: every fruit tree wore the same 🍍🍉 placeholder and every timber
// tree a log, so ten cards looked identical. Each known tree now gets its own
// fruit; an unknown fruit tree falls back to 🌳 rather than guessing a fruit —
// a single wrong fruit emoji is what confused him on 21 Aug (a 🍋 read as mango).
//
// Order matters: the first rule whose pattern matches wins, so a specific name
// ("jackfruit") must sit above a word it contains.

const RULES = [
  [/pineapple|ananas|अनानास/i,                     '🍍'],   // above apple and pine
  [/mango|\baam\b|आम/i,                         '🥭'],
  [/guava|amrood|amrud|अमरूद/i,                  '🍐'],
  [/lemon|lime|nimbu|नींबू|kagzi/i,               '🍋'],
  [/orange|kinnow|malta|santra|संतरा|mausambi|mosambi|sweet lime/i, '🍊'],
  [/banana|kela|केला/i,                           '🍌'],
  [/coconut|nariyal|नारियल/i,                      '🥥'],
  [/papaya|papita|पपीता/i,                         '🍈'],
  [/jackfruit|kathal|कटहल/i,                       '🍈'],
  [/pomegranate|anar|अनार/i,                       '🍎'],
  [/apple|seb|सेब/i,                              '🍎'],
  [/litchi|lychee|लीची/i,                          '🍒'],
  [/jamun|जामुन|black ?plum/i,                     '🫐'],
  [/grape|angoor|अंगूर/i,                          '🍇'],
  [/peach|aadu|आड़ू/i,                             '🍑'],
  [/pear|nashpati|नाशपाती/i,                        '🍐'],
  [/cherry/i,                                    '🍒'],
  [/\bber\b|jujube|बेर/i,                          '🍒'],
  [/amla|aonla|gooseberry|आंवला/i,                  '🫒'],
  [/kiwi/i,                                      '🥝'],
  [/date palm|khajur|खजूर|palm/i,                  '🌴'],
  [/bamboo|bans|बांस/i,                            '🎋'],
  [/pine|chir|deodar|cedar/i,                    '🌲'],
  [/eucalyptus|safeda|सफेदा|poplar|teak|sagwan|सागौन|sheesham|shisham|शीशम|mahogany|kadam|arjun|babool|babul|kikar/i, '🌲'],
  [/neem|नीम|peepal|pipal|banyan|bargad|gulmohar/i, '🌳'],
]

/** The emoji for a species: { nameEn, nameLocal, purpose } */
export function treeEmoji(species) {
  const text = `${species?.nameEn || ''} ${species?.nameLocal || ''}`
  for (const [re, icon] of RULES) if (re.test(text)) return icon
  return species?.purpose === 'timber' ? '🪵' : '🌳'
}
