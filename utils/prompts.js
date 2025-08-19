const fs = require('fs');
const path = require('path');

const prompts = {};
fs.readdirSync(path.join(__dirname, '../prompts')).forEach((file) => {
    const filePath = path.join(__dirname, '../prompts', file);
    const key = path.parse(file).name; // Use file name without extension as the key
    prompts[key] = fs.readFileSync(filePath, 'utf8'); // Store file content
});

module.exports = prompts;