// Test script to verify Whisper integration
const videoId = 'Cex43mYuroA';

// Mock the background service methods for testing
class TestBackgroundService {
  async getApiKey() {
    // Return a test API key (you would need to provide a real one for testing)
    return 'test-api-key';
  }

  async saveToStorage(key, data) {
    console.log(`[Storage] Saving ${key}:`, data);
  }

  async getCachedSummary(key) {
    console.log(`[Storage] Checking cache for ${key}`);
    return null; // No cache for testing
  }

  // Copy the methods from background.js for testing
  async getYouTubeAudioUrl(videoId) {
    try {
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
    try {
      const apiUrl = `https://www.youtube.com/get_video_info?video_id=${videoId}`;
      console.log(`Testing URL: ${apiUrl}`);
      
      const response = await fetch(apiUrl);
      const data = await response.text();
      
      console.log(`Response status: ${response.status}`);
      console.log(`Response length: ${data.length}`);
      console.log(`Response preview: ${data.substring(0, 200)}...`);
      
      const params = new URLSearchParams(data);
      const playerResponse = params.get('player_response');
      
      if (playerResponse) {
        console.log('Found player_response');
        const playerData = JSON.parse(playerResponse);
        const formats = playerData?.streamingData?.adaptiveFormats || [];
        
        console.log(`Found ${formats.length} formats`);
        
        const audioFormat = formats.find(format => 
          format.mimeType && 
          format.mimeType.includes('audio') && 
          format.url
        );
        
        if (audioFormat) {
          console.log('Found audio format:', audioFormat.mimeType);
          return audioFormat.url;
        }
      } else {
        console.log('No player_response found');
      }
      
      throw new Error('No audio format found in video info');
      
    } catch (error) {
      console.log('Method 1 error:', error.message);
      throw error;
    }
  }

  async getAudioUrlMethod2(videoId) {
    try {
      const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
      console.log(`Testing URL: ${watchUrl}`);
      
      const response = await fetch(watchUrl);
      const html = await response.text();
      
      console.log(`Response status: ${response.status}`);
      console.log(`HTML length: ${html.length}`);
      
      const streamingDataRegex = /"streamingData":(\{[^}]+\})/;
      const match = html.match(streamingDataRegex);
      
      if (match) {
        console.log('Found streaming data match');
        const streamingData = JSON.parse(match[1]);
        const formats = streamingData?.adaptiveFormats || [];
        
        console.log(`Found ${formats.length} formats`);
        
        const audioFormat = formats.find(format => 
          format.mimeType && 
          format.mimeType.includes('audio') && 
          format.url
        );
        
        if (audioFormat) {
          console.log('Found audio format:', audioFormat.mimeType);
          return audioFormat.url;
        }
      } else {
        console.log('No streaming data found');
      }
      
      throw new Error('No streaming data found in page');
      
    } catch (error) {
      console.log('Method 2 error:', error.message);
      throw error;
    }
  }
}

// Test the audio URL extraction
async function testAudioExtraction() {
  console.log(`\n=== Testing Audio URL Extraction for ${videoId} ===`);
  
  const service = new TestBackgroundService();
  
  try {
    const audioUrl = await service.getYouTubeAudioUrl(videoId);
    console.log('✅ Success! Audio URL:', audioUrl);
    return audioUrl;
  } catch (error) {
    console.log('❌ Failed:', error.message);
    return null;
  }
}

// Run the test
testAudioExtraction().then(audioUrl => {
  if (audioUrl) {
    console.log('\n✅ Audio extraction test passed!');
    console.log('The Whisper integration should work with this audio URL.');
  } else {
    console.log('\n❌ Audio extraction test failed.');
    console.log('The current approach may not work due to YouTube\'s restrictions.');
    console.log('Consider using a server-side solution or alternative approach.');
  }
}).catch(console.error);