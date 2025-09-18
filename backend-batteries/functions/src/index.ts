
import {onRequest} from "firebase-functions/v2/https";
import {logger} from "firebase-functions";
import * as admin from "firebase-admin";
import express, {Request, Response} from "express";
import cors from "cors";
import helmet from "helmet";
import * as bodyParser from "body-parser";
import {v4 as uuidv4} from "uuid";

// Initialize Firebase Admin SDK
admin.initializeApp();
const db = admin.firestore();

// Create Express app
const app = express();

// Middleware
app.use(helmet());
app.use(cors({origin: true}));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({extended: true}));

// Battery interface
interface Battery {
  id: string;
  name: string;
  type: string;
  capacity: number;
  currentCharge: number;
  status: 'charging' | 'discharging' | 'full' | 'maintenance';
  location: string;
  temperature: number;
  createdAt: admin.firestore.Timestamp;
  updatedAt: admin.firestore.Timestamp;
}

// GET /batteries - Get all batteries
app.get("/batteries", async (req: Request, res: Response) => {
  try {
    logger.info("Fetching all batteries");
    
    const batteriesSnapshot = await db.collection("batteries").get();
    const batteries: Battery[] = [];
    
    batteriesSnapshot.forEach((doc) => {
      batteries.push({
        id: doc.id,
        ...doc.data(),
      } as Battery);
    });
    
    return res.status(200).json({
      success: true,
      data: batteries,
      message: "Batteries retrieved successfully",
    });
  } catch (error) {
    logger.error("Error fetching batteries:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching batteries",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// GET /batteries/:id - Get a specific battery
app.get("/batteries/:id", async (req: Request, res: Response) => {
  try {
    const batteryId = req.params.id;
    logger.info(`Fetching battery with ID: ${batteryId}`);
    
    const batteryDoc = await db.collection("batteries").doc(batteryId).get();
    
    if (!batteryDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Battery not found",
      });
    }
    
    const battery = {
      id: batteryDoc.id,
      ...batteryDoc.data(),
    } as Battery;
    
    return res.status(200).json({
      success: true,
      data: battery,
      message: "Battery retrieved successfully",
    });
  } catch (error) {
    logger.error("Error fetching battery:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching battery",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// POST /batteries - Create a new battery
app.post("/batteries", async (req: Request, res: Response) => {
  try {
    logger.info("Creating new battery");
    
    const {
      name,
      type,
      capacity,
      currentCharge,
      status,
      location,
      temperature,
    } = req.body;
    
    // Validation
    if (!name || !type || !capacity || !location) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: name, type, capacity, location",
      });
    }
    
    const batteryId = uuidv4();
    const now = admin.firestore.Timestamp.now();
    
    const newBattery: Battery = {
      id: batteryId,
      name,
      type,
      capacity: Number(capacity),
      currentCharge: Number(currentCharge) || 0,
      status: status || "maintenance",
      location,
      temperature: Number(temperature) || 25,
      createdAt: now,
      updatedAt: now,
    };
    
    await db.collection("batteries").doc(batteryId).set(newBattery);
    
    return res.status(201).json({
      success: true,
      data: newBattery,
      message: "Battery created successfully",
    });
  } catch (error) {
    logger.error("Error creating battery:", error);
    return res.status(500).json({
      success: false,
      message: "Error creating battery",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// PUT /batteries/:id - Update a battery
app.put("/batteries/:id", async (req: Request, res: Response) => {
  try {
    const batteryId = req.params.id;
    logger.info(`Updating battery with ID: ${batteryId}`);
    
    const batteryRef = db.collection("batteries").doc(batteryId);
    const batteryDoc = await batteryRef.get();
    
    if (!batteryDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Battery not found",
      });
    }
    
    const updateData = {
      ...req.body,
      updatedAt: admin.firestore.Timestamp.now(),
    };
    
    // Remove undefined values
    Object.keys(updateData).forEach((key) => {
      if (updateData[key] === undefined) {
        delete updateData[key];
      }
    });
    
    await batteryRef.update(updateData);
    
    const updatedDoc = await batteryRef.get();
    const updatedBattery = {
      id: updatedDoc.id,
      ...updatedDoc.data(),
    } as Battery;
    
    return res.status(200).json({
      success: true,
      data: updatedBattery,
      message: "Battery updated successfully",
    });
  } catch (error) {
    logger.error("Error updating battery:", error);
    return res.status(500).json({
      success: false,
      message: "Error updating battery",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// DELETE /batteries/:id - Delete a battery
app.delete("/batteries/:id", async (req: Request, res: Response) => {
  try {
    const batteryId = req.params.id;
    logger.info(`Deleting battery with ID: ${batteryId}`);
    
    const batteryRef = db.collection("batteries").doc(batteryId);
    const batteryDoc = await batteryRef.get();
    
    if (!batteryDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Battery not found",
      });
    }
    
    await batteryRef.delete();
    
    return res.status(200).json({
      success: true,
      message: "Battery deleted successfully",
    });
  } catch (error) {
    logger.error("Error deleting battery:", error);
    return res.status(500).json({
      success: false,
      message: "Error deleting battery",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Health check endpoint
app.get("/health", (req: Request, res: Response) => {
  return res.status(200).json({
    success: true,
    message: "Batteries API is running",
    timestamp: new Date().toISOString(),
  });
});

// Export the Express app as a Firebase Function
export const batteriesApi = onRequest({
  cors: true,
  maxInstances: 10,
}, app);
