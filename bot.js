require('dotenv').config();
const express = require('express');
const axios = require('axios');

const app = express();
app.use(express.json());

const BOT_TOKEN = process.env.BOT_TOKEN;
const CHAT_ID = process.env.CHAT_ID;
const PORT = process.env.PORT || 3000;

const TELEGRAM_API_BASE = BOT_TOKEN
  ? `https://api.telegram.org/bot${BOT_TOKEN}`
  : null;

function buildIncomingMessage(name, phone_number, message) {
  const safeName = typeof name === 'string' && name.trim().length > 0 ? name.trim() : '-';
  const safePhone = typeof phone_number === 'string' && phone_number.trim().length > 0 ? phone_number.trim() : '-';
  const safeMessage = typeof message === 'string' && message.trim().length > 0 ? message.trim() : '-';

  return `New message received\n\nName: ${safeName}\nPhone number: ${safePhone}\n\nMessage:\n${safeMessage}`;
}

// Health check endpoint
app.get('/', (req, res) => {
  res.json({ data: { status: 'ok', message: 'Telegram Bot API is running' } });
});

// Webhook endpoint
app.post('/api/webhook', async (req, res) => {
  const { name, phone_number, message } = req.body || {};

  if (!BOT_TOKEN || !CHAT_ID) {
    return res.status(500).json({ data: null, error: { message: 'server_misconfigured' } });
  }

  if (
    typeof name === 'undefined' &&
    typeof phone_number === 'undefined' &&
    typeof message === 'undefined'
  ) {
    return res.status(400).json({ data: null, error: { message: 'invalid_request_body' } });
  }

  try {
    const text = buildIncomingMessage(name, phone_number, message);

    const tgResponse = await axios.post(`${TELEGRAM_API_BASE}/sendMessage`, {
      chat_id: CHAT_ID,
      text,
    });

    return res.status(200).json({ data: { sent: true, telegram_response: tgResponse.data } });
  } catch (error) {
    const statusCode = error?.response?.status && Number.isInteger(error.response.status)
      ? error.response.status
      : 500;

    return res.status(statusCode).json({
      data: null,
      error: {
        message: 'telegram_send_failed',
        details: error?.response?.data || error?.message || 'unknown_error',
      },
    });
  }
});

// Test endpoint
app.get('/api/webhook', (req, res) => {
  res.json({ data: { status: 'ok', message: 'Webhook endpoint is working' } });
});

// Handle 404
app.use((req, res) => {
  res.status(404).json({ data: null, error: { message: 'not_found' } });
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/`);
  console.log(`Webhook endpoint: http://localhost:${PORT}/api/webhook`);
});

// Handle server errors
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Please try a different port.`);
  } else {
    console.error('Server error:', error);
  }
  process.exit(1);
});

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down server...');
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  console.log('\nShutting down server...');
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
});

module.exports = app;

