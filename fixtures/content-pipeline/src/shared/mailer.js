const sent = [];

// Sends one email. In tests the sent list is inspected instead.
async function send({ to, subject, text }) {
  sent.push({ to, subject, text });
  return { accepted: true };
}

module.exports = { send, sent };
