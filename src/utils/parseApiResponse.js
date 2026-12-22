export const parseApiResponse = async (res) => {
  const rawText = await res.text();
  if (!rawText) return {};
  try {
    return JSON.parse(rawText);
  } catch {
    return {
      error: res.ok
        ? 'Unexpected response from server.'
        : `Server returned ${res.status} (${res.statusText || 'Error'}). Please check backend/database status.`
    };
  }
};
