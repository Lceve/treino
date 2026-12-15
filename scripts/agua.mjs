import webpush from 'web-push';

const sub = process.env.PUSH_SUB;
const priv = process.env.VAPID_PRIVATE;
const pub = process.env.VAPID_PUBLIC;
if (!sub || !priv) {
  console.log('Faltam os secrets PUSH_SUB e/ou VAPID_PRIVATE. Nada enviado.');
  process.exit(0);
}

// Hora de Brasília (UTC-3). O texto final é montado no celular, com os dados do dia.
const now = new Date(Date.now() - 3 * 3600e3);
const h = now.getUTCHours(), m = now.getUTCMinutes();
// 8h30 missões · 18h treino · 21h fim do dia · 22h30 última chamada · resto = água (8h30 a 20h30)
let kind = 'agua';
if (h === 8) kind = 'manha';
else if (h === 18 && m < 20) kind = 'treino';
else if (h === 21) kind = 'fim';
else if (h === 22) kind = 'ultima';
if (now.getUTCDay() === 0 && h === 19) kind = 'semana';
if (process.env.KIND) kind = process.env.KIND;

webpush.setVapidDetails('mailto:lceve@users.noreply.github.com', pub, priv);
try {
  await webpush.sendNotification(JSON.parse(sub), JSON.stringify({ kind }), { TTL: 3600, urgency: kind === 'agua' ? 'normal' : 'high' });
  console.log('Enviado:', kind);
} catch (err) {
  console.error('Falhou:', err.statusCode, err.body);
  process.exit(1);
}
