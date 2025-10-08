'use client';
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { checkAuth } from "@/app/authSlice";
import { useRouter } from "next/navigation";
import { RootState,AppDispatch } from "@/app/sotre/store";

export default function AuthInitializer({ children }: { children: React.ReactNode }) {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();

  const { isAuthenticated, loading, error } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    dispatch(checkAuth());
  }, [dispatch]);

  useEffect(() => {
    if (!loading && error) {
      router.push("/accounts/login");
    }
  }, [loading, error, router]);

  if (loading) {
    return <div>Checking authentication...</div>;
  }

  return <>{children}</>;
}
