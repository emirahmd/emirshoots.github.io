'use strict';

(() => {
  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const pad2 = (n) => String(n).padStart(2, '0');

  const init = () => {
    const body = document.body;
    const scrollRail = document.getElementById('scrollRail');
    const topbar = document.getElementById('topbar');
    const burgerBtn = document.getElementById('burgerBtn');
    const mobileMenu = document.getElementById('mobileMenu');
    const filterTabs = document.getElementById('filterTabs');
    const contactSheet = document.getElementById('contactSheet');
    const galeriSection = document.getElementById('galeri');

    // Lightbox elements
    const viewer = document.getElementById('viewer');
    const viewerImg = document.getElementById('viewerImg');
    const viewerCat = document.getElementById('viewerCat');
    const viewerTitle = document.getElementById('viewerTitle');
    const viewerMeta = document.getElementById('viewerMeta');
    const viewerCounter = document.getElementById('viewerCounter');
    const viewerPrev = document.getElementById('viewerPrev');
    const viewerNext = document.getElementById('viewerNext');
    const viewerClose = document.getElementById('viewerClose');
    const viewerBackdrop = viewer ? viewer.querySelector('.viewer-backdrop') : null;
    const viewerStage = viewer ? viewer.querySelector('.viewer-stage') : null;

    let isMenuOpen = false;
    let isViewerOpen = false;

    const syncBodyLock = () => {
      body.classList.toggle('is-locked', isMenuOpen || isViewerOpen);
    };

    /* =========================================================================
       1. Scroll Rail, Smart Topbar & Active Nav Highlighting
       ========================================================================= */
    let scrollRafId = null;

    const updateScrollUI = () => {
      scrollRafId = null;
      const scrollY = window.scrollY || window.pageYOffset || 0;

      if (scrollRail) {
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        const progress = maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;
        scrollRail.style.transform = `scaleX(${progress})`;
      }

      if (topbar) {
        topbar.classList.toggle('is-scrolled', scrollY > 24);
      }
    };

    const scheduleScrollUI = () => {
      if (scrollRafId === null) {
        scrollRafId = window.requestAnimationFrame(updateScrollUI);
      }
    };

    window.addEventListener('scroll', scheduleScrollUI, { passive: true });
    window.addEventListener('resize', scheduleScrollUI, { passive: true });
    updateScrollUI();

    // Active nav-item highlighting via IntersectionObserver
    const sectionIds = ['sporlar', 'galeri', 'hakkimda', 'iletisim'];
    const observedSections = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    const navLinks = Array.from(document.querySelectorAll('.main-nav a[href^="#"]'));

    const setActiveNav = (activeId) => {
      navLinks.forEach((link) => {
        const isMatch = activeId && link.getAttribute('href') === `#${activeId}`;
        link.classList.toggle('is-active', Boolean(isMatch));
      });
    };

    if ('IntersectionObserver' in window && observedSections.length > 0 && navLinks.length > 0) {
      const visibleMap = new Map();

      const navObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              visibleMap.set(entry.target.id, entry.boundingClientRect.top);
            } else {
              visibleMap.delete(entry.target.id);
            }
          });

          if (visibleMap.size === 0) {
            if ((window.scrollY || 0) < 120) {
              setActiveNav(null);
            }
            return;
          }

          // Pick the section in document order that is currently intersecting
          const active = sectionIds.find((id) => visibleMap.has(id)) || null;
          setActiveNav(active);
        },
        {
          rootMargin: '-22% 0px -60% 0px',
          threshold: 0,
        }
      );

      observedSections.forEach((section) => navObserver.observe(section));
    }

    /* =========================================================================
       2. Mobile Drawer Menu
       ========================================================================= */
    const setMenuOpen = (open) => {
      if (!burgerBtn || !mobileMenu) return;
      isMenuOpen = Boolean(open);
      mobileMenu.classList.toggle('is-open', isMenuOpen);
      mobileMenu.setAttribute('aria-hidden', String(!isMenuOpen));
      burgerBtn.classList.toggle('is-open', isMenuOpen);
      burgerBtn.setAttribute('aria-expanded', String(isMenuOpen));
      burgerBtn.setAttribute('aria-label', isMenuOpen ? 'Menüyü kapat' : 'Menüyü aç');
      syncBodyLock();
    };

    if (burgerBtn && mobileMenu) {
      burgerBtn.addEventListener('click', () => {
        setMenuOpen(!isMenuOpen);
      });

      mobileMenu.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
          setMenuOpen(false);
        });
      });

      window.addEventListener(
        'resize',
        () => {
          if (isMenuOpen && window.innerWidth > 860) {
            setMenuOpen(false);
          }
        },
        { passive: true }
      );
    }

    /* =========================================================================
       3. Scroll Reveals & Cover Entrance
       ========================================================================= */
    const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
    const coverRevealEls = Array.from(document.querySelectorAll('.cover [data-reveal]'));

    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-revealed'));
    } else {
      // Reveal cover elements immediately on next frame so above-the-fold never flashes blank
      window.requestAnimationFrame(() => {
        coverRevealEls.forEach((el) => el.classList.add('is-revealed'));
      });

      const coverSet = new Set(coverRevealEls);
      const revealObserver = new IntersectionObserver(
        (entries, observer) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-revealed');
              observer.unobserve(entry.target);
            }
          });
        },
        {
          threshold: 0.08,
          rootMargin: '0px 0px -24px 0px',
        }
      );

      revealEls.forEach((el) => {
        if (!coverSet.has(el)) {
          revealObserver.observe(el);
        }
      });
    }

    /* =========================================================================
       5. Contact-Sheet Category Filtering
       ========================================================================= */
    const allFrames = contactSheet
      ? Array.from(contactSheet.querySelectorAll('.frame'))
      : [];
    const tabButtons = filterTabs
      ? Array.from(filterTabs.querySelectorAll('.tab-btn[data-filter]'))
      : [];
    const countNodes = filterTabs
      ? Array.from(filterTabs.querySelectorAll('.tab-count[data-count]'))
      : [];

    let activeFilter = 'all';
    let visibleFrames = allFrames.slice();
    let filterTimerId = null;
    let filterSeq = 0;

    // Dynamically compute and populate filter counts on load
    const categoryCounts = { all: allFrames.length };
    allFrames.forEach((frame) => {
      const cat = frame.dataset.cat;
      if (cat) {
        categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
      }
    });

    countNodes.forEach((node) => {
      const key = node.dataset.count;
      node.textContent = String(categoryCounts[key] ?? 0);
    });

    const updateTabState = (filter) => {
      tabButtons.forEach((btn) => {
        const isSelected = btn.dataset.filter === filter;
        btn.classList.toggle('is-active', isSelected);
        btn.setAttribute('aria-selected', String(isSelected));
      });
    };

    const applyFilter = (filter) => {
      const targetFilter = filter || 'all';
      if (targetFilter === activeFilter && filterSeq > 0) {
        return;
      }

      activeFilter = targetFilter;
      const currentSeq = ++filterSeq;
      updateTabState(activeFilter);

      const matches = allFrames.filter(
        (frame) => activeFilter === 'all' || frame.dataset.cat === activeFilter
      );
      visibleFrames = matches;

      if (filterTimerId !== null) {
        window.clearTimeout(filterTimerId);
        filterTimerId = null;
      }

      if (prefersReducedMotion()) {
        allFrames.forEach((frame) => {
          const show = activeFilter === 'all' || frame.dataset.cat === activeFilter;
          frame.classList.remove('is-filtering-out');
          frame.classList.toggle('is-hidden', !show);
        });
        scheduleScrollUI();
        return;
      }

      // Phase 1: fade out currently visible frames
      allFrames.forEach((frame) => {
        if (!frame.classList.contains('is-hidden')) {
          frame.classList.add('is-filtering-out');
        }
      });

      // Phase 2: swap hidden state and stagger matching frames in
      filterTimerId = window.setTimeout(() => {
        filterTimerId = null;
        if (currentSeq !== filterSeq) return;

        let staggerIndex = 0;
        allFrames.forEach((frame) => {
          const show = activeFilter === 'all' || frame.dataset.cat === activeFilter;
          frame.classList.remove('is-filtering-out');
          frame.classList.toggle('is-hidden', !show);

          if (show && typeof frame.animate === 'function') {
            frame.animate(
              [
                { opacity: 0, transform: 'translateY(10px)' },
                { opacity: 1, transform: 'translateY(0)' },
              ],
              {
                duration: 280,
                delay: Math.min(staggerIndex * 18, 220),
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                fill: 'backwards',
              }
            );
            staggerIndex += 1;
          }
        });

        scheduleScrollUI();
      }, 150);
    };

    tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        applyFilter(btn.dataset.filter || 'all');
      });
    });

    /* =========================================================================
       4. "Çektiğim Sporlar" → Gallery Filter Jump
       ========================================================================= */
    const jumpButtons = Array.from(document.querySelectorAll('[data-jump-filter]'));

    jumpButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetFilter = btn.dataset.jumpFilter;
        if (targetFilter) {
          applyFilter(targetFilter);
        }

        if (galeriSection) {
          const topbarHeight = topbar ? topbar.getBoundingClientRect().height : 76;
          const targetTop =
            galeriSection.getBoundingClientRect().top + window.scrollY - topbarHeight + 1;
          window.scrollTo({
            top: Math.max(0, targetTop),
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          });
        }
      });
    });

    /* =========================================================================
       6. Darkroom Lightbox (#viewer)
       ========================================================================= */
    let currentViewerIndex = 0;
    let lastFocusedFrame = null;
    let loadToken = 0;

    const getFrameData = (frame) => {
      const img = frame.querySelector('img');
      return {
        src: frame.dataset.src || (img ? img.getAttribute('src') : '') || '',
        alt: (img ? img.getAttribute('alt') : '') || frame.dataset.title || '',
        category:
          frame.dataset.category ||
          (frame.querySelector('.frame-cat')
            ? frame.querySelector('.frame-cat').textContent.trim()
            : ''),
        title:
          frame.dataset.title ||
          (frame.querySelector('.frame-title')
            ? frame.querySelector('.frame-title').textContent.trim()
            : ''),
        meta:
          frame.dataset.meta ||
          (frame.querySelector('.frame-meta')
            ? frame.querySelector('.frame-meta').textContent.trim()
            : ''),
      };
    };

    const preloadFrameAt = (index) => {
      if (visibleFrames.length <= 1) return;
      const wrapped = (index + visibleFrames.length) % visibleFrames.length;
      const { src } = getFrameData(visibleFrames[wrapped]);
      if (src) {
        const pre = new Image();
        pre.src = src;
      }
    };

    const renderViewerFrame = (index) => {
      if (!viewer || !viewerImg || visibleFrames.length === 0) return;

      const total = visibleFrames.length;
      currentViewerIndex = ((index % total) + total) % total;
      const frame = visibleFrames[currentViewerIndex];
      const data = getFrameData(frame);

      if (viewerCounter) {
        viewerCounter.textContent = `${pad2(currentViewerIndex + 1)} / ${pad2(total)}`;
      }
      if (viewerCat) viewerCat.textContent = data.category;
      if (viewerTitle) viewerTitle.textContent = data.title;
      if (viewerMeta) viewerMeta.textContent = data.meta;

      const hasMultiple = total > 1;
      if (viewerPrev) viewerPrev.hidden = !hasMultiple;
      if (viewerNext) viewerNext.hidden = !hasMultiple;

      const token = ++loadToken;
      viewerImg.classList.add('is-loading');

      const finishLoad = () => {
        if (token !== loadToken) return;
        viewerImg.src = data.src;
        viewerImg.alt = data.alt;
        window.requestAnimationFrame(() => {
          if (token === loadToken) {
            viewerImg.classList.remove('is-loading');
          }
        });
      };

      const loader = new Image();
      loader.onload = finishLoad;
      loader.onerror = finishLoad;
      loader.src = data.src;

      if (loader.complete && loader.naturalWidth > 0) {
        finishLoad();
      }

      // Preload adjacent frames
      preloadFrameAt(currentViewerIndex - 1);
      preloadFrameAt(currentViewerIndex + 1);
    };

    const openViewer = (frame) => {
      if (!viewer || visibleFrames.length === 0) return;
      const idx = visibleFrames.indexOf(frame);
      if (idx === -1) return;

      if (isMenuOpen) {
        setMenuOpen(false);
      }

      lastFocusedFrame = frame;
      isViewerOpen = true;
      viewer.classList.add('is-open');
      viewer.setAttribute('aria-hidden', 'false');
      syncBodyLock();

      renderViewerFrame(idx);

      if (viewerClose) {
        viewerClose.focus({ preventScroll: true });
      }
    };

    const closeViewer = () => {
      if (!viewer || !isViewerOpen) return;
      isViewerOpen = false;
      loadToken += 1;
      viewer.classList.remove('is-open');
      viewer.setAttribute('aria-hidden', 'true');
      syncBodyLock();

      if (
        lastFocusedFrame &&
        document.body.contains(lastFocusedFrame) &&
        !lastFocusedFrame.classList.contains('is-hidden')
      ) {
        lastFocusedFrame.focus({ preventScroll: true });
      }
      lastFocusedFrame = null;
    };

    const stepViewer = (delta) => {
      if (!isViewerOpen || visibleFrames.length <= 1) return;
      renderViewerFrame(currentViewerIndex + delta);
    };

    // Frame open triggers (click + Enter / Space)
    allFrames.forEach((frame) => {
      frame.addEventListener('click', () => {
        openViewer(frame);
      });

      frame.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openViewer(frame);
        }
      });
    });

    if (viewerPrev) {
      viewerPrev.addEventListener('click', () => stepViewer(-1));
    }
    if (viewerNext) {
      viewerNext.addEventListener('click', () => stepViewer(1));
    }
    if (viewerClose) {
      viewerClose.addEventListener('click', closeViewer);
    }
    if (viewerBackdrop) {
      viewerBackdrop.addEventListener('click', closeViewer);
    }
    if (viewerStage) {
      viewerStage.addEventListener('click', (e) => {
        if (e.target === viewerStage) {
          closeViewer();
        }
      });
    }
    if (viewer) {
      viewer.addEventListener('click', (e) => {
        if (e.target === viewer) {
          closeViewer();
        }
      });

      // Touch swipe navigation (> 48px horizontal)
      let touchStartX = 0;
      let touchStartY = 0;
      let touchTracking = false;

      viewer.addEventListener(
        'touchstart',
        (e) => {
          if (!isViewerOpen || e.touches.length !== 1) return;
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
          touchTracking = true;
        },
        { passive: true }
      );

      viewer.addEventListener(
        'touchend',
        (e) => {
          if (!touchTracking || !isViewerOpen || e.changedTouches.length === 0) {
            touchTracking = false;
            return;
          }
          touchTracking = false;
          const dx = e.changedTouches[0].clientX - touchStartX;
          const dy = e.changedTouches[0].clientY - touchStartY;

          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
            stepViewer(dx < 0 ? 1 : -1);
          }
        },
        { passive: true }
      );
    }

    // Global keyboard handler for Lightbox and Mobile Menu
    document.addEventListener('keydown', (e) => {
      if (isViewerOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeViewer();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepViewer(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          stepViewer(1);
        }
        return;
      }

      if (isMenuOpen && e.key === 'Escape') {
        e.preventDefault();
        setMenuOpen(false);
        if (burgerBtn) {
          burgerBtn.focus({ preventScroll: true });
        }
      }
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
