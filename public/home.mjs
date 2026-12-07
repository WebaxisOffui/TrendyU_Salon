const track = document.querySelector('.work-track');

if (track) {
  const controls = document.querySelector('.work-controls');
  const [previous, next] = controls.querySelectorAll('button');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function sync() {
    const limit = track.scrollWidth - track.clientWidth;
    controls.hidden = limit < 2;
    previous.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft >= limit - 2;
  }

  function move(direction) {
    const limit = track.scrollWidth - track.clientWidth;
    const stops = Array.from(track.children, slide => Math.min(slide.offsetLeft, limit));
    const position = direction > 0
      ? stops.find(x => x > track.scrollLeft + 2)
      : stops.reverse().find(x => x < track.scrollLeft - 2);
    if (position !== undefined) {
      track.scrollTo({left: position, behavior: reducedMotion.matches ? 'instant' : 'smooth'});
    }
  }

  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  track.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  track.addEventListener('scroll', sync, {passive: true});
  track.addEventListener('load', sync, true);
  new ResizeObserver(sync).observe(track);
  sync();
}
