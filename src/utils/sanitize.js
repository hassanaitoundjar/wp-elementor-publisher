/**
 * Strips sensitive data (passwords, auth headers) from error output.
 * Ensures credentials are never leaked in logs or error messages.
 */

/**
 * Mask a password string, showing only the first 4 characters.
 * @param {string} password
 * @returns {string}
 */
export function maskPassword(password) {
  if (!password || password.length < 4) {
    return '****';
  }
  return password.substring(0, 4) + '*'.repeat(Math.min(password.length - 4, 20));
}

/**
 * Sanitize an axios error object before logging.
 * Removes Authorization headers and any credential fields.
 * @param {Error} error - Axios error or generic error
 * @returns {object} Safe error info for logging
 */
export function sanitizeError(error) {
  const safe = {
    message: error.message || 'Unknown error',
    code: error.code || null,
  };

  if (error.response) {
    safe.status = error.response.status;
    safe.statusText = error.response.statusText;
    safe.data = error.response.data;

    // Strip any auth info from response config
    if (error.response.config) {
      safe.url = error.response.config.url;
      safe.method = error.response.config.method;
      // Explicitly exclude headers
    }
  }

  return safe;
}

/**
 * Sanitize a config object for logging — remove any credential fields.
 * @param {object} config
 * @returns {object}
 */
export function sanitizeConfig(config) {
  const safe = { ...config };

  if (safe.wordpress) {
    safe.wordpress = { ...safe.wordpress };
    delete safe.wordpress.appPassword;
    delete safe.wordpress.password;
    if (safe.wordpress.username) {
      safe.wordpress.username = safe.wordpress.username.substring(0, 3) + '***';
    }
  }

  return safe;
}
