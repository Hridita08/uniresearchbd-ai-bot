export async function sendCustomerSms({ config, store, phone, message }) {
  if (!config.bulkSmsApiKey || !config.bulkSmsSenderId) {
    const result = {
      channel: 'sms',
      mode: 'safe_log',
      sent: false,
      to: phone,
      message
    };
    store.appendLog('sms', `[SAFE LOG] SMS to ${phone}`, result);
    return result;
  }

  try {
    const url = new URL(config.bulkSmsApiUrl);
    url.searchParams.set('api_key', config.bulkSmsApiKey);
    url.searchParams.set('type', 'text');
    url.searchParams.set('number', phone);
    url.searchParams.set('senderid', config.bulkSmsSenderId);
    url.searchParams.set('message', message);

    const response = await fetch(url.toString(), { method: 'GET' });
    const bodyText = await response.text();
    const result = {
      channel: 'sms',
      mode: 'live',
      sent: response.ok,
      to: phone,
      status: response.status,
      providerResponse: bodyText.slice(0, 300)
    };
    store.appendLog('sms', `SMS sent to ${phone} (${response.status})`, result);
    return result;
  } catch (error) {
    const result = {
      channel: 'sms',
      mode: 'live_error',
      sent: false,
      to: phone,
      error: error.message
    };
    store.appendLog('sms', `SMS failed for ${phone}: ${error.message}`, result);
    return result;
  }
}

export async function sendOwnerTelegramAlert({ config, store, title, details }) {
  const text = `🔔 ${title}\n\n${details}`;

  if (!config.telegramBotToken || !config.telegramChatId) {
    const result = {
      channel: 'telegram',
      mode: 'safe_log',
      sent: false,
      text
    };
    store.appendLog('telegram', `[SAFE LOG] ${title}`, result);
    return result;
  }

  try {
    const apiUrl = `https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`;
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: config.telegramChatId,
        text
      })
    });
    const bodyText = await response.text();
    const result = {
      channel: 'telegram',
      mode: 'live',
      sent: response.ok,
      status: response.status,
      providerResponse: bodyText.slice(0, 300)
    };
    store.appendLog('telegram', `Telegram alert: ${title}`, result);
    return result;
  } catch (error) {
    const result = {
      channel: 'telegram',
      mode: 'live_error',
      sent: false,
      error: error.message
    };
    store.appendLog('telegram', `Telegram failed: ${error.message}`, result);
    return result;
  }
}
