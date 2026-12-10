const LINE = 'rgba(255, 255, 255, 0.3)';

export interface GridLayer {
  fit(cell: number): void;
  remove(): void;
}

export function gridLayer(canvas: HTMLCanvasElement): GridLayer {
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.setAttribute('data-px', 'grid');
  canvas.parentElement!.appendChild(layer);
  return {
    fit(cell) {
      const stops = `${LINE} 0 1px, transparent 1px ${cell}px`;
      layer.style.cssText = `${canvas.style.cssText};background-image:repeating-linear-gradient(to right, ${stops}),repeating-linear-gradient(to bottom, ${stops})`;
    },
    remove: () => layer.remove(),
  };
}
