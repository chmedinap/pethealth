import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Calendar, Check, FileText, FlaskConical, Paperclip, Sparkles, TrendingUp, Wallet, X } from 'lucide-react'
import Navbar from '../components/Navbar'
import { useLanguage } from '../context/LanguageContext'
import { createExam, getPetCheckups } from '../api'
import { formatDate, todayISO } from '../utils/format'
import { Field, FSection, usePetName } from '../components/FormParts'
import ExamValuesEditor, { valuePayload, validateValueDrafts } from '../components/ExamValuesEditor'

export default function AddExam() {
  const { id: petId } = useParams()
  const navigate = useNavigate()
  const { t, lang } = useLanguage()
  const ta = t.addExam
  const petName = usePetName(petId)
  const pdfInputRef = useRef(null)

  const [form, setForm] = useState({ exam_type: '', exam_date: todayISO(), lab_name: '', checkup_id: '', notes: '', cost: '' })
  const [pdfFile, setPdfFile] = useState(null)
  const [values, setValues] = useState([])
  const [valueErrors, setValueErrors] = useState({})
  const [checkups, setCheckups] = useState([])
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    getPetCheckups(petId).then(res => setCheckups(res.data)).catch(() => {})
  }, [petId])

  function set(key, val) {
    setForm(f => ({ ...f, [key]: val }))
    if (errors[key]) setErrors(e => ({ ...e, [key]: '' }))
  }

  function handlePdfSelect(e) {
    const file = e.target.files[0]
    if (file) setPdfFile(file)
    e.target.value = ''
  }

  async function handleSubmit() {
    const e = {}
    if (!form.exam_type.trim()) e.exam_type = ta.examTypeRequired
    if (!form.exam_date) e.exam_date = ta.dateRequired
    const ve = validateValueDrafts(values)
    setErrors(e)
    setValueErrors(ve)
    if (Object.keys(e).length || Object.keys(ve).length) return
    setLoading(true)
    try {
      const fd = new FormData()
      fd.append('exam_type', form.exam_type)
      fd.append('exam_date', form.exam_date)
      if (form.lab_name) fd.append('lab_name', form.lab_name)
      if (form.checkup_id) fd.append('checkup_id', form.checkup_id)
      if (form.notes) fd.append('notes', form.notes)
      if (form.cost !== '') fd.append('cost', form.cost)
      if (pdfFile) fd.append('pdf', pdfFile)
      if (values.length > 0) fd.append('values', JSON.stringify(values.map(valuePayload)))
      await createExam(petId, fd)
      navigate(`/pets/${petId}`)
    } catch (err) {
      setErrors({ submit: err.response?.data?.error || ta.saveError })
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Navbar />
      <main style={{ paddingLeft: 24, paddingRight: 24, paddingBottom: 24, maxWidth: 1200, margin: '0 auto', boxSizing: 'border-box' }}>
        <div className="screen form-wrap">

          <button className="back-btn" onClick={() => navigate(-1)}>
            <ArrowLeft size={18} strokeWidth={2.4} />
            {t.common.back}
          </button>

          <div className="form-hero">
            <div className="fh-ic fh-ic-exam">
              <FlaskConical size={26} />
            </div>
            <div style={{ flex: 1 }}>
              <h1 className="t-h2" style={{ margin: '0 0 3px' }}>{ta.title}{petName && ` · ${petName}`}</h1>
              <p>{ta.subtitle}</p>
            </div>
          </div>

          <FSection n="1" icon={FlaskConical} title={ta.examSection} sub={ta.examSub} delay={0}>
            <div className="fgrid">
              <Field label={ta.examType} required error={errors.exam_type}>
                <input className="input" placeholder={ta.examTypePlaceholder} value={form.exam_type} onChange={e => set('exam_type', e.target.value)} />
              </Field>
              <Field label={ta.date} required error={errors.exam_date}>
                <div className="input-ic">
                  <Calendar size={18} />
                  <input className="input" type="date" value={form.exam_date} onChange={e => set('exam_date', e.target.value)} />
                </div>
              </Field>
              <Field label={ta.lab}>
                <input className="input" placeholder={ta.labPlaceholder} value={form.lab_name} onChange={e => set('lab_name', e.target.value)} />
              </Field>
              <Field label={t.common.cost}>
                <div className="input-ic">
                  <Wallet size={18} />
                  <input className="input" type="number" min="0" step="0.01" inputMode="decimal" placeholder={t.common.costPlaceholder} value={form.cost} onChange={e => set('cost', e.target.value)} />
                </div>
              </Field>
              <Field label={ta.checkupAssoc} span2>
                <select className="input" value={form.checkup_id} onChange={e => set('checkup_id', e.target.value)}>
                  <option value="">{ta.noCheckup}</option>
                  {checkups.map(c => <option key={c.id} value={c.id}>{`${formatDate(c.checkup_date, lang)} · ${c.reason}`}</option>)}
                </select>
              </Field>
            </div>
          </FSection>

          <FSection n="2" icon={TrendingUp} title={ta.resultsSection} sub={ta.resultsSub} delay={70}>
            <ExamValuesEditor values={values} onChange={setValues} errors={valueErrors} t={t} />
          </FSection>

          <FSection n="3" icon={Paperclip} title={ta.fileSection} sub={ta.fileSub} delay={140}>
            <input ref={pdfInputRef} type="file" accept="application/pdf" hidden onChange={handlePdfSelect} />
            {pdfFile ? (
              <div className="attach-item" style={{ marginBottom: 14 }}>
                <FileText size={18} aria-hidden="true" style={{ color: 'var(--danger-ink)', flexShrink: 0 }} />
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pdfFile.name}</span>
                <button type="button" className="icon-btn" onClick={() => setPdfFile(null)} aria-label={ta.pdfRemove} title={ta.pdfRemove}>
                  <X size={16} />
                </button>
              </div>
            ) : (
              <button type="button" className="btn btn-outline btn-sm" style={{ marginBottom: 14 }} onClick={() => pdfInputRef.current?.click()}>
                <Paperclip size={16} /> {ta.pdfBtn}
              </button>
            )}
            <Field label={ta.notes} span2>
              <textarea className="textarea" placeholder={ta.notesPlaceholder} value={form.notes} onChange={e => set('notes', e.target.value)} />
            </Field>
          </FSection>

          {errors.submit && <p role="alert" className="form-submit-error">{errors.submit}</p>}

          <div className="savebar">
            <div className="sb-glass">
              <span className="sb-note">
                <Sparkles size={16} style={{ color: 'var(--primary-ink)' }} />
                {ta.saveNote}
              </span>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => navigate(-1)}>{t.common.cancel}</button>
                <button className="btn btn-primary btn-sm" onClick={handleSubmit} disabled={loading}>
                  <Check size={16} strokeWidth={2.8} />
                  {loading ? t.common.saving : ta.submit}
                </button>
              </div>
            </div>
          </div>

        </div>
      </main>
    </>
  )
}
