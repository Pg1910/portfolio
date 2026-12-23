/* Terahertz U-Net: one of its own predictions, thresholded live and scored against the ground truth. */
(() => {
    const WIDTH = 280, HEIGHT = 186;
    // Pixels as data, so they can be read even when the page is opened straight from disk.
    const TRUTH = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAARgAAAC6AQAAAABdVm9wAAABzklEQVR42u2YS27CMBCGxyaCVKqoD4CKj5Kj9Ahddpmj9Cg5SpC66JLuAkIMiwRKbMfzU9xKlTwbFOdjPG9bIcqSJUuWXxfFzN6i9h9rgVkRUSUwREQWYJ4BRnUyQ/M4Y4mIVJzpfaqjMWRmZm5ielTwj1r0wF0tglEcM2X/YwjQnpm7mS3AtDFmqORo/RzCzTt+OoZKTfJrDjAPjcwY6zKcKs4WYD4BZlfJvUyKmfkqX+vWt5mB/loAvpcA84rGsASYRaq+aADGAowBmKfmOskTNtuYnub7jJpkWmf5EGA+hhI5G3SMxNBGumDWnxh86eoX/4SYDS9Zy/lSNZDTCmBs+pnpZXPwnbtEexXTjAm80CQPFz0VOvUfz68aYKo/tMcCjAGYJcAoxOYWYAzALKdue1cz4NLOevoov7RzLM4VwNjw8nn89FIH9RShzRy/FqM7+OBZtDZUcK83CtyHbp8tY7eYeQvoKQGm8JnHRH1h3NcHn/Gy2KXsUxW/s30ZWQ8S59bba7iuuqboqAPsL69cZp9ojpUyw4AenWaubgDmPbS4HvUEMOt2VmY62eaNuakOC6A+fx5DVjJzlEdLI/YOa9meff7slCVLlnvlBHfQjcjH4hYBAAAAAElFTkSuQmCC';
    const PREDICTION = 'data:image/png;base64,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';   // probability in steps of 1/40, stored as value x 6

    const panel = document.getElementById('mask-control');
    const figure = document.getElementById('masks');
    const result = panel.querySelector('[data-result]');
    const [truthView, maskView] = ['[data-truth]', '[data-mask]'].map(name => {
        const canvas = figure.querySelector(name);
        canvas.width = WIDTH;
        canvas.height = HEIGHT;
        return canvas.getContext('2d', { willReadFrequently: true });
    });
    let truth, probability;

    async function read(source) {
        const image = new Image();
        image.src = source;
        await image.decode();
        maskView.drawImage(image, 0, 0);
        const { data } = maskView.getImageData(0, 0, WIDTH, HEIGHT);
        return Uint8Array.from({ length: WIDTH * HEIGHT }, (_, i) => data[i * 4]);
    }

    /** Colour one picture: a list of values from 0 to 1, looked up in the colormap. */
    function paint(view, value) {
        const image = view.createImageData(WIDTH, HEIGHT);
        const { lut } = site;
        for (let i = 0; i < WIDTH * HEIGHT; i++) {
            const at = Math.round(value(i) * 255) * 3;
            for (let c = 0; c < 3; c++) image.data[i * 4 + c] = lut[at + c];
            image.data[i * 4 + 3] = 255;
        }
        view.putImageData(image, 0, 0);
    }

    function change(threshold) {
        if (!truth) return '';
        const cut = Math.round(threshold * 40);
        let both = 0, marked = 0, found = 0;
        const codes = new Float32Array(truth.length);
        for (let i = 0; i < truth.length; i++) {
            const real = truth[i] > 127, guess = probability[i] >= cut;
            both += real && guess;
            marked += real;
            found += guess;
            codes[i] = real ? (guess ? 1 : .3) : (guess ? .55 : .06);
        }
        paint(maskView, i => codes[i]);
        const dice = 2 * both / (marked + found);
        const share = Math.round(both / marked * 100);
        result.textContent = `Dice ${dice.toFixed(2)} on this scan. It finds ${share}% of the marked area.`;
        return `Threshold ${threshold.toFixed(2)}. ${result.textContent}`;
    }
    const slider = site.control(panel, { format: value => value.toFixed(2), change });
    const keys = figure.querySelectorAll('.key i');
    const redraw = () => {
        [1, .55, .3].forEach((t, i) => keys[i].style.setProperty('--c', site.heat(t)));
        if (!truth) return;
        paint(truthView, i => truth[i] > 127 ? 1 : .06);
        slider.set(slider.value);
    };
    site.onMap(redraw);
    redraw();

    (async () => {
        truth = await read(TRUTH);
        probability = (await read(PREDICTION)).map(value => Math.round(value / 6));
        redraw();
        site.whenSeen(figure, () => slider.play(.95, .5, 2200, t => 1 - (1 - t) ** 2), .5);
    })();
})();
