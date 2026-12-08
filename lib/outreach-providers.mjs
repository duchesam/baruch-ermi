import tls from 'node:tls';
import { randomUUID } from 'node:crypto';

const text = value => String(value ?? '');

export async function sendClickSendSms({ to, body, idempotencyKey }) {
 const username = process.env.CLICKSEND_API_USERNAME;
 const apiKey = process.env.CLICKSEND_API_KEY;
 const from = process.env.CLICKSEND_FROM_NUMBER || '+18335233104';
 if (!username || !apiKey) throw Object.assign(new Error('ClickSend is not configured.'), { status: 503 });
 if (from !== '+18335233104') throw Object.assign(new Error('ClickSend sender must be the approved Baruch-Ermi toll-free number.'), { status: 503 });
 const response = await fetch('https://rest.clicksend.com/v3/sms/send', {
  method: 'POST',
  headers: { Authorization: 'Basic ' + Buffer.from(username + ':' + apiKey).toString('base64'), 'Content-Type': 'application/json' },
  body: JSON.stringify({ messages: [{ source: 'Baruch-Ermi CRM', from, to, body, custom_string: idempotencyKey.slice(0, 100) }] }),
  signal: AbortSignal.timeout(12000)
 });
 let result; try { result = await response.json(); } catch { result = {}; }
 const message = result?.data?.messages?.[0];
 if (!response.ok || (message?.status && !/^success$/i.test(message.status))) throw Object.assign(new Error('ClickSend did not accept the message.'), { status: 502 });
 return text(message?.message_id || message?.messageId || '');
}

function connectSmtp() {
 return new Promise((resolve, reject) => {
  const socket = tls.connect({ host: 'mail.privateemail.com', port: 465, servername: 'mail.privateemail.com', timeout: 15000 });
  let buffered = '', waiting = null, done = false;
  const fail = error => { if (done) return; done = true; socket.destroy(); reject(error); };
  socket.setEncoding('utf8');
  socket.on('data', chunk => {
   buffered += chunk;
   if (waiting) {
    const lines = buffered.split(/\r?\n/), complete = lines.slice(0, -1);
    const terminal = complete.findLast(line => /^\d{3} /.test(line));
    if (terminal) { const reply = complete.join('\n'); buffered = lines.at(-1); const callback = waiting; waiting = null; callback(reply); }
   }
  });
  socket.on('error', fail); socket.on('timeout', () => fail(new Error('SMTP connection timed out.')));
  socket.on('close', () => { if (!done && waiting) fail(new Error('SMTP connection closed.')); });
  socket.once('secureConnect', () => resolve({ socket, read: () => new Promise((ok, no) => {
   if (/^\d{3} /.test(buffered)) { const reply = buffered; buffered = ''; ok(reply); return; }
   if (waiting) return no(new Error('SMTP command overlap.'));
   waiting = ok;
  }), fail }));
 });
}
const expect = (reply, codes) => { const code = Number(reply.slice(0, 3)); if (!codes.includes(code)) throw new Error('SMTP command rejected.'); };
async function smtpCommand(smtp, command, codes) { smtp.socket.write(command + '\r\n'); expect(await smtp.read(), codes); }

export async function sendPrivateEmail({ to, subject, body }) {
 const user = process.env.PRIVATE_EMAIL_USER;
 const password = process.env.PRIVATE_EMAIL_PASSWORD;
 if (!user || !password) throw Object.assign(new Error('Private Email SMTP is not configured.'), { status: 503 });
 if (!/^\S+@\S+\.\S+$/.test(to) || /[\r\n]/.test(to)) throw Object.assign(new Error('Recipient email is invalid.'), { status: 400 });
 const smtp = await connectSmtp();
 try {
  expect(await smtp.read(), [220]);
  await smtpCommand(smtp, 'EHLO baruch-ermi.org', [250]);
  await smtpCommand(smtp, 'AUTH LOGIN', [334]);
  await smtpCommand(smtp, Buffer.from(user).toString('base64'), [334]);
  await smtpCommand(smtp, Buffer.from(password).toString('base64'), [235]);
  await smtpCommand(smtp, 'MAIL FROM:<' + user + '>', [250]);
  await smtpCommand(smtp, 'RCPT TO:<' + to + '>', [250, 251]);
  await smtpCommand(smtp, 'DATA', [354]);
  const encodedSubject = '=?UTF-8?B?' + Buffer.from(text(subject)).toString('base64') + '?=';
  const encodedBody = Buffer.from(text(body), 'utf8').toString('base64').match(/.{1,76}/g)?.join('\r\n') || '';
  const message = [
   'From: Baruch-Ermi LLC <' + user + '>', 'To: <' + to + '>', 'Subject: ' + encodedSubject,
   'Date: ' + new Date().toUTCString(), 'Message-ID: <' + randomUUID() + '@baruch-ermi.org>',
   'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', encodedBody
  ].join('\r\n').replace(/^\./gm, '..');
  smtp.socket.write(message + '\r\n.\r\n'); expect(await smtp.read(), [250]);
  await smtpCommand(smtp, 'QUIT', [221]);
 } finally { smtp.socket.end(); }
 return '';
}
