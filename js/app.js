/**
 * Emir Ahmed — Photography Portfolio
 * Editorial interactions & animations (zero dependencies, ES6+).
 */
(() => {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

  const isReducedMotion = () => reducedMotionQuery.matches;

  /* -------------------------------------------------------------------------
     Scroll Lock Helper (ref-counted for drawer + lightbox)
  ------------------------------------------------------------------------- */
  const scrollLockState = {
    owners: new Set(),
    savedOverflow: '',
  };

  const setScrollLocked = (owner, locked) => {
    if (locked) {
      if (scrollLockState.owners.size === 0) {
        scrollLockState.savedOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        document.body.classList.add('is-scroll-locked');
      }
      scrollLockState.owners.add(owner);
    } else {
      scrollLockState.owners.delete(owner);
      if (scrollLockState.owners.size === 0) {
        document.body.style.overflow = scrollLockState.savedOverflow;
        document.body.classList.remove('is-scroll-locked');
      }
    }
  };

  /* -------------------------------------------------------------------------
     1 & 2. Scroll Progress, Smart Header, Active Nav & Hero Parallax
  ------------------------------------------------------------------------- */
  const scrollProgress = document.getElementById('scrollProgress');
  const siteHeader = document.getElementById('siteHeader');
  const heroSection = document.getElementById('top') || document.querySelector('.hero');
  const heroImg = document.getElementById('heroImg');
  const navLinks = Array.from(
    document.querySelectorAll('.desktop-nav .nav-link, .desktop-nav .nav-cta, .mobile-drawer a[href^="#"]')
  );
  const trackedSections = ['galeri', 'hakkimda', 'iletisim']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  let scrollTicking = false;
  let lastActiveSectionId = '';

  const updateActiveNav = (activeId) => {
    if (activeId === lastActiveSectionId) return;
    lastActiveSectionId = activeId;

    navLinks.forEach((link) => {
      const href = link.getAttribute('href');
      const isMatch = Boolean(activeId && href === `#${activeId}`);
      link.classList.toggle('is-active', isMatch);
      if (isMatch) {
        link.setAttribute('aria-current', 'true');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  };

  const computeActiveSection = () => {
    const scrollY = window.scrollY;
    const viewportHeight = window.innerHeight;
    const docHeight = document.documentElement.scrollHeight;

    // Near the bottom of the page, highlight the last section (contact)
    if (trackedSections.length && scrollY + viewportHeight >= docHeight - 60) {
      return trackedSections[trackedSections.length - 1].id;
    }

    const probeY = scrollY + Math.min(viewportHeight * 0.35, 280);
    let current = '';

    for (const section of trackedSections) {
      if (probeY >= section.offsetTop) {
        current = section.id;
      }
    }
    return current;
  };

  const updateOnScroll = () => {
    scrollTicking = false;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const doc = document.documentElement;
    const maxScroll = Math.max(doc.scrollHeight - window.innerHeight, 0);

    // 1. Scroll progress bar
    if (scrollProgress) {
      const progress = maxScroll > 0 ? Math.min(Math.max(scrollY / maxScroll, 0), 1) : 0;
      scrollProgress.style.transform = `scaleX(${progress.toFixed(4)})`;
    }

    // 2. Smart header state
    if (siteHeader) {
      siteHeader.classList.toggle('is-scrolled', scrollY > 40);
    }

    // 3. Active nav highlight
    updateActiveNav(computeActiveSection());

    // 4. Subtle GPU-accelerated hero parallax
    if (heroImg) {
      if (isReducedMotion()) {
        heroImg.style.transform = '';
      } else {
        const heroHeight = heroSection ? heroSection.offsetHeight : window.innerHeight;
        if (scrollY <= heroHeight + 120) {
          const ratio = Math.min(Math.max(scrollY / Math.max(heroHeight, 1), 0), 1);
          const translateY = ratio * 48;
          const scale = 1.03 + ratio * 0.05;
          heroImg.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        }
      }
    }
  };

  const requestScrollUpdate = () => {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(updateOnScroll);
  };

  /* -------------------------------------------------------------------------
     3. Immediate Hero Entrance & Scroll Reveal Engine
  ------------------------------------------------------------------------- */
  const initReveals = () => {
    const allRevealEls = Array.from(document.querySelectorAll('[data-reveal]'));
    if (!allRevealEls.length) return;

    const heroRevealEls = [];
    const scrollRevealEls = [];

    allRevealEls.forEach((el) => {
      if (heroSection && heroSection.contains(el)) {
        heroRevealEls.push(el);
      } else {
        scrollRevealEls.push(el);
      }
    });

    const revealElement = (el, delayMs = 0) => {
      if (el.classList.contains('is-revealed')) return;
      if (delayMs > 0 && !isReducedMotion()) {
        el.style.transitionDelay = `${delayMs}ms`;
        window.setTimeout(() => {
          el.style.transitionDelay = '';
        }, delayMs + 900);
      }
      el.classList.add('is-revealed');
    };

    // Hero elements animate in immediately after first paint
    if (heroRevealEls.length) {
      if (isReducedMotion()) {
        heroRevealEls.forEach((el) => revealElement(el, 0));
      } else {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            heroRevealEls.forEach((el, idx) => revealElement(el, idx * 75));
          });
        });
      }
    }

    // Fallback: reveal everything immediately when IO unavailable or reduced motion
    if (!('IntersectionObserver' in window) || isReducedMotion()) {
      scrollRevealEls.forEach((el) => revealElement(el, 0));
      return;
    }

    const revealObserver = new IntersectionObserver(
      (entries) => {
        let batchIndex = 0;
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const delay = Math.min(batchIndex * 45, 270);
          batchIndex += 1;
          revealElement(el, delay);
          revealObserver.unobserve(el);
        });
      },
      {
        threshold: 0.1,
        rootMargin: '0px 0px -40px 0px',
      }
    );

    scrollRevealEls.forEach((el) => revealObserver.observe(el));
  };

  /* -------------------------------------------------------------------------
     4. Mobile Drawer Menu
  ------------------------------------------------------------------------- */
  const menuToggle = document.getElementById('menuToggle');
  const mobileDrawer = document.getElementById('mobileDrawer');
  let isDrawerOpen = false;

  const setDrawerOpen = (open) => {
    if (!menuToggle || !mobileDrawer || isDrawerOpen === open) return;
    isDrawerOpen = open;
    mobileDrawer.classList.toggle('is-open', open);
    mobileDrawer.setAttribute('aria-hidden', String(!open));
    menuToggle.classList.toggle('is-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    setScrollLocked('drawer', open);
  };

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      setDrawerOpen(!isDrawerOpen);
    });

    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        setDrawerOpen(false);
      });
    });

    window.addEventListener('resize', () => {
      if (isDrawerOpen && window.innerWidth > 860) {
        setDrawerOpen(false);
      }
    });
  }

  /* -------------------------------------------------------------------------
     5. Animated Filter Bar & Smooth Category Filtering
  ------------------------------------------------------------------------- */
  const filterBar = document.getElementById('filterBar');
  const filterIndicator = document.getElementById('filterIndicator');
  const filterButtons = Array.from(document.querySelectorAll('.filter-btn[data-filter]'));
  const galleryItems = Array.from(document.querySelectorAll('.gallery-item[data-cat]'));

  let activeFilter = 'all';
  let visibleItems = galleryItems.slice();
  let filterTimers = [];

  const clearFilterTimers = () => {
    while (filterTimers.length) {
      window.clearTimeout(filterTimers.pop());
    }
  };

  const populateFilterCounts = () => {
    const counts = {
      all: galleryItems.length,
    };

    galleryItems.forEach((item) => {
      const cat = (item.dataset.cat || '').trim();
      if (!cat) return;
      counts[cat] = (counts[cat] || 0) + 1;
    });

    document.querySelectorAll('.filter-count[data-count]').forEach((badge) => {
      const key = badge.dataset.count;
      badge.textContent = String(counts[key] ?? 0);
    });
  };

  const moveFilterIndicator = (immediate = false) => {
    if (!filterIndicator || !filterButtons.length) return;
    const activeBtn =
      filterButtons.find((btn) => btn.classList.contains('is-active')) || filterButtons[0];
    if (!activeBtn) return;

    const parent = filterIndicator.offsetParent || filterBar;
    if (!parent) return;

    const parentRect = parent.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    const left = btnRect.left - parentRect.left + (parent.scrollLeft || 0);
    const width = btnRect.width;

    if (immediate || isReducedMotion()) {
      const prevTransition = filterIndicator.style.transition;
      filterIndicator.style.transition = 'none';
      filterIndicator.style.width = `${width}px`;
      filterIndicator.style.transform = `translate3d(${left}px, 0, 0)`;
      // Force reflow so subsequent moves animate normally
      void filterIndicator.offsetWidth;
      filterIndicator.style.transition = prevTransition;
    } else {
      filterIndicator.style.width = `${width}px`;
      filterIndicator.style.transform = `translate3d(${left}px, 0, 0)`;
    }
  };

  const matchesFilter = (item, filter) => filter === 'all' || item.dataset.cat === filter;

  const applyFilter = (nextFilter, shouldMoveIndicator = true) => {
    if (!nextFilter) return;
    activeFilter = nextFilter;
    clearFilterTimers();

    // Update active button states & ARIA
    filterButtons.forEach((btn) => {
      const isSelected = btn.dataset.filter === nextFilter;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });

    if (shouldMoveIndicator) {
      moveFilterIndicator(false);
    }

    // Update visibleItems list immediately so Lightbox always reflects active filter
    visibleItems = galleryItems.filter((item) => matchesFilter(item, nextFilter));

    // Hide non-matching items & reveal matching items smoothly
    const toHide = [];
    const toShow = [];

    galleryItems.forEach((item) => {
      if (matchesFilter(item, nextFilter)) {
        toShow.push(item);
      } else {
        toHide.push(item);
      }
    });

    if (isReducedMotion()) {
      toHide.forEach((item) => {
        item.classList.remove('is-filtering-out');
        item.classList.add('is-hidden');
      });
      toShow.forEach((item) => {
        item.classList.remove('is-hidden', 'is-filtering-out');
        item.classList.add('is-revealed');
      });
      requestScrollUpdate();
      return;
    }

    const currentlyVisibleToHide = toHide.filter((item) => !item.classList.contains('is-hidden'));
    currentlyVisibleToHide.forEach((item) => item.classList.add('is-filtering-out'));

    const hideDelay = currentlyVisibleToHide.length ? 200 : 0;

    const timer = window.setTimeout(() => {
      toHide.forEach((item) => {
        item.classList.remove('is-filtering-out');
        item.classList.add('is-hidden');
      });

      const needsReveal = [];
      toShow.forEach((item) => {
        item.classList.add('is-revealed');
        if (item.classList.contains('is-hidden') || item.classList.contains('is-filtering-out')) {
          item.classList.remove('is-hidden');
          item.classList.add('is-filtering-out');
          needsReveal.push(item);
        }
      });

      if (needsReveal.length) {
        // Force reflow once before staggering items back in
        void needsReveal[0].offsetWidth;
        needsReveal.forEach((item, idx) => {
          const staggerTimer = window.setTimeout(() => {
            item.classList.remove('is-filtering-out');
          }, Math.min(idx * 28, 220));
          filterTimers.push(staggerTimer);
        });
      }

      requestScrollUpdate();
    }, hideDelay);

    filterTimers.push(timer);
  };

  if (filterButtons.length) {
    populateFilterCounts();

    const initialActive =
      filterButtons.find((btn) => btn.classList.contains('is-active')) || filterButtons[0];
    if (initialActive) {
      activeFilter = initialActive.dataset.filter || 'all';
      filterButtons.forEach((btn) => {
        const isSelected = btn === initialActive;
        btn.classList.toggle('is-active', isSelected);
        btn.setAttribute('aria-pressed', String(isSelected));
      });
      visibleItems = galleryItems.filter((item) => matchesFilter(item, activeFilter));
    }

    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextFilter = btn.dataset.filter;
        if (nextFilter === activeFilter) {
          moveFilterIndicator(false);
          return;
        }
        applyFilter(nextFilter, true);
      });
    });

    moveFilterIndicator(true);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => moveFilterIndicator(true)).catch(() => {});
    }

    let filterResizeRaf = null;
    window.addEventListener('resize', () => {
      if (filterResizeRaf !== null) return;
      filterResizeRaf = window.requestAnimationFrame(() => {
        filterResizeRaf = null;
        moveFilterIndicator(true);
      });
    });
  }

  /* -------------------------------------------------------------------------
     6. Desktop Custom Viewfinder Cursor Badge
  ------------------------------------------------------------------------- */
  const cursorBadge = document.getElementById('cursorBadge');

  const initCursorBadge = () => {
    if (!cursorBadge) return;

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let isHovered = false;
    let hasPointerPosition = false;
    let rafId = null;

    const canRun = () => finePointerQuery.matches && !isReducedMotion();

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const render = () => {
      const ease = 0.18;
      currentX += (targetX - currentX) * ease;
      currentY += (targetY - currentY) * ease;

      cursorBadge.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0) translate(-50%, -50%)`;

      const settled = Math.abs(targetX - currentX) < 0.35 && Math.abs(targetY - currentY) < 0.35;
      if (isHovered || !settled) {
        rafId = window.requestAnimationFrame(render);
      } else {
        rafId = null;
      }
    };

    const ensureLoop = () => {
      if (rafId === null && canRun()) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    const hideBadge = () => {
      isHovered = false;
      cursorBadge.classList.remove('is-visible');
    };

    document.addEventListener(
      'pointermove',
      (e) => {
        if (!canRun() || e.pointerType !== 'mouse') {
          hideBadge();
          return;
        }
        targetX = e.clientX;
        targetY = e.clientY;
        if (!hasPointerPosition) {
          currentX = targetX;
          currentY = targetY;
          hasPointerPosition = true;
        }
        if (isHovered) ensureLoop();
      },
      { passive: true }
    );

    galleryItems.forEach((item) => {
      item.addEventListener('pointerenter', (e) => {
        if (!canRun() || e.pointerType !== 'mouse' || isLightboxOpen) return;
        targetX = e.clientX;
        targetY = e.clientY;
        if (!hasPointerPosition || !isHovered) {
          currentX = targetX;
          currentY = targetY;
          hasPointerPosition = true;
        }
        isHovered = true;
        cursorBadge.classList.add('is-visible');
        ensureLoop();
      });

      item.addEventListener('pointerleave', () => {
        hideBadge();
      });
    });

    document.addEventListener('pointerleave', hideBadge);
    window.addEventListener('blur', hideBadge);

    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', () => {
        if (!canRun()) {
          hideBadge();
          stopLoop();
        }
      });
    }

    if (typeof finePointerQuery.addEventListener === 'function') {
      finePointerQuery.addEventListener('change', () => {
        if (!canRun()) {
          hideBadge();
          stopLoop();
        }
      });
    }

    // Export hide helper for lightbox opening
    initCursorBadge.hide = hideBadge;
  };

  initCursorBadge();

  /* -------------------------------------------------------------------------
     7. Editorial Lightbox Viewer
  ------------------------------------------------------------------------- */
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxCat = document.getElementById('lightboxCat');
  const lightboxTitle = document.getElementById('lightboxTitle');
  const lightboxMeta = document.getElementById('lightboxMeta');
  const lightboxCounter = document.getElementById('lightboxCounter');
  const lightboxPrev = document.getElementById('lightboxPrev');
  const lightboxNext = document.getElementById('lightboxNext');
  const lightboxClose = document.getElementById('lightboxClose');
  const lightboxBackdrop = lightbox ? lightbox.querySelector('.lightbox-backdrop') : null;
  const lightboxStage = lightbox ? lightbox.querySelector('.lightbox-stage') : null;

  let isLightboxOpen = false;
  let currentIndex = -1;
  let lastTriggerEl = null;
  let loadToken = 0;

  const getItemData = (item) => {
    const img = item.querySelector('img');
    const src = item.dataset.src || (img ? img.currentSrc || img.getAttribute('src') : '') || '';
    const category =
      item.dataset.category || (item.querySelector('.item-category')?.textContent.trim() ?? '');
    const title =
      item.dataset.title || (item.querySelector('.item-title')?.textContent.trim() ?? '');
    const meta =
      item.dataset.meta || (item.querySelector('.item-meta')?.textContent.trim() ?? '');
    const alt = (img && img.getAttribute('alt')) || title || category || 'Emir Ahmed Fotoğraf';

    return { src, category, title, meta, alt };
  };

  const padNumber = (num, total) => {
    const width = Math.max(2, String(total).length);
    return String(num).padStart(width, '0');
  };

  const preloadAdjacent = (index) => {
    const total = visibleItems.length;
    if (total <= 1) return;

    const prevIdx = (index - 1 + total) % total;
    const nextIdx = (index + 1) % total;

    [prevIdx, nextIdx].forEach((idx) => {
      const target = visibleItems[idx];
      if (!target) return;
      const { src } = getItemData(target);
      if (src) {
        const preloader = new Image();
        preloader.decoding = 'async';
        preloader.src = src;
      }
    });
  };

  const renderLightboxSlide = (index) => {
    const total = visibleItems.length;
    if (!total || !lightboxImg) return;

    currentIndex = (index + total) % total;
    const item = visibleItems[currentIndex];
    const data = getItemData(item);

    if (lightboxCat) lightboxCat.textContent = data.category;
    if (lightboxTitle) lightboxTitle.textContent = data.title;
    if (lightboxMeta) lightboxMeta.textContent = data.meta;
    if (lightboxCounter) {
      lightboxCounter.textContent = `${padNumber(currentIndex + 1, total)} / ${padNumber(total, total)}`;
    }

    const token = ++loadToken;
    const isSameSrc = lightboxImg.getAttribute('src') === data.src;

    lightboxImg.alt = data.alt;

    if (isSameSrc && lightboxImg.complete && lightboxImg.naturalWidth > 0) {
      lightboxImg.classList.remove('is-loading');
      preloadAdjacent(currentIndex);
      return;
    }

    lightboxImg.classList.add('is-loading');

    const finishLoad = () => {
      if (token !== loadToken) return;
      lightboxImg.classList.remove('is-loading');
      preloadAdjacent(currentIndex);
    };

    lightboxImg.onload = finishLoad;
    lightboxImg.onerror = finishLoad;
    lightboxImg.src = data.src;

    // Handle images already decoded in browser cache
    if (lightboxImg.complete && lightboxImg.naturalWidth > 0) {
      finishLoad();
    }
  };

  const openLightbox = (item) => {
    if (!lightbox || !lightboxImg) return;
    if (isDrawerOpen) setDrawerOpen(false);
    if (typeof initCursorBadge.hide === 'function') initCursorBadge.hide();

    // Ensure visibleItems reflects the active filter
    if (!visibleItems.length) {
      visibleItems = galleryItems.filter((el) => matchesFilter(el, activeFilter));
    }

    const index = visibleItems.indexOf(item);
    if (index === -1) return;

    lastTriggerEl = item;
    isLightboxOpen = true;

    renderLightboxSlide(index);

    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
    setScrollLocked('lightbox', true);

    if (lightboxClose) {
      window.requestAnimationFrame(() => {
        lightboxClose.focus({ preventScroll: true });
      });
    }
  };

  const closeLightbox = () => {
    if (!lightbox || !isLightboxOpen) return;
    isLightboxOpen = false;
    loadToken += 1;

    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
    setScrollLocked('lightbox', false);

    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus({ preventScroll: true });
    }
    lastTriggerEl = null;
  };

  const stepLightbox = (delta) => {
    if (!isLightboxOpen || visibleItems.length <= 1) return;
    renderLightboxSlide(currentIndex + delta);
  };

  if (lightbox) {
    galleryItems.forEach((item) => {
      item.addEventListener('click', () => {
        openLightbox(item);
      });

      item.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openLightbox(item);
        }
      });
    });

    if (lightboxClose) {
      lightboxClose.addEventListener('click', closeLightbox);
    }
    if (lightboxPrev) {
      lightboxPrev.addEventListener('click', (e) => {
        e.stopPropagation();
        stepLightbox(-1);
      });
    }
    if (lightboxNext) {
      lightboxNext.addEventListener('click', (e) => {
        e.stopPropagation();
        stepLightbox(1);
      });
    }
    if (lightboxBackdrop) {
      lightboxBackdrop.addEventListener('click', closeLightbox);
    }
    if (lightboxStage) {
      lightboxStage.addEventListener('click', (e) => {
        if (e.target === lightboxStage) {
          closeLightbox();
        }
      });
    }

    // Touch swipe navigation on mobile
    let touchStartX = 0;
    let touchStartY = 0;
    let isSwiping = false;

    const swipeTarget = lightboxStage || lightbox;
    swipeTarget.addEventListener(
      'touchstart',
      (e) => {
        if (!isLightboxOpen || e.touches.length !== 1) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        isSwiping = true;
      },
      { passive: true }
    );

    swipeTarget.addEventListener(
      'touchend',
      (e) => {
        if (!isLightboxOpen || !isSwiping || e.changedTouches.length !== 1) return;
        isSwiping = false;
        const deltaX = e.changedTouches[0].clientX - touchStartX;
        const deltaY = e.changedTouches[0].clientY - touchStartY;

        if (Math.abs(deltaX) > 50 && Math.abs(deltaX) > Math.abs(deltaY)) {
          stepLightbox(deltaX < 0 ? 1 : -1);
        }
      },
      { passive: true }
    );
  }

  /* -------------------------------------------------------------------------
     Global Keyboard Handling
  ------------------------------------------------------------------------- */
  document.addEventListener('keydown', (e) => {
    if (isLightboxOpen) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepLightbox(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepLightbox(1);
      }
      return;
    }

    if (isDrawerOpen && e.key === 'Escape') {
      e.preventDefault();
      setDrawerOpen(false);
    }
  });

  /* -------------------------------------------------------------------------
     Init
  ------------------------------------------------------------------------- */
  initReveals();
  updateOnScroll();

  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate, { passive: true });

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', requestScrollUpdate);
  }
})();
