# 🚀 Installation Guide - YouTube AI Summarizer

## Quick Start Instructions

### Step 1: Load Extension in Chrome

1. **Open Chrome Browser**
   - Make sure you're using Chrome (version 88 or later)

2. **Go to Extensions Page**
   - Type `chrome://extensions/` in the address bar
   - OR click the three dots menu → More tools → Extensions

3. **Enable Developer Mode**
   - Toggle the "Developer mode" switch in the top-right corner
   - This allows loading unpacked extensions

4. **Load the Extension**
   - Click "Load unpacked" button
   - Navigate to and select the `build` folder from this project
   - Path: `/workspace/youtube-ai-summarizer/build/`

5. **Verify Installation**
   - You should see "YouTube AI Summarizer" in your extensions list
   - The extension icon should appear in your Chrome toolbar

### Step 2: Get OpenAI API Key

1. **Visit OpenAI Platform**
   - Go to https://platform.openai.com/api-keys
   - Sign up or log in to your account

2. **Create API Key**
   - Click "Create new secret key"
   - Give it a name (e.g., "YouTube Summarizer")
   - Copy the key (starts with `sk-`)
   - ⚠️ **Important**: Save this key securely - you won't see it again!

### Step 3: Configure Extension

1. **Open Extension Settings**
   - Click the extension icon in your toolbar
   - Click the gear/settings icon in the popup
   - OR right-click the extension icon → Options

2. **Enter API Key**
   - Paste your OpenAI API key in the "OpenAI API Key" field
   - Click "Test" to verify it works
   - Adjust other settings as desired
   - Click "Save Settings"

### Step 4: Test the Extension

1. **Go to YouTube**
   - Open any YouTube video in a new tab
   - Make sure the video has captions/subtitles available

2. **Summarize a Video**
   - Click the extension icon
   - You should see the video title and thumbnail
   - Click "Summarize Video"
   - Wait for the AI to process (10-30 seconds)
   - View your summary!

## 🔧 Troubleshooting

### Extension Won't Load
- Make sure you selected the `build` folder, not the root project folder
- Check that all icon files exist in `build/icons/`
- Refresh the extensions page and try again

### API Key Issues
- Verify your API key is correct (starts with `sk-`)
- Check you have credits in your OpenAI account
- Make sure the key has the right permissions

### No Video Detected
- Make sure you're on a YouTube video page
- Try refreshing the page and clicking the extension again
- Check that the URL contains a video ID

### Transcript Not Available
- Some videos don't have captions/transcripts
- Try a different video with auto-generated captions
- Live streams may not work immediately

## 📱 Usage Tips

### Keyboard Shortcuts
- `Ctrl+Shift+S` (Windows/Linux) or `Cmd+Shift+S` (Mac) to open popup

### Context Menu
- Right-click on any YouTube page → "Summarize this video"

### Side Panel (Optional)
- Enable in settings for a persistent summary panel
- Resizable and collapsible

### Best Practices
- Use videos with clear audio for better transcripts
- Educational/informational videos work best
- Check your OpenAI usage to manage costs

## 💰 Cost Information

- Uses OpenAI API (pay-per-use)
- Typical cost: $0.01-0.05 per video summary
- Longer videos cost more due to transcript length
- Summaries are cached to avoid re-processing

## 🆘 Need Help?

If you encounter issues:
1. Check the browser console for errors (F12 → Console)
2. Try disabling and re-enabling the extension
3. Clear the extension's cache in settings
4. Make sure your OpenAI account has available credits

## 🎉 You're Ready!

Once everything is set up, you can:
- Summarize any YouTube video instantly
- Get key points and timestamps
- Copy summaries to clipboard
- Customize output format and length
- Use keyboard shortcuts for quick access

Enjoy your AI-powered YouTube experience! 🚀