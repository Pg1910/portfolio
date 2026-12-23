/* Shared pieces: the colormaps, a few helpers, and the live-value control every demo uses. */
const site = (() => {
    // 33 evenly spaced samples of each matplotlib colormap.
    const MAPS = {
        plasma: '0d08872206903105973f049c4c02a15901a56600a77201a87e03a88a09a59511a1a01a9caa2395b32c8ebc3587c43e7fcc4778d35171da5a6ae06363e66c5ceb7655f0804ef58b47f89540fba139fdac33feb82cfdc527fcd225f8df25f4ed27f0f921',
        viridis: '440154470d6048186a482374472d7b4537814240863e49893b528b375b8d33638d2f6b8e2c728e297a8e26828e23898e21918c1f988b1fa08822a78528ae8032b67a3fbc734ec36b5ec96270cf5784d44b98d83eaddc30c2df23d8e219ece51bfde725',
        cividis: '00224e00285b002e6a0533711a386f273e6e32436d3b496c434e6c4b546c535a6d5a5f6e61656f686a716f70737676767d7c788482798c8878938e789b9476a39a74aba072b4a76fbcae6cc4b468cdbb63d5c25edec958e7d150f0d846f9e03afee838',
        gray_r: 'fffffff7f7f7efefefe7e7e7dfdfdfd7d7d7cfcfcfc7c7c7bfbfbfb7b7b7afafafa7a7a79f9f9f9797978f8f8f8787877f7f7f7777776f6f6f6767675f5f5f5757574f4f4f4747473f3f3f3737372f2f2f2727271f1f1f1717170f0f0f070707000000'
    };

    // Expand each one to a 256-colour lookup table.
    const luts = {};
    for (const [name, hex] of Object.entries(MAPS)) {
        const stops = hex.match(/../g).map(pair => parseInt(pair, 16));
        const last = stops.length / 3 - 1;
        const lut = luts[name] = new Uint8ClampedArray(256 * 3);
        for (let i = 0; i < 256; i++) {
            const at = i / 255 * last;
            const from = Math.min(Math.floor(at), last - 1);
            for (let c = 0; c < 3; c++) {
                lut[i * 3 + c] = stops[from * 3 + c] + (stops[from * 3 + 3 + c] - stops[from * 3 + c]) * (at - from);
            }
        }
    }

    const root = document.documentElement;
    const repaint = [];
    let lut = luts[root.dataset.map] || luts.plasma;

    const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
    const index = t => Math.round(clamp(t, 0, 1) * 255) * 3;
    /** Colour of a value from 0 to 1 in the current colormap. */
    const heat = t => { const i = index(t); return `rgb(${lut[i]} ${lut[i + 1]} ${lut[i + 2]})`; };
    /** The same, kept in the part of the map that stays readable as text on the background. */
    const ink = t => root.dataset.map === 'gray_r' ? heat(.72 + .28 * t) : heat(.64 + .36 * t);
    /** Black or white, whichever reads better on top of heat(t). The better one always has a contrast above 4.5. */
    const onHeat = t => {
        const i = index(t);
        const [r, g, b] = [lut[i], lut[i + 1], lut[i + 2]].map(v => v <= 10 ? v / 3294.6 : ((v / 255 + .055) / 1.055) ** 2.4);
        return r * .2126 + g * .7152 + b * .0722 > .179 ? '#000' : '#fff';
    };

    function setMap(name) {
        root.dataset.map = name;
        lut = luts[name];
        root.style.setProperty('--ramp', `linear-gradient(90deg, ${Array.from({ length: 17 }, (_, i) => heat(name === 'gray_r' ? .3 + i / 23 : i / 16)).join(', ')})`);
        document.querySelector('meta[name="theme-color"]').content = heat(0).replace(/ /g, ', ');
        repaint.forEach(paint => paint());
    }

    /** Run a function once, when enough of an element is on screen, or enough of the screen is filled by it. */
    function whenSeen(element, callback, share = .4) {
        const observer = new IntersectionObserver(entries => {
            const seen = entries.some(entry => entry.isIntersecting
                && (entry.intersectionRatio >= share || entry.intersectionRect.height >= innerHeight * share));
            if (!seen) return;
            observer.disconnect();
            callback();
        }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
        observer.observe(element);
    }

    /** Run a function once, when an element is about to scroll in. Keeps heavier demos out of the page's first moments. */
    function whenNear(element, callback) {
        const observer = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            observer.disconnect();
            callback();
        }, { rootMargin: '900px 0px' });
        observer.observe(element);
    }

    /** Animate from 0 to 1. Returns a function that stops it. */
    function tween(ms, step, done) {
        let frame, start;
        const tick = now => {
            start ??= now;
            const t = Math.min(1, (now - start) / ms);
            step(t);
            if (t < 1) frame = requestAnimationFrame(tick); else if (done) done();
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }

    /** Wire up a control: its slider, the number in the code, and what happens when either moves. */
    function control(element, { format = String, change }) {
        const input = element.querySelector('input[type="range"]');
        const value = element.querySelector('[data-value]');
        const [min, max, step] = [input.min, input.max, input.step].map(Number);
        let stop = () => {};
        let touched = false;
        let target = null;      // where a running sweep will end

        function paint() {
            const now = Number(input.value);
            const t = (now - min) / (max - min);
            element.style.setProperty('--p', t);
            element.style.setProperty('--heat', ink(t));
            value.textContent = format(now);
            input.setAttribute('aria-valuetext', change(now, t) || format(now));
        }
        function set(next) {
            input.value = next;
            paint();
        }
        function halt() {
            stop();
            target = null;
        }
        /** Sweep the value once so the visitor sees what it does. Any touch from them takes over. */
        function play(from, to, ms, ease = t => t) {
            halt();
            if (root.dataset.animate !== 'true') return set(to);
            target = to;
            stop = tween(ms, t => {
                set(from + (to - from) * ease(t));
                if (t === 1) target = null;
            });
        }
        function touch() {
            touched = true;
            halt();
        }

        input.addEventListener('pointerdown', touch);
        input.addEventListener('keydown', touch);
        input.addEventListener('input', () => { touch(); paint(); });

        value.addEventListener('pointerdown', event => {
            touch();
            event.preventDefault();
            value.setPointerCapture(event.pointerId);
            const startX = event.clientX;
            const startValue = Number(input.value);
            const move = moved => {
                const raw = startValue + (moved.clientX - startX) / 260 * (max - min);
                set(clamp(Math.round((raw - min) / step) * step + min, min, max));
            };
            const end = () => {
                value.removeEventListener('pointermove', move);
                value.removeEventListener('pointerup', end);
                value.removeEventListener('pointercancel', end);
            };
            value.addEventListener('pointermove', move);
            value.addEventListener('pointerup', end);
            value.addEventListener('pointercancel', end);
        });

        repaint.push(paint);
        paint();
        return {
            play,
            /** A sweep on first sight. It's skipped if the visitor has already set a value of their own. */
            intro: (...sweep) => { if (!touched) play(...sweep); },
            set: next => { halt(); set(next); },
            /** Set by the visitor, by dragging the figure instead of the slider. */
            drag: next => { touch(); set(next); },
            refresh: paint,
            get value() { return target ?? Number(input.value); }
        };
    }

    /** Draw the "zoomed in from here" shape between two boxes, both measured inside the same container. */
    function beam(path, container, from, to) {
        const { left: x, top: y } = container.getBoundingClientRect();
        const sideways = to.left >= from.right;
        const points = sideways
            ? [[from.right, from.top], [to.left, to.top], [to.left, to.bottom], [from.right, from.bottom]]
            : [[from.left, from.bottom], [to.left, to.top], [to.right, to.top], [from.right, from.bottom]];
        path.setAttribute('d', `M${points.map(point => `${(point[0] - x).toFixed(1)} ${(point[1] - y).toFixed(1)}`).join('L')}Z`);
    }

    /** Repeatable random numbers, so drawings look the same on every visit. */
    function random(seed) {
        return () => {
            seed = seed + 0x6d2b79f5 | 0;
            let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }

    return {
        beam, clamp, control, heat, ink, onHeat, random, setMap, tween, whenNear, whenSeen,
        get lut() { return lut; },
        /** True when animations are off, by the device's setting or the switch in the header. */
        get still() { return root.dataset.animate !== 'true'; },
        onMap: paint => repaint.push(paint)
    };
})();
site.setMap(document.documentElement.dataset.map);
