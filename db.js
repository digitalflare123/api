const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Initial Default State pre-loaded with User's provided WhatsApp Credentials
const defaultStore = {
  channels: [
    {
      id: 'chan_default_1',
      name: 'Primary Business Number (Jasper Market)',
      phoneNumberId: '1196628126872154',
      wabaId: '888994644286106',
      accessToken: 'EAANSwNTsPVUBSKddDQKGNuA0lRPdhz3TMlN5kyPOrp3RbkvlH29EZAXCo4AYMUknreJWd2Atx0ZCcuUid5mo9mlFp1l1tKBz0nZCxGudO4plZC1RCutm9CTgahYL98xvrNvUEltTOcbZAGJkFrgwymKWUvE9CMijjASZBQEECLGmHshirPhybebRCOsIHVggeK3qgwpmlQWHvvSrOwZA7Yj23HnI1aD7sEZAcilgKGfK0qcbqKlnKnywbONk67EJKbutCGR4f8t2tR8ZBec5aqAVaiFA9',
      displayPhoneNumber: '+91 7558802176',
      isDefault: true,
      status: 'Active',
      createdAt: new Date().toISOString()
    }
  ],
  apiKeys: [
    {
      id: 'key_default_1',
      name: 'E-Commerce Website Client',
      apiKey: 'waba_live_key_998877665544332211',
      clientDomain: 'https://mywebsite.com',
      status: 'Active',
      createdAt: new Date().toISOString(),
      lastUsed: null
    }
  ],
  templates: [
    {
      id: 'tpl_1',
      name: 'jaspers_market_order_confirmation_v1',
      language: 'en_US',
      category: 'MARKETING / UTILITY',
      paramsCount: 3,
      sampleValues: ['John Doe', '123456', 'Jul 28, 2026'],
      bodyText: 'Hello {{1}}, your order #{{2}} is confirmed on {{3}}.'
    },
    {
      id: 'tpl_2',
      name: 'website_otp_verification_v1',
      language: 'en_US',
      category: 'AUTHENTICATION',
      paramsCount: 2,
      sampleValues: ['948201', '5 minutes'],
      bodyText: 'Your verification OTP is {{1}}. Valid for {{2}}. Do not share this code.'
    }
  ],
  otpSessions: [],
  campaigns: [],
  incomingMessages: [],
  webhookVerifyToken: 'whatsapp_nexus_secret_verify_token_2026',
  logs: [
    {
      id: 'log_init',
      timestamp: new Date().toISOString(),
      type: 'SYSTEM',
      channelId: 'chan_default_1',
      recipient: 'System Initialized',
      status: 'SUCCESS',
      message: 'WhatsApp Bulk & OTP Hub initialized with default credentials.'
    }
  ]
};

// Initialize file if not existing
if (!fs.existsSync(STORE_FILE)) {
  fs.writeFileSync(STORE_FILE, JSON.stringify(defaultStore, null, 2));
}

function loadData() {
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Error reading store.json, re-initializing', err);
    return defaultStore;
  }
}

function saveData(data) {
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('Error saving store.json', err);
  }
}

module.exports = {
  getStore: loadData,

  // Channels
  getChannels: () => loadData().channels,
  getChannelById: (id) => loadData().channels.find(c => c.id === id),
  getDefaultChannel: () => loadData().channels.find(c => c.isDefault) || loadData().channels[0],
  addChannel: (channel) => {
    const data = loadData();
    if (channel.isDefault) {
      data.channels.forEach(c => c.isDefault = false);
    }
    const newChan = {
      id: 'chan_' + Date.now(),
      status: 'Active',
      createdAt: new Date().toISOString(),
      ...channel
    };
    data.channels.push(newChan);
    saveData(data);
    return newChan;
  },
  setDefaultChannel: (id) => {
    const data = loadData();
    data.channels.forEach(c => {
      c.isDefault = (c.id === id);
    });
    saveData(data);
    return true;
  },
  deleteChannel: (id) => {
    const data = loadData();
    data.channels = data.channels.filter(c => c.id !== id);
    saveData(data);
    return true;
  },

  // API Keys
  getApiKeys: () => loadData().apiKeys,
  createApiKey: (name, clientDomain) => {
    const data = loadData();
    const key = {
      id: 'key_' + Date.now(),
      name,
      clientDomain: clientDomain || '*',
      apiKey: 'waba_live_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15),
      status: 'Active',
      createdAt: new Date().toISOString(),
      lastUsed: null
    };
    data.apiKeys.push(key);
    saveData(data);
    return key;
  },
  validateApiKey: (keyString) => {
    const data = loadData();
    const key = data.apiKeys.find(k => k.apiKey === keyString && k.status === 'Active');
    if (key) {
      key.lastUsed = new Date().toISOString();
      saveData(data);
    }
    return key;
  },
  deleteApiKey: (id) => {
    const data = loadData();
    data.apiKeys = data.apiKeys.filter(k => k.id !== id);
    saveData(data);
    return true;
  },

  // OTP Sessions
  saveOtpSession: (session) => {
    const data = loadData();
    data.otpSessions.push(session);
    saveData(data);
  },
  getOtpSession: (phone, code) => {
    const data = loadData();
    return data.otpSessions.find(s => s.phone === phone && s.otp === code && !s.verified);
  },
  markOtpVerified: (id) => {
    const data = loadData();
    const sess = data.otpSessions.find(s => s.id === id);
    if (sess) {
      sess.verified = true;
      sess.verifiedAt = new Date().toISOString();
      saveData(data);
    }
  },

  // Logs
  addLog: (logEntry) => {
    const data = loadData();
    const newLog = {
      id: 'log_' + Date.now() + '_' + Math.floor(Math.random()*1000),
      timestamp: new Date().toISOString(),
      ...logEntry
    };
    data.logs.unshift(newLog); // latest first
    if (data.logs.length > 500) data.logs.pop(); // keep last 500
    saveData(data);
    return newLog;
  },
  getLogs: () => loadData().logs,

  // Campaigns & Templates
  getTemplates: () => loadData().templates,
  saveCampaign: (campaign) => {
    const data = loadData();
    const newCamp = {
      id: 'camp_' + Date.now(),
      createdAt: new Date().toISOString(),
      ...campaign
    };
    data.campaigns.unshift(newCamp);
    saveData(data);
    return newCamp;
  },

  // Webhooks & Incoming Messages
  getWebhookVerifyToken: () => loadData().webhookVerifyToken || 'whatsapp_nexus_secret_verify_token_2026',
  saveIncomingMessage: (msg) => {
    const data = loadData();
    if (!data.incomingMessages) data.incomingMessages = [];
    const newMsg = {
      id: 'inc_' + Date.now() + '_' + Math.floor(Math.random()*1000),
      receivedAt: new Date().toISOString(),
      ...msg
    };
    data.incomingMessages.unshift(newMsg);
    if (data.incomingMessages.length > 500) data.incomingMessages.pop();
    saveData(data);
    return newMsg;
  },
  getIncomingMessages: () => loadData().incomingMessages || []
};
