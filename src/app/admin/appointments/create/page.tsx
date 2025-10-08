// app/admin/appointments/create/page.tsx
"use client";
import axios,{ AxiosError, } from 'axios';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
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

interface WorkingDay {
  startTime: string;
  endTime: string;
  breakStart?: string;
  breakEnd?: string;
}

interface AvailableSlot {
  availableSlots: string[];
  workingHours?: WorkingDay;
  timePerPatient: number;
  bookedSlots: string[];
  isOnLeave?: boolean;
  leaveReason?: string;
  isWorkingDay?: boolean;
}

interface AppointmentFormData {
  patientId: number;
  doctorId: number;
  dateTime: string;
}

// Constants
const DISEASE_TYPES = [
  'GENERAL', 'PEDIATRICS', 'ORTHOPEDICS', 'DERMATOLOGY', 'ENT',
  'GYNECOLOGY', 'CARDIOLOGY', 'NEUROLOGY', 'OPHTHALMOLOGY', 'DENTISTRY', 'EMERGENCY'
];

const BookAppointmentPage: React.FC = () => {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');

  // Form data
  const [formData, setFormData] = useState<AppointmentFormData>({
    patientId: 0,
    doctorId: 0,
    dateTime: ''
  });

  // Data lists
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [filteredDoctors, setFilteredDoctors] = useState<Doctor[]>([]);
  const [availableSlots, setAvailableSlots] = useState<AvailableSlot | null>(null);

  // Search and filter states
  const [patientSearch, setPatientSearch] = useState('');
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [diseaseFilter, setDiseaseFilter] = useState('');
  
  // Loading states
  const [patientsLoading, setPatientsLoading] = useState(false);
  const [doctorsLoading, setDoctorsLoading] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(false);

  // Modal states
  const [showNewPatientModal, setShowNewPatientModal] = useState(false);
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

  // Fetch available slots when doctor and date are selected
  useEffect(() => {
    if (formData.doctorId && selectedDate) {
      fetchAvailableSlots();
    }
  }, [formData.doctorId, selectedDate]);

  const fetchDoctors = async () => {
    try {
      setDoctorsLoading(true);
      const response = await axiosClient.get(`${backendUrl}/api/doctors`);
      if (response.data.success) {
        setDoctors(response.data.data || []);
        setFilteredDoctors(response.data.data || []);
      }
    } catch (error) {
  if (axios.isAxiosError<ApiError>(error)) {
    // ✅ Handles backend (Axios) errors
    const apiMessage = error.response?.data?.message;
    setError(apiMessage || "Failed to fetch doctors");
  } else if (error instanceof Error) {
    // ✅ Handles other runtime errors (e.g. network failure)
    setError(error.message || "Failed to fetch doctors");
  } else {
    // ✅ Fallback for unknown error types
    setError("Failed to fetch doctors");
  }

  console.error("Fetch doctors error:", error);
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
    }catch (error) {
  if (axios.isAxiosError<ApiError>(error)) {
    // ✅ Type-safe Axios error
    console.error("Failed to search patients:", error.response?.data?.message || error.message);
  } else if (error instanceof Error) {
    // ✅ Non-Axios JS error
    console.error("Failed to search patients:", error.message);
  } else {
    // ✅ Unknown error
    console.error("Failed to search patients: Unknown error occurred");
  }

  setPatients([]); // Reset patients list on error
}finally {
      setPatientsLoading(false);
    }
  };

  const fetchAvailableSlots = async () => {
    try {
      setSlotsLoading(true);
      setError('');
      
      const response = await axiosClient.get(
        `${backendUrl}/api/appointments/available-slots?doctorId=${formData.doctorId}&date=${selectedDate}`
      );
      
      console.log('Available slots response:', response.data); // Debug log
      
      if (response.data.success) {
        const slotsData = response.data.data;
        console.log('Available slots data:', slotsData); // Debug log
        
        // Validate and sanitize the slots data structure
        if (slotsData && typeof slotsData === 'object') {
          // Ensure availableSlots is an array of strings
          if (!Array.isArray(slotsData.availableSlots)) {
            slotsData.availableSlots = [];
          } else {
            slotsData.availableSlots = slotsData.availableSlots.filter(
              (slot:string) => slot && typeof slot === 'string'
            );
          }
          
          // Ensure bookedSlots is an array of strings
          if (!Array.isArray(slotsData.bookedSlots)) {
            slotsData.bookedSlots = [];
          } else {
            slotsData.bookedSlots = slotsData.bookedSlots.filter(
              (slot:string) => slot && typeof slot === 'string'
            );
          }
          
          setAvailableSlots(slotsData);
        } else {
          setError('Invalid slots data received from server');
          setAvailableSlots(null);
        }
      } else {
        setError(response.data.message || 'Failed to fetch available slots');
        setAvailableSlots(null);
      }
    }catch (error) {
  if (axios.isAxiosError<ApiError>(error)) {
    // ✅ Safely access backend error message
    const apiMessage = error.response?.data?.message;
    console.error("Fetch available slots error:", apiMessage || error.message);
    setError(apiMessage || "Failed to fetch available slots");
  } else if (error instanceof Error) {
    // ✅ Handles normal JS errors (e.g. network, parsing)
    console.error("Fetch available slots error:", error.message);
    setError(error.message || "Failed to fetch available slots");
  } else {
    // ✅ Fallback for truly unknown errors
    console.error("Fetch available slots error: Unknown error occurred");
    setError("Failed to fetch available slots");
  }

  // Reset state in all cases
  setAvailableSlots(null);
}finally {
      setSlotsLoading(false);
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
    setAvailableSlots(null);
    setSelectedTime('');
  };

  const handleDateChange = (date: string) => {
    setSelectedDate(date);
    setSelectedTime('');
    setAvailableSlots(null);
  };

 // In your BookAppointmentPage component, update the handleTimeSelect function:
const handleTimeSelect = (time: string) => {
  setSelectedTime(time);
  
  // Create a proper local datetime string
  const [hours, minutes] = time.split(':');
  const appointmentDate = new Date(selectedDate);
  appointmentDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);
  
  // Convert to ISO string but remove the timezone part to keep it as local time
  const localDateTime = `${selectedDate}T${time}:00`;
  
  console.log('Selected time:', time);
  console.log('Local datetime:', localDateTime);
  console.log('Date object:', appointmentDate);
  
  setFormData(prev => ({ ...prev, dateTime: localDateTime }));
};


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.patientId || !formData.doctorId || !formData.dateTime) {
      setError('Please fill in all required fields');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const response = await axiosClient.post(`${backendUrl}/api/appointments`, formData);

      if (response.data.success) {
        setSuccess(`Appointment booked successfully for ${selectedPatient?.name} with ${selectedDoctor?.name}`);
        
        // Reset form after success
        setTimeout(() => {
          resetForm();
          // Optionally redirect to appointments list
          // router.push('/admin/appointments');
        }, 3000);
      }
    } catch (error) {
  if (axios.isAxiosError<ApiError>(error)) {
    const status = error.response?.status;
    const message = error.response?.data?.message;

    if (status === 409) {
      setError("This time slot is already booked. Please choose another time.");
    } else if (status === 400) {
      setError(message || "Invalid appointment details");
    } else {
      setError("Failed to book appointment. Please try again.");
    }

    console.error("Book appointment error:", message || error.message);
  } else if (error instanceof Error) {
    // ✅ Handle non-Axios errors (e.g. runtime or network)
    console.error("Book appointment error:", error.message);
    setError(error.message || "Failed to book appointment. Please try again.");
  } else {
    // ✅ Handle unknown errors
    console.error("Book appointment error: Unknown error");
    setError("Failed to book appointment. Please try again.");
  }
} finally {
      setLoading(false);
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
  if (axios.isAxiosError<ApiError>(error)) {
    // ✅ Safe access to Axios error
    const apiMessage = error.response?.data?.message;
    setError(apiMessage || "Failed to create patient");
  } else if (error instanceof Error) {
    // ✅ Handles normal JS errors
    setError(error.message || "Failed to create patient");
  } else {
    // ✅ Fallback for unknown errors
    setError("Failed to create patient");
  }

  console.error("Create patient error:", error);
} finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      patientId: 0,
      doctorId: 0,
      dateTime: ''
    });
    setSelectedPatient(null);
    setSelectedDoctor(null);
    setSelectedDate('');
    setSelectedTime('');
    setPatientSearch('');
    setDiseaseFilter('');
    setAvailableSlots(null);
    setError('');
    setSuccess('');
  };

  // Updated formatTime function with proper error handling
  const formatTime = (time: string | undefined | null) => {
    if (!time || typeof time !== 'string') {
      console.warn('Invalid time provided to formatTime:', time);
      return 'Invalid Time';
    }
    
    // Check if time is in correct format (HH:MM)
    if (!time.includes(':')) {
      return time; // Return as is if not in expected format
    }
    
    try {
      const [hours, minutes] = time.split(':');
      
      // Validate hours and minutes
      const hoursNum = parseInt(hours, 10);
      const minutesNum = parseInt(minutes, 10);
      
      if (isNaN(hoursNum) || isNaN(minutesNum)) {
        console.warn('Invalid time format:', time);
        return time; // Return original if parsing fails
      }
      
      // Validate time ranges
      if (hoursNum < 0 || hoursNum > 23 || minutesNum < 0 || minutesNum > 59) {
        console.warn('Time out of range:', time);
        return time;
      }
      
      const date = new Date();
      date.setHours(hoursNum, minutesNum, 0, 0);
      return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch (error) {
      console.error('Error formatting time:', error);
      return time; // Return original time if formatting fails
    }
  };

  const getMinDate = () => {
    return new Date().toISOString().split('T')[0];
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
            <h1 className="text-3xl font-bold text-gray-900">Book New Appointment</h1>
            <p className="text-gray-600 mt-2">Schedule a patient appointment with available doctors</p>
          </div>
          <button
            type="button"
            onClick={() => router.push('/admin/appointments')}
            className="flex items-center px-4 py-2 text-gray-600 hover:text-gray-800 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Appointments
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
              <button 
                onClick={() => setSuccess('')}
                className="text-green-600 hover:text-green-800 text-sm mt-1 underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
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

          {/* Step 2: Select Date */}
          <div className="bg-white p-6 rounded-lg shadow border">
            <h2 className="text-xl font-semibold mb-4 flex items-center">
              <span className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm mr-3">2</span>
              Select Date
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Appointment Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  min={getMinDate()}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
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
        {selectedDate && (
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

        {/* Step 4: Select Time */}
        {selectedDoctor && selectedDate && (
          <div className="bg-white p-6 rounded-lg shadow border">
            <h2 className="text-xl font-semibold mb-4 flex items-center">
              <span className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm mr-3">4</span>
              Select Time Slot
            </h2>

            {slotsLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-2 text-gray-600">Loading available slots...</p>
              </div>
            ) : availableSlots ? (
              <>
                {availableSlots.isOnLeave ? (
                  <div className="bg-red-50 border border-red-200 p-4 rounded-lg">
                    <div className="flex items-center">
                      <svg className="w-5 h-5 text-red-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-red-800 font-medium">
                        Dr. {selectedDoctor.name} is on leave on {selectedDate}
                      </p>
                    </div>
                    {availableSlots.leaveReason && (
                      <p className="text-red-700 text-sm mt-1 ml-7">Reason: {availableSlots.leaveReason}</p>
                    )}
                  </div>
                ) : availableSlots.isWorkingDay === false ? (
                  <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg">
                    <div className="flex items-center">
                      <svg className="w-5 h-5 text-yellow-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-yellow-800 font-medium">
                        Dr. {selectedDoctor.name} does not work on this day
                      </p>
                    </div>
                  </div>
                ) : availableSlots.availableSlots && availableSlots.availableSlots.length > 0 ? (
                  <>
                    {/* Working Hours Info */}
                    {availableSlots.workingHours && (
                      <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg mb-4">
                        <h4 className="font-medium text-blue-800 mb-2">Working Hours</h4>
                        <p className="text-blue-700 text-sm">
                          {availableSlots.workingHours.startTime ? formatTime(availableSlots.workingHours.startTime) : 'N/A'} - {availableSlots.workingHours.endTime ? formatTime(availableSlots.workingHours.endTime) : 'N/A'}
                          {availableSlots.workingHours.breakStart && availableSlots.workingHours.breakEnd && (
                            <span className="ml-4">
                              (Break: {formatTime(availableSlots.workingHours.breakStart)} - {formatTime(availableSlots.workingHours.breakEnd)})
                            </span>
                          )}
                        </p>
                      </div>
                    )}

                    {/* Available Time Slots */}
                    <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                      {availableSlots.availableSlots
                        .filter(slot => slot && typeof slot === 'string' && slot.includes(':'))
                        .map(slot => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => handleTimeSelect(slot)}
                            className={`p-3 border-2 rounded-lg text-sm transition-colors ${
                              selectedTime === slot
                                ? 'border-green-500 bg-green-50 text-green-800 font-medium'
                                : 'border-gray-300 hover:border-green-300 hover:bg-green-50'
                            }`}
                          >
                            {formatTime(slot)}
                          </button>
                        ))
                      }
                    </div>

                    {/* Booked Slots Info */}
                    {availableSlots.bookedSlots && availableSlots.bookedSlots.length > 0 && (
                      <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                        <p className="text-sm text-gray-600">
                          <strong>Already booked:</strong> {
                            availableSlots.bookedSlots
                              .filter(slot => slot && typeof slot === 'string' && slot.includes(':'))
                              .map(slot => formatTime(slot))
                              .join(', ')
                          }
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="bg-gray-50 border border-gray-200 p-4 rounded-lg">
                    <div className="flex items-center">
                      <svg className="w-5 h-5 text-gray-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-gray-700">No available slots for this date</p>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="bg-gray-50 border border-gray-200 p-4 rounded-lg">
                <p className="text-gray-700">Please select a doctor and date to view available slots</p>
              </div>
            )}
          </div>
        )}

        {/* Step 5: Confirmation & Submit */}
        {selectedPatient && selectedDoctor && selectedDate && selectedTime && (
          <div className="bg-white p-6 rounded-lg shadow border">
            <h2 className="text-xl font-semibold mb-4 flex items-center">
              <span className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm mr-3">5</span>
              Confirm Appointment
            </h2>

            <div className="bg-green-50 border border-green-200 p-6 rounded-lg mb-6">
              <h3 className="font-semibold text-green-800 mb-4">Appointment Summary</h3>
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
                  <h4 className="font-medium text-green-800 mb-2">Date & Time</h4>
                  <p>{new Date(selectedDate).toLocaleDateString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}</p>
                  <p className="font-semibold text-green-800 text-lg">
                    {selectedTime ? formatTime(selectedTime) : 'No time selected'}
                  </p>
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
                    Booking...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Confirm & Book Appointment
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
    </div>
  );
};

export default BookAppointmentPage;
