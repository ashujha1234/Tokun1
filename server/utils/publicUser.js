// The user record as it may leave the server, to the user themself.
//
// Login, signup and /api/quota returned the raw document, which carried the
// OTP hash and lockout counters, tokenVersion (session revocation) and the
// user's Google refresh token (offline calendar access). The client reads plan,
// quota, org and profile fields off this object, so it keeps everything except
// these.
const SECRET_USER_FIELDS = [
  "otpHash",
  "otpExpiresAt",
  "otpAttempts",
  "lockedUntil",
  "lastOtpSentAt",
  "tokenVersion",
  "googleRefreshToken",
  "googleAccessToken",
  "passwordHash",
  "password",
];

function publicUser(user) {
  if (!user) return user;
  const obj = typeof user.toObject === "function" ? user.toObject() : { ...user };
  for (const field of SECRET_USER_FIELDS) delete obj[field];
  return obj;
}

module.exports = { publicUser, SECRET_USER_FIELDS };
