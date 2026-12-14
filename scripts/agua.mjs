import webpush from 'web-push';

const sub = process.env.PUSH_SUB;
const priv = process.env.VAPID_PRIVATE;
const pub = process.env.VAPID_PUBLIC;
if (!sub || !priv) {
  console.log('Faltam os secrets PUSH_SUB e/ou VAPID_PRIVATE. Nada enviado.');
  process.exit(0);
}

// Hora de Brasília (UTC-3)
const h = (new Date().getUTCHours() + 21) % 24;
const dow = new Date(Date.now() - 3 * 3600e3).getUTCDay();
const pick = a => a[Math.floor(Math.random() * a.length)];

let msg;
if (h === 8) {
  msg = { title: '[SISTEMA] Missões diárias liberadas', body: dow === 3 ? 'Hoje tem Missão de corpo. Proteína, calorias, água e sono também contam.' : 'Proteína, calorias, água e sono. Bata tudo até meia-noite.', tab: 'heroi' };
} else if (h === 20) {
  msg = { title: '[SISTEMA] Aviso de penalidade', body: 'Sua ofensiva está em risco? Bata a proteína e o treino antes da meia-noite. Missões incompletas geram penalidade.', tab: 'heroi' };
} else if (h === 22) {
  msg = { title: '[SISTEMA] Últimas 2 horas', body: 'Fecha as missões de hoje e registra o sono amanhã cedo.', tab: 'heroi' };
} else {
  msg = { title: 'Hora da água 💧', body: pick(['Bebe um copo agora.', 'Músculo é 75% água. Um copo aí.', 'Pausa rápida: um copo de água.', 'Hidrata pra render no treino.']) };
}

webpush.setVapidDetails('mailto:lceve@users.noreply.github.com', pub, priv);
try {
  await webpush.sendNotification(JSON.parse(sub), JSON.stringify(msg), { TTL: 3600 });
  console.log('Enviado:', msg.title);
} catch (err) {
  console.error('Falhou:', err.statusCode, err.body);
  process.exit(1);
}
