// store/authSlice.ts or wherever your auth slice is defined
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { axiosClient } from "./utils/axiosClient";
import axios, { AxiosError } from 'axios';

// ✅ Define proper interfaces
interface User {
  id: string;
  name: string;
  email: string;
  username: string;
  // Add other user properties as needed
}

interface LoginCredentials {
  username: string;
  password: string;
}

interface ApiError {
  message: string;
  status: number;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
  isInitialized: boolean;
}

// ✅ Properly typed loginUser with generic parameters
export const loginUser = createAsyncThunk<
  User,                     // Return type (fulfilled payload)
  LoginCredentials,         // Argument type (credentials parameter)
  { rejectValue: ApiError } // Rejected value type
>(
  "auth/login",
  async (credentials: LoginCredentials, { rejectWithValue }) => {
    try {
      const response = await axiosClient.post("/api/auth/login", credentials);
      return response.data.user;
    } catch (error) {
      if (axios.isAxiosError<ApiError>(error)) {
        return rejectWithValue(error.response?.data || { message: "API error", status: 500 });
      } else if (error instanceof Error) {
        return rejectWithValue({ message: error.message, status: 500 });
      } else {
        return rejectWithValue({ message: "Unknown error occurred", status: 500 });
      }
    }
  }
);

export const checkAuth = createAsyncThunk<
  User,                     // Return type
  void,                     // No arguments needed
  { rejectValue: ApiError }
>(
  "auth/check",
  async (_, { rejectWithValue }) => {
    try {
      const response = await axiosClient.get("/api/auth/check");
      return response.data.user;
    } catch (error) {
      if (axios.isAxiosError<ApiError>(error)) {
        return rejectWithValue(error.response?.data || { message: "API error", status: 500 });
      } else if (error instanceof Error) {
        return rejectWithValue({ message: error.message, status: 500 });
      } else {
        return rejectWithValue({ message: "Unknown error occurred", status: 500 });
      }
    }
  }
);

export const logoutUser = createAsyncThunk<
  null,                     // Return type
  void,                     // No arguments needed
  { rejectValue: ApiError }
>(
  "auth/logout",
  async (_, { rejectWithValue }) => {
    try {
      await axiosClient.post("/api/auth/logout");
      return null;
    } catch (error) {
      if (axios.isAxiosError<ApiError>(error)) {
        return rejectWithValue(error.response?.data || { message: "API error", status: 500 });
      } else if (error instanceof Error) {
        return rejectWithValue({ message: error.message, status: 500 });
      } else {
        return rejectWithValue({ message: "Unknown error occurred", status: 500 });
      }
    }
  }
);

// ✅ Properly typed initial state
const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  loading: false,
  error: null,
  isInitialized: false
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      // User login
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.isInitialized = true;
        state.loading = false;
        state.isAuthenticated = !!action.payload;
        state.user = action.payload;
        state.error = null;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || action.error.message || "Something went wrong";
        state.isAuthenticated = false;
        state.user = null;
      })
      
      // User logout
      .addCase(logoutUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.loading = false;
        state.isAuthenticated = false;
        state.user = null;
        state.error = null;
      })
      .addCase(logoutUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || action.error.message || "Something went wrong";
        state.isAuthenticated = false;
        state.user = null;
      })
      
      // Check auth
      .addCase(checkAuth.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(checkAuth.fulfilled, (state, action) => {
        state.isInitialized = true;
        state.loading = false;
        state.isAuthenticated = !!action.payload;
        state.user = action.payload || null;
        state.error = null;
      })
      .addCase(checkAuth.rejected, (state, action) => {
        state.isInitialized = true;
        state.loading = false;
        state.error = action.payload?.message || action.error.message || "Something went wrong";
        state.isAuthenticated = false;
        state.user = null;
      });
  },
});

export default authSlice.reducer;
