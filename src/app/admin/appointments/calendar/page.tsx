// app/admin/appointments/calendar/page.tsx
"use client";
import axios, { AxiosError } from "axios";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { axiosClient } from '@/app/utils/axiosClient';

interface ApiError{
  message:string;
}

const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

// Types
interface Patient {
  name: string;
  phone: string;
  diseaseType: string;
}

interface Doctor {
  name: string;
  id:number;
  specialization: string;
}

interface Appointment {
  id: number;
  dateTime: string;
  status: string;
  patient: Patient;
  doctor: Doctor;
}

interface CalendarData {
  [key: string]: Appointment[];
}

interface CalendarResponse {
  calendar: CalendarData;
  appointments: Appointment[];
  month: number;
  year: number;
}

// Constants
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STATUS_COLORS = {
  BOOKED: 'bg-blue-100 text-blue-800 border-blue-300',
  IN_PROGRESS: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  COMPLETED: 'bg-green-100 text-green-800 border-green-300',
  CANCELLED: 'bg-red-100 text-red-800 border-red-300',
  NO_SHOW: 'bg-gray-100 text-gray-800 border-gray-300'
};

const CalendarViewPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [calendarData, setCalendarData] = useState<CalendarResponse | null>(null);
  
  // Calendar navigation
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedAppointments, setSelectedAppointments] = useState<Appointment[]>([]);

  // Filters
  const [doctorFilter, setDoctorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [doctors, setDoctors] = useState<Doctor[]>([]);

  // Modal states
  const [showAppointmentModal, setShowAppointmentModal] = useState(false);
  const [showDayViewModal, setShowDayViewModal] = useState(false);

  // Fetch calendar data when month/year changes
  useEffect(() => {
    fetchCalendarData();
    fetchDoctors();
  }, [currentDate, doctorFilter]);

  const fetchCalendarData = async () => {
    try {
      setLoading(true);
      const month = currentDate.getMonth() + 1;
      const year = currentDate.getFullYear();
      
      const params = new URLSearchParams({
        month: month.toString(),
        year: year.toString()
      });

      if (doctorFilter) {
        params.append('doctorId', doctorFilter);
      }

      const response = await axiosClient.get(
        `${backendUrl}/api/appointments-utility/calendar?${params.toString()}`
      );

      if (response.data.success) {
        setCalendarData(response.data.data);
      }
    } catch (error) {
  if (axios.isAxiosError<ApiError>(error)) {
    // This is an Axios error and we know the shape of the response
    setError(error.response?.data?.message || "Failed to fetch calendar data");
  } else if (error instanceof Error) {
    // Generic JS error
    setError(error.message);
  } else {
    // Unknown error type
    setError("An unexpected error occurred");
  }

  console.error("Fetch calendar error:", error);
} finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      const response = await axiosClient.get(`${backendUrl}/api/doctors`);
      if (response.data.success) {
        // Extract unique doctors from the data
        const uniqueDoctors = response.data.data.map((doctor: Doctor) => ({
          id: doctor.id,
          name: doctor.name,
          specialization: doctor.specialization
        }));
        setDoctors(uniqueDoctors);
      }
    } catch (error) {
      console.error('Failed to fetch doctors:', error);
    }
  };

  // Generate calendar days for the current month
  const generateCalendarDays = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const firstDayOfWeek = firstDay.getDay();
    const daysInMonth = lastDay.getDate();
    
    const days = [];
    
    // Add empty cells for days before the first day of the month
    for (let i = 0; i < firstDayOfWeek; i++) {
      days.push(null);
    }
    
    // Add all days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }
    
    return days;
  };

  // Get appointments for a specific date
  const getAppointmentsForDate = (date: Date) => {
    if (!calendarData) return [];
    
    const dateKey = date.toISOString().split('T')[0];
    const dayAppointments = calendarData.calendar[dateKey] || [];
    
    // Apply status filter
    if (statusFilter) {
      return dayAppointments.filter(apt => apt.status === statusFilter);
    }
    
    return dayAppointments;
  };

  // Handle date click
  const handleDateClick = (date: Date) => {
    const appointments = getAppointmentsForDate(date);
    setSelectedDate(date.toISOString().split('T')[0]);
    setSelectedAppointments(appointments);
    setShowDayViewModal(true);
  };

  // Navigation functions
  const goToPreviousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  // Utility functions
  const formatTime = (dateTime: string) => {
    return new Date(dateTime).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const isToday = (date: Date) => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const isSelected = (date: Date) => {
    return selectedDate === date.toISOString().split('T')[0];
  };

  const getStatusBadge = (status: string) => {
    const colorClass = STATUS_COLORS[status as keyof typeof STATUS_COLORS] || STATUS_COLORS.BOOKED;
    return (
      <span className={`px-1 py-0.5 text-xs rounded border ${colorClass}`}>
        {status.replace('_', ' ')}
      </span>
    );
  };

  const calendarDays = generateCalendarDays();

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Appointment Calendar</h1>
            <p className="text-gray-600 mt-1">View and manage appointments in calendar format</p>
          </div>
          <div className="flex gap-2 mt-4 sm:mt-0">
            <Link
              href="/admin/appointments"
              className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 flex items-center"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
              </svg>
              List View
            </Link>
            <Link
              href="/admin/appointments/create"
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Book Appointment
            </Link>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-start">
              <svg className="w-5 h-5 text-red-600 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-red-800">{error}</p>
            </div>
          </div>
        )}

        {/* Calendar Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between bg-white p-4 rounded-lg shadow border">
          <div className="flex items-center space-x-4 mb-4 sm:mb-0">
            {/* Month Navigation */}
            <div className="flex items-center space-x-2">
              <button
                onClick={goToPreviousMonth}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              
              <h2 className="text-xl font-semibold min-w-[200px] text-center">
                {MONTHS[currentDate.getMonth()]} {currentDate.getFullYear()}
              </h2>
              
              <button
                onClick={goToNextMonth}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>

            <button
              onClick={goToToday}
              className="bg-blue-600 text-white px-3 py-1 rounded text-sm hover:bg-blue-700 transition-colors"
            >
              Today
            </button>
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <select
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Doctors</option>
              {doctors.map((doctor: Doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {doctor.name} - {doctor.specialization}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Status</option>
              <option value="BOOKED">Booked</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="NO_SHOW">No Show</option>
            </select>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      {loading ? (
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading calendar...</p>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          {/* Calendar Header */}
          <div className="grid grid-cols-7 bg-gray-50">
            {WEEKDAYS.map(day => (
              <div key={day} className="p-3 text-center text-sm font-medium text-gray-700 border-r border-gray-200 last:border-r-0">
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Body */}
          <div className="grid grid-cols-7 divide-x divide-gray-200">
            {calendarDays.map((date, index) => {
              if (!date) {
                return (
                  <div key={index} className="h-32 bg-gray-50 border-b border-gray-200"></div>
                );
              }

              const appointments = getAppointmentsForDate(date);
              const todayClass = isToday(date) ? 'bg-blue-50' : '';
              const selectedClass = isSelected(date) ? 'ring-2 ring-blue-500' : '';

              return (
                <div
                  key={date.toISOString()}
                  onClick={() => handleDateClick(date)}
                  className={`h-32 p-2 border-b border-gray-200 cursor-pointer hover:bg-gray-50 transition-colors relative ${todayClass} ${selectedClass}`}
                >
                  {/* Date Number */}
                  <div className="flex justify-between items-start mb-1">
                    <span className={`text-sm font-medium ${isToday(date) ? 'text-blue-600' : 'text-gray-900'}`}>
                      {date.getDate()}
                    </span>
                    {appointments.length > 0 && (
                      <span className="bg-blue-600 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                        {appointments.length}
                      </span>
                    )}
                  </div>

                  {/* Appointments Preview */}
                  <div className="space-y-1">
                    {appointments.slice(0, 3).map(appointment => (
                      <div
                        key={appointment.id}
                        className="text-xs p-1 rounded bg-blue-100 text-blue-800 truncate"
                        title={`${formatTime(appointment.dateTime)} - ${appointment.patient.name} with ${appointment.doctor.name}`}
                      >
                        <div className="font-medium">{formatTime(appointment.dateTime)}</div>
                        <div className="truncate">{appointment.patient.name}</div>
                      </div>
                    ))}
                    {appointments.length > 3 && (
                      <div className="text-xs text-gray-600 text-center">
                        +{appointments.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="mt-6 bg-white p-4 rounded-lg shadow border">
        <h3 className="text-sm font-medium text-gray-900 mb-3">Status Legend</h3>
        <div className="flex flex-wrap gap-4">
          {Object.entries(STATUS_COLORS).map(([status, colorClass]) => (
            <div key={status} className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded border ${colorClass}`}></div>
              <span className="text-sm text-gray-700">{status.replace('_', ' ')}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center space-x-2">
          <div className="w-3 h-3 rounded bg-blue-50 border border-blue-200"></div>
          <span className="text-sm text-gray-700">Today</span>
        </div>
      </div>

      {/* Day View Modal */}
      {showDayViewModal && selectedDate && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg max-w-4xl w-full m-4 max-h-90vh overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold">
                  Appointments for {new Date(selectedDate).toLocaleDateString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}
                </h2>
                <button
                  onClick={() => setShowDayViewModal(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {selectedAppointments.length > 0 ? (
                <div className="space-y-4">
                  {selectedAppointments
                    .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime())
                    .map(appointment => (
                      <div key={appointment.id} className="border border-gray-200 rounded-lg p-4">
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex items-center space-x-3">
                            <div className="text-lg font-semibold text-blue-600">
                              {formatTime(appointment.dateTime)}
                            </div>
                            {getStatusBadge(appointment.status)}
                          </div>
                          <div className="text-sm text-gray-500">
                            ID: #{appointment.id}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                          <div>
                            <h4 className="font-medium text-gray-900 mb-1">Patient</h4>
                            <p>{appointment.patient.name}</p>
                            <p className="text-gray-600">{appointment.patient.phone}</p>
                            <p className="text-xs text-blue-600">{appointment.patient.diseaseType}</p>
                          </div>
                          <div>
                            <h4 className="font-medium text-gray-900 mb-1">Doctor</h4>
                            <p>{appointment.doctor.name}</p>
                            <p className="text-gray-600">{appointment.doctor.specialization}</p>
                          </div>
                        </div>

                        <div className="flex justify-end mt-4 space-x-2">
                          <Link
                            href={`/admin/appointments/${appointment.id}`}
                            className="text-blue-600 hover:text-blue-800 text-sm"
                          >
                            View Details
                          </Link>
                          <Link
                            href={`/admin/appointments/${appointment.id}/edit`}
                            className="text-green-600 hover:text-green-800 text-sm"
                          >
                            Edit
                          </Link>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <svg className="w-12 h-12 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No appointments</h3>
                  <p className="text-gray-600 mb-4">No appointments scheduled for this date</p>
                  <Link
                    href="/admin/appointments/create"
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 inline-flex items-center"
                  >
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    Book Appointment
                  </Link>
                </div>
              )}

              <div className="flex justify-end mt-6">
                <button
                  onClick={() => setShowDayViewModal(false)}
                  className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Stats */}
      {calendarData && (
        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-lg shadow border">
            <div className="text-sm text-gray-600">Total Appointments</div>
            <div className="text-2xl font-bold text-blue-600">
              {calendarData.appointments.length}
            </div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow border">
            <div className="text-sm text-gray-600">Booked</div>
            <div className="text-2xl font-bold text-blue-600">
              {calendarData.appointments.filter(apt => apt.status === 'BOOKED').length}
            </div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow border">
            <div className="text-sm text-gray-600">Completed</div>
            <div className="text-2xl font-bold text-green-600">
              {calendarData.appointments.filter(apt => apt.status === 'COMPLETED').length}
            </div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow border">
            <div className="text-sm text-gray-600">In Progress</div>
            <div className="text-2xl font-bold text-yellow-600">
              {calendarData.appointments.filter(apt => apt.status === 'IN_PROGRESS').length}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CalendarViewPage;
