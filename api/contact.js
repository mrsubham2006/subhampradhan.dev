const { handleContact } = require('../server/contactCore');

module.exports = function handler(req, res) {
  return handleContact(req, res);
};
