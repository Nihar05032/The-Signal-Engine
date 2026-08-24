const fs = require('fs');
const path = require('path');
const logger = require('../core/logger');

class VercelDeployManager {
  static generateVercelConfig() {
    const vercelJson = {
      version: 2,
      name: 'the-signal-engine',
      builds: [
        {
          src: 'server.js',
          use: '@vercel/node'
        }
      ],
      routes: [
        {
          src: '/(.*)',
          dest: 'server.js'
        }
      ],
      env: {
        NODE_ENV: 'production'
      }
    };

    const targetPath = path.resolve(__dirname, '../vercel.json');
    fs.writeFileSync(targetPath, JSON.stringify(vercelJson, null, 2), 'utf-8');
    logger.info('BUILDER', 'VERCEL_CONFIG_GENERATED', { targetPath });
    return vercelJson;
  }

  static checkBuildHealth() {
    const checks = {
      serverExists: fs.existsSync(path.resolve(__dirname, '../server.js')),
      publicDirExists: fs.existsSync(path.resolve(__dirname, '../public')),
      indexHtmlExists: fs.existsSync(path.resolve(__dirname, '../public/index.html')),
      packageJsonValid: fs.existsSync(path.resolve(__dirname, '../package.json')),
      envExampleConfigured: fs.existsSync(path.resolve(__dirname, '../.env.example'))
    };

    const allPassed = Object.values(checks).every(Boolean);
    logger.info('BUILDER', 'BUILD_HEALTH_CHECK', { allPassed, checks });
    return { allPassed, checks, readyForDeploy: allPassed };
  }
}

module.exports = VercelDeployManager;
