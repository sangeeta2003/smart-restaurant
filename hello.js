// import express from "express";
// import dotenv from "dotenv";
// import path from "path";
// import axios from "axios";
// import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
// import { createReactAgent } from "@langchain/langgraph/prebuilt";
// import { DynamicStructuredTool } from "@langchain/core/tools";
// import { HumanMessage } from "@langchain/core/messages";
// import { z } from "zod";

// dotenv.config({ override: true });

// const port = 3000;
// const app = express();
// app.use(express.json());

// const __dirname = path.resolve();

// // 1️⃣ LLM Model
// // Free tier models: "gemini-pro" (most stable), "gemini-1.5-flash", "gemini-1.5-pro"
// // Make sure your API key has access to the Generative Language API
// if (!process.env.GOOGLE_API_KEY) {
//   console.error("⚠️  WARNING: GOOGLE_API_KEY is not set in .env file!");
// }

// // Function to get available models
// async function getAvailableModels() {
//   if (!process.env.GOOGLE_API_KEY) {
//     return [];
//   }
//   try {
//     const response = await axios.get(
//       `https://generativelanguage.googleapis.com/v1/models?key=${process.env.GOOGLE_API_KEY}`
//     );
//     return response.data.models
//       ?.filter(m => m.supportedGenerationMethods?.includes('generateContent'))
//       ?.map(m => m.name.replace('models/', '')) || [];
//   } catch (error) {
//     console.error("Could not fetch available models:", error.message);
//     return [];
//   }
// }

// // Try these models in order (fallback if auto-detection fails):
// const fallbackModels = ["gemini-1.5-flash", "gemini-1.5-pro", "gemini-pro"];

// // Get available models and select the first one, or use fallback
// let selectedModel = fallbackModels[0];
// const availableModels = await getAvailableModels();

// if (availableModels.length > 0) {
//   // Try to find a preferred model, otherwise use the first available
//   selectedModel = availableModels.find(m => fallbackModels.includes(m)) || availableModels[0];
//   console.log(`✅ Using model: ${selectedModel}`);
//   console.log(`📋 Available models: ${availableModels.join(", ")}`);
// } else {
//   console.log(`⚠️  Could not auto-detect models. Using fallback: ${selectedModel}`);
//   console.log(`💡 Visit http://localhost:${port}/api/check-models to see available models`);
// }

// const model = new ChatGoogleGenerativeAI({
//   model: selectedModel,
//   temperature: 0.7,
//   maxOutputTokens: 2048,
//   apiKey: process.env.GOOGLE_API_KEY,
// });

// // 2️⃣ Tool: Restaurant menu
// const getMenuTool = new DynamicStructuredTool({
//   name: "getMenuTool",
//   description:
//     "Return the final answer for today's menu for the given category (breakfast, lunch, or dinner).",
//   schema: z.object({
//     category: z
//       .string()
//       .describe("Type of food. Example: breakfast, lunch, dinner"),
//   }),
//   func: async ({ category }) => {
//     const menu = {
//       breakfast: "Aloo Paratha, Poha, Masala Chai",
//       lunch: "Paneer Butter Masala, Dal fry, Jeera Rice, Roti",
//       dinner: "Veg Biryani, Raita, Salad, Gulab Jamun",
//     };
//     return menu[category.toLowerCase()] || "No menu food for that category.";
//   },
// });

// // 3️⃣ Create React Agent
// const agent = createReactAgent({
//   llm: model,
//   tools: [getMenuTool],
// });

// // 4️⃣ API endpoints
// // Serve frontend
// app.get("/", (req, res) => {
//   res.sendFile(path.join(__dirname, "public", "index.html"));
// });

// // Helper endpoint to check available models (for debugging)
// app.get("/api/check-models", async (req, res) => {
//   if (!process.env.GOOGLE_API_KEY) {
//     return res.status(400).json({ error: "GOOGLE_API_KEY not set" });
//   }
  
//   try {
//     const response = await axios.get(
//       `https://generativelanguage.googleapis.com/v1/models?key=${process.env.GOOGLE_API_KEY}`
//     );
//     const models = response.data.models?.map(m => m.name.replace('models/', '')) || [];
//     res.json({ 
//       available: true, 
//       models: models,
//       message: "These are the models your API key can access. Use one of these names in server.js"
//     });
//   } catch (error) {
//     res.status(500).json({ 
//       available: false, 
//       error: error.message,
//       tip: "Make sure your API key has access to the Generative Language API"
//     });
//   }
// });

// // Chat endpoint
// app.post("/api/chat", async (req, res) => {
//   const userInput = req.body.input;
//   console.log("User input:", userInput);

//   if (!userInput) {
//     return res.status(400).json({ output: "Please provide a message." });
//   }

//   try {
//     const response = await agent.invoke({
//       messages: [new HumanMessage(userInput)],
//     });

//     // Extract the final answer from the response
//     // LangGraph agent returns messages array, get the last AI message
//     let finalOutput = "Sorry, couldn't find an answer.";
    
//     if (response.messages && Array.isArray(response.messages)) {
//       // Find the last AI message (AIMessage)
//       const lastMessage = response.messages[response.messages.length - 1];
//       if (lastMessage && lastMessage.content) {
//         finalOutput = typeof lastMessage.content === 'string' 
//           ? lastMessage.content 
//           : String(lastMessage.content);
//       }
//     } else if (response.output) {
//       // Fallback: check if there's a direct output property
//       finalOutput = typeof response.output === 'string' 
//         ? response.output 
//         : String(response.output);
//     }

//     console.log("Bot response:", finalOutput);
//     res.json({ output: finalOutput });
//   } catch (error) {
//     console.error("Error:", error);
    
//     // Provide more helpful error messages
//     let errorMessage = "Something went wrong. Please try again.";
//     if (error.message?.includes("404")) {
//       errorMessage = `Model not found. The server tried to use '${selectedModel}' but it's not available. Visit http://localhost:${port}/api/check-models to see available models, then update server.js line 137.`;
//     } else if (error.message?.includes("API key")) {
//       errorMessage = "API key error. Please check your GOOGLE_API_KEY in the .env file.";
//     } else if (error.message?.includes("403") || error.message?.includes("permission")) {
//       errorMessage = "Permission denied. Make sure your API key has access to the Generative Language API.";
//     }
    
//     res.status(500).json({ output: errorMessage });
//   }
// });

// // 5️⃣ Start server
// app.listen(port, () => {
//   console.log(`Server running at http://localhost:${port}`);
// });



