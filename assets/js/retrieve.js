/* Clinical RAG. BM25Okapi as the project uses it (rank_bm25, default settings), over eight made-up notes. */
(() => {
    // ID prefixes follow the project: CN note, CV conversation, L lab, M monitor, CF full record, CS summary.
    const NOTES = [
        ['CN-014', 'Chest pain on climbing stairs for two weeks. Settles after five minutes of rest.'],
        ['CV-003', 'Patient: the pain moves into my left arm, and I feel breathless at night.'],
        ['M-007', 'Blood pressure 152 over 94 at rest. Pulse 88 and regular.'],
        ['L-021', 'Troponin within the normal range. Haemoglobin 13.1 g/dL.'],
        ['CF-001', 'Long history of high blood pressure, treated with amlodipine 5 mg daily.'],
        ['CN-019', 'Penicillin allergy with a rash in 2016. No known food allergy.'],
        ['CS-002', 'Possible stable angina. Stress test booked. To come back if chest pain starts at rest.'],
        ['CV-008', 'Doctor: do you smoke? Patient: I stopped ten years ago.']
    ];
    const K1 = 1.5, B = .75, EPSILON = .25;

    const words = text => text.toLowerCase().match(/[a-z0-9.]*[a-z0-9]/g) || [];
    const documents = NOTES.map(([, text]) => words(text));
    const averageLength = documents.reduce((sum, tokens) => sum + tokens.length, 0) / documents.length;

    const idf = new Map();
    for (const word of new Set(documents.flat())) {
        const count = documents.filter(tokens => tokens.includes(word)).length;
        idf.set(word, Math.log(documents.length - count + .5) - Math.log(count + .5));
    }
    // rank_bm25 lifts words found in over half the notes to a small positive weight.
    const floor = EPSILON * [...idf.values()].reduce((sum, value) => sum + value, 0) / idf.size;
    for (const [word, value] of idf) if (value < 0) idf.set(word, floor);

    const search = query => documents.map(tokens => query.reduce((score, word) => {
        const count = tokens.filter(token => token === word).length;
        return score + (idf.get(word) || 0) * count * (K1 + 1) / (count + K1 * (1 - B + B * tokens.length / averageLength));
    }, 0));

    const panel = document.getElementById('retrieve-control');
    const list = document.getElementById('notes');
    const input = panel.querySelector('input');
    const result = panel.querySelector('[data-result]');
    const buttons = [...panel.querySelectorAll('[data-queries] button')];

    const rows = NOTES.map(([id, text]) => {
        const element = list.appendChild(document.createElement('li'));
        element.innerHTML = '<span class="id"></span><span class="text"></span><span class="score"><span></span><i></i></span>';
        element.querySelector('.id').textContent = id;
        const [, body, score] = element.children;
        return { element, text, body, number: score.firstElementChild };
    });

    /** Rebuild a note's text with the matching words marked. */
    function highlight(row, query) {
        const parts = row.text.split(/([a-z0-9.]*[a-z0-9])/i).map((part, i) => {
            if (i % 2 === 0 || !query.includes(part.toLowerCase())) return part;
            const mark = document.createElement('mark');
            mark.textContent = part;
            return mark;
        });
        row.body.replaceChildren(...parts);
    }

    function run() {
        input.style.setProperty('--chars', Math.max(3, input.value.length));
        const query = words(input.value);
        const scores = search(query);
        const best = Math.max(...scores, 1e-9);
        const before = rows.map(row => row.element.offsetTop);
        const order = rows.map((_, i) => i).sort((a, b) => scores[b] - scores[a] || a - b);

        order.forEach((i, position) => {
            const row = rows[i];
            const hit = scores[i] > 0;
            if (list.children[position] !== row.element) list.insertBefore(row.element, list.children[position]);
            row.element.classList.toggle('hit', hit);
            row.element.style.setProperty('--s', scores[i] / best);
            row.element.style.setProperty('--c', site.ink(scores[i] / best));
            row.number.textContent = scores[i].toFixed(2);
            highlight(row, query);
        });
        if (!site.still) {
            rows.forEach((row, i) => {
                const moved = before[i] - row.element.offsetTop;
                if (moved) row.element.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)' });
            });
        }

        const hits = scores.filter(score => score > 0).length;
        if (!query.length) result.textContent = 'Type a symptom, a drug or a test.';
        else if (hits) result.textContent = hits === 1 ? '1 of 8 notes matches.' : `${hits} of 8 notes match.`;
        else result.textContent = 'No note uses that word. BM25 needs an exact match, so the real project also searches by meaning with FAISS.';
        buttons.forEach(button => button.setAttribute('aria-pressed', button.textContent === input.value.trim().toLowerCase()));
    }

    let typing;
    /** Type a query in, one letter at a time, so the ranking can be watched as it settles. */
    function type(text) {
        clearInterval(typing);
        if (site.still) { input.value = text; return run(); }
        let length = 0;
        typing = setInterval(() => {
            input.value = text.slice(0, ++length);
            run();
            if (length >= text.length) clearInterval(typing);
        }, 65);
    }

    input.addEventListener('focus', () => clearInterval(typing));
    input.addEventListener('input', () => { clearInterval(typing); result.setAttribute('role', 'status'); run(); });
    buttons.forEach(button => button.addEventListener('click', () => { result.setAttribute('role', 'status'); type(button.textContent); }));
    site.onMap(run);

    if (site.still) {
        run();
    } else {
        input.value = '';
        run();
        // Wait until the whole search box and the first few notes are both on screen.
        const start = () => { if (!input.value) type('chest pain'); };
        site.whenSeen(panel, () => site.whenSeen(list, start, .25), .9);
    }
})();
