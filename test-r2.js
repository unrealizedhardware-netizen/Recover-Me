// test-r2.js - Test Cloudflare R2 connection
require('dotenv').config();

const { S3Client, ListBucketsCommand } = require('@aws-sdk/client-s3');

const client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.EXPO_PUBLIC_R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.EXPO_PUBLIC_R2_ACCESS_KEY,
    secretAccessKey: process.env.EXPO_PUBLIC_R2_SECRET_KEY,
  },
});

async function testConnection() {
  try {
    console.log('Testing Cloudflare R2 connection...');
    console.log('Account ID:', process.env.EXPO_PUBLIC_R2_ACCOUNT_ID);
    console.log('Bucket:', process.env.EXPO_PUBLIC_R2_BUCKET_NAME);
    
    const command = new ListBucketsCommand({});
    const response = await client.send(command);
    
    console.log('✅ Connection successful!');
    console.log('Buckets:', response.Buckets?.map(b => b.Name));
  } catch (error) {
    console.error('❌ Connection failed:', error.message);
  }
}

testConnection();