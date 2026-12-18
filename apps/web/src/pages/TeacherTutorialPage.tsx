import { useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  LogIn,
  PlayCircle,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react'

const chapters = [
  { time: 0, label: 'Pengenalan & skop akses guru' },
  { time: 19, label: 'Akaun guru dan skop akses' },
  { time: 38, label: 'Jemputan & kata laluan' },
  { time: 58, label: 'Log masuk ke CQMS' },
  { time: 77, label: 'Pintasan dalam Dashboard Guru' },
  { time: 92, label: 'Guna CQMS di telefon' },
  { time: 106, label: 'Cari pelajar bimbingan anda' },
  { time: 124, label: 'Kenali tab profil pelajar' },
  { time: 145, label: 'Buka senarai Lessons pelajar' },
  { time: 156, label: 'Remarks dan Checklist pelajaran' },
  { time: 174, label: 'Classes — kelas anda' },
  { time: 191, label: 'Butiran dan waktu kelas' },
  { time: 208, label: 'Semak Lessons hari ini' },
  { time: 226, label: 'Pilih kelas dan tarikh' },
  { time: 237, label: 'Kehadiran, masa dan kredit' },
  { time: 255, label: 'Kemajuan, checklist dan gred' },
  { time: 274, label: 'Tulis komen dan hantar skor' },
  { time: 290, label: 'Betulkan rekod dengan sebab' },
  { time: 307, label: 'Cari rekod lama di Lesson history' },
  { time: 324, label: 'Semak payout sendiri' },
  { time: 340, label: 'Rutin ringkas guru CQMS' },
]

const capabilities = [
  {
    icon: Users,
    title: 'Pelajar & kelas sendiri',
    text: 'Lihat pelajar, kelas, jadual mingguan dan profil pelajar di bawah bimbingan anda sahaja.',
  },
  {
    icon: BookOpen,
    title: 'Skor & komen pelajaran',
    text: 'Rekod skor pelajaran, gred, checklist dan remarks. Semak komen guru dalam tab Lessons.',
  },
  {
    icon: Smartphone,
    title: 'Boleh guna di telefon',
    text: 'Paparan mudah alih dengan menu sidebar, jadual boleh skrol dan semua tindakan guru.',
  },
  {
    icon: ShieldCheck,
    title: 'Akses selamat & terhad',
    text: 'Data kewangan dan pengurusan pelajar/kelas kekal dengan pentadbir atau penyelia.',
  },
]

export function TeacherTutorialPage() {
  const videoRef = useRef<HTMLVideoElement>(null)

  const seekTo = (time: number) => {
    const video = videoRef.current
    if (!video) {
      window.location.hash = 'video'
      return
    }
    video.currentTime = time
    video.focus()
    video.play().catch(() => null)
    document.getElementById('video')?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    })
  }

  return (
    <div className="tutorial-page">
      <header className="tutorial-topbar">
        <Link className="brand" to="/" aria-label="CQMS home">
          <span className="brand-mark">
            <img src="/cqms-icon.png" alt="CQMS" />
          </span>
          <span>
            <span className="brand-name">CQMS</span>
            <span className="brand-sub">Celik Al-Quran</span>
          </span>
        </Link>
        <div className="tutorial-top-actions">
          <a className="tutorial-top-link" href="#video">
            Video
          </a>
          <a className="tutorial-top-link" href="#pdf">
            PDF
          </a>
          <Link className="btn btn-secondary btn-sm" to="/login">
            <LogIn className="icon" aria-hidden="true" />
            Log masuk
          </Link>
        </div>
      </header>

      <main>
        <section className="tutorial-hero">
          <div className="tutorial-hero-inner">
            <span className="tutorial-pill">Panduan Guru CQMS v3</span>
            <h1>
              Belajar guna <span>CQMS</span> dalam beberapa minit.
            </h1>
            <p>
              Video arahan dan panduan PDF untuk guru Celik Al-Quran — dari
              pertama kali log masuk, melihat pelajar, merekod skor pelajaran
              hingga menyemak payout sendiri.
            </p>
            <div className="tutorial-hero-actions">
              <button
                className="btn btn-primary tutorial-btn-gold"
                type="button"
                onClick={() => seekTo(0)}
              >
                <PlayCircle className="icon" aria-hidden="true" />
                Tonton video
              </button>
              <a
                className="btn tutorial-btn-outline"
                href="/tutorials/guru/Panduan-Guru-CQMS.pdf"
                target="_blank"
                rel="noreferrer"
              >
                <FileText className="icon" aria-hidden="true" />
                Buka panduan PDF
              </a>
            </div>
            <div className="tutorial-hero-meta">
              <span>
                <CheckCircle2 className="icon icon-sm" aria-hidden="true" />
                Skrip GPT Luna | suara AI Bahasa Melayu | 5 minit 58 saat
              </span>
              <span>
                <CheckCircle2 className="icon icon-sm" aria-hidden="true" />
                PDF 14 halaman bergambar
              </span>
              <span>
                <CheckCircle2 className="icon icon-sm" aria-hidden="true" />
                Percuma untuk semua guru CQMS
              </span>
            </div>
          </div>
        </section>

        <div className="tutorial-content">
          <section className="tutorial-card tutorial-video-card" id="video">
            <div className="tutorial-card-head">
              <div>
                <span className="tutorial-kicker">Video arahan</span>
                <h2>Panduan Guru CQMS v3</h2>
                <p>
                  Tekan play untuk menonton. Gunakan senarai bab di bawah untuk
                  terus ke bahagian yang anda perlukan.
                </p>
              </div>
              <a
                className="btn btn-secondary btn-sm"
                href="/tutorials/guru/Video-Panduan-Guru-CQMS.mp4"
                download
              >
                <Download className="icon" aria-hidden="true" />
                Muat turun video
              </a>
            </div>
            <div className="tutorial-video-wrap">
              <video
                ref={videoRef}
                controls
                playsInline
                preload="metadata"
                poster="/tutorials/guru/poster.jpg"
              >
                <source
                  src="/tutorials/guru/Video-Panduan-Guru-CQMS.mp4"
                  type="video/mp4"
                />
                Pelayar anda tidak menyokong video HTML5. Sila muat turun video
                untuk menonton.
              </video>
            </div>
            <div className="tutorial-chapters">
              <h3>Kandungan video</h3>
              <div className="tutorial-chapter-grid">
                {chapters.map((chapter, index) => (
                  <button
                    key={chapter.label}
                    className="tutorial-chapter"
                    type="button"
                    onClick={() => seekTo(chapter.time)}
                  >
                    <span className="tutorial-chapter-num">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span>{chapter.label}</span>
                    <span className="tutorial-chapter-time">
                      {Math.floor(chapter.time / 60)}:
                      {String(chapter.time % 60).padStart(2, '0')}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="tutorial-card tutorial-pdf-card" id="pdf">
            <div className="tutorial-pdf-icon">
              <FileText className="icon" aria-hidden="true" />
            </div>
            <div className="tutorial-pdf-copy">
              <span className="tutorial-kicker">Panduan bergambar</span>
              <h2>Panduan Guru CQMS — PDF</h2>
              <p>
                14 halaman langkah demi langkah dengan tangkapan skrin sebenar:
                login, jemputan, Dashboard, Students, Classes, Lessons, Lesson
                score, pembetulan skor, Lesson history dan My payouts.
              </p>
              <div className="tutorial-pdf-actions">
                <a
                  className="btn btn-primary"
                  href="/tutorials/guru/Panduan-Guru-CQMS.pdf"
                  target="_blank"
                  rel="noreferrer"
                >
                  <FileText className="icon" aria-hidden="true" />
                  Buka PDF
                </a>
                <a
                  className="btn btn-secondary"
                  href="/tutorials/guru/Panduan-Guru-CQMS.pdf"
                  download
                >
                  <Download className="icon" aria-hidden="true" />
                  Muat turun PDF
                </a>
              </div>
            </div>
          </section>

          <section className="tutorial-section">
            <div className="tutorial-section-head">
              <span className="tutorial-kicker">Akses guru</span>
              <h2>Apa yang guru boleh lakukan dalam CQMS</h2>
            </div>
            <div className="tutorial-capability-grid">
              {capabilities.map((item) => {
                const Icon = item.icon
                return (
                  <article className="tutorial-capability" key={item.title}>
                    <span className="tutorial-capability-icon">
                      <Icon className="icon" aria-hidden="true" />
                    </span>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </article>
                )
              })}
            </div>
          </section>

          <section className="tutorial-cta">
            <div>
              <span className="tutorial-kicker">Sudah ada akaun?</span>
              <h2>Log masuk dan mula gunakan CQMS</h2>
              <p>
                Buka pautan jemputan daripada pentadbir untuk menetapkan kata
                laluan, kemudian log masuk di app.celikquran.com.
              </p>
            </div>
            <Link className="btn tutorial-btn-gold" to="/login">
              Buka halaman log masuk
              <ArrowRight className="icon" aria-hidden="true" />
            </Link>
          </section>
        </div>
      </main>

      <footer className="tutorial-footer">
        <div className="tutorial-footer-inner">
          <div className="tutorial-footer-brand">
            <img src="/cqms-icon.png" alt="CQMS" />
            <div>
              <strong>CQMS · Celik Al-Quran</strong>
              <span>app.celikquran.com</span>
            </div>
          </div>
          <p>
            Perlukan akses atau bantuan? Hubungi pentadbir CQMS.
          </p>
        </div>
      </footer>
    </div>
  )
}
