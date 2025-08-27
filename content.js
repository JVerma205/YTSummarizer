// Content Script - Runs on YouTube pages to extract video information and provide optional side panel

class YouTubeContentScript {
  constructor() {
    this.currentVideoId = null;
    this.videoData = null;
    this.sidePanel = null;
    this.observer = null;
    
    this.init();
  }

  init() {
    // Wait for page to load
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setup());
    } else {
      this.setup();
    }
  }

  setup() {
    this.setupMessageListener();
    this.detectVideoChange();
    this.setupUrlObserver();
    this.loadSettings();
  }

  setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep message channel open
    });
  }

  async handleMessage(message, sender, sendResponse) {
    try {
      switch (message.action) {
        case 'getVideoInfo':
          const videoInfo = await this.getVideoInfo();
          sendResponse({ success: true, data: videoInfo });
          break;

        case 'extractVideoMetadata':
          const metadata = this.extractVideoMetadata();
          sendResponse({ success: true, data: metadata });
          break;

        case 'showSidePanel':
          this.showSidePanel(message.summary);
          sendResponse({ success: true });
          break;

        case 'hideSidePanel':
          this.hideSidePanel();
          sendResponse({ success: true });
          break;

        case 'updateSidePanel':
          this.updateSidePanel(message.summary);
          sendResponse({ success: true });
          break;

        default:
          sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      console.error('Content script error:', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  async getVideoInfo() {
    const videoId = this.extractVideoId();
    if (!videoId) {
      throw new Error('No video ID found');
    }

    const metadata = this.extractVideoMetadata();
    
    return {
      videoId,
      ...metadata
    };
  }

  extractVideoId() {
    const url = window.location.href;
    
    // Regular YouTube video
    const regularMatch = url.match(/[?&]v=([^&]+)/);
    if (regularMatch) return regularMatch[1];
    
    // YouTube Shorts
    const shortsMatch = url.match(/\/shorts\/([^?&]+)/);
    if (shortsMatch) return shortsMatch[1];
    
    return null;
  }

  extractVideoMetadata() {
    const metadata = {
      title: 'Unknown Title',
      channel: 'Unknown Channel',
      thumbnail: null,
      duration: null,
      viewCount: null,
      uploadDate: null
    };

    try {
      // Extract title
      const titleElement = document.querySelector('h1.ytd-video-primary-info-renderer yt-formatted-string') ||
                           document.querySelector('h1.title') ||
                           document.querySelector('[data-title]') ||
                           document.querySelector('meta[property="og:title"]');
      
      if (titleElement) {
        metadata.title = titleElement.textContent?.trim() || 
                        titleElement.getAttribute('content') || 
                        titleElement.getAttribute('data-title') || 
                        metadata.title;
      }

      // Extract channel name
      const channelElement = document.querySelector('#channel-name a') ||
                            document.querySelector('.ytd-channel-name a') ||
                            document.querySelector('[data-channel-name]') ||
                            document.querySelector('meta[property="og:video:channel"]');
      
      if (channelElement) {
        metadata.channel = channelElement.textContent?.trim() || 
                          channelElement.getAttribute('content') || 
                          channelElement.getAttribute('data-channel-name') || 
                          metadata.channel;
      }

      // Extract thumbnail
      const videoId = this.extractVideoId();
      if (videoId) {
        metadata.thumbnail = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
      }

      // Extract duration
      const durationElement = document.querySelector('.ytp-time-duration') ||
                             document.querySelector('[data-duration]') ||
                             document.querySelector('meta[property="video:duration"]');
      
      if (durationElement) {
        const durationText = durationElement.textContent?.trim() || 
                            durationElement.getAttribute('content') || 
                            durationElement.getAttribute('data-duration');
        
        if (durationText) {
          metadata.duration = this.parseDuration(durationText);
        }
      }

      // Extract view count
      const viewElement = document.querySelector('#info-strings yt-formatted-string') ||
                         document.querySelector('.view-count') ||
                         document.querySelector('[data-view-count]');
      
      if (viewElement) {
        const viewText = viewElement.textContent?.trim() || 
                        viewElement.getAttribute('data-view-count');
        
        if (viewText && viewText.includes('view')) {
          metadata.viewCount = viewText;
        }
      }

      // Extract upload date
      const dateElement = document.querySelector('#info-strings yt-formatted-string:last-child') ||
                         document.querySelector('[data-upload-date]') ||
                         document.querySelector('meta[property="video:release_date"]');
      
      if (dateElement) {
        metadata.uploadDate = dateElement.textContent?.trim() || 
                             dateElement.getAttribute('content') || 
                             dateElement.getAttribute('data-upload-date');
      }

    } catch (error) {
      console.error('Error extracting metadata:', error);
    }

    return metadata;
  }

  parseDuration(durationStr) {
    if (!durationStr) return null;
    
    // Handle ISO 8601 duration format (PT1H2M3S)
    if (durationStr.startsWith('PT')) {
      const match = durationStr.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
      if (match) {
        const hours = parseInt(match[1] || '0');
        const minutes = parseInt(match[2] || '0');
        const seconds = parseInt(match[3] || '0');
        return hours * 3600 + minutes * 60 + seconds;
      }
    }
    
    // Handle MM:SS or HH:MM:SS format
    const parts = durationStr.split(':').map(p => parseInt(p));
    if (parts.length === 2) {
      return parts[0] * 60 + parts[1]; // MM:SS
    } else if (parts.length === 3) {
      return parts[0] * 3600 + parts[1] * 60 + parts[2]; // HH:MM:SS
    }
    
    return null;
  }

  detectVideoChange() {
    const currentVideoId = this.extractVideoId();
    
    if (currentVideoId && currentVideoId !== this.currentVideoId) {
      this.currentVideoId = currentVideoId;
      this.videoData = null;
      this.onVideoChange();
    }
  }

  setupUrlObserver() {
    // Watch for URL changes (YouTube is a SPA)
    let lastUrl = location.href;
    
    const observer = new MutationObserver(() => {
      const currentUrl = location.href;
      if (currentUrl !== lastUrl) {
        lastUrl = currentUrl;
        setTimeout(() => this.detectVideoChange(), 1000); // Delay to let page load
      }
    });
    
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
    
    // Also listen for popstate events
    window.addEventListener('popstate', () => {
      setTimeout(() => this.detectVideoChange(), 1000);
    });
  }

  async onVideoChange() {
    console.log('Video changed:', this.currentVideoId);
    
    // Check if auto-summarize is enabled
    const settings = await this.getSettings();
    if (settings.autoSummarize) {
      this.autoSummarize();
    }
    
    // Update side panel if it's open
    if (this.sidePanel && !this.sidePanel.classList.contains('hidden')) {
      this.updateSidePanelForNewVideo();
    }
  }

  async autoSummarize() {
    try {
      // Send message to background script to start summarization
      const response = await this.sendMessage({
        action: 'autoSummarize',
        videoId: this.currentVideoId
      });
      
      if (response.success && response.data) {
        this.showSidePanel(response.data);
      }
    } catch (error) {
      console.error('Auto-summarize error:', error);
    }
  }

  showSidePanel(summary) {
    if (!this.sidePanel) {
      this.createSidePanel();
    }
    
    this.updateSidePanel(summary);
    this.sidePanel.classList.remove('hidden');
    
    // Save state
    this.saveSidePanelState(true);
  }

  hideSidePanel() {
    if (this.sidePanel) {
      this.sidePanel.classList.add('hidden');
      this.saveSidePanelState(false);
    }
  }

  createSidePanel() {
    this.sidePanel = document.createElement('div');
    this.sidePanel.id = 'youtube-ai-summarizer-panel';
    this.sidePanel.className = 'yt-ai-summarizer-panel';
    
    this.sidePanel.innerHTML = `
      <div class="panel-header">
        <h3>AI Summary</h3>
        <div class="panel-controls">
          <button class="panel-btn" id="panel-pin-btn" title="Pin panel">📌</button>
          <button class="panel-btn" id="panel-close-btn" title="Close panel">✕</button>
        </div>
      </div>
      <div class="panel-content">
        <div class="panel-loading">
          <div class="loading-spinner"></div>
          <p>Generating summary...</p>
        </div>
        <div class="panel-summary hidden">
          <div class="summary-brief"></div>
          <div class="summary-keypoints">
            <h4>Key Points:</h4>
            <ul></ul>
          </div>
          <div class="summary-timestamps">
            <h4>Timestamps:</h4>
            <div class="timestamps-list"></div>
          </div>
        </div>
        <div class="panel-error hidden">
          <p class="error-message"></p>
          <button class="retry-btn">Try Again</button>
        </div>
      </div>
      <div class="panel-resize-handle"></div>
    `;
    
    // Add event listeners
    this.setupSidePanelEvents();
    
    // Inject into page
    document.body.appendChild(this.sidePanel);
    
    // Make it resizable
    this.makePanelResizable();
  }

  setupSidePanelEvents() {
    const closeBtn = this.sidePanel.querySelector('#panel-close-btn');
    const pinBtn = this.sidePanel.querySelector('#panel-pin-btn');
    const retryBtn = this.sidePanel.querySelector('.retry-btn');
    
    closeBtn.addEventListener('click', () => this.hideSidePanel());
    pinBtn.addEventListener('click', () => this.togglePinPanel());
    retryBtn.addEventListener('click', () => this.retrySummarization());
    
    // Timestamp click handlers
    this.sidePanel.addEventListener('click', (e) => {
      if (e.target.classList.contains('timestamp-link')) {
        const time = parseFloat(e.target.dataset.time);
        this.seekToTime(time);
      }
    });
  }

  updateSidePanel(summary) {
    if (!this.sidePanel) return;
    
    const loading = this.sidePanel.querySelector('.panel-loading');
    const summaryDiv = this.sidePanel.querySelector('.panel-summary');
    const errorDiv = this.sidePanel.querySelector('.panel-error');
    
    // Hide loading and error
    loading.classList.add('hidden');
    errorDiv.classList.add('hidden');
    
    if (summary.error) {
      // Show error
      errorDiv.classList.remove('hidden');
      errorDiv.querySelector('.error-message').textContent = summary.error;
    } else {
      // Show summary
      summaryDiv.classList.remove('hidden');
      
      // Update brief summary
      const briefDiv = summaryDiv.querySelector('.summary-brief');
      briefDiv.textContent = summary.briefSummary || '';
      
      // Update key points
      const keypointsList = summaryDiv.querySelector('.summary-keypoints ul');
      keypointsList.innerHTML = '';
      
      if (summary.keyPoints) {
        summary.keyPoints.forEach(point => {
          const li = document.createElement('li');
          li.textContent = point;
          keypointsList.appendChild(li);
        });
      }
      
      // Update timestamps
      const timestampsList = summaryDiv.querySelector('.timestamps-list');
      timestampsList.innerHTML = '';
      
      if (summary.timestamps && summary.timestamps.length > 0) {
        summary.timestamps.forEach(timestamp => {
          const item = document.createElement('div');
          item.className = 'timestamp-item';
          item.innerHTML = `
            <button class="timestamp-link" data-time="${timestamp.time}">
              ${this.formatTime(timestamp.time)}
            </button>
            <span class="timestamp-text">${timestamp.text}</span>
          `;
          timestampsList.appendChild(item);
        });
      } else {
        timestampsList.innerHTML = '<p class="no-timestamps">No timestamps available</p>';
      }
    }
  }

  updateSidePanelForNewVideo() {
    const loading = this.sidePanel.querySelector('.panel-loading');
    const summaryDiv = this.sidePanel.querySelector('.panel-summary');
    const errorDiv = this.sidePanel.querySelector('.panel-error');
    
    // Show loading state
    loading.classList.remove('hidden');
    summaryDiv.classList.add('hidden');
    errorDiv.classList.add('hidden');
  }

  makePanelResizable() {
    const handle = this.sidePanel.querySelector('.panel-resize-handle');
    let isResizing = false;
    
    handle.addEventListener('mousedown', (e) => {
      isResizing = true;
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      e.preventDefault();
    });
    
    const handleMouseMove = (e) => {
      if (!isResizing) return;
      
      const rect = this.sidePanel.getBoundingClientRect();
      const newWidth = window.innerWidth - e.clientX;
      
      if (newWidth >= 300 && newWidth <= 600) {
        this.sidePanel.style.width = newWidth + 'px';
      }
    };
    
    const handleMouseUp = () => {
      isResizing = false;
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }

  togglePinPanel() {
    this.sidePanel.classList.toggle('pinned');
    const pinBtn = this.sidePanel.querySelector('#panel-pin-btn');
    pinBtn.textContent = this.sidePanel.classList.contains('pinned') ? '📍' : '📌';
  }

  seekToTime(seconds) {
    const video = document.querySelector('video');
    if (video) {
      video.currentTime = seconds;
    }
  }

  formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  }

  async retrySummarization() {
    if (!this.currentVideoId) return;
    
    this.updateSidePanelForNewVideo();
    
    try {
      const response = await this.sendMessage({
        action: 'summarizeVideo',
        videoId: this.currentVideoId,
        forceRefresh: true
      });
      
      if (response.success) {
        this.updateSidePanel(response.data);
      } else {
        this.updateSidePanel({ error: response.error });
      }
    } catch (error) {
      this.updateSidePanel({ error: error.message });
    }
  }

  async getSettings() {
    try {
      const response = await this.sendMessage({ action: 'getSettings' });
      return response.success ? response.data : {};
    } catch (error) {
      console.error('Error getting settings:', error);
      return {};
    }
  }

  async loadSettings() {
    const settings = await this.getSettings();
    
    // Apply settings
    if (settings.sidePanelOpen) {
      // Restore side panel state if it was open
      setTimeout(() => {
        // Check if there's a cached summary for current video
        if (this.currentVideoId) {
          this.sendMessage({
            action: 'getCachedSummary',
            videoId: this.currentVideoId
          }).then(response => {
            if (response.success && response.data) {
              this.showSidePanel(response.data);
            }
          });
        }
      }, 2000);
    }
  }

  saveSidePanelState(isOpen) {
    this.sendMessage({
      action: 'saveSettings',
      settings: { sidePanelOpen: isOpen }
    });
  }

  sendMessage(message) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(message, resolve);
    });
  }
}

// Initialize content script
const youtubeContentScript = new YouTubeContentScript();