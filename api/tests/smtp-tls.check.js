// Verifies the SMTP client over implicit TLS (port 465 style) and STARTTLS (port 587 style).
// Needs OpenSSL to make a throw-away certificate. Run: node --test api/tests/smtp-tls.check.js
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import tls from 'node:tls';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sendSmtp } from '../_lib/smtp.js';

const dir = mkdtempSync(join(tmpdir(), 'sa-tls-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(dir, 'k.pem'), '-out', join(dir, 'c.pem'), '-days', '2', '-subj', '/CN=localhost'], { stdio: 'ignore' });
const key = readFileSync(join(dir, 'k.pem'));
const cert = readFileSync(join(dir, 'c.pem'));

function session(sock, { offerStartTls }) {
  let buf = '';
  let data = false;
  const got = { from: '', to: '', body: '', authed: false, upgraded: false };
  sock.write('220 mock\r\n');
  const onData = (d) => {
    buf += d.toString();
    let i;
    while ((i = buf.indexOf('\r\n')) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 2);
      if (data) {
        if (line === '.') { data = false; sock.write('250 queued\r\n'); } else got.body += line + '\n';
      } else if (/^EHLO/i.test(line)) sock.write(`250-mock\r\n${offerStartTls ? '250-STARTTLS\r\n' : ''}250 AUTH LOGIN\r\n`);
      else if (/^STARTTLS/i.test(line)) {
        sock.write('220 go ahead\r\n');
        sock.removeListener('data', onData);
        const secure = new tls.TLSSocket(sock, { isServer: true, key, cert });
        got.upgraded = true;
        session2(secure, got);
        return;
      } else if (/^AUTH LOGIN/i.test(line)) sock.write('334 VXNlcm5hbWU6\r\n');
      else if (/^[A-Za-z0-9+/=]+$/.test(line) && !got.authed) { if (line === Buffer.from('u').toString('base64')) sock.write('334 UGFzc3dvcmQ6\r\n'); else { got.authed = true; sock.write('235 ok\r\n'); } }
      else if (/^MAIL FROM/i.test(line)) { got.from = line; sock.write('250 ok\r\n'); }
      else if (/^RCPT TO/i.test(line)) { got.to = line; sock.write('250 ok\r\n'); }
      else if (/^DATA/i.test(line)) { data = true; sock.write('354 go\r\n'); }
      else if (/^QUIT/i.test(line)) { sock.write('221 bye\r\n'); sock.end(); }
    }
  };
  sock.on('data', onData);
  sock.on('error', () => {});
  return got;
}
function session2(sock, got) {
  // after STARTTLS: same protocol, no further STARTTLS offer, share the same record
  let buf = '';
  let data = false;
  sock.on('error', () => {});
  sock.on('data', (d) => {
    buf += d.toString();
    let i;
    while ((i = buf.indexOf('\r\n')) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 2);
      if (data) { if (line === '.') { data = false; sock.write('250 queued\r\n'); } else got.body += line + '\n'; }
      else if (/^EHLO/i.test(line)) sock.write('250-mock\r\n250 AUTH LOGIN\r\n');
      else if (/^AUTH LOGIN/i.test(line)) sock.write('334 VXNlcm5hbWU6\r\n');
      else if (/^[A-Za-z0-9+/=]+$/.test(line) && !got.authed) { if (line === Buffer.from('u').toString('base64')) sock.write('334 UGFzc3dvcmQ6\r\n'); else { got.authed = true; sock.write('235 ok\r\n'); } }
      else if (/^MAIL FROM/i.test(line)) { got.from = line; sock.write('250 ok\r\n'); }
      else if (/^RCPT TO/i.test(line)) { got.to = line; sock.write('250 ok\r\n'); }
      else if (/^DATA/i.test(line)) { data = true; sock.write('354 go\r\n'); }
      else if (/^QUIT/i.test(line)) { sock.write('221 bye\r\n'); sock.end(); }
    }
  });
}

const msg = { to: 'Someone <someone@example.com>', subject: 'Test ✓ subject', text: 'Hello\n.dot line\nUrdu: شہری آواز', html: '<p>Hello</p>' };
const cfg = (port, secure) => ({ host: '127.0.0.1', port, secure, user: 'u', pass: 'p', from: 'Shehri Awaz <no-reply@shehriawaz.pk>', rejectUnauthorized: false, starttls: true });

test('implicit TLS (port 465 style)', async () => {
  let got;
  const server = tls.createServer({ key, cert }, (s) => { got = session(s, { offerStartTls: false }); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const r = await sendSmtp(cfg(server.address().port, true), msg);
  server.close();
  assert.equal(r.ok, true);
  assert.ok(got.authed);
  assert.match(got.to, /someone@example\.com/);
  assert.match(got.body, /Subject: =\?UTF-8\?B\?/);
});

test('STARTTLS (port 587 style)', async () => {
  let got;
  const server = net.createServer((s) => { got = session(s, { offerStartTls: true }); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const r = await sendSmtp(cfg(server.address().port, false), msg);
  server.close();
  assert.equal(r.ok, true);
  assert.ok(got.upgraded, 'connection was upgraded');
  assert.ok(got.authed);
});

test('bad credentials surface as an error', async () => {
  const server = net.createServer((s) => { s.write('220 hi\r\n'); s.on('data', (d) => { const t = d.toString(); if (/^EHLO/.test(t)) s.write('250-x\r\n250 AUTH PLAIN\r\n'); else if (/^AUTH/.test(t)) s.write('535 nope\r\n'); }); s.on('error', () => {}); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  await assert.rejects(sendSmtp({ ...cfg(server.address().port, false), starttls: false }, msg), /AUTH/);
  server.close();
});
