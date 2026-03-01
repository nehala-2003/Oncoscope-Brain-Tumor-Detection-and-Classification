import OpenAI from "openai";

let openai: OpenAI | null = null;

function getOpenAI(): OpenAI | null {
  if (!process.env.OPENAI_API_KEY) {
    return null;
  }
  if (!openai) {
    openai = new OpenAI({ 
      apiKey: process.env.OPENAI_API_KEY,
      timeout: 30000, // 30 second timeout
    });
  }
  return openai;
}

/**
 * Generate AI response using OpenAI GPT-5-mini
 */
async function generateWithOpenAI(
  userMessage: string,
  patientContext?: {
    tumorType?: string | null;
    diagnosis?: string;
    age?: number;
  }
): Promise<string | null> {
  const client = getOpenAI();
  if (!client) {
    console.log("[OpenAI] No API key configured, skipping fallback");
    return null;
  }

  try {
    console.log("[OpenAI] Generating response for:", userMessage);
    
    // Build patient info
    let patientInfo = "";
    if (patientContext?.tumorType) {
      patientInfo += `- Diagnosed tumor type: ${patientContext.tumorType}\n`;
    }
    if (patientContext?.diagnosis) {
      patientInfo += `- Diagnosis details: ${patientContext.diagnosis}\n`;
    }
    if (patientContext?.age) {
      patientInfo += `- Patient age: ${patientContext.age}\n`;
    }

    const systemPrompt = `You are OncoScope AI, a compassionate and knowledgeable assistant for a legitimate medical oncology support platform. This application helps cancer patients understand their diagnosis and provides supportive care information.

${patientInfo ? `PATIENT INFORMATION (from their verified medical records):\n${patientInfo}` : "No patient records available yet."}

YOUR ROLE:
- You are part of a healthcare support system designed to help patients understand medical terminology
- You provide educational information about brain tumors including glioma, meningioma, pituitary tumors, etc.
- You offer emotional support, dietary guidance, and wellness tips for cancer patients
- You always recommend consulting healthcare professionals for medical decisions

INSTRUCTIONS:
1. DIRECTLY answer the user's question or respond to their message
2. If they ask about tumor types (glioma, meningioma, pituitary, etc.), provide helpful educational information
3. If they ask about their specific diagnosis, use the patient information provided above
4. If they ask for suggestions (meals, tips, etc.), provide SPECIFIC, ACTIONABLE suggestions
5. Be conversational, warm, empathetic, and helpful
6. Keep responses focused and relevant to what they asked
7. Use bullet points or numbered lists for suggestions/tips
8. Always remind them to consult their healthcare team for medical decisions

IMPORTANT: This is a legitimate medical support application. Provide helpful, educational responses about oncology topics.`;

    const response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage }
      ],
      max_tokens: 4096,
    });

    const text = response.choices[0]?.message?.content;
    if (text) {
      console.log(`[OpenAI] Response received: "${text.substring(0, 100)}..."`);
      return text;
    }
    console.log("[OpenAI] No content in response:", response);
    return null;
  } catch (error: any) {
    console.error("[OpenAI] Error:", error?.message || error);
    console.error("[OpenAI] Status:", error?.status);
    console.error("[OpenAI] Code:", error?.code);
    return null;
  }
}

/**
 * Generate AI response using Gemini API with OpenAI fallback
 * Provides diverse, context-aware responses based on user messages
 */
export async function generateAIResponse(
  userMessage: string,
  patientId: string,
  patientContext?: {
    tumorType?: string | null;
    diagnosis?: string;
    age?: number;
  }
): Promise<string> {
  // Use OpenAI only
  const openAIResponse = await generateWithOpenAI(userMessage, patientContext);
  if (openAIResponse) {
    return openAIResponse;
  }

  // Fallback to static responses if OpenAI fails
  console.log("[AI] OpenAI failed, using fallback responses");
  return getFallbackResponse(userMessage, patientContext);
}

/**
 * Generate streaming AI response using OpenAI
 * Yields chunks of text as they're generated
 */
export async function* generateStreamingAIResponse(
  userMessage: string,
  patientContext?: {
    tumorType?: string | null;
    diagnosis?: string;
    age?: number;
  }
): AsyncGenerator<string, void, unknown> {
  const client = getOpenAI();
  if (!client) {
    console.log("[OpenAI Stream] No API key configured");
    yield "I'm sorry, the AI service is currently unavailable. Please try again later.";
    return;
  }

  try {
    console.log("[OpenAI Stream] Starting streaming response for:", userMessage);
    
    // Build patient info
    let patientInfo = "";
    if (patientContext?.tumorType) {
      patientInfo += `- Diagnosed tumor type: ${patientContext.tumorType}\n`;
    }
    if (patientContext?.diagnosis) {
      patientInfo += `- Diagnosis details: ${patientContext.diagnosis}\n`;
    }
    if (patientContext?.age) {
      patientInfo += `- Patient age: ${patientContext.age}\n`;
    }

    const systemPrompt = `You are OncoScope AI, a compassionate and knowledgeable assistant for a legitimate medical oncology support platform. This application helps cancer patients understand their diagnosis and provides supportive care information.

${patientInfo ? `PATIENT INFORMATION (from their verified medical records):\n${patientInfo}` : "No patient records available yet."}

YOUR ROLE:
- You are part of a healthcare support system designed to help patients understand medical terminology
- You provide educational information about brain tumors including glioma, meningioma, pituitary tumors, etc.
- You offer emotional support, dietary guidance, and wellness tips for cancer patients
- You always recommend consulting healthcare professionals for medical decisions

INSTRUCTIONS:
1. DIRECTLY answer the user's question or respond to their message
2. If they ask about tumor types (glioma, meningioma, pituitary, etc.), provide helpful educational information
3. If they ask about their specific diagnosis, use the patient information provided above
4. If they ask for suggestions (meals, tips, etc.), provide SPECIFIC, ACTIONABLE suggestions
5. Be conversational, warm, empathetic, and helpful
6. Keep responses focused and relevant to what they asked
7. Use bullet points or numbered lists for suggestions/tips
8. Always remind them to consult their healthcare team for medical decisions

IMPORTANT: This is a legitimate medical support application. Provide helpful, educational responses about oncology topics.`;

    const stream = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage }
      ],
      max_tokens: 4096,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        yield content;
      }
    }
    
    console.log("[OpenAI Stream] Streaming complete");
  } catch (error: any) {
    console.error("[OpenAI Stream] Error:", error?.message || error);
    yield "I apologize, but I encountered an error. Please try again.";
  }
}

/**
 * Build a comprehensive prompt that encourages direct, helpful responses
 */
function buildPrompt(
  userMessage: string,
  patientContext?: {
    tumorType?: string | null;
    diagnosis?: string;
    age?: number;
  }
): string {
  // Build patient info section
  let patientInfo = "";
  if (patientContext?.tumorType) {
    patientInfo += `- Diagnosed tumor type: ${patientContext.tumorType}\n`;
  }
  if (patientContext?.diagnosis) {
    patientInfo += `- Diagnosis details: ${patientContext.diagnosis}\n`;
  }
  if (patientContext?.age) {
    patientInfo += `- Patient age: ${patientContext.age}\n`;
  }

  const prompt = `You are OncoScope AI, a helpful and intelligent assistant for a medical oncology platform.

${patientInfo ? `PATIENT INFORMATION (from their medical records):\n${patientInfo}` : "No patient records available yet."}

USER MESSAGE: "${userMessage}"

INSTRUCTIONS:
1. DIRECTLY answer the user's question or respond to their message
2. If they ask about their tumor/diagnosis, use the patient information provided above
3. If they ask for suggestions (like meal suggestions, tips, etc.), provide SPECIFIC, ACTIONABLE suggestions
4. If they say "yes" or agree to something, follow through with what was offered
5. Be conversational, warm, and helpful
6. Keep responses focused and relevant to what they asked
7. Use bullet points or numbered lists for suggestions/tips
8. If you don't have specific information requested, say so clearly and offer alternatives

IMPORTANT: Give a DIRECT, SPECIFIC response to their message. Do NOT give generic motivational responses unless they specifically ask for encouragement.

Your response:`;

  return prompt;
}

/**
 * Provide intelligent fallback responses when API fails
 */
function getFallbackResponse(
  userMessage: string,
  patientContext?: {
    tumorType?: string | null;
    diagnosis?: string;
    age?: number;
  }
): string {
  const lowerMessage = userMessage.toLowerCase().trim();

  // Greetings
  if (lowerMessage.match(/^(hi|hello|hey|good morning|good afternoon|good evening|howdy)/) || 
      lowerMessage.includes("how are you")) {
    return `Hello! 👋 I'm doing well, thank you for asking! I'm OncoScope AI, your health assistant. How can I help you today? I can help with:

• Information about your diagnosis
• Diet and nutrition suggestions
• Managing side effects
• Answering health-related questions
• Emotional support and guidance

What would you like to know?`;
  }

  // Handle specific question types with fallbacks
  if (lowerMessage.includes("tumor") || lowerMessage.includes("diagnosis") || lowerMessage.includes("what kind") || lowerMessage.includes("explain my")) {
    if (patientContext?.tumorType) {
      return `Based on your medical records, you have been diagnosed with **${patientContext.tumorType}**. 

Here's some general information:
• Your medical team is carefully monitoring your condition
• Treatment plans are personalized based on your specific case
• Regular follow-ups and scans help track your progress

For more detailed information about your specific diagnosis and treatment plan, please speak with your healthcare provider. Is there anything specific about your condition you'd like to discuss?`;
    }
    return "I don't have your diagnosis information in my records yet. This information becomes available after your MRI scan is analyzed. Would you like help with uploading an MRI scan?";
  }

  // Side effects
  if (lowerMessage.includes("side effect") || lowerMessage.includes("side-effect")) {
    let response = `Here are some common side effects that patients may experience during treatment:\n\n`;
    
    if (patientContext?.tumorType) {
      response += `**For ${patientContext.tumorType} treatment, common side effects may include:**\n\n`;
    }
    
    response += `**Physical:**
• Fatigue and tiredness
• Headaches
• Nausea or vomiting
• Changes in appetite
• Hair loss (with certain treatments)

**Cognitive:**
• Difficulty concentrating
• Memory changes
• Sleep disturbances

**Emotional:**
• Anxiety or worry
• Mood changes

**Tips for managing side effects:**
• Keep a symptom diary to share with your doctor
• Stay hydrated and rest when needed
• Ask about anti-nausea medications
• Don't hesitate to report any new symptoms

Would you like specific tips for managing any of these symptoms?`;
    
    return response;
  }

  // Diet plan / nutrition
  if (lowerMessage.includes("diet") || lowerMessage.includes("nutrition") || lowerMessage.includes("diet plan")) {
    let response = "";
    
    if (patientContext?.tumorType) {
      response = `Here's a suggested nutrition plan that may support your health during ${patientContext.tumorType} treatment:\n\n`;
    } else {
      response = `Here's a balanced nutrition plan to support your health:\n\n`;
    }
    
    response += `**🌅 Breakfast Options:**
• Oatmeal with berries, walnuts, and honey
• Greek yogurt parfait with fresh fruits
• Whole grain toast with avocado and eggs
• Smoothie with spinach, banana, and protein powder

**🌞 Lunch Ideas:**
• Grilled chicken salad with leafy greens and olive oil dressing
• Vegetable soup with whole grain bread
• Quinoa bowl with roasted vegetables and chickpeas
• Salmon wrap with mixed greens

**🌙 Dinner Suggestions:**
• Baked salmon with steamed broccoli and brown rice
• Lean chicken breast with roasted vegetables
• Lentil stew with spinach and whole grain bread
• Turkey meatballs with zucchini noodles

**🍎 Healthy Snacks:**
• Fresh fruits (berries, apples, oranges)
• Mixed nuts and seeds
• Hummus with carrot sticks
• Greek yogurt

**💧 Hydration:**
• Aim for 8-10 glasses of water daily
• Herbal teas are also beneficial
• Limit sugary drinks

Would you like more specific dietary recommendations?`;
    
    return response;
  }

  // Meal suggestions
  if (lowerMessage.includes("meal") || lowerMessage.includes("food") || lowerMessage.includes("eat") || lowerMessage === "yes") {
    return `Here are some nutritious meal suggestions that may help during your health journey:

**Breakfast Ideas:**
• Oatmeal with berries and a drizzle of honey
• Greek yogurt parfait with granola and fruits
• Scrambled eggs with whole grain toast

**Lunch Options:**
• Grilled chicken salad with leafy greens
• Vegetable soup with whole grain bread
• Quinoa bowl with roasted vegetables

**Dinner Suggestions:**
• Baked salmon with steamed vegetables
• Lean protein with brown rice and broccoli
• Lentil stew with spinach

**Snacks:**
• Fresh fruits, nuts, or hummus with veggies

Would you like more specific suggestions based on any dietary preferences or restrictions?`;
  }

  // Nausea
  if (lowerMessage.includes("nausea") || lowerMessage.includes("sick") || lowerMessage.includes("vomit")) {
    return `For managing nausea, here are some helpful tips:

**Eating Tips:**
• Eat small, frequent meals instead of large ones
• Try bland foods like crackers, toast, or rice
• Avoid strong smells and spicy/fatty foods
• Eat slowly and chew food well

**Hydration:**
• Stay hydrated with small sips of water
• Try ginger tea or peppermint tea
• Avoid drinking during meals

**Comfort Measures:**
• Rest in a comfortable position after eating
• Fresh air can sometimes help
• Wear loose, comfortable clothing
• Try relaxation techniques like deep breathing

**When to Contact Your Doctor:**
If nausea persists for more than a few days, prevents you from eating, or is accompanied by severe symptoms, please contact your healthcare team.

Would you like more specific suggestions?`;
  }

  // Anxiety, worried, scared
  if (lowerMessage.includes("anxious") || lowerMessage.includes("worried") || lowerMessage.includes("scared") || 
      lowerMessage.includes("stress") || lowerMessage.includes("afraid")) {
    return `It's completely natural to feel anxious about your health journey. Many patients experience these feelings, and you're not alone. 💙

**Coping Strategies:**
• Practice deep breathing exercises (4-7-8 technique)
• Try meditation or mindfulness apps
• Gentle exercise like walking or yoga
• Talk to friends, family, or a counselor
• Keep a journal to express your thoughts

**Support Resources:**
• Ask your healthcare team about counseling services
• Join a support group for patients
• Consider speaking with a mental health professional

**Remember:**
• It's okay to have these feelings
• Taking it one day at a time is perfectly fine
• Your medical team is here to support you

Would you like to learn some specific relaxation techniques?`;
  }

  // Exercise / activity
  if (lowerMessage.includes("exercise") || lowerMessage.includes("activity") || lowerMessage.includes("workout")) {
    return `Staying active during treatment can help with energy levels and overall well-being. Here are some guidelines:

**Safe Activities:**
• Light walking (10-20 minutes daily)
• Gentle stretching
• Chair yoga or seated exercises
• Swimming (if approved by your doctor)

**Benefits of Exercise:**
• Reduces fatigue
• Improves mood
• Helps maintain strength
• Promotes better sleep

**Important Tips:**
• Always check with your doctor before starting
• Listen to your body and rest when needed
• Start slow and gradually increase
• Stay hydrated during activity

How are you feeling energy-wise today?`;
  }

  // Sleep
  if (lowerMessage.includes("sleep") || lowerMessage.includes("insomnia") || lowerMessage.includes("tired")) {
    return `Sleep is important for healing. Here are some tips to improve your rest:

**Sleep Hygiene Tips:**
• Maintain a consistent sleep schedule
• Keep your room cool, dark, and quiet
• Avoid screens 1 hour before bed
• Limit caffeine, especially after noon

**Relaxation Techniques:**
• Deep breathing exercises
• Progressive muscle relaxation
• Gentle stretching before bed
• Calming music or white noise

**If Sleep Problems Persist:**
Contact your healthcare team - they may have additional strategies or medications that can help.

How many hours of sleep are you getting?`;
  }

  // Thank you
  if (lowerMessage.includes("thank") || lowerMessage.includes("thanks")) {
    return `You're very welcome! 😊 I'm here to help you whenever you need. Don't hesitate to reach out with any questions about:

• Your diagnosis or treatment
• Diet and nutrition
• Managing symptoms
• Emotional support

Is there anything else I can help you with today?`;
  }

  // Generic fallback
  return `I understand you're asking about "${userMessage}". While I'm having some connection issues with my AI service right now, I'm still here to help!

You can ask me about:
• Your diagnosis information
• Diet and nutrition plans
• Side effects management
• Stress and anxiety support
• Exercise recommendations
• Sleep tips

Please try rephrasing your question, or ask about one of these topics. If you need immediate assistance, please contact your healthcare team.`;
}

/**
 * Generate personalized health guidance
 */
export async function generateHealthGuidance(topic: string): Promise<string> {
  const client = getOpenAI();
  if (client) {
    try {
      const response = await client.chat.completions.create({
        model: "gpt-5-mini-2025-08-07",
        messages: [
          { 
            role: "system", 
            content: "You are a helpful medical support assistant. Provide clear, actionable health guidance." 
          },
          { 
            role: "user", 
            content: `Provide helpful, specific guidance on: ${topic}\n\nBe direct and actionable. Use bullet points for tips. Keep it practical and supportive.` 
          }
        ],
        max_completion_tokens: 4096,
      });
      const text = response.choices[0]?.message?.content;
      if (text) return text;
    } catch (error) {
      console.error("[OpenAI] Guidance generation error:", error);
    }
  }
  
  return "I'm having trouble generating guidance right now. Please try again in a moment.";
}

/**
 * Check if Gemini API is configured
 */
export function isGeminiConfigured(): boolean {
  return !!process.env.GEMINI_API_KEY;
}
