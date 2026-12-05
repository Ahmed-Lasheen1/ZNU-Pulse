// Per-route SEO data: which pages may be indexed, and the title/description each one gets.

export const SITE_URL = 'https://znu-pulse.vercel.app'
export const SITE_NAME = 'ZNU Pulse'

const HOME_TITLE = 'ZNU Pulse | MCQ Bank, Study Materials & Exam Prep for ZNU Medical Students'
const HOME_DESCRIPTION =
  'ZNU Pulse is a study platform for Zagazig National University medical students: medical MCQ bank, flashcards, summaries, exam schedules and study checklists.'

// Public pages Google may index. Keep in sync with public/sitemap.xml.
const INDEXABLE_PAGES = {
  '/': { title: HOME_TITLE, description: HOME_DESCRIPTION },
  '/mcq': {
    title: 'Medical MCQ Bank & Mock Exams | ZNU Pulse',
    description: 'Practice medical MCQs by module, subject and lesson, take mock exams and stage simulators, and review your mistakes. Built for Zagazig National University medical students.',
  },
  '/schedule': {
    title: 'Study Plans & Exam Schedules | ZNU Pulse',
    description: 'Module-by-module study plans and exam dates with countdowns for Zagazig National University medical students.',
  },
  '/checklist': {
    title: 'Exam Study Checklist | ZNU Pulse',
    description: 'Track the topics left to study before exam day, with optional deadlines and reminders. A study checklist for ZNU medical students.',
  },
  '/pulse-check': {
    title: 'Pulse Check: Anonymous Questions & Polls | ZNU Pulse',
    description: 'Ask questions, share suggestions and vote in polls anonymously. A community space for ZNU medical students.',
  },
}

// Private or parameter-driven pages that must stay out of Google's index (also enforced by headers in vercel.json).
const NOINDEX_PAGES = {
  '/admin': { title: 'Admin | ZNU Pulse', robots: 'noindex, nofollow' },
  '/auth': { title: 'Sign in | ZNU Pulse', robots: 'noindex, nofollow' },
  '/profile': { title: 'Profile | ZNU Pulse', robots: 'noindex, nofollow' },
  '/reset-password': { title: 'Reset password | ZNU Pulse', robots: 'noindex, nofollow' },
  '/review': { title: 'Review | ZNU Pulse', robots: 'noindex' },
  '/search': { title: 'Search | ZNU Pulse', robots: 'noindex' },
  '/files': { title: 'Files | ZNU Pulse', robots: 'noindex' },
  '/summaries': { title: 'Summaries | ZNU Pulse', robots: 'noindex' },
  '/flashcards': { title: 'Flashcards | ZNU Pulse', robots: 'noindex' },
}

const INDEX_ROBOTS = 'index, follow, max-image-preview:large'

// Removes a trailing slash (except for the home page) so each page has one canonical form.
function normalizePath(pathname) {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/'
}

// Returns title, description, robots and canonical URL for a route; unknown routes are noindex to avoid soft 404s.
export function seoForPath(pathname) {
  const path = normalizePath(pathname)

  const page = INDEXABLE_PAGES[path]
  if (page) {
    return {
      title: page.title,
      description: page.description,
      robots: INDEX_ROBOTS,
      canonical: path === '/' ? `${SITE_URL}/` : `${SITE_URL}${path}`,
    }
  }

  const hidden = NOINDEX_PAGES[path]
  if (hidden) {
    return { title: hidden.title, description: HOME_DESCRIPTION, robots: hidden.robots, canonical: `${SITE_URL}${path}` }
  }

  if (path.startsWith('/module/')) {
    return { title: 'Module | ZNU Pulse', description: HOME_DESCRIPTION, robots: 'noindex', canonical: `${SITE_URL}${path}` }
  }

  return { title: 'Page not found | ZNU Pulse', description: HOME_DESCRIPTION, robots: 'noindex', canonical: `${SITE_URL}/` }
}
