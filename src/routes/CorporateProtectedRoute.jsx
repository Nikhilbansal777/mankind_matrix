import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useUser } from '../hooks/useUser';

const CorporateProtectedRoute = ({ children }) => {
  const location = useLocation();

  const {
    user,
    token,
    isAuthenticated,
    isInitialized
  } = useUser();

  if (!isInitialized) {
    return <div>Loading...</div>;
  }

  const isCorporateEligible =
    isAuthenticated &&
    token &&
    user?.role === 'CORPORATE' &&
    user?.active === true &&
    user?.corporateEligible === true &&
    Boolean(user?.corporateAccountId);

  if (!isCorporateEligible) {
    return (
      <Navigate
        to="/corporate/login"
        state={{ from: location }}
        replace
      />
    );
  }

  return children || <Outlet />;
};

export default CorporateProtectedRoute;
