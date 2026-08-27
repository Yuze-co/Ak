(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------
     LOADING SCREEN
  --------------------------------------------------------- */
  const loader = document.getElementById('loader');
  const hideLoader = () => {
    if (!loader) return;
    loader.classList.add('is-hidden');
    setTimeout(() => loader.remove(), 700);
  };
  if (reduceMotion) {
    hideLoader();
  } else {
    const minDelay = new Promise(res => setTimeout(res, 900));
    const ready = new Promise(res => {
      if (document.readyState === 'complete') res();
      else window.addEventListener('load', res, { once: true });
    });
    Promise.all([minDelay, ready]).then(hideLoader);
    // Safety net so a slow asset never traps the user behind the loader.
    setTimeout(hideLoader, 2200);
  }

  /* ---------------------------------------------------------
     SCROLL PROGRESS BAR
  --------------------------------------------------------- */
  const progressBar = document.getElementById('scrollProgress');
  if (progressBar) {
    const updateProgress = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = docHeight > 0 ? Math.min(scrollTop / docHeight, 1) : 0;
      progressBar.style.transform = `scaleX(${ratio})`;
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
  }

  /* ---------------------------------------------------------
     HEADER: sticky state on scroll
  --------------------------------------------------------- */
  const header = document.getElementById('siteHeader');
  const onScroll = () => {
    if (window.scrollY > 40) header.classList.add('is-scrolled');
    else header.classList.remove('is-scrolled');
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------------------------------------------------------
     BACK TO TOP
  --------------------------------------------------------- */
  const toTop = document.getElementById('toTop');
  if (toTop) {
    const onScrollTop = () => {
      toTop.classList.toggle('is-visible', window.scrollY > 640);
    };
    onScrollTop();
    window.addEventListener('scroll', onScrollTop, { passive: true });
    toTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  /* ---------------------------------------------------------
     MOBILE MENU
  --------------------------------------------------------- */
  const burger = document.getElementById('burgerBtn');
  const menu = document.getElementById('mobileMenu');
  const closeTargets = document.querySelectorAll('[data-close-menu]');

  const openMenu = () => {
    menu.classList.add('is-open');
    menu.setAttribute('aria-hidden', 'false');
    burger.classList.add('is-open');
    burger.setAttribute('aria-expanded', 'true');
    burger.setAttribute('aria-label', 'Cerrar menú');
    document.body.classList.add('menu-open');
  };
  const closeMenu = () => {
    menu.classList.remove('is-open');
    menu.setAttribute('aria-hidden', 'true');
    burger.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Abrir menú');
    document.body.classList.remove('menu-open');
  };
  burger.addEventListener('click', () => {
    menu.classList.contains('is-open') ? closeMenu() : openMenu();
  });
  closeTargets.forEach(el => el.addEventListener('click', closeMenu));
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.classList.contains('is-open')) closeMenu();
  });

  /* ---------------------------------------------------------
     HERO: choreographed entrance (words + fades)
  --------------------------------------------------------- */
  const words = document.querySelectorAll('.hero__word');
  words.forEach((w, i) => {
    w.innerHTML = `<span class="reveal-word">${w.innerHTML}</span>`;
    const span = w.querySelector('.reveal-word');
    if (reduceMotion) {
      span.style.opacity = 1;
      span.style.transform = 'none';
      return;
    }
    span.style.transition = `transform 1.1s cubic-bezier(.16,.84,.28,1) ${0.15 + i * 0.16}s, opacity 1s ease ${0.15 + i * 0.16}s`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      span.style.opacity = 1;
      span.style.transform = 'translateY(0)';
    }));
  });

  const heroReveals = document.querySelectorAll('.hero__eyebrow, .hero__sub, .hero__actions, .hero__meta');
  heroReveals.forEach((el, i) => {
    if (reduceMotion) { el.classList.add('is-visible'); return; }
    setTimeout(() => el.classList.add('is-visible'), 500 + i * 160);
  });

  /* ---------------------------------------------------------
     SECTION TITLES: editorial line-mask reveal
     Splits each .title-mask heading on its <br> tags and wraps
     every line in an overflow-hidden mask so lines rise into
     place independently, like the hero treatment.
  --------------------------------------------------------- */
  document.querySelectorAll('.section__title.title-mask').forEach(title => {
    const lines = title.innerHTML.split(/<br\s*\/?>/i);
    title.innerHTML = lines
      .map(line => `<span class="line-mask"><span class="line-inner">${line}</span></span>`)
      .join('');
  });

  /* ---------------------------------------------------------
     SCROLL REVEAL (IntersectionObserver)
  --------------------------------------------------------- */
  const revealEls = document.querySelectorAll('[data-reveal]:not(.hero__eyebrow):not(.hero__sub):not(.hero__actions):not(.hero__meta)');
  if (reduceMotion) {
    revealEls.forEach(el => el.classList.add('is-visible'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(el => io.observe(el));
  }

  /* ---------------------------------------------------------
     IMAGE CURTAIN REVEAL
     A bronze panel wipes away to reveal each framed image the
     first time it enters the viewport.
  --------------------------------------------------------- */
  const imgReveals = document.querySelectorAll('.img-reveal');
  if (reduceMotion) {
    imgReveals.forEach(el => el.classList.add('is-revealed'));
  } else {
    const imgIo = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          imgIo.unobserve(entry.target);
        }
      });
    }, { threshold: 0.25, rootMargin: '0px 0px -5% 0px' });
    imgReveals.forEach(el => imgIo.observe(el));
  }

  /* ---------------------------------------------------------
     HERO PARALLAX (subtle, transform-only)
  --------------------------------------------------------- */
  const heroImg = document.getElementById('heroImg');
  if (heroImg && !reduceMotion) {
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        if (y < window.innerHeight * 1.2) {
          heroImg.style.transform = `scale(1.12) translateY(${y * 0.12}px)`;
        }
        ticking = false;
      });
    }, { passive: true });
  }

  /* ---------------------------------------------------------
     CUSTOM CURSOR (desktop / fine pointer only)
  --------------------------------------------------------- */
  const isFinePointer = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  if (isFinePointer && !reduceMotion) {
    const dot = document.querySelector('.cursor-dot');
    const ring = document.querySelector('.cursor-ring');
    let mx = 0, my = 0, rx = 0, ry = 0;
    window.addEventListener('mousemove', e => {
      document.body.classList.add('has-cursor');
      mx = e.clientX; my = e.clientY;
      dot.style.left = mx + 'px';
      dot.style.top = my + 'px';
    });
    const animateRing = () => {
      rx += (mx - rx) * 0.18;
      ry += (my - ry) * 0.18;
      ring.style.left = rx + 'px';
      ring.style.top = ry + 'px';
      requestAnimationFrame(animateRing);
    };
    animateRing();
    document.querySelectorAll('a, button, .calc__pill, input, textarea, summary').forEach(el => {
      el.addEventListener('mouseenter', () => ring.classList.add('is-active'));
      el.addEventListener('mouseleave', () => ring.classList.remove('is-active'));
    });
  }

  /* ---------------------------------------------------------
     MAGNETIC BUTTONS
  --------------------------------------------------------- */
  if (isFinePointer && !reduceMotion) {
    document.querySelectorAll('.magnetic').forEach(btn => {
      btn.addEventListener('mousemove', e => {
        const r = btn.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        btn.style.transform = `translate(${x * 0.22}px, ${y * 0.35}px)`;
      });
      btn.addEventListener('mouseleave', () => { btn.style.transform = 'translate(0,0)'; });
    });
  }

  /* ---------------------------------------------------------
     TILT CARDS (service cards) — subtle 3D tilt following the
     cursor, disabled on touch and reduced-motion.
  --------------------------------------------------------- */
  if (isFinePointer && !reduceMotion) {
    document.querySelectorAll('.tilt-card').forEach(card => {
      card.addEventListener('mousemove', e => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg) translateY(-3px)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = 'perspective(900px) rotateX(0) rotateY(0) translateY(0)';
      });
    });
  }

  /* ---------------------------------------------------------
     ANIMATED COUNTERS
  --------------------------------------------------------- */
  const counters = document.querySelectorAll('[data-count]');
  const animateCounter = (el) => {
    const target = parseInt(el.getAttribute('data-count'), 10);
    if (reduceMotion) { el.textContent = target; return; }
    const duration = 1400;
    const start = performance.now();
    const step = (now) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(eased * target);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const counterIO = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        counterIO.unobserve(entry.target);
      }
    });
  }, { threshold: 0.6 });
  counters.forEach(c => counterIO.observe(c));

  /* ---------------------------------------------------------
     PROJECTS FILTER (Todos / Reformas / Construcción)
  --------------------------------------------------------- */
  const filterBtns = document.querySelectorAll('.gallery__filter');
  const projectItems = document.querySelectorAll('#projectsGrid .gallery__item');
  const galleryEmpty = document.getElementById('galleryEmpty');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => { b.classList.remove('is-active'); b.setAttribute('aria-selected', 'false'); });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');

      const filter = btn.getAttribute('data-filter');
      let visibleCount = 0;
      projectItems.forEach(item => {
        const match = filter === 'all' || item.getAttribute('data-category') === filter;
        item.classList.toggle('is-hidden', !match);
        if (match) visibleCount++;
      });
      galleryEmpty.hidden = visibleCount !== 0;
    });
  });

  /* ---------------------------------------------------------
     CALCULATOR
  --------------------------------------------------------- */
  const pills = document.querySelectorAll('.calc__pill');
  const surfaceRange = document.getElementById('surfaceRange');
  const surfaceValue = document.getElementById('surfaceValue');
  const hasLand = document.getElementById('hasLand');
  const addGarage = document.getElementById('addGarage');
  const addPool = document.getElementById('addPool');
  const estimateValue = document.getElementById('estimateValue');

  let pricePerM2 = 1350;

  const formatEUR = (n) => new Intl.NumberFormat('es-ES').format(Math.round(n));

  const recalc = () => {
    const surface = parseInt(surfaceRange.value, 10);
    surfaceValue.textContent = surface;
    let total = surface * pricePerM2;
    if (addGarage.checked) total += 18000;
    if (addPool.checked) total += 25000;
    // "Ya dispongo de terreno" doesn't change the build estimate itself —
    // it only affects whether land needs budgeting separately (handled by the note).
    estimateValue.textContent = formatEUR(total);
    if (!reduceMotion) {
      const wrapper = estimateValue.parentElement;
      wrapper.classList.remove('is-bumped');
      // Force reflow so the animation can retrigger on rapid input changes.
      void wrapper.offsetWidth;
      wrapper.classList.add('is-bumped');
    }
  };

  pills.forEach(pill => {
    pill.addEventListener('click', () => {
      pills.forEach(p => { p.classList.remove('is-active'); p.setAttribute('aria-checked', 'false'); });
      pill.classList.add('is-active');
      pill.setAttribute('aria-checked', 'true');
      pricePerM2 = parseInt(pill.getAttribute('data-price'), 10);
      recalc();
    });
  });
  [surfaceRange, hasLand, addGarage, addPool].forEach(el => {
    el.addEventListener('input', recalc);
  });
  recalc();

  /* ---------------------------------------------------------
     CONTACT FORM
     Validació inline + enviament AJAX mitjançant FormSubmit.
  --------------------------------------------------------- */
  const contactForm = document.getElementById('contactForm');

  if (contactForm) {
    const submitButton = document.getElementById('formSubmitBtn');
    const status = document.getElementById('formStatus');
    const message = document.getElementById('contact-message');
    const counter = document.getElementById('messageCounter');
    const successScreen = document.getElementById('formSuccess');
    const resetButton = document.getElementById('formSuccessReset');

    const fields = [
      { input: document.getElementById('contact-name'), error: document.getElementById('contact-name-error'),
        message: 'Introdueix el teu nom i cognoms.' },
      { input: document.getElementById('contact-email'), error: document.getElementById('contact-email-error'),
        message: 'Introdueix un correu electrònic vàlid.' },
      { input: document.getElementById('contact-message'), error: document.getElementById('contact-message-error'),
        message: "Explica'ns breument el teu projecte." }
    ];

    const updateCounter = () => {
      if (message && counter) counter.textContent = message.value.length;
    };

    const setFieldError = (field, text = '') => {
      if (!field.input || !field.error) return;
      const hasError = Boolean(text);
      field.input.classList.toggle('is-error', hasError);
      field.error.textContent = text;
      field.input.setAttribute('aria-invalid', hasError ? 'true' : 'false');
    };

    const validateField = (field) => {
      if (!field.input) return true;
      const value = field.input.value.trim();

      if (!value) {
        setFieldError(field, field.message);
        return false;
      }

      if (field.input.type === 'email' &&
          !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
        setFieldError(field, field.message);
        return false;
      }

      setFieldError(field);
      return true;
    };

    fields.forEach(field => {
      if (!field.input) return;
      field.input.addEventListener('blur', () => validateField(field));
      field.input.addEventListener('input', () => {
        if (field.input.classList.contains('is-error')) validateField(field);
      });
    });

    if (message) message.addEventListener('input', updateCounter);
    updateCounter();

    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();

      let valid = true;
      fields.forEach(field => { if (!validateField(field)) valid = false; });

      const privacy = contactForm.querySelector('input[name="privacy"]');
      if (privacy && !privacy.checked) {
        valid = false;
        status.textContent = 'Has d’acceptar la política de privacitat.';
        status.classList.add('is-error');
        privacy.focus();
      }

      if (!valid) {
        if (!status.textContent) status.textContent = 'Revisa els camps marcats.';
        status.classList.add('is-error');
        return;
      }

      status.textContent = '';
      status.classList.remove('is-error');
      submitButton.disabled = true;
      submitButton.classList.add('is-loading');

      try {
        const response = await fetch(contactForm.action, {
          method: 'POST',
          body: new FormData(contactForm),
          headers: { Accept: 'application/json' }
        });

        if (!response.ok) throw new Error('Error enviant el formulari');

        contactForm.style.display = 'none';
        successScreen.classList.add('is-visible');
        successScreen.setAttribute('aria-hidden', 'false');
      } catch (error) {
        console.error(error);
        status.textContent = 'No s’ha pogut enviar el formulari. Torna-ho a intentar.';
        status.classList.add('is-error');
        submitButton.disabled = false;
        submitButton.classList.remove('is-loading');
      }
    });

    if (resetButton) {
      resetButton.addEventListener('click', () => {
        contactForm.reset();
        contactForm.style.display = '';
        successScreen.classList.remove('is-visible');
        successScreen.setAttribute('aria-hidden', 'true');
        submitButton.disabled = false;
        submitButton.classList.remove('is-loading');
        status.textContent = '';
        status.classList.remove('is-error');
        fields.forEach(field => setFieldError(field));
        updateCounter();
      });
    }
  }

  /* ---------------------------------------------------------
     FAQ — smooth height accordion
     Keeps <details>/<summary> for accessibility and native
     keyboard support, but animates the panel height with JS
     instead of the instant native toggle, and closes any
     other open item for a tidier accordion feel.
  --------------------------------------------------------- */
  const faqItems = document.querySelectorAll('.faq__item');
  faqItems.forEach(item => {
    const summary = item.querySelector('summary');
    const panel = item.querySelector('.faq__panel');
    if (!summary || !panel) return;

    const setOpenHeight = () => { panel.style.height = panel.scrollHeight + 'px'; };

    // Initialise: reflect the `open` attribute already present in the markup.
    if (item.open) {
      panel.style.height = 'auto';
    } else {
      panel.style.height = '0px';
    }

    summary.addEventListener('click', (e) => {
      e.preventDefault();
      const isOpen = item.open;

      if (isOpen) {
        // Closing: animate from current height down to 0.
        if (reduceMotion) {
          item.open = false;
          panel.style.height = '0px';
          return;
        }
        panel.style.height = panel.scrollHeight + 'px';
        requestAnimationFrame(() => {
          panel.style.transition = 'height .4s cubic-bezier(.4,0,.2,1)';
          panel.style.height = '0px';
        });
        panel.addEventListener('transitionend', function onEnd() {
          item.open = false;
          panel.style.transition = '';
          panel.removeEventListener('transitionend', onEnd);
        }, { once: true });
      } else {
        // Close any other open item first, for a single-open accordion.
        faqItems.forEach(other => {
          if (other !== item && other.open) {
            const otherPanel = other.querySelector('.faq__panel');
            if (otherPanel) {
              otherPanel.style.height = otherPanel.scrollHeight + 'px';
              requestAnimationFrame(() => {
                otherPanel.style.transition = 'height .4s cubic-bezier(.4,0,.2,1)';
                otherPanel.style.height = '0px';
              });
              otherPanel.addEventListener('transitionend', function onEnd() {
                other.open = false;
                otherPanel.style.transition = '';
                otherPanel.removeEventListener('transitionend', onEnd);
              }, { once: true });
            }
          }
        });

        item.open = true;
        if (reduceMotion) {
          panel.style.height = 'auto';
          return;
        }
        panel.style.height = '0px';
        requestAnimationFrame(() => {
          panel.style.transition = 'height .4s cubic-bezier(.4,0,.2,1)';
          setOpenHeight();
        });
        panel.addEventListener('transitionend', function onEnd() {
          panel.style.height = 'auto';
          panel.style.transition = '';
          panel.removeEventListener('transitionend', onEnd);
        }, { once: true });
      }
    });
  });

  /* ---------------------------------------------------------
     LIGHTBOX — "Residencial Sant Hipòlit" gallery
  --------------------------------------------------------- */
  const lbItems = Array.from(document.querySelectorAll('.lb-gallery__item'));
  const lightbox = document.getElementById('lightbox');
  if (lbItems.length && lightbox) {
    const lbImg = document.getElementById('lightboxImg');
    const lbCount = document.getElementById('lightboxCount');
    const lbClose = document.getElementById('lightboxClose');
    const lbPrev = document.getElementById('lightboxPrev');
    const lbNext = document.getElementById('lightboxNext');
    let currentIndex = 0;
    let lastFocused = null;

    const setImage = (index) => {
      currentIndex = (index + lbItems.length) % lbItems.length;
      const item = lbItems[currentIndex];
      const full = item.getAttribute('data-full');
      const alt = item.querySelector('img').getAttribute('alt');
      lbImg.src = full;
      lbImg.alt = alt;
      lbCount.textContent = `${currentIndex + 1} / ${lbItems.length}`;
    };

    const openLightbox = (index) => {
      lastFocused = document.activeElement;
      setImage(index);
      lightbox.classList.add('is-open');
      lightbox.setAttribute('aria-hidden', 'false');
      document.body.classList.add('menu-open');
      lbClose.focus();
    };

    const closeLightbox = () => {
      lightbox.classList.remove('is-open');
      lightbox.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('menu-open');
      lbImg.src = '';
      if (lastFocused) lastFocused.focus();
    };

    lbItems.forEach((item, i) => {
      item.addEventListener('click', () => openLightbox(i));
    });
    lbClose.addEventListener('click', closeLightbox);
    lbPrev.addEventListener('click', () => setImage(currentIndex - 1));
    lbNext.addEventListener('click', () => setImage(currentIndex + 1));
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });

    window.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') setImage(currentIndex - 1);
      if (e.key === 'ArrowRight') setImage(currentIndex + 1);
    });
  }

})();
