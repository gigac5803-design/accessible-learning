const jwt = require("jsonwebtoken");

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim() === "") {
    throw new Error(
      "JWT_SECRET environment variable is not set. Configure it in server/.env."
    );
  }
  return secret;
}

function signAccessToken(user) {
  return jwt.sign(
    {
      userId: user.id,
      role: user.role
    },
    getJwtSecret(),
    { expiresIn: "1h" }
  );
}

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      error: "Authentication required. Provide a valid Bearer token."
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      error: "Authentication required. Token is missing."
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.user = {
      userId: decoded.userId,
      role: decoded.role
    };
    return next();
  } catch (err) {
    const message =
      err.name === "TokenExpiredError"
        ? "Session expired. Please log in again."
        : "Invalid authentication token.";
    return res.status(401).json({ error: message });
  }
}

function authorizeRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: "Authentication required."
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Forbidden. Requires one of the following roles: ${allowedRoles.join(", ")}.`
      });
    }

    return next();
  };
}

module.exports = {
  getJwtSecret,
  signAccessToken,
  authenticateToken,
  authorizeRole
};
