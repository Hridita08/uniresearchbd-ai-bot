import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, '..');

export function getConfig() {
  return {
    port: Number(process.env.PORT || 3000),
    nodeEnv: process.env.NODE_ENV || 'development',
    adminPin: (process.env.ADMIN_PIN || '').trim(),
    dataFile: process.env.DATA_FILE || path.join(ROOT_DIR, 'data', 'store.json'),

    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),

    metaVerifyToken: (process.env.META_VERIFY_TOKEN || 'uniresearchbd_verify_2026').trim(),
    metaAppSecret: (process.env.META_APP_SECRET || '').trim(),
    metaPageAccessToken: (process.env.META_PAGE_ACCESS_TOKEN || '').trim(),
    metaPageId: (process.env.META_PAGE_ID || 'uniresearchbd').trim(),
    metaGraphVersion: (process.env.META_GRAPH_VERSION || 'v21.0').trim(),

    bulkSmsApiKey: (process.env.BULKSMSBD_API_KEY || '').trim(),
    bulkSmsSenderId: (process.env.BULKSMSBD_SENDER_ID || '').trim(),
    bulkSmsEndpoint: (process.env.BULKSMSBD_ENDPOINT || 'http://bulksmsbd.net/api/smsapi').trim(),

    telegramBotToken: (process.env.TELEGRAM_BOT_TOKEN || '').trim(),
    telegramChatId: (process.env.TELEGRAM_CHAT_ID || '').trim()
  };
}

export function getIntegrationStatus() {
  const cfg = getConfig();
  return {
    gemini: Boolean(cfg.geminiApiKey),
    metaGraph: Boolean(cfg.metaPageAccessToken),
    metaSignatureCheck: Boolean(cfg.metaAppSecret),
    bulkSms: Boolean(cfg.bulkSmsApiKey && cfg.bulkSmsSenderId),
    telegram: Boolean(cfg.telegramBotToken && cfg.telegramChatId),
    adminPinEnabled: Boolean(cfg.adminPin)
  };
}
