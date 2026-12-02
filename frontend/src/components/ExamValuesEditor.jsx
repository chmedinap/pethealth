import { useId } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { outOfRange } from '../utils/labs'

// Lab values editor shared by "Nuevo examen" and editing an exam

let valueCounter = 0

export function toValueDraft(v) {
  return {
    key: v.id ? `val-${v.id}` : `new-${++valueCounter}`,
    id: v.id,
    parameter_name: v.parameter_name || '',
    value: v.value ?? '',
    unit: v.unit || '',
    reference_range: v.reference_range || '',
    is_abnormal: !!v.is_abnormal,
    // true once the user ticks/unticks the box: from then on their choice wins over the range
    abnormal_manual: !!v.id,
  }
}

export function valuePayload(d) {
  return {
    parameter_name: d.parameter_name.trim(),
    value: String(d.value).trim(),
    unit: d.unit.trim() || null,
    reference_range: d.reference_range.trim() || null,
    is_abnormal: d.is_abnormal ? 1 : 0,
  }
}

// { [draft.key]: { parameter_name?: true, value?: true } } for rows missing required fields
export function validateValueDrafts(drafts) {
  const errs = {}
  for (const d of drafts) {
    const e = {}
    if (!d.parameter_name.trim()) e.parameter_name = true
    if (!String(d.value).trim()) e.value = true
    if (Object.keys(e).length) errs[d.key] = e
  }
  return errs
}

export default function ExamValuesEditor({ values, onChange, errors = {}, t }) {
  const fid = useId()
  const ta = t.addExam
  function update(key, field, val) {
    onChange(values.map(v => {
      if (v.key !== key) return v
      const next = { ...v, [field]: val }
      if (field === 'is_abnormal') return { ...next, abnormal_manual: true }
      // A value outside a readable range marks itself abnormal, unless the user already decided
      if ((field === 'value' || field === 'reference_range') && !v.abnormal_manual) {
        const auto = outOfRange(next.value, next.reference_range)
        if (auto !== null) next.is_abnormal = auto
      }
      return next
    }))
  }
  return (
    <div>
      {values.map(v => {
        const auto = !v.abnormal_manual && outOfRange(v.value, v.reference_range) !== null
        return (
          <div className="med-row compact" key={v.key}>
            <div className="field">
              <label htmlFor={`${fid}-${v.key}-param`}>{ta.colParam}</label>
              <input id={`${fid}-${v.key}-param`} className="input" placeholder={ta.paramPlaceholder} value={v.parameter_name}
                aria-invalid={errors[v.key]?.parameter_name || undefined} onChange={e => update(v.key, 'parameter_name', e.target.value)} />
              {errors[v.key]?.parameter_name && <span className="field-error">{ta.paramRequired}</span>}
            </div>
            <div className="field">
              <label htmlFor={`${fid}-${v.key}-value`}>{ta.colValue}</label>
              <input id={`${fid}-${v.key}-value`} className="input" placeholder={ta.valuePlaceholder} value={v.value}
                aria-invalid={errors[v.key]?.value || undefined} onChange={e => update(v.key, 'value', e.target.value)} />
              {errors[v.key]?.value && <span className="field-error">{ta.paramRequired}</span>}
            </div>
            <div className="field">
              <label htmlFor={`${fid}-${v.key}-unit`}>{ta.colUnit}</label>
              <input id={`${fid}-${v.key}-unit`} className="input" placeholder="mg/dL" value={v.unit} onChange={e => update(v.key, 'unit', e.target.value)} />
            </div>
            <button type="button" className="del" onClick={() => onChange(values.filter(x => x.key !== v.key))} title={ta.valueRemove} aria-label={ta.valueRemove}>
              <Trash2 size={18} />
            </button>
            <div className="med-extra" style={{ gridTemplateColumns: '1fr auto', alignItems: 'end' }}>
              <div className="field">
                <label htmlFor={`${fid}-${v.key}-range`}>{ta.colRange}</label>
                <input id={`${fid}-${v.key}-range`} className="input" placeholder="70–110" value={v.reference_range} onChange={e => update(v.key, 'reference_range', e.target.value)} />
              </div>
              <div style={{ paddingBottom: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: 'var(--danger-ink)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={v.is_abnormal} onChange={e => update(v.key, 'is_abnormal', e.target.checked)} style={{ width: 16, height: 16, accentColor: 'var(--danger)' }} />
                  {ta.abnormalLabel}
                </label>
                {auto && <span className="hint" style={{ display: 'block', marginTop: 2 }}>{ta.abnormalAuto}</span>}
              </div>
            </div>
          </div>
        )
      })}
      <button type="button" className="add-med" onClick={() => onChange([...values, toValueDraft({})])}>
        <Plus size={18} strokeWidth={2.6} /> {ta.valuesAdd}
      </button>
    </div>
  )
}
