// app/(dashboard)/doctors/schedule/page.tsx
"use client";

import React, { useState, useEffect } from 'react';
import axios, { AxiosError } from 'axios';
import { axiosClient } from '@/app/utils/axiosClient';

const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

// ✅ Enums for type safety
enum AppointmentStatus {
  BOOKED = 'BOOKED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  NO_SHOW = 'NO_SHOW'
}

enum DayOfWeek {
  MONDAY = 'MONDAY',
  TUESDAY = 'TUESDAY',
  WEDNESDAY = 'WEDNESDAY',
  THURSDAY = 'THURSDAY',
  FRIDAY = 'FRIDAY',
  SATURDAY = 'SATURDAY',
  SUNDAY = 'SUNDAY'
}

// ✅ Complete Type Definitions
interface ApiError {
  message: string;
  statusCode?: number;
}

interface Doctor {
  id: number;
  name: string;
  specialization: string;
  timePerPatient: number;
  email?: string;
  phone?: string;
}

interface WorkingDay {
  id: number;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  breakStart?: string;
  breakEnd?: string;
  isActive: boolean;
}

interface Patient {
  id: number;
  name: string;
  phone: string;
  email?: string;
}

interface Appointment {
  id: number;
  dateTime: string;
  status: AppointmentStatus;
  patient: Patient;
  doctor?: Doctor;
  notes?: string;
  duration?: number;
}

interface DoctorLeave {
  id: number;
  leaveDate: string;
  reason?: string;
  type?: 'SICK' | 'PERSONAL' | 'VACATION' | 'OTHER';
}

interface QueueItem {
  id: number;
  patientId: number;
  doctorId: number;
  status: 'WAITING' | 'WITH_DOCTOR' | 'COMPLETED' | 'SKIPPED';
  priorityLevel: 'NORMAL' | 'URGENT';
  createdAt: string;
}

interface DoctorSchedule {
  doctor: Doctor;
  date: string;
  dayOfWeek: string;
  workingDay: WorkingDay | null;
  appointments: Appointment[];
  leaves: DoctorLeave[];
  availableSlots: string[];
  isOnLeave: boolean;
  totalSlots: number;
  bookedSlots: number;
}

interface ScheduleOverview {
  id: number;
  name: string;
  specialization: string;
  workingDays: WorkingDay[];
  appointments: Appointment[];
  leaves: DoctorLeave[];
  queues: QueueItem[];
  isAvailable: boolean;
  nextAvailableSlot?: string;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  pagination?: {
    totalCount: number;
    page: number;
    limit: number;
  };
}

type ViewMode = 'overview' | 'detailed';

const DoctorSchedulePage: React.FC = () => {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [doctorSchedule, setDoctorSchedule] = useState<DoctorSchedule | null>(null);
  const [scheduleOverview, setScheduleOverview] = useState<ScheduleOverview[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [scheduleLoading, setScheduleLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>('overview');
  const [showAvailableNow, setShowAvailableNow] = useState<boolean>(false);
  const [availableDoctors, setAvailableDoctors] = useState<ScheduleOverview[]>([]);

  // Fetch initial data
  useEffect(() => {
    fetchDoctors();
    fetchScheduleOverview();
  }, []);

  // Fetch schedule overview when date changes
  useEffect(() => {
    if (viewMode === 'overview') {
      fetchScheduleOverview();
    }
  }, [selectedDate, viewMode]);

  // Fetch specific doctor schedule when doctor or date changes
  useEffect(() => {
    if (selectedDoctorId && viewMode === 'detailed') {
      fetchDoctorSchedule();
    }
  }, [selectedDoctorId, selectedDate, viewMode]);

  const fetchDoctors = async (): Promise<void> => {
    try {
      const response = await axiosClient.get<ApiResponse<Doctor[]>>(`${backendUrl}/api/doctors`);
      if (response.data.success) {
        setDoctors(response.data.data);
      }
    } catch (error) {
      handleApiError(error, 'Failed to fetch doctors');
    } finally {
      setLoading(false);
    }
  };

  const fetchScheduleOverview = async (): Promise<void> => {
    try {
      setLoading(true);
      const response = await axiosClient.get<ApiResponse<ScheduleOverview[]>>(
        `${backendUrl}/api/schedules/overview?date=${selectedDate}`
      );
      if (response.data.success) {
        setScheduleOverview(response.data.data);
      }
    } catch (error) {
      handleApiError(error, 'Failed to fetch schedule overview');
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctorSchedule = async (): Promise<void> => {
    if (!selectedDoctorId) return;

    try {
      setScheduleLoading(true);
      const response = await axiosClient.get<ApiResponse<DoctorSchedule>>(
        `${backendUrl}/api/doctors/${selectedDoctorId}/schedule?date=${selectedDate}`
      );
      if (response.data.success) {
        setDoctorSchedule(response.data.data);
      }
    } catch (error) {
      handleApiError(error, 'Failed to fetch doctor schedule');
    } finally {
      setScheduleLoading(false);
    }
  };

  const fetchAvailableDoctors = async (): Promise<void> => {
    try {
      setLoading(true);
      const response = await axiosClient.get<ApiResponse<ScheduleOverview[]>>(
        `${backendUrl}/api/schedules/available-now`
      );
      if (response.data.success) {
        setAvailableDoctors(response.data.data);
        setShowAvailableNow(true);
      }
    } catch (error) {
      handleApiError(error, 'Failed to fetch available doctors');
    } finally {
      setLoading(false);
    }
  };

  const handleApiError = (error: unknown, defaultMessage: string): void => {
    let errorMessage = defaultMessage;
    
    if (axios.isAxiosError(error)) {
      const err = error as AxiosError<ApiError>;
      errorMessage = err.response?.data?.message || err.message || defaultMessage;
    } else if (error instanceof Error) {
      errorMessage = error.message;
    }
    
    setError(errorMessage);
    console.error('API Error:', errorMessage);
  };

  const getDayName = (date: string): string => {
    return new Date(date).toLocaleDateString('en-US', { weekday: 'long' });
  };

  const formatTime = (time: string): string => {
    try {
      return new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return time; // Fallback to original string if parsing fails
    }
  };

  const getStatusColor = (status: string | AppointmentStatus): string => {
    const statusStr = typeof status === 'string' ? status.toLowerCase() : (status as AppointmentStatus).toLowerCase();
    
    switch (statusStr) {
      case 'booked': return 'bg-blue-100 text-blue-800';
      case 'in_progress': return 'bg-yellow-100 text-yellow-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      case 'no_show': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const handleSlotSelection = (slot: string): void => {
    console.log('Selected slot:', slot);
    alert(`Selected time slot: ${formatTime(slot)}`);
    // Add your booking logic here
  };

  const handleDoctorSelect = (doctorId: number): void => {
    setSelectedDoctorId(doctorId);
    setViewMode('detailed');
  };

  if (loading && scheduleOverview.length === 0) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="ml-4 text-gray-600">Loading schedules...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl text-white font-bold mb-6">Doctor Schedules</h1>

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

        {/* Controls */}
        <div className="flex flex-wrap gap-4 mb-6">
          <div>
            <label className="block text-gray-200 text-sm font-medium mb-1">Date</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 bg-white py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-gray-200 text-sm font-medium mb-1">View Mode</label>
            <select
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value as ViewMode)}
              className="px-3 bg-white py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="overview">Schedule Overview</option>
              <option value="detailed">Detailed Schedule</option>
            </select>
          </div>

          {viewMode === 'detailed' && (
            <div>
              <label className="block text-gray-200 text-sm font-medium mb-1">Doctor</label>
              <select
                value={selectedDoctorId || ''}
                onChange={(e) => setSelectedDoctorId(Number(e.target.value) || null)}
                className="px-3 bg-white py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Select Doctor</option>
                {doctors.map((doctor: Doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name} - {doctor.specialization}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-end">
            <button
              onClick={fetchAvailableDoctors}
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition-colors"
            >
              Available Now
            </button>
          </div>
        </div>

        {/* Date Info */}
        <div className="bg-blue-50 p-4 rounded mb-6">
          <p className="text-lg font-medium">
            {new Date(selectedDate).toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
          </p>
        </div>
      </div>

      {/* Available Doctors Now Modal */}
      {showAvailableNow && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-4xl w-full m-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold mb-4">Currently Available Doctors</h2>
            
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {availableDoctors.map((doctor: ScheduleOverview) => (
                <div key={doctor.id} className="border p-4 rounded">
                  <h3 className="font-semibold">{doctor.name}</h3>
                  <p className="text-sm text-gray-600">{doctor.specialization}</p>
                  <p className="text-sm">Queue: {doctor.queues?.length || 0} patients</p>
                  {doctor.workingDays.length > 0 && doctor.workingDays[0] && (
                    <p className="text-sm text-green-600">
                      Working: {formatTime(doctor.workingDays[0].startTime)} - {formatTime(doctor.workingDays[0].endTime)}
                    </p>
                  )}
                  {doctor.nextAvailableSlot && (
                    <p className="text-sm text-blue-600">
                      Next available: {formatTime(doctor.nextAvailableSlot)}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {availableDoctors.length === 0 && (
              <p className="text-center text-gray-500 py-4">No doctors are currently available</p>
            )}

            <div className="flex justify-end mt-4">
              <button
                onClick={() => setShowAvailableNow(false)}
                className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Overview */}
      {viewMode === 'overview' && (
        <div className="space-y-6">
          <h2 className="text-xl text-gray-300 font-semibold">Schedule Overview</h2>
          
          <div className="grid gap-6 lg:grid-cols-2">
            {scheduleOverview.map((doctor: ScheduleOverview) => (
              <div key={doctor.id} className="bg-white border rounded-lg p-6 shadow">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-semibold">{doctor.name}</h3>
                    <p className="text-gray-600">{doctor.specialization}</p>
                  </div>
                  <div className="text-right text-sm">
                    <p>Queue: {doctor.queues?.length || 0}</p>
                    <p>Appointments: {doctor.appointments?.length || 0}</p>
                    <div className={`px-2 py-1 rounded text-xs ${doctor.isAvailable ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      {doctor.isAvailable ? 'Available' : 'Unavailable'}
                    </div>
                  </div>
                </div>

                {/* Working Hours */}
                {doctor.workingDays.length > 0 ? (
                  <div className="mb-4">
                    <h4 className="font-medium text-sm mb-2">Today&apos;s Hours:</h4>
                    {doctor.workingDays.map((workingDay: WorkingDay, index: number) => (
                      <div key={index} className="text-sm text-gray-600">
                        <span>{formatTime(workingDay.startTime)} - {formatTime(workingDay.endTime)}</span>
                        {workingDay.breakStart && workingDay.breakEnd && (
                          <span className="ml-2 text-xs">
                            (Break: {formatTime(workingDay.breakStart)} - {formatTime(workingDay.breakEnd)})
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mb-4 text-sm text-gray-500">Not working today</div>
                )}

                {/* Leaves */}
                {doctor.leaves.length > 0 && (
                  <div className="mb-4">
                    <div className="bg-red-50 border border-red-200 p-2 rounded">
                      <p className="text-red-700 text-sm font-medium">On Leave Today</p>
                      {doctor.leaves[0].reason && (
                        <p className="text-red-600 text-xs">{doctor.leaves[0].reason}</p>
                      )}
                    </div>
                  </div>
                )}

                {/* Appointments Today */}
                {doctor.appointments.length > 0 && (
                  <div className="mb-4">
                    <h4 className="font-medium text-sm mb-2">Today&apos;s Appointments:</h4>
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {doctor.appointments.slice(0, 5).map((appointment: Appointment) => (
                        <div key={appointment.id} className="flex justify-between items-center text-sm">
                          <span>{formatTime(appointment.dateTime.split('T')[1])}</span>
                          <span>{appointment.patient.name}</span>
                          <span className={`px-2 py-1 rounded text-xs ${getStatusColor(appointment.status)}`}>
                            {appointment.status.replace('_', ' ')}
                          </span>
                        </div>
                      ))}
                      {doctor.appointments.length > 5 && (
                        <p className="text-xs text-gray-500">+{doctor.appointments.length - 5} more</p>
                      )}
                    </div>
                  </div>
                )}

                {/* Action Button */}
                <button
                  onClick={() => handleDoctorSelect(doctor.id)}
                  className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 text-sm transition-colors"
                >
                  View Detailed Schedule
                </button>
              </div>
            ))}
          </div>

          {scheduleOverview.length === 0 && !loading && (
            <div className="text-center py-8 text-gray-500">
              No doctor schedules found for this date.
            </div>
          )}
        </div>
      )}

      {/* Detailed Schedule */}
      {viewMode === 'detailed' && selectedDoctorId && (
        <div className="space-y-6">
          {scheduleLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
              Loading detailed schedule...
            </div>
          ) : doctorSchedule ? (
            <>
              <div className="bg-white border rounded-lg p-6 shadow">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h2 className="text-xl font-semibold">{doctorSchedule.doctor.name}</h2>
                    <p className="text-gray-600">{doctorSchedule.doctor.specialization}</p>
                    <p className="text-sm text-gray-500">
                      {doctorSchedule.doctor.timePerPatient} minutes per patient
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-medium">{getDayName(selectedDate)}</p>
                    <p className="text-sm text-gray-600">{selectedDate}</p>
                  </div>
                </div>

                {/* Leave Notice */}
                {doctorSchedule.isOnLeave && (
                  <div className="bg-red-50 border border-red-200 p-4 rounded mb-6">
                    <h3 className="font-medium text-red-800 mb-2">Doctor is on leave today</h3>
                    {doctorSchedule.leaves[0]?.reason && (
                      <p className="text-red-700 text-sm">{doctorSchedule.leaves[0].reason}</p>
                    )}
                  </div>
                )}

                {/* Working Hours */}
                {doctorSchedule.workingDay ? (
                  <div className="grid md:grid-cols-2 gap-6 mb-6">
                    <div className="bg-green-50 border border-green-200 p-4 rounded">
                      <h3 className="font-medium text-green-800 mb-2">Working Hours</h3>
                      <p className="text-green-700">
                        {formatTime(doctorSchedule.workingDay.startTime)} - {formatTime(doctorSchedule.workingDay.endTime)}
                      </p>
                      {doctorSchedule.workingDay.breakStart && doctorSchedule.workingDay.breakEnd && (
                        <p className="text-green-600 text-sm mt-1">
                          Break: {formatTime(doctorSchedule.workingDay.breakStart)} - {formatTime(doctorSchedule.workingDay.breakEnd)}
                        </p>
                      )}
                    </div>

                    <div className="bg-blue-50 border border-blue-200 p-4 rounded">
                      <h3 className="font-medium text-blue-800 mb-2">Slot Information</h3>
                      <div className="space-y-1">
                        <p className="text-blue-700">
                          Available: <span className="font-semibold">{doctorSchedule.availableSlots.length}</span>
                        </p>
                        <p className="text-blue-700">
                          Booked: <span className="font-semibold">{doctorSchedule.bookedSlots || 0}</span>
                        </p>
                        <p className="text-blue-700">
                          Total: <span className="font-semibold">{doctorSchedule.totalSlots || 0}</span>
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-gray-50 border border-gray-200 p-4 rounded mb-6">
                    <p className="text-gray-600">Doctor is not scheduled to work today</p>
                  </div>
                )}

                {/* Booked Appointments */}
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-4">
                    Booked Appointments ({doctorSchedule.appointments.length})
                  </h3>
                  
                  {doctorSchedule.appointments.length > 0 ? (
                    <div className="space-y-3">
                      {doctorSchedule.appointments.map((appointment: Appointment) => (
                        <div key={appointment.id} className="flex justify-between items-center p-3 bg-gray-50 rounded border">
                          <div>
                            <p className="font-medium">{appointment.patient.name}</p>
                            <p className="text-sm text-gray-600">{appointment.patient.phone}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-medium">
                              {formatTime(appointment.dateTime.split('T')[1])}
                            </p>
                            <span className={`px-2 py-1 rounded text-xs ${getStatusColor(appointment.status)}`}>
                              {appointment.status.replace('_', ' ')}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500">No appointments scheduled</p>
                  )}
                </div>

                {/* Available Time Slots */}
                {!doctorSchedule.isOnLeave && doctorSchedule.availableSlots.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-4">Available Time Slots</h3>
                    <div className="grid grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
                      {doctorSchedule.availableSlots.map((slot: string) => (
                        <button
                          key={slot}
                          className="p-2 bg-green-100 hover:bg-green-200 border border-green-300 rounded text-sm text-green-800 transition-colors"
                          onClick={() => handleSlotSelection(slot)}
                        >
                          {formatTime(slot)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-gray-500">
              Please select a doctor to view detailed schedule
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DoctorSchedulePage;
