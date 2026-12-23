/* Akshaa, the hard parts: what turning a rotated box into an upright one costs, and how rare classes are weighted. */
site.whenNear(document.getElementById('akshaa-challenges'), () => {
    /* A small airliner from above, nose to the right, drawn as half an outline and mirrored. One unit is half its length. */
    const HALF = [[1, 0], [.985, .03], [.94, .06], [.86, .083], [.76, .09], [.34, .09], [.1, .36], [-.31, .92], [-.4, .92], [-.17, .36], [-.1, .09], [-.58, .075], [-.7, .06], [-.92, .33], [-1, .33], [-.9, .035], [-1, 0]];
    const ENGINES = [[.19, .33, .13, .05]];                         // x, y, half length, half width
    const LENGTH = 2, SPAN = 1.84;                                  // the tight box around it
    const ACROSS = 108, DOWN = 72;                                  // cells in the picture
    const SCALE = 24.4;                                             // cells per unit

    const panel = document.getElementById('boxes-control');
    const canvas = document.querySelector('#boxes canvas');
    const context = canvas.getContext('2d');
    const result = panel.querySelector('[data-result]');

    // Draw the plane once at high resolution, then look cells up in it at any angle.
    const MASK = 320;
    const mask = (() => {
        const page = document.createElement('canvas');
        page.width = page.height = MASK;
        const pen = page.getContext('2d', { willReadFrequently: true });
        pen.setTransform(MASK / 2.1, 0, 0, MASK / 2.1, MASK / 2, MASK / 2);
        for (const side of [1, -1]) {
            pen.beginPath();
            HALF.forEach(([x, y]) => pen.lineTo(x, y * side));
            pen.fill();
            ENGINES.forEach(([x, y, long, wide]) => { pen.beginPath(); pen.roundRect(x - long, y * side - wide, long * 2, wide * 2, .04); pen.fill(); });
        }
        const pixels = pen.getImageData(0, 0, MASK, MASK).data;
        return Float32Array.from({ length: MASK * MASK }, (_, i) => pixels[i * 4 + 3] / 255);
    })();
    const planeArea = mask.reduce((sum, value) => sum + value, 0) * (2.1 / MASK) ** 2;

    const random = site.random(7);
    const noise = Float32Array.from({ length: ACROSS * DOWN }, random);
    let angle = 30;
    let ratio = 1;

    function draw() {
        const turn = angle * Math.PI / 180;
        const cos = Math.cos(turn), sin = Math.sin(turn);
        const cell = canvas.width / ACROSS;
        const wide = (Math.abs(LENGTH * cos) + Math.abs(SPAN * sin)) * SCALE / 2;
        const tall = (Math.abs(LENGTH * sin) + Math.abs(SPAN * cos)) * SCALE / 2;
        const centre = [ACROSS / 2, DOWN / 2];
        const gap = cell < 9 ? 1 : Math.max(1, Math.floor(ratio));
        context.clearRect(0, 0, canvas.width, canvas.height);

        // Every cell: how much of it is aircraft, and whether the upright box has swallowed it.
        for (let row = 0; row < DOWN; row++) {
            for (let column = 0; column < ACROSS; column++) {
                let cover = 0;
                for (let s = 0; s < 4; s++) {
                    const x = (column + .25 + (s & 1) * .5 - centre[0]) / SCALE, y = (row + .25 + (s >> 1) * .5 - centre[1]) / SCALE;
                    const u = Math.floor(((x * cos + y * sin) / 2.1 + .5) * MASK), v = Math.floor(((y * cos - x * sin) / 2.1 + .5) * MASK);
                    if (u >= 0 && v >= 0 && u < MASK && v < MASK) cover += mask[v * MASK + u] / 4;
                }
                const inside = Math.abs(column + .5 - centre[0]) < wide && Math.abs(row + .5 - centre[1]) < tall;
                const grain = noise[row * ACROSS + column] * .07;
                const ground = inside ? .33 + grain : .06 + grain;
                context.fillStyle = site.heat(ground + (.8 + grain - ground) * cover);
                const left = Math.round(column * cell), top = Math.round(row * cell);
                context.fillRect(left, top, Math.round((column + 1) * cell) - left - gap, Math.round((row + 1) * cell) - top - gap);
            }
        }

        const style = getComputedStyle(document.documentElement);
        const hot = style.getPropertyValue('--hot').trim(), ink = style.getPropertyValue('--ink').trim(), pane = style.getPropertyValue('--pane').trim();
        const x = value => (centre[0] + value) * cell, y = value => (centre[1] + value) * cell;
        const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => {
            const along = a * LENGTH / 2 * SCALE, over = b * SPAN / 2 * SCALE;
            return [x(along * cos - over * sin), y(along * sin + over * cos)];
        });
        const outline = (colour, width) => { context.strokeStyle = colour; context.lineWidth = width * ratio; context.stroke(); };

        // The rotated label.
        context.beginPath();
        corners.forEach(corner => context.lineTo(...corner));
        context.closePath();
        outline(pane, 5);
        context.setLineDash([7 * ratio, 5 * ratio]);
        outline(ink, 2);
        context.setLineDash([]);
        // The upright box, and the four corners that decide where it goes.
        context.beginPath();
        context.rect(x(-wide), y(-tall), wide * 2 * cell, tall * 2 * cell);
        outline(pane, 6);
        outline(hot, 3);
        const dot = 5 * ratio;
        for (const [left, top] of corners) {
            context.fillStyle = pane;
            context.fillRect(left - dot - ratio, top - dot - ratio, dot * 2 + ratio * 2, dot * 2 + ratio * 2);
            context.fillStyle = hot;
            context.fillRect(left - dot, top - dot, dot * 2, dot * 2);
        }
        return 1 - planeArea * SCALE * SCALE / (wide * tall * 4);
    }

    function layout() {
        ratio = Math.min(devicePixelRatio || 1, 2);
        const width = Math.round(canvas.clientWidth * ratio);
        if (width && canvas.width !== width) {
            canvas.width = width;
            canvas.height = Math.round(width * DOWN / ACROSS);
        }
        draw();
    }

    function change(value) {
        angle = value;
        result.textContent = `${Math.round(draw() * 100)}% of the upright box is background, not aircraft.`;
        return `${Math.round(value)} degrees. ${result.textContent}`;
    }
    const slider = site.control(panel, { format: value => String(Math.round(value)), change });

    // Turn the plane by hand: it follows the pointer around its centre.
    let grip = null;
    const bearing = event => {
        const box = canvas.getBoundingClientRect();
        return Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2) * 180 / Math.PI;
    };
    canvas.addEventListener('pointerdown', event => {
        grip = bearing(event) - slider.value;
        canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => { if (grip !== null) slider.drag(((bearing(event) - grip) % 180 + 180) % 180); });
    ['pointerup', 'pointercancel'].forEach(name => canvas.addEventListener(name, () => { grip = null; }));

    layout();
    new ResizeObserver(layout).observe(canvas);
    site.whenSeen(canvas, () => slider.intro(0, 42, 2200, t => 1 - (1 - t) ** 2.4), .5);

    /* Class balance: weight = (1 / count) / mean(1 / count), as the project does it. The counts are made up. */
    const figure = document.getElementById('balance');
    const chart = figure.querySelector('canvas');
    const pen = chart.getContext('2d');
    const note = figure.querySelector('[data-class]');
    const intro = note.textContent;
    const CLASSES = 140;
    const spread = site.random(19);
    const counts = Array.from({ length: CLASSES }, (_, i) => Math.round(5200 / (1 + i * .34) ** 1.12 * (.86 + spread() * .28) + 14)).sort((a, b) => b - a);
    const inverse = counts.map(count => 1 / count);
    const average = inverse.reduce((sum, value) => sum + value, 0) / CLASSES;
    const weights = inverse.map(value => value / average);
    const heaviest = Math.max(...weights);
    let grown = site.still ? 1 : 0;
    let picked = -1;

    function drawChart() {
        const density = Math.min(devicePixelRatio || 1, 2);
        const width = Math.round(chart.clientWidth * density), height = Math.round(chart.clientHeight * density);
        if (!width) return;
        if (chart.width !== width || chart.height !== height) { chart.width = width; chart.height = height; }
        pen.clearRect(0, 0, width, height);
        const style = getComputedStyle(document.documentElement);
        const middle = Math.round(height * .5), room = middle - 10 * density;
        const pitch = width / CLASSES;
        counts.forEach((count, i) => {
            const t = site.clamp(grown * 1.6 - i / CLASSES * .6, 0, 1);
            const left = Math.round(i * pitch), bar = Math.max(1, Math.round((i + 1) * pitch) - left - Math.max(1, Math.round(density)));
            pen.globalAlpha = picked < 0 || picked === i ? 1 : .35;
            const up = count / counts[0], down = weights[i] / heaviest;
            const rise = Math.max(density, up * t * room);
            pen.fillStyle = site.ink(up);
            pen.fillRect(left, middle - 3 * density - rise, bar, rise);
            pen.fillStyle = site.ink(down);
            pen.fillRect(left, middle + 3 * density, bar, down * t * room);
        });
        pen.globalAlpha = 1;
        pen.fillStyle = style.getPropertyValue('--muted').trim();
        pen.font = `500 ${14 * density}px "JetBrains Mono", ui-monospace, monospace`;
        pen.textAlign = 'right';
        pen.fillText('images', width, middle - room + 12 * density);
        pen.textAlign = 'left';
        pen.fillText('weight', 0, middle + room);
    }
    function pick(event) {
        const box = chart.getBoundingClientRect();
        picked = site.clamp(Math.floor((event.clientX - box.left) / box.width * CLASSES), 0, CLASSES - 1);
        note.textContent = `Class ${picked + 1}: ${counts[picked].toLocaleString('en')} images, each counts ${weights[picked].toFixed(2)}×`;
        drawChart();
    }
    chart.addEventListener('pointermove', pick);
    chart.addEventListener('pointerdown', pick);
    chart.addEventListener('pointerleave', () => { picked = -1; note.textContent = intro; drawChart(); });
    new ResizeObserver(drawChart).observe(chart);
    document.fonts?.ready.then(drawChart);
    site.whenSeen(chart, () => { if (!site.still) site.tween(1300, t => { grown = 1 - (1 - t) ** 2; drawChart(); }); }, .5);
    site.onMap(() => { draw(); drawChart(); });
});
