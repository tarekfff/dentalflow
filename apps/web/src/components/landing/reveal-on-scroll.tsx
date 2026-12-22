"use client";

import { useEffect } from "react";

/**
 * Brings every [data-reveal] element in as it scrolls into view (styles in landing.css).
 * Only what is still below the screen gets hidden, and only from here, so the page is
 * complete without JavaScript, for search engines and for people who prefer less motion.
 */
export function RevealOnScroll() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue;
          (target as HTMLElement).dataset.reveal = "shown";
          observer.unobserve(target);
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );

    const waiting = [...document.querySelectorAll<HTMLElement>("[data-reveal]")].filter(
      (element) => element.getBoundingClientRect().top > innerHeight * 0.88,
    );
    for (const element of waiting) {
      element.dataset.reveal = "hidden";
      observer.observe(element);
    }

    return () => {
      observer.disconnect();
      for (const element of waiting) element.dataset.reveal = "";
    };
  }, []);

  return null;
}
