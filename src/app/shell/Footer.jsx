import { useState, useEffect, useLayoutEffect } from 'react'
import { motion } from 'framer-motion'
import { getPulseTheme, pulseFonts, ON_BACKGROUND } from '@/shared/theme/premiumTheme'
import { HOME_ENTRANCE_END } from '@/shared/theme/pulseMotion'
import { WhatsAppIcon } from '@/shared/icons/tool-icons'
import Button from '@/shared/ui/controls/Button'

const WHATSAPP_URL = 'https://wa.me/qr/AFP6XCVC2BJHO1'

const HIDDEN = { opacity: 0, y: 20 }
const VISIBLE = { opacity: 1, y: 0 }

// Site footer: wordmark, credit, contact and back-to-top buttons; colors follow the current color mode.
// Its only animation is the Home entrance (it fades in once Home's own entrance has finished); there is no scroll reveal.
export default function Footer({ dark, animate = false }) {
  const pt = getPulseTheme(dark)
  const year = new Date().getFullYear()

  const [armed, setArmed] = useState(animate)
  const [released, setReleased] = useState(!animate)

  // Arms the entrance animation when Home asks for it.
  useEffect(() => {
    if (animate) setArmed(true)
  }, [animate])

  // Holds the footer back until Home's own entrance has finished.
  useLayoutEffect(() => {
    if (!armed) return
    setReleased(false)
    const t = setTimeout(() => setReleased(true), HOME_ENTRANCE_END * 1000)
    return () => clearTimeout(t)
  }, [armed])

  const show = !armed || released

  // Scrolls back to the top of the page.
  function backToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Opens the WhatsApp contact link in a new tab.
  function openContact() {
    window.open(WHATSAPP_URL, '_blank', 'noopener,noreferrer')
  }

  return (
    <motion.footer
      initial={armed ? HIDDEN : false}
      animate={show ? VISIBLE : HIDDEN}
      transition={{ duration: 0.7 }}
      style={{
        position: 'relative',
        zIndex: 1,
        overflow: 'hidden',
        borderTop: `1px solid ${pt.border}`,
        fontFamily: pulseFonts.body,
      }}
    >
      <style>{`
        .site-footer-wordmark {
          font-size: clamp(36px, 10vw, 96px);
        }
        .site-footer-legal {
          display: flex; flex-direction: column; align-items: center;
          gap: 6px; padding: 18px 0 22px; text-align: center;
        }
      `}</style>

      <div aria-hidden style={{ textAlign: 'center', padding: '44px 20px 8px' }}>
        <div className="site-footer-wordmark" style={{
          fontFamily: pulseFonts.display, fontWeight: 800, letterSpacing: 2,
          lineHeight: 1, whiteSpace: 'nowrap',
          background: `linear-gradient(135deg, ${ON_BACKGROUND.muted}, ${pt.cobalt}55)`,
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          opacity: 0.55,
        }}>
          ZNU PULSE
        </div>
      </div>

      <div className="pulse-wide" style={{ padding: '0 20px' }}>
        <div className="site-footer-legal">
          <span style={{ color: ON_BACKGROUND.secondary, fontSize: 13, fontWeight: 600 }}>
            Designed & built by Ahmed Lasheen
          </span>

          <div style={{ marginTop: 2 }}>
            <Button dark={dark} variant="glass" role="link" aria-label="Contact us on WhatsApp" onClick={openContact} color={ON_BACKGROUND.secondary} style={{ padding: '6px 14px', gap: 7 }}>
              <WhatsAppIcon color={ON_BACKGROUND.secondary} size={14} />
              Contact us
            </Button>
          </div>

          <div style={{ marginTop: 4 }}>
            <Button dark={dark} variant="glass" onClick={backToTop} color={ON_BACKGROUND.secondary} style={{ padding: '6px 14px' }}>
              ↑ Back to top
            </Button>
          </div>

          <span style={{ color: ON_BACKGROUND.muted, fontSize: 12, fontWeight: 600 }}>
            © {year} ZNU Pulse
          </span>
        </div>
      </div>
    </motion.footer>
  )
}
