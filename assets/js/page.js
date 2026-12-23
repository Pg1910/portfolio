/* The rest of the page: header, menu, colour choice, contact button. */
(() => {
    const root = document.documentElement;

    /* Header: colours, progress, menu */
    const map = document.getElementById('map');
    map.value = root.dataset.map;
    map.addEventListener('change', () => {
        try { localStorage.setItem('map', map.value); localStorage.removeItem('theme'); } catch (error) { /* storage is blocked */ }
        const apply = () => site.setMap(map.value);
        // The new colours sweep across the page, one column of cells at a time.
        if (site.still || !document.startViewTransition) apply(); else document.startViewTransition(apply);
    });

    const animate = document.getElementById('animate');
    animate.lastElementChild.textContent = site.still ? 'False' : 'True';
    function setAnimate(on) {
        try {
            localStorage.setItem('animate', String(on));
        } catch (error) {
            return;
        }
        location.reload();   // every demo starts again with the new setting
    }
    animate.addEventListener('click', () => setAnimate(site.still));
    const stillNote = document.getElementById('still-note');
    stillNote.hidden = !site.still || !matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('kernel-hint').hidden = !stillNote.hidden;
    stillNote.querySelector('button').addEventListener('click', () => setAnimate(true));

    const progress = document.querySelector('.progress');
    const track = () => progress.style.setProperty('--p', site.clamp(scrollY / Math.max(1, root.scrollHeight - innerHeight), 0, 1).toFixed(4));
    addEventListener('scroll', track, { passive: true });
    addEventListener('resize', track);
    track();

    const toggle = document.querySelector('.menu-toggle');
    const nav = document.getElementById('site-nav');
    function setMenu(open) {
        nav.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.textContent = open ? 'Close' : 'Menu';
    }
    toggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
    nav.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
    document.addEventListener('click', event => { if (!event.target.closest('.site-header')) setMenu(false); });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && nav.classList.contains('open')) {
            setMenu(false);
            toggle.focus();
        }
    });

    const links = [...nav.querySelectorAll('a[href^="#"]')];
    const spy = new IntersectionObserver(entries => {
        for (const entry of entries) {
            const link = links.find(({ hash }) => hash === `#${entry.target.id}`);
            if (entry.isIntersecting) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        }
    }, { rootMargin: '-45% 0px -54% 0px' });
    links.forEach(({ hash }) => spy.observe(document.querySelector(hash)));

    /* Newest roles are the hottest. */
    const roles = [...document.querySelectorAll('.roles li')];
    const paintRoles = () => roles.forEach((role, i) => role.style.setProperty('--heat', site.heat(1 - i / roles.length)));
    site.onMap(paintRoles);
    paintRoles();

    /* Contact */
    const copy = document.getElementById('copy-email');
    copy.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(copy.dataset.email);
            copy.textContent = 'Address copied';
        } catch (error) {
            getSelection().selectAllChildren(document.querySelector('.email a'));
            copy.textContent = 'Selected. Now copy it';
        }
        setTimeout(() => { copy.textContent = 'Copy address'; }, 2400);
    });

    document.getElementById('year').textContent = new Date().getFullYear();
})();
