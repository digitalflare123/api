/**
 * WhatsApp Nexus - Full Client App Engine
 */

const API_BASE = '';

class WhatsAppNexusApp {
  constructor() {
    this.currentTab = 'dashboard';
    this.channels = [];
    this.apiKeys = [];
    this.activeChannel = null;
    this.currentCodeLang = 'curl';

    this.init();
  }

  init() {
    this.bindEvents();
    this.loadChannels();
    this.loadStats();
    this.loadApiKeys();
    this.loadLogs();
    this.setupCSVParser();
  }

  bindEvents() {
    // Tab Navigation
    document.querySelectorAll('.nav-item').forEach(button => {
      button.addEventListener('click', (e) => {
        const tab = button.getAttribute('data-tab');
        this.switchTab(tab);
      });
    });

    // Global Channel Selector
    document.getElementById('global-channel-select').addEventListener('change', (e) => {
      this.setDefaultChannel(e.target.value);
    });

    // Throttling Slider
    const delayRange = document.getElementById('bulk-delay-range');
    if (delayRange) {
      delayRange.addEventListener('input', (e) => {
        document.getElementById('delay-val-label').innerText = `${e.target.value}ms`;
      });
    }

    // Dynamic Preview Input Listener
    const recText = document.getElementById('bulk-recipients-text');
    if (recText) {
      recText.addEventListener('input', () => this.updateSmartphonePreview());
    }

    // Bulk Campaign Form Submission
    const bulkForm = document.getElementById('bulk-campaign-form');
    if (bulkForm) {
      bulkForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.launchBulkCampaign();
      });
    }

    // Modal Forms
    document.getElementById('add-channel-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveChannel();
    });

    document.getElementById('add-apikey-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveApiKey();
    });
  }

  switchTab(tabId) {
    this.currentTab = tabId;

    // Update active nav button
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
    });

    // Update tab panes
    document.querySelectorAll('.tab-pane').forEach(pane => {
      pane.classList.toggle('active', pane.id === `tab-${tabId}`);
    });

    // Update Header Titles
    const titles = {
      'dashboard': { title: 'Dashboard Overview', sub: 'Meta Cloud API v25.0 Engine & Real-time Analytics' },
      'bulk-campaigns': { title: 'Bulk Marketing Campaigns', sub: 'CSV Audience Dispatcher & Template Mapper' },
      'otp-gateway': { title: 'Website Integrated OTP Gateway', sub: 'REST APIs for Client E-Commerce & Verification' },
      'incoming-inbox': { title: 'Incoming Webhook Customer Inbox', sub: 'Real-time Incoming WhatsApp Messages & Webhook Logs' },
      'developer-hub': { title: 'Developer Integration Hub', sub: 'Copy & Paste Ready Code Snippets for Web Applications' },
      'channels': { title: 'WhatsApp Business Channels', sub: 'Manage & Switch Multiple WhatsApp Business Numbers' },
      'curl-tester': { title: 'Direct Meta Cloud API v25.0 Tester', sub: 'Execute Live API Requests Against Meta Graph API' },
      'logs': { title: 'Dispatch & Audit Logs', sub: 'Real-time Transaction History & Payload Inspector' }
    };

    if (titles[tabId]) {
      document.getElementById('page-title').innerText = titles[tabId].title;
      document.getElementById('page-subtitle').innerText = titles[tabId].sub;
    }

    if (tabId === 'incoming-inbox') this.loadIncomingMessages();
    if (tabId === 'logs') this.loadLogs();
    if (tabId === 'dashboard') this.loadStats();
  }

  async loadChannels() {
    try {
      const res = await fetch(`${API_BASE}/api/channels`);
      const data = await res.json();
      if (data.success) {
        this.channels = data.channels;
        this.renderChannels();
      }
    } catch (err) {
      console.error('Error loading channels:', err);
    }
  }

  renderChannels() {
    const select = document.getElementById('global-channel-select');
    const bulkSelect = document.getElementById('bulk-channel-select');
    const grid = document.getElementById('channels-cards-grid');

    select.innerHTML = '';
    bulkSelect.innerHTML = '';
    grid.innerHTML = '';

    this.channels.forEach(ch => {
      if (ch.isDefault) this.activeChannel = ch;

      const opt = `<option value="${ch.id}" ${ch.isDefault ? 'selected' : ''}>${ch.name} (${ch.displayPhoneNumber || ch.phoneNumberId})</option>`;
      select.insertAdjacentHTML('beforeend', opt);
      bulkSelect.insertAdjacentHTML('beforeend', opt);

      // Render channel cards
      const cardHtml = `
        <div class="channel-card ${ch.isDefault ? 'is-default' : ''}">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h4 style="font-weight:700;">${ch.name}</h4>
            ${ch.isDefault ? '<span class="badge badge-success">DEFAULT ACTIVE</span>' : ''}
          </div>
          <p style="font-size:12px; color:var(--text-muted);">Phone Number ID: <code>${ch.phoneNumberId}</code></p>
          <p style="font-size:12px; color:var(--text-muted);">WABA ID: <code>${ch.wabaId || 'N/A'}</code></p>
          <div style="margin-top:10px; display:flex; gap:8px;">
            ${!ch.isDefault ? `<button class="btn btn-secondary btn-sm" onclick="app.setDefaultChannel('${ch.id}')">Set Active</button>` : ''}
            <button class="btn btn-outline btn-sm" onclick="app.deleteChannel('${ch.id}')"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>
      `;
      grid.insertAdjacentHTML('beforeend', cardHtml);
    });

    if (this.activeChannel) {
      document.getElementById('active-channel-display').innerText = this.activeChannel.name;
      document.getElementById('preview-sender-name').innerText = this.activeChannel.name;
    }
  }

  async setDefaultChannel(id) {
    try {
      await fetch(`${API_BASE}/api/channels/${id}/default`, { method: 'POST' });
      this.showToast('Active Meta Business Channel updated!');
      this.loadChannels();
    } catch (err) {
      this.showToast('Failed to update default channel', 'error');
    }
  }

  async saveChannel() {
    const name = document.getElementById('modal-chan-name').value;
    const phoneNumberId = document.getElementById('modal-chan-phone-id').value;
    const wabaId = document.getElementById('modal-chan-waba-id').value;
    const accessToken = document.getElementById('modal-chan-token').value;
    const displayPhoneNumber = document.getElementById('modal-chan-display-phone').value;

    try {
      const res = await fetch(`${API_BASE}/api/channels`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phoneNumberId, wabaId, accessToken, displayPhoneNumber, isDefault: true })
      });
      const data = await res.json();
      if (data.success) {
        this.showToast('Business Channel Added Successfully!');
        this.closeModal('channel-modal');
        this.loadChannels();
      }
    } catch (err) {
      this.showToast('Failed to add channel', 'error');
    }
  }

  async deleteChannel(id) {
    if (!confirm('Are you sure you want to remove this channel?')) return;
    try {
      await fetch(`${API_BASE}/api/channels/${id}`, { method: 'DELETE' });
      this.showToast('Channel removed');
      this.loadChannels();
    } catch (err) {
      this.showToast('Error removing channel', 'error');
    }
  }

  async loadStats() {
    try {
      const res = await fetch(`${API_BASE}/api/stats`);
      const data = await res.json();
      if (data.success) {
        const s = data.stats;
        document.getElementById('stat-total-sent').innerText = s.totalSent;
        document.getElementById('stat-otps-sent').innerText = s.otpsSent;
        document.getElementById('stat-success-rate').innerText = `${s.deliverySuccessRate}%`;
        document.getElementById('stat-active-channels').innerText = s.activeChannels;
      }
    } catch (err) {
      console.error('Error loading stats:', err);
    }
  }

  async sendQuickDemoOTP() {
    try {
      this.showToast('Dispatching test message to +91 7558802176...');
      const res = await fetch(`${API_BASE}/api/messages/send-test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: '917558802176',
          templateName: 'jaspers_market_order_confirmation_v1',
          languageCode: 'en_US',
          parameters: ['John Doe', '123456', 'Jul 28, 2026']
        })
      });
      const data = await res.json();
      if (data.success) {
        this.showToast('✅ Live Meta Message Sent Successfully!');
        this.loadStats();
        this.loadLogs();
      } else {
        this.showToast(`Error: ${data.response?.error?.message || 'Dispatch failed'}`, 'error');
      }
    } catch (err) {
      this.showToast('Server error sending message', 'error');
    }
  }

  // CSV Drag and Drop Parser
  setupCSVParser() {
    const dropzone = document.getElementById('csv-dropzone');
    const input = document.getElementById('csv-file-input');
    const text = document.getElementById('bulk-recipients-text');

    if (!dropzone || !input) return;

    input.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (evt) => {
          text.value = evt.target.result;
          this.showToast(`Loaded ${file.name}`);
          this.updateSmartphonePreview();
        };
        reader.readAsText(file);
      }
    });
  }

  previewBulkAudience() {
    const raw = document.getElementById('bulk-recipients-text').value;
    const lines = raw.split('\n').filter(l => l.trim().length > 0);
    this.showToast(`Parsed ${lines.length} audience contacts.`);
    this.updateSmartphonePreview();
  }

  updateSmartphonePreview() {
    const raw = document.getElementById('bulk-recipients-text').value;
    const lines = raw.split('\n').filter(l => l.trim().length > 0);
    
    if (lines.length === 0) return;

    const firstLine = lines[0].split(',');
    const p1 = firstLine[1] ? firstLine[1].trim() : 'John Doe';
    const p2 = firstLine[2] ? firstLine[2].trim() : '123456';
    const p3 = firstLine[3] ? firstLine[3].trim() : 'Jul 28, 2026';

    const bubble = document.getElementById('whatsapp-bubble-body');
    bubble.innerHTML = `
      Hello <span class="highlight-var">${p1}</span>,<br><br>
      Your order #<span class="highlight-var">${p2}</span> has been confirmed on <span class="highlight-var">${p3}</span>.<br><br>
      Thank you for shopping with us!
    `;
  }

  async launchBulkCampaign() {
    const campaignName = document.getElementById('bulk-campaign-name').value;
    const templateName = document.getElementById('bulk-template-select').value;
    const channelId = document.getElementById('bulk-channel-select').value;
    const delayMs = document.getElementById('bulk-delay-range').value;
    const raw = document.getElementById('bulk-recipients-text').value;

    const lines = raw.split('\n').filter(l => l.trim().length > 0);
    if (lines.length === 0) {
      return this.showToast('Please add recipient phone numbers.', 'error');
    }

    const recipients = lines.map(line => {
      const parts = line.split(',');
      const phone = parts[0].trim();
      const params = parts.slice(1).map(p => p.trim());
      return { phone, params };
    });

    this.showToast(`Launching Campaign "${campaignName}" for ${recipients.length} recipients...`);

    try {
      const res = await fetch(`${API_BASE}/api/campaigns/send-bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignName,
          channelId,
          templateName,
          languageCode: 'en_US',
          recipients,
          delayMs
        })
      });
      const data = await res.json();
      if (data.success) {
        this.showToast('✅ Campaign Queued & Sending in background!');
        this.switchTab('logs');
      } else {
        this.showToast(data.error || 'Failed to start campaign', 'error');
      }
    } catch (err) {
      this.showToast('Server error launching campaign', 'error');
    }
  }

  // Website OTP Simulator
  async sendSimulatedOTP() {
    const phone = document.getElementById('otp-test-phone').value;
    const appName = document.getElementById('otp-test-app').value;
    const customCode = document.getElementById('otp-test-code').value;

    if (!phone) return this.showToast('Enter recipient phone number', 'error');

    this.showToast(`Dispatching OTP via WhatsApp to ${phone}...`);

    try {
      const apiKey = (this.apiKeys[0]?.apiKey) || 'waba_live_key_998877665544332211';
      const res = await fetch(`${API_BASE}/api/v1/otp/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-KEY': apiKey
        },
        body: JSON.stringify({ phone, appName, customCode })
      });
      const data = await res.json();

      if (data.success) {
        this.showToast(`✅ OTP Sent! Code valid for 5 mins.`);
        document.getElementById('verify-test-phone').value = phone;
      } else {
        this.showToast(`Error: ${data.details || data.error}`, 'error');
      }
    } catch (err) {
      this.showToast('Server error sending OTP', 'error');
    }
  }

  async verifySimulatedOTP() {
    const phone = document.getElementById('verify-test-phone').value;
    const code = document.getElementById('verify-test-code').value;

    if (!phone || !code) return this.showToast('Enter phone and code', 'error');

    try {
      const apiKey = (this.apiKeys[0]?.apiKey) || 'waba_live_key_998877665544332211';
      const res = await fetch(`${API_BASE}/api/v1/otp/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-KEY': apiKey
        },
        body: JSON.stringify({ phone, code })
      });
      const data = await res.json();
      const resultBox = document.getElementById('otp-verify-result');
      resultBox.classList.remove('hidden');

      if (data.success) {
        resultBox.style.borderColor = 'var(--primary-whatsapp)';
        resultBox.innerHTML = `<span style="color:var(--primary-whatsapp)">✔ OTP Verified Successfully!</span><br>Verified At: ${data.verifiedAt}`;
        this.showToast('OTP Verified!');
      } else {
        resultBox.style.borderColor = 'var(--accent-red)';
        resultBox.innerHTML = `<span style="color:var(--accent-red)">✖ ${data.error}</span>`;
      }
    } catch (err) {
      this.showToast('Error verifying OTP', 'error');
    }
  }

  // Direct Meta cURL Execution Tool
  async executeDirectMetaCurl() {
    const rawPayload = document.getElementById('curl-raw-payload').value;
    const badge = document.getElementById('curl-response-badge');
    const output = document.getElementById('curl-response-output');

    badge.innerText = 'Executing...';
    badge.style.backgroundColor = 'var(--accent-orange)';
    output.innerText = '// Sending POST request to Meta Cloud API v25.0...';

    try {
      const res = await fetch(`${API_BASE}/api/messages/send-test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawPayload: JSON.parse(rawPayload) })
      });
      const data = await res.json();

      badge.innerText = `HTTP ${data.statusCode || 200}`;
      badge.style.backgroundColor = data.success ? 'var(--primary-whatsapp)' : 'var(--accent-red)';
      output.innerText = JSON.stringify(data, null, 2);

      if (data.success) {
        this.showToast('Meta Cloud API Message Delivered!');
      } else {
        this.showToast('Meta API Error returned', 'error');
      }
    } catch (err) {
      badge.innerText = 'Error';
      badge.style.backgroundColor = 'var(--accent-red)';
      output.innerText = `Client/Server error: ${err.message}`;
    }
  }

  // Developer Snippets Switcher
  showCodeLang(lang) {
    this.currentCodeLang = lang;
    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.classList.toggle('active', btn.innerText.toLowerCase().includes(lang));
    });

    const apiKey = (this.apiKeys[0]?.apiKey) || 'waba_live_key_998877665544332211';
    const snippets = {
      'curl': `curl -X POST http://localhost:3000/api/v1/otp/send \\
  -H "Content-Type: application/json" \\
  -H "X-API-KEY: ${apiKey}" \\
  -d '{
    "phone": "917558802176",
    "appName": "My E-Commerce Site"
  }'`,

      'php': `<?php
// Send WhatsApp OTP via Client Website
$url = "http://localhost:3000/api/v1/otp/send";
$data = [
    "phone" => "917558802176",
    "appName" => "My E-Commerce Site"
];

$ch = curl_init($url);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    "Content-Type: application/json",
    "X-API-KEY: ${apiKey}"
]);
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);

$response = curl_exec($ch);
curl_close($ch);
echo $response;
?>`,

      'javascript': `// Send WhatsApp OTP in JavaScript / React / Web
async function sendWhatsAppOTP(phone) {
  const response = await fetch('http://localhost:3000/api/v1/otp/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-KEY': '${apiKey}'
    },
    body: JSON.stringify({
      phone: phone,
      appName: 'My E-Commerce Site'
    })
  });
  
  const data = await response.json();
  console.log('OTP Result:', data);
}`,

      'python': `import requests

url = "http://localhost:3000/api/v1/otp/send"
headers = {
    "Content-Type": "application/json",
    "X-API-KEY": "${apiKey}"
}
payload = {
    "phone": "917558802176",
    "appName": "My E-Commerce Site"
}

response = requests.post(url, json=payload, headers=headers)
print(response.json())`,

      'node': `const axios = require('axios');

async function sendOTP() {
  const res = await axios.post('http://localhost:3000/api/v1/otp/send', {
    phone: '917558802176',
    appName: 'My E-Commerce Site'
  }, {
    headers: { 'X-API-KEY': '${apiKey}' }
  });
  console.log(res.data);
}`
    };

    document.getElementById('code-snippet-display').innerText = snippets[lang] || snippets['curl'];
  }

  copyCodeSnippet() {
    const code = document.getElementById('code-snippet-display').innerText;
    navigator.clipboard.writeText(code);
    this.showToast('Snippet copied to clipboard!');
  }

  // API Key Management
  async loadApiKeys() {
    try {
      const res = await fetch(`${API_BASE}/api/apikeys`);
      const data = await res.json();
      if (data.success) {
        this.apiKeys = data.apiKeys;
        this.renderApiKeys();
        this.showCodeLang(this.currentCodeLang);
      }
    } catch (err) {
      console.error('Error loading API keys:', err);
    }
  }

  renderApiKeys() {
    const tbody = document.getElementById('api-keys-table-body');
    tbody.innerHTML = '';

    this.apiKeys.forEach(k => {
      const tr = `
        <tr>
          <td><strong>${k.name}</strong><br><span style="font-size:11px; color:var(--text-muted);">${k.clientDomain}</span></td>
          <td><code style="font-family:var(--font-mono); color:var(--primary-whatsapp);">${k.apiKey}</code></td>
          <td><span class="badge badge-success">${k.status}</span></td>
          <td><button class="btn btn-outline btn-sm" onclick="app.deleteApiKey('${k.id}')">Revoke</button></td>
        </tr>
      `;
      tbody.insertAdjacentHTML('beforeend', tr);
    });
  }

  async saveApiKey() {
    const name = document.getElementById('modal-key-name').value;
    const clientDomain = document.getElementById('modal-key-domain').value;

    try {
      const res = await fetch(`${API_BASE}/api/apikeys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, clientDomain })
      });
      const data = await res.json();
      if (data.success) {
        this.showToast('Generated New Client API Key!');
        this.closeModal('apikey-modal');
        this.loadApiKeys();
      }
    } catch (err) {
      this.showToast('Failed to create API key', 'error');
    }
  }

  async deleteApiKey(id) {
    if (!confirm('Revoke this API Key?')) return;
    try {
      await fetch(`${API_BASE}/api/apikeys/${id}`, { method: 'DELETE' });
      this.showToast('API Key revoked');
      this.loadApiKeys();
    } catch (err) {
      this.showToast('Error revoking API key', 'error');
    }
  }

  // Audit Logs
  async loadLogs() {
    try {
      const res = await fetch(`${API_BASE}/api/logs`);
      const data = await res.json();
      if (data.success) {
        this.renderLogs(data.logs);
      }
    } catch (err) {
      console.error('Error loading logs:', err);
    }
  }

  renderLogs(logs) {
    const mini = document.getElementById('mini-log-list');
    const full = document.getElementById('full-logs-table-body');
    mini.innerHTML = '';
    full.innerHTML = '';

    logs.slice(0, 5).forEach(l => {
      const time = new Date(l.timestamp).toLocaleTimeString();
      const item = `
        <div class="mini-log-item">
          <div>
            <strong style="color:${l.status === 'SUCCESS' ? 'var(--primary-whatsapp)' : 'var(--accent-red)'}">[${l.type}]</strong>
            <span>${l.recipient}</span>
          </div>
          <span style="color:var(--text-muted); font-size:11px;">${time}</span>
        </div>
      `;
      mini.insertAdjacentHTML('beforeend', item);
    });

    logs.forEach(l => {
      const tr = `
        <tr>
          <td style="font-size:11px; color:var(--text-muted);">${new Date(l.timestamp).toLocaleString()}</td>
          <td><span class="badge ${l.status === 'SUCCESS' ? 'badge-success' : 'badge-danger'}">${l.type}</span></td>
          <td><code>${l.recipient}</code></td>
          <td><strong style="color:${l.status === 'SUCCESS' ? 'var(--primary-whatsapp)' : 'var(--accent-red)'}">${l.status}</strong></td>
          <td style="max-width:240px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${l.message}</td>
          <td><pre style="padding:4px; font-size:10px; max-height:60px;">${JSON.stringify(l.metaResponse || {}, null, 1)}</pre></td>
        </tr>
      `;
      full.insertAdjacentHTML('beforeend', tr);
    });
  }

  // UI Utilities
  openNewChannelModal() { document.getElementById('channel-modal').classList.remove('hidden'); }
  openNewApiKeyModal() { document.getElementById('apikey-modal').classList.remove('hidden'); }
  closeModal(id) { document.getElementById(id).classList.add('hidden'); }

  // Webhook & Incoming Customer Inbox
  async loadIncomingMessages() {
    try {
      const res = await fetch(`${API_BASE}/api/webhooks/incoming`);
      const data = await res.json();
      if (data.success) {
        document.getElementById('webhook-token-display').innerText = data.verifyToken;
        this.renderIncomingMessages(data.incomingMessages);
      }
    } catch (err) {
      console.error('Error loading incoming messages:', err);
    }
  }

  renderIncomingMessages(messages) {
    const tbody = document.getElementById('incoming-messages-table-body');
    tbody.innerHTML = '';

    if (!messages || messages.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">No incoming customer messages received yet. Click "Simulate Sheena Nelson Webhook" to test.</td></tr>`;
      return;
    }

    messages.forEach(m => {
      const tr = `
        <tr>
          <td style="font-size:11px; color:var(--text-muted);">${new Date(m.receivedAt).toLocaleString()}</td>
          <td><strong>${m.senderName}</strong></td>
          <td><code>${m.senderPhone}</code></td>
          <td style="color:var(--primary-whatsapp); font-weight:500;">"${m.content}"</td>
          <td><code style="font-size:10px;">${m.messageId}</code></td>
        </tr>
      `;
      tbody.insertAdjacentHTML('beforeend', tr);
    });
  }

  async sendSampleWebhookPayload() {
    const samplePayload = {
      "object": "whatsapp_business_account",
      "entry": [
        {
          "id": "102290129340398",
          "changes": [
            {
              "value": {
                "messaging_product": "whatsapp",
                "metadata": {
                  "display_phone_number": "15550783881",
                  "phone_number_id": "106540352242922"
                },
                "contacts": [
                  {
                    "profile": {
                      "name": "Sheena Nelson"
                    },
                    "wa_id": "16505551234"
                  }
                ],
                "messages": [
                  {
                    "from": "16505551234",
                    "id": "wamid.HBgLMTY1MDM4Nzk0MzkVAgASGBQzQTRBNjU5OUFFRTAzODEwMTQ0RgA=",
                    "timestamp": "1749416383",
                    "type": "text",
                    "text": {
                      "body": "Does it come in another color?"
                    }
                  }
                ]
              },
              "field": "messages"
            }
          ]
        }
      ]
    };

    try {
      this.showToast('Dispatching Webhook event to /webhook...');
      const res = await fetch(`${API_BASE}/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(samplePayload)
      });

      if (res.ok) {
        this.showToast('✔ Incoming Webhook event processed!');
        this.loadIncomingMessages();
        this.loadLogs();
      } else {
        this.showToast('Failed to dispatch webhook', 'error');
      }
    } catch (err) {
      this.showToast('Error dispatching sample webhook', 'error');
    }
  }

  async sendSampleStatusUpdateWebhook() {
    const statusPayload = {
      "object": "whatsapp_business_account",
      "entry": [
        {
          "id": "102290129340398",
          "changes": [
            {
              "value": {
                "messaging_product": "whatsapp",
                "metadata": {
                  "display_phone_number": "15550783881",
                  "phone_number_id": "106540352242922"
                },
                "statuses": [
                  {
                    "id": "wamid.HBgLMTY1MDM4Nzk0MzkVAgASGBQzQTRBNjU5OUFFRTAzODEwMTQ0RgA=",
                    "status": "read",
                    "timestamp": "1749416400",
                    "recipient_id": "16505551234"
                  }
                ]
              },
              "field": "messages"
            }
          ]
        }
      ]
    };

    try {
      this.showToast('Dispatching Read Receipt Status Webhook event...');
      const res = await fetch(`${API_BASE}/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(statusPayload)
      });

      if (res.ok) {
        this.showToast('✔ Status Update Webhook processed & logged!');
        this.loadLogs();
      } else {
        this.showToast('Failed to dispatch status webhook', 'error');
      }
    } catch (err) {
      this.showToast('Error dispatching status webhook', 'error');
    }
  }

  refreshAllData() {
    this.loadChannels();
    this.loadStats();
    this.loadApiKeys();
    this.loadLogs();
    this.showToast('Data refreshed');
  }

  showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    if (type === 'error') toast.style.borderColor = 'var(--accent-red)';
    toast.innerText = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  }
}

// Global App Instance
const app = new WhatsAppNexusApp();
