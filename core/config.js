require('dotenv').config();
const path = require('path');

const config = {
  port: parseInt(process.env.PORT, 10) || 3000,
  env: process.env.NODE_ENV || 'development',
  appName: process.env.APP_NAME || 'The Signal Engine',
  baseUrl: process.env.BASE_URL || 'http://localhost:3000',

  // Layer 1: Intelligence
  firecrawlApiKey: process.env.FIRECRAWL_API_KEY || '',
  apifyApiToken: process.env.APIFY_API_TOKEN || '',

  // Layer 3: Capture & CRM
  hunterApiKey: process.env.HUNTER_API_KEY || '',
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  resendApiKey: process.env.RESEND_API_KEY || '',
  resendFromEmail: process.env.RESEND_FROM_EMAIL || 'notifications@thesignalengine.internal',
  airtableApiKey: process.env.AIRTABLE_API_KEY || '',
  airtableBaseId: process.env.AIRTABLE_BASE_ID || '',
  beehiivApiKey: process.env.BEEHIIV_API_KEY || '',
  beehiivPublicationId: process.env.BEEHIIV_PUBLICATION_ID || '',
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || 'sk_test_mock_signal_engine_demo',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || 'whsec_mock_signal_engine_secret',

  // Layer 4: Memory
  pineconeApiKey: process.env.PINECONE_API_KEY || '',
  pineconeEnvironment: process.env.PINECONE_ENVIRONMENT || 'us-east-1-aws',
  pineconeIndexName: process.env.PINECONE_INDEX_NAME || 'signal-engine-memory',
  vaultPath: path.resolve(__dirname, '../layer4_memory/vault'),

  // Layer 5: Hermes Agent, Ollama & n8n
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramAllowedUserId: process.env.TELEGRAM_ALLOWED_USER_ID || '',
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
  ollamaModel: process.env.OLLAMA_MODEL || 'hermes3',
  n8nWebhookUrl: process.env.N8N_WEBHOOK_URL || '',

  // Layer 6: Governance & Spend Caps ($)
  spendCaps: {
    firecrawl: parseFloat(process.env.SPEND_CAP_FIRECRAWL_DOLLARS) || 0.00,
    apify: parseFloat(process.env.SPEND_CAP_APIFY_DOLLARS) || 0.00,
    resend: parseFloat(process.env.SPEND_CAP_RESEND_DOLLARS) || 0.00,
    hunter: parseFloat(process.env.SPEND_CAP_HUNTER_DOLLARS) || 0.00,
  },
  rateLimitPerMinute: parseInt(process.env.RATE_LIMIT_REQUESTS_PER_MINUTE, 10) || 60,
  enforcePromptSanitization: process.env.ENFORCE_PROMPT_SANITIZATION !== 'false',
  auditLogFile: path.resolve(__dirname, '../logs/audit.jsonl'),
  dbFilePath: path.resolve(__dirname, '../data/local_db.json'),

  // Free Tier Mode Detection
  isFreeTierMode: {
    firecrawl: !process.env.FIRECRAWL_API_KEY,
    apify: !process.env.APIFY_API_TOKEN,
    hunter: !process.env.HUNTER_API_KEY,
    supabase: !process.env.SUPABASE_URL,
    resend: !process.env.RESEND_API_KEY,
    pinecone: !process.env.PINECONE_API_KEY,
    telegram: !process.env.TELEGRAM_BOT_TOKEN,
    stripe: !process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY.startsWith('sk_test_mock'),
  }
};

module.exports = config;
