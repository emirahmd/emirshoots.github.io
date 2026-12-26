'use strict';

(() => {
  /* =========================================================================
     Optical Front Lens Coordinates (% of #cameraPhoto / .camera-rig-inner)
     Synced with @v3-assets camera_lens_cutout.png + auto-refined if unlocked.
     ========================================================================= */
  const LENS_COORDS = {
    cx: 50.0,
    cy: 55.91,
    r: 17.21,
    locked: true,
  };

  const THEME_STORAGE_KEY = 'emirshoots-theme';
  const SOUND_STORAGE_KEY = 'emirshoots-sound';

  // Behold.so veya uyumlu JSON feed URL'si eklendiğinde @emirshoots son gönderileri otomatik çekilir.
  // Boş bırakılırsa kırık görsel göstermeden portfolyo karelerinden önizleme sunulur.
  const INSTAGRAM_FEED_URL = '';

  // Kesintisiz dönebilen gerçek bir stadyum ambiyans MP3 dosyası eklendiğinde
  // 'assets/audio/stadium-ambience.mp3' olarak ayarlayın. Boşken ses anahtarı gizli kalır.
  const STADIUM_AUDIO_URL = '';

  const SPORT_TOAST_MESSAGES = {
    basketbol:
      'Basketbol çekimleri yakında seçkide — maç ve organizasyon çekimi için iletişime geçebilirsin.',
    voleybol:
      'Voleybol çekimleri yakında seçkide — maç ve organizasyon çekimi için iletişime geçebilirsin.',
    soccer:
      'Futbol çekimleri yakında seçkide — maç ve turnuva çekimi için iletişime geçebilirsin.',
  };

  const prefersReducedMotion = () =>
    Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );

  const hasFinePointer = () =>
    Boolean(
      window.matchMedia &&
        window.matchMedia('(hover: hover) and (pointer: fine)').matches
    );

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const pad2 = (n) => String(n).padStart(2, '0');

  const init = () => {
    const docEl = document.documentElement;
    const body = document.body;

    const scrollRail = document.getElementById('scrollRail');
    const topbar = document.getElementById('topbar');
    const themeToggle = document.getElementById('themeToggle');
    const burgerBtn = document.getElementById('burgerBtn');
    const mobileMenu = document.getElementById('mobileMenu');

    const heroSection =
      document.querySelector('.stadium-hero') ||
      document.querySelector('.arena-hero') ||
      document.getElementById('top');
    const heroArena = document.getElementById('heroArena');
    const stadiumParallax = document.getElementById('stadiumParallax');
    const stadiumCanvas = document.getElementById('stadiumCanvas');
    const cameraTrigger = document.getElementById('cameraTrigger');
    const cameraParallax = document.getElementById('cameraParallax');
    const cameraPhoto = document.getElementById('cameraPhoto');
    const lensCanvas = document.getElementById('lensCanvas');

    const fpvOverlay = document.getElementById('fpvOverlay');
    const lensZoomOverlay = document.getElementById('lensZoomOverlay');
    const sceneToast = document.getElementById('sceneToast');

    const filterTabs = document.getElementById('filterTabs');
    const tabPill = document.getElementById('tabPill');
    const contactSheet = document.getElementById('contactSheet');
    const galeriSection = document.getElementById('galeri');
    const iletisimSection = document.getElementById('iletisim');

    // Darkroom Lightbox (#viewer)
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

    const scrollToSection = (sectionEl, instant = false) => {
      if (!sectionEl) return;
      const topbarHeight = topbar ? topbar.getBoundingClientRect().height : 78;
      const targetTop =
        sectionEl.getBoundingClientRect().top + window.scrollY - topbarHeight + 2;
      window.scrollTo({
        top: Math.max(0, targetTop),
        behavior: instant || prefersReducedMotion() ? 'auto' : 'smooth',
      });
    };

    /* =========================================================================
       1. Light / Dark Mode Switch (#themeToggle)
       ========================================================================= */
    const themeButtons = Array.from(
      new Set(
        [
          themeToggle,
          ...document.querySelectorAll('[data-theme-toggle]'),
        ].filter(Boolean)
      )
    );
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');

    const readStoredTheme = () => {
      try {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (stored === 'light' || stored === 'dark') return stored;
      } catch (_) {
        // Ignore storage errors in private browsing
      }
      const attr = docEl.getAttribute('data-theme');
      if (attr === 'light' || attr === 'dark') return attr;
      return 'light';
    };

    let currentTheme = readStoredTheme();
    let targetDarkMix = currentTheme === 'dark' ? 1 : 0;
    let currentDarkMix = targetDarkMix;

    let requestHeroFrame = () => {};

    const applyTheme = (nextTheme, persist = true) => {
      const theme = nextTheme === 'dark' ? 'dark' : 'light';
      currentTheme = theme;
      targetDarkMix = theme === 'dark' ? 1 : 0;

      docEl.setAttribute('data-theme', theme);

      if (metaThemeColor) {
        metaThemeColor.setAttribute(
          'content',
          theme === 'dark' ? '#07080c' : '#f5f5f7'
        );
      }

      if (persist) {
        try {
          window.localStorage.setItem(THEME_STORAGE_KEY, theme);
        } catch (_) {
          // Ignore storage errors
        }
      }

      const isDark = theme === 'dark';
      const label = isDark ? 'Açık temaya geç' : 'Koyu temaya geç';
      themeButtons.forEach((btn) => {
        btn.setAttribute('aria-pressed', String(isDark));
        btn.setAttribute('aria-label', label);
        btn.setAttribute('title', isDark ? 'Açık Tema' : 'Koyu Tema');
      });

      if (prefersReducedMotion()) {
        currentDarkMix = targetDarkMix;
      }
      requestHeroFrame();
    };

    applyTheme(currentTheme, false);

    themeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        applyTheme(currentTheme === 'dark' ? 'light' : 'dark', true);
      });
    });

    /* =========================================================================
       2. Scroll Rail, Smart Topbar, Active Nav & Scroll-Linked Hero Motion
       ========================================================================= */
    let scrollRafId = null;

    const updateScrollUI = () => {
      scrollRafId = null;
      const scrollY = window.scrollY || window.pageYOffset || 0;

      if (scrollRail) {
        const maxScroll = docEl.scrollHeight - window.innerHeight;
        const progress = maxScroll > 0 ? clamp(scrollY / maxScroll, 0, 1) : 0;
        scrollRail.style.transform = `scaleX(${progress.toFixed(4)})`;
      }

      if (topbar) {
        topbar.classList.toggle('is-scrolled', scrollY > 24);
      }

      // Scroll-linked Apple keynote depth on .stadium-viewport (#heroArena)
      if (heroArena && !prefersReducedMotion()) {
        const refHeight = Math.max(
          heroSection ? heroSection.offsetHeight : 680,
          480
        );
        // Keep full-bleed pixel stadium flat and edge-to-edge (no legacy shrink)
        heroArena.style.transform = '';
      } else if (heroArena) {
        heroArena.style.transform = '';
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

    // Active .nav-item highlighting via IntersectionObserver
    const sectionIds = ['sporlar', 'galeri', 'hakkimda', 'iletisim'];
    const observedSections = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    const navLinks = Array.from(
      document.querySelectorAll(
        '.topbar a.nav-item[href^="#"], .main-nav a[href^="#"]'
      )
    );

    const setActiveNav = (activeId) => {
      navLinks.forEach((link) => {
        const isMatch = activeId && link.getAttribute('href') === `#${activeId}`;
        link.classList.toggle('is-active', Boolean(isMatch));
      });
    };

    if (
      'IntersectionObserver' in window &&
      observedSections.length > 0 &&
      navLinks.length > 0
    ) {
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

          const active = sectionIds.find((id) => visibleMap.has(id)) || null;
          setActiveNav(active);
        },
        {
          rootMargin: '-22% 0px -58% 0px',
          threshold: 0,
        }
      );

      observedSections.forEach((section) => navObserver.observe(section));
    }

    /* =========================================================================
       3. Mobile Drawer Menu (#burgerBtn / #mobileMenu)
       ========================================================================= */
    const setMenuOpen = (open) => {
      if (!burgerBtn || !mobileMenu) return;
      isMenuOpen = Boolean(open);
      mobileMenu.classList.toggle('is-open', isMenuOpen);
      mobileMenu.setAttribute('aria-hidden', String(!isMenuOpen));
      burgerBtn.classList.toggle('is-open', isMenuOpen);
      burgerBtn.setAttribute('aria-expanded', String(isMenuOpen));
      burgerBtn.setAttribute(
        'aria-label',
        isMenuOpen ? 'Menüyü kapat' : 'Menüyü aç'
      );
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
          if (isMenuOpen && window.innerWidth > 900) {
            setMenuOpen(false);
          }
        },
        { passive: true }
      );
    }

    /* =========================================================================
       4. Scroll Reveals & Hero Entrance ([data-reveal])
       ========================================================================= */
    const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
    const heroRevealEls = Array.from(
      document.querySelectorAll(
        '.stadium-hero [data-reveal], .arena-hero [data-reveal], .cover [data-reveal]'
      )
    );

    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-revealed'));
    } else {
      window.requestAnimationFrame(() => {
        heroRevealEls.forEach((el) => el.classList.add('is-revealed'));
      });

      const heroRevealSet = new Set(heroRevealEls);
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
        if (!heroRevealSet.has(el)) {
          revealObserver.observe(el);
        }
      });
    }

    /* =========================================================================
       5. Photorealistic Stadium Canvas, Optical Lens Canvas & 3D Hero Parallax
       ========================================================================= */
    const syncLensCssVars = (coords) => {
      const target = cameraParallax || cameraTrigger;
      if (!target) return;
      target.style.setProperty('--lens-cx', `${coords.cx}%`);
      target.style.setProperty('--lens-cy', `${coords.cy}%`);
      target.style.setProperty('--lens-r', `${coords.r}%`);
    };

    // Sync authoritative LENS_COORDS onto #cameraParallax (.camera-rig-inner)
    const bootstrapLensCoords = () => {
      syncLensCssVars(LENS_COORDS);
    };

    // Optional runtime optical-glass centroid detector for camera_lens_cutout.png
    const autoDetectLensFromPhoto = (img) => {
      if (LENS_COORDS.locked || !img || !img.naturalWidth || !img.naturalHeight) {
        return;
      }
      try {
        const sampleW = 180;
        const sampleH = Math.max(
          90,
          Math.round((img.naturalHeight / img.naturalWidth) * sampleW)
        );
        const probe = document.createElement('canvas');
        probe.width = sampleW;
        probe.height = sampleH;
        const pctx = probe.getContext('2d', { willReadFrequently: true });
        if (!pctx) return;

        pctx.drawImage(img, 0, 0, sampleW, sampleH);
        const { data } = pctx.getImageData(0, 0, sampleW, sampleH);

        // Search inside central lens region for circular dark/chromatic glass interior
        // surrounded by the bright pearl-white telephoto barrel.
        let whiteSumX = 0;
        let whiteSumY = 0;
        let whiteCount = 0;

        for (let y = Math.floor(sampleH * 0.14); y < Math.ceil(sampleH * 0.9); y++) {
          for (
            let x = Math.floor(sampleW * 0.14);
            x < Math.ceil(sampleW * 0.86);
            x++
          ) {
            const idx = (y * sampleW + x) * 4;
            const a = data[idx + 3];
            if (a < 200) continue;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const luma = 0.299 * r + 0.587 * g + 0.114 * b;
            const sat = Math.max(r, g, b) - Math.min(r, g, b);
            // Pearl-white telephoto barrel ring around the front element
            if (luma > 175 && sat < 45) {
              whiteSumX += x;
              whiteSumY += y;
              whiteCount += 1;
            }
          }
        }

        if (whiteCount > 120) {
          const cxNorm = whiteSumX / whiteCount / sampleW;
          const cyNorm = whiteSumY / whiteCount / sampleH;

          if (cxNorm > 0.34 && cxNorm < 0.66 && cyNorm > 0.34 && cyNorm < 0.72) {
            // Estimate inner dark glass radius radially from detected barrel center
            const cxPx = cxNorm * sampleW;
            const cyPx = cyNorm * sampleH;
            const dirs = 16;
            const radii = [];

            for (let d = 0; d < dirs; d++) {
              const ang = (d / dirs) * Math.PI * 2;
              const cos = Math.cos(ang);
              const sin = Math.sin(ang);
              let lastDarkR = 0;

              for (let step = 3; step < sampleW * 0.44; step++) {
                const px = Math.round(cxPx + cos * step);
                const py = Math.round(cyPx + sin * step);
                if (px < 0 || px >= sampleW || py < 0 || py >= sampleH) break;
                const idx = (py * sampleW + px) * 4;
                const r = data[idx];
                const g = data[idx + 1];
                const b = data[idx + 2];
                const luma = 0.299 * r + 0.587 * g + 0.114 * b;
                if (luma < 128) {
                  lastDarkR = step;
                } else if (luma > 172 && step > 8) {
                  // Hit the white telephoto barrel rim
                  break;
                }
              }

              if (lastDarkR > 8) {
                radii.push(lastDarkR);
              }
            }

            if (radii.length >= 10) {
              radii.sort((a, b) => a - b);
              const medianR = radii[Math.floor(radii.length / 2)];
              const rPct = clamp((medianR / sampleW) * 100, 16, 38);

              LENS_COORDS.cx = Number((cxNorm * 100).toFixed(2));
              LENS_COORDS.cy = Number((cyNorm * 100).toFixed(2));
              LENS_COORDS.r = Number(rPct.toFixed(2));
              syncLensCssVars(LENS_COORDS);
            }
          }
        }
      } catch (_) {
        // Safe fallback if canvas read is restricted
      }
    };

    bootstrapLensCoords();

    // Offscreen pre-rendered soft radial smoke puff sprite (zero GC churn at 60fps)
    const createSmokeSprite = () => {
      const sprite = document.createElement('canvas');
      sprite.width = 96;
      sprite.height = 96;
      const sctx = sprite.getContext('2d');
      if (sctx) {
        const g = sctx.createRadialGradient(48, 48, 2, 48, 48, 48);
        g.addColorStop(0, 'rgba(238, 242, 250, 0.55)');
        g.addColorStop(0.38, 'rgba(224, 230, 242, 0.28)');
        g.addColorStop(0.72, 'rgba(210, 218, 232, 0.08)');
        g.addColorStop(1, 'rgba(210, 218, 232, 0)');
        sctx.fillStyle = g;
        sctx.fillRect(0, 0, 96, 96);
      }
      return sprite;
    };

    const smokeSprite = stadiumCanvas ? createSmokeSprite() : null;

    // Stadium & Lens state
    const stadiumCtx = stadiumCanvas ? stadiumCanvas.getContext('2d') : null;
    const lensCtx = lensCanvas ? lensCanvas.getContext('2d') : null;

    let stadiumW = 0;
    let stadiumH = 0;
    let stadiumDpr = 1;

    let lensW = 0;
    let lensH = 0;
    let lensDpr = 1;

    const resizeHeroCanvases = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (stadiumCanvas && stadiumCtx) {
        const rect = stadiumCanvas.getBoundingClientRect();
        const w = Math.max(1, Math.round(rect.width));
        const h = Math.max(1, Math.round(rect.height));
        if (w !== stadiumW || h !== stadiumH || dpr !== stadiumDpr) {
          stadiumW = w;
          stadiumH = h;
          stadiumDpr = dpr;
          stadiumCanvas.width = Math.round(w * dpr);
          stadiumCanvas.height = Math.round(h * dpr);
          stadiumCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }

      if (lensCanvas && lensCtx) {
        const rect = lensCanvas.getBoundingClientRect();
        const w = Math.max(1, Math.round(rect.width));
        const h = Math.max(1, Math.round(rect.height));
        if (w !== lensW || h !== lensH || dpr !== lensDpr) {
          lensW = w;
          lensH = h;
          lensDpr = dpr;
          lensCanvas.width = Math.round(w * dpr);
          lensCanvas.height = Math.round(h * dpr);
          lensCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }
    };

    if (cameraPhoto) {
      if (cameraPhoto.complete && cameraPhoto.naturalWidth > 0) {
        autoDetectLensFromPhoto(cameraPhoto);
        resizeHeroCanvases();
      } else {
        cameraPhoto.addEventListener(
          'load',
          () => {
            autoDetectLensFromPhoto(cameraPhoto);
            resizeHeroCanvases();
            requestHeroFrame();
          },
          { once: true }
        );
      }
    }

    // Smoke particles rising gently in left track zone (x: 5%..36%, y: 46%..76%)
    const SMOKE_COUNT = 16;
    const smokeParticles = Array.from({ length: SMOKE_COUNT }, (_, i) => ({
      xNorm: 0.06 + ((i * 0.618) % 1) * 0.28,
      yNorm: 0.48 + ((i * 0.382) % 1) * 0.26,
      vxNorm: 0.006 + (i % 5) * 0.0022,
      vyNorm: -(0.005 + (i % 4) * 0.002),
      sizeNorm: 0.09 + (i % 4) * 0.032,
      age: (i / SMOKE_COUNT) * 9.0,
      life: 7.5 + (i % 5) * 1.1,
    }));

    const resetSmokeParticle = (p) => {
      p.xNorm = 0.05 + Math.random() * 0.26;
      p.yNorm = 0.52 + Math.random() * 0.22;
      p.vxNorm = 0.006 + Math.random() * 0.009;
      p.vyNorm = -(0.005 + Math.random() * 0.008);
      p.sizeNorm = 0.085 + Math.random() * 0.095;
      p.age = 0;
      p.life = 7.2 + Math.random() * 4.2;
    };

    // Crowd camera-flash micro-strobes across upper seating bowl (y: 18%..42%)
    const flashes = [];
    let nextFlashAt = 0;

    const spawnCrowdFlash = (now) => {
      const xNorm = 0.04 + Math.random() * 0.92;
      // Follow subtle stadium seating bowl curvature
      const edgeLift = Math.pow((xNorm - 0.5) * 2, 2) * 0.035;
      const yNorm = clamp(0.18 + Math.random() * 0.23 - edgeLift, 0.18, 0.42);
      flashes.push({
        xNorm,
        yNorm,
        born: now,
        duration: 150 + Math.random() * 140,
        scale: 0.75 + Math.random() * 0.75,
        warm: Math.random() < 0.28,
      });
    };

    // Pointer parallax & optical iris state
    let targetPX = 0;
    let targetPY = 0;
    let curPX = 0;
    let curPY = 0;

    let isCameraHovered = false;
    let isIrisClicking = false;
    let irisOpen = 0.38;

    let isHeroVisible = true;
    let heroRafId = null;
    let lastFrameTime = performance.now();

    const drawVolumetricBeam = (
      ctx,
      ox,
      oy,
      tx,
      ty,
      spread,
      rgb,
      alpha
    ) => {
      if (alpha <= 0.002) return;
      const dx = tx - ox;
      const dy = ty - oy;
      const len = Math.hypot(dx, dy);
      if (len < 1) return;
      const angle = Math.atan2(dy, dx);

      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(angle);
      ctx.scale(len, spread);

      const grad = ctx.createRadialGradient(0.32, 0, 0.01, 0.46, 0, 0.62);
      grad.addColorStop(0, `rgba(${rgb}, ${(alpha * 1.15).toFixed(4)})`);
      grad.addColorStop(0.42, `rgba(${rgb}, ${(alpha * 0.52).toFixed(4)})`);
      grad.addColorStop(0.78, `rgba(${rgb}, ${(alpha * 0.14).toFixed(4)})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0.46, 0, 0.64, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const renderStadiumCanvas = (now, dt) => {
      if (!stadiumCtx || stadiumW <= 1 || stadiumH <= 1) return;

      const w = stadiumW;
      const h = stadiumH;
      stadiumCtx.clearRect(0, 0, w, h);

      if (prefersReducedMotion()) return;

      const dark = currentDarkMix;
      const breathA = 0.92 + 0.08 * Math.sin(now * 0.00085);
      const breathB = 0.92 + 0.08 * Math.sin(now * 0.00072 + 1.9);

      stadiumCtx.save();
      stadiumCtx.globalCompositeOperation = 'screen';

      // 1. Volumetric Stadium Floodlight Rays (Top-Left & Top-Right Roof Towers)
      const beamRgb =
        dark > 0.5 ? '214, 232, 255' : '255, 248, 232';
      const baseBeamAlpha = lerp(0.068, 0.145, dark);

      // Left roof tower bank
      const lOx = w * 0.09;
      const lOy = -h * 0.04;
      drawVolumetricBeam(
        stadiumCtx,
        lOx,
        lOy,
        w * 0.44,
        h * 0.88,
        h * 0.24,
        beamRgb,
        baseBeamAlpha * breathA
      );
      drawVolumetricBeam(
        stadiumCtx,
        w * 0.16,
        -h * 0.05,
        w * 0.58,
        h * 0.76,
        h * 0.19,
        beamRgb,
        baseBeamAlpha * 0.78 * breathB
      );

      // Right roof tower bank
      const rOx = w * 0.91;
      const rOy = -h * 0.04;
      drawVolumetricBeam(
        stadiumCtx,
        rOx,
        rOy,
        w * 0.56,
        h * 0.88,
        h * 0.24,
        beamRgb,
        baseBeamAlpha * breathB
      );
      drawVolumetricBeam(
        stadiumCtx,
        w * 0.84,
        -h * 0.05,
        w * 0.42,
        h * 0.76,
        h * 0.19,
        beamRgb,
        baseBeamAlpha * 0.78 * breathA
      );

      // Subtle roof floodlight source glow pods
      const glowAlpha = lerp(0.05, 0.16, dark);
      [
        [w * 0.11, h * 0.03],
        [w * 0.89, h * 0.03],
      ].forEach(([gx, gy]) => {
        const rg = stadiumCtx.createRadialGradient(gx, gy, 1, gx, gy, w * 0.14);
        rg.addColorStop(0, `rgba(${beamRgb}, ${glowAlpha.toFixed(4)})`);
        rg.addColorStop(0.45, `rgba(${beamRgb}, ${(glowAlpha * 0.35).toFixed(4)})`);
        rg.addColorStop(1, `rgba(${beamRgb}, 0)`);
        stadiumCtx.fillStyle = rg;
        stadiumCtx.beginPath();
        stadiumCtx.arc(gx, gy, w * 0.14, 0, Math.PI * 2);
        stadiumCtx.fill();
      });

      // 2. Soft Drifting Atmospheric Mist / Tire-Smoke in Left Track Zone
      if (smokeSprite) {
        const smokeAlphaBase = lerp(0.11, 0.17, dark);
        for (let i = 0; i < smokeParticles.length; i++) {
          const p = smokeParticles[i];
          p.age += dt;
          if (p.age >= p.life) {
            resetSmokeParticle(p);
          }
          p.xNorm += p.vxNorm * dt;
          p.yNorm += p.vyNorm * dt;

          const progress = clamp(p.age / p.life, 0, 1);
          const env = Math.sin(progress * Math.PI);
          const size = Math.max(w, 640) * p.sizeNorm * (0.88 + progress * 0.28);
          const px = p.xNorm * w;
          const py = p.yNorm * h;

          stadiumCtx.globalAlpha = env * smokeAlphaBase;
          stadiumCtx.drawImage(
            smokeSprite,
            px - size * 0.5,
            py - size * 0.5,
            size,
            size
          );
        }
        stadiumCtx.globalAlpha = 1;
      }

      // 3. Realistic Stadium Crowd Camera-Flash Micro-Strobes (y: 18%..42%)
      if (now >= nextFlashAt) {
        spawnCrowdFlash(now);
        if (Math.random() < lerp(0.18, 0.42, dark)) {
          spawnCrowdFlash(now + 24);
        }
        const meanGap = lerp(340, 175, dark);
        nextFlashAt = now + 70 + Math.random() * meanGap;
      }

      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        const elapsed = now - f.born;
        if (elapsed < 0) continue;
        if (elapsed >= f.duration) {
          flashes.splice(i, 1);
          continue;
        }

        const t = elapsed / f.duration;
        // Fast xenon flash rise + crisp exponential decay
        const intensity =
          t < 0.16
            ? t / 0.16
            : Math.pow(1 - (t - 0.16) / 0.84, 2.5);
        const alpha = intensity * lerp(0.52, 0.92, dark);
        if (alpha <= 0.01) continue;

        const fx = f.xNorm * w;
        const fy = f.yNorm * h;
        const r = (7 + 6 * f.scale) * (0.85 + 0.25 * intensity);
        const tint = f.warm ? '255, 246, 224' : '226, 240, 255';

        const fg = stadiumCtx.createRadialGradient(fx, fy, 0, fx, fy, r);
        fg.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(4)})`);
        fg.addColorStop(0.32, `rgba(${tint}, ${(alpha * 0.55).toFixed(4)})`);
        fg.addColorStop(1, `rgba(${tint}, 0)`);

        stadiumCtx.fillStyle = fg;
        stadiumCtx.beginPath();
        stadiumCtx.arc(fx, fy, r, 0, Math.PI * 2);
        stadiumCtx.fill();

        // Crisp 4-point optical diffraction star spike
        const spikeX = r * 1.15;
        const spikeY = r * 0.68;
        stadiumCtx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.72).toFixed(4)})`;
        stadiumCtx.lineWidth = 1;
        stadiumCtx.beginPath();
        stadiumCtx.moveTo(fx - spikeX, fy);
        stadiumCtx.lineTo(fx + spikeX, fy);
        stadiumCtx.moveTo(fx, fy - spikeY);
        stadiumCtx.lineTo(fx, fy + spikeY);
        stadiumCtx.stroke();
      }

      stadiumCtx.restore();
    };

    // Photorealistic Multi-Coated Optical Glass & 9-Blade Physical Aperture Iris
    const renderLensCanvas = (now) => {
      if (!lensCtx || lensW <= 2 || lensH <= 2) return;

      const w = lensW;
      const h = lensH;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const R = Math.min(w, h) * 0.49;

      lensCtx.clearRect(0, 0, w, h);
      if (R <= 4) return;

      const idleBreath = prefersReducedMotion()
        ? 0
        : 0.014 * Math.sin(now * 0.0017);
      const targetIris = isIrisClicking
        ? 0.95
        : isCameraHovered
          ? 0.68
          : 0.37 + idleBreath;

      irisOpen = prefersReducedMotion()
        ? targetIris
        : lerp(irisOpen, targetIris, isIrisClicking ? 0.26 : 0.14);

      lensCtx.save();
      lensCtx.beginPath();
      lensCtx.arc(cx, cy, R, 0, Math.PI * 2);
      lensCtx.clip();

      // 1. Optical Barrel Depth & Interior Chamber
      const depthGrad = lensCtx.createRadialGradient(
        cx,
        cy,
        R * 0.12,
        cx,
        cy,
        R
      );
      depthGrad.addColorStop(0, 'rgba(5, 7, 13, 0.34)');
      depthGrad.addColorStop(0.68, 'rgba(6, 9, 16, 0.52)');
      depthGrad.addColorStop(1, 'rgba(3, 4, 8, 0.76)');
      lensCtx.fillStyle = depthGrad;
      lensCtx.fillRect(0, 0, w, h);

      // 2. Crisp 9-Blade Dark Physical Aperture Iris
      const irisOuterR = R * 0.78;
      const pupilR = clamp(irisOuterR * irisOpen, irisOuterR * 0.18, irisOuterR * 0.96);
      const blades = 9;
      const rotOffset = irisOpen * 0.42;

      // Deep sensor throat behind iris blades
      const throatGrad = lensCtx.createRadialGradient(
        cx,
        cy,
        0,
        cx,
        cy,
        irisOuterR
      );
      throatGrad.addColorStop(0, 'rgba(4, 6, 12, 0.92)');
      throatGrad.addColorStop(0.7, 'rgba(3, 4, 8, 0.94)');
      throatGrad.addColorStop(1, 'rgba(8, 10, 16, 0.88)');
      lensCtx.fillStyle = throatGrad;
      lensCtx.beginPath();
      lensCtx.arc(cx, cy, irisOuterR, 0, Math.PI * 2);
      lensCtx.fill();

      // Draw 9 overlapping curved matte-anodized physical diaphragm blades
      for (let i = 0; i < blades; i++) {
        const baseAng = (i / blades) * Math.PI * 2 + rotOffset;
        lensCtx.save();
        lensCtx.translate(cx, cy);
        lensCtx.rotate(baseAng);

        lensCtx.beginPath();
        lensCtx.moveTo(irisOuterR * 1.03, 0);
        lensCtx.arc(0, 0, irisOuterR * 1.03, 0, 1.18, false);
        lensCtx.quadraticCurveTo(
          pupilR * 0.72,
          pupilR * 0.88,
          pupilR,
          0.08 * irisOuterR
        );
        lensCtx.quadraticCurveTo(
          irisOuterR * 0.62,
          -0.06 * irisOuterR,
          irisOuterR * 1.03,
          0
        );
        lensCtx.closePath();

        const bladeGrad = lensCtx.createLinearGradient(
          pupilR,
          -irisOuterR * 0.2,
          irisOuterR,
          irisOuterR * 0.6
        );
        bladeGrad.addColorStop(0, 'rgba(22, 26, 36, 0.95)');
        bladeGrad.addColorStop(0.55, 'rgba(13, 15, 22, 0.96)');
        bladeGrad.addColorStop(1, 'rgba(7, 9, 14, 0.96)');
        lensCtx.fillStyle = bladeGrad;
        lensCtx.fill();

        lensCtx.strokeStyle = 'rgba(164, 184, 218, 0.22)';
        lensCtx.lineWidth = Math.max(0.8, R * 0.011);
        lensCtx.stroke();
        lensCtx.restore();
      }

      // Open inner aperture pupil crisp edge + deep optical sensor reflection
      const sensorGrad = lensCtx.createRadialGradient(
        cx - curPX * R * 0.08,
        cy - curPY * R * 0.08,
        0,
        cx,
        cy,
        pupilR
      );
      sensorGrad.addColorStop(0, 'rgba(38, 98, 210, 0.18)');
      sensorGrad.addColorStop(0.55, 'rgba(4, 6, 11, 0.92)');
      sensorGrad.addColorStop(1, 'rgba(2, 3, 6, 0.98)');
      lensCtx.fillStyle = sensorGrad;
      lensCtx.beginPath();
      lensCtx.arc(cx, cy, pupilR, 0, Math.PI * 2);
      lensCtx.fill();

      lensCtx.strokeStyle = 'rgba(190, 210, 245, 0.24)';
      lensCtx.lineWidth = Math.max(0.85, R * 0.012);
      lensCtx.stroke();

      // 3. Multi-Coated AR Optical Reflections (Shifting Opposite to Pointer)
      const ox = -curPX;
      const oy = -curPY;

      lensCtx.globalCompositeOperation = 'screen';

      // Primary Emerald-Cyan Fluorite AR Coating Wash (upper-left quadrant)
      const emX = cx - R * 0.32 + ox * R * 0.24;
      const emY = cy - R * 0.30 + oy * R * 0.24;
      const emeraldGrad = lensCtx.createRadialGradient(
        emX,
        emY,
        R * 0.02,
        emX,
        emY,
        R * 0.78
      );
      emeraldGrad.addColorStop(0, 'rgba(36, 238, 196, 0.34)');
      emeraldGrad.addColorStop(0.36, 'rgba(34, 198, 246, 0.20)');
      emeraldGrad.addColorStop(0.72, 'rgba(16, 112, 188, 0.06)');
      emeraldGrad.addColorStop(1, 'rgba(16, 112, 188, 0)');
      lensCtx.fillStyle = emeraldGrad;
      lensCtx.fillRect(0, 0, w, h);

      // Secondary Magenta-Violet Multi-Coating Counter-Reflection (lower-right)
      const mgX = cx + R * 0.34 - ox * R * 0.18;
      const mgY = cy + R * 0.32 - oy * R * 0.18;
      const magentaGrad = lensCtx.createRadialGradient(
        mgX,
        mgY,
        R * 0.03,
        mgX,
        mgY,
        R * 0.72
      );
      magentaGrad.addColorStop(0, 'rgba(220, 76, 242, 0.30)');
      magentaGrad.addColorStop(0.42, 'rgba(132, 68, 238, 0.17)');
      magentaGrad.addColorStop(0.78, 'rgba(88, 36, 168, 0.04)');
      magentaGrad.addColorStop(1, 'rgba(88, 36, 168, 0)');
      lensCtx.fillStyle = magentaGrad;
      lensCtx.fillRect(0, 0, w, h);

      // Curved Anamorphic Optical Specular Arcs (shifting with spherical parallax)
      const arcAngle = -Math.PI * 0.74 + ox * 0.22 - oy * 0.14;
      lensCtx.save();
      lensCtx.translate(cx + ox * R * 0.12, cy + oy * R * 0.12);

      // Soft cyan-white outer studio softbox arc
      lensCtx.strokeStyle = 'rgba(215, 250, 255, 0.38)';
      lensCtx.lineWidth = Math.max(2.2, R * 0.058);
      lensCtx.lineCap = 'round';
      lensCtx.beginPath();
      lensCtx.arc(0, 0, R * 0.71, arcAngle - 0.44, arcAngle + 0.44);
      lensCtx.stroke();

      // Razor-sharp inner white specular filament
      lensCtx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
      lensCtx.lineWidth = Math.max(1.1, R * 0.022);
      lensCtx.beginPath();
      lensCtx.arc(0, 0, R * 0.71, arcAngle - 0.28, arcAngle + 0.26);
      lensCtx.stroke();

      // Opposite magenta-violet curved anamorphic rim glint
      const counterArc = arcAngle + Math.PI;
      lensCtx.strokeStyle = 'rgba(232, 132, 255, 0.28)';
      lensCtx.lineWidth = Math.max(1.6, R * 0.036);
      lensCtx.beginPath();
      lensCtx.arc(0, 0, R * 0.76, counterArc - 0.32, counterArc + 0.32);
      lensCtx.stroke();
      lensCtx.restore();

      // Internal Optical Doublet Ghost Orbs along optical axis
      const orb1X = cx + ox * R * 0.36;
      const orb1Y = cy + oy * R * 0.36;
      const orb1R = Math.max(2.5, R * 0.07);
      const orb1G = lensCtx.createRadialGradient(
        orb1X,
        orb1Y,
        0,
        orb1X,
        orb1Y,
        orb1R
      );
      orb1G.addColorStop(0, 'rgba(110, 255, 224, 0.44)');
      orb1G.addColorStop(0.55, 'rgba(56, 189, 248, 0.16)');
      orb1G.addColorStop(1, 'rgba(56, 189, 248, 0)');
      lensCtx.fillStyle = orb1G;
      lensCtx.beginPath();
      lensCtx.arc(orb1X, orb1Y, orb1R, 0, Math.PI * 2);
      lensCtx.fill();

      const orb2X = cx - ox * R * 0.46;
      const orb2Y = cy - oy * R * 0.46;
      const orb2R = Math.max(3, R * 0.105);
      const orb2G = lensCtx.createRadialGradient(
        orb2X,
        orb2Y,
        0,
        orb2X,
        orb2Y,
        orb2R
      );
      orb2G.addColorStop(0, 'rgba(236, 128, 252, 0.28)');
      orb2G.addColorStop(0.6, 'rgba(147, 51, 234, 0.10)');
      orb2G.addColorStop(1, 'rgba(147, 51, 234, 0)');
      lensCtx.fillStyle = orb2G;
      lensCtx.beginPath();
      lensCtx.arc(orb2X, orb2Y, orb2R, 0, Math.PI * 2);
      lensCtx.fill();

      // Subtle stepped optical retaining ring highlight
      lensCtx.globalCompositeOperation = 'source-over';
      lensCtx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      lensCtx.lineWidth = 1;
      lensCtx.beginPath();
      lensCtx.arc(cx, cy, R - 0.75, 0, Math.PI * 2);
      lensCtx.stroke();

      lensCtx.restore();
    };

    // 3D Depth Parallax transform update inside hero rAF loop
    let isLensZooming = false;

    const updateHeroParallax = () => {
      if (prefersReducedMotion()) {
        curPX = 0;
        curPY = 0;
        if (stadiumParallax) stadiumParallax.style.transform = '';
        if (cameraParallax) cameraParallax.style.transform = '';
        return;
      }

      curPX = lerp(curPX, targetPX, 0.085);
      curPY = lerp(curPY, targetPY, 0.085);

      if (stadiumParallax) {
        stadiumParallax.style.transition = 'none';
        const sx = (curPX * -10).toFixed(2);
        const sy = (curPY * -8).toFixed(2);
        const rx = (curPY * 1.2).toFixed(3);
        const ry = (curPX * -1.2).toFixed(3);
        stadiumParallax.style.transform = `translate3d(${sx}px, ${sy}px, 0) rotateX(${rx}deg) rotateY(${ry}deg)`;
      }

      if (cameraParallax) {
        if (isLensZooming) {
          cameraParallax.style.transform = 'translate3d(0px, 0px, 0px)';
        } else {
          const cxShift = (curPX * 18).toFixed(2);
          const cyShift = (curPY * 12).toFixed(2);
          cameraParallax.style.transform = `translate3d(${cxShift}px, ${cyShift}px, 0)`;
        }
      }
    };

    const tickHeroLoop = (now) => {
      heroRafId = null;
      const dt = clamp((now - lastFrameTime) / 1000, 0.001, 0.06);
      lastFrameTime = now;

      currentDarkMix = prefersReducedMotion()
        ? targetDarkMix
        : lerp(currentDarkMix, targetDarkMix, 0.09);

      updateHeroParallax();
      renderStadiumCanvas(now, dt);
      renderLensCanvas(now);

      if (isHeroVisible && !prefersReducedMotion()) {
        heroRafId = window.requestAnimationFrame(tickHeroLoop);
      }
    };

    requestHeroFrame = () => {
      if (heroRafId === null && isHeroVisible) {
        lastFrameTime = performance.now();
        heroRafId = window.requestAnimationFrame(tickHeroLoop);
      }
    };

    resizeHeroCanvases();
    requestHeroFrame();

    if ('ResizeObserver' in window && heroArena) {
      const heroResizeObserver = new ResizeObserver(() => {
        resizeHeroCanvases();
        if (prefersReducedMotion()) {
          renderLensCanvas(performance.now());
        } else {
          requestHeroFrame();
        }
      });
      heroResizeObserver.observe(heroArena);
      if (cameraTrigger) {
        heroResizeObserver.observe(cameraTrigger);
      }
    } else {
      window.addEventListener(
        'resize',
        () => {
          resizeHeroCanvases();
          requestHeroFrame();
        },
        { passive: true }
      );
    }

    // Pause #stadiumCanvas & #lensCanvas rAF loop when hero scrolls off-screen
    if ('IntersectionObserver' in window && (heroSection || heroArena)) {
      const heroVisObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            isHeroVisible = entry.isIntersecting;
            if (isHeroVisible) {
              resizeHeroCanvases();
              requestHeroFrame();
            } else if (heroRafId !== null) {
              window.cancelAnimationFrame(heroRafId);
              heroRafId = null;
            }
          });
        },
        { threshold: 0.01 }
      );
      heroVisObserver.observe(heroSection || heroArena);
    }

    // Pointer tracking inside #heroArena for 3D stadium/camera separation + AR lens glints
    if (heroArena) {
      heroArena.addEventListener(
        'pointermove',
        (e) => {
          if (prefersReducedMotion()) return;
          const rect = heroArena.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
          targetPX = clamp(nx, -1, 1);
          targetPY = clamp(ny, -1, 1);
          requestHeroFrame();
        },
        { passive: true }
      );

      heroArena.addEventListener(
        'pointerleave',
        () => {
          targetPX = 0;
          targetPY = 0;
          requestHeroFrame();
        },
        { passive: true }
      );
    }

    if (cameraTrigger) {
      const setHover = (state) => {
        isCameraHovered = state;
        if (prefersReducedMotion()) {
          renderLensCanvas(performance.now());
        } else {
          requestHeroFrame();
        }
      };
      cameraTrigger.addEventListener('pointerenter', () => setHover(true));
      cameraTrigger.addEventListener('pointerleave', () => setHover(false));
      cameraTrigger.addEventListener('focus', () => setHover(true));
      cameraTrigger.addEventListener('blur', () => setHover(false));
    }

    // Subtle 3D tilt (--rx, --ry) on .sport-card hover on fine pointers
    const sportCards = Array.from(document.querySelectorAll('.sport-card'));
    sportCards.forEach((card) => {
      card.addEventListener(
        'pointermove',
        (e) => {
          if (!hasFinePointer() || prefersReducedMotion()) return;
          const rect = card.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          const px = clamp((e.clientX - rect.left) / rect.width, 0, 1);
          const py = clamp((e.clientY - rect.top) / rect.height, 0, 1);
          const rx = ((0.5 - py) * 7.5).toFixed(2);
          const ry = ((px - 0.5) * 7.5).toFixed(2);
          card.style.setProperty('--rx', `${rx}deg`);
          card.style.setProperty('--ry', `${ry}deg`);
          card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
          card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
        },
        { passive: true }
      );

      card.addEventListener(
        'pointerleave',
        () => {
          card.style.setProperty('--rx', '0deg');
          card.style.setProperty('--ry', '0deg');
        },
        { passive: true }
      );
    });

    /* =========================================================================
       6. FPV Drone Flight Transition Engine & Portfolio Tab Filtering
       ========================================================================= */
    const allFrames = contactSheet
      ? Array.from(contactSheet.querySelectorAll('.frame'))
      : [];
    const tabButtons = filterTabs
      ? Array.from(filterTabs.querySelectorAll('.tab-btn[data-filter]'))
      : [];

    let activeFilter = 'all';
    let activeTabIndex = Math.max(
      0,
      tabButtons.findIndex((b) => b.dataset.filter === 'all')
    );
    let visibleFrames = allFrames.slice();
    let filterOutTimerId = null;
    let filterCleanTimerId = null;
    let filterSeq = 0;

    let fpvOverlayTimerId = null;

    const pulseFpvOverlay = (modeClass = 'is-diving', durationMs = 380) => {
      if (!fpvOverlay || prefersReducedMotion()) return;
      if (fpvOverlayTimerId !== null) {
        window.clearTimeout(fpvOverlayTimerId);
        fpvOverlayTimerId = null;
      }
      fpvOverlay.classList.remove('is-diving', 'is-lens-diving');
      // Force reflow so consecutive dives re-trigger keyframes cleanly
      void fpvOverlay.offsetWidth;
      fpvOverlay.classList.add(modeClass);

      fpvOverlayTimerId = window.setTimeout(() => {
        fpvOverlayTimerId = null;
        fpvOverlay.classList.remove('is-diving', 'is-lens-diving');
      }, durationMs);
    };

    // Sliding Apple #tabPill positioning (gracefully hidden if wrapped >1 row on tiny mobile)
    const syncTabPill = () => {
      if (!tabPill || !filterTabs || tabButtons.length === 0) return;
      const activeBtn =
        tabButtons.find((btn) => btn.dataset.filter === activeFilter) ||
        tabButtons[0];
      if (!activeBtn) return;

      let minTop = Infinity;
      let maxTop = -Infinity;
      for (let i = 0; i < tabButtons.length; i++) {
        const top = tabButtons[i].offsetTop;
        if (top < minTop) minTop = top;
        if (top > maxTop) maxTop = top;
      }

      const isWrapped = maxTop - minTop > 10;
      if (isWrapped) {
        tabPill.style.opacity = '0';
        tabPill.classList.add('is-hidden-wrap');
        return;
      }

      tabPill.classList.remove('is-hidden-wrap');
      tabPill.style.opacity = '1';
      tabPill.style.left = '0px';
      tabPill.style.top = `${activeBtn.offsetTop}px`;
      tabPill.style.height = `${activeBtn.offsetHeight}px`;
      tabPill.style.width = `${activeBtn.offsetWidth}px`;
      tabPill.style.transform = `translate3d(${activeBtn.offsetLeft}px, 0, 0)`;
    };

    const updateTabState = (filter) => {
      tabButtons.forEach((btn) => {
        const isSelected = btn.dataset.filter === filter;
        btn.classList.toggle('is-active', isSelected);
        btn.setAttribute('aria-selected', String(isSelected));
      });
      syncTabPill();
    };

    updateTabState(activeFilter);

    if ('ResizeObserver' in window && filterTabs) {
      const tabResizeObserver = new ResizeObserver(() => {
        syncTabPill();
      });
      tabResizeObserver.observe(filterTabs);
    } else {
      window.addEventListener('resize', syncTabPill, { passive: true });
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncTabPill).catch(() => {});
    }

    const FPV_SHEET_CLASSES = [
      'is-fpv-out-right',
      'is-fpv-out-left',
      'is-fpv-in-right',
      'is-fpv-in-left',
    ];

    const clearFpvSheetClasses = () => {
      if (!contactSheet) return;
      contactSheet.classList.remove(...FPV_SHEET_CLASSES);
    };

    const swapFrameVisibility = (filter) => {
      allFrames.forEach((frame) => {
        const show = filter === 'all' || frame.dataset.cat === filter;
        frame.classList.remove('is-filtering-out');
        frame.classList.toggle('is-hidden', !show);
      });
    };

    const applyFilter = (
      filter,
      { pulseOverlay = true, forceSwoop = false } = {}
    ) => {
      const targetFilter = filter || 'all';
      const nextIndex = Math.max(
        0,
        tabButtons.findIndex((btn) => btn.dataset.filter === targetFilter)
      );

      if (targetFilter === activeFilter && !forceSwoop) {
        updateTabState(activeFilter);
        return;
      }

      const prevIndex = activeTabIndex;
      const goingRight = nextIndex >= prevIndex;
      activeFilter = targetFilter;
      activeTabIndex = nextIndex;
      const currentSeq = ++filterSeq;

      updateTabState(activeFilter);

      visibleFrames = allFrames.filter(
        (frame) => activeFilter === 'all' || frame.dataset.cat === activeFilter
      );

      if (filterOutTimerId !== null) {
        window.clearTimeout(filterOutTimerId);
        filterOutTimerId = null;
      }
      if (filterCleanTimerId !== null) {
        window.clearTimeout(filterCleanTimerId);
        filterCleanTimerId = null;
      }

      if (prefersReducedMotion() || !contactSheet) {
        clearFpvSheetClasses();
        swapFrameVisibility(activeFilter);
        scheduleScrollUI();
        return;
      }

      const outClass = goingRight ? 'is-fpv-out-right' : 'is-fpv-out-left';
      const inClass = goingRight ? 'is-fpv-in-right' : 'is-fpv-in-left';

      if (pulseOverlay) {
        pulseFpvOverlay('is-diving', 220);
      }

      // If flying in directly to an already-selected category from hero/#sporlar,
      // play the crisp FPV swoop-in immediately without an unnecessary rush-out delay.
      if (forceSwoop && prevIndex === nextIndex) {
        clearFpvSheetClasses();
        swapFrameVisibility(activeFilter);
        void contactSheet.offsetWidth;
        contactSheet.classList.add(inClass);
        scheduleScrollUI();

        filterCleanTimerId = window.setTimeout(() => {
          filterCleanTimerId = null;
          if (currentSeq !== filterSeq) return;
          clearFpvSheetClasses();
        }, 580);
        return;
      }

      // Phase 1: FPV banking rush-out
      clearFpvSheetClasses();
      void contactSheet.offsetWidth;
      contactSheet.classList.add(outClass);

      // Phase 2: Swap category frames at peak bank & swoop into the new stadium zone
      filterOutTimerId = window.setTimeout(() => {
        filterOutTimerId = null;
        if (currentSeq !== filterSeq) return;

        swapFrameVisibility(activeFilter);
        clearFpvSheetClasses();
        void contactSheet.offsetWidth;
        contactSheet.classList.add(inClass);
        scheduleScrollUI();

        filterCleanTimerId = window.setTimeout(() => {
          filterCleanTimerId = null;
          if (currentSeq !== filterSeq) return;
          clearFpvSheetClasses();
        }, 580);
      }, 190);
    };

    tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        applyFilter(btn.dataset.filter || 'all', { pulseOverlay: true });
      });
    });

    /* =========================================================================
       7. Section & Lens FPV Fly-Throughs (#cameraTrigger, Beacons, Cards, Nav)
       ========================================================================= */
    const hasFramesForSport = (sport) =>
      Boolean(sport && allFrames.some((frame) => frame.dataset.cat === sport));

    let toastTimerId = null;

    const showSceneToast = (message) => {
      if (!sceneToast) return;
      sceneToast.textContent = message;
      sceneToast.classList.add('is-visible');

      if (toastTimerId !== null) {
        window.clearTimeout(toastTimerId);
      }
      toastTimerId = window.setTimeout(() => {
        sceneToast.classList.remove('is-visible');
        toastTimerId = null;
      }, 3800);
    };

    // Camera / White Optical Lens FPV Portal Fly-Through (#cameraTrigger)
    let lensScrollTimerId = null;
    let lensResetTimerId = null;

    const triggerLensZoom = () => {
      if (!cameraTrigger) return;
      if (isMenuOpen) {
        setMenuOpen(false);
      }

      if (prefersReducedMotion()) {
        applyFilter('all', { pulseOverlay: false });
        scrollToSection(galeriSection);
        return;
      }

      if (isLensZooming) return;
      isLensZooming = true;
      isIrisClicking = true;
      requestHeroFrame();

      cameraTrigger.classList.add('is-zooming');
      pulseFpvOverlay('is-lens-diving', 760);
      if (lensZoomOverlay) {
        lensZoomOverlay.classList.add('is-active');
      }

      if (lensScrollTimerId !== null) window.clearTimeout(lensScrollTimerId);
      if (lensResetTimerId !== null) window.clearTimeout(lensResetTimerId);

      lensScrollTimerId = window.setTimeout(() => {
        lensScrollTimerId = null;
        applyFilter('all', { pulseOverlay: false, forceSwoop: true });
        scrollToSection(galeriSection);
      }, 340);

      lensResetTimerId = window.setTimeout(() => {
        lensResetTimerId = null;
        if (lensZoomOverlay) {
          lensZoomOverlay.classList.remove('is-active');
        }
        cameraTrigger.classList.remove('is-zooming');
        isLensZooming = false;
        isIrisClicking = false;
        requestHeroFrame();
      }, 760);
    };

    if (cameraTrigger) {
      cameraTrigger.addEventListener('click', triggerLensZoom);
      if (cameraTrigger.tagName !== 'BUTTON') {
        cameraTrigger.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerLensZoom();
          }
        });
      }
    }

    // Unified FPV Sport Flight handler (for both [data-scene-sport] & [data-jump-filter])
    const flyToSport = (rawSport) => {
      const sport = (rawSport || '').trim().toLowerCase();
      if (!sport) return;
      if (isMenuOpen) {
        setMenuOpen(false);
      }

      if (hasFramesForSport(sport)) {
        pulseFpvOverlay('is-diving', 460);
        applyFilter(sport, { pulseOverlay: false, forceSwoop: true });
        scrollToSection(galeriSection);
      } else {
        pulseFpvOverlay('is-diving', 440);
        const msg =
          SPORT_TOAST_MESSAGES[sport] ||
          'Bu branş çekimleri yakında seçkide — çekim talebi için iletişime geçebilirsin.';
        showSceneToast(msg);
        scrollToSection(iletisimSection);
      }
    };

    // Stadium Beacons / Hotspots ([data-scene-sport])
    const sceneHotspots = Array.from(
      (heroArena || document).querySelectorAll('[data-scene-sport]')
    );

    sceneHotspots.forEach((hotspot) => {
      const activate = () => {
        flyToSport(hotspot.dataset.sceneSport);
      };

      hotspot.addEventListener('click', (e) => {
        e.stopPropagation();
        activate();
      });

      if (hotspot.tagName !== 'BUTTON') {
        hotspot.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            activate();
          }
        });
      }
    });

    // Discipline Cards ([data-jump-filter])
    const jumpButtons = Array.from(
      document.querySelectorAll('[data-jump-filter]')
    );

    jumpButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        flyToSport(btn.dataset.jumpFilter);
      });
    });

    // Header & Section FPV Speed-Vignette Links ([data-fpv-link])
    const fpvLinks = Array.from(document.querySelectorAll('[data-fpv-link]'));

    fpvLinks.forEach((link) => {
      link.addEventListener('click', (e) => {
        const href = link.getAttribute('href') || link.dataset.fpvLink || '';
        if (!href.startsWith('#') || href.length < 2) return;
        const targetSection = document.querySelector(href);
        if (!targetSection) return;

        e.preventDefault();
        if (isMenuOpen) {
          setMenuOpen(false);
        }
        pulseFpvOverlay('is-diving', 360);
        scrollToSection(targetSection);
      });
    });

    /* =========================================================================
       8. Darkroom Lightbox (#viewer — 01 / 30 Padded Counter Inside Viewer Only)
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

      // Horizontal touch swipe navigation (> 48px)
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
          if (
            !touchTracking ||
            !isViewerOpen ||
            e.changedTouches.length === 0
          ) {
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

    // =========================================================================
    // 10. 16-BIT STYLIZED 3D CAMERA + CYLINDRICAL WHITE 70-200mm LENS (ZERO RED)
    //     + SPACE INTRO SCROLL-ZOOM INTO CIRCULAR FRONT GLASS
    // =========================================================================
    const buildPixelGripTexture = (THREE) => {
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 16;
      const g = c.getContext('2d');
      g.fillStyle = '#1b1e26';
      g.fillRect(0, 0, 96, 16);
      for (let x = 0; x < 96; x += 4) {
        g.fillStyle = '#323846';
        g.fillRect(x, 0, 2, 16);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(6, 1);
      return tex;
    };

    const buildCanonR6With70200 = (THREE) => {
      const rig = new THREE.Group();

      // Soft 16-bit stylized hardware palette — ZERO red anywhere on camera or lens
      const bodyDark = new THREE.MeshStandardMaterial({
        color: 0x222630,
        roughness: 0.6,
        metalness: 0.28,
      });
      const bodyMid = new THREE.MeshStandardMaterial({
        color: 0x323846,
        roughness: 0.52,
        metalness: 0.36,
      });
      const gripMat = new THREE.MeshStandardMaterial({
        color: 0x13161c,
        roughness: 0.88,
        metalness: 0.08,
      });
      const whiteMain = new THREE.MeshStandardMaterial({
        color: 0xeef0f4,
        roughness: 0.3,
        metalness: 0.14,
      });
      const whiteShade = new THREE.MeshStandardMaterial({
        color: 0xd7dce4,
        roughness: 0.36,
        metalness: 0.16,
      });
      const silverMetal = new THREE.MeshStandardMaterial({
        color: 0xadb5c4,
        roughness: 0.28,
        metalness: 0.8,
      });
      const darkMetal = new THREE.MeshStandardMaterial({
        color: 0x2e3442,
        roughness: 0.36,
        metalness: 0.72,
      });
      const rubberBand = new THREE.MeshStandardMaterial({
        color: 0x1a1d25,
        roughness: 0.84,
        metalness: 0.1,
        map: buildPixelGripTexture(THREE),
      });
      const frontGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x0e243a,
        emissive: 0x0a1c2e,
        emissiveIntensity: 0.42,
        roughness: 0.04,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        reflectivity: 1.0,
        ior: 1.52,
        transparent: true,
        opacity: 0.9,
      });

      // --- 16-bit Stylized Beveled Camera Body (rounded silhouette, not chunky voxel) ---
      const bodyShape = new THREE.Shape();
      const bw = 1.04;
      const bh = 0.66;
      const br = 0.14;
      bodyShape.moveTo(-bw + br, -bh);
      bodyShape.lineTo(bw - br, -bh);
      bodyShape.quadraticCurveTo(bw, -bh, bw, -bh + br);
      bodyShape.lineTo(bw, bh - br);
      bodyShape.quadraticCurveTo(bw, bh, bw - br, bh);
      bodyShape.lineTo(-bw + br, bh);
      bodyShape.quadraticCurveTo(-bw, bh, -bw, bh - br);
      bodyShape.lineTo(-bw, -bh + br);
      bodyShape.quadraticCurveTo(-bw, -bh, -bw + br, -bh);

      const chassisGeo = new THREE.ExtrudeGeometry(bodyShape, {
        depth: 0.76,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.07,
        bevelSegments: 3,
      });
      chassisGeo.center();
      const chassis = new THREE.Mesh(chassisGeo, bodyDark);
      chassis.position.set(0, 0, -1.04);
      rig.add(chassis);

      // Smooth cylindrical ergonomic right-hand grip (viewer's left)
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.32, 1.32, 24),
        gripMat
      );
      grip.position.set(-0.92, -0.02, -0.76);
      rig.add(grip);

      // Sculpted EVF pentaprism hump + silver hotshoe
      const evfMain = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.4, 0.78),
        bodyMid
      );
      evfMain.position.set(0, 0.82, -1.06);
      rig.add(evfMain);

      const evfL = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.28, 0.76, 16),
        bodyDark
      );
      evfL.rotation.x = Math.PI / 2;
      evfL.position.set(-0.4, 0.78, -1.06);
      rig.add(evfL);

      const evfR = evfL.clone();
      evfR.position.x = 0.4;
      rig.add(evfR);

      const hotshoe = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.06, 0.34),
        silverMetal
      );
      hotshoe.position.set(0, 1.05, -1.04);
      rig.add(hotshoe);

      // Cylindrical metallic dials & shutter release (silver/dark metal, ZERO red)
      const modeDial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.21, 0.14, 24),
        darkMetal
      );
      modeDial.position.set(0.66, 0.75, -1.02);
      rig.add(modeDial);

      const dialCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.03, 24),
        silverMetal
      );
      dialCap.position.set(0.66, 0.83, -1.02);
      rig.add(dialCap);

      const shutterBtn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.095, 0.09, 20),
        silverMetal
      );
      shutterBtn.position.set(-0.9, 0.69, -0.66);
      shutterBtn.rotation.x = 0.22;
      rig.add(shutterBtn);

      // Cylindrical metallic silver mount ring
      const mountRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.66, 0.68, 0.14, 48),
        silverMetal
      );
      mountRing.rotation.x = Math.PI / 2;
      mountRing.position.set(0, -0.02, -0.52);
      rig.add(mountRing);

      // --- Strictly Cylindrical / Round Stepped White 70-200mm Lens ---
      const lensGroup = new THREE.Group();
      lensGroup.position.set(0, -0.02, -0.44);
      rig.add(lensGroup);

      // Stepped white rear barrel
      const rearTaper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.73, 0.63, 0.52, 48),
        whiteShade
      );
      rearTaper.rotation.x = Math.PI / 2;
      rearTaper.position.z = 0.26;
      lensGroup.add(rearTaper);

      // Tripod collar & foot
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.76, 0.76, 0.22, 48),
        whiteMain
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.z = 0.44;
      lensGroup.add(collar);

      const tripodFoot = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.16, 0.36),
        whiteShade
      );
      tripodFoot.position.set(0, -0.78, 0.44);
      lensGroup.add(tripodFoot);

      // Cylindrical ribbed zoom ring
      const zoomRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.77, 0.77, 0.56, 48),
        rubberBand
      );
      zoomRing.rotation.x = Math.PI / 2;
      zoomRing.position.z = 0.86;
      lensGroup.add(zoomRing);

      // Cylindrical pearl-white mid barrel
      const midBarrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.81, 0.78, 0.58, 48),
        whiteMain
      );
      midBarrel.rotation.x = Math.PI / 2;
      midBarrel.position.z = 1.43;
      lensGroup.add(midBarrel);

      // Cylindrical ribbed focus ring
      const focusRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.825, 0.825, 0.3, 48),
        rubberBand
      );
      focusRing.rotation.x = Math.PI / 2;
      focusRing.position.z = 1.88;
      lensGroup.add(focusRing);

      // Front white collar + metallic silver trim ring (ZERO red!)
      const frontCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.835, 0.828, 0.26, 48),
        whiteMain
      );
      frontCollar.rotation.x = Math.PI / 2;
      frontCollar.position.z = 2.16;
      lensGroup.add(frontCollar);

      const silverRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.844, 0.844, 0.065, 56),
        silverMetal
      );
      silverRing.rotation.x = Math.PI / 2;
      silverRing.position.z = 2.32;
      lensGroup.add(silverRing);

      // Circular front filter bezel rim
      const frontRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.805, 0.052, 20, 56),
        darkMetal
      );
      frontRim.position.z = 2.38;
      lensGroup.add(frontRim);

      // Cylindrical dark internal baffle chamber
      const chamber = new THREE.Mesh(
        new THREE.CylinderGeometry(0.76, 0.68, 0.42, 48, 1, true),
        gripMat
      );
      chamber.rotation.x = Math.PI / 2;
      chamber.position.z = 2.18;
      lensGroup.add(chamber);

      // Circular 9-blade iris inside lens
      const irisGroup = new THREE.Group();
      irisGroup.position.z = 2.04;
      const irisBlades = [];
      const bladeMat = new THREE.MeshStandardMaterial({
        color: 0x0e1118,
        roughness: 0.46,
        metalness: 0.65,
        side: THREE.DoubleSide,
      });
      for (let i = 0; i < 9; i++) {
        const angle = (i / 9) * Math.PI * 2;
        const pivot = new THREE.Group();
        pivot.rotation.z = angle;
        const blade = new THREE.Mesh(
          new THREE.PlaneGeometry(0.54, 0.24),
          bladeMat
        );
        blade.position.set(0.32, 0.13, 0);
        pivot.add(blade);
        irisGroup.add(pivot);
        irisBlades.push(blade);
      }
      lensGroup.add(irisGroup);

      // Circular curved front optical glass element
      const glassGeo = new THREE.SphereGeometry(
        0.9,
        48,
        24,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.34
      );
      const frontGlass = new THREE.Mesh(glassGeo, frontGlassMat);
      frontGlass.rotation.x = Math.PI / 2;
      frontGlass.position.z = 1.56;
      lensGroup.add(frontGlass);

      // Circular specular AR reflection ring & crescent highlight
      const coatingRing = new THREE.Mesh(
        new THREE.RingGeometry(0.52, 0.71, 56),
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
        })
      );
      coatingRing.position.z = 2.36;
      lensGroup.add(coatingRing);

      const glintArc = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.44, 32, 1, Math.PI * 0.62, Math.PI * 0.42),
        new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.36,
          side: THREE.DoubleSide,
        })
      );
      glintArc.position.z = 2.39;
      lensGroup.add(glintArc);

      rig.userData = { irisBlades };
      return rig;
    };

    // --- SCENE 1: Space Intro (#spaceCanvas) — Balanced Smaller Scale ---
    const initSpaceIntro3D = () => {
      const spaceIntro = document.getElementById('top');
      const spaceSticky = document.getElementById('spaceSticky');
      const spaceCanvas = document.getElementById('spaceCanvas');
      const spaceHud = document.getElementById('spaceHud');
      const spaceIrisPortal = document.getElementById('spaceIrisPortal');
      if (!spaceIntro || !spaceCanvas || typeof window.THREE === 'undefined') {
        return;
      }

      const THREE = window.THREE;
      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({
          canvas: spaceCanvas,
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        });
      } catch (_) {
        return;
      }

      const isSmallScreen = window.innerWidth < 760;
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, isSmallScreen ? 1.5 : 2)
      );
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.22;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 120);
      camera.position.set(0, 0.08, 6.6);

      // Cool/neutral studio + space rim lighting (zero red tint)
      scene.add(new THREE.AmbientLight(0xdce6f7, 0.72));

      const keyLight = new THREE.DirectionalLight(0xffffff, 2.65);
      keyLight.position.set(4.5, 5.5, 6.0);
      scene.add(keyLight);

      const rimCool = new THREE.DirectionalLight(0x7dd3fc, 1.35);
      rimCool.position.set(-5.5, 2.0, -3.5);
      scene.add(rimCool);

      const rimSilver = new THREE.PointLight(0xcbd5e1, 1.35, 18);
      rimSilver.position.set(3.2, -2.4, 3.8);
      scene.add(rimSilver);

      // Deep space starfield
      const starCount = isSmallScreen ? 700 : 1150;
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        starPos[i * 3] = (Math.random() - 0.5) * 46;
        starPos[i * 3 + 1] = (Math.random() - 0.5) * 30;
        starPos[i * 3 + 2] = -Math.random() * 48 + 4;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      const starMat = new THREE.PointsMaterial({
        color: 0xe6eeff,
        size: 0.052,
        transparent: true,
        opacity: 0.78,
        sizeAttenuation: true,
      });
      const stars = new THREE.Points(starGeo, starMat);
      scene.add(stars);

      const canonRig = buildCanonR6With70200(THREE);
      canonRig.position.set(0, -0.04, 0);
      scene.add(canonRig);

      let targetMx = 0;
      let targetMy = 0;
      let curMx = 0;
      let curMy = 0;
      let scrollProg = 0;
      let inView = true;

      const resize = () => {
        const w = spaceCanvas.clientWidth || window.innerWidth;
        const h = spaceCanvas.clientHeight || window.innerHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / Math.max(h, 1);
        camera.updateProjectionMatrix();
        // Balanced crisp scale so camera reads clearly without overwhelming screen
        canonRig.scale.setScalar(w < 720 ? 0.56 : 0.78);
      };
      resize();
      window.addEventListener('resize', resize, { passive: true });

      window.addEventListener(
        'pointermove',
        (e) => {
          if (!inView) return;
          targetMx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
          targetMy = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
        },
        { passive: true }
      );

      const updateScrollProgress = () => {
        const rect = spaceIntro.getBoundingClientRect();
        const maxScroll = Math.max(spaceIntro.offsetHeight - window.innerHeight, 1);
        scrollProg = Math.min(Math.max(-rect.top / maxScroll, 0), 1);
      };
      window.addEventListener('scroll', updateScrollProgress, { passive: true });
      updateScrollProgress();

      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(
          (entries) => {
            inView = entries[0]?.isIntersecting ?? true;
          },
          { threshold: 0.01 }
        );
        io.observe(spaceIntro);
      }

      const clock = new THREE.Clock();
      const tick = () => {
        window.requestAnimationFrame(tick);
        if (!inView) return;

        const t = clock.getElapsedTime();
        curMx += (targetMx - curMx) * 0.065;
        curMy += (targetMy - curMy) * 0.065;

        const mouseWeight = Math.max(0, 1 - scrollProg * 1.45);
        canonRig.rotation.y =
          (curMx * 0.48 + Math.sin(t * 0.55) * 0.06) * mouseWeight;
        canonRig.rotation.x =
          (curMy * 0.28 + Math.cos(t * 0.42) * 0.03) * mouseWeight;
        canonRig.position.y = -0.04 + Math.sin(t * 0.9) * 0.035 * mouseWeight;

        // Smooth scroll-linked optical zoom straight into circular front lens
        const zoomEase = Math.pow(scrollProg, 1.32);
        camera.position.z = 6.6 - zoomEase * 5.38;
        camera.fov = 40 + zoomEase * 24;
        camera.updateProjectionMatrix();

        const irisOpen = Math.min(1, scrollProg * 1.4);
        const blades = canonRig.userData.irisBlades || [];
        for (let i = 0; i < blades.length; i++) {
          blades[i].position.x = 0.32 + irisOpen * 0.26;
        }

        stars.rotation.z = t * 0.014;
        stars.position.z = scrollProg * 10;

        if (spaceHud) {
          const hudOpacity = Math.max(0, 1 - scrollProg * 2.2);
          spaceHud.style.opacity = hudOpacity.toFixed(3);
        }

        if (spaceIrisPortal) {
          if (scrollProg > 0.56 && scrollProg < 0.99) {
            const p = (scrollProg - 0.56) / 0.43;
            spaceIrisPortal.style.opacity = Math.min(1, p * 1.4).toFixed(3);
            spaceIrisPortal.style.transform = `scale(${(0.28 + p * 3.2).toFixed(3)})`;
          } else {
            spaceIrisPortal.style.opacity = '0';
          }
        }

        // Seamless sticky crossfade directly through the lens into the already-pinned stadium
        if (spaceSticky) {
          if (scrollProg <= 0.77) {
            spaceSticky.style.opacity = '1';
            spaceSticky.style.visibility = 'visible';
          } else if (scrollProg < 0.995) {
            const fade = clamp(1 - (scrollProg - 0.77) / 0.22, 0, 1);
            spaceSticky.style.opacity = fade.toFixed(3);
            spaceSticky.style.visibility = 'visible';
          } else {
            spaceSticky.style.opacity = '0';
            spaceSticky.style.visibility = 'hidden';
          }
        }

        renderer.render(scene, camera);
      };
      tick();
    };

    // =========================================================================
    // 11. UNIFIED 2D 16-BIT PIXEL-ART STADIUM (SKY + STANDS + 6 SPORTS + 45° CAMERA)
    //     Soft harmonious palette, zero floating nameplates, 1:1 square pixels
    // =========================================================================
    const getStadiumTimeBucket = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const hOverride = params.get('hour');
        if (hOverride !== null && hOverride !== '') {
          const parsed = Number(hOverride);
          if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 23) {
            if (parsed >= 6 && parsed < 18) return 'day';
            if (parsed >= 18 && parsed < 20) return 'sunset';
            return 'night';
          }
        }
      } catch (_) {}
      const hour = new Date().getHours();
      if (hour >= 6 && hour < 18) return 'day';
      if (hour >= 18 && hour < 20) return 'sunset';
      return 'night';
    };

    const initPixelSportsCanvas = () => {
      const stageSection = document.getElementById('stadiumSection');
      const fullStage = document.getElementById('heroArena');
      const canvas = document.getElementById('pixelSportsCanvas');
      if (!stageSection || !canvas) return;

      const timeBucket = getStadiumTimeBucket();
      if (fullStage) {
        fullStage.setAttribute('data-time', timeBucket);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Soft, balanced 16-bit time-of-day palettes
      const PALETTES = {
        day: {
          sky: ['#6aa2d4', '#85b7e0', '#a9cde9', '#cde2f2'],
          standBack: '#4c596e',
          standMid: '#3d485b',
          standFront: '#2f3848',
          roof: '#d8dde6',
          roofShade: '#a4afbf',
          turfA: '#4d8a59',
          turfB: '#569663',
          line: 'rgba(244, 246, 240, 0.72)',
          asphalt: '#444b57',
          asphaltDark: '#383e49',
          court: '#c29263',
          courtLine: '#f1e7d8',
          crowd: ['#d48a7a', '#7aa4c9', '#e3c97d', '#cfd6df', '#89b491'],
        },
        sunset: {
          sky: ['#3e315d', '#7c4c6b', '#c67360', '#ebaa76'],
          standBack: '#3e3a52',
          standMid: '#312e42',
          standFront: '#252334',
          roof: '#c8b8b4',
          roofShade: '#8a7b82',
          turfA: '#447651',
          turfB: '#4c825a',
          line: 'rgba(248, 236, 220, 0.68)',
          asphalt: '#3b3d4a',
          asphaltDark: '#30323e',
          court: '#b2825a',
          courtLine: '#f0decb',
          crowd: ['#e3a078', '#a389b8', '#e8c486', '#c5b8c2', '#7ba18a'],
        },
        night: {
          sky: ['#0f1628', '#152038', '#1d2b48', '#263759'],
          standBack: '#263044',
          standMid: '#1e2738',
          standFront: '#171e2d',
          roof: '#6d7a91',
          roofShade: '#4a556a',
          turfA: '#2e5943',
          turfB: '#35654c',
          line: 'rgba(226, 236, 244, 0.56)',
          asphalt: '#282d38',
          asphaltDark: '#20242e',
          court: '#8c6949',
          courtLine: '#dcd2c4',
          crowd: ['#9fb6d1', '#c78c7d', '#d6c184', '#7f93ad', '#7aa38e'],
        },
      };
      const pal = PALETTES[timeBucket] || PALETTES.day;

      let W = 480;
      let H = 270;
      const resizeCanvas = () => {
        const box = fullStage || stageSection;
        const vw = Math.max(box.clientWidth || window.innerWidth, 320);
        const vh = Math.max(box.clientHeight || window.innerHeight, 320);
        const pxScale = vw < 640 ? 2 : 3;
        W = Math.max(160, Math.round(vw / pxScale));
        H = Math.max(160, Math.round(vh / pxScale));
        canvas.width = W;
        canvas.height = H;
        ctx.imageSmoothingEnabled = false;
      };
      resizeCanvas();
      window.addEventListener('resize', resizeCanvas, { passive: true });

      let inView = true;
      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(
          (entries) => {
            inView = entries[0]?.isIntersecting ?? false;
          },
          { rootMargin: '900px 0px', threshold: 0.01 }
        );
        io.observe(stageSection);
      }

      let pointerX = 0;
      let pointerY = 0;
      let curPx = 0;
      let curPy = 0;
      stageSection.addEventListener(
        'pointermove',
        (e) => {
          const r = stageSection.getBoundingClientRect();
          pointerX = (e.clientX - r.left) / Math.max(r.width, 1) - 0.5;
          pointerY = (e.clientY - r.top) / Math.max(r.height, 1) - 0.5;
        },
        { passive: true }
      );

      const smokePuffs = [];
      const skyTrails = [];
      const stars = Array.from({ length: 44 }, (_, i) => ({
        u: ((i * 73 + 17) % 1000) / 1000,
        v: ((i * 37 + 9) % 210) / 1000,
        phase: i * 0.7,
      }));
      const clouds = [
        { u: 0.12, v: 0.06, w: 34, spd: 0.00022 },
        { u: 0.44, v: 0.09, w: 42, spd: 0.00016 },
        { u: 0.78, v: 0.05, w: 36, spd: 0.00025 },
      ];
      const SPONSORS = ['APEX99', 'VOLTIX', 'KINETIX', 'GRIPPRO', 'AEROX', 'TURBOLAB'];

      const px = (x, y, w, h, color) => {
        ctx.fillStyle = color;
        ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
      };

      const drawStadiumEnvironment = (t, frame) => {
        const horizonY = Math.round(H * 0.25);
        const fieldTop = Math.round(H * 0.42);

        // 1. Soft 16-bit banded sky
        const bandH = Math.ceil(horizonY / pal.sky.length);
        for (let i = 0; i < pal.sky.length; i++) {
          px(0, i * bandH, W, bandH + 1, pal.sky[i]);
        }

        if (timeBucket === 'day' || timeBucket === 'sunset') {
          // Soft sun disc
          const sx = Math.round(W * 0.86);
          const sy = Math.round(H * (timeBucket === 'sunset' ? 0.18 : 0.08));
          px(sx - 6, sy - 6, 12, 12, timeBucket === 'sunset' ? 'rgba(255,212,150,0.45)' : 'rgba(255,250,224,0.45)');
          px(sx - 4, sy - 4, 8, 8, timeBucket === 'sunset' ? '#ffd79a' : '#fffbe0');
          // Soft pixel clouds
          for (let i = 0; i < clouds.length; i++) {
            const c = clouds[i];
            c.u = (c.u + c.spd) % 1.15;
            const cx = Math.round((c.u - 0.1) * W);
            const cy = Math.round(c.v * H);
            const cMain = timeBucket === 'sunset' ? 'rgba(246,196,158,0.72)' : 'rgba(246,250,255,0.78)';
            const cTop = timeBucket === 'sunset' ? 'rgba(255,220,185,0.82)' : 'rgba(255,255,255,0.88)';
            px(cx, cy, c.w, 5, cMain);
            px(cx + 5, cy - 3, c.w - 10, 4, cTop);
            px(cx + 10, cy - 5, c.w - 20, 3, cTop);
          }
        } else {
          // Twinkling night stars
          for (let i = 0; i < stars.length; i++) {
            const s = stars[i];
            const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.6 + s.phase));
            px(s.u * W, s.v * H, 1.5, 1.5, `rgba(226,236,252,${tw.toFixed(2)})`);
          }
        }

        // 2. Curved 16-bit Stadium Bowl Stands & Roof Canopy
        const rimY = Math.round(H * 0.22);
        px(0, rimY, W, 5, pal.roof);
        px(0, rimY + 5, W, 3, pal.roofShade);

        // Upper & lower stepped seating tiers
        const standH = fieldTop - (rimY + 8);
        const tier1H = Math.round(standH * 0.48);
        px(0, rimY + 8, W, tier1H, pal.standBack);
        px(0, rimY + 8 + tier1H, W, 3, pal.roofShade); // concourse divider
        px(0, rimY + 11 + tier1H, W, standH - tier1H - 3, pal.standMid);

        // Subtle stepped horizontal seating rows & soft-toned 16-bit spectators
        for (let row = 0; row < standH - 6; row += 4) {
          const ry = rimY + 10 + row;
          px(0, ry + 2, W, 1, 'rgba(0,0,0,0.16)');
          for (let sx = 4; sx < W - 4; sx += 7) {
            const seed = (sx * 13 + row * 29) % 19;
            if (seed < 11) {
              const col = pal.crowd[seed % pal.crowd.length];
              const cheerBob = (frame + seed) % 36 < 4 ? -1 : 0;
              px(sx, ry + cheerBob, 2, 2, col);
            }
          }
        }

        // 4 Stadium Floodlight Towers
        const towerXs = [0.14, 0.36, 0.64, 0.86];
        for (let i = 0; i < towerXs.length; i++) {
          const tx = Math.round(towerXs[i] * W);
          const ty = rimY - 14;
          px(tx - 1, ty + 6, 3, 10, pal.roofShade);
          px(tx - 7, ty, 15, 6, pal.standFront);
          const lampCol =
            timeBucket === 'night'
              ? '#edf7ff'
              : timeBucket === 'sunset'
              ? '#ffe2b0'
              : '#9aa6ba';
          for (let lx = -5; lx <= 5; lx += 3) {
            px(tx + lx, ty + 1, 2, 2, lampCol);
            px(tx + lx, ty + 4, 2, 1, lampCol);
          }
          // Soft volumetric floodlight cones at sunset/night
          if (timeBucket === 'night' || timeBucket === 'sunset') {
            ctx.fillStyle =
              timeBucket === 'night'
                ? 'rgba(204, 228, 255, 0.085)'
                : 'rgba(255, 212, 154, 0.065)';
            ctx.beginPath();
            ctx.moveTo(tx - 6, ty + 6);
            ctx.lineTo(tx + 6, ty + 6);
            ctx.lineTo(tx + Math.round(W * 0.11), Math.round(H * 0.82));
            ctx.lineTo(tx - Math.round(W * 0.11), Math.round(H * 0.82));
            ctx.closePath();
            ctx.fill();
          }
        }

        // Pitch-side Stadium Perimeter Ad Boards (Fictional Sponsors — no overhead player labels!)
        const boardY = fieldTop - 9;
        px(0, boardY, W, 9, '#19202e');
        px(0, boardY, W, 1, '#58657d');
        const segW = Math.max(46, Math.floor(W / SPONSORS.length));
        ctx.font = 'bold 5px monospace';
        for (let i = 0; i < SPONSORS.length; i++) {
          const bx = i * segW;
          px(bx + 2, boardY + 2, segW - 4, 6, i % 2 === 0 ? '#232c3d' : '#1d2534');
          ctx.fillStyle = i % 2 === 0 ? '#e5dfd2' : '#9cc5e8';
          ctx.fillText(SPONSORS[i], bx + 8, boardY + 6.8);
        }

        // 3. Mowed 16-Bit Turf Field Stripes
        const stripeH = 12;
        for (let y = fieldTop; y < H; y += stripeH) {
          const isEven = Math.floor((y - fieldTop) / stripeH) % 2 === 0;
          px(0, y, W, stripeH, isEven ? pal.turfA : pal.turfB);
        }

        // Crisp perspective chalk lines on center turf
        const midX = Math.round(W * 0.48);
        px(Math.round(W * 0.34), fieldTop + 4, Math.round(W * 0.34), 1, pal.line);
        px(midX, fieldTop + 4, 1, H - fieldTop - 16, pal.line);
        for (let y = fieldTop + 16; y < H - 14; y += 16) {
          px(midX - 3, y, 7, 1, pal.line);
        }

        // 4. Lower-Left Curved Asphalt Drift Track Apron + Pixel Kerbs
        const trackW = Math.round(W * 0.32);
        const trackTop = Math.round(H * 0.48);
        ctx.fillStyle = pal.asphalt;
        ctx.beginPath();
        ctx.moveTo(0, trackTop);
        ctx.quadraticCurveTo(trackW * 1.08, trackTop + Math.round(H * 0.14), trackW * 0.92, H);
        ctx.lineTo(0, H);
        ctx.closePath();
        ctx.fill();

        // Inner darker asphalt racing groove
        ctx.fillStyle = pal.asphaltDark;
        ctx.beginPath();
        ctx.moveTo(0, trackTop + 14);
        ctx.quadraticCurveTo(trackW * 0.8, trackTop + Math.round(H * 0.22), trackW * 0.65, H);
        ctx.lineTo(0, H);
        ctx.closePath();
        ctx.fill();

        // Alternating soft red/cream pixel apex kerb blocks along track edge
        for (let k = 0; k < 10; k++) {
          const kt = k / 10;
          const kx = Math.round((0.15 + Math.sin(kt * Math.PI * 0.72) * 0.82) * trackW);
          const ky = Math.round(trackTop + kt * (H - trackTop));
          px(kx, ky, 4, 4, k % 2 === 0 ? '#c96557' : '#e6e1d6');
        }

        // 5. Right-Side Warm Hardwood/Composite Court Zone (Volleyball & Basketball)
        const courtX = Math.round(W * 0.71);
        const courtY = Math.round(H * 0.44);
        const courtW = W - courtX - 4;
        const courtH = Math.round(H * 0.46);
        px(courtX, courtY, courtW, courtH, pal.court);
        px(courtX, courtY, courtW, 1, pal.courtLine);
        px(courtX, courtY + courtH - 1, courtW, 1, pal.courtLine);
        px(courtX, courtY, 1, courtH, pal.courtLine);
        px(courtX + 3, courtY + Math.round(courtH * 0.45), courtW - 6, 1, pal.courtLine);
      };

      // --- 6 UNIFIED 16-BIT SPORTS SPRITES (ZERO OVERHEAD NAMEPLATES!) ---
      const drawFootballPlayer = (x, y, jersey, padCol, helmetCol, step, armPose) => {
        const bob = Math.sin(step) > 0 ? 0 : 1;
        px(x - 2, y + 16, 13, 2, 'rgba(0,0,0,0.32)');
        const legOff = Math.round(Math.sin(step) * 2);
        px(x + 1 + legOff, y + 11, 2, 5, '#e5e7eb');
        px(x + 6 - legOff, y + 11, 2, 5, '#e5e7eb');
        px(x + legOff, y + 15, 3, 2, '#1f2430');
        px(x + 6 - legOff, y + 15, 3, 2, '#1f2430');
        px(x - 2, y + 4 + bob, 13, 4, padCol);
        px(x, y + 5 + bob, 9, 7, jersey);
        // Subtle fictional jersey sponsor stripe directly on chest
        px(x + 2, y + 7 + bob, 5, 2, '#f1ede4');
        px(x + 3, y + 10 + bob, 3, 1, '#e6c56e');
        if (armPose === 'throw') {
          px(x + 9, y + 2 + bob, 4, 2, jersey);
          px(x + 12, y + 1 + bob, 2, 2, '#d87a56');
          px(x - 3, y + 6 + bob, 3, 2, jersey);
        } else if (armPose === 'catch') {
          px(x - 2, y + 1 + bob, 2, 4, jersey);
          px(x + 9, y + 1 + bob, 2, 4, jersey);
          px(x - 3, y - 1 + bob, 2, 2, '#7dd3fc');
          px(x + 10, y - 1 + bob, 2, 2, '#7dd3fc');
        } else {
          px(x - 2, y + 6 + bob, 2, 4, jersey);
          px(x + 9, y + 6 + bob, 2, 4, jersey);
        }
        px(x + 1, y - 2 + bob, 7, 5, helmetCol);
        px(x + 2, y - 3 + bob, 5, 2, helmetCol);
        px(x + 5, y + bob, 3, 2, '#283244');
      };

      const drawBasketballPlayer = (x, y, jersey, accent, jumpY, armUp) => {
        const py = y - jumpY;
        px(x - 1, y + 16, 10, 2, 'rgba(0,0,0,0.3)');
        px(x + 1, py + 11, 2, 5, '#d1a37c');
        px(x + 5, py + 11, 2, 5, '#d1a37c');
        px(x, py + 15, 3, 2, accent);
        px(x + 5, py + 15, 3, 2, accent);
        px(x, py + 8, 8, 4, '#222836');
        px(x + 1, py + 3, 6, 5, jersey);
        px(x + 2, py + 5, 4, 1, '#f4f1ea'); // chest sponsor stripe
        if (armUp) {
          px(x - 1, py - 2, 2, 5, '#d1a37c');
          px(x + 7, py - 3, 2, 6, '#d1a37c');
        } else {
          px(x - 1, py + 4, 2, 4, '#d1a37c');
          px(x + 7, py + 4, 2, 4, '#d1a37c');
        }
        px(x + 2, py - 2, 4, 4, '#d1a37c');
        px(x + 2, py - 1, 4, 1, accent);
      };

      const drawVolleyballPlayer = (x, y, jersey, shorts, jumpY, pose) => {
        const py = y - jumpY;
        px(x - 1, y + 15, 9, 2, 'rgba(0,0,0,0.28)');
        px(x + 1, py + 10, 2, 5, '#d9ad87');
        px(x + 5, py + 10, 2, 5, '#d9ad87');
        px(x, py + 14, 3, 2, '#f4f1ea');
        px(x + 5, py + 14, 3, 2, '#f4f1ea');
        px(x, py + 8, 8, 3, shorts);
        px(x + 1, py + 3, 6, 5, jersey);
        px(x + 2, py + 5, 4, 1, '#f4f1ea');
        if (pose === 'spike') {
          px(x + 7, py - 3, 2, 6, '#d9ad87');
          px(x - 1, py + 3, 2, 4, '#d9ad87');
        } else {
          px(x - 2, py + 5, 3, 2, '#d9ad87');
          px(x + 6, py + 5, 3, 2, '#d9ad87');
        }
        px(x + 2, py - 2, 4, 4, '#d9ad87');
      };

      const drawSoccerPlayer = (x, y, jersey, shorts, cleats, step, kicking) => {
        const legOff = Math.round(Math.sin(step) * 2);
        px(x - 1, y + 16, 10, 2, 'rgba(0,0,0,0.32)');
        px(x + 1 + legOff, y + 11, 2, 4, '#edf2f7');
        px(x + (kicking ? 7 : 5 - legOff), y + 11, 2, 4, '#edf2f7');
        px(x + legOff, y + 14, 3, 2, cleats);
        px(x + (kicking ? 7 : 5 - legOff), y + 14, 3, 2, cleats);
        px(x + 1, y + 8, 6, 3, shorts);
        px(x + 1, y + 3, 6, 5, jersey);
        px(x + 2, y + 5, 4, 1, '#f4f1ea');
        px(x - 1, y + 4, 2, 4, jersey);
        px(x + 7, y + 4, 2, 4, jersey);
        px(x + 2, y - 2, 4, 4, '#d1a37c');
        px(x + 2, y - 2, 4, 1, '#262d3d');
      };

      const drawDriftCar = (x, y, bodyCol, stripeCol, angle) => {
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        ctx.rotate(angle);
        px(-18, 5, 36, 5, 'rgba(0,0,0,0.36)');
        px(-14, -8, 6, 3, '#181c24');
        px(-14, 5, 6, 3, '#181c24');
        px(9, -9, 6, 3, '#181c24');
        px(9, 6, 6, 3, '#181c24');
        px(-16, -6, 32, 12, bodyCol);
        px(-4, -6, 12, 12, stripeCol); // fictional door livery stripe
        px(-11, -3, 5, 2, '#f4f1ea'); // micro sponsor decal on fender
        px(-6, -4, 11, 8, '#172033');
        px(-4, -3, 6, 6, '#2a3954');
        px(-19, -7, 3, 14, '#1b202b');
        px(15, -5, 2, 3, '#f7e7a1');
        px(15, 2, 2, 3, '#f7e7a1');
        px(-17, -4, 2, 2, '#d65a4a');
        px(-17, 2, 2, 2, '#d65a4a');
        ctx.restore();
      };

      const drawAerobaticPlane = (x, y, heading, rollPhase) => {
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        ctx.rotate(heading);
        const wingSpan = Math.max(2, Math.round(Math.abs(Math.cos(rollPhase)) * 9));
        px(-7, -2, 14, 4, '#eef2f6');
        px(6, -1, 3, 2, '#d45a46');
        px(-2, -wingSpan, 4, wingSpan * 2, '#4a77a8');
        px(-1, -Math.round(wingSpan * 0.55), 2, Math.round(wingSpan * 1.1), '#eef2f6');
        px(-8, -3, 3, 6, '#2d4566');
        ctx.restore();
      };

      // --- FOREGROUND 45° 2D 16-BIT PIXEL-ART CAMERA + CYLINDRICAL WHITE 70-200mm (ZERO RED) ---
      const drawForeground16BitCamera = (ox, oy) => {
        const baseX = Math.round(W * 0.04 + ox);
        const baseY = Math.round(H * 0.77 + oy);
        const s = W < 260 ? 0.78 : 1.0;

        ctx.save();
        ctx.translate(baseX, baseY);
        ctx.scale(s, s);

        // Soft ground contact shadow under camera & telephoto barrel
        px(4, 34, 86, 8, 'rgba(10, 14, 22, 0.42)');
        px(12, 38, 74, 5, 'rgba(10, 14, 22, 0.28)');

        // Matte charcoal 16-bit camera body (angled 45° toward right)
        px(6, 8, 30, 26, '#232834');
        px(8, 10, 26, 22, '#2d3342');
        px(4, 10, 6, 23, '#181c24'); // ergonomic grip
        px(13, 2, 14, 7, '#2d3342'); // EVF prism
        px(16, 0, 8, 3, '#aeb6c4'); // silver hotshoe
        px(28, 4, 6, 4, '#434b5e'); // dial
        px(29, 3, 4, 2, '#c5cdd9'); // silver dial cap
        px(7, 6, 4, 3, '#c5cdd9'); // silver shutter button

        // Tripod collar foot
        px(40, 31, 8, 6, '#cfd5df');
        px(38, 36, 12, 3, '#3c4354');

        // Cylindrical stepped pearl-white 70-200mm barrel extending 45° right-forward
        // Rear mount silver collar
        px(34, 12, 4, 18, '#aeb6c4');
        // White rear taper
        px(38, 10, 10, 22, '#e8ebf0');
        px(38, 10, 10, 4, '#f7f8fa');
        px(38, 27, 10, 5, '#c7ced9');
        // Dark ribbed zoom ring
        px(48, 9, 12, 24, '#1e232e');
        for (let rx = 49; rx < 60; rx += 2) {
          px(rx, 10, 1, 22, '#343c4d');
        }
        // Pearl-white mid barrel
        px(60, 8, 13, 26, '#eef0f5');
        px(60, 8, 13, 5, '#ffffff');
        px(60, 28, 13, 6, '#c5ccd8');
        // Dark ribbed focus ring
        px(73, 8, 7, 26, '#1e232e');
        for (let rx = 74; rx < 80; rx += 2) {
          px(rx, 9, 1, 24, '#343c4d');
        }
        // Front white collar + metallic silver trim ring (ZERO red!)
        px(80, 7, 6, 28, '#eef0f5');
        px(80, 7, 6, 5, '#ffffff');
        px(86, 7, 2, 28, '#b8c1cf');

        // Rounded front bezel & circular cyan-tinted front optical glass (45° oval projection)
        px(88, 8, 4, 26, '#282e3b');
        px(89, 10, 5, 22, '#13273d');
        px(90, 12, 4, 18, '#1b3b5c');
        // Crisp 16-bit glass reflection highlights
        px(91, 13, 2, 5, '#9ad8f7');
        px(92, 24, 1, 3, '#63b3ed');

        ctx.restore();
      };

      let frame = 0;
      let lastTime = 0;

      const drawStep = () => {
        frame++;
        const t = frame * 0.05;

        curPx += (pointerX * 6 - curPx) * 0.08;
        curPy += (pointerY * 4 - curPy) * 0.08;

        ctx.clearRect(0, 0, W, H);
        drawStadiumEnvironment(t, frame);

        // --- 1. HAVACILIK (anchored around x:50%, y:14% sky) ---
        const loopCx = W * 0.5;
        const loopCy = H * 0.14;
        const loopAngle = t * 1.2;
        const p1X = loopCx + Math.cos(loopAngle) * Math.min(48, W * 0.12);
        const p1Y = loopCy + Math.sin(loopAngle) * Math.min(18, H * 0.06);
        const p2X = ((frame * 1.8) % (W + 60)) - 30;
        const p2Y = H * 0.11 + Math.sin(t * 2.0) * 6;

        skyTrails.push({ x: p1X, y: p1Y, life: 24 });
        skyTrails.push({ x: p2X - 6, y: p2Y, life: 20 });
        for (let i = skyTrails.length - 1; i >= 0; i--) {
          const s = skyTrails[i];
          s.life--;
          if (s.life <= 0) {
            skyTrails.splice(i, 1);
            continue;
          }
          px(s.x, s.y, 2, 2, `rgba(244,247,252,${((s.life / 24) * 0.58).toFixed(2)})`);
        }
        drawAerobaticPlane(p1X, p1Y, loopAngle + Math.PI / 2, t * 2.6);
        drawAerobaticPlane(p2X, p2Y, Math.cos(t * 2.0) * 0.16, t * 3.8);

        // --- 2. MOTOR SPORLARI / DRIFT (anchored around x:18%, y:62% left track) ---
        const driftPhase = (t * 0.72) % (Math.PI * 2);
        const c1X = W * 0.18 + Math.sin(driftPhase) * Math.min(24, W * 0.06);
        const c1Y = H * 0.62 + Math.cos(driftPhase) * Math.min(12, H * 0.04);
        const c1Ang = -0.34 + Math.cos(driftPhase) * 0.34;

        const c2X = W * 0.13 + Math.sin(driftPhase - 0.7) * Math.min(20, W * 0.05);
        const c2Y = H * 0.71 + Math.cos(driftPhase - 0.7) * Math.min(10, H * 0.035);
        const c2Ang = -0.3 + Math.cos(driftPhase - 0.7) * 0.32;

        if (frame % 2 === 0) {
          smokePuffs.push({ x: c1X - 12, y: c1Y + 4, vx: -0.6 - Math.random() * 0.4, vy: -0.35 - Math.random() * 0.35, size: 3, life: 22 });
          smokePuffs.push({ x: c2X - 11, y: c2Y + 4, vx: -0.5 - Math.random() * 0.4, vy: -0.3 - Math.random() * 0.3, size: 3, life: 20 });
        }
        for (let i = smokePuffs.length - 1; i >= 0; i--) {
          const p = smokePuffs[i];
          p.x += p.vx;
          p.y += p.vy;
          p.size += 0.2;
          p.life--;
          if (p.life <= 0) {
            smokePuffs.splice(i, 1);
            continue;
          }
          px(p.x, p.y, p.size, p.size, `rgba(232,236,244,${((p.life / 22) * 0.58).toFixed(2)})`);
        }
        drawDriftCar(c1X, c1Y, '#3b7fa8', '#4ca68a', c1Ang);
        drawDriftCar(c2X, c2Y, '#b85046', '#d9b85b', c2Ang);

        // --- 3. AMERİKAN FUTBOLU (anchored around x:44%, y:52% center-left turf) ---
        const passCycle = (frame % 70) / 70;
        const qbX = W * 0.38;
        const qbY = H * 0.51;
        const wrX = W * 0.49 + Math.sin(t * 1.6) * 9;
        const wrY = H * 0.49;
        drawFootballPlayer(qbX, qbY, '#35609e', '#eef2f6', '#eef2f6', t * 3, 'throw');
        drawFootballPlayer(W * 0.43, H * 0.55, '#9e3e3e', '#262b38', '#dde3ec', t * 3.4 + 1, 'block');
        drawFootballPlayer(wrX, wrY, '#35609e', '#eef2f6', '#eef2f6', t * 4, 'catch');
        const fbX = qbX + 10 + (wrX - qbX - 8) * passCycle;
        const fbY = qbY - Math.sin(passCycle * Math.PI) * 20;
        px(fbX, fbY, 4, 3, '#8a5229');
        px(fbX + 1, fbY + 1, 2, 1, '#f4f1ea');

        // --- 4. VOLEYBOL (anchored around x:74%, y:37% upper-right court) ---
        const netX = Math.round(W * 0.77);
        const netY = Math.round(H * 0.46);
        px(netX, netY, 2, 26, '#d6dce6');
        px(netX - 1, netY + 2, 4, 11, 'rgba(244,246,250,0.65)');
        const vbPhase = (frame % 54) / 54;
        const spikerJump = vbPhase < 0.35 ? Math.round(Math.sin((vbPhase / 0.35) * Math.PI) * 9) : 0;
        drawVolleyballPlayer(netX - 18, netY + 9, '#b84c7c', '#232836', spikerJump, 'spike');
        drawVolleyballPlayer(netX + 12, netY + 10, '#3e84b0', '#232836', vbPhase > 0.65 ? 4 : 0, 'dig');
        const vbX = netX - 12 + Math.sin(vbPhase * Math.PI) * 26;
        const vbY = netY - 2 - Math.sin(vbPhase * Math.PI * 2) * 10;
        px(vbX, vbY, 3, 3, '#f2d974');

        // --- 5. FUTBOL / SOCCER (anchored around x:60%, y:71% lower-center-right pitch) ---
        const goalX = Math.round(W * 0.63);
        const goalY = Math.round(H * 0.7);
        px(goalX, goalY, 2, 19, '#edf2f7');
        px(goalX + 22, goalY, 2, 19, '#edf2f7');
        px(goalX, goalY, 24, 2, '#edf2f7');
        px(goalX + 2, goalY + 2, 20, 15, 'rgba(244,248,252,0.16)');
        const kickPhase = (frame % 64) / 64;
        const strikerX = goalX - 36 + Math.min(kickPhase * 22, 10);
        drawSoccerPlayer(strikerX, goalY + 4, '#3c8c58', '#1e2430', '#e6c56e', t * 3.8, kickPhase > 0.3 && kickPhase < 0.55);
        const gkDive = kickPhase > 0.45 ? Math.round(Math.sin(((kickPhase - 0.45) / 0.55) * Math.PI) * 6) : 0;
        drawSoccerPlayer(goalX + 8 + gkDive, goalY + 4, '#d1a845', '#1e2430', '#1b202b', t * 2, false);
        const sbX = kickPhase < 0.35 ? strikerX + 9 : strikerX + 9 + ((goalX + 10) - (strikerX + 9)) * ((kickPhase - 0.35) / 0.65);
        const sbY = goalY + 16 - (kickPhase < 0.35 ? 0 : Math.sin(((kickPhase - 0.35) / 0.65) * Math.PI) * 11);
        px(sbX, sbY, 3, 3, '#f4f6f8');

        // --- 6. BASKETBOL (anchored around x:85%, y:67% far-right court) ---
        const hoopX = Math.round(W * 0.9);
        const hoopY = Math.round(H * 0.62);
        px(hoopX + 9, hoopY, 2, 34, '#3a4254');
        px(hoopX + 4, hoopY - 5, 7, 10, '#eef2f6');
        px(hoopX + 6, hoopY - 2, 3, 4, '#c95e4f');
        px(hoopX - 1, hoopY + 3, 6, 2, '#d46a4a');
        px(hoopX, hoopY + 5, 4, 4, 'rgba(244,246,250,0.7)');
        const shotPhase = (frame % 60) / 60;
        const shooterJump = shotPhase < 0.35 ? Math.round(Math.sin((shotPhase / 0.35) * Math.PI) * 10) : 0;
        drawBasketballPlayer(hoopX - 34, hoopY + 18, '#cc6c3e', '#e6c56e', shooterJump, shotPhase < 0.4);
        drawBasketballPlayer(hoopX - 16, hoopY + 21, '#2d3b52', '#70b3d9', Math.round(Math.abs(Math.sin(t * 2)) * 4), true);
        const bbX = hoopX - 28 + (hoopX + 1 - (hoopX - 28)) * shotPhase;
        const bbY = hoopY + 12 - Math.sin(shotPhase * Math.PI) * 24;
        px(bbX, bbY, 3, 3, '#d97a42');

        // --- 7. FOREGROUND 45° 2D 16-BIT PIXEL CAMERA (bottom-left) ---
        drawForeground16BitCamera(curPx, curPy);
      };

      // Paint initial frame synchronously so stadium is never blank during scroll crossfade
      drawStep();

      const render = (now) => {
        window.requestAnimationFrame(render);
        if (!inView || prefersReducedMotion()) return;
        if (now - lastTime < 33) return;
        lastTime = now;
        drawStep();
      };

      window.requestAnimationFrame(render);
    };

    // =========================================================================
    // 12. DOLLY ZOOM (VERTIGO) STADIUM HOTSPOT TRANSITION
    // =========================================================================
    const initDollyZoomHotspots = () => {
      const fullStage = document.getElementById('heroArena');
      const dollyOverlay = document.getElementById('dollyOverlay');
      const hotspots = document.querySelectorAll('[data-dolly-sport]');
      if (!hotspots.length) return;

      const galleryEl = document.getElementById('galeri');
      const contactEl = document.getElementById('iletisim');
      let dollyBusy = false;

      const triggerDollyToSport = (sport) => {
        if (dollyBusy) return;
        const hasArchive = allFrames.some((f) => f.dataset.cat === sport);
        const upcomingMsg =
          SPORT_TOAST_MESSAGES[sport] ||
          'Bu branş çekimleri yakında seçkide — çekim talebi için iletişime geçebilirsin.';

        if (prefersReducedMotion()) {
          if (hasArchive) {
            applyFilter(sport, { pulseOverlay: false, forceSwoop: false });
            scrollToSection(galleryEl);
          } else {
            showSceneToast(upcomingMsg);
            scrollToSection(contactEl);
          }
          return;
        }

        dollyBusy = true;
        if (fullStage) fullStage.classList.add('is-dolly-zooming');
        if (dollyOverlay) dollyOverlay.classList.add('is-active');

        window.setTimeout(() => {
          if (hasArchive) {
            applyFilter(sport, { pulseOverlay: false, forceSwoop: true });
            scrollToSection(galleryEl);
          } else {
            showSceneToast(upcomingMsg);
            scrollToSection(contactEl);
          }
        }, 500);

        window.setTimeout(() => {
          if (fullStage) fullStage.classList.remove('is-dolly-zooming');
          if (dollyOverlay) dollyOverlay.classList.remove('is-active');
          dollyBusy = false;
        }, 820);
      };

      hotspots.forEach((btn) => {
        btn.addEventListener('click', () => {
          const sport = btn.getAttribute('data-dolly-sport');
          if (sport) triggerDollyToSport(sport);
        });
      });
    };

    // =========================================================================
    // 13. STADIUM AMBIENCE AUDIO — REAL SEAMLESS MP3 ONLY (NO SYNTHETIC WIND/NOISE)
    // =========================================================================
    const initStadiumSound = () => {
      const btn = document.getElementById('soundToggle');
      if (!btn) return;

      const audioSrc = (STADIUM_AUDIO_URL || '').trim();
      if (!audioSrc) {
        btn.hidden = true;
        return;
      }

      const TARGET_VOL = 0.13;
      let isPlaying = false;
      let audioReady = false;
      let fadeTimer = null;

      const audioEl = new Audio();
      audioEl.preload = 'metadata';
      audioEl.loop = true;
      audioEl.volume = 0;

      const syncButton = () => {
        btn.setAttribute('aria-pressed', String(isPlaying));
        btn.setAttribute(
          'aria-label',
          isPlaying ? 'Stadyum ambiyans sesini kapat' : 'Stadyum ambiyans sesini aç'
        );
      };

      audioEl.addEventListener(
        'canplaythrough',
        () => {
          audioReady = true;
          btn.hidden = false;
          syncButton();
        },
        { once: true }
      );

      audioEl.addEventListener(
        'error',
        () => {
          audioReady = false;
          isPlaying = false;
          btn.hidden = true;
        },
        { once: true }
      );

      audioEl.src = audioSrc;

      const startAudio = () => {
        if (!audioReady) return;
        isPlaying = true;
        syncButton();
        const p = audioEl.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (fadeTimer) window.clearInterval(fadeTimer);
            fadeTimer = window.setInterval(() => {
              if (!isPlaying) {
                window.clearInterval(fadeTimer);
                return;
              }
              const next = Math.min(TARGET_VOL, audioEl.volume + 0.015);
              audioEl.volume = next;
              if (next >= TARGET_VOL) window.clearInterval(fadeTimer);
            }, 60);
          }).catch(() => {
            isPlaying = false;
            syncButton();
          });
        }
      };

      const stopAudio = () => {
        isPlaying = false;
        syncButton();
        if (fadeTimer) window.clearInterval(fadeTimer);
        audioEl.pause();
        audioEl.volume = 0;
      };

      btn.addEventListener('click', () => {
        if (!audioReady) return;
        if (isPlaying) {
          try { window.localStorage.setItem(SOUND_STORAGE_KEY, 'off'); } catch (_) {}
          stopAudio();
        } else {
          try { window.localStorage.setItem(SOUND_STORAGE_KEY, 'on'); } catch (_) {}
          startAudio();
        }
      });

      document.addEventListener('visibilitychange', () => {
        if (document.hidden && isPlaying) audioEl.pause();
        else if (!document.hidden && isPlaying && audioReady) audioEl.play().catch(() => {});
      });
    };

    // =========================================================================
    // 14. DIRECT IN-SITE EMAIL FORM (FormSubmit AJAX)
    // =========================================================================
    const initContactForm = () => {
      const form = document.getElementById('contactForm');
      const submitBtn = document.getElementById('formSubmitBtn');
      const statusEl = document.getElementById('formStatus');
      if (!form || !submitBtn || !statusEl) return;

      const setStatus = (msg, type = '') => {
        statusEl.textContent = msg;
        statusEl.className = `form-status${type ? ` is-${type}` : ''}`;
      };

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        if ((fd.get('_honey') || '').toString().trim() !== '') {
          return; // Honeypot triggered
        }

        const name = (fd.get('name') || '').toString().trim();
        const email = (fd.get('email') || '').toString().trim();
        const sport = (fd.get('sport') || '').toString().trim();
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
        const origLabel = submitBtn.textContent;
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
              message,
              _subject: fd.get('_subject') || 'emirshoots.com — Yeni Çekim Talebi',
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
          submitBtn.textContent = origLabel;
        }
      });
    };

    // =========================================================================
    // 15. COMPACT INSTAGRAM @emirshoots RECENT POSTS WINDOW
    // =========================================================================
    const initInstagramWindow = () => {
      const grid = document.getElementById('instaGrid');
      if (!grid) return;

      const renderTiles = (items) => {
        grid.innerHTML = '';
        items.slice(0, 6).forEach((item) => {
          const a = document.createElement('a');
          a.className = 'insta-tile';
          a.href = item.href || 'https://instagram.com/emirshoots';
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.setAttribute('aria-label', item.alt || '@emirshoots Instagram gönderisi');

          const img = document.createElement('img');
          img.src = item.src;
          img.alt = item.alt || '@emirshoots';
          img.loading = 'lazy';
          img.decoding = 'async';
          a.appendChild(img);
          grid.appendChild(a);
        });
      };

      const renderFallback = () => {
        const picked = [];
        const byCat = { futbol: [], drift: [], air: [] };
        allFrames.forEach((f) => {
          const c = f.dataset.cat;
          if (byCat[c]) byCat[c].push(f);
        });
        [
          byCat.drift[0],
          byCat.futbol[0],
          byCat.air[0],
          byCat.drift[2],
          byCat.futbol[18],
          byCat.air[2] || byCat.air[1],
        ]
          .filter(Boolean)
          .forEach((f) => {
            picked.push({
              src: f.dataset.src,
              alt: f.dataset.title || '@emirshoots',
              href: 'https://instagram.com/emirshoots',
            });
          });
        renderTiles(picked);
      };

      if (INSTAGRAM_FEED_URL && INSTAGRAM_FEED_URL.trim() !== '') {
        fetch(INSTAGRAM_FEED_URL)
          .then((r) => (r.ok ? r.json() : Promise.reject()))
          .then((data) => {
            const list = Array.isArray(data) ? data : data.posts || data.data || [];
            const mapped = list
              .map((p) => ({
                src:
                  p.mediaUrl ||
                  p.media_url ||
                  p.thumbnailUrl ||
                  p.thumbnail_url ||
                  (p.sizes && p.sizes.medium && p.sizes.medium.mediaUrl) ||
                  '',
                href: p.permalink || 'https://instagram.com/emirshoots',
                alt: (p.caption || '@emirshoots').slice(0, 80),
              }))
              .filter((p) => p.src);
            if (mapped.length > 0) renderTiles(mapped);
            else renderFallback();
          })
          .catch(renderFallback);
      } else {
        renderFallback();
      }
    };

    initSpaceIntro3D();
    initPixelSportsCanvas();
    initDollyZoomHotspots();
    initStadiumSound();
    initContactForm();
    initInstagramWindow();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
