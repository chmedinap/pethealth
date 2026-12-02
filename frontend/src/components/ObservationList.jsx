import { useEffect, useId, useRef, useState } from 'react'
import { Camera, Check, NotebookPen, Pencil, Trash2, X } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import { useFeedback } from '../context/FeedbackContext'
import { createObservation, updateObservation, deleteObservation, uploadObservationAttachment } from '../api'
import { formatDate, todayISO } from '../utils/format'
import Attachments from './Attachments'

const MAX_PHOTOS = 3
const MAX_TEXT = 5000
const nowHHMM = () => new Date().toTimeString().slice(0, 5)

// Photos are only picked on creation (uploaded right after the save); when editing,
// the shared Attachments block uploads and deletes them one by one.
function ObservationForm({ initial, conditions, onSave, onCancel, withPhotos, children, t }) {
  const fid = useId()
  const to = t.observations
  const fileRef = useRef(null)
  const [form, setForm] = useState(initial)
  const [photos, setPhotos] = useState([]) // [{ file, url }]
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const photosRef = useRef(photos)
  photosRef.current = photos
  useEffect(() => () => photosRef.current.forEach(p => URL.revokeObjectURL(p.url)), [])

  function pick(e) {
    const files = [...e.target.files].slice(0, MAX_PHOTOS - photos.length)
    setPhotos(prev => [...prev, ...files.map(file => ({ file, url: URL.createObjectURL(file) }))])
    e.target.value = ''
  }

  function unpick(i) {
    URL.revokeObjectURL(photos[i].url)
    setPhotos(prev => prev.filter((_, j) => j !== i))
  }

  async function submit(e) {
    e.preventDefault()
    if (!form.text.trim()) { setError(to.textRequired); return }
    if (!form.observed_on) { setError(to.dateRequired); return }
    setSaving(true)
    setError('')
    try {
      await onSave({ ...form, observed_time: form.observed_time || null, condition_id: form.condition_id || null }, photos.map(p => p.file))
    } catch (err) {
      setError(err.response?.data?.error || to.saveError)
      setSaving(false)
    }
  }

  return (
    <form className="inline-form" onSubmit={submit}>
      <div className="fgrid">
        <div className="field">
          <label htmlFor={`${fid}-d`}>{to.date} <span className="req">*</span></label>
          <input id={`${fid}-d`} className="input" type="date" value={form.observed_on} onChange={e => set('observed_on', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`${fid}-h`}>{to.time}</label>
          <input id={`${fid}-h`} className="input" type="time" value={form.observed_time} onChange={e => set('observed_time', e.target.value)} />
        </div>
        <div className="field col-2">
          <label htmlFor={`${fid}-t`}>{to.text} <span className="req">*</span></label>
          <textarea id={`${fid}-t`} className="textarea" maxLength={MAX_TEXT} placeholder={to.textPlaceholder} value={form.text} onChange={e => set('text', e.target.value)} />
        </div>
        {conditions.length > 0 && (
          <div className="field col-2">
            <label htmlFor={`${fid}-c`}>{to.condition}</label>
            <select id={`${fid}-c`} className="input" value={form.condition_id} onChange={e => set('condition_id', e.target.value)}>
              <option value="">{to.noCondition}</option>
              {conditions.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        )}
      </div>

      {withPhotos && (
        <div className="obs-pick">
          <span className="t-label muted-3">{to.photos}</span>
          <div className="obs-photos">
            {photos.map((p, i) => (
              <div key={p.url} className="obs-thumb">
                <img src={p.url} alt="" />
                <button type="button" className="obs-thumb-x" onClick={() => unpick(i)} aria-label={to.removePhoto} title={to.removePhoto}><X size={12} /></button>
              </div>
            ))}
            {photos.length < MAX_PHOTOS && (
              <>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" multiple hidden onChange={pick} />
                <button type="button" className="btn btn-outline btn-sm" onClick={() => fileRef.current?.click()}>
                  <Camera size={14} /> {to.addPhotos}
                </button>
              </>
            )}
          </div>
        </div>
      )}
      {children}

      {error && <p className="form-error">⚠️ {error}</p>}
      <div className="actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}><X size={14} /> {t.common.cancel}</button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={saving}><Check size={14} /> {saving ? t.common.saving : to.save}</button>
      </div>
    </form>
  )
}

export default function ObservationList({ pet, observations, setObservations, conditions, canEdit, addRequest = 0 }) {
  const { t, lang } = useLanguage()
  const { askConfirm, toast } = useFeedback()
  const to = t.observations
  const [adding, setAdding] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const [editingId, setEditingId] = useState(null)
  const [filter, setFilter] = useState('all')

  // The "Nueva observación" button lives in the tab header (PetProfile)
  useEffect(() => {
    if (addRequest > 0 && canEdit) { setFormKey(k => k + 1); setAdding(true); setEditingId(null) }
  }, [addRequest, canEdit])

  const replace = o => setObservations(prev => prev.map(x => (x.id === o.id ? o : x)))
  const sortKey = o => `${o.observed_on} ${o.observed_time || ''}`
  const sorted = [...observations].sort((a, b) => sortKey(b).localeCompare(sortKey(a)) || b.id - a.id)
  // Filter chips only for conditions that have observations
  const linked = conditions.filter(c => observations.some(o => o.condition_id === c.id))
  const shown = filter === 'all' ? sorted : sorted.filter(o => o.condition_id === filter)
  useEffect(() => { if (filter !== 'all' && !linked.some(c => c.id === filter)) setFilter('all') }, [filter, linked])

  async function handleCreate(form, files) {
    const res = await createObservation(pet.id, form)
    let obs = res.data
    setObservations(prev => [obs, ...prev])
    setAdding(false)
    if (!files.length) return
    const uploaded = []
    for (const file of files) {
      const fd = new FormData()
      fd.append('file', file)
      try { uploaded.push((await uploadObservationAttachment(obs.id, fd)).data) } catch { /* reported below */ }
    }
    if (uploaded.length < files.length) toast(to.photosError)
    obs = { ...obs, attachments: uploaded }
    replace(obs)
  }

  async function handleUpdate(id, form) {
    const res = await updateObservation(id, form)
    replace(res.data)
    setEditingId(null)
  }

  async function handleDelete(o) {
    if (!await askConfirm(to.deleteConfirm)) return
    try {
      await deleteObservation(o.id)
      setObservations(prev => prev.filter(x => x.id !== o.id))
    } catch {
      toast(t.common.error500)
    }
  }

  const toForm = o => ({ observed_on: o.observed_on, observed_time: o.observed_time || '', text: o.text, condition_id: o.condition_id ? String(o.condition_id) : '' })
  const blank = () => ({ observed_on: todayISO(), observed_time: nowHHMM(), text: '', condition_id: '' })

  return (
    <div className="panel-card">
      {adding && (
        <ObservationForm key={formKey} initial={blank()} conditions={conditions} withPhotos onSave={handleCreate} onCancel={() => setAdding(false)} t={t} />
      )}

      {linked.length > 0 && (
        <div className="filters" style={{ marginBottom: 12 }}>
          {[{ id: 'all', name: to.filterAll }, ...linked].map(c => (
            <button key={c.id} className="chip chip-xs" aria-pressed={filter === c.id} data-on={filter === c.id ? '1' : '0'} onClick={() => setFilter(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
      )}

      {sorted.length === 0 && !adding ? (
        <div className="section-empty">
          <span className="se-emoji">📝</span>
          <h3 className="t-h3" style={{ margin: '0 0 6px' }}>{to.emptyTitle}</h3>
          <p className="t-bodysm" style={{ margin: 0 }}>{to.emptySub}</p>
        </div>
      ) : (
        <ul className="row-list">
          {shown.map(o => (
            editingId === o.id ? (
              <li key={o.id} style={{ paddingTop: 12 }}>
                <ObservationForm initial={toForm(o)} conditions={conditions} onSave={form => handleUpdate(o.id, form)} onCancel={() => setEditingId(null)} t={t}>
                  <Attachments
                    attachments={o.attachments}
                    setAttachments={fn => replace({ ...o, attachments: fn(o.attachments) })}
                    upload={fd => uploadObservationAttachment(o.id, fd)}
                    labels={to}
                  />
                </ObservationForm>
              </li>
            ) : (
              <li className="row-item obs-item" key={o.id}>
                <div className="rem-ic observation"><NotebookPen size={17} /></div>
                <div className="grow">
                  <div className="meta">
                    {formatDate(o.observed_on, lang)}
                    {o.observed_time && <> · {o.observed_time}</>}
                    {o.created_by_username && <> · {to.by.replace('{user}', o.created_by_username)}</>}
                  </div>
                  <p className="obs-text">{o.text}</p>
                  {o.condition_name && <span className={`cond-chip cond-${o.condition_kind}`}>{o.condition_name}</span>}
                  {o.attachments.length > 0 && (
                    <div className="obs-photos">
                      {o.attachments.map(a => (
                        <a key={a.id} className="obs-thumb" href={a.file_url} target="_blank" rel="noopener noreferrer" title={a.file_name}>
                          {a.file_type === 'image' ? <img src={a.file_url} alt={a.file_name} /> : <span className="fic">PDF</span>}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
                {canEdit && (
                  <div className="row-actions">
                    <button className="icon-sm" onClick={() => { setEditingId(o.id); setAdding(false) }} aria-label={to.edit} title={to.edit}><Pencil size={14} /></button>
                    <button className="icon-sm danger" onClick={() => handleDelete(o)} aria-label={to.delete} title={to.delete}><Trash2 size={14} /></button>
                  </div>
                )}
              </li>
            )
          ))}
        </ul>
      )}
    </div>
  )
}
