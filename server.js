const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db');
const { sendMetaWhatsAppMessage, buildTemplatePayload } = require('./services/whatsappService');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));

// Middleware: API Key Authentication for External Website OTP Integrations
function authenticateApiKey(req, res, next) {
  const apiKey = req.headers['x-api-key'] || req.query.api_key || req.body.api_key;
  if (!apiKey) {
    return res.status(401).json({
      success: false,
      error: 'API Key missing. Pass X-API-KEY header or api_key parameter.'
    });
  }

  const validKey = db.validateApiKey(apiKey);
  if (!validKey) {
    return res.status(403).json({
      success: false,
      error: 'Invalid or deactivated API Key.'
    });
  }

  req.clientInfo = validKey;
  next();
}

/* ==========================================================================
   1. DASHBOARD & SYSTEM STATS APIs
   ========================================================================== */

app.get('/api/stats', (req, res) => {
  const logs = db.getLogs();
  const channels = db.getChannels();
  const apiKeys = db.getApiKeys();

  const totalSent = logs.filter(l => l.status === 'SUCCESS').length;
  const totalFailed = logs.filter(l => l.status === 'FAILED').length;
  const otpsSent = logs.filter(l => l.type === 'OTP_SEND' && l.status === 'SUCCESS').length;

  res.json({
    success: true,
    stats: {
      totalChannels: channels.length,
      activeChannels: channels.filter(c => c.status === 'Active').length,
      activeApiKeys: apiKeys.filter(k => k.status === 'Active').length,
      totalSent,
      totalFailed,
      otpsSent,
      deliverySuccessRate: (totalSent + totalFailed) > 0 ? ((totalSent / (totalSent + totalFailed)) * 100).toFixed(1) : '100.0'
    }
  });
});

/* ==========================================================================
   2. WHATSAPP BUSINESS CHANNELS (ACCOUNT MANAGEMENT)
   ========================================================================== */

app.get('/api/channels', (req, res) => {
  res.json({ success: true, channels: db.getChannels() });
});

app.post('/api/channels', (req, res) => {
  const { name, phoneNumberId, wabaId, accessToken, displayPhoneNumber, isDefault } = req.body;
  if (!name || !phoneNumberId || !accessToken) {
    return res.status(400).json({ success: false, error: 'Name, Phone Number ID, and Access Token are required.' });
  }

  const newChannel = db.addChannel({
    name,
    phoneNumberId,
    wabaId: wabaId || '',
    accessToken,
    displayPhoneNumber: displayPhoneNumber || '',
    isDefault: !!isDefault
  });

  db.addLog({
    type: 'CHANNEL',
    channelId: newChannel.id,
    recipient: 'System',
    status: 'SUCCESS',
    message: `Added new channel profile: ${name}`
  });

  res.json({ success: true, channel: newChannel });
});

app.post('/api/channels/:id/default', (req, res) => {
  db.setDefaultChannel(req.params.id);
  res.json({ success: true, message: 'Default channel updated.' });
});

app.delete('/api/channels/:id', (req, res) => {
  db.deleteChannel(req.params.id);
  res.json({ success: true, message: 'Channel removed.' });
});

/* ==========================================================================
   3. SINGLE TEST MESSAGE & DIRECT cURL EXECUTION
   ========================================================================== */

app.post('/api/messages/send-test', async (req, res) => {
  const { channelId, to, templateName, languageCode, parameters, rawPayload } = req.body;
  
  const channel = channelId ? db.getChannelById(channelId) : db.getDefaultChannel();
  if (!channel) {
    return res.status(400).json({ success: false, error: 'No active WhatsApp Business channel found.' });
  }

  let payload;
  if (rawPayload) {
    payload = typeof rawPayload === 'string' ? JSON.parse(rawPayload) : rawPayload;
  } else {
    payload = buildTemplatePayload(to, templateName || 'jaspers_market_order_confirmation_v1', languageCode || 'en_US', parameters || []);
  }

  const result = await sendMetaWhatsAppMessage(channel, payload);

  db.addLog({
    type: 'SINGLE_TEST',
    channelId: channel.id,
    recipient: payload.to || to,
    status: result.success ? 'SUCCESS' : 'FAILED',
    message: result.success ? `Test message sent. Message ID: ${result.messageId}` : `Dispatch error: ${result.message}`,
    metaResponse: result.data || result.error
  });

  res.status(result.success ? 200 : (result.statusCode || 400)).json({
    success: result.success,
    channelUsed: channel.name,
    phoneNumberId: channel.phoneNumberId,
    statusCode: result.statusCode,
    response: result.data || result.error
  });
});

/* ==========================================================================
   4. BULK MARKETING CAMPAIGN DISPATCHER
   ========================================================================== */

app.post('/api/campaigns/send-bulk', async (req, res) => {
  const { campaignName, channelId, templateName, languageCode, recipients, delayMs } = req.body;

  if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
    return res.status(400).json({ success: false, error: 'Recipient array is required.' });
  }

  const channel = channelId ? db.getChannelById(channelId) : db.getDefaultChannel();
  if (!channel) {
    return res.status(400).json({ success: false, error: 'No active WhatsApp Channel available.' });
  }

  const campaign = db.saveCampaign({
    name: campaignName || 'Bulk Marketing Campaign ' + new Date().toLocaleTimeString(),
    channelId: channel.id,
    templateName,
    totalRecipients: recipients.length,
    sentCount: 0,
    failedCount: 0,
    status: 'Processing'
  });

  // Execute dispatches asynchronously with throttling delay
  const throttle = parseInt(delayMs) || 500;
  
  // Return immediate response with campaign ID
  res.json({
    success: true,
    message: `Campaign "${campaign.name}" started for ${recipients.length} recipients.`,
    campaignId: campaign.id
  });

  // Background queue loop
  (async () => {
    let sent = 0;
    let failed = 0;

    for (const recipient of recipients) {
      const phone = recipient.phone || recipient.to;
      const params = recipient.params || [];
      
      const payload = buildTemplatePayload(phone, templateName, languageCode || 'en_US', params);
      const result = await sendMetaWhatsAppMessage(channel, payload);

      if (result.success) {
        sent++;
      } else {
        failed++;
      }

      db.addLog({
        type: 'BULK_MARKETING',
        campaignId: campaign.id,
        channelId: channel.id,
        recipient: phone,
        status: result.success ? 'SUCCESS' : 'FAILED',
        message: result.success ? `Bulk item sent to ${phone}` : `Bulk item failed: ${result.message}`,
        metaResponse: result.data || result.error
      });

      // Throttle delay to avoid Meta rate limits
      await new Promise(resolve => setTimeout(resolve, throttle));
    }

    campaign.status = 'Completed';
    campaign.sentCount = sent;
    campaign.failedCount = failed;
  })();
});

/* ==========================================================================
   5. WEBSITE INTEGRATED OTP GATEWAY (REST APIs for Clients)
   ========================================================================== */

/**
 * POST /api/v1/otp/send
 * Body: { phone: "917558802176", customCode: "123456" (optional), templateName: "...", appName: "My Website" }
 */
app.post('/api/v1/otp/send', authenticateApiKey, async (req, res) => {
  const { phone, customCode, templateName, appName } = req.body;

  if (!phone) {
    return res.status(400).json({ success: false, error: 'Recipient phone number is required.' });
  }

  const cleanPhone = phone.toString().replace(/\D/g, '');
  const otpCode = customCode || Math.floor(100000 + Math.random() * 900000).toString(); // 6 digit PIN
  const channel = db.getDefaultChannel();

  if (!channel) {
    return res.status(500).json({ success: false, error: 'No active WhatsApp channel configured on server.' });
  }

  // Use provided template or fallback to default order/otp template
  const tplName = templateName || 'jaspers_market_order_confirmation_v1';
  const parameters = [appName || 'Verification', otpCode, '5 Minutes'];

  const payload = buildTemplatePayload(cleanPhone, tplName, 'en_US', parameters);
  const result = await sendMetaWhatsAppMessage(channel, payload);

  const session = {
    id: 'otp_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    phone: cleanPhone,
    otp: otpCode,
    apiKeyUsed: req.clientInfo.apiKey,
    clientName: req.clientInfo.name,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(), // 5 min expiry
    verified: false
  };

  db.saveOtpSession(session);

  db.addLog({
    type: 'OTP_SEND',
    channelId: channel.id,
    recipient: cleanPhone,
    status: result.success ? 'SUCCESS' : 'FAILED',
    message: result.success ? `OTP ${otpCode} sent to ${cleanPhone} via ${channel.name}` : `OTP send failed: ${result.message}`,
    metaResponse: result.data || result.error
  });

  if (result.success) {
    res.json({
      success: true,
      message: 'OTP sent successfully via WhatsApp.',
      sessionId: session.id,
      recipient: cleanPhone,
      expiresInSeconds: 300
    });
  } else {
    res.status(result.statusCode || 400).json({
      success: false,
      error: 'WhatsApp Meta API Error',
      details: result.message,
      metaResponse: result.error
    });
  }
});

/**
 * POST /api/v1/otp/verify
 * Body: { phone: "917558802176", code: "123456" }
 */
app.post('/api/v1/otp/verify', authenticateApiKey, (req, res) => {
  const { phone, code } = req.body;

  if (!phone || !code) {
    return res.status(400).json({ success: false, error: 'Phone number and verification code are required.' });
  }

  const cleanPhone = phone.toString().replace(/\D/g, '');
  const session = db.getOtpSession(cleanPhone, code.toString().trim());

  if (!session) {
    return res.status(400).json({ success: false, error: 'Invalid verification code or code already used.' });
  }

  if (new Date() > new Date(session.expiresAt)) {
    return res.status(400).json({ success: false, error: 'Verification code has expired. Please request a new OTP.' });
  }

  db.markOtpVerified(session.id);

  db.addLog({
    type: 'OTP_VERIFY',
    recipient: cleanPhone,
    status: 'SUCCESS',
    message: `OTP verified successfully for ${cleanPhone}`
  });

  res.json({
    success: true,
    verified: true,
    message: 'OTP verified successfully!',
    verifiedAt: new Date().toISOString()
  });
});

/* ==========================================================================
   6. CLIENT WEBSITE API KEYS MANAGEMENT
   ========================================================================== */

app.get('/api/apikeys', (req, res) => {
  res.json({ success: true, apiKeys: db.getApiKeys() });
});

app.post('/api/apikeys', (req, res) => {
  const { name, clientDomain } = req.body;
  if (!name) return res.status(400).json({ success: false, error: 'Client/Website name is required.' });

  const newKey = db.createApiKey(name, clientDomain);
  res.json({ success: true, apiKey: newKey });
});

app.delete('/api/apikeys/:id', (req, res) => {
  db.deleteApiKey(req.params.id);
  res.json({ success: true, message: 'API key revoked.' });
});

/* ==========================================================================
   7. TEMPLATES, AUDIT LOGS & WEBHOOKS
   ========================================================================== */

/**
 * GET /webhook & /api/v1/webhook
 * Meta Cloud API Verification Endpoint
 */
const handleWebhookVerification = (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const expectedToken = db.getWebhookVerifyToken();

  if (mode === 'subscribe' && token === expectedToken) {
    console.log('✔ Meta Webhook Verified Successfully!');
    return res.status(200).send(challenge);
  } else {
    console.error('✖ Webhook verification failed. Token mismatch.');
    return res.status(403).json({ error: 'Webhook verification token mismatch.' });
  }
};

app.get('/webhook', handleWebhookVerification);
app.get('/webhook.php', handleWebhookVerification);
app.get('/api/v1/webhook', handleWebhookVerification);

/**
 * POST /webhook & /api/v1/webhook
 * Meta Cloud API Event Receiver (Incoming Messages, Status Receipts)
 */
const handleWebhookEvent = (req, res) => {
  const body = req.body;

  // Immediately respond HTTP 200 OK to Meta
  res.status(200).send('EVENT_RECEIVED');

  try {
    if (body.object === 'whatsapp_business_account') {
      const entries = body.entry || [];

      for (const entry of entries) {
        const changes = entry.changes || [];
        for (const change of changes) {
          const val = change.value || {};
          const metadata = val.metadata || {};
          const contacts = val.contacts || [];
          const messages = val.messages || [];
          const statuses = val.statuses || [];

          // 1. Process Incoming Customer Messages
          if (messages.length > 0) {
            for (const msg of messages) {
              const senderPhone = msg.from;
              const contactInfo = contacts.find(c => c.wa_id === senderPhone) || {};
              const senderName = contactInfo.profile?.name || 'Customer (' + senderPhone + ')';
              const messageType = msg.type || 'text';
              
              let messageContent = '';
              if (messageType === 'text' && msg.text) {
                messageContent = msg.text.body;
              } else if (msg.button) {
                messageContent = `[Button Click] ${msg.button.text}`;
              } else if (msg.interactive) {
                messageContent = `[Interactive] ${msg.interactive.type}`;
              } else {
                messageContent = `[${messageType.toUpperCase()} Media]`;
              }

              const incomingRecord = db.saveIncomingMessage({
                wabaId: entry.id,
                phoneNumberId: metadata.phone_number_id,
                displayPhoneNumber: metadata.display_phone_number,
                senderName,
                senderPhone,
                messageId: msg.id,
                timestamp: msg.timestamp,
                messageType,
                content: messageContent,
                rawPayload: body
              });

              db.addLog({
                type: 'INCOMING_MSG',
                channelId: metadata.phone_number_id || 'System',
                recipient: senderPhone,
                status: 'SUCCESS',
                message: `Incoming msg from ${senderName} (${senderPhone}): "${messageContent}"`,
                metaResponse: body
              });

              console.log(`📩 Incoming WhatsApp Msg from ${senderName} (${senderPhone}): ${messageContent}`);
            }
          }

          // 2. Process Message Status Updates (Delivered, Read, Sent)
          if (statuses.length > 0) {
            for (const status of statuses) {
              db.addLog({
                type: 'STATUS_UPDATE',
                recipient: status.recipient_id,
                status: status.status.toUpperCase(),
                message: `Status update for message ID ${status.id}: ${status.status}`,
                metaResponse: status
              });
            }
          }

        }
      }
    }
  } catch (err) {
    console.error('Error processing incoming webhook event:', err);
  }
};

app.post('/webhook', handleWebhookEvent);
app.post('/webhook.php', handleWebhookEvent);
app.post('/api/v1/webhook', handleWebhookEvent);

// Fetch Incoming Messages for UI
app.get('/api/webhooks/incoming', (req, res) => {
  res.json({
    success: true,
    verifyToken: db.getWebhookVerifyToken(),
    incomingMessages: db.getIncomingMessages()
  });
});

app.get('/api/templates', (req, res) => {
  res.json({ success: true, templates: db.getTemplates() });
});

app.get('/api/logs', (req, res) => {
  res.json({ success: true, logs: db.getLogs() });
});

/* ==========================================================================
   START SERVER
   ========================================================================== */

app.listen(PORT, () => {
  console.log(`=================================================================`);
  console.log(` WhatsApp Bulk Messaging & OTP Gateway Software is Running!`);
  console.log(` Web UI Dashboard: http://localhost:${PORT}`);
  console.log(` WhatsApp Cloud API Version: Meta v25.0`);
  console.log(`=================================================================`);
});
