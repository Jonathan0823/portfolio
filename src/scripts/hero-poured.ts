const POURED_CLASS = 'hero-poured';

export function markHeroPoured(): void {
  document.documentElement.classList.add(POURED_CLASS);
}

export function whenHeroPoured(): Promise<void> {
  const root = document.documentElement;
  return new Promise((resolve) => {
    if (root.classList.contains(POURED_CLASS)) return resolve();
    const watch = new MutationObserver(() => {
      if (!root.classList.contains(POURED_CLASS)) return;
      watch.disconnect();
      resolve();
    });
    watch.observe(root, { attributes: true, attributeFilter: ['class'] });
  });
}
