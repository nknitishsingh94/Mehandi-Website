const fs = require('fs');
const path = require('path');
const dns = require('dns');
const dotenv = require('dotenv');

let envLoaded = false;

const loadEnvFiles = (baseDir) => {
  if (envLoaded) return;
  envLoaded = true;

  const rootDir = baseDir || path.resolve(__dirname, '..');
  const candidates = [
    path.join(rootDir, '.env.local'),
    path.join(rootDir, '.env'),
    path.join(rootDir, 'server', '.env'),
    path.join(process.cwd(), '.env'),
    path.join(process.cwd(), 'server', '.env')
  ];

  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        dotenv.config({ path: filePath, quiet: true });
      }
    } catch {
      // Ignore inaccessible candidate paths
    }
  }
};

const getMongoUri = () =>
  (
    process.env.MONGODB_URI ||
    process.env.MONGO_URI ||
    process.env.MONGODB_URL ||
    process.env.DATABASE_URL ||
    ''
  ).trim();

const connectMongoose = async (mongoose, baseDir) => {
  loadEnvFiles(baseDir);

  if (mongoose.connection.readyState === 1) {
    return { connected: true };
  }

  const uri = getMongoUri();
  if (!uri) {
    return {
      connected: false,
      reason: 'missing_uri',
      error: 'Database not configured. Set MONGODB_URI (or MONGO_URI) in environment variables.'
    };
  }

  try {
    if (mongoose.connection.readyState === 2 && mongoose.connection.asPromise) {
      await mongoose.connection.asPromise();
      if (mongoose.connection.readyState === 1) {
        return { connected: true };
      }
    }

    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 4500
    });
    return { connected: mongoose.connection.readyState === 1 };
  } catch (err) {
    if (uri.startsWith('mongodb+srv://') && /querySrv/i.test(err.message || '')) {
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        await mongoose.connect(uri, {
          serverSelectionTimeoutMS: 3500
        });
        return { connected: mongoose.connection.readyState === 1 };
      } catch (retryErr) {
        console.error('DB Connection Retry Error:', retryErr.message);
        return {
          connected: false,
          reason: 'connection_failed',
          error: `Database connection failed: ${retryErr.message}`
        };
      }
    }
    console.error('DB Connection Error:', err.message);
    return {
      connected: false,
      reason: 'connection_failed',
      error: `Database connection failed: ${err.message}`
    };
  }
};

module.exports = {
  loadEnvFiles,
  getMongoUri,
  connectMongoose
};
