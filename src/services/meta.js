import crypto from 'node:crypto';
import { getConfig } from '../config.js';
import { store } from '../store.js';

export function verifyMetaSignature(rawBodyBuffer, signatureHeader) {
  const cfg = getConfig();
  if (!cfg.metaAppSecret) {
    return { valid: true, skipped: true };
  }
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return { valid: false, reason: 'missing_or_malformed_signature' };
  }

  const expected =
    'sha256=' + crypto.createHmac('sha256', cfg.metaAppSecret).update(rawBodyBuffer).digest('hex');

  const sigBuf = Buffer.from(signatureHeader, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) {
    return { valid: false, reason: 'signature_length_mismatch' };
  }

  const match = crypto.timingSafeEqual(sigBuf, expBuf);
  return { valid: match, reason: match ? 'ok' : 'signature_mismatch' };
}

async function graphRequest(endpoint, payload) {
  const cfg = getConfig();
  if (!cfg.metaPageAccessToken) {
    store.addLog('meta_safe_log', `[SAFE MODE META] POST ${endpoint}`, payload);
    return { ok: true, mode: 'safe_log', endpoint, payload };
  }

  const url = `https://graph.facebook.com/${cfg.metaGraphVersion}${endpoint}?access_token=${encodeURIComponent(
    cfg.metaPageAccessToken
  )}`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    store.addLog('meta_api', `POST ${endpoint} -> ${res.status}`, { ok: res.ok, id: data.id || data.message_id });
    return { ok: res.ok, mode: 'live', status: res.status, data };
  } catch (err) {
    store.addLog('meta_error', `Graph API error on ${endpoint}: ${err.message}`, payload);
    return { ok: false, mode: 'error', error: err.message };
  }
}

export async function sendMessengerMessage(recipientId, text) {
  return graphRequest('/me/messages', {
    messaging_type: 'RESPONSE',
    recipient: { id: recipientId },
    message: { text }
  });
}

export async function replyToComment(commentId, message) {
  return graphRequest(`/${commentId}/comments`, { message });
}

export async function sendPrivateReplyForComment(commentId, text) {
  return graphRequest('/me/messages', {
    recipient: { comment_id: commentId },
    message: { text }
  });
}

export async function hideComment(commentId) {
  return graphRequest(`/${commentId}`, { is_hidden: true });
}
