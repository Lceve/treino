const CACHE = 'treino-v39';
const STATE = 'treino-state';
const SHELL = ['./', './index.html', './manifest.webmanifest', './trophy3-192.png', './trophy3-512.png', './badge-96.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== STATE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.endsWith('/state.json')) return;
  // manifesto e ícones: sempre da rede primeiro, pra o ícone novo aparecer na instalação
  if (url.origin === location.origin && /\.(webmanifest|png)$/.test(url.pathname)) {
    e.respondWith(fetch(req).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return r; }).catch(() => caches.match(req)));
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return r; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  if (url.origin === location.origin || url.host.endsWith('googleapis.com') || url.host.endsWith('gstatic.com')) {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(r => {
          if (r.ok || r.type === 'opaque') { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return r;
        }).catch(() => hit);
        return hit || net;
      })
    );
  }
});

/* ---------- notificações ---------- */
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const SCHED_FALLBACK = { 1: 'A (Superior A)', 2: 'B (Inferior A)', 4: 'C (Superior B)', 5: 'D (Inferior B)' };
const fmtL = ml => (ml / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' L';

async function getState() {
  try { const c = await caches.open(STATE); const r = await c.match('state.json'); return r ? await r.json() : null; } catch (_) { return null; }
}

function compose(kind, st) {
  const now = new Date(), today = ymd(now), yest = ymd(new Date(now.getTime() - 864e5)), dow = now.getDay();
  const fresh = st && st.date === today, fromYest = st && st.date === yest;
  const sched = (st && st.sched) || SCHED_FALLBACK;
  const gym = sched[dow], corpo = dow === 3, weekend = dow === 0 || dow === 6;
  const streak = st ? st.streak || 0 : 0;
  const debtNow = fresh ? st.debt : (fromYest && st.hasReq && !st.allDone ? 'compensar o que faltou ontem: ' + st.missing.join(', ') : null);
  const T = (title, body, extra = {}) => ({ title, body, ...extra });

  if (kind === 'manha') {
    const hoje = gym ? `Treino ${gym} às 19h` : corpo ? 'Missão de corpo às 19h' : 'Dia de descanso';
    if (debtNow) return T('[SISTEMA] Dá pra compensar hoje', `Ontem ficou faltando. Faça hoje junto com o do dia e a ofensiva volta. Hoje: ${hoje}.`, { tab: 'heroi', urgent: true });
    return T('[SISTEMA] Missões liberadas', `${hoje}. Bônus: proteína, água e sono.${streak ? ` Ofensiva: ${streak} dias.` : ''}`, { tab: 'heroi' });
  }
  if (kind === 'semana') {
    const w = st && st.week;
    if (!w) return T('[SISTEMA] Resumo da semana', 'Abra o app pra ver como foi sua semana.', { tab: 'prog' });
    const vp = w.prev ? Math.round((w.vol - w.prev) / w.prev * 100) : null;
    const parts = [`${w.treinos} ${w.treinos === 1 ? 'treino' : 'treinos'}`];
    if (vp !== null) parts.push(`volume ${vp >= 0 ? '+' : ''}${vp}% vs semana passada`);
    if (w.boss) parts.push(w.boss.dead ? `${w.boss.n} derrotado` : `${w.boss.n} escapou com ${w.boss.left.toLocaleString('pt-BR')} de vida`);
    if (w.month) parts.push(`${w.month.n}: ${w.month.left.toLocaleString('pt-BR')} de vida, ${w.month.req}/${w.month.reqT} requisitos`);
    if (w.low && w.low.length) parts.push(`foque em ${w.low.join(', ')}`);
    return T('[SISTEMA] Resumo da semana', parts.join(' · ') + '.', { tab: 'prog' });
  }
  if (kind === 'treino') {
    if (weekend) return compose('agua', st);
    if (fresh && st.trained && !st.debt) return T('Treino de hoje já feito ✓', 'Agora é comer bem e dormir cedo.', { silent: true, tab: 'heroi' });
    if (debtNow) return T('Treino em dobro às 19h', `Hoje tem reposição: o treino do dia + o que faltou. Já está montado na aba Treino.`, { tab: 'treino', urgent: true });
    if (corpo) return T('Missão de corpo às 19h', 'Flexões, agachamentos, abdominais e trote. 1 hora pra começar.', { tab: 'heroi' });
    return T(`Treino ${gym || ''} às 19h`, 'Faltando 1 hora. Come algo leve agora (banana, pão) pra ter energia.', { tab: 'treino' });
  }
  if (kind === 'fim' || kind === 'ultima') {
    const last = kind === 'ultima';
    if (fresh && (st.allDone || !st.hasReq)) {
      return last ? T('Hora de desacelerar 😴', 'Pra bater 7h de sono, deita até meia-noite. Registre o sono amanhã cedo.', { silent: true })
                  : T('Missões cumpridas ✓', `Ofensiva garantida: ${streak} ${streak === 1 ? 'dia' : 'dias'}.`, { silent: true, tab: 'heroi' });
    }
    if (weekend && !debtNow) return last ? T('Hora de desacelerar 😴', 'Dorme cedo que segunda tem treino.', { silent: true }) : T('Descanso garantido', `Fim de semana conta pra ofensiva. Bate a proteína e a água.`, { silent: true, tab: 'hoje' });
    const falta = fresh ? st.missing.map(x => x[0].toLowerCase() + x.slice(1)).join(' e ') : (gym ? `o treino ${gym}` : corpo ? 'a missão de corpo' : 'as missões');
    return last ? T('[SISTEMA] Última chamada', `Falta ${falta}. Até meia-noite, senão vira penalidade amanhã e a ofensiva fica em risco.`, { tab: 'heroi', urgent: true })
                : T('[SISTEMA] Missão incompleta', `Ainda falta ${falta}. Se não fizer hoje, amanhã você paga em dobro.`, { tab: 'heroi', urgent: true });
  }
  // água
  if (fresh && st.water >= st.waterGoal) return T('Água em dia ✓', `${fmtL(st.water)} hoje. Mandou bem.`, { silent: true });
  const prog = fresh ? ` Você está em ${fmtL(st.water)} de ${fmtL(st.waterGoal)}.` : '';
  return T('Hora da água 💧', 'Bebe um copo agora.' + prog, { water: true });
}

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = {}; }
  e.waitUntil((async () => {
    const st = await getState();
    const m = d.kind ? compose(d.kind, st) : { title: d.title || 'Hora da água 💧', body: d.body || 'Bebe um copo agora.', water: !d.tab, tab: d.tab };
    await self.registration.showNotification(m.title, {
      body: m.body, icon: 'trophy3-192.png', badge: 'badge-96.png',
      tag: m.water || d.kind === 'agua' ? 'agua' : 'missao', renotify: !m.silent, silent: !!m.silent,
      requireInteraction: !!m.urgent,
      data: { tab: m.tab || '' },
      actions: m.water ? [{ action: 'bebi', title: 'Bebi 1 copo' }] : m.tab ? [{ action: 'ver', title: 'Abrir' }] : []
    });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const tab = (e.notification.data || {}).tab;
  const url = new URL(e.action === 'bebi' ? './?agua=1' : tab ? './?tab=' + tab : './', self.registration.scope).href;
  e.waitUntil(clients.openWindow(url));
});
