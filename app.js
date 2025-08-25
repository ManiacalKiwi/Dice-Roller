'use strict';

// --- sanity ping ---
console.log('app.js loaded');

// ==== DOM refs ====
let form, sidesSel, countInput, trayEl, summaryEl, historyEl, rollBtn, clearBtn;

// ==== constants ====
const ROLL_DURATION_MS = 900;

// ==== boot ====
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

function init() {
  // grab elements
  form       = document.getElementById('controls');
  sidesSel   = document.getElementById('sides');
  countInput = document.getElementById('count');
  trayEl     = document.getElementById('tray');
  summaryEl  = document.getElementById('summary');
  historyEl  = document.getElementById('history');
  rollBtn    = document.getElementById('rollBtn');
  clearBtn   = document.getElementById('clearBtn');

  // log presence of each element
  ['controls','sides','count','tray','summary','history','rollBtn','clearBtn']
    .forEach(id => console.log(id, !!document.getElementById(id)));

  // guard: if core pieces missing, explain immediately
  if (!form || !sidesSel || !countInput || !trayEl) {
    console.error('Required elements missing. Check IDs in HTML.');
    if (summaryEl) summaryEl.textContent = 'Setup error: required elements missing. Check IDs.';
    return;
  }

  // wire events (both submit + click for safety)
  form.addEventListener('submit', onRollSubmit);
  rollBtn && rollBtn.addEventListener('click', (e) => { e.preventDefault(); onRollSubmit(e); });
  clearBtn && clearBtn.addEventListener('click', clearTray);

  summaryEl && (summaryEl.textContent = 'Ready. Choose a die and click Roll.');
}

function onRollSubmit(e) {
  e && e.preventDefault && e.preventDefault();

  const sides = clamp(parseInt(sidesSel.value, 10) || 6, 2, 100);
  const count = clamp(parseInt(countInput.value, 10) || 1, 1, 30);

  console.log('Rolling', count, `d${sides}`);

  // build dice tiles
  trayEl.innerHTML = '';
  const dice = [];
  for (let i = 0; i < count; i++) {
    const die = createDieTile(sides);
    trayEl.appendChild(die);
    dice.push(die);
  }

  // animate all dice
  Promise.all(dice.map(d => animateDie(d, sides, ROLL_DURATION_MS)))
    .then(values => {
      const total = values.reduce((a,b)=>a+b, 0);
      if (summaryEl) summaryEl.textContent =
        `Rolled ${count} × d${sides} → [ ${values.join(', ')} ]  Total: ${total}`;
      addHistoryEntry(sides, values, total);
      console.log('Result:', values, 'Total:', total);
    })
    .catch(err => {
      console.error('Roll failed:', err);
      if (summaryEl) summaryEl.textContent = 'Error during roll. See console.';
    });
}

function createDieTile(sides) {
  // Make a <div> that will visually represent one die in the tray
  const el = document.createElement('div');

  // Two classes: generic "die" + specific "d{sides}" (e.g., "d6"),
  // so CSS can color/style each die type differently.
  el.className = `die d${sides}`;

  // Accessibility: screen readers can announce “d6”, “d20”, etc.
  el.setAttribute('aria-label', `d${sides}`);

  // Placeholder while the animation begins (replaced with numbers while rolling)
  el.textContent = '·';

  return el;
}

function animateDie(el, sides, durationMs) {
  // Return a Promise so the caller can await this die finishing
  return new Promise(resolve => {
    // High-resolution start time for smooth animation timing
    const start = performance.now();

    // Add rolling class for CSS wiggle/spin animation
    el.classList.add('rolling');

    // Helper: random integer 1..sides (one “face” of the die)
    const jitter = () => randInt(1, sides);

    // Per-frame callback driven by the browser (smooth, synced to refresh rate)
    const frame = (now) => {
      const elapsed = now - start;

      // Stop condition: when we’ve animated for durationMs,
      // pick a final face, show it, remove animation, resolve the Promise.
      if (elapsed >= durationMs) {
        const final = jitter();
        el.textContent = String(final);
        el.classList.remove('rolling');
        resolve(final);
        return;
      }

      // During the roll: keep showing new random faces quickly
      el.textContent = String(jitter());

      // Ask the browser to call us again on the next animation frame
      requestAnimationFrame(frame);
    };

    // Kick off the first animation frame
    requestAnimationFrame(frame);
  });
}

function addHistoryEntry(sides, values, total) {
  if (!historyEl) return;

  // Make a new <li> like: "12:34:56 PM  d6 → [ 3, 5, 2 ]  Total: 10"
  const li = document.createElement('li');
  const time = new Date().toLocaleTimeString();
  li.innerHTML =
    `<span class="meta">${time}</span> d${sides} → [ ${values.join(', ')} ]  <strong>Total: ${total}</strong>`;

  // Put newest at the top
  historyEl.prepend(li);

  // Keep the list small and tidy
  while (historyEl.children.length > 10) {
    historyEl.removeChild(historyEl.lastElementChild);
  }
}

function clearTray() {
  // Remove all dice tiles from the tray
  trayEl && (trayEl.innerHTML = '');

  // Reset the status text if it exists
  summaryEl && (summaryEl.textContent = 'Cleared. Ready.');
}

// Inclusive random integer helper: returns an int from min to max.
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Clamp helper: keep n within [lo, hi]
function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}