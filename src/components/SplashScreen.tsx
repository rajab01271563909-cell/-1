import { useEffect } from 'react';

interface SplashScreenProps {
  onComplete: () => void;
}

export default function SplashScreen({ onComplete }: SplashScreenProps) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-white select-none"
      aria-label="شاشة بدء YOU & ME"
    >
      <img
        src="/assets/aistudio/1796913136771_3448323d.png"
        alt="YOU & ME"
        className="h-28 w-28 object-contain select-none pointer-events-none"
        draggable={false}
      />
    </div>
  );
}
