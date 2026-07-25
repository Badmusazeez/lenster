async function api(path, options) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function shortAddr(addr) {
  if (!addr) return '';
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function renderStats(health, chains) {
  const el = document.getElementById('stats');
  el.innerHTML = [
    ['Mode', health.mode || '—'],
    ['Watched', String(health.watched ?? 0)],
    ['Alerts', String(health.alertsCached ?? 0)],
    ['Plan', health.plan || '—'],
    ['Stale', health.stale ? 'yes' : 'no'],
    ['Precision', health.precision?.precision ?? 'n/a']
  ]
    .map(
      ([label, value]) =>
        `<div class="stat"><strong>${value}</strong><span>${label}</span></div>`
    )
    .join('');

  const chips = document.getElementById('chains');
  chips.innerHTML = (chains.chains || [])
    .map((c) => `<span class="chip">${c.name}</span>`)
    .join('');
}

function renderWallets(wallets) {
  const rows = document.getElementById('walletRows');
  if (!wallets.length) {
    rows.innerHTML = `<tr><td colspan="4">No wallets yet.</td></tr>`;
    return;
  }
  rows.innerHTML = wallets
    .map(
      (w) => `
      <tr>
        <td>${escapeHtml(w.label)}</td>
        <td>${escapeHtml(w.category)}</td>
        <td><span class="badge ${escapeHtml(w.labelConfidence)}">${escapeHtml(
          w.labelConfidence
        )}</span></td>
        <td class="mono" title="${escapeHtml(w.address)}">${shortAddr(w.address)}</td>
      </tr>`
    )
    .join('');
}

function renderAlerts(alerts) {
  const feed = document.getElementById('alertFeed');
  if (!alerts.length) {
    feed.innerHTML = `<div class="alert"><p>No alerts yet. Click <strong>Scan now</strong> or wait for live transfers.</p></div>`;
    return;
  }
  feed.innerHTML = alerts
    .slice(0, 20)
    .map((a) => {
      const t = a.transfer || {};
      const e = a.explanation || {};
      const impact = e.impact || {};
      return `
      <article class="alert">
        <h3>${escapeHtml(a.watchedWallet?.label || 'Wallet')} · ${escapeHtml(
          e.intent || 'unknown'
        )}</h3>
        <div class="meta">
          ${escapeHtml(t.chainName || t.chainKey || 'chain')} ·
          ${escapeHtml(String(t.amount ?? ''))} ${escapeHtml(t.tokenSymbol || '')} ·
          impact ${escapeHtml(String(impact.score ?? '—'))}/100 ·
          ${escapeHtml(impact.directionBias || 'neutral')}
        </div>
        <p>${escapeHtml(e.summary || '')}</p>
        <p>${escapeHtml(e.whyMoved || '')}</p>
        <p><a href="${escapeHtml(a.explorerUrl || '#')}" target="_blank" rel="noreferrer">View tx</a></p>
      </article>`;
    })
    .join('');
}

function renderPlans(plans) {
  const el = document.getElementById('plans');
  el.innerHTML = (plans || [])
    .map(
      (p) => `
    <article class="price">
      <h3>${escapeHtml(p.name)}</h3>
      <div class="amount">$${p.priceUsdPerMonth}<small>/mo</small></div>
      <p>${escapeHtml(p.buyer)}</p>
      <ul>${(p.features || []).map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>
    </article>`
    )
    .join('');
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function refresh() {
  const [health, wallets, alerts, pricing, chains] = await Promise.all([
    api('/health'),
    api('/wallets?watchOnly=1'),
    api('/alerts?limit=20'),
    api('/pricing'),
    api('/chains')
  ]);
  renderStats(health, chains);
  renderWallets(wallets.wallets || []);
  renderAlerts(alerts.alerts || []);
  renderPlans(pricing.plans || []);
}

async function init() {
  document.getElementById('pollBtn').addEventListener('click', async () => {
    const btn = document.getElementById('pollBtn');
    btn.disabled = true;
    btn.textContent = 'Scanning…';
    try {
      await api('/poll', { method: 'POST', body: '{}' });
      await refresh();
    } catch (error) {
      alert(error.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Scan now';
    }
  });

  document.getElementById('addForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    const msg = document.getElementById('formMsg');
    try {
      await api('/wallets', {
        method: 'POST',
        body: JSON.stringify({
          address: data.address,
          category: data.category,
          label: data.label,
          labelConfidence: data.labelConfidence,
          watch: true
        })
      });
      form.reset();
      msg.hidden = false;
      msg.textContent = 'Wallet added to watchlist.';
      await refresh();
    } catch (error) {
      msg.hidden = false;
      msg.textContent = error.message;
    }
  });

  await refresh();
  setInterval(() => {
    refresh().catch(() => {});
  }, 30000);
}

init().catch((error) => {
  document.getElementById('stats').innerHTML = `<div class="stat"><span>${escapeHtml(
    error.message
  )}</span></div>`;
});
