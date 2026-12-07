import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/auth'
import MapPicker from './MapPicker'
import PlaceSearch from './PlaceSearch'
import FormSheet from './FormSheet'

// Create a farm — the same form FarmOnboarding shows the very first time, so it
// uses the same picker.
//
// It used to "pick on map" by collapsing to a crosshair over whatever page was
// behind and reading useMapStore's centre on Confirm. That could not work from
// here: this modal opens inside ManageFarmsModal's own full-screen overlay, which
// swallowed every drag, so the map never moved under the crosshair. It also
// assumed a map was behind at all — open it from any page but Fields and there
// was nothing to pan. MapPicker carries its own satellite map, so neither
// assumption is needed.
export default function CreateFarmModal({ onClose }) {
  const navigate = useNavigate()
  const { createFarm } = useAuthStore()
  const [form, setForm]       = useState({ name: '', location: '', total_acres: '', lat: '', lng: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')
  const [mapCentre, setMapCentre] = useState(null)  // [lng, lat] — where the map should open

  const centre = (form.lat !== '' && form.lng !== '')
    ? { lat: parseFloat(form.lat), lng: parseFloat(form.lng) }
    : null

  // A complete, in-range coordinate pair typed into the boxes below. The map is
  // NOT flown there automatically: half a longitude is still a valid number, so
  // following it would drag the map across the world on every keystroke.
  const typedPoint = centre && Number.isFinite(centre.lat) && Number.isFinite(centre.lng)
    && Math.abs(centre.lat) <= 90 && Math.abs(centre.lng) <= 180 ? centre : null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) { setError('Farm name is required'); return }
    setLoading(true)
    setError('')
    try {
      await createFarm(form)
      onClose()
      // Plots are the next thing a new farm needs, and the plot picker opens on
      // the centre just chosen — so this hands straight over instead of dropping
      // the user on an empty map.
      navigate('/field?panel=master:plots')
    } catch (err) {
      setError(err.message || 'Failed to create farm')
    } finally {
      setLoading(false)
    }
  }

  // A tall form sheet rising from below (7 Dec), drawn straight over the page —
  // never inside another overlay, so nothing above the map can swallow its drags.
  // z 2000 as before, so it sits above anything that opened it. A stray tap on
  // the backdrop does not close it; ✕, Cancel and the back gesture do. The
  // sheet brings the back-gesture trap, guarded while the farm is being created.
  return (
    <FormSheet title="Create New Farm" subtitle="You'll be the admin of this farm and can invite managers."
      onClose={() => { if (!loading) onClose() }} z={2000} maxHeight="94vh">
        {error && <div style={errBox}>{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={label}>Farm Name *</label>
            <input
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Sharma Farm, Khetlal Estate"
              style={input}
              autoFocus
            />
          </div>

          <div>
            <label style={label}>Location</label>
            <PlaceSearch
              value={form.location}
              onChange={txt => setForm(f => ({ ...f, location: txt }))}
              onPick={hit => {
                // Taking a suggestion moves the map and drops the old pin: it was
                // in the previous town, so it is wrong now whatever it was.
                setForm(f => ({ ...f, location: hit.label, lat: '', lng: '' }))
                setMapCentre([hit.lng, hit.lat])
              }}
              placeholder="e.g. Pilibhit, Uttar Pradesh"
            />
          </div>

          <div>
            <label style={label}>Where is it?</label>
            <p style={hint}>
              Pick the town above, then tap your farm on the map. This is what the
              Field map opens on — you can move it later.
            </p>
            <MapPicker
              mode="point"
              value={centre}
              onChange={pt => setForm(f => ({
                ...f,
                lat: pt ? pt.lat : '',
                lng: pt ? pt.lng : '',
              }))}
              center={mapCentre}
              showSearch={false}
              height={220}
            />

            {/* The exact way in. A surveyed reading or a figure off a handheld GPS
                beats tapping a satellite tile, and typing it here moves the pin on
                the map above — the two are the same value, not two places to set
                it. */}
            <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
              <input
                value={form.lat}
                onChange={e => setForm(f => ({ ...f, lat: e.target.value }))}
                placeholder="Latitude (28.5073)"
                type="number" step="any"
                style={{ ...input, flex: 1, fontSize: '13px' }}
              />
              <input
                value={form.lng}
                onChange={e => setForm(f => ({ ...f, lng: e.target.value }))}
                placeholder="Longitude (80.4863)"
                type="number" step="any"
                style={{ ...input, flex: 1, fontSize: '13px' }}
              />
            </div>
            {typedPoint && (
              <button type="button" onClick={() => setMapCentre([typedPoint.lng, typedPoint.lat])}
                style={showOnMap}>
                Show {typedPoint.lat.toFixed(4)}, {typedPoint.lng.toFixed(4)} on the map
              </button>
            )}
          </div>

          <div>
            <label style={label}>Total Acres</label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={form.total_acres}
              onChange={e => setForm(f => ({ ...f, total_acres: e.target.value }))}
              placeholder="e.g. 75"
              style={input}
            />
          </div>

          <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
            <button type="button" onClick={onClose} style={btnGhost}>Cancel</button>
            <button type="submit" disabled={loading} style={btnPrimary(loading)}>
              {loading ? 'Creating…' : 'Create Farm'}
            </button>
          </div>
        </form>
    </FormSheet>
  )
}

// ── Styles ───────────────────────────────────────────────────────────────────
// The map makes this form tall enough to outgrow a phone; FormSheet's body
// scrolls, so the buttons are never pushed off the screen.
const label = { fontSize: '13px', fontWeight: 600, color: 'var(--c-text)', display: 'block', marginBottom: '4px' }
const showOnMap = {
  marginTop: '8px', width: '100%', padding: '8px', cursor: 'pointer',
  border: '1px solid rgba(138,154,91,0.4)', borderRadius: '8px',
  background: 'transparent', color: '#8A9A5B', fontSize: '12px', fontWeight: 600,
}
const hint  = { margin: '0 0 8px', fontSize: '12px', color: 'var(--c-muted)', lineHeight: 1.5 }
const input = {
  width: '100%', padding: '10px 12px', border: '1px solid var(--c-border-md)',
  borderRadius: '8px', fontSize: '14px', boxSizing: 'border-box',
  background: 'var(--c-input)', color: 'var(--c-text)',
}
const errBox = {
  background: 'rgba(226,75,74,0.1)', border: '1px solid rgba(226,75,74,0.3)',
  borderRadius: '8px', padding: '10px 14px', color: '#E24B4A', fontSize: '13px', marginBottom: '16px',
}
const btnBase = { flex: 1, padding: '11px', borderRadius: '8px', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }
const btnGhost = { ...btnBase, border: '1px solid var(--c-border-md)', background: 'transparent', color: 'var(--c-text)' }
const btnPrimary = (loading) => ({
  ...btnBase, border: 'none', background: loading ? 'var(--c-muted)' : '#8A9A5B',
  color: '#fff', cursor: loading ? 'not-allowed' : 'pointer',
})
