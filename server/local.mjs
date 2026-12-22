import app from '../api/index.js';
import dbUtils from '../api/dbUtils.cjs';

const { loadEnvFiles, getMongoUri } = dbUtils;
loadEnvFiles();

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  const hasDb = Boolean(getMongoUri());
  console.log(`API server running on http://localhost:${PORT} (DB URI configured: ${hasDb})`);
});
