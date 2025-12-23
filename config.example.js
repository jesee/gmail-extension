// Google API Configuration Template
// Copy this file to config.js and fill in your actual values

export const CONFIG = {
  // Your Google Cloud OAuth 2.0 Client ID
  // Format: xxxxxxxx-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.apps.googleusercontent.com
  CLIENT_ID: 'YOUR_CLIENT_ID.apps.googleusercontent.com',

  // Your Google Cloud OAuth 2.0 Client Secret
  // Note: When using browser.identity.getAuthToken(), this is not required
  // but kept for reference or alternative authentication methods
  CLIENT_SECRET: 'YOUR_CLIENT_SECRET',

  // Your Firefox Extension ID
  // This matches the ID in manifest.json under browser_specific_settings.gecko.id
  EXTENSION_ID: 'fklmojpfnmlilabbdhkbpndfaofpfobb',

  // OAuth Scopes
  SCOPES: [
    'https://www.googleapis.com/auth/gmail.readonly'
  ],

  // API Configuration
  API: {
    BASE_URL: 'https://www.googleapis.com/gmail/v1/users',
    DISCOVERY_DOC: 'https://www.googleapis.com/discovery/v1/apis/gmail/v1/rest'
  },

  // Cache Configuration
  CACHE: {
    EMAIL_TTL: 5 * 60 * 1000, // 5 minutes
    ACCOUNT_REFRESH: 5 // minutes
  }
};
