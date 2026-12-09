import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  selectUser,
  logoutUser,
  selectLogoutLoading
} from '../../redux/slices/userSlice';

const CorporateDashboard = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const logoutLoading = useSelector(selectLogoutLoading);

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/corporate/login', { replace: true });
  };

  return (
    <main style={{ maxWidth: 900, margin: '60px auto', padding: 24 }}>
      <h1>Corporate Dashboard</h1>
      <p>Welcome to your corporate account.</p>

      <section style={{ marginTop: 30 }}>
        <h2>Company Information</h2>
        <p><strong>Username:</strong> {user?.username || 'Not available'}</p>
        <p><strong>Email:</strong> {user?.email || 'Not available'}</p>
        <p><strong>Corporate ID:</strong> {user?.corporateAccountId || 'Not available'}</p>
      </section>

      <button
        type="button"
        onClick={() => navigate('/products')}
        style={{
          marginTop: 24,
          marginRight: 12,
          padding: '10px 20px',
          cursor: 'pointer',
          backgroundColor: '#2563eb',
          color: '#ffffff',
          border: 'none',
          borderRadius: 6
        }}
      >
        Browse Products
      </button>

      <button
        type="button"
        onClick={handleLogout}
        disabled={logoutLoading}
        style={{ marginTop: 24, padding: '10px 20px', cursor: 'pointer' }}
      >
        {logoutLoading ? 'Signing out...' : 'Sign Out'}
      </button>
    </main>
  );
};

export default CorporateDashboard;
