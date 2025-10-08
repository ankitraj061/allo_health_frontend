// app/admin/queue/doctors/page.tsx
"use client";
import axios ,{ AxiosError, } from 'axios';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { axiosClient } from '@/app/utils/axiosClient';

const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

interface ApiError {
    message: string;
    statusCode?: number;
}

// Types
interface Patient {
  id: number;
  name: string;
  age: number;
  gender: string;
  phone: string;
  diseaseType: string;
}

interface Doctor {
  id: number;
  name: string;
  specialization: string;
  location: string;
  timePerPatient: number;
}

interface Appointment {
  id: number;
  dateTime: string;
  status: string;
}

interface QueueEntry {
  id: number;
  status: string;
  priorityLevel: string;
  createdAt: string;
  waitTimeMinutes: number;
  queuePosition: number | null;
  patient: Patient;
  appointment?: Appointment;
}

interface QueueStats {
  total: number;
  waiting: number;
  withDoctor: number;
  completed: number;
  skipped: number;
  urgent: number;
  normal: number;
  averageWaitTime: number;
}

interface DoctorQueueData {
  doctor: Doctor;
  queue: QueueEntry[];
  stats: QueueStats;
}

// Constants
const STATUS_COLORS = {
  WAITING: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  WITH_DOCTOR: 'bg-blue-100 text-blue-800 border-blue-300',
  COMPLETED: 'bg-green-100 text-green-800 border-green-300',
  SKIPPED: 'bg-gray-100 text-gray-800 border-gray-300'
};

const PRIORITY_COLORS = {
  URGENT: 'bg-red-100 text-red-800 border-red-300',
  NORMAL: 'bg-green-100 text-green-800 border-green-300'
};

const DoctorQueuesPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');

  // Data states
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorQueues, setDoctorQueues] = useState<{ [key: number]: DoctorQueueData }>({});
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  // Filter states
  const [specializationFilter, setSpecializationFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('waiting'); // waiting, total, averageWait

  // Auto-refresh
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState<NodeJS.Timeout | null>(null);

  // Modal states
  const [selectedDoctorQueue, setSelectedDoctorQueue] = useState<DoctorQueueData | null>(null);
  const [showQueueModal, setShowQueueModal] = useState(false);

  // Fetch doctors and their queues on component mount
  useEffect(() => {
    fetchDoctorsAndQueues();
  }, [selectedDate]);

  // Auto-refresh setup
  useEffect(() => {
    if (autoRefresh) {
      const interval = setInterval(() => {
        fetchDoctorsAndQueues(true); // Silent refresh
      }, 30000); // Refresh every 30 seconds
      setRefreshInterval(interval);
      
      return () => clearInterval(interval);
    } else if (refreshInterval) {
      clearInterval(refreshInterval);
      setRefreshInterval(null);
    }
  }, [autoRefresh, selectedDate]);

  const fetchDoctorsAndQueues = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      
      // Fetch all doctors first
      const doctorsResponse = await axiosClient.get(`${backendUrl}/api/doctors`);
      if (!doctorsResponse.data.success) {
        throw new Error('Failed to fetch doctors');
      }

      const doctorsList = doctorsResponse.data.data || [];
      setDoctors(doctorsList);

      // Fetch queue data for each doctor
      const queuePromises = doctorsList.map(async (doctor: Doctor) => {
        try {
          const queueResponse = await axiosClient.get(
            `${backendUrl}/api/queue/doctor/${doctor.id}?date=${selectedDate}`
          );
          if (queueResponse.data.success) {
            return {
              doctorId: doctor.id,
              data: queueResponse.data.data
            };
          }
          return { doctorId: doctor.id, data: null };
        } catch (error) {
          console.error(`Failed to fetch queue for doctor ${doctor.id}:`, error);
          return { doctorId: doctor.id, data: null };
        }
      });

      const queueResults = await Promise.all(queuePromises);
      
      // Organize queue data by doctor ID
      const queuesByDoctor: { [key: number]: DoctorQueueData } = {};
      queueResults.forEach(result => {
        if (result.data) {
          queuesByDoctor[result.doctorId] = result.data;
        }
      });

      setDoctorQueues(queuesByDoctor);
    } catch (error) {
        // 👇 Type-safe error handling
        if (axios.isAxiosError(error)) {
          const err = error as AxiosError<ApiError>;
          console.error("API Error:", err.response?.data?.message || err.message);
          throw new Error(err.response?.data?.message || "Something went wrong");
        } else {
          throw new Error("Unexpected error");
        }
      }finally {
      if (!silent) setLoading(false);
    }
  };

  // Filter and sort doctors based on criteria
  const getFilteredAndSortedDoctors = () => {
    const filtered = doctors.filter(doctor => {
      const queue = doctorQueues[doctor.id];
      
      // Specialization filter
      if (specializationFilter && doctor.specialization !== specializationFilter) {
        return false;
      }
      
      // Location filter
      if (locationFilter && doctor.location !== locationFilter) {
        return false;
      }
      
      // Status filter
      if (statusFilter) {
        if (!queue) return statusFilter === 'no_queue';
        
        switch (statusFilter) {
          case 'busy':
            return queue.stats.withDoctor > 0;
          case 'available':
            return queue.stats.withDoctor === 0 && queue.stats.waiting > 0;
          case 'idle':
            return queue.stats.waiting === 0 && queue.stats.withDoctor === 0;
          case 'has_urgent':
            return queue.stats.urgent > 0;
          default:
            return true;
        }
      }
      
      return true;
    });

    // Sort doctors
    filtered.sort((a, b) => {
      const queueA = doctorQueues[a.id];
      const queueB = doctorQueues[b.id];
      
      switch (sortBy) {
        case 'waiting':
          return (queueB?.stats.waiting || 0) - (queueA?.stats.waiting || 0);
        case 'total':
          return (queueB?.stats.total || 0) - (queueA?.stats.total || 0);
        case 'averageWait':
          return (queueB?.stats.averageWaitTime || 0) - (queueA?.stats.averageWaitTime || 0);
        case 'urgent':
          return (queueB?.stats.urgent || 0) - (queueA?.stats.urgent || 0);
        case 'name':
          return a.name.localeCompare(b.name);
        default:
          return 0;
      }
    });

    return filtered;
  };

  const handleCallNextPatient = async (doctorId: number) => {
    try {
      const response = await axiosClient.put(`${backendUrl}/api/queue/doctor/${doctorId}/call-next`);
      if (response.data.success) {
        setSuccess(`Next patient called for ${doctorQueues[doctorId]?.doctor.name}`);
        await fetchDoctorsAndQueues(true);
      }
    } catch (error) {
        // 👇 Type-safe error handling
        if (axios.isAxiosError(error)) {
          const err = error as AxiosError<ApiError>;
          console.error("API Error:", err.response?.data?.message || err.message);
          throw new Error(err.response?.data?.message || "Something went wrong");
        } else {
          throw new Error("Unexpected error");
        }
      }
  };

  const formatWaitTime = (minutes: number) => {
    if (minutes < 60) {
      return `${minutes}m`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  };

  const formatDateTime = (dateTime: string) => {
    return new Date(dateTime).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusColor = (status: string) => {
    return STATUS_COLORS[status as keyof typeof STATUS_COLORS] || 'bg-gray-100 text-gray-800 border-gray-300';
  };

  const getPriorityColor = (priority: string) => {
    return PRIORITY_COLORS[priority as keyof typeof PRIORITY_COLORS] || 'bg-gray-100 text-gray-800 border-gray-300';
  };

  const getDoctorStatusIcon = (queue: DoctorQueueData | undefined) => {
    if (!queue) return { icon: '⚫', color: 'text-gray-500', status: 'No Queue' };
    
    if (queue.stats.withDoctor > 0) {
      return { icon: '🔴', color: 'text-red-500', status: 'Busy' };
    } else if (queue.stats.waiting > 0) {
      return { icon: '🟡', color: 'text-yellow-500', status: 'Available' };
    } else {
      return { icon: '🟢', color: 'text-green-500', status: 'Idle' };
    }
  };

  const getTotalStats = () => {
    const totals = {
      totalDoctors: doctors.length,
      totalPatients: 0,
      totalWaiting: 0,
      totalWithDoctor: 0,
      totalUrgent: 0,
      busyDoctors: 0,
      availableDoctors: 0,
      idleDoctors: 0
    };

    Object.values(doctorQueues).forEach(queue => {
      totals.totalPatients += queue.stats.total;
      totals.totalWaiting += queue.stats.waiting;
      totals.totalWithDoctor += queue.stats.withDoctor;
      totals.totalUrgent += queue.stats.urgent;
      
      if (queue.stats.withDoctor > 0) totals.busyDoctors++;
      else if (queue.stats.waiting > 0) totals.availableDoctors++;
      else totals.idleDoctors++;
    });

    return totals;
  };

  const getUniqueSpecializations = () => {
    return [...new Set(doctors.map(d => d.specialization))].sort();
  };

  const getUniqueLocations = () => {
    return [...new Set(doctors.map(d => d.location))].sort();
  };

  const filteredDoctors = getFilteredAndSortedDoctors();
  const totalStats = getTotalStats();

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="ml-4 text-gray-600">Loading doctor queues...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Doctor Queues Overview</h1>
            <p className="text-gray-200 mt-1">
              Monitor all doctor queues and patient flow across departments
            </p>
          </div>
          <div className="flex gap-2 mt-4 sm:mt-0">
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
            <Link
              href="/admin/queue/manage"
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4" />
              </svg>
              Manage Queues
            </Link>
          </div>
        </div>

        {/* Success/Error Messages */}
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-start">
              <svg className="w-5 h-5 text-red-600 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-red-800">{error}</p>
            </div>
            <button onClick={() => setError('')} className="float-right text-red-600 hover:text-red-800">×</button>
          </div>
        )}

        {success && (
          <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <p className="text-green-800 font-medium">{success}</p>
            </div>
            <button onClick={() => setSuccess('')} className="float-right text-green-600 hover:text-green-800">×</button>
          </div>
        )}

        {/* Overall Statistics */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 mb-6">
          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-blue-600 text-sm font-medium">Total Doctors</p>
            <p className="text-2xl font-bold text-blue-800">{totalStats.totalDoctors}</p>
          </div>
          <div className="bg-gray-50 p-4 rounded-lg">
            <p className="text-gray-600 text-sm font-medium">Total Patients</p>
            <p className="text-2xl font-bold text-gray-800">{totalStats.totalPatients}</p>
          </div>
          <div className="bg-yellow-50 p-4 rounded-lg">
            <p className="text-yellow-600 text-sm font-medium">Waiting</p>
            <p className="text-2xl font-bold text-yellow-800">{totalStats.totalWaiting}</p>
          </div>
          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-blue-600 text-sm font-medium">With Doctor</p>
            <p className="text-2xl font-bold text-blue-800">{totalStats.totalWithDoctor}</p>
          </div>
          <div className="bg-red-50 p-4 rounded-lg">
            <p className="text-red-600 text-sm font-medium">Urgent</p>
            <p className="text-2xl font-bold text-red-800">{totalStats.totalUrgent}</p>
          </div>
          <div className="bg-red-50 p-4 rounded-lg">
            <p className="text-red-600 text-sm font-medium">Busy Doctors</p>
            <p className="text-2xl font-bold text-red-800">{totalStats.busyDoctors}</p>
          </div>
          <div className="bg-green-50 p-4 rounded-lg">
            <p className="text-green-600 text-sm font-medium">Available</p>
            <p className="text-2xl font-bold text-green-800">{totalStats.availableDoctors}</p>
          </div>
        </div>

        {/* Filters and Controls */}
        <div className="bg-white p-4 rounded-lg shadow border mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Date</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Specialization</label>
              <select
                value={specializationFilter}
                onChange={(e) => setSpecializationFilter(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Specializations</option>
                {getUniqueSpecializations().map(spec => (
                  <option key={spec} value={spec}>{spec}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Location</label>
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Locations</option>
                {getUniqueLocations().map(location => (
                  <option key={location} value={location}>{location}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Status</option>
                <option value="busy">Busy (With Patient)</option>
                <option value="available">Available (Has Queue)</option>
                <option value="idle">Idle (No Queue)</option>
                <option value="has_urgent">Has Urgent Patients</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Sort By</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="waiting">Waiting Patients</option>
                <option value="total">Total Patients</option>
                <option value="urgent">Urgent Patients</option>
                <option value="averageWait">Average Wait Time</option>
                <option value="name">Doctor Name</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Doctor Queue Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredDoctors.map(doctor => {
          const queue = doctorQueues[doctor.id];
          const statusInfo = getDoctorStatusIcon(queue);
          
          return (
            <div key={doctor.id} className="bg-white rounded-lg shadow border hover:shadow-lg transition-shadow">
              {/* Doctor Header */}
              <div className="p-4 border-b border-gray-200">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <h3 className="font-semibold text-gray-900">{doctor.name}</h3>
                      <span className={`text-lg ${statusInfo.color}`}>
                        {statusInfo.icon}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">{doctor.specialization}</p>
                    <p className="text-sm text-gray-600">{doctor.location}</p>
                    <p className="text-xs text-blue-600 mt-1">
                      {doctor.timePerPatient} min/patient • {statusInfo.status}
                    </p>
                  </div>
                </div>
              </div>

              {/* Queue Statistics */}
              <div className="p-4">
                {queue ? (
                  <>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div className="text-center">
                        <p className="text-2xl font-bold text-yellow-600">{queue.stats.waiting}</p>
                        <p className="text-xs text-gray-600">Waiting</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold text-blue-600">{queue.stats.withDoctor}</p>
                        <p className="text-xs text-gray-600">With Doctor</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs mb-4">
                      <div className="text-center">
                        <p className="font-medium text-gray-900">{queue.stats.total}</p>
                        <p className="text-gray-600">Total</p>
                      </div>
                      <div className="text-center">
                        <p className="font-medium text-red-600">{queue.stats.urgent}</p>
                        <p className="text-gray-600">Urgent</p>
                      </div>
                      <div className="text-center">
                        <p className="font-medium text-green-600">{queue.stats.completed}</p>
                        <p className="text-gray-600">Done</p>
                      </div>
                    </div>

                    {queue.stats.averageWaitTime > 0 && (
                      <div className="text-center mb-4">
                        <p className="text-sm text-gray-600">
                          Avg. wait: <span className="font-medium">{formatWaitTime(queue.stats.averageWaitTime)}</span>
                        </p>
                      </div>
                    )}

                    {/* Quick Actions */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleCallNextPatient(doctor.id)}
                        disabled={queue.stats.waiting === 0}
                        className="flex-1 bg-green-600 text-white py-2 px-3 rounded text-sm hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        Call Next
                      </button>
                      <button
                        onClick={() => {
                          setSelectedDoctorQueue(queue);
                          setShowQueueModal(true);
                        }}
                        className="flex-1 bg-blue-600 text-white py-2 px-3 rounded text-sm hover:bg-blue-700 transition-colors"
                      >
                        View Queue
                      </button>
                    </div>

                    <div className="mt-3">
                      <Link
                        href={`/admin/queue/manage?doctor=${doctor.id}`}
                        className="block w-full text-center bg-gray-100 text-gray-700 py-2 px-3 rounded text-sm hover:bg-gray-200 transition-colors"
                      >
                        Manage Queue
                      </Link>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-4">
                    <svg className="w-8 h-8 mx-auto text-gray-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    <p className="text-sm text-gray-500 mb-3">No queue data</p>
                    <Link
                      href={`/admin/queue/add?doctor=${doctor.id}`}
                      className="bg-blue-600 text-white py-2 px-3 rounded text-sm hover:bg-blue-700 transition-colors"
                    >
                      Add Patient
                    </Link>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {filteredDoctors.length === 0 && (
        <div className="text-center py-12">
          <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">No doctors found</h3>
          <p className="mt-1 text-sm text-gray-500">
            Try adjusting your filter criteria to see more results.
          </p>
        </div>
      )}

      {/* Queue Detail Modal */}
      {showQueueModal && selectedDoctorQueue && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg max-w-4xl w-full m-4 max-h-90vh overflow-hidden">
            <div className="p-6 border-b border-gray-200">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold">
                  Queue for {selectedDoctorQueue.doctor.name}
                </h2>
                <button
                  onClick={() => setShowQueueModal(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <p className="text-gray-600 mt-1">
                {selectedDoctorQueue.doctor.specialization} • {selectedDoctorQueue.doctor.location}
              </p>
            </div>

            <div className="p-6 overflow-y-auto max-h-96">
              {selectedDoctorQueue.queue.length > 0 ? (
                <div className="space-y-4">
                  {selectedDoctorQueue.queue.map((entry) => (
                    <div key={entry.id} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h4 className="font-medium text-gray-900">{entry.patient.name}</h4>
                          <p className="text-sm text-gray-600">
                            {entry.patient.age}y, {entry.patient.gender} • {entry.patient.phone}
                          </p>
                          <p className="text-xs text-blue-600">{entry.patient.diseaseType}</p>
                        </div>
                        <div className="text-right">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded border ${getStatusColor(entry.status)}`}>
                              {entry.status.replace('_', ' ')}
                          </span>
                          <div className="mt-1">
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded border ${getPriorityColor(entry.priorityLevel)}`}>
                              {entry.priorityLevel}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                        <div>
                          <p className="text-gray-600">
                            <strong>Wait Time:</strong> {formatWaitTime(entry.waitTimeMinutes)}
                          </p>
                          {entry.queuePosition && (
                            <p className="text-gray-600">
                              <strong>Position:</strong> #{entry.queuePosition}
                            </p>
                          )}
                        </div>
                        <div>
                          <p className="text-gray-600">
                            <strong>Added:</strong> {formatDateTime(entry.createdAt)}
                          </p>
                          <p className="text-gray-600">
                            <strong>Queue ID:</strong> #{entry.id}
                          </p>
                        </div>
                        <div>
                          {entry.appointment && (
                            <p className="text-purple-600 text-xs">
                              <strong>Appointment:</strong> {formatDateTime(entry.appointment.dateTime)}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <svg className="w-12 h-12 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No patients in queue</h3>
                  <p className="text-gray-600 mb-4">
                    {selectedDoctorQueue.doctor.name}&apos;s queue is currently empty.
                  </p>
                  <Link
                    href={`/admin/queue/add?doctor=${selectedDoctorQueue.doctor.id}`}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 inline-flex items-center"
                  >
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    Add Patient
                  </Link>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-gray-200 bg-gray-50">
              <div className="flex justify-between items-center">
                <div className="flex gap-4">
                  <div className="text-sm">
                    <span className="text-gray-600">Total: </span>
                    <span className="font-medium">{selectedDoctorQueue.stats.total}</span>
                  </div>
                  <div className="text-sm">
                    <span className="text-gray-600">Waiting: </span>
                    <span className="font-medium text-yellow-600">{selectedDoctorQueue.stats.waiting}</span>
                  </div>
                  <div className="text-sm">
                    <span className="text-gray-600">Urgent: </span>
                    <span className="font-medium text-red-600">{selectedDoctorQueue.stats.urgent}</span>
                  </div>
                  <div className="text-sm">
                    <span className="text-gray-600">Avg. Wait: </span>
                    <span className="font-medium">{formatWaitTime(selectedDoctorQueue.stats.averageWaitTime)}</span>
                  </div>
                </div>
                
                <div className="flex gap-2">
                  {selectedDoctorQueue.stats.waiting > 0 && (
                    <button
                      onClick={() => {
                        handleCallNextPatient(selectedDoctorQueue.doctor.id);
                        setShowQueueModal(false);
                      }}
                      className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
                    >
                      Call Next Patient
                    </button>
                  )}
                  <Link
                    href={`/admin/queue/manage?doctor=${selectedDoctorQueue.doctor.id}`}
                    className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                  >
                    Manage Queue
                  </Link>
                  <button
                    onClick={() => setShowQueueModal(false)}
                    className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DoctorQueuesPage;