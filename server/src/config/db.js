const mongoose = require('mongoose');

/**
 * Opens the Mongoose connection to MongoDB Atlas.
 * Kept separate from app.js so the Express app can be created (and tested)
 * without a live database.
 */
async function connectDatabase(uri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log(`MongoDB connected: ${mongoose.connection.host}`);
  return mongoose.connection;
}

async function disconnectDatabase() {
  await mongoose.disconnect();
}

module.exports = { connectDatabase, disconnectDatabase };
