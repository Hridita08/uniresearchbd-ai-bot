import { getConfig } from '../config.js';

export function requireAdminPin(req, res, next) {
  const { adminPin } = getConfig();
  if (!adminPin) {
    return next();
  }

  const provided = String(req.headers['x-admin-pin'] || req.query.pin || '').trim();
  if (provided && provided === adminPin) {
    return next();
  }

  return res.status(401).json({
    ok: false,
    error: 'অ্যাডমিন পিন (ADMIN_PIN) সঠিক নয় বা দেওয়া হয়নি।',
    pinRequired: true
  });
}
