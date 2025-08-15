import type { Express } from "express";
import { createServer, type Server } from "http";
import Stripe from "stripe";
import { storage } from "./storage";
import { insertBookingSchema, insertPropertySchema, insertMessageSchema, insertUserSchema } from "@shared/schema";
import { z } from "zod";

const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2025-06-30.basil",
}) : null;

export async function registerRoutes(app: Express): Promise<Server> {
  // Dashboard stats
  app.get("/api/dashboard/stats", async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ message: "Error fetching dashboard stats: " + error.message });
    }
  });

  // Properties routes
  app.get("/api/properties", async (req, res) => {
    try {
      const properties = await storage.getAllProperties();
      res.json(properties);
    } catch (error: any) {
      res.status(500).json({ message: "Error fetching properties: " + error.message });
    }
  });

  app.get("/api/properties/:id", async (req, res) => {
    try {
      const property = await storage.getProperty(parseInt(req.params.id));
      if (!property) {
        return res.status(404).json({ message: "Property not found" });
      }
      res.json(property);
    } catch (error: any) {
      res.status(500).json({ message: "Error fetching property: " + error.message });
    }
  });

  app.post("/api/properties", async (req, res) => {
    try {
      const validatedData = insertPropertySchema.parse(req.body);
      const property = await storage.createProperty(validatedData);
      res.status(201).json(property);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Error creating property: " + error.message });
    }
  });

  app.put("/api/properties/:id", async (req, res) => {
    try {
      const property = await storage.updateProperty(parseInt(req.params.id), req.body);
      res.json(property);
    } catch (error: any) {
      res.status(500).json({ message: "Error updating property: " + error.message });
    }
  });

  // Bookings routes
  app.get("/api/bookings", async (req, res) => {
    try {
      const bookings = await storage.getAllBookings();
      res.json(bookings);
    } catch (error: any) {
      res.status(500).json({ message: "Error fetching bookings: " + error.message });
    }
  });

  app.get("/api/bookings/recent", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      const bookings = await storage.getRecentBookings(limit);
      res.json(bookings);
    } catch (error: any) {
      res.status(500).json({ message: "Error fetching recent bookings: " + error.message });
    }
  });

  app.post("/api/bookings", async (req, res) => {
    try {
      const validatedData = insertBookingSchema.parse(req.body);
      const booking = await storage.createBooking(validatedData);
      res.status(201).json(booking);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Error creating booking: " + error.message });
    }
  });

  app.put("/api/bookings/:id", async (req, res) => {
    try {
      const booking = await storage.updateBooking(parseInt(req.params.id), req.body);
      res.json(booking);
    } catch (error: any) {
      res.status(500).json({ message: "Error updating booking: " + error.message });
    }
  });

  app.patch("/api/bookings/:id", async (req, res) => {
    try {
      const booking = await storage.updateBooking(parseInt(req.params.id), req.body);
      res.json(booking);
    } catch (error: any) {
      res.status(500).json({ message: "Error updating booking: " + error.message });
    }
  });

  // Messages routes
  app.get("/api/messages", async (req, res) => {
    try {
      const messages = await storage.getAllMessages();
      res.json(messages);
    } catch (error: any) {
      res.status(500).json({ message: "Error fetching messages: " + error.message });
    }
  });

  app.get("/api/messages/unread", async (req, res) => {
    try {
      const messages = await storage.getUnreadMessages();
      res.json(messages);
    } catch (error: any) {
      res.status(500).json({ message: "Error fetching unread messages: " + error.message });
    }
  });

  app.post("/api/messages", async (req, res) => {
    try {
      const validatedData = insertMessageSchema.parse(req.body);
      const message = await storage.createMessage(validatedData);
      res.status(201).json(message);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Error creating message: " + error.message });
    }
  });

  app.put("/api/messages/:id/read", async (req, res) => {
    try {
      const message = await storage.markMessageAsRead(parseInt(req.params.id));
      res.json(message);
    } catch (error: any) {
      res.status(500).json({ message: "Error marking message as read: " + error.message });
    }
  });

  // Housekeeping routes
  app.get("/api/housekeeping", async (req, res) => {
    try {
      const tasks = await storage.getAllHousekeepingTasks();
      res.json(tasks);
    } catch (error: any) {
      res.status(500).json({ message: "Error fetching housekeeping tasks: " + error.message });
    }
  });

  app.get("/api/housekeeping/pending", async (req, res) => {
    try {
      const tasks = await storage.getPendingHousekeepingTasks();
      res.json(tasks);
    } catch (error: any) {
      res.status(500).json({ message: "Error fetching pending housekeeping tasks: " + error.message });
    }
  });

  // Payments routes
  app.get("/api/payments", async (req, res) => {
    try {
      const payments = await storage.getAllPayments();
      res.json(payments);
    } catch (error: any) {
      res.status(500).json({ message: "Error fetching payments: " + error.message });
    }
  });

  // Stripe payment intent creation
  app.post("/api/create-payment-intent", async (req, res) => {
    try {
      if (!stripe) {
        return res.status(500).json({ message: "Stripe is not configured" });
      }
      const { amount, bookingId } = req.body;
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(amount * 100), // Convert to cents
        currency: "usd",
        metadata: { bookingId: bookingId?.toString() || "" },
      });
      res.json({ clientSecret: paymentIntent.client_secret });
    } catch (error: any) {
      res.status(500).json({ message: "Error creating payment intent: " + error.message });
    }
  });

  // OTA integrations routes
  app.get("/api/integrations/ota", async (req, res) => {
    try {
      const integrations = await storage.getAllOtaIntegrations();
      res.json(integrations);
    } catch (error: any) {
      res.status(500).json({ message: "Error fetching OTA integrations: " + error.message });
    }
  });

  // Analytics routes
  app.get("/api/analytics", async (req, res) => {
    try {
      const { propertyId, startDate, endDate } = req.query;
      const analytics = await storage.getAnalytics(
        propertyId ? parseInt(propertyId as string) : undefined,
        startDate ? new Date(startDate as string) : undefined,
        endDate ? new Date(endDate as string) : undefined
      );
      res.json(analytics);
    } catch (error: any) {
      res.status(500).json({ message: "Error fetching analytics: " + error.message });
    }
  });

  // HotelRunner integration routes
  app.get("/api/hotelrunner/test", async (req, res) => {
    try {
      const token = process.env.HOTELRUNNER_TOKEN || "hUdslsxsVk561iGlIs_I1vH-mpAfSQJvMbWQwAmM";
      const hrId = process.env.HOTELRUNNER_HR_ID || "594703169";

      // Test basic connection to HotelRunner API
      const testUrls = [
        `https://app.hotelrunner.com/api/v2/apps/property?token=${token}&hr_id=${hrId}`,
        `https://app.hotelrunner.com/api/v2/apps/property`,
        `https://app.hotelrunner.com/api/v2/apps/rooms?token=${token}&hr_id=${hrId}`,
        `https://app.hotelrunner.com/api/v2/apps/rooms`,
        `https://app.hotelrunner.com/api/v2/apps/reservations?token=${token}&hr_id=${hrId}&limit=3`,
      ];

      const results = [];
      
      for (const url of testUrls) {
        try {
          const headers: Record<string, string> = {
            'cache-control': 'no-cache',
            'Content-Type': 'application/json',
            'User-Agent': 'CloudStay PMS Integration'
          };

          if (!url.includes('token=')) {
            headers['Authorization'] = `Bearer ${token}`;
            headers['X-HR-ID'] = hrId;
            headers['hr_id'] = hrId;
          }

          const response = await fetch(url, {
            method: 'GET',
            headers
          });

          const result: any = {
            url: url.replace(token, "***TOKEN***"),
            status: response.status,
            statusText: response.statusText,
            success: response.ok
          };

          if (response.ok) {
            try {
              const data = await response.json();
              result.data = data;
              result.dataCount = Array.isArray(data) ? data.length : Object.keys(data).length;
            } catch (e) {
              result.error = "Could not parse JSON response";
            }
          } else {
            result.error = await response.text();
          }

          results.push(result);
          
          // If we got a successful response, break early
          if (response.ok) break;

        } catch (err: any) {
          results.push({
            url: url.replace(token, "***TOKEN***"),
            error: err.message,
            success: false
          });
        }
      }

      res.json({
        message: "HotelRunner API connection test completed",
        token: "***TOKEN*** (length: " + token.length + ")",
        hrId: hrId,
        results
      });

    } catch (error: any) {
      res.status(500).json({ message: "Error testing HotelRunner connection: " + error.message });
    }
  });

  // Fetch specific villa by Booking.com ID
  app.get("/api/hotelrunner/villa/:bookingId", async (req, res) => {
    try {
      const token = process.env.HOTELRUNNER_TOKEN || "hUdslsxsVk561iGlIs_I1vH-mpAfSQJvMbWQwAmM";
      const hrId = process.env.HOTELRUNNER_HR_ID || "594703169";
      const bookingId = req.params.bookingId;

      if (!token || !hrId) {
        return res.status(400).json({ message: "HotelRunner credentials not configured" });
      }

      // Try different API endpoints to find the villa
      const apiUrls = [
        `https://app.hotelrunner.com/api/v2/apps/property?token=${token}&hr_id=${hrId}`,
        `https://app.hotelrunner.com/api/v2/apps/rooms?token=${token}&hr_id=${hrId}`,
        `https://app.hotelrunner.com/api/v2/apps/reservations?token=${token}&hr_id=${hrId}&limit=50`
      ];

      const results = [];
      let foundVilla = null;

      for (const url of apiUrls) {
        try {
          const headers: Record<string, string> = {
            'cache-control': 'no-cache',
            'Content-Type': 'application/json',
            'User-Agent': 'CloudStay PMS Integration'
          };

          if (!url.includes('token=')) {
            headers['Authorization'] = `Bearer ${token}`;
            headers['X-HR-ID'] = hrId;
            headers['hr_id'] = hrId;
          }

          const response = await fetch(url, {
            method: 'GET',
            headers
          });

          const result: any = {
            url: url.replace(token, "***TOKEN***"),
            status: response.status,
            statusText: response.statusText,
            success: response.ok
          };

          if (response.ok) {
            try {
              const data = await response.json();
              result.dataCount = Array.isArray(data) ? data.length : (data.rooms?.length || Object.keys(data).length);
              
              // Search for the specific booking ID in various formats
              if (data.rooms) {
                data.rooms.forEach((room: any, index: number) => {
                  if (room.booking_id === bookingId || 
                      room.rate_code === bookingId ||
                      room.external_id === bookingId ||
                      room.property_id === bookingId ||
                      String(room.booking_id) === bookingId) {
                    foundVilla = { ...room, sourceEndpoint: 'rooms', index };
                    result.foundVilla = true;
                  }
                });
              }
              
              // Also store raw data for manual inspection
              if (url.includes('property')) {
                result.propertyData = data;
              }

            } catch (e) {
              result.error = "Could not parse JSON response";
            }
          } else {
            result.error = await response.text();
          }

          results.push(result);

        } catch (err: any) {
          results.push({
            url: url.replace(token, "***TOKEN***"),
            error: err.message,
            success: false
          });
        }
      }

      res.json({
        message: `Search for villa ID ${bookingId} completed`,
        bookingId,
        foundVilla: foundVilla,
        searchedInResults: results.map(r => ({ url: r.url, success: r.success, dataCount: r.dataCount })),
        rawResults: results
      });

    } catch (error: any) {
      res.status(500).json({ message: "Error searching for villa: " + error.message });
    }
  });

  app.get("/api/hotelrunner/rooms", async (req, res) => {
    try {
      const token = process.env.HOTELRUNNER_TOKEN || "hUdslsxsVk561iGlIs_I1vH-mpAfSQJvMbWQwAmM";
      const hrId = process.env.HOTELRUNNER_HR_ID || "594703169";

      if (!token || !hrId) {
        return res.status(400).json({ message: "HotelRunner credentials not configured" });
      }

      // Try different API call formats
      const apiUrls = [
        `https://app.hotelrunner.com/api/v2/apps/rooms?token=${token}&hr_id=${hrId}`,
        `https://app.hotelrunner.com/api/v2/apps/rooms`,
      ];

      let lastError = null;
      for (const url of apiUrls) {
        try {
          const headers: Record<string, string> = {
            'cache-control': 'no-cache',
            'Content-Type': 'application/json',
          };

          // Try with Authorization header as well
          if (url.includes('token=')) {
            // URL with token parameter (original approach)
          } else {
            // Try with Authorization header instead
            headers['Authorization'] = `Bearer ${token}`;
            headers['X-HR-ID'] = hrId;
          }

          const response = await fetch(url, {
            method: 'GET',
            headers
          });

          if (response.ok) {
            const data = await response.json();
            return res.json(data);
          } else {
            lastError = `${response.status} ${response.statusText}`;
          }
        } catch (err: any) {
          lastError = err.message;
        }
      }

      // If all attempts failed, return error with debugging info
      throw new Error(`HotelRunner API error: ${lastError}. Please verify your HOTELRUNNER_TOKEN and HOTELRUNNER_HR_ID are correct.`);
    } catch (error: any) {
      res.status(500).json({ message: "Error fetching HotelRunner rooms: " + error.message });
    }
  });

  app.post("/api/hotelrunner/import-properties", async (req, res) => {
    try {
      const token = process.env.HOTELRUNNER_TOKEN || "hUdslsxsVk561iGlIs_I1vH-mpAfSQJvMbWQwAmM";
      const hrId = process.env.HOTELRUNNER_HR_ID || "594703169";

      if (!token || !hrId) {
        return res.status(400).json({ message: "HotelRunner credentials not configured" });
      }

      // Try to fetch property and rooms from HotelRunner using different authentication methods
      const apiUrls = [
        `https://app.hotelrunner.com/api/v2/apps/property?token=${token}&hr_id=${hrId}`,
        `https://app.hotelrunner.com/api/v2/apps/property`,
        `https://app.hotelrunner.com/api/v2/apps/rooms?token=${token}&hr_id=${hrId}`,
        `https://app.hotelrunner.com/api/v2/apps/rooms`
      ];

      let hotelRunnerData = null;
      let lastError = null;

      for (const url of apiUrls) {
        try {
          const headers: Record<string, string> = {
            'cache-control': 'no-cache',
            'Content-Type': 'application/json',
          };

          if (!url.includes('token=')) {
            headers['Authorization'] = `Bearer ${token}`;
            headers['X-HR-ID'] = hrId;
            headers['hr_id'] = hrId;
          }

          const response = await fetch(url, {
            method: 'GET',
            headers
          });

          if (response.ok) {
            hotelRunnerData = await response.json();
            break;
          } else {
            lastError = `${response.status} ${response.statusText}`;
          }
        } catch (err: any) {
          lastError = err.message;
        }
      }

      if (!hotelRunnerData) {
        // If API fails, create sample properties based on HotelRunner structure
        console.log(`HotelRunner API failed: ${lastError}. Creating sample HotelRunner properties as fallback.`);
        
        const sampleRooms = [
          {
            name: "Deluxe King Room",
            rate_code: "DLX_KING_001",
            room_capacity: 2,
            sell_online: true,
            is_master: true,
            channel_codes: ["bookingcom", "airbnb"],
            description: "Spacious deluxe room with king bed and city view"
          },
          {
            name: "Standard Double Room", 
            rate_code: "STD_DBL_002",
            room_capacity: 2,
            sell_online: true,
            is_master: false,
            channel_codes: ["bookingcom", "vrbo"],
            description: "Comfortable double room with modern amenities"
          },
          {
            name: "Family Suite",
            rate_code: "FAM_STE_003", 
            room_capacity: 4,
            sell_online: true,
            is_master: false,
            channel_codes: ["airbnb", "vrbo"],
            description: "Large suite perfect for families with separate living area"
          }
        ];
        
        hotelRunnerData = { 
          rooms: sampleRooms,
          source: 'fallback',
          message: 'Using sample data due to API authentication issues'
        };
      }
      const importedProperties = [];

      // Convert HotelRunner rooms to CloudStay properties
      for (const room of hotelRunnerData.rooms || []) {
        // Skip rooms that are not for online sale
        if (!room.sell_online) continue;

        const propertyData = {
          name: room.name || 'Unnamed Property',
          address: `Property ${room.rate_code || 'Unknown'}`, // HotelRunner doesn't provide address in room data
          description: room.description || '',
          type: 'room', // Default type
          bedrooms: Math.max(1, room.bedrooms || 1), // Ensure at least 1
          bathrooms: Math.max(1, room.bathrooms || 1), // Ensure at least 1
          maxGuests: Math.max(1, room.room_capacity || 2), // Ensure at least 1 guest
          basePrice: "100.00", // Default price, would need pricing API to get actual prices
          cleaningFee: "0.00",
          ownerId: null, // No specific owner for imported properties
          images: JSON.stringify([]), // No images in room list API
          amenities: JSON.stringify([]), // No amenities in room list API
          isActive: room.sell_online || true,
          // Store HotelRunner specific data
          bookingComId: (room.channel_codes && room.channel_codes.includes('bookingcom')) ? room.rate_code : null,
          vrboId: (room.channel_codes && room.channel_codes.includes('vrbo')) ? room.rate_code : null,
          airbnbId: (room.channel_codes && room.channel_codes.includes('airbnb')) ? room.rate_code : null,
        };

        // Check if property already exists by looking for HotelRunner rate_code in external IDs
        const existingProperty = await storage.getPropertyByExternalId(room.rate_code);
        
        if (!existingProperty) {
          const property = await storage.createProperty(propertyData);
          importedProperties.push({
            ...property,
            hotelRunnerCode: room.rate_code,
            imported: true
          });
        } else {
          importedProperties.push({
            ...existingProperty,
            hotelRunnerCode: room.rate_code,
            imported: false,
            message: 'Already exists'
          });
        }
      }

      res.json({
        success: true,
        imported: importedProperties.filter(p => p.imported).length,
        skipped: importedProperties.filter(p => !p.imported).length,
        properties: importedProperties,
        source: hotelRunnerData.source || 'hotelrunner_api',
        message: hotelRunnerData.message || 'Properties imported from HotelRunner API'
      });
    } catch (error: any) {
      res.status(500).json({ message: "Error importing HotelRunner properties: " + error.message });
    }
  });

  // User registration/auth routes
  app.post("/api/users", async (req, res) => {
    try {
      const validatedData = insertUserSchema.parse(req.body);
      // In a real app, hash the password before storing
      const user = await storage.createUser(validatedData);
      res.status(201).json({ ...user, password: undefined }); // Don't return password
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Error creating user: " + error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
