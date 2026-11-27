import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import '../landing.css';

// Public landing page (owner 2026-11-27: "a landing page in the spirit of units.gr; you know the product, write the
// content"). Original design inspired by that site's structure: big two-line headlines with small eyebrows, generous
// white space, looping feature strips, numbered alternating panels, an icon grid and three closing values.
// Illustrations are drawn in code from EMI's own screens (floor map, timeline, stock tiles) — no stock photos,
// no invented customer numbers. Route: /welcome (no login). Copy: `landing.*` in en + id.

const ICONS: Record<string, ReactElement> = {
  hub: <path d="M3 10l9-6 9 6v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z M8 21v-7h8v7" />,
  map: <path d="M3 4h18v16H3z M3 10h7v10 M14 4v7h7 M14 15h3" />,
  layout: <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M7 9a5 3 0 0 0 10 0 M9 15h.01 M12 16h.01 M15 15h.01" />,
  history: <path d="M12 3a9 9 0 1 0 9 9 M12 7v5l3 2 M21 3v6h-6" />,
  agenda: <path d="M4 5h16v15H4z M4 10h16 M8 3v4 M16 3v4 M8 14h4 M8 17h7" />,
  checklist: <path d="M9 11l3 3 8-8 M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />,
  finance: <path d="M3 6h18v12H3z M3 10h18 M7 15h4" />,
  ai: <path d="M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z M19 15l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" />,
};
const TILES = ['hub', 'map', 'layout', 'history', 'agenda', 'checklist', 'finance', 'ai'];
const STEPS = ['plan', 'book', 'pick', 'return'] as const;

function useReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current; if (!root) return;
    const els = [...root.querySelectorAll<HTMLElement>('[data-reveal]')];
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    els.forEach((e) => io.observe(e));
    const onScroll = () => { const h = document.documentElement; root.style.setProperty('--lp-progress', String(h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight))); };
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
    return () => { io.disconnect(); window.removeEventListener('scroll', onScroll); };
  }, []);
  return ref;
}

/** Empty image slot: owner fills in real photos later (keep the aspect ratio). */
function Ph({ label, hint, ratio = '4 / 3', className = '' }: { label: string; hint: string; ratio?: string; className?: string }) {
  return (
    <figure className={`lp-ph ${className}`} style={{ aspectRatio: ratio }} data-reveal>
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 9" /></svg>
      <figcaption>{label}<small>{hint}</small></figcaption>
    </figure>
  );
}

function Marquee({ words, reverse }: { words: string[]; reverse?: boolean }) {
  const row = words.map((w, i) => <span key={i}>{w}<i aria-hidden="true">✦</i></span>);
  return (
    <div className={`lp-marquee${reverse ? ' rev' : ''}`} aria-label={words.join(', ')}>
      <div className="lp-marquee-track" aria-hidden="true">{row}{row}</div>
    </div>
  );
}

/* ── illustrations (pure SVG / HTML, themed) ── */
function MapArt() {
  return (
    <svg viewBox="0 0 48 30" className="lp-art-map" aria-hidden="true">
      <rect x="0.5" y="0.5" width="47" height="29" rx="1.5" className="floor" />
      {[3, 7, 11].map((y) => [3, 10, 17].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="6" height="2" rx="0.3" className={x === 10 && y === 7 ? 'rack hot' : 'rack'} />))}
      <rect x="27" y="3" width="3" height="10" rx="0.3" className="bulk" />
      <rect x="32" y="3" width="13" height="8" rx="0.4" className="zone ship" />
      <rect x="32" y="18" width="13" height="9" rx="0.4" className="zone recv" />
      {[4, 8, 12, 16, 20].map((x) => <rect key={x} x={x} y="18" width="1.6" height="8" rx="0.3" className="rack" />)}
      <path d="M24 29 V15 H13 V9 H20.5 V9.5 V15 H38 V11" className="route" />
      <circle r="0.7" className="runner"><animateMotion dur="6s" repeatCount="indefinite" path="M24 29 V15 H13 V9 H20.5 V9.5 V15 H38 V11" /></circle>
      <circle cx="13" cy="9" r="1" className="stop" /><circle cx="38" cy="11" r="1" className="stop" />
    </svg>
  );
}
function TimelineArt({ t }: { t: (k: string) => string }) {
  return (
    <div className="lp-art-tl" aria-hidden="true">
      {['a', 'b', 'c', 'd'].map((k, i) => <div key={k} className={`row r${i}`}><span className="dot" /><div><small>{t(`landing.art.tl.${k}.when`)}</small><b>{t(`landing.art.tl.${k}.what`)}</b></div></div>)}
    </div>
  );
}
function StockArt({ t }: { t: (k: string) => string }) {
  return (
    <div className="lp-art-stock" aria-hidden="true">
      <div className="tile"><small>{t('landing.art.stock.onHand')}</small><b>1,248</b><i style={{ width: '82%' }} /></div>
      <div className="tile warn"><small>{t('landing.art.stock.low')}</small><b>6</b><i style={{ width: '24%' }} /></div>
      <div className="tile wide"><small>{t('landing.art.stock.clash')}</small><b>{t('landing.art.stock.clashText')}</b></div>
    </div>
  );
}
function ReturnArt({ t }: { t: (k: string) => string }) {
  return (
    <div className="lp-art-return" aria-hidden="true">
      <div className="ring"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" className="track" /><circle cx="18" cy="18" r="15" className="fill" /></svg><b>96%</b><small>{t('landing.art.ret.back')}</small></div>
      <ul><li className="ok">{t('landing.art.ret.l1')}</li><li className="ok">{t('landing.art.ret.l2')}</li><li className="late">{t('landing.art.ret.l3')}</li></ul>
    </div>
  );
}

export default function LandingPage() {
  const { t, i18n } = useTranslation();
  const ref = useReveal();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => { let last = window.scrollY; const on = () => { const y = window.scrollY; setScrolled(y > 12); if (y > 240 && y > last + 4) setHidden(true); else if (y < last - 4) setHidden(false); last = y; }; on(); window.addEventListener('scroll', on, { passive: true }); return () => window.removeEventListener('scroll', on); }, []);
  useEffect(() => { document.title = t('landing.metaTitle'); }, [t]);
  const lang = i18n.language === 'id' ? 'id' : 'en';
  const arts = [<TimelineArt key="tl" t={t} />, <StockArt key="st" t={t} />, <MapArt key="map" />, <ReturnArt key="ret" t={t} />];

  return (
    <div className="lp" ref={ref}>
      <div className="lp-progress" aria-hidden="true" />
      <header className={`lp-nav${scrolled ? ' scrolled' : ''}${hidden && !menu ? ' hide' : ''}`}>
        <a href="#top" className="lp-logo" aria-label="EMI"><span className="lp-logo-mark">E</span>EMI<small>{t('landing.nav.tag')}</small></a>
        <nav className={menu ? 'open' : ''} aria-label={t('landing.nav.aria')}>
          <a href="#how" onClick={() => setMenu(false)}>{t('landing.nav.how')}</a>
          <a href="#features" onClick={() => setMenu(false)}>{t('landing.nav.features')}</a>
          <a href="#teams" onClick={() => setMenu(false)}>{t('landing.nav.teams')}</a>
          <a href="#values" onClick={() => setMenu(false)}>{t('landing.nav.values')}</a>
        </nav>
        <div className="lp-nav-right">
          <div className="lp-lang" role="group" aria-label={t('landing.nav.lang')}>
            {(['en', 'id'] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} className={lang === l ? 'on' : ''} onClick={() => void i18n.changeLanguage(l)}>{l.toUpperCase()}</button>)}
          </div>
          <Link to="/login" className="lp-link">{t('landing.nav.login')}</Link>
          <Link to="/register" className="lp-pill">{t('landing.cta.start')}</Link>
          <button type="button" className="lp-burger" aria-expanded={menu} aria-label={t('landing.nav.menu')} onClick={() => setMenu((m) => !m)}><span /><span /></button>
        </div>
      </header>

      <main id="top">
        <section className="lp-hero">
          <div className="lp-hero-text" data-reveal>
            <span className="lp-eyebrow">{t('landing.hero.eyebrow')}</span>
            <h1><span className="lp-line"><span>{t('landing.hero.h1a')}</span></span><span className="lp-line"><em>{t('landing.hero.h1b')}</em></span></h1>
            <p>{t('landing.hero.lead')}</p>
            <div className="lp-ctas">
              <Link to="/register" className="lp-pill big">{t('landing.cta.start')}</Link>
              <a href="#how" className="lp-ghost">{t('landing.cta.how')} ↓</a>
            </div>
          </div>
          <div className="lp-hero-art" data-reveal>
            <div className="lp-window">
              <div className="lp-window-bar"><i /><i /><i /><span>{t('landing.art.window')}</span></div>
              <MapArt />
              <div className="lp-float f1"><small>{t('landing.art.float1a')}</small><b>{t('landing.art.float1b')}</b></div>
              <div className="lp-float f2"><span className="pulse" />{t('landing.art.float2')}</div>
              <div className="lp-float f3"><b>A01-03-2</b><small>{t('landing.art.float3')}</small></div>
            </div>
          </div>
        </section>

        <a href="#intro" className="lp-scroll" aria-label={t('landing.scrollHint')}><span />{t('landing.scrollHint')}</a>

        <Marquee words={t('landing.marquee1', { returnObjects: true }) as string[]} />

        <section className="lp-intro" id="intro" data-reveal>
          <span className="lp-eyebrow">{t('landing.intro.eyebrow')}</span>
          <h2>{t('landing.intro.h2a')}<br />{t('landing.intro.h2b')}</h2>
          <p>{t('landing.intro.body')}</p>
        </section>

        <section className="lp-photos" aria-label={t('landing.photos.eyebrow')}>
          <Ph label={t('landing.photos.a')} hint={t('landing.photos.hint')} ratio="3 / 4" className="tall" />
          <div className="lp-photos-side">
            <Ph label={t('landing.photos.b')} hint={t('landing.photos.hint')} ratio="16 / 10" />
            <Ph label={t('landing.photos.c')} hint={t('landing.photos.hint')} ratio="16 / 10" />
          </div>
        </section>

        <section className="lp-steps" id="how">
          {STEPS.map((s, i) => (
            <article key={s} className={`lp-step${i % 2 ? ' flip' : ''}`} data-reveal>
              <div className="lp-step-text">
                <span className="lp-num">0{i + 1}</span>
                <h3>{t(`landing.steps.${s}.title`)}</h3>
                <p className="lp-step-sub">{t(`landing.steps.${s}.sub`)}</p>
                <ul>{(t(`landing.steps.${s}.points`, { returnObjects: true }) as string[]).map((p) => <li key={p}>{p}</li>)}</ul>
              </div>
              <div className="lp-step-art">{arts[i]}</div>
            </article>
          ))}
        </section>

        <Marquee words={t('landing.marquee2', { returnObjects: true }) as string[]} reverse />

        <section className="lp-features" id="features">
          <div className="lp-section-head" data-reveal>
            <span className="lp-eyebrow">{t('landing.features.eyebrow')}</span>
            <h2>{t('landing.features.h2a')}<br />{t('landing.features.h2b')}</h2>
          </div>
          <div className="lp-tiles">
            {TILES.map((k, i) => (
              <div key={k} className="lp-tile" data-reveal style={{ transitionDelay: `${(i % 4) * 70}ms` }}>
                <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[k]}</svg>
                <b>{t(`landing.features.${k}.title`)}</b>
                <p>{t(`landing.features.${k}.body`)}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="lp-teams" id="teams">
          <div className="lp-section-head" data-reveal>
            <span className="lp-eyebrow">{t('landing.teams.eyebrow')}</span>
            <h2>{t('landing.teams.h2a')}<br />{t('landing.teams.h2b')}</h2>
          </div>
          <div className="lp-team-grid">
            {(['planner', 'crew', 'owner'] as const).map((r, i) => (
              <article key={r} className={`lp-team r${i}`} data-reveal style={{ transitionDelay: `${i * 90}ms` }}>
                <span className="lp-team-tag">{t(`landing.teams.${r}.tag`)}</span>
                <h3>{t(`landing.teams.${r}.title`)}</h3>
                <p>{t(`landing.teams.${r}.body`)}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="lp-logos" data-reveal>
          <p>{t('landing.logos.title')}</p>
          <div>{Array.from({ length: 6 }, (_, i) => <span key={i} className="lp-logo-slot">{t('landing.logos.slot')} {i + 1}</span>)}</div>
        </section>

        <section className="lp-quote" data-reveal>
          <blockquote>{t('landing.quote.text')}</blockquote>
          <div className="lp-quote-who"><span className="lp-avatar" aria-hidden="true">{t('landing.quote.avatar')}</span><div><b>{t('landing.quote.name')}</b><small>{t('landing.quote.role')}</small></div></div>
        </section>

        <section className="lp-values" id="values">
          <div className="lp-section-head" data-reveal>
            <span className="lp-eyebrow">{t('landing.values.eyebrow')}</span>
            <h2>{t('landing.values.h2')}</h2>
          </div>
          <div className="lp-value-grid">
            {(['lost', 'reuse', 'calm'] as const).map((v, i) => (
              <div key={v} className="lp-value" data-reveal style={{ transitionDelay: `${i * 90}ms` }}>
                <span className="lp-value-num">{['✦', '◎', '☾'][i]}</span>
                <b>{t(`landing.values.${v}.title`)}</b>
                <p>{t(`landing.values.${v}.body`)}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="lp-final" data-reveal>
          <h2>{t('landing.final.h2a')}<br /><em>{t('landing.final.h2b')}</em></h2>
          <p>{t('landing.final.body')}</p>
          <div className="lp-ctas center">
            <Link to="/register" className="lp-pill big light">{t('landing.cta.start')}</Link>
            <Link to="/login" className="lp-ghost light">{t('landing.nav.login')}</Link>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div><span className="lp-logo"><span className="lp-logo-mark">E</span>EMI</span><p>{t('landing.footer.line')}</p></div>
        <nav aria-label={t('landing.footer.aria')}>
          <a href="#how">{t('landing.nav.how')}</a><a href="#features">{t('landing.nav.features')}</a><Link to="/login">{t('landing.nav.login')}</Link><Link to="/register">{t('landing.cta.start')}</Link>
        </nav>
        <small>© {new Date().getFullYear()} EMI · {t('landing.footer.made')}</small>
      </footer>
    </div>
  );
}
