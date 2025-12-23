// Background script for Gmail Multi-Account Reader extension
// Extension ID: {f3d0e7a1-b4c2-4abd-9fe1-c8d0a1e2f3b4}

// ============================================================================
// CONFIGURATION - You need to fill in these values
// ============================================================================
// Get your credentials from: https://console.cloud.google.com/
// See GOOGLE_API_SETUP.md for detailed instructions

// Your Google Cloud OAuth 2.0 Client ID
// Format: xxxxxxxx-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.apps.googleusercontent.com
const CLIENT_ID = '773284457311-6b88r2du58gg3n7i37gt0areht86mhvr.apps.googleusercontent.com';

// Note: Firefox's browser.identity.getAuthToken() handles OAuth automatically
// CLIENT_SECRET is not needed when using the identity API

// ============================================================================
// API CONFIGURATION
// ============================================================================

// Gmail API endpoint
const GMAIL_API_BASE = 'https://www.googleapis.com/gmail/v1/users';

// OAuth Scopes
const SCOPES = ['https://www.googleapis.com/auth/gmail.readonly'];

// Cache TTL (5 minutes)
const CACHE_TTL = 5 * 60 * 1000;

// ============================================================================
// STATE MANAGEMENT
// ============================================================================

let accounts = [];
let currentAccount = null;

// Initialize extension
browser.runtime.onInstalled.addListener(async () => {
  console.log('Gmail Multi-Account Reader extension installed');

  // Log the redirect URI for configuration
  const redirectUri = browser.identity.getRedirectURL();
  console.log('========================================');
  console.log('EXTENSION REDIRECT URI:');
  console.log(redirectUri);
  console.log('========================================');
  console.log('Add this URI to Google Cloud Console: https://console.cloud.google.com/');
  console.log('Navigate to: APIs & Services > Credentials > OAuth 2.0 Client IDs');
  console.log('Edit your client and add this URI to "Authorized redirect URIs"');

  // Set up alarm for periodic email checking
  browser.alarms.create('checkEmails', { periodInMinutes: 5 });
});

// Handle alarm for periodic email checking
browser.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'checkEmails') {
    await checkAllAccountsForNewEmails();
  }
});

// Handle messages from popup
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case 'addAccount':
      handleAddAccount().then(sendResponse);
      return true; // Keep message channel open for async response

    case 'fetchEmails':
      handleFetchEmails(message.accountEmail, message.forceRefresh)
        .then(sendResponse);
      return true;

    case 'getEmailDetail':
      handleGetEmailDetail(message.accountEmail, message.emailId)
        .then(sendResponse);
      return true;

    case 'markAsRead':
      handleMarkAsRead(message.accountEmail, message.emailId)
        .then(sendResponse);
      return true;

    case 'removeAccount':
      handleRemoveAccount(message.accountEmail)
        .then(sendResponse);
      return true;

    default:
      sendResponse({ success: false, error: 'Unknown action' });
  }
});

// Add a new account via OAuth
async function handleAddAccount() {
  try {
    // Build OAuth URL
    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.append('client_id', CLIENT_ID);
    authUrl.searchParams.append('response_type', 'token');
    authUrl.searchParams.append('redirect_uri', browser.identity.getRedirectURL());
    // Add scopes for Gmail API and user profile
    // gmail.modify allows reading AND modifying labels (mark as read/unread)
    authUrl.searchParams.append('scope', 'https://www.googleapis.com/auth/gmail.modify profile email');

    // Launch OAuth flow
    const tokenResponse = await browser.identity.launchWebAuthFlow({
      url: authUrl.toString(),
      interactive: true
    });

    console.log('OAuth Response URL:', tokenResponse);

    if (!tokenResponse) {
      return { success: false, error: 'Authorization failed' };
    }

    // Parse access token from callback URL
    const callbackUrl = new URL(tokenResponse);
    console.log('Callback URL hash:', callbackUrl.hash);

    const accessToken = callbackUrl.hash
      .substring(1)
      .split('&')
      .find(param => param.startsWith('access_token='))
      ?.split('=')[1];

    console.log('Extracted access token:', accessToken ? `${accessToken.substring(0, 20)}...` : 'null');
    console.log('Full access token length:', accessToken ? accessToken.length : 0);

    if (!accessToken) {
      return { success: false, error: 'Failed to extract access token' };
    }

    // Get user profile info
    // Try with Authorization header first
    let profileResponse = await fetch(
      'https://www.googleapis.com/oauth2/v2/userinfo',
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Accept': 'application/json'
        }
      }
    );

    console.log('Profile response status:', profileResponse.status);

    // If that fails, try with access_token as URL parameter
    if (!profileResponse.ok) {
      console.warn('Bearer auth failed, trying access_token parameter');
      const profileUrl = new URL('https://www.googleapis.com/oauth2/v2/userinfo');
      profileUrl.searchParams.append('access_token', accessToken);
      profileResponse = await fetch(profileUrl.toString(), {
        headers: {
          'Accept': 'application/json'
        }
      });
      console.log('Profile response status (retry):', profileResponse.status);
    }

    if (!profileResponse.ok) {
      const errorText = await profileResponse.text();
      console.error('Profile fetch failed:', errorText);
      throw new Error(`Failed to fetch user profile: ${profileResponse.status} - ${errorText}`);
    }

    const profile = await profileResponse.json();

    // Store account
    const account = {
      email: profile.email,
      name: profile.name,
      picture: profile.picture,
      accessToken: accessToken,
      addedAt: Date.now()
    };

    // Load existing accounts
    const result = await browser.storage.local.get('accounts');
    accounts = result.accounts || [];

    // Check if account already exists
    const existingIndex = accounts.findIndex(a => a.email === account.email);
    if (existingIndex >= 0) {
      accounts[existingIndex] = account;
    } else {
      accounts.push(account);
    }

    // Save accounts
    await browser.storage.local.set({ accounts });

    // Set as current account if it's the first one
    if (accounts.length === 1) {
      await browser.storage.local.set({ currentAccount: account });
    }

    // Initial email fetch
    await fetchEmailsForAccount(account);

    return { success: true, account };
  } catch (error) {
    console.error('Error adding account:', error);
    return { success: false, error: error.message };
  }
}

// Fetch emails for an account
async function handleFetchEmails(accountEmail, forceRefresh = false) {
  try {
    // Load accounts
    const result = await browser.storage.local.get('accounts');
    accounts = result.accounts || [];

    const account = accounts.find(a => a.email === accountEmail);
    if (!account) {
      return { success: false, error: 'Account not found' };
    }

    // Check if we have cached emails
    if (!forceRefresh) {
      const cacheKey = `emails_${accountEmail}`;
      const cacheResult = await browser.storage.local.get(cacheKey);
      const cached = cacheResult[cacheKey];

      if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
        return {
          success: true,
          emails: cached.emails,
          unreadCount: cached.unreadCount,
          fromCache: true
        };
      }
    }

    // Fetch fresh emails
    const emails = await fetchEmailsForAccount(account);

    return {
      success: true,
      emails: emails,
      unreadCount: emails.filter(e => e.unread).length,
      fromCache: false
    };
  } catch (error) {
    console.error('Error fetching emails:', error);
    return { success: false, error: error.message };
  }
}

// Get full email detail with body
async function handleGetEmailDetail(accountEmail, emailId) {
  try {
    // Load accounts
    const result = await browser.storage.local.get('accounts');
    accounts = result.accounts || [];

    const account = accounts.find(a => a.email === accountEmail);
    if (!account) {
      return { success: false, error: 'Account not found' };
    }

    // Fetch full email with body
    const response = await fetch(
      `${GMAIL_API_BASE}/me/messages/${emailId}?format=full`,
      {
        headers: {
          Authorization: `Bearer ${account.accessToken}`
        }
      }
    );

    if (!response.ok) {
      if (response.status === 401) {
        await refreshToken(account);
        return handleGetEmailDetail(accountEmail, emailId);
      }
      throw new Error(`Gmail API error: ${response.status}`);
    }

    const email = await response.json();
    return { success: true, email: email };
  } catch (error) {
    console.error('Error fetching email detail:', error);
    return { success: false, error: error.message };
  }
}

// Fetch emails from Gmail API
async function fetchEmailsForAccount(account) {
  try {
    // Fetch list of emails
    const response = await fetch(
      `${GMAIL_API_BASE}/me/messages?maxResults=20&q=in:inbox`,
      {
        headers: {
          Authorization: `Bearer ${account.accessToken}`
        }
      }
    );

    if (!response.ok) {
      // Token might be expired, try to refresh
      if (response.status === 401) {
        await refreshToken(account);
        return fetchEmailsForAccount(account);
      }
      throw new Error(`Gmail API error: ${response.status}`);
    }

    const data = await response.json();

    // Fetch full details for each email
    const emailPromises = (data.messages || []).map(message =>
      fetchEmailDetails(account, message.id)
    );

    const emails = await Promise.all(emailPromises);

    // Cache the results
    const cacheKey = `emails_${account.email}`;
    await browser.storage.local.set({
      [cacheKey]: {
        emails: emails,
        unreadCount: emails.filter(e => e.unread).length,
        timestamp: Date.now()
      }
    });

    // Update badge
    await updateBadge(account.email, emails.filter(e => e.unread).length);

    return emails;
  } catch (error) {
    console.error('Error fetching emails for account:', account.email, error);
    throw error;
  }
}

// Fetch email details
async function fetchEmailDetails(account, messageId) {
  const response = await fetch(
    `${GMAIL_API_BASE}/me/messages/${messageId}?format=metadata&metadataFrom=PREVIEW`,
    {
      headers: {
        Authorization: `Bearer ${account.accessToken}`
      }
    }
  );

  if (!response.ok) {
    throw new Error(`Failed to fetch email details: ${response.status}`);
  }

  const data = await response.json();

  // Parse email data
  const headers = {};
  data.payload.headers.forEach(header => {
    headers[header.name] = header.value;
  });

  // Check if unread
  const isUnread = data.labelIds?.includes('UNREAD') || false;

  return {
    id: data.id,
    threadId: data.threadId,
    sender: headers.From || 'Unknown',
    subject: headers.Subject || '(No subject)',
    date: headers.Date || new Date().toISOString(),
    snippet: data.snippet || '',
    unread: isUnread,
    labels: data.labelIds || []
  };
}

// Mark email as read
async function handleMarkAsRead(accountEmail, emailId) {
  try {
    const result = await browser.storage.local.get('accounts');
    accounts = result.accounts || [];

    const account = accounts.find(a => a.email === accountEmail);
    if (!account) {
      return { success: false, error: 'Account not found' };
    }

    const response = await fetch(
      `${GMAIL_API_BASE}/me/messages/${emailId}/modify`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${account.accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          removeLabelIds: ['UNREAD']
        })
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to mark as read: ${response.status}`);
    }

    // Update cache
    const cacheKey = `emails_${accountEmail}`;
    const cacheResult = await browser.storage.local.get(cacheKey);
    const cached = cacheResult[cacheKey];

    if (cached) {
      const email = cached.emails.find(e => e.id === emailId);
      if (email) {
        email.unread = false;
        await browser.storage.local.set({
          [cacheKey]: {
            ...cached,
            unreadCount: cached.unreadCount - 1
          }
        });
      }
    }

    // Update badge
    await updateBadge(accountEmail, cached ? cached.unreadCount - 1 : 0);

    return { success: true };
  } catch (error) {
    console.error('Error marking as read:', error);
    return { success: false, error: error.message };
  }
}

// Remove account
async function handleRemoveAccount(accountEmail) {
  try {
    const result = await browser.storage.local.get('accounts');
    accounts = result.accounts || [];

    accounts = accounts.filter(a => a.email !== accountEmail);

    await browser.storage.local.set({ accounts });

    // Remove cached emails
    const cacheKey = `emails_${accountEmail}`;
    await browser.storage.local.remove(cacheKey);

    return { success: true };
  } catch (error) {
    console.error('Error removing account:', error);
    return { success: false, error: error.message };
  }
}

// Refresh access token using OAuth flow
async function refreshToken(account) {
  try {
    // Build OAuth URL for token refresh
    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.append('client_id', CLIENT_ID);
    authUrl.searchParams.append('response_type', 'token');
    authUrl.searchParams.append('redirect_uri', browser.identity.getRedirectURL());
    authUrl.searchParams.append('scope', 'https://www.googleapis.com/auth/gmail.readonly');
    authUrl.searchParams.append('prompt', 'consent');

    // Launch OAuth flow non-interactively (will fail if token is truly expired)
    const tokenResponse = await browser.identity.launchWebAuthFlow({
      url: authUrl.toString(),
      interactive: false
    });

    if (tokenResponse) {
      const callbackUrl = new URL(tokenResponse);
      const newAccessToken = callbackUrl.hash
        .substring(1)
        .split('&')
        .find(param => param.startsWith('access_token='))
        ?.split('=')[1];

      if (newAccessToken) {
        account.accessToken = newAccessToken;

        const result = await browser.storage.local.get('accounts');
        accounts = result.accounts || [];
        const index = accounts.findIndex(a => a.email === account.email);
        if (index >= 0) {
          accounts[index] = account;
          await browser.storage.local.set({ accounts });
        }
      }
    }
  } catch (error) {
    console.error('Error refreshing token:', error);
  }
}

// Update extension badge
async function updateBadge(accountEmail, unreadCount) {
  try {
    const result = await browser.storage.local.get(['accounts', 'currentAccount']);
    const accounts = result.accounts || [];
    const currentAccount = result.currentAccount;

    // Only update badge if this is the current account
    if (currentAccount && currentAccount.email === accountEmail) {
      if (unreadCount > 0) {
        browser.browserAction.setBadgeText({ text: unreadCount.toString() });
        browser.browserAction.setBadgeBackgroundColor({ color: '#d93025' });
      } else {
        browser.browserAction.setBadgeText({ text: '' });
      }
    }

    // Also calculate total unread across all accounts
    let totalUnread = 0;
    for (const account of accounts) {
      const cacheKey = `emails_${account.email}`;
      const cacheResult = await browser.storage.local.get(cacheKey);
      const cached = cacheResult[cacheKey];
      if (cached) {
        totalUnread += cached.unreadCount || 0;
      }
    }

    // Update badge with total if showing all accounts
    if (totalUnread > 0) {
      browser.browserAction.setBadgeText({ text: totalUnread.toString() });
    }
  } catch (error) {
    console.error('Error updating badge:', error);
  }
}

// Check all accounts for new emails periodically
async function checkAllAccountsForNewEmails() {
  try {
    const result = await browser.storage.local.get('accounts');
    accounts = result.accounts || [];

    for (const account of accounts) {
      await fetchEmailsForAccount(account);
    }
  } catch (error) {
    console.error('Error checking accounts:', error);
  }
}
