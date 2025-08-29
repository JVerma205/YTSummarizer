// Background Service Worker - Handles API calls, caching, and message routing
// This is the core orchestrator that manages all extension functionality

class YouTubeAISummarizer {
  constructor() {
    this.cache = new Map();
    this.setupEventListeners();
    this.setupContextMenu();
  }

  setupEventListeners() {
    // Handle messages from popup and content scripts
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep message channel open for async responses
    });

    // Handle keyboard shortcuts
    chrome.commands.onCommand.addListener((command) => {
      if (command === 'summarize-video') {
        this.handleKeyboardShortcut();
      }
    });

    // Handle context menu clicks
    chrome.contextMenus.onClicked.addListener((info, tab) => {
      if (info.menuItemId === 'summarize-video') {
        this.handleContextMenuClick(tab);
      }
    });
  }

  setupContextMenu() {
    chrome.contextMenus.create({
      id: 'summarize-video',
      title: 'Summarize this video',
      contexts: ['page', 'link'],
      documentUrlPatterns: [
        'https://www.youtube.com/*',
        'https://youtube.com/*'
      ]
    });
  }

  async handleMessage(message, sender, sendResponse) {
    try {
      switch (message.action) {
        case 'getVideoInfo':
          const videoInfo = await this.getVideoInfo(message.tabId);
          sendResponse({ success: true, data: videoInfo });
          break;

        case 'getTranscript':
          console.log('Getting transcript for video:', message.videoId, 'language:', message.language);
          const transcript = await this.getTranscript(message.videoId, message.language, sendResponse);
          console.log('Transcript fetched successfully:', transcript ? 'Yes' : 'No');
          sendResponse({ success: true, data: transcript });
          break;

        case 'summarizeVideo':
          const summary = await this.summarizeVideo(message.videoId, message.transcript, message.settings);
          sendResponse({ success: true, data: summary });
          break;

        case 'getSettings':
          const settings = await this.getSettings();
          sendResponse({ success: true, data: settings });
          break;

        case 'saveSettings':
          await this.saveSettings(message.settings);
          sendResponse({ success: true });
          break;

        case 'validateApiKey':
          const isValid = await this.validateApiKey(message.apiKey);
          sendResponse({ success: true, data: { valid: isValid } });
          break;

        case 'getCachedSummary':
          const cached = await this.getCachedSummary(message.videoId);
          sendResponse({ success: true, data: cached });
          break;

        default:
          sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      console.error('Background script error:', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  async getVideoInfo(tabId) {
    // Get video information from the active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const videoId = this.extractVideoId(tab.url);
    
    if (!videoId) {
      throw new Error('No YouTube video detected');
    }

    // Try to get cached video info first
    const cacheKey = `video_info_${videoId}`;
    const cached = await this.getFromStorage(cacheKey);
    if (cached && Date.now() - cached.timestamp < 3600000) { // 1 hour cache
      return cached.data;
    }

    // Fetch video metadata from YouTube
    const videoInfo = await this.fetchVideoMetadata(videoId);
    
    // Cache the result
    await this.saveToStorage(cacheKey, {
      data: videoInfo,
      timestamp: Date.now()
    });

    return videoInfo;
  }

  extractVideoId(url) {
    if (!url) return null;
    
    // Regular YouTube video
    const regularMatch = url.match(/[?&]v=([^&]+)/);
    if (regularMatch) return regularMatch[1];
    
    // YouTube Shorts
    const shortsMatch = url.match(/\/shorts\/([^?&]+)/);
    if (shortsMatch) return shortsMatch[1];
    
    // YouTube embed
    const embedMatch = url.match(/\/embed\/([^?&]+)/);
    if (embedMatch) return embedMatch[1];
    
    // YouTube watch URL without parameters
    const watchMatch = url.match(/\/watch\/([^?&]+)/);
    if (watchMatch) return watchMatch[1];
    
    return null;
  }

  async fetchVideoMetadata(videoId) {
    // Since we can't use YouTube Data API without key, we'll extract from page
    // This would typically require the content script to scrape the page
    return {
      videoId,
      title: 'YouTube Video', // Placeholder - would be extracted by content script
      channel: 'Unknown Channel',
      thumbnail: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
      duration: null
    };
  }

  async getTranscript(videoId, preferredLanguage = 'en', progressCallback = null) {
    console.log(`[getTranscript] Starting for video ${videoId}, language: ${preferredLanguage}`);
    
    // Check cache first
    const cacheKey = `transcript_${videoId}_${preferredLanguage}`;
    const cached = await this.getCachedSummary(cacheKey);
    if (cached) {
      console.log('[getTranscript] Found cached transcript');
      return cached;
    }

    // Try multiple methods to get transcript
    const methods = [
      { name: 'V2-preferred', fn: () => this.fetchYouTubeTranscriptV2(videoId, preferredLanguage) },
      { name: 'V2-en', fn: () => this.fetchYouTubeTranscriptV2(videoId, 'en') },
      { name: 'V2-null', fn: () => this.fetchYouTubeTranscriptV2(videoId, null) },
      { name: 'V1-preferred', fn: () => this.fetchYouTubeTranscript(videoId, preferredLanguage) },
      { name: 'V1-en', fn: () => this.fetchYouTubeTranscript(videoId, 'en') },
      { name: 'V1-en-US', fn: () => this.fetchYouTubeTranscript(videoId, 'en-US') },
      { name: 'V1-auto', fn: () => this.fetchYouTubeTranscript(videoId, 'auto') }
    ];

    for (const method of methods) {
      try {
        console.log(`[getTranscript] Trying method: ${method.name}`);
        const transcript = await method.fn();
        if (transcript && transcript.fullText && transcript.fullText.trim().length > 0) {
          console.log(`[getTranscript] Success with ${method.name}, text length: ${transcript.fullText.length}`);
          // Cache successful result
          await this.saveToStorage(cacheKey, {
            data: transcript,
            timestamp: Date.now()
          });
          return transcript;
        } else {
          console.log(`[getTranscript] ${method.name} returned empty transcript`);
        }
      } catch (error) {
        console.log(`[getTranscript] ${method.name} failed:`, error.message);
        continue;
      }
    }
    
    // If all YouTube methods failed, try to create a summary from video metadata
    console.log('[getTranscript] All YouTube methods failed, attempting metadata-based summary...');
    if (progressCallback) {
      progressCallback({ status: 'Creating summary from video information...', progress: true });
    }
    
    try {
      const metadataTranscript = await this.generateTranscriptFromMetadata(videoId, progressCallback);
      if (metadataTranscript && metadataTranscript.fullText && metadataTranscript.fullText.trim().length > 0) {
        console.log(`[getTranscript] Success with metadata-based summary, text length: ${metadataTranscript.fullText.length}`);
        // Cache successful result
        await this.saveToStorage(cacheKey, {
          data: metadataTranscript,
          timestamp: Date.now()
        });
        return metadataTranscript;
      }
    } catch (metadataError) {
      console.log('[getTranscript] Metadata-based summary failed:', metadataError.message);
    }
    
    console.error('[getTranscript] All methods including metadata-based summary failed');
    throw new Error('No transcript available for this video. YouTube has restricted access to captions for this content.');
  }

  async fetchYouTubeTranscriptV2(videoId, language) {
    // Try alternative transcript endpoints
    const endpoints = [
      `https://www.youtube.com/api/timedtext?v=${videoId}&lang=${language || 'en'}&fmt=json3`,
      `https://www.youtube.com/api/timedtext?v=${videoId}&lang=en&fmt=json3`,
      `https://www.youtube.com/api/timedtext?v=${videoId}&lang=en-US&fmt=json3`,
      `https://www.youtube.com/api/timedtext?v=${videoId}&fmt=json3&tlang=${language || 'en'}`,
      `https://www.youtube.com/api/timedtext?v=${videoId}&fmt=srv3&lang=${language || 'en'}`,
      `https://www.youtube.com/api/timedtext?v=${videoId}&fmt=srv3&lang=en`
    ];

    for (const endpoint of endpoints) {
      try {
        const response = await fetch(endpoint);
        if (response.ok) {
          const data = await response.text();
          
          // Try to parse as JSON first
          try {
            const jsonData = JSON.parse(data);
            if (jsonData.events) {
              return this.processTranscriptData(jsonData);
            }
          } catch (jsonError) {
            // If not JSON, try parsing as XML
            if (data.includes('<text')) {
              return this.parseTranscriptXml(data);
            }
          }
        }
      } catch (error) {
        console.log(`Endpoint ${endpoint} failed:`, error.message);
        continue;
      }
    }
    
    throw new Error('No transcript found with alternative methods');
  }

  parseTranscriptXml(xml) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xml, 'text/xml');
    const textElements = doc.querySelectorAll('text');
    
    const segments = [];
    let fullText = '';
    
    for (const element of textElements) {
      const start = parseFloat(element.getAttribute('start')) || 0;
      const duration = parseFloat(element.getAttribute('dur')) || 0;
      const text = element.textContent.trim();
      
      if (text) {
        segments.push({
          start: start,
          duration: duration,
          text: text
        });
        fullText += text + ' ';
      }
    }
    
    return {
      segments,
      fullText: fullText.trim(),
      language: 'unknown'
    };
  }

  async fetchYouTubeTranscript(videoId, language) {
    // First, get the transcript list
    const listUrl = `https://www.youtube.com/api/timedtext?type=list&v=${videoId}`;
    
    try {
      const listResponse = await fetch(listUrl);
      const listXml = await listResponse.text();
      
      // Parse available transcripts
      const parser = new DOMParser();
      const doc = parser.parseFromString(listXml, 'text/xml');
      const tracks = doc.querySelectorAll('track');
      
      if (tracks.length === 0) {
        throw new Error('No transcripts available');
      }

      // Find the best matching transcript
      let selectedTrack = null;
      
      // Try to find exact language match
      for (const track of tracks) {
        if (track.getAttribute('lang_code') === language) {
          selectedTrack = track;
          break;
        }
      }
      
      // If no exact match, try auto-generated
      if (!selectedTrack) {
        for (const track of tracks) {
          if (track.getAttribute('kind') === 'asr') {
            selectedTrack = track;
            break;
          }
        }
      }
      
      // If still no match, use first available
      if (!selectedTrack) {
        selectedTrack = tracks[0];
      }

      // Fetch the actual transcript
      const transcriptUrl = `https://www.youtube.com/api/timedtext?lang=${selectedTrack.getAttribute('lang_code')}&v=${videoId}&fmt=json3`;
      const transcriptResponse = await fetch(transcriptUrl);
      const transcriptData = await transcriptResponse.json();

      // Process transcript data
      const transcript = this.processTranscriptData(transcriptData);
      return transcript;
      
    } catch (error) {
      console.error('Error fetching transcript:', error);
      throw new Error('Failed to fetch transcript: ' + error.message);
    }
  }

  processTranscriptData(data) {
    if (!data.events) {
      throw new Error('Invalid transcript data');
    }

    const segments = [];
    let fullText = '';

    for (const event of data.events) {
      if (event.segs) {
        const startTime = event.tStartMs / 1000;
        const duration = event.dDurationMs / 1000;
        
        let segmentText = '';
        for (const seg of event.segs) {
          if (seg.utf8) {
            segmentText += seg.utf8;
          }
        }
        
        if (segmentText.trim()) {
          segments.push({
            start: startTime,
            duration: duration,
            text: segmentText.trim()
          });
          fullText += segmentText + ' ';
        }
      }
    }

    return {
      segments,
      fullText: fullText.trim(),
      language: data.wsWinStyles?.[0]?.mh || 'unknown'
    };
  }

  async generateTranscriptFromMetadata(videoId, progressCallback = null) {
    console.log(`[generateTranscriptFromMetadata] Starting for video: ${videoId}`);
    
    const apiKey = await this.getApiKey();
    if (!apiKey) {
      throw new Error('OpenAI API key not configured');
    }

    try {
      // Step 1: Get video metadata from the content script
      if (progressCallback) {
        progressCallback({ status: 'Gathering video information...', progress: true });
      }
      
      const videoMetadata = await this.getVideoMetadata(videoId);
      console.log(`[generateTranscriptFromMetadata] Got metadata:`, videoMetadata);

      // Step 2: Create a summary based on available metadata
      if (progressCallback) {
        progressCallback({ status: 'Generating content summary...', progress: true });
      }
      
      const metadataText = this.formatMetadataForSummary(videoMetadata);
      const summary = await this.createSummaryFromMetadata(metadataText, apiKey);
      
      // Format as transcript-like structure
      const transcript = {
        segments: [{
          start: 0,
          duration: 0,
          text: summary
        }],
        fullText: summary,
        language: 'en',
        generated: true,
        fromMetadata: true
      };

      return transcript;

    } catch (error) {
      console.error('[generateTranscriptFromMetadata] Error:', error);
      throw new Error(`Failed to generate summary from metadata: ${error.message}`);
    }
  }

  async getVideoMetadata(videoId) {
    // Try to get metadata from active tab
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs.length > 0) {
        const response = await chrome.tabs.sendMessage(tabs[0].id, {
          action: 'extractVideoMetadata'
        });
        
        if (response && response.success) {
          return response.data;
        }
      }
    } catch (error) {
      console.log('Could not get metadata from content script:', error.message);
    }

    // Fallback: create basic metadata from video ID
    return {
      videoId: videoId,
      title: 'YouTube Video',
      channel: 'Unknown Channel',
      description: 'No description available',
      url: `https://www.youtube.com/watch?v=${videoId}`
    };
  }

  formatMetadataForSummary(metadata) {
    let text = '';
    
    if (metadata.title) {
      text += `Video Title: ${metadata.title}\n\n`;
    }
    
    if (metadata.channel) {
      text += `Channel: ${metadata.channel}\n\n`;
    }
    
    if (metadata.description && metadata.description.length > 10) {
      text += `Description: ${metadata.description}\n\n`;
    }
    
    if (metadata.duration) {
      text += `Duration: ${metadata.duration}\n\n`;
    }
    
    text += `Video URL: ${metadata.url || `https://www.youtube.com/watch?v=${metadata.videoId}`}`;
    
    return text;
  }

  async createSummaryFromMetadata(metadataText, apiKey) {
    const prompt = `Based on the following YouTube video information, create a helpful summary that covers what this video is likely about. Be informative and specific based on the title and description provided.

Video Information:
${metadataText}

Please provide:
1. A brief overview of what this video covers
2. Key topics or themes based on the title and description
3. Who might find this video useful
4. Any notable details from the description

Note: This summary is created from video metadata since the actual transcript is not available.`;

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: [
            {
              role: 'system',
              content: 'You are a helpful assistant that creates informative summaries of YouTube videos based on their metadata (title, description, etc.). Be concise but comprehensive.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          max_tokens: 1000,
          temperature: 0.7
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`OpenAI API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
      }

      const result = await response.json();
      return result.choices[0]?.message?.content || 'Could not generate summary from metadata.';

    } catch (error) {
      console.error('Error calling OpenAI API for metadata summary:', error);
      throw error;
    }
  }

  async generateTranscriptWithWhisper(videoId, progressCallback = null) {
    console.log(`[generateTranscriptWithWhisper] Starting for video: ${videoId}`);
    
    const apiKey = await this.getApiKey();
    if (!apiKey) {
      throw new Error('OpenAI API key not configured');
    }

    try {
      // Step 1: Get video information and audio URL
      if (progressCallback) {
        progressCallback({ status: 'Extracting audio URL...', progress: true });
      }
      const audioUrl = await this.getYouTubeAudioUrl(videoId);
      console.log(`[generateTranscriptWithWhisper] Got audio URL: ${audioUrl ? 'Yes' : 'No'}`);
      
      if (!audioUrl) {
        throw new Error('Could not extract audio URL from video');
      }

      // Step 2: Download audio data (limited to first 25MB for Whisper API limits)
      if (progressCallback) {
        progressCallback({ status: 'Downloading audio data...', progress: true });
      }
      const audioData = await this.downloadAudioData(audioUrl);
      console.log(`[generateTranscriptWithWhisper] Downloaded audio data: ${audioData.byteLength} bytes`);

      // Step 3: Call OpenAI Whisper API
      if (progressCallback) {
        progressCallback({ status: 'Processing with Whisper AI...', progress: true });
      }
      const transcript = await this.callWhisperAPI(audioData, apiKey);
      console.log(`[generateTranscriptWithWhisper] Whisper API returned transcript: ${transcript ? 'Yes' : 'No'}`);

      return transcript;

    } catch (error) {
      console.error('[generateTranscriptWithWhisper] Error:', error);
      throw new Error(`Failed to generate transcript: ${error.message}`);
    }
  }

  async getYouTubeAudioUrl(videoId) {
    // Use a public API to get YouTube video info and extract audio URL
    // Note: This is a simplified approach - in production, you might want to use
    // a more robust service or implement server-side audio extraction
    
    try {
      // Try multiple methods to get audio URL
      const methods = [
        () => this.getAudioUrlMethod1(videoId),
        () => this.getAudioUrlMethod2(videoId)
      ];

      for (const method of methods) {
        try {
          const audioUrl = await method();
          if (audioUrl) {
            return audioUrl;
          }
        } catch (error) {
          console.log('Audio URL method failed:', error.message);
          continue;
        }
      }

      throw new Error('All audio URL extraction methods failed');
    } catch (error) {
      console.error('Error getting audio URL:', error);
      throw error;
    }
  }

  async getAudioUrlMethod1(videoId) {
    // Method 1: Use a public YouTube info API
    try {
      // Using a public API that can extract YouTube video information
      // Note: This is for demonstration - you may need to find a reliable service
      const apiUrl = `https://www.youtube.com/get_video_info?video_id=${videoId}`;
      
      const response = await fetch(apiUrl);
      const data = await response.text();
      
      // Parse the response to extract audio URLs
      const params = new URLSearchParams(data);
      const playerResponse = params.get('player_response');
      
      if (playerResponse) {
        const playerData = JSON.parse(playerResponse);
        const formats = playerData?.streamingData?.adaptiveFormats || [];
        
        // Find audio-only format
        const audioFormat = formats.find(format => 
          format.mimeType && 
          format.mimeType.includes('audio') && 
          format.url
        );
        
        if (audioFormat) {
          console.log('[getAudioUrlMethod1] Found audio format:', audioFormat.mimeType);
          return audioFormat.url;
        }
      }
      
      throw new Error('No audio format found in video info');
      
    } catch (error) {
      console.log('[getAudioUrlMethod1] Error:', error.message);
      throw error;
    }
  }

  async getAudioUrlMethod2(videoId) {
    // Method 2: Try alternative YouTube info endpoint
    try {
      // Alternative approach using different endpoint
      const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const response = await fetch(watchUrl);
      const html = await response.text();
      
      // Look for streaming data in the page
      const streamingDataRegex = /"streamingData":({.+?}),"/;
      const match = html.match(streamingDataRegex);
      
      if (match) {
        const streamingData = JSON.parse(match[1]);
        const formats = streamingData?.adaptiveFormats || [];
        
        // Find audio-only format
        const audioFormat = formats.find(format => 
          format.mimeType && 
          format.mimeType.includes('audio') && 
          format.url
        );
        
        if (audioFormat) {
          console.log('[getAudioUrlMethod2] Found audio format:', audioFormat.mimeType);
          return audioFormat.url;
        }
      }
      
      throw new Error('No streaming data found in page');
      
    } catch (error) {
      console.log('[getAudioUrlMethod2] Error:', error.message);
      throw error;
    }
  }

  async downloadAudioData(audioUrl) {
    try {
      const response = await fetch(audioUrl, {
        headers: {
          'Range': 'bytes=0-26214400' // Limit to ~25MB for Whisper API
        }
      });

      if (!response.ok) {
        throw new Error(`Failed to download audio: ${response.status}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      return arrayBuffer;

    } catch (error) {
      console.error('Error downloading audio:', error);
      throw error;
    }
  }

  async callWhisperAPI(audioData, apiKey) {
    try {
      // Create a blob from the audio data
      const audioBlob = new Blob([audioData], { type: 'audio/mpeg' });
      
      // Create form data for the Whisper API
      const formData = new FormData();
      formData.append('file', audioBlob, 'audio.mp3');
      formData.append('model', 'whisper-1');
      formData.append('response_format', 'verbose_json');
      formData.append('timestamp_granularities[]', 'segment');

      const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`
        },
        body: formData
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Whisper API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
      }

      const result = await response.json();
      
      // Convert Whisper response to our transcript format
      const segments = [];
      let fullText = result.text || '';

      if (result.segments) {
        for (const segment of result.segments) {
          segments.push({
            start: segment.start,
            duration: segment.end - segment.start,
            text: segment.text.trim()
          });
        }
      }

      return {
        segments,
        fullText: fullText.trim(),
        language: result.language || 'unknown',
        generated: true // Mark as AI-generated
      };

    } catch (error) {
      console.error('Whisper API error:', error);
      throw error;
    }
  }

  async summarizeVideo(videoId, transcript, settings) {
    // Check for cached summary first
    const cacheKey = `summary_${videoId}_${JSON.stringify(settings)}`;
    const cached = await this.getCachedSummary(cacheKey);
    if (cached) return cached;

    const apiKey = await this.getApiKey();
    if (!apiKey) {
      throw new Error('OpenAI API key not configured');
    }

    try {
      // Chunk transcript if it's too long
      const chunks = this.chunkTranscript(transcript.fullText, settings.maxTokens || 4000);
      let summaries = [];

      for (const chunk of chunks) {
        const summary = await this.callOpenAI(chunk, settings, apiKey);
        summaries.push(summary);
      }

      // Combine summaries if multiple chunks
      let finalSummary;
      if (summaries.length === 1) {
        finalSummary = summaries[0];
      } else {
        finalSummary = await this.combineSummaries(summaries, settings, apiKey);
      }

      // Add timestamps if available
      if (transcript.segments && transcript.segments.length > 0) {
        finalSummary.timestamps = this.extractKeyTimestamps(transcript.segments, finalSummary);
      }

      // Mark if summary is from metadata
      if (transcript.fromMetadata) {
        finalSummary.fromMetadata = true;
      }

      // Cache the result
      await this.saveToStorage(cacheKey, {
        data: finalSummary,
        timestamp: Date.now()
      });

      return finalSummary;
    } catch (error) {
      console.error('Summarization error:', error);
      throw new Error('Failed to summarize video: ' + error.message);
    }
  }

  chunkTranscript(text, maxTokens) {
    // Rough token estimation (1 token ≈ 4 characters)
    const maxChars = maxTokens * 3; // Leave room for prompt
    
    if (text.length <= maxChars) {
      return [text];
    }

    const chunks = [];
    const sentences = text.split(/[.!?]+/);
    let currentChunk = '';

    for (const sentence of sentences) {
      if ((currentChunk + sentence).length > maxChars && currentChunk) {
        chunks.push(currentChunk.trim());
        currentChunk = sentence;
      } else {
        currentChunk += sentence + '. ';
      }
    }

    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim());
    }

    return chunks;
  }

  async callOpenAI(text, settings, apiKey) {
    const prompt = this.buildPrompt(text, settings);
    
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: settings.model || 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a helpful assistant that creates concise, well-structured summaries of video transcripts.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: settings.maxTokens || 1000,
        temperature: settings.temperature || 0.7
      })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`OpenAI API error: ${error.error?.message || response.statusText}`);
    }

    const data = await response.json();
    return this.parseOpenAIResponse(data.choices[0].message.content);
  }

  buildPrompt(text, settings) {
    const style = settings.summaryStyle || 'balanced';
    const length = settings.summaryLength || 'medium';
    const language = settings.targetLanguage || 'English';

    let prompt = `Please summarize the following video transcript in ${language}. `;
    
    switch (style) {
      case 'bullet-points':
        prompt += 'Format as bullet points with key insights. ';
        break;
      case 'detailed':
        prompt += 'Provide a detailed analysis with main themes and supporting details. ';
        break;
      case 'brief':
        prompt += 'Provide a brief, concise overview. ';
        break;
      default:
        prompt += 'Provide a balanced summary with key points and brief explanations. ';
    }

    switch (length) {
      case 'short':
        prompt += 'Keep it under 100 words. ';
        break;
      case 'long':
        prompt += 'Provide a comprehensive summary of 300-500 words. ';
        break;
      default:
        prompt += 'Aim for 150-250 words. ';
    }

    prompt += `

Structure your response as JSON with the following format:
{
  "keyPoints": ["point 1", "point 2", "point 3"],
  "briefSummary": "A concise overview of the main content",
  "detailedSummary": "A more comprehensive explanation of the video content"
}

Transcript:
${text}`;

    return prompt;
  }

  parseOpenAIResponse(content) {
    try {
      // Try to parse as JSON first
      const parsed = JSON.parse(content);
      return parsed;
    } catch (error) {
      // If not JSON, create structured response from plain text
      const lines = content.split('\n').filter(line => line.trim());
      return {
        keyPoints: lines.slice(0, 3),
        briefSummary: lines.join(' ').substring(0, 200) + '...',
        detailedSummary: content
      };
    }
  }

  async combineSummaries(summaries, settings, apiKey) {
    const combinedText = summaries.map(s => s.detailedSummary || s.briefSummary).join('\n\n');
    const prompt = `Please combine these partial summaries into a single, coherent summary:\n\n${combinedText}`;
    
    return await this.callOpenAI(prompt, settings, apiKey);
  }

  extractKeyTimestamps(segments, summary) {
    // Simple implementation - would be more sophisticated in production
    const keyPhrases = summary.keyPoints || [];
    const timestamps = [];

    for (const phrase of keyPhrases) {
      const words = phrase.toLowerCase().split(' ');
      for (const segment of segments) {
        const segmentText = segment.text.toLowerCase();
        if (words.some(word => segmentText.includes(word))) {
          timestamps.push({
            time: segment.start,
            text: phrase,
            url: `https://youtube.com/watch?v=${summary.videoId}&t=${Math.floor(segment.start)}s`
          });
          break;
        }
      }
    }

    return timestamps;
  }

  async validateApiKey(apiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/models', {
        headers: {
          'Authorization': `Bearer ${apiKey}`
        }
      });
      return response.ok;
    } catch (error) {
      return false;
    }
  }

  async getSettings() {
    const result = await chrome.storage.sync.get([
      'apiKey',
      'model',
      'summaryStyle',
      'summaryLength',
      'targetLanguage',
      'preferredCaptionLanguage',
      'autoSummarize',
      'maxTokens',
      'temperature'
    ]);

    return {
      apiKey: result.apiKey || '',
      model: result.model || 'gpt-3.5-turbo',
      summaryStyle: result.summaryStyle || 'balanced',
      summaryLength: result.summaryLength || 'medium',
      targetLanguage: result.targetLanguage || 'English',
      preferredCaptionLanguage: result.preferredCaptionLanguage || 'en',
      autoSummarize: result.autoSummarize || false,
      maxTokens: result.maxTokens || 1000,
      temperature: result.temperature || 0.7
    };
  }

  async saveSettings(settings) {
    await chrome.storage.sync.set(settings);
  }

  async getApiKey() {
    const result = await chrome.storage.sync.get(['apiKey']);
    return result.apiKey;
  }

  async getCachedSummary(key) {
    const result = await chrome.storage.local.get([key]);
    const cached = result[key];
    
    if (cached && Date.now() - cached.timestamp < 86400000) { // 24 hour cache
      return cached.data;
    }
    
    return null;
  }

  async saveToStorage(key, value) {
    await chrome.storage.local.set({ [key]: value });
  }

  async getFromStorage(key) {
    const result = await chrome.storage.local.get([key]);
    return result[key];
  }

  async handleKeyboardShortcut() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab.url.includes('youtube.com')) {
      // Open popup or trigger summarization
      chrome.action.openPopup();
    }
  }

  async handleContextMenuClick(tab) {
    if (tab.url.includes('youtube.com')) {
      chrome.action.openPopup();
    }
  }
}

// Initialize the background service
const summarizer = new YouTubeAISummarizer();