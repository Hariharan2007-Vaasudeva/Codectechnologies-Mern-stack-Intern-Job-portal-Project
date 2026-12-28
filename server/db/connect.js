import mongoose from 'mongoose';

let usingMongo = false;
let initialized = false;

export async function connectDatabase() {
  if (initialized) {
    return { mode: usingMongo ? 'mongodb' : 'embedded', dbName: usingMongo ? 'SGH-Tech' : null };
  }
  initialized = true;

  const uri = (process.env.MONGODB_URI || '').trim();
  if (!uri) {
    usingMongo = false;
    console.log('MONGODB_URI not set — using embedded MongoDB-compatible document store.');
    return { mode: 'embedded' };
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 6000,
      dbName: 'SGH-Tech',
    });
    usingMongo = true;
    console.log('Connected to MongoDB database "SGH-Tech" via Mongoose.');
    return { mode: 'mongodb', dbName: 'SGH-Tech' };
  } catch (err) {
    usingMongo = false;
    console.warn(
      'Could not connect to MONGODB_URI — falling back to embedded MongoDB-compatible store:',
      err instanceof Error ? err.message : String(err)
    );
    return { mode: 'embedded' };
  }
}

export function isUsingMongo() {
  return usingMongo && mongoose.connection.readyState === 1;
}
