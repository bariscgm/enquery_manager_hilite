# EnquiryFlow - Customer Enquiry & Order Management System

A high-performance Customer Enquiry & Order Management web application built with **Next.js (App Router)** following the **Model-View-Controller (MVC)** architectural pattern.

---

## 🌟 Key Features

### 1. Specific Date of Delivery (Admin Scheduled)
- Schedule an exact target delivery date for every customer enquiry.
- Automated delivery countdown & urgency tags:
  - 🚨 **Overdue**: Immediate red highlight with day counter
  - ⚡ **Deliver Today!**: Amber pulsating badge
  - ⏰ **Due Tomorrow**: High priority notification
  - 📅 **Upcoming**: Exact days remaining
- Top **Delivery Attention Required Banner** highlighting urgent deliveries requiring dispatch or follow-up.

### 2. Comprehensive Status Lifecycle Pipeline
Seamlessly track each customer through all 5 critical stages:
1. **Attempt**: Initial customer outreach initiated (phone, WhatsApp, email).
2. **Reattempt**: Customer was busy/unavailable; follow-up scheduled.
3. **Pending**: Quotation or proposal submitted; awaiting customer decision or budget approval.
4. **Confirmed**: Order agreed upon, delivery date locked, advance payment recorded.
5. **Purchased**: Order delivered, final payment settled (triggers interactive confetti celebration 🎉).

### 3. Full Audit Trail & Status History Log
- Every status transition is automatically tracked with:
  - Who changed it (e.g. Admin)
  - Exact timestamp
  - Detailed remarks and follow-up notes (e.g., *"Customer requested catalog"*, *"Confirmed delivery for Friday afternoon"*, *"Paid via UPI QR"*)
- Complete chronological timeline visible in the **Enquiry Details Modal**.

### 4. "Remembering Option" & Linked Device Management
- **Remember This Device**: Stores a secure, 365-day persistent token cookie so admins remain logged in across browser restarts.
- **Linked Devices Dashboard**:
  - View all authorized devices (Desktop Workstations, Mobile Safari, Tablets)
  - Displays device OS, browser version, IP address, and last active timestamp
  - Current device identifier
  - One-click **Unlink / Revoke Session** for lost or obsolete devices
  - Test linked device push/desktop notification alerts for upcoming deliveries

### 5. Categorization with Custom Features & SLAs
- Group customer enquiries into customizable categories (e.g., *Electronics & Tech*, *Bulk Corporate Orders*, *Custom Fabrication*, *Express Delivery*, *Retail Consumer*).
- Define custom feature tags per category:
  - `✓ Warranty Required`
  - `✓ Serial Tracking`
  - `✓ 50% Advance Mandatory`
  - `✓ GST Invoice`
  - `✓ Same-Day Dispatch`
  - `✓ Doorstep Delivery`
- Standard SLA Turnaround time in days.

---

## 🏗️ MVC Architecture Overview

The application strictly separates concerns into clean Model, View, and Controller layers:

```
src/
├── models/                     # MODEL LAYER (Data access & schema logic)
│   ├── types.ts                # TypeScript interfaces & DTOs
│   ├── enquiryModel.ts         # Enquiry queries, creation, status logs & mutations
│   ├── categoryModel.ts        # Category CRUD & feature tags
│   └── deviceModel.ts          # Linked devices, remember-me tokens & sessions
│
├── controllers/                # CONTROLLER LAYER (Business logic & workflows)
│   ├── enquiryController.ts    # Enquiry validation, date logic & status transitions
│   ├── categoryController.ts   # Category logic & feature tags
│   ├── deviceController.ts     # Device fingerprinting, heartbeat & cookie persistence
│   └── analyticsController.ts  # Conversion funnel, revenue & delivery metrics
│
├── views/                      # VIEW LAYER (UI components & presentation)
│   ├── Navbar.tsx              # Navigation, device status pill & delivery alert bell
│   ├── DeliveryAlertsBanner.tsx# Urgent delivery banner (overdue & today's deliveries)
│   ├── AnalyticsStatsView.tsx  # KPI cards (Conversion rate, revenue, pipeline counts)
│   ├── KanbanBoardView.tsx     # 5-Column visual Kanban pipeline with quick transitions
│   ├── EnquiryTableView.tsx    # Filterable & searchable data table with date sorting
│   ├── CategoryManagerView.tsx # Category & custom feature tags manager
│   ├── LinkedDevicesView.tsx   # "Remember Me" toggle & linked device management
│   ├── EnquiryFormModal.tsx    # Add / Edit enquiry modal with delivery date & items
│   └── EnquiryDetailModal.tsx  # Detail modal with audit history log timeline & WhatsApp/call
│
└── app/                        # ROUTE DISPATCHERS (Next.js App Router)
    ├── api/                    # Thin API route handlers dispatching to Controllers
    │   ├── enquiries/          # /api/enquiries, /api/enquiries/[id], /api/enquiries/[id]/status
    │   ├── categories/         # /api/categories, /api/categories/[id]
    │   ├── devices/            # /api/devices, /api/devices/toggle-remember
    │   └── analytics/          # /api/analytics
    ├── page.tsx                # Main controller dashboard page orchestrating views
    └── layout.tsx              # Root HTML & body layout
```

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Initialize Database & Seed Sample Data
The project uses SQLite with Prisma for zero-configuration, instant local execution:
```bash
npx prisma db push
node prisma/seed.js
```

### 3. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000][
  def] in your browser.

### 4. Build for Production
```bash
npm run build
npm star


```


[def]: http://localhost:3000