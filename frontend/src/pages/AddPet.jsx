import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Camera, Check, ClipboardList, PawPrint, Scale, Sparkles } from 'lucide-react'
import Navbar from '../components/Navbar'
import { useLanguage } from '../context/LanguageContext'
import { getPet, createPet, updatePet, uploadPetPhoto } from '../api'
import { SPECIES, speciesMeta, speciesLabel } from '../utils/species'
import { todayISO } from '../utils/format'
import { Field, FSection } from '../components/FormParts'

export default function AddPet() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { t } = useLanguage()
  const tp = t.addPet
  const isEdit = !!id
  const fileInputRef = useRef(null)

  const [form, setForm] = useState({ name: '', species: 'dog', breed: '', birth_date: '', gender: '', weight_kg: '', notes: '' })
  const [savedName, setSavedName] = useState('')
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [loadingPet, setLoadingPet] = useState(isEdit)

  useEffect(() => {
    if (!isEdit) return
    getPet(id).then(res => {
      const p = res.data
      setForm({ name: p.name || '', species: p.species || 'dog', breed: p.breed || '', birth_date: p.birth_date || '', gender: p.gender || '', weight_kg: p.weight_kg ?? '', notes: p.notes || '' })
      setSavedName(p.name || '')
      if (p.photo_url) setPhotoPreview(p.photo_url)
    }).finally(() => setLoadingPet(false))
  }, [id, isEdit])

  function set(key, val) {
    setForm(f => ({ ...f, [key]: val }))
    if (errors[key]) setErrors(e => ({ ...e, [key]: '' }))
  }

  function handlePhotoSelect(e) {
    const file = e.target.files[0]
    if (!file) return
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
    e.target.value = ''
  }

  async function handleSubmit() {
    const e = {}
    if (!form.name.trim()) e.name = tp.nameRequired
    if (!form.species) e.species = tp.speciesRequired
    setErrors(e)
    if (Object.keys(e).length) return
    setLoading(true)
    try {
      const body = { ...form, weight_kg: form.weight_kg !== '' ? parseFloat(form.weight_kg) : null, today: todayISO() }
      let petId = id
      if (isEdit) {
        await updatePet(id, body)
      } else {
        const res = await createPet(body)
        petId = res.data.id
      }
      if (photoFile) {
        const fd = new FormData()
        fd.append('photo', photoFile)
        await uploadPetPhoto(petId, fd)
      }
      navigate(`/pets/${petId}`)
    } catch (err) {
      setErrors({ submit: err.response?.data?.error || tp.saveError })
    } finally {
      setLoading(false)
    }
  }

  if (loadingPet) return <><Navbar /><div style={{ paddingTop: '120px', textAlign: 'center', color: 'var(--text-muted)' }}>{t.common.loading}</div></>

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
            <div className="fh-ic">
              <PawPrint size={26} />
            </div>
            <div style={{ flex: 1 }}>
              <h1 className="t-h2" style={{ margin: '0 0 3px' }}>{isEdit ? `${tp.titleEdit} · ${savedName}` : tp.titleNew}</h1>
              <p>{isEdit ? tp.subtitleEdit.replace('{name}', savedName) : tp.subtitleNew}</p>
            </div>
          </div>

          <FSection n="1" icon={PawPrint} title={tp.identitySection} sub={tp.identitySub} delay={0}>
            <div className="pet-photo-pick">
              <div className="pet-photo-preview">
                {photoPreview
                  ? <img src={photoPreview} alt="" />
                  : <span aria-hidden="true">{speciesMeta(form.species).emoji}</span>}
              </div>
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" hidden onChange={handlePhotoSelect} />
              <button type="button" className="btn btn-outline btn-sm" onClick={() => fileInputRef.current?.click()}>
                <Camera size={16} /> {photoPreview ? tp.photoChange : tp.photoUpload}
              </button>
            </div>
            <div className="fgrid">
              <Field label={tp.name} required error={errors.name}>
                <input className="input" placeholder={tp.namePlaceholder} value={form.name} onChange={e => set('name', e.target.value)} />
              </Field>
              <Field label={tp.species} required error={errors.species}>
                <select className="input" value={form.species} onChange={e => set('species', e.target.value)}>
                  {SPECIES.map(s => <option key={s} value={s}>{speciesMeta(s).emoji} {speciesLabel(s, t)}</option>)}
                </select>
              </Field>
            </div>
          </FSection>

          <FSection n="2" icon={ClipboardList} title={tp.detailsSection} sub={tp.detailsSub} delay={70}>
            <div className="fgrid">
              <Field label={tp.breed}>
                <input className="input" placeholder={tp.breedPlaceholder} value={form.breed} onChange={e => set('breed', e.target.value)} />
              </Field>
              <Field label={tp.birthDate}>
                <input className="input" type="date" max={todayISO()} value={form.birth_date} onChange={e => set('birth_date', e.target.value)} />
              </Field>
              <Field label={tp.gender}>
                <select className="input" value={form.gender} onChange={e => set('gender', e.target.value)}>
                  <option value="">{tp.noGender}</option>
                  <option value="male">{tp.maleOption}</option>
                  <option value="female">{tp.femaleOption}</option>
                </select>
              </Field>
              <Field label={tp.weight}>
                <div className="input-ic">
                  <Scale size={18} />
                  <input className="input" type="number" step="0.1" min="0" inputMode="decimal" placeholder={tp.weightPlaceholder} value={form.weight_kg} onChange={e => set('weight_kg', e.target.value)} />
                </div>
              </Field>
              <Field label={tp.notes} span2>
                <textarea className="textarea" placeholder={tp.notesPlaceholder} value={form.notes} onChange={e => set('notes', e.target.value)} />
              </Field>
            </div>
          </FSection>

          {errors.submit && <p role="alert" className="form-submit-error">{errors.submit}</p>}

          <div className="savebar">
            <div className="sb-glass">
              <span className="sb-note">
                <Sparkles size={16} style={{ color: 'var(--primary-ink)' }} />
                {tp.saveNote}
              </span>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => navigate(-1)}>{t.common.cancel}</button>
                <button className="btn btn-primary btn-sm" onClick={handleSubmit} disabled={loading}>
                  <Check size={16} strokeWidth={2.8} />
                  {loading ? t.common.saving : (isEdit ? tp.submitEdit : tp.submitNew)}
                </button>
              </div>
            </div>
          </div>

        </div>
      </main>
    </>
  )
}
