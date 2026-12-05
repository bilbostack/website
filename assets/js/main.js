let smoother;

// Users who request reduced motion get native scrolling and no scroll-driven
// choreography (smoother, pins, logo timeline). Functional behaviour (menu, tabs,
// theme) still runs. See the matching SCSS block in base/_base.scss.
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

document.addEventListener("DOMContentLoaded", (event) => {
    gsap.registerPlugin(ScrollTrigger, ScrollSmoother, ScrollToPlugin)

    /// ScrollSmoother — desktop (mouse/trackpad) only. On touch devices the page keeps
    /// the browser's native scrolling: hijacking it (normalizeScroll/smoothTouch) moves
    /// scrolling onto the JS thread, which on iOS runs below the display refresh rate and
    /// replaces the system momentum, and some users find that tiring or nauseating.
    if (!prefersReducedMotion && !ScrollTrigger.isTouch) {
        smoother = ScrollSmoother.create({
            wrapper: "#smooth-wrapper",
            content: "#smooth-content",
            smooth: 1.5,
            effects: true,
            autoRefreshEvents: "visibilitychange,DOMContentLoaded,load",
            onUpdate: (self) => {
                ScrollTrigger.update();
            }
        });
    }

    // Scrollsmoother - hacer scroll en los anchor links
    const links = document.querySelectorAll('a[href^="#"]');
    links.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();

            // currentTarget (the <a>) rather than target, so clicks landing on a child
            // element (e.g. the hero scroll-cue chevron) still resolve the href.
            const id = e.currentTarget.getAttribute("href"),
                trigger = ScrollTrigger.getById(id);
            gsap.to(window, {
                duration: prefersReducedMotion ? 0 : .4,
                scrollTo: trigger ? trigger.start : id
            });
        });
    });

    // Manejar anchor links al cargar la página
    if (window.location.hash) {
        const hash = window.location.hash;
        const trigger = ScrollTrigger.getById(hash);

        // Esperar a que todo esté cargado antes de hacer scroll
        gsap.delayedCall(0.5, () => {
            gsap.to(window, {
                duration: prefersReducedMotion ? 0 : .6,
                scrollTo: trigger ? trigger.start : hash
            });
        });
    }

    // On resize window, update ScrollTrigger
    window.addEventListener('resize', () => {
        ScrollTrigger.refresh();
    });

    initThemeToggle();
    initHeader();
    initMenu();
    initAnimations();
    initSponsorCountdown();
    initSponsorMedia();
    initLoopStart();
    initAutoplayFallback();
    initNetworkingClock();
});

function initHeader() {
    const header = document.querySelector('.site-header');
    if (!header) return;

    // update CSS variable for header height
    const updateHeaderHeight = () => {
        const headerHeight = header.offsetHeight;
        document.documentElement.style.setProperty('--header-height', `${headerHeight}px`);
    };

    updateHeaderHeight();

    window.addEventListener('resize', () => {
        updateHeaderHeight();
    });

    // Change header class on scroll
    ScrollTrigger.create({
        start: "top -300",
        end: 99999,
        toggleClass: { className: "scrolled", targets: header }
    });

    // Change header class on scroll up. A small dead zone keeps the header from
    // flickering in and out on tiny direction changes (momentum, finger jitter).
    const HEADER_SCROLL_THRESHOLD = 10;
    let lastScrollY = window.pageYOffset;
    window.addEventListener('scroll', () => {
        const currentScrollY = window.pageYOffset;
        const delta = currentScrollY - lastScrollY;
        if (Math.abs(delta) < HEADER_SCROLL_THRESHOLD) return;
        header.classList.toggle('scrolling-up', delta < 0);
        lastScrollY = currentScrollY;
    }, { passive: true });

    // Refresh ScrollTrigger después de un pequeño retraso para asegurar que todo está cargado
    gsap.delayedCall(0.5, () => {
        ScrollTrigger.refresh();
    });
}

function initMenu() {
    const hamburgerBtns = document.querySelectorAll('button.hamburger');
    const closeBtn = document.getElementById('close-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    const body = document.body;

    function openMenu() {
        const scrollY = smoother ? smoother.scrollTop() : window.pageYOffset;
        body.classList.add('menu-open');
        body.style.top = `-${scrollY}px`;

        if (smoother) {
            smoother.paused(true);
        }
    }

    function closeMenu() {
        const scrollY = body.style.top;

        body.classList.remove('menu-open');
        body.style.top = '';

        if (smoother) {
            smoother.paused(false);

            if (scrollY) {
                const scrollPosition = parseInt(scrollY || '0') * -1;
                smoother.scrollTo(scrollPosition);
            }
        } else {
            if (scrollY) {
                window.scrollTo(0, parseInt(scrollY || '0') * -1);
            }
        }
    }

    if (hamburgerBtns && mobileMenu) {
        hamburgerBtns.forEach(hamburgerBtn => {
            hamburgerBtn.addEventListener('click', function (event) {
                event.preventDefault();
                openMenu();
            });
        });
    }

    if (closeBtn && mobileMenu) {
        closeBtn.addEventListener('click', function (event) {
            event.preventDefault();
            closeMenu();
        });
    }

    document.addEventListener('click', function (event) {
        if (body.classList.contains('menu-open')) {
            let closeMenuVar = true;
            hamburgerBtns.forEach(hamburgerBtn => {
                if (hamburgerBtn.contains(event.target) || mobileMenu.contains(event.target)) {
                    closeMenuVar = false;
                }
            });
            if (closeMenuVar) {
                closeMenu();
            }
        }
    });

    // Cerrar menú con Esc
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && body.classList.contains('menu-open')) {
            closeMenu();
        }
    });
}

function initAnimations() {
    // Tabs are functional UI, not motion — always wire them up.
    initAgendaTabs();

    if (prefersReducedMotion) return;

    initLogoAnimation();
    // initStickyCards();
    initHomeAnimation();
    initSpeakerAnimation();
    initInfoAnimation();
    initAgendaAnimation();
    initRevealAnimations();
}

// Staggered scroll-reveal for content grids. Only runs when motion is allowed (called
// from initAnimations, which returns early under prefers-reduced-motion). Cards start
// hidden and rise into place as each row enters the viewport.
function initRevealAnimations() {
    // Speaker cards. The rise is driven through the --bs-reveal-y custom property (the
    // card's `transform` reads it) rather than animating `transform` directly.
    const speakers = gsap.utils.toArray('#speakers .speaker');
    if (speakers.length) {
        gsap.set(speakers, { '--bs-reveal-y': '28px', opacity: 0 });
        ScrollTrigger.batch(speakers, {
            start: 'top 88%',
            onEnter: batch => gsap.to(batch, {
                '--bs-reveal-y': '0px',
                opacity: 1,
                duration: 0.6,
                stagger: 0.07,
                ease: 'power2.out',
                overwrite: true,
            }),
        });
    }

    // Program cards. No grid offset here, so a plain transform rise is fine.
    const cards = gsap.utils.toArray('#programa .card-programa, #home .home-nw__card');
    if (cards.length) {
        gsap.set(cards, { y: 36, opacity: 0 });
        ScrollTrigger.batch(cards, {
            start: 'top 85%',
            onEnter: batch => gsap.to(batch, {
                y: 0,
                opacity: 1,
                duration: 0.6,
                stagger: 0.12,
                ease: 'power2.out',
                overwrite: true,
            }),
        });
    }

    // Sponsorship chart: bars grow from the baseline, left to right, once the plot
    // scrolls into view. Value labels fade in after their bar lands.
    const plot = document.querySelector('#sponsorship .sp-chart__plot');
    if (plot) {
        const bars = plot.querySelectorAll('.sp-chart__bar');
        const values = plot.querySelectorAll('.is-labelled .sp-chart__value');
        gsap.set(bars, { scaleY: 0 });
        gsap.set(values, { opacity: 0 });
        ScrollTrigger.create({
            trigger: plot,
            start: 'top 80%',
            once: true,
            onEnter: () => {
                gsap.to(bars, { scaleY: 1, duration: 0.7, stagger: 0.05, ease: 'power3.out' });
                gsap.to(values, { opacity: 1, duration: 0.3, delay: 0.9, clearProps: 'opacity' });
            },
        });
    }

    // Sponsorship "editor": each benefit is typed in, left to right, line by line.
    const reasons = gsap.utils.toArray('#sponsorship .sp-reason__body');
    if (reasons.length) {
        gsap.set(reasons, { clipPath: 'inset(0 100% 0 0)' });
        ScrollTrigger.create({
            trigger: '#sponsorship .sp-editor',
            start: 'top 75%',
            once: true,
            onEnter: () => gsap.to(reasons, {
                clipPath: 'inset(0 0% 0 0)',
                duration: 0.5,
                stagger: 0.12,
                ease: 'steps(18)',
                clearProps: 'clipPath',
            }),
        });
    }

    // Networking tactics board: the cards drop onto the pitch, one by one, when it
    // scrolls in. CSS does the motion (.is-armed hides them, .is-in plays nw-drop), so
    // without JS or GSAP the cards are simply there.
    const field = document.querySelector('#networking .nw-field');
    if (field) {
        field.classList.add('is-armed');
        ScrollTrigger.create({
            trigger: field,
            start: 'top 75%',
            once: true,
            onEnter: () => field.classList.add('is-in'),
        });
    }

    // Sponsorship tiers rise in sequence.
    const packages = gsap.utils.toArray('#sponsorship .sp-package');
    if (packages.length) {
        gsap.set(packages, { y: 36, opacity: 0 });
        ScrollTrigger.batch(packages, {
            start: 'top 88%',
            onEnter: batch => gsap.to(batch, {
                y: 0,
                opacity: 1,
                duration: 0.6,
                stagger: 0.1,
                ease: 'power2.out',
                overwrite: true,
            }),
        });
    }
}

function initHomeAnimation() {
    // Solo ejecutar si es menos de 768px
    if (window.innerWidth <= 768) return;

    const pinWrappers = document.querySelectorAll('#home .pin-wrapper');
    pinWrappers.forEach(wrapper => {
        const pinElement = wrapper.querySelector('.pin-element');
        if (!pinElement) return;

        ScrollTrigger.create({
            trigger: pinElement,
            start: "top top",
            end: () => {
                const wrapperRect = wrapper.getBoundingClientRect();
                const pinRect = pinElement.getBoundingClientRect();
                return `+=${wrapperRect.height - pinRect.height}px`;
            },
            pin: pinElement,
            pinSpacing: false,
        });
    });

}

function initInfoAnimation() {
    // Solo ejecutar si es menos de 768px
    if (window.innerWidth <= 768) return;

    const infoSection = document.querySelector('#info');
    if (!infoSection) return;

    const pinWrappers = infoSection.querySelectorAll('.pin-wrapper');
    pinWrappers.forEach(wrapper => {
        const pinElement = wrapper.querySelector('.pin-element');
        if (!pinElement) return;

        ScrollTrigger.create({
            trigger: pinElement,
            start: "top-=50 top",
            end: () => {
                const wrapperRect = wrapper.getBoundingClientRect();
                const pinRect = pinElement.getBoundingClientRect();
                return `+=${wrapperRect.height - pinRect.height}px`;
            },
            pin: pinElement,
            pinSpacing: false,
        });
    });
}

function initLogoAnimation() {
    const logo = document.querySelector('.logo-header svg');
    if (!logo) return;

    const container = document.querySelector('.logo-header');
    if (!container) return;

    // Capas ordenadas de la que cae primero a la que cae última.
    const capas = [
        logo.querySelector('.capa4'),
        logo.querySelector('.capa3'),
        logo.querySelector('.capa2'),
        logo.querySelector('.capa1'),
    ];
    if (capas.some(capa => !capa)) return;

    // La caída de cada capa se expresa en unidades del viewBox del SVG, así que
    // depende tanto de la altura renderizada del logo como de la del contenedor
    // (que mide 100dvh menos el header). Ambas cambian al redimensionar, por eso
    // este valor hay que recalcularlo y no hornearlo una sola vez.
    const getMoveDistancePx = () => {
        const svgRealHeight = logo.getBoundingClientRect().height;
        if (!svgRealHeight) return 0;
        const scale = logo.viewBox.baseVal.height / svgRealHeight;
        return (container.offsetHeight - svgRealHeight) * scale;
    };

    const tl = gsap.timeline({ delay: 0.5 });
    const moveDistancePx = getMoveDistancePx();
    capas.forEach((capa, i) => {
        tl.to(capa, {
            y: moveDistancePx,
            ease: "power4.out",
            duration: 1.5
        }, i * 0.2);
    });

    // Reaplicar la posición de las capas al redimensionar. Si la intro ya
    // terminó, basta con fijar el nuevo destino; si sigue en marcha, se
    // actualiza el destino del timeline para que aterrice en su sitio.
    let resizeRaf;
    window.addEventListener('resize', () => {
        cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => {
            const y = getMoveDistancePx();
            if (tl.progress() === 1) {
                gsap.set(capas, { y });
            } else {
                tl.getChildren().forEach(child => {
                    child.vars.y = y;
                });
                tl.invalidate();
            }
        });
    });
}

function initStickyCards() {
    const elements = getStickyCardElements();
    if (!elements) return;

    const { programaHeader, cards, cardsWrappers } = elements;

    // Configurar altura uniforme de las cards después de cargar
    gsap.delayedCall(0.1, () => {
        normalizeCardHeights(cardsWrappers);
        createScrollTriggers(programaHeader, cards);
        refreshScrollTriggers();
    });
}

function initSpeakerAnimation() {
    // Solo ejecutar si es menos de 768px
    if (window.innerWidth <= 768) return;

    // Solo ejecutar en páginas de speaker-detail
    const speakerSection = document.querySelector('#speaker');
    if (!speakerSection) return;

    const speakerWrapper = document.querySelector('.speaker-wrapper');
    const speakerName = document.querySelector('#speaker .speaker-title');
    const imageWrapper = document.querySelector('#speaker .image-wrapper');
    const speakerLeft = document.querySelector('#speaker .speaker-left');
    const speakerRight = document.querySelector('#speaker .speaker-right');

    if (!speakerWrapper || !speakerName || !imageWrapper || !speakerLeft || !speakerRight) return;

    // Función para calcular el punto final del pin
    const getEndPosition = () => {
        const speakerLeftRect = imageWrapper.getBoundingClientRect();
        const speakerRightRect = speakerRight.getBoundingClientRect();
        const speakerLeftHeight = speakerLeftRect.height;
        const speakerRightHeight = speakerRightRect.height;
        const heightDifference = Math.abs(speakerRightHeight - speakerLeftHeight);

        if (speakerRightHeight > speakerLeftHeight) {
            return `+=${heightDifference}px`;
        }

        return "bottom center";
    };

    // Crear ScrollTrigger para anclar el nombre del speaker
    ScrollTrigger.create({
        trigger: speakerWrapper,
        start: "top top",
        end: getEndPosition,
        pin: speakerName,
        pinSpacing: false,
        id: "speaker-name-pin",
    });

    // Crear ScrollTrigger para anclar la imagen del speaker
    ScrollTrigger.create({
        trigger: speakerWrapper,
        start: "top top",
        end: getEndPosition,
        pin: imageWrapper,
        pinSpacing: false,
        id: "speaker-image-pin"
    });
}

function getStickyCardElements() {
    const programaSection = document.querySelector('#programa');
    const programaHeader = document.querySelector('.programa-header');
    const cards = document.querySelectorAll('.card-programa');
    const cardsWrappers = document.querySelectorAll('.card-programa-wrapper');

    // Validar que todos los elementos necesarios existen
    if (!programaSection || !programaHeader || cards.length === 0) {
        return null;
    }

    return { programaSection, programaHeader, cards, cardsWrappers };
}

function normalizeCardHeights(cardsWrappers) {
    // Obtener la altura máxima de todas las cards
    const heights = Array.from(cardsWrappers, card => card.offsetHeight);
    const maxHeight = Math.max(...heights);

    // Establecer la misma altura para todas las cards
    gsap.set(cardsWrappers, { height: maxHeight });
}

function createScrollTriggers(programaHeader, cards) {
    const getHeaderHeight = () => programaHeader.offsetHeight;
    const getEndPosition = () => {
        const lastCard = cards[cards.length - 1];
        return lastCard.offsetTop + lastCard.offsetHeight;
    };

    // Crear ScrollTrigger para el header
    createHeaderScrollTrigger(programaHeader, getEndPosition);

    // Crear ScrollTriggers para cada card
    createCardScrollTriggers(cards, getHeaderHeight, getEndPosition);
}

function createHeaderScrollTrigger(programaHeader, getEndPosition) {
    ScrollTrigger.create({
        trigger: programaHeader,
        start: "top top",
        end: () => `+=${getEndPosition()}`,
        pin: true,
        pinSpacing: false,
        id: "header-pin"
    });
}

function createCardScrollTriggers(cards, getHeaderHeight, getEndPosition) {
    cards.forEach((card, index) => {
        ScrollTrigger.create({
            trigger: card,
            start: () => `top ${getHeaderHeight()}px`,
            end: () => {
                const endPos = getEndPosition();
                const lastCard = cards[cards.length - 1];
                return `+=${endPos - lastCard.offsetHeight * index}`;
            },
            pin: true,
            pinSpacing: false,
            id: "#" + card.getAttribute("id"),
        });
    });
}

function refreshScrollTriggers() {
    gsap.delayedCall(0.1, () => {
        ScrollTrigger.refresh();
    });
}

function initAgendaTabs() {
    // Solo ejecutar en páginas de agenda
    const agendaSection = document.querySelector('#agenda');
    if (!agendaSection) return;

    const tabButtons = document.querySelectorAll('.tab-button');
    const tabContents = document.querySelectorAll('.tab-content');

    // Si no hay tabs, no hacer nada
    if (tabButtons.length === 0 || tabContents.length === 0) return;

    // Función para cambiar de tab
    function switchTab(targetDay) {
        // Remover active de todos los botones y contenidos
        tabButtons.forEach(btn => btn.classList.remove('active'));
        tabContents.forEach(content => content.classList.remove('active'));

        // Añadir active al botón y contenido correspondiente
        const targetButton = document.querySelector(`[data-day="${targetDay}"]`);
        const targetContent = document.querySelector(`#tab-${targetDay}`);

        if (targetButton && targetContent) {
            targetButton.classList.add('active');
            targetContent.classList.add('active');
        }

        // Refresh ScrollTrigger después del cambio de tab
        gsap.delayedCall(0.1, () => {
            ScrollTrigger.refresh();
        });
    }

    // Añadir event listeners a los botones
    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const targetDay = button.getAttribute('data-day');
            switchTab(targetDay);
        });
    });

    // Soporte para navegación por teclado
    tabButtons.forEach(button => {
        button.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                const targetDay = button.getAttribute('data-day');
                switchTab(targetDay);
            }
        });
    });
}

function initAgendaAnimation() {
    // Solo ejecutar si es menos de 768px
    if (window.innerWidth <= 768) return;

    const agenda = document.querySelector('#agenda');
    if (!agenda) return;

    const pinWrappers = agenda.querySelectorAll('.pin-wrapper');
    pinWrappers.forEach(wrapper => {
        const pinElement = wrapper.querySelector('.pin-element.agenda-tabs');
        if (!pinElement) return;

        ScrollTrigger.create({
            trigger: pinElement,
            start: "top top",
            end: () => {
                const wrapperRect = wrapper.getBoundingClientRect();
                const pinRect = pinElement.getBoundingClientRect();
                return `+=${wrapperRect.height - pinRect.height}px`;
            },
            pin: pinElement,
            pinSpacing: false,
        });

        const pinElementHeaders = wrapper.querySelectorAll('.pin-element.agenda-row');
        if (!pinElementHeaders) return;

        pinElementHeaders.forEach(pinElementHeader => {
            ScrollTrigger.create({
                trigger: pinElementHeader,
                start: () => {
                    const tabsHeight = pinElement.getBoundingClientRect().height;
                    return `top-=${tabsHeight - 1}px top`;
                },
                end: () => {
                    const wrapperRect = wrapper.getBoundingClientRect();
                    const pinRect = pinElementHeader.getBoundingClientRect();
                    return `+=${wrapperRect.height - pinRect.height}px`;
                },
                pin: pinElementHeader,
                pinSpacing: false,
            });
        });
    });
}

// ===== SPONSORSHIP DEADLINE COUNTDOWN =====
// Days left until the payment deadline (inclusive of the deadline day itself),
// counted in calendar days on the visitor's clock. Strings come from i18n via
// data attributes; the pill stays hidden if JS doesn't run.
function initSponsorCountdown() {
    const el = document.querySelector('#sponsorship .sp-countdown');
    if (!el) return;

    const [y, m, d] = el.dataset.deadline.split('-').map(Number);
    const today = new Date();
    // +1 so the deadline day counts: the plural string never sees "1".
    const days = 1 + Math.round(
        (Date.UTC(y, m - 1, d) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000
    );

    if (days < 1) {
        el.textContent = el.dataset.closed;
        el.classList.add('is-closed');
    } else if (days === 1) {
        el.textContent = el.dataset.one;
    } else {
        el.textContent = el.dataset.many.replace('{n}', days);
    }
    el.hidden = false;
}

// ===== NETWORKING MATCH CLOCK =====
// The scoreboard status line on /networking/: before the day it counts calendar days
// (visitor's clock), on the day it shows the kick-off time, during the networking a
// live "minute N'" with a progress bar, and full time afterwards. Strings come from
// i18n via data attributes; without JS the line just shows the date.
function initNetworkingClock() {
    const el = document.querySelector('#networking .nw-clock');
    if (!el) return;

    const t = el.dataset;
    const start = new Date(t.start);
    const end = new Date(t.end);
    const text = el.querySelector('.nw-clock__text');
    if (isNaN(start) || isNaN(end) || !text) return;

    const render = () => {
        const now = new Date();
        let state = 'pre';
        let progress = 0;
        let msg;

        if (now >= end) {
            state = 'over';
            progress = 1;
            msg = t.over;
        } else if (now >= start) {
            state = 'live';
            progress = (now - start) / (end - start);
            msg = t.live.replace('{m}', Math.floor((now - start) / 60000) + 1);
        } else {
            const days = Math.round(
                (Date.UTC(start.getFullYear(), start.getMonth(), start.getDate()) -
                 Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000
            );
            msg = days <= 0 ? t.today.replace('{t}', t.kickoff)
                : days === 1 ? t.tomorrow
                : t.days.replace('{n}', days);
        }

        el.dataset.state = state;
        el.style.setProperty('--progress', progress);
        text.textContent = msg;
        return state;
    };

    if (render() !== 'over') {
        const timer = setInterval(() => {
            if (render() === 'over') clearInterval(timer);
        }, 30000);
    }
}

// ===== SPONSORSHIP MEDIA =====
// Muted loops that only play while on screen. JS swaps the native controls (the
// no-JS fallback) for one play/pause toggle on the reel that drives every video,
// so motion can always be stopped. Reduced motion: start paused.
function initSponsorMedia() {
    const media = document.querySelector('#sponsorship .sp-media');
    if (!media) return;

    const videos = [...media.querySelectorAll('video')];
    const toggle = media.querySelector('.sp-media__toggle');
    const label = toggle.querySelector('.visually-hidden');
    let paused = prefersReducedMotion;
    const visible = new Set();

    const sync = () => {
        videos.forEach(v => (!paused && visible.has(v) ? v.play().catch(() => {}) : v.pause()));
        media.classList.toggle('is-paused', paused);
        label.textContent = paused ? toggle.dataset.play : toggle.dataset.pause;
    };

    const observer = new IntersectionObserver(entries => {
        entries.forEach(e => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
        sync();
    }, { threshold: 0.25 });

    videos.forEach(v => {
        v.controls = false;
        observer.observe(v);
    });

    toggle.addEventListener('click', () => {
        paused = !paused;
        sync();
    });
    toggle.hidden = false;
    sync();
}

// ===== LOOP FROM A START POINT =====
// The recap reel opens on a fade from white; the native `loop` would replay it on
// every pass (a white blink). Videos with data-loop-start loop back to that second
// instead. Without JS they keep the native loop.
function initLoopStart() {
    document.querySelectorAll('video[data-loop-start]').forEach(v => {
        const start = parseFloat(v.dataset.loopStart) || 0;
        if (!start) return;
        v.loop = false;
        v.addEventListener('ended', () => {
            v.currentTime = start;
            v.play().catch(() => {});
        });
    });
}

// ===== AUTOPLAY FALLBACK =====
// Mobile browsers can refuse muted autoplay (iOS Low Power Mode, data saver). Then
// the video would sit frozen on its poster; show the native controls so it can be
// played with a tap.
function initAutoplayFallback() {
    document.querySelectorAll('video[autoplay]').forEach(v => {
        const p = v.play();
        if (p) p.catch(err => {
            if (err.name === 'NotAllowedError') v.controls = true;
        });
    });
}

// ===== THEME DARK / LIGHT MODES =====
function initThemeToggle() {
    const themeToggle = document.getElementById('theme-toggle-checkbox');
    if (!themeToggle) return;

    const currentTheme = getThemeFromCookie();

    themeToggle.checked = currentTheme === 'dark';

    applyTheme(currentTheme);

    themeToggle.addEventListener('change', function () {
        const selectedTheme = this.checked ? 'dark' : 'light';
        setThemeCookie(selectedTheme);
        applyTheme(selectedTheme);
    });
}

function getThemeFromCookie() {
    const cookies = document.cookie.split(';');
    const themeCookie = cookies.find(cookie =>
        cookie.trim().startsWith('bilbostack-theme=')
    );

    if (themeCookie) {
        return themeCookie.split('=')[1].trim();
    }

    const systemPrefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const defaultTheme = systemPrefersDark ? 'dark' : 'light';
    setThemeCookie(defaultTheme);
    return defaultTheme;
}

function setThemeCookie(theme) {
    const expirationDate = new Date();
    expirationDate.setFullYear(expirationDate.getFullYear() + 1);

    document.cookie = `bilbostack-theme=${theme}; expires=${expirationDate.toUTCString()}; path=/; SameSite=Lax`;
}

function applyTheme(theme) {
    if (theme === 'dark') {
        document.documentElement.classList.add('dark-theme');
        document.documentElement.classList.remove('light-theme');
    } else {
        document.documentElement.classList.add('light-theme');
        document.documentElement.classList.remove('dark-theme');
    }
}