// app/(dashboard)/patients/page.tsx
"use client";
import axios,{ AxiosError } from 'axios';
import React, { useState, useEffect } from 'react';
import { axiosClient } from '@/app/utils/axiosClient';

const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

// Types

interface ApiError{
  message: string
  statusCode?: number
}
interface Patient {
  id: number;
  name: string;
  age: number;
  gender: string;
  phone: string;
  diseaseType: string;
  appointments: Appointment[];
  queues: Queue[];
  createdAt: string;
  updatedAt: string;
  _count?: {
    appointments: number;
    queues: number;
  };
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

interface PatientFormData {
  name: string;
  age: number;
  gender: string;
  phone: string;
  diseaseType: string;
}

// Constants
const DISEASE_TYPES = [
  'GENERAL', 'PEDIATRICS', 'ORTHOPEDICS', 'DERMATOLOGY', 'ENT',
  'GYNECOLOGY', 'CARDIOLOGY', 'NEUROLOGY', 'OPHTHALMOLOGY', 'DENTISTRY', 'EMERGENCY'
];

const GENDER_OPTIONS = ['Male', 'Female', 'Other'];

const AllPatientsPage: React.FC = () => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [filteredPatients, setFilteredPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  
  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  // Form state
  const [patientForm, setPatientForm] = useState<PatientFormData>({
    name: '',
    age: 0,
    gender: '',
    phone: '',
    diseaseType: ''
  });

  // Filter and search states
  const [searchTerm, setSearchTerm] = useState('');
  const [filterGender, setFilterGender] = useState('');
  const [filterDiseaseType, setFilterDiseaseType] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'age' | 'createdAt'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(12);

  // Fetch patients on component mount
  useEffect(() => {
    fetchPatients();
  }, []);

  // Apply filters when data or filters change
  useEffect(() => {
    applyFilters();
  }, [patients, searchTerm, filterGender, filterDiseaseType, sortBy, sortOrder]);

  const fetchPatients = async () => {
    try {
      setLoading(true);
      const response = await axiosClient.get(`${backendUrl}/api/patients`);
      if (response.data.success) {
        setPatients(response.data.data);
      }
    } catch (error) {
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

  const applyFilters = () => {
    let filtered = [...patients];

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(patient =>
        patient.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        patient.phone.includes(searchTerm) ||
        patient.id.toString().includes(searchTerm)
      );
    }

    // Gender filter
    if (filterGender) {
      filtered = filtered.filter(patient => patient.gender === filterGender);
    }

    // Disease type filter
    if (filterDiseaseType) {
      filtered = filtered.filter(patient => patient.diseaseType === filterDiseaseType);
    }

    // Sorting
    filtered.sort((a, b) => {
      let aValue: string | number, bValue: string | number;
      
      switch (sortBy) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'age':
          aValue = a.age;
          bValue = b.age;
          break;
        case 'createdAt':
          aValue = new Date(a.createdAt).getTime();
          bValue = new Date(b.createdAt).getTime();
          break;
        default:
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
      }

      if (sortOrder === 'asc') {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });

    setFilteredPatients(filtered);
    setCurrentPage(1); // Reset to first page when filters change
  };

  const handleAddPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!patientForm.name || !patientForm.phone || !patientForm.gender || !patientForm.diseaseType) {
      setError('Please fill in all required fields');
      return;
    }

    try {
      const response = await axiosClient.post(`${backendUrl}/api/patients`, patientForm);
      if (response.data.success) {
        setSuccess('Patient added successfully!');
        setShowAddModal(false);
        resetForm();
        await fetchPatients();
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

  const handleUpdatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;

    try {
      const response = await axiosClient.put(
        `${backendUrl}/api/patients/${selectedPatient.id}`,
        patientForm
      );
      if (response.data.success) {
        setSuccess('Patient updated successfully!');
        setShowEditModal(false);
        setSelectedPatient(null);
        resetForm();
        await fetchPatients();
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

  const handleDeletePatient = async (patientId: number) => {
    if (!confirm('Are you sure you want to delete this patient? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await axiosClient.delete(`${backendUrl}/api/patients/${patientId}`);
      if (response.data.success) {
        setSuccess('Patient deleted successfully!');
        await fetchPatients();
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

  const openAddModal = () => {
    resetForm();
    setShowAddModal(true);
  };

  const openEditModal = (patient: Patient) => {
    setSelectedPatient(patient);
    setPatientForm({
      name: patient.name,
      age: patient.age,
      gender: patient.gender,
      phone: patient.phone,
      diseaseType: patient.diseaseType
    });
    setShowEditModal(true);
  };

  const openViewModal = (patient: Patient) => {
    setSelectedPatient(patient);
    setShowViewModal(true);
  };

  const resetForm = () => {
    setPatientForm({
      name: '',
      age: 0,
      gender: '',
      phone: '',
      diseaseType: ''
    });
  };

  const clearFilters = () => {
    setSearchTerm('');
    setFilterGender('');
    setFilterDiseaseType('');
    setSortBy('name');
    setSortOrder('asc');
  };

  // Pagination logic
  const totalPages = Math.ceil(filteredPatients.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentPatients = filteredPatients.slice(startIndex, endIndex);

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'booked': return 'bg-blue-100 text-blue-800';
      case 'in_progress': return 'bg-yellow-100 text-yellow-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      case 'waiting': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading && patients.length === 0) {
    return <div className="p-6">Loading patients...</div>;
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl text-white font-bold mb-4">All Patients</h1>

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

        {/* Stats Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-blue-50 p-4 rounded">
            <p className="text-blue-600 text-sm font-medium">Total Patients</p>
            <p className="text-2xl font-bold text-blue-800">{patients.length}</p>
          </div>
          <div className="bg-green-50 p-4 rounded">
            <p className="text-green-600 text-sm font-medium">Active Appointments</p>
            <p className="text-2xl font-bold text-green-800">
              {patients.reduce((sum, patient) => sum + (patient._count?.appointments || 0), 0)}
            </p>
          </div>
          <div className="bg-purple-50 p-4 rounded">
            <p className="text-purple-600 text-sm font-medium">In Queue</p>
            <p className="text-2xl font-bold text-purple-800">
              {patients.reduce((sum, patient) => sum + (patient._count?.queues || 0), 0)}
            </p>
          </div>
          <div className="bg-orange-50 p-4 rounded">
            <p className="text-orange-600 text-sm font-medium">Filtered Results</p>
            <p className="text-2xl font-bold text-orange-800">{filteredPatients.length}</p>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="bg-white p-4 rounded-lg shadow border mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
            <div className="lg:col-span-2">
              <label className="block text-sm font-medium mb-1">Search Patients</label>
              <input
                type="text"
                placeholder="Name, phone, or patient ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Gender</label>
              <select
                value={filterGender}
                onChange={(e) => setFilterGender(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Genders</option>
                {GENDER_OPTIONS.map(gender => (
                  <option key={gender} value={gender}>{gender}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Disease Type</label>
              <select
                value={filterDiseaseType}
                onChange={(e) => setFilterDiseaseType(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Types</option>
                {DISEASE_TYPES.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Sort By</label>
              <select
                value={`${sortBy}-${sortOrder}`}
                onChange={(e) => {
                  const [field, order] = e.target.value.split('-');
                  setSortBy(field as 'name' | 'age' | 'createdAt');
                  setSortOrder(order as 'asc' | 'desc');
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="name-asc">Name (A-Z)</option>
                <option value="name-desc">Name (Z-A)</option>
                <option value="age-asc">Age (Low-High)</option>
                <option value="age-desc">Age (High-Low)</option>
                <option value="createdAt-desc">Newest First</option>
                <option value="createdAt-asc">Oldest First</option>
              </select>
            </div>
          </div>

          <div className="flex justify-between items-center">
            <div className="flex gap-2">
              <button
                onClick={clearFilters}
                className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
              >
                Clear Filters
              </button>
              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="px-3 py-2 border border-gray-300 rounded"
              >
                <option value={6}>6 per page</option>
                <option value={12}>12 per page</option>
                <option value={24}>24 per page</option>
                <option value={48}>48 per page</option>
              </select>
            </div>
            
            <button
              onClick={openAddModal}
              className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
            >
              Add New Patient
            </button>
          </div>
        </div>
      </div>

      {/* Patients Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {currentPatients.map(patient => (
          <div key={patient.id} className="bg-white p-4 rounded-lg shadow border hover:shadow-md transition-shadow">
            <div className="mb-3">
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-semibold text-lg truncate">{patient.name}</h3>
                <span className="text-xs bg-gray-100 px-2 py-1 rounded">ID: {patient.id}</span>
              </div>
              
              <div className="space-y-1 text-sm text-gray-600">
                <p><strong>Age:</strong> {patient.age} years</p>
                <p><strong>Gender:</strong> {patient.gender}</p>
                <p><strong>Phone:</strong> {patient.phone}</p>
                <p><strong>Disease Type:</strong> 
                  <span className="ml-1 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                    {patient.diseaseType}
                  </span>
                </p>
              </div>
            </div>

            {/* Recent Activity */}
            <div className="mb-3 text-xs">
              <div className="flex justify-between items-center mb-1">
                <span className="font-medium">Activity:</span>
                <span className="text-gray-500">
                  Added {new Date(patient.createdAt).toLocaleDateString()}
                </span>
              </div>
              
              <div className="flex gap-4">
                <span className="text-green-600">
                  Appointments: {patient._count?.appointments || 0}
                </span>
                <span className="text-purple-600">
                  Queue: {patient._count?.queues || 0}
                </span>
              </div>
            </div>

            {/* Recent Appointments */}
            {patient.appointments && patient.appointments.length > 0 && (
              <div className="mb-3 text-xs">
                <p className="font-medium mb-1">Recent Appointment:</p>
                <div className="bg-gray-50 p-2 rounded">
                  <p className="truncate">{patient.appointments[0].doctor.name}</p>
                  <div className="flex justify-between items-center">
                    <span>{new Date(patient.appointments[0].dateTime).toLocaleDateString()}</span>
                    <span className={`px-1 py-0.5 rounded text-xs ${getStatusColor(patient.appointments[0].status)}`}>
                      {patient.appointments[0].status}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => openViewModal(patient)}
                className="flex-1 bg-blue-500 text-white px-3 py-1 text-sm rounded hover:bg-blue-600"
              >
                View
              </button>
              <button
                onClick={() => openEditModal(patient)}
                className="flex-1 bg-green-500 text-white px-3 py-1 text-sm rounded hover:bg-green-600"
              >
                Edit
              </button>
              <button
                onClick={() => handleDeletePatient(patient.id)}
                className="bg-red-500 text-white px-3 py-1 text-sm rounded hover:bg-red-600"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* No Results */}
      {currentPatients.length === 0 && !loading && (
        <div className="text-center py-12">
          <div className="text-gray-400 text-6xl mb-4">👥</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No patients found</h3>
          <p className="text-gray-600 mb-4">
            {filteredPatients.length === 0 && patients.length > 0
              ? 'Try adjusting your search or filter criteria'
              : 'Start by adding your first patient to the system'
            }
          </p>
          {filteredPatients.length === 0 && patients.length > 0 && (
            <button
              onClick={clearFilters}
              className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
            >
              Clear Filters
            </button>
          )}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center space-x-2 mt-8">
          <button
            onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            className="px-3 py-2 border border-gray-300 rounded disabled:bg-gray-100 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            Previous
          </button>
          
          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter(page => 
              page === 1 || 
              page === totalPages || 
              (page >= currentPage - 2 && page <= currentPage + 2)
            )
            .map((page, index, array) => (
              <React.Fragment key={page}>
                {index > 0 && array[index - 1] < page - 1 && (
                  <span className="px-3 py-2">...</span>
                )}
                <button
                  onClick={() => setCurrentPage(page)}
                  className={`px-3 py-2 border rounded ${
                    currentPage === page
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {page}
                </button>
              </React.Fragment>
            ))
          }
          
          <button
            onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage === totalPages}
            className="px-3 py-2 border border-gray-300 rounded disabled:bg-gray-100 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            Next
          </button>
        </div>
      )}

      {/* Add Patient Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full m-4 max-h-90vh overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">Add New Patient</h2>

            <form onSubmit={handleAddPatient} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={patientForm.name}
                  onChange={(e) => setPatientForm({...patientForm, name: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter patient's full name"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Age *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    max="150"
                    value={patientForm.age || ''}
                    onChange={(e) => setPatientForm({...patientForm, age: parseInt(e.target.value) || 0})}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Gender *</label>
                  <select
                    required
                    value={patientForm.gender}
                    onChange={(e) => setPatientForm({...patientForm, gender: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select Gender</option>
                    {GENDER_OPTIONS.map(gender => (
                      <option key={gender} value={gender}>{gender}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={patientForm.phone}
                  onChange={(e) => setPatientForm({...patientForm, phone: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter phone number"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Disease Type *</label>
                <select
                  required
                  value={patientForm.diseaseType}
                  onChange={(e) => setPatientForm({...patientForm, diseaseType: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Disease Type</option>
                  {DISEASE_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 text-white py-2 rounded hover:bg-blue-700"
                >
                  Add Patient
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

      {/* Edit Patient Modal */}
      {showEditModal && selectedPatient && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full m-4 max-h-90vh overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">Edit Patient</h2>

            <form onSubmit={handleUpdatePatient} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={patientForm.name}
                  onChange={(e) => setPatientForm({...patientForm, name: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Age *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    max="150"
                    value={patientForm.age}
                    onChange={(e) => setPatientForm({...patientForm, age: parseInt(e.target.value) || 0})}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Gender *</label>
                  <select
                    required
                    value={patientForm.gender}
                    onChange={(e) => setPatientForm({...patientForm, gender: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {GENDER_OPTIONS.map(gender => (
                      <option key={gender} value={gender}>{gender}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={patientForm.phone}
                  onChange={(e) => setPatientForm({...patientForm, phone: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Disease Type *</label>
                <select
                  required
                  value={patientForm.diseaseType}
                  onChange={(e) => setPatientForm({...patientForm, diseaseType: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {DISEASE_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-green-600 text-white py-2 rounded hover:bg-green-700"
                >
                  Update Patient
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

      {/* View Patient Modal */}
      {showViewModal && selectedPatient && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-2xl w-full m-4 max-h-90vh overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">Patient Details</h2>

            <div className="space-y-4">
              {/* Basic Information */}
              <div className="bg-gray-50 p-4 rounded">
                <h3 className="font-semibold mb-3">Basic Information</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">Name</p>
                    <p className="font-medium">{selectedPatient.name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Patient ID</p>
                    <p className="font-medium">{selectedPatient.id}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Age</p>
                    <p className="font-medium">{selectedPatient.age} years</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Gender</p>
                    <p className="font-medium">{selectedPatient.gender}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Phone</p>
                    <p className="font-medium">{selectedPatient.phone}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Disease Type</p>
                    <span className="inline-block bg-blue-100 text-blue-800 px-2 py-1 rounded text-sm">
                      {selectedPatient.diseaseType}
                    </span>
                  </div>
                </div>
              </div>

              {/* Registration Info */}
              <div className="bg-gray-50 p-4 rounded">
                <h3 className="font-semibold mb-3">Registration Information</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">Registered On</p>
                    <p className="font-medium">
                      {new Date(selectedPatient.createdAt).toLocaleDateString('en-US', {
                        weekday: 'short',
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric'
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Last Updated</p>
                    <p className="font-medium">
                      {new Date(selectedPatient.updatedAt).toLocaleDateString('en-US', {
                        weekday: 'short',
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric'
                      })}
                    </p>
                  </div>
                </div>
              </div>

              {/* Appointments History */}
              {selectedPatient.appointments && selectedPatient.appointments.length > 0 && (
                <div className="bg-gray-50 p-4 rounded">
                  <h3 className="font-semibold mb-3">Recent Appointments</h3>
                  <div className="space-y-2">
                    {selectedPatient.appointments.slice(0, 5).map((appointment, index) => (
                      <div key={appointment.id} className="flex justify-between items-center p-2 bg-white rounded">
                        <div>
                          <p className="font-medium">{appointment.doctor.name}</p>
                          <p className="text-sm text-gray-600">{appointment.doctor.specialization}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm">
                            {new Date(appointment.dateTime).toLocaleDateString()}
                          </p>
                          <span className={`text-xs px-2 py-1 rounded ${getStatusColor(appointment.status)}`}>
                            {appointment.status}
                          </span>
                        </div>
                      </div>
                    ))}
                    {selectedPatient.appointments.length > 5 && (
                      <p className="text-sm text-gray-500 text-center">
                        +{selectedPatient.appointments.length - 5} more appointments
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Current Queue Status */}
              {selectedPatient.queues && selectedPatient.queues.length > 0 && (
                <div className="bg-yellow-50 p-4 rounded border border-yellow-200">
                  <h3 className="font-semibold mb-3 text-yellow-800">Current Queue Status</h3>
                  <div className="space-y-2">
                    {selectedPatient.queues.map((queue, index) => (
                      <div key={queue.id} className="flex justify-between items-center">
                        <div>
                          <p className="font-medium">{queue.doctor.name}</p>
                          <span className={`text-xs px-2 py-1 rounded ${getStatusColor(queue.status)}`}>
                            {queue.status}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className={`text-xs px-2 py-1 rounded ${
                            queue.priorityLevel === 'URGENT' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'
                          }`}>
                            {queue.priorityLevel}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end mt-6">
              <button
                onClick={() => setShowViewModal(false)}
                className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AllPatientsPage;
