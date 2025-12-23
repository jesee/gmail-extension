// Gmail API configuration
const GMAIL_CLIENT_ID = '773284457311-6b88r2du58gg3n7i37gt0areht86mhvr.apps.googleusercontent.com';
const GMAIL_SCOPES = ['https://www.googleapis.com/auth/gmail.readonly'];
const DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/gmail/v1/rest';

// Application state
let currentAccount = null;
let accounts = [];
let emails = [];

// DOM elements
const refreshBtn = document.getElementById('refreshBtn');
const switchAccountBtn = document.getElementById('switchAccountBtn');
const settingsBtn = document.getElementById('settingsBtn');
const accountSelect = document.getElementById('accountSelect');
const addAccountBtn = document.getElementById('addAccountBtn');
const statusBar = document.getElementById('statusBar');
const statusText = document.getElementById('statusText');
const unreadBadge = document.getElementById('unreadBadge');
const unreadCount = document.getElementById('unreadCount');
const emailList = document.getElementById('emailList');
const emptyState = document.getElementById('emptyState');
const emailListContainer = document.getElementById('emailListContainer');
const emailDetailContainer = document.getElementById('emailDetailContainer');
const backBtn = document.getElementById('backBtn');
const replyBtn = document.getElementById('replyBtn');
const emailDetailSubject = document.getElementById('emailDetailSubject');
const emailDetailMeta = document.getElementById('emailDetailMeta');
const emailDetailBody = document.getElementById('emailDetailBody');

// Initialize popup
document.addEventListener('DOMContentLoaded', async () => {
  await loadAccounts();
  setupEventListeners();

  // Load emails for current account
  if (currentAccount) {
    await loadEmails();
  } else {
    showEmptyState();
  }
});

// Setup event listeners
function setupEventListeners() {
  refreshBtn.addEventListener('click', handleRefresh);
  switchAccountBtn.addEventListener('click', handleSwitchAccount);
  settingsBtn.addEventListener('click', handleSettings);
  accountSelect.addEventListener('change', handleAccountChange);
  addAccountBtn.addEventListener('click', handleAddAccount);
  backBtn.addEventListener('click', hideEmailDetail);
  replyBtn.addEventListener('click', handleReplyInGmail);
}

// Load accounts from storage
async function loadAccounts() {
  try {
    const result = await browser.storage.local.get('accounts');
    accounts = result.accounts || [];

    if (accounts.length === 0) {
      showNoAccounts();
      return;
    }

    // Get current account from storage
    const currentResult = await browser.storage.local.get('currentAccount');
    currentAccount = currentResult.currentAccount || accounts[0];

    // Populate account selector
    populateAccountSelector();

    // Update UI for current account
    updateStatusBar(`Loaded: ${currentAccount.email}`);
  } catch (error) {
    console.error('Error loading accounts:', error);
    showError('Failed to load accounts');
  }
}

// Populate account selector dropdown
function populateAccountSelector() {
  accountSelect.innerHTML = '';

  accounts.forEach(account => {
    const option = document.createElement('option');
    option.value = account.email;
    option.textContent = account.email;
    if (currentAccount && account.email === currentAccount.email) {
      option.selected = true;
    }
    accountSelect.appendChild(option);
  });
}

// Handle account change
async function handleAccountChange(event) {
  const selectedEmail = event.target.value;
  currentAccount = accounts.find(acc => acc.email === selectedEmail);

  // Save current account
  await browser.storage.local.set({ currentAccount });

  // Reload emails
  await loadEmails();
}

// Handle refresh
async function handleRefresh() {
  if (!currentAccount) {
    showError('No account selected');
    return;
  }

  refreshBtn.classList.add('loading');
  try {
    await loadEmails(true);
  } finally {
    refreshBtn.classList.remove('loading');
  }
}

// Handle switch account (focus on selector)
function handleSwitchAccount() {
  accountSelect.focus();
  accountSelect.click();
}

// Handle settings
function handleSettings() {
  // Open settings page or modal
  browser.runtime.openOptionsPage();
}

// Handle add account
async function handleAddAccount() {
  try {
    // Send message to background to initiate OAuth flow
    const response = await browser.runtime.sendMessage({ action: 'addAccount' });

    if (response.success) {
      await loadAccounts();
      await loadEmails();
    } else {
      showError(response.error || 'Failed to add account');
    }
  } catch (error) {
    console.error('Error adding account:', error);
    showError('Failed to add account');
  }
}

// Load emails
async function loadEmails(forceRefresh = false) {
  if (!currentAccount) {
    showEmptyState();
    return;
  }

  showLoading();

  try {
    // Send message to background to fetch emails
    const response = await browser.runtime.sendMessage({
      action: 'fetchEmails',
      accountEmail: currentAccount.email,
      forceRefresh: forceRefresh
    });

    if (response.success) {
      emails = response.emails;
      displayEmails(emails);
      updateUnreadBadge(response.unreadCount);

      const source = response.fromCache ? 'from cache' : 'from server';
      updateStatusBar(`${emails.length} emails loaded (${source})`);
    } else {
      showError(response.error || 'Failed to load emails');
    }
  } catch (error) {
    console.error('Error loading emails:', error);
    showError('Failed to load emails');
  }
}

// Display emails in the list
function displayEmails(emails) {
  // Clear loading state
  const existingLoading = emailList.querySelector('.loading-state');
  if (existingLoading) existingLoading.remove();

  // Clear error state
  const existingError = emailList.querySelector('.error-state');
  if (existingError) existingError.remove();

  // Clear existing emails
  const existingEmails = emailList.querySelectorAll('.email-item');
  existingEmails.forEach(el => el.remove());

  if (emails.length === 0) {
    showEmptyState();
    return;
  }

  // Hide empty state
  emptyState.classList.add('hidden');

  // Add email items
  emails.forEach(email => {
    const emailItem = createEmailItem(email);
    emailList.appendChild(emailItem);
  });
}

// Create email item element
function createEmailItem(email) {
  const div = document.createElement('div');
  div.className = `email-item${email.unread ? ' unread' : ''}`;
  div.dataset.emailId = email.id;

  // Get avatar initials
  const initials = getInitials(email.sender);

  // Format date
  const date = formatDate(email.date);

  // Create avatar
  const avatar = document.createElement('div');
  avatar.className = 'email-avatar';
  avatar.textContent = initials;
  div.appendChild(avatar);

  // Create content wrapper
  const content = document.createElement('div');
  content.className = 'email-content';

  // Create header
  const header = document.createElement('div');
  header.className = 'email-header';

  const sender = document.createElement('div');
  sender.className = 'email-sender';
  sender.textContent = email.sender;
  header.appendChild(sender);

  const dateEl = document.createElement('div');
  dateEl.className = 'email-date';
  dateEl.textContent = date;
  header.appendChild(dateEl);

  content.appendChild(header);

  // Create subject
  const subject = document.createElement('div');
  subject.className = 'email-subject';
  subject.textContent = email.subject;
  content.appendChild(subject);

  // Create snippet
  const snippet = document.createElement('div');
  snippet.className = 'email-snippet';
  snippet.textContent = email.snippet;
  content.appendChild(snippet);

  div.appendChild(content);

  // Add click handler to open email
  div.addEventListener('click', () => openEmail(email));

  return div;
}

// Get initials from email/sender name
function getInitials(sender) {
  const parts = sender.trim().split(' ');
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return sender.substring(0, 2).toUpperCase();
}

// Format date
function formatDate(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now - date;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    // Today - show time
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  } else if (diffDays === 1) {
    return 'Yesterday';
  } else if (diffDays < 7) {
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  } else {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}

// Open email detail view
async function openEmail(email) {
  try {
    // Show loading state
    updateStatusBar('Loading email content...');

    // Fetch full email content
    const emailDetail = await fetchEmailDetail(email.id);

    if (emailDetail) {
      // Display email detail
      showEmailDetail(emailDetail);

      // Mark as read
      if (email.unread) {
        await markAsRead(email.id);
      }
    } else {
      updateStatusBar('Failed to load email content');
    }
  } catch (error) {
    console.error('Error opening email:', error);
    updateStatusBar('Error loading email');
  }
}

// Fetch full email detail from Gmail API
async function fetchEmailDetail(emailId) {
  try {
    const response = await browser.runtime.sendMessage({
      action: 'getEmailDetail',
      accountEmail: currentAccount.email,
      emailId: emailId
    });

    if (response.success) {
      return response.email;
    } else {
      console.error('Failed to fetch email detail:', response.error);
      return null;
    }
  } catch (error) {
    console.error('Error fetching email detail:', error);
    return null;
  }
}

// Show email detail view
function showEmailDetail(email) {
  // Hide list, show detail
  emailListContainer.style.display = 'none';
  emailDetailContainer.style.display = 'block';

  // Get subject from headers
  const subject = email.payload.headers.find(h => h.name === 'Subject')?.value || '(No subject)';

  // Populate email detail
  emailDetailSubject.textContent = subject;
  emailDetailSubject.setAttribute('data-email-id', email.id); // Store for reply function

  // Format meta information
  const from = email.payload.headers.find(h => h.name === 'From')?.value || 'Unknown';
  const to = email.payload.headers.find(h => h.name === 'To')?.value || '';
  const date = new Date(parseInt(email.internalDate));
  const dateStr = date.toLocaleString();

  emailDetailMeta.innerHTML = `
    <div class="email-from"><strong>From:</strong> ${escapeHtml(from)}</div>
    <div class="email-to"><strong>To:</strong> ${escapeHtml(to)}</div>
    <div class="email-date"><strong>Date:</strong> ${dateStr}</div>
  `;

  // Decode and display email body
  const body = decodeEmailBody(email.payload);
  emailDetailBody.innerHTML = body;

  updateStatusBar('');
}

// Hide email detail view
function hideEmailDetail() {
  emailDetailContainer.style.display = 'none';
  emailListContainer.style.display = 'block';
  updateStatusBar('');
}

// Reply in Gmail
function handleReplyInGmail() {
  const currentEmailId = emailDetailSubject.getAttribute('data-email-id');
  if (currentEmailId) {
    const gmailUrl = `https://mail.google.com/mail/u/${currentAccount.email}/#inbox/${currentEmailId}`;
    browser.tabs.create({ url: gmailUrl });
  }
}

// Decode email body from Gmail API response
function decodeEmailBody(payload) {
  try {
    let body = '';

    // Try to get the body from different parts
    if (payload.body && payload.body.data) {
      body = payload.body.data;
    } else if (payload.parts) {
      // Find the text/html or text/plain part
      const htmlPart = payload.parts.find(p => p.mimeType === 'text/html');
      const textPart = payload.parts.find(p => p.mimeType === 'text/plain');

      if (htmlPart && htmlPart.body && htmlPart.body.data) {
        body = htmlPart.body.data;
      } else if (textPart && textPart.body && textPart.body.data) {
        body = textPart.body.data;
      } else {
        // Recursively search in nested parts
        for (const part of payload.parts) {
          if (part.parts) {
            const nested = decodeEmailBody(part);
            if (nested) return nested;
          }
        }
      }
    }

    // Decode base64url encoding
    if (body) {
      // Replace URL-safe characters
      body = body.replace(/-/g, '+').replace(/_/g, '/');

      // Decode base64
      const decoded = atob(body);

      // Convert to UTF-8
      const bytes = new Uint8Array(decoded.length);
      for (let i = 0; i < decoded.length; i++) {
        bytes[i] = decoded.charCodeAt(i);
      }

      const text = new TextDecoder('utf-8').decode(bytes);
      return text;
    }

    return '<p>No content available</p>';
  } catch (error) {
    console.error('Error decoding email body:', error);
    return '<p>Error loading email content</p>';
  }
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Mark email as read
async function markAsRead(emailId) {
  try {
    await browser.runtime.sendMessage({
      action: 'markAsRead',
      accountEmail: currentAccount.email,
      emailId: emailId
    });
  } catch (error) {
    console.error('Error marking as read:', error);
  }
}

// Update unread badge
function updateUnreadBadge(count) {
  if (count > 0) {
    unreadCount.textContent = count;
    unreadBadge.style.display = 'flex';
  } else {
    unreadBadge.style.display = 'none';
  }
}

// Update status bar
function updateStatusBar(message) {
  statusText.textContent = message;
}

// Show loading state
function showLoading() {
  // Hide empty state and any errors
  emptyState.classList.add('hidden');

  const existingLoading = emailList.querySelector('.loading-state');
  if (existingLoading) existingLoading.remove();

  const existingError = emailList.querySelector('.error-state');
  if (existingError) existingError.remove();

  // Clear existing emails to show only loading
  const existingEmails = emailList.querySelectorAll('.email-item');
  existingEmails.forEach(el => el.remove());

  // Create loading state
  const loadingDiv = document.createElement('div');
  loadingDiv.className = 'loading-state';

  const spinner = document.createElement('div');
  spinner.className = 'spinner';
  loadingDiv.appendChild(spinner);

  const text = document.createElement('p');
  text.textContent = 'Loading emails...';
  loadingDiv.appendChild(text);

  emailList.appendChild(loadingDiv);
}

// Show empty state
function showEmptyState() {
  const existingLoading = emailList.querySelector('.loading-state');
  if (existingLoading) existingLoading.remove();

  const existingError = emailList.querySelector('.error-state');
  if (existingError) existingError.remove();

  const existingEmails = emailList.querySelectorAll('.email-item');
  existingEmails.forEach(el => el.remove());

  emptyState.classList.remove('hidden');
}

// Show no accounts state
function showNoAccounts() {
  emptyState.classList.remove('hidden');
  emptyState.querySelector('p').textContent = 'No accounts added yet';
  emptyState.querySelector('.empty-state-hint').textContent = 'Click + to add your Gmail account';
}

// Show error state
function showError(message) {
  emptyState.classList.add('hidden');

  const existingLoading = emailList.querySelector('.loading-state');
  if (existingLoading) existingLoading.remove();

  const existingError = emailList.querySelector('.error-state');
  if (existingError) existingError.remove();

  const errorDiv = document.createElement('div');
  errorDiv.className = 'error-state';

  // Create error icon
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '48');
  svg.setAttribute('height', '48');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');

  const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circle.setAttribute('cx', '12');
  circle.setAttribute('cy', '12');
  circle.setAttribute('r', '10');
  circle.setAttribute('stroke', 'currentColor');
  circle.setAttribute('stroke-width', '2');
  svg.appendChild(circle);

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M12 8V12M12 16H12.01');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2');
  path.setAttribute('stroke-linecap', 'round');
  svg.appendChild(path);

  errorDiv.appendChild(svg);

  // Error message
  const errorText = document.createElement('p');
  errorText.textContent = message;
  errorDiv.appendChild(errorText);

  // Retry button
  const retryBtn = document.createElement('button');
  retryBtn.className = 'btn btn-primary';
  retryBtn.textContent = 'Try Again';
  retryBtn.onclick = handleRefresh;
  errorDiv.appendChild(retryBtn);

  emailList.appendChild(errorDiv);
}

// Escape HTML to prevent XSS (kept for reference but no longer used)
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
