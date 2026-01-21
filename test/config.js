module.exports = {
  cloudFunctionUrl: 'http://34.135.107.149/latest_voxer_messages.php',
  token: 'Q2k0bkV5RzE4cFI3UTYzZlFwQ2k0bkV5RzE4cFI3UTYzZlFw',
  get fullUrl() {
    return this.cloudFunctionUrl + '?token=' + this.token;
  }
};
