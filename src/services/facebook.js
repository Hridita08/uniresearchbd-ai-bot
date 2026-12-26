import crypto from 'node:crypto';

const GRAPH_VERSION = 'v21.0';

export function verifyMetaSignature(rawBody, signatureHeader, appSecret) {
  if (!appSecret) {
    return { valid: true, mode: 'skipped_no_secret' };
  }
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return { valid: false, mode: 'missing_or_malformed' };
  }
  const expected =
    'sha256=' +
    crypto
      .createHmac('sha256', appSecret)
      .update(rawBody || Buffer.from(''))
      .digest('hex');

  const sigBuf = Buffer.from(signatureHeader, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) {
    return { valid: false, mode: 'length_mismatch' };
  }
  const ok = crypto.timingSafeEqual(sigBuf, expBuf);
  return { valid: ok, mode: ok ? 'verified' : 'mismatch' };
}

async function graphPost(endpoint, payload, accessToken) {
  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${endpoint}?access_token=${encodeURIComponent(
    accessToken
  )}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const text = await res.text();
  return { ok: res.ok, status: res.status, body: text.slice(0, 300) };
}

export async function sendMessengerText({ config, store, psid, text }) {
  if (!config.fbPageAccessToken) {
    const result = { mode: 'safe_log', action: 'send_messenger', psid, text };
    store.appendLog('facebook', `[SAFE LOG] Messenger -> ${psid}`, result);
    return result;
  }
  const res = await graphPost(
    'me/messages',
    {
      messaging_type: 'RESPONSE',
      recipient: { id: psid },
      message: { text }
    },
    config.fbPageAccessToken
  );
  store.appendLog('facebook', `Messenger -> ${psid} (${res.status})`, res);
  return { mode: 'live', ...res };
}

export async function replyToComment({ config, store, commentId, message }) {
  if (!config.fbPageAccessToken) {
    const result = { mode: 'safe_log', action: 'comment_public_reply', commentId, message };
    store.appendLog('facebook', `[SAFE LOG] Public reply -> ${commentId}`, result);
    return result;
  }
  const res = await graphPost(`${commentId}/comments`, { message }, config.fbPageAccessToken);
  store.appendLog('facebook', `Public reply -> ${commentId} (${res.status})`, res);
  return { mode: 'live', ...res };
}

export async function sendPrivateReply({ config, store, commentId, message }) {
  if (!config.fbPageAccessToken) {
    const result = { mode: 'safe_log', action: 'comment_private_reply', commentId, message };
    store.appendLog('facebook', `[SAFE LOG] Private reply -> ${commentId}`, result);
    return result;
  }
  const pageId = config.fbPageId || 'me';
  const res = await graphPost(
    `${pageId}/messages`,
    {
      recipient: { comment_id: commentId },
      message: { text: message }
    },
    config.fbPageAccessToken
  );
  store.appendLog('facebook', `Private reply -> ${commentId} (${res.status})`, res);
  return { mode: 'live', ...res };
}

export async function hideComment({ config, store, commentId }) {
  if (!config.fbPageAccessToken) {
    const result = { mode: 'safe_log', action: 'comment_hide', commentId, is_hidden: true };
    store.appendLog('facebook', `[SAFE LOG] Hide spam comment -> ${commentId}`, result);
    return result;
  }
  const res = await graphPost(`${commentId}`, { is_hidden: true }, config.fbPageAccessToken);
  store.appendLog('facebook', `Hide comment -> ${commentId} (${res.status})`, res);
  return { mode: 'live', ...res };
}
