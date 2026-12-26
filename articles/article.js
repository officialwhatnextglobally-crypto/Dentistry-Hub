// Shared by every article: the phone menu and the contents list.
{
  const header = document.getElementById('siteHeader'), toggle = document.getElementById('navToggle');
  const setOpen = open => { header.classList.toggle('nav-open', open); toggle.setAttribute('aria-expanded', open); toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); };
  toggle.addEventListener('click', () => setOpen(!header.classList.contains('nav-open')));
  document.getElementById('navLinks').addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });

  // Contents list: open beside the text on wide screens, closed above it on small ones
  const toc = document.querySelector('.toc'), wide = matchMedia('(min-width:1001px)');
  const fit = () => { toc.open = wide.matches; };
  fit(); wide.addEventListener('change', fit);
  toc.querySelector('summary').addEventListener('click', e => { if (wide.matches) e.preventDefault(); });
  const links = [...toc.querySelectorAll('a')], heads = links.map(a => document.querySelector(a.hash));
  const mark = () => {
    let now = 0;
    heads.forEach((h, i) => { if (h.getBoundingClientRect().top < 160) now = i; });
    links.forEach((a, i) => i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  mark(); addEventListener('scroll', mark, { passive: true });
}
