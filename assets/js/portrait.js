/* The hero. 12,264 numbers become a portrait, and a 3 x 3 kernel runs wherever you point. */
(() => {
    const COLS = 56;
    const ROWS = 73;
    const CELLS = COLS * ROWS;
    const COOL = 2400;           // ms for the output to fade back into the photo
    const HOLD = 1.8;            // extra heat for a full pass, so the whole edge map can be seen
    const REACH = 4.6;           // how far from the pointer the kernel runs, in cells

    // scale: the output that counts as "fully hot". Edge filters care about size, not sign.
    const KERNELS = {
        sobel_x: { weights: [-1, 0, 1, -2, 0, 2, -1, 0, 1], scale: 330, edges: true },
        sobel_y: { weights: [-1, -2, -1, 0, 0, 0, 1, 2, 1], scale: 330, edges: true },
        laplacian: { weights: [0, 1, 0, 1, -4, 1, 0, 1, 0], scale: 110, edges: true },
        emboss: { weights: [-2, -1, 0, -1, 1, 1, 0, 1, 2], scale: 255 },
        blur: { weights: Array(9).fill(1 / 9), scale: 255 }
    };

    const bench = document.querySelector('.bench');
    const figure = document.getElementById('portrait');
    const canvas = figure.querySelector('canvas');
    const context = canvas.getContext('2d');
    const control = document.getElementById('kernel-control');
    const forward = bench.querySelector('.forward');
    const beams = bench.querySelector('.beams');
    const patch = forward.querySelector('[data-patch]');
    const weights = forward.querySelector('[data-weights]');
    const answer = forward.querySelector('[data-answer]');

    const rgb = Uint8Array.from(atob(PIYUSH), character => character.charCodeAt(0));
    const gray = new Uint8Array(CELLS);
    for (let i = 0; i < CELLS; i++) {
        gray[i] = Math.round(rgb[i * 3] * .299 + rgb[i * 3 + 1] * .587 + rgb[i * 3 + 2] * .114);
    }

    const raw = new Float32Array(CELLS);     // the kernel's output for every cell
    const level = new Float32Array(CELLS);   // the same, scaled to 0–1 for the colormap
    const shown = new Float32Array(CELLS);   // the level each cell last lit up with
    const trail = new Float32Array(CELLS);   // above .6 = showing the output, 0 = showing the photo
    const seen = new Uint8Array(CELLS);      // 0 = still a digit
    const home = { x: 40, y: 30 };           // where the kernel rests: the edge of the glasses
    const at = { ...home };
    let kernel = 'sobel_x';
    let rest = 0;                            // where trails settle: 0 is the photo
    let frameOn = false;

    function convolve() {
        const { weights: w, scale, edges } = KERNELS[kernel];
        for (let y = 0; y < ROWS; y++) {
            const above = Math.max(0, y - 1) * COLS;
            const row = y * COLS;
            const below = Math.min(ROWS - 1, y + 1) * COLS;
            for (let x = 0; x < COLS; x++) {
                const left = Math.max(0, x - 1);
                const right = Math.min(COLS - 1, x + 1);
                const sum = gray[above + left] * w[0] + gray[above + x] * w[1] + gray[above + right] * w[2]
                    + gray[row + left] * w[3] + gray[row + x] * w[4] + gray[row + right] * w[5]
                    + gray[below + left] * w[6] + gray[below + x] * w[7] + gray[below + right] * w[8];
                raw[row + x] = sum;
                level[row + x] = site.clamp((edges ? Math.abs(sum) : sum) / scale, 0, 1);
            }
        }
    }

    function time() {
        const runs = 60;
        const start = performance.now();
        for (let i = 0; i < runs; i++) convolve();
        const ms = Math.max(.01, (performance.now() - start) / runs);
        control.querySelector('[data-timing]').textContent =
            `A full pass takes ${ms.toFixed(ms < 1 ? 2 : 1)} ms.`;
    }

    /* Drawing */
    const small = document.createElement('canvas');
    small.width = COLS;
    small.height = ROWS;
    const smallContext = small.getContext('2d');
    const image = smallContext.createImageData(COLS, ROWS);
    const digits = document.createElement('canvas');
    let cell = 8, ratio = 1, left = 0, top = 0;
    let colours = {};

    function layout() {
        const style = getComputedStyle(bench);
        const columns = getComputedStyle(bench.closest('.row')).gridTemplateColumns.split(' ').length;
        const beside = style.flexDirection === 'row';
        const gap = parseFloat(style.columnGap) || 0;
        const axis = { left: 30, bottom: 26, top: 5 };
        let width = bench.clientWidth - axis.left;
        let height = innerHeight * .74;
        if (!beside && !frameOn) Object.assign(at, Object.assign(home, { x: 17, y: 50 }));   // nearer to the sum below it
        if (beside) width -= forward.offsetWidth + gap;
        if (columns > 1) {
            height = parseFloat(style.minHeight) - parseFloat(style.paddingTop) * 2 - axis.bottom - axis.top - 34;
            if (!beside) height -= forward.offsetHeight + gap;
        }
        ratio = Math.min(devicePixelRatio || 1, 3);
        cell = Math.max(3, Math.floor(Math.min(width / COLS, Math.max(height, 330) / ROWS, 11) * ratio));
        left = Math.round(axis.left * ratio);
        top = Math.round(axis.top * ratio);
        const pixelWidth = left + cell * COLS;
        const pixelHeight = top + cell * ROWS + Math.round(axis.bottom * ratio);
        if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
            canvas.width = pixelWidth;
            canvas.height = pixelHeight;
            canvas.style.width = `${pixelWidth / ratio}px`;
            canvas.style.height = `${pixelHeight / ratio}px`;
            figure.style.width = canvas.style.width;
            figure.style.setProperty('--axis', `${axis.left}px`);
        }
        paintDigits();
        draw();
        aim();
    }

    function paintDigits() {
        digits.width = cell * 10;
        digits.height = cell;
        const pen = digits.getContext('2d');
        pen.font = `600 ${cell * 1.02}px "Atkinson Hyperlegible Mono", ui-monospace, monospace`;
        pen.textAlign = 'center';
        pen.textBaseline = 'middle';
        for (let digit = 0; digit < 10; digit++) {
            pen.fillStyle = site.heat(.2 + digit / 9 * .8);
            pen.fillText(digit, cell * (digit + .5), cell * .56);
        }
    }

    function readColours() {
        const style = getComputedStyle(document.documentElement);
        const read = name => style.getPropertyValue(name).trim();
        colours = { pane: read('--pane'), muted: read('--muted'), track: read('--track'), hot: read('--hot') };
    }

    function draw() {
        const lut = site.lut;
        const data = image.data;
        for (let i = 0; i < CELLS; i++) {
            const p = i * 4;
            if (!seen[i]) { data[p + 3] = 0; continue; }
            const t = Math.min(1, trail[i] * 1.7);
            const mix = t * t * (3 - 2 * t);
            const h = Math.round(shown[i] * 255) * 3;
            data[p] = rgb[i * 3] + (lut[h] - rgb[i * 3]) * mix;
            data[p + 1] = rgb[i * 3 + 1] + (lut[h + 1] - rgb[i * 3 + 1]) * mix;
            data[p + 2] = rgb[i * 3 + 2] + (lut[h + 2] - rgb[i * 3 + 2]) * mix;
            data[p + 3] = 255;
        }
        smallContext.putImageData(image, 0, 0);

        context.clearRect(0, 0, canvas.width, canvas.height);
        context.imageSmoothingEnabled = false;
        context.drawImage(small, left, top, COLS * cell, ROWS * cell);
        for (let i = 0; i < CELLS; i++) {
            if (seen[i]) continue;
            const digit = Math.min(9, gray[i] / 25.6 | 0);
            context.drawImage(digits, digit * cell, 0, cell, cell, left + i % COLS * cell, top + (i / COLS | 0) * cell, cell, cell);
        }

        // Thin gaps so each number reads as its own cell.
        const gap = Math.max(1, Math.round(cell * .09));
        context.fillStyle = colours.pane;
        context.globalAlpha = .45;
        for (let x = 1; x < COLS; x++) context.fillRect(left + x * cell - (gap >> 1), top, gap, ROWS * cell);
        for (let y = 1; y < ROWS; y++) context.fillRect(left, top + y * cell - (gap >> 1), COLS * cell, gap);
        context.globalAlpha = 1;

        drawAxes();
        if (frameOn) {
            const x = left + (at.x - 1) * cell;
            const y = top + (at.y - 1) * cell;
            const line = Math.max(2, 2.5 * ratio);
            context.lineWidth = line + 2 * ratio;
            context.strokeStyle = colours.pane;
            context.strokeRect(x, y, cell * 3, cell * 3);
            context.lineWidth = line;
            context.strokeStyle = colours.hot;
            context.strokeRect(x, y, cell * 3, cell * 3);
        }
    }

    function drawAxes() {
        const tick = 5 * ratio;
        context.fillStyle = colours.muted;
        context.font = `500 ${12 * ratio}px "Atkinson Hyperlegible Mono", ui-monospace, monospace`;
        context.textBaseline = 'middle';
        context.textAlign = 'right';
        for (let y = 0; y < ROWS; y += 10) {
            const middle = top + (y + .5) * cell;
            context.fillRect(left - tick - ratio, middle, tick, Math.max(1, ratio));
            context.fillText(y, left - tick * 1.9, middle + ratio);
        }
        context.textAlign = 'center';
        context.textBaseline = 'top';
        const bottom = top + ROWS * cell;
        for (let x = 0; x < COLS; x += 10) {
            const middle = left + (x + .5) * cell;
            context.fillRect(middle, bottom + ratio, Math.max(1, ratio), tick);
            context.fillText(x, middle, bottom + tick * 1.9);
        }
    }

    /* The sum beside the portrait: nine pixels, nine weights, one answer. */
    const tiles = parent => Array.from({ length: 9 }, () => parent.appendChild(document.createElement('i')));
    const patchTiles = tiles(patch);
    const weightTiles = tiles(weights);
    const number = value => String(Math.round(value)).replace('-', '−');

    function colourTile(tile, t) {
        tile.style.setProperty('--c', site.heat(t));
        tile.style.setProperty('--t', site.onHeat(t));
    }

    function aim() {
        const { weights: w } = KERNELS[kernel];
        const biggest = Math.max(...w.map(Math.abs));
        for (let i = 0; i < 9; i++) {
            const x = site.clamp(at.x - 1 + i % 3, 0, COLS - 1);
            const y = site.clamp(at.y - 1 + (i / 3 | 0), 0, ROWS - 1);
            const value = gray[y * COLS + x];
            patchTiles[i].textContent = value;
            colourTile(patchTiles[i], value / 255);
            weightTiles[i].textContent = kernel === 'blur' ? '1/9' : number(w[i]);
            colourTile(weightTiles[i], .5 + w[i] / biggest / 2);
        }
        const cellIndex = at.y * COLS + at.x;
        answer.textContent = number(raw[cellIndex]);
        colourTile(answer, level[cellIndex]);

        if (!frameOn) return;
        const box = canvas.getBoundingClientRect();
        const x = box.left + (left + (at.x - 1) * cell) / ratio;
        const y = box.top + (top + (at.y - 1) * cell) / ratio;
        const size = cell * 3 / ratio;
        site.beam(beams.firstElementChild, bench, { left: x, top: y, right: x + size, bottom: y + size }, patch.getBoundingClientRect());
    }

    /* Motion: cells light up with the kernel's output, then cool back into the photo. */
    let frame = 0, last = 0;
    let waves = [];

    function light(i, heat = 1) {
        seen[i] = 1;
        shown[i] = level[i];
        if (heat > trail[i]) trail[i] = heat;
    }

    function tick(now) {
        const elapsed = Math.min(250, now - last);
        last = now;
        for (const wave of waves) {
            wave.start ??= now;
            const reached = now - wave.start;
            for (let i = 0; i < CELLS; i++) {
                if (wave.delays[i] > wave.reached && wave.delays[i] <= reached) light(i, HOLD);
            }
            wave.reached = reached;
        }
        waves = waves.filter(wave => wave.reached < wave.end);
        let warm = waves.length > 0;
        for (let i = 0; i < CELLS; i++) {
            if (trail[i] <= rest) continue;
            trail[i] = Math.max(rest, trail[i] - elapsed / COOL);
            warm = true;
        }
        draw();
        frame = warm ? requestAnimationFrame(tick) : 0;
    }

    function wake() {
        if (frame) return;
        last = performance.now();
        frame = requestAnimationFrame(tick);
    }

    function wave(delay) {
        const delays = Float32Array.from({ length: CELLS }, (_, i) => delay(i % COLS, i / COLS | 0));
        waves.push({ delays, reached: -1, end: delays.reduce((a, b) => Math.max(a, b)) });
        wake();
    }

    function ripple(x, y, output = 1) {
        if (site.still) {
            // No animation: switch the whole portrait at once and leave it there.
            rest = output;
            trail.fill(output);
            shown.set(level);
            return draw();
        }
        wave((column, row) => Math.hypot(column - x, row - y) * 15);
    }

    function brush(x, y) {
        for (let row = Math.max(0, Math.ceil(y - REACH)); row <= Math.min(ROWS - 1, y + REACH); row++) {
            for (let column = Math.max(0, Math.ceil(x - REACH)); column <= Math.min(COLS - 1, x + REACH); column++) {
                const distance = Math.hypot(column - x, row - y);
                if (distance <= REACH) light(row * COLS + column, 1 - .35 * (distance / REACH) ** 3);
            }
        }
    }

    /** Move the kernel, running it over everything it passes. */
    function moveTo(x, y) {
        x = site.clamp(Math.round(x), 0, COLS - 1);
        y = site.clamp(Math.round(y), 0, ROWS - 1);
        const steps = Math.max(1, Math.ceil(Math.hypot(x - at.x, y - at.y) / 2));
        if (!site.still) {
            for (let step = 1; step <= steps; step++) {
                brush(at.x + (x - at.x) * step / steps, at.y + (y - at.y) * step / steps);
            }
            wake();
        }
        at.x = x;
        at.y = y;
        aim();
        if (site.still) draw();
    }

    function showFrame() {
        if (frameOn) return;
        frameOn = true;
        beams.classList.add('on');
        aim();
        draw();
    }

    /* Input */
    let stopGuide = () => {};
    const cellAt = event => {
        const box = canvas.getBoundingClientRect();
        return [((event.clientX - box.left) * ratio - left) / cell - .5, ((event.clientY - box.top) * ratio - top) / cell - .5];
    };
    canvas.addEventListener('pointermove', event => {
        stopGuide();
        const [x, y] = cellAt(event);
        if (x < -1 || y > ROWS) return;
        if (!frameOn) {
            at.x = site.clamp(Math.round(x), 0, COLS - 1);
            at.y = site.clamp(Math.round(y), 0, ROWS - 1);
            showFrame();
        }
        moveTo(x, y);
    });
    canvas.addEventListener('click', event => {
        stopGuide();
        showFrame();
        moveTo(...cellAt(event));
        ripple(at.x, at.y, rest ? 0 : 1);
    });

    const picker = control.querySelector('.kernels');
    for (const [name, { weights: w }] of Object.entries(KERNELS)) {
        const label = document.createElement('label');
        label.innerHTML = `<input type="radio" name="kernel" value="${name}"${name === kernel ? ' checked' : ''}><span class="swatch" aria-hidden="true">${'<i></i>'.repeat(9)}</span>${name}`;
        const biggest = Math.max(...w.map(Math.abs));
        const paint = () => label.querySelectorAll('i').forEach((tile, i) => tile.style.setProperty('--c', site.heat(.5 + w[i] / biggest / 2)));
        site.onMap(paint);
        paint();
        picker.append(label);
    }
    picker.addEventListener('change', event => {
        stopGuide();
        kernel = event.target.value;
        control.querySelector('[data-value]').textContent = `"${kernel}"`;
        time();
        showFrame();
        aim();
        ripple(at.x, at.y);
    });

    /* Start: digits first, then one pass of the kernel turns them into a face. */
    readColours();
    time();
    shown.set(level);
    if (site.still) seen.fill(1);
    layout();
    new ResizeObserver(layout).observe(bench);
    addEventListener('resize', layout);
    document.fonts?.ready.then(layout);
    site.onMap(() => { readColours(); paintDigits(); draw(); aim(); });

    if (site.still) {
        showFrame();
    } else {
        site.whenSeen(canvas, () => {
            const slant = .4;
            const length = ROWS + COLS * slant;
            setTimeout(() => {
                wave((x, y) => (y + x * slant) / length * 2100);
                const guide = setTimeout(() => {
                    // Then the kernel walks to the glasses, to show that it can be moved.
                    if (frameOn) return;
                    const start = home.x > 28 ? { x: 14, y: 58 } : { x: 44, y: 22 };
                    Object.assign(at, start);
                    showFrame();
                    stopGuide = site.tween(1500, t => {
                        const e = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
                        moveTo(start.x + (home.x - start.x) * e, start.y + (home.y - start.y) * e - Math.sin(e * Math.PI) * 9);
                    });
                }, 2300);
                stopGuide = () => clearTimeout(guide);
            }, 450);
        }, .3);
    }
})();
