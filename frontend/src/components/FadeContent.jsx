import { useEffect, useRef } from 'react';

// React Bits Fade Content's develop effect, adapted to native Web Animations.
// https://reactbits.dev/animations/fade-content
export function FadeContent({ children, className = '' }) {
  const ref = useRef(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = ref.current.animate?.([
      { opacity: 0.74, filter: 'grayscale(0.92) contrast(0.84)', transform: 'scale(1.035)' },
      { opacity: 1, filter: 'grayscale(0) contrast(1)', transform: 'scale(1)' },
    ], { duration: 760, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    return () => animation?.cancel();
  }, []);

  return <div className={className} ref={ref}>{children}</div>;
}
