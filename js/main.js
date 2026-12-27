'use strict';

(() => {
  // Behold.so veya uyumlu JSON feed URL'si eklendiğinde @emirshoots son gönderileri otomatik çekilir.
  const INSTAGRAM_FEED_URL = '';

  const init = () => {
    const docEl = document.documentElement;
    const body = document.body;
    const topbar = document.getElementById('topbar');
    const scrollRail = document.getElementById('scrollRail');
    const burgerBtn = document.getElementById('burgerBtn');
    const mobileMenu = document.getElementById('mobileMenu');

    const isReduced = () =>
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* 1. Scroll Progress & Sticky Header */
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const y = window.scrollY || 0;
        const max = Math.max(docEl.scrollHeight - window.innerHeight, 1);
        if (scrollRail) {
          scrollRail.style.transform = `scaleX(${Math.min(1, Math.max(0, y / max))})`;
        }
        if (topbar) {
          topbar.classList.toggle('is-scrolled', y > 36);
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    /* 3. Mobile Drawer */
    let menuOpen = false;
    let viewerOpen = false;
    const syncLock = () => body.classList.toggle('is-locked', menuOpen || viewerOpen);

    const setMenu = (open) => {
      menuOpen = open;
      if (mobileMenu) {
        mobileMenu.classList.toggle('is-open', open);
        mobileMenu.setAttribute('aria-hidden', String(!open));
      }
      if (burgerBtn) {
        burgerBtn.setAttribute('aria-expanded', String(open));
      }
      syncLock();
    };

    if (burgerBtn) {
      burgerBtn.addEventListener('click', () => setMenu(!menuOpen));
    }
    if (mobileMenu) {
      mobileMenu.querySelectorAll('a').forEach((a) => {
        a.addEventListener('click', () => setMenu(false));
      });
    }
    window.addEventListener('resize', () => {
      if (window.innerWidth > 860 && menuOpen) setMenu(false);
    });

    /* 4. Hero Photography Slideshow */
    const slides = Array.from(document.querySelectorAll('.hero-slide'));
    const dots = Array.from(document.querySelectorAll('.hero-dot'));
    const captionEl = document.getElementById('heroCaption');
    let slideIdx = 0;
    let slideTimer = null;

    const showSlide = (idx) => {
      if (!slides.length) return;
      slideIdx = (idx + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle('is-active', i === slideIdx));
      dots.forEach((d, i) => d.classList.toggle('is-active', i === slideIdx));
      if (captionEl) {
        captionEl.textContent = slides[slideIdx].dataset.caption || '';
      }
    };

    const startSlideshow = () => {
      if (isReduced() || slides.length <= 1) return;
      clearInterval(slideTimer);
      slideTimer = setInterval(() => showSlide(slideIdx + 1), 5200);
    };

    dots.forEach((dot, i) => {
      dot.addEventListener('click', () => {
        showSlide(i);
        startSlideshow();
      });
    });

    showSlide(0);
    startSlideshow();

    /* 5. Scroll Reveal */
    const reveals = Array.from(document.querySelectorAll('[data-reveal]'));
    if (!isReduced() && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-revealed');
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
      );
      reveals.forEach((el) => io.observe(el));
    } else {
      reveals.forEach((el) => el.classList.add('is-revealed'));
    }

    /* 6. Gallery Filtering */
    const tabBtns = Array.from(document.querySelectorAll('#filterTabs .tab-btn'));
    const allFrames = Array.from(document.querySelectorAll('#contactSheet .frame'));
    let visibleFrames = allFrames.slice();

    const applyFilter = (filter) => {
      const cat = filter || 'all';
      tabBtns.forEach((b) => {
        const active = b.dataset.filter === cat;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      allFrames.forEach((f) => {
        const show = cat === 'all' || f.dataset.cat === cat;
        f.classList.toggle('is-hidden', !show);
      });
      visibleFrames = allFrames.filter((f) => !f.classList.contains('is-hidden'));
    };

    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => applyFilter(btn.dataset.filter));
    });

    /* 7. Darkroom Lightbox Viewer (Event + Date Only, No Counter) */
    const viewer = document.getElementById('viewer');
    const viewerImg = document.getElementById('viewerImg');
    const viewerTitle = document.getElementById('viewerTitle');
    const viewerMeta = document.getElementById('viewerMeta');
    const viewerClose = document.getElementById('viewerClose');
    const viewerPrev = document.getElementById('viewerPrev');
    const viewerNext = document.getElementById('viewerNext');
    const viewerStage = viewer ? viewer.querySelector('.viewer-stage') : null;
    let viewerIdx = 0;
    let lastTrigger = null;

    const showFrame = (idx) => {
      if (!visibleFrames.length || !viewerImg) return;
      viewerIdx = (idx + visibleFrames.length) % visibleFrames.length;
      const frame = visibleFrames[viewerIdx];
      const src = frame.dataset.src || '';
      const title = frame.dataset.title || '';
      const meta = frame.dataset.meta || '';
      viewerImg.classList.add('is-loading');
      if (viewerTitle) viewerTitle.textContent = title;
      if (viewerMeta) viewerMeta.textContent = meta;

      const loader = new Image();
      loader.onload = () => {
        viewerImg.src = src;
        viewerImg.alt = title;
        viewerImg.classList.remove('is-loading');
      };
      loader.onerror = () => {
        viewerImg.src = src;
        viewerImg.classList.remove('is-loading');
      };
      loader.src = src;
    };

    const openViewer = (frame) => {
      const idx = visibleFrames.indexOf(frame);
      if (idx === -1 || !viewer) return;
      lastTrigger = frame;
      viewerOpen = true;
      viewer.classList.add('is-open');
      viewer.setAttribute('aria-hidden', 'false');
      syncLock();
      showFrame(idx);
      if (viewerClose) viewerClose.focus({ preventScroll: true });
    };

    const closeViewer = () => {
      if (!viewerOpen || !viewer) return;
      viewerOpen = false;
      viewer.classList.remove('is-open');
      viewer.setAttribute('aria-hidden', 'true');
      syncLock();
      if (lastTrigger && !lastTrigger.classList.contains('is-hidden')) {
        lastTrigger.focus({ preventScroll: true });
      }
      lastTrigger = null;
    };

    allFrames.forEach((f) => {
      f.addEventListener('click', () => openViewer(f));
      f.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openViewer(f);
        }
      });
    });

    if (viewerClose) viewerClose.addEventListener('click', closeViewer);
    if (viewerPrev) viewerPrev.addEventListener('click', () => showFrame(viewerIdx - 1));
    if (viewerNext) viewerNext.addEventListener('click', () => showFrame(viewerIdx + 1));
    if (viewerStage) {
      viewerStage.addEventListener('click', (e) => {
        if (e.target === viewerStage) closeViewer();
      });
    }

    let touchStartX = 0;
    if (viewer) {
      viewer.addEventListener(
        'touchstart',
        (e) => {
          if (viewerOpen && e.touches.length === 1) touchStartX = e.touches[0].clientX;
        },
        { passive: true }
      );
      viewer.addEventListener(
        'touchend',
        (e) => {
          if (!viewerOpen || !e.changedTouches.length) return;
          const dx = e.changedTouches[0].clientX - touchStartX;
          if (Math.abs(dx) > 48) showFrame(viewerIdx + (dx < 0 ? 1 : -1));
        },
        { passive: true }
      );
    }

    document.addEventListener('keydown', (e) => {
      if (viewerOpen) {
        if (e.key === 'Escape') closeViewer();
        else if (e.key === 'ArrowLeft') showFrame(viewerIdx - 1);
        else if (e.key === 'ArrowRight') showFrame(viewerIdx + 1);
      } else if (menuOpen && e.key === 'Escape') {
        setMenu(false);
      }
    });

    /* 8. Instagram @emirshoots Preview Window */
    const instaGrid = document.getElementById('instaGrid');
    const renderInsta = (items) => {
      if (!instaGrid) return;
      instaGrid.innerHTML = '';
      items.slice(0, 6).forEach((item) => {
        const a = document.createElement('a');
        a.className = 'insta-tile';
        a.href = item.href || 'https://instagram.com/emirshoots';
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        const img = document.createElement('img');
        img.src = item.src;
        img.alt = item.alt || '@emirshoots';
        img.loading = 'lazy';
        img.decoding = 'async';
        a.appendChild(img);
        instaGrid.appendChild(a);
      });
    };

    const instaFallback = () => {
      if (!instaGrid) return;
      instaGrid.style.display = 'block';
      instaGrid.innerHTML =
        '<div class="insta-cta-card">' +
        '<p>Maç günü paylaşımları için Instagram hesabımı takip edebilirsin.</p>' +
        '<a href="https://instagram.com/emirshoots" target="_blank" rel="noopener noreferrer" class="insta-cta-link">@emirshoots hesabına git &nearr;</a>' +
        '</div>';
    };

    if (INSTAGRAM_FEED_URL.trim()) {
      fetch(INSTAGRAM_FEED_URL)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((data) => {
          const list = Array.isArray(data) ? data : data.posts || data.data || [];
          const mapped = list
            .map((p) => ({
              src: p.mediaUrl || p.media_url || p.thumbnailUrl || p.thumbnail_url || '',
              href: p.permalink || 'https://instagram.com/emirshoots',
              alt: (p.caption || '@emirshoots').slice(0, 80),
            }))
            .filter((p) => p.src);
          if (mapped.length) renderInsta(mapped);
          else instaFallback();
        })
        .catch(instaFallback);
    } else {
      instaFallback();
    }

    /* 9. Direct Email Form (FormSubmit AJAX) */
    const form = document.getElementById('contactForm');
    const submitBtn = document.getElementById('formSubmitBtn');
    const statusEl = document.getElementById('formStatus');

    if (form && submitBtn && statusEl) {
      const setStatus = (msg, cls = '') => {
        statusEl.textContent = msg;
        statusEl.className = `form-status${cls ? ` is-${cls}` : ''}`;
      };

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        if ((fd.get('_honey') || '').toString().trim() !== '') return;

        const name = (fd.get('name') || '').toString().trim();
        const email = (fd.get('email') || '').toString().trim();
        const sport = (fd.get('sport') || '').toString().trim();
        const eventDate = (fd.get('event_date') || '').toString().trim();
        const message = (fd.get('message') || '').toString().trim();

        if (!name || !email || !message) {
          setStatus('Lütfen ad soyad, e-posta ve mesaj alanlarını doldur.', 'error');
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          setStatus('Lütfen geçerli bir e-posta adresi gir.', 'error');
          return;
        }

        submitBtn.disabled = true;
        const orig = submitBtn.textContent;
        submitBtn.textContent = 'Gönderiliyor...';
        setStatus('Mesajın iletiliyor...');

        try {
          const res = await fetch(form.action, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              name,
              email,
              sport,
              event_date: eventDate || 'Belirtilmedi',
              message,
              _subject: 'emirshoots.com — Yeni Çekim Talebi',
              _template: 'table',
              _captcha: 'false',
            }),
          });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          setStatus('Mesajın başarıyla iletildi! En kısa sürede dönüş yapacağım.', 'success');
          form.reset();
        } catch (_) {
          setStatus(
            'Şu an bağlantı kurulamadı. Doğrudan emiirahmd@gmail.com adresine yazabilirsin.',
            'error'
          );
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = orig;
        }
      });
    }

    /* 10. Portfolio Image Copyright Protection (Right-Click & Drag Guard) */
    const protectedImgs = Array.from(
      document.querySelectorAll('.hero-slide, .frame img, .viewer-img, .about-photo img')
    );
    let toastEl = null;
    let toastTimer = null;

    const showCopyrightToast = () => {
      if (!toastEl) {
        toastEl = document.createElement('div');
        toastEl.className = 'copyright-toast';
        toastEl.setAttribute('role', 'status');
        toastEl.setAttribute('aria-live', 'polite');
        toastEl.textContent = '© Emir Ahmed — Bu görsel telif koruması altındadır.';
        body.appendChild(toastEl);
      }
      toastEl.classList.add('is-visible');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        if (toastEl) toastEl.classList.remove('is-visible');
      }, 2200);
    };

    protectedImgs.forEach((img) => {
      img.setAttribute('draggable', 'false');
    });

    const isProtectedTarget = (target) => {
      if (!target || !target.closest) return false;
      return Boolean(
        target.closest('.frame') ||
          target.closest('.viewer-stage') ||
          target.closest('.about-photo') ||
          (target.tagName === 'IMG' && target.closest('.hero'))
      );
    };

    document.addEventListener('contextmenu', (e) => {
      if (isProtectedTarget(e.target)) {
        e.preventDefault();
        showCopyrightToast();
      }
    });

    document.addEventListener('dragstart', (e) => {
      if (isProtectedTarget(e.target)) {
        e.preventDefault();
      }
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
