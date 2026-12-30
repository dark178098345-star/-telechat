const path = require('node:path');

// Use the real packaged images under a Pages-style subdirectory, never the network.
module.exports = async page => {
  await page.route('**/assets/emoji-fluent/*.{png,webp}', route => {
    const name = path.basename(new URL(route.request().url()).pathname);
    return route.fulfill({ path: path.join(__dirname, '../assets/emoji-fluent', name) });
  });
};
