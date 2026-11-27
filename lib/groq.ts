import Groq from "groq-sdk";

export function getGroqClient(): Groq {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Missing GROQ_API_KEY environment variable. Please set GROQ_API_KEY in your Vercel Project Settings (Settings > Environment Variables) or in .env.local."
    );
  }
  return new Groq({ apiKey });
}

export default getGroqClient;
