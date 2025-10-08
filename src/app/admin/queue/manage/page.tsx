// app/admin/queue/manage/page.tsx
"use client";
import axios,{ AxiosError, } from 'axios';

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
  doctor: Doctor;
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

interface DoctorQueue {
  doctor: Doctor;
  queue: QueueEntry[];
  stats: QueueStats;
}

// Constants
const QUEUE_STATUSES = [
  { value: 'WAITING', label: 'Waiting', color: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
  { value: 'WITH_DOCTOR', label: 'With Doctor', color: 'bg-blue-100 text-blue-800 border-blue-300' },
  { value: 'COMPLETED', label: 'Completed', color: 'bg-green-100 text-green-800 border-green-300' },
  { value: 'SKIPPED', label: 'Skipped', color: 'bg-gray-100 text-gray-800 border-gray-300' }
];

const PRIORITY_LEVELS = [
  { value: 'URGENT', label: 'Urgent', color: 'bg-red-100 text-red-800 border-red-300' },
  { value: 'NORMAL', label: 'Normal', color: 'bg-green-100 text-green-800 border-green-300' }
];

const ManageQueuePage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  
  // Data states
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<number | null>(null);
  const [doctorQueue, setDoctorQueue] = useState<DoctorQueue | null>(null);
  
  // Selection states
  const [selectedEntries, setSelectedEntries] = useState<number[]>([]);
  const [selectAll, setSelectAll] = useState(false);
  
  // Auto-refresh
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState<NodeJS.Timeout | null>(null);
  
  // Modal states
  const [showBulkActionModal, setShowBulkActionModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showCallNextModal, setShowCallNextModal] = useState(false);
  const [bulkAction, setBulkAction] = useState({ type: '', value: '' });
  const [transferData, setTransferData] = useState({ queueId: 0, newDoctorId: 0, reason: '' });
  
  // Loading states
  const [actionLoading, setActionLoading] = useState(false);

  // Fetch doctors on component mount
  useEffect(() => {
    fetchDoctors();
  }, []);

  // Auto-refresh setup
  useEffect(() => {
    if (autoRefresh && selectedDoctorId) {
      const interval = setInterval(() => {
        fetchDoctorQueue(selectedDoctorId, true); // Silent refresh
      }, 15000); // Refresh every 15 seconds
      setRefreshInterval(interval);
      
      return () => clearInterval(interval);
    } else if (refreshInterval) {
      clearInterval(refreshInterval);
      setRefreshInterval(null);
    }
  }, [autoRefresh, selectedDoctorId]);

  // Fetch doctor queue when doctor is selected
  useEffect(() => {
    if (selectedDoctorId) {
      fetchDoctorQueue(selectedDoctorId);
    }
  }, [selectedDoctorId]);

  const fetchDoctors = async () => {
    try {
      setLoading(true);
      const response = await axiosClient.get(`${backendUrl}/api/doctors`);
      if (response.data.success) {
        setDoctors(response.data.data || []);
        // Auto-select first doctor if available
        if (response.data.data && response.data.data.length > 0) {
          setSelectedDoctorId(response.data.data[0].id);
        }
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
      }finally {
      setLoading(false);
    }
  };

  const fetchDoctorQueue = async (doctorId: number, silent = false) => {
    try {
      if (!silent) setLoading(true);
      
      const response = await axiosClient.get(`${backendUrl}/api/queue/doctor/${doctorId}`);
      if (response.data.success) {
        setDoctorQueue(response.data.data);
        setSelectedEntries([]);
        setSelectAll(false);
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
      }finally {
      if (!silent) setLoading(false);
    }
  };

  const handleSelectEntry = (queueId: number) => {
    setSelectedEntries(prev => 
      prev.includes(queueId)
        ? prev.filter(id => id !== queueId)
        : [...prev, queueId]
    );
  };

  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedEntries([]);
    } else {
      setSelectedEntries(doctorQueue?.queue.map(entry => entry.id) || []);
    }
    setSelectAll(!selectAll);
  };

  const handleBulkAction = async () => {
    if (selectedEntries.length === 0) {
      setError('Please select at least one queue entry');
      return;
    }

    try {
      setActionLoading(true);
      let endpoint = '';
      let payload = {};

      switch (bulkAction.type) {
        case 'status':
          endpoint = '/api/queue-utility/bulk-status';
          payload = { queueIds: selectedEntries, status: bulkAction.value };
          break;
        case 'priority':
          endpoint = '/api/queue-utility/bulk-priority';
          payload = { queueIds: selectedEntries, priorityLevel: bulkAction.value };
          break;
        case 'skip':
          endpoint = '/api/queue-utility/bulk-skip';
          payload = { queueIds: selectedEntries, reason: bulkAction.value };
          break;
        case 'promote':
          endpoint = '/api/queue-utility/promote-urgent';
          payload = { queueIds: selectedEntries, reason: bulkAction.value };
          break;
        case 'demote':
          endpoint = '/api/queue-utility/demote-normal';
          payload = { queueIds: selectedEntries, reason: bulkAction.value };
          break;
        default:
          throw new Error('Invalid bulk action');
      }

      const response = await axiosClient.put(`${backendUrl}${endpoint}`, payload);

      if (response.data.success) {
        setSuccess(`Bulk action completed successfully: ${response.data.message}`);
        setShowBulkActionModal(false);
        setBulkAction({ type: '', value: '' });
        if (selectedDoctorId) {
          await fetchDoctorQueue(selectedDoctorId);
        }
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
      } finally {
      setActionLoading(false);
    }
  };

  const handleStatusUpdate = async (queueId: number, newStatus: string) => {
    try {
      const response = await axiosClient.put(`${backendUrl}/api/queue/${queueId}`, {
        status: newStatus
      });

      if (response.data.success) {
        setSuccess(`Queue status updated to ${newStatus}`);
        if (selectedDoctorId) {
          await fetchDoctorQueue(selectedDoctorId);
        }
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

  const handlePriorityUpdate = async (queueId: number, newPriority: string) => {
    try {
      const response = await axiosClient.put(`${backendUrl}/api/queue/${queueId}`, {
        priorityLevel: newPriority
      });

      if (response.data.success) {
        setSuccess(`Priority updated to ${newPriority}`);
        if (selectedDoctorId) {
          await fetchDoctorQueue(selectedDoctorId);
        }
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

  const handleCallNextPatient = async () => {
    if (!selectedDoctorId) return;

    try {
      setActionLoading(true);
      const response = await axiosClient.put(`${backendUrl}/api/queue/doctor/${selectedDoctorId}/call-next`);

      if (response.data.success) {
        setSuccess(`Next patient called: ${response.data.data.patient.name}`);
        setShowCallNextModal(false);
        await fetchDoctorQueue(selectedDoctorId);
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
      } finally {
      setActionLoading(false);
    }
  };

  const handleTransferPatient = async () => {
    try {
      setActionLoading(true);
      const response = await axiosClient.put(`${backendUrl}/api/queue-utility/transfer/${transferData.queueId}`, {
        newDoctorId: transferData.newDoctorId,
        reason: transferData.reason
      });

      if (response.data.success) {
        setSuccess(response.data.message);
        setShowTransferModal(false);
        setTransferData({ queueId: 0, newDoctorId: 0, reason: '' });
        if (selectedDoctorId) {
          await fetchDoctorQueue(selectedDoctorId);
        }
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
      setActionLoading(false);
    }
  };

  const handleRemoveFromQueue = async (queueId: number, patientName: string) => {
    if (!confirm(`Are you sure you want to remove ${patientName} from the queue?`)) {
      return;
    }

    try {
      const response = await axiosClient.delete(`${backendUrl}/api/queue/${queueId}`);
      
      if (response.data.success) {
        setSuccess(`${patientName} removed from queue`);
        if (selectedDoctorId) {
          await fetchDoctorQueue(selectedDoctorId);
        }
      }
    } catch (error) {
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
    const statusObj = QUEUE_STATUSES.find(s => s.value === status);
    return statusObj?.color || 'bg-gray-100 text-gray-800 border-gray-300';
  };

  const getPriorityColor = (priority: string) => {
    const priorityObj = PRIORITY_LEVELS.find(p => p.value === priority);
    return priorityObj?.color || 'bg-gray-100 text-gray-800 border-gray-300';
  };

  if (loading && !doctorQueue) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="ml-4 text-gray-600">Loading queue management...</p>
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
            <h1 className="text-2xl font-bold text-white">Manage Queue</h1>
            <p className="text-gray-200 mt-1">
              Manage patient queues, call next patients, and handle queue operations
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

        {/* Doctor Selection */}
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div className="mb-4 sm:mb-0">
              <label className="block text-sm font-medium mb-2">Select Doctor</label>
              <select
                value={selectedDoctorId || ''}
                onChange={(e) => setSelectedDoctorId(parseInt(e.target.value))}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Choose a doctor...</option>
                {doctors.map(doctor => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name} - {doctor.specialization} ({doctor.location})
                  </option>
                ))}
              </select>
            </div>
            
            {doctorQueue && (
              <div className="flex gap-2">
                <button
                  onClick={() => setShowCallNextModal(true)}
                  disabled={doctorQueue.stats.waiting === 0}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Call Next Patient
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Queue Content */}
      {doctorQueue ? (
        <div className="space-y-6">
          {/* Queue Statistics */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-gray-600 text-sm font-medium">Total</p>
              <p className="text-2xl font-bold text-gray-800">{doctorQueue.stats.total}</p>
            </div>
            <div className="bg-yellow-50 p-4 rounded-lg">
              <p className="text-yellow-600 text-sm font-medium">Waiting</p>
              <p className="text-2xl font-bold text-yellow-800">{doctorQueue.stats.waiting}</p>
            </div>
            <div className="bg-blue-50 p-4 rounded-lg">
              <p className="text-blue-600 text-sm font-medium">With Doctor</p>
              <p className="text-2xl font-bold text-blue-800">{doctorQueue.stats.withDoctor}</p>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <p className="text-green-600 text-sm font-medium">Completed</p>
              <p className="text-2xl font-bold text-green-800">{doctorQueue.stats.completed}</p>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-gray-600 text-sm font-medium">Skipped</p>
              <p className="text-2xl font-bold text-gray-800">{doctorQueue.stats.skipped}</p>
            </div>
            <div className="bg-red-50 p-4 rounded-lg">
              <p className="text-red-600 text-sm font-medium">Urgent</p>
              <p className="text-2xl font-bold text-red-800">{doctorQueue.stats.urgent}</p>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <p className="text-green-600 text-sm font-medium">Normal</p>
              <p className="text-2xl font-bold text-green-800">{doctorQueue.stats.normal}</p>
            </div>
          </div>

          {/* Doctor Info */}
          <div className="bg-white p-6 rounded-lg shadow border">
            <h2 className="text-xl font-semibold mb-4">
              Queue for {doctorQueue.doctor.name}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <p><strong>Specialization:</strong> {doctorQueue.doctor.specialization}</p>
                <p><strong>Location:</strong> {doctorQueue.doctor.location}</p>
              </div>
              <div>
                <p><strong>Time per Patient:</strong> {doctorQueue.doctor.timePerPatient} minutes</p>
                <p><strong>Average Wait Time:</strong> {formatWaitTime(doctorQueue.stats.averageWaitTime)}</p>
              </div>
              <div className="flex items-center">
                <div className={`w-3 h-3 rounded-full mr-2 ${doctorQueue.stats.withDoctor > 0 ? 'bg-red-500' : 'bg-green-500'}`}></div>
                <span className="text-sm">
                  {doctorQueue.stats.withDoctor > 0 ? 'Busy with patient' : 'Available'}
                </span>
              </div>
            </div>
          </div>

          {/* Bulk Actions */}
          {doctorQueue.queue.length > 0 && (
            <div className="bg-white p-4 rounded-lg shadow border">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    checked={selectAll}
                    onChange={handleSelectAll}
                    className="h-4 w-4 text-blue-600 mr-2"
                  />
                  <span className="text-sm font-medium">
                    Select All ({selectedEntries.length} selected)
                  </span>
                </div>
                
                {selectedEntries.length > 0 && (
                  <div className="flex gap-2 flex-wrap">
                    <button
                      onClick={() => {
                        setBulkAction({ type: 'skip', value: '' });
                        setShowBulkActionModal(true);
                      }}
                      className="bg-gray-600 text-white px-3 py-1 rounded text-sm hover:bg-gray-700"
                    >
                      Skip Selected
                    </button>
                    <button
                      onClick={() => {
                        setBulkAction({ type: 'promote', value: '' });
                        setShowBulkActionModal(true);
                      }}
                      className="bg-red-600 text-white px-3 py-1 rounded text-sm hover:bg-red-700"
                    >
                      Make Urgent
                    </button>
                    <button
                      onClick={() => {
                        setBulkAction({ type: 'demote', value: '' });
                        setShowBulkActionModal(true);
                      }}
                      className="bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700"
                    >
                      Make Normal
                    </button>
                    <button
                      onClick={() => {
                        setBulkAction({ type: 'status', value: 'COMPLETED' });
                        setShowBulkActionModal(true);
                      }}
                      className="bg-blue-600 text-white px-3 py-1 rounded text-sm hover:bg-blue-700"
                    >
                      Mark Completed
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Queue Table */}
          <div className="bg-white rounded-lg shadow overflow-hidden">
            {doctorQueue.queue.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Select
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Patient & Queue Info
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
                    {doctorQueue.queue.map((entry) => (
                      <tr key={entry.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <input
                            type="checkbox"
                            checked={selectedEntries.includes(entry.id)}
                            onChange={() => handleSelectEntry(entry.id)}
                            className="h-4 w-4 text-blue-600"
                          />
                        </td>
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
                          <div className="space-y-2">
                            <div className="flex items-center space-x-2">
                              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded border ${getStatusColor(entry.status)}`}>
                                {entry.status.replace('_', ' ')}
                              </span>
                              <select
                                value={entry.status}
                                onChange={(e) => handleStatusUpdate(entry.id, e.target.value)}
                                className="text-xs border rounded px-1 py-0.5"
                              >
                                {QUEUE_STATUSES.map(status => (
                                  <option key={status.value} value={status.value}>
                                    {status.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="flex items-center space-x-2">
                              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded border ${getPriorityColor(entry.priorityLevel)}`}>
                                {entry.priorityLevel}
                              </span>
                              <select
                                value={entry.priorityLevel}
                                onChange={(e) => handlePriorityUpdate(entry.id, e.target.value)}
                                className="text-xs border rounded px-1 py-0.5"
                              >
                                {PRIORITY_LEVELS.map(priority => (
                                  <option key={priority.value} value={priority.value}>
                                    {priority.label}
                                  </option>
                                ))}
                              </select>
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
                        <td className="px-6 py-4 text-sm font-medium">
                          <div className="flex flex-col space-y-1">
                            <button
                              onClick={() => {
                                setTransferData({ queueId: entry.id, newDoctorId: 0, reason: '' });
                                setShowTransferModal(true);
                              }}
                              className="text-blue-600 hover:text-blue-900 text-xs"
                            >
                              Transfer
                            </button>
                            <button
                              onClick={() => handleRemoveFromQueue(entry.id, entry.patient.name)}
                              className="text-red-600 hover:text-red-900 text-xs"
                            >
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-12">
                <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                <h3 className="mt-2 text-sm font-medium text-gray-900">No patients in queue</h3>
                <p className="mt-1 text-sm text-gray-500">
                  {doctorQueue.doctor.name}&apos;s queue is empty.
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
        </div>
      ) : selectedDoctorId ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading queue data...</p>
        </div>
      ) : (
        <div className="text-center py-12">
          <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">Select a Doctor</h3>
          <p className="mt-1 text-sm text-gray-500">
            Choose a doctor from the dropdown above to manage their queue.
          </p>
        </div>
      )}

      {/* Call Next Patient Modal */}
      {showCallNextModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full m-4">
            <h2 className="text-xl font-bold mb-4">Call Next Patient</h2>
            
            <div className="mb-4">
              <p className="text-gray-700">
                Are you sure you want to call the next patient for <strong>{doctorQueue?.doctor.name}</strong>?
              </p>
              <div className="mt-3 p-3 bg-blue-50 rounded">
                <p className="text-sm text-blue-800">
                  This will move the next patient from &quot;Waiting&quot; to &quot;With Doctor&quot; status.
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleCallNextPatient}
                disabled={actionLoading}
                className="flex-1 bg-green-600 text-white py-2 rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {actionLoading ? 'Calling...' : 'Yes, Call Next Patient'}
              </button>
              <button
                onClick={() => setShowCallNextModal(false)}
                className="flex-1 bg-gray-500 text-white py-2 rounded hover:bg-gray-600"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Action Modal */}
      {showBulkActionModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full m-4">
            <h2 className="text-xl font-bold mb-4">Bulk Action</h2>
            
            <div className="mb-4">
              <p className="text-gray-700 mb-3">
                Perform action on {selectedEntries.length} selected queue entries:
              </p>
              
              {bulkAction.type === 'skip' && (
                <div>
                  <label className="block text-sm font-medium mb-2">Reason for skipping (optional)</label>
                  <input
                    type="text"
                    value={bulkAction.value}
                    onChange={(e) => setBulkAction({ ...bulkAction, value: e.target.value })}
                    placeholder="Enter reason..."
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {(bulkAction.type === 'promote' || bulkAction.type === 'demote') && (
                <div>
                  <label className="block text-sm font-medium mb-2">Reason for priority change (optional)</label>
                  <input
                    type="text"
                    value={bulkAction.value}
                    onChange={(e) => setBulkAction({ ...bulkAction, value: e.target.value })}
                    placeholder="Enter reason..."
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleBulkAction}
                disabled={actionLoading}
                className="flex-1 bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {actionLoading ? 'Processing...' : 'Confirm Action'}
              </button>
              <button
                onClick={() => setShowBulkActionModal(false)}
                className="flex-1 bg-gray-500 text-white py-2 rounded hover:bg-gray-600"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Patient Modal */}
      {showTransferModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full m-4">
            <h2 className="text-xl font-bold mb-4">Transfer Patient</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Transfer to Doctor</label>
                <select
                  value={transferData.newDoctorId}
                  onChange={(e) => setTransferData({ ...transferData, newDoctorId: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value={0}>Select doctor...</option>
                  {doctors.filter(d => d.id !== selectedDoctorId).map(doctor => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.name} - {doctor.specialization}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Reason for transfer (optional)</label>
                <input
                  type="text"
                  value={transferData.reason}
                  onChange={(e) => setTransferData({ ...transferData, reason: e.target.value })}
                  placeholder="Enter reason..."
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex gap-2 mt-6">
              <button
                onClick={handleTransferPatient}
                disabled={actionLoading || !transferData.newDoctorId}
                className="flex-1 bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {actionLoading ? 'Transferring...' : 'Transfer Patient'}
              </button>
              <button
                onClick={() => setShowTransferModal(false)}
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

export default ManageQueuePage;
