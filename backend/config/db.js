const dns = require('dns');
const mongoose = require('mongoose');

/**
 * Connect to MongoDB, falling back to public DNS servers if Windows/c-ares
 * defaults to loopback or refuses SRV record lookups for mongodb+srv:// URIs.
 * @param {string} uri
 */
async function connectDatabase(uri) {
  if (!uri) {
    throw new Error('MONGO_URI environment variable is not configured');
  }

  const servers = dns.getServers();
  if (servers.length === 0 || servers.every((s) => s === '127.0.0.1' || s === '::1')) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }

  try {
    await mongoose.connect(uri);
  } catch (err) {
    if (err.code === 'ECONNREFUSED' && err.syscall === 'querySrv') {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      await mongoose.connect(uri);
    } else {
      throw err;
    }
  }
}

module.exports = { connectDatabase };
