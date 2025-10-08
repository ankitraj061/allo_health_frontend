// store.ts
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '@/app/authSlice'; // adjust path

export const store = configureStore({
  reducer: {
    auth: authReducer,
  },
});

// Infer the `RootState` and `AppDispatch` types from the store itself
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
