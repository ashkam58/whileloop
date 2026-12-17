/* ==========================================================
   Loop Quest — question engine
   Seeded generators so every round is reproducible
   (the Teacher Answer Key shows exactly what students see).
   ========================================================== */
(function () {
  'use strict';

  // ---------- seeded RNG ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeRng(seed) {
    const r = mulberry32(seed);
    return {
      next: r,
      int: (a, b) => a + Math.floor(r() * (b - a + 1)),
      pick: (arr) => arr[Math.floor(r() * arr.length)],
      shuffle: (arr) => {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
          const j = Math.floor(r() * (i + 1));
          [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
      }
    };
  }

  const T = (b) => (b ? 'True' : 'False');
  function uniq(list) { return [...new Set(list.map(String))]; }
  function choicesFrom(rng, answer, distractors) {
    const set = uniq([answer, ...distractors]).filter((v) => v !== '' && v !== 'NaN');
    return rng.shuffle(set.slice(0, 4));
  }

  // Generic simple counting loop simulator -> trace rows
  // rows: [check text, value, result, what happens]
  function simCount({ v = 'i', start, op, limit, step, stepOp = '+', printIt = true, max = 40 }) {
    const ops = { '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b, '!=': (a, b) => a !== b };
    let x = start; const rows = []; const out = []; let laps = 0;
    while (true) {
      const ok = ops[op](x, limit);
      if (!ok) { rows.push([`${v} ${op} ${limit}`, x, 'False', 'Loop stops ✋']); break; }
      if (laps >= max) { rows.push([`${v} ${op} ${limit}`, x, 'True', '…forever! ♾️']); return { rows, out, laps, x, infinite: true }; }
      const before = x;
      if (stepOp === '+') x += step; else if (stepOp === '-') x -= step; else if (stepOp === '*') x *= step;
      if (printIt) out.push(before);
      rows.push([`${v} ${op} ${limit}`, before, 'True', `${printIt ? 'print ' + before + ', ' : ''}${v} → ${x}`]);
      laps++;
    }
    return { rows, out, laps, x, infinite: false };
  }
  const COLS = ['Check', 'Value', 'Result', 'What happens'];

  // ======================================================
  // EASY generators
  // ======================================================
  const GEN = {};

  GEN.countHops = (r) => {
    const a = r.int(0, 4), b = a + r.int(3, 7);
    const s = simCount({ start: a, op: '<', limit: b, step: 1, printIt: false });
    const ans = s.laps;
    return {
      type: 'choice', concept: 'Counting laps',
      code: `i = ${a}\nwhile i < ${b}:\n    print("Hop!")\n    i = i + 1`,
      prompt: 'How many times does Loopy print Hop?',
      answer: String(ans),
      choices: choicesFrom(r, ans, [ans + 1, ans - 1, b]),
      why: { [ans + 1]: 'So close! When i reaches ' + b + ', is i < ' + b + ' still True?', [b]: 'i starts at ' + a + ', not 0. Count the laps from ' + a + '.', [ans - 1]: 'Count again — the first lap happens when i is ' + a + '.' },
      trace: { cols: COLS, rows: s.rows },
      explain: [`i starts at ${a}.`, `The loop runs while i < ${b}: that is i = ${a} … ${b - 1}.`, `${b} − ${a} = ${ans} laps, so Hop! prints ${ans} times.`],
      hint: `Count the values of i that make i < ${b} True.`
    };
  };

  GEN.lastPrinted = (r) => {
    const a = r.int(1, 3), b = a + r.int(3, 6);
    const s = simCount({ start: a, op: '<=', limit: b, step: 1 });
    return {
      type: 'choice', concept: 'Condition <= vs <',
      code: `i = ${a}\nwhile i <= ${b}:\n    print(i)\n    i = i + 1`,
      prompt: 'What is the LAST number printed?',
      answer: String(b),
      choices: choicesFrom(r, b, [b - 1, b + 1, a]),
      why: { [b - 1]: '<= means "less than OR equal". Is ' + b + ' <= ' + b + '?', [b + 1]: 'i does become ' + (b + 1) + ', but the check fails before print runs.', [a]: 'That is the FIRST number. Keep going!' },
      trace: { cols: COLS, rows: s.rows },
      explain: [`<= includes the limit, so i = ${b} still passes.`, `After printing ${b}, i becomes ${b + 1} and ${b + 1} <= ${b} is False.`, `Last number printed: ${b}.`],
      hint: 'The symbol <= means "less than OR equal to".'
    };
  };

  GEN.countdown = (r) => {
    const n = r.int(3, 9);
    const variant = r.pick(['first', 'beforeBlast', 'count']);
    const s = simCount({ v: 'n', start: n, op: '>', limit: 0, step: 1, stepOp: '-' });
    const code = `n = ${n}\nwhile n > 0:\n    print(n)\n    n = n - 1\nprint("Blast off!")`;
    const base = { type: 'choice', concept: 'Countdown loops', code, trace: { cols: COLS, rows: s.rows } };
    if (variant === 'first') return Object.assign(base, { prompt: 'Which number is printed FIRST?', answer: String(n), choices: choicesFrom(r, n, [n - 1, 1, 0]), why: { [n - 1]: 'print runs BEFORE n goes down.' }, explain: [`n starts at ${n}.`, `${n} > 0 is True, so print(${n}) runs first.`], hint: 'Which line runs first inside the loop: print or n = n − 1?' });
    if (variant === 'beforeBlast') return Object.assign(base, { prompt: 'Which number is printed right before Blast off?', answer: '1', choices: choicesFrom(r, 1, [0, 2, n]), why: { 0: 'When n is 0, is 0 > 0 True? Nope — the loop stops first.' }, explain: ['When n = 1: 1 > 0 is True → print 1.', 'n becomes 0. 0 > 0 is False → loop ends.', 'Then "Blast off!" prints. So the last number is 1.'], hint: 'Is 0 > 0 True or False?' });
    return Object.assign(base, { prompt: 'How many numbers are printed before Blast off?', answer: String(n), choices: choicesFrom(r, n, [n + 1, n - 1, 0]), why: { [n + 1]: 'Zero is never printed — 0 > 0 is False.' }, explain: [`It prints ${n}, ${n - 1}, … 1.`, `That is ${n} numbers.`], hint: 'Write the numbers out: ' + n + ', ' + (n - 1) + ', …' });
  };

  GEN.valueAfter = (r) => {
    const x0 = r.int(0, 3), b = r.int(7, 13), st = r.pick([2, 3]);
    const s = simCount({ v: 'x', start: x0, op: '<', limit: b, step: st, printIt: false });
    const ans = s.x;
    return {
      type: 'choice', concept: 'Value after the loop',
      code: `x = ${x0}\nwhile x < ${b}:\n    x = x + ${st}\nprint(x)`,
      prompt: 'What number does print(x) show?',
      answer: String(ans),
      choices: choicesFrom(r, ans, [ans - st, b, ans + st]),
      why: { [ans - st]: 'That value still passes x < ' + b + ', so the loop runs one more time.', [b]: 'x jumps by ' + st + ' — does it ever land exactly on ' + b + '?' },
      trace: { cols: COLS, rows: s.rows },
      explain: [`x goes ${[x0].concat(s.rows.filter(rw => rw[2] === 'True').map(rw => rw[1] + st)).join(' → ')}.`, `${ans} < ${b} is False, so the loop stops.`, `print(x) shows ${ans}.`],
      hint: 'Jump x by ' + st + ' each lap until x < ' + b + ' is False.'
    };
  };

  const CONCEPT_BANK = [
    { prompt: 'A while loop keeps going as long as its condition is…', answer: 'True', choices: ['True', 'False', 'Zero', 'Printed'], why: { False: 'False is the STOP signal!' }, explain: ['While = "as long as". The body repeats as long as the condition is True.'], hint: 'Think: "keep eating WHILE you are hungry".' },
    { prompt: 'When does while lives > 0 stop?', code: 'lives = 3\nwhile lives > 0:\n    play()\n    lives = lives - 1', answer: 'When lives is 0', choices: ['When lives is 0', 'When lives is 1', 'Never', 'After 1 lap'], explain: ['lives goes 3 → 2 → 1 → 0.', '0 > 0 is False, so the loop stops at 0.'], hint: 'Is 0 > 0 True?' },
    { prompt: 'In while i < 5, what is i < 5 called?', answer: 'The condition', choices: ['The condition', 'The body', 'The update', 'The output'], explain: ['The question the loop asks before every lap is the condition.'], hint: 'It is a True/False question.' },
    { prompt: 'If the condition is False at the very start, the body runs…', answer: 'Zero times', choices: ['Zero times', 'One time', 'Forever', 'Twice'], why: { 'One time': 'A while loop checks BEFORE it runs, so it can skip completely.' }, explain: ['A while loop checks first. False at the start means the body is skipped.'], hint: 'Does the loop check before or after the first lap?' },
    { prompt: 'Which one is a real-life while loop?', answer: 'Stir WHILE soup is lumpy', choices: ['Stir WHILE soup is lumpy', 'Eat lunch at 1 pm', 'Buy 3 apples', 'Say hello once'], explain: ['A while loop repeats until a condition changes — we do not know how many stirs it takes!'], hint: 'Look for "keep doing it until something changes".' },
    { prompt: 'How does Python know which lines are inside the loop?', answer: 'Indentation (spaces)', choices: ['Indentation (spaces)', 'Curly brackets', 'Red colour', 'Capital letters'], explain: ['Python uses 4 spaces of indentation to show the loop body.'], hint: 'Look at the left edge of the code.' },
    { prompt: 'Which symbol must end the while line?', answer: ':', choices: [':', ';', '.', '!'], explain: ['Every while line ends with a colon : — it means "here comes the body".'], hint: 'It looks like two dots stacked up.' },
    { prompt: 'Which line moves this loop towards stopping?', code: 'n = 5\nwhile n > 0:\n    print(n)\n    n = n - 1', answer: 'n = n - 1', choices: ['n = n - 1', 'print(n)', 'n = 5', 'while n > 0:'], explain: ['The update line changes n so the condition can become False.'], hint: 'Which line changes n?' },
    { prompt: 'A loop that never stops is called…', answer: 'An infinite loop', choices: ['An infinite loop', 'A happy loop', 'A for loop', 'A broken print'], explain: ['If the condition never becomes False, the loop is infinite.'], hint: 'Infinity never ends…' },
    { prompt: 'Why use while instead of copying print 100 times?', answer: 'Less code, easy to change', choices: ['Less code, easy to change', 'It looks scarier', 'Python needs it', 'It prints in colour'], explain: ['Loops let 3 lines do the work of 100, and changing one number changes everything.'], hint: 'Imagine typing print 100 times…' },
    { prompt: 'while password != "pizza": — when does it stop?', answer: 'When password is "pizza"', choices: ['When password is "pizza"', 'After 3 tries', 'Never', 'Right away'], explain: ['!= means "not equal". It keeps asking until password equals "pizza".'], hint: '!= means "is NOT equal to".' },
    { prompt: 'What does != mean?', answer: 'Not equal to', choices: ['Not equal to', 'Equal to', 'Greater than', 'Wow equals'], explain: ['! means NOT, so != is "not equal to".'], hint: 'The ! means NOT.' }
  ];
  GEN.concept = (r) => {
    const q = r.pick(CONCEPT_BANK);
    return Object.assign({ type: 'choice', concept: 'Loop vocabulary', code: q.code || '' }, q, { choices: r.shuffle(q.choices) });
  };

  // ======================================================
  // MEDIUM generators
  // ======================================================
  GEN.sum = (r) => {
    const n = r.int(3, 7);
    let total = 0, i = 1; const rows = [];
    while (i <= n) { const before = total; total += i; rows.push([`i <= ${n}`, `i=${i}`, 'True', `total ${before} + ${i} = ${total}`]); i++; }
    rows.push([`i <= ${n}`, `i=${i}`, 'False', 'Loop stops ✋']);
    return {
      type: 'number', concept: 'Accumulator (running total)',
      code: `total = 0\ni = 1\nwhile i <= ${n}:\n    total = total + i\n    i = i + 1\nprint(total)`,
      prompt: 'What number is printed?', answer: String(total),
      why: { [total - n]: 'You stopped one lap early — i = ' + n + ' still passes i <= ' + n + '.', [n]: 'total adds up EVERY i, not just counts them.' },
      trace: { cols: COLS, rows },
      explain: [`total collects 1 + 2 + … + ${n}.`, `= ${total}.`],
      hint: 'Make a running total: add i each lap.'
    };
  };

  GEN.double = (r) => {
    const L = r.pick([20, 30, 50, 70, 100]), x0 = r.pick([1, 1, 3]);
    let x = x0, c = 0; const rows = [];
    while (x < L) { rows.push([`x < ${L}`, `x=${x}`, 'True', `x → ${x * 2}, count → ${c + 1}`]); x *= 2; c++; }
    rows.push([`x < ${L}`, `x=${x}`, 'False', 'Loop stops ✋']);
    const askX = r.next() < 0.5;
    return {
      type: 'number', concept: 'Growing (multiplying) loops',
      code: `x = ${x0}\ncount = 0\nwhile x < ${L}:\n    x = x * 2\n    count = count + 1\nprint(${askX ? 'x' : 'count'})`,
      prompt: askX ? 'What number is printed?' : 'How many times did x double?',
      answer: String(askX ? x : c), trace: { cols: COLS, rows },
      why: askX ? { [x / 2]: 'That still passes x < ' + L + ' — one more doubling!' } : { [c - 1]: 'Count the doubling that takes x past ' + L + ' too.' },
      explain: [`x doubles: ${[x0].concat(rows.slice(0, -1).map((_, k) => x0 * Math.pow(2, k + 1))).join(' → ')}.`, `${x} < ${L} is False, so it stops.`, askX ? `x = ${x}.` : `That is ${c} doublings.`],
      hint: 'Double x again and again until it is not less than ' + L + '.'
    };
  };

  GEN.stepCount = (r) => {
    const a = r.int(0, 3), st = r.pick([2, 3, 5]), b = a + st * r.int(3, 5) + r.int(0, st - 1);
    const s = simCount({ start: a, op: '<', limit: b, step: st });
    return {
      type: 'number', concept: 'Step size',
      code: `i = ${a}\nwhile i < ${b}:\n    print(i)\n    i = i + ${st}`,
      prompt: 'How many numbers are printed?', answer: String(s.laps),
      why: { [s.laps + 1]: 'Check the last value: does it still pass i < ' + b + '?', [b - a]: 'i jumps by ' + st + ', not by 1!' },
      trace: { cols: COLS, rows: s.rows },
      explain: [`Printed: ${s.out.join(', ')}.`, `That is ${s.laps} numbers.`],
      hint: `Write the numbers: ${a}, ${a + st}, … stop before reaching ${b}.`
    };
  };

  GEN.fillCond = (r) => {
    const n = r.int(4, 8);
    const ok = `i <= ${n}`;
    return {
      type: 'choice', concept: 'Choosing the condition',
      code: `i = 1\nwhile ____:\n    print(i)\n    i = i + 1`,
      prompt: `Which condition prints 1 to ${n}?`, answer: ok,
      choices: r.shuffle([ok, `i < ${n}`, `i > ${n}`, `i == ${n}`]),
      why: { [`i < ${n}`]: `That stops at ${n - 1}. We need ${n} too!`, [`i > ${n}`]: `1 > ${n} is False right away — zero laps.`, [`i == ${n}`]: `1 == ${n} is False at the start, so nothing prints.` },
      trace: { cols: COLS, rows: simCount({ start: 1, op: '<=', limit: n, step: 1 }).rows },
      explain: [`We want i = 1 … ${n} to pass.`, `i <= ${n} is True for ${n} and False for ${n + 1}. ✔`],
      hint: 'Test each choice with i = 1 and with i = ' + n + '.'
    };
  };

  GEN.sequence = (r) => {
    const a = r.int(1, 4), st = r.pick([2, 3]), b = a + st * r.int(3, 4);
    const s = simCount({ start: a, op: '<', limit: b, step: st });
    const ans = s.out.join(', ');
    const withB = s.out.concat([b]).join(', ');
    const fromNext = s.out.map(v => v + st).join(', ');
    const byOne = s.out.map((_, k) => a + k).join(', ');
    return {
      type: 'choice', concept: 'Tracing output',
      code: `i = ${a}\nwhile i < ${b}:\n    print(i)\n    i = i + ${st}`,
      prompt: 'What does this loop print?', answer: ans,
      choices: choicesFrom(r, ans, [withB, fromNext, byOne]),
      why: { [withB]: `${b} < ${b} is False — ${b} is never printed.`, [fromNext]: 'print runs BEFORE i grows.', [byOne]: `i grows by ${st}, not 1.` },
      trace: { cols: COLS, rows: s.rows },
      explain: [`Start ${a}, jump ${st}, stop before ${b}.`, `Output: ${ans}.`],
      hint: 'Print first, then add ' + st + '.'
    };
  };

  GEN.minus2 = (r) => {
    const n = r.int(5, 12);
    const s = simCount({ v: 'n', start: n, op: '>', limit: 0, step: 2, stepOp: '-' });
    return {
      type: 'number', concept: 'Countdown loops',
      code: `n = ${n}\nwhile n > 0:\n    print(n)\n    n = n - 2`,
      prompt: 'How many numbers are printed?', answer: String(s.laps),
      why: { [n]: 'n drops by 2 each lap, so it is quicker!' },
      trace: { cols: COLS, rows: s.rows },
      explain: [`Printed: ${s.out.join(', ')}.`, `${s.laps} numbers. Then n = ${s.x} and ${s.x} > 0 is False.`],
      hint: 'Count down by 2s: ' + n + ', ' + (n - 2) + ', …'
    };
  };

  // ======================================================
  // HARD generators
  // ======================================================
  GEN.bug = (r) => {
    const v = r.pick(['wrongDir', 'noUpdate', 'skipZero']);
    if (v === 'wrongDir') {
      const a = r.int(0, 2), b = r.int(5, 8);
      return {
        type: 'choice', concept: 'Debugging infinite loops',
        code: `i = ${a}\nwhile i < ${b}:\n    print(i)\n    i = i - 1`,
        prompt: `This loop never ends! Which fix prints ${a} up to ${b - 1}?`,
        answer: 'Change i - 1 to i + 1', choices: r.shuffle(['Change i - 1 to i + 1', 'Change < to >', 'Delete print(i)', `Change i = ${a} to i = ${b + 5}`]),
        why: { 'Change < to >': `${a} > ${b} is False at the start — it would print nothing.`, 'Delete print(i)': 'Still infinite — just quieter!', [`Change i = ${a} to i = ${b + 5}`]: 'That stops it, but it prints nothing at all.' },
        trace: { cols: COLS, rows: simCount({ start: a, op: '<', limit: b, step: 1, stepOp: '-', max: 5 }).rows },
        explain: ['i goes DOWN, so i < ' + b + ' stays True forever.', 'Make i go UP (i + 1) so it eventually reaches ' + b + '.'],
        hint: 'Is i moving towards ' + b + ' or away from it?'
      };
    }
    if (v === 'noUpdate') {
      const n = r.int(3, 6);
      return {
        type: 'choice', concept: 'Debugging infinite loops',
        code: `n = ${n}\nwhile n > 0:\n    print("Beep")`,
        prompt: 'Loopy beeps forever. What is missing?',
        answer: 'n = n - 1 inside the loop', choices: r.shuffle(['n = n - 1 inside the loop', 'A second print', 'n = n + 1 inside the loop', 'A colon after print']),
        why: { 'n = n + 1 inside the loop': 'n would grow, and n > 0 stays True forever.', 'A second print': 'More beeps, still forever!' },
        trace: { cols: COLS, rows: [[`n > 0`, n, 'True', 'Beep (n stays ' + n + ')'], [`n > 0`, n, 'True', 'Beep (n stays ' + n + ')'], [`n > 0`, n, 'True', '…forever! ♾️']] },
        explain: ['Nothing changes n, so n > 0 is True forever.', 'Add n = n - 1 (indented) so n reaches 0.'],
        hint: 'Which variable needs to change for the loop to stop?'
      };
    }
    const st = r.pick([3, 4]), n = st * r.int(2, 3) + 1;
    return {
      type: 'choice', concept: 'Debugging infinite loops',
      code: `n = ${n}\nwhile n != 0:\n    print(n)\n    n = n - ${st}`,
      prompt: 'Why does this loop never stop?',
      answer: `n jumps over 0`, choices: r.shuffle(['n jumps over 0', 'print is missing', 'n never changes', `${n} is too big`]),
      why: { 'n never changes': `n does change by ${st} each lap — look at which values it visits.` },
      trace: { cols: COLS, rows: simCount({ v: 'n', start: n, op: '!=', limit: 0, step: st, stepOp: '-', max: 4 }).rows },
      explain: [`n goes ${n} → ${n - st} → ${n - 2 * st} → … it skips 0!`, 'Fix: use while n > 0: so negatives also stop the loop.'],
      hint: 'List n: ' + n + ', ' + (n - st) + ', … does it ever equal 0 exactly?'
    };
  };

  GEN.digits = (r) => {
    const len = r.int(2, 6);
    let n = r.int(Math.pow(10, len - 1), Math.pow(10, len) - 1);
    const code = `n = ${n}\ncount = 0\nwhile n > 0:\n    n = n // 10\n    count = count + 1\nprint(count)`;
    const rows = []; let c = 0;
    while (n > 0) { const nn = Math.floor(n / 10); rows.push(['n > 0', n, 'True', `n → ${nn}, count → ${c + 1}`]); n = nn; c++; }
    rows.push(['n > 0', 0, 'False', 'Loop stops ✋']);
    return {
      type: 'number', concept: 'Digit loops (// 10)', code, prompt: 'What number is printed?', answer: String(c),
      trace: { cols: COLS, rows },
      explain: ['// 10 chops off the last digit.', 'Each lap removes one digit, so count = number of digits = ' + c + '.'],
      hint: '// 10 removes the last digit. How many chops until nothing is left?'
    };
  };

  GEN.breakSq = (r) => {
    const L = r.pick([20, 30, 40, 50, 60, 80, 99]);
    let i = 1; const rows = [];
    while (true) { if (i * i > L) { rows.push(['i*i > ' + L, `i=${i}, i*i=${i * i}`, 'True', 'break! 🛑']); break; } rows.push(['i*i > ' + L, `i=${i}, i*i=${i * i}`, 'False', `i → ${i + 1}`]); i++; }
    return {
      type: 'number', concept: 'while True + break',
      code: `i = 1\nwhile True:\n    if i * i > ${L}:\n        break\n    i = i + 1\nprint(i)`,
      prompt: 'What number is printed?', answer: String(i),
      why: { [i - 1]: `${i - 1} × ${i - 1} = ${(i - 1) * (i - 1)}, which is not > ${L}.` },
      trace: { cols: COLS, rows },
      explain: ['while True runs until break.', `The first i where i × i > ${L} is ${i} (${i}×${i}=${i * i}).`],
      hint: 'Square 1, 2, 3, … until the square is bigger than ' + L + '.'
    };
  };

  GEN.never = (r) => {
    const b = r.int(3, 8), a = b + r.int(0, 4);
    return {
      type: 'choice', concept: 'Zero-lap loops',
      code: `i = ${a}\nwhile i < ${b}:\n    print("Hi")\n    i = i + 1`,
      prompt: 'How many times is Hi printed?', answer: '0',
      choices: r.shuffle(['0', '1', 'Forever', String(a - b + 1)].filter((v, k, s) => s.indexOf(v) === k)),
      why: { 1: 'A while loop checks BEFORE the first lap.' },
      trace: { cols: COLS, rows: [[`i < ${b}`, a, 'False', 'Loop skipped ✋']] },
      explain: [`${a} < ${b} is False right at the start.`, 'The body never runs: 0 times.'],
      hint: 'Check the condition with the starting value first.'
    };
  };

  GEN.evenSum = (r) => {
    const n = r.int(4, 9);
    let total = 0; const rows = [];
    for (let i = 0; i <= n; i++) { const e = i % 2 === 0; rows.push([`i <= ${n}`, `i=${i}`, 'True', e ? `even → total ${total} + ${i} = ${total + i}` : 'odd → skip']); if (e) total += i; }
    rows.push([`i <= ${n}`, `i=${n + 1}`, 'False', 'Loop stops ✋']);
    return {
      type: 'number', concept: 'Loops + if inside',
      code: `total = 0\ni = 0\nwhile i <= ${n}:\n    if i % 2 == 0:\n        total = total + i\n    i = i + 1\nprint(total)`,
      prompt: 'What number is printed?', answer: String(total),
      trace: { cols: COLS, rows },
      explain: ['i % 2 == 0 is True for even numbers.', `Even numbers 0…${n} add up to ${total}.`],
      hint: 'Only add the even values of i.'
    };
  };

  GEN.hailstone = (r) => {
    let n = r.pick([3, 5, 6, 10, 12, 16]); const start = n;
    let steps = 0; const rows = [];
    while (n !== 1) { const nn = n % 2 === 0 ? n / 2 : 3 * n + 1; rows.push(['n != 1', n, 'True', `${n % 2 === 0 ? 'even → ÷2' : 'odd → ×3+1'} = ${nn}`]); n = nn; steps++; }
    rows.push(['n != 1', 1, 'False', 'Loop stops ✋']);
    return {
      type: 'number', concept: 'Loops + if inside',
      code: `n = ${start}\nsteps = 0\nwhile n != 1:\n    if n % 2 == 0:\n        n = n // 2\n    else:\n        n = 3 * n + 1\n    steps = steps + 1\nprint(steps)`,
      prompt: 'Hailstone numbers! What is printed?', answer: String(steps),
      trace: { cols: COLS, rows },
      explain: ['Even: halve it. Odd: ×3 + 1.', `Path: ${[start].concat(rows.slice(0, -1).map(rw => rw[3].split('= ')[1])).join(' → ')}.`, `${steps} steps to reach 1.`],
      hint: 'Use the trace tracker — write each n until you hit 1.'
    };
  };

  GEN.order = (r) => {
    const n = r.int(3, 6);
    const lines = ['i = 1', `while i <= ${n}:`, '    print(i)', '    i = i + 1', 'print("Done!")'];
    return {
      type: 'order', concept: 'Building a loop', code: '',
      prompt: `Build a loop that prints 1 to ${n}, then Done!`,
      lines, answer: lines.join('\n'), shuffled: r.shuffle(lines.map((l, k) => k)),
      trace: { cols: COLS, rows: simCount({ start: 1, op: '<=', limit: n, step: 1 }).rows },
      explain: ['1. Start: i = 1', '2. Condition: while i <= ' + n + ':', '3. Body: print(i)', '4. Update: i = i + 1', '5. After the loop (no indent): print("Done!")'],
      hint: 'Start → Condition → Body → Update. Lines after the loop have no indent.'
    };
  };

  // ---------- round recipes ----------
  const RECIPES = {
    easy: ['concept', 'countHops', 'lastPrinted', 'countdown', 'concept', 'valueAfter', 'countHops', 'countdown', 'concept', 'lastPrinted', 'valueAfter', 'countHops'],
    medium: ['countHops', 'sum', 'fillCond', 'sequence', 'lastPrinted', 'double', 'stepCount', 'minus2', 'valueAfter', 'sum', 'fillCond', 'double'],
    hard: ['stepCount', 'bug', 'digits', 'never', 'breakSq', 'evenSum', 'order', 'bug', 'sequence', 'hailstone', 'digits', 'breakSq'],
    boss: ['bug', 'breakSq', 'evenSum', 'hailstone', 'order', 'digits', 'double', 'never']
  };
  const TIER_SEED = { easy: 1000, medium: 2000, hard: 3000, boss: 4000, review: 9000 };

  function build(tier, gen, rng, idx) {
    const q = GEN[gen](rng);
    q.tier = tier; q.gen = gen; q.id = `${tier}-${idx + 1}`;
    if (q.type === 'number') q.answer = String(q.answer);
    return q;
  }
  function makeRound(tier, round) {
    const rng = makeRng(TIER_SEED[tier] + round * 97);
    return RECIPES[tier].map((g, k) => { const q = build(tier, g, rng, k); q.id = `${tier[0].toUpperCase()}${round}-${k + 1}`; return q; });
  }
  function makeReview(gens) {
    const rng = makeRng(Date.now() & 0xffff);
    const list = gens.length ? gens : ['countHops', 'sum', 'bug'];
    const out = [];
    for (let k = 0; k < 8; k++) out.push(build('review', list[k % list.length], rng, k));
    return out;
  }
  function warmupSet() {
    const rng = makeRng(77);
    return CONCEPT_BANK.slice(0, 10).map((q, k) => Object.assign({ type: 'choice', concept: 'Loop vocabulary', code: q.code || '', tier: 'warm', gen: 'concept', id: 'W-' + (k + 1) }, q, { choices: rng.shuffle(q.choices) }));
  }

  window.LoopQ = { makeRound, makeReview, warmupSet, makeRng, ROUNDS: 3, TIERS: ['easy', 'medium', 'hard'] };
})();
