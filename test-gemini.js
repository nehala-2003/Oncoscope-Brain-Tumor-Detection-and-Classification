// Test script to verify Gemini API is working
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

async function testGemini() {
  const apiKey = process.env.GEMINI_API_KEY;
  console.log(`API Key found: ${apiKey ? `Yes (${apiKey.substring(0, 10)}...)` : 'No'}`);
  
  if (!apiKey) {
    console.error('❌ GEMINI_API_KEY not found in environment variables');
    return;
  }

  try {
    console.log('\n🧪 Testing Gemini API...');
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
    
    const result = await model.generateContent("Hello, respond with a simple greeting!");
    const response = result.response;
    const text = response.text();
    
    console.log('✅ Gemini API is working!');
    console.log('Response:', text);
  } catch (error) {
    console.error('❌ Gemini API test failed:', error.message);
    if (error.message.includes('API_KEY_INVALID')) {
      console.error('\n⚠️  The API key appears to be invalid or expired.');
      console.error('Please check: https://makersuite.google.com/app/apikey');
    }
  }
}

testGemini();
