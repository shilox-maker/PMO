const { login, verify, changePassword, updateLanguage, heartbeat, logout } = require('./auth/local.controller');
const { loginAzure } = require('./auth/azure.controller');

module.exports = {
  login,
  verify,
  changePassword,
  updateLanguage,
  heartbeat,
  logout,
  loginAzure
};
