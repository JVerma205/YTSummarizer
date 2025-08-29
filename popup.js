// Popup Script - Handles the main UI interactions and communication with background script

class PopupController {
  constructor() {
    this.currentVideoId = null;
    this.currentSummary = null;
    this.isLoading = false;
    
    this.initializeElements();
    this.setupEventListeners();
    this.initializePopup();
  }

  initializeElements() {
    // Status elements
    this.statusBar = document.getElementById('statusBar');
    this.statusIndicator = document.getElementById('statusIndicator');
    this.statusText = document.getElementById('statusText');
    this.spinner = document.getElementById('spinner');

    // Video info elements
    this.videoInfo = document.getElementById('videoInfo');
    this.videoPlaceholder = document.getElementById('videoPlaceholder');
    this.videoDetails = document.getElementById('videoDetails');
    this.videoThumbnail = document.getElementById('videoThumbnail');
    this.videoTitle = document.getElementById('videoTitle');
    this.videoChannel = document.getElementById('videoChannel');
    this.videoDuration = document.getElementById('videoDuration');

    // Action elements
    this.actions = document.getElementById('actions');
    this.summarizeBtn = document.getElementById('summarizeBtn');
    this.actionButtons = document.getElementById('actionButtons');
    this.copyBtn = document.getElementById('copyBtn');
    this.refreshBtn = document.getElementById('refreshBtn');

    // Summary elements
    this.summarySection = document.getElementById('summarySection');
    this.tabButtons = document.querySelectorAll('.tab-btn');
    this.tabContents = document.querySelectorAll('.tab-content');
    this.summaryBrief = document.getElementById('summaryBrief');
    this.summaryDetailed = document.getElementById('summaryDetailed');
    this.keypointsList = document.getElementById('keypointsList');
    this.timestampsList = document.getElementById('timestampsList');

    // Error elements
    this.errorSection = document.getElementById('errorSection');
    this.errorTitle = document.getElementById('errorTitle');
    this.errorMessage = document.getElementById('errorMessage');
    this.retryBtn = document.getElementById('retryBtn');
    this.settingsLinkBtn = document.getElementById('settingsLinkBtn');

    // Other elements
    this.settingsBtn = document.getElementById('settingsBtn');
    this.loadingSkeleton = document.getElementById('loadingSkeleton');
  }

  setupEventListeners() {
    // Main action buttons
    this.summarizeBtn.addEventListener('click', () => this.handleSummarize());
    this.copyBtn.addEventListener('click', () => this.handleCopy());
    this.refreshBtn.addEventListener('click', () => this.handleRefresh());
    this.retryBtn.addEventListener('click', () => this.handleRetry());

    // Settings and navigation
    this.settingsBtn.addEventListener('click', () => this.openSettings());
    this.settingsLinkBtn.addEventListener('click', () => this.openSettings());

    // Tab switching
    this.tabButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tabName = e.target.dataset.tab;
        this.switchTab(tabName);
      });
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case 's':
            e.preventDefault();
            if (!this.isLoading) this.handleSummarize();
            break;
          case 'c':
            if (this.currentSummary) {
              e.preventDefault();
              this.handleCopy();
            }
            break;
          case 'r':
            e.preventDefault();
            this.handleRefresh();
            break;
        }
      }
    });
  }

  async initializePopup() {
    try {
      this.setStatus('Detecting video...', true);
      
      // Get current tab info
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!tab.url.includes('youtube.com')) {
        this.showVideoPlaceholder('Please navigate to a YouTube video');
        this.setStatus('Ready', false);
        return;
      }

      // Get video information
      const response = await this.sendMessage({ action: 'getVideoInfo', tabId: tab.id });
      
      if (response.success) {
        this.displayVideoInfo(response.data);
        this.currentVideoId = response.data.videoId;
        
        // Check for cached summary
        const cachedResponse = await this.sendMessage({ 
          action: 'getCachedSummary', 
          videoId: this.currentVideoId 
        });
        
        if (cachedResponse.success && cachedResponse.data) {
          this.displaySummary(cachedResponse.data);
          this.setStatus('Summary loaded from cache', false);
        } else {
          this.setStatus('Ready to summarize', false);
          this.summarizeBtn.disabled = false;
        }
      } else {
        throw new Error(response.error || 'Failed to detect video');
      }
    } catch (error) {
      console.error('Initialization error:', error);
      this.showError('Detection Failed', error.message);
    }
  }

  async handleSummarize() {
    if (this.isLoading || !this.currentVideoId) return;

    try {
      this.isLoading = true;
      this.summarizeBtn.disabled = true;
      this.hideError();
      this.hideSummary();
      this.showLoadingSkeleton();

      // Get user settings
      this.setStatus('Loading settings...', true);
      const settingsResponse = await this.sendMessage({ action: 'getSettings' });
      
      if (!settingsResponse.success) {
        throw new Error('Failed to load settings');
      }

      const settings = settingsResponse.data;
      
      if (!settings.apiKey) {
        throw new Error('OpenAI API key not configured. Please check your settings.');
      }

      // Fetch transcript
      this.setStatus('Fetching transcript...', true);
      const transcriptResponse = await this.sendMessage({
        action: 'getTranscript',
        videoId: this.currentVideoId,
        language: settings.preferredCaptionLanguage
      });

      if (!transcriptResponse.success) {
        throw new Error(transcriptResponse.error || 'Failed to fetch transcript');
      }

      // Check if transcript was generated vs fetched
      if (transcriptResponse.data && transcriptResponse.data.fromMetadata) {
        this.setStatus('Summary created from video info 📋', true);
      } else if (transcriptResponse.data && transcriptResponse.data.generated) {
        this.setStatus('Transcript generated with AI ✨', true);
      } else {
        this.setStatus('Transcript fetched from YouTube', true);
      }

      // Summarize video
      this.setStatus('Generating summary...', true);
      const summaryResponse = await this.sendMessage({
        action: 'summarizeVideo',
        videoId: this.currentVideoId,
        transcript: transcriptResponse.data,
        settings: settings
      });

      if (!summaryResponse.success) {
        throw new Error(summaryResponse.error || 'Failed to generate summary');
      }

      this.currentSummary = summaryResponse.data;
      this.displaySummary(this.currentSummary);
      this.setStatus('Summary complete', false);

    } catch (error) {
      console.error('Summarization error:', error);
      this.showError('Summarization Failed', error.message);
    } finally {
      this.isLoading = false;
      this.summarizeBtn.disabled = false;
      this.hideLoadingSkeleton();
    }
  }

  async handleCopy() {
    if (!this.currentSummary) return;

    try {
      const textToCopy = this.formatSummaryForCopy(this.currentSummary);
      await navigator.clipboard.writeText(textToCopy);
      
      // Show feedback
      const originalText = this.copyBtn.textContent;
      this.copyBtn.textContent = 'Copied!';
      this.copyBtn.style.background = '#28a745';
      
      setTimeout(() => {
        this.copyBtn.textContent = originalText;
        this.copyBtn.style.background = '';
      }, 2000);
      
    } catch (error) {
      console.error('Copy error:', error);
      // Fallback for older browsers
      this.fallbackCopy(this.formatSummaryForCopy(this.currentSummary));
    }
  }

  handleRefresh() {
    this.currentSummary = null;
    this.hideSummary();
    this.hideError();
    this.initializePopup();
  }

  handleRetry() {
    this.hideError();
    this.handleSummarize();
  }

  openSettings() {
    chrome.runtime.openOptionsPage();
  }

  switchTab(tabName) {
    // Update tab buttons
    this.tabButtons.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    // Update tab content
    this.tabContents.forEach(content => {
      content.classList.toggle('active', content.id === `${tabName}Tab`);
    });
  }

  displayVideoInfo(videoData) {
    this.videoPlaceholder.classList.add('hidden');
    this.videoDetails.classList.remove('hidden');

    this.videoThumbnail.src = videoData.thumbnail;
    this.videoThumbnail.alt = videoData.title;
    this.videoTitle.textContent = videoData.title;
    this.videoChannel.textContent = videoData.channel;
    
    if (videoData.duration) {
      this.videoDuration.textContent = this.formatDuration(videoData.duration);
    }
  }

  displaySummary(summaryData) {
    this.hideLoadingSkeleton();
    this.summarySection.classList.remove('hidden');
    this.actionButtons.classList.remove('hidden');

    // Display brief summary
    if (summaryData.briefSummary) {
      this.summaryBrief.textContent = summaryData.briefSummary;
    }

    // Add note if summary is from metadata
    if (summaryData.fromMetadata) {
      const note = document.createElement('div');
      note.className = 'metadata-note';
      note.innerHTML = '📋 <em>This summary was created from video title and description since captions are not available.</em>';
      note.style.cssText = 'margin: 10px 0; padding: 8px; background: #e3f2fd; border-left: 3px solid #2196f3; font-size: 12px; color: #1565c0;';
      this.summaryBrief.parentNode.insertBefore(note, this.summaryBrief.nextSibling);
    }

    // Display detailed summary
    if (summaryData.detailedSummary) {
      this.summaryDetailed.textContent = summaryData.detailedSummary;
    }

    // Display key points
    if (summaryData.keyPoints && summaryData.keyPoints.length > 0) {
      this.keypointsList.innerHTML = '';
      summaryData.keyPoints.forEach(point => {
        const li = document.createElement('li');
        li.textContent = point;
        this.keypointsList.appendChild(li);
      });
    }

    // Display timestamps
    if (summaryData.timestamps && summaryData.timestamps.length > 0) {
      this.timestampsList.innerHTML = '';
      summaryData.timestamps.forEach(timestamp => {
        const item = this.createTimestampItem(timestamp);
        this.timestampsList.appendChild(item);
      });
    } else {
      this.timestampsList.innerHTML = '<p class="no-timestamps">No timestamps available for this video</p>';
    }
  }

  createTimestampItem(timestamp) {
    const item = document.createElement('div');
    item.className = 'timestamp-item';
    item.addEventListener('click', () => {
      if (timestamp.url) {
        chrome.tabs.create({ url: timestamp.url });
      }
    });

    const timeElement = document.createElement('span');
    timeElement.className = 'timestamp-time';
    timeElement.textContent = this.formatTime(timestamp.time);

    const textElement = document.createElement('span');
    textElement.className = 'timestamp-text';
    textElement.textContent = timestamp.text;

    item.appendChild(timeElement);
    item.appendChild(textElement);

    return item;
  }

  showVideoPlaceholder(message) {
    this.videoDetails.classList.add('hidden');
    this.videoPlaceholder.classList.remove('hidden');
    
    if (message) {
      const p = this.videoPlaceholder.querySelector('p');
      p.textContent = message;
    }
  }

  showError(title, message) {
    this.hideLoadingSkeleton();
    this.hideSummary();
    this.errorSection.classList.remove('hidden');
    this.errorTitle.textContent = title;
    this.errorMessage.textContent = message;
  }

  hideError() {
    this.errorSection.classList.add('hidden');
  }

  hideSummary() {
    this.summarySection.classList.add('hidden');
    this.actionButtons.classList.add('hidden');
  }

  showLoadingSkeleton() {
    this.loadingSkeleton.classList.remove('hidden');
  }

  hideLoadingSkeleton() {
    this.loadingSkeleton.classList.add('hidden');
  }

  setStatus(text, loading = false) {
    this.statusText.textContent = text;
    this.spinner.classList.toggle('hidden', !loading);
  }

  formatSummaryForCopy(summary) {
    let text = `YouTube Video Summary\n${'='.repeat(25)}\n\n`;
    
    if (summary.briefSummary) {
      text += `Brief Summary:\n${summary.briefSummary}\n\n`;
    }
    
    if (summary.keyPoints && summary.keyPoints.length > 0) {
      text += `Key Points:\n`;
      summary.keyPoints.forEach((point, index) => {
        text += `${index + 1}. ${point}\n`;
      });
      text += '\n';
    }
    
    if (summary.detailedSummary) {
      text += `Detailed Summary:\n${summary.detailedSummary}\n\n`;
    }
    
    if (summary.timestamps && summary.timestamps.length > 0) {
      text += `Timestamps:\n`;
      summary.timestamps.forEach(timestamp => {
        text += `${this.formatTime(timestamp.time)} - ${timestamp.text}\n`;
      });
    }
    
    text += `\nGenerated by YouTube AI Summarizer`;
    return text;
  }

  fallbackCopy(text) {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.select();
    document.execCommand('copy');
    document.body.removeChild(textArea);
    
    // Show feedback
    const originalText = this.copyBtn.textContent;
    this.copyBtn.textContent = 'Copied!';
    setTimeout(() => {
      this.copyBtn.textContent = originalText;
    }, 2000);
  }

  formatDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    } else {
      return `${minutes}:${secs.toString().padStart(2, '0')}`;
    }
  }

  formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  }

  async sendMessage(message) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(message, resolve);
    });
  }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new PopupController();
});