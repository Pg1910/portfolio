/* GlaucFusion's quality gate: cv2.Laplacian(gray, cv2.CV_64F).var() > 15 on a 512 x 512 scan.
   The retina is drawn here, blurred for real at each slider step, and scored with the same sum. */
(() => {
    const SIZE = 512;
    const THRESHOLD = 15;
    const FIRST = .2, STEP = .1, STEPS = 39;   // blur levels on the slider: 0.2 to 4.0

    const panel = document.getElementById('quality-control');
    const figure = document.getElementById('scan');
    const canvas = figure.querySelector('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const plot = panel.querySelector('[data-plot]');
    const verdict = panel.querySelector('[data-verdict]');
    const scoreText = panel.querySelector('[data-score]');
    const result = panel.querySelector('[data-result]');

    function drawRetina() {
        const random = site.random(11);
        const disc = { x: 158, y: 262 };
        const macula = { x: 318, y: 276 };
        const glow = (x, y, radius, stops) => {
            const fill = context.createRadialGradient(x, y, 0, x, y, radius);
            stops.forEach(([at, colour]) => fill.addColorStop(at, colour));
            context.fillStyle = fill;
            context.fillRect(0, 0, SIZE, SIZE);
        };
        glow(236, 250, 330, [[0, '#d9702f'], [.45, '#c4521f'], [.8, '#94330f'], [1, '#5d1a08']]);

        // Mottled background, then the darker macula.
        for (let i = 0; i < 2600; i++) {
            context.fillStyle = random() < .5 ? 'rgb(120 30 8 / .05)' : 'rgb(250 160 80 / .045)';
            context.beginPath();
            context.ellipse(random() * SIZE, random() * SIZE, 3 + random() * 11, 2 + random() * 6, random() * 3, 0, 7);
            context.fill();
        }
        glow(macula.x, macula.y, 74, [[0, 'rgb(80 16 6 / .72)'], [.35, 'rgb(96 22 8 / .4)'], [1, 'rgb(96 22 8 / 0)']]);

        context.lineCap = 'round';
        function vessel(x, y, angle, width, length, bend, colour) {
            while (length > 0 && width > .55) {
                const nextX = x + Math.cos(angle) * 5;
                const nextY = y + Math.sin(angle) * 5;
                context.strokeStyle = colour;
                context.lineWidth = width;
                context.beginPath();
                context.moveTo(x, y);
                context.lineTo(nextX, nextY);
                context.stroke();
                x = nextX;
                y = nextY;
                angle += bend + (random() - .5) * .17;
                width *= .9915;
                length -= 5;
                if (random() < .062 && width > .9) {
                    const side = random() < .5 ? -1 : 1;
                    vessel(x, y, angle + side * (.45 + random() * .5), width * (.5 + random() * .2), length * .62, bend * -.4 + side * .006, colour);
                }
            }
        }
        // Main vessels leave the disc in pairs: a dark vein and a thinner, brighter artery.
        const vein = '#6d1409';
        const artery = '#a52a12';
        [[-1.25, .0165, 400], [1.25, -.0165, 400], [-2.15, -.006, 210], [2.2, .006, 210], [-.62, .004, 120], [.66, -.004, 120], [3.05, .003, 160]].forEach(([angle, bend, length], i) => {
            const thick = i < 2 ? 1 : i < 4 ? .72 : .36;
            vessel(disc.x, disc.y, angle, 8.6 * thick, length, bend, vein);
            vessel(disc.x, disc.y, angle + (i % 2 ? .2 : -.2), 5.6 * thick, length * .95, bend * 1.06, artery);
        });

        // Optic disc with its paler cup, and a few vessels crossing it.
        glow(disc.x, disc.y, 62, [[0, 'rgb(255 236 178 / 1)'], [.36, 'rgb(255 222 146 / .98)'], [.62, 'rgb(250 188 98 / .92)'], [.76, 'rgb(240 150 70 / .42)'], [1, 'rgb(230 120 50 / 0)']]);
        [[-1.25, .0165], [1.25, -.0165], [-2.15, 0], [2.2, 0]].forEach(([angle, bend]) => vessel(disc.x + 3, disc.y, angle, 5.4, 52, bend, '#8c2410'));

        // Camera noise. Without it a drawing is unrealistically clean.
        const image = context.getImageData(0, 0, SIZE, SIZE);
        for (let i = 0; i < image.data.length; i += 4) {
            const noise = (random() + random() + random() - 1.5) * 3.5;
            image.data[i] += noise;
            image.data[i + 1] += noise;
            image.data[i + 2] += noise;
        }
        context.putImageData(image, 0, 0);
        const gray = new Float32Array(SIZE * SIZE);
        for (let i = 0; i < gray.length; i++) gray[i] = image.data[i * 4] * .299 + image.data[i * 4 + 1] * .587 + image.data[i * 4 + 2] * .114;
        return gray;
    }

    /* Runs in a background worker, so scrolling stays smooth while every blur level is scored. */
    function scorer() {
        onmessage = ({ data: { gray, size, first, step, steps } }) => {
            const blur = (source, sigma) => {
                const radius = Math.ceil(sigma * 3);
                const kernel = Array.from({ length: radius * 2 + 1 }, (_, i) => Math.exp(-((i - radius) ** 2) / (2 * sigma * sigma)));
                const total = kernel.reduce((sum, value) => sum + value, 0);
                const pass = (input, along, across) => {
                    const output = new Float32Array(input.length);
                    const line = new Float32Array(size + radius * 2);
                    for (let row = 0; row < size; row++) {
                        // Copy one line with its ends repeated, so the sum below never needs a bounds check.
                        for (let i = 0; i < line.length; i++) line[i] = input[row * across + Math.min(size - 1, Math.max(0, i - radius)) * along];
                        for (let i = 0; i < size; i++) {
                            let sum = 0;
                            for (let k = 0; k < kernel.length; k++) sum += line[i + k] * kernel[k];
                            output[row * across + i * along] = sum / total;
                        }
                    }
                    return output;
                };
                return pass(pass(source, 1, size), size, 1);
            };
            const laplacianVariance = pixels => {
                let sum = 0, squares = 0, count = 0;
                for (let y = 1; y < size - 1; y++) {
                    for (let x = 1; x < size - 1; x++) {
                        const i = y * size + x;
                        const value = pixels[i - size] + pixels[i + size] + pixels[i - 1] + pixels[i + 1] - 4 * pixels[i];
                        sum += value;
                        squares += value * value;
                        count++;
                    }
                }
                return squares / count - (sum / count) ** 2;
            };
            // Blurring twice adds up, so each level starts from the one before.
            for (let i = 0; i < steps; i++) {
                const sigma = first + i * step;
                gray = blur(gray, i ? Math.sqrt(sigma ** 2 - (sigma - step) ** 2) : first);
                postMessage(laplacianVariance(gray));
            }
            close();
        };
    }

    const scores = [];

    // Scores fall about a thousandfold along the slider, so they are plotted on a log scale.
    const LOW = .15, HIGH = 400;
    const height = score => site.clamp(Math.log(score / LOW) / Math.log(HIGH / LOW), 0, 1);
    for (const value of [1, 100, THRESHOLD]) {
        const line = plot.appendChild(document.createElement('b'));
        line.style.setProperty('--h', height(value));
        line.innerHTML = `<span>${value === THRESHOLD ? value.toFixed(1) : value}</span>`;
        line.classList.toggle('limit', value === THRESHOLD);
    }
    const dots = Array.from({ length: STEPS }, (_, i) => {
        const dot = plot.appendChild(document.createElement('i'));
        dot.style.setProperty('--x', i / (STEPS - 1));
        return dot;
    });
    function paintDots() {
        dots.forEach((dot, i) => {
            dot.hidden = scores[i] === undefined;
            if (dot.hidden) return;
            dot.style.setProperty('--h', height(scores[i]));
            dot.classList.toggle('pass', scores[i] > THRESHOLD);
        });
    }

    let slider;
    function change(sigma) {
        const index = site.clamp(Math.round((sigma - FIRST) / STEP), 0, STEPS - 1);
        canvas.style.filter = `blur(${(sigma * (canvas.clientWidth || SIZE) / SIZE).toFixed(2)}px)`;
        dots.forEach((dot, i) => dot.classList.toggle('now', i === index));
        const score = scores[index];
        if (score === undefined) return '';
        const keep = score > THRESHOLD;
        figure.classList.toggle('rejected', !keep);
        scoreText.textContent = `# ${score.toFixed(1)}`;
        verdict.textContent = keep ? '# True' : '# False';
        result.textContent = keep ? 'Sharp enough to use.' : 'Too blurry. The gate drops it before the model ever sees it.';
        return `Blur ${sigma.toFixed(1)}, score ${score.toFixed(1)}. ${result.textContent}`;
    }

    slider = site.control(panel, { format: value => value.toFixed(1), change });
    addEventListener('resize', () => slider.set(slider.value));

    // Start just before the section scrolls in. Each score fills in its own dot.
    let visible = false;
    function focus() {
        if (visible && scores.length === STEPS) slider.play(4, .8, 2400, t => 1 - (1 - t) ** 1.8);
    }
    const near = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        near.disconnect();
        const gray = drawRetina();
        const source = URL.createObjectURL(new Blob([`(${scorer})()`], { type: 'text/javascript' }));
        const worker = new Worker(source);
        worker.onmessage = ({ data }) => {
            scores.push(data);
            paintDots();
            slider.set(slider.value);
            if (scores.length < STEPS) return;
            URL.revokeObjectURL(source);
            focus();
        };
        worker.postMessage({ gray, size: SIZE, first: FIRST, step: STEP, steps: STEPS }, [gray.buffer]);
    }, { rootMargin: '900px 0px' });
    near.observe(figure);
    site.whenSeen(canvas, () => { visible = true; focus(); }, .5);
})();
