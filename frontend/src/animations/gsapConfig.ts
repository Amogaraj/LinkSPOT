import {
  gsap,
  ScrollTrigger,
  Flip,
  SplitText,
  ScrollToPlugin,
  Observer,
  CustomEase,
} from 'gsap/all';

let registered = false;

export function registerGsapPlugins(): void {
  if (registered) return;
  gsap.registerPlugin(
    ScrollTrigger,
    Flip,
    SplitText,
    ScrollToPlugin,
    Observer,
    CustomEase
  );

  CustomEase.create('linkspot.out', 'M0,0 C0.16,1 0.3,1 1,1');
  CustomEase.create('linkspot.inOut', 'M0,0 C0.65,0 0.35,1 1,1');

  gsap.defaults({
    ease: 'linkspot.out',
    duration: 0.65,
  });

  registered = true;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

registerGsapPlugins();

export { gsap, ScrollTrigger, Flip, SplitText, ScrollToPlugin, Observer, CustomEase };
