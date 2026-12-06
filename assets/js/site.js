/**
 * Taieb l'Expert (taieb-lexpert.com) — Bilingual (FR LTR / AR RTL), Dual-Theme & Banner Video Controller
 * Themes: "terre-et-olivier" (light, default) | "terre-nocturne" (dark)
 */
(function () {
  "use strict";

  const STORAGE_THEME = "taieb_lexpert_theme";
  const STORAGE_LANG = "taieb_lexpert_lang";

  // Set your Back Office web application URL here once ready (e.g. "https://admin.taieb-lexpert.com")
  const BACK_OFFICE_URL = "/admin";

  const THEMES = {
    "terre-et-olivier": { fr: "Terre Nocturne", ar: "الليل الترابي", icon: "moon" },
    "terre-nocturne": { fr: "Terre et Olivier", ar: "أرض وزيتون", icon: "sun" }
  };

  function getInitialTheme() {
    const q = new URLSearchParams(window.location.search).get("theme");
    if (q === "terre-et-olivier" || q === "terre-nocturne") return q;
    try {
      const saved = localStorage.getItem(STORAGE_THEME);
      if (saved === "terre-et-olivier" || saved === "terre-nocturne") return saved;
    } catch (_) {}
    return "terre-et-olivier";
  }

  function getInitialLang() {
    const q = new URLSearchParams(window.location.search).get("lang");
    if (q === "fr" || q === "ar") return q;
    try {
      const saved = localStorage.getItem(STORAGE_LANG);
      if (saved === "fr" || saved === "ar") return saved;
    } catch (_) {}
    return "fr";
  }

  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem(STORAGE_THEME, theme); } catch (_) {}
    updateThemeButtons();
  }

  function updateVideoButtons() {
    const isAr = document.documentElement.lang === "ar";
    document.querySelectorAll("[data-video-toggle]").forEach((btn) => {
      const video = btn.closest(".olive-banner")?.querySelector(".olive-banner__video");
      if (!video) return;
      const paused = video.paused;
      const label = btn.querySelector(".video-toggle-label");
      if (label) {
        label.textContent = paused ? (isAr ? "تشغيل" : "Lecture") : (isAr ? "إيقاف" : "Pause");
      }
      btn.setAttribute("aria-pressed", String(paused));
    });
  }

  function setLang(lang) {
    const isAr = lang === "ar";
    document.documentElement.lang = isAr ? "ar" : "fr";
    document.documentElement.dir = isAr ? "rtl" : "ltr";
    try { localStorage.setItem(STORAGE_LANG, lang); } catch (_) {}

    document.querySelectorAll("[data-fr][data-ar]").forEach((el) => {
      el.textContent = isAr ? el.getAttribute("data-ar") : el.getAttribute("data-fr");
    });

    document.querySelectorAll("[data-ph-fr][data-ph-ar]").forEach((el) => {
      el.setAttribute("placeholder", isAr ? el.getAttribute("data-ph-ar") : el.getAttribute("data-ph-fr"));
    });

    document.querySelectorAll("[data-show-lang]").forEach((el) => {
      el.style.display = el.getAttribute("data-show-lang") === lang ? "" : "none";
    });

    const titleEl = document.querySelector("title");
    if (titleEl && titleEl.dataset.fr && titleEl.dataset.ar) {
      document.title = isAr ? titleEl.dataset.ar : titleEl.dataset.fr;
    }

    document.querySelectorAll("[data-set-lang]").forEach((btn) => {
      const active = btn.getAttribute("data-set-lang") === lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    document.querySelectorAll("[data-quick-lang]").forEach((btn) => {
      btn.textContent = isAr ? "FR" : "عربي";
      btn.setAttribute("aria-label", isAr ? "Passer en français" : "التبديل إلى العربية");
    });

    updateThemeButtons();
    updateVideoButtons();
  }

  function updateThemeButtons() {
    const theme = document.documentElement.getAttribute("data-theme") || "terre-et-olivier";
    const lang = document.documentElement.lang === "ar" ? "ar" : "fr";
    const nextMeta = THEMES[theme] || THEMES["terre-et-olivier"];

    document.querySelectorAll("[data-toggle-theme]").forEach((btn) => {
      const label = btn.querySelector(".theme-label-text");
      if (label) label.textContent = nextMeta[lang];
      const moon = btn.querySelector(".icon-moon");
      const sun = btn.querySelector(".icon-sun");
      if (moon) moon.style.display = nextMeta.icon === "moon" ? "block" : "none";
      if (sun) sun.style.display = nextMeta.icon === "sun" ? "block" : "none";
      btn.setAttribute("aria-label", nextMeta[lang]);
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    setTheme(getInitialTheme());
    setLang(getInitialLang());

    document.querySelectorAll("[data-set-lang]").forEach((btn) => {
      btn.addEventListener("click", () => setLang(btn.getAttribute("data-set-lang")));
    });

    document.querySelectorAll("[data-quick-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setLang(document.documentElement.lang === "ar" ? "fr" : "ar");
      });
    });

    document.querySelectorAll("[data-toggle-theme]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cur = document.documentElement.getAttribute("data-theme");
        setTheme(cur === "terre-nocturne" ? "terre-et-olivier" : "terre-nocturne");
      });
    });

    const menuBtn = document.querySelector("[data-mobile-menu]");
    const drawer = document.querySelector(".mobile-drawer");
    const backdrop = document.querySelector(".mobile-backdrop");
    if (menuBtn && drawer) {
      const iconOpen = menuBtn.querySelector(".icon-menu-open");
      const iconClose = menuBtn.querySelector(".icon-menu-close");
      const setDrawerOpen = (open) => {
        drawer.classList.toggle("is-open", open);
        if (backdrop) backdrop.classList.toggle("is-open", open);
        menuBtn.setAttribute("aria-expanded", String(open));
        if (iconOpen) iconOpen.style.display = open ? "none" : "block";
        if (iconClose) iconClose.style.display = open ? "block" : "none";
      };
      menuBtn.addEventListener("click", () => {
        setDrawerOpen(!drawer.classList.contains("is-open"));
      });
      if (backdrop) {
        backdrop.addEventListener("click", () => setDrawerOpen(false));
      }
      drawer.querySelectorAll("a.nav-link").forEach((a) => {
        a.addEventListener("click", () => setDrawerOpen(false));
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && drawer.classList.contains("is-open")) {
          setDrawerOpen(false);
        }
      });
    }

    // Back Office button: links directly once BACK_OFFICE_URL is set, otherwise shows sober notice modal
    const boModal = document.getElementById("backoffice-modal");
    const boLinks = document.querySelectorAll("[data-backoffice-link]");
    boLinks.forEach((el) => {
      if (BACK_OFFICE_URL) {
        el.setAttribute("href", BACK_OFFICE_URL);
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      } else {
        el.addEventListener("click", (e) => {
          e.preventDefault();
          if (drawer && drawer.classList.contains("is-open") && menuBtn) {
            menuBtn.click();
          }
          if (boModal) boModal.classList.add("is-open");
        });
      }
    });
    if (boModal) {
      boModal.addEventListener("click", (e) => {
        if (e.target === boModal || e.target.closest("[data-bo-close]")) {
          boModal.classList.remove("is-open");
        }
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && boModal.classList.contains("is-open")) {
          boModal.classList.remove("is-open");
        }
      });
    }

    // Background Banner Video Playback (muted, autoplay, respects prefers-reduced-motion)
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelectorAll(".olive-banner__video").forEach((video) => {
      video.muted = true;
      video.playsInline = true;
      if (reduced) {
        video.pause();
      } else {
        const p = video.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
    });

    document.querySelectorAll("[data-video-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const video = btn.closest(".olive-banner")?.querySelector(".olive-banner__video");
        if (!video) return;
        if (video.paused) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
        setTimeout(updateVideoButtons, 30);
      });
    });
    updateVideoButtons();

    const form = document.getElementById("expertise-contact-form");
    const feedback = document.getElementById("contact-feedback");
    if (form && feedback) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const isAr = document.documentElement.lang === "ar";
        const btn = form.querySelector('button[type="submit"]');
        const origText = btn ? btn.textContent : "";
        if (btn) {
          btn.disabled = true;
          btn.textContent = isAr ? "جاري الإرسال..." : "Envoi en cours...";
        }

        const fd = new FormData(form);
        const payload = {
          name: fd.get("name") || "",
          role: fd.get("role") || "",
          email: fd.get("email") || "",
          governorate: fd.get("governorate") || "",
          expertise_type: fd.get("expertise_type") || "",
          message: fd.get("message") || "",
          website: fd.get("website") || "",
          lang: isAr ? "ar" : "fr"
        };

        let sentViaApi = false;
        try {
          if (window.location.protocol.startsWith("http")) {
            const resp = await fetch("/api/contact", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload)
            });
            if (resp.ok) sentViaApi = true;
          }
        } catch (_) {}

        if (sentViaApi) {
          feedback.textContent = isAr
            ? "تم تسجيل طلبكم بنجاح. سيتولى المكتب التواصل معكم في أقرب الآجال."
            : "Votre demande a bien été transmise au cabinet. Nous vous répondrons dans les meilleurs délais.";
          feedback.classList.add("is-visible");
          form.reset();
        } else {
          // Graceful Day-1 fallback before Supabase/Resend env vars are configured on Vercel
          const subject = encodeURIComponent(
            `[taieb-lexpert.com] Demande d'expertise — ${payload.expertise_type || "Agriculture"} (${payload.name})`
          );
          const body = encodeURIComponent(
            `Nom : ${payload.name}\nQualité : ${payload.role}\nE-mail : ${payload.email}\nDélégation (Mahdia) : ${payload.governorate}\nObjet : ${payload.expertise_type}\n\n${payload.message}`
          );
          window.location.href = `mailto:taieb.jerbi@taieb-lexpert.com?subject=${subject}&body=${body}`;
          feedback.textContent = isAr
            ? "تم فتح تطبيق البريد الإلكتروني لإرسال طلبكم مباشرة إلى taieb.jerbi@taieb-lexpert.com."
            : "Votre messagerie a été ouverte pour transmettre votre demande à taieb.jerbi@taieb-lexpert.com.";
          feedback.classList.add("is-visible");
        }

        if (btn) {
          btn.disabled = false;
          btn.textContent = origText;
        }
      });
    }

    // Official Gazette PDF Document Viewer (accreditation.html)
    const viewer = document.getElementById("jort-pdf-viewer");
    if (viewer) {
      let mode = "all"; // "all" (smooth multi-page continuous) or "single"
      let activePage = 1;
      const sheets = Array.from(viewer.querySelectorAll(".pdf-sheet"));
      const total = sheets.length;
      const indicator = viewer.querySelector("[data-pdf-indicator]");
      const pageBtns = Array.from(viewer.querySelectorAll("[data-pdf-goto]"));
      const modeBtn = viewer.querySelector("[data-pdf-mode]");
      const zoomBtn = viewer.querySelector("[data-pdf-zoom]");

      const syncPdf = () => {
        const isAr = document.documentElement.lang === "ar";
        sheets.forEach((s, idx) => {
          s.style.display = (mode === "all" || idx + 1 === activePage) ? "" : "none";
        });
        pageBtns.forEach((b) => {
          const n = Number(b.getAttribute("data-pdf-goto"));
          b.classList.toggle("is-active", mode === "single" && n === activePage);
        });
        if (indicator) {
          indicator.textContent = mode === "all"
            ? (isAr ? `6 صفحات` : `6 pages`)
            : (isAr ? `صفحة ${activePage} / ${total}` : `Page ${activePage} / ${total}`);
        }
        if (modeBtn) {
          modeBtn.textContent = mode === "all"
            ? (isAr ? "صفحة بصفحة" : "Page par page")
            : (isAr ? "عرض جميع الصفحات" : "Vue continue");
        }
        if (zoomBtn) {
          const z = viewer.classList.contains("is-zoomed");
          zoomBtn.textContent = z ? (isAr ? "تصغير" : "100%") : (isAr ? "تكبير" : "Zoom +");
        }
      };

      viewer.querySelector("[data-pdf-prev]")?.addEventListener("click", () => {
        mode = "single";
        activePage = activePage > 1 ? activePage - 1 : total;
        syncPdf();
      });
      viewer.querySelector("[data-pdf-next]")?.addEventListener("click", () => {
        mode = "single";
        activePage = activePage < total ? activePage + 1 : 1;
        syncPdf();
      });
      pageBtns.forEach((b) => {
        b.addEventListener("click", () => {
          const n = Number(b.getAttribute("data-pdf-goto"));
          if (mode === "all") {
            sheets[n - 1]?.scrollIntoView({ behavior: "smooth", block: "start" });
          } else {
            activePage = n;
            syncPdf();
          }
        });
      });
      modeBtn?.addEventListener("click", () => {
        mode = mode === "all" ? "single" : "all";
        syncPdf();
      });
      zoomBtn?.addEventListener("click", () => {
        viewer.classList.toggle("is-zoomed");
        syncPdf();
      });
      document.querySelectorAll("[data-set-lang]").forEach((btn) => {
        btn.addEventListener("click", () => setTimeout(syncPdf, 10));
      });
      syncPdf();
    }
  });
})();
