import BottomSheet from './BottomSheet'

// Every form the app opens from a button rises from the bottom in THIS shell
// (owner, 7 Dec: "for all buttons which open a form make sure form come from
// below … clean heading … make form view better"). It is BottomSheet with the
// form's body already laid out: padded, scrolling, fields spaced evenly. A
// page's own `Modal({ title, onClose, children })` delegates here, so every
// form shares one heading and one rhythm.
//
//   <FormSheet title="New purchase" subtitle="Ankur Traders" onClose={…}
//              footer={<button …>Save</button>}>
//     <label className="form-label">Quantity</label><input className="finput" />
//   </FormSheet>
//
// A tap on the dim backdrop does NOT close a form by default — a mis-tap must
// not throw away a half-filled entry. ✕ and the back gesture always close it.
export default function FormSheet({ title, subtitle, icon, iconColor, onClose, children, footer, maxHeight = '92vh', z, dismissOnBackdrop = false }) {
  return (
    <BottomSheet title={title} subtitle={subtitle} icon={icon} iconColor={iconColor} onClose={onClose} footer={footer} maxHeight={maxHeight} z={z}
      dismissOnBackdrop={dismissOnBackdrop}>
      <div className="flex-1 min-h-0 overflow-y-auto px-5 pt-4 pb-5 space-y-3.5">
        {children}
      </div>
    </BottomSheet>
  )
}
