'use client';

import { useEffect } from 'react';

export function CompanyScrollEffects() {
  useEffect(() => {
    const page = document.querySelector<HTMLElement>('.company-page');
    if (!page) return;

    const targets = Array.from(page.querySelectorAll<HTMLElement>('[data-company-reveal]'));
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !('IntersectionObserver' in window)
    ) {
      targets.forEach((target) => target.classList.add('is-revealed'));
      return;
    }

    page.classList.add('company-motion-enabled');
    const observer = new IntersectionObserver(
      (entries, currentObserver) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          currentObserver.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    );

    targets.forEach((target, index) => {
      target.style.setProperty('--company-motion-delay', `${(index % 4) * 70}ms`);
      observer.observe(target);
    });

    return () => {
      observer.disconnect();
      page.classList.remove('company-motion-enabled');
      targets.forEach((target) => target.style.removeProperty('--company-motion-delay'));
    };
  }, []);

  return null;
}
