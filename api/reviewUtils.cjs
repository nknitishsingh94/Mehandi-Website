const ALLOWED_OCCASIONS = new Set([
  'Bridal Mehandi',
  '5-Person Combo',
  'Arabic Mehandi',
  'Engagement & Party',
  'Festival / Other'
]);

const validateReviewPayload = (body = {}) => {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const rawOccasion = typeof body.occasion === 'string' ? body.occasion.trim() : '';
  const occasion = ALLOWED_OCCASIONS.has(rawOccasion) ? rawOccasion : 'Bridal Mehandi';
  const ratingNum = Number(body.rating);

  if (name.length < 2 || name.length > 80) {
    return { error: 'Please enter your name (2 to 80 characters).' };
  }
  if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
    return { error: 'Please select a star rating between 1 and 5.' };
  }
  if (message.length < 5 || message.length > 500) {
    return { error: 'Please write a review message (5 to 500 characters).' };
  }

  return {
    name,
    occasion,
    rating: ratingNum,
    message
  };
};

module.exports = {
  ALLOWED_OCCASIONS,
  validateReviewPayload
};
