// Test script to debug transcript fetching for specific video
const videoId = 'Cex43mYuroA';

async function testTranscriptFetching() {
  console.log(`Testing transcript fetching for video: ${videoId}`);
  
  // Test the timedtext list endpoint
  const listUrl = `https://www.youtube.com/api/timedtext?type=list&v=${videoId}`;
  console.log(`\n1. Testing list endpoint: ${listUrl}`);
  
  try {
    const response = await fetch(listUrl);
    const text = await response.text();
    console.log('Response status:', response.status);
    console.log('Response text:', text.substring(0, 500) + (text.length > 500 ? '...' : ''));
    
    if (text.includes('<track')) {
      console.log('✓ Found tracks in response');
      
      // Parse tracks
      const parser = new DOMParser();
      const doc = parser.parseFromString(text, 'text/xml');
      const tracks = doc.querySelectorAll('track');
      console.log(`Found ${tracks.length} tracks:`);
      
      tracks.forEach((track, i) => {
        console.log(`  Track ${i + 1}:`, {
          lang_code: track.getAttribute('lang_code'),
          name: track.getAttribute('name'),
          kind: track.getAttribute('kind'),
          lang_original: track.getAttribute('lang_original')
        });
      });
      
      // Try to fetch first track
      if (tracks.length > 0) {
        const firstTrack = tracks[0];
        const langCode = firstTrack.getAttribute('lang_code');
        const transcriptUrl = `https://www.youtube.com/api/timedtext?lang=${langCode}&v=${videoId}&fmt=json3`;
        console.log(`\n2. Testing transcript endpoint: ${transcriptUrl}`);
        
        try {
          const transcriptResponse = await fetch(transcriptUrl);
          const transcriptData = await transcriptResponse.text();
          console.log('Transcript response status:', transcriptResponse.status);
          console.log('Transcript data preview:', transcriptData.substring(0, 300) + '...');
          
          // Try to parse as JSON
          try {
            const jsonData = JSON.parse(transcriptData);
            if (jsonData.events) {
              console.log('✓ Successfully parsed JSON transcript');
              console.log(`Found ${jsonData.events.length} events`);
              
              // Show first few events
              const firstEvents = jsonData.events.slice(0, 3);
              firstEvents.forEach((event, i) => {
                if (event.segs) {
                  let text = '';
                  event.segs.forEach(seg => {
                    if (seg.utf8) text += seg.utf8;
                  });
                  console.log(`  Event ${i + 1}: "${text.trim()}" (${event.tStartMs}ms)`);
                }
              });
            }
          } catch (jsonError) {
            console.log('Failed to parse as JSON:', jsonError.message);
          }
          
        } catch (transcriptError) {
          console.log('Failed to fetch transcript:', transcriptError.message);
        }
      }
    } else {
      console.log('✗ No tracks found in response');
    }
    
  } catch (error) {
    console.log('Failed to fetch track list:', error.message);
  }
  
  // Test alternative endpoints
  console.log('\n3. Testing alternative endpoints:');
  const altEndpoints = [
    `https://www.youtube.com/api/timedtext?v=${videoId}&lang=en&fmt=json3`,
    `https://www.youtube.com/api/timedtext?v=${videoId}&lang=en&fmt=srv3`,
    `https://www.youtube.com/api/timedtext?v=${videoId}&fmt=json3&tlang=en`
  ];
  
  for (const endpoint of altEndpoints) {
    try {
      console.log(`Testing: ${endpoint}`);
      const response = await fetch(endpoint);
      const text = await response.text();
      console.log(`  Status: ${response.status}, Length: ${text.length}`);
      
      if (text.length > 100) {
        console.log(`  Preview: ${text.substring(0, 100)}...`);
      }
    } catch (error) {
      console.log(`  Error: ${error.message}`);
    }
  }
}

// Run the test
testTranscriptFetching().catch(console.error);