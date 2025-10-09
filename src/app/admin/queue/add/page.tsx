// app/admin/queue/add/page.tsx
"use client";
import axios,{ AxiosError, } from 'axios';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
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
  patient: Patient;
  doctor: Doctor;
}

interface QueueFormData {
  patientId: number;
  doctorId: number;
  priorityLevel: string;
  appointmentId?: number;
}

// Constants
const DISEASE_TYPES = [
  'GENERAL', 'PEDIATRICS', 'ORTHOPEDICS', 'DERMATOLOGY', 'ENT',
  'GYNECOLOGY', 'CARDIOLOGY', 'NEUROLOGY', 'OPHTHALMOLOGY', 'DENTISTRY', 'EMERGENCY'
];

const PRIORITY_LEVELS = [
  { value: 'NORMAL', label: 'Normal' },
  { value: 'URGENT', label: 'Urgent' }
];

const AddToQueuePage: React.FC = () => {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');

  // Form data
  const [formData, setFormData] = useState<QueueFormData>({
    patientId: 0,
    doctorId: 0,
    priorityLevel: 'NORMAL',
    appointmentId: undefined
  });

  // Data lists
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [filteredDoctors, setFilteredDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  // Search and filter states
  const [patientSearch, setPatientSearch] = useState('');
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [diseaseFilter, setDiseaseFilter] = useState('');
  const [showExistingAppointments, setShowExistingAppointments] = useState(false);
  
  // Loading states
  const [patientsLoading, setPatientsLoading] = useState(false);
  const [doctorsLoading, setDoctorsLoading] = useState(false);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);

  // Modal states
  const [showNewPatientModal, setShowNewPatientModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [newPatientData, setNewPatientData] = useState({
    name: '',
    age: 0,
    gender: '',
    phone: '',
    diseaseType: ''
  });

  // Fetch initial data
  useEffect(() => {
    fetchDoctors();
  }, []);

  // Filter doctors by disease type
  useEffect(() => {
    if (diseaseFilter) {
      setFilteredDoctors(doctors.filter(doctor => doctor.specialization === diseaseFilter));
    } else {
      setFilteredDoctors(doctors);
    }
  }, [doctors, diseaseFilter]);

  // Search patients when search term changes
  useEffect(() => {
    if (patientSearch.length >= 2) {
      searchPatients();
    } else {
      setPatients([]);
      setShowPatientDropdown(false);
    }
  }, [patientSearch]);

  // Fetch appointments when patient is selected
  useEffect(() => {
    if (selectedPatient && selectedDoctor) {
      fetchPatientAppointments();
    }
  }, [selectedPatient, selectedDoctor]);

  const fetchDoctors = async () => {
    try {
      setDoctorsLoading(true);
      const response = await axiosClient.get(`${backendUrl}/api/doctors`);
      if (response.data.success) {
        setDoctors(response.data.data || []);
        setFilteredDoctors(response.data.data || []);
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
      setDoctorsLoading(false);
    }
  };

  const searchPatients = async () => {
    try {
      setPatientsLoading(true);
      const response = await axiosClient.get(
        `${backendUrl}/api/patients/search?query=${encodeURIComponent(patientSearch)}&limit=10`
      );
      if (response.data.success) {
        setPatients(response.data.data || []);
        setShowPatientDropdown(true);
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
      setPatientsLoading(false);
    }
  };

  const fetchPatientAppointments = async () => {
    if (!selectedPatient || !selectedDoctor) return;

    try {
      setAppointmentsLoading(true);
      const today = new Date().toISOString().split('T')[0];
      const response = await axiosClient.get(
        `${backendUrl}/api/appointments?patientId=${selectedPatient.id}&doctorId=${selectedDoctor.id}&date=${today}&status=BOOKED`
      );
      if (response.data.success) {
        setAppointments(response.data.data || []);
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
      setAppointmentsLoading(false);
    }
  };

  const handlePatientSelect = (patient: Patient) => {
    setSelectedPatient(patient);
    setFormData(prev => ({ ...prev, patientId: patient.id }));
    setPatientSearch(patient.name);
    setShowPatientDropdown(false);
    
    // Auto-select disease type filter
    setDiseaseFilter(patient.diseaseType);
  };

  const handleDoctorSelect = (doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setFormData(prev => ({ ...prev, doctorId: doctor.id }));
    setAppointments([]);
    setFormData(prev => ({ ...prev, appointmentId: undefined }));
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.patientId || !formData.doctorId) {
      setError('Please select both patient and doctor');
      return;
    }

    setShowConfirmModal(true);
  };

  const handleConfirmAddToQueue = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await axiosClient.post(`${backendUrl}/api/queue`, formData);

      if (response.data.success) {
        setSuccess(`${selectedPatient?.name} has been successfully added to ${selectedDoctor?.name}'s queue`);
        
        // Reset form after success
        setTimeout(() => {
          resetForm();
          router.push('/admin/queue');
        }, 3000);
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
      setShowConfirmModal(false);
    }
  };

  const handleCreateNewPatient = async () => {
    try {
      // Validate new patient data
      if (!newPatientData.name || !newPatientData.phone || !newPatientData.gender || !newPatientData.diseaseType) {
        setError('Please fill in all required patient fields');
        return;
      }

      setLoading(true);
      const response = await axiosClient.post(`${backendUrl}/api/patients`, newPatientData);
      
      if (response.data.success) {
        const newPatient = response.data.data;
        handlePatientSelect(newPatient);
        setShowNewPatientModal(false);
        setNewPatientData({
          name: '',
          age: 0,
          gender: '',
          phone: '',
          diseaseType: ''
        });
        setSuccess(`New patient ${newPatient.name} created successfully!`);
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
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      patientId: 0,
      doctorId: 0,
      priorityLevel: 'NORMAL',
      appointmentId: undefined
    });
    setSelectedPatient(null);
    setSelectedDoctor(null);
    setPatientSearch('');
    setDiseaseFilter('');
    setAppointments([]);
    setError('');
    setSuccess('');
  };

  const formatDateTime = (dateTime: string) => {
    return new Date(dateTime).toLocaleString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (showPatientDropdown) {
        const target = event.target as HTMLElement;
        if (!target.closest('.patient-search-container')) {
          setShowPatientDropdown(false);
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showPatientDropdown]);

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold text-white">Add Patient to Queue</h1>
            <p className="text-gray-200 mt-2">Add a patient to a doctor&apos;s queue for consultation</p>
          </div>
          <button
            type="button"
            onClick={() => router.push('/admin/queue')}
            className="flex bg-white items-center px-4 py-2 text-gray-600 hover:text-gray-800 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Queue
          </button>
        </div>
      </div>

      {/* Success/Error Messages */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-start">
            <svg className="w-5 h-5 text-red-600 mr-2 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <p className="text-red-800">{error}</p>
              <button 
                onClick={() => setError('')}
                className="text-red-600 hover:text-red-800 text-sm mt-1 underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {success && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-center">
            <svg className="w-5 h-5 text-green-600 mr-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <div>
              <p className="text-green-800 font-medium">{success}</p>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleFormSubmit} className="space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Step 1: Select Patient */}
          <div className="bg-white p-6 rounded-lg shadow border">
            <h2 className="text-xl font-semibold mb-4 flex items-center">
              <span className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm mr-3">1</span>
              Select Patient
            </h2>

            <div className="space-y-4">
              <div className="relative patient-search-container">
                <label className="block text-sm font-medium mb-2">
                  Search Patient <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={patientSearch}
                  onChange={(e) => {
                    setPatientSearch(e.target.value);
                    if (!e.target.value) {
                      setSelectedPatient(null);
                      setFormData(prev => ({ ...prev, patientId: 0 }));
                      setDiseaseFilter('');
                    }
                  }}
                  onFocus={() => patientSearch.length >= 2 && patients.length > 0 && setShowPatientDropdown(true)}
                  placeholder="Search by name, phone, or ID..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                
                {/* Patient Search Results Dropdown */}
                {showPatientDropdown && patients.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {patients.map(patient => (
                      <button
                        key={patient.id}
                        type="button"
                        onClick={() => handlePatientSelect(patient)}
                        className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 transition-colors"
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium text-gray-900">{patient.name}</p>
                            <p className="text-sm text-gray-600">{patient.age}y, {patient.gender}</p>
                            <p className="text-sm text-gray-600">{patient.phone}</p>
                          </div>
                          <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded flex-shrink-0">
                            {patient.diseaseType}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {patientsLoading && (
                  <div className="absolute right-3 top-12 transform -translate-y-1/2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                  </div>
                )}

                {/* No results message */}
                {patientSearch.length >= 2 && !patientsLoading && patients.length === 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg p-4">
                    <p className="text-gray-600 text-sm">No patients found. Would you like to create a new patient?</p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewPatientModal(true);
                        setNewPatientData(prev => ({ ...prev, name: patientSearch }));
                      }}
                      className="mt-2 text-blue-600 hover:text-blue-800 text-sm font-medium"
                    >
                      Create New Patient
                    </button>
                  </div>
                )}
              </div>

              {/* Selected Patient Display */}
              {selectedPatient && (
                <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
                  <h4 className="font-medium text-blue-800 mb-2">Selected Patient</h4>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <p><strong>Name:</strong> {selectedPatient.name}</p>
                    <p><strong>Age:</strong> {selectedPatient.age} years</p>
                    <p><strong>Gender:</strong> {selectedPatient.gender}</p>
                    <p><strong>Phone:</strong> {selectedPatient.phone}</p>
                    <p className="col-span-2"><strong>Concern:</strong> {selectedPatient.diseaseType}</p>
                  </div>
                </div>
              )}

              {/* Create New Patient Button */}
              <button
                type="button"
                onClick={() => setShowNewPatientModal(true)}
                className="w-full border-2 border-dashed border-gray-300 rounded-lg p-4 text-gray-600 hover:border-blue-300 hover:text-blue-600 transition-colors"
              >
                <svg className="w-6 h-6 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Create New Patient
              </button>
            </div>
          </div>

          {/* Step 2: Select Priority Level */}
          <div className="bg-white p-6 rounded-lg shadow border">
            <h2 className="text-xl font-semibold mb-4 flex items-center">
              <span className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm mr-3">2</span>
              Set Priority Level
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Priority Level <span className="text-red-500">*</span>
                </label>
                {PRIORITY_LEVELS.map(priority => (
                  <label key={priority.value} className="flex items-center space-x-3 p-3 border rounded-lg mb-2 cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="priorityLevel"
                      value={priority.value}
                      checked={formData.priorityLevel === priority.value}
                      onChange={(e) => setFormData(prev => ({ ...prev, priorityLevel: e.target.value }))}
                      className="h-4 w-4 text-blue-600"
                    />
                    <div>
                      <p className="font-medium text-gray-900">{priority.label}</p>
                      <p className="text-sm text-gray-600">
                        {priority.value === 'URGENT' 
                          ? 'For emergency cases or patients requiring immediate attention'
                          : 'For regular consultation and routine check-ups'
                        }
                      </p>
                    </div>
                  </label>
                ))}
              </div>

              {/* Disease Type Filter */}
              <div>
                <label className="block text-sm font-medium mb-2">Filter Doctors by Specialization</label>
                <select
                  value={diseaseFilter}
                  onChange={(e) => setDiseaseFilter(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Specializations</option>
                  {DISEASE_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              {selectedPatient && (
                <div className="bg-green-50 border border-green-200 p-3 rounded-lg">
                  <p className="text-green-800 text-sm">
                    <strong>Suggested:</strong> {selectedPatient.diseaseType} specialists are recommended for {selectedPatient.name}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Step 3: Select Doctor */}
        {selectedPatient && (
          <div className="bg-white p-6 rounded-lg shadow border">
            <h2 className="text-xl font-semibold mb-4 flex items-center">
              <span className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm mr-3">3</span>
              Select Doctor
            </h2>

            {doctorsLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-2 text-gray-600">Loading doctors...</p>
              </div>
            ) : filteredDoctors.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredDoctors.map(doctor => (
                  <button
                    key={doctor.id}
                    type="button"
                    onClick={() => handleDoctorSelect(doctor)}
                    className={`text-left p-4 border-2 rounded-lg transition-colors ${
                      selectedDoctor?.id === doctor.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-300 hover:border-blue-300 hover:bg-gray-50'
                    }`}
                  >
                    <h4 className="font-semibold text-gray-900">{doctor.name}</h4>
                    <p className="text-sm text-gray-600">{doctor.specialization}</p>
                    <p className="text-sm text-gray-600">{doctor.location}</p>
                    <p className="text-xs text-blue-600 mt-2">
                      {doctor.timePerPatient} min per patient
                    </p>
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <svg className="w-12 h-12 mx-auto mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                <p>No doctors found for the selected criteria</p>
                {diseaseFilter && (
                  <button
                    type="button"
                    onClick={() => setDiseaseFilter('')}
                    className="mt-2 text-blue-600 hover:text-blue-800 text-sm"
                  >
                    Show all doctors
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Step 4: Existing Appointments */}
        {selectedPatient && selectedDoctor && (
          <div className="bg-white p-6 rounded-lg shadow border">
            <h2 className="text-xl font-semibold mb-4 flex items-center">
              <span className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm mr-3">4</span>
              Link to Existing Appointment (Optional)
            </h2>

            {appointmentsLoading ? (
              <div className="text-center py-4">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-2 text-gray-600 text-sm">Loading appointments...</p>
              </div>
            ) : appointments.length > 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-gray-600 mb-3">
                  {selectedPatient.name} has the following appointments with {selectedDoctor.name} today:
                </p>
                
                <div className="space-y-2">
                  <label className="flex items-center space-x-3 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="appointmentId"
                      value=""
                      checked={!formData.appointmentId}
                      onChange={() => setFormData(prev => ({ ...prev, appointmentId: undefined }))}
                      className="h-4 w-4 text-blue-600"
                    />
                    <span className="text-sm text-gray-700">Add to queue without linking to appointment</span>
                  </label>
                  
                  {appointments.map(appointment => (
                    <label key={appointment.id} className="flex items-center space-x-3 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                      <input
                        type="radio"
                        name="appointmentId"
                        value={appointment.id}
                        checked={formData.appointmentId === appointment.id}
                        onChange={() => setFormData(prev => ({ ...prev, appointmentId: appointment.id }))}
                        className="h-4 w-4 text-blue-600"
                      />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-900">
                          Appointment #{appointment.id}
                        </p>
                        <p className="text-sm text-gray-600">
                          {formatDateTime(appointment.dateTime)} - {appointment.status}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-gray-50 border border-gray-200 p-4 rounded-lg">
                <p className="text-gray-700 text-sm">
                  No existing appointments found for {selectedPatient.name} with {selectedDoctor.name} today.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Step 5: Confirmation & Submit */}
        {selectedPatient && selectedDoctor && (
          <div className="bg-white p-6 rounded-lg shadow border">
            <h2 className="text-xl font-semibold mb-4 flex items-center">
              <span className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm mr-3">5</span>
              Review & Add to Queue
            </h2>

            <div className="bg-green-50 border border-green-200 p-6 rounded-lg mb-6">
              <h3 className="font-semibold text-green-800 mb-4">Queue Entry Summary</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <h4 className="font-medium text-green-800 mb-2">Patient</h4>
                  <p className="font-medium">{selectedPatient.name}</p>
                  <p>{selectedPatient.age}y, {selectedPatient.gender}</p>
                  <p>{selectedPatient.phone}</p>
                  <p className="text-xs text-green-700 mt-1">{selectedPatient.diseaseType}</p>
                </div>
                <div>
                  <h4 className="font-medium text-green-800 mb-2">Doctor</h4>
                  <p className="font-medium">{selectedDoctor.name}</p>
                  <p>{selectedDoctor.specialization}</p>
                  <p>{selectedDoctor.location}</p>
                  <p className="text-xs text-green-700 mt-1">{selectedDoctor.timePerPatient} min consultation</p>
                </div>
                <div>
                  <h4 className="font-medium text-green-800 mb-2">Queue Details</h4>
                  <p className="font-semibold text-green-800">
                    Priority: {formData.priorityLevel}
                  </p>
                  <p className="text-sm text-green-700">
                    Status: WAITING
                  </p>
                  {formData.appointmentId && (
                    <p className="text-xs text-purple-600 mt-1">
                      Linked to Appointment #{formData.appointmentId}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-blue-600 text-white py-3 px-6 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Adding to Queue...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    Add to Queue
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={resetForm}
                disabled={loading}
                className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Reset Form
              </button>
            </div>
          </div>
        )}
      </form>

      {/* New Patient Modal */}
      {showNewPatientModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full m-4 max-h-90vh overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">Create New Patient</h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newPatientData.name}
                  onChange={(e) => setNewPatientData({...newPatientData, name: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter patient's full name"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Age <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="150"
                    value={newPatientData.age || ''}
                    onChange={(e) => setNewPatientData({...newPatientData, age: parseInt(e.target.value) || 0})}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Gender <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={newPatientData.gender}
                    onChange={(e) => setNewPatientData({...newPatientData, gender: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select Gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Phone Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={newPatientData.phone}
                  onChange={(e) => setNewPatientData({...newPatientData, phone: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter phone number"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Primary Concern <span className="text-red-500">*</span>
                </label>
                <select
                  value={newPatientData.diseaseType}
                  onChange={(e) => setNewPatientData({...newPatientData, diseaseType: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Concern</option>
                  {DISEASE_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex gap-2 mt-6">
              <button
                type="button"
                onClick={handleCreateNewPatient}
                disabled={loading}
                className="flex-1 bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? 'Creating...' : 'Create Patient'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNewPatientModal(false);
                  setNewPatientData({
                    name: '',
                    age: 0,
                    gender: '',
                    phone: '',
                    diseaseType: ''
                  });
                }}
                className="flex-1 bg-gray-500 text-white py-2 rounded hover:bg-gray-600 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full m-4">
            <h2 className="text-xl font-bold mb-4">Confirm Add to Queue</h2>

            <div className="mb-4">
              <p className="text-gray-700">
                Are you sure you want to add <strong>{selectedPatient?.name}</strong> to <strong>{selectedDoctor?.name}</strong>&apos;s queue?
              </p>
              <div className="mt-3 p-3 bg-gray-50 rounded">
                <p className="text-sm text-gray-600">
                  <strong>Priority:</strong> {formData.priorityLevel}
                </p>
                {formData.appointmentId && (
                  <p className="text-sm text-gray-600">
                    <strong>Linked Appointment:</strong> #{formData.appointmentId}
                  </p>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleConfirmAddToQueue}
                disabled={loading}
                className="flex-1 bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Adding...' : 'Yes, Add to Queue'}
              </button>
              <button
                onClick={() => setShowConfirmModal(false)}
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

export default AddToQueuePage;
