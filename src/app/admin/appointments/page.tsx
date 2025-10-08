// app/admin/appointments/page.tsx
"use client";
import axios,{ AxiosError, } from 'axios';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { axiosClient } from '@/app/utils/axiosClient';

const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

// Types

interface ApiError {
  message: string;
  statusCode?: number;
}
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

interface Queue {
  id: number;
  status: string;
  priorityLevel: string;
}

interface Appointment {
  id: number;
  dateTime: string;
  status: string;
  patient: Patient;
  doctor: Doctor;
  queue?: Queue;
}

interface PaginationInfo {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  hasNext: boolean;
  hasPrev: boolean;
}

// Constants
const APPOINTMENT_STATUSES = [
  { value: '', label: 'All Statuses' },
  { value: 'BOOKED', label: 'Booked' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'NO_SHOW', label: 'No Show' }
];

const SORT_OPTIONS = [
  { value: 'dateTime-asc', label: 'Date (Earliest First)' },
  { value: 'dateTime-desc', label: 'Date (Latest First)' },
  { value: 'patient.name-asc', label: 'Patient Name (A-Z)' },
  { value: 'patient.name-desc', label: 'Patient Name (Z-A)' },
  { value: 'doctor.name-asc', label: 'Doctor Name (A-Z)' },
  { value: 'doctor.name-desc', label: 'Doctor Name (Z-A)' }
];

const AllAppointmentsPage: React.FC = () => {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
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
    date: '',
    startDate: '',
    endDate: '',
    sortBy: 'dateTime',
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
  const [showBulkActionsModal, setShowBulkActionsModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [selectedAppointments, setSelectedAppointments] = useState<number[]>([]);

  // Doctors list for filtering
  const [doctors, setDoctors] = useState<Doctor[]>([]);

  // Status update
  const [newStatus, setNewStatus] = useState('');
  const [statusUpdateLoading, setStatusUpdateLoading] = useState(false);

  // Fetch appointments
  useEffect(() => {
    fetchAppointments();
  }, [filters]);

  // Fetch doctors for filter dropdown
  useEffect(() => {
    fetchDoctors();
  }, []);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      
      Object.entries(filters).forEach(([key, value]) => {
        if (value && value !== '') {
          params.append(key, value.toString());
        }
      });

      const response = await axiosClient.get(`${backendUrl}/api/appointments?${params.toString()}`);
      
      if (response.data.success) {
        setAppointments(response.data.data);
        setPagination(response.data.pagination);
      }
    } catch (error) {
  if (axios.isAxiosError<ApiError>(error)) {
    // ✅ Safe access to Axios error
    const apiMessage = error.response?.data?.message;
    setError(apiMessage || "Failed to fetch appointments");
  } else if (error instanceof Error) {
    // ✅ Handles non-Axios errors
    setError(error.message || "An unexpected error occurred");
  } else {
    // ✅ Fallback for truly unknown errors
    setError("Something went wrong. Please try again.");
  }

  console.error("Fetch appointments error:", error);
}finally {
      setLoading(false);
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
    if (!selectedAppointment || !newStatus) return;

    try {
      setStatusUpdateLoading(true);
      const response = await axiosClient.put(
        `${backendUrl}/api/appointments/${selectedAppointment.id}`,
        { status: newStatus }
      );

      if (response.data.success) {
        setSuccess('Appointment status updated successfully');
        setShowStatusModal(false);
        setSelectedAppointment(null);
        setNewStatus('');
        await fetchAppointments();
      }
    }catch (error) {
  if (axios.isAxiosError<ApiError>(error)) {
    // ✅ Type-safe access to backend error message
    const apiMessage = error.response?.data?.message;
    setError(apiMessage || "Failed to update appointment status");
  } else if (error instanceof Error) {
    // ✅ Handles non-Axios JS errors
    setError(error.message || "An unexpected error occurred");
  } else {
    // ✅ Fallback for unknown cases
    setError("Something went wrong. Please try again.");
  }

  console.error("Update appointment status error:", error);
} finally {
      setStatusUpdateLoading(false);
    }
  };

  const handleBulkStatusUpdate = async (status: string) => {
    if (selectedAppointments.length === 0) return;

    try {
      setStatusUpdateLoading(true);
      const response = await axiosClient.put(
        `${backendUrl}/api/appointments-utility/bulk-update-status`,
        {
          appointmentIds: selectedAppointments,
          status
        }
      );

      if (response.data.success) {
        setSuccess(`${response.data.data.updatedCount} appointments updated to ${status}`);
        setShowBulkActionsModal(false);
        setSelectedAppointments([]);
        await fetchAppointments();
      }
    }catch (error) {
  if (axios.isAxiosError<ApiError>(error)) {
    // ✅ Safe access to backend error message
    const apiMessage = error.response?.data?.message;
    setError(apiMessage || "Failed to bulk update appointments");
  } else if (error instanceof Error) {
    // ✅ Handles JS runtime errors (non-Axios)
    setError(error.message || "An unexpected error occurred");
  } else {
    // ✅ Fallback for unknown error types
    setError("Something went wrong. Please try again.");
  }

  console.error("Bulk update appointments error:", error);
} finally {
      setStatusUpdateLoading(false);
    }
  };

  const handleDeleteAppointment = async (appointmentId: number) => {
    if (!confirm('Are you sure you want to delete this appointment? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await axiosClient.delete(`${backendUrl}/api/appointments/${appointmentId}`);
      
      if (response.data.success) {
        setSuccess('Appointment deleted successfully');
        await fetchAppointments();
      }
    } catch (error) {
  if (axios.isAxiosError<ApiError>(error)) {
    // ✅ Type-safe access to backend message
    const apiMessage = error.response?.data?.message;
    setError(apiMessage || "Failed to delete appointment");
  } else if (error instanceof Error) {
    // ✅ Handles JS runtime (non-Axios) errors
    setError(error.message || "An unexpected error occurred");
  } else {
    // ✅ Fallback for truly unknown cases
    setError("Something went wrong. Please try again.");
  }

  console.error("Delete appointment error:", error);
}
  };

  const toggleAppointmentSelection = (appointmentId: number) => {
    setSelectedAppointments(prev =>
      prev.includes(appointmentId)
        ? prev.filter(id => id !== appointmentId)
        : [...prev, appointmentId]
    );
  };

  const toggleSelectAll = () => {
    setSelectedAppointments(prev =>
      prev.length === appointments.length ? [] : appointments.map(apt => apt.id)
    );
  };

  const clearFilters = () => {
    setFilters({
      page: 1,
      limit: 20,
      status: '',
      doctorId: '',
      patientId: '',
      date: '',
      startDate: '',
      endDate: '',
      sortBy: 'dateTime',
      sortOrder: 'asc'
    });
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'booked': return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'in_progress': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'completed': return 'bg-green-100 text-green-800 border-green-300';
      case 'cancelled': return 'bg-red-100 text-red-800 border-red-300';
      case 'no_show': return 'bg-gray-100 text-gray-800 border-gray-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const formatDateTime = (dateTime: string) => {
    const date = new Date(dateTime);
    return {
      date: date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      }),
      time: date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      })
    };
  };

  const isToday = (dateTime: string) => {
    const appointmentDate = new Date(dateTime).toDateString();
    const today = new Date().toDateString();
    return appointmentDate === today;
  };

  const isPast = (dateTime: string) => {
    return new Date(dateTime) < new Date();
  };

  if (loading && appointments.length === 0) {
    return <div className="p-6">Loading appointments...</div>;
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">All Appointments</h1>
            <p className="text-gray-600 mt-1">
              Manage and view all patient appointments
            </p>
          </div>
          <div className="flex gap-2 mt-4 sm:mt-0">
            <Link
              href="/admin/appointments/create"
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Book Appointment
            </Link>
            <Link
              href="/admin/appointments/calendar"
              className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 flex items-center"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              Calendar View
            </Link>
          </div>
        </div>

        {/* Success/Error Messages */}
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            {error}
            <button onClick={() => setError('')} className="float-right font-bold">×</button>
          </div>
        )}

        {success && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
            {success}
            <button onClick={() => setSuccess('')} className="float-right font-bold">×</button>
          </div>
        )}

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-blue-50 p-4 rounded">
            <p className="text-blue-600 text-sm font-medium">Total Appointments</p>
            <p className="text-2xl font-bold text-blue-800">{pagination.totalCount}</p>
          </div>
          <div className="bg-green-50 p-4 rounded">
            <p className="text-green-600 text-sm font-medium">Today&apos;s Appointments</p>
            <p className="text-2xl font-bold text-green-800">
              {appointments.filter(apt => isToday(apt.dateTime)).length}
            </p>
          </div>
          <div className="bg-yellow-50 p-4 rounded">
            <p className="text-yellow-600 text-sm font-medium">In Progress</p>
            <p className="text-2xl font-bold text-yellow-800">
              {appointments.filter(apt => apt.status === 'IN_PROGRESS').length}
            </p>
          </div>
          <div className="bg-purple-50 p-4 rounded">
            <p className="text-purple-600 text-sm font-medium">Selected</p>
            <p className="text-2xl font-bold text-purple-800">{selectedAppointments.length}</p>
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
                {APPOINTMENT_STATUSES.map(status => (
                  <option key={status.value} value={status.value}>{status.label}</option>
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
              <label className="block text-sm font-medium mb-1">Specific Date</label>
              <input
                type="date"
                value={filters.date}
                onChange={(e) => handleFilterChange('date', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Sort By</label>
              <select
                value={`${filters.sortBy}-${filters.sortOrder}`}
                onChange={(e) => handleSortChange(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {SORT_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium mb-1">Start Date</label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => handleFilterChange('startDate', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">End Date</label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => handleFilterChange('endDate', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={clearFilters}
              className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
            >
              Clear Filters
            </button>
            
            {selectedAppointments.length > 0 && (
              <button
                onClick={() => setShowBulkActionsModal(true)}
                className="bg-orange-600 text-white px-4 py-2 rounded hover:bg-orange-700"
              >
                Bulk Actions ({selectedAppointments.length})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Appointments Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        {appointments.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left">
                      <input
                        type="checkbox"
                        checked={selectedAppointments.length === appointments.length}
                        onChange={toggleSelectAll}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Appointment Details
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Patient
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Doctor
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {appointments.map((appointment) => {
                    const dateTime = formatDateTime(appointment.dateTime);
                    const isAppointmentToday = isToday(appointment.dateTime);
                    const isAppointmentPast = isPast(appointment.dateTime);

                    return (
                      <tr 
                        key={appointment.id}
                        className={`hover:bg-gray-50 ${isAppointmentToday ? 'bg-blue-50' : ''} ${isAppointmentPast && appointment.status === 'BOOKED' ? 'bg-red-50' : ''}`}
                      >
                        <td className="px-6 py-4">
                          <input
                            type="checkbox"
                            checked={selectedAppointments.includes(appointment.id)}
                            onChange={() => toggleAppointmentSelection(appointment.id)}
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm">
                            <div className="font-medium text-gray-900">
                              #{appointment.id}
                              {isAppointmentToday && (
                                <span className="ml-2 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                                  TODAY
                                </span>
                              )}
                            </div>
                            <div className="text-gray-600">{dateTime.date}</div>
                            <div className="font-medium text-blue-600">{dateTime.time}</div>
                            {appointment.queue && (
                              <div className="text-xs text-purple-600 mt-1">
                                In Queue - {appointment.queue.priorityLevel}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm">
                            <div className="font-medium text-gray-900">{appointment.patient.name}</div>
                            <div className="text-gray-600">{appointment.patient.age}y, {appointment.patient.gender}</div>
                            <div className="text-gray-600">{appointment.patient.phone}</div>
                            <div className="text-xs text-blue-600">{appointment.patient.diseaseType}</div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm">
                            <div className="font-medium text-gray-900">{appointment.doctor.name}</div>
                            <div className="text-gray-600">{appointment.doctor.specialization}</div>
                            <div className="text-xs text-gray-500">{appointment.doctor.location}</div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded border ${getStatusColor(appointment.status)}`}>
                            {appointment.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm font-medium space-x-2">
                          <button
                            onClick={() => {
                              setSelectedAppointment(appointment);
                              setShowDetailsModal(true);
                            }}
                            className="text-blue-600 hover:text-blue-900"
                          >
                            View
                          </button>
                          <button
                            onClick={() => {
                              setSelectedAppointment(appointment);
                              setNewStatus(appointment.status);
                              setShowStatusModal(true);
                            }}
                            className="text-green-600 hover:text-green-900"
                          >
                            Update
                          </button>
                          <button
                            onClick={() => handleDeleteAppointment(appointment.id)}
                            className="text-red-600 hover:text-red-900"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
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
                      appointments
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
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No appointments found</h3>
            <p className="mt-1 text-sm text-gray-500">
              {Object.values(filters).some(filter => filter !== '' && filter !== 1 && filter !== 20 && filter !== 'dateTime' && filter !== 'asc')
                ? 'Try adjusting your search filters'
                : 'Get started by booking the first appointment'
              }
            </p>
            <div className="mt-6">
              <Link
                href="/admin/appointments/create"
                className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
              >
                <svg className="-ml-1 mr-2 h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Book New Appointment
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Appointment Details Modal */}
      {showDetailsModal && selectedAppointment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-2xl w-full m-4 max-h-90vh overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">Appointment Details</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-semibold mb-2">Appointment Information</h3>
                <div className="space-y-2 text-sm">
                  <p><strong>ID:</strong> #{selectedAppointment.id}</p>
                  <p><strong>Date:</strong> {formatDateTime(selectedAppointment.dateTime).date}</p>
                  <p><strong>Time:</strong> {formatDateTime(selectedAppointment.dateTime).time}</p>
                  <p><strong>Status:</strong> 
                    <span className={`ml-2 px-2 py-1 rounded text-xs ${getStatusColor(selectedAppointment.status)}`}>
                      {selectedAppointment.status.replace('_', ' ')}
                    </span>
                  </p>
                </div>
              </div>

              <div>
                <h3 className="font-semibold mb-2">Patient Information</h3>
                <div className="space-y-2 text-sm">
                  <p><strong>Name:</strong> {selectedAppointment.patient.name}</p>
                  <p><strong>Age:</strong> {selectedAppointment.patient.age} years</p>
                  <p><strong>Gender:</strong> {selectedAppointment.patient.gender}</p>
                  <p><strong>Phone:</strong> {selectedAppointment.patient.phone}</p>
                  <p><strong>Concern:</strong> {selectedAppointment.patient.diseaseType}</p>
                </div>
              </div>

              <div>
                <h3 className="font-semibold mb-2">Doctor Information</h3>
                <div className="space-y-2 text-sm">
                  <p><strong>Name:</strong> {selectedAppointment.doctor.name}</p>
                  <p><strong>Specialization:</strong> {selectedAppointment.doctor.specialization}</p>
                  <p><strong>Location:</strong> {selectedAppointment.doctor.location}</p>
                  <p><strong>Time per Patient:</strong> {selectedAppointment.doctor.timePerPatient} minutes</p>
                </div>
              </div>

              {selectedAppointment.queue && (
                <div>
                  <h3 className="font-semibold mb-2">Queue Information</h3>
                  <div className="space-y-2 text-sm">
                    <p><strong>Queue Status:</strong> {selectedAppointment.queue.status}</p>
                    <p><strong>Priority:</strong> {selectedAppointment.queue.priorityLevel}</p>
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
      {showStatusModal && selectedAppointment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full m-4">
            <h2 className="text-xl font-bold mb-4">Update Appointment Status</h2>

            <div className="mb-4">
              <p className="text-sm text-gray-600 mb-2">
                Appointment: {selectedAppointment.patient.name} with {selectedAppointment.doctor.name}
              </p>
              <p className="text-sm text-gray-600">
                {formatDateTime(selectedAppointment.dateTime).date} at {formatDateTime(selectedAppointment.dateTime).time}
              </p>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">New Status</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {APPOINTMENT_STATUSES.slice(1).map(status => (
                  <option key={status.value} value={status.value}>{status.label}</option>
                ))}
              </select>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleStatusUpdate}
                disabled={statusUpdateLoading || !newStatus}
                className="flex-1 bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {statusUpdateLoading ? 'Updating...' : 'Update Status'}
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

      {/* Bulk Actions Modal */}
      {showBulkActionsModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full m-4">
            <h2 className="text-xl font-bold mb-4">Bulk Actions</h2>

            <p className="text-sm text-gray-600 mb-4">
              You have selected {selectedAppointments.length} appointments. Choose an action:
            </p>

            <div className="space-y-2">
              {APPOINTMENT_STATUSES.slice(1).map(status => (
                <button
                  key={status.value}
                  onClick={() => handleBulkStatusUpdate(status.value)}
                  disabled={statusUpdateLoading}
                  className="w-full text-left px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50"
                >
                  Update all to {status.label}
                </button>
              ))}
            </div>

            <div className="flex gap-2 mt-4">
              <button
                onClick={() => setShowBulkActionsModal(false)}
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

export default AllAppointmentsPage;
