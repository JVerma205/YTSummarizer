// Build Script - Creates a packaged extension for distribution

const fs = require('fs');
const path = require('path');
const archiver = require('archiver');

class ExtensionBuilder {
  constructor() {
    this.sourceDir = __dirname;
    this.buildDir = path.join(__dirname, 'build');
    this.distDir = path.join(__dirname, 'dist');
    
    this.filesToInclude = [
      'manifest.json',
      'background.js',
      'popup.html',
      'popup.css',
      'popup.js',
      'content.js',
      'content.css',
      'options.html',
      'options.css',
      'options.js',
      'icons/'
    ];
    
    this.filesToExclude = [
      'node_modules/',
      'build/',
      'dist/',
      '.git/',
      '.gitignore',
      'build.js',
      'package.json',
      'package-lock.json',
      'README.md',
      '*.md'
    ];
  }

  async build() {
    console.log('🚀 Building YouTube AI Summarizer extension...');
    
    try {
      // Clean and create directories
      await this.cleanDirectories();
      await this.createDirectories();
      
      // Copy files
      await this.copyFiles();
      
      // Validate manifest
      await this.validateManifest();
      
      // Create ZIP package
      await this.createPackage();
      
      console.log('✅ Build completed successfully!');
      console.log(`📦 Package created: ${path.join(this.distDir, 'youtube-ai-summarizer.zip')}`);
      console.log(`📁 Build directory: ${this.buildDir}`);
      
    } catch (error) {
      console.error('❌ Build failed:', error);
      process.exit(1);
    }
  }

  async cleanDirectories() {
    console.log('🧹 Cleaning build directories...');
    
    if (fs.existsSync(this.buildDir)) {
      fs.rmSync(this.buildDir, { recursive: true, force: true });
    }
    
    if (fs.existsSync(this.distDir)) {
      fs.rmSync(this.distDir, { recursive: true, force: true });
    }
  }

  async createDirectories() {
    console.log('📁 Creating directories...');
    
    fs.mkdirSync(this.buildDir, { recursive: true });
    fs.mkdirSync(this.distDir, { recursive: true });
  }

  async copyFiles() {
    console.log('📋 Copying files...');
    
    for (const file of this.filesToInclude) {
      const sourcePath = path.join(this.sourceDir, file);
      const destPath = path.join(this.buildDir, file);
      
      if (fs.existsSync(sourcePath)) {
        const stat = fs.statSync(sourcePath);
        
        if (stat.isDirectory()) {
          this.copyDirectory(sourcePath, destPath);
        } else {
          this.copyFile(sourcePath, destPath);
        }
      } else {
        console.warn(`⚠️  File not found: ${file}`);
      }
    }
  }

  copyFile(source, dest) {
    const destDir = path.dirname(dest);
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }
    
    fs.copyFileSync(source, dest);
    console.log(`   ✓ ${path.relative(this.sourceDir, source)}`);
  }

  copyDirectory(source, dest) {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    
    const files = fs.readdirSync(source);
    
    for (const file of files) {
      const sourcePath = path.join(source, file);
      const destPath = path.join(dest, file);
      const stat = fs.statSync(sourcePath);
      
      if (stat.isDirectory()) {
        this.copyDirectory(sourcePath, destPath);
      } else {
        this.copyFile(sourcePath, destPath);
      }
    }
  }

  async validateManifest() {
    console.log('🔍 Validating manifest...');
    
    const manifestPath = path.join(this.buildDir, 'manifest.json');
    
    if (!fs.existsSync(manifestPath)) {
      throw new Error('manifest.json not found in build directory');
    }
    
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      
      // Check required fields
      const requiredFields = ['manifest_version', 'name', 'version'];
      for (const field of requiredFields) {
        if (!manifest[field]) {
          throw new Error(`Missing required field in manifest: ${field}`);
        }
      }
      
      // Check manifest version
      if (manifest.manifest_version !== 3) {
        console.warn('⚠️  This extension uses Manifest V3');
      }
      
      // Check permissions
      if (!manifest.permissions || !Array.isArray(manifest.permissions)) {
        console.warn('⚠️  No permissions defined in manifest');
      }
      
      console.log(`   ✓ Manifest valid (v${manifest.version})`);
      
    } catch (error) {
      throw new Error(`Invalid manifest.json: ${error.message}`);
    }
  }

  async createPackage() {
    console.log('📦 Creating ZIP package...');
    
    const zipPath = path.join(this.distDir, 'youtube-ai-summarizer.zip');
    const output = fs.createWriteStream(zipPath);
    const archive = archiver('zip', { zlib: { level: 9 } });
    
    return new Promise((resolve, reject) => {
      output.on('close', () => {
        const sizeInMB = (archive.pointer() / 1024 / 1024).toFixed(2);
        console.log(`   ✓ Package created (${sizeInMB} MB)`);
        resolve();
      });
      
      archive.on('error', reject);
      archive.pipe(output);
      
      // Add all files from build directory
      archive.directory(this.buildDir, false);
      archive.finalize();
    });
  }

  // Development server for testing
  async serve() {
    console.log('🔧 Starting development server...');
    console.log('📝 Instructions:');
    console.log('   1. Open Chrome and go to chrome://extensions/');
    console.log('   2. Enable "Developer mode"');
    console.log('   3. Click "Load unpacked"');
    console.log(`   4. Select the folder: ${this.buildDir}`);
    console.log('   5. The extension will be loaded for testing');
    
    // Watch for file changes in development
    if (process.argv.includes('--watch')) {
      console.log('👀 Watching for file changes...');
      
      const chokidar = require('chokidar');
      const watcher = chokidar.watch(this.filesToInclude, {
        ignored: /(^|[\/\\])\../, // ignore dotfiles
        persistent: true
      });
      
      watcher.on('change', async (filePath) => {
        console.log(`📝 File changed: ${filePath}`);
        await this.copyFiles();
        console.log('🔄 Build updated');
      });
    }
  }
}

// CLI interface
async function main() {
  const builder = new ExtensionBuilder();
  const command = process.argv[2];
  
  switch (command) {
    case 'build':
      await builder.build();
      break;
      
    case 'serve':
      await builder.build();
      await builder.serve();
      break;
      
    case 'watch':
      await builder.build();
      process.argv.push('--watch');
      await builder.serve();
      break;
      
    default:
      console.log('YouTube AI Summarizer Build Tool');
      console.log('');
      console.log('Usage:');
      console.log('  node build.js build   - Build the extension');
      console.log('  node build.js serve   - Build and show loading instructions');
      console.log('  node build.js watch   - Build and watch for changes');
      console.log('');
      console.log('Output:');
      console.log('  build/                - Unpacked extension for development');
      console.log('  dist/                 - Packaged extension for distribution');
      break;
  }
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = ExtensionBuilder;