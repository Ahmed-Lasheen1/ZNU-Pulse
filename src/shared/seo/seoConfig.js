
export const SITE_URL = 'https://znu-pulse.vercel.app'
export const SITE_NAME = 'ZNU Pulse'

const HOME_TITLE =
  'ZNU Pulse | Your Medical Journey, All in One Place'

const HOME_DESCRIPTION =
  'رحلتك في كلية الطب تستحق تجربة مذاكرة أفضل. كل أدواتك ومواردك التعليمية في مكان واحد مع ZNU Pulse. منصة متكاملة لطلاب كلية الطب بجامعة الزقازيق الأهلية، تضم بنك أسئلة MCQ، امتحانات تجريبية، فلاش كاردز، ملخصات وملفات المحاضرات. Your medical study platform for MCQs, flashcards, summaries and exam preparation.'

// Public pages Google may index. Keep in sync with public/sitemap.xml.
const INDEXABLE_PAGES = {
  '/': {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
  },
  '/mcq': {
    title: 'بنك أسئلة طب الزقازيق الأهلية | Medical MCQ Bank | ZNU Pulse',
    description:
      'اختبر معلوماتك وطوّر مستواك مع بنك أسئلة الطب من ZNU Pulse. تدرب على أسئلة MCQ حسب الموديول والمادة والمحاضرة، واستعد للامتحانات من خلال الاختبارات التجريبية ومحاكاة الامتحانات. Practice medical MCQs, mock exams and exam simulators for Zagazig National University medical students.',
  },
  '/schedule': {
    title: 'جدول المذاكرة والامتحانات | Study Schedule | ZNU Pulse',
    description:
      'خليك منظم وعارف خطوتك الجاية. تابع جداول الموديولات والمحاضرات ومواعيد الامتحانات، ونظم رحلتك الدراسية مع ZNU Pulse. Study schedules, module plans and exam dates for Zagazig National University medical students.',
  },
  '/checklist': {
    title: 'متابعة المذاكرة وإنجاز المنهج | Study Checklist | ZNU Pulse',
    description:
      'كل خطوة في مذاكرتك بتفرق. تابع إنجازك في الموضوعات والمحاضرات، وحدد الأجزاء المتبقية واستعد لامتحاناتك بثقة. Track your medical study progress and organize your exam preparation with ZNU Pulse.',
  },
  '/pulse-check': {
    title: 'Pulse Check | مجتمع طلاب طب الزقازيق الأهلية',
    description:
      'مساحة تجمع طلاب طب جامعة الزقازيق الأهلية. شارك أسئلتك ومقترحاتك، وعبّر عن رأيك من خلال استطلاعات الرأي بشكل مجهول. Ask questions, share feedback and participate in anonymous student polls.',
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

// Pages that also exist per module as "/page/slug/stage"; those addresses are never indexed.
const MODULE_SUBPAGES = ['/mcq', '/schedule', '/files', '/summaries', '/flashcards']

const INDEX_ROBOTS = 'index, follow, max-image-preview:large'

// Removes a trailing slash (except for the home page) so each page has one canonical form.
function normalizePath(pathname) {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/'
}

// Returns title, description, robots and canonical URL for a route.
// A module sub-page takes its page's title and points its canonical URL at the plain page.
// Any other path is noindex: it is either a module page (which sets its own title once the module loads) or a missing page.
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

  const base = `/${path.split('/')[1] || ''}`
  if (MODULE_SUBPAGES.includes(base)) {
    const parent = INDEXABLE_PAGES[base] || NOINDEX_PAGES[base]
    return {
      title: parent.title,
      description: parent.description || HOME_DESCRIPTION,
      robots: 'noindex',
      canonical: `${SITE_URL}${base}`,
    }
  }

  return { title: SITE_NAME, description: HOME_DESCRIPTION, robots: 'noindex', canonical: `${SITE_URL}/` }
}
