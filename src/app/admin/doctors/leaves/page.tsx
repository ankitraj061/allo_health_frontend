// app/(dashboard)/doctors/leaves/page.tsx
"use client";
import axios,{ AxiosError, } from 'axios';
import React, { useState, useEffect } from 'react';
import { axiosClient } from '@/app/utils/axiosClient';

const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

// Types

interface ApiError {
  message: string;
  statusCode?: number;
}
interface Doctor {
  id: number;
  name: string;
  specialization: string;
  location: string;
  leaves?: DoctorLeave[];
}

interface DoctorLeave {
  id: number;
  doctorId: number;
  leaveDate: string;
  reason?: string;
  doctor?: Doctor;
}

interface DoctorWithLeaves {
  id: number;
  name: string;
  specialization: string;
  location: string;
  leaves: DoctorLeave[];
}

interface LeaveFormData {
  doctorId: number;
  leaveDate: string;
  reason: string;
}

interface BulkLeaveData {
  doctorIds: number[];
  leaveDate: string;
  reason: string;
}

const DoctorLeavePage: React.FC = () => {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [leaves, setLeaves] = useState<DoctorLeave[]>([]);
  const [doctorsWithLeaves, setDoctorsWithLeaves] = useState<DoctorWithLeaves[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  
  // Modal states
  const [showAddLeaveModal, setShowAddLeaveModal] = useState(false);
  const [showBulkLeaveModal, setShowBulkLeaveModal] = useState(false);
  const [showUpcomingLeaves, setShowUpcomingLeaves] = useState(false);
  
  // Form states
  const [leaveForm, setLeaveForm] = useState<LeaveFormData>({
    doctorId: 0,
    leaveDate: '',
    reason: ''
  });

  const [bulkLeaveForm, setBulkLeaveForm] = useState<BulkLeaveData>({
    doctorIds: [],
    leaveDate: '',
    reason: ''
  });

  // Filter states
  const [filterDate, setFilterDate] = useState<string>('');
  const [filterDoctor, setFilterDoctor] = useState<string>('');
  const [viewMode, setViewMode] = useState<'all' | 'upcoming' | 'past'>('upcoming');

  // Fetch data on component mount
  useEffect(() => {
    fetchDoctors();
    fetchAllLeaves();
  }, []);

  // Apply filters when they change
  useEffect(() => {
    applyFilters();
  }, [leaves, filterDate, filterDoctor, viewMode]);

  const fetchDoctors = async () => {
    try {
      const response = await axiosClient.get(`${backendUrl}/api/doctors`);
      if (response.data.success) {
        setDoctors(response.data.data);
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

  const fetchAllLeaves = async () => {
    try {
      setLoading(true);
      // Since we don't have a dedicated leaves endpoint, we'll fetch doctors with their leaves
      const response = await axiosClient.get(`${backendUrl}/api/doctors`);
      if (response.data.success) {
        const doctorsData = response.data.data;
        
        // Extract all leaves with doctor information
        const allLeaves: DoctorLeave[] = [];
        doctorsData.forEach((doctor: Doctor) => {
          if (doctor.leaves && doctor.leaves.length > 0) {
            doctor.leaves.forEach((leave: DoctorLeave) => {
              allLeaves.push({
                ...leave,
                doctor: {
                  id: doctor.id,
                  name: doctor.name,
                  specialization: doctor.specialization,
                  location: doctor.location
                }
              });
            });
          }
        });

        setLeaves(allLeaves);
        setDoctorsWithLeaves(doctorsData);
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
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...leaves];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Filter by view mode
    if (viewMode === 'upcoming') {
      filtered = filtered.filter(leave => new Date(leave.leaveDate) >= today);
    } else if (viewMode === 'past') {
      filtered = filtered.filter(leave => new Date(leave.leaveDate) < today);
    }

    // Filter by date
    if (filterDate) {
      filtered = filtered.filter(leave => 
        leave.leaveDate === filterDate
      );
    }

    // Filter by doctor
    if (filterDoctor) {
      filtered = filtered.filter(leave => 
        leave.doctor?.name.toLowerCase().includes(filterDoctor.toLowerCase()) ||
        leave.doctor?.specialization.toLowerCase().includes(filterDoctor.toLowerCase())
      );
    }

    // Sort by date (upcoming first for upcoming view, recent first for past view)
    filtered.sort((a, b) => {
      const dateA = new Date(a.leaveDate).getTime();
      const dateB = new Date(b.leaveDate).getTime();
      return viewMode === 'past' ? dateB - dateA : dateA - dateB;
    });

    return filtered;
  };

  const handleAddLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!leaveForm.doctorId || !leaveForm.leaveDate) {
      setError('Doctor and leave date are required');
      return;
    }

    try {
      const response = await axiosClient.post(
        `${backendUrl}/api/doctors/${leaveForm.doctorId}/leaves`,
        {
          leaveDate: leaveForm.leaveDate,
          reason: leaveForm.reason
        }
      );

      if (response.data.success) {
        setSuccess('Leave added successfully!');
        setShowAddLeaveModal(false);
        resetLeaveForm();
        await fetchAllLeaves();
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

  const handleBulkAddLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (bulkLeaveForm.doctorIds.length === 0 || !bulkLeaveForm.leaveDate) {
      setError('Please select doctors and leave date');
      return;
    }

    try {
      setLoading(true);
      const promises = bulkLeaveForm.doctorIds.map(doctorId =>
        axiosClient.post(
          `${backendUrl}/api/doctors/${doctorId}/leaves`,
          {
            leaveDate: bulkLeaveForm.leaveDate,
            reason: bulkLeaveForm.reason
          }
        )
      );

      await Promise.all(promises);
      
      setSuccess(`Bulk leave added for ${bulkLeaveForm.doctorIds.length} doctors!`);
      setShowBulkLeaveModal(false);
      resetBulkLeaveForm();
      await fetchAllLeaves();
    } catch (error) {
    if (axios.isAxiosError(error)) {
      const err = error as AxiosError<ApiError>;
      console.error("API Error:", err.response?.data?.message || err.message);
      throw new Error(err.response?.data?.message || "Something went wrong");
    } else {
      throw new Error("Unexpected error");
    }
  }  finally {
      setLoading(false);
    }
  };

  const handleDeleteLeave = async (leaveId: number) => {
    if (!confirm('Are you sure you want to delete this leave?')) return;

    try {
      const response = await axiosClient.delete(
        `${backendUrl}/api/doctors/leaves/${leaveId}`
      );

      if (response.data.success) {
        setSuccess('Leave deleted successfully!');
        await fetchAllLeaves();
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

  const resetLeaveForm = () => {
    setLeaveForm({
      doctorId: 0,
      leaveDate: '',
      reason: ''
    });
  };

  const resetBulkLeaveForm = () => {
    setBulkLeaveForm({
      doctorIds: [],
      leaveDate: '',
      reason: ''
    });
  };

  const toggleDoctorSelection = (doctorId: number) => {
    setBulkLeaveForm(prev => ({
      ...prev,
      doctorIds: prev.doctorIds.includes(doctorId)
        ? prev.doctorIds.filter(id => id !== doctorId)
        : [...prev.doctorIds, doctorId]
    }));
  };

  const isLeaveToday = (leaveDate: string) => {
    const today = new Date().toISOString().split('T')[0];
    return leaveDate === today;
  };

  const isLeavePast = (leaveDate: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(leaveDate) < today;
  };

  const getLeaveStatusColor = (leaveDate: string) => {
    if (isLeaveToday(leaveDate)) return 'bg-yellow-100 text-yellow-800 border-yellow-300';
    if (isLeavePast(leaveDate)) return 'bg-gray-100 text-gray-600 border-gray-300';
    return 'bg-blue-100 text-blue-800 border-blue-300';
  };

  const filteredLeaves = applyFilters();

  if (loading && leaves.length === 0) {
    return <div className="p-6">Loading doctor leaves...</div>;
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl text-white font-bold mb-6">Doctor Leave Management</h1>

        {/* Success/Error Messages */}
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            {error}
            <button 
              onClick={() => setError('')}
              className="float-right font-bold"
            >
              ×
            </button>
          </div>
        )}

        {success && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
            {success}
            <button 
              onClick={() => setSuccess('')}
              className="float-right font-bold"
            >
              ×
            </button>
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap gap-4 mb-6">
          <div>
            <label className="block text-gray-200 text-sm font-medium mb-1">View</label>
            <select
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value as 'all' | 'upcoming' | 'past')}
              className="px-3 bg-white py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="upcoming">Upcoming Leaves</option>
              <option value="past">Past Leaves</option>
              <option value="all">All Leaves</option>
            </select>
          </div>

          <div>
            <label className="block text-gray-200 text-sm font-medium mb-1">Filter by Date</label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="px-3 bg-white py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-gray-200 text-sm font-medium mb-1">Search Doctor</label>
            <input
              type="text"
              placeholder="Doctor name or specialization..."
              value={filterDoctor}
              onChange={(e) => setFilterDoctor(e.target.value)}
              className="px-3 bg-white py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-end gap-2">
            <button
              onClick={() => setShowAddLeaveModal(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
            >
              Add Leave
            </button>
            <button
              onClick={() => setShowBulkLeaveModal(true)}
              className="bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700"
            >
              Bulk Add
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-blue-50 p-4 rounded">
            <p className="text-blue-600 text-sm font-medium">Total Leaves</p>
            <p className="text-2xl font-bold text-blue-800">{leaves.length}</p>
          </div>
          <div className="bg-yellow-50 p-4 rounded">
            <p className="text-yellow-600 text-sm font-medium">Today&apos;s Leaves</p>
            <p className="text-2xl font-bold text-yellow-800">
              {leaves.filter(leave => isLeaveToday(leave.leaveDate)).length}
            </p>
          </div>
          <div className="bg-green-50 p-4 rounded">
            <p className="text-green-600 text-sm font-medium">Upcoming Leaves</p>
            <p className="text-2xl font-bold text-green-800">
              {leaves.filter(leave => new Date(leave.leaveDate) > new Date()).length}
            </p>
          </div>
          <div className="bg-gray-50 p-4 rounded">
            <p className="text-gray-600 text-sm font-medium">Doctors on Leave Today</p>
            <p className="text-2xl font-bold text-gray-800">
              {leaves.filter(leave => isLeaveToday(leave.leaveDate)).length}
            </p>
          </div>
        </div>
      </div>

      {/* Leaves List */}
      <div className="space-y-4">
        {filteredLeaves.length > 0 ? (
          filteredLeaves.map(leave => (
            <div 
              key={leave.id} 
              className={`p-4 rounded-lg border-2 ${getLeaveStatusColor(leave.leaveDate)}`}
            >
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center gap-4 mb-2">
                    <h3 className="text-lg font-semibold">{leave.doctor?.name}</h3>
                    <span className="text-sm px-2 py-1 bg-gray-200 rounded">
                      {leave.doctor?.specialization}
                    </span>
                    <span className="text-sm text-gray-600">{leave.doctor?.location}</span>
                  </div>

                  <div className="flex items-center gap-6 text-sm">
                    <div>
                      <span className="font-medium">Leave Date: </span>
                      <span className={`font-semibold ${
                        isLeaveToday(leave.leaveDate) 
                          ? 'text-yellow-700' 
                          : isLeavePast(leave.leaveDate) 
                            ? 'text-gray-600' 
                            : 'text-blue-700'
                      }`}>
                        {new Date(leave.leaveDate).toLocaleDateString('en-US', {
                          weekday: 'short',
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        })}
                      </span>
                      {isLeaveToday(leave.leaveDate) && (
                        <span className="ml-2 text-xs bg-yellow-200 text-yellow-800 px-2 py-1 rounded">
                          TODAY
                        </span>
                      )}
                    </div>

                    {leave.reason && (
                      <div>
                        <span className="font-medium">Reason: </span>
                        <span>{leave.reason}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {!isLeavePast(leave.leaveDate) && (
                    <button
                      onClick={() => handleDeleteLeave(leave.id)}
                      className="bg-red-500 text-white px-3 py-1 text-sm rounded hover:bg-red-600"
                      title="Delete leave"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-12 text-gray-500">
            <p className="text-lg">No leaves found</p>
            <p className="text-sm">
              {viewMode === 'upcoming' 
                ? 'No upcoming leaves scheduled' 
                : viewMode === 'past' 
                  ? 'No past leaves found' 
                  : 'No leaves recorded'
              }
            </p>
          </div>
        )}
      </div>

      {/* Add Leave Modal */}
      {showAddLeaveModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full m-4">
            <h2 className="text-xl font-bold mb-4">Add Doctor Leave</h2>

            <form onSubmit={handleAddLeave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Doctor</label>
                <select
                  required
                  value={leaveForm.doctorId}
                  onChange={(e) => setLeaveForm({...leaveForm, doctorId: parseInt(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Doctor</option>
                  {doctors.map(doctor => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.name} - {doctor.specialization}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Leave Date</label>
                <input
                  type="date"
                  required
                  value={leaveForm.leaveDate}
                  onChange={(e) => setLeaveForm({...leaveForm, leaveDate: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Reason (Optional)</label>
                <textarea
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({...leaveForm, reason: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="Personal leave, sick leave, vacation, etc."
                />
              </div>

              <div className="flex gap-2 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 text-white py-2 rounded hover:bg-blue-700"
                >
                  Add Leave
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddLeaveModal(false);
                    resetLeaveForm();
                  }}
                  className="flex-1 bg-gray-500 text-white py-2 rounded hover:bg-gray-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Add Leave Modal */}
      {showBulkLeaveModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-2xl w-full m-4 max-h-90vh overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">Bulk Add Leave</h2>

            <form onSubmit={handleBulkAddLeave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Select Doctors</label>
                <div className="max-h-48 overflow-y-auto border border-gray-300 rounded p-2">
                  {doctors.map(doctor => (
                    <label key={doctor.id} className="flex items-center p-2 hover:bg-gray-50">
                      <input
                        type="checkbox"
                        checked={bulkLeaveForm.doctorIds.includes(doctor.id)}
                        onChange={() => toggleDoctorSelection(doctor.id)}
                        className="mr-3"
                      />
                      <div>
                        <p className="font-medium">{doctor.name}</p>
                        <p className="text-sm text-gray-600">{doctor.specialization} - {doctor.location}</p>
                      </div>
                    </label>
                  ))}
                </div>
                <p className="text-sm text-gray-600 mt-1">
                  {bulkLeaveForm.doctorIds.length} doctor(s) selected
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Leave Date</label>
                <input
                  type="date"
                  required
                  value={bulkLeaveForm.leaveDate}
                  onChange={(e) => setBulkLeaveForm({...bulkLeaveForm, leaveDate: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Reason (Optional)</label>
                <textarea
                  value={bulkLeaveForm.reason}
                  onChange={(e) => setBulkLeaveForm({...bulkLeaveForm, reason: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="Holiday, training, conference, etc."
                />
              </div>

              <div className="flex gap-2 pt-4">
                <button
                  type="submit"
                  disabled={bulkLeaveForm.doctorIds.length === 0}
                  className="flex-1 bg-purple-600 text-white py-2 rounded hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  Add Bulk Leave
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowBulkLeaveModal(false);
                    resetBulkLeaveForm();
                  }}
                  className="flex-1 bg-gray-500 text-white py-2 rounded hover:bg-gray-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DoctorLeavePage;
