// GoFit homepage. Layout and motion are based on the MIT-licensed "Fuelplate Recipes Template"
// by Kedhareswer Naidu (https://kedhar.pages.dev), rewritten with GoFit's content (see content.ts).
//
//   Nav → Hero → Smart Features → "How it works" (pinned phone, 3 tabs) → Meal ideas (coverflow)
//   → Bento tiles → About us → Call to action → Footer
//
// Scroll animation is GSAP + ScrollTrigger. With "reduce motion" switched on in the visitor's
// system nothing is pinned, hidden or scrubbed: the page is simply there.
import { useId, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useTheme } from '../../lib/theme';
import {
  ABOUT, ASK, BENTO, BRAND, CTA, DIET_CARDS, DISHES, FEATURES, FILTER_CHIPS, FOOTER, HERO, NAV, NUTRIENTS, PLANNER, SHOWCASE, TAGLINE
} from './content';
import { filterDishes, nextIndex, tabAt, withTags } from './logic';
import { Dumbbell, Salmon, Sneaker } from './parts/Art';
import { gsap, prefersReduced, ScrollTrigger } from './parts/gsap';
import { Icon } from '../Icon';
import { Pic } from './parts/Pic';
import { PlannerPhone } from './parts/PlannerPhone';
import { Showcase } from './parts/Showcase';
import { Words } from './parts/Words';
import './landing.css';

/** **bold** inside a content string. */
const bold = (text: string): ReactNode[] => text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part));

export default function GoFitLanding() {
  const uid = 'fpt' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const rootRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const planRef = useRef<HTMLDivElement>(null);
  const planTrig = useRef<ScrollTrigger | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const { dark, toggle } = useTheme();

  const [compact, setCompact] = useState(false);
  const [menu, setMenu] = useState(false);
  const [tab, setTab] = useState(0);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(['protein']);
  const [nutrient, setNutrient] = useState('Iron');
  const [diets, setDiets] = useState(['gluten-free']);
  const [ind, setInd] = useState({ left: 4, width: 0 });

  const results = filterDishes(DISHES, query, filters);
  const dietMatches = withTags(DISHES, diets);
  const nutrientRows = [NUTRIENTS.slice(0, NUTRIENTS.length / 2), NUTRIENTS.slice(NUTRIENTS.length / 2)];
  const toggleIn = (list: string[], set: (v: string[]) => void, key: string) => set(list.includes(key) ? list.filter(x => x !== key) : [...list, key]);

  /** Links that start with # scroll smoothly to the section marked data-anchor="..."; others are normal links. */
  const go = (event: MouseEvent, href: string) => {
    setMenu(false);
    if (!href.startsWith('#')) return;
    event.preventDefault();
    const target = rootRef.current?.querySelector(`[data-anchor="${href.slice(1)}"]`);
    target?.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' });
  };

  /** A tab click scrolls the pinned scene to that tab's slice, or just switches when nothing is pinned. */
  const pickTab = (i: number) => {
    const t = planTrig.current;
    if (t) window.scrollTo({ top: t.start + ((i + 0.5) / PLANNER.length) * (t.end - t.start), behavior: prefersReduced() ? 'auto' : 'smooth' });
    setTab(i);
  };

  // the tab indicator slides to the active pill
  useLayoutEffect(() => {
    const box = tabsRef.current;
    if (!box) return;
    const place = () => {
      const b = box.querySelectorAll<HTMLElement>('.fpt-tab')[tab];
      if (b) setInd({ left: b.offsetLeft, width: b.offsetWidth });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(box);
    return () => ro.disconnect();
  }, [tab]);

  // every scroll-driven motion on the page
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let mm: gsap.MatchMedia | null = null;
    const ctx = gsap.context(() => {
      // the nav shrinks into a frosted bar once the hero is behind it (motion or not)
      if (heroRef.current) {
        ScrollTrigger.create({ trigger: heroRef.current, start: 'bottom 90px', onEnter: () => setCompact(true), onLeaveBack: () => setCompact(false) });
      }
      mm = gsap.matchMedia();
      mm.add({ motion: '(prefers-reduced-motion: no-preference)', desk: '(min-width: 961px)' }, c => {
        const { motion, desk } = c.conditions as { motion: boolean; desk: boolean };

        // "How it works": pinned on desktop, scrolling walks through the tabs
        if (planRef.current && desk && motion) {
          planTrig.current = ScrollTrigger.create({
            trigger: planRef.current, start: 'top top+=8', end: '+=' + PLANNER.length * 70 + '%', pin: true, pinSpacing: true, anticipatePin: 1,
            snap: { snapTo: v => (Math.floor(v * PLANNER.length) + 0.5) / PLANNER.length, duration: { min: 0.2, max: 0.6 }, delay: 0.15, ease: 'power2.inOut' },
            onUpdate: self => {
              const i = tabAt(self.progress, PLANNER.length);
              setTab(i);
              root.style.setProperty('--fpt-tp', String(Math.min(1, Math.max(0, self.progress * PLANNER.length - i))));
            }
          });
        }
        if (!motion) return () => { planTrig.current = null; };

        // hero: the photo opens out, words rise, the chat window pops in
        gsap.timeline({ defaults: { ease: 'expo.out' } })
          .from('.fpt-hero-img .fpt-pic', { scale: 1.18, duration: 2.2, ease: 'power3.out' }, 0)
          .fromTo('.fpt-hero-frame', { clipPath: 'inset(14% 10% 14% 10% round 48px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1.6, ease: 'expo.inOut' }, 0)
          .from('.fpt-nav', { y: -30, autoAlpha: 0, duration: 1 }, 0.7)
          .from('.fpt-hero h1 .fpt-wi', { yPercent: 115, rotate: 4, duration: 1.3, stagger: 0.06 }, 0.8)
          .from('.fpt-hero-copy > :not(h1)', { y: 20, autoAlpha: 0, duration: 1, stagger: 0.1 }, 1.2)
          .from('.fpt-chatcard', { y: 40, scale: 0.85, rotate: -6, autoAlpha: 0, duration: 1.2, ease: 'back.out(1.6)' }, 1.4)
          .from('.fpt-chatcard .fpt-bub', { y: 14, autoAlpha: 0, duration: 0.8, stagger: 0.35 }, 1.9);

        // hero: as it scrolls away the photo folds into a rounded card
        if (heroRef.current) {
          gsap.timeline({ scrollTrigger: { trigger: heroRef.current, start: 'top top', end: 'bottom top', scrub: 0.6 } })
            .fromTo('.fpt-hero-frame', { clipPath: 'inset(0% 0% 0% 0% round 0px)' }, { clipPath: 'inset(6% 3% 4% 3% round 40px)', ease: 'none', immediateRender: false }, 0)
            .to('.fpt-hero-img', { yPercent: 14, scale: 1.08, ease: 'none' }, 0)
            .to('.fpt-hero-copy', { yPercent: -40, autoAlpha: 0.1, ease: 'none' }, 0)
            .to('.fpt-chatcard', { yPercent: -120, ease: 'none' }, 0);
        }

        // section titles: words rise as they enter
        gsap.utils.toArray<HTMLElement>('[data-fpt-split]').forEach(el => {
          gsap.from(el.querySelectorAll('.fpt-wi'), { yPercent: 115, rotate: 3, duration: 1.1, ease: 'expo.out', stagger: 0.05, scrollTrigger: { trigger: el, start: 'top 86%' } });
        });
        // anything marked to fade up
        gsap.utils.toArray<HTMLElement>('[data-fpt-reveal]').forEach(el => {
          gsap.from(el, { y: 36, autoAlpha: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
        });

        // features: illustrations drop in, tags float
        gsap.from('.fpt-feat', { y: 50, autoAlpha: 0, duration: 1.1, ease: 'expo.out', stagger: 0.12, scrollTrigger: { trigger: '.fpt-feats', start: 'top 82%' } });
        gsap.from('.fpt-feat-art', { scale: 0.4, rotate: -25, duration: 1.4, ease: 'elastic.out(1,.6)', stagger: 0.12, scrollTrigger: { trigger: '.fpt-feats', start: 'top 82%' } });
        gsap.to('.fpt-tag', { y: -6, duration: 1.8, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: 0.4 });

        // "How it works" card opens from a narrower rounded shape
        if (planRef.current) {
          gsap.fromTo('.fpt-plan', { clipPath: 'inset(8% 6% 8% 6% round 60px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.fpt-plan', start: 'top 85%' } });
          gsap.from('.fpt-plan .fpt-phone', { y: 120, rotate: 6, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.fpt-plan', start: 'top 75%' } });
        }

        // bento tiles unfold one by one
        gsap.from('.fpt-bento .fpt-tile', { y: 60, scale: 0.94, autoAlpha: 0, duration: 1.1, ease: 'expo.out', stagger: { each: 0.08, from: 'start' }, scrollTrigger: { trigger: '.fpt-bento', start: 'top 82%' } });

        // about: the photo rises
        gsap.from('.fpt-about-pic', { y: 60, autoAlpha: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.fpt-about', start: 'top 80%' } });

        // call to action: words light up as you read down, the plates drift
        const cta = root.querySelector('.fpt-cta');
        if (cta) {
          gsap.fromTo(cta.querySelectorAll('.fpt-wi'), { '--fpt-lit': '18%' }, { '--fpt-lit': '100%', ease: 'none', stagger: 0.3, scrollTrigger: { trigger: cta, start: 'top 75%', end: 'center 45%', scrub: 0.5 } });
          gsap.utils.toArray<HTMLElement>('.fpt-orbit').forEach((o, i) => {
            gsap.fromTo(o, { yPercent: 60 + i * 30, rotate: -40 + i * 25 }, { yPercent: -60 - i * 30, rotate: 40 - i * 20, ease: 'none', scrollTrigger: { trigger: cta, start: 'top bottom', end: 'bottom top', scrub: 1 } });
          });
        }
        gsap.from('.fpt-foot', { y: 60, autoAlpha: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.fpt-foot', start: 'top 95%' } });
        gsap.from('.fpt-foot-word', { yPercent: 60, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.fpt-foot', start: 'top 80%' } });

        return () => { planTrig.current = null; };
      });
    }, root);

    // fonts and late images change heights: let the triggers measure again
    document.fonts?.ready.then(() => ScrollTrigger.refresh()).catch(() => {});
    const late = window.setTimeout(() => ScrollTrigger.refresh(), 1200);
    return () => {
      window.clearTimeout(late);
      mm?.revert();
      ctx.revert();
    };
  }, []);

  const orbit = [DISHES[0], DISHES[4], DISHES[3], DISHES[9]];
  const orbitPlaces = [
    { size: 120, at: { left: '6%', top: '18%' } }, { size: 96, at: { right: '7%', top: '10%' } },
    { size: 84, at: { left: '14%', bottom: '8%' } }, { size: 132, at: { right: '12%', bottom: '14%' } }
  ];
  const themeButton = (
    <button className="fpt-iconbtn" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={toggle}>
      <Icon name={dark ? 'sun' : 'moon'} size={17} />
    </button>
  );

  return (
    <div ref={rootRef} className="fpt-root">
      {/* nav */}
      <div className="fpt-navwrap">
        <nav className="fpt-nav" data-compact={compact || menu} aria-label="Main">
          <div className="fpt-nav-links">
            {NAV.map(l => <a key={l.label} href={l.href} onClick={e => go(e, l.href)}>{l.label}</a>)}
          </div>
          <a className="fpt-logo" href="/" onClick={e => { e.preventDefault(); window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' }); }}>
            <img src="/images/logo.png" alt="" width="26" height="26" />
            {BRAND}
          </a>
          <div className="fpt-nav-end">
            {themeButton}
            <a className="fpt-btn fpt-btn-accent" href="/login"><span className="fpt-dot" style={{ background: 'var(--fpt-soft)' }} /> Login / Sign up</a>
            <button className="fpt-iconbtn fpt-menu-btn" aria-expanded={menu} aria-label="Menu" onClick={() => setMenu(m => !m)}>
              <Icon name={menu ? 'x' : 'menu'} size={18} />
            </button>
          </div>
        </nav>
        {menu && (
          <div className="fpt-sheet" role="menu">
            {NAV.map(l => <a key={l.label} role="menuitem" href={l.href} onClick={e => go(e, l.href)}>{l.label}</a>)}
            <a role="menuitem" href="/login" style={{ color: 'var(--fpt-accent)', fontWeight: 600 }}>Login / Sign up</a>
          </div>
        )}
      </div>

      {/* hero */}
      <header ref={heroRef} className="fpt-hero">
        <div className="fpt-hero-frame">
          <div className="fpt-hero-img"><Pic shot={HERO.image} w={2400} eager /></div>
        </div>
        <div className="fpt-chatcard" aria-hidden="true">
          <small><i />Gym Bro · online</small>
          {HERO.chat.map(m => <div key={m.text} className={'fpt-bub ' + (m.from === 'bot' ? 'fpt-bub-bot' : 'fpt-bub-me')}>{m.text}</div>)}
        </div>
        <div className="fpt-hero-copy">
          <span className="fpt-pill">{HERO.eyebrow}</span>
          <h1><Words text={HERO.title} /></h1>
          <p>{HERO.text}</p>
          <a className="fpt-btn fpt-btn-light" href={HERO.cta.href}><span className="fpt-dot" style={{ background: 'var(--fpt-accent)' }} /> {HERO.cta.label}</a>
        </div>
        <div className="fpt-scrollcue" aria-hidden="true" />
      </header>

      <main>
        {/* features */}
        <section data-anchor="features" id="features" aria-labelledby={uid + 'ft'}>
          <div className="fpt-wrap fpt-feats-head">
            <span className="fpt-pill">{FEATURES.pill}</span>
            <h2 className="fpt-h2" id={uid + 'ft'} data-fpt-split=""><Words text={FEATURES.title} /></h2>
            <p className="fpt-lede" data-fpt-reveal="">{FEATURES.text}</p>
          </div>
          <div className="fpt-wrap fpt-feats">
            {FEATURES.items.map((f, i) => (
              <div className="fpt-feat" key={f.title}>
                <div className="fpt-feat-art">
                  {i === 0 && <Sneaker uid={uid} />}
                  {i === 1 && (<><Salmon uid={uid} /><span className="fpt-tag" style={{ left: -6, top: 8 }}>{FEATURES.tags[0]}</span><span className="fpt-tag" style={{ right: -4, top: -6 }}>{FEATURES.tags[1]}</span></>)}
                  {i === 2 && <Dumbbell uid={uid} />}
                </div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* how it works: pinned scene with a working phone */}
        <section className="fpt-plan-outer" data-anchor="how" id="how" aria-label="How it works">
          <div ref={planRef}>
            <div className="fpt-plan">
              <div
                ref={tabsRef} className="fpt-tabs" role="tablist" aria-label="How GoFit works"
                onKeyDown={e => {
                  const k = nextIndex(tab, e.key, PLANNER.length);
                  if (k < 0) return;
                  e.preventDefault();
                  pickTab(k);
                  tabsRef.current?.querySelectorAll<HTMLElement>('.fpt-tab')[k]?.focus();
                }}
              >
                <span className="fpt-tab-ind" style={{ left: ind.left, width: ind.width }} aria-hidden="true"><i /></span>
                {PLANNER.map((p, i) => (
                  <button key={p.tab} className="fpt-tab" role="tab" id={uid + 'tab' + i} aria-selected={tab === i} aria-controls={uid + 'pane' + i} tabIndex={tab === i ? 0 : -1} onClick={() => pickTab(i)}>{p.tab}</button>
                ))}
              </div>
              <div className="fpt-plan-grid">
                <div className="fpt-plan-copy">
                  {PLANNER.map((p, i) => (
                    <div key={p.tab} className="fpt-plan-pane" data-on={tab === i} role="tabpanel" id={uid + 'pane' + i} aria-labelledby={uid + 'tab' + i} aria-hidden={tab !== i}>
                      <span className="fpt-eyebrow"><i />{p.eyebrow}</span>
                      <h3>{p.title.split('\n').map((line, j) => <span key={j}>{j > 0 && <br />}{line}</span>)}</h3>
                      <p>{p.text}</p>
                      <ul className="fpt-points">
                        {p.points.map((pt, j) => <li key={pt}><Icon name={j === 0 ? 'chart' : 'calendar'} size={18} />{pt}</li>)}
                      </ul>
                      <div className="fpt-plan-progress" aria-hidden="true">
                        {PLANNER.map((_, j) => <span key={j}><i style={{ transform: `scaleX(${j < i ? 1 : j === i ? 'var(--fpt-tp,1)' : 0})` }} /></span>)}
                      </div>
                    </div>
                  ))}
                </div>
                <PlannerPhone tab={tab} />
              </div>
            </div>
          </div>
        </section>

        {/* meal ideas coverflow */}
        <section className="fpt-sec" data-anchor="meals" id="meals" aria-labelledby={uid + 'sc'}>
          <div className="fpt-wrap fpt-center">
            <h2 className="fpt-h2" id={uid + 'sc'} data-fpt-split=""><Words text={SHOWCASE.title} /></h2>
            <p className="fpt-lede" data-fpt-reveal="">{SHOWCASE.text}</p>
          </div>
          <Showcase dishes={DISHES} />
        </section>

        {/* bento */}
        <section className="fpt-wrap" style={{ paddingBottom: 'clamp(72px,10vw,130px)' }} aria-labelledby={uid + 'bt'}>
          <div className="fpt-bento-head">
            <h2 className="fpt-h2" id={uid + 'bt'} data-fpt-split="" style={{ fontSize: 'clamp(30px,4vw,44px)' }}><Words text={BENTO.title} /></h2>
            <p className="fpt-lede" style={{ maxWidth: '34ch' }} data-fpt-reveal="">{BENTO.text}</p>
          </div>
          <div className="fpt-bento">
            <div className="fpt-tile">
              <div style={{ display: 'grid', gap: 8 }}>
                <label className="fpt-search">
                  <Icon name="search" size={15} />
                  <span className="fpt-sr">Search meal ideas</span>
                  <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Try salmon, wrap, breakfast" />
                  {query && <button aria-label="Clear search" onClick={() => setQuery('')}><Icon name="x" size={13} /></button>}
                </label>
                <div className="fpt-filters">
                  {FILTER_CHIPS.map(([k, label]) => <button key={k} className="fpt-chip" aria-pressed={filters.includes(k)} onClick={() => toggleIn(filters, setFilters, k)}>{label}</button>)}
                </div>
                <div className="fpt-results" aria-live="polite">
                  {results.length === 0 ? <div className="fpt-empty">No meals match. Loosen a filter?</div> : results.map((d, i) => (
                    <div className="fpt-result" key={d.id} style={{ animationDelay: i * 0.04 + 's' }}>
                      <Pic shot={d.image} w={80} h={80} />
                      <span><b>{d.name}</b><span className="fpt-sub">{d.time} min · {d.kcal} kcal</span></span>
                      <span className="fpt-sub">{d.protein}g P</span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="fpt-tile-t"><b>Find a meal idea.</b> Search and filter these examples, then ask Gym Bro for ideas that fit your goal and budget. {results.length} of {DISHES.length} shown.</p>
            </div>

            <div className="fpt-tile">
              <div className="fpt-marquee">
                {nutrientRows.map((row, ri) => (
                  <div className="fpt-mrow" data-rev={ri === 1} key={ri}>
                    {row.concat(row).map((nu, i) => (
                      <button key={nu + i} className="fpt-chip" aria-pressed={nutrient === nu} tabIndex={i < row.length ? 0 : -1} aria-hidden={i >= row.length} onClick={() => setNutrient(nu)}>
                        {nutrient === nu && <Icon name="check" size={10} />}{nu}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
              <div className="fpt-hint" aria-live="polite">
                <span className="fpt-sub">Try asking</span>
                <b>“Which foods are high in {nutrient.toLowerCase()}?”</b>
                <a className="fpt-btn fpt-btn-accent" href="/signup">Ask Gym Bro <Icon name="arrow" size={14} /></a>
              </div>
              <p className="fpt-tile-t"><b>Ask about any nutrient.</b> Curious where to get more iron or omega-3? Pick one and ask. Gym Bro explains in plain words.</p>
            </div>

            <div className="fpt-tile fpt-peach">
              <div className="fpt-ask">
                <h3 className="fpt-quote">{ASK.title}</h3>
                {ASK.questions.map(q => <a key={q} href="/signup"><span>{q}</span><Icon name="arrow" size={14} /></a>)}
              </div>
            </div>

            <div className="fpt-tile fpt-sage fpt-wide fpt-story">
              <Pic shot={{ src: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438', alt: 'A person training with weights in a gym', tone: '#4a4a44' }} w={480} />
              <div className="fpt-story-copy">
                <h3>Built by lifters who were once lost in the gym.</h3>
                <p>Generic plans and unhelpful advice were why we built Gym Bro VAMOS. Now you get a coach in your pocket, at any hour.</p>
                <a className="fpt-btn fpt-btn-ghost" href="#about" onClick={e => go(e, '#about')}>Read our story</a>
              </div>
            </div>

            <div className="fpt-tile">
              <div className="fpt-diets">
                {DIET_CARDS.map(d => (
                  <button key={d.tag} className="fpt-diet" aria-pressed={diets.includes(d.tag)} onClick={() => toggleIn(diets, setDiets, d.tag)}>
                    <em><Icon name="check" size={9} /></em>
                    <Pic shot={d.image} w={108} h={108} />
                    {d.label}
                  </button>
                ))}
              </div>
              <p className="fpt-tile-t" aria-live="polite"><b>Diets & preferences.</b> Plant-based, gluten-free or dairy-free? Tell Gym Bro. <b>{dietMatches.length}</b> {dietMatches.length === 1 ? 'example meal fits' : 'example meals fit'} your picks.</p>
            </div>
          </div>
        </section>

        {/* about us */}
        <section className="fpt-wrap fpt-about" data-anchor="about" id="about" aria-labelledby={uid + 'ab'}>
          <div className="fpt-about-copy">
            <span className="fpt-pill">{ABOUT.pill}</span>
            <h2 className="fpt-h2" id={uid + 'ab'} data-fpt-split=""><Words text={ABOUT.title} /></h2>
            {ABOUT.paragraphs.map(p => <p key={p} data-fpt-reveal="">{bold(p)}</p>)}
            <p className="fpt-closing" data-fpt-reveal="">{ABOUT.closing}</p>
            <span className="fpt-sign">{ABOUT.signature}</span>
          </div>
          <Pic shot={ABOUT.image} w={1000} className="fpt-about-pic" />
        </section>

        {/* call to action */}
        <section className="fpt-cta" aria-labelledby={uid + 'cta'}>
          {orbit.map((d, i) => <Pic key={d.id} shot={d.image} w={orbitPlaces[i].size * 2} h={orbitPlaces[i].size * 2} className="fpt-orbit" style={{ ...orbitPlaces[i].at, width: orbitPlaces[i].size, height: orbitPlaces[i].size }} />)}
          <h2 className="fpt-h2 fpt-wrap" id={uid + 'cta'} style={{ position: 'relative' }}><Words text={CTA.title} /></h2>
          <p className="fpt-lede" style={{ position: 'relative' }}>{CTA.text}</p>
          <a className="fpt-btn fpt-btn-accent" style={{ position: 'relative' }} href={CTA.button.href}><span className="fpt-dot" style={{ background: 'var(--fpt-soft)' }} /> {CTA.button.label}</a>
        </section>
      </main>

      {/* footer */}
      <footer className="fpt-foot">
        <div className="fpt-foot-top">
          <div>
            <div className="fpt-logo"><img src="/images/logo.png" alt="" width="26" height="26" /> {BRAND}</div>
            <p style={{ fontSize: 12.5, color: 'var(--fpt-muted)', marginTop: 6 }}>{TAGLINE}</p>
          </div>
          {FOOTER.columns.map(col => (
            <div key={col.title}>
              <h4>{col.title}</h4>
              <ul>{col.links.map(l => <li key={l.label}><a href={l.href} onClick={e => go(e, l.href)}>{l.label}</a></li>)}</ul>
            </div>
          ))}
        </div>
        <div className="fpt-foot-word" aria-hidden="true">{BRAND}</div>
        <div className="fpt-foot-bot">
          <span>© {BRAND} {new Date().getFullYear()}</span>
          <span className="fpt-foot-note">{FOOTER.note}</span>
        </div>
      </footer>
    </div>
  );
}
