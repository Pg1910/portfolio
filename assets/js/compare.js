/* Akshaa change detection: two photos of the same stands, a wipe between them, and the outlines from Akshaa's own change map. */
(() => {
    const WIDTH = 217, HEIGHT = 89;   // the photos' own pixels
    const CHANGES = [
        ['gone', '84,25.5 82,26.2 80.8,26.2 79.2,25.5 78.5,24.5 77.5,24.2 77.2,25.2 76.2,26.2 74,26 74,26.8 76,28 76,29.5 75.2,30 71,30 70.5,30.5 70.5,31.2 71,31.8 73,32 74.2,34 73.8,35.2 73.8,38 72.5,39.2 68.5,39.2 66,37.8 63.2,37.8 59.5,35.8 57.8,36.2 57.5,36.8 58.5,38.5 61,39.2 61.2,40.2 60.5,40.8 58.5,40.8 57,40.2 57,41.2 58.8,41.8 60.8,43 62.8,43 64,44.2 66.2,44.8 67,45.8 67.2,47.8 68,48.2 69.2,48.2 70,49 70,52 69,54.5 69,56 69.8,57.2 72.2,57.5 73,57 75,53.5 75,52.5 76.5,50 76.5,48.8 77.8,46.8 79.2,46.5 80.5,48 81.8,48 82.8,45.8 83,43.5 84,42.5 86,42.5 88.5,41 90.5,41 92.2,39 93.2,39 94.8,38 95,37 92.8,37 91.5,37.8 89,37.8 86.5,39.2 84.8,39.2 83.8,39.8 82.5,39.2 80.2,39.2 79,38 79,37 79.8,35.8 79.8,34.2 81.8,32 80.2,30.2 80.2,29 81.5,27.8 83,27 84,27'],
        ['gone', '166.8,5.2 166,6 167,7.2 171.2,8 173,9.8 173,15 171.5,17.8 171.5,21 171,22 169.2,23.2 166,23.2 165.2,23.8 159.2,23.8 159,24.8 160.2,25.5 162.5,25.8 165.2,28 165.2,28.8 164.5,29.5 162.2,30.5 162.2,31.5 167.2,32.2 168.5,33.5 168.8,34.5 167.8,35.5 156.8,35.5 153.2,34.5 146.8,34.2 145.5,34.8 145,35.5 145,36.5 146.5,37.8 146.8,38.8 146.2,39.2 144.2,39 144,41.5 146.5,43 149,43 151,44.5 154.8,45.2 156.8,47.2 157,48.5 158,49.8 158.8,49.8 161,48.2 163,48.2 166.2,51.2 170.2,51.2 172.2,52 173,53 173.5,56 174.5,58.5 174.5,62.2 176.5,66.2 176.5,68.2 178.2,72.5 178.2,76.2 179.2,77.5 183.5,77.5 184,77 184,72.2 183.2,70 183.5,66.8 184.2,65.2 188,60.8 187.8,57.5 186,54.8 186.2,52.5 187.2,52 188.2,52.8 189.8,52.8 190.5,51 192,49.8 198,49.5 200,47.5 201.2,45.5 203,45 204.5,43.8 206,43.5 206.8,42.8 208,39.8 210,38 210.2,36.5 209,35.5 202.2,35.5 201.5,36 182.5,35.8 181,34 181,32.8 180.5,32 180.8,29.5 179,23.2 175.8,18.5 175.8,11.8 177.5,9.2 180,8 183.2,7.5 184,6.8 184,6 183.2,5.2'],
        ['new', '121.5,38 120.8,38 119.5,39.2 117.5,40 115,43 112.8,43.8 112,45.2 112,47 113,48 115.2,48.5 117.8,52.5 118.2,55.5 119.5,56.8 120.5,56.2 121,53.5 123.8,49.5 124.8,48.5 128,47.2 128.8,45.8 128.8,44.8 128,44 125.8,43.8 124.8,43 124.5,40.5 122.8,39.5']
    ];

    const panel = document.getElementById('compare-control');
    const stage = document.getElementById('compare');
    const result = panel.querySelector('[data-result]');

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);
    svg.setAttribute('aria-hidden', 'true');
    stage.append(svg);
    const changes = CHANGES.map(([kind, outline]) => {
        const points = outline.split(' ').map(point => point.split(',').map(Number));
        const xs = points.map(([x]) => x), ys = points.map(([, y]) => y);
        const shape = document.createElementNS(svg.namespaceURI, 'polygon');
        shape.setAttribute('points', outline);
        shape.setAttribute('class', kind);
        svg.append(shape);
        const tag = stage.appendChild(document.createElement('p'));
        tag.className = `change-tag ${kind}`;
        tag.setAttribute('aria-hidden', 'true');
        tag.textContent = kind;
        tag.style.left = `${(Math.min(...xs) + Math.max(...xs)) / 2 / WIDTH * 100}%`;
        tag.style.setProperty('--y', `${Math.max(...ys) / HEIGHT * 100}%`);
        return { kind, parts: [shape, tag], at: (Math.min(...xs) + Math.max(...xs) * 3) / 4 / WIDTH };
    });
    stage.insertAdjacentHTML('beforeend', '<p class="side later" aria-hidden="true">After</p><p class="side earlier" aria-hidden="true">Before</p><i class="edge" aria-hidden="true"></i>');

    function change(wipe) {
        stage.style.setProperty('--wipe', `${wipe * 100}%`);
        const seen = { gone: 0, new: 0 };
        for (const { kind, parts, at } of changes) {
            const passed = wipe >= at;
            parts.forEach(part => part.classList.toggle('on', passed));
            seen[kind] += passed;
        }
        // The new aircraft stands where another one was, so it counts as a replacement.
        const found = [seen.gone && `${seen.gone} aircraft gone`, seen.new && `${seen.new} replaced by a new one`].filter(Boolean);
        const more = seen.gone + seen.new < changes.length;
        result.textContent = found.length ? `${more ? 'So far: ' : ''}${found.join(', ')}.` : 'This is the earlier image.';
        return `${Math.round(wipe * 100)}% of the later image. ${result.textContent}`;
    }
    const slider = site.control(panel, { format: value => value.toFixed(2), change });

    // Drag the edge on the picture itself.
    const follow = event => {
        const box = stage.getBoundingClientRect();
        slider.drag(site.clamp((event.clientX - box.left) / box.width, 0, 1));
    };
    stage.addEventListener('pointerdown', event => { stage.setPointerCapture(event.pointerId); follow(event); });
    stage.addEventListener('pointermove', event => { if (stage.hasPointerCapture(event.pointerId)) follow(event); });

    if (!site.still) slider.set(0);
    site.whenSeen(stage, () => slider.intro(0, 1, 3400, t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2), .6);
})();
