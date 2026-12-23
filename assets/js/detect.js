/* Akshaa. The boxes and scores were read off the model's own exported images, so this filters real output.
   One subclass score runs off the edge of its export. It is null here and never shown. */
(() => {
    const SCENES = {
        gates: {
            src: 'assets/images/akshaa-gates.webp',
            alt: 'Overhead view of six airliners parked around an airport terminal',
            width: 772, height: 768,
            // left, top, right, bottom, aircraft score, subclass, subclass score
            boxes: [
                [173, 95, 333, 279, .94, 'Small Civil Transport', .55],
                [352, 103, 518, 297, .94, 'E7', .34],
                [473, 200, 651, 336, .90, 'Small Civil Transport', .54],
                [486, 378, 668, 495, .91, 'Small Civil Transport', .53],
                [561, 545, 744, 660, .91, 'Small Civil Transport', null],
                [42, 391, 223, 561, .94, 'Small Civil Transport', .54]
            ]
        },
        b52s: {
            src: 'assets/images/akshaa-b52s.webp',
            alt: 'Overhead view of two grey eight-engined bombers parked on concrete',
            width: 482, height: 480,
            boxes: [
                [243, 136, 424, 309, .87, 'B52', .89],
                [58, 303, 243, 479, .89, 'B52', .89]
            ]
        }
    };

    const panel = document.getElementById('detect-control');
    const stage = document.getElementById('scene');
    const image = stage.querySelector('img');
    const marks = panel.querySelector('[data-marks]');
    const result = panel.querySelector('[data-result]');
    const readout = document.querySelector('[data-readout]');
    let scene = SCENES.gates;
    let boxes = [];
    let ticks = [];

    const place = score => (score - .3) / .7;

    function build() {
        stage.querySelectorAll('.box').forEach(box => box.remove());
        boxes = scene.boxes.map(([left, top, right, bottom, score, type, typeScore]) => {
            const element = document.createElement('div');
            element.className = 'box';
            element.setAttribute('aria-hidden', 'true');
            element.style.cssText = `left:${left / scene.width * 100}%;top:${top / scene.height * 100}%;width:${(right - left) / scene.width * 100}%;height:${(bottom - top) / scene.height * 100}%`;
            element.innerHTML = `<div class="tags">${typeScore ? `<span class="type">${type} ${typeScore.toFixed(2)}</span>` : ''}<span class="kind"><b class="word-aircraft">aircraft </b>${score.toFixed(2)}</span></div>`;
            stage.append(element);
            return { element, score, typeScore };
        });

        // One mark per score on the slider. Solid marks are aircraft, hollow marks are types; taller means more of them.
        const counts = new Map();
        for (const { score, typeScore } of boxes) {
            for (const [value, kind] of [[score, 'found'], [typeScore, 'typed']]) {
                if (value) counts.set(`${kind} ${value}`, (counts.get(`${kind} ${value}`) || 0) + 1);
            }
        }
        marks.replaceChildren();
        ticks = [...counts].map(([key, count]) => {
            const [kind, value] = key.split(' ');
            const element = marks.appendChild(document.createElement('i'));
            element.className = kind;
            element.style.setProperty('--x', place(value));
            element.style.setProperty('--n', count);
            return { element, value: Number(value) };
        });
        paint();
    }

    function paint() {
        for (const { element, score } of boxes) element.style.setProperty('--c', site.ink(place(score)));
        for (const { element, value } of ticks) element.style.setProperty('--c', site.ink(place(value)));
    }

    function change(threshold) {
        let found = 0;
        let typed = 0;
        for (const { element, score, typeScore } of boxes) {
            const isFound = score >= threshold - 1e-6;
            const isTyped = isFound && typeScore !== null && typeScore >= threshold - 1e-6;
            element.classList.toggle('off', !isFound);
            element.classList.toggle('vague', !isTyped);
            found += isFound;
            typed += isTyped;
        }
        for (const { element, value } of ticks) element.classList.toggle('off', value < threshold - 1e-6);
        const text = found
            ? `${found} aircraft found, ${typed || 'none'} identified by type.`
            : 'Nothing found. The model was never this sure.';
        result.textContent = text;
        return `${threshold.toFixed(2)}. ${text}`;
    }

    build();
    site.onMap(paint);
    const threshold = site.control(panel, { format: value => value.toFixed(2), change });
    const ease = t => 1 - (1 - t) ** 2.2;
    site.whenSeen(stage, () => threshold.intro(1, .5, 2000, ease), .45);

    panel.addEventListener('change', event => {
        if (event.target.name !== 'scene') return;
        scene = SCENES[event.target.value];
        panel.querySelector('[data-scene-name]').textContent = event.target.value;
        image.src = scene.src;
        image.alt = scene.alt;
        const wanted = threshold.value;
        build();
        threshold.play(1, wanted, 1100, ease);
    });

    // Fetch the second scene only once someone is near it.
    site.whenSeen(panel, () => { new Image().src = SCENES.b52s.src; }, 0);

    // Pixel coordinates under the pointer, the way a plot window shows them.
    stage.addEventListener('pointermove', event => {
        const box = stage.getBoundingClientRect();
        const x = Math.floor((event.clientX - box.left) / box.width * scene.width);
        const y = Math.floor((event.clientY - box.top) / box.height * scene.height);
        readout.textContent = `x=${x}, y=${y}`;
    });
    stage.addEventListener('pointerleave', () => { readout.textContent = ''; });
})();
