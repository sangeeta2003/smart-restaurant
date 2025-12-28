import express from "express";
import dotenv from "dotenv";
import path from "path";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { DynamicStructuredTool } from "@langchain/core/tools";
import { HumanMessage } from "@langchain/core/messages";
import { z } from "zod";

dotenv.config({ override: true });

const port = 3000;
const app = express();
app.use(express.json());
const __dirname = path.resolve();

// 1️⃣ Model
const model = new ChatGoogleGenerativeAI({
  model: "gemini-2.5-flash",
  maxOutputTokens: 2048,
  temperature: 0.7,
  apiKey: process.env.GOOGLE_API_KEY,
});

// 2️⃣ Tool - Restaurant menu tool
const getMenuTool = new DynamicStructuredTool({
  name: "getMenuTool",
  description:
    "Return the final answer for today's menu for the given category (breakfast, lunch, or dinner). Use this tool to directly answer the user's menu question.",
  schema: z.object({
    category: z.string().describe("Type of food. Example: breakfast, lunch, dinner"),
  }),
  func: async ({ category }) => {
    const menu = {
      breakfast: "Aloo Paratha, Poha, Masala Chai",
      lunch: "Paneer Butter Masala, Dal fry, Jeera Rice, Roti",
      dinner: "Veg Biryani, Raita, Salad, Gulab Jamun",
    };
    return menu[category.toLowerCase()] || "No menu food for that category.";
  },
});

// 3️⃣ Create agent
const agent = createReactAgent({
  llm: model,
  tools: [getMenuTool],
});

// 4️⃣ API endpoints
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.post("/api/chat", async (req, res) => {
  const userInput = req.body.input;
  console.log("User input:", userInput);

  if (!userInput) {
    return res.status(400).json({ output: "Please provide a message." });
  }

  try {
    // Invoke agent with maxIterations and verbose logging
    const response = await agent.invoke(
      { messages: [new HumanMessage(userInput)] },
      {
        configurable: {
          maxIterations: 1, // Limit to 1 iteration
        },
        verbose: true, // Enable verbose logging
      }
    );

    console.log("Agent full response:", response);

    // Your logic: Check intermediateSteps first
    // LangGraph uses different structure - check for tool results in messages
    let data = null;
    
    // Look for tool call results in the messages
    if (response.messages && Array.isArray(response.messages)) {
      // Find the last tool message or AIMessage with tool calls
      for (let i = response.messages.length - 1; i >= 0; i--) {
        const msg = response.messages[i];
        if (msg.tool_calls && msg.tool_calls.length > 0) {
          // Find the corresponding tool result
          const toolCall = msg.tool_calls[0];
          const toolResult = response.messages.find(
            m => m.name === toolCall.name && m.type === "tool"
          );
          if (toolResult) {
            data = toolResult.content;
            break;
          }
        }
      }
    }

    // Extract final output from last AI message
    let output = null;
    if (response.messages && Array.isArray(response.messages)) {
      const lastMessage = response.messages[response.messages.length - 1];
      if (lastMessage && lastMessage.content) {
        output = typeof lastMessage.content === 'string' 
          ? lastMessage.content 
          : String(lastMessage.content);
      }
    }

    // Your logic: Check if output exists and is not the max iteration message
    if (output && output !== "Agent stopped due to max iteration.") {
      return res.json({ output: output });
    } else if (data != null) {
      return res.json({ output: data });
    }

    res.status(500).json({
      output: "Agent couldn't find answer!!",
    });
  } catch (error) {
    console.log("Error:", error);
    res.status(500).json({
      output: "Sorry, something went wrong. Please try again.",
    });
  }
});

// 5️⃣ Start server
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
