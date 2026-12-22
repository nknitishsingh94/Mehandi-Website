const fs = require('fs');
const path = require('path');
const dns = require('dns');
const dotenv = require('dotenv');

let envLoaded = false;
let lastFailure = null;
const FAILURE_COOLDOWN_MS = 15000;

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

const withHardTimeout = (promise, ms, label) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(label || `Connection timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });

const tryConnect = async (mongoose, uri, timeoutMs) => {
  try {
    await withHardTimeout(
      mongoose.connect(uri, {
        serverSelectionTimeoutMS: timeoutMs,
        connectTimeoutMS: timeoutMs
      }),
      timeoutMs + 500,
      `Database connection timed out after ${timeoutMs}ms`
    );
    return { connected: mongoose.connection.readyState === 1 };
  } catch (err) {
    if (mongoose.connection.readyState === 2) {
      mongoose.disconnect().catch(() => {});
    }
    throw err;
  }
};

const connectMongoose = async (mongoose, baseDir) => {
  loadEnvFiles(baseDir);

  if (mongoose.connection.readyState === 1) {
    lastFailure = null;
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

  if (
    lastFailure &&
    lastFailure.uri === uri &&
    Date.now() - lastFailure.at < FAILURE_COOLDOWN_MS
  ) {
    return lastFailure.result;
  }

  try {
    if (mongoose.connection.readyState === 2 && mongoose.connection.asPromise) {
      await withHardTimeout(mongoose.connection.asPromise(), 4000);
      if (mongoose.connection.readyState === 1) {
        lastFailure = null;
        return { connected: true };
      }
    }

    const res = await tryConnect(mongoose, uri, 4000);
    lastFailure = null;
    return res;
  } catch (err) {
    if (uri.startsWith('mongodb+srv://') && /querySrv/i.test(err.message || '')) {
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        const retryRes = await tryConnect(mongoose, uri, 3000);
        lastFailure = null;
        return retryRes;
      } catch (retryErr) {
        console.error('DB Connection Retry Error:', retryErr.message);
        const failResult = {
          connected: false,
          reason: 'connection_failed',
          error: `Database connection failed: ${retryErr.message}`
        };
        lastFailure = { uri, at: Date.now(), result: failResult };
        return failResult;
      }
    }
    console.error('DB Connection Error:', err.message);
    const failResult = {
      connected: false,
      reason: 'connection_failed',
      error: `Database connection failed: ${err.message}`
    };
    lastFailure = { uri, at: Date.now(), result: failResult };
    return failResult;
  }
};

module.exports = {
  loadEnvFiles,
  getMongoUri,
  connectMongoose
};
