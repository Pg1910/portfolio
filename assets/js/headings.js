/* Headings, the way a model gets them: as cells. Each one arrives coarse and sharpens into type,
   and turns back into cells around the pointer. The real text stays in the page underneath. */
(() => {
    const DOT = 2;                  // the canvas has one pixel for every 2 x 2 on the page
    const BLOCK = 8;                // blocks of 8 x 8 dots change resolution together
    const CELLS = [1, 2, 4, 8];     // how many dots wide a block's cells are, from fine to coarse
    const BLEED = 8;                // room around the text for tails and accents
    const REACH = 74;               // how far from the pointer the cells spread
    const ARRIVE = 760, COOL = 560; // ms to sharpen, on arrival and after the pointer leaves

    const title = document.querySelector('h1');
    if (site.still) {
        title.classList.remove('waiting');
        return;
    }

    const random = site.random(5);
    const colour = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    function rgb(value) {
        colour.clearRect(0, 0, 1, 1);
        colour.fillStyle = value;
        colour.fillRect(0, 0, 1, 1);
        return colour.getImageData(0, 0, 1, 1).data;
    }
    /** The solid colour behind an element. */
    function backdrop(element) {
        for (let node = element; node; node = node.parentElement) {
            const found = rgb(getComputedStyle(node).backgroundColor);
            if (found[3] === 255) return found;
        }
        return [255, 255, 255, 255];
    }

    const headings = [...document.querySelectorAll('[data-live]')].map(element => {
        const canvas = document.createElement('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        return { element, canvas, context: canvas.getContext('2d'), state: 'new', visible: false, warm: false, width: 0 };
    });

    /** Redraw the heading's words off screen, exactly where the page put them, and average them into cells. */
    function read(heading) {
        const { element, canvas } = heading;
        const box = element.getBoundingClientRect();
        if (!box.width) return false;
        const style = getComputedStyle(element);
        const size = parseFloat(style.fontSize);
        heading.columns = Math.ceil((box.width + BLEED * 2) / DOT / BLOCK);
        heading.rows = Math.ceil((box.height + BLEED * 2) / DOT / BLOCK);
        const width = heading.columns * BLOCK, height = heading.rows * BLOCK;
        const page = document.createElement('canvas');
        page.width = width;
        page.height = height;
        const pen = page.getContext('2d', { willReadFrequently: true });
        pen.font = `${style.fontWeight} ${size / DOT}px ${style.fontFamily}`;
        if ('letterSpacing' in pen) pen.letterSpacing = `${parseFloat(style.letterSpacing) / DOT || 0}px`;
        const rise = pen.measureText('H').fontBoundingBoxAscent * DOT;
        const range = document.createRange();
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            for (const match of walker.currentNode.data.matchAll(/[^\s\u00a0]+/g)) {
                range.setStart(walker.currentNode, match.index);
                range.setEnd(walker.currentNode, match.index + match[0].length);
                const word = range.getBoundingClientRect();
                const natural = pen.measureText(match[0]).width * DOT;
                pen.setTransform(word.width / natural || 1, 0, 0, 1, (word.left - box.left + BLEED) / DOT, 0);
                pen.fillText(match[0], 0, (word.top - box.top + BLEED + rise) / DOT);
            }
        }
        const pixels = pen.getImageData(0, 0, width, height).data;
        let fine = new Float32Array(width * height);
        for (let i = 0; i < fine.length; i++) fine[i] = pixels[i * 4 + 3] / 255;
        heading.cover = CELLS.map(cell => {
            const across = width / cell, down = height / cell;
            const cover = new Float32Array(across * down);
            for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) cover[(y / cell | 0) * across + (x / cell | 0)] += fine[y * width + x];
            for (let i = 0; i < cover.length; i++) cover[i] /= cell * cell;
            return cover;
        });
        canvas.width = width;
        canvas.height = height;
        canvas.style.cssText = `left:${-BLEED}px;top:${-BLEED}px;width:${width * DOT}px;height:${height * DOT}px`;
        if (!canvas.isConnected) element.append(canvas);
        heading.image = heading.context.createImageData(width, height);
        const blocks = heading.columns * heading.rows;
        if (heading.heat?.length !== blocks) {
            heading.heat = new Float32Array(blocks).fill(heading.state === 'done' ? 0 : 1);
            heading.drawn = new Float32Array(blocks).fill(-1);
            heading.jitter = Float32Array.from({ length: blocks }, random);
        } else {
            heading.drawn.fill(-1);
        }
        heading.width = box.width;
        dress(heading);
        return true;
    }

    /** Pick up the colours of the text and of whatever is behind it. */
    function dress(heading) {
        heading.back = backdrop(heading.element);
        heading.ink = rgb(getComputedStyle(heading.element.parentElement).color);
        heading.flip = Boolean(heading.element.closest('.contact'));   // there the page is at the hot end of the map
        heading.drawn?.fill(-1);
    }

    function paint(heading) {
        const { columns, rows, heat, drawn, jitter, cover, image, back, ink, flip } = heading;
        const { data, width } = image;
        const { lut } = site;
        let changed = false;
        for (let block = 0; block < heat.length; block++) {
            const warm = heat[block];
            const shade = Math.round(warm * 24) / 24;
            if (drawn[block] === shade) continue;
            drawn[block] = shade;
            changed = true;
            const left = block % columns * BLOCK, top = (block / columns | 0) * BLOCK;
            // Neighbouring blocks don't all switch at the same moment, so the edge between sizes breaks up.
            const level = Math.min(CELLS.length - 1, Math.floor(warm * CELLS.length + (jitter[block] - .5) * .7));
            if (shade === 0) {
                for (let y = 0; y < BLOCK; y++) for (let x = 0; x < BLOCK; x++) data[((top + y) * width + left + x) * 4 + 3] = 0;
                continue;
            }
            const cell = CELLS[Math.max(0, level)];
            const values = cover[Math.max(0, level)];
            const across = width / cell;
            const mix = Math.min(1, warm * 1.7);
            for (let y = 0; y < BLOCK; y++) {
                for (let x = 0; x < BLOCK; x++) {
                    const value = values[((top + y) / cell | 0) * across + ((left + x) / cell | 0)];
                    const at = ((top + y) * width + left + x) * 4;
                    const hot = Math.round((flip ? 1 - value : value) * 255) * 3;
                    const keep = value < .025 ? 0 : mix;
                    for (let c = 0; c < 3; c++) {
                        const plain = back[c] + (ink[c] - back[c]) * value;
                        data[at + c] = plain + (lut[hot + c] - plain) * keep;
                    }
                    data[at + 3] = 255;
                }
            }
        }
        if (changed) heading.context.putImageData(image, 0, 0);
    }

    /* Motion */
    let pointer = null;
    let frame = 0, last = 0;

    function step(now) {
        const elapsed = site.clamp(now - last, 0, 60);
        last = now;
        // The first frame can be stamped at or before the moment that asked for it. Nothing moves then, so take another.
        let busy = elapsed === 0;
        for (const heading of headings) {
            // One that has started keeps going off screen, so it's never left half sharpened.
            if (heading.state === 'new' || heading.state === 'armed' || !(heading.visible || heading.warm)) continue;
            const { heat, jitter, columns } = heading;
            let near = null;
            if (pointer && heading.state === 'done') {
                const box = heading.element.getBoundingClientRect();
                const x = pointer.x - box.left + BLEED, y = pointer.y - box.top + BLEED;
                if (x > -REACH && y > -REACH && x < box.width + REACH + BLEED * 2 && y < box.height + REACH + BLEED * 2) near = { x, y };
            }
            let warm = false;
            for (let block = 0; block < heat.length; block++) {
                let next;
                if (heading.state === 'arriving') {
                    const along = block % columns / columns;
                    next = site.clamp(1 - (now - heading.start - along * 420 - jitter[block] * 260) / ARRIVE, 0, 1);
                } else {
                    next = Math.max(0, heat[block] - elapsed / COOL);
                    if (near) {
                        const x = (block % columns + .5) * BLOCK * DOT, y = ((block / columns | 0) + .5) * BLOCK * DOT;
                        const distance = Math.hypot(x - near.x, y - near.y) / REACH;
                        if (distance < 1) next = Math.max(next, .86 * (1 - distance ** 2.4));
                    }
                }
                if (next !== heat[block]) { heat[block] = next; busy = true; }
                if (next > 0) warm = true;
            }
            heading.warm = warm;
            if (heading.state === 'arriving') {
                if (warm) busy = true; else heading.state = 'done';
            }
            paint(heading);
        }
        frame = busy ? requestAnimationFrame(step) : 0;
    }
    function wake() {
        if (frame) return;
        last = performance.now();
        frame = requestAnimationFrame(step);
    }

    function arm(heading) {
        if (heading.state !== 'new' || !read(heading)) return;
        heading.state = 'armed';
        paint(heading);
    }
    function arrive(heading) {
        arm(heading);
        if (heading.state !== 'armed') return;
        heading.state = 'arriving';
        heading.warm = true;
        heading.start = performance.now();
        wake();
    }

    const style = getComputedStyle(title);
    const ready = document.fonts?.load ? document.fonts.load(`${style.fontWeight} 60px "Hubot Sans"`) : Promise.resolve();
    let loaded = false;
    ready.then(() => { loaded = true; }, () => {});
    Promise.race([ready, new Promise(resolve => setTimeout(resolve, 1200))]).catch(() => {}).then(() => {
        const find = target => headings.find(({ element }) => element === target);
        // Turn a heading into cells just before it scrolls in, then let it sharpen once it can be seen.
        const early = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) arm(find(entry.target)); }), { rootMargin: '260px 0px' });
        const seen = new IntersectionObserver(entries => entries.forEach(entry => {
            const heading = find(entry.target);
            heading.visible = entry.isIntersecting;
            if (entry.isIntersecting) arrive(heading);
        }), { rootMargin: '-7% 0px -9% 0px', threshold: .15 });
        headings.forEach(({ element }) => { early.observe(element); seen.observe(element); });
        arm(headings.find(({ element }) => element === title));
        title.classList.remove('waiting');

        // The words move when the page is resized, so read them again.
        new ResizeObserver(entries => entries.forEach(entry => {
            const heading = find(entry.target);
            if (heading.state !== 'new' && Math.abs(entry.target.getBoundingClientRect().width - heading.width) > .5) { read(heading); paint(heading); }
        })).observe(title);
        const again = () => headings.forEach(heading => { if (heading.state !== 'new') { read(heading); paint(heading); } });
        let resizing;
        addEventListener('resize', () => {
            clearTimeout(resizing);
            resizing = setTimeout(again, 120);
        });
        // On a slow connection the font can land after the wait above, and the letters change shape.
        if (!loaded) ready.then(again, () => {});
    });

    const point = event => { pointer = { x: event.clientX, y: event.clientY }; wake(); };
    const lift = () => { pointer = null; wake(); };
    addEventListener('pointermove', point, { passive: true });
    addEventListener('pointerdown', point, { passive: true });
    addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') lift(); });
    addEventListener('pointercancel', lift);
    document.addEventListener('pointerleave', lift);
    addEventListener('scroll', lift, { passive: true });
    site.onMap(() => headings.forEach(heading => { if (heading.state !== 'new') { dress(heading); paint(heading); } }));
})();
