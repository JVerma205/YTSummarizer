// Options Page Script - Handles settings management and validation

class OptionsController {
  constructor() {
    this.settings = {};
    this.isDirty = false;
    
    this.initializeElements();
    this.setupEventListeners();
    this.loadSettings();
    this.calculateStorageUsage();
  }

  initializeElements() {
    // Form elements
    this.apiKeyInput = document.getElementById('apiKey');
    this.toggleApiKeyBtn = document.getElementById('toggleApiKey');
    this.testApiKeyBtn = document.getElementById('testApiKey');
    this.apiKeyValidation = document.getElementById('apiKeyValidation');
    
    this.modelSelect = document.getElementById('model');
    this.maxTokensInput = document.getElementById('maxTokens');
    this.temperatureInput = document.getElementById('temperature');
    this.temperatureValue = document.getElementById('temperatureValue');
    
    this.autoSummarizeToggle = document.getElementById('autoSummarize');
    this.contextMenuToggle = document.getElementById('contextMenuEnabled');
    this.sidePanelToggle = document.getElementById('sidePanelDefault');
    this.preferredLanguageSelect = document.getElementById('preferredCaptionLanguage');
    
    this.summaryStyleSelect = document.getElementById('summaryStyle');
    this.summaryLengthSelect = document.getElementById('summaryLength');
    this.targetLanguageSelect = document.getElementById('targetLanguage');
    
    this.includeKeyPointsCheck = document.getElementById('includeKeyPoints');
    this.includeTimestampsCheck = document.getElementById('includeTimestamps');
    this.includeActionItemsCheck = document.getElementById('includeActionItems');
    
    this.cacheRetentionSelect = document.getElementById('cacheRetention');
    this.telemetryToggle = document.getElementById('telemetryEnabled');
    
    this.themeSelect = document.getElementById('theme');
    this.fontSizeSelect = document.getElementById('fontSize');
    this.densityRadios = document.querySelectorAll('input[name="density"]');
    
    // Action buttons
    this.saveBtn = document.getElementById('saveBtn');
    this.resetBtn = document.getElementById('resetBtn');
    this.clearCacheBtn = document.getElementById('clearCacheBtn');
    
    // Status and info elements
    this.statusBar = document.getElementById('statusBar');
    this.statusMessage = document.getElementById('statusMessage');
    this.cacheSize = document.getElementById('cacheSize');
    this.settingsSize = document.getElementById('settingsSize');
    
    // Modal elements
    this.howItWorksModal = document.getElementById('howItWorksModal');
    this.howItWorksBtn = document.getElementById('howItWorksBtn');
    this.closeHowItWorksModal = document.getElementById('closeHowItWorksModal');
    this.privacyPolicyBtn = document.getElementById('privacyPolicyBtn');
    this.supportBtn = document.getElementById('supportBtn');
  }

  setupEventListeners() {
    // API Key management
    this.toggleApiKeyBtn.addEventListener('click', () => this.toggleApiKeyVisibility());
    this.testApiKeyBtn.addEventListener('click', () => this.testApiKey());
    this.apiKeyInput.addEventListener('input', () => this.validateApiKeyFormat());
    
    // Temperature slider
    this.temperatureInput.addEventListener('input', (e) => {
      this.temperatureValue.textContent = e.target.value;
      this.markDirty();
    });
    
    // Form change detection
    const formElements = [
      this.apiKeyInput, this.modelSelect, this.maxTokensInput, this.temperatureInput,
      this.autoSummarizeToggle, this.contextMenuToggle, this.sidePanelToggle,
      this.preferredLanguageSelect, this.summaryStyleSelect, this.summaryLengthSelect,
      this.targetLanguageSelect, this.includeKeyPointsCheck, this.includeTimestampsCheck,
      this.includeActionItemsCheck, this.cacheRetentionSelect, this.telemetryToggle,
      this.themeSelect, this.fontSizeSelect, ...this.densityRadios
    ];
    
    formElements.forEach(element => {
      element.addEventListener('change', () => this.markDirty());
      if (element.type === 'text' || element.type === 'password' || element.type === 'number') {
        element.addEventListener('input', () => this.markDirty());
      }
    });
    
    // Action buttons
    this.saveBtn.addEventListener('click', () => this.saveSettings());
    this.resetBtn.addEventListener('click', () => this.resetToDefaults());
    this.clearCacheBtn.addEventListener('click', () => this.clearCache());
    
    // Help and modal buttons
    this.howItWorksBtn.addEventListener('click', (e) => {
      e.preventDefault();
      this.showModal(this.howItWorksModal);
    });
    
    this.closeHowItWorksModal.addEventListener('click', () => {
      this.hideModal(this.howItWorksModal);
    });
    
    this.privacyPolicyBtn.addEventListener('click', (e) => {
      e.preventDefault();
      chrome.tabs.create({ url: 'https://example.com/privacy' });
    });
    
    this.supportBtn.addEventListener('click', (e) => {
      e.preventDefault();
      chrome.tabs.create({ url: 'https://example.com/support' });
    });
    
    // Modal backdrop clicks
    this.howItWorksModal.addEventListener('click', (e) => {
      if (e.target === this.howItWorksModal) {
        this.hideModal(this.howItWorksModal);
      }
    });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case 's':
            e.preventDefault();
            this.saveSettings();
            break;
          case 'r':
            if (e.shiftKey) {
              e.preventDefault();
              this.resetToDefaults();
            }
            break;
        }
      }
      
      if (e.key === 'Escape') {
        this.hideModal(this.howItWorksModal);
      }
    });
    
    // Warn before leaving with unsaved changes
    window.addEventListener('beforeunload', (e) => {
      if (this.isDirty) {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
      }
    });
  }

  async loadSettings() {
    try {
      const response = await this.sendMessage({ action: 'getSettings' });
      
      if (response.success) {
        this.settings = response.data;
        this.populateForm();
        this.isDirty = false;
        this.updateSaveButton();
      } else {
        this.showStatus('Failed to load settings', 'error');
      }
    } catch (error) {
      console.error('Error loading settings:', error);
      this.showStatus('Error loading settings', 'error');
    }
  }

  populateForm() {
    // API & Models
    this.apiKeyInput.value = this.settings.apiKey || '';
    this.modelSelect.value = this.settings.model || 'gpt-3.5-turbo';
    this.maxTokensInput.value = this.settings.maxTokens || 1000;
    this.temperatureInput.value = this.settings.temperature || 0.7;
    this.temperatureValue.textContent = this.settings.temperature || 0.7;
    
    // Behavior
    this.autoSummarizeToggle.checked = this.settings.autoSummarize || false;
    this.contextMenuToggle.checked = this.settings.contextMenuEnabled !== false;
    this.sidePanelToggle.checked = this.settings.sidePanelDefault || false;
    this.preferredLanguageSelect.value = this.settings.preferredCaptionLanguage || 'en';
    
    // Output
    this.summaryStyleSelect.value = this.settings.summaryStyle || 'balanced';
    this.summaryLengthSelect.value = this.settings.summaryLength || 'medium';
    this.targetLanguageSelect.value = this.settings.targetLanguage || 'English';
    
    this.includeKeyPointsCheck.checked = this.settings.includeKeyPoints !== false;
    this.includeTimestampsCheck.checked = this.settings.includeTimestamps !== false;
    this.includeActionItemsCheck.checked = this.settings.includeActionItems || false;
    
    // Data & Privacy
    this.cacheRetentionSelect.value = this.settings.cacheRetention || '7';
    this.telemetryToggle.checked = this.settings.telemetryEnabled || false;
    
    // Appearance
    this.themeSelect.value = this.settings.theme || 'system';
    this.fontSizeSelect.value = this.settings.fontSize || 'medium';
    
    const density = this.settings.density || 'comfortable';
    this.densityRadios.forEach(radio => {
      radio.checked = radio.value === density;
    });
    
    // Validate API key if present
    if (this.settings.apiKey) {
      this.validateApiKeyFormat();
    }
  }

  async saveSettings() {
    try {
      this.saveBtn.disabled = true;
      this.saveBtn.textContent = 'Saving...';
      
      const formData = this.collectFormData();
      
      // Validate required fields
      if (!formData.apiKey) {
        this.showStatus('API key is required', 'error');
        this.focusApiKey();
        return;
      }
      
      const response = await this.sendMessage({
        action: 'saveSettings',
        settings: formData
      });
      
      if (response.success) {
        this.settings = formData;
        this.isDirty = false;
        this.updateSaveButton();
        this.showStatus('Settings saved successfully', 'success');
        
        // Auto-hide success message
        setTimeout(() => this.hideStatus(), 3000);
      } else {
        this.showStatus('Failed to save settings', 'error');
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      this.showStatus('Error saving settings', 'error');
    } finally {
      this.saveBtn.disabled = false;
      this.saveBtn.textContent = 'Save Settings';
    }
  }

  collectFormData() {
    const density = Array.from(this.densityRadios).find(r => r.checked)?.value || 'comfortable';
    
    return {
      apiKey: this.apiKeyInput.value.trim(),
      model: this.modelSelect.value,
      maxTokens: parseInt(this.maxTokensInput.value),
      temperature: parseFloat(this.temperatureInput.value),
      
      autoSummarize: this.autoSummarizeToggle.checked,
      contextMenuEnabled: this.contextMenuToggle.checked,
      sidePanelDefault: this.sidePanelToggle.checked,
      preferredCaptionLanguage: this.preferredLanguageSelect.value,
      
      summaryStyle: this.summaryStyleSelect.value,
      summaryLength: this.summaryLengthSelect.value,
      targetLanguage: this.targetLanguageSelect.value,
      
      includeKeyPoints: this.includeKeyPointsCheck.checked,
      includeTimestamps: this.includeTimestampsCheck.checked,
      includeActionItems: this.includeActionItemsCheck.checked,
      
      cacheRetention: parseInt(this.cacheRetentionSelect.value),
      telemetryEnabled: this.telemetryToggle.checked,
      
      theme: this.themeSelect.value,
      fontSize: this.fontSizeSelect.value,
      density: density
    };
  }

  async resetToDefaults() {
    if (!confirm('Are you sure you want to reset all settings to defaults? This cannot be undone.')) {
      return;
    }
    
    try {
      const defaults = {
        apiKey: '',
        model: 'gpt-3.5-turbo',
        maxTokens: 1000,
        temperature: 0.7,
        
        autoSummarize: false,
        contextMenuEnabled: true,
        sidePanelDefault: false,
        preferredCaptionLanguage: 'en',
        
        summaryStyle: 'balanced',
        summaryLength: 'medium',
        targetLanguage: 'English',
        
        includeKeyPoints: true,
        includeTimestamps: true,
        includeActionItems: false,
        
        cacheRetention: 7,
        telemetryEnabled: false,
        
        theme: 'system',
        fontSize: 'medium',
        density: 'comfortable'
      };
      
      const response = await this.sendMessage({
        action: 'saveSettings',
        settings: defaults
      });
      
      if (response.success) {
        this.settings = defaults;
        this.populateForm();
        this.isDirty = false;
        this.updateSaveButton();
        this.showStatus('Settings reset to defaults', 'success');
        
        setTimeout(() => this.hideStatus(), 3000);
      } else {
        this.showStatus('Failed to reset settings', 'error');
      }
    } catch (error) {
      console.error('Error resetting settings:', error);
      this.showStatus('Error resetting settings', 'error');
    }
  }

  async testApiKey() {
    const apiKey = this.apiKeyInput.value.trim();
    
    if (!apiKey) {
      this.showApiKeyValidation('Please enter an API key first', 'error');
      return;
    }
    
    try {
      this.testApiKeyBtn.disabled = true;
      this.testApiKeyBtn.textContent = 'Testing...';
      
      const response = await this.sendMessage({
        action: 'validateApiKey',
        apiKey: apiKey
      });
      
      if (response.success && response.data.valid) {
        this.showApiKeyValidation('API key is valid!', 'success');
      } else {
        this.showApiKeyValidation('Invalid API key. Please check your key and try again.', 'error');
      }
    } catch (error) {
      console.error('Error testing API key:', error);
      this.showApiKeyValidation('Error testing API key. Please try again.', 'error');
    } finally {
      this.testApiKeyBtn.disabled = false;
      this.testApiKeyBtn.textContent = 'Test';
    }
  }

  validateApiKeyFormat() {
    const apiKey = this.apiKeyInput.value.trim();
    
    if (!apiKey) {
      this.hideApiKeyValidation();
      return;
    }
    
    if (apiKey.startsWith('sk-') && apiKey.length > 20) {
      this.showApiKeyValidation('API key format looks correct', 'success');
    } else {
      this.showApiKeyValidation('API key should start with "sk-" and be longer than 20 characters', 'error');
    }
  }

  toggleApiKeyVisibility() {
    const isPassword = this.apiKeyInput.type === 'password';
    this.apiKeyInput.type = isPassword ? 'text' : 'password';
    this.toggleApiKeyBtn.textContent = isPassword ? 'Hide' : 'Show';
  }

  async clearCache() {
    if (!confirm('Are you sure you want to clear all cached summaries? This cannot be undone.')) {
      return;
    }
    
    try {
      this.clearCacheBtn.disabled = true;
      this.clearCacheBtn.textContent = 'Clearing...';
      
      await chrome.storage.local.clear();
      
      this.showStatus('Cache cleared successfully', 'success');
      this.calculateStorageUsage();
      
      setTimeout(() => this.hideStatus(), 3000);
    } catch (error) {
      console.error('Error clearing cache:', error);
      this.showStatus('Error clearing cache', 'error');
    } finally {
      this.clearCacheBtn.disabled = false;
      this.clearCacheBtn.textContent = 'Clear Cache';
    }
  }

  async calculateStorageUsage() {
    try {
      const localData = await chrome.storage.local.get(null);
      const syncData = await chrome.storage.sync.get(null);
      
      const localSize = this.calculateObjectSize(localData);
      const syncSize = this.calculateObjectSize(syncData);
      
      this.cacheSize.textContent = this.formatBytes(localSize);
      this.settingsSize.textContent = this.formatBytes(syncSize);
    } catch (error) {
      console.error('Error calculating storage usage:', error);
      this.cacheSize.textContent = 'Error';
      this.settingsSize.textContent = 'Error';
    }
  }

  calculateObjectSize(obj) {
    return new Blob([JSON.stringify(obj)]).size;
  }

  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  markDirty() {
    this.isDirty = true;
    this.updateSaveButton();
  }

  updateSaveButton() {
    this.saveBtn.disabled = !this.isDirty;
    this.saveBtn.textContent = this.isDirty ? 'Save Settings' : 'Settings Saved';
  }

  showStatus(message, type = 'success') {
    this.statusMessage.textContent = message;
    this.statusBar.className = `status-bar ${type}`;
    this.statusBar.classList.remove('hidden');
  }

  hideStatus() {
    this.statusBar.classList.add('hidden');
  }

  showApiKeyValidation(message, type) {
    this.apiKeyValidation.textContent = message;
    this.apiKeyValidation.className = `validation-message ${type}`;
    this.apiKeyValidation.classList.remove('hidden');
  }

  hideApiKeyValidation() {
    this.apiKeyValidation.classList.add('hidden');
  }

  focusApiKey() {
    this.apiKeyInput.focus();
    this.apiKeyInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  showModal(modal) {
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    
    // Focus first focusable element
    const focusable = modal.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (focusable) focusable.focus();
  }

  hideModal(modal) {
    modal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  sendMessage(message) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(message, resolve);
    });
  }
}

// Initialize options page when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new OptionsController();
});