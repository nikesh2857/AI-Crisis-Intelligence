import { useEffect, useRef } from "react";

/**
 * Observes [data-reveal] descendants and adds .reveal-visible when they enter the viewport.
 */
export function useRevealOnScroll(deps = []) {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const els = root.querySelectorAll("[data-reveal]:not(.reveal-visible)");
    if (!els.length) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      root.querySelectorAll("[data-reveal]").forEach((el) => el.classList.add("reveal-visible"));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("reveal-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );

    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, deps);

  return rootRef;
}
