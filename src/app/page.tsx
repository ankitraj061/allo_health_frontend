'use client';

import { useEffect } from "react";
import { useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { RootState } from "./sotre/store";


export default function Page() {
    const { isAuthenticated, user, } = useSelector((state: RootState) => state.auth);
    const router = useRouter();
    useEffect(() => {
        if (!isAuthenticated) {
            router.push("/accounts/login");
        }
        else {
            router.push("/admin/dashboard");
        }
    })

    

    return (
        <> hello
            
        </>
    );
}
