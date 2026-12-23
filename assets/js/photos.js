/* Photos: a resolution slider for the gallery, and a full-size viewer. */
(() => {
    const WIDTHS = [4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256, 1024];
    const FULL = WIDTHS.length - 1;
    const WORKING = 256;   // smaller sizes are made from a copy this wide, which is far quicker than the full photo

    const panel = document.getElementById('photos-control');
    const gallery = document.querySelector('.gallery');
    const result = panel.querySelector('[data-result]');

    const photos = [...gallery.querySelectorAll('.zoom')].map(button => {
        const image = button.querySelector('img');
        const canvas = document.createElement('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        button.append(canvas);
        return { button, image, canvas, copy: null, queued: false };
    });
    let step = FULL;

    function shrink(source, canvas, width) {
        canvas.width = width;
        canvas.height = Math.max(1, Math.round(width * (source.naturalHeight || source.height) / (source.naturalWidth || source.width)));
        const context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(source, 0, 0, canvas.width, canvas.height);
        return canvas;
    }

    function paint(photo) {
        const { button, image, canvas, copy } = photo;
        canvas.hidden = step === FULL || !copy;
        if (step === FULL || copy) button.classList.remove('waiting');
        if (step === FULL || !image.complete || !image.naturalWidth) return;
        if (copy) shrink(copy, canvas, WIDTHS[step]); else prepare(photo);
    }

    // One photo per frame. Unpacking all eight at once makes a slow phone stutter.
    let queue = Promise.resolve();
    function prepare(photo) {
        if (photo.queued) return;
        photo.queued = true;
        queue = queue.then(() => new Promise(requestAnimationFrame)).then(() => {
            photo.copy = shrink(photo.image, document.createElement('canvas'), WORKING);
            paint(photo);
        });
    }

    function change(value) {
        const next = Math.round(value);
        if (next !== step) {
            step = next;
            photos.forEach(paint);
        }
        const numbers = WIDTHS[step] * Math.round(WIDTHS[step] * .75) * 3;
        result.textContent = step === FULL ? 'Full size.' : `Each photo is down to about ${numbers.toLocaleString('en')} numbers.`;
        return `${WIDTHS[step]} pixels wide`;
    }

    const slider = site.control(panel, { format: value => String(WIDTHS[Math.round(value)]), change });
    photos.forEach(photo => photo.image.addEventListener('load', () => paint(photo)));

    // Start them coarse just before they appear, then let them resolve.
    if (!site.still) {
        const near = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            near.disconnect();
            photos.forEach(({ button, image }) => {
                button.classList.add('waiting');
                image.loading = 'eager';
            });
            slider.set(0);
            // Watch for the second moment only now. A jump straight here sets off both at once, in either order.
            site.whenSeen(gallery, () => slider.intro(0, FULL, 2300), .25);
        }, { rootMargin: '500px 0px' });
        near.observe(gallery);
    }

    /* Viewer */
    const box = document.getElementById('lightbox');
    const picture = box.querySelector('img');
    const caption = box.querySelector('p');
    const steps = [...box.querySelectorAll('[data-step]')];
    const all = photos.map(photo => photo.button);
    let current = null;

    function open(button) {
        const image = button.querySelector('img');
        current = button;
        picture.src = image.currentSrc || image.src;
        picture.alt = image.alt;
        picture.width = image.naturalWidth || image.width;
        picture.height = image.naturalHeight || image.height;
        caption.textContent = button.closest('figure').querySelector('figcaption').textContent;
        steps.forEach(control => { control.hidden = !all.includes(button); });
        if (!box.open) box.showModal();
    }
    const go = by => { if (all.includes(current)) open(all[(all.indexOf(current) + by + all.length) % all.length]); };

    document.addEventListener('click', event => {
        const button = event.target.closest('[data-zoom]');
        if (button) open(button);
    });
    box.addEventListener('click', event => {
        const control = event.target.closest('button');
        if (event.target === box || control?.hasAttribute('data-close')) box.close();
        else if (control) go(Number(control.dataset.step));
    });
    box.addEventListener('keydown', event => {
        if (event.key === 'ArrowRight') go(1);
        if (event.key === 'ArrowLeft') go(-1);
    });
})();
