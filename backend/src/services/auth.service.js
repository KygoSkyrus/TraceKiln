const bcrypt = require('bcryptjs');
const userRepository = require('../repositories/user.repository');
const ApiError = require('../utils/ApiError');
const { signToken } = require('../config/jwt');

const BCRYPT_ROUNDS = 10;

async function register({ name, email, password }) {
  const existing = await userRepository.findByEmailWithHash(email);
  if (existing) throw ApiError.conflict('An account with this email already exists');

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  // self registration can never choose a role
  const user = await userRepository.create({ name, email, passwordHash, role: 'tester' });
  return { user, token: signToken(user) };
}

async function login({ email, password }) {
  const user = await userRepository.findByEmailWithHash(email);
  // hash a dummy value when the user does not exist to keep timing similar
  const hash = user ? user.password_hash : '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidin';
  const matches = await bcrypt.compare(password, hash);
  if (!user || !matches) throw ApiError.unauthorized('Invalid email or password');
  if (!user.is_active) throw ApiError.forbidden('This account has been deactivated');

  const publicUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    is_active: user.is_active,
    created_at: user.created_at,
  };
  return { user: publicUser, token: signToken(publicUser) };
}

async function me(userId) {
  const user = await userRepository.findById(userId);
  if (!user) throw ApiError.notFound('User not found');
  return user;
}

module.exports = { register, login, me };
