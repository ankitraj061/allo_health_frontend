// app/admin/queue/page.tsx
"use client";
import axios,{ AxiosError, } from 'axios';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { axiosClient } from '@/app/utils/axiosClient';

interface ApiError {
  message: string;
  statusCode?: number;
}
const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

// Types
interface Patient {
  id: number;
  name: string;
  age: number;
  gender: string;
  phone: string;
  diseaseType: string;
}
interface UpdateData {
  status?: string;
  priorityLevel?: string;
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
  doctor: Doctor;
  appointment?: Appointment;
}

interface PaginationInfo {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  hasNext: boolean;
  hasPrev: boolean;
}

// Constants
const QUEUE_STATUSES = [
  { value: '', label: 'All Status' },
  { value: 'WAITING', label: 'Waiting' },
  { value: 'WITH_DOCTOR', label: 'With Doctor' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'SKIPPED', label: 'Skipped' }
];

const PRIORITY_LEVELS = [
  { value: '', label: 'All Priority' },
  { value: 'URGENT', label: 'Urgent' },
  { value: 'NORMAL', label: 'Normal' }
];

const SORT_OPTIONS = [
  { value: 'createdAt-asc', label: 'Oldest First' },
  { value: 'createdAt-desc', label: 'Newest First' },
  { value: 'priority-asc', label: 'Priority (High to Low)' },
  { value: 'waitTime-desc', label: 'Longest Wait First' },
  { value: 'waitTime-asc', label: 'Shortest Wait First' }
];

const CurrentQueuePage: React.FC = () => {
  const [queueEntries, setQueueEntries] = useState<QueueEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');

  // Filters
  const [filters, setFilters] = useState({
    page: 1,
    limit: 20,
    status: '',
    doctorId: '',
    patientId: '',
    priorityLevel: '',
    date: new Date().toISOString().split('T')[0], // Default to today
    sortBy: 'createdAt',
    sortOrder: 'asc'
  });

  const [pagination, setPagination] = useState<PaginationInfo>({
    currentPage: 1,
    totalPages: 1,
    totalCount: 0,
    hasNext: false,
    hasPrev: false
  });

  // Modal states
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<QueueEntry | null>(null);
  const [newStatus, setNewStatus] = useState('');
  const [newPriority, setNewPriority] = useState('');

  // Doctors list for filtering
  const [doctors, setDoctors] = useState<Doctor[]>([]);

  // Auto-refresh
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState<NodeJS.Timeout | null>(null);

  // Loading states
  const [statusUpdateLoading, setStatusUpdateLoading] = useState(false);

  // Fetch queue data
  useEffect(() => {
    fetchQueueData();
    fetchDoctors();
  }, [filters]);

  // Auto-refresh setup
  useEffect(() => {
    if (autoRefresh) {
      const interval = setInterval(() => {
        fetchQueueData(true); // Silent refresh
      }, 30000); // Refresh every 30 seconds
      setRefreshInterval(interval);
      
      return () => clearInterval(interval);
    } else if (refreshInterval) {
      clearInterval(refreshInterval);
      setRefreshInterval(null);
    }
  }, [autoRefresh, filters]);

  const fetchQueueData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value && value !== '') {
          params.append(key, value.toString());
        }
      });

      const response = await axiosClient.get(`${backendUrl}/api/queue?${params.toString()}`);
      
      if (response.data.success) {
        setQueueEntries(response.data.data);
        setPagination(response.data.pagination);
      }
    } catch (error) {
        if (axios.isAxiosError(error)) {
          const err = error as AxiosError<ApiError>;
          console.error("API Error:", err.response?.data?.message || err.message);
          throw new Error(err.response?.data?.message || "Something went wrong");
        } else {
          throw new Error("Unexpected error");
        }
      } finally {
      if (!silent) setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      const response = await axiosClient.get(`${backendUrl}/api/doctors`);
      if (response.data.success) {
        setDoctors(response.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch doctors:', error);
    }
  };

  const handleFilterChange = (key: string, value: string | number) => {
    setFilters(prev => ({
      ...prev,
      [key]: value,
      page: 1 // Reset to first page when filters change
    }));
  };

  const handleSortChange = (value: string) => {
    const [sortBy, sortOrder] = value.split('-');
    setFilters(prev => ({
      ...prev,
      sortBy,
      sortOrder,
      page: 1
    }));
  };

  const handlePageChange = (page: number) => {
    setFilters(prev => ({ ...prev, page }));
  };

  const handleStatusUpdate = async () => {
    if (!selectedEntry) return;

    try {
      setStatusUpdateLoading(true);
      const updateData: UpdateData = {};
      
      if (newStatus && newStatus !== selectedEntry.status) {
        updateData.status = newStatus;
      }
      
      if (newPriority && newPriority !== selectedEntry.priorityLevel) {
        updateData.priorityLevel = newPriority;
      }

      if (Object.keys(updateData).length === 0) {
        setError('No changes to update');
        return;
      }

      const response = await axiosClient.put(
        `${backendUrl}/api/queue/${selectedEntry.id}`,
        updateData
      );

      if (response.data.success) {
        setSuccess('Queue entry updated successfully');
        setShowStatusModal(false);
        setSelectedEntry(null);
        setNewStatus('');
        setNewPriority('');
        await fetchQueueData();
      }
    } catch (error) {
        if (axios.isAxiosError(error)) {
          const err = error as AxiosError<ApiError>;
          console.error("API Error:", err.response?.data?.message || err.message);
          throw new Error(err.response?.data?.message || "Something went wrong");
        } else {
          throw new Error("Unexpected error");
        }
      } finally {
      setStatusUpdateLoading(false);
    }
  };

  const handleRemoveFromQueue = async (queueId: number) => {
    if (!confirm('Are you sure you want to remove this patient from the queue?')) {
      return;
    }

    try {
      const response = await axiosClient.delete(`${backendUrl}/api/queue/${queueId}`);
      
      if (response.data.success) {
        setSuccess('Patient removed from queue successfully');
        await fetchQueueData();
      }
    }catch (error) {
        if (axios.isAxiosError(error)) {
          const err = error as AxiosError<ApiError>;
          console.error("API Error:", err.response?.data?.message || err.message);
          throw new Error(err.response?.data?.message || "Something went wrong");
        } else {
          throw new Error("Unexpected error");
        }
      } 
  };

  const clearFilters = () => {
    setFilters({
      page: 1,
      limit: 20,
      status: '',
      doctorId: '',
      patientId: '',
      priorityLevel: '',
      date: new Date().toISOString().split('T')[0],
      sortBy: 'createdAt',
      sortOrder: 'asc'
    });
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'waiting': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'with_doctor': return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'completed': return 'bg-green-100 text-green-800 border-green-300';
      case 'cancelled': return 'bg-red-100 text-red-800 border-red-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority.toLowerCase()) {
      case 'urgent': return 'bg-red-100 text-red-800 border-red-300';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'low': return 'bg-green-100 text-green-800 border-green-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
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

  if (loading && queueEntries.length === 0) {
    return <div className="p-6">Loading queue data...</div>;
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Current Queue</h1>
            <p className="text-gray-200 mt-1">
              Real-time view of all patient queues across departments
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
              href="/admin/queue/add"
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Add to Queue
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

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <div className="bg-yellow-50 p-4 rounded">
            <p className="text-yellow-600 text-sm font-medium">Waiting</p>
            <p className="text-2xl font-bold text-yellow-800">
              {queueEntries.filter(q => q.status === 'WAITING').length}
            </p>
          </div>
          <div className="bg-blue-50 p-4 rounded">
            <p className="text-blue-600 text-sm font-medium">With Doctor</p>
            <p className="text-2xl font-bold text-blue-800">
              {queueEntries.filter(q => q.status === 'WITH_DOCTOR').length}
            </p>
          </div>
          <div className="bg-green-50 p-4 rounded">
            <p className="text-green-600 text-sm font-medium">Completed</p>
            <p className="text-2xl font-bold text-green-800">
              {queueEntries.filter(q => q.status === 'COMPLETED').length}
            </p>
          </div>
          <div className="bg-red-50 p-4 rounded">
            <p className="text-red-600 text-sm font-medium">Urgent</p>
            <p className="text-2xl font-bold text-red-800">
              {queueEntries.filter(q => q.priorityLevel === 'URGENT').length}
            </p>
          </div>
          <div className="bg-gray-50 p-4 rounded">
            <p className="text-gray-600 text-sm font-medium">Total Today</p>
            <p className="text-2xl font-bold text-gray-800">{pagination.totalCount}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-4 rounded-lg shadow border mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium mb-1">Status</label>
              <select
                value={filters.status}
                onChange={(e) => handleFilterChange('status', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {QUEUE_STATUSES.map(status => (
                  <option key={status.value} value={status.value}>{status.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Priority</label>
              <select
                value={filters.priorityLevel}
                onChange={(e) => handleFilterChange('priorityLevel', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {PRIORITY_LEVELS.map(priority => (
                  <option key={priority.value} value={priority.value}>{priority.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Doctor</label>
              <select
                value={filters.doctorId}
                onChange={(e) => handleFilterChange('doctorId', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Doctors</option>
                {doctors.map(doctor => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name} - {doctor.specialization}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Date</label>
              <input
                type="date"
                value={filters.date}
                onChange={(e) => handleFilterChange('date', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 items-center justify-between">
            <div className="flex gap-2">
              <select
                value={`${filters.sortBy}-${filters.sortOrder}`}
                onChange={(e) => handleSortChange(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {SORT_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              
              <button
                onClick={clearFilters}
                className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
              >
                Clear Filters
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">Items per page:</span>
              <select
                value={filters.limit}
                onChange={(e) => handleFilterChange('limit', parseInt(e.target.value))}
                className="px-2 py-1 border border-gray-300 rounded text-sm"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Queue Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        {queueEntries.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Patient & Queue Info
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Doctor & Department
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status & Priority
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Wait Time & Position
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {queueEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="text-sm">
                          <div className="font-medium text-gray-900">{entry.patient.name}</div>
                          <div className="text-gray-600">{entry.patient.age}y, {entry.patient.gender}</div>
                          <div className="text-gray-600">{entry.patient.phone}</div>
                          <div className="text-xs text-blue-600">{entry.patient.diseaseType}</div>
                          <div className="text-xs text-gray-500 mt-1">
                            Queue ID: #{entry.id} | Added: {formatDateTime(entry.createdAt)}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm">
                          <div className="font-medium text-gray-900">{entry.doctor.name}</div>
                          <div className="text-gray-600">{entry.doctor.specialization}</div>
                          <div className="text-gray-600">{entry.doctor.location}</div>
                          <div className="text-xs text-gray-500">{entry.doctor.timePerPatient}min/patient</div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="space-y-2">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded border ${getStatusColor(entry.status)}`}>
                            {entry.status.replace('_', ' ')}
                          </span>
                          <div>
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded border ${getPriorityColor(entry.priorityLevel)}`}>
                              {entry.priorityLevel}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm">
                          <div className="font-medium text-gray-900">
                            {formatWaitTime(entry.waitTimeMinutes)}
                          </div>
                          {entry.queuePosition && (
                            <div className="text-gray-600">
                              Position: #{entry.queuePosition}
                            </div>
                          )}
                          {entry.appointment && (
                            <div className="text-xs text-purple-600 mt-1">
                              Appointment: {formatDateTime(entry.appointment.dateTime)}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm font-medium space-x-2">
                        <button
                          onClick={() => {
                            setSelectedEntry(entry);
                            setShowDetailsModal(true);
                          }}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          View
                        </button>
                        <button
                          onClick={() => {
                            setSelectedEntry(entry);
                            setNewStatus(entry.status);
                            setNewPriority(entry.priorityLevel);
                            setShowStatusModal(true);
                          }}
                          className="text-green-600 hover:text-green-900"
                        >
                          Update
                        </button>
                        <button
                          onClick={() => handleRemoveFromQueue(entry.id)}
                          className="text-red-600 hover:text-red-900"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200">
                <div className="flex-1 flex justify-between sm:hidden">
                  <button
                    onClick={() => handlePageChange(pagination.currentPage - 1)}
                    disabled={!pagination.hasPrev}
                    className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => handlePageChange(pagination.currentPage + 1)}
                    disabled={!pagination.hasNext}
                    className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
                <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-gray-700">
                      Showing{' '}
                      <span className="font-medium">
                        {(pagination.currentPage - 1) * filters.limit + 1}
                      </span>{' '}
                      to{' '}
                      <span className="font-medium">
                        {Math.min(pagination.currentPage * filters.limit, pagination.totalCount)}
                      </span>{' '}
                      of{' '}
                      <span className="font-medium">{pagination.totalCount}</span>{' '}
                      entries
                    </p>
                  </div>
                  <div>
                    <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                      <button
                        onClick={() => handlePageChange(pagination.currentPage - 1)}
                        disabled={!pagination.hasPrev}
                        className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Previous
                      </button>
                      
                      {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                        const page = i + 1;
                        return (
                          <button
                            key={page}
                            onClick={() => handlePageChange(page)}
                            className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                              page === pagination.currentPage
                                ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                                : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                            }`}
                          >
                            {page}
                          </button>
                        );
                      })}
                      
                      <button
                        onClick={() => handlePageChange(pagination.currentPage + 1)}
                        disabled={!pagination.hasNext}
                        className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Next
                      </button>
                    </nav>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-12">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No queue entries found</h3>
            <p className="mt-1 text-sm text-gray-500">
              {Object.values(filters).some(filter => filter !== '' && filter !== 1 && filter !== 20 && filter !== 'createdAt' && filter !== 'asc' && filter !== new Date().toISOString().split('T')[0])
                ? 'Try adjusting your search filters'
                : 'No patients are currently in the queue'
              }
            </p>
            <div className="mt-6">
              <Link
                href="/admin/queue/add"
                className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
              >
                <svg className="-ml-1 mr-2 h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Add Patient to Queue
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Details Modal */}
      {showDetailsModal && selectedEntry && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-2xl w-full m-4 max-h-90vh overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">Queue Entry Details</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-semibold mb-2">Patient Information</h3>
                <div className="space-y-2 text-sm">
                  <p><strong>Name:</strong> {selectedEntry.patient.name}</p>
                  <p><strong>Age:</strong> {selectedEntry.patient.age} years</p>
                  <p><strong>Gender:</strong> {selectedEntry.patient.gender}</p>
                  <p><strong>Phone:</strong> {selectedEntry.patient.phone}</p>
                  <p><strong>Disease Type:</strong> {selectedEntry.patient.diseaseType}</p>
                </div>
              </div>

              <div>
                <h3 className="font-semibold mb-2">Doctor Information</h3>
                <div className="space-y-2 text-sm">
                  <p><strong>Name:</strong> {selectedEntry.doctor.name}</p>
                  <p><strong>Specialization:</strong> {selectedEntry.doctor.specialization}</p>
                  <p><strong>Location:</strong> {selectedEntry.doctor.location}</p>
                  <p><strong>Time per Patient:</strong> {selectedEntry.doctor.timePerPatient} minutes</p>
                </div>
              </div>

              <div>
                <h3 className="font-semibold mb-2">Queue Information</h3>
                <div className="space-y-2 text-sm">
                  <p><strong>Queue ID:</strong> #{selectedEntry.id}</p>
                  <p><strong>Status:</strong> 
                    <span className={`ml-2 px-2 py-1 rounded text-xs ${getStatusColor(selectedEntry.status)}`}>
                      {selectedEntry.status.replace('_', ' ')}
                    </span>
                  </p>
                  <p><strong>Priority:</strong> 
                    <span className={`ml-2 px-2 py-1 rounded text-xs ${getPriorityColor(selectedEntry.priorityLevel)}`}>
                      {selectedEntry.priorityLevel}
                    </span>
                  </p>
                  <p><strong>Added to Queue:</strong> {formatDateTime(selectedEntry.createdAt)}</p>
                  <p><strong>Wait Time:</strong> {formatWaitTime(selectedEntry.waitTimeMinutes)}</p>
                  {selectedEntry.queuePosition && (
                    <p><strong>Position in Queue:</strong> #{selectedEntry.queuePosition}</p>
                  )}
                </div>
              </div>

              {selectedEntry.appointment && (
                <div>
                  <h3 className="font-semibold mb-2">Appointment Details</h3>
                  <div className="space-y-2 text-sm">
                    <p><strong>Appointment ID:</strong> #{selectedEntry.appointment.id}</p>
                    <p><strong>Scheduled Time:</strong> {formatDateTime(selectedEntry.appointment.dateTime)}</p>
                    <p><strong>Status:</strong> {selectedEntry.appointment.status}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end mt-6">
              <button
                onClick={() => setShowDetailsModal(false)}
                className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Status Update Modal */}
      {showStatusModal && selectedEntry && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full m-4">
            <h2 className="text-xl font-bold mb-4">Update Queue Entry</h2>

            <div className="mb-4">
              <p className="text-sm text-gray-600 mb-2">
                Patient: {selectedEntry.patient.name} | Doctor: {selectedEntry.doctor.name}
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Status</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="WAITING">Waiting</option>
                  <option value="WITH_DOCTOR">With Doctor</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Priority Level</label>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="URGENT">Urgent</option>
                  <option value="NORMAL">Normal</option>
                 
                </select>
              </div>
            </div>

            <div className="flex gap-2 mt-6">
              <button
                onClick={handleStatusUpdate}
                disabled={statusUpdateLoading}
                className="flex-1 bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {statusUpdateLoading ? 'Updating...' : 'Update'}
              </button>
              <button
                onClick={() => setShowStatusModal(false)}
                className="flex-1 bg-gray-500 text-white py-2 rounded hover:bg-gray-600"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CurrentQueuePage;
