/* Terahertz U-Net: the network's shape, and what dilation does to one kernel inside its bottleneck. */
(() => {
    const GRID = 16;   // a 256 x 256 input is 16 x 16 cells by the bottleneck
    const STAGES = [
        ['Encoder 1', 64, 256], ['Encoder 2', 128, 128], ['Encoder 3', 256, 64], ['Encoder 4', 512, 32],
        ['Bottleneck', 1024, 16],
        ['Decoder 4', 512, 32], ['Decoder 3', 256, 64], ['Decoder 2', 128, 128], ['Decoder 1', 64, 256]
    ];
    const MIDDLE = 4;

    const figure = document.getElementById('network');
    const panel = document.getElementById('unet-control');
    const holder = figure.querySelector('.stages');
    const note = figure.querySelector('[data-stage]');
    const field = figure.querySelector('.field');
    const context = field.getContext('2d');
    const beams = figure.querySelector('.beams');
    const result = panel.querySelector('[data-result]');
    const stops = [...panel.querySelectorAll('.stops span')];

    /* Block height is image size, block width is number of channels. Dashed lines are skip connections. */
    const widths = STAGES.map(([, channels]) => 7 * 2 ** (Math.log2(channels / 64) * .8) + 7);
    const spare = (600 - widths.reduce((a, b) => a + b)) / (STAGES.length - 1);
    let x = 0;
    const blocks = STAGES.map(([name, channels, size], i) => {
        const block = { name, channels, size, x, width: widths[i], height: size / 256 * 132 };
        x += widths[i] + spare;
        return block;
    });
    holder.innerHTML = `<svg viewBox="0 0 600 136" aria-hidden="true">${blocks.slice(0, MIDDLE).map((from, i) => {
        const to = blocks[STAGES.length - 1 - i];
        const y = 68 - from.height / 2 + 2;
        return `<line x1="${from.x + from.width + 6}" x2="${to.x - 6}" y1="${y}" y2="${y}"></line>`;
    }).join('')}${blocks.map(block => `<rect x="${block.x}" y="${68 - block.height / 2}" width="${block.width}" height="${block.height}"></rect>`).join('')}</svg>`;
    const rects = [...holder.querySelectorAll('rect')];

    function show(index) {
        const { name, channels, size } = blocks[index];
        note.textContent = `${name}: ${channels.toLocaleString('en')} channels, ${size}\u00a0×\u00a0${size}`;
        rects.forEach((rect, i) => rect.classList.toggle('lit', i === index));
    }
    holder.addEventListener('pointerover', event => {
        const index = rects.indexOf(event.target);
        if (index >= 0) show(index);
    });
    holder.addEventListener('pointerleave', () => show(MIDDLE));

    /* One made-up channel: a soft tumour-shaped response over a noisy background. */
    const random = site.random(29);
    const values = Float32Array.from({ length: GRID * GRID }, (_, i) => {
        const column = i % GRID, row = i / GRID | 0;
        const blob = (cx, cy, rx, ry) => Math.exp(-(((column - cx) / rx) ** 2 + ((row - cy) / ry) ** 2));
        return site.clamp(.07 + random() * .15 + .74 * blob(9.4, 6.6, 2.9, 2.3) + .42 * blob(6.7, 9.1, 2, 1.7), 0, 1);
    });

    const at = { x: 8, y: 7 };
    let dilation = 2;
    let ratio = 1;

    function draw() {
        const style = getComputedStyle(document.documentElement);
        const hot = style.getPropertyValue('--hot').trim();
        const pane = style.getPropertyValue('--pane').trim();
        const size = field.width / GRID;
        const gap = Math.max(1, Math.round(1.5 * ratio));
        context.clearRect(0, 0, field.width, field.height);
        const reach = dilation;
        for (let i = 0; i < values.length; i++) {
            const column = i % GRID, row = i / GRID | 0;
            const inside = Math.abs(column - at.x) <= reach && Math.abs(row - at.y) <= reach;
            context.globalAlpha = inside ? 1 : .5;
            context.fillStyle = site.heat(values[i]);
            context.fillRect(Math.round(column * size) + gap, Math.round(row * size) + gap, Math.round(size) - gap * 2, Math.round(size) - gap * 2);
        }
        context.globalAlpha = 1;

        // The area the kernel spans, then the nine cells it really reads.
        context.lineWidth = 2 * ratio;
        context.setLineDash([5 * ratio, 5 * ratio]);
        context.strokeStyle = hot;
        context.strokeRect((at.x - reach) * size, (at.y - reach) * size, (reach * 2 + 1) * size, (reach * 2 + 1) * size);
        context.setLineDash([]);
        for (let i = 0; i < 9; i++) {
            const column = at.x + (i % 3 - 1) * dilation;
            const row = at.y + ((i / 3 | 0) - 1) * dilation;
            if (column < 0 || row < 0 || column >= GRID || row >= GRID) continue;
            const inset = gap + 2 * ratio;
            context.lineWidth = 6 * ratio;
            context.strokeStyle = pane;
            context.strokeRect(column * size + inset, row * size + inset, size - inset * 2, size - inset * 2);
            context.lineWidth = 3.5 * ratio;
            context.strokeStyle = hot;
            context.strokeRect(column * size + inset, row * size + inset, size - inset * 2, size - inset * 2);
        }
    }

    function layout() {
        ratio = Math.min(devicePixelRatio || 1, 3);
        const width = Math.round(field.clientWidth * ratio);
        if (width && field.width !== width) field.width = field.height = width;
        draw();
        const from = rects[MIDDLE].getBoundingClientRect();
        const to = field.getBoundingClientRect();
        site.beam(beams.firstElementChild, figure, from, to);
    }

    function change(value) {
        dilation = Math.round(value);
        const span = dilation * 2 + 1;
        stops.forEach((stop, i) => stop.classList.toggle('on', i === dilation - 1));
        result.textContent = dilation === 1
            ? 'Nine weights, side by side, cover 3\u00a0×\u00a03 cells.'
            : `The same nine weights now reach across ${span}\u00a0×\u00a0${span} cells.`;
        draw();
        return `Dilation ${dilation}. ${result.textContent}`;
    }

    const slider = site.control(panel, { format: value => String(Math.round(value)), change });
    const move = event => {
        const box = field.getBoundingClientRect();
        const column = site.clamp(Math.floor((event.clientX - box.left) / box.width * GRID), 0, GRID - 1);
        const row = site.clamp(Math.floor((event.clientY - box.top) / box.height * GRID), 0, GRID - 1);
        if (column === at.x && row === at.y) return;
        at.x = column;
        at.y = row;
        draw();
    };
    field.addEventListener('pointermove', move);
    field.addEventListener('pointerdown', move);

    site.onMap(() => {
        rects.forEach((rect, i) => rect.style.setProperty('--c', site.ink(1 - Math.abs(i - MIDDLE) / MIDDLE)));
        layout();
    });
    rects.forEach((rect, i) => rect.style.setProperty('--c', site.ink(1 - Math.abs(i - MIDDLE) / MIDDLE)));
    show(MIDDLE);
    layout();
    new ResizeObserver(layout).observe(figure);

    // First view: data runs down the encoder and back up, then the dilation opens and settles.
    site.whenSeen(figure, () => {
        if (site.still) return;
        STAGES.forEach((_, i) => setTimeout(show, i * 110, i));
        setTimeout(show, STAGES.length * 110 + 80, MIDDLE);
        setTimeout(() => slider.play(1, 4, 1300), 700);
        setTimeout(() => { if (Math.round(slider.value) === 4) slider.play(4, 2, 600); }, 2500);
    }, .35);
})();
