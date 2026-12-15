/* ==========================================================================
   Mura Bakmi & Kopi — Modern Interactions & Smooth Animations
   ========================================================================== */

(() => {
  const prefersReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Enable reveal styles only when JS runs and motion is allowed
  if (!prefersReducedMotion()) {
    document.documentElement.classList.add("js-ready");
  }

  // Probe discrete display transition support (for Firefox/Safari dialog exit fallback)
  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (
      !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
      !document.body
    ) {
      return false;
    }
    const probe = document.createElement("div");
    probe.style.cssText =
      "transition: display 1s allow-discrete !important; display: block;";
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = "none";
    supportsDisplayTransition = getComputedStyle(probe).display === "block";
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return window.CSS?.supports?.("overlay", "auto") && canTransitionDisplay();
  }

  async function closeTopLayer(dialog) {
    if (!dialog.open) return;

    if (!supportsTopLayerExit()) {
      dialog.setAttribute("data-closing", "");
      const animations = dialog.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((resolve) => setTimeout(resolve, 600)),
        ]);
      }
      if (!dialog.hasAttribute("data-closing")) return;
      dialog.removeAttribute("data-closing");
    }

    dialog.close();
  }

  document.addEventListener("DOMContentLoaded", () => {
    // 1. Scroll Progress Bar Fallback (only if native CSS scroll-timeline is unsupported)
    const progressEl = document.getElementById("scroll-progress");
    const hasNativeScrollTimeline = window.CSS?.supports?.(
      "animation-timeline",
      "scroll()"
    );

    if (progressEl && !hasNativeScrollTimeline && !prefersReducedMotion()) {
      const updateProgress = () => {
        const scrollable =
          document.documentElement.scrollHeight - window.innerHeight;
        const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
        progressEl.style.transform = `scaleX(${ratio})`;
      };
      updateProgress();
      window.addEventListener("scroll", updateProgress, { passive: true });
    }

    // 2. Sticky Glass Header State & Back-to-Top Button
    const siteHeader = document.getElementById("site-header");
    const backToTop = document.getElementById("back-to-top");

    const onScrollChrome = () => {
      const y = window.scrollY;
      siteHeader?.classList.toggle("site-header--scrolled", y > 24);
      backToTop?.classList.toggle("is-visible", y > 520);
    };

    onScrollChrome();
    window.addEventListener("scroll", onScrollChrome, { passive: true });

    backToTop?.addEventListener("click", () => {
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    });

    // 3. Navbar Active Link Scrollspy
    const navLinks = Array.from(
      document.querySelectorAll('.navbar__link[href^="#"]')
    );
    const trackedSections = navLinks
      .map((link) => {
        const target = document.querySelector(link.getAttribute("href"));
        return target ? { link, target } : null;
      })
      .filter(Boolean);

    if (trackedSections.length > 0 && "IntersectionObserver" in window) {
      const spyObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            trackedSections.forEach(({ link, target }) => {
              const isMatch = target === entry.target;
              link.classList.toggle("navbar__link--active", isMatch);
              if (isMatch) {
                link.setAttribute("aria-current", "location");
              } else {
                link.removeAttribute("aria-current");
              }
            });
          });
        },
        { rootMargin: "-35% 0px -55% 0px", threshold: 0 }
      );

      trackedSections.forEach(({ target }) => spyObserver.observe(target));
    }

    // 4. Staggered Scroll-Reveal Animations
    const revealEls = document.querySelectorAll("[data-reveal]");
    if (revealEls.length > 0) {
      if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
        revealEls.forEach((el) => el.classList.add("is-visible"));
      } else {
        const revealObserver = new IntersectionObserver(
          (entries, observer) => {
            entries.forEach((entry) => {
              if (!entry.isIntersecting) return;
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            });
          },
          { rootMargin: "0px 0px -60px 0px", threshold: 0.1 }
        );

        revealEls.forEach((el) => revealObserver.observe(el));
      }
    }

    // 5. Menu Category Filters + Sliding Pill Indicator + Staggered Card Transition
    const filterContainer = document.querySelector(".menu-filters");
    const filterIndicator = document.querySelector(".menu-filters__indicator");
    const filterButtons = Array.from(document.querySelectorAll(".menu-filter"));
    const menuCards = Array.from(document.querySelectorAll(".menu-card"));
    const menuCount = document.getElementById("menu-count");

    const moveIndicator = (activeBtn) => {
      if (!filterContainer || !filterIndicator || !activeBtn) return;
      filterContainer.classList.add("has-indicator");
      filterIndicator.style.width = `${activeBtn.offsetWidth}px`;
      filterIndicator.style.height = `${activeBtn.offsetHeight}px`;
      filterIndicator.style.transform = `translate3d(${activeBtn.offsetLeft}px, ${activeBtn.offsetTop}px, 0)`;
      filterIndicator.style.opacity = "1";
    };

    const activeFilterBtn =
      filterButtons.find((btn) => btn.classList.contains("menu-filter--active")) ||
      filterButtons[0];

    if (activeFilterBtn) {
      requestAnimationFrame(() => moveIndicator(activeFilterBtn));
      window.addEventListener("resize", () => {
        const current = filterButtons.find((b) =>
          b.classList.contains("menu-filter--active")
        );
        if (current) moveIndicator(current);
      });
    }

    filterButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const selectedCategory = button.dataset.filter;

        filterButtons.forEach((btn) => {
          const isActive = btn === button;
          btn.classList.toggle("menu-filter--active", isActive);
          btn.setAttribute("aria-pressed", String(isActive));
        });

        moveIndicator(button);

        let visibleIndex = 0;
        menuCards.forEach((card) => {
          const categories = (card.dataset.category || "").split(" ");
          const isVisible =
            selectedCategory === "semua" || categories.includes(selectedCategory);

          card.classList.remove("menu-card--entering");
          card.hidden = !isVisible;

          if (isVisible) {
            // Make sure revealed state is active even if user filtered before scrolling
            card.classList.add("is-visible");
            if (!prefersReducedMotion()) {
              card.style.setProperty("--enter-delay", `${visibleIndex * 45}ms`);
              void card.offsetWidth;
              card.classList.add("menu-card--entering");
            }
            visibleIndex += 1;
          }
        });

        if (menuCount) {
          menuCount.textContent = `Menampilkan ${visibleIndex} menu pilihan`;
        }
      });
    });

    // 6. Animated Rating Number Count-Up (Google Reviews)
    const counters = document.querySelectorAll("[data-count-target]");
    if (counters.length > 0 && !prefersReducedMotion() && "IntersectionObserver" in window) {
      const animateCounter = (el) => {
        const target = parseFloat(el.dataset.countTarget || "0");
        const decimals = parseInt(el.dataset.countDecimals || "0", 10);
        const duration = 1100;
        const start = performance.now();

        const tick = (now) => {
          const elapsed = now - start;
          const progress = Math.min(1, elapsed / duration);
          // Ease-out cubic
          const eased = 1 - Math.pow(1 - progress, 3);
          const current = target * eased;
          el.textContent =
            decimals > 0 ? current.toFixed(decimals) : Math.round(current).toString();

          if (progress < 1) {
            requestAnimationFrame(tick);
          } else {
            el.textContent =
              decimals > 0 ? target.toFixed(decimals) : Math.round(target).toString();
          }
        };

        requestAnimationFrame(tick);
      };

      const counterObserver = new IntersectionObserver(
        (entries, observer) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            animateCounter(entry.target);
            observer.unobserve(entry.target);
          });
        },
        { threshold: 0.4 }
      );

      counters.forEach((el) => counterObserver.observe(el));
    }

    // 7. Modal Detail Merchandise (Top-Layer Animation + WA Deep Link)
    const merchModal = document.getElementById("merch-modal");
    const merchButtons = document.querySelectorAll("[data-merch-title]");

    if (merchModal) {
      const modalImg = document.getElementById("merch-modal-image");
      const modalTitle = document.getElementById("merch-modal-title");
      const modalDesc = document.getElementById("merch-modal-desc");
      const modalPrice = document.getElementById("merch-modal-price");
      const modalWa = document.getElementById("merch-modal-wa");
      const closeBtns = merchModal.querySelectorAll("[data-close-modal]");

      merchButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
          const title = btn.dataset.merchTitle || "";
          const desc = btn.dataset.merchDesc || "";
          const price = btn.dataset.merchPrice || "";
          const image = btn.dataset.merchImage || "";

          modalImg.src = image;
          modalImg.alt = title;
          modalTitle.textContent = title;
          modalDesc.textContent = desc;
          modalPrice.textContent = price;

          if (modalWa) {
            const waText = encodeURIComponent(
              `Halo Mura Bakmi & Kopi, saya ingin bertanya mengenai merchandise ${title} (${price}).`
            );
            modalWa.href = `https://wa.me/6285371003083?text=${waText}`;
          }

          merchModal.removeAttribute("data-closing");
          merchModal.showModal();
        });
      });

      closeBtns.forEach((btn) => {
        btn.addEventListener("click", () => closeTopLayer(merchModal));
      });

      merchModal.addEventListener("click", (event) => {
        if (event.target === merchModal) {
          closeTopLayer(merchModal);
        }
      });

      merchModal.addEventListener("cancel", (event) => {
        event.preventDefault();
        closeTopLayer(merchModal);
      });
    }

    // 8. Form Hubungi Kami
    const contactForm = document.getElementById("contact-form");
    const contactStatus = document.getElementById("contact-status");

    contactForm?.addEventListener("submit", (event) => {
      event.preventDefault();
      if (contactStatus) {
        contactStatus.textContent =
          "Terima kasih! Pesan Anda telah kami terima dan akan segera kami balas.";
      }
      contactForm.reset();
    });
  });
})();
