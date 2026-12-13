// Desc: Protocol-level tests that talk to a running server over a real TCP socket
// Author: Bharath Chinnam
const net = require('net');
const { expect } = require('chai');
const VelocityServer = require('../src/lib/server');
const baseConfig = require('../src/config/config');

const PORT = 2626;
const config = { ...baseConfig, smtpPort: PORT, logLevel: 'error' };

/**
 * Opens a connection, sends each command in order, and resolves with the
 * server's reply to the greeting and to each command (one entry per step).
 * @param {string[]} commands
 * @returns {Promise<string[]>}
 */
function session(commands) {
    return new Promise((resolve, reject) => {
        const socket = net.createConnection(PORT, '127.0.0.1');
        const replies = [];
        let buffer = '';
        let step = 0;

        socket.setEncoding('utf8');
        socket.setTimeout(3000, () => {
            socket.destroy();
            reject(new Error(`Timed out after ${replies.length} replies: ${JSON.stringify(replies)}`));
        });

        socket.on('data', chunk => {
            buffer += chunk;
            // A complete SMTP reply ends with a line "NNN<space>...".
            const lines = buffer.split('\r\n');
            const last = lines.findIndex(line => /^\d{3} /.test(line));
            if (last === -1) return;

            replies.push(lines.slice(0, last + 1).join('\n'));
            buffer = lines.slice(last + 1).join('\r\n');

            if (step < commands.length) {
                socket.write(commands[step++] + '\r\n');
            } else {
                socket.end();
                resolve(replies);
            }
        });

        socket.on('error', reject);
    });
}

const code = reply => Number(reply.slice(0, 3));

describe('SMTP protocol', function () {

    const server = new VelocityServer(config);

    before(() => server.start());
    after(() => server.stop());

    it('greets new connections with 220', async () => {
        const [greeting] = await session([]);
        expect(code(greeting)).to.equal(220);
    });

    it('advertises SIZE, STARTTLS, ENHANCEDSTATUSCODES and SMTPUTF8 in EHLO', async () => {
        const [, ehlo] = await session(['EHLO client.test']);
        expect(code(ehlo)).to.equal(250);
        expect(ehlo).to.include(`SIZE ${config.maxEmailSize}`);
        expect(ehlo).to.include('STARTTLS');
        expect(ehlo).to.include('ENHANCEDSTATUSCODES');
        expect(ehlo).to.include('SMTPUTF8');
    });

    it('rejects EHLO without a hostname with 501', async () => {
        const [, ehlo] = await session(['EHLO']);
        expect(code(ehlo)).to.equal(501);
    });

    it('requires EHLO before MAIL', async () => {
        const [, mail] = await session(['MAIL FROM:<a@example.com>']);
        expect(code(mail)).to.equal(530);
    });

    it('requires MAIL before RCPT', async () => {
        const [, , rcpt] = await session(['EHLO client.test', 'RCPT TO:<b@example.com>']);
        expect(code(rcpt)).to.equal(503);
    });

    it('answers unknown commands with 500', async () => {
        const [, reply] = await session(['FOO']);
        expect(code(reply)).to.equal(500);
    });

    it('answers NOOP with 250', async () => {
        const [, reply] = await session(['NOOP']);
        expect(code(reply)).to.equal(250);
    });

    it('closes the session on QUIT with 221', async () => {
        const [, reply] = await session(['QUIT']);
        expect(code(reply)).to.equal(221);
    });
});
