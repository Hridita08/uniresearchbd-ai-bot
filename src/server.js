import { createApp } from './app.js';

const { app, config } = createApp();

app.listen(config.port, () => {
  console.log(`UniResearch BD AI Bot & Admin Dashboard running on http://localhost:${config.port}`);
  console.log(
    `Modes -> Gemini: ${config.geminiApiKey ? 'LIVE' : 'FALLBACK'} | Meta: ${
      config.fbPageAccessToken ? 'LIVE' : 'SAFE_LOG'
    } | BulkSMS: ${config.bulkSmsApiKey ? 'LIVE' : 'SAFE_LOG'} | Telegram: ${
      config.telegramBotToken ? 'LIVE' : 'SAFE_LOG'
    }`
  );
});
