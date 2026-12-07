// The picture a machine or asset shows until it has a photo (17th round,
// suggestion 4: "the Trolly shows a barrel"). The category alone is too coarse
// — "equipment" covers a trolley, a drum and a ladder — so the NAME is read
// first, English or Hindi as typed on a farm, then the category, then a toolbox.
// Same lesson as treeIcon.js: an unknown name gets a neutral icon, never a guess.

const BY_NAME = [
  [/tractor/, '🚜'],
  [/trol+e?y|trali|trailer|buggy/, '🛒'],
  [/harvester|combine/, '🌾'],
  [/rotavator|cultivator|plough|plow|harrow|hal\b|seed ?drill|leveller|leveler|disc|tiller|baler/, '⚙️'],
  [/spray|pichkari/, '🧴'],
  [/pump|motor|submersible|borewell|tube ?well/, '🚰'],
  [/generator|genset|jenrator/, '⚡'],
  [/solar/, '☀️'],
  [/battery|inverter/, '🔋'],
  [/chaff|kutti|cutter|saw|aari/, '🪚'],
  [/grass|lawn|brush ?cutter/, '🌿'],
  [/bike|motorcycle|scooter|splendor|bullet/, '🏍'],
  [/car|jeep|bolero|scorpio|thar|pickup|pick-up/, '🚙'],
  [/truck|tempo|lorry|canter/, '🚛'],
  [/drum|tank|tanki|barrel/, '🛢'],
  [/pipe|hose/, '🪈'],
  [/ladder|seedhi/, '🪜'],
  [/weigh|scale|kanta/, '⚖️'],
  [/cctv|camera/, '📷'],
  [/fan|pankha/, '🌀'],
  [/cooler|ac\b|air ?condition/, '❄️'],
  [/fridge|refrigerator|freezer/, '🧊'],
  [/tv|television/, '📺'],
  [/computer|laptop|printer/, '💻'],
  [/phone|mobile/, '📱'],
  [/chair|table|bed|almirah|cupboard|sofa|charpai|furniture/, '🪑'],
  [/tool|spanner|wrench|kit/, '🧰'],
  [/shed|godown|store ?room/, '🏚'],
]

const BY_CATEGORY = {
  tractor: '🚜', implement: '⚙️', generator: '⚡', engine: '⚙️', trailer: '🛒',
  sprayer: '🧴', water_motor: '🚰', grass_cutter: '🌿', wood_cutter: '🪚',
  vehicle: '🏍', appliance: '🔌', furniture: '🪑', equipment: '🧰', other: '🧰',
}

/** The emoji for a machine/asset, from its name, then its type/category. */
export function assetEmoji(name, category) {
  const n = String(name || '').toLowerCase()
  for (const [re, e] of BY_NAME) if (re.test(n)) return e
  return BY_CATEGORY[category] || '🧰'
}
