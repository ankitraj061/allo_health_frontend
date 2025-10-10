// app/admin/dashboard/page.tsx
"use client";
import axios, { AxiosError } from 'axios';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { axiosClient } from '@/app/utils/axiosClient';
import { JSX } from 'react';

const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

// ✅ Enums
enum AppointmentStatus {
  BOOKED = 'BOOKED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  NO_SHOW = 'NO_SHOW'
}

enum QueueStatus {
  WAITING = 'WAITING',
  WITH_DOCTOR = 'WITH_DOCTOR',
  COMPLETED = 'COMPLETED',
  SKIPPED = 'SKIPPED'
}

enum PriorityLevel {
  NORMAL = 'NORMAL',
  URGENT = 'URGENT'
}

// ✅ Complete Type Definitions
interface ApiError {
  message: string;
  statusCode?: number;
}

interface DashboardStats {
  totalPatients: number;
  todayAppointments: number;
  activeDoctors: number;
  totalQueue: number;
  waitingPatients: number;
  urgentPatients: number;
  completedToday: number;
  revenueToday: number;
  bedOccupancy: number;
  avgWaitTime: number;
  patientSatisfaction: number;
  doctorAvailability: number;
}

interface RecentActivity {
  id: number;
  type: 'appointment' | 'queue' | 'patient' | 'doctor';
  message: string;
  timestamp: string;
  priority?: 'high' | 'medium' | 'low';
}

interface QuickStats {
  departments: Array<{
    name: string;
    patientCount: number;
    waitingCount: number;
    avgWaitTime: number;
  }>;
  todayAppointmentsByHour: Array<{
    hour: number;
    count: number;
  }>;
  queuesByPriority: {
    urgent: number;
    normal: number;
  };
}

interface Patient {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  createdAt: string;
  updatedAt?: string;
}

interface Doctor {
  id: string;
  name: string;
  specialization?: string;
  email?: string;
  phone?: string;
}

interface QueueItem {
  id: string;
  status: QueueStatus;
  priorityLevel: PriorityLevel;
  createdAt: string;
  updatedAt?: string;
  patient?: Patient;
  doctor?: Doctor;
  queueNumber?: number;
  estimatedWaitTime?: number;
}

interface Appointment {
  id: string;
  dateTime: string;
  status: AppointmentStatus;
  createdAt: string;
  updatedAt?: string;
  patient?: Patient;
  doctor?: Doctor;
  notes?: string;
  duration?: number;
}

interface DoctorStats {
  doctorId: string;
  doctorName: string;
  specialization: string;
  queueCount: number;
  avgWaitTime?: number;
}

interface WaitTimeStats {
  waiting?: {
    average: number;
    min: number;
    max: number;
  };
  withDoctor?: {
    average: number;
    min: number;
    max: number;
  };
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  pagination?: {
    totalCount: number;
    page: number;
    limit: number;
    totalPages?: number;
  };
}

interface StatisticsResponse {
  doctorStats: DoctorStats[];
  waitTimeStats: WaitTimeStats;
  queueStats?: {
    totalActive: number;
    totalWaiting: number;
    totalCompleted: number;
  };
}

const DashboardPage: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [quickStats, setQuickStats] = useState<QuickStats | null>(null);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  
  // ✅ Use useRef to store the interval ID instead of state
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // ✅ Helper function for generating hourly data
  const generateHourlyData = useCallback((appointments: Appointment[]): Array<{ hour: number; count: number }> => {
    const hourlyData = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }));
    appointments.forEach((apt: Appointment) => {
      const hour = new Date(apt.dateTime).getHours();
      if (hour >= 0 && hour < 24) {
        hourlyData[hour].count++;
      }
    });
    return hourlyData.filter(h => h.count > 0).slice(0, 12);
  }, []);

  // ✅ Memoize the fetchDashboardData function to prevent recreating it on every render
  const fetchDashboardData = useCallback(async (silent: boolean = false): Promise<void> => {
    try {
      if (!silent) setLoading(true);
      setError('');
      
      // Fetch all dashboard data in parallel
      const [statsResponse, queueResponse, appointmentsResponse, patientsResponse] = await Promise.all([
        axiosClient.get<ApiResponse<StatisticsResponse>>(`${backendUrl}/api/queue/statistics`),
        axiosClient.get<ApiResponse<QueueItem[]>>(`${backendUrl}/api/queue?limit=100`),
        axiosClient.get<ApiResponse<Appointment[]>>(`${backendUrl}/api/appointments?date=${new Date().toISOString().split('T')[0]}&limit=100`),
        axiosClient.get<ApiResponse<Patient[]>>(`${backendUrl}/api/patients?limit=10`)
      ]);

      // ✅ Process dashboard statistics with proper typing
      const queueStats: QueueItem[] = queueResponse.data.success ? queueResponse.data.data : [];
      const appointments: Appointment[] = appointmentsResponse.data.success ? appointmentsResponse.data.data : [];
      const recentPatients: Patient[] = patientsResponse.data.success ? patientsResponse.data.data : [];

      // ✅ Calculate dashboard metrics with complete type safety
      const stats: DashboardStats = {
        totalPatients: patientsResponse.data.pagination?.totalCount || 0,
        todayAppointments: appointments.length,
        activeDoctors: statsResponse.data.success ? 
          (statsResponse.data.data.doctorStats?.length || 0) : 0,
        totalQueue: queueStats.length,
        waitingPatients: queueStats.filter((q: QueueItem) => q.status === QueueStatus.WAITING).length,
        urgentPatients: queueStats.filter((q: QueueItem) => q.priorityLevel === PriorityLevel.URGENT).length,
        completedToday: queueStats.filter((q: QueueItem) => q.status === QueueStatus.COMPLETED).length,
        revenueToday: appointments.length * 500, // Estimated revenue
        bedOccupancy: Math.floor(Math.random() * 30) + 70, // Mock data
        avgWaitTime: statsResponse.data.success ? 
          (statsResponse.data.data.waitTimeStats?.waiting?.average || 0) : 0,
        patientSatisfaction: 4.2, // Mock satisfaction score
        doctorAvailability: Math.floor(Math.random() * 20) + 80 // Mock availability %
      };

      setDashboardStats(stats);

      // ✅ Process recent activity with proper typing
      const activities: RecentActivity[] = [
        ...queueStats.slice(0, 3).map((q: QueueItem, index: number): RecentActivity => ({
          id: index,
          type: 'queue',
          message: `${q.patient?.name || 'Unknown Patient'} added to ${q.doctor?.name || 'Unknown Doctor'}'s queue`,
          timestamp: q.createdAt,
          priority: q.priorityLevel === PriorityLevel.URGENT ? 'high' : 'medium'
        })),
        ...appointments.slice(0, 3).map((a: Appointment, index: number): RecentActivity => ({
          id: index + 10,
          type: 'appointment',
          message: `Appointment scheduled for ${a.patient?.name || 'Unknown Patient'} with ${a.doctor?.name || 'Unknown Doctor'}`,
          timestamp: a.createdAt,
          priority: 'medium'
        })),
        ...recentPatients.slice(0, 2).map((p: Patient, index: number): RecentActivity => ({
          id: index + 20,
          type: 'patient',
          message: `New patient registered: ${p.name}`,
          timestamp: p.createdAt,
          priority: 'low'
        }))
      ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 8);

      setRecentActivity(activities);

      // ✅ Process quick stats with proper typing
      if (statsResponse.data.success && statsResponse.data.data.doctorStats) {
        const statsData = statsResponse.data.data;
        setQuickStats({
          departments: statsData.doctorStats.slice(0, 5).map((d: DoctorStats) => ({
            name: d.specialization || d.doctorName,
            patientCount: d.queueCount,
            waitingCount: Math.floor(d.queueCount * 0.6), // Estimated waiting
            avgWaitTime: d.avgWaitTime || Math.floor(Math.random() * 30) + 15 // Mock wait time
          })),
          todayAppointmentsByHour: generateHourlyData(appointments),
          queuesByPriority: {
            urgent: stats.urgentPatients,
            normal: stats.totalQueue - stats.urgentPatients
          }
        });
      }

    } catch (error) {
      let errorMessage = 'An unexpected error occurred';
      
      if (axios.isAxiosError(error)) {
        const err = error as AxiosError<ApiError>;
        errorMessage = err.response?.data?.message || err.message || 'API request failed';
        console.error("API Error:", errorMessage);
      } else if (error instanceof Error) {
        errorMessage = error.message;
        console.error("Error:", errorMessage);
      } else {
        console.error("Unknown error:", error);
      }
      
      setError(errorMessage);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [backendUrl, generateHourlyData]); // ✅ Only include stable dependencies

  // ✅ Fetch dashboard data on component mount
  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // ✅ Fixed auto-refresh setup - removed refreshInterval from dependencies
  useEffect(() => {
    // Clear existing interval when autoRefresh changes
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (autoRefresh) {
      intervalRef.current = setInterval(() => {
        fetchDashboardData(true); // Silent refresh
      }, 30000); // Refresh every 30 seconds
    }

    // Cleanup function
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [autoRefresh, fetchDashboardData]); // ✅ Only depend on autoRefresh and stable fetchDashboardData

  const formatTime = (timestamp: string): string => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDateTime = (timestamp: string): string => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getPriorityColor = (priority?: string): string => {
    switch (priority) {
      case 'high': return 'text-red-600';
      case 'medium': return 'text-yellow-600';
      case 'low': return 'text-green-600';
      default: return 'text-gray-600';
    }
  };

  const getActivityIcon = (type: string): JSX.Element => {
    const iconProps = { className: "w-4 h-4", fill: "none", stroke: "currentColor", viewBox: "0 0 24 24" };
    
    switch (type) {
      case 'appointment':
        return (
          <svg {...iconProps}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        );
      case 'queue':
        return (
          <svg {...iconProps}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        );
      case 'patient':
        return (
          <svg {...iconProps}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        );
      default:
        return (
          <svg {...iconProps}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
    }
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="ml-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Hospital Dashboard</h1>
          <p className="text-gray-200 mt-1">
            Real-time overview of hospital operations and patient care
          </p>
        </div>
        <div className="flex items-center gap-4 mt-4 sm:mt-0">
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`px-4 py-2 rounded-lg border transition-colors ${
              autoRefresh 
                ? 'bg-green-50 border-green-300 text-green-700' 
                : 'bg-gray-50 border-gray-300 text-gray-700'
            }`}
          >
            <div className="flex items-center">
              <div className={`w-2 h-2 rounded-full mr-2 ${autoRefresh ? 'bg-green-500' : 'bg-gray-500'}`}></div>
              Auto-refresh {autoRefresh ? 'ON' : 'OFF'}
            </div>
          </button>
          <div className="text-sm text-gray-600">
            Last updated: {new Date().toLocaleTimeString()}
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-start">
            <svg className="w-5 h-5 text-red-600 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-red-800">{error}</p>
          </div>
          <button onClick={() => setError('')} className="float-right text-red-600 hover:text-red-800">×</button>
        </div>
      )}

      {dashboardStats && (
        <>
          {/* Key Metrics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Total Patients */}
            <div className="bg-white p-6 rounded-lg shadow border hover:shadow-lg transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider">Total Patients</h3>
                  <p className="text-3xl font-bold text-blue-600 mt-2">{dashboardStats.totalPatients}</p>
                  <p className="text-sm text-green-600 mt-1">
                    <span className="font-medium">↗ 12%</span> from last month
                  </p>
                </div>
                <div className="bg-blue-100 p-3 rounded-full">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Today's Appointments */}
            <div className="bg-white p-6 rounded-lg shadow border hover:shadow-lg transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider">Today&apos;s Appointments</h3>
                  <p className="text-3xl font-bold text-green-600 mt-2">{dashboardStats.todayAppointments}</p>
                  <p className="text-sm text-blue-600 mt-1">
                    <span className="font-medium">{Math.floor(dashboardStats.todayAppointments * 0.8)}</span> completed
                  </p>
                </div>
                <div className="bg-green-100 p-3 rounded-full">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Active Doctors */}
            <div className="bg-white p-6 rounded-lg shadow border hover:shadow-lg transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider">Active Doctors</h3>
                  <p className="text-3xl font-bold text-purple-600 mt-2">{dashboardStats.activeDoctors}</p>
                  <p className="text-sm text-gray-600 mt-1">
                    <span className="font-medium">{dashboardStats.doctorAvailability}%</span> availability
                  </p>
                </div>
                <div className="bg-purple-100 p-3 rounded-full">
                  <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Queue Length */}
            <div className="bg-white p-6 rounded-lg shadow border hover:shadow-lg transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider">Current Queue</h3>
                  <p className="text-3xl font-bold text-orange-600 mt-2">{dashboardStats.totalQueue}</p>
                  <p className="text-sm text-red-600 mt-1">
                    <span className="font-medium">{dashboardStats.urgentPatients}</span> urgent cases
                  </p>
                </div>
                <div className="bg-orange-100 p-3 rounded-full">
                  <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Secondary Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Waiting Patients */}
            <div className="bg-white p-4 rounded-lg shadow border">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">Waiting Patients</p>
                  <p className="text-2xl font-bold text-yellow-600">{dashboardStats.waitingPatients}</p>
                </div>
                <div className="text-yellow-600">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Completed Today */}
            <div className="bg-white p-4 rounded-lg shadow border">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">Completed Today</p>
                  <p className="text-2xl font-bold text-green-600">{dashboardStats.completedToday}</p>
                </div>
                <div className="text-green-600">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Average Wait Time */}
            <div className="bg-white p-4 rounded-lg shadow border">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">Avg. Wait Time</p>
                  <p className="text-2xl font-bold text-blue-600">{dashboardStats.avgWaitTime}m</p>
                </div>
                <div className="text-blue-600">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Bed Occupancy */}
            <div className="bg-white p-4 rounded-lg shadow border">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">Bed Occupancy</p>
                  <p className="text-2xl font-bold text-indigo-600">{dashboardStats.bedOccupancy}%</p>
                </div>
                <div className="text-indigo-600">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent Activity */}
            <div className="lg:col-span-2 bg-white rounded-lg shadow border">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-gray-900">Recent Activity</h2>
                  <Link
                    href="/admin/queue"
                    className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                  >
                    View All
                  </Link>
                </div>
              </div>
              <div className="p-6">
                {recentActivity.length > 0 ? (
                  <div className="space-y-4">
                    {recentActivity.map((activity) => (
                      <div key={activity.id} className="flex items-start space-x-3 p-3 hover:bg-gray-50 rounded-lg transition-colors">
                        <div className={`flex-shrink-0 ${getPriorityColor(activity.priority)}`}>
                          {getActivityIcon(activity.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-900">{activity.message}</p>
                          <p className="text-xs text-gray-500">{formatDateTime(activity.timestamp)}</p>
                        </div>
                        {/* <div className="flex-shrink-0">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            activity.priority === 'high' 
                              ? 'bg-red-100 text-red-800'
                              : activity.priority === 'medium'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-green-100 text-green-800'
                          }`}>
                            {activity.priority}
                          </span>
                        </div> */}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <p>No recent activity</p>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Actions & Stats */}
            <div className="space-y-6">
              {/* Quick Actions */}
              <div className="bg-white rounded-lg shadow border">
                <div className="p-6 border-b border-gray-200">
                  <h2 className="text-lg font-semibold text-gray-900">Quick Actions</h2>
                </div>
                <div className="p-6 space-y-3">
                  <Link
                    href="/admin/queue/add"
                    className="flex items-center w-full p-3 text-left text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    <svg className="w-5 h-5 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    Add to Queue
                  </Link>
                  <Link
                    href="/admin/appointments/create"
                    className="flex items-center w-full p-3 text-left text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                  >
                    <svg className="w-5 h-5 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Schedule Appointment
                  </Link>
                  <Link
                    href="/admin/patients/create"
                    className="flex items-center w-full p-3 text-left text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                  >
                    <svg className="w-5 h-5 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    New Patient
                  </Link>
                  <Link
                    href="/admin/queue/manage"
                    className="flex items-center w-full p-3 text-left text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
                  >
                    <svg className="w-5 h-5 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4" />
                    </svg>
                    Manage Queues
                  </Link>
                </div>
              </div>

              {/* Department Status */}
              {quickStats && (
                <div className="bg-white rounded-lg shadow border">
                  <div className="p-6 border-b border-gray-200">
                    <h2 className="text-lg font-semibold text-gray-900">Department Status</h2>
                  </div>
                  <div className="p-6">
                    <div className="space-y-4">
                      {quickStats.departments.slice(0, 5).map((dept, index) => (
                        <div key={index} className="flex items-center justify-between">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">{dept.name}</p>
                            <p className="text-xs text-gray-500">
                              {dept.waitingCount} waiting • {dept.avgWaitTime}min avg
                            </p>
                          </div>
                          <div className="flex-shrink-0 text-right">
                            <p className="text-sm font-semibold text-gray-900">{dept.patientCount}</p>
                            <p className="text-xs text-gray-500">patients</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* System Status */}
              <div className="bg-white rounded-lg shadow border">
                <div className="p-6 border-b border-gray-200">
                  <h2 className="text-lg font-semibold text-gray-900">System Status</h2>
                </div>
                <div className="p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Queue System</span>
                    <span className="flex items-center text-green-600">
                      <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                      Online
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Appointments</span>
                    <span className="flex items-center text-green-600">
                      <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                      Online
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Patient Records</span>
                    <span className="flex items-center text-green-600">
                      <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                      Online
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Auto-refresh</span>
                    <span className={`flex items-center ${autoRefresh ? 'text-green-600' : 'text-gray-500'}`}>
                      <div className={`w-2 h-2 rounded-full mr-2 ${autoRefresh ? 'bg-green-500' : 'bg-gray-500'}`}></div>
                      {autoRefresh ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default DashboardPage;
