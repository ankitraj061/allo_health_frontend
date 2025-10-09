// app/(dashboard)/doctors/page.tsx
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
  gender: string;
  location: string;
  timePerPatient: number;
  workingDays: WorkingDay[];
  leaves: DoctorLeave[];
  appointments: Appointment[];
  queues: Queue[];
  _count: {
    appointments: number;
    queues: number;
  };
  createdAt: string;
  updatedAt: string;
}

interface Appointment {
  id: number;
  dateTime: string;
  status: string;
  doctor: {
    id: number;
    name: string;
    specialization: string;
  };
}

interface Queue {
  id: number;
  status: string;
  priorityLevel: string;
  doctor: {
    id: number;
    name: string;
  };
}

interface WorkingDay {
  id: number;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  breakStart?: string;
  breakEnd?: string;
}

interface DoctorLeave {
  id: number;
  leaveDate: string;
  reason?: string;
}

interface DoctorFormData {
  name: string;
  specialization: string;
  gender: string;
  location: string;
  timePerPatient: number;
  workingDays: WorkingDay[];
}

// Constants
const SPECIALIZATIONS = [
  'GENERAL', 'PEDIATRICS', 'ORTHOPEDICS', 'DERMATOLOGY', 'ENT',
  'GYNECOLOGY', 'CARDIOLOGY', 'NEUROLOGY', 'OPHTHALMOLOGY', 'DENTISTRY', 'EMERGENCY'
];

const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const AllDoctorsPage: React.FC = () => {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showWorkingDaysModal, setShowWorkingDaysModal] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSpecialization, setFilterSpecialization] = useState('');

  // Form states
  const [doctorForm, setDoctorForm] = useState<DoctorFormData>({
    name: '',
    specialization: '',
    gender: '',
    location: '',
    timePerPatient: 15,
    workingDays: []
  });

  const [workingDaysForm, setWorkingDaysForm] = useState<WorkingDay[]>([]);
  const [leaveForm, setLeaveForm] = useState({
    leaveDate: '',
    reason: ''
  });

  // Fetch all doctors
  useEffect(() => {
    fetchDoctors();
  }, []);

  const fetchDoctors = async () => {
    try {
      setLoading(true);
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
  }  finally {
      setLoading(false);
    }
  };

  // Add new doctor
  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await axiosClient.post(`${backendUrl}/api/doctors`, doctorForm);
      if (response.data.success) {
        await fetchDoctors();
        setShowAddModal(false);
        resetDoctorForm();
        alert('Doctor added successfully!');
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

  // Update doctor profile
  const handleUpdateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor) return;

    try {
      const response = await axiosClient.put(
        `${backendUrl}/api/doctors/${selectedDoctor.id}`, 
        doctorForm
      );
      if (response.data.success) {
        await fetchDoctors();
        setShowEditModal(false);
        setSelectedDoctor(null);
        resetDoctorForm();
        alert('Doctor updated successfully!');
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

  // Update working days
  const handleUpdateWorkingDays = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor) return;

    try {
      const response = await axiosClient.put(
        `${backendUrl}/api/doctors/${selectedDoctor.id}/working-days`,
        { workingDays: workingDaysForm }
      );
      if (response.data.success) {
        await fetchDoctors();
        setShowWorkingDaysModal(false);
        setSelectedDoctor(null);
        setWorkingDaysForm([]);
        alert('Working days updated successfully!');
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

  // Add doctor leave
  const handleAddLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor) return;

    try {
      const response = await axiosClient.post(
        `${backendUrl}/api/doctors/${selectedDoctor.id}/leaves`,
        leaveForm
      );
      if (response.data.success) {
        await fetchDoctors();
        setShowLeaveModal(false);
        setSelectedDoctor(null);
        setLeaveForm({ leaveDate: '', reason: '' });
        alert('Leave added successfully!');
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

  // Delete doctor leave
  const handleDeleteLeave = async (leaveId: number) => {
    if (!confirm('Are you sure you want to delete this leave?')) return;

    try {
      const response = await axiosClient.delete(
        `${backendUrl}/api/doctors/leaves/${leaveId}`
      );
      if (response.data.success) {
        await fetchDoctors();
        alert('Leave deleted successfully!');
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

  // Modal handlers
  const openAddModal = () => {
    resetDoctorForm();
    setShowAddModal(true);
  };

  const openEditModal = (doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setDoctorForm({
      name: doctor.name,
      specialization: doctor.specialization,
      gender: doctor.gender,
      location: doctor.location,
      timePerPatient: doctor.timePerPatient,
      workingDays: doctor.workingDays
    });
    setShowEditModal(true);
  };

  const openWorkingDaysModal = (doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setWorkingDaysForm(doctor.workingDays.length > 0 ? doctor.workingDays : []);
    setShowWorkingDaysModal(true);
  };

  const openLeaveModal = (doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setLeaveForm({ leaveDate: '', reason: '' });
    setShowLeaveModal(true);
  };

  // Utility functions
  const resetDoctorForm = () => {
    setDoctorForm({
      name: '',
      specialization: '',
      gender: '',
      location: '',
      timePerPatient: 15,
      workingDays: []
    });
  };

  const addWorkingDay = () => {
    setWorkingDaysForm([
      ...workingDaysForm,
      {
        id: 0,
        dayOfWeek: 'Mon',
        startTime: '09:00',
        endTime: '17:00',
        breakStart: '13:00',
        breakEnd: '14:00'
      }
    ]);
  };

  const removeWorkingDay = (index: number) => {
    setWorkingDaysForm(workingDaysForm.filter((_, i) => i !== index));
  };

  const updateWorkingDay = (index: number, field: string, value: string) => {
    const updated = [...workingDaysForm];
    updated[index] = { ...updated[index], [field]: value };
    setWorkingDaysForm(updated);
  };

  // Filter doctors
  const filteredDoctors = doctors.filter(doctor => {
    const matchesSearch = doctor.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         doctor.location.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSpecialization = !filterSpecialization || doctor.specialization === filterSpecialization;
    return matchesSearch && matchesSpecialization;
  });

  if (loading) {
    return <div className="p-6">Loading doctors...</div>;
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl text-white font-bold mb-4">All Doctors</h1>
        
        {/* Error Display */}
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

        {/* Search and Filters */}
        <div className="flex gap-4 mb-4">
          <input
            type="text"
            placeholder="Search doctors..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="flex-1 bg-white px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          
          <select
            value={filterSpecialization}
            onChange={(e) => setFilterSpecialization(e.target.value)}
            className="px-3 bg-white py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Specializations</option>
            {SPECIALIZATIONS.map(spec => (
              <option key={spec} value={spec}>{spec}</option>
            ))}
          </select>

          <button
            onClick={openAddModal}
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
          >
            Add Doctor
          </button>
        </div>
      </div>

      {/* Doctors List */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredDoctors.map(doctor => (
          <div key={doctor.id} className="bg-white p-6 rounded-lg shadow border">
            <div className="mb-4">
              <h3 className="text-lg font-semibold">{doctor.name}</h3>
              <p className="text-gray-600">{doctor.specialization}</p>
              <p className="text-sm text-gray-500">{doctor.location}</p>
            </div>

            <div className="mb-4 text-sm">
              <p><strong>Time per patient:</strong> {doctor.timePerPatient} minutes</p>
              <p><strong>Working days:</strong> {doctor.workingDays.length}</p>
              <p><strong>Active appointments:</strong> {doctor._count.appointments}</p>
              <p><strong>Queue patients:</strong> {doctor._count.queues}</p>
            </div>

            {/* Upcoming leaves */}
            {doctor.leaves.length > 0 && (
              <div className="mb-4">
                <p className="text-sm font-medium text-red-600">Upcoming Leaves:</p>
                {doctor.leaves.slice(0, 2).map(leave => (
                  <div key={leave.id} className="text-xs text-red-500 flex justify-between items-center">
                    <span>{new Date(leave.leaveDate).toLocaleDateString()}</span>
                    <button
                      onClick={() => handleDeleteLeave(leave.id)}
                      className="text-red-700 hover:text-red-900"
                      title="Delete leave"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Action buttons */}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => openEditModal(doctor)}
                className="bg-green-500 text-white px-3 py-1 text-sm rounded hover:bg-green-600"
              >
                Edit
              </button>
              
              <button
                onClick={() => openWorkingDaysModal(doctor)}
                className="bg-purple-500 text-white px-3 py-1 text-sm rounded hover:bg-purple-600"
              >
                Schedule
              </button>
              
              <button
                onClick={() => openLeaveModal(doctor)}
                className="bg-orange-500 text-white px-3 py-1 text-sm rounded hover:bg-orange-600"
              >
                Add Leave
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredDoctors.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          No doctors found matching your criteria.
        </div>
      )}

      {/* Add Doctor Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full m-4 max-h-90vh overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">Add New Doctor</h2>
            
            <form onSubmit={handleAddDoctor} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={doctorForm.name}
                  onChange={(e) => setDoctorForm({...doctorForm, name: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Specialization</label>
                <select
                  required
                  value={doctorForm.specialization}
                  onChange={(e) => setDoctorForm({...doctorForm, specialization: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Specialization</option>
                  {SPECIALIZATIONS.map(spec => (
                    <option key={spec} value={spec}>{spec}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Gender</label>
                <select
                  required
                  value={doctorForm.gender}
                  onChange={(e) => setDoctorForm({...doctorForm, gender: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Location</label>
                <input
                  type="text"
                  required
                  value={doctorForm.location}
                  onChange={(e) => setDoctorForm({...doctorForm, location: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Time per Patient (minutes)</label>
                <input
                  type="number"
                  min="5"
                  max="120"
                  value={doctorForm.timePerPatient}
                  onChange={(e) => setDoctorForm({...doctorForm, timePerPatient: parseInt(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex gap-2 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 text-white py-2 rounded hover:bg-blue-700"
                >
                  Add Doctor
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 bg-gray-500 text-white py-2 rounded hover:bg-gray-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Doctor Modal */}
      {showEditModal && selectedDoctor && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full m-4 max-h-90vh overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">Edit Doctor</h2>
            
            <form onSubmit={handleUpdateDoctor} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={doctorForm.name}
                  onChange={(e) => setDoctorForm({...doctorForm, name: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Specialization</label>
                <select
                  required
                  value={doctorForm.specialization}
                  onChange={(e) => setDoctorForm({...doctorForm, specialization: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {SPECIALIZATIONS.map(spec => (
                    <option key={spec} value={spec}>{spec}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Gender</label>
                <select
                  required
                  value={doctorForm.gender}
                  onChange={(e) => setDoctorForm({...doctorForm, gender: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Location</label>
                <input
                  type="text"
                  required
                  value={doctorForm.location}
                  onChange={(e) => setDoctorForm({...doctorForm, location: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Time per Patient (minutes)</label>
                <input
                  type="number"
                  min="5"
                  max="120"
                  value={doctorForm.timePerPatient}
                  onChange={(e) => setDoctorForm({...doctorForm, timePerPatient: parseInt(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex gap-2 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-green-600 text-white py-2 rounded hover:bg-green-700"
                >
                  Update Doctor
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="flex-1 bg-gray-500 text-white py-2 rounded hover:bg-gray-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Working Days Modal */}
      {showWorkingDaysModal && selectedDoctor && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-2xl w-full m-4 max-h-90vh overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">Manage Working Days - {selectedDoctor.name}</h2>
            
            <form onSubmit={handleUpdateWorkingDays} className="space-y-4">
              {workingDaysForm.map((workingDay, index) => (
                <div key={index} className="border p-4 rounded">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-2">
                    <div>
                      <label className="block text-sm font-medium mb-1">Day</label>
                      <select
                        value={workingDay.dayOfWeek}
                        onChange={(e) => updateWorkingDay(index, 'dayOfWeek', e.target.value)}
                        className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                      >
                        {DAYS_OF_WEEK.map(day => (
                          <option key={day} value={day}>{day}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-1">Start Time</label>
                      <input
                        type="time"
                        value={workingDay.startTime}
                        onChange={(e) => updateWorkingDay(index, 'startTime', e.target.value)}
                        className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-1">End Time</label>
                      <input
                        type="time"
                        value={workingDay.endTime}
                        onChange={(e) => updateWorkingDay(index, 'endTime', e.target.value)}
                        className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                      />
                    </div>

                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => removeWorkingDay(index)}
                        className="bg-red-500 text-white px-3 py-1 text-sm rounded hover:bg-red-600"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-1">Break Start (Optional)</label>
                      <input
                        type="time"
                        value={workingDay.breakStart || ''}
                        onChange={(e) => updateWorkingDay(index, 'breakStart', e.target.value)}
                        className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-1">Break End (Optional)</label>
                      <input
                        type="time"
                        value={workingDay.breakEnd || ''}
                        onChange={(e) => updateWorkingDay(index, 'breakEnd', e.target.value)}
                        className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                      />
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={addWorkingDay}
                className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
              >
                Add Working Day
              </button>

              <div className="flex gap-2 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-purple-600 text-white py-2 rounded hover:bg-purple-700"
                >
                  Update Schedule
                </button>
                <button
                  type="button"
                  onClick={() => setShowWorkingDaysModal(false)}
                  className="flex-1 bg-gray-500 text-white py-2 rounded hover:bg-gray-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Leave Modal */}
      {showLeaveModal && selectedDoctor && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full m-4">
            <h2 className="text-xl font-bold mb-4">Add Leave - {selectedDoctor.name}</h2>
            
            <form onSubmit={handleAddLeave} className="space-y-4">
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
                />
              </div>

              <div className="flex gap-2 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-orange-600 text-white py-2 rounded hover:bg-orange-700"
                >
                  Add Leave
                </button>
                <button
                  type="button"
                  onClick={() => setShowLeaveModal(false)}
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

export default AllDoctorsPage;
