import { useEffect, useRef, useState } from 'react';

export interface StageSize {
  w: number;
  h: number;
}

/**
 * Подгоняет сцену 16:9 под доступное место (контейнер должен быть position:relative
 * и иметь заданные размеры). Возвращает размеры сцены в пикселях.
 */
export function useStageSize(aspect = 16 / 9) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<StageSize>({ w: 0, h: 0 });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const w = Math.floor(Math.min(rect.width, rect.height * aspect));
      const h = Math.floor(w / aspect);
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('orientationchange', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('orientationchange', update);
    };
  }, [aspect]);

  return { wrapRef, size };
}
