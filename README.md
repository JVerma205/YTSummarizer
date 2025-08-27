# YouTube AI Summarizer Chrome Extension

A powerful Chrome extension that uses OpenAI's API to automatically generate concise summaries of YouTube videos. Get key insights without watching entire videos!

## 🚀 Features

### Core Features
- **Smart Video Detection** - Automatically detects YouTube videos (regular videos, Shorts, Lives)
- **AI-Powered Summarization** - Uses OpenAI GPT models to create intelligent summaries
- **Transcript Fetching** - Extracts captions and auto-generated transcripts
- **Multi-Language Support** - Works with videos in multiple languages
- **Intelligent Caching** - Avoids re-processing the same videos
- **Context Menu Integration** - Right-click to summarize any YouTube video
- **Keyboard Shortcuts** - Quick access with Ctrl+Shift+S

### Summary Features
- **Key Points Extraction** - Bullet-point highlights of main topics
- **Timestamped Navigation** - Click timestamps to jump to specific moments
- **Multiple Summary Styles** - Brief, detailed, or bullet-point formats
- **Copy & Share** - Easy copying of summaries to clipboard
- **Progress Tracking** - Real-time status updates during processing

### Advanced Features
- **Side Panel** - Optional collapsible panel for continuous viewing
- **Auto-Summarization** - Automatically process videos on page load
- **Custom Settings** - Configurable AI models, summary length, and behavior
- **Privacy-First** - All data stored locally, API key never shared
- **Error Handling** - Graceful handling of restricted or unavailable content

## 📋 Requirements

- Chrome browser (version 88+)
- OpenAI API key ([Get one here](https://platform.openai.com/api-keys))
- Internet connection for API calls

## 🛠 Installation

### From Chrome Web Store (Recommended)
1. Visit the [Chrome Web Store page](#) (coming soon)
2. Click "Add to Chrome"
3. Follow the installation prompts

### Manual Installation (Development)
1. Download or clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension folder
5. The extension will appear in your toolbar

## ⚙️ Setup

1. **Get OpenAI API Key**
   - Visit [OpenAI Platform](https://platform.openai.com/api-keys)
   - Create an account and generate an API key
   - Copy the key (starts with `sk-`)

2. **Configure Extension**
   - Click the extension icon in your toolbar
   - Click the settings gear icon
   - Paste your API key in the "OpenAI API Key" field
   - Click "Test" to verify the key works
   - Adjust other settings as desired
   - Click "Save Settings"

3. **Start Summarizing**
   - Navigate to any YouTube video
   - Click the extension icon
   - Click "Summarize Video"
   - Wait for the AI to process the transcript
   - View your summary with key points and timestamps!

## 🎯 Usage

### Basic Usage
1. **Open a YouTube video** in any tab
2. **Click the extension icon** in your toolbar
3. **Click "Summarize Video"** button
4. **Wait for processing** (usually 10-30 seconds)
5. **View the summary** in organized sections

### Advanced Usage
- **Context Menu**: Right-click on any YouTube page → "Summarize this video"
- **Keyboard Shortcut**: Press `Ctrl+Shift+S` (or `Cmd+Shift+S` on Mac)
- **Side Panel**: Enable in settings for a persistent summary panel
- **Auto-Summarize**: Enable to automatically process videos when you visit them

### Summary Sections
- **Brief Summary**: Quick overview of the video content
- **Key Points**: Bullet-point highlights of main topics
- **Timestamps**: Clickable links to specific moments in the video

## 🔧 Technical Architecture

### File Structure
```
youtube-ai-summarizer/
├── manifest.json          # Extension configuration
├── background.js          # Service worker for API calls
├── popup.html/css/js      # Main popup interface
├── content.js/css         # YouTube page integration
├── options.html/css/js    # Settings page
├── icons/                 # Extension icons
├── build.js              # Build and packaging script
└── package.json          # Node.js dependencies
```

### Key Components

1. **Background Service Worker** (`background.js`)
   - Handles OpenAI API communication
   - Manages transcript fetching from YouTube
   - Implements caching and storage
   - Routes messages between components

2. **Popup Interface** (`popup.html/js/css`)
   - Main user interface
   - Video detection and display
   - Summary presentation with tabs
   - Progress tracking and error handling

3. **Content Script** (`content.js/css`)
   - Runs on YouTube pages
   - Extracts video metadata
   - Optional side panel functionality
   - URL change detection

4. **Options Page** (`options.html/js/css`)
   - Settings management
   - API key configuration
   - Behavior customization
   - Storage management

### Communication Flow
```
Popup ←→ Background Service Worker ←→ Content Script
   ↓              ↓                        ↓
Storage API   OpenAI API              YouTube Page
```

### Data Flow
1. **Video Detection**: Content script detects YouTube video URL
2. **Transcript Fetching**: Background worker fetches captions via YouTube API
3. **AI Processing**: Transcript sent to OpenAI for summarization
4. **Caching**: Results cached locally to avoid re-processing
5. **Display**: Summary shown in popup with interactive elements

## 🔒 Privacy & Security

- **Local Storage**: All data stored locally on your device
- **API Key Security**: Your OpenAI API key is stored locally and never transmitted to third parties
- **No Tracking**: No user analytics or tracking
- **Minimal Permissions**: Only requests necessary permissions for YouTube integration
- **Open Source**: Full source code available for review

## ⚡ Performance

- **Smart Caching**: Summaries cached for 24 hours to avoid re-processing
- **Efficient API Usage**: Transcript chunking to optimize token usage
- **Background Processing**: Non-blocking operations don't interfere with browsing
- **Error Recovery**: Automatic retry logic for failed requests

## 🛠 Development

### Prerequisites
- Node.js 14+
- Chrome browser
- OpenAI API key for testing

### Setup
```bash
# Clone the repository
git clone https://github.com/your-username/youtube-ai-summarizer.git
cd youtube-ai-summarizer

# Install dependencies
npm install

# Build the extension
npm run build

# Start development with file watching
npm run watch
```

### Build Commands
- `npm run build` - Build extension for production
- `npm run serve` - Build and show loading instructions
- `npm run watch` - Build and watch for file changes
- `npm run package` - Create distributable ZIP file

### Loading for Development
1. Run `npm run build`
2. Open Chrome → `chrome://extensions/`
3. Enable "Developer mode"
4. Click "Load unpacked"
5. Select the `build/` folder

## 📦 Distribution

### Creating a Package
```bash
npm run package
```
This creates a `youtube-ai-summarizer.zip` file in the `dist/` folder ready for Chrome Web Store submission.

### Chrome Web Store Submission
1. Create a [Chrome Web Store Developer account](https://chrome.google.com/webstore/devconsole/)
2. Pay the one-time $5 registration fee
3. Upload the ZIP file
4. Fill out the store listing details
5. Submit for review

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guidelines](CONTRIBUTING.md) for details.

### Areas for Contribution
- UI/UX improvements
- Additional AI model support
- Internationalization
- Performance optimizations
- Bug fixes and testing

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **Issues**: [GitHub Issues](https://github.com/your-username/youtube-ai-summarizer/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-username/youtube-ai-summarizer/discussions)
- **Email**: support@youtubeaisummarizer.com

## 🔄 Changelog

### Version 1.0.0
- Initial release
- Core summarization functionality
- OpenAI GPT-3.5/GPT-4 support
- Multi-language transcript support
- Caching system
- Context menu integration
- Keyboard shortcuts
- Comprehensive settings page

## 🙏 Acknowledgments

- OpenAI for providing the GPT API
- YouTube for the timedtext API
- Chrome Extensions team for the platform
- Contributors and beta testers

## ⚠️ Disclaimer

This extension is not affiliated with YouTube or Google. It uses publicly available APIs and follows all terms of service. Users are responsible for their own OpenAI API usage and costs.