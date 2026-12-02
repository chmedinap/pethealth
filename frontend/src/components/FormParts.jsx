import { cloneElement, isValidElement, useEffect, useId, useState } from 'react'
import { getPet } from '../api'

// The control a label points at: the child itself, or the last child of an icon wrapper (.input-ic)
function labelled(child, props) {
  if (!isValidElement(child)) return child
  if (String(child.props.className || '').split(' ').includes('input-ic')) {
    const kids = [].concat(child.props.children)
    const last = kids.length - 1
    return cloneElement(child, {}, ...kids.map((k, i) => (i === last ? labelled(k, props) : k)))
  }
  return cloneElement(child, { ...props, id: child.props.id ?? props.id })
}

// One labelled form field: label ↔ control (htmlFor/id), and aria-invalid/aria-describedby on error
export function Field({ label, required, hint, span2, error, children }) {
  const id = useId()
  const control = labelled(children, {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-err` : undefined,
  })
  return (
    <div className={`field${span2 ? ' col-2' : ''}`}>
      <label htmlFor={id}>
        {label}
        {required && <span className="req"> *</span>}
      </label>
      {control}
      {hint && <span className="hint">{hint}</span>}
      {error && <span id={`${id}-err`} className="field-error">{error}</span>}
    </div>
  )
}

export function FSection({ n, icon: Icon, title, sub, children, delay = 0 }) {
  return (
    <div className="fsection" style={{ animationDelay: `${delay}ms` }}>
      <div className="fsection-head">
        <div className="fsection-num">{n}</div>
        <div style={{ flex: 1 }}>
          <h2 className="t-h3" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <Icon size={18} style={{ color: 'var(--primary-ink)' }} aria-hidden="true" /> {title}
          </h2>
          {sub && <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--text-3)', fontWeight: 600 }}>{sub}</p>}
        </div>
      </div>
      {children}
    </div>
  )
}

// The pet's name for form titles ("Nuevo examen · Milo"), so a form never leaves you guessing whose record it is
export function usePetName(petId) {
  const [name, setName] = useState('')
  useEffect(() => {
    if (!petId) return
    getPet(petId).then(res => setName(res.data.name)).catch(() => {})
  }, [petId])
  return name
}
