// app/admin/patients/create/page.tsx
"use client";
import axios,{ AxiosError, } from 'axios';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { axiosClient } from '@/app/utils/axiosClient';

const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

// Types

interface ExistingPatient {
  id: string;
  name: string;
}

interface ApiErrorResponse {
  message?: string;
  existingPatient?: ExistingPatient;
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
  { value: 'GENERAL', label: 'General Medicine' },
  { value: 'PEDIATRICS', label: 'Pediatrics' },
  { value: 'ORTHOPEDICS', label: 'Orthopedics' },
  { value: 'DERMATOLOGY', label: 'Dermatology' },
  { value: 'ENT', label: 'ENT (Ear, Nose, Throat)' },
  { value: 'GYNECOLOGY', label: 'Gynecology' },
  { value: 'CARDIOLOGY', label: 'Cardiology' },
  { value: 'NEUROLOGY', label: 'Neurology' },
  { value: 'OPHTHALMOLOGY', label: 'Ophthalmology' },
  { value: 'DENTISTRY', label: 'Dentistry' },
  { value: 'EMERGENCY', label: 'Emergency' }
];

const GENDER_OPTIONS = [
  { value: 'Male', label: 'Male' },
  { value: 'Female', label: 'Female' },
  { value: 'Other', label: 'Other' }
];

const AddPatientPage: React.FC = () => {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  
  // Form state
  const [formData, setFormData] = useState<PatientFormData>({
    name: '',
    age: 0,
    gender: '',
    phone: '',
    diseaseType: ''
  });

  // Form validation state
  const [fieldErrors, setFieldErrors] = useState<Partial<PatientFormData>>({});
  const [touched, setTouched] = useState<Partial<Record<keyof PatientFormData, boolean>>>({});

  // Handle input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    
    setFormData(prev => ({
      ...prev,
      [name]: name === 'age' ? parseInt(value) || 0 : value
    }));

    // Clear field error when user starts typing
    if (fieldErrors[name as keyof PatientFormData]) {
      setFieldErrors(prev => ({
        ...prev,
        [name]: undefined
      }));
    }

    // Clear general error
    if (error) {
      setError('');
    }
  };

  // Handle field blur for validation
  const handleBlur = (field: keyof PatientFormData) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    validateField(field, formData[field]?.toString() || '');
  };

  // Validate individual field
  const validateField = (field: keyof PatientFormData, value: string) => {
    let errorMessage = '';

    switch (field) {
      case 'name':
        if (!value || value.trim().length < 2) {
          errorMessage = 'Name must be at least 2 characters long';
        } else if (value.trim().length > 100) {
          errorMessage = 'Name must not exceed 100 characters';
        } else if (!/^[a-zA-Z\s.'-]+$/.test(value.trim())) {
          errorMessage = 'Name can only contain letters, spaces, dots, apostrophes, and hyphens';
        }
        break;

      case 'age':
        const ageNum = parseInt(value);
        if (isNaN(ageNum) || ageNum < 0) {
          errorMessage = 'Age must be a valid number (0 or greater)';
        } else if (ageNum > 150) {
          errorMessage = 'Age must not exceed 150 years';
        }
        break;

      case 'gender':
        if (!value) {
          errorMessage = 'Please select a gender';
        }
        break;

      case 'phone':
        if (!value || value.trim().length < 10) {
          errorMessage = 'Phone number must be at least 10 digits';
        } else if (!/^[+]?[\d\s\-\(\)]+$/.test(value.trim())) {
          errorMessage = 'Please enter a valid phone number';
        } else if (value.replace(/\D/g, '').length > 15) {
          errorMessage = 'Phone number is too long';
        }
        break;

      case 'diseaseType':
        if (!value) {
          errorMessage = 'Please select a disease type';
        }
        break;

      default:
        break;
    }

    setFieldErrors(prev => ({
      ...prev,
      [field]: errorMessage
    }));

    return !errorMessage;
  };

  // Validate entire form
  const validateForm = (): boolean => {
    const errors: Partial<PatientFormData> = {};
    let isValid = true;

    // Validate each field
    Object.keys(formData).forEach(key => {
      const field = key as keyof PatientFormData;
      if (!validateField(field, formData[field]?.toString() || '')) {
        isValid = false;
      }
    });

    // Mark all fields as touched
    setTouched({
      name: true,
      age: true,
      gender: true,
      phone: true,
      diseaseType: true
    });

    return isValid;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      setError('Please correct the errors below');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const response = await axiosClient.post(`${backendUrl}/api/patients`, {
        ...formData,
        name: formData.name.trim(),
        phone: formData.phone.trim()
      });

      if (response.data.success) {
        setSuccess(`Patient "${formData.name}" has been successfully added!`);
        
        // Reset form after success
        setTimeout(() => {
          resetForm();
          // Optionally redirect to patients list
          // router.push('/admin/patients');
        }, 2000);
      }
    } catch (error) {
  // ✅ Type guard for Axios errors
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const status = error.response?.status;
    const data = error.response?.data;

    if (status === 409 && data?.existingPatient) {
      // Handle duplicate phone number
      const existingPatient = data.existingPatient;
      setError(
        `A patient with phone number "${formData.phone}" already exists: ${existingPatient.name} (ID: ${existingPatient.id})`
      );
      setFieldErrors(prev => ({
        ...prev,
        phone: "This phone number is already registered",
      }));
    } else {
      setError(data?.message || "Failed to add patient. Please try again.");
    }
  } else if (error instanceof Error) {
    // Non-Axios error (e.g. network issue, parsing error)
    setError(error.message || "An unexpected error occurred.");
  } else {
    // Unknown case
    setError("Something went wrong. Please try again.");
  }

  console.error("Add patient error:", error);
} finally {
      setLoading(false);
    }
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      name: '',
      age: 0,
      gender: '',
      phone: '',
      diseaseType: ''
    });
    setFieldErrors({});
    setTouched({});
    setError('');
    setSuccess('');
  };

  // Quick fill for testing (remove in production)
  const quickFillDemo = () => {
    setFormData({
      name: 'John Doe',
      age: 35,
      gender: 'Male',
      phone: '+1234567890',
      diseaseType: 'GENERAL'
    });
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Add New Patient</h1>
            <p className="text-gray-600 mt-2">Enter patient information to register them in the system</p>
          </div>
          <button
            type="button"
            onClick={() => router.push('/admin/patients')}
            className="flex items-center px-4 py-2 text-gray-600 hover:text-gray-800 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Patients
          </button>
        </div>

        {/* Quick Actions */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={resetForm}
            className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800 border border-gray-300 rounded hover:bg-gray-50"
          >
            Clear Form
          </button>
          {process.env.NODE_ENV === 'development' && (
            <button
              type="button"
              onClick={quickFillDemo}
              className="px-3 py-1 text-sm text-blue-600 hover:text-blue-800 border border-blue-300 rounded hover:bg-blue-50"
            >
              Quick Fill (Demo)
            </button>
          )}
        </div>
      </div>

      {/* Success Message */}
      {success && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-center">
            <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <p className="text-green-800 font-medium">{success}</p>
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-start">
            <svg className="w-5 h-5 text-red-600 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-red-800">{error}</p>
          </div>
        </div>
      )}

      {/* Form */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <form onSubmit={handleSubmit} className="p-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            
            {/* Personal Information Section */}
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-gray-900 pb-2 border-b border-gray-200">
                Personal Information
              </h2>

              {/* Full Name */}
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  onBlur={() => handleBlur('name')}
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                    fieldErrors.name && touched.name
                      ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                      : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                  }`}
                  placeholder="Enter patient's full name"
                  maxLength={100}
                />
                {fieldErrors.name && touched.name && (
                  <p className="mt-1 text-sm text-red-600">{fieldErrors.name}</p>
                )}
              </div>

              {/* Age and Gender Row */}
              <div className="grid grid-cols-2 gap-4">
                {/* Age */}
                <div>
                  <label htmlFor="age" className="block text-sm font-medium text-gray-700 mb-2">
                    Age <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    id="age"
                    name="age"
                    value={formData.age || ''}
                    onChange={handleInputChange}
                    onBlur={() => handleBlur('age')}
                    min="0"
                    max="150"
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                      fieldErrors.age && touched.age
                        ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                        : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                    }`}
                    placeholder="0"
                  />
                  {fieldErrors.age && touched.age && (
                    <p className="mt-1 text-sm text-red-600">{fieldErrors.age}</p>
                  )}
                </div>

                {/* Gender */}
                <div>
                  <label htmlFor="gender" className="block text-sm font-medium text-gray-700 mb-2">
                    Gender <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="gender"
                    name="gender"
                    value={formData.gender}
                    onChange={handleInputChange}
                    onBlur={() => handleBlur('gender')}
                    className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                      fieldErrors.gender && touched.gender
                        ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                        : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                    }`}
                  >
                    <option value="">Select Gender</option>
                    {GENDER_OPTIONS.map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.gender && touched.gender && (
                    <p className="mt-1 text-sm text-red-600">{fieldErrors.gender}</p>
                  )}
                </div>
              </div>

              {/* Phone Number */}
              <div>
                <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-2">
                  Phone Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  id="phone"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  onBlur={() => handleBlur('phone')}
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                    fieldErrors.phone && touched.phone
                      ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                      : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                  }`}
                  placeholder="Enter phone number (e.g., +1234567890)"
                  maxLength={20}
                />
                {fieldErrors.phone && touched.phone && (
                  <p className="mt-1 text-sm text-red-600">{fieldErrors.phone}</p>
                )}
                <p className="mt-1 text-xs text-gray-500">
                  Include country code if international (e.g., +1 for US, +91 for India)
                </p>
              </div>
            </div>

            {/* Medical Information Section */}
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-gray-900 pb-2 border-b border-gray-200">
                Medical Information
              </h2>

              {/* Disease Type */}
              <div>
                <label htmlFor="diseaseType" className="block text-sm font-medium text-gray-700 mb-2">
                  Primary Concern / Department <span className="text-red-500">*</span>
                </label>
                <select
                  id="diseaseType"
                  name="diseaseType"
                  value={formData.diseaseType}
                  onChange={handleInputChange}
                  onBlur={() => handleBlur('diseaseType')}
                  className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                    fieldErrors.diseaseType && touched.diseaseType
                      ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                      : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                  }`}
                >
                  <option value="">Select Department/Concern</option>
                  {DISEASE_TYPES.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.diseaseType && touched.diseaseType && (
                  <p className="mt-1 text-sm text-red-600">{fieldErrors.diseaseType}</p>
                )}
                <p className="mt-1 text-xs text-gray-500">
                  Select the department or type of medical concern for proper doctor assignment
                </p>
              </div>

              {/* Information Box */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-start">
                  <svg className="w-5 h-5 text-blue-600 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>
                    <h3 className="text-sm font-medium text-blue-800 mb-1">Patient Registration Info</h3>
                    <ul className="text-xs text-blue-700 space-y-1">
                      <li>• Patient will be assigned a unique ID after registration</li>
                      <li>• Phone number must be unique in the system</li>
                      <li>• Department selection helps in doctor assignment</li>
                      <li>• All fields marked with * are required</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <div className="flex flex-col sm:flex-row gap-4 justify-end">
              <button
                type="button"
                onClick={resetForm}
                disabled={loading}
                className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Clear Form
              </button>
              
              <button
                type="submit"
                disabled={loading}
                className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center min-w-[140px]"
              >
                {loading ? (
                  <>
                    <svg className="w-4 h-4 mr-2 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Adding...
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    Add Patient
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddPatientPage;
