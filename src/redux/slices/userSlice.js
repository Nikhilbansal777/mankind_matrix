import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import authService from '../../api2/services/authService';
import userService from '../../api2/services/userService';

// Token management utilities

export const isAccessTokenValid = (token) => {
  if (!token || typeof token !== 'string') {
    return false;
  }

  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return false;
    }

    const base64 = parts[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    const padded = base64.padEnd(
      Math.ceil(base64.length / 4) * 4, '='
    );

    const payload = JSON.parse(atob(padded));

    return Number.isFinite(payload.exp) &&
      payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
};
const getStoredToken = () => {
  try {
    return localStorage.getItem('access_token');
  } catch (error) {
    console.error('Error reading token from localStorage:', error);
    return null;
  }
};

const getStoredRefreshToken = () => {
  try {
    return localStorage.getItem('refresh_token');
  } catch (error) {
    console.error('Error reading refresh token from localStorage:', error);
    return null;
  }
};

const getStoredUser = () => {
  try {
    const userStr = localStorage.getItem('user');
    // Handle the case where "undefined" was stored as a string
    if (!userStr || userStr === 'undefined' || userStr === 'null') {
      return null;
    }
    return JSON.parse(userStr);
  } catch (error) {
    console.error('Error reading user from localStorage:', error);
    return null;
  }
};

const saveAuthData = (accessToken, refreshToken, user) => {
  try {
    localStorage.setItem('access_token', accessToken);
    localStorage.setItem('refresh_token', refreshToken);
    // Only save user data if it's not null or undefined
    if (user) {
      localStorage.setItem('user', JSON.stringify(user));
    } else {
      localStorage.removeItem('user');
    }
  } catch (error) {
    console.error('Error saving auth data to localStorage:', error);
  }
};

const clearAuthData = () => {
  try {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
  } catch (error) {
    console.error('Error clearing auth data from localStorage:', error);
  }
};

// Async thunks for API calls
export const loginUser = createAsyncThunk(
  'user/loginUser',
  async (credentials, { rejectWithValue, dispatch, getState }) => {
    const corporateOnly = credentials.corporateOnly === true;

    const existingSession = getState().user;

    if (
      corporateOnly &&
      existingSession.isAuthenticated &&
      isAccessTokenValid(existingSession.token)
    ) {
      return rejectWithValue(
        'Please sign out of your existing account first.'
      );
    }

    if (
      existingSession.token &&
      !isAccessTokenValid(existingSession.token)
    ) {
      dispatch(manualLogout());
    }

    let loginAccessToken = null;

    try {
      const { corporateOnly: _, ...loginCredentials } = credentials;
      const response = await authService.login(loginCredentials);
      const { access_token, refresh_token, user: authUser } = response;

      if (!isAccessTokenValid(access_token)) {
        throw new Error('Invalid authentication response.');
      }

      loginAccessToken = access_token;

      let user = authUser;

      saveAuthData(access_token, refresh_token, user);

      if (!user || corporateOnly) {
        try {
          user = await userService.getCurrentUser();
        } catch (userError) {
          if (userError.response?.status === 401) {
            throw new Error(
              'Session verification failed. Please log in again.'
            );
          }

          if (corporateOnly) {
            throw new Error('Unable to verify corporate account.');
          }

          console.warn(
            'User service not available:',
            userError.message
          );
        }
      }

      if (corporateOnly && (
        !user ||
        user.role !== 'CORPORATE' ||
        user.active !== true ||
        user.corporateEligible !== true ||
        !user.corporateAccountId
      )) {
        throw new Error(
          'Access denied. An active corporate account is required.'
        );
      }

      if (
        getStoredToken() !== access_token ||
        !isAccessTokenValid(access_token)
      ) {
        throw new Error(
          'Authentication session is no longer valid.'
        );
      }

      saveAuthData(access_token, refresh_token, user);

      return {
        token: access_token,
        refreshToken: refresh_token,
        user
      };

    } catch (error) {
      const storedToken = getStoredToken();

      if (
        (corporateOnly || loginAccessToken) &&
        (!storedToken || storedToken === loginAccessToken)
      ) {
        dispatch(manualLogout());
      }

      return rejectWithValue(error.message);
    }
  }
);

export const registerUser = createAsyncThunk(
  'user/registerUser',
  async (userData, { rejectWithValue }) => {
    try {
      const user = await authService.register(userData);
      
      // After registration, user needs to login to get tokens
      // For now, we'll just return the user data
      // In a real app, you might want to auto-login after registration
      
      return { user };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const logoutUser = createAsyncThunk(
  'user/logoutUser',
  async (_, { rejectWithValue }) => {
    try {
      const refreshToken = getStoredRefreshToken();
      if (refreshToken) {
        await authService.logout(refreshToken);
      }
      // Clear localStorage
      clearAuthData();
      return null;
    } catch (error) {
      // Even if API call fails, clear local data
      clearAuthData();
      return rejectWithValue(error.message);
    }
  }
);



export const getCurrentUser = createAsyncThunk(
  'user/getCurrentUser',
  async (_, { rejectWithValue }) => {
    try {
      const user = await userService.getCurrentUser();
      return user;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const updateUserProfile = createAsyncThunk(
  'user/updateUserProfile',
  async (userData, { rejectWithValue }) => {
    try {
      const updatedUser = await userService.updateProfile(userData);
      let user = updatedUser;

      try {
        user = await userService.getCurrentUser();
      } catch (refreshError) {
        console.warn('Updated profile, but could not refresh full user profile:', refreshError.message);
      }
      
      // Update user in localStorage
      const currentToken = getStoredToken();
      const currentRefreshToken = getStoredRefreshToken();
      saveAuthData(currentToken, currentRefreshToken, user);
      
      return user;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const changePassword = createAsyncThunk(
  'user/changePassword',
  async (passwordData, { rejectWithValue }) => {
    try {
      await userService.changePassword(passwordData);
      return true;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// Admin: fetch all users
export const fetchUsers = createAsyncThunk(
  'user/fetchUsers',
  async ({ page = 0, size = 10, sort }, { rejectWithValue }) => {
    try {
      const params = { page, size };
      if (sort && sort.length > 0) params.sort = sort;
      const response = await userService.getUsers(params);
      return response;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// Admin: fetch user by id
export const fetchUserById = createAsyncThunk(
  'user/fetchUserById',
  async (id, { rejectWithValue }) => {
    try {
      const user = await userService.getById(id);
      return user;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// Admin: update user by id
export const updateUserById = createAsyncThunk(
  'user/updateUserById',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const user = await userService.updateById(id, data);
      return user;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// Admin: user addresses
export const fetchUserAddresses = createAsyncThunk(
  'user/fetchUserAddresses',
  async (userId, { rejectWithValue }) => {
    try {
      const addresses = await userService.getUserAddresses(userId);
      return { userId, addresses };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const updateUserAddress = createAsyncThunk(
  'user/updateUserAddress',
  async ({ userId, addressId, data }, { rejectWithValue }) => {
    try {
      const address = await userService.updateUserAddress(userId, addressId, data);
      return { userId, address };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const deleteUserAddress = createAsyncThunk(
  'user/deleteUserAddress',
  async ({ userId, addressId }, { rejectWithValue }) => {
    try {
      await userService.deleteUserAddress(userId, addressId);
      return { userId, addressId };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

export const createUserAddress = createAsyncThunk(
  'user/createUserAddress',
  async ({ userId, data }, { rejectWithValue }) => {
    try {
      const address = await userService.createUserAddress(userId, data);
      return { userId, address };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// Note: These methods are removed as they're not part of the user service anymore
// If you need admin functionality to fetch all users, you'll need to implement
// separate admin service or add these methods to the user service

const initialState = {
  // Authentication state
  user: null,
  token: null,
  isAuthenticated: false,
  isInitialized: false, // Add initialization flag
  
  // User management state
  currentUser: null,
  users: [],
  selectedUser: null,
  selectedUserAddresses: [],
  usersPagination: {
    currentPage: 0,
    totalPages: 0,
    totalItems: 0,
    itemsPerPage: 10
  },
  
  // Loading states
  loading: {
    login: false,
    register: false,
    logout: false,
    currentUser: false,
    updateProfile: false,
    changePassword: false,
    fetchUsers: false,
    fetchUserById: false,
    updateUserById: false,
    fetchUserAddresses: false,
    updateUserAddress: false,
    deleteUserAddress: false,
    createUserAddress: false
  },
  
  // Error state
  error: null
};

const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearCurrentUser: (state) => {
      state.currentUser = null;
    },
    clearSelectedUser: (state) => {
      state.selectedUser = null;
    },
    clearSelectedUserAddresses: (state) => {
      state.selectedUserAddresses = [];
    },
    // Manual logout (without API call)
    manualLogout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.currentUser = null;
      state.error = null;
      clearAuthData();
    },
    // Initialize auth state from localStorage
    initializeAuth: (state) => {
      const storedToken = getStoredToken();
      const storedUser = getStoredUser();
      
      // Clean up corrupted localStorage data
      try {
        const userStr = localStorage.getItem('user');
        if (userStr === 'undefined' || userStr === 'null') {
          localStorage.removeItem('user');
        }
      } catch (error) {
        console.error('Error cleaning up localStorage:', error);
      }
      
      if (!isAccessTokenValid(storedToken)) {
        clearAuthData();
        state.user = null;
        state.token = null;
        state.currentUser = null;
        state.isAuthenticated = false;
        state.isInitialized = true;
        return;
      }

      state.user = storedUser;
      state.currentUser = storedUser;
      state.token = storedToken;
      state.isAuthenticated = true;
      state.isInitialized = true;
    }
  },
  extraReducers: (builder) => {
    builder
      // Handle loginUser
      .addCase(loginUser.pending, (state) => {
        state.loading.login = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading.login = false;
        state.user = action.payload.user;
        state.currentUser = action.payload.user;
        state.token = action.payload.token;
        state.isAuthenticated = true;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading.login = false;
        state.error = action.payload;
      })
      
      // Handle registerUser
      .addCase(registerUser.pending, (state) => {
        state.loading.register = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.loading.register = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.isAuthenticated = true;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading.register = false;
        state.error = action.payload;
      })
      
      // Handle logoutUser
      .addCase(logoutUser.pending, (state) => {
        state.loading.logout = true;
        state.error = null;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.loading.logout = false;
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
        state.currentUser = null;
      })
      .addCase(logoutUser.rejected, (state, action) => {
        state.loading.logout = false;
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
        state.currentUser = null;
        state.error = action.payload;
      })
      

      
      // Handle getCurrentUser
      .addCase(getCurrentUser.pending, (state) => {
        state.loading.currentUser = true;
        state.error = null;
      })
      .addCase(getCurrentUser.fulfilled, (state, action) => {
        state.loading.currentUser = false;
        state.currentUser = action.payload;
        // Also update the main user state if it's null
        if (!state.user && action.payload) {
          state.user = action.payload;
          // Update localStorage with user data
          const currentToken = getStoredToken();
          const currentRefreshToken = getStoredRefreshToken();
          saveAuthData(currentToken, currentRefreshToken, action.payload);
        }
        // Set authenticated if we successfully got user data
        if (action.payload) {
          state.isAuthenticated = true;
        }
      })
      .addCase(getCurrentUser.rejected, (state, action) => {
        state.loading.currentUser = false;
        state.error = action.payload;
      })
      
      // Handle updateUserProfile
      .addCase(updateUserProfile.pending, (state) => {
        state.loading.updateProfile = true;
        state.error = null;
      })
      .addCase(updateUserProfile.fulfilled, (state, action) => {
        state.loading.updateProfile = false;
        state.user = { ...(state.user || {}), ...(action.payload || {}) };
        state.currentUser = { ...(state.currentUser || {}), ...(action.payload || {}) };
      })
      .addCase(updateUserProfile.rejected, (state, action) => {
        state.loading.updateProfile = false;
        state.error = action.payload;
      })
      
      // Handle changePassword
      .addCase(changePassword.pending, (state) => {
        state.loading.changePassword = true;
        state.error = null;
      })
      .addCase(changePassword.fulfilled, (state) => {
        state.loading.changePassword = false;
      })
      .addCase(changePassword.rejected, (state, action) => {
        state.loading.changePassword = false;
        state.error = action.payload;
      })
      
      // Handle fetchUsers
      .addCase(fetchUsers.pending, (state) => {
        state.loading.fetchUsers = true;
        state.error = null;
      })
      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.loading.fetchUsers = false;
        // Support both paginated and non-paginated responses
        const payload = action.payload || {};
        if (Array.isArray(payload)) {
          state.users = payload;
          state.usersPagination = { ...state.usersPagination, totalItems: payload.length, totalPages: 1, currentPage: 0 };
        } else {
          state.users = payload.content || [];
          state.usersPagination = {
            currentPage: payload.number ?? 0,
            totalPages: payload.totalPages ?? 0,
            totalItems: payload.totalElements ?? (payload.content ? payload.content.length : 0),
            itemsPerPage: payload.size ?? state.usersPagination.itemsPerPage
          };
        }
      })
      .addCase(fetchUsers.rejected, (state, action) => {
        state.loading.fetchUsers = false;
        state.error = action.payload;
      })
      
      // Handle fetchUserById
      .addCase(fetchUserById.pending, (state) => {
        state.loading.fetchUserById = true;
        state.error = null;
      })
      .addCase(fetchUserById.fulfilled, (state, action) => {
        state.loading.fetchUserById = false;
        state.selectedUser = action.payload;
      })
      .addCase(fetchUserById.rejected, (state, action) => {
        state.loading.fetchUserById = false;
        state.error = action.payload;
      })
      
      // Handle updateUserById
      .addCase(updateUserById.pending, (state) => {
        state.loading.updateUserById = true;
        state.error = null;
      })
      .addCase(updateUserById.fulfilled, (state, action) => {
        state.loading.updateUserById = false;
        state.selectedUser = action.payload;
        // If the updated user is in the list, update it there too
        const idx = state.users.findIndex(u => u.id === action.payload.id);
        if (idx !== -1) {
          state.users[idx] = action.payload;
        }
        // If the updated user is the logged-in/current user, update those as well
        if (state.user?.id === action.payload.id) {
          state.user = action.payload;
        }
        if (state.currentUser?.id === action.payload.id) {
          state.currentUser = action.payload;
        }
      })
      .addCase(updateUserById.rejected, (state, action) => {
        state.loading.updateUserById = false;
        state.error = action.payload;
      })

      // Handle fetchUserAddresses
      .addCase(fetchUserAddresses.pending, (state) => {
        state.loading.fetchUserAddresses = true;
        state.error = null;
      })
      .addCase(fetchUserAddresses.fulfilled, (state, action) => {
        state.loading.fetchUserAddresses = false;
        state.selectedUserAddresses = action.payload.addresses || [];
      })
      .addCase(fetchUserAddresses.rejected, (state, action) => {
        state.loading.fetchUserAddresses = false;
        state.error = action.payload;
      })

      // Handle updateUserAddress
      .addCase(updateUserAddress.pending, (state) => {
        state.loading.updateUserAddress = true;
        state.error = null;
      })
      .addCase(updateUserAddress.fulfilled, (state, action) => {
        state.loading.updateUserAddress = false;
        const updated = action.payload.address;
        const idx = state.selectedUserAddresses.findIndex(a => a.id === updated.id);
        if (idx !== -1) {
          state.selectedUserAddresses[idx] = updated;
        } else {
          state.selectedUserAddresses.push(updated);
        }
      })
      .addCase(updateUserAddress.rejected, (state, action) => {
        state.loading.updateUserAddress = false;
        state.error = action.payload;
      })

      // Handle deleteUserAddress
      .addCase(deleteUserAddress.pending, (state) => {
        state.loading.deleteUserAddress = true;
        state.error = null;
      })
      .addCase(deleteUserAddress.fulfilled, (state, action) => {
        state.loading.deleteUserAddress = false;
        const { addressId } = action.payload;
        state.selectedUserAddresses = state.selectedUserAddresses.filter(a => a.id !== addressId);
      })
      .addCase(deleteUserAddress.rejected, (state, action) => {
        state.loading.deleteUserAddress = false;
        state.error = action.payload;
      })
      
      // Handle createUserAddress
      .addCase(createUserAddress.pending, (state) => {
        state.loading.createUserAddress = true;
        state.error = null;
      })
      .addCase(createUserAddress.fulfilled, (state, action) => {
        state.loading.createUserAddress = false;
        state.selectedUserAddresses = [action.payload.address, ...state.selectedUserAddresses];
      })
      .addCase(createUserAddress.rejected, (state, action) => {
        state.loading.createUserAddress = false;
        state.error = action.payload;
      });
  }
});

// Selectors
export const selectUser = (state) => state.user.user;
export const selectToken = (state) => state.user.token;
export const selectIsAuthenticated = (state) => state.user.isAuthenticated;
export const selectIsInitialized = (state) => state.user.isInitialized;
export const selectCurrentUser = (state) => state.user.currentUser;
export const selectUsers = (state) => state.user.users;
export const selectSelectedUser = (state) => state.user.selectedUser;
export const selectSelectedUserAddresses = (state) => state.user.selectedUserAddresses;
export const selectUsersPagination = (state) => state.user.usersPagination;
export const selectUserLoading = (state) => state.user.loading;
export const selectUserError = (state) => state.user.error;

// Specific loading selectors
export const selectLoginLoading = (state) => state.user.loading.login;
export const selectRegisterLoading = (state) => state.user.loading.register;
export const selectLogoutLoading = (state) => state.user.loading.logout;

export const selectCurrentUserLoading = (state) => state.user.loading.currentUser;
export const selectUpdateProfileLoading = (state) => state.user.loading.updateProfile;
export const selectChangePasswordLoading = (state) => state.user.loading.changePassword;
export const selectFetchUsersLoading = (state) => state.user.loading.fetchUsers;
export const selectFetchUserByIdLoading = (state) => state.user.loading.fetchUserById;
export const selectUpdateUserByIdLoading = (state) => state.user.loading.updateUserById;
export const selectFetchUserAddressesLoading = (state) => state.user.loading.fetchUserAddresses;
export const selectUpdateUserAddressLoading = (state) => state.user.loading.updateUserAddress;
export const selectDeleteUserAddressLoading = (state) => state.user.loading.deleteUserAddress;

export const { clearError, clearCurrentUser, manualLogout, initializeAuth, clearSelectedUser, clearSelectedUserAddresses } = userSlice.actions;
export default userSlice.reducer;
