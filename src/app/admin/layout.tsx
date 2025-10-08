// app/admin/layout.tsx
"use client";

import React, { useState } from "react";
import Sidebar from "./Sidebar"; // ✅ Fixed path

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-900 overflow-hidden">
      {/* ✅ Sidebar - Fixed position */}
      <Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)} />

      {/* ✅ Main Content Area - Properly positioned */}
      <div className="flex-1 flex flex-col lg:ml-0">
        {/* Header - Fixed at top */}
        <header className="flex items-center justify-between bg-white dark:bg-gray-800 shadow p-4 z-10 flex-shrink-0">
          <button
            className="lg:hidden text-gray-700 dark:text-gray-300"
            onClick={() => setSidebarOpen(true)}
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>
          <h1 className="text-lg font-semibold text-gray-800 dark:text-white">
            Admin Dashboard
          </h1>
        </header>

        {/* ✅ Main Content - Scrollable */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
