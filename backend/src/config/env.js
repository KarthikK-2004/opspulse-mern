import dotenv from 'dotenv';

dotenv.config();

const isTest = process.env.NODE_ENV === 'test';

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: isTest
    ? process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/opspulse_test'
    : process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/opspulse',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
};
