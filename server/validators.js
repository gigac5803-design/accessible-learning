const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

function parsePositiveIntId(rawId) {
  if (typeof rawId === "number" && Number.isInteger(rawId) && rawId > 0) {
    return rawId;
  }
  if (typeof rawId === "string" && /^\d+$/.test(rawId.trim())) {
    const parsed = Number(rawId.trim());
    if (Number.isSafeInteger(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return null;
}

function validateRegisterInput(body) {
  if (!body || typeof body !== "object") {
    return { error: "Invalid request body." };
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!username || username.length < 2 || username.length > 50) {
    return { error: "Username is required and must be between 2 and 50 characters." };
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    return { error: "A valid email address is required." };
  }

  if (!STRONG_PASSWORD_REGEX.test(password)) {
    return {
      error:
        "Password must be at least 8 characters and include uppercase, lowercase, and a number."
    };
  }

  return {
    data: {
      username,
      email,
      password
    }
  };
}

function validateLoginInput(body) {
  if (!body || typeof body !== "object") {
    return { error: "Invalid request body." };
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !EMAIL_REGEX.test(email)) {
    return { error: "A valid email address is required." };
  }

  if (!password) {
    return { error: "Password is required." };
  }

  return {
    data: {
      email,
      password
    }
  };
}

function validateCreateResource(body) {
  if (!body || typeof body !== "object") {
    return { error: "Invalid request body." };
  }

  if (typeof body.title !== "string" || body.title.trim() === "") {
    return { error: "Title is required." };
  }

  const title = body.title.trim();
  if (title.length > 255) {
    return { error: "Title must be at most 255 characters." };
  }

  const category =
    typeof body.category === "string" && body.category.trim() !== ""
      ? body.category.trim()
      : "General";

  if (category.length > 100) {
    return { error: "Category must be at most 100 characters." };
  }

  const description =
    typeof body.description === "string" && body.description.trim() !== ""
      ? body.description.trim()
      : "No description provided.";

  return {
    data: {
      title,
      category,
      description
    }
  };
}

function validateUpdateResource(body) {
  if (!body || typeof body !== "object") {
    return { error: "Invalid request body." };
  }

  const updates = {};

  if (body.title !== undefined) {
    if (typeof body.title !== "string" || body.title.trim() === "") {
      return { error: "Title must be a non-empty string." };
    }
    if (body.title.trim().length > 255) {
      return { error: "Title must be at most 255 characters." };
    }
    updates.title = body.title.trim();
  }

  if (body.category !== undefined) {
    if (typeof body.category !== "string" || body.category.trim() === "") {
      return { error: "Category must be a non-empty string." };
    }
    if (body.category.trim().length > 100) {
      return { error: "Category must be at most 100 characters." };
    }
    updates.category = body.category.trim();
  }

  if (body.description !== undefined) {
    if (typeof body.description !== "string" || body.description.trim() === "") {
      return { error: "Description must be a non-empty string." };
    }
    updates.description = body.description.trim();
  }

  if (Object.keys(updates).length === 0) {
    return {
      error: "Provide at least one field to update (title, category, or description)."
    };
  }

  return { updates };
}

module.exports = {
  parsePositiveIntId,
  validateRegisterInput,
  validateLoginInput,
  validateCreateResource,
  validateUpdateResource
};
