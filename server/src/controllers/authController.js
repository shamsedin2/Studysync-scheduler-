const asyncHandler = require('../utils/asyncHandler');

/**
 * Controller layer (the "C" in MVC).
 * Controllers only translate HTTP ↔ service calls: read the request, call the
 * service, pick a status code. No business rules live here.
 */
function createAuthController(authService) {
  return {
    register: asyncHandler(async (req, res) => {
      const { name, email, password } = req.body;
      const result = await authService.register({ name, email, password });
      res.status(201).json(result);
    }),

    login: asyncHandler(async (req, res) => {
      const { email, password } = req.body;
      const result = await authService.login({ email, password });
      res.json(result);
    }),

    me: asyncHandler(async (req, res) => {
      const user = await authService.getProfile(req.user.id);
      res.json({ user });
    }),

    updateMe: asyncHandler(async (req, res) => {
      const user = await authService.updateProfile(req.user.id, req.body);
      res.json({ user });
    }),
  };
}

module.exports = { createAuthController };
