const { handleChat } = require('../../server/assistantCore');

module.exports = function handler(req, res) {
  return handleChat(req, res);
};
