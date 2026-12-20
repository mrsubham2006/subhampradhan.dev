const { handleTts } = require('../../server/assistantCore');

module.exports = function handler(req, res) {
  return handleTts(req, res);
};
