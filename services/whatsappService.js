const axios = require('axios');

/**
 * Sends a WhatsApp Cloud API v25.0 Message
 * @param {Object} channel - { phoneNumberId, accessToken }
 * @param {Object} payload - Full Meta WhatsApp API payload object
 */
async function sendMetaWhatsAppMessage(channel, payload) {
  const url = `https://graph.facebook.com/v25.0/${channel.phoneNumberId}/messages`;
  
  try {
    const response = await axios.post(url, payload, {
      headers: {
        'Authorization': `Bearer ${channel.accessToken}`,
        'Content-Type': 'application/json'
      },
      timeout: 15000
    });

    return {
      success: true,
      statusCode: response.status,
      data: response.data,
      messageId: response.data?.messages?.[0]?.id || null
    };
  } catch (error) {
    const errorDetails = error.response ? error.response.data : { error: error.message };
    const statusCode = error.response ? error.response.status : 500;
    
    return {
      success: false,
      statusCode: statusCode,
      error: errorDetails,
      message: errorDetails.error?.message || error.message
    };
  }
}

/**
 * Helper to build standard Template payload with body text parameters
 */
function buildTemplatePayload(recipientPhone, templateName, languageCode = 'en_US', parameters = []) {
  // Format recipient phone: remove non-digits
  const cleanPhone = recipientPhone.toString().replace(/\D/g, '');

  const bodyParameters = parameters.map(param => ({
    type: 'text',
    text: String(param)
  }));

  const payload = {
    messaging_product: 'whatsapp',
    to: cleanPhone,
    type: 'template',
    template: {
      name: templateName,
      language: {
        code: languageCode
      }
    }
  };

  if (bodyParameters.length > 0) {
    payload.template.components = [
      {
        type: 'body',
        parameters: bodyParameters
      }
    ];
  }

  return payload;
}

module.exports = {
  sendMetaWhatsAppMessage,
  buildTemplatePayload
};
