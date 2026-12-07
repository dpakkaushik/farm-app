import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import maplibregl from 'maplibre-gl'
import { useMapStore, useAppStore } from '../store'
import { useTreeStore } from '../store/trees'
import { useAuthStore, isAdmin } from '../store/auth'
import { farmApi } from '../api/client'
import SetupChecklist from '../components/SetupChecklist'
import useWeather from '../hooks/useWeather'
import useBackClose from '../hooks/useBackClose'
import { weatherEmoji } from '../lib/weather'
import { cycleClock } from '../lib/harvestWindow'
import { cropGroups, farmTotals, divideGroups, treesOnPlot, treePosition, TREE_SIDES, farmAreaLabel } from '../lib/fieldSummary'
import { treeEmoji } from '../lib/treeIcon'
import { scaleBar } from '../lib/plotThumb'
import { pickView, readLocalView, writeLocalView } from '../lib/mapState'
import WeatherSheet from '../components/WeatherSheet'
import { isActive, speciesEmoji, animalLabel } from './livestock/ui'
import {
  X, Layers, Upload, Navigation,
  Eye, EyeOff, CheckCircle2, Clock,
  Sprout, ChevronRight, Camera,
  SlidersHorizontal, Plus, Minus, ChevronLeft,
  CalendarClock, Timer, Wallet, Wheat, IndianRupee, TreePine, PawPrint, Images, LandPlot, Users,
  MapPin, ChevronUp, ChevronDown,
} from 'lucide-react'

// ── Farm infrastructure (boundary outline + internal channel) ─────────────────
const FARM_CENTER  = [80.486362, 28.506379]
const FARM_CORNERS = [
  [80.482547, 28.510693], [80.488867, 28.510693],
  [80.488867, 28.504516], [80.482547, 28.504516],
]
const FARM_BOUNDARY_COORDS = [
  [80.482547, 28.504776], [80.485826, 28.504895], [80.487267, 28.504516],
  [80.487576, 28.505198], [80.487904, 28.505692], [80.488046, 28.506401],
  [80.488300, 28.507260], [80.488683, 28.508280], [80.488867, 28.508690],
  [80.487427, 28.509529], [80.485695, 28.510693], [80.485181, 28.509989],
  [80.484559, 28.509254], [80.484074, 28.508626], [80.483392, 28.507822],
  [80.484410, 28.507288], [80.483943, 28.506615], [80.483410, 28.505902],
  [80.482547, 28.504776],
]

// ── Build GeoJSON polygon — prefers stored geo_polygon, falls back to 4-point cols ─
function buildPolygonFromPoints(p) {
  // Use stored geo_polygon (drawn on map) if available
  if (p.geo_polygon) {
    const g = p.geo_polygon
    if (g.type === 'Feature')  return g
    if (g.type === 'Polygon')  return { type: 'Feature', geometry: g }
    if (g.geometry)            return { type: 'Feature', geometry: g.geometry }
  }
  // Fall back to individual point columns
  const pts = [
    [parseFloat(p.point_a_lng), parseFloat(p.point_a_lat)],
    [parseFloat(p.point_b_lng), parseFloat(p.point_b_lat)],
    [parseFloat(p.point_c_lng), parseFloat(p.point_c_lat)],
    [parseFloat(p.point_d_lng), parseFloat(p.point_d_lat)],
  ]
  if (pts.some(([lng, lat]) => isNaN(lng) || isNaN(lat))) return null
  return {
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [[...pts, pts[0]]] },
  }
}

// ── Color helpers (driven by crop.color from DB) ───────────────────────────────
function hexToRgba(hex, alpha) {
  if (!hex) return `rgba(138,154,91,${alpha})`
  if (hex.startsWith('rgba')) return hex.replace(/[\d.]+\)$/, `${alpha})`)
  if (hex.startsWith('rgb(')) return hex.replace('rgb(', 'rgba(').replace(')', `,${alpha})`)
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

const getFillColor    = (p) => (!p.current_crop || p.stage === 'fallow') ? 'rgba(0,0,0,0)' : hexToRgba(p.crop_color, 0.55)
const getOutlineColor = (p) => {
  if (!p.current_crop || p.stage === 'fallow') return 'rgba(200,200,200,0.45)'
  if (p.isMixed)                               return 'rgba(255,255,255,0.95)'
  if (p.health_status === 'concern')           return '#E24B4A'
  if (p.stage === 'harvest_ready')             return '#ffffff'
  return hexToRgba(p.crop_color, 0.9)
}

function createHatchCanvas() {
  const size   = 12
  const canvas = document.createElement('canvas')
  canvas.width = size; canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, size, size)
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'
  ctx.lineWidth   = 2
  for (let i = -size; i <= 2 * size; i += 6) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + size, size); ctx.stroke()
  }
  // ImageData, not the canvas element. map.addImage() takes ImageData /
  // HTMLImageElement / ImageBitmap and throws on anything else — and a throw here
  // aborts the rest of the layer setup, which is how the tree dots spent two
  // sessions never being added to the map at all.
  return ctx.getImageData(0, 0, size, size)
}

// Fruit vs timber, told by shape as well as colour — a round canopy against a
// conifer. At 11px on a satellite photo, colour alone is not a distinction anyone
// can rely on; the silhouette is what actually reads.
const FRUIT_ICON =
  `<svg width="12" height="14" viewBox="0 0 10 12" style="display:block;flex-shrink:0"><circle cx="5" cy="4" r="3.7" fill="#4ADE80" stroke="rgba(0,0,0,0.55)" stroke-width="0.6"/><rect x="4.2" y="6.6" width="1.6" height="5" rx="0.6" fill="#4ADE80"/></svg>`
const TIMBER_ICON =
  `<svg width="12" height="14" viewBox="0 0 10 12" style="display:block;flex-shrink:0"><path d="M5 0.6 8.8 7.2 1.2 7.2Z" fill="#C08B4A" stroke="rgba(0,0,0,0.55)" stroke-width="0.6" stroke-linejoin="round"/><rect x="4.2" y="7" width="1.6" height="4.6" rx="0.6" fill="#C08B4A"/></svg>`

function getCentroid(feature) {
  const coords = feature?.geometry?.coordinates?.[0]
  if (!coords || coords.length < 2) return null
  const n = coords.length - 1
  let x = 0, y = 0
  for (let i = 0; i < n; i++) { x += coords[i][0]; y += coords[i][1] }
  return [x / n, y / n]
}

const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']

// ── Compute today's date once per render ──────────────────────────────────────
const todayDate = () => { const d = new Date(); d.setHours(0,0,0,0); return d }

export default function Field() {
  const mapContainer = useRef(null)
  const map          = useRef(null)
  const saveTimer    = useRef(null)
  const pendingSave  = useRef(null)
  const markersRef   = useRef([])

  const { zoom, center, bearing, pitch, setMapState, overlay, setOverlay } = useMapStore()
  const { cropCycles, cropMaster, activities, issues, labourLogs, plots, livestockMaster } = useAppStore()
  const { activeFarm, activeFarmId } = useAuthStore()
  const location = useLocation()
  const navigate = useNavigate()
  const [showNewFarmBanner, setShowNewFarmBanner] = useState(false)
  useEffect(() => {
    if (new URLSearchParams(location.search).get('newFarm') === '1') setShowNewFarmBanner(true)
  }, [location.search])

  // The selection is a plot *id*, not a plot object.
  //
  // It used to hold the object parsed out of the clicked map feature, which meant
  // the open card was a snapshot: tapping a second plot while it was open left the
  // first plot's name and numbers on screen, and logging an activity didn't change
  // anything the card showed. Keeping the id and looking the plot up in livePlots
  // on every render fixes both — the card is always the live row.
  const [selectedPlotId, setSelectedPlotId]     = useState(null)
  const [showCoordPanel, setShowCoordPanel]     = useState(false)
  const [showOverlayPanel, setShowOverlayPanel] = useState(false)
  const [toolsOpen, setToolsOpen]               = useState(false)
  const [coordInput, setCoordInput]             = useState({ lat: '', lng: '' })
  const [overlayOpacity, setOverlayOpacity]     = useState(overlay?.opacity ?? 0.7)
  const [overlayVisible, setOverlayVisible]     = useState(true)
  const [uploading, setUploading]               = useState(false)
  const [currentZoom, setCurrentZoom]           = useState(zoom)
  const [centreLat, setCentreLat]               = useState(null)   // for our own scale bar
  const [keyOpen, setKeyOpen]                   = useState(false)  // the bottom-left map key
  // Shared with the Today header — one fetch, one set of code→emoji maps.
  const { current: weather, daily: forecast, hourly, lat: wxLat, lon: wxLon } = useWeather(activeFarm?.map_state?.center)
  const [weatherOpen, setWeatherOpen] = useState(false)
  const [cropPanelOpen,   setCropPanelOpen]   = useState(false)

  const todayStr = new Date().toISOString().slice(0, 10)
  const { totalWorkers: todayWorkers, fieldCount: todayFields } = useMemo(() => {
    const todays = activities.filter(a => a.date === todayStr)
    const namedIds = new Set()
    let outside = 0
    const plotIds = new Set()
    todays.forEach(a => {
      ;(a.regularWorkerIds || []).forEach(id => namedIds.add(id))
      outside += a.outsideLabourCount || 0
      if (a.plotId) plotIds.add(a.plotId)
    })
    return { totalWorkers: namedIds.size + outside, fieldCount: plotIds.size }
  }, [activities, todayStr])

  // ── Compute live plot data — only plots with all 4 GPS points set in DB ────────
  const livePlots = useMemo(() => {
    const today    = todayDate()
    const todayStr = new Date().toISOString().slice(0, 10)

    return plots.map(p => {
      const geoPolygon = buildPolygonFromPoints(p)
      if (!geoPolygon) return null

      const activeCycles = cropCycles.filter(c => c.status === 'active' && c.plotId === p.id)
      const todayActs    = activities.filter(a =>
        a.date === todayStr &&
        (a.plotId === p.id || activeCycles.some(c => a.cropCycleId === c.id))
      )
      const todayNote   = todayActs[0]?.notes || null
      const uniqueTypes = [...new Set(todayActs.map(a => a.type).filter(Boolean))]
      const subLabel    = uniqueTypes.length > 0
        ? uniqueTypes.map(t => t.charAt(0).toUpperCase() + t.slice(1)).join(' + ')
        : null

      if (activeCycles.length === 0) {
        return {
          id: p.id, label: p.name || '', sub_label: subLabel || '',
          acres: Number(p.area_acres) || 0, geo_polygon: geoPolygon,
          stage: 'fallow', health_status: 'fallow', current_crop: null, crop_color: null,
          isMixed: false, mixedCycles: [],
          days_since_sow: null, days_to_harvest: null, season_cost: 0, progress_pct: 0,
          today_task: subLabel || null, today_note: todayNote, next_task: null, last_task: null,
        }
      }

      // Per-cycle computed data
      const cycleData = activeCycles.map(cycle => {
        const crop         = cropMaster.find(c => c.id === cycle.cropId)
        // Same clock as the Harvest screen — the cycle's own date, not the crop's.
        const clock        = cycleClock(cycle, crop, today)
        const daysSinceSow  = clock.daysSown
        const totalDays     = clock.totalDays
        const windowOpenDay = clock.windowOpenDay
        const daysToWindow  = Math.max(0, clock.daysToWindow)
        const isReady       = clock.isReady
        const progressPct   = clock.pct
        const acres         = cycle.acres || Number(p.area_acres) || 0
        const inputCost     = issues.filter(i => i.cropCycleId === cycle.id).reduce((s, i) => s + (i.totalCost || 0), 0)
        const lCost         = labourLogs.filter(l => l.cropCycleId === cycle.id).reduce((s, l) => s + (l.totalCost || 0), 0)
        // Pre-go-live spend on a standing crop — counted so this card agrees
        // with the Ledger's P&L for the same cycle.
        const openCost      = cycle.openingCost || 0
        return {
          cycleId:     cycle.id,
          cropId:      cycle.cropId,
          cropName:    crop?.name || 'Unknown',
          cropEmoji:   crop?.emoji || '🌾',
          cropColor:   crop?.color || '#8A9A5B',
          sowDate:     cycle.sowDate,
          daysSinceSow,
          totalDays,
          windowOpenDay,
          daysToWindow,
          isReady,
          progressPct,
          acres,
          seasonCost:  inputCost + lCost + openCost,
          estYield:    crop ? Math.round(acres * (crop.yieldPerAcre || 0)) : 0,
          estRevenue:  crop ? Math.round(acres * (crop.yieldPerAcre || 0) * (crop.pricePerQtl || 0)) : 0,
        }
      })

      const isMixed  = cycleData.length > 1
      // Primary = longest-duration crop (sugarcane takes precedence over mustard)
      const primary  = cycleData.reduce((a, b) => (a.totalDays >= b.totalDays ? a : b))
      const acres    = Number(p.area_acres) || 0

      let stage = 'growing'
      if (primary.isReady)                  stage = 'harvest_ready'
      else if (primary.daysToWindow <= 14)  stage = 'pre_harvest'
      if (isMixed)                          stage = 'mixed'

      const totalCost  = cycleData.reduce((s, c) => s + c.seasonCost, 0)
      const totalYield = cycleData.reduce((s, c) => s + c.estYield, 0)
      const totalRev   = cycleData.reduce((s, c) => s + c.estRevenue, 0)

      const allCycleIds = activeCycles.map(c => c.id)
      const cycleActs   = activities
        .filter(a => allCycleIds.includes(a.cropCycleId))
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      const lastAct  = cycleActs[0]
      const last_task = lastAct ? {
        label:    lastAct.notes || lastAct.type,
        days_ago: Math.max(0, Math.floor((today - new Date(lastAct.date)) / 86400000)),
      } : null

      return {
        id:              p.id,
        cycle_id:        primary.cycleId,
        label:           p.name,
        sub_label:       subLabel || '',
        crop_emoji:      primary.cropEmoji,
        acres,
        geo_polygon:     geoPolygon,
        stage,
        health_status:   'good',
        current_crop:    isMixed ? cycleData.map(c => c.cropName).join(' + ') : primary.cropName,
        crop_color:      primary.cropColor,
        isMixed,
        mixedCycles:     cycleData,
        days_since_sow:  primary.daysSinceSow,
        days_to_harvest: primary.daysToWindow,
        season_cost:     totalCost,
        progress_pct:    primary.progressPct,
        est_yield_qtl:   totalYield,
        est_revenue:     totalRev,
        today_task:      subLabel || null,
        today_note:      todayNote,
        next_task:       null,
        last_task,
      }
    }).filter(Boolean)
  }, [plots, cropCycles, cropMaster, activities, issues, labourLogs])

  // Looked up fresh on every render rather than stored, so the open card follows
  // the data: tap a second plot and it swaps, log an activity and it updates.
  const selectedPlot = selectedPlotId ? livePlots.find(p => p.id === selectedPlotId) : null

  // ── Active Crops panel — lib/fieldSummary ──────────────────────────────────
  const cropSummary = useMemo(() => cropGroups(livePlots), [livePlots])
  const totals      = useMemo(() => farmTotals(livePlots), [livePlots])

  const stageLegend = useMemo(() => {
    const seen  = new Set()
    const items = []
    let hasMixed = false
    livePlots.forEach(p => {
      if (p.isMixed) { hasMixed = true; return }
      if (p.current_crop && !seen.has(p.current_crop)) {
        seen.add(p.current_crop)
        items.push({ label: p.current_crop, color: hexToRgba(p.crop_color || '#8A9A5B', 0.55), isMixed: false })
      }
    })
    if (hasMixed) items.push({ label: 'Mixed Crop', color: null, isMixed: true })
    items.push({ label: 'Fallow / Empty', color: 'rgba(136,135,128,0.30)', isMixed: false })
    return items
  }, [livePlots])

  // ── Map init ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (map.current) return
    const STYLE = {
      version: 8,
      glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
      sources: {
        'esri-satellite': { type:'raster', tiles:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize:256, maxzoom:19 },
        'esri-labels':    { type:'raster', tiles:['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'], tileSize:256, maxzoom:19 },
      },
      layers: [
        { id:'satellite', type:'raster', source:'esri-satellite' },
        { id:'labels',    type:'raster', source:'esri-labels', paint:{ 'raster-opacity':0.85 } },
      ],
    }
    // Open on the active farm's saved centre when it has one, so a new farm never
    // even briefly shows the demo farm's location. The store default (a neutral
    // India view) is used only until the owner sets a centre.
    // Open AT the view he left — this device's last view first, else the farm's
    // saved one — and never fly in from somewhere else (lib/mapState pickView).
    const { activeFarmId: openFarmId, activeFarm: openFarm } = useAuthStore.getState()
    const view = pickView(readLocalView(openFarmId), openFarm?.map_state)
    map.current = new maplibregl.Map({ container: mapContainer.current, style: STYLE,
      center: view?.center || center, zoom: view?.zoom ?? zoom,
      bearing: view ? view.bearing : bearing, pitch: view ? view.pitch : pitch, attributionControl: false })
    map.current.addControl(new maplibregl.AttributionControl({ compact:true }), 'bottom-right')
    // No MapLibre ScaleControl: its white "300 km" box was the odd one out among
    // the map's glass chrome. The map key draws the scale itself (lib/plotThumb).
    map.current.on('load', () => {
      setCurrentZoom(map.current.getZoom()); setCentreLat(map.current.getCenter().lat)
      addPlotLayers()
      if (overlay) addOverlayLayer(overlay)
    })
    map.current.on('moveend', () => {
      const z = map.current.getZoom(), c = map.current.getCenter()
      setCurrentZoom(Math.round(z * 10) / 10)
      setCentreLat(c.lat)
      const state = { zoom:z, center:[c.lng,c.lat], bearing:map.current.getBearing(), pitch:map.current.getPitch() }
      setMapState(state)
      // Bind the position to the farm it was captured on. Read now, not in the
      // timer: a farm switch or delete inside the next second would otherwise
      // write this farm's coordinates onto a different farm's row.
      const capturedFarmId = useAuthStore.getState().activeFarmId
      writeLocalView(capturedFarmId, state)
      clearTimeout(saveTimer.current)
      pendingSave.current = () => useAuthStore.getState().saveActiveFarmMapState(state, capturedFarmId)
      saveTimer.current = setTimeout(() => { const f = pendingSave.current; pendingSave.current = null; f?.() }, 1000)
    })
    return () => {
      // Leaving Field inside the debounce used to DROP the save — the map then
      // reopened where it was a move earlier. Flush it instead.
      clearTimeout(saveTimer.current)
      const f = pendingSave.current; pendingSave.current = null; f?.()
      markersRef.current.forEach(m => m.remove()); map.current?.remove(); map.current = null
    }
  }, [])

  // Fly to farm location when active farm changes.
  useEffect(() => {
    if (!map.current) return
    // Belt and braces with the store's own guard: a save captured on the farm we
    // are leaving must not land on the one we are arriving at.
    clearTimeout(saveTimer.current); pendingSave.current = null
    const v = pickView(readLocalView(activeFarmId), activeFarm?.map_state)
    if (!v) return
    // jumpTo, not flyTo: the farm's own view, at once (a no-op on first mount).
    map.current.jumpTo(v)
  }, [activeFarmId])

  // Refresh map polygons + labels whenever live data changes
  useEffect(() => {
    if (map.current?.getSource('plots')) {
      refreshPlotLayers(livePlots)
      refreshLabels(livePlots)
    }
  }, [livePlots])

  // ── Trees ───────────────────────────────────────────────────────────────────
  const treeSpecies   = useTreeStore(s => s.species)
  const treePlantings = useTreeStore(s => s.plantings)
  const loadTrees     = useTreeStore(s => s.load)

  useEffect(() => { loadTrees().catch(() => {}) }, [activeFarmId])

  // Trees per plot: one icon and a count, on the plot's label.
  //
  // There was a dot per tree here for a while — a synthesized point for each of the
  // 1,657 eucalyptus in Plot A. It was honest about where trees are and useless to
  // look at: a wash of speckle that buried the map without telling you anything you
  // could act on. The count is the fact worth showing, and the plot is the unit it
  // belongs to.
  const treeByPlot = useMemo(() => {
    const speciesById = Object.fromEntries(treeSpecies.map(s => [s.id, s]))
    const acc = {}
    for (const p of treePlantings) {
      if (!p.plotId || !p.count) continue
      const sp = speciesById[p.speciesId]
      const e = acc[p.plotId] || (acc[p.plotId] = { total: 0, fruit: 0, timber: 0, names: [] })
      e.total += p.count
      if (sp?.purpose === 'timber') e.timber += p.count
      else                          e.fruit  += p.count
      if (sp) e.names.push(`${sp.nameEn || sp.nameLocal} ${p.count}`)
    }
    return acc
  }, [treePlantings, treeSpecies])

  // ── Livestock per plot ──────────────────────────────────────────────────────
  // Who is standing on which field. livestock_master.plot_id arrived in migration
  // 0021; before that an animal record had no link to land at all.
  //
  // Named animals collapse by species — three buffalo are one line reading
  // "Buffalo · Rani, Kali, Nimmi" — while a flock stays its own line, because a
  // flock is a headcount and not a name. Closed accounts (sold, deceased,
  // rehomed) are excluded: a plot shows working stock, not history.
  const livestockByPlot = useMemo(() => {
    const acc = {}
    for (const l of livestockMaster) {
      if (!l.plotId || !isActive(l)) continue
      const e = acc[l.plotId] || (acc[l.plotId] = { head: 0, birds: 0, herd: {}, flocks: [] })
      if (l.trackingMode === 'count') {
        const n = l.currentCount || 0
        e.birds += n
        e.flocks.push({ id: l.id, emoji: speciesEmoji(l), name: animalLabel(l) || 'Flock', count: n })
      } else {
        e.head += 1
        const key = (l.species || 'animal').toLowerCase()
        const g = e.herd[key] || (e.herd[key] = { emoji: speciesEmoji(l), label: key, names: [] })
        g.names.push(animalLabel(l) || '—')
      }
    }
    return acc
  }, [livestockMaster])

  const treeTotals = useMemo(() => {
    const t = Object.values(treeByPlot).reduce(
      (a, e) => ({ fruit: a.fruit + e.fruit, timber: a.timber + e.timber }), { fruit: 0, timber: 0 }
    )
    return { ...t, total: t.fruit + t.timber }
  }, [treeByPlot])

  // Labels are drawn from the map's load handler too, so the same ref trick applies.
  const treeByPlotRef = useRef(treeByPlot)
  useEffect(() => {
    treeByPlotRef.current = treeByPlot
    if (map.current?.getSource('plots')) refreshLabels(livePlots)
  }, [treeByPlot])

  const addPlotLayers = () => {
    map.current.addSource('farm-boundary', { type:'geojson', data:{
      type:'Feature', geometry:{ type:'Polygon', coordinates:[FARM_BOUNDARY_COORDS] }
    }})
    map.current.addLayer({ id:'farm-boundary-line', type:'line', source:'farm-boundary',
      paint:{ 'line-color':'#ffffff', 'line-width':2.5, 'line-opacity':0.55, 'line-dasharray':[4,3] }
    })
    map.current.addSource('plots', { type:'geojson', data:{ type:'FeatureCollection', features:[] } })
    map.current.addLayer({ id:'plot-fill',    type:'fill',   source:'plots', paint:{ 'fill-color':['get','color'], 'fill-opacity':1 } })
    map.current.addLayer({ id:'plot-outline', type:'line',   source:'plots', paint:{ 'line-color':['get','outline'], 'line-width':1.8, 'line-opacity':0.95 } })
    // Trees are drawn as a badge on the plot label, not as a layer — see treeByPlot.
    //
    // Diagonal stripe overlay for mixed-crop plots. Purely decorative, and it lives
    // last and inside a try: nothing else on this map should ever die with it.
    // (It threw for months on a raw <canvas>, and took the layers below it down.)
    try {
      map.current.addImage('mixed-hatch', createHatchCanvas())
      map.current.addLayer({ id:'plot-hatch', type:'fill', source:'plots',
        filter: ['==', ['get', 'is_mixed'], true],
        paint:  { 'fill-pattern': 'mixed-hatch' },
      })
    } catch (_) {}
    // labels rendered as HTML markers — no glyph server dependency
    map.current.on('click', 'plot-fill', (e) => {
      const id = e.features[0]?.properties?.id
      if (id) setSelectedPlotId(id)
    })
    map.current.on('mouseenter', 'plot-fill', () => { map.current.getCanvas().style.cursor = 'pointer' })
    map.current.on('mouseleave', 'plot-fill', () => { map.current.getCanvas().style.cursor = '' })
    refreshPlotLayers(livePlots)
    refreshLabels(livePlots)
  }

  const refreshLabels = (plotData) => {
    markersRef.current.forEach(m => m.remove())
    markersRef.current = []
    if (!map.current) return
    plotData.forEach(p => {
      if (!p.geo_polygon) return
      const center = getCentroid(p.geo_polygon)
      if (!center) return
      const el = document.createElement('div')
      el.style.pointerEvents = 'none'
      el.style.textAlign = 'center'
      const t = treeByPlotRef.current[p.id]
      const seg = (icon, n, color) =>
        `<span style="display:inline-flex;align-items:center;gap:3px">${icon}<span style="color:${color};font-size:11px;font-weight:700;font-family:system-ui,sans-serif;line-height:1.3">${n.toLocaleString('en-IN')}</span></span>`
      const parts = t
        ? [ t.fruit  ? seg(FRUIT_ICON,  t.fruit,  '#86EFAC') : '',
            t.timber ? seg(TIMBER_ICON, t.timber, '#E0B080') : '' ].filter(Boolean)
        : []
      const treeBadge = parts.length
        ? `<div style="margin-top:2px;display:inline-flex;align-items:center;gap:5px;background:rgba(0,0,0,0.72);border:1px solid rgba(255,255,255,0.22);border-radius:999px;padding:1.5px 7px">${parts.join('<span style="width:1px;height:9px;background:rgba(255,255,255,0.2)"></span>')}</div>`
        : ''
      el.innerHTML = `<div style="white-space:nowrap"><div style="background:rgba(0,0,0,0.6);border-radius:6px;padding:2px 6px;border:1px solid rgba(255,255,255,0.18)"><span style="color:#fff;font-size:12px;font-weight:700;font-family:system-ui,sans-serif;display:block;line-height:1.3;text-shadow:0 1px 3px rgba(0,0,0,1)">${p.label}</span>${p.sub_label ? `<span style="color:rgba(255,255,255,0.82);font-size:10px;font-family:system-ui,sans-serif;display:block;line-height:1.2;text-shadow:0 1px 2px rgba(0,0,0,1)">${p.sub_label}</span>` : ''}</div>${treeBadge}</div>`
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat(center)
        .addTo(map.current)
      markersRef.current.push(marker)
    })
  }

  const refreshPlotLayers = (plotData) => {
    if (!map.current?.getSource('plots')) return
    const features = plotData.filter(p => p.geo_polygon).map(p => ({
      ...p.geo_polygon,
      properties: {
        id:         p.id,          // the card looks the rest up live off this
        label:      p.label,
        crop_short: p.sub_label || '',
        emoji:      p.crop_emoji || '',
        color:      getFillColor(p),
        outline:    getOutlineColor(p),
        is_mixed:   p.isMixed || false,
      },
    }))
    map.current.getSource('plots').setData({ type:'FeatureCollection', features })
  }

  // ── Overlay ────────────────────────────────────────────────────────────────
  const addOverlayLayer = (cfg) => {
    if (!map.current) return
    try { if (map.current.getLayer('plot-overlay')) map.current.removeLayer('plot-overlay'); if (map.current.getSource('plot-overlay')) map.current.removeSource('plot-overlay') } catch (_) {}
    map.current.addSource('plot-overlay', { type:'image', url:cfg.storageUrl, coordinates:cfg.coordinates })
    map.current.addLayer({ id:'plot-overlay', type:'raster', source:'plot-overlay', paint:{ 'raster-opacity':cfg.opacity } }, 'plot-fill')
  }
  const updateOverlayOpacity = (val) => { setOverlayOpacity(val); if (map.current?.getLayer('plot-overlay')) map.current.setPaintProperty('plot-overlay','raster-opacity',val) }
  const toggleOverlayVisibility = () => { const next = !overlayVisible; setOverlayVisible(next); if (map.current?.getLayer('plot-overlay')) map.current.setLayoutProperty('plot-overlay','visibility',next?'visible':'none') }
  const loadFarmLayout = () => { const cfg = { storageUrl:'/layout.png', coordinates:FARM_CORNERS, opacity:overlayOpacity }; setOverlay(cfg); addOverlayLayer(cfg) }
  const removeOverlay = () => { setOverlay(null); try { if (map.current?.getLayer('plot-overlay')) map.current.removeLayer('plot-overlay'); if (map.current?.getSource('plot-overlay')) map.current.removeSource('plot-overlay') } catch (_) {} }
  const handleOverlayUpload = async (e) => {
    const file = e.target.files[0]; if (!file) return; setUploading(true)
    try { const cfg = { storageUrl:URL.createObjectURL(file), coordinates:FARM_CORNERS, opacity:overlayOpacity }; setOverlay(cfg); addOverlayLayer(cfg) }
    finally { setUploading(false); e.target.value='' }
  }

  const flyToCoords = (e) => {
    e.preventDefault()
    const lat = parseFloat(coordInput.lat), lng = parseFloat(coordInput.lng)
    if (isNaN(lat) || isNaN(lng)) return
    map.current.flyTo({ center:[lng,lat], zoom:map.current.getZoom(), essential:true })
  }
  const zoomIn  = () => map.current?.zoomIn({ duration:300 })
  const zoomOut = () => map.current?.zoomOut({ duration:300 })

  // Folding the tools away takes their panels with them: a panel left open with
  // no visible button behind it reads as a bug.
  const toggleTools = () => setToolsOpen(open => {
    if (open) { setShowCoordPanel(false); setShowOverlayPanel(false) }
    return !open
  })

  // The add door. Admin - Plots owns the two-step flow (details, then the
  // full-screen boundary map); ?new=1 opens step 1 on arrival so this is one
  // tap, not three. Only admins can write plots, so only they see it.
  const canAddPlot = isAdmin(activeFarm?.role)
  // Opens Masters → Plots INSIDE the drawer, step 1 already open (12th round).
  const goAddPlot  = () => navigate('/admin?tab=Plots&new=1')

  return (
    <div className="relative w-full h-full">
      <div ref={mapContainer} className="absolute inset-0" />

      {/* New-farm welcome banner + mid-year setup card, stacked */}
      <div className="absolute top-[calc(var(--topbar-h)+12px)] left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex flex-col gap-2"
        style={{ width: 'calc(100% - 24px)', maxWidth: '420px' }}>
        {showNewFarmBanner && (
          <div style={{ background: '#8A9A5B', borderRadius: '12px', padding: '12px 14px', boxShadow: '0 4px 20px rgba(0,0,0,0.25)', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
            <span style={{ fontSize: '22px', lineHeight: 1 }}>🎉</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#fff', marginBottom: '2px' }}>Farm created! Now add your first plot.</div>
              <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.8)', lineHeight: 1.4 }}>
                Go to <strong>Admin → Fields</strong> to draw plot boundaries on this map.
              </div>
              <button
                onClick={() => { setShowNewFarmBanner(false); navigate('/admin') }}
                style={{ marginTop: '8px', padding: '6px 14px', border: 'none', borderRadius: '7px', background: '#fff', color: '#8A9A5B', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
              >
                Add First Plot →
              </button>
            </div>
            <button onClick={() => setShowNewFarmBanner(false)}
              style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.7)', fontSize: '18px', cursor: 'pointer', lineHeight: 1, padding: 0 }}>
              ×
            </button>
          </div>
        )}
        <SetupChecklist />
      </div>

      {/* ── Head, top-left: the farm, you, the weather (owner, 7 Dec: "farm
          heading should also be in fields on top left with user name and
          weather"). The old "🌾 Hi Jishnu · Farm" pill and the "z 15.0" zoom
          badge are gone. Dark glass in both themes — it sits on a satellite
          photo, not on the app's background. Tap the weather for the sheet. */}
      <div className="absolute top-[calc(var(--topbar-h)+12px)] left-3 z-30 pointer-events-auto" style={{ maxWidth: 'calc(100% - 76px)' }}>
        <div className="map-glass rounded-2xl flex items-center gap-1 pl-3.5 pr-1.5 py-1.5">
          <div className="min-w-0 pr-1">
            <p className="text-[15px] font-bold text-white truncate leading-tight">{activeFarm?.farm_name || activeFarm?.name || 'Farm'}</p>
            {/* Area spelled out, from the farm's own figure, else its plots'
                (owner, 7 Dec: "area written properly … name can be removed"). */}
            <p className="text-[12px] text-white/75 truncate leading-tight mt-0.5 tabular-nums">
              {farmAreaLabel(activeFarm?.total_acres, plots)}
              {todayWorkers > 0 ? ` · ${todayWorkers} at work` : ''}
            </p>
          </div>
          {weather && (
            <button onClick={() => setWeatherOpen(true)} aria-label="Weather"
              className="shrink-0 flex items-center gap-1 h-10 pl-2 pr-2.5 rounded-xl"
              style={{ background: 'rgba(255,255,255,0.12)' }}>
              <span className="text-[20px] leading-none">{weatherEmoji(weather.weather_code)}</span>
              <span className="text-[15px] font-bold text-white tabular-nums">{Math.round(weather.temperature_2m)}°</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Active Crops — a full-height panel from the left edge, opened by the
          tab on that edge (owner, 7 Dec: "reimagined, with more info and
          divisions"). Head: cropped / fallow acres and the money; then the crops
          in three divisions — Ready, Within 30 days, Growing — each with its
          progress, harvest clock, yield, value and the plots it stands on (tap a
          plot to open it); then the fallow plots. Figures: lib/fieldSummary. */}
      {cropSummary.length > 0 && (<>
        {cropPanelOpen && <div className="absolute inset-0 z-40 bg-black/30" onClick={() => setCropPanelOpen(false)} />}
        <CropsPanel open={cropPanelOpen} groups={cropSummary} totals={totals}
          onClose={() => setCropPanelOpen(false)}
          onPlot={id => { setCropPanelOpen(false); setSelectedPlotId(id) }} />
        {!cropPanelOpen && (
          <button onClick={() => setCropPanelOpen(true)} aria-label="Active crops"
            className="absolute left-0 z-20 flex flex-col items-center gap-1 py-2.5 pl-1.5 pr-2 rounded-r-2xl"
            style={{ top: '42%', background: '#8A9A5B', boxShadow: '2px 4px 14px rgba(0,0,0,0.35)' }}>
            <Sprout size={16} className="text-white" />
            <span className="text-[12px] font-bold text-white tabular-nums">{cropSummary.length}</span>
            <ChevronRight size={13} className="text-white/80" />
          </button>
        )}
      </>)}

      {/* ── Right column: map tools, then Add plot. Tools fold into one button
          (his 21 Sep ask); open, they are ONE labelled card to the left of the
          column — zoom as a −/+ pair, then Go to a point and Plan overlay —
          instead of four bare icons stacked down the map. z-30 keeps them above
          the plot card's tap-to-close backdrop. */}
      <div className="absolute top-[calc(var(--topbar-h)+12px)] right-3 z-30 flex flex-col items-center gap-2">
        <button onClick={toggleTools} aria-label={toolsOpen ? 'Hide map tools' : 'Map tools'} aria-expanded={toolsOpen}
          className={`map-btn ${toolsOpen ? 'map-btn-on' : ''} ${overlay ? 'ring-2 ring-[#8A9A5B]' : ''}`}>
          {toolsOpen ? <X size={18}/> : <SlidersHorizontal size={18}/>}
        </button>
        {canAddPlot && (
          <button onClick={goAddPlot} aria-label="Add plot"
            className="flex flex-col items-center justify-center w-11 h-[52px] rounded-2xl shadow-lg"
            style={{ background: '#8A9A5B', color: '#fff', boxShadow: '0 4px 14px rgba(138,154,91,0.5)' }}>
            <Plus size={19} strokeWidth={2.6}/>
            <span className="text-[10px] font-bold leading-none mt-0.5">Plot</span>
          </button>
        )}
      </div>

      {toolsOpen && !showCoordPanel && !showOverlayPanel && (
        <div className="absolute top-[calc(var(--topbar-h)+12px)] right-[64px] z-30 w-[200px] map-glass rounded-2xl p-2 space-y-1">
          <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: 'rgba(255,255,255,0.08)' }}>
            <span className="flex-1 pl-2 text-[12px] font-semibold text-white/70">Zoom</span>
            <button onClick={zoomOut} aria-label="Zoom out" className="w-9 h-9 rounded-lg flex items-center justify-center text-white active:bg-white/15"><Minus size={17}/></button>
            <span className="w-px h-5 bg-white/15" />
            <button onClick={zoomIn} aria-label="Zoom in" className="w-9 h-9 rounded-lg flex items-center justify-center text-white active:bg-white/15"><Plus size={17}/></button>
          </div>
          <button onClick={() => setShowCoordPanel(true)}
            className="w-full flex items-center gap-2.5 h-10 px-2.5 rounded-xl text-left text-[13px] font-semibold text-white active:bg-white/10">
            <Navigation size={16} className="text-white/75"/> Go to a point
            <ChevronRight size={14} className="ml-auto text-white/40"/>
          </button>
          <button onClick={() => setShowOverlayPanel(true)}
            className="w-full flex items-center gap-2.5 h-10 px-2.5 rounded-xl text-left text-[13px] font-semibold text-white active:bg-white/10">
            <Layers size={16} className={overlay ? 'text-[#8A9A5B]' : 'text-white/75'}/> Plan overlay
            {overlay && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#8A9A5B] text-white">ON</span>}
            <ChevronRight size={14} className="ml-auto text-white/40"/>
          </button>
        </div>
      )}
      {/* Coordinate panel */}
      {showCoordPanel && (
        <div className="absolute top-[calc(var(--topbar-h)+12px)] right-[64px] z-30 map-glass rounded-2xl p-4 w-64 max-w-[calc(100vw-80px)]">
          <div className="flex justify-between items-center mb-3">
            <button onClick={() => setShowCoordPanel(false)} className="flex items-center gap-1 text-[13px] font-bold text-white"><ChevronLeft size={15}/> Go to a point</button>
            <button onClick={() => setShowCoordPanel(false)} className="text-white/40 hover:text-white"><X size={14}/></button>
          </div>
          <form onSubmit={flyToCoords} className="space-y-2">
            <input type="number" step="any" placeholder="Latitude" value={coordInput.lat} onChange={e=>setCoordInput(v=>({...v,lat:e.target.value}))} className="w-full bg-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 border border-white/10 focus:outline-none focus:border-[#8A9A5B]"/>
            <input type="number" step="any" placeholder="Longitude" value={coordInput.lng} onChange={e=>setCoordInput(v=>({...v,lng:e.target.value}))} className="w-full bg-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 border border-white/10 focus:outline-none focus:border-[#8A9A5B]"/>
            <button type="submit" className="w-full bg-[#8A9A5B] text-white text-sm font-medium rounded-lg py-2">Fly There</button>
          </form>
        </div>
      )}

      {/* Overlay panel */}
      {showOverlayPanel && (
        <div className="absolute top-[calc(var(--topbar-h)+12px)] right-[64px] z-30 map-glass rounded-2xl p-4 w-72 max-w-[calc(100vw-80px)]">
          <div className="flex justify-between items-center mb-3">
            <button onClick={() => setShowOverlayPanel(false)} className="flex items-center gap-1 text-[13px] font-bold text-white"><ChevronLeft size={15}/> Plan overlay</button>
            <button onClick={() => setShowOverlayPanel(false)} className="text-white/40 hover:text-white"><X size={14}/></button>
          </div>
          {!overlay ? (
            <div className="space-y-2">
              <button onClick={loadFarmLayout} className="w-full flex items-center gap-3 bg-[#8A9A5B]/15 border border-[#8A9A5B]/40 hover:border-[#8A9A5B] rounded-xl px-4 py-3 text-left transition-colors">
                <Layers size={18} className="text-[#8A9A5B] shrink-0"/>
                <div><p className="text-xs font-semibold text-[#8A9A5B]">Use Farm Layout</p><p className="text-[12px] text-white/40">Loads layout.png over your farm</p></div>
              </button>
              <label className="flex flex-col items-center gap-2 border-2 border-dashed border-white/20 rounded-xl p-4 cursor-pointer hover:border-white/40 transition-colors">
                <Upload size={18} className="text-white/30"/>
                <span className="text-xs text-white/40">Upload PNG overlay</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleOverlayUpload} disabled={uploading}/>
              </label>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#8A9A5B] font-medium">✓ Overlay active</span>
                <button onClick={toggleOverlayVisibility} className="flex items-center gap-1 text-xs text-white/50 hover:text-white">
                  {overlayVisible ? <Eye size={13}/> : <EyeOff size={13}/>}{overlayVisible ? 'Visible' : 'Hidden'}
                </button>
              </div>
              <div>
                <div className="flex justify-between mb-1"><label className="text-xs text-white/50">Opacity</label><span className="text-xs text-white/50">{Math.round(overlayOpacity*100)}%</span></div>
                <input type="range" min="0.1" max="1" step="0.05" value={overlayOpacity} onChange={e=>updateOverlayOpacity(parseFloat(e.target.value))} className="w-full accent-[#8A9A5B]"/>
              </div>
              <div className="flex gap-2 pt-1">
                <label className="flex-1 flex items-center justify-center gap-1 text-xs text-white/50 hover:text-white cursor-pointer border border-white/10 rounded-lg py-2 hover:border-white/30 transition-colors">
                  <Upload size={12}/> Replace<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleOverlayUpload} disabled={uploading}/>
                </label>
                <button onClick={removeOverlay} className="flex-1 text-xs text-[#E24B4A] border border-[#E24B4A]/20 rounded-lg py-2 hover:bg-[#E24B4A]/10 transition-colors">Remove</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Map key — bottom-left, above the floating nav (owner, 7 Dec: "reimagined
          bottom left section which has map markings and 100 m"). Closed it is one
          glass pill: the crop colours as dots and the scale bar. Open, the same
          card grows upward into the full key: crops with their acres, mixed,
          fallow, trees, the farm edge. The scale stays at its foot either way. */}
      <MapKey open={keyOpen} onToggle={() => setKeyOpen(o => !o)}
        items={stageLegend} groups={cropSummary} fallowAcres={totals.fallowAcres}
        trees={treeTotals} scale={scaleBar(centreLat, currentZoom, 64)} />
      {weatherOpen && (
        <WeatherSheet current={weather} daily={forecast} hourly={hourly}
          farmName={activeFarm?.farm_name} typedPlace={activeFarm?.farm_location} lat={wxLat} lon={wxLon}
          onClose={() => setWeatherOpen(false)} />
      )}

      {selectedPlot && (
        <PlotDetailPanel
          plot={selectedPlot}
          trees={treesOnPlot(treePlantings, treeSpecies, selectedPlot.id, treeEmoji)}
          stock={livestockByPlot[selectedPlot.id]}
          onClose={() => setSelectedPlotId(null)} />
      )}

      <style>{`
        .map-btn{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:16px;background:rgba(18,22,14,0.72);border:1px solid rgba(255,255,255,0.14);color:#fff;cursor:pointer;backdrop-filter:blur(10px);box-shadow:0 4px 14px rgba(0,0,0,0.3);transition:background 0.15s;}
        .map-btn-on{background:#8A9A5B;border-color:#8A9A5B;}
        .map-glass{background:rgba(18,22,14,0.74);border:1px solid rgba(255,255,255,0.14);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:0 6px 22px rgba(0,0,0,0.35);}
        .map-btn:hover{background:rgba(138,154,91,0.4);}
        @keyframes slide-up{from{transform:translateY(100%)}to{transform:translateY(0)}}
        .animate-slide-up{animation:slide-up 0.25s ease-out;}
        @keyframes pulse-ring{0%,100%{opacity:1}50%{opacity:0.4}}
        .pulse{animation:pulse-ring 1.8s ease-in-out infinite;}
        .no-scrollbar::-webkit-scrollbar{display:none;}
        .no-scrollbar{-ms-overflow-style:none;scrollbar-width:none;}
      `}</style>
    </div>
  )
}

// ── Plot detail panel ─────────────────────────────────────────────────────────
// One card, made of sections that each decide whether they have anything to say.
//
// This was five sibling components — empty, fallow, active, mixed, harvest-ready
// — each with its own header, its own stat grid and its own button row. The cost
// of that shape was invisible until you looked for it: only the "active crop"
// branch had anywhere to put extra facts, so a fallow plot's card could not tell
// you about the 1,657 eucalyptus standing on it, and no card at all could tell
// you about the buffalo. Now the crop is one section among several, and a
// crop-less plot with trees and animals on it is no longer a blank card.
//
// It is also read-only now. The Edit button up here wrote to component state and
// nothing else: the rename showed on the card, the map label kept saying the old
// name, and it was gone on close. Naming and geometry belong on Admin → Fields,
// where they persist.
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

const fmtDay = (iso) => {
  if (!iso) return null
  const d = new Date(iso)
  return isNaN(d) ? null : `${d.getDate()} ${MONTHS[d.getMonth()]}`
}

const dayPlus = (iso, n) => {
  if (!iso || n == null) return null
  const d = new Date(iso)
  if (isNaN(d)) return null
  d.setDate(d.getDate() + n)
  return fmtDay(d)
}

// Lakhs, because ₹152,000 of expected wheat reads as noise and ₹1.5L doesn't.
const moneyK = (n) => {
  const v = Number(n || 0)
  if (v >= 100000) return `₹${(v / 100000).toFixed(1)}L`
  if (v >= 1000)   return `₹${Math.round(v / 1000)}k`
  return `₹${v.toLocaleString('en-IN')}`
}

const STAGE = {
  fallow:        { label: 'Fallow',      color: '#888780' },
  growing:       { label: 'Growing',     color: '#8A9A5B' },
  seeded:        { label: 'Seeded',      color: '#8A9A5B' },
  pre_harvest:   { label: 'Pre-harvest', color: '#BA7517' },
  harvest_ready: { label: 'Ready ✓',     color: '#8A9A5B' },
  mixed:         { label: 'Mixed crop',  color: '#4169E1' },
}

// Themed (var(--c-*)), not white-on-glass: the old sheet hard-coded white text
// over var(--c-nav), which in light mode is white — the card was blank.
//
//   [crop tile] Plot name                 [photos] [✕]
//               ● Growing   4.2 ac   Cane
//   ┌ crop card: emoji · name · status pill
//   │ progress bar · Day 120 of 300
//   │ 🌱 Sown 15 Jun   📅 Harvest ~15 Oct   ⏱ 45 days left
//   └
//   [Spent] [Yield] [Value]   + margin bar
//   Trees / Livestock / Activity sections, each with its own icon
//   [ Photos ]  [ Harvest ]
function PlotDetailPanel({ plot, trees, stock, onClose }) {
  const navigate = useNavigate()

  const cycles  = (plot.mixedCycles || []).slice().sort((a, b) => b.totalDays - a.totalDays)
  const isReady = cycles.some(c => c.isReady)
  const stage   = STAGE[plot.stage] || STAGE.growing
  const tint    = plot.crop_color || '#888780'

  useBackClose(onClose)   // back gesture closes the plot sheet, not the app

  return (
    <>
      <div className="absolute inset-0 z-40" onClick={onClose} />

      <div className="absolute bottom-0 left-0 right-0 z-50 flex flex-col rounded-t-[28px] animate-slide-up max-h-[calc(80vh/var(--zoom,1))]"
        style={{ background: 'var(--c-nav)', boxShadow: '0 -12px 40px rgba(0,0,0,0.35)' }}>
        <div className="flex justify-center pt-2.5"><span className="w-10 h-1 rounded-full" style={{ background: 'var(--c-border-md)' }} /></div>

        {/* Head */}
        <div className="shrink-0 flex items-center gap-3 px-5 pt-3 pb-3.5 border-b" style={{ borderColor: 'var(--c-border)' }}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-[26px] shrink-0"
            style={{ background: `${tint}26`, border: `1px solid ${tint}40` }}>
            {cycles.length ? (plot.crop_emoji || '🌾') : <LandPlot size={22} style={{ color: 'var(--c-muted)' }} />}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[18px] font-bold truncate leading-tight" style={{ color: 'var(--c-text)' }}>{plot.label}</h2>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full"
                style={{ color: stage.color, background: `${stage.color}1F` }}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: stage.color }} />{stage.label}
              </span>
              <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full" style={{ background: 'var(--c-ghost)', color: 'var(--c-sub)' }}>
                {plot.acres} ac
              </span>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close"
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
            style={{ background: 'var(--c-ghost)', color: 'var(--c-muted)' }}><X size={17}/></button>
        </div>

        <div className="min-h-0 overflow-y-auto px-4 pt-3.5 pb-4 space-y-3">
          {cycles.length === 0 ? (
            <div className="flex items-center gap-3 rounded-2xl border p-3.5" style={{ borderColor: 'var(--c-border)', background: 'var(--c-card)' }}>
              <span className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'var(--c-ghost)' }}>
                <Sprout size={17} style={{ color: 'var(--c-faint)' }} />
              </span>
              <div>
                <p className="text-[14px] font-semibold" style={{ color: 'var(--c-text)' }}>Fallow</p>
                <p className="text-[12px]" style={{ color: 'var(--c-muted)' }}>No crop standing here</p>
              </div>
            </div>
          ) : cycles.map(c => <CropRow key={c.cycleId} c={c} showAcres={cycles.length > 1} />)}

          {cycles.length > 0 && <MoneyStrip cost={plot.season_cost} yieldQtl={plot.est_yield_qtl} revenue={plot.est_revenue} />}

          <TreeBlock trees={trees} />
          <StockBlock stock={stock} />

          {(plot.today_task || plot.last_task) && (
            <Section Icon={Clock} title="Activity">
              <div className="space-y-1.5">
                {plot.today_task && (
                  <TimelineRow icon={<Clock size={14} style={{ color: '#BA7517' }}/>}
                    label={plot.today_note ? `${plot.today_task} — "${plot.today_note}"` : plot.today_task}
                    sub="Today" highlight />
                )}
                {plot.last_task && (
                  <TimelineRow icon={<CheckCircle2 size={14} style={{ color: '#8A9A5B' }}/>}
                    label={plot.last_task.label}
                    sub={plot.last_task.days_ago === 0 ? 'Today' : `${plot.last_task.days_ago}d ago`} />
                )}
              </div>
            </Section>
          )}

        </div>

        {/* Photos and, when the plot says it is due, Harvest — pinned at the foot
            like every detail page's bar, so they never scroll away. Log Work and
            Issue Inputs stay GONE (his 27 Aug ask) — this sheet is for reading. */}
        <div className="shrink-0 flex gap-2 px-4 pt-3 border-t" data-plot-actions
          style={{ borderColor: 'var(--c-border)', paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 12px)' }}>
          <button onClick={() => navigate(`/media?plot=${plot.id}`)} className={`flex-1 ${isReady ? 'btn-secondary' : 'btn-primary'}`}>
            <Images size={16}/> Photos
          </button>
          {isReady && (
            <button onClick={() => navigate('/harvest')} className="flex-1 btn-primary">
              <Wheat size={16}/> Harvest
            </button>
          )}
        </div>
      </div>
    </>
  )
}

// One card per crop cycle, so single and mixed plots share one path.
function CropRow({ c, showAcres }) {
  const harvestOn = dayPlus(c.sowDate, c.windowOpenDay)
  const sownOn    = fmtDay(c.sowDate)
  return (
    <div className="rounded-2xl border p-3.5" style={{ borderColor: `${c.cropColor}40`, background: `${c.cropColor}12` }}>
      <div className="flex items-center gap-2.5">
        <span className="text-[22px] leading-none">{c.cropEmoji}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold truncate" style={{ color: 'var(--c-text)' }}>{c.cropName}</p>
          {showAcres && <p className="text-[12px]" style={{ color: 'var(--c-muted)' }}>{c.acres} ac</p>}
        </div>
        <span className="text-[12px] font-bold px-2.5 py-1 rounded-full shrink-0"
          style={c.isReady ? { background: '#8A9A5B', color: '#fff' } : { background: `${c.cropColor}26`, color: 'var(--c-text)' }}>
          {c.isReady ? 'Ready to harvest' : `${c.daysToWindow} days to go`}
        </span>
      </div>

      <div className="mt-3 h-2 rounded-full overflow-hidden" style={{ background: 'var(--c-ghost)' }}>
        <div className="h-full rounded-full" style={{ width: `${c.progressPct}%`, background: c.cropColor }}/>
      </div>
      <div className="flex justify-between text-[11px] mt-1" style={{ color: 'var(--c-faint)' }}>
        <span>Day {c.daysSinceSow} of {c.totalDays}</span><span>{c.progressPct}%</span>
      </div>

      <div className="grid grid-cols-2 gap-2 mt-2.5">
        <Fact Icon={Sprout} label="Sown" value={sownOn || '—'} />
        <Fact Icon={CalendarClock} label="Harvest from" value={harvestOn || '—'} />
      </div>
    </div>
  )
}

function Fact({ Icon, label, value, color }) {
  return (
    <div className="flex items-center gap-2 rounded-xl px-2.5 py-2 min-w-0" style={{ background: 'var(--c-card)' }}>
      <Icon size={15} className="shrink-0" style={{ color: color || 'var(--c-muted)' }} />
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-wide font-semibold" style={{ color: 'var(--c-faint)' }}>{label}</p>
        <p className="text-[13px] font-bold truncate tabular-nums" style={{ color: color || 'var(--c-text)' }}>{value}</p>
      </div>
    </div>
  )
}

// Cost is real (issues + labour + pre-app spend); yield and value are the crop
// master's estimate. The margin is the number the owner opens this for.
function MoneyStrip({ cost, yieldQtl, revenue }) {
  const margin = Number(revenue || 0) - Number(cost || 0)
  const tone   = margin >= 0 ? '#8A9A5B' : '#E24B4A'
  const spentPct = Number(revenue) > 0 ? Math.min(100, Math.round((Number(cost || 0) / Number(revenue)) * 100)) : 0
  return (
    <div className="rounded-2xl border p-3" style={{ borderColor: 'var(--c-border)', background: 'var(--c-card)' }}>
      <div className="grid grid-cols-3 gap-2">
        <Fact Icon={Wallet} label="Spent" value={moneyK(cost)} color="#E24B4A" />
        <Fact Icon={Wheat} label="Yield" value={`${yieldQtl || 0} q`} />
        <Fact Icon={IndianRupee} label="Value" value={moneyK(revenue)} color="#8A9A5B" />
      </div>
      {Number(revenue || 0) > 0 && (
        <div className="mt-2.5">
          <div className="flex justify-between text-[12px]">
            <span style={{ color: 'var(--c-muted)' }}>Expected margin</span>
            <span className="font-bold" style={{ color: tone }}>{margin >= 0 ? '+' : '−'}{moneyK(Math.abs(margin))}</span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full overflow-hidden" style={{ background: '#8A9A5B33' }}>
            <div className="h-full rounded-full" style={{ width: `${spentPct}%`, background: '#E24B4A' }} />
          </div>
          <p className="text-[11px] mt-1" style={{ color: 'var(--c-faint)' }}>{spentPct}% of expected value spent</p>
        </div>
      )}
    </div>
  )
}

// Trees on this plot (owner, 7 Dec: "should show tree details properly with icons
// and position"). A compass square shows WHERE — each planted edge drawn in its
// trees' colour with their icon on it, trees inside the field in the middle —
// then one row per species: icon, name, where, how many. lib/fieldSummary
// treesOnPlot does the grouping.
const TREE_TONE = { fruit: '#8A9A5B', timber: '#BA7517' }

function TreeBlock({ trees: rows }) {
  if (!rows?.length) return null
  const total  = rows.reduce((s, r) => s + r.count, 0)
  const fruit  = rows.filter(r => r.purpose === 'fruit').reduce((s, r) => s + r.count, 0)
  const bySide = Object.fromEntries(TREE_SIDES.map(s => [s, rows.find(r => r.sides.includes(s))]))
  const inside = rows.find(r => r.inside > 0)
  // The square: 20..76 in a 96 box, sides as separate lines so each takes a colour.
  const SEG = { north: [20, 20, 76, 20], east: [76, 20, 76, 76], south: [76, 76, 20, 76], west: [20, 76, 20, 20] }
  const MID = { north: [48, 20], east: [76, 48], south: [48, 76], west: [20, 48] }
  const LBL = { north: [48, 9], east: [89, 51], south: [48, 92], west: [7, 51] }
  return (
    <Section Icon={TreePine} title="Trees" right={total.toLocaleString('en-IN')}>
      <div className="flex items-center gap-3">
        <svg viewBox="0 0 96 96" width="96" height="96" className="shrink-0" aria-hidden="true">
          <rect x="20" y="20" width="56" height="56" rx="4" fill="var(--c-ghost)" />
          {TREE_SIDES.map(s => {
            const r = bySide[s]; const [x1, y1, x2, y2] = SEG[s]
            return r
              ? <line key={s} x1={x1} y1={y1} x2={x2} y2={y2} stroke={TREE_TONE[r.purpose]} strokeWidth="5" strokeLinecap="round" />
              : <line key={s} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--c-border-md)" strokeWidth="1.5" strokeDasharray="3 3" />
          })}
          {TREE_SIDES.map(s => bySide[s] && (
            <text key={s + 'e'} x={MID[s][0]} y={MID[s][1] + 5} textAnchor="middle" fontSize="14">{bySide[s].emoji}</text>
          ))}
          {inside && <text x="48" y="55" textAnchor="middle" fontSize="20">{inside.emoji}</text>}
          {TREE_SIDES.map(s => (
            <text key={s + 'l'} x={LBL[s][0]} y={LBL[s][1]} textAnchor="middle" fontSize="9" fontWeight="700"
              fill={bySide[s] ? TREE_TONE[bySide[s].purpose] : 'var(--c-faint)'}>{s[0].toUpperCase()}</text>
          ))}
        </svg>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap gap-1.5">
            {fruit > 0 && <Chip color="#8A9A5B">Fruit {fruit.toLocaleString('en-IN')}</Chip>}
            {total - fruit > 0 && <Chip color="#BA7517">Timber {(total - fruit).toLocaleString('en-IN')}</Chip>}
          </div>
          <p className="text-[12px]" style={{ color: 'var(--c-muted)' }}>
            {rows.length} {rows.length === 1 ? 'kind' : 'kinds'}
            {TREE_SIDES.some(s => bySide[s]) && ` · ${TREE_SIDES.filter(s => bySide[s]).length} of 4 edges`}
          </p>
        </div>
      </div>

      <div className="mt-3 space-y-1.5">
        {rows.map(r => (
          <div key={r.id} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2" style={{ background: 'var(--c-ghost)' }}>
            <span className="w-9 h-9 rounded-xl flex items-center justify-center text-[20px] shrink-0"
              style={{ background: `${TREE_TONE[r.purpose]}24` }}>{r.emoji}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold truncate" style={{ color: 'var(--c-text)' }}>
                {r.name}{r.local && <span className="font-normal" style={{ color: 'var(--c-faint)' }}> · {r.local}</span>}
              </p>
              <p className="text-[11px] flex items-center gap-1 truncate" style={{ color: 'var(--c-muted)' }}>
                <MapPin size={11} className="shrink-0" style={{ color: TREE_TONE[r.purpose] }} />
                {treePosition(r)}{r.plantedOn && ` · since ${r.plantedOn.slice(0, 4)}`}
              </p>
            </div>
            <span className="text-[16px] font-bold tabular-nums shrink-0" style={{ color: TREE_TONE[r.purpose] }}>
              {r.count.toLocaleString('en-IN')}
            </span>
          </div>
        ))}
      </div>
    </Section>
  )
}

function StockBlock({ stock }) {
  const herd   = Object.values(stock?.herd || {})
  const flocks = stock?.flocks || []
  if (!herd.length && !flocks.length) return null
  const counts = [stock.head ? `${stock.head} head` : null, stock.birds ? `${stock.birds} birds` : null].filter(Boolean).join(' · ')
  return (
    <Section Icon={PawPrint} title="Livestock" right={counts}>
      <div className="space-y-1.5">
        {herd.map(g => (
          <div key={g.label} className="flex items-center gap-2 text-[13px] min-w-0">
            <span className="shrink-0">{g.emoji}</span>
            <span className="capitalize shrink-0 font-semibold" style={{ color: 'var(--c-text)' }}>{g.label}</span>
            <span className="truncate" style={{ color: 'var(--c-muted)' }}>{g.names.join(', ')}</span>
          </div>
        ))}
        {flocks.map(f => (
          <div key={f.id} className="flex items-center gap-2 text-[13px] min-w-0">
            <span className="shrink-0">{f.emoji}</span>
            <span className="truncate font-semibold" style={{ color: 'var(--c-text)' }}>{f.name}</span>
            <span className="shrink-0" style={{ color: 'var(--c-muted)' }}>{f.count} birds</span>
          </div>
        ))}
      </div>
    </Section>
  )
}

function Section({ Icon, title, right, children }) {
  return (
    <div className="rounded-2xl border p-3.5" style={{ borderColor: 'var(--c-border)', background: 'var(--c-card)' }}>
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <p className="text-[13px] font-bold flex items-center gap-2" style={{ color: 'var(--c-text)' }}>
          <span className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'var(--c-ghost)' }}>
            <Icon size={14} style={{ color: '#8A9A5B' }} />
          </span>
          {title}
        </p>
        {right && <span className="text-[12px] font-bold shrink-0" style={{ color: 'var(--c-muted)' }}>{right}</span>}
      </div>
      {children}
    </div>
  )
}

function Chip({ color, children }) {
  return (
    <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full" style={{ color, background: `${color}1F` }}>
      {children}
    </span>
  )
}

function TimelineRow({ icon, label, sub, highlight }) {
  return (
    <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl"
      style={{ background: highlight ? '#BA751714' : 'var(--c-ghost)' }}>
      <span className="shrink-0">{icon}</span>
      <span className="flex-1 text-[13px] min-w-0 truncate" style={{ color: 'var(--c-text)' }}>{label}</span>
      <span className="text-[12px] shrink-0 font-semibold" style={{ color: highlight ? '#BA7517' : 'var(--c-faint)' }}>{sub}</span>
    </div>
  )
}

// ── Active Crops panel ────────────────────────────────────────────────────────
const DIVISIONS = [
  ['ready',   'Ready to harvest', '#8A9A5B'],
  ['soon',    'Within 30 days',   '#BA7517'],
  ['growing', 'Growing',          '#4169E1'],
]

function CropsPanel({ open, groups, totals, onClose, onPlot }) {
  const div = divideGroups(groups)
  return (
    <div className="absolute top-[var(--topbar-h)] bottom-0 left-0 z-40 flex flex-col transition-transform duration-300 ease-out"
      style={{ width: 'min(330px, 88vw)', background: 'var(--c-nav)', transform: open ? 'none' : 'translateX(-105%)',
               boxShadow: open ? '8px 0 32px rgba(0,0,0,0.35)' : 'none' }}>
      <div className="shrink-0 flex items-center gap-2 px-4 pt-4 pb-3 border-b" style={{ borderColor: 'var(--c-border)' }}>
        <Sprout size={18} style={{ color: '#8A9A5B' }} />
        <p className="flex-1 text-[16px] font-bold" style={{ color: 'var(--c-text)' }}>Active crops</p>
        <button onClick={onClose} aria-label="Close"
          className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'var(--c-ghost)', color: 'var(--c-muted)' }}>
          <ChevronLeft size={17}/>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 pt-3 space-y-3"
        style={{ paddingBottom: 'calc(100px + env(safe-area-inset-bottom, 0px))' }}>
        {/* Farm head */}
        <div className="grid grid-cols-3 gap-2">
          {[
            ['Cropped', `${totals.cropped} ac`, '#8A9A5B'],
            ['Fallow',  `${totals.fallowAcres} ac`, '#888780'],
            ['Ready',   `${div.ready.reduce((s, g) => s + g.ready, 0)} plots`, '#BA7517'],
          ].map(([l, v, c]) => (
            <div key={l} className="rounded-xl p-2.5 text-center border" style={{ background: `${c}1A`, borderColor: `${c}33` }}>
              <p className="text-[11px]" style={{ color: 'var(--c-muted)' }}>{l}</p>
              <p className="text-[13px] font-bold tabular-nums" style={{ color: c }}>{v}</p>
            </div>
          ))}
        </div>
        <div className="rounded-xl border px-3 py-2.5 flex items-center justify-between text-[12px]"
          style={{ borderColor: 'var(--c-border)', background: 'var(--c-card)' }}>
          <span style={{ color: 'var(--c-muted)' }}>Spent <b style={{ color: '#E24B4A' }}>{moneyK(totals.cost)}</b></span>
          <span style={{ color: 'var(--c-muted)' }}>Expected <b style={{ color: '#8A9A5B' }}>{moneyK(totals.revenue)}</b></span>
        </div>

        {DIVISIONS.map(([key, title, color]) => div[key].length > 0 && (
          <div key={key} className="space-y-2">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider pt-1" style={{ color }}>
              <span className="w-2 h-2 rounded-full" style={{ background: color }} />{title}
              <span className="ml-auto text-[11px] font-semibold normal-case tracking-normal" style={{ color: 'var(--c-faint)' }}>
                {div[key].reduce((s, g) => s + g.acres, 0).toFixed(1)} ac
              </span>
            </p>
            {div[key].map(g => <CropGroupCard key={g.crop} g={g} onPlot={onPlot} />)}
          </div>
        ))}

        {totals.fallow.length > 0 && (
          <div className="space-y-2">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider pt-1" style={{ color: 'var(--c-faint)' }}>
              <span className="w-2 h-2 rounded-full" style={{ background: '#888780' }} />Fallow
            </p>
            <div className="flex flex-wrap gap-1.5">
              {totals.fallow.map(f => (
                <button key={f.id} onClick={() => onPlot(f.id)}
                  className="text-[12px] font-semibold px-2.5 py-1 rounded-full"
                  style={{ background: 'var(--c-ghost)', color: 'var(--c-sub)' }}>
                  {f.name}{f.acres ? ` · ${f.acres} ac` : ''}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function CropGroupCard({ g, onPlot }) {
  const margin = g.estRevenue - g.cost
  return (
    <div className="rounded-2xl border p-3" style={{ borderColor: `${g.color}40`, background: `${g.color}10` }}>
      <div className="flex items-center gap-2.5">
        <span className="text-[22px] leading-none">{g.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold truncate" style={{ color: 'var(--c-text)' }}>{g.crop}</p>
          <p className="text-[12px]" style={{ color: 'var(--c-muted)' }}>{g.acres} ac · {g.plots.length} {g.plots.length === 1 ? 'plot' : 'plots'}</p>
        </div>
        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0"
          style={g.stage === 'ready' ? { background: '#8A9A5B', color: '#fff' } : { background: 'var(--c-ghost)', color: 'var(--c-sub)' }}>
          {g.stage === 'ready' ? 'Ready' : `${g.nearestDays}d`}
        </span>
      </div>
      <div className="mt-2.5 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--c-ghost)' }}>
        <div className="h-full rounded-full" style={{ width: `${g.progress}%`, background: g.color }} />
      </div>
      <div className="grid grid-cols-3 gap-1.5 mt-2.5 text-center">
        {[
          ['Yield', `${g.estYield} q`, 'var(--c-text)'],
          ['Value', moneyK(g.estRevenue), '#8A9A5B'],
          ['Margin', `${margin >= 0 ? '+' : '−'}${moneyK(Math.abs(margin))}`, margin >= 0 ? '#8A9A5B' : '#E24B4A'],
        ].map(([l, v, c]) => (
          <div key={l} className="rounded-lg py-1.5" style={{ background: 'var(--c-card)' }}>
            <p className="text-[10px] uppercase font-semibold" style={{ color: 'var(--c-faint)' }}>{l}</p>
            <p className="text-[12px] font-bold tabular-nums" style={{ color: c }}>{v}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-1 mt-2.5">
        {g.plots.map(pl => (
          <button key={pl.id + (pl.days ?? '')} onClick={() => onPlot(pl.id)}
            className="text-[11px] font-semibold px-2 py-1 rounded-full flex items-center gap-1"
            style={{ background: 'var(--c-card)', color: 'var(--c-sub)', border: '1px solid var(--c-border)' }}>
            {pl.name}<span style={{ color: pl.ready ? '#8A9A5B' : 'var(--c-faint)' }}>{pl.ready ? '✓' : `${pl.days}d`}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function MapKey({ open, onToggle, items, groups, fallowAcres, trees, scale }) {
  const acresOf = label => groups.find(g => g.crop === label)?.acres
  const r1 = n => Math.round((Number(n) || 0) * 10) / 10
  const dots = items.filter(i => !i.isMixed).slice(0, 4)
  const swatch = (it) => it.isMixed
    ? <span className="w-3.5 h-3.5 rounded inline-block border border-white/30 shrink-0"
        style={{ background: 'repeating-linear-gradient(-45deg,rgba(255,255,255,0.4),rgba(255,255,255,0.4) 1.5px,rgba(255,255,255,0.08) 1.5px,rgba(255,255,255,0.08) 5px)' }} />
    : <span className="w-3.5 h-3.5 rounded inline-block border border-white/25 shrink-0" style={{ background: it.color }} />
  return (
    <div className={`absolute left-3 map-glass rounded-2xl overflow-hidden ${open ? 'z-30' : 'z-10'}`} data-no-ptr
      style={{ bottom: 'calc(104px + env(safe-area-inset-bottom, 0px))', width: open ? 208 : undefined }}>
      {open && (
        <div className="px-3 pt-3 pb-1 space-y-2.5 drawer-panel-in">
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/45">Crops</p>
            {items.map(it => {
              const ac = it.isMixed ? null : it.label.startsWith('Fallow') ? fallowAcres : acresOf(it.label)
              return (
                <div key={it.label} className="flex items-center gap-2 text-[12px]">
                  {swatch(it)}
                  <span className="flex-1 min-w-0 truncate text-white/85">{it.label.replace(' / Empty', '')}</span>
                  {ac > 0 && <span className="text-white/50 tabular-nums">{r1(ac)} ac</span>}
                </div>
              )
            })}
          </div>
          {trees.total > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/45">Trees</p>
              <div className="flex items-center gap-2 text-[12px]">
                <span className="shrink-0" dangerouslySetInnerHTML={{ __html: FRUIT_ICON }} />
                <span className="flex-1 text-white/85">Fruit</span>
                <span className="text-white/50 tabular-nums">{trees.fruit.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex items-center gap-2 text-[12px]">
                <span className="shrink-0" dangerouslySetInnerHTML={{ __html: TIMBER_ICON }} />
                <span className="flex-1 text-white/85">Timber</span>
                <span className="text-white/50 tabular-nums">{trees.timber.toLocaleString('en-IN')}</span>
              </div>
            </div>
          )}
          <div className="pt-2 border-t border-white/10 flex items-center gap-2 text-[12px]">
            <span className="w-3.5 shrink-0 border-t-2 border-dashed border-white/60" />
            <span className="text-white/85">Farm edge</span>
          </div>
        </div>
      )}
      <button onClick={onToggle} aria-label={open ? 'Hide map key' : 'Show map key'}
        className={`flex items-center gap-2.5 h-10 px-3 w-full ${open ? 'border-t border-white/10' : ''}`}>
        {!open && (
          <span className="flex -space-x-1">
            {dots.map(d => <span key={d.label} className="w-3 h-3 rounded-full border border-black/40" style={{ background: d.color }} />)}
          </span>
        )}
        {scale && (
          <span className="flex flex-col items-start gap-0.5">
            <span className="text-[10px] font-semibold leading-none text-white/85 tabular-nums">{scale.label}</span>
            <span className="h-1.5 border-x-2 border-b-2 border-white/85 rounded-b-[1px]" style={{ width: scale.px }} />
          </span>
        )}
        <span className="flex-1" />
        {open ? <ChevronDown size={15} className="text-white/70" /> : <ChevronUp size={15} className="text-white/70" />}
      </button>
    </div>
  )
}
