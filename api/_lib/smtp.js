/** Minimal dependency-free SMTP client (implicit TLS on 465, STARTTLS on 587, plain for local tests). */
import net from 'node:net';
import tls from 'node:tls';
import { randomBytes } from 'node:crypto';

export function smtpConfig() {
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  const port = Number(process.env.SMTP_PORT || 587);
  return {
    host,
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@shehriawaz.pk',
    rejectUnauthorized: process.env.SMTP_TLS_REJECT_UNAUTHORIZED !== 'false',
    starttls: process.env.SMTP_STARTTLS !== 'false',
  };
}

function reader(sock) {
  let buf = '';
  let err = null;
  const waiters = [];
  const take = () => {
    const lines = buf.split('\r\n');
    const acc = [];
    for (let i = 0; i < lines.length - 1; i++) {
      acc.push(lines[i]);
      if (/^\d{3}( |$)/.test(lines[i])) {
        buf = lines.slice(i + 1).join('\r\n');
        return { code: Number(lines[i].slice(0, 3)), lines: acc };
      }
    }
    return null;
  };
  const flush = () => {
    while (waiters.length) {
      const m = take();
      if (!m) break;
      waiters.shift().resolve(m);
    }
  };
  const onData = (d) => {
    buf += d.toString('utf8');
    flush();
  };
  const onError = (e) => {
    err = e;
    waiters.splice(0).forEach((w) => w.reject(e));
  };
  const onClose = () => waiters.splice(0).forEach((w) => w.reject(new Error('SMTP connection closed')));
  sock.on('data', onData);
  sock.on('error', onError);
  sock.on('close', onClose);
  return {
    read: () =>
      new Promise((resolve, reject) => {
        if (err) return reject(err);
        waiters.push({ resolve, reject });
        flush();
      }),
    detach: () => {
      sock.removeListener('data', onData);
      sock.removeListener('error', onError);
      sock.removeListener('close', onClose);
    },
  };
}

const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const wrap76 = (s) => s.replace(/.{1,76}/g, '$&\r\n').trimEnd();
const encWord = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);

export function buildMessage({ from, to, subject, text, html }) {
  const boundary = `sa_${randomBytes(12).toString('hex')}`;
  const domain = (from.match(/@([^>\s]+)/) || [])[1] || 'shehriawaz.pk';
  const head = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${encWord(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${randomBytes(12).toString('hex')}@${domain}>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ].join('\r\n');
  const part = (type, body) => `--${boundary}\r\nContent-Type: ${type}; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap76(b64(body))}\r\n`;
  return `${head}\r\n\r\n${part('text/plain', text)}${part('text/html', html || `<pre>${text}</pre>`)}--${boundary}--\r\n`;
}

const addrOnly = (a) => (a.match(/<([^>]+)>/) || [, a])[1].trim();

export async function sendSmtp(cfg, msg, timeoutMs = 12000) {
  let sock = await new Promise((resolve, reject) => {
    const onErr = (e) => reject(e);
    const s = cfg.secure
      ? tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host, rejectUnauthorized: cfg.rejectUnauthorized }, () => resolve(s))
      : net.connect({ host: cfg.host, port: cfg.port }, () => resolve(s));
    s.once('error', onErr);
    s.setTimeout(timeoutMs, () => s.destroy(new Error('SMTP timeout')));
  });
  let rd = reader(sock);
  const expect = async (codes, label) => {
    const r = await rd.read();
    if (!codes.includes(r.code)) throw new Error(`SMTP ${label}: ${r.lines.join(' | ')}`);
    return r;
  };
  const run = async (line, codes, label) => {
    sock.write(`${line}\r\n`);
    return expect(codes, label || line.split(' ')[0]);
  };
  try {
    await expect([220], 'greeting');
    let ehlo = await run('EHLO shehriawaz.pk', [250], 'EHLO');
    if (!cfg.secure && cfg.starttls && ehlo.lines.some((l) => /STARTTLS/i.test(l))) {
      await run('STARTTLS', [220], 'STARTTLS');
      rd.detach();
      sock = tls.connect({ socket: sock, servername: cfg.host, rejectUnauthorized: cfg.rejectUnauthorized });
      await new Promise((res, rej) => {
        sock.once('secureConnect', res);
        sock.once('error', rej);
      });
      sock.setTimeout(timeoutMs, () => sock.destroy(new Error('SMTP timeout')));
      rd = reader(sock);
      ehlo = await run('EHLO shehriawaz.pk', [250], 'EHLO');
    }
    if (cfg.user) {
      const mech = ehlo.lines.join(' ').toUpperCase();
      if (mech.includes('PLAIN')) {
        await run(`AUTH PLAIN ${b64(`\0${cfg.user}\0${cfg.pass}`)}`, [235], 'AUTH');
      } else {
        await run('AUTH LOGIN', [334], 'AUTH');
        await run(b64(cfg.user), [334], 'AUTH user');
        await run(b64(cfg.pass), [235], 'AUTH pass');
      }
    }
    await run(`MAIL FROM:<${addrOnly(cfg.from)}>`, [250], 'MAIL FROM');
    await run(`RCPT TO:<${addrOnly(msg.to)}>`, [250, 251], 'RCPT TO');
    await run('DATA', [354], 'DATA');
    const body = buildMessage({ from: cfg.from, ...msg }).replace(/^\./gm, '..');
    sock.write(`${body}\r\n.\r\n`);
    await expect([250], 'message');
    sock.write('QUIT\r\n');
    return { ok: true };
  } finally {
    rd.detach();
    sock.destroy();
  }
}
