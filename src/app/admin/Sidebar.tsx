// components/layout/Sidebar.tsx
"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { logoutUser } from '../authSlice';
import { useDispatch } from 'react-redux';
import { AppDispatch } from '../sotre/store';


// Types
interface MenuItem {
  title: string;
  icon: string;
  path?: string;
  action?: string;
  single?: boolean;
  submenu?: SubMenuItem[];
}

interface SubMenuItem {
  title: string;
  icon: string;
  path?: string;
  action?: string;
}

// Sidebar menu items data
const sidebarMenuItems: MenuItem[] = [
  {
    title: "Dashboard",
    icon: "🏠",
    path: "/admin/dashboard",
    single: true
  },
  {
    title: "Patient Management",
    icon: "👥",
    submenu: [
      { title: "All Patients", icon: "📋", path: "/admin/patients" },
      { title: "Add Patient", icon: "➕", path: "/admin/patients/create" },
      { title: "Search Patients", icon: "🔍", path: "/admin/patients/search" }
    ]
  },
  {
    title: "Doctor Information", 
    icon: "👨‍⚕️",
    submenu: [
      { title: "All Doctors", icon: "👨‍⚕️", path: "/admin/doctors" },
      { title: "Doctor Schedules", icon: "📅", path: "/admin/doctors/schedules" },
      { title: "Doctor Leaves", icon: "🏥", path: "/admin/doctors/leaves" }
    ]
  },
  {
    title: "Appointments",
    icon: "📅", 
    submenu: [
      { title: "All Appointments", icon: "📋", path: "/admin/appointments" },
      { title: "Book Appointment", icon: "➕", path: "/admin/appointments/create" },
      { title: "Calendar View", icon: "📊", path: "/admin/appointments/calendar" },
      { title: "Search Appointments", icon: "🔍", path: "/admin/appointments/search" }
    ]
  },
  {
    title: "Queue Management",
    icon: "⏱️",
    submenu: [
      { title: "Current Queue", icon: "📊", path: "/admin/queue" },
      { title: "Add to Queue", icon: "➕", path: "/admin/queue/add" },
      { title: "Manage Queue", icon: "⚡", path: "/admin/queue/manage" },
      { title: "Doctor Queues", icon: "👨‍⚕️", path: "/admin/queue/doctors" }
    ]
  },
  {
    title: "Reports & Analytics",
    icon: "📊",
    submenu: [
      { title: "Reports Dashboard", icon: "📈", path: "/reports" },
      { title: "Appointment Stats", icon: "📅", path: "/reports/appointments" },
      { title: "Doctor Reports", icon: "👨‍⚕️", path: "/reports/doctors" },
      { title: "Patient Analytics", icon: "👥", path: "/reports/patients" }
    ]
  },
  {
    title: "Settings & Profile",
    icon: "⚙️",
    submenu: [
      { title: "My Profile", icon: "👤", path: "/profile" },
      { title: "Logout", icon: "🔒", action: "logout" }
    ]
  }
];

// Submenu component
interface SubMenuProps {
  item: MenuItem;
  isOpen: boolean;
  onToggle: () => void;
  currentPath: string;
  onLogout: () => void;
}

const SubMenu: React.FC<SubMenuProps> = ({ item, isOpen, onToggle, currentPath, onLogout }) => {
  const router = useRouter();

  const handleClick = (subItem: SubMenuItem) => {
    if (subItem.action === 'logout') {
      onLogout();
    } else if (subItem.path) {
      router.push(subItem.path);
    }
  };

  return (
    <div className="mb-2">
      <button
        onClick={onToggle}
        className={`w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors duration-200 ${
          item.submenu?.some(sub => sub.path === currentPath) 
            ? 'bg-blue-50 dark:bg-blue-900 text-blue-700 dark:text-blue-300' 
            : 'text-gray-700 dark:text-gray-200'
        }`}
      >
        <div className="flex items-center">
          <span className="text-xl mr-3">{item.icon}</span>
          <span className="font-medium">{item.title}</span>
        </div>
        <svg
          className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      
      {isOpen && item.submenu && (
        <div className="mt-2 ml-4 space-y-1">
          {item.submenu.map((subItem, index) => (
            <button
              key={index}
              onClick={() => handleClick(subItem)}
              className={`w-full flex items-center px-4 py-2 text-sm rounded-md transition-colors duration-200 ${
                currentPath === subItem.path
                  ? 'bg-blue-100 dark:bg-blue-800 text-blue-700 dark:text-blue-300'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
              }`}
            >
              <span className="text-base mr-3">{subItem.icon}</span>
              <span>{subItem.title}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// Main Sidebar component
interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onToggle }) => {
  const router = useRouter();
  const pathname = usePathname();
  const [openMenus, setOpenMenus] = useState<{ [key: string]: boolean }>({});

  const dispatch = useDispatch<AppDispatch>();


  const toggleSubmenu = (index: number) => {
    setOpenMenus(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  const handleLogout = async () => {
    await dispatch(logoutUser());
    router.push('/accounts/login');
  };

  const handleSingleItemClick = (item: MenuItem) => {
    if (item.path) {
      router.push(item.path);
    }
  };

  return (
    <>
      {/* Backdrop for mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-black bg-opacity-50 lg:hidden"
          onClick={onToggle}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 z-30 h-screen w-64 bg-white dark:bg-gray-800 shadow-lg transform transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 lg:static lg:inset-0`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-bold text-gray-800 dark:text-white">
            🏥 Hospital Manager
          </h2>
          <button
            onClick={onToggle}
            className="lg:hidden text-gray-500 hover:text-gray-700 dark:text-gray-300 dark:hover:text-white"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 py-6 overflow-y-auto">
          <div className="space-y-2">
            {sidebarMenuItems.map((item, index) => (
              <div key={index}>
                {item.single ? (
                  <Link
                    href={item.path || '#'}
                    className={`flex items-center px-4 py-3 rounded-lg transition-colors duration-200 ${
                      pathname === item.path
                        ? 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300'
                        : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'
                    }`}
                    onClick={() => handleSingleItemClick(item)}
                  >
                    <span className="text-xl mr-3">{item.icon}</span>
                    <span className="font-medium">{item.title}</span>
                  </Link>
                ) : (
                  <SubMenu
                    item={item}
                    isOpen={openMenus[index] || false}
                    onToggle={() => toggleSubmenu(index)}
                    currentPath={pathname}
                    onLogout={handleLogout}
                  />
                )}
              </div>
            ))}
          </div>
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 dark:border-gray-700">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
              <span className="text-white text-sm font-semibold">👤</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                Front Desk Staff
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                Hospital Management
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
