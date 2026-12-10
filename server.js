'use strict';
// Compatibility entry point for Vercel and local development.
const handler = require('./backend/server');
module.exports = handler;
if (!process.env.VERCEL && require.main === module) handler.start();
