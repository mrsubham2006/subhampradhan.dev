const { handleStatus } = require('../../server/assistantCore');

module.exports = function handler(req, res) {
  return handleStatus(req, res, { liveWsSupported: false });
};
