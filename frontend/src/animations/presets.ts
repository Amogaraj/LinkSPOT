import { gsap, ScrollTrigger, SplitText, prefersReducedMotion } from './gsapConfig';

export function animatePageEnter(container: HTMLElement): gsap.core.Timeline | null {
  if (prefersReducedMotion()) return null;
  const tl = gsap.timeline();
  tl.fromTo(
    container,
    { opacity: 0, y: 14 },
    { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out', clearProps: 'transform' }
  );
  return tl;
}

export function animateHeroHeading(element: HTMLElement): gsap.core.Tween | null {
  if (prefersReducedMotion()) return null;
  const split = new SplitText(element, { type: 'words,chars' });
  return gsap.from(split.words, {
    y: 28,
    opacity: 0,
    duration: 0.7,
    stagger: 0.045,
    ease: 'power3.out',
    clearProps: 'transform',
  });
}

export function animateStaggerCards(
  targets: gsap.TweenTarget,
  triggerElement?: HTMLElement | null
): gsap.core.Tween | null {
  if (prefersReducedMotion()) return null;
  return gsap.fromTo(
    targets,
    { y: 20, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: 0.5,
      stagger: 0.06,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
      ...(triggerElement
        ? {
            scrollTrigger: {
              trigger: triggerElement,
              start: 'top 88%',
              once: true,
            },
          }
        : {}),
    }
  );
}

export function animateDropdownOpen(panel: HTMLElement): gsap.core.Tween | null {
  if (prefersReducedMotion()) return null;
  return gsap.fromTo(
    panel,
    { opacity: 0, y: -8, scale: 0.97 },
    {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: 0.22,
      ease: 'power2.out',
      clearProps: 'transform',
    }
  );
}

export function animateMobileMenu(panel: HTMLElement, open: boolean): gsap.core.Tween | null {
  if (prefersReducedMotion()) return null;
  if (open) {
    return gsap.fromTo(
      panel,
      { opacity: 0, y: -12 },
      { opacity: 1, y: 0, duration: 0.28, ease: 'power3.out', clearProps: 'transform' }
    );
  }
  return gsap.to(panel, {
    opacity: 0,
    y: -10,
    duration: 0.2,
    ease: 'power2.in',
  });
}

export function refreshScrollTriggers(): void {
  ScrollTrigger.refresh();
}
