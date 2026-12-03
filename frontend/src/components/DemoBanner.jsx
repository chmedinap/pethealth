import { Info } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import { formatDemoEnd } from '../utils/format'

// Hosted demo only: on every signed-in page, says the data is throwaway and when it goes
export default function DemoBanner({ expiresAt }) {
  const { t, lang } = useLanguage()
  const today = new Date(expiresAt).toDateString() === new Date().toDateString()
  const text = (today ? t.demo.bannerToday : t.demo.banner).replace('{when}', formatDemoEnd(expiresAt, lang))
  return (
    <div className="demo-banner" role="note">
      <Info size={18} aria-hidden="true" />
      <p>
        {text}{' '}
        <a href="https://pethealth.dev" target="_blank" rel="noopener noreferrer">{t.demo.install} →</a>
      </p>
    </div>
  )
}
