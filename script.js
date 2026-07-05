/* ============================================
   FAQ Agent — Frontend (API Client)
   Communicates with Flask + Gemini backend
   ============================================ */

(function () {
  'use strict';

  // ─── Config ──────────────────────────────────────────
  const API_BASE = '';  // Same origin

  // ─── State ───────────────────────────────────────────
  let conversationHistory = [];
  let currentFAQs = [];

  // ─── DOM References ──────────────────────────────────
  const $ = (sel) => document.querySelector(sel);

  const dom = {
    statusBadge: $('#statusBadge'),
    statusText: $('#statusText'),
    geminiStatus: $('#geminiStatus'),
    toggleSidebar: $('#toggleSidebar'),
    sidebar: $('#sidebar'),
    sidebarOverlay: $('#sidebarOverlay'),
    uploadZone: $('#uploadZone'),
    fileInput: $('#fileInput'),
    uploadProgress: $('#uploadProgress'),
    uploadProgressFill: $('#uploadProgressFill'),
    uploadProgressText: $('#uploadProgressText'),
    loadSampleBtn: $('#loadSampleBtn'),
    exportBtn: $('#exportBtn'),
    clearBtn: $('#clearBtn'),
    faqStats: $('#faqStats'),
    faqCount: $('#faqCount'),
    faqSource: $('#faqSource'),
    faqSearchWrap: $('#faqSearchWrap'),
    faqSearchInput: $('#faqSearchInput'),
    faqList: $('#faqList'),
    faqListEmpty: $('#faqListEmpty'),
    chatMessages: $('#chatMessages'),
    chatWelcome: $('#chatWelcome'),
    typingIndicator: $('#typingIndicator'),
    chatInput: $('#chatInput'),
    sendBtn: $('#sendBtn'),
    suggestions: $('#suggestions'),
  };

  // ─── Initialization ─────────────────────────────────
  async function init() {
    bindEvents();
    await checkStatus();
    await loadExistingFAQs();
  }

  // ─── API Helpers ─────────────────────────────────────
  async function apiGet(path) {
    const res = await fetch(`${API_BASE}${path}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    return res.json();
  }

  async function apiPost(path, body) {
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    return res.json();
  }

  async function apiUpload(path, file) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Upload failed' }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    return res.json();
  }

  // ─── Status Check ───────────────────────────────────
  async function checkStatus() {
    try {
      const status = await apiGet('/api/status');

      if (status.openrouter_configured) {
        dom.geminiStatus.textContent = `OpenRouter Active · ${status.model}`;
        dom.geminiStatus.classList.add('connected');
        dom.geminiStatus.classList.remove('disconnected');
      } else {
        dom.geminiStatus.textContent = 'OpenRouter Not Configured';
        dom.geminiStatus.classList.add('disconnected');
        dom.geminiStatus.classList.remove('connected');
      }

      if (status.faq_count > 0) {
        updateFAQState(status.faq_count, status.faq_source);
      }
    } catch (e) {
      dom.geminiStatus.textContent = 'Backend Offline';
      dom.geminiStatus.classList.add('disconnected');
      dom.geminiStatus.classList.remove('connected');
    }
  }

  // ─── Load Existing FAQs ─────────────────────────────
  async function loadExistingFAQs() {
    try {
      const data = await apiGet('/api/faqs');
      if (data.entries && data.entries.length > 0) {
        currentFAQs = data.entries;
        updateFAQState(data.count, data.source);
        renderFAQList();
        updateSuggestions();
      }
    } catch (e) {
      // Server may not be up yet — ignore
    }
  }

  // ─── Event Bindings ──────────────────────────────────
  function bindEvents() {
    // Sidebar toggle (mobile)
    dom.toggleSidebar.addEventListener('click', toggleSidebar);
    dom.sidebarOverlay.addEventListener('click', closeSidebar);

    // Upload zone
    dom.uploadZone.addEventListener('click', () => dom.fileInput.click());
    dom.uploadZone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dom.fileInput.click();
      }
    });
    dom.uploadZone.addEventListener('dragover', handleDragOver);
    dom.uploadZone.addEventListener('dragleave', handleDragLeave);
    dom.uploadZone.addEventListener('drop', handleDrop);
    dom.fileInput.addEventListener('change', handleFileSelect);

    // Buttons
    dom.loadSampleBtn.addEventListener('click', loadSampleFAQ);
    dom.clearBtn.addEventListener('click', clearFAQ);
    dom.exportBtn.addEventListener('click', exportFAQ);

    // Search FAQ list
    dom.faqSearchInput.addEventListener('input', debounce(filterFAQList, 200));

    // Chat input
    dom.chatInput.addEventListener('keydown', handleInputKeydown);
    dom.chatInput.addEventListener('input', autoResizeInput);
    dom.sendBtn.addEventListener('click', handleSend);
  }

  // ─── Sidebar Toggle ─────────────────────────────────
  function toggleSidebar() {
    dom.sidebar.classList.toggle('open');
    dom.sidebarOverlay.classList.toggle('visible');
  }

  function closeSidebar() {
    dom.sidebar.classList.remove('open');
    dom.sidebarOverlay.classList.remove('visible');
  }

  // ─── Drag & Drop ────────────────────────────────────
  function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    dom.uploadZone.classList.add('drag-over');
  }

  function handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    dom.uploadZone.classList.remove('drag-over');
  }

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    dom.uploadZone.classList.remove('drag-over');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      uploadFile(files[0]);
    }
  }

  function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) {
      uploadFile(file);
      e.target.value = '';
    }
  }

  // ─── File Upload ─────────────────────────────────────
  async function uploadFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    const allowedExts = ['json', 'csv', 'txt', 'text'];

    if (!allowedExts.includes(ext)) {
      showToast('Unsupported file type. Please use JSON, CSV, or TXT.', 'error');
      return;
    }

    showUploadProgress('Uploading to server...');
    updateProgressBar(30);

    try {
      updateProgressBar(50);
      updateProgressText('Parsing FAQ data...');

      const result = await apiUpload('/api/upload', file);

      updateProgressBar(90);
      updateProgressText('Finalizing...');

      currentFAQs = result.entries;
      updateFAQState(result.count, result.source);
      renderFAQList();
      updateSuggestions();

      updateProgressBar(100);
      updateProgressText(`Loaded ${result.count} FAQ entries`);

      setTimeout(() => hideUploadProgress(), 1200);
      showToast(`Successfully loaded ${result.count} FAQ entries from ${file.name}`, 'success');
      closeSidebar();

    } catch (err) {
      hideUploadProgress();
      showToast(err.message || 'Failed to upload file.', 'error');
    }
  }

  // ─── Load Sample FAQ ────────────────────────────────
  async function loadSampleFAQ() {
    dom.loadSampleBtn.disabled = true;
    dom.loadSampleBtn.textContent = '⏳ Loading...';

    try {
      const result = await apiPost('/api/sample', {});

      currentFAQs = result.entries;
      updateFAQState(result.count, result.source);
      renderFAQList();
      updateSuggestions();

      showToast(`Loaded ${result.count} sample FAQ entries. Try asking a question!`, 'success');
    } catch (err) {
      showToast('Failed to load sample FAQ: ' + err.message, 'error');
    } finally {
      dom.loadSampleBtn.disabled = false;
      dom.loadSampleBtn.textContent = '✨ Load Sample FAQ';
    }
  }

  // ─── Clear FAQ ──────────────────────────────────────
  async function clearFAQ() {
    if (!confirm('Are you sure you want to clear all FAQ data?')) return;

    try {
      await apiPost('/api/clear', {});
      currentFAQs = [];
      updateFAQState(0, '');
      renderFAQList();
      updateSuggestions();
      showToast('FAQ data cleared.', 'warning');
    } catch (err) {
      showToast('Failed to clear: ' + err.message, 'error');
    }
  }

  // ─── Export FAQ ─────────────────────────────────────
  function exportFAQ() {
    if (currentFAQs.length === 0) return;

    const json = JSON.stringify(currentFAQs, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'faq-export.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast('FAQ data exported as JSON.', 'success');
  }

  // ─── Chat ───────────────────────────────────────────
  function handleInputKeydown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function autoResizeInput() {
    const el = dom.chatInput;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  }

  async function handleSend() {
    const query = dom.chatInput.value.trim();
    if (!query) return;

    // Hide welcome screen
    if (dom.chatWelcome) {
      dom.chatWelcome.style.display = 'none';
    }

    // Add user message
    addMessage(query, 'user');
    conversationHistory.push({ role: 'user', content: query });

    // Clear input
    dom.chatInput.value = '';
    dom.chatInput.style.height = 'auto';
    dom.sendBtn.disabled = true;

    // Show typing indicator
    showTyping();

    try {
      const result = await apiPost('/api/chat', {
        message: query,
        history: conversationHistory.slice(-10),
      });

      hideTyping();
      addMessage(result.response, 'bot');
      conversationHistory.push({ role: 'bot', content: result.response });

    } catch (err) {
      hideTyping();
      const errorMsg = `### ⚠️ Error\n\nFailed to get a response: ${err.message}\n\nPlease check that the server is running and try again.`;
      addMessage(errorMsg, 'bot');
    } finally {
      dom.sendBtn.disabled = false;
      dom.chatInput.focus();
    }
  }

  function addMessage(content, role) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message message--${role}`;

    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'message__avatar';
    avatarDiv.textContent = role === 'bot' ? '🤖' : '👤';

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message__content';

    if (role === 'bot') {
      contentDiv.innerHTML = markdownToHTML(content);
    } else {
      contentDiv.textContent = content;
    }

    messageDiv.appendChild(avatarDiv);
    messageDiv.appendChild(contentDiv);
    dom.chatMessages.appendChild(messageDiv);

    requestAnimationFrame(() => {
      dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;
    });
  }

  function showTyping() {
    dom.typingIndicator.classList.add('visible');
    dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;
  }

  function hideTyping() {
    dom.typingIndicator.classList.remove('visible');
  }

  // ─── Markdown Renderer ──────────────────────────────
  function markdownToHTML(text) {
    let html = escapeHTML(text);

    // Headers
    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h3>$1</h3>');

    // Bold
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

    // Italic
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

    // Inline code
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

    // Blockquotes
    html = html.replace(
      /^&gt;\s?(.+)$/gm,
      '<blockquote style="border-left:3px solid var(--accent-primary);padding-left:12px;color:var(--text-secondary);margin:8px 0;">$1</blockquote>'
    );

    // Horizontal rule
    html = html.replace(/^---+$/gm, '<hr>');

    // Unordered list items
    html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');

    // Ordered list items
    html = html.replace(/^\d+\.\s+(.+)$/gm, '<li>$1</li>');

    // Line breaks
    html = html.replace(/\n\n/g, '</p><p>');
    html = html.replace(/\n/g, '<br>');

    html = '<p>' + html + '</p>';

    // Clean up
    html = html.replace(/<p>\s*<\/p>/g, '');
    html = html.replace(/<p>\s*(<h3>)/g, '$1');
    html = html.replace(/(<\/h3>)\s*<\/p>/g, '$1');
    html = html.replace(/<p>\s*(<ul>)/g, '$1');
    html = html.replace(/(<\/ul>)\s*<\/p>/g, '$1');
    html = html.replace(/<p>\s*(<hr>)/g, '$1');
    html = html.replace(/(<hr>)\s*<\/p>/g, '$1');
    html = html.replace(/<p>\s*(<blockquote)/g, '$1');
    html = html.replace(/(<\/blockquote>)\s*<\/p>/g, '$1');

    return html;
  }

  function escapeHTML(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // ─── Suggestions ─────────────────────────────────────
  function updateSuggestions() {
    dom.suggestions.innerHTML = '';
    if (currentFAQs.length === 0) return;

    const shuffled = [...currentFAQs].sort(() => Math.random() - 0.5);
    const samples = shuffled.slice(0, 4);

    samples.forEach(entry => {
      const chip = document.createElement('button');
      chip.className = 'suggestion-chip';
      chip.textContent = entry.question.length > 45
        ? entry.question.substring(0, 42) + '...'
        : entry.question;
      chip.title = entry.question;
      chip.addEventListener('click', () => {
        dom.chatInput.value = entry.question;
        handleSend();
      });
      dom.suggestions.appendChild(chip);
    });
  }

  // ─── FAQ List ────────────────────────────────────────
  function renderFAQList(filter = '') {
    const existing = dom.faqList.querySelectorAll('.faq-item');
    existing.forEach(el => el.remove());

    if (currentFAQs.length === 0) {
      dom.faqListEmpty.style.display = 'block';
      return;
    }

    dom.faqListEmpty.style.display = 'none';

    const filterTokens = filter.toLowerCase().split(/\s+/).filter(t => t.length > 0);
    const filtered = filterTokens.length > 0
      ? currentFAQs.filter(entry => {
          const text = (entry.question + ' ' + entry.answer).toLowerCase();
          return filterTokens.every(t => text.includes(t));
        })
      : currentFAQs;

    filtered.forEach((entry, idx) => {
      const item = document.createElement('div');
      item.className = 'faq-item';
      item.style.animationDelay = `${idx * 30}ms`;

      const q = document.createElement('div');
      q.className = 'faq-item__question';
      q.textContent = entry.question;

      const a = document.createElement('div');
      a.className = 'faq-item__answer';
      a.textContent = entry.answer;

      item.appendChild(q);
      item.appendChild(a);

      item.addEventListener('click', () => {
        dom.chatInput.value = entry.question;
        handleSend();
        closeSidebar();
      });
      item.style.cursor = 'pointer';
      item.title = 'Click to ask this question';

      dom.faqList.appendChild(item);
    });
  }

  function filterFAQList() {
    const filter = dom.faqSearchInput.value;
    renderFAQList(filter);
  }

  // ─── UI State ────────────────────────────────────────
  function updateFAQState(count, source) {
    const hasData = count > 0;

    if (hasData) {
      dom.statusText.textContent = `${count} FAQs Loaded`;
      dom.statusBadge.style.background = 'var(--accent-success-bg)';
      dom.statusBadge.style.borderColor = 'rgba(52, 211, 153, 0.2)';
      dom.statusBadge.style.color = 'var(--accent-success)';
    } else {
      dom.statusText.textContent = 'No FAQ Loaded';
      dom.statusBadge.style.background = 'var(--accent-warning-bg)';
      dom.statusBadge.style.borderColor = 'rgba(251, 191, 36, 0.2)';
      dom.statusBadge.style.color = 'var(--accent-warning)';
    }

    dom.clearBtn.disabled = !hasData;
    dom.exportBtn.disabled = !hasData;

    if (hasData) {
      dom.faqStats.style.display = 'flex';
      dom.faqCount.textContent = count;
      dom.faqSource.textContent = source || '';
      dom.faqSearchWrap.style.display = 'block';
    } else {
      dom.faqStats.style.display = 'none';
      dom.faqSearchWrap.style.display = 'none';
    }
  }

  // ─── Upload Progress UI ─────────────────────────────
  function showUploadProgress(text) {
    dom.uploadProgress.classList.add('visible');
    dom.uploadProgressFill.style.width = '20%';
    dom.uploadProgressText.textContent = text || 'Processing...';
  }

  function updateProgressBar(percent) {
    dom.uploadProgressFill.style.width = percent + '%';
  }

  function updateProgressText(text) {
    dom.uploadProgressText.textContent = text;
  }

  function hideUploadProgress() {
    dom.uploadProgress.classList.remove('visible');
    dom.uploadProgressFill.style.width = '0%';
  }

  // ─── Toast Notifications ────────────────────────────
  function showToast(message, type = 'success') {
    document.querySelectorAll('.toast').forEach(t => t.remove());

    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;

    const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : '⚠️';
    toast.innerHTML = `<span>${icon}</span><span>${escapeHTML(message)}</span>`;

    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'toastSlideOut 0.3s ease-in forwards';
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }

  // ─── Utilities ──────────────────────────────────────
  function debounce(fn, delay) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  // ─── Boot ────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', init);
})();
