const { handleSections } = require('../../server/assistantCore');

module.exports = function handler(req, res) {
  return handleSections(req, res);
};
