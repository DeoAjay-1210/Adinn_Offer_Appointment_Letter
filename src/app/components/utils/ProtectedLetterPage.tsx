/* eslint-disable */
// @ts-nocheck
"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import '../Mainpage.css'

import { hasValidAccess } from "./accessConfig";
import { getAdminRef, redeemAdminRef } from "./hrAdminApi";

export function ProtectedLetterPage({ children }) {
  const router = useRouter();

  const [checking, setChecking] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [adminError, setAdminError] = useState("");

  useEffect(() => {
    // Opened from HR Admin: the one-time code replaces the secret code.
    const adminRef = getAdminRef();
    if (adminRef) {
      let active = true;
      redeemAdminRef(adminRef)
        .then(() => active && setAllowed(true))
        .catch((error) => active && setAdminError(error.message))
        .finally(() => active && setChecking(false));
      return () => {
        active = false;
      };
    }

    if (!hasValidAccess()) {
      setAllowed(false);
      setChecking(false);
      router.replace("/");
      return;
    }

    setAllowed(true);
    setChecking(false);
  }, [router]);

//   if (checking) {
//     return <div className="adinn-protected-loader">Checking access...</div>;
//   }


if (checking) {
  return (
    <div className="adinn-protected-loader">
      <div className="adinn-loader-card">
        <div className="adinn-loader-ring">
          <div className="adinn-loader-orbit">
            <span></span>
          </div>

          <div className="adinn-loader-center">
            <i className="fa-solid fa-lock"></i>
          </div>
        </div>

        <h2>Verifying Access</h2>
        <p>Preparing your secure letter workspace...</p>

        <div className="adinn-loader-progress">
          <span></span>
        </div>
      </div>
    </div>
  );
}
  if (adminError) {
    return (
      <div className="adinn-protected-loader">
        <div className="adinn-loader-card">
          <h2>Link not valid</h2>
          <p>{adminError}</p>
        </div>
      </div>
    );
  }

  if (!allowed) {
    return null;
  }

  return <>{children}</>;
}