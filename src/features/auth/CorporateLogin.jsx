import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { loginUser } from '../../redux/slices/userSlice';
import './loginForm.css';

const CorporateLogin = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      await dispatch(loginUser({
        username: email.trim(),
        password,
        corporateOnly: true
      })).unwrap();
      navigate('/corporate/dashboard', { replace: true });
    } catch (err) {
      setError(
        (typeof err === 'string' ? err : null) ||
        err.response?.data?.message ||
        err.message ||
        'Corporate login failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-wrapper">
        <div className="login-card">
          <form className="login-form" onSubmit={handleSubmit}>
            <h2>Corporate Sign In</h2>
            <p>Sign in with your corporate email address.</p>

            <div className="form-group">
              <label htmlFor="corporate-email">Corporate Email</label>
              <input
                id="corporate-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@company.com"
                autoComplete="username"
                required
                disabled={loading}
              />
            </div>

            <div className="form-group">
              <label htmlFor="corporate-password">Password</label>
              <input
                id="corporate-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                disabled={loading}
              />
            </div>

            {error && <div className="form-error" role="alert">{error}</div>}

            <button type="submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Corporate Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default CorporateLogin;
