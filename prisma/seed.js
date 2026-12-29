const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // 1. Clear existing data
  await prisma.followUpReminder.deleteMany();
  await prisma.enquiryStatusLog.deleteMany();
  await prisma.enquiryItem.deleteMany();
  await prisma.enquiry.deleteMany();
  await prisma.category.deleteMany();
  await prisma.linkedDevice.deleteMany();

  // 2. Seed Categories with features and SLAs
  const catElectronics = await prisma.category.create({
    data: {
      name: "Electronics & Tech",
      color: "#2563EB",
      description: "Laptops, gadgets, IoT equipment and computer peripherals",
      slaDays: 3,
      features: JSON.stringify(["Warranty Required", "Serial Tracking", "Fragile Packing"]),
      icon: "Laptop",
    },
  });

  const catCorporate = await prisma.category.create({
    data: {
      name: "Bulk Corporate Order",
      color: "#7C3AED",
      description: "Wholesale corporate merchandise, gifts, uniforms and bulk hardware",
      slaDays: 7,
      features: JSON.stringify(["GST Invoice", "Bulk Discount", "Credit Payment (30D)", "Custom Branding"]),
      icon: "Building2",
    },
  });

  const catCustom = await prisma.category.create({
    data: {
      name: "Custom Fabrication",
      color: "#D97706",
      description: "On-demand customized items, engraving, 3D printing and tailored assemblies",
      slaDays: 5,
      features: JSON.stringify(["Sample Approval First", "50% Advance Mandatory", "CAD Review"]),
      icon: "Wrench",
    },
  });

  const catUrgent = await prisma.category.create({
    data: {
      name: "Express Delivery",
      color: "#DC2626",
      description: "Priority same-day or 24h rapid fulfillment orders",
      slaDays: 1,
      features: JSON.stringify(["Same-Day Dispatch", "Dedicated Courier", "Real-Time Tracking"]),
      icon: "Zap",
    },
  });

  const catRetail = await prisma.category.create({
    data: {
      name: "Retail Consumer",
      color: "#059669",
      description: "Standard end-consumer direct orders and walk-in purchases",
      slaDays: 2,
      features: JSON.stringify(["Doorstep Delivery", "Cash on Delivery", "Easy Return"]),
      icon: "ShoppingBag",
    },
  });

  // Calculate delivery dates
  const now = new Date();
  
  const today = new Date();
  today.setHours(17, 0, 0, 0);

  const tomorrow = new Date();
  tomorrow.setDate(now.getDate() + 1);
  tomorrow.setHours(14, 0, 0, 0);

  const inThreeDays = new Date();
  inThreeDays.setDate(now.getDate() + 3);
  inThreeDays.setHours(18, 0, 0, 0);

  const inFiveDays = new Date();
  inFiveDays.setDate(now.getDate() + 5);

  const overdueOneDay = new Date();
  overdueOneDay.setDate(now.getDate() - 1);

  // 3. Seed Enquiries across the 5 lifecycle statuses
  
  // Status: ATTEMPT
  await prisma.enquiry.create({
    data: {
      enquiryNumber: "ENQ-2611-0001",
      customerName: "Rahul Sharma",
      customerPhone: "+91 98765 43210",
      customerEmail: "rahul.sharma@example.com",
      customerAddress: "Flat 402, Green Glen Layout, Bellandur, Bengaluru",
      companyName: "Sharma Logistics Ltd.",
      productSummary: "5x High-Performance Dual-Band Enterprise WiFi Routers",
      estimatedAmount: 32500,
      advancePaid: 0,
      status: "ATTEMPT",
      priority: "HIGH",
      deliveryDate: tomorrow,
      followUpDate: today,
      deliveryAddress: "Flat 402, Green Glen Layout, Bellandur, Bengaluru",
      source: "WhatsApp",
      notes: "Customer contacted via WhatsApp catalog. Call attempted at 11 AM - customer phone was busy. Needs re-calling.",
      categoryId: catElectronics.id,
      items: {
        create: [
          {
            itemName: "Enterprise WiFi 6 Router AX3000",
            description: "Gigabit ports, PoE supported",
            quantity: 5,
            unitPrice: 6500,
            totalPrice: 32500,
          },
        ],
      },
      history: {
        create: [
          {
            fromStatus: null,
            toStatus: "ATTEMPT",
            remarks: "Initial enquiry received from WhatsApp. Call attempted; phone was busy.",
            changedBy: "Admin",
          },
        ],
      },
      reminders: {
        create: [
          {
            title: "Reattempt calling Rahul Sharma",
            reminderDate: today,
            reminderType: "ATTEMPT_FOLLOWUP",
          },
          {
            title: "Expected delivery to Bellandur",
            reminderDate: tomorrow,
            reminderType: "DELIVERY_ALERT",
          },
        ],
      },
    },
  });

  // Status: REATTEMPT
  await prisma.enquiry.create({
    data: {
      enquiryNumber: "ENQ-2611-0002",
      customerName: "Priya Nair",
      customerPhone: "+91 98230 11223",
      customerEmail: "priya.nair@techpulse.io",
      customerAddress: "TechPulse Hub, Infopark Phase 2, Kochi",
      companyName: "TechPulse Solutions",
      productSummary: "50x Custom Engraved Metal Executive Pen & Diary Sets",
      estimatedAmount: 45000,
      advancePaid: 10000,
      status: "REATTEMPT",
      priority: "URGENT",
      deliveryDate: inThreeDays,
      followUpDate: tomorrow,
      deliveryAddress: "TechPulse Hub, Infopark Phase 2, Kochi",
      source: "Website",
      notes: "First call disconnected; reattempted follow-up call. Customer asked to confirm final laser engraving font sample before final confirmation.",
      categoryId: catCorporate.id,
      items: {
        create: [
          {
            itemName: "Executive Metal Pen (Matte Black)",
            description: "Custom laser engraved company logo",
            quantity: 50,
            unitPrice: 400,
            totalPrice: 20000,
          },
          {
            itemName: "Hardbound PU Leather Diary 2026",
            description: "Embossed golden logo cover",
            quantity: 50,
            unitPrice: 500,
            totalPrice: 25000,
          },
        ],
      },
      history: {
        create: [
          {
            fromStatus: null,
            toStatus: "ATTEMPT",
            remarks: "Enquiry submitted via Web Form. Initial call made.",
            changedBy: "Admin",
          },
          {
            fromStatus: "ATTEMPT",
            toStatus: "REATTEMPT",
            remarks: "Follow-up reattempt call. Sent mockup sample via email. Awaiting font confirmation.",
            changedBy: "Admin",
          },
        ],
      },
      reminders: {
        create: [
          {
            title: "Follow up with Priya regarding font approval",
            reminderDate: tomorrow,
            reminderType: "ATTEMPT_FOLLOWUP",
          },
        ],
      },
    },
  });

  // Status: PENDING
  await prisma.enquiry.create({
    data: {
      enquiryNumber: "ENQ-2611-0003",
      customerName: "Vikram Malhotra",
      customerPhone: "+91 97112 34567",
      customerEmail: "v.malhotra@apexbuild.com",
      customerAddress: "Apex Towers, Sector 62, Noida",
      companyName: "Apex Builders & Interior",
      productSummary: "2x Custom CNC Aluminum Architectural Display Frames",
      estimatedAmount: 78000,
      advancePaid: 0,
      status: "PENDING",
      priority: "MEDIUM",
      deliveryDate: inFiveDays,
      followUpDate: inThreeDays,
      deliveryAddress: "Site Office, Plot 14, Greater Noida West",
      source: "Direct Walk-in",
      notes: "Customer visited showroom. Formal quotation shared. Pending final budget clearance from management.",
      categoryId: catCustom.id,
      items: {
        create: [
          {
            itemName: "CNC Milled Anodized Frame (6x4 ft)",
            description: "Aircraft grade aluminum 6061 with satin finish",
            quantity: 2,
            unitPrice: 39000,
            totalPrice: 78000,
          },
        ],
      },
      history: {
        create: [
          {
            fromStatus: null,
            toStatus: "PENDING",
            remarks: "Walk-in consultation. Technical specs documented & quote issued.",
            changedBy: "Admin",
          },
        ],
      },
      reminders: {
        create: [
          {
            title: "Check quote approval status with Vikram",
            reminderDate: inThreeDays,
            reminderType: "PAYMENT_DUE",
          },
        ],
      },
    },
  });

  // Status: CONFIRMED
  await prisma.enquiry.create({
    data: {
      enquiryNumber: "ENQ-2611-0004",
      customerName: "Sneha Patel",
      customerPhone: "+91 99090 88776",
      customerEmail: "sneha.patel@horizonmed.in",
      customerAddress: "Horizon Diagnostics, CG Road, Ahmedabad",
      companyName: "Horizon Healthcare",
      productSummary: "10x Medical-Grade Smart Temperature Monitoring Stations",
      estimatedAmount: 115000,
      advancePaid: 50000,
      status: "CONFIRMED",
      priority: "URGENT",
      deliveryDate: today, // Due today!
      deliveryAddress: "Horizon Diagnostics, CG Road, Ahmedabad",
      source: "Phone Call",
      notes: "Customer confirmed order! 50k advance received via NEFT. Scheduled for delivery today afternoon.",
      categoryId: catUrgent.id,
      items: {
        create: [
          {
            itemName: "Digital Infrared Thermal Scanner Station",
            description: "Auto-logging, wall mounted with siren",
            quantity: 10,
            unitPrice: 11500,
            totalPrice: 115000,
          },
        ],
      },
      history: {
        create: [
          {
            fromStatus: null,
            toStatus: "ATTEMPT",
            remarks: "Inquiry received by phone.",
            changedBy: "Admin",
          },
          {
            fromStatus: "ATTEMPT",
            toStatus: "CONFIRMED",
            remarks: "Customer approved proposal and transferred Rs 50,000 advance. Dispatch prepared.",
            changedBy: "Admin",
          },
        ],
      },
      reminders: {
        create: [
          {
            title: "Dispatch medical monitoring units to Horizon Diagnostics",
            reminderDate: today,
            reminderType: "DELIVERY_ALERT",
          },
        ],
      },
    },
  });

  // Status: PURCHASED
  await prisma.enquiry.create({
    data: {
      enquiryNumber: "ENQ-2611-0005",
      customerName: "Arjun Verma",
      customerPhone: "+91 98450 99887",
      customerEmail: "arjun.verma@gmail.com",
      customerAddress: "12/A, Indiranagar 100ft Road, Bengaluru",
      companyName: null,
      productSummary: "1x Ergonomic Mesh Executive Chair with Lumbar Support",
      estimatedAmount: 18500,
      advancePaid: 18500,
      status: "PURCHASED",
      priority: "LOW",
      deliveryDate: overdueOneDay,
      deliveryAddress: "12/A, Indiranagar 100ft Road, Bengaluru",
      source: "Referral",
      notes: "Delivered successfully! Full balance paid on delivery via UPI QR. Customer rated 5 stars.",
      categoryId: catRetail.id,
      items: {
        create: [
          {
            itemName: "Pro Ergonomic Mesh Chair",
            description: "Breathable mesh, 4D adjustable armrests",
            quantity: 1,
            unitPrice: 18500,
            totalPrice: 18500,
          },
        ],
      },
      history: {
        create: [
          {
            fromStatus: null,
            toStatus: "CONFIRMED",
            remarks: "Customer ordered chair with fast delivery request.",
            changedBy: "Admin",
          },
          {
            fromStatus: "CONFIRMED",
            toStatus: "PURCHASED",
            remarks: "Delivered to Indiranagar address. Full payment of Rs 18,500 settled.",
            changedBy: "Admin",
          },
        ],
      },
    },
  });

  // 4. Seed Linked Devices (with "Remember Device" feature enabled)
  await prisma.linkedDevice.create({
    data: {
      token: "demo_admin_desktop_token_99182a",
      deviceName: "Admin Workstation (Windows 11 - Chrome)",
      deviceType: "DESKTOP",
      browser: "Google Chrome 131",
      os: "Windows 11 Pro",
      ipAddress: "192.168.1.45",
      isRemembered: true,
      lastActive: new Date(),
    },
  });

  await prisma.linkedDevice.create({
    data: {
      token: "demo_admin_mobile_token_33451b",
      deviceName: "Admin Phone (Samsung Galaxy S24 - Chrome Mobile)",
      deviceType: "MOBILE",
      browser: "Chrome Mobile 130",
      os: "Android 14",
      ipAddress: "103.21.58.112",
      isRemembered: true,
      lastActive: new Date(Date.now() - 3600000 * 2), // 2 hours ago
    },
  });

  await prisma.linkedDevice.create({
    data: {
      token: "demo_admin_tablet_token_55872c",
      deviceName: "Field Tablet (Apple iPad Air - Safari)",
      deviceType: "TABLET",
      browser: "Safari 17.5",
      os: "iPadOS 17",
      ipAddress: "49.37.199.20",
      isRemembered: false,
      lastActive: new Date(Date.now() - 86400000 * 2), // 2 days ago
    },
  });

  console.log("Database seeded successfully with Categories, Enquiries, Status Histories, and Linked Devices!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
