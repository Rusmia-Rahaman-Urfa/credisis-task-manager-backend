import catchAsync from '../utils/catchAsync.js';
import sendResponse from '../utils/sendResponse.js';
import * as authService from '../services/auth.service.js';

export const register = catchAsync(async (req, res) => {
  const data = await authService.register(req.body);
  sendResponse(res, {
    statusCode: 201,
    message: 'Registration successful',
    data,
  });
});

export const login = catchAsync(async (req, res) => {
  const data = await authService.login(req.body);
  sendResponse(res, { statusCode: 200, message: 'Login successful', data });
});

export const logout = catchAsync(async (req, res) => {
  await authService.logout(req.auth, req.body?.refreshToken);
  sendResponse(res, { statusCode: 200, message: 'Logout successful' });
});

export const me = catchAsync(async (req, res) => {
  const { _id, name, email, phone_number } = req.user;
  sendResponse(res, {
    statusCode: 200,
    message: 'Profile fetched',
    data: { id: _id, name, email, phone_number },
  });
});
