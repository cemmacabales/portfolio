import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence, useInView, useReducedMotion } from 'framer-motion' // eslint-disable-line no-unused-vars
import { ArrowUpRight, ArrowDown, ArrowRight, Github, Smartphone, Trophy, Pause, Play } from 'lucide-react'
import ShapeWaves from './ShapeWaves'
import HeroDesk from './HeroDesk'
import AssistantTile from './AssistantTile'
import FilmPlayer from './FilmPlayer'
import LocalTime from './LocalTime'
import ResumePage from '../assets/resume-page.webp'
import { profile, featured } from '../data/portfolio'
import { barongPhoto, gradPhoto, PORTRAIT_SIZES, REEL_SIZES } from '../data/photos'
import { usePageVisible } from '../hooks/useCycle'
import { useBooted } from '../hooks/useBooted'
import { useDeferredMedia, useSettled } from '../hooks/useSettled'
import { markReady } from '../boot'
import posthog from '../posthog'
import './HeroBento.css'

const HEADLINE = 'I build the model, and the product around it.'
const EASE = [0.16, 1, 0.3, 1]

const grid = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
}

// Tiles come into focus rather than slide in: a short rise plus a blur pull.
const rise = {
  hidden: { opacity: 0, y: 26, scale: 0.985, filter: 'blur(8px)' },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: { duration: 0.9, ease: EASE },
  },
}

const headline = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.3 } },
}

const word = {
  hidden: { opacity: 0, y: '0.45em', filter: 'blur(6px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.8, ease: EASE } },
}

// `backdrop` is each photo's own top-edge color, so the zoomed-out frame
// blends into the studio background instead of showing a band. `theme` is the
// site theme the outfit matches: flipping the theme brings that photo up.
const PORTRAITS = [
  { ...barongPhoto, alt: 'Carl smiling in a white barong', width: 1080, height: 1098, backdrop: '#2e323d', theme: 'light' },
  { ...gradPhoto, alt: 'Carl in graduation robes', width: 1080, height: 1117, backdrop: '#0b0b0b', theme: 'dark' },
]

const FADE = 0.9
const HOLD = 4

// The photo coming up fades in over the one on show, which stays put
// underneath until it's covered, so the swap never dips through a
// half-transparent frame. The one underneath is never hidden, just covered,
// and a touch smaller: so when it first paints (it loads once the page has
// settled) the browser doesn't count it as a new, larger paint than the
// portrait the page opened on, and LCP stays with the hero's entrance.
const PHOTO_IN = { opacity: [0, 1], scale: [1.05, 1] }
const PHOTO_UNDER = { opacity: 1, scale: 0.98 }
const UNDER_AFTER_FADE = { opacity: { duration: 0 }, scale: { delay: FADE, duration: 0 } }

/* ── Portrait: two photos that trade places ─────────────────── */
function Portrait({ theme }) {
  const ref = useRef(null)
  const inView = useInView(ref, { amount: 0.4 })
  const reduce = useReducedMotion()
  const pageVisible = usePageVisible()
  const booted = useBooted()
  const [index, setIndex] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [held, setHeld] = useState(false)
  const [matchedTheme, setMatchedTheme] = useState(theme)
  // The page opens on PORTRAITS[0]; the other photo loads once the page has
  // settled, or as soon as it's asked for.
  const settled = useSettled()
  const [bothWanted, setBothWanted] = useState(false)
  if (index !== 0 && !bothWanted) setBothWanted(true)

  // A theme flip crossfades to the matching photo and the rotation carries on
  // from there, even if the viewer had stopped it by picking a photo. If the
  // matching photo is already up and rotating, the timer keeps its place.
  if (theme !== matchedTheme) {
    setMatchedTheme(theme)
    setIndex(PORTRAITS.findIndex((photo) => photo.theme === theme))
    setHeld(false)
  }

  // Rotates unless reduced motion is on or the viewer picked a photo since the last theme flip.
  const auto = !reduce && !held
  const running = booted && inView && pageVisible && !hovered

  return (
    <figure
      ref={ref}
      className="main-photo"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      {PORTRAITS.map((photo, i) => {
        const on = i === index
        const load = i === 0 || settled || bothWanted
        return (
          <motion.div
            key={photo.src}
            className="portrait"
            style={{ '--backdrop': photo.backdrop, zIndex: on ? 2 : 1 }}
            initial={false}
            animate={on ? PHOTO_IN : PHOTO_UNDER}
            transition={on ? { duration: FADE, ease: EASE } : UNDER_AFTER_FADE}
            aria-hidden={!on}
          >
            <img
              src={load ? photo.src : undefined}
              srcSet={load ? photo.srcSet : undefined}
              sizes={PORTRAIT_SIZES}
              alt={on ? photo.alt : ''}
              width={photo.width}
              height={photo.height}
              // The photo on show is the page's largest paint.
              fetchPriority={on ? 'high' : 'low'}
              decoding="async"
            />
          </motion.div>
        )
      })}

      <figcaption className="overlay-pill photo-chip">Mapúa CS ’26 · AI specialization</figcaption>

      <button
        type="button"
        className="overlay-pill photo-dots"
        aria-label={`Photo ${index + 1} of ${PORTRAITS.length}. Show the next one`}
        onClick={() => {
          setIndex((index + 1) % PORTRAITS.length)
          setHeld(true)
        }}
      >
        {PORTRAITS.map((photo, i) => {
          const on = i === index
          return (
            <span
              key={photo.src}
              className={`photo-dot${on ? ' is-on' : ''}${on && auto ? ' is-timed' : ''}`}
              aria-hidden="true"
            >
              {on && auto && (
                // The fill is the timer: when it reaches the end, the photos swap.
                <span
                  key={index}
                  className="photo-fill"
                  style={{
                    animationDuration: `${HOLD}s`,
                    animationPlayState: running ? 'running' : 'paused',
                  }}
                  onAnimationEnd={() => setIndex((current) => (current + 1) % PORTRAITS.length)}
                />
              )}
            </span>
          )
        })}
      </button>
    </figure>
  )
}

/* ── Featured: the product, one screen at a time ────────────── */
const SLIDE = 3.2

// Each frame's screenshots: their pixel size, for the width/height hints.
const SHOT_SIZE = { browser: [1600, 1073], phone: [800, 1738] }

// `device` is 'browser' (a window bleeding off the corner) or 'phone' (an
// iPhone centered on a sky that follows the screen).
function FeaturedReel({ screens, device, url, name, logo, logoKind }) {
  const ref = useRef(null)
  const inView = useInView(ref, { amount: 0.35 })
  const reduce = useReducedMotion()
  const pageVisible = usePageVisible()
  const booted = useBooted()
  const [index, setIndex] = useState(0)
  const [toggled, setToggled] = useState(false)
  const [hovered, setHovered] = useState(false)
  // Off screen at first (on a phone it's far down), the screens load once the
  // page has settled; on screen, with the page.
  const load = useDeferredMedia(ref)

  // Plays by default; with reduced motion it starts paused, and the toggle flips it.
  const playing = reduce ? toggled : !toggled
  const running = booted && playing && inView && pageVisible && !hovered
  const count = screens.length
  const [shotWidth, shotHeight] = SHOT_SIZE[device]

  const shots =
    load &&
    screens.map((screen, i) => {
      // 0 is showing, count - 1 just left (exits left), the rest wait on the right.
      const offset = (i - index + count) % count
      const state =
        offset === 0
          ? { opacity: 1, x: '0%', filter: 'blur(0px)' }
          : offset === count - 1
            ? { opacity: 0, x: '-7%', filter: 'blur(6px)' }
            : { opacity: 0, x: '7%', filter: 'blur(6px)' }
      return (
        <motion.img
          key={screen.src}
          src={screen.src}
          srcSet={screen.srcSet}
          sizes={REEL_SIZES[device]}
          alt={offset === 0 ? screen.alt : ''}
          aria-hidden={offset !== 0}
          className="reel-shot"
          width={shotWidth}
          height={shotHeight}
          loading="lazy"
          decoding="async"
          initial={false}
          animate={state}
          transition={{ duration: 0.7, ease: EASE }}
        />
      )
    })

  return (
    <div
      ref={ref}
      className={`featured-visual is-${device}`}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      {device === 'phone' ? (
        <>
          {/* The sky behind the phone follows the screen, as the app's does with the hour. */}
          <div className="reel-skies" aria-hidden="true">
            {screens.map((screen, i) => (
              <span
                key={screen.src}
                className="reel-sky"
                style={{ backgroundImage: screen.sky, opacity: i === index ? 1 : 0 }}
              />
            ))}
          </div>

          <div className="reel-phone">
            <div className="reel-frame">
              <div className="reel-screen">
                {shots}
                <span className="reel-island" aria-hidden="true" />
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="reel-window">
          <div className="reel-bar" aria-hidden="true">
            <span className="reel-lights">
              <i />
              <i />
              <i />
            </span>
            <span className="reel-url">{url}</span>
          </div>
          <div className="reel-screen">{shots}</div>
        </div>
      )}

      {/* The app's own icon heads the caption, as on a notification: the line is
          the product talking about the screen it's showing. */}
      <p className="overlay-pill featured-chip">
        <img src={logo} alt="" className={`chip-app is-${logoKind}`} width="22" height="22" />
        <span className="chip-roll">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={index}
              className="chip-text"
              initial={{ y: '110%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '-110%', opacity: 0 }}
              transition={{ duration: 0.55, ease: EASE }}
            >
              {screens[index].caption}
            </motion.span>
          </AnimatePresence>
        </span>
      </p>

      <div className="overlay-pill reel-controls" role="group" aria-label={`${name} screens`}>
        {screens.map((screen, i) => (
          <button
            key={screen.src}
            type="button"
            className="reel-pip"
            aria-label={`Screen ${i + 1} of ${count}: ${screen.caption}`}
            aria-current={i === index ? 'true' : undefined}
            onClick={() => setIndex(i)}
          >
            {i === index && (
              // The fill is the timer: when it finishes, the next screen comes in.
              <span
                key={index}
                className="reel-fill"
                style={{
                  animationDuration: `${SLIDE}s`,
                  animationPlayState: running ? 'running' : 'paused',
                }}
                onAnimationEnd={() => setIndex((current) => (current + 1) % count)}
              />
            )}
          </button>
        ))}
        <button
          type="button"
          className="reel-toggle"
          aria-label={playing ? 'Pause the slideshow' : 'Play the slideshow'}
          onClick={() => setToggled((t) => !t)}
        >
          {playing ? (
            <Pause size={13} strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <Play size={13} strokeWidth={2.4} aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  )
}

// Field palettes per theme. The background must match the tile exactly, since
// ShapeWaves paints an opaque surface. Glow is off in light mode: bloom adds
// light, which vanishes on a near-white tile.
const FIELD = {
  light: { backgroundColor: '#fbfdfc', color: '#afbbb7', hoverColor: '#0fae8a', glow: 0 },
  dark: { backgroundColor: '#141716', color: '#3f4947', hoverColor: '#64ffda', glow: 0.35 },
}

function openStory() {
  posthog.capture('project_story_opened', { project_slug: featured.slug, source: 'featured' })
}

export default function HeroBento({ theme, showField, onAskAssistant }) {
  const words = HEADLINE.split(' ')
  // Without WebGPU (or if it fails), drop the field so the static dot grid shows instead.
  const [fieldOk, setFieldOk] = useState(() => typeof navigator !== 'undefined' && 'gpu' in navigator)
  const booted = useBooted()
  const field = showField && fieldOk
  // Images in tiles that start off screen load once the page has settled.
  const resumeRef = useRef(null)
  const resumeLoad = useDeferredMedia(resumeRef)
  const featuredRef = useRef(null)
  const featuredLoad = useDeferredMedia(featuredRef)
  const [filmOpen, setFilmOpen] = useState(false)
  const closeFilm = useCallback(() => setFilmOpen(false), [])

  // No field to warm up (touch devices, no WebGPU): nothing for the loader to wait on.
  useEffect(() => {
    if (!field) markReady('field')
  }, [field])

  return (
    <section id="home" className="hero shell" aria-labelledby="hero-title">
      {/* The entrance waits for the boot loader, so it never plays over half-decoded photos. */}
      <motion.div className="hero-grid" variants={grid} initial="hidden" animate={booted ? 'show' : 'hidden'}>
        {/* ── Main: who, in one line, plus the portrait ───────────── */}
        <motion.article variants={rise} className="tile tile-main">
          <div className={`main-copy${field ? '' : ' no-field'}`}>
            {field && (
              <div className="main-field" aria-hidden="true">
                <ShapeWaves
                  {...(FIELD[theme] ?? FIELD.light)}
                  shapes="mixed"
                  cellSize={10}
                  dotSize={0.75}
                  speed={1}
                  scale={1}
                  contrast={1}
                  brightness={0.4}
                  fade={0.25}
                  splashRadius={40}
                  splashStrength={0.4}
                  introDuration={1.6}
                  // Mounted under the loader so its shaders compile there; the
                  // intro replays once the page is revealed.
                  introKey={booted ? 1 : 0}
                  onReady={() => markReady('field')}
                  onError={() => {
                    setFieldOk(false)
                    markReady('field')
                  }}
                />
              </div>
            )}
            <p className="glass chip status-chip" data-sheen>
              Open to AI/ML and software roles
              <LocalTime className="status-time" timeZone={profile.timeZone} place="in Manila" />
            </p>

            <div className="main-text">
              <p className="glass main-kicker">
                <span className="main-name">{profile.name}</span>
                <span className="main-role">{profile.role}</span>
              </p>
              <motion.h1 id="hero-title" className="display" variants={headline}>
                {words.map((w, i) => (
                  <Fragment key={i}>
                    <motion.span className="word" variants={word}>
                      {w}
                    </motion.span>
                    {i < words.length - 1 && ' '}
                  </Fragment>
                ))}
              </motion.h1>
              <p className="main-lede">
                Published ML research in medical imaging and clinical NLP, and full-stack products
                on Next.js, PostgreSQL, and Stellar payments.
              </p>
              <div className="main-actions">
                <a href="#work" className="btn btn-ink">
                  View selected work
                  <ArrowUpRight size={18} strokeWidth={1.8} aria-hidden="true" />
                </a>
                <a href="#contact" className="btn btn-line">
                  Get in touch
                </a>
              </div>
            </div>
          </div>

          <Portrait theme={theme} />
        </motion.article>

        {/* ── Side: assistant, résumé, GitHub ─────────────────────── */}
        <div className="hero-side">
          <AssistantTile variants={rise} onClick={onAskAssistant} />

          <div className="duo">
            <motion.a
              ref={resumeRef}
              variants={rise}
              href={profile.resume}
              download="Carl-Macabales-Resume.pdf"
              className="tile tile-resume"
              onClick={() => posthog.capture('resume_downloaded')}
            >
              <span className="resume-stack" aria-hidden="true">
                <span className="resume-under" />
                <img
                  src={resumeLoad ? ResumePage : undefined}
                  alt=""
                  className="resume-sheet"
                  width="272"
                  height="352"
                />
              </span>
              <span className="resume-badge" aria-hidden="true">
                <ArrowDown size={18} strokeWidth={1.8} />
              </span>
              <span className="resume-copy">
                <span className="resume-title">Résumé</span>
                <span className="resume-sub">One page · PDF</span>
              </span>
              <span className="visually-hidden"> (downloads a PDF)</span>
            </motion.a>

            <motion.a
              variants={rise}
              href={profile.github}
              target="_blank"
              rel="noopener noreferrer"
              className="tile tile-gh"
            >
              <span className="gh-top">
                <Github size={30} strokeWidth={1.6} aria-hidden="true" />
                <span className="gh-arrow" aria-hidden="true">
                  <ArrowUpRight size={18} strokeWidth={1.8} />
                </span>
              </span>
              <span className="gh-copy">
                <span className="gh-title">GitHub</span>
                <span className="gh-sub">@cemmacabales</span>
              </span>
              <span className="visually-hidden"> (opens in a new tab)</span>
            </motion.a>
          </div>
        </div>

        {/* ── Featured project (see `featured` in portfolio.js) ──── */}
        <motion.article
          ref={featuredRef}
          variants={rise}
          className="tile tile-featured"
          aria-labelledby="featured-title"
        >
          <div className="featured-copy">
            <div className="featured-top">
              <p className="featured-label">
                <img
                  src={featuredLoad ? featured.logo : undefined}
                  alt=""
                  className={`featured-logo is-${featured.logoKind}`}
                  width="40"
                  height="40"
                />
                Featured project
              </p>
              <p className="award-pill">
                {featured.award ? (
                  <Trophy size={16} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Smartphone size={16} strokeWidth={2} aria-hidden="true" />
                )}
                {featured.award ?? featured.status}
              </p>
            </div>

            <h2 id="featured-title" className="featured-title">
              {featured.name}
            </h2>
            <p className="featured-tagline">{featured.tagline}</p>
            <p className="featured-pitch">{featured.pitch}</p>

            <ul className="featured-stack" aria-label="Built with">
              {featured.stack.map((tech) => (
                <li key={tech}>{tech}</li>
              ))}
            </ul>

            <div className="featured-actions">
              {featured.appStore ? (
                <a
                  href={featured.appStore}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-mint"
                  onClick={() => posthog.capture('project_app_store_opened', { project_slug: featured.slug, source: 'featured' })}
                >
                  Get it on the App Store
                  <ArrowUpRight size={16} strokeWidth={1.8} aria-hidden="true" />
                  <span className="visually-hidden"> (opens in a new tab)</span>
                </a>
              ) : (
                featured.live && (
                  <a
                    href={featured.live}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-mint"
                    onClick={() => posthog.capture('project_demo_opened', { project_slug: featured.slug, source: 'featured' })}
                  >
                    {featured.liveLabel}
                    <ArrowUpRight size={16} strokeWidth={1.8} aria-hidden="true" />
                    <span className="visually-hidden"> (opens in a new tab)</span>
                  </a>
                )
              )}
              {featured.film && (
                <button
                  type="button"
                  className="btn btn-line"
                  onClick={() => {
                    setFilmOpen(true)
                    posthog.capture('project_film_played', { project_slug: featured.slug, source: 'featured' })
                  }}
                >
                  <Play size={16} strokeWidth={0} fill="currentColor" aria-hidden="true" />
                  Watch the film
                </button>
              )}
              {featured.story && (
                <a href={featured.story} className="btn btn-line" onClick={openStory}>
                  Read the story
                  <ArrowRight size={16} strokeWidth={1.8} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          <FeaturedReel
            screens={featured.screens}
            device={featured.device}
            url={featured.url}
            name={featured.name}
            logo={featured.logo}
            logoKind={featured.logoKind}
          />
        </motion.article>

        {/* ── Hobbies, beside where to find me and what I work on ── */}
        <HeroDesk variants={rise} />
      </motion.div>

      {featured.film && <FilmPlayer film={featured.film} open={filmOpen} onClose={closeFilm} />}
    </section>
  )
}
