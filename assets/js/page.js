/* Everything that isn't a demo: headings, header, menu, colour choice, contact button. */
(() => {
    const root = document.documentElement;

    /* Headings. Handjet is drawn with dots, and its letters keep their width at any weight,
       so each one can swell on its own without pushing the others around. */
    const headings = [...document.querySelectorAll('[data-live]')].map(element => {
        const breaks = (element.dataset.break || '').split(' ').map(Number);
        const text = element.textContent.replace(/[ \n\t]+/g, ' ').trim();
        const spoken = document.createElement('span');
        spoken.className = 'sr-only';
        spoken.textContent = text;
        const visual = document.createElement('span');
        visual.setAttribute('aria-hidden', 'true');
        const letters = [];
        text.split(' ').forEach((word, w) => {
            if (w) visual.append(breaks.includes(w) ? document.createElement('br') : ' ');
            const group = visual.appendChild(document.createElement('span'));
            group.className = 'word';
            for (const character of word) {
                const letter = group.appendChild(document.createElement('span'));
                letter.className = 'letter';
                letter.textContent = character;
                letter.style.setProperty('--i', letters.length);
                letters.push({ element: letter, now: 0, goal: 0, level: 0, x: 0, y: 0 });
            }
        });
        element.replaceChildren(spoken, visual);
        return { element, letters, visible: false };
    });

    const REACH = 150;
    const LEVELS = 20;   // letters share a fixed set of weights, because the browser prepares each new weight as its own font
    let frame = 0;
    let pointer = null;

    function measure(heading) {
        for (const letter of heading.letters) {
            const box = letter.element.getBoundingClientRect();
            letter.x = box.left + box.width / 2 + scrollX;
            letter.y = box.top + box.height / 2 + scrollY;
        }
    }

    function step() {
        let moving = false;
        for (const heading of headings) {
            if (!heading.visible) continue;
            for (const letter of heading.letters) {
                let goal = letter.goal;
                if (pointer) {
                    const distance = Math.hypot(letter.x - pointer.x, letter.y - pointer.y);
                    if (distance < REACH) goal = Math.max(goal, Math.min(1, 1.35 * (1 - distance / REACH) ** 1.5));
                }
                const next = letter.now + (goal - letter.now) * (goal > letter.now ? .34 : .09);
                if (Math.abs(next - letter.now) > .002) {
                    letter.now = next;
                    moving = true;
                } else if (letter.now !== goal) {
                    letter.now = goal;
                } else {
                    continue;
                }
                const level = Math.round(letter.now * LEVELS);
                if (level === letter.level) continue;
                letter.level = level;
                letter.element.style.setProperty('--a', level / LEVELS);
            }
        }
        frame = moving ? requestAnimationFrame(step) : 0;
    }
    const wake = () => { frame ||= requestAnimationFrame(step); };

    /** One pass of heat through a heading, letter by letter. */
    function scan({ letters }) {
        letters.forEach((letter, i) => {
            setTimeout(() => { letter.goal = 1; wake(); }, i * 34);
            setTimeout(() => { letter.goal = 0; wake(); }, i * 34 + 150);
        });
    }

    if (!site.still) {
        const watcher = new IntersectionObserver(entries => {
            for (const entry of entries) {
                const heading = headings.find(({ element }) => element === entry.target);
                heading.visible = entry.isIntersecting;
                if (!entry.isIntersecting) continue;
                measure(heading);
                if (!heading.scanned && heading.element.tagName !== 'H1') scan(heading);
                heading.scanned = true;
            }
        }, { rootMargin: '-8% 0px -12% 0px', threshold: .2 });
        headings.forEach(({ element }) => watcher.observe(element));

        addEventListener('pointermove', event => {
            if (event.pointerType === 'touch') return;
            pointer = { x: event.clientX + scrollX, y: event.clientY + scrollY };
            // Sticky headings move as the page scrolls, so their positions are read fresh.
            headings.forEach(heading => { if (heading.visible) measure(heading); });
            wake();
        }, { passive: true });
        document.addEventListener('pointerleave', () => { pointer = null; wake(); });
        addEventListener('scroll', () => { pointer = null; wake(); }, { passive: true });
    }

    // The main heading fills in from hairline to bold once its font is ready.
    const title = document.querySelector('h1');
    const fontReady = document.fonts?.load ? document.fonts.load('540 60px Handjet') : Promise.resolve();
    Promise.race([fontReady, new Promise(resolve => setTimeout(resolve, 1200))]).catch(() => {}).then(() => {
        requestAnimationFrame(() => {
            title.classList.add('filling');
            title.classList.remove('thin');
            setTimeout(() => title.classList.remove('filling'), 1700);
        });
    });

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
