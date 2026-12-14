const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src');
const distDir = path.join(rootDir, 'dist');

function collectJsFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectJsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      files.push(fullPath);
    }
  }
  return files;
}

function build() {
  const jsFiles = collectJsFiles(srcDir);
  if (jsFiles.length === 0) {
    throw new Error('No JavaScript files found in src/');
  }

  for (const file of jsFiles) {
    execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  }

  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  const targets = ['src', 'public', 'package.json'];
  for (const target of targets) {
    fs.cpSync(path.join(rootDir, target), path.join(distDir, target), { recursive: true });
  }

  console.log(`Build succeeded: checked ${jsFiles.length} JS file(s), copied ${targets.join(', ')} to dist/`);
}

try {
  build();
} catch (err) {
  console.error('Build failed:', err.message);
  process.exit(1);
}
