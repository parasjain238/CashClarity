// ── Offer Parser ──────────────────────────────────────────────────────────────
function parseOffer(text) {
  const t = text.toLowerCase();
  const result = {
    pct: null, flatAmount: null, cap: null, minTxn: null,
    isFirstUser: false, merchantRestricted: false, bankSpecific: false,
    delayDays: null, expiryUrgent: false, conditions: []
  };

  // percentage
  const pctMatch = t.match(/(\d+(?:\.\d+)?)\s*%\s*cashback/);
  if (pctMatch) result.pct = parseFloat(pctMatch[1]);

  // flat amount
  const flatMatch = t.match(/flat\s*[₹rs\.]*\s*(\d+)\s*cashback/);
  if (flatMatch) result.flatAmount = parseInt(flatMatch[1]);

  // cap
  const capMatch = t.match(/up\s*to\s*[₹rs\.]*\s*(\d+)/);
  if (capMatch) result.cap = parseInt(capMatch[1]);

  // min transaction
  const minMatch = t.match(/(?:above|minimum|min|over|of)\s*[₹rs\.]*\s*(\d+)/);
  if (minMatch) result.minTxn = parseInt(minMatch[1]);

  // first user
  if (/first.time|new user|first user|first transaction|first order/i.test(t)) result.isFirstUser = true;

  // merchant restriction
  if (/select merchant|partner merchant|specific merchant|swiggy|zomato|bigbasket|amazon|flipkart/i.test(t)) result.merchantRestricted = true;

  // bank specific
  if (/hdfc|sbi|icici|axis|kotak|yes bank|credit card|debit card/i.test(t)) result.bankSpecific = true;

  // delay days
  const delayMatch = t.match(/(\d+)\s*(?:working\s*)?days?/);
  if (delayMatch) result.delayDays = parseInt(delayMatch[1]);

  // urgency
  if (/tonight|today|expires|limited/i.test(t)) result.expiryUrgent = true;

  return result;
}

function calcActualCashback(parsed, txnAmount) {
  if (!txnAmount) return null;
  if (parsed.minTxn && txnAmount < parsed.minTxn) return 0;
  let cb = 0;
  if (parsed.flatAmount) cb = parsed.flatAmount;
  else if (parsed.pct) cb = (txnAmount * parsed.pct) / 100;
  if (parsed.cap) cb = Math.min(cb, parsed.cap);
  return Math.round(cb);
}

function buildResultHTML(parsed, txnAmount) {
  const actual = calcActualCashback(parsed, txnAmount || 1000);
  const eligible = !(parsed.minTxn && txnAmount && txnAmount < parsed.minTxn);
  let score = 100;
  if (parsed.isFirstUser) score -= 30;
  if (parsed.merchantRestricted) score -= 20;
  if (parsed.bankSpecific) score -= 20;
  if (parsed.delayDays > 15) score -= 10;
  score = Math.max(score, 10);

  const scoreColor = score >= 70 ? 'var(--green)' : score >= 40 ? 'var(--yellow)' : 'var(--red)';

  const conditions = [];
  if (parsed.minTxn) conditions.push({ icon: '💰', text: `Minimum spend: ₹${parsed.minTxn}`, status: eligible ? 'ok' : 'fail', label: eligible ? '✅ Met' : '❌ Not Met' });
  if (parsed.isFirstUser) conditions.push({ icon: '👤', text: 'First-time / new user only', status: 'warn', label: '⚠️ Check eligibility' });
  if (parsed.bankSpecific) conditions.push({ icon: '🏦', text: 'Specific bank/card required', status: 'warn', label: '⚠️ Verify your card' });
  if (parsed.merchantRestricted) conditions.push({ icon: '🏪', text: 'Applicable at select merchants only', status: 'warn', label: '⚠️ Verify merchant' });
  if (parsed.delayDays) conditions.push({ icon: '⏰', text: `Cashback credited in ~${parsed.delayDays} days`, status: parsed.delayDays > 30 ? 'warn' : 'ok', label: parsed.delayDays > 30 ? '⚠️ Long wait' : '✅ Reasonable' });
  if (parsed.expiryUrgent) conditions.push({ icon: '🔥', text: 'Offer expires soon!', status: 'fail', label: '❌ Act fast' });
  if (conditions.length === 0) conditions.push({ icon: '✅', text: 'No major hidden conditions detected', status: 'ok', label: '✅ Clean offer' });

  return `
    <div class="result-breakdown">
      <div class="rb-header">
        <div>
          <div class="rb-amount">₹${actual !== null ? actual : '?'}</div>
          <div class="rb-label">Your actual cashback${txnAmount ? ` on ₹${txnAmount}` : ' (estimated on ₹1000)'}</div>
        </div>
      </div>
      <div class="eligibility-bar">
        <div class="ebar-label">Offer Transparency Score: <strong style="color:${scoreColor}">${score}/100</strong></div>
        <div class="ebar-track"><div class="ebar-fill" style="width:${score}%;background:${scoreColor}"></div></div>
      </div>
      <div class="rb-conditions">
        ${conditions.map(c => `
          <div class="rb-condition">
            <span class="cond-icon">${c.icon}</span>
            <div class="cond-text">
              ${c.text}<br/>
              <span class="cond-status ${c.status}">${c.label}</span>
            </div>
          </div>`).join('')}
      </div>
    </div>`;
}

// ── Hero Quick Decode ──────────────────────────────────────────────────────────
document.getElementById('hero-decode-btn').addEventListener('click', () => {
  const text = document.getElementById('hero-offer-input').value.trim();
  if (!text) return;
  const parsed = parseOffer(text);
  const actual = calcActualCashback(parsed, 1000);
  const el = document.getElementById('hero-decode-result');
  el.innerHTML = `
    <div style="margin-top:12px;padding:14px;background:var(--bg);border-radius:10px;border:1px solid var(--border)">
      <div style="font-size:12px;color:var(--muted);margin-bottom:8px">QUICK ANALYSIS</div>
      <div style="display:flex;gap:20px;flex-wrap:wrap;font-size:13px">
        ${parsed.pct ? `<span>📊 <strong>${parsed.pct}% cashback</strong></span>` : ''}
        ${parsed.flatAmount ? `<span>💵 <strong>Flat ₹${parsed.flatAmount}</strong></span>` : ''}
        ${parsed.cap ? `<span>🔒 Cap: <strong>₹${parsed.cap}</strong></span>` : ''}
        ${parsed.minTxn ? `<span>⬇️ Min spend: <strong>₹${parsed.minTxn}</strong></span>` : ''}
        ${parsed.isFirstUser ? `<span style="color:var(--yellow)">⚠️ First user only</span>` : ''}
        ${parsed.bankSpecific ? `<span style="color:var(--yellow)">⚠️ Card specific</span>` : ''}
        <span style="color:var(--green)">💸 ~₹${actual} on ₹1000</span>
      </div>
    </div>`;
});
document.getElementById('hero-offer-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('hero-decode-btn').click();
});

// ── Full Decoder ───────────────────────────────────────────────────────────────
document.getElementById('full-decode-btn').addEventListener('click', () => {
  const text = document.getElementById('full-offer-text').value.trim();
  if (!text) { alert('Please paste a cashback offer text first.'); return; }
  const parsed = parseOffer(text);
  const panel = document.getElementById('full-result-panel');
  panel.style.alignItems = 'flex-start';
  panel.innerHTML = buildResultHTML(parsed, parsed.minTxn ? parsed.minTxn + 100 : 1000);
  setTimeout(() => { const fill = panel.querySelector('.ebar-fill'); if (fill) fill.style.transition = 'width 1s ease'; }, 50);
});

// Sample chips
document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.getElementById('full-offer-text').value = chip.dataset.offer;
    if (chip.dataset.app) document.getElementById('payment-app-select').value = chip.dataset.app;
    if (chip.dataset.bank) document.getElementById('bank-select').value = chip.dataset.bank;
    document.getElementById('full-decode-btn').click();
    document.getElementById('decoder').scrollIntoView({ behavior: 'smooth' });
  });
});

// ── Calculator ─────────────────────────────────────────────────────────────────
document.getElementById('calc-btn').addEventListener('click', () => {
  const amount = parseFloat(document.getElementById('txn-amount').value) || 0;
  const pct = parseFloat(document.getElementById('cashback-pct').value) || 0;
  const cap = parseFloat(document.getElementById('cashback-cap').value) || Infinity;
  const minTxn = parseFloat(document.getElementById('min-txn').value) || 0;
  const type = document.querySelector('input[name="cashback-type"]:checked').value;

  const el = document.getElementById('calc-result');

  if (!amount) { el.innerHTML = `<div class="result-placeholder"><div class="placeholder-icon">⚠️</div><p>Enter a transaction amount</p></div>`; return; }
  if (amount < minTxn) {
    el.style.alignItems = 'flex-start';
    el.innerHTML = `<div class="calc-result-inner">
      <div class="cr-main">
        <div class="cr-amount" style="color:var(--red)">₹0</div>
        <div class="cr-label" style="color:var(--red)">Not eligible — below minimum spend</div>
      </div>
      <div class="cr-breakdown">
        <div class="cr-row"><span class="cr-row-label">Your Amount</span><span class="cr-row-val">₹${amount}</span></div>
        <div class="cr-row"><span class="cr-row-label">Minimum Required</span><span class="cr-row-val" style="color:var(--red)">₹${minTxn}</span></div>
        <div class="cr-row"><span class="cr-row-label">Shortfall</span><span class="cr-row-val" style="color:var(--red)">₹${minTxn - amount}</span></div>
      </div>
    </div>`;
    return;
  }

  let raw = type === 'flat' ? (pct || cap) : (amount * pct / 100);
  let actual = Math.min(raw, cap === Infinity ? raw : cap);
  let effectivePct = ((actual / amount) * 100).toFixed(2);

  el.style.alignItems = 'flex-start';
  el.innerHTML = `<div class="calc-result-inner">
    <div class="cr-main">
      <div class="cr-amount">₹${Math.round(actual)}</div>
      <div class="cr-label">Actual cashback you'll receive</div>
    </div>
    <div class="cr-breakdown">
      <div class="cr-row"><span class="cr-row-label">Transaction Amount</span><span class="cr-row-val">₹${amount}</span></div>
      <div class="cr-row"><span class="cr-row-label">Cashback Rate</span><span class="cr-row-val">${pct}%</span></div>
      <div class="cr-row"><span class="cr-row-label">Raw Cashback</span><span class="cr-row-val">₹${Math.round(raw)}</span></div>
      ${cap < Infinity ? `<div class="cr-row"><span class="cr-row-label">Cap Applied</span><span class="cr-row-val" style="color:var(--yellow)">₹${cap}</span></div>` : ''}
      <div class="cr-row"><span class="cr-row-label">Effective Rate</span><span class="cr-row-val highlight">${effectivePct}%</span></div>
      <div class="cr-row"><span class="cr-row-label">Amount After Cashback</span><span class="cr-row-val highlight">₹${Math.round(amount - actual)}</span></div>
    </div>
  </div>`;
});

// ── Offer Comparison ───────────────────────────────────────────────────────────
const OFFERS = {
  food: [
    { app: 'Google Pay', logo: '🔵', offer: '5% up to ₹50', pct: 5, cap: 50, min: 200, conditions: 'Any UPI payment', delay: '7 days' },
    { app: 'PhonePe', logo: '🟣', offer: '10% up to ₹75', pct: 10, cap: 75, min: 150, conditions: 'Swiggy / Zomato only', delay: '15 days' },
    { app: 'Paytm', logo: '🔷', offer: 'Flat ₹30', pct: 0, flat: 30, cap: 30, min: 299, conditions: 'Paytm wallet only', delay: '7 days' },
    { app: 'Amazon Pay', logo: '🟠', offer: '2% unlimited', pct: 2, cap: 9999, min: 0, conditions: 'Amazon Pay balance', delay: 'Instant' },
    { app: 'CRED', logo: '⚫', offer: '15% up to ₹100', pct: 15, cap: 100, min: 500, conditions: 'CRED members only', delay: '30 days' },
  ],
  shopping: [
    { app: 'Google Pay', logo: '🔵', offer: '2% up to ₹30', pct: 2, cap: 30, min: 500, conditions: 'Partner merchants', delay: '10 days' },
    { app: 'PhonePe', logo: '🟣', offer: '5% up to ₹60', pct: 5, cap: 60, min: 300, conditions: 'Flipkart / Myntra', delay: '15 days' },
    { app: 'Paytm', logo: '🔷', offer: '3% up to ₹50', pct: 3, cap: 50, min: 200, conditions: 'All merchants', delay: '7 days' },
    { app: 'Amazon Pay', logo: '🟠', offer: '5% on Amazon', pct: 5, cap: 9999, min: 0, conditions: 'Amazon.in only', delay: 'Instant' },
    { app: 'CRED', logo: '⚫', offer: '8% up to ₹200', pct: 8, cap: 200, min: 1000, conditions: 'CRED pay + min 500 coins', delay: '30 days' },
  ],
  bills: [
    { app: 'Google Pay', logo: '🔵', offer: '₹25 flat', pct: 0, flat: 25, cap: 25, min: 500, conditions: 'Electricity / Gas bills', delay: '7 days' },
    { app: 'PhonePe', logo: '🟣', offer: '2% up to ₹30', pct: 2, cap: 30, min: 100, conditions: 'All bill categories', delay: '10 days' },
    { app: 'Paytm', logo: '🔷', offer: '₹50 flat', pct: 0, flat: 50, cap: 50, min: 1000, conditions: 'SBI card users', delay: '30 days' },
    { app: 'Amazon Pay', logo: '🟠', offer: '1.5% up to ₹25', pct: 1.5, cap: 25, min: 200, conditions: 'Amazon Pay balance', delay: '7 days' },
    { app: 'CRED', logo: '⚫', offer: '10% up to ₹150', pct: 10, cap: 150, min: 500, conditions: 'CRED members', delay: '30 days' },
  ],
  travel: [
    { app: 'Google Pay', logo: '🔵', offer: '3% up to ₹100', pct: 3, cap: 100, min: 1000, conditions: 'Bus / Train bookings', delay: '15 days' },
    { app: 'PhonePe', logo: '🟣', offer: '5% up to ₹200', pct: 5, cap: 200, min: 1500, conditions: 'IRCTC / redBus only', delay: '20 days' },
    { app: 'Paytm', logo: '🔷', offer: '₹100 flat', pct: 0, flat: 100, cap: 100, min: 2000, conditions: 'First booking', delay: '30 days' },
    { app: 'Amazon Pay', logo: '🟠', offer: '2% up to ₹50', pct: 2, cap: 50, min: 500, conditions: 'Amazon Pay balance', delay: '7 days' },
    { app: 'CRED', logo: '⚫', offer: '12% up to ₹300', pct: 12, cap: 300, min: 2000, conditions: 'CRED travel partners', delay: '45 days' },
  ],
  groceries: [
    { app: 'Google Pay', logo: '🔵', offer: '5% up to ₹50', pct: 5, cap: 50, min: 300, conditions: 'Any grocery store', delay: '7 days' },
    { app: 'PhonePe', logo: '🟣', offer: '8% up to ₹80', pct: 8, cap: 80, min: 400, conditions: 'BigBasket only', delay: '15 days' },
    { app: 'Paytm', logo: '🔷', offer: '₹40 flat', pct: 0, flat: 40, cap: 40, min: 500, conditions: 'All grocery apps', delay: '10 days' },
    { app: 'Amazon Pay', logo: '🟠', offer: '3% unlimited', pct: 3, cap: 9999, min: 0, conditions: 'Amazon Fresh only', delay: 'Instant' },
    { app: 'CRED', logo: '⚫', offer: '10% up to ₹120', pct: 10, cap: 120, min: 800, conditions: 'CRED members', delay: '30 days' },
  ],
  fuel: [
    { app: 'Google Pay', logo: '🔵', offer: '1% up to ₹20', pct: 1, cap: 20, min: 500, conditions: 'Select fuel stations', delay: '7 days' },
    { app: 'PhonePe', logo: '🟣', offer: '2% up to ₹40', pct: 2, cap: 40, min: 1000, conditions: 'HP / BPCL stations', delay: '15 days' },
    { app: 'Paytm', logo: '🔷', offer: '₹25 flat', pct: 0, flat: 25, cap: 25, min: 1000, conditions: 'HPCL pumps', delay: '7 days' },
    { app: 'Amazon Pay', logo: '🟠', offer: '1% up to ₹15', pct: 1, cap: 15, min: 300, conditions: 'Any fuel station', delay: '7 days' },
    { app: 'CRED', logo: '⚫', offer: '3% up to ₹75', pct: 3, cap: 75, min: 1500, conditions: 'CRED members + HDFC card', delay: '30 days' },
  ],
  entertainment: [
    { app: 'Google Pay', logo: '🔵', offer: '10% up to ₹100', pct: 10, cap: 100, min: 200, conditions: 'BookMyShow', delay: '7 days' },
    { app: 'PhonePe', logo: '🟣', offer: '15% up to ₹150', pct: 15, cap: 150, min: 300, conditions: 'PVR / INOX only', delay: '15 days' },
    { app: 'Paytm', logo: '🔷', offer: '₹75 flat', pct: 0, flat: 75, cap: 75, min: 250, conditions: 'Paytm Movies', delay: '10 days' },
    { app: 'Amazon Pay', logo: '🟠', offer: '5% up to ₹50', pct: 5, cap: 50, min: 100, conditions: 'BookMyShow via Amazon Pay', delay: '7 days' },
    { app: 'CRED', logo: '⚫', offer: '20% up to ₹200', pct: 20, cap: 200, min: 500, conditions: 'CRED members', delay: '30 days' },
  ]
};

document.getElementById('compare-btn').addEventListener('click', () => {
  const amount = parseFloat(document.getElementById('compare-amount').value) || 0;
  const cat = document.getElementById('compare-category').value;
  const offers = OFFERS[cat] || OFFERS.food;
  const wrap = document.getElementById('compare-table-wrap');

  const results = offers.map(o => {
    let cb = 0;
    if (amount >= o.min) {
      cb = o.flat ? o.flat : Math.min((amount * o.pct / 100), o.cap);
    }
    return { ...o, cashback: Math.round(cb), eligible: amount >= o.min };
  }).sort((a, b) => b.cashback - a.cashback);

  const best = results[0].cashback;

  wrap.innerHTML = `<table class="compare-table">
    <thead><tr>
      <th>App</th><th>Offer</th><th>Min Spend</th>
      <th>Cashback${amount ? ` on ₹${amount}` : ''}</th>
      <th>Conditions</th><th>Credit Time</th>
    </tr></thead>
    <tbody>
      ${results.map((r, i) => `<tr>
        <td>${r.logo} <strong>${r.app}</strong>${i === 0 && r.cashback > 0 ? ' <span class="best-badge">BEST</span>' : ''}</td>
        <td>${r.offer}</td>
        <td>₹${r.min || 'None'}</td>
        <td style="color:${r.cashback === best && r.cashback > 0 ? 'var(--green)' : r.eligible ? 'var(--text)' : 'var(--red)'}">
          <strong>${r.eligible ? `₹${r.cashback}` : '❌ Not eligible'}</strong>
        </td>
        <td style="font-size:12px;color:var(--muted)">${r.conditions}</td>
        <td style="font-size:12px;color:var(--muted)">${r.delay}</td>
      </tr>`).join('')}
    </tbody>
  </table>`;
});

// ── Tracker ────────────────────────────────────────────────────────────────────
let transactions = [];

function renderTracker() {
  const list = document.getElementById('tracker-list');
  const summary = document.getElementById('tracker-summary');
  if (!transactions.length) {
    list.innerHTML = `<div class="tracker-empty"><div class="empty-icon">📋</div><p>No transactions tracked yet.<br/>Add one above to get started.</p></div>`;
    summary.style.display = 'none';
    return;
  }
  const now = new Date();
  let totalPending = 0, thisMonth = 0;

  list.innerHTML = transactions.map((t, i) => {
    const creditDate = new Date(t.addedAt);
    creditDate.setDate(creditDate.getDate() + parseInt(t.days));
    const daysLeft = Math.ceil((creditDate - now) / 86400000);
    const status = daysLeft <= 0 ? 'Credited ✓' : daysLeft <= 7 ? 'Due soon' : 'Pending';
    const statusClass = daysLeft <= 0 ? '' : daysLeft <= 7 ? 'soon' : 'pending';
    if (daysLeft > 0) {
      totalPending += t.cashback;
      if (creditDate.getMonth() === now.getMonth()) thisMonth += t.cashback;
    }
    return `<div class="tracker-item">
      <div class="ti-icon">🧾</div>
      <div class="ti-info">
        <div class="ti-merchant">${t.merchant}</div>
        <div class="ti-amount">Paid: ₹${t.amount} · Credit in ${t.days} days</div>
        <div class="ti-status ${statusClass}">${status}</div>
      </div>
      <div>
        <div class="ti-cashback">₹${t.cashback}</div>
        <div class="ti-date">${creditDate.toLocaleDateString('en-IN', { day:'numeric', month:'short' })}</div>
      </div>
      <button class="ti-remove" onclick="removeTransaction(${i})">✕</button>
    </div>`;
  }).join('');

  document.getElementById('total-pending').textContent = `₹${totalPending}`;
  document.getElementById('total-this-month').textContent = `₹${thisMonth}`;
  document.getElementById('total-txns').textContent = transactions.length;
  summary.style.display = 'grid';
}

window.removeTransaction = (i) => { transactions.splice(i, 1); renderTracker(); };

document.getElementById('tracker-add-btn').addEventListener('click', () => {
  const merchant = document.getElementById('tracker-merchant').value.trim();
  const amount = parseFloat(document.getElementById('tracker-amount').value) || 0;
  const cashback = parseFloat(document.getElementById('tracker-cashback').value) || 0;
  const days = document.getElementById('tracker-days').value;
  if (!merchant || !amount || !cashback) { alert('Please fill in merchant name, amount, and cashback.'); return; }
  transactions.unshift({ merchant, amount, cashback, days, addedAt: new Date() });
  document.getElementById('tracker-merchant').value = '';
  document.getElementById('tracker-amount').value = '';
  document.getElementById('tracker-cashback').value = '';
  renderTracker();
});

// ── Nav CTA scroll ─────────────────────────────────────────────────────────────
document.getElementById('nav-cta-btn').addEventListener('click', () => {
  document.getElementById('decoder').scrollIntoView({ behavior: 'smooth' });
});

// ── Animate stats on scroll ────────────────────────────────────────────────────
const observer = new IntersectionObserver((entries) => {
  entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
}, { threshold: 0.15 });
document.querySelectorAll('.trap-card, .stat-item, .score-card').forEach(el => observer.observe(el));
