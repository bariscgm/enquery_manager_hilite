import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EnquiryFlow - Customer Enquiry & Order Management (MVC)",
  description: "Next.js MVC Enquiry Management System with delivery dates, status lifecycle (Attempt, Reattempt, Pending, Confirm, Purchased), categories & features, and linked device remember option.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50/70 text-slate-900 antialiased selection:bg-blue-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}
