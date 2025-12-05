'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useDebounce } from '@/lib/hooks/useDebounce'
import { notify } from '@/lib/notification'

interface User {
  id: string
  account_id: string
  name: string
  email: string
  contact_number?: string
  role: string
  avatar?: string
}

function Profile() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [showUpdateModal, setShowUpdateModal] = useState(false)
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [updateForm, setUpdateForm] = useState({
    full_name: '',
    email: '',
    contact_number: '',
    username: ''
  })
  const [passwordForm, setPasswordForm] = useState({
    old_password: '',
    new_password: '',
    confirm_password: ''
  })
  const [validationErrors, setValidationErrors] = useState({
    full_name: '',
    email: '',
    contact_number: '',
    username: '',
    old_password: '',
    new_password: '',
    confirm_password: ''
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  // Debounced username for checking availability
  const debouncedUsername = useDebounce(updateForm.username, 500)

  // Check username availability function
  const checkUsernameAvailability = useCallback(async (username: string) => {
    const trimmedUsername = username.trim()
    
    // Clear any existing error first
    setValidationErrors((prev) => ({
      ...prev,
      username: '',
    }))

    // If it's the same as current username or too short, don't check
    if (trimmedUsername === user?.id || trimmedUsername.length < 3) {
      return
    }
    
    try {
      const response = await fetch('/api/users/check-username', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ username: trimmedUsername })
      })
      
      const data = await response.json()
      
      if (response.ok && data.success) {
        if (!data.data.available) {
          setValidationErrors(prev => ({
            ...prev,
            username: data.data.message
          }))
        }
      } else {
        setValidationErrors(prev => ({
          ...prev,
          username: 'Error checking username availability'
        }))
      }
    } catch (error) {
      setValidationErrors(prev => ({
        ...prev,
        username: 'Error checking username availability'
      }))
    }
  }, [user?.id])

  // Check username availability when debounced value changes
  useEffect(() => {
    if (debouncedUsername && debouncedUsername !== user?.id) {
      checkUsernameAvailability(debouncedUsername)
    }
  }, [debouncedUsername, checkUsernameAvailability, user?.id])

  // Fetch user profile data
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        // Add cache busting to ensure fresh data after login/session change
        const response = await fetch('/api/users/profile', {
          credentials: 'include',
          cache: 'no-store', // Prevent caching of profile data
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache'
          }
        })
        
        if (response.ok) {
          const data = await response.json()
          if (data.success) {
            setUser(data.data)
          } else {
            console.error('Profile fetch failed:', data.message)
            router.push('/login')
          }
        } else {
          console.error('Profile fetch failed with status:', response.status)
          router.push('/login')
        }
      } catch (error) {
        console.error('Error fetching profile:', error)
        router.push('/login')
      } finally {
        setLoading(false)
      }
    }

    if (status !== 'loading') {
      fetchProfile()
    }
  }, [status, router])

  if (loading || status === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-gray-600">Loading profile...</div>
        </div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  const openUpdateModal = () => {
    setUpdateForm({
      full_name: user.name || '',
      email: user.email || '',
      contact_number: user.contact_number || '',
      username: user.id || '',
    });
    // Clear all validation errors when opening the modal
    setValidationErrors({
      full_name: '',
      email: '',
      contact_number: '',
      username: '',
      old_password: '',
      new_password: '',
      confirm_password: '',
    });
    setShowUpdateModal(true)
  }

  const openPasswordModal = () => {
    setPasswordForm({
      old_password: '',
      new_password: '',
      confirm_password: ''
    })
    setValidationErrors({ full_name: '', email: '', contact_number: '', username: '', old_password: '', new_password: '', confirm_password: '' })
    setShowPasswordModal(true)
  }


  const validateForm = () => {
    const errors: any = {}
    
    if (!updateForm.full_name.trim()) {
      errors.full_name = 'Full name is required'
    } else if (updateForm.full_name.trim().length < 2) {
      errors.full_name = 'Full name must be at least 2 characters long'
    }
    
    if (updateForm.email && updateForm.email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(updateForm.email.trim())) {
        errors.email = 'Invalid email format'
      }
    }

    if (updateForm.username && updateForm.username.trim()) {
      const trimmedUsername = updateForm.username.trim()
      if (trimmedUsername.length < 3) {
        errors.username = 'Username must be at least 3 characters long'
      } else if (trimmedUsername.length > 50) {
        errors.username = 'Username must be less than 50 characters'
      } else {
        const usernameRegex = /^[a-zA-Z0-9_-]+$/
        if (!usernameRegex.test(trimmedUsername)) {
          errors.username = 'Username can only contain letters, numbers, underscores, and hyphens'
        }
      }
    }
    
    setValidationErrors(prev => ({ ...prev, ...errors }))
    return Object.keys(errors).length === 0
  }


  const validateNewPassword = (password: string) => {
    if (password.length < 1) {
      setValidationErrors(prev => ({
        ...prev,
        new_password: 'New password is required'
      }))
      return
    }
    
    if (password.length < 6) {
      setValidationErrors(prev => ({
        ...prev,
        new_password: 'Password must be at least 6 characters long'
      }))
    } else {
      setValidationErrors(prev => ({
        ...prev,
        new_password: ''
      }))
    }
  }

  const validateConfirmPassword = (confirmPassword: string) => {
    if (confirmPassword.length < 1) {
      setValidationErrors(prev => ({
        ...prev,
        confirm_password: 'Please confirm your password'
      }))
      return
    }
    
    if (confirmPassword !== passwordForm.new_password) {
      setValidationErrors(prev => ({
        ...prev,
        confirm_password: 'Passwords do not match'
      }))
    } else {
      setValidationErrors(prev => ({
        ...prev,
        confirm_password: ''
      }))
    }
  }

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) {
      await notify.error('Validation Error', 'Please fix all validation errors before submitting.')
      return
    }
    
    setIsSubmitting(true)
    
    try {
      const response = await fetch('/api/users/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(updateForm)
      })
      
      const data = await response.json()
      
      if (response.ok && data.success) {
        await notify.success('Success', 'Profile updated successfully!')
        
        // Fetch fresh profile data from the server to ensure consistency
        try {
          const profileResponse = await fetch('/api/users/profile', {
            credentials: 'include',
            cache: 'no-store',
            headers: {
              'Cache-Control': 'no-cache, no-store, must-revalidate',
              'Pragma': 'no-cache'
            }
          })
          
          if (profileResponse.ok) {
            const profileData = await profileResponse.json()
            if (profileData.success) {
              setUser(profileData.data)
            }
          }
        } catch (refreshError) {
          console.error('Error refreshing profile:', refreshError)
        }
        
        setShowUpdateModal(false)
      } else {
        await notify.error('Error', data.error || 'Failed to update profile. Please try again.')
      }
      
    } catch (error) {
      console.error('Network error:', error)
      await notify.error('Error', 'Failed to update profile. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Validate all fields before submission
    if (!passwordForm.old_password) {
      setValidationErrors(prev => ({ ...prev, old_password: 'Current password is required' }))
    }
    if (!passwordForm.new_password) {
      setValidationErrors(prev => ({ ...prev, new_password: 'New password is required' }))
    }
    if (!passwordForm.confirm_password) {
      setValidationErrors(prev => ({ ...prev, confirm_password: 'Please confirm your password' }))
    }
    
    // Check if there are any validation errors or empty required fields
    if (validationErrors.old_password || validationErrors.new_password || validationErrors.confirm_password ||
        !passwordForm.old_password || !passwordForm.new_password || !passwordForm.confirm_password) {
      await notify.error('Validation Error', 'Please fix all validation errors before submitting.')
      return
    }
    
    setIsSubmitting(true)
    
    try {
      const response = await fetch('/api/users/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          currentPassword: passwordForm.old_password,
          newPassword: passwordForm.new_password
        })
      })
      
      const data = await response.json()
      
      if (response.ok && data.success) {
        setShowPasswordModal(false)
        setPasswordForm({
          old_password: '',
          new_password: '',
          confirm_password: ''
        })
        await notify.success('Success', 'Password changed successfully!')
      } else {
        await notify.error('Error', data.error || 'Failed to change password. Please try again.')
      }
      
    } catch (error) {
      console.error('Network error:', error)
      await notify.error('Error', 'Failed to change password. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-5">
              <div className="relative">
                <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center shadow-xl ring-4 ring-blue-400 ring-opacity-50">
                  <span className="text-3xl font-bold text-blue-600">
                    {user.name ? user.name.charAt(0).toUpperCase() : user.id.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="absolute bottom-0 right-0 w-7 h-7 bg-green-400 rounded-full border-4 border-white"></div>
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white">{user.name || user.id}</h1>
                <p className="text-blue-100 text-sm mt-1">@{user.id}</p>
                <div className="flex items-center mt-2 space-x-2">
                  <span className="px-3 py-1 bg-blue-500 bg-opacity-50 text-white text-xs font-semibold rounded-full">
                    {user.role}
                  </span>
                  <span className="px-3 py-1 bg-green-500 bg-opacity-80 text-white text-xs font-semibold rounded-full flex items-center">
                    <i className="fas fa-circle text-xs mr-1"></i> Active
                  </span>
                </div>
              </div>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={openUpdateModal}
                className="bg-white text-blue-600 px-5 py-2.5 rounded-lg font-medium hover:bg-blue-50 transition-all shadow-md hover:shadow-lg flex items-center gap-2"
              >
                <i className="fas fa-edit"></i>
                <span>Edit Profile</span>
              </button>
              <button 
                onClick={openPasswordModal}
                className="bg-blue-800 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-blue-900 transition-all shadow-md hover:shadow-lg flex items-center gap-2"
              >
                <i className="fas fa-key"></i>
                <span>Change Password</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Personal Information Card */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl shadow-md overflow-hidden">
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 px-6 py-4 border-b border-blue-100">
                <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                  <i className="fas fa-user-circle text-blue-600 mr-2"></i>
                  Personal Information
                </h3>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">Full Name</label>
                    <p className="text-base text-gray-900 font-medium">{user.name || 'N/A'}</p>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">ID Number</label>
                    <p className="text-base text-gray-900 font-medium font-mono">{user.account_id}</p>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">Email Address</label>
                    <p className="text-base text-gray-900 font-medium flex items-center">
                      <i className="fas fa-envelope text-gray-400 mr-2 text-sm"></i>
                      {user.email || 'Not provided'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">Contact Number</label>
                    <p className="text-base text-gray-900 font-medium flex items-center">
                      <i className="fas fa-phone text-gray-400 mr-2 text-sm"></i>
                      {user.contact_number || 'Not provided'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Account Information Card */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-md overflow-hidden">
              <div className="bg-gradient-to-r from-purple-50 to-pink-50 px-6 py-4 border-b border-purple-100">
                <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                  <i className="fas fa-shield-alt text-purple-600 mr-2"></i>
                  Account Details
                </h3>
              </div>
              <div className="p-6 space-y-5">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">Username</label>
                  <p className="text-base text-gray-900 font-medium font-mono bg-gray-50 px-3 py-2 rounded-md border border-gray-200">
                    {user.id}
                  </p>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">Role</label>
                  <span className="inline-flex px-3 py-2 bg-purple-100 text-purple-800 text-sm font-semibold rounded-md">
                    {user.role}
                  </span>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">Account Status</label>
                  <span className="inline-flex items-center px-3 py-2 bg-green-100 text-green-800 text-sm font-semibold rounded-md">
                    <i className="fas fa-check-circle mr-2"></i>
                    Active
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Actions Card */}
            <div className="bg-white rounded-xl shadow-md overflow-hidden mt-6">
              <div className="bg-gradient-to-r from-orange-50 to-yellow-50 px-6 py-4 border-b border-orange-100">
                <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                  <i className="fas fa-bolt text-orange-600 mr-2"></i>
                  Quick Actions
                </h3>
              </div>
              <div className="p-6 space-y-3">
                <button
                  onClick={openUpdateModal}
                  className="w-full flex items-center justify-between px-4 py-3 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg transition-colors font-medium"
                >
                  <span className="flex items-center">
                    <i className="fas fa-user-edit mr-3"></i>
                    Update Profile
                  </span>
                  <i className="fas fa-arrow-right text-sm"></i>
                </button>
                <button
                  onClick={openPasswordModal}
                  className="w-full flex items-center justify-between px-4 py-3 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg transition-colors font-medium"
                >
                  <span className="flex items-center">
                    <i className="fas fa-lock mr-3"></i>
                    Change Password
                  </span>
                  <i className="fas fa-arrow-right text-sm"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Update Profile Modal */}
      {showUpdateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg transform transition-all">
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 rounded-t-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-white flex items-center">
                  <i className="fas fa-user-edit mr-3"></i>
                  Update Profile
                </h3>
                <button
                  onClick={() => setShowUpdateModal(false)}
                  className="text-white hover:bg-blue-500 rounded-full p-2 transition-colors"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
            </div>
            <form onSubmit={handleUpdateProfile} className="p-6">
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    <i className="fas fa-user text-blue-600 mr-2"></i>Full Name
                  </label>
                  <input
                    type="text"
                    value={updateForm.full_name}
                    onChange={(e) => setUpdateForm(prev => ({ ...prev, full_name: e.target.value }))}
                    className="w-full border-2 border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Enter your full name"
                    required
                  />
                  {validationErrors.full_name && (
                    <p className="text-red-500 text-xs mt-2 flex items-center">
                      <i className="fas fa-exclamation-circle mr-1"></i>
                      {validationErrors.full_name}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    <i className="fas fa-at text-blue-600 mr-2"></i>Username
                  </label>
                  <input
                    type="text"
                    value={updateForm.username}
                    onChange={(e) => setUpdateForm(prev => ({ ...prev, username: e.target.value }))}
                    className="w-full border-2 border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all font-mono"
                    placeholder="Enter username"
                    required
                  />
                  {validationErrors.username && (
                    <p className="text-red-500 text-xs mt-2 flex items-center">
                      <i className="fas fa-exclamation-circle mr-1"></i>
                      {validationErrors.username}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    <i className="fas fa-envelope text-blue-600 mr-2"></i>Email Address
                  </label>
                  <input
                    type="email"
                    value={updateForm.email}
                    onChange={(e) => setUpdateForm(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full border-2 border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="your.email@example.com"
                  />
                  {validationErrors.email && (
                    <p className="text-red-500 text-xs mt-2 flex items-center">
                      <i className="fas fa-exclamation-circle mr-1"></i>
                      {validationErrors.email}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    <i className="fas fa-phone text-blue-600 mr-2"></i>Contact Number
                  </label>
                  <input
                    type="tel"
                    value={updateForm.contact_number}
                    onChange={(e) => {
                      const value = e.target.value
                      // Allow only numbers
                      if (value === '' || /^[0-9]+$/.test(value)) {
                        setUpdateForm(prev => ({ ...prev, contact_number: value }))
                      }
                    }}
                    className="w-full border-2 border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Optional - Enter contact number"
                  />
                  {validationErrors.contact_number && (
                    <p className="text-red-500 text-xs mt-2 flex items-center">
                      <i className="fas fa-exclamation-circle mr-1"></i>
                      {validationErrors.contact_number}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex gap-3 mt-8">
                <button
                  type="button"
                  onClick={() => setShowUpdateModal(false)}
                  className="flex-1 px-4 py-3 text-sm font-semibold border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || Object.values(validationErrors).some(error => error !== '')}
                  className="flex-1 px-4 py-3 text-sm font-semibold bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md"
                >
                  {isSubmitting ? (
                    <span className="flex items-center justify-center">
                      <i className="fas fa-spinner fa-spin mr-2"></i>
                      Updating...
                    </span>
                  ) : (
                    <span className="flex items-center justify-center">
                      <i className="fas fa-check mr-2"></i>
                      Update Profile
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg transform transition-all">
            <div className="bg-gradient-to-r from-purple-600 to-purple-700 px-6 py-4 rounded-t-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-white flex items-center">
                  <i className="fas fa-lock mr-3"></i>
                  Change Password
                </h3>
                <button
                  onClick={() => setShowPasswordModal(false)}
                  className="text-white hover:bg-purple-500 rounded-full p-2 transition-colors"
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
            </div>
            <form onSubmit={handleChangePassword} className="p-6">
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    <i className="fas fa-key text-purple-600 mr-2"></i>Current Password
                  </label>
                  <input
                    type="password"
                    value={passwordForm.old_password}
                    onChange={(e) => {
                      setPasswordForm(prev => ({ ...prev, old_password: e.target.value }))
                      if (!e.target.value.trim()) {
                        setValidationErrors(prev => ({ ...prev, old_password: 'Current password is required' }))
                      } else {
                        setValidationErrors(prev => ({ ...prev, old_password: '' }))
                      }
                    }}
                    required
                    className="w-full border-2 border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                    placeholder="Enter your current password"
                  />
                  {validationErrors.old_password && (
                    <p className="text-red-500 text-xs mt-2 flex items-center">
                      <i className="fas fa-exclamation-circle mr-1"></i>
                      {validationErrors.old_password}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    <i className="fas fa-lock text-purple-600 mr-2"></i>New Password
                  </label>
                  <input
                    type="password"
                    value={passwordForm.new_password}
                    onChange={(e) => {
                      setPasswordForm(prev => ({ ...prev, new_password: e.target.value }))
                      validateNewPassword(e.target.value)
                    }}
                    required
                    className="w-full border-2 border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                    placeholder="Enter new password (min. 6 characters)"
                  />
                  {validationErrors.new_password && (
                    <p className="text-red-500 text-xs mt-2 flex items-center">
                      <i className="fas fa-exclamation-circle mr-1"></i>
                      {validationErrors.new_password}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    <i className="fas fa-check-double text-purple-600 mr-2"></i>Confirm New Password
                  </label>
                  <input
                    type="password"
                    value={passwordForm.confirm_password}
                    onChange={(e) => {
                      setPasswordForm(prev => ({ ...prev, confirm_password: e.target.value }))
                      validateConfirmPassword(e.target.value)
                    }}
                    required
                    className="w-full border-2 border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                    placeholder="Re-enter new password"
                  />
                  {validationErrors.confirm_password && (
                    <p className="text-red-500 text-xs mt-2 flex items-center">
                      <i className="fas fa-exclamation-circle mr-1"></i>
                      {validationErrors.confirm_password}
                    </p>
                  )}
                </div>
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 flex items-start">
                  <i className="fas fa-info-circle text-yellow-600 mt-0.5 mr-2"></i>
                  <p className="text-xs text-yellow-800">
                    Password must be at least 6 characters long. Make sure to use a strong, unique password.
                  </p>
                </div>
              </div>
              <div className="flex gap-3 mt-8">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="flex-1 px-4 py-3 text-sm font-semibold border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || Object.values(validationErrors).some(error => error !== '') || 
                           !passwordForm.old_password || !passwordForm.new_password || !passwordForm.confirm_password}
                  className="flex-1 px-4 py-3 text-sm font-semibold bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded-lg hover:from-purple-700 hover:to-purple-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md"
                >
                  {isSubmitting ? (
                    <span className="flex items-center justify-center">
                      <i className="fas fa-spinner fa-spin mr-2"></i>
                      Changing...
                    </span>
                  ) : (
                    <span className="flex items-center justify-center">
                      <i className="fas fa-check mr-2"></i>
                      Change Password
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default Profile
