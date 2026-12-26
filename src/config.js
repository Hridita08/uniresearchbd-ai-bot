import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

export function getConfig() {
  return {
    rootDir: ROOT_DIR,
    port: Number(process.env.PORT || 3000),
    adminPin: (process.env.ADMIN_PIN || '').trim(),
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
    fbVerifyToken: (process.env.FB_VERIFY_TOKEN || 'uniresearchbd_verify_token_2026').trim(),
    fbPageAccessToken: (process.env.FB_PAGE_ACCESS_TOKEN || '').trim(),
    fbAppSecret: (process.env.FB_APP_SECRET || '').trim(),
    fbPageId: (process.env.FB_PAGE_ID || '1520402364491604').trim(),
    bulkSmsApiKey: (process.env.BULKSMS_API_KEY || '').trim(),
    bulkSmsSenderId: (process.env.BULKSMS_SENDER_ID || '').trim(),
    bulkSmsApiUrl: (process.env.BULKSMS_API_URL || 'http://bulksmsbd.net/api/smsapi').trim(),
    telegramBotToken: (process.env.TELEGRAM_BOT_TOKEN || '').trim(),
    telegramChatId: (process.env.TELEGRAM_CHAT_ID || '').trim(),
    dataFile: process.env.DATA_FILE
      ? path.resolve(process.env.DATA_FILE)
      : path.join(ROOT_DIR, 'data', 'store.json')
  };
}
