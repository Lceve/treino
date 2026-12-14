import webpush from 'web-push';

const sub = process.env.PUSH_SUB;
const priv = process.env.VAPID_PRIVATE;
const pub = process.env.VAPID_PUBLIC;
if (!sub || !priv) {
  console.log('Faltam os secrets PUSH_SUB e/ou VAPID_PRIVATE. Nada enviado.');
  process.exit(0);
}

const frases = [
  'Bebe um copo agora.',
  'Músculo é 75% água. Um copo aí.',
  'Pausa rápida: um copo de água.',
  'Hidrata pra render no treino.',
];
const body = frases[Math.floor(Math.random() * frases.length)];

webpush.setVapidDetails('mailto:lceve@users.noreply.github.com', pub, priv);
try {
  await webpush.sendNotification(JSON.parse(sub), JSON.stringify({ title: 'Hora da água 💧', body }), { TTL: 3600 });
  console.log('Lembrete enviado.');
} catch (err) {
  console.error('Falhou:', err.statusCode, err.body);
  process.exit(1);
}
