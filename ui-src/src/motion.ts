/** Whether the page may move, for watane F-LOOK-3 (design/TECHNICAL.md section 6; FUNCTIONAL 2.6). */
export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
