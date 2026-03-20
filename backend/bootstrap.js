#!/usr/bin/env node
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const backendDir = process.cwd();
const nodeModulesPath = path.join(backendDir, 'node_modules');

console.log('Backend directory:', backendDir);
console.log('Current working directory:', process.cwd());

// Check if node_modules exists
if (!fs.existsSync(nodeModulesPath)) {
  console.log('\n📦 node_modules not found. Installing dependencies...');
  try {
    execSync('npm install', { 
      cwd: backendDir,
      stdio: 'inherit'
    });
    console.log('✅ Dependencies installed successfully');
  } catch (error) {
    console.error('❌ Failed to install dependencies:', error.message);
    process.exit(1);
  }
} else {
  console.log('✅ node_modules already exists');
}

console.log('\n🚀 Starting server...');
try {
  execSync('npm run start', { 
    cwd: backendDir,
    stdio: 'inherit'
  });
} catch (error) {
  console.error('❌ Failed to start server:', error.message);
  process.exit(1);
}
